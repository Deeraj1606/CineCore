import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

/**
 * CineCore Server-Side Gemini AI Proxy Edge Function
 * - Verifies RS256 Firebase ID tokens via Google's JWKS keys
 * - Enforces per-user sliding-window rate limiting (20 req/min)
 * - Uses server-side GEMINI_API_KEY secret (never exposes key to browser)
 * - Returns HTTP 503 with { code: "CLIENT_KEY_REQUIRED" } if secret is not configured
 *   so clients can gracefully fall back to optional BYOK session keys.
 */
const FIREBASE_PROJECT_ID = Deno.env.get("FIREBASE_PROJECT_ID") || "";
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") || "";
const FIREBASE_ISSUER = FIREBASE_PROJECT_ID
  ? `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`
  : "";
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

const ALLOWED_MODELS = new Set([
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.6-flash",
  "gemini-4-hydrogen",
]);
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_PROMPT_CHARS = 32_000;
const MAX_REQUEST_BYTES = 128 * 1024;
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;
const UPSTREAM_TIMEOUT_MS = 25_000;
const encoder = new TextEncoder();

const ALLOWED_ORIGINS_RAW = (Deno.env.get("ALLOWED_ORIGINS") || "").trim();
const ALLOWED_ORIGINS = ALLOWED_ORIGINS_RAW
  ? new Set(ALLOWED_ORIGINS_RAW.split(",").map((s) => s.trim()).filter(Boolean))
  : null;

const rateBuckets = new Map<string, number[]>();

function getCorsHeaders(req: Request): Record<string, string> {
  let origin = "*";
  if (ALLOWED_ORIGINS) {
    const reqOrigin = req.headers.get("Origin") || req.headers.get("origin") || "";
    origin = ALLOWED_ORIGINS.has(reqOrigin) ? reqOrigin : "";
  }
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(req: Request, data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...getCorsHeaders(req),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...(extraHeaders || {}),
    },
  });
}

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(uid) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (prev.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(uid, prev);
    return false;
  }
  prev.push(now);
  rateBuckets.set(uid, prev);
  if (rateBuckets.size > 2000) {
    for (const [k, times] of rateBuckets) {
      if (times.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) rateBuckets.delete(k);
    }
  }
  return true;
}

async function verifyFirebaseUser(req: Request): Promise<string> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error("SERVER_MISCONFIGURED");
  }
  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    throw new Error("UNAUTHORIZED");
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) {
    throw new Error("UNAUTHORIZED");
  }
  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer: FIREBASE_ISSUER,
    audience: FIREBASE_PROJECT_ID,
    algorithms: ["RS256"],
  });
  if (!payload.sub || typeof payload.sub !== "string" || payload.sub.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(payload.sub)) {
    throw new Error("UNAUTHORIZED");
  }
  return payload.sub;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }
  if (req.method !== "POST") {
    return json(req, { error: "Method not allowed" }, 405);
  }

  let uid = "";
  try {
    uid = await verifyFirebaseUser(req);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "SERVER_MISCONFIGURED") {
      return json(req, { error: "Server auth secret missing", code: "CLIENT_KEY_REQUIRED" }, 503);
    }
    return json(req, { error: "Authentication required" }, 401);
  }

  if (!GEMINI_API_KEY) {
    return json(
      req,
      { error: "Server AI key not configured", code: "CLIENT_KEY_REQUIRED" },
      503
    );
  }

  if (!checkRateLimit(uid)) {
    return json(
      req,
      { error: "Rate limit exceeded (20 requests/min). Please pause briefly." },
      429,
      { "Retry-After": "60" }
    );
  }

  const contentLen = req.headers.get("content-length") || req.headers.get("Content-Length");
  if (contentLen) {
    const n = Number(contentLen);
    if (Number.isFinite(n) && n > MAX_REQUEST_BYTES) {
      return json(req, { error: "Request payload too large." }, 413);
    }
  }

  let body: Record<string, unknown> = {};
  try {
    const raw = await req.text();
    if (raw.length > MAX_REQUEST_BYTES || (raw.length > MAX_REQUEST_BYTES / 4 && encoder.encode(raw).byteLength > MAX_REQUEST_BYTES)) {
      return json(req, { error: "Request payload too large." }, 413);
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json(req, { error: "Invalid JSON body" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json(req, { error: "Invalid JSON body" }, 400);
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
    return json(req, { error: `Prompt must be 1..${MAX_PROMPT_CHARS} characters.` }, 400);
  }
  const rawModel = typeof body.model === "string" ? body.model : DEFAULT_MODEL;
  const model = ALLOWED_MODELS.has(rawModel) ? rawModel : DEFAULT_MODEL;
  const jsonMode = body.jsonMode !== false;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            ...(jsonMode ? { responseMimeType: "application/json" } : {}),
          },
        }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data as { error?: { message?: string } })?.error?.message || `AI upstream HTTP ${res.status}`;
      return json(req, { error: msg }, res.status >= 400 && res.status < 600 ? res.status : 502);
    }
    const text =
      (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })
        ?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return json(req, { ok: true, model, text });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return json(req, { error: "AI request timed out." }, 504);
    }
    return json(req, { error: "AI proxy request failed." }, 502);
  } finally {
    clearTimeout(timer);
  }
});
