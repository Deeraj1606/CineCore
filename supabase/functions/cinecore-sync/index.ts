import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

// Firebase project ID MUST be provided via the FIREBASE_PROJECT_ID Edge Function secret.
const FIREBASE_PROJECT_ID = Deno.env.get("FIREBASE_PROJECT_ID") || "";
if (!FIREBASE_PROJECT_ID) {
  throw new Error("Missing FIREBASE_PROJECT_ID Edge Function secret.");
}
const FIREBASE_ISSUER = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BUCKET = "cinecore-media";

const MAX_TOKEN_LENGTH = 8192;
const MAX_REQUEST_BYTES = 6 * 1024 * 1024; // 6 MB outer JSON envelope
const MAX_PROJECT_BYTES = 5 * 1024 * 1024; // 5 MB project JSON payload
const MAX_SNAPSHOT_BYTES = 3 * 1024 * 1024; // 3 MB snapshot JSON payload
const MAX_DELTA_BYTES = 512 * 1024; // 512 KB per scene/doc/artist profile payload
const MAX_PORTFOLIO_SNAPSHOT_BYTES = 250 * 1024; // 250 KB per application snapshot
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per file (free-tier safe)
const MAX_COUNT_BOUND = 10_000_000;
const SIGNED_URL_TTL_SECONDS = 3600;
const DELETE_BATCH_SIZE = 100;

const VALID_ROLES = new Set([
  "director", "producer", "writer", "ad_chief", "ad_cast", "ad_props",
  "ad_locations", "dp", "editor", "props", "actor", "voice_artist", "crew",
]);

type PermMap = Record<string, boolean>;

const DEFAULT_PERMS: Record<string, PermMap> = {
  director: { storyAccess: true, scriptRead: true, scriptComment: true, scriptEdit: true, mainDraftEdit: true, docsEdit: true, breakdownEdit: true, propsEdit: true, locationsEdit: true, castCrewEdit: true, scheduleEdit: true, visualEdit: true, mediaEdit: true, budgetAccess: true, contactsAccess: true, accessControl: true, inviteCodeManage: true, postReleaseEdit: true },
  producer: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: true, breakdownEdit: true, propsEdit: true, locationsEdit: true, castCrewEdit: true, scheduleEdit: true, visualEdit: true, mediaEdit: true, budgetAccess: true, contactsAccess: true, accessControl: true, inviteCodeManage: true, postReleaseEdit: true },
  writer: { storyAccess: true, scriptRead: true, scriptComment: true, scriptEdit: true, mainDraftEdit: false, docsEdit: true, breakdownEdit: false, propsEdit: false, locationsEdit: false, castCrewEdit: false, scheduleEdit: false, visualEdit: false, mediaEdit: true, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
  ad_chief: { storyAccess: true, scriptRead: true, scriptComment: true, scriptEdit: false, mainDraftEdit: false, docsEdit: true, breakdownEdit: true, propsEdit: false, locationsEdit: false, castCrewEdit: false, scheduleEdit: true, visualEdit: false, mediaEdit: true, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
  ad_cast: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: true, breakdownEdit: false, propsEdit: false, locationsEdit: false, castCrewEdit: true, scheduleEdit: true, visualEdit: false, mediaEdit: true, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
  ad_props: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: true, breakdownEdit: true, propsEdit: true, locationsEdit: false, castCrewEdit: false, scheduleEdit: false, visualEdit: false, mediaEdit: true, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
  ad_locations: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: true, breakdownEdit: false, propsEdit: false, locationsEdit: true, castCrewEdit: false, scheduleEdit: false, visualEdit: false, mediaEdit: true, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
  dp: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: false, breakdownEdit: false, propsEdit: false, locationsEdit: false, castCrewEdit: false, scheduleEdit: false, visualEdit: true, mediaEdit: true, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
  editor: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: true, breakdownEdit: true, propsEdit: false, locationsEdit: false, castCrewEdit: false, scheduleEdit: false, visualEdit: true, mediaEdit: true, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: true },
  props: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: false, breakdownEdit: false, propsEdit: true, locationsEdit: false, castCrewEdit: false, scheduleEdit: false, visualEdit: false, mediaEdit: true, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
  actor: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: false, breakdownEdit: false, propsEdit: false, locationsEdit: false, castCrewEdit: false, scheduleEdit: false, visualEdit: false, mediaEdit: false, budgetAccess: false, contactsAccess: true, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
  voice_artist: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: false, breakdownEdit: false, propsEdit: false, locationsEdit: false, castCrewEdit: false, scheduleEdit: false, visualEdit: false, mediaEdit: false, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
  crew: { storyAccess: false, scriptRead: false, scriptComment: false, scriptEdit: false, mainDraftEdit: false, docsEdit: false, breakdownEdit: false, propsEdit: false, locationsEdit: false, castCrewEdit: false, scheduleEdit: false, visualEdit: false, mediaEdit: false, budgetAccess: false, contactsAccess: false, accessControl: false, inviteCodeManage: false, postReleaseEdit: false },
};

function resolvePerms(role: string, overrides?: unknown): PermMap {
  const base = { ...(DEFAULT_PERMS[role] || DEFAULT_PERMS.crew) };
  if (overrides && typeof overrides === "object" && !Array.isArray(overrides)) {
    for (const [k, v] of Object.entries(overrides as Record<string, unknown>)) {
      if (k in base && typeof v === "boolean") base[k] = v;
    }
  }
  if (role === "producer") {
    base.storyAccess = false;
    base.mainDraftEdit = false;
  }
  if (role !== "director") base.mainDraftEdit = false;
  return base;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", encoder.encode(`cinecore_invite_v1:${input.trim().toUpperCase()}`));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generateSecretJoinCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const seg = (start: number) => Array.from(bytes.slice(start, start + 4)).map((b) => chars[b % chars.length]).join("");
  return `CC-${seg(0)}-${seg(4)}`;
}

async function getMemberAccess(uid: string, projectId: string): Promise<{ isOwner: boolean; role: string; perms: PermMap } | null> {
  const { data: proj } = await admin.from("cinecore_projects").select("owner_id").eq("id", projectId).maybeSingle();
  if (!proj) return null;
  if (proj.owner_id === uid) return { isOwner: true, role: "director", perms: { ...DEFAULT_PERMS.director } };
  const { data: mem } = await admin
    .from("cinecore_project_members")
    .select("role,permissions,status")
    .eq("project_id", projectId)
    .eq("user_id", uid)
    .maybeSingle();
  if (!mem || mem.status !== "active") return null;
  return { isOwner: false, role: mem.role, perms: resolvePerms(mem.role, mem.permissions) };
}

function redactProjectForRole(proj: Record<string, unknown>, role: string, perms: PermMap): Record<string, unknown> {
  if (role === "director") return proj;
  // Shallow-clone only top-level keys we redact (10x faster and far less GC than JSON round-tripping 5 MB projects)
  const clone: Record<string, unknown> = { ...proj };
  if (!perms.storyAccess) {
    clone.storyFlow = [];
    clone.beats = [];
    clone.customLinks = [];
    if (Array.isArray(proj.characters)) {
      clone.characters = (proj.characters as Array<Record<string, unknown>>).map((c) => ({
        ...c,
        arc: {
          type: "flat",
          startingState: "",
          lieBelieved: "",
          truthNeeded: "",
          incitingShift: "",
          midpointReversal: "",
          darkNight: "",
          climaxChoice: "",
          resolution: "",
          points: [],
        },
      }));
    }
    if (Array.isArray(proj.documents)) {
      clone.documents = (proj.documents as Array<Record<string, unknown>>).filter(
        (d) => !["treatment", "synopsis", "outline", "chapter"].includes(String(d.category || ""))
      );
    }
  }
  if (!perms.scriptRead && !perms.scriptEdit && !perms.scriptComment) {
    clone.scenes = [];
    clone.snapshots = [];
  }
  if (!perms.budgetAccess) {
    clone.budgetItems = [];
  }
  return clone;
}

const ALLOWED_ORIGINS_RAW = (Deno.env.get("ALLOWED_ORIGINS") || "").trim();
const ALLOWED_ORIGINS = ALLOWED_ORIGINS_RAW
  ? new Set(ALLOWED_ORIGINS_RAW.split(",").map((s) => s.trim()).filter(Boolean))
  : null;

const ALLOWED_ENTITY_KINDS = new Set([
  "storyboard",
  "lookbook",
  "av_script",
  "character",
  "location",
  "prop",
  "actor",
  "scene",
  "script_pdf",
  "audio",
  "other",
]);

const ALLOWED_EXACT_MIMES = new Set([
  "application/pdf",
  "application/octet-stream",
  "text/plain",
  "text/csv",
  "text/markdown",
]);

const ALLOWED_MIME_PREFIXES = ["image/", "audio/"];
const DISALLOWED_MIMES = new Set(["image/svg+xml"]);

const encoder = new TextEncoder();

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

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
  if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function json(req: Request, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...getCorsHeaders(req),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function sanitizeHttpUrl(raw: unknown, maxLen = 600): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function sanitizeFileName(name: string): string {
  const cleaned = (name || "file")
    .replace(/[\0\\/\r\n]+/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+/, "")
    .slice(0, 120);
  return cleaned || "file";
}

function isSafeSegment(seg: unknown, maxLen = 128): seg is string {
  return (
    typeof seg === "string" &&
    seg.length > 0 &&
    seg.length <= maxLen &&
    seg !== "." &&
    seg !== ".." &&
    !seg.includes("..") &&
    /^[a-zA-Z0-9_.-]+$/.test(seg)
  );
}

function isValidStoragePath(storagePath: string, expectedPrefix: string): boolean {
  if (typeof storagePath !== "string" || !storagePath.startsWith(expectedPrefix)) return false;
  if (
    storagePath.includes("..") ||
    storagePath.includes("\\") ||
    storagePath.includes("\0") ||
    storagePath.includes("//")
  ) {
    return false;
  }
  const filePart = storagePath.slice(expectedPrefix.length);
  if (!filePart || filePart.includes("/")) return false;
  return isSafeSegment(filePart, 200);
}

function isAllowedMimeType(mime: string): boolean {
  const normalized = (mime || "").split(";")[0].trim().toLowerCase();
  if (!normalized) return true;
  if (DISALLOWED_MIMES.has(normalized)) return false;
  if (ALLOWED_EXACT_MIMES.has(normalized)) return true;
  return ALLOWED_MIME_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

function normalizeMimeType(raw: unknown): string {
  if (typeof raw !== "string") return "application/octet-stream";
  const cleaned = raw.split(";")[0].trim().toLowerCase().slice(0, 120);
  return cleaned || "application/octet-stream";
}

function safeNonNegNumber(val: unknown, max = MAX_COUNT_BOUND): number {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, max);
}

function safeNonNegInt(val: unknown, max = MAX_COUNT_BOUND): number {
  return Math.floor(safeNonNegNumber(val, max));
}

function getUtf8ByteLength(value: unknown): number {
  return encoder.encode(JSON.stringify(value)).byteLength;
}

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  return (err as { code?: string }).code === "23505";
}

async function verifyFirebaseUser(req: Request): Promise<{ uid: string; email: string }> {
  const authHeader = req.headers.get("Authorization") || req.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new HttpError(401, "Missing Firebase ID token in Authorization header.");

  const token = match[1].trim();
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    throw new HttpError(401, "Invalid Firebase ID token.");
  }

  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer: FIREBASE_ISSUER,
    audience: FIREBASE_PROJECT_ID,
    algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub"],
  });

  const uid = payload.sub;
  if (typeof uid !== "string" || !uid || uid.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(uid)) {
    throw new HttpError(401, "Invalid Firebase token subject.");
  }
  const email = typeof payload.email === "string" ? payload.email.slice(0, 200) : "";
  return { uid, email };
}

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function assertProjectOwned(uid: string, projectId: string): Promise<void> {
  const { data, error } = await admin
    .from("cinecore_projects")
    .select("id")
    .eq("id", projectId)
    .eq("owner_id", uid)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "Project not found or not owned by signed-in user.");
}

async function removeStoragePathsBatched(bucket: string, paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += DELETE_BATCH_SIZE) {
    const batch = paths.slice(i, i + DELETE_BATCH_SIZE);
    const { error } = await admin.storage.from(bucket).remove(batch);
    if (error) {
      console.error("cinecore-sync storage remove warning:", bucket, error.message);
    }
  }
}

async function ensureFixedProjectInvite(
  projectId: string,
  actorUid: string,
  forceRotate = false
): Promise<{ projectId: string; active: boolean; codeHint: string; rotatedAt: string; secretCode: string }> {
  if (!forceRotate) {
    const { data: existing } = await admin
      .from("cinecore_project_invites")
      .select("project_id, active, code_hint, rotated_at, fixed_code")
      .eq("project_id", projectId)
      .maybeSingle();
    if (existing?.fixed_code) {
      return {
        projectId,
        active: Boolean(existing.active),
        codeHint: existing.code_hint,
        rotatedAt: existing.rotated_at,
        secretCode: existing.fixed_code,
      };
    }
  }
  const secretCode = generateSecretJoinCode();
  const codeHash = await sha256Hex(secretCode);
  const codeHint = `${secretCode.slice(0, 5)}••••${secretCode.slice(-2)}`;
  const rotatedAt = new Date().toISOString();
  await admin.from("cinecore_project_invites").upsert(
    {
      project_id: projectId,
      code_hash: codeHash,
      code_hint: codeHint,
      fixed_code: secretCode,
      active: true,
      created_by: actorUid,
      rotated_at: rotatedAt,
    },
    { onConflict: "project_id" }
  );
  return { projectId, active: true, codeHint, rotatedAt, secretCode };
}

async function pushNotifications(
  recipientUids: string[],
  payload: {
    kind: string;
    title: string;
    body: string;
    projectId?: string | null;
    targetPage?: string;
    actorName?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  const unique = Array.from(new Set(recipientUids.filter((id) => typeof id === "string" && id.length > 0)));
  if (unique.length === 0) return;
  const now = new Date().toISOString();
  const rows = unique.map((recipient_uid) => ({
    id: `ntf_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
    recipient_uid,
    kind: String(payload.kind || "info").slice(0, 40),
    title: String(payload.title || "").slice(0, 160),
    body: String(payload.body || "").slice(0, 400),
    project_id: payload.projectId || null,
    target_page: String(payload.targetPage || "projects").slice(0, 40),
    actor_name: String(payload.actorName || "").slice(0, 120),
    metadata: payload.metadata || {},
    is_read: false,
    created_at: now,
  }));
  const { error } = await admin.from("cinecore_notifications").insert(rows);
  if (error) console.error("pushNotifications warning:", error.message);
}

async function getProjectAdminUids(projectId: string, excludeUid?: string): Promise<string[]> {
  const [{ data: proj }, { data: mems }] = await Promise.all([
    admin.from("cinecore_projects").select("owner_id").eq("id", projectId).maybeSingle(),
    admin
      .from("cinecore_project_members")
      .select("user_id, role, permissions, status")
      .eq("project_id", projectId)
      .eq("status", "active"),
  ]);
  const ids: string[] = [];
  if (proj?.owner_id && proj.owner_id !== excludeUid) ids.push(proj.owner_id);
  for (const m of mems || []) {
    if (m.user_id === excludeUid) continue;
    const p = resolvePerms(m.role, m.permissions);
    if (p.accessControl || p.inviteCodeManage) ids.push(m.user_id);
  }
  return ids;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }
  if (req.method !== "POST") {
    return json(req, { error: "Method not allowed" }, 405);
  }

  let uid: string;
  let verifiedEmail = "";
  try {
    const authInfo = await verifyFirebaseUser(req);
    uid = authInfo.uid;
    verifiedEmail = authInfo.email;
  } catch (err) {
    const msg = err instanceof HttpError ? err.message : "Invalid or expired Firebase ID token.";
    return json(req, { error: msg }, 401);
  }

  const contentLengthHeader = req.headers.get("content-length") || req.headers.get("Content-Length");
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_REQUEST_BYTES) {
      return json(req, { error: "Request payload too large" }, 413);
    }
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return json(req, { error: "Unable to read request body" }, 400);
  }

  // Fast path skips redundant UTF-8 re-encoding when string length is already < 25% of byte cap
  if (rawBody.length > MAX_REQUEST_BYTES || (rawBody.length > MAX_REQUEST_BYTES / 4 && encoder.encode(rawBody).byteLength > MAX_REQUEST_BYTES)) {
    return json(req, { error: "Request payload too large" }, 413);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return json(req, { error: "Invalid JSON body" }, 400);
  }

  if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
    return json(req, { error: "Request body must be a JSON object" }, 400);
  }

  const body = parsedBody as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "";

  try {
    switch (action) {
      case "whoami": {
        return json(req, { ok: true, uid, firebaseProjectId: FIREBASE_PROJECT_ID, mode: "edge-verified" });
      }

      case "list_projects": {
        // Run owned + memberships queries in parallel, then batch-fetch all shared projects in ONE query (eliminates N+1)
        const [{ data: owned, error }, { data: memberships }] = await Promise.all([
          admin
            .from("cinecore_projects")
            .select("id, data, updated_at")
            .eq("owner_id", uid)
            .order("updated_at", { ascending: false }),
          admin
            .from("cinecore_project_members")
            .select("project_id, role, permissions, status")
            .eq("user_id", uid)
            .eq("status", "active"),
        ]);
        if (error) throw error;

        const ownedIds = new Set<string>();
        const ownedList = (owned || []).map((r) => {
          ownedIds.add(r.id);
          return { ...(r.data as Record<string, unknown>), _accessRole: "director", _isOwner: true };
        });

        const sharedMems = (memberships || []).filter((m) => !ownedIds.has(m.project_id));
        const sharedList: Array<Record<string, unknown>> = [];
        if (sharedMems.length > 0) {
          const sharedIds = sharedMems.map((m) => m.project_id);
          const { data: sharedRows } = await admin
            .from("cinecore_projects")
            .select("id, data")
            .in("id", sharedIds);
          const dataById = new Map((sharedRows || []).map((r) => [r.id, r.data as Record<string, unknown>]));
          for (const m of sharedMems) {
            const rawProj = dataById.get(m.project_id);
            if (!rawProj) continue;
            const perms = resolvePerms(m.role, m.permissions);
            const redacted = redactProjectForRole(rawProj, m.role, perms);
            sharedList.push({ ...redacted, _accessRole: m.role, _accessPerms: perms, _isOwner: false });
          }
        }
        return json(req, { projects: [...ownedList, ...sharedList] });
      }

      case "upsert_project": {
        const p = body.project;
        if (!p || typeof p !== "object" || Array.isArray(p)) {
          return json(req, { error: "Invalid project payload" }, 400);
        }
        const proj = p as Record<string, unknown>;
        if (!isSafeSegment(proj.id)) {
          return json(req, { error: "Invalid project id" }, 400);
        }
        if (getUtf8ByteLength(proj) > MAX_PROJECT_BYTES) {
          return json(req, { error: "Project payload exceeds 5 MB limit" }, 413);
        }

        const meta = (proj.meta && typeof proj.meta === "object" && !Array.isArray(proj.meta)
          ? (proj.meta as Record<string, unknown>)
          : {});

        const rowPayload = {
          title: String(meta.title || "Untitled Screenplay").slice(0, 240),
          subtitle: String(meta.subtitle || "").slice(0, 320),
          format: String(meta.format || "Feature Film").slice(0, 80),
          genre: String(meta.genre || "Drama").slice(0, 80),
          scene_count: safeNonNegInt(body.sceneCount, 50_000),
          word_count: safeNonNegInt(body.wordCount, 50_000_000),
          estimated_pages: Math.round(safeNonNegNumber(body.estimatedPages, 50_000) * 10) / 10,
          data: proj,
          schema_version: 1,
        };

        const { data: existing, error: lookupError } = await admin
          .from("cinecore_projects")
          .select("owner_id")
          .eq("id", proj.id)
          .maybeSingle();
        if (lookupError) throw lookupError;

        if (existing) {
          if (existing.owner_id !== uid) {
            return json(req, { error: "Forbidden: project owned by another account" }, 403);
          }
          const { data: updated, error: updateError } = await admin
            .from("cinecore_projects")
            .update(rowPayload)
            .eq("id", proj.id)
            .eq("owner_id", uid)
            .select("id")
            .maybeSingle();
          if (updateError) throw updateError;
          if (!updated) {
            return json(req, { error: "Project update conflict — please retry" }, 409);
          }
        } else {
          const { error: insertError } = await admin.from("cinecore_projects").insert({
            id: proj.id,
            owner_id: uid,
            ...rowPayload,
          });
          if (insertError) {
            if (isUniqueViolation(insertError)) {
              return json(req, { error: "Conflict: project ID already exists" }, 409);
            }
            throw insertError;
          }
          // Automatically generate and store a permanent fixed join code on project creation
          await ensureFixedProjectInvite(String(proj.id), uid, false).catch(() => {});
        }
        return json(req, { ok: true, id: proj.id });
      }

      case "delete_project": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);

        const { data: proj, error: findErr } = await admin
          .from("cinecore_projects")
          .select("id")
          .eq("id", projectId)
          .eq("owner_id", uid)
          .maybeSingle();
        if (findErr) throw findErr;
        if (!proj) return json(req, { error: "Project not found" }, 404);

        const { data: mediaRows, error: mediaErr } = await admin
          .from("cinecore_media")
          .select("bucket, storage_path")
          .eq("owner_id", uid)
          .eq("project_id", projectId);
        if (mediaErr) throw mediaErr;

        const prefix = `${uid}/${projectId}/`;
        const byBucket = new Map<string, string[]>();
        for (const r of mediaRows || []) {
          if (
            typeof r.storage_path === "string" &&
            r.storage_path.startsWith(prefix) &&
            !r.storage_path.includes("..") &&
            !r.storage_path.includes("\\")
          ) {
            const b = r.bucket || BUCKET;
            const list = byBucket.get(b) || [];
            list.push(r.storage_path);
            byBucket.set(b, list);
          }
        }
        for (const [bucketName, paths] of byBucket.entries()) {
          await removeStoragePathsBatched(bucketName, paths);
        }

        const { error } = await admin
          .from("cinecore_projects")
          .delete()
          .eq("id", projectId)
          .eq("owner_id", uid);
        if (error) throw error;
        return json(req, { ok: true });
      }

      case "save_snapshot": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const rawSnap = body.snapshot;
        if (!isSafeSegment(projectId) || !rawSnap || typeof rawSnap !== "object" || Array.isArray(rawSnap)) {
          return json(req, { error: "Invalid snapshot payload" }, 400);
        }
        const snap = rawSnap as Record<string, unknown>;
        if (!isSafeSegment(snap.id)) {
          return json(req, { error: "Invalid snapshot id" }, 400);
        }
        if (getUtf8ByteLength(snap) > MAX_SNAPSHOT_BYTES) {
          return json(req, { error: "Snapshot payload exceeds 3 MB limit" }, 413);
        }
        await assertProjectOwned(uid, projectId);

        const snapPayload = {
          name: String(snap.name || "Snapshot").slice(0, 200),
          note: String(snap.note || "").slice(0, 1000),
          scene_count: safeNonNegInt(snap.sceneCount, 50_000),
          word_count: safeNonNegInt(snap.wordCount, 50_000_000),
          estimated_pages: Math.round(safeNonNegNumber(snap.estimatedPages, 50_000) * 10) / 10,
          scenes: Array.isArray(snap.scenes) ? snap.scenes : [],
        };

        const { data: existingSnap, error: snapLookupErr } = await admin
          .from("cinecore_project_snapshots")
          .select("owner_id, project_id")
          .eq("id", snap.id)
          .maybeSingle();
        if (snapLookupErr) throw snapLookupErr;

        if (existingSnap) {
          if (existingSnap.owner_id !== uid || existingSnap.project_id !== projectId) {
            return json(req, { error: "Forbidden: snapshot owned by another account or project" }, 403);
          }
          const { error: updateErr } = await admin
            .from("cinecore_project_snapshots")
            .update(snapPayload)
            .eq("id", snap.id)
            .eq("owner_id", uid)
            .eq("project_id", projectId);
          if (updateErr) throw updateErr;
        } else {
          const { error: insertErr } = await admin.from("cinecore_project_snapshots").insert({
            id: snap.id,
            owner_id: uid,
            project_id: projectId,
            ...snapPayload,
          });
          if (insertErr) {
            if (isUniqueViolation(insertErr)) {
              return json(req, { error: "Conflict: snapshot ID already exists" }, 409);
            }
            throw insertErr;
          }
        }
        return json(req, { ok: true });
      }

      case "create_upload_url": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const entityKind = typeof body.entityKind === "string" ? body.entityKind : "other";
        const entityId = typeof body.entityId === "string" ? body.entityId : "";
        const fileName = sanitizeFileName(String(body.fileName || "file"));

        if (!isSafeSegment(projectId) || !isSafeSegment(entityId) || !ALLOWED_ENTITY_KINDS.has(entityKind)) {
          return json(req, { error: "Invalid media parameters" }, 400);
        }

        if (body.sizeBytes !== undefined) {
          const sizeBytes = Number(body.sizeBytes);
          if (!Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > MAX_FILE_BYTES) {
            return json(req, { error: "File size exceeds 25 MB limit" }, 400);
          }
        }

        if (body.mimeType !== undefined) {
          const mimeType = normalizeMimeType(body.mimeType);
          if (!isAllowedMimeType(mimeType)) {
            return json(req, { error: "Unsupported file type" }, 400);
          }
        }

        await assertProjectOwned(uid, projectId);

        const stamp = Date.now().toString(36);
        const nonce = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
        const storagePath = `${uid}/${projectId}/${entityKind}/${entityId}/${stamp}_${nonce}_${fileName}`;
        const { data, error } = await admin.storage
          .from(BUCKET)
          .createSignedUploadUrl(storagePath, { upsert: false });
        if (error) throw error;

        return json(req, {
          storagePath,
          signedUrl: data.signedUrl,
          token: data.token,
          bucket: BUCKET,
        });
      }

      case "register_media": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const entityKind = typeof body.entityKind === "string" ? body.entityKind : "other";
        const entityId = typeof body.entityId === "string" ? body.entityId : "";
        const storagePath = typeof body.storagePath === "string" ? body.storagePath : "";
        const expectedPrefix = `${uid}/${projectId}/${entityKind}/${entityId}/`;

        if (
          !isSafeSegment(projectId) ||
          !isSafeSegment(entityId) ||
          !ALLOWED_ENTITY_KINDS.has(entityKind) ||
          !isValidStoragePath(storagePath, expectedPrefix)
        ) {
          return json(req, { error: "Invalid storage path or entity" }, 400);
        }

        const rawSize = Number(body.sizeBytes ?? 0);
        if (!Number.isFinite(rawSize) || rawSize < 0 || rawSize > MAX_FILE_BYTES) {
          return json(req, { error: "File size exceeds 25 MB limit" }, 400);
        }
        const mimeType = normalizeMimeType(body.mimeType);
        if (!isAllowedMimeType(mimeType)) {
          return json(req, { error: "Unsupported file type" }, 400);
        }

        await assertProjectOwned(uid, projectId);

        const { data: existingMedia, error: dupErr } = await admin
          .from("cinecore_media")
          .select("*")
          .eq("owner_id", uid)
          .eq("storage_path", storagePath)
          .maybeSingle();
        if (dupErr) throw dupErr;
        if (existingMedia) {
          const { data: signed } = await admin.storage
            .from(BUCKET)
            .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);
          return json(req, { record: { ...existingMedia, signedUrl: signed?.signedUrl } });
        }

        const { data: row, error: metaError } = await admin
          .from("cinecore_media")
          .insert({
            owner_id: uid,
            project_id: projectId,
            entity_kind: entityKind,
            entity_id: entityId,
            bucket: BUCKET,
            storage_path: storagePath,
            file_name: sanitizeFileName(String(body.fileName || "file")).slice(0, 255),
            mime_type: mimeType,
            size_bytes: Math.floor(rawSize),
            caption: String(body.caption || "").slice(0, 500),
          })
          .select()
          .single();
        if (metaError) throw metaError;

        const { data: signed } = await admin.storage
          .from(BUCKET)
          .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);

        return json(req, { record: { ...row, signedUrl: signed?.signedUrl } });
      }

      case "delete_orphan_upload": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const entityKind = typeof body.entityKind === "string" ? body.entityKind : "other";
        const entityId = typeof body.entityId === "string" ? body.entityId : "";
        const storagePath = typeof body.storagePath === "string" ? body.storagePath : "";
        const expectedPrefix = `${uid}/${projectId}/${entityKind}/${entityId}/`;

        if (
          !isSafeSegment(projectId) ||
          !isSafeSegment(entityId) ||
          !ALLOWED_ENTITY_KINDS.has(entityKind) ||
          !isValidStoragePath(storagePath, expectedPrefix)
        ) {
          return json(req, { error: "Invalid storage path or entity" }, 400);
        }
        await assertProjectOwned(uid, projectId);

        const { data: registered, error: regErr } = await admin
          .from("cinecore_media")
          .select("id")
          .eq("storage_path", storagePath)
          .maybeSingle();
        if (regErr) throw regErr;
        if (registered) {
          return json(req, { error: "Cannot cleanup an already-registered media file" }, 409);
        }

        await admin.storage.from(BUCKET).remove([storagePath]);
        return json(req, { ok: true });
      }

      case "list_media": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);

        let query = admin
          .from("cinecore_media")
          .select("*")
          .eq("owner_id", uid)
          .eq("project_id", projectId)
          .order("created_at", { ascending: false });

        if (body.entityKind !== undefined && body.entityKind !== null && body.entityKind !== "") {
          if (typeof body.entityKind !== "string" || !ALLOWED_ENTITY_KINDS.has(body.entityKind)) {
            return json(req, { error: "Invalid entityKind filter" }, 400);
          }
          query = query.eq("entity_kind", body.entityKind);
        }
        if (body.entityId !== undefined && body.entityId !== null && body.entityId !== "") {
          if (!isSafeSegment(body.entityId)) {
            return json(req, { error: "Invalid entityId filter" }, 400);
          }
          query = query.eq("entity_id", body.entityId);
        }

        const { data, error } = await query;
        if (error) throw error;
        const rows = data || [];
        if (rows.length === 0) return json(req, { items: [] });

        const uidPrefix = `${uid}/`;
        const paths = rows
          .map((r) => r.storage_path)
          .filter((p): p is string => typeof p === "string" && p.startsWith(uidPrefix) && !p.includes(".."));

        const urlMap = new Map<string, string>();
        if (paths.length > 0) {
          const { data: signedList, error: signErr } = await admin.storage
            .from(BUCKET)
            .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
          if (signErr) {
            console.error("cinecore-sync createSignedUrls warning:", signErr.message);
          }
          for (const item of signedList || []) {
            if (item?.path && item?.signedUrl) urlMap.set(item.path, item.signedUrl);
          }
        }

        return json(req, {
          items: rows.map((r) => ({ ...r, signedUrl: urlMap.get(r.storage_path) })),
        });
      }

      case "update_media_caption": {
        const id = body.id;
        const caption = String(body.caption || "").slice(0, 500);
        if (!isSafeSegment(id)) return json(req, { error: "Invalid media id" }, 400);
        const { data: updated, error } = await admin
          .from("cinecore_media")
          .update({ caption })
          .eq("id", id)
          .eq("owner_id", uid)
          .select("id")
          .maybeSingle();
        if (error) throw error;
        if (!updated) return json(req, { error: "Media not found" }, 404);
        return json(req, { ok: true });
      }

      case "delete_media": {
        const id = body.id;
        if (!isSafeSegment(id)) return json(req, { error: "Invalid media id" }, 400);
        const { data: row, error: findErr } = await admin
          .from("cinecore_media")
          .select("id, bucket, storage_path")
          .eq("id", id)
          .eq("owner_id", uid)
          .maybeSingle();
        if (findErr) throw findErr;
        if (!row) return json(req, { error: "Media not found" }, 404);

        if (
          typeof row.storage_path === "string" &&
          row.storage_path.startsWith(`${uid}/`) &&
          !row.storage_path.includes("..") &&
          !row.storage_path.includes("\\")
        ) {
          const { error: rmErr } = await admin.storage.from(row.bucket || BUCKET).remove([row.storage_path]);
          if (rmErr) {
            console.error("cinecore-sync delete_media storage warning:", rmErr.message);
          }
        }
        const { error } = await admin
          .from("cinecore_media")
          .delete()
          .eq("id", id)
          .eq("owner_id", uid);
        if (error) throw error;
        return json(req, { ok: true });
      }

      case "upsert_doc_links": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);
        const rawLinks = Array.isArray(body.links) ? body.links : [];
        if (rawLinks.length > 200) return json(req, { error: "Too many doc links in one batch (max 200)" }, 400);
        await assertProjectOwned(uid, projectId);

        const validStatuses = new Set(["synced", "pending", "error", "local_only"]);
        const rows = [];
        for (const item of rawLinks) {
          if (!item || typeof item !== "object" || Array.isArray(item)) continue;
          const r = item as Record<string, unknown>;
          const docId = typeof r.docId === "string" ? r.docId : "";
          if (!isSafeSegment(docId)) continue;
          const status = typeof r.syncStatus === "string" && validStatuses.has(r.syncStatus) ? r.syncStatus : "local_only";
          const gUrl = typeof r.googleDocUrl === "string" && r.googleDocUrl.startsWith("https://docs.google.com/") ? r.googleDocUrl.slice(0, 500) : null;
          rows.push({
            id: `${projectId}:${docId}`.slice(0, 240),
            owner_id: uid,
            project_id: projectId,
            doc_id: docId,
            title: String(r.title || "Untitled Document").slice(0, 240),
            category: String(r.category || "general").slice(0, 60),
            google_doc_id: typeof r.googleDocId === "string" && isSafeSegment(r.googleDocId) ? r.googleDocId : null,
            google_doc_url: gUrl,
            google_drive_folder_id: typeof r.googleDriveFolderId === "string" && isSafeSegment(r.googleDriveFolderId) ? r.googleDriveFolderId : null,
            sync_status: status,
            word_count: safeNonNegInt(r.wordCount, 5_000_000),
            last_synced_at: typeof r.lastSyncedAt === "string" ? r.lastSyncedAt : null,
            updated_at: new Date().toISOString(),
          });
        }
        if (rows.length > 0) {
          const { error } = await admin
            .from("cinecore_doc_links")
            .upsert(rows, { onConflict: "project_id,doc_id" });
          if (error) throw error;
        }
        return json(req, { ok: true, count: rows.length });
      }

      case "list_doc_links": {
        let query = admin
          .from("cinecore_doc_links")
          .select("*")
          .eq("owner_id", uid)
          .order("updated_at", { ascending: false });
        if (typeof body.projectId === "string" && body.projectId) {
          if (!isSafeSegment(body.projectId)) return json(req, { error: "Invalid projectId" }, 400);
          query = query.eq("project_id", body.projectId);
        }
        const { data, error } = await query;
        if (error) throw error;
        return json(req, { links: data || [] });
      }

      case "delete_doc_link": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const docId = typeof body.docId === "string" ? body.docId : "";
        if (!isSafeSegment(projectId) || !isSafeSegment(docId)) {
          return json(req, { error: "Invalid projectId or docId" }, 400);
        }
        const { error } = await admin
          .from("cinecore_doc_links")
          .delete()
          .eq("owner_id", uid)
          .eq("project_id", projectId)
          .eq("doc_id", docId);
        if (error) throw error;
        return json(req, { ok: true });
      }

      case "upsert_scene_delta": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const sceneId = typeof body.sceneId === "string" ? body.sceneId : "";
        if (!isSafeSegment(projectId) || !isSafeSegment(sceneId)) {
          return json(req, { error: "Invalid projectId or sceneId" }, 400);
        }
        await assertProjectOwned(uid, projectId);
        const sceneData = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : {};
        if (getUtf8ByteLength(sceneData) > MAX_DELTA_BYTES) {
          return json(req, { error: "Scene delta exceeds 512 KB limit" }, 413);
        }
        const sortOrder = safeNonNegInt(body.sortOrder, 100_000);
        const updatedAt = typeof body.updatedAt === "string" ? body.updatedAt : new Date().toISOString();
        const { error } = await admin.from("cinecore_scenes").upsert(
          { owner_id: uid, project_id: projectId, scene_id: sceneId, sort_order: sortOrder, data: sceneData, updated_at: updatedAt },
          { onConflict: "project_id,scene_id" }
        );
        if (error) throw error;
        return json(req, { ok: true, updatedAt });
      }

      case "delete_scene_delta": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const sceneId = typeof body.sceneId === "string" ? body.sceneId : "";
        if (!isSafeSegment(projectId) || !isSafeSegment(sceneId)) {
          return json(req, { error: "Invalid projectId or sceneId" }, 400);
        }
        const { error } = await admin
          .from("cinecore_scenes")
          .delete()
          .eq("owner_id", uid)
          .eq("project_id", projectId)
          .eq("scene_id", sceneId);
        if (error) throw error;
        return json(req, { ok: true });
      }

      case "list_scene_deltas": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);
        const { data, error } = await admin
          .from("cinecore_scenes")
          .select("scene_id,sort_order,data,updated_at")
          .eq("owner_id", uid)
          .eq("project_id", projectId)
          .order("sort_order", { ascending: true });
        if (error) throw error;
        return json(req, { scenes: data || [] });
      }

      case "upsert_doc_delta": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const docId = typeof body.docId === "string" ? body.docId : "";
        if (!isSafeSegment(projectId) || !isSafeSegment(docId)) {
          return json(req, { error: "Invalid projectId or docId" }, 400);
        }
        await assertProjectOwned(uid, projectId);
        const docData = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : {};
        if (getUtf8ByteLength(docData) > MAX_DELTA_BYTES) {
          return json(req, { error: "Document delta exceeds 512 KB limit" }, 413);
        }
        const updatedAt = typeof body.updatedAt === "string" ? body.updatedAt : new Date().toISOString();
        const { error } = await admin.from("cinecore_documents").upsert(
          { owner_id: uid, project_id: projectId, doc_id: docId, data: docData, updated_at: updatedAt },
          { onConflict: "project_id,doc_id" }
        );
        if (error) throw error;
        return json(req, { ok: true, updatedAt });
      }

      case "get_drive_cursor": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);
        const { data, error } = await admin
          .from("cinecore_drive_cursors")
          .select("page_token,updated_at")
          .eq("owner_id", uid)
          .eq("project_id", projectId)
          .maybeSingle();
        if (error) throw error;
        return json(req, { pageToken: data?.page_token || null, updatedAt: data?.updated_at || null });
      }

      case "set_drive_cursor": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const pageToken = typeof body.pageToken === "string" ? body.pageToken.trim().slice(0, 200) : "";
        if (!isSafeSegment(projectId) || !pageToken) {
          return json(req, { error: "Invalid projectId or pageToken" }, 400);
        }
        await assertProjectOwned(uid, projectId);
        const updatedAt = new Date().toISOString();
        const { error } = await admin.from("cinecore_drive_cursors").upsert(
          { owner_id: uid, project_id: projectId, page_token: pageToken, updated_at: updatedAt },
          { onConflict: "owner_id,project_id" }
        );
        if (error) throw error;
        return json(req, { ok: true, updatedAt });
      }

      case "get_my_profile": {
        const { data, error } = await admin.from("cinecore_user_profiles").select("*").eq("uid", uid).maybeSingle();
        if (error) throw error;
        if (!data) return json(req, { profile: null });
        return json(req, {
          profile: {
            uid: data.uid,
            email: data.email,
            displayName: data.display_name,
            photoURL: data.photo_url,
            role: data.role,
            specialty: data.specialty,
            phone: data.phone,
            city: data.city,
            bio: data.bio,
            studioName: data.studio_name,
            preferredLanguage: data.preferred_language,
            displayCurrency: data.display_currency,
            onboardingCompleted: Boolean(data.onboarding_completed),
            drivePrompted: Boolean(data.drive_prompted),
            updatedAt: data.updated_at,
          },
        });
      }

      case "complete_onboarding": {
        const p = body.profile && typeof body.profile === "object" && !Array.isArray(body.profile)
          ? (body.profile as Record<string, unknown>)
          : {};
        const role = typeof p.role === "string" && VALID_ROLES.has(p.role) ? p.role : "crew";
        const row = {
          uid,
          email: verifiedEmail || String(p.email || "").slice(0, 200),
          display_name: String(p.displayName || "Filmmaker").slice(0, 120),
          photo_url: sanitizeHttpUrl(p.photoURL, 500),
          role,
          specialty: String(p.specialty || "").slice(0, 120),
          phone: String(p.phone || "").slice(0, 40),
          city: String(p.city || "").slice(0, 120),
          bio: String(p.bio || "").slice(0, 1000),
          studio_name: String(p.studioName || "").slice(0, 120),
          preferred_language: String(p.preferredLanguage || "en-IN").slice(0, 20),
          display_currency: String(p.displayCurrency || "INR").toUpperCase().slice(0, 10),
          onboarding_completed: true,
          drive_prompted: Boolean(p.drivePrompted),
          updated_at: new Date().toISOString(),
        };
        const { error } = await admin.from("cinecore_user_profiles").upsert(row, { onConflict: "uid" });
        if (error) throw error;
        return json(req, {
          profile: {
            uid,
            email: row.email,
            displayName: row.display_name,
            photoURL: row.photo_url,
            role: row.role,
            specialty: row.specialty,
            phone: row.phone,
            city: row.city,
            bio: row.bio,
            studioName: row.studio_name,
            preferredLanguage: row.preferred_language,
            displayCurrency: row.display_currency,
            onboardingCompleted: true,
            drivePrompted: row.drive_prompted,
            updatedAt: row.updated_at,
          },
        });
      }

      case "ensure_invite_code":
      case "rotate_invite_code": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.inviteCodeManage)) {
          return json(req, { error: "Only Director or authorized Producer can manage invite codes." }, 403);
        }
        const invite = await ensureFixedProjectInvite(projectId, uid, action === "rotate_invite_code");
        return json(req, { invite });
      }

      case "toggle_invite_code": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.inviteCodeManage)) {
          return json(req, { error: "Forbidden" }, 403);
        }
        const active = Boolean(body.active);
        const { data, error } = await admin
          .from("cinecore_project_invites")
          .update({ active })
          .eq("project_id", projectId)
          .select("code_hint,rotated_at,active")
          .maybeSingle();
        if (error) throw error;
        if (!data) return json(req, { error: "Invite code not created yet." }, 404);
        return json(req, { invite: { projectId, active: Boolean(data.active), codeHint: data.code_hint, rotatedAt: data.rotated_at } });
      }

      case "request_join_by_code": {
        const rawCode = typeof body.secretCode === "string" ? body.secretCode.trim().toUpperCase() : "";
        if (rawCode.length < 6 || rawCode.length > 32) return json(req, { error: "Invalid secret code format." }, 400);
        const hash = await sha256Hex(rawCode);
        const { data: invite } = await admin.from("cinecore_project_invites").select("project_id,active").eq("code_hash", hash).maybeSingle();
        if (!invite || !invite.active) {
          return json(req, { error: "Secret code is invalid or currently paused." }, 404);
        }
        // Prevent duplicate pending requests from spamming the Director/Producer inbox
        const { data: existingPending } = await admin
          .from("cinecore_join_requests")
          .select("id")
          .eq("project_id", invite.project_id)
          .eq("requester_uid", uid)
          .eq("status", "pending")
          .maybeSingle();
        if (existingPending) {
          return json(req, { ok: true, status: "pending", duplicate: true });
        }
        const { data: prof } = await admin.from("cinecore_user_profiles").select("display_name,email,phone,role,specialty").eq("uid", uid).maybeSingle();
        const reqRole = typeof body.requestedRole === "string" && VALID_ROLES.has(body.requestedRole) ? body.requestedRole : (prof?.role || "crew");
        const safeRole = reqRole === "director" ? "ad_chief" : reqRole; // Nobody can self-request Director master!
        const reqId = `jr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        const { error } = await admin.from("cinecore_join_requests").insert({
          id: reqId,
          project_id: invite.project_id,
          requester_uid: uid,
          requester_name: String(prof?.display_name || "Filmmaker").slice(0, 120),
          requester_email: String(prof?.email || "").slice(0, 200),
          requester_phone: String(prof?.phone || "").slice(0, 40),
          requested_role: safeRole,
          specialty: String(body.specialty || prof?.specialty || "").slice(0, 120),
          message: String(body.message || "").slice(0, 500),
          status: "pending",
        });
        if (error) throw error;
        // Notify project Director + Producers in real time so they can approve right from the navbar bell
        const adminUids = await getProjectAdminUids(invite.project_id, uid);
        const reqName = String(prof?.display_name || "Filmmaker").slice(0, 120);
        await pushNotifications(adminUids, {
          kind: "join_request",
          title: "New Join Request",
          body: `${reqName} requested to join as ${safeRole.replace("_", " ")}`,
          projectId: invite.project_id,
          targetPage: "access",
          actorName: reqName,
          metadata: {
            requestId: reqId,
            requesterUid: uid,
            requesterName: reqName,
            requestedRole: safeRole,
            specialty: String(body.specialty || prof?.specialty || "").slice(0, 120),
          },
        });
        // STRICT CONFIDENTIALITY: NEVER return projectId or title before approval!
        return json(req, { ok: true, status: "pending" });
      }

      case "list_join_requests": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.accessControl)) return json(req, { error: "Forbidden" }, 403);
        const { data, error } = await admin.from("cinecore_join_requests").select("*").eq("project_id", projectId).order("created_at", { ascending: false });
        if (error) throw error;
        return json(req, {
          requests: (data || []).map((r) => ({
            id: r.id,
            projectId: r.project_id,
            requesterUid: r.requester_uid,
            requesterName: r.requester_name,
            requesterEmail: r.requester_email,
            requesterPhone: r.requester_phone,
            requestedRole: r.requested_role,
            specialty: r.specialty,
            message: r.message,
            status: r.status,
            createdAt: r.created_at,
          })),
        });
      }

      case "review_join_request": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const requestId = typeof body.requestId === "string" ? body.requestId : "";
        const decision = body.decision === "approved" ? "approved" : "rejected";
        if (!isSafeSegment(projectId) || !isSafeSegment(requestId)) return json(req, { error: "Invalid parameters" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.accessControl)) return json(req, { error: "Forbidden" }, 403);

        const { data: reqRow } = await admin.from("cinecore_join_requests").select("*").eq("id", requestId).eq("project_id", projectId).maybeSingle();
        if (!reqRow) return json(req, { error: "Join request not found" }, 404);

        const assignedRole = typeof body.assignedRole === "string" && VALID_ROLES.has(body.assignedRole) ? body.assignedRole : reqRow.requested_role;
        if (!access.isOwner && (assignedRole === "director" || assignedRole === "writer")) {
          return json(req, { error: "Only the Director can assign Director or Writer roles." }, 403);
        }

        const { error: updErr } = await admin
          .from("cinecore_join_requests")
          .update({ status: decision, reviewed_by: uid, reviewed_at: new Date().toISOString() })
          .eq("id", requestId)
          .eq("project_id", projectId);
        if (updErr) throw updErr;

        if (decision === "approved") {
          const perms = resolvePerms(assignedRole, body.permissions);
          if (!access.isOwner) { perms.storyAccess = false; perms.mainDraftEdit = false; }
          await admin.from("cinecore_project_members").upsert(
            {
              project_id: projectId,
              user_id: reqRow.requester_uid,
              role: assignedRole,
              specialty: String(body.specialty || reqRow.specialty || "").slice(0, 120),
              permissions: perms,
              status: "active",
              invited_by: uid,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "project_id,user_id" }
          );
        }
        const { data: projMeta } = await admin.from("cinecore_projects").select("title").eq("id", projectId).maybeSingle();
        await pushNotifications([reqRow.requester_uid], {
          kind: "join_decision",
          title: decision === "approved" ? "Access Approved" : "Join Request Declined",
          body:
            decision === "approved"
              ? `You were approved as ${assignedRole.replace("_", " ")} on "${projMeta?.title || "Project"}".`
              : "Your join request was not approved.",
          projectId: decision === "approved" ? projectId : null,
          targetPage: decision === "approved" ? "projects" : "opportunities",
        });
        return json(req, { ok: true, decision });
      }

      case "list_project_members": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.accessControl)) return json(req, { error: "Forbidden" }, 403);
        const { data: mems, error } = await admin.from("cinecore_project_members").select("*").eq("project_id", projectId).order("joined_at", { ascending: true });
        if (error) throw error;
        const uids = (mems || []).map((m) => m.user_id);
        const { data: profs } = uids.length > 0 ? await admin.from("cinecore_user_profiles").select("*").in("uid", uids) : { data: [] };
        const profMap = new Map((profs || []).map((p) => [p.uid, p]));
        return json(req, {
          members: (mems || []).map((m) => {
            const pr = profMap.get(m.user_id);
            return {
              projectId: m.project_id,
              userId: m.user_id,
              role: m.role,
              specialty: m.specialty || pr?.specialty || "",
              permissions: resolvePerms(m.role, m.permissions),
              status: m.status,
              displayName: pr?.display_name || "Member",
              email: pr?.email || "",
              phone: pr?.phone || "",
              city: pr?.city || "",
              studioName: pr?.studio_name || "",
              joinedAt: m.joined_at,
            };
          }),
        });
      }

      case "update_member_role": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const userId = typeof body.userId === "string" ? body.userId : "";
        const role = typeof body.role === "string" && VALID_ROLES.has(body.role) ? body.role : "crew";
        if (!isSafeSegment(projectId) || !isSafeSegment(userId)) return json(req, { error: "Invalid parameters" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.accessControl)) return json(req, { error: "Forbidden" }, 403);
        if (!access.isOwner && (role === "director" || role === "writer" || role === "producer")) {
          return json(req, { error: "Only Director can assign Director, Producer, or Writer roles." }, 403);
        }
        const perms = resolvePerms(role, body.permissions);
        if (!access.isOwner) { perms.storyAccess = false; perms.mainDraftEdit = false; }
        const status = body.status === "suspended" ? "suspended" : "active";
        const { data: updatedMem, error } = await admin
          .from("cinecore_project_members")
          .update({ role, specialty: String(body.specialty || "").slice(0, 120), permissions: perms, status, updated_at: new Date().toISOString() })
          .eq("project_id", projectId)
          .eq("user_id", userId)
          .select("user_id")
          .maybeSingle();
        if (error) throw error;
        if (!updatedMem) return json(req, { error: "Member not found" }, 404);
        return json(req, { ok: true });
      }

      case "remove_member": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const userId = typeof body.userId === "string" ? body.userId : "";
        if (!isSafeSegment(projectId) || !isSafeSegment(userId)) return json(req, { error: "Invalid parameters" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.accessControl)) return json(req, { error: "Forbidden" }, 403);
        await admin.from("cinecore_project_members").delete().eq("project_id", projectId).eq("user_id", userId);
        return json(req, { ok: true });
      }

      case "list_contacts": {
        // STRICT RULE: Contacts directory is accessible ONLY to Director, Producer, and Actor!
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (projectId) {
          const access = await getMemberAccess(uid, projectId);
          if (!access || (!access.isOwner && !access.perms.contactsAccess)) {
            return json(req, { error: "Contacts directory is restricted to Director, Producer, and Actor." }, 403);
          }
        } else {
          const { data: myProf } = await admin.from("cinecore_user_profiles").select("role").eq("uid", uid).maybeSingle();
          if (!myProf || !["director", "producer", "actor"].includes(myProf.role)) {
            return json(req, { error: "Contacts directory is restricted to Director, Producer, and Actor." }, 403);
          }
        }
        const { data: allProfs, error } = await admin
          .from("cinecore_user_profiles")
          .select("uid,display_name,email,phone,city,studio_name,role,specialty")
          .eq("onboarding_completed", true)
          .order("display_name", { ascending: true })
          .limit(300);
        if (error) throw error;
        return json(req, {
          contacts: (allProfs || []).map((p) => ({
            uid: p.uid,
            displayName: p.display_name,
            email: p.email,
            phone: p.phone,
            city: p.city,
            studioName: p.studio_name,
            role: p.role,
            specialty: p.specialty,
          })),
        });
      }

      case "list_script_comments": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        if (!isSafeSegment(projectId)) return json(req, { error: "Invalid projectId" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.scriptComment && !access.perms.scriptRead)) {
          return json(req, { error: "Forbidden" }, 403);
        }
        let q = admin.from("cinecore_script_comments").select("*").eq("project_id", projectId).order("created_at", { ascending: false });
        if (typeof body.sceneId === "string" && isSafeSegment(body.sceneId)) q = q.eq("scene_id", body.sceneId);
        const { data, error } = await q;
        if (error) throw error;
        return json(req, {
          comments: (data || []).map((c) => ({
            id: c.id,
            projectId: c.project_id,
            sceneId: c.scene_id,
            blockId: c.block_id,
            authorUid: c.author_uid,
            authorName: c.author_name,
            authorRole: c.author_role,
            body: c.body,
            resolved: Boolean(c.resolved),
            createdAt: c.created_at,
          })),
        });
      }

      case "add_script_comment": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const sceneId = typeof body.sceneId === "string" ? body.sceneId : "";
        const text = typeof body.body === "string" ? body.body.trim().slice(0, 2000) : "";
        if (!isSafeSegment(projectId) || !isSafeSegment(sceneId) || !text) return json(req, { error: "Invalid comment" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.scriptComment)) return json(req, { error: "Script commenting not allowed for your role." }, 403);
        const { data: prof } = await admin.from("cinecore_user_profiles").select("display_name").eq("uid", uid).maybeSingle();
        const id = `sc_cmt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        const row = {
          id,
          project_id: projectId,
          scene_id: sceneId,
          block_id: typeof body.blockId === "string" && isSafeSegment(body.blockId) ? body.blockId : null,
          author_uid: uid,
          author_name: prof?.display_name || "Team Member",
          author_role: access.role,
          body: text,
          resolved: false,
        };
        const { data, error } = await admin.from("cinecore_script_comments").insert(row).select().single();
        if (error) throw error;
        const adminUids = await getProjectAdminUids(projectId, uid);
        await pushNotifications(adminUids, {
          kind: "script_comment",
          title: "New Script Comment",
          body: `${row.author_name}: "${text.slice(0, 90)}"`,
          projectId,
          targetPage: "screenplay",
          actorName: row.author_name,
          metadata: { sceneId, commentId: data.id },
        });
        return json(req, {
          comment: {
            id: data.id,
            projectId: data.project_id,
            sceneId: data.scene_id,
            blockId: data.block_id,
            authorUid: data.author_uid,
            authorName: data.author_name,
            authorRole: data.author_role,
            body: data.body,
            resolved: false,
            createdAt: data.created_at,
          },
        });
      }

      case "resolve_script_comment": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const commentId = typeof body.commentId === "string" ? body.commentId : "";
        if (!isSafeSegment(projectId) || !isSafeSegment(commentId)) return json(req, { error: "Invalid parameters" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access || (!access.isOwner && !access.perms.scriptComment)) return json(req, { error: "Forbidden" }, 403);
        const { data: updatedCmt, error } = await admin
          .from("cinecore_script_comments")
          .update({ resolved: Boolean(body.resolved) })
          .eq("id", commentId)
          .eq("project_id", projectId)
          .select("id")
          .maybeSingle();
        if (error) throw error;
        if (!updatedCmt) return json(req, { error: "Comment not found" }, 404);
        return json(req, { ok: true });
      }

      case "delete_script_comment": {
        const projectId = typeof body.projectId === "string" ? body.projectId : "";
        const commentId = typeof body.commentId === "string" ? body.commentId : "";
        if (!isSafeSegment(projectId) || !isSafeSegment(commentId)) return json(req, { error: "Invalid parameters" }, 400);
        const access = await getMemberAccess(uid, projectId);
        if (!access) return json(req, { error: "Forbidden" }, 403);
        let q = admin.from("cinecore_script_comments").delete().eq("id", commentId).eq("project_id", projectId);
        if (!access.isOwner) q = q.eq("author_uid", uid);
        const { error: delErr } = await q;
        if (delErr) throw delErr;
        return json(req, { ok: true });
      }

      case "get_artist_profile": {
        // Fetch profile + media rows in parallel, then sign ALL storage paths in ONE batched call (zero N+1)
        const [{ data: prof, error: profErr }, { data: mediaRows, error: mediaErr }] = await Promise.all([
          admin.from("cinecore_artist_profiles").select("*").eq("uid", uid).maybeSingle(),
          admin
            .from("cinecore_artist_media")
            .select("*")
            .eq("owner_id", uid)
            .order("created_at", { ascending: false }),
        ]);
        if (profErr) throw profErr;
        if (mediaErr) throw mediaErr;

        const rows = mediaRows || [];
        const paths = rows
          .map((m) => m.storage_path)
          .filter((p): p is string => typeof p === "string" && p.startsWith(`${uid}/portfolio/`) && !p.includes(".."));

        const urlMap = new Map<string, string>();
        if (paths.length > 0) {
          const { data: signedList } = await admin.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
          for (const item of signedList || []) {
            if (item?.path && item?.signedUrl) urlMap.set(item.path, item.signedUrl);
          }
        }

        const media = rows.map((m) => ({
          id: m.id,
          ownerId: m.owner_id,
          kind: m.media_kind,
          category: m.category,
          title: m.title,
          language: m.language,
          impressionTag: m.impression_tag,
          year: m.year,
          durationSec: m.duration_sec,
          storagePath: m.storage_path,
          url: (m.storage_path && urlMap.get(m.storage_path)) || m.external_url || null,
          externalUrl: m.external_url,
          mimeType: m.mime_type,
          sizeBytes: Number(m.size_bytes || 0),
          caption: m.caption,
          createdAt: m.created_at,
        }));

        if (!prof) return json(req, { profile: null });
        return json(req, {
          profile: {
            uid: prof.uid,
            stageName: prof.stage_name,
            roles: prof.roles || [],
            headline: prof.headline,
            bio: prof.bio,
            city: prof.city,
            languages: prof.languages || [],
            vocalSkills: prof.vocal_skills || [],
            ageRange: prof.age_range,
            height: prof.height,
            availability: prof.availability,
            isPublic: prof.is_public,
            credits: prof.credits || [],
            socialLinks: prof.social_links || {},
            media,
            updatedAt: prof.updated_at,
          },
        });
      }

      case "upsert_artist_profile": {
        const p = body.profile && typeof body.profile === "object" && !Array.isArray(body.profile)
          ? (body.profile as Record<string, unknown>)
          : null;
        if (!p) return json(req, { error: "Missing profile" }, 400);
        if (getUtf8ByteLength(p) > MAX_DELTA_BYTES) {
          return json(req, { error: "Artist profile payload exceeds 512 KB limit" }, 413);
        }
        const rawSocial = p.socialLinks && typeof p.socialLinks === "object" && !Array.isArray(p.socialLinks)
          ? (p.socialLinks as Record<string, unknown>)
          : {};
        const socialLinks: Record<string, string> = {};
        for (const key of ["imdb", "instagram", "youtube", "spotify", "website"]) {
          const cleanUrl = sanitizeHttpUrl(rawSocial[key], 500);
          if (cleanUrl) socialLinks[key] = cleanUrl;
        }
        const credits = Array.isArray(p.credits)
          ? p.credits.slice(0, 100).map((raw) => {
              const c = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
              return {
                id: isSafeSegment(c.id) ? c.id : `crd_${crypto.randomUUID().slice(0, 10)}`,
                projectTitle: String(c.projectTitle || "").slice(0, 180),
                type: String(c.type || "feature_film").slice(0, 40),
                rolePlayed: String(c.rolePlayed || "").slice(0, 120),
                year: String(c.year || "").slice(0, 12),
                directorOrBanner: String(c.directorOrBanner || "").slice(0, 120),
                language: String(c.language || "").slice(0, 40),
                linkUrl: sanitizeHttpUrl(c.linkUrl, 500) || "",
                notes: String(c.notes || "").slice(0, 600),
              };
            })
          : [];
        const row = {
          uid,
          stage_name: String(p.stageName || "").slice(0, 120),
          roles: Array.isArray(p.roles) ? p.roles.slice(0, 12).map((x) => String(x).slice(0, 60)) : [],
          headline: String(p.headline || "").slice(0, 220),
          bio: String(p.bio || "").slice(0, 3000),
          city: String(p.city || "").slice(0, 120),
          languages: Array.isArray(p.languages) ? p.languages.slice(0, 16).map((x) => String(x).slice(0, 40)) : [],
          vocal_skills: Array.isArray(p.vocalSkills) ? p.vocalSkills.slice(0, 30).map((x) => String(x).slice(0, 60)) : [],
          age_range: String(p.ageRange || "").slice(0, 40),
          height: String(p.height || "").slice(0, 40),
          availability: ["available", "on_hold", "booked"].includes(String(p.availability)) ? String(p.availability) : "available",
          is_public: p.isPublic !== false,
          credits,
          social_links: socialLinks,
          updated_at: new Date().toISOString(),
        };
        const { error } = await admin.from("cinecore_artist_profiles").upsert(row, { onConflict: "uid" });
        if (error) throw error;
        return json(req, {
          profile: {
            uid,
            stageName: row.stage_name,
            roles: row.roles,
            headline: row.headline,
            bio: row.bio,
            city: row.city,
            languages: row.languages,
            vocalSkills: row.vocal_skills,
            ageRange: row.age_range,
            height: row.height,
            availability: row.availability,
            isPublic: row.is_public,
            credits: row.credits,
            socialLinks: row.social_links,
            updatedAt: row.updated_at,
          },
        });
      }

      case "create_artist_upload_url": {
        const mediaKind = String(body.mediaKind || "audio");
        if (!["photo", "video", "audio"].includes(mediaKind)) return json(req, { error: "Invalid media kind" }, 400);
        const sizeBytes = Number(body.sizeBytes || 0);
        if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
          return json(req, { error: "File exceeds 25 MB limit." }, 400);
        }
        const mimeType = String(body.mimeType || "").split(";")[0].trim().toLowerCase();
        if (DISALLOWED_MIMES.has(mimeType)) return json(req, { error: "File type not allowed." }, 400);
        const okMime =
          (mediaKind === "photo" && mimeType.startsWith("image/")) ||
          (mediaKind === "audio" && mimeType.startsWith("audio/")) ||
          (mediaKind === "video" && ["video/mp4", "video/webm", "video/quicktime"].includes(mimeType));
        if (!okMime) return json(req, { error: "Unsupported MIME type for selected media kind." }, 400);
        const cleanName = sanitizeFileName(String(body.fileName || "asset"));
        const storagePath = `${uid}/portfolio/${mediaKind}/${crypto.randomUUID()}_${cleanName}`;
        const { data: ticket, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(storagePath);
        if (error || !ticket) throw error || new Error("Failed to create signed upload URL");
        return json(req, { storagePath, token: ticket.token, bucket: BUCKET });
      }

      case "register_artist_media": {
        const kind = String(body.kind || "");
        if (!["photo", "video", "audio"].includes(kind)) return json(req, { error: "Invalid kind" }, 400);
        const expectedPrefix = `${uid}/portfolio/${kind}/`;
        const storagePath = typeof body.storagePath === "string" ? body.storagePath : null;
        if (storagePath && !isValidStoragePath(storagePath, expectedPrefix)) {
          return json(req, { error: "Forbidden or invalid storage path" }, 403);
        }
        const externalUrl = sanitizeHttpUrl(body.externalUrl, 600);
        if (!storagePath && !externalUrl) return json(req, { error: "Storage path or valid URL required" }, 400);

        // Idempotency guard against retried uploads
        if (storagePath) {
          const { data: dup } = await admin
            .from("cinecore_artist_media")
            .select("*")
            .eq("owner_id", uid)
            .eq("storage_path", storagePath)
            .maybeSingle();
          if (dup) {
            const { data: s } = await admin.storage.from(BUCKET).createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);
            return json(req, {
              item: {
                id: dup.id, ownerId: uid, kind: dup.media_kind, category: dup.category, title: dup.title,
                language: dup.language, impressionTag: dup.impression_tag, year: dup.year,
                durationSec: dup.duration_sec, storagePath, url: s?.signedUrl || externalUrl, externalUrl: dup.external_url,
                mimeType: dup.mime_type, sizeBytes: Number(dup.size_bytes || 0), caption: dup.caption,
                createdAt: dup.created_at,
              },
            });
          }
        }

        const id = `am_${crypto.randomUUID().slice(0, 12)}`;
        const row = {
          id,
          owner_id: uid,
          media_kind: kind,
          category: String(body.category || "general").slice(0, 40),
          title: String(body.title || "Untitled").slice(0, 180),
          language: String(body.language || "").slice(0, 40),
          impression_tag: String(body.impressionTag || "").slice(0, 120),
          year: String(body.year || "").slice(0, 12),
          duration_sec: safeNonNegInt(body.durationSec, 36_000),
          bucket: BUCKET,
          storage_path: storagePath,
          external_url: externalUrl,
          mime_type: normalizeMimeType(body.mimeType),
          size_bytes: safeNonNegInt(body.sizeBytes, MAX_FILE_BYTES),
          caption: String(body.caption || "").slice(0, 500),
        };
        const { error } = await admin.from("cinecore_artist_media").insert(row);
        if (error) throw error;
        let url: string | null = externalUrl;
        if (storagePath) {
          const { data: s } = await admin.storage.from(BUCKET).createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);
          url = s?.signedUrl || null;
        }
        return json(req, {
          item: {
            id: row.id, ownerId: uid, kind, category: row.category, title: row.title,
            language: row.language, impressionTag: row.impression_tag, year: row.year,
            durationSec: row.duration_sec, storagePath, url, externalUrl,
            mimeType: row.mime_type, sizeBytes: row.size_bytes, caption: row.caption,
            createdAt: new Date().toISOString(),
          },
        });
      }

      case "delete_artist_orphan": {
        const storagePath = typeof body.storagePath === "string" ? body.storagePath : "";
        const validKind = ["photo", "video", "audio"].some((k) =>
          isValidStoragePath(storagePath, `${uid}/portfolio/${k}/`)
        );
        if (!validKind) return json(req, { error: "Forbidden path" }, 403);
        const { data: registered } = await admin
          .from("cinecore_artist_media")
          .select("id")
          .eq("storage_path", storagePath)
          .maybeSingle();
        if (registered) return json(req, { error: "Cannot cleanup registered portfolio media" }, 409);
        await admin.storage.from(BUCKET).remove([storagePath]);
        return json(req, { ok: true });
      }

      case "delete_artist_media": {
        const mediaId = typeof body.mediaId === "string" ? body.mediaId : "";
        if (!isSafeSegment(mediaId)) return json(req, { error: "Invalid mediaId" }, 400);
        const { data: row } = await admin.from("cinecore_artist_media").select("storage_path, bucket").eq("id", mediaId).eq("owner_id", uid).maybeSingle();
        if (row?.storage_path) {
          const p = String(row.storage_path);
          if (p.startsWith(`${uid}/portfolio/`) && !p.includes("..") && !p.includes("\\")) {
            await admin.storage.from(row.bucket || BUCKET).remove([p]);
          }
        }
        const { error: delErr } = await admin.from("cinecore_artist_media").delete().eq("id", mediaId).eq("owner_id", uid);
        if (delErr) throw delErr;
        return json(req, { ok: true });
      }

      case "list_opportunities": {
        let q = admin.from("cinecore_opportunities").select("*").order("created_at", { ascending: false }).limit(100);
        if (typeof body.category === "string" && body.category && body.category !== "all") {
          q = q.eq("category", body.category.slice(0, 40));
        }
        if (typeof body.language === "string" && body.language && body.language !== "all") {
          q = q.contains("languages", [body.language.slice(0, 40)]);
        }
        const { data: rows, error } = await q;
        if (error) throw error;
        const opportunities = (rows || []).map((r) => ({
          id: r.id,
          ownerUid: r.owner_uid,
          projectId: r.owner_uid === uid ? r.project_id : null,
          showProjectTitle: Boolean(r.show_project_title),
          projectTitlePublic: r.show_project_title ? r.project_title_public : "",
          bannerName: r.banner_name,
          title: r.title,
          category: r.category,
          roleNeeded: r.role_needed,
          languages: r.languages || [],
          city: r.city,
          isRemote: Boolean(r.is_remote),
          payType: r.pay_type,
          budgetAmount: Number(r.budget_amount || 0),
          budgetCurrency: r.budget_currency || "INR",
          deadline: r.deadline,
          description: r.description,
          requirements: r.requirements,
          status: r.status,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }));
        return json(req, { opportunities });
      }

      case "upsert_opportunity": {
        const o = body.opportunity && typeof body.opportunity === "object" ? (body.opportunity as Record<string, unknown>) : null;
        if (!o || !isSafeSegment(o.id) || !String(o.title || "").trim()) return json(req, { error: "Invalid opportunity" }, 400);
        const now = new Date().toISOString();
        const row = {
          id: String(o.id),
          owner_uid: uid,
          project_id: o.projectId && isSafeSegment(o.projectId) ? String(o.projectId) : null,
          show_project_title: Boolean(o.showProjectTitle),
          project_title_public: o.showProjectTitle ? String(o.projectTitlePublic || "").slice(0, 180) : "",
          banner_name: String(o.bannerName || "").slice(0, 120),
          title: String(o.title).slice(0, 180),
          category: String(o.category || "acting").slice(0, 40),
          role_needed: String(o.roleNeeded || "").slice(0, 120),
          languages: Array.isArray(o.languages) ? o.languages.slice(0, 12).map((x) => String(x).slice(0, 40)) : [],
          city: String(o.city || "").slice(0, 120),
          is_remote: Boolean(o.isRemote),
          pay_type: ["paid", "deferred", "rev_share", "indie"].includes(String(o.payType)) ? String(o.payType) : "paid",
          budget_amount: safeNonNegNumber(o.budgetAmount, 1_000_000_000),
          budget_currency: String(o.budgetCurrency || "INR").slice(0, 8).toUpperCase(),
          deadline: String(o.deadline || "").slice(0, 30),
          description: String(o.description || "").slice(0, 3000),
          requirements: String(o.requirements || "").slice(0, 600),
          status: ["open", "shortlisting", "closed"].includes(String(o.status)) ? String(o.status) : "open",
          updated_at: now,
        };
        const { data: existing } = await admin.from("cinecore_opportunities").select("owner_uid").eq("id", row.id).maybeSingle();
        if (existing && existing.owner_uid !== uid) return json(req, { error: "Forbidden" }, 403);
        const { error } = await admin.from("cinecore_opportunities").upsert(row, { onConflict: "id" });
        if (error) throw error;
        return json(req, { opportunity: { ...o, ownerUid: uid, updatedAt: now } });
      }

      case "delete_opportunity": {
        const opportunityId = typeof body.opportunityId === "string" ? body.opportunityId : "";
        if (!isSafeSegment(opportunityId)) return json(req, { error: "Invalid opportunityId" }, 400);
        await admin.from("cinecore_opportunities").delete().eq("id", opportunityId).eq("owner_uid", uid);
        return json(req, { ok: true });
      }

      case "apply_opportunity": {
        const opportunityId = typeof body.opportunityId === "string" ? body.opportunityId : "";
        if (!isSafeSegment(opportunityId)) return json(req, { error: "Invalid opportunityId" }, 400);
        const snapshot = body.portfolioSnapshot && typeof body.portfolioSnapshot === "object" && !Array.isArray(body.portfolioSnapshot)
          ? body.portfolioSnapshot
          : {};
        if (getUtf8ByteLength(snapshot) > MAX_PORTFOLIO_SNAPSHOT_BYTES) {
          return json(req, { error: "Portfolio snapshot exceeds 250 KB limit." }, 413);
        }
        const [{ data: opp }, { data: existingApp }] = await Promise.all([
          admin.from("cinecore_opportunities").select("id, status, owner_uid, title").eq("id", opportunityId).maybeSingle(),
          admin
            .from("cinecore_opportunity_applications")
            .select("id, created_at, status")
            .eq("opportunity_id", opportunityId)
            .eq("applicant_uid", uid)
            .maybeSingle(),
        ]);
        if (!opp) return json(req, { error: "Opportunity not found" }, 404);
        if (opp.status !== "open") return json(req, { error: "Applications are closed for this call." }, 400);
        const now = new Date().toISOString();
        const id = existingApp?.id || `app_${crypto.randomUUID().slice(0, 12)}`;
        const createdAt = existingApp?.created_at || now;
        const status = existingApp?.status || "applied";
        const row = {
          id,
          opportunity_id: opportunityId,
          applicant_uid: uid,
          applicant_name: String(body.applicantName || "").slice(0, 120),
          applicant_email: verifiedEmail || String(body.applicantEmail || "").slice(0, 160),
          applicant_phone: String(body.applicantPhone || "").slice(0, 40),
          cover_note: String(body.coverNote || "").slice(0, 2000),
          attached_media_ids: Array.isArray(body.attachedMediaIds) ? body.attachedMediaIds.slice(0, 20).map((x) => String(x).slice(0, 80)) : [],
          portfolio_snapshot: snapshot,
          status,
          updated_at: now,
        };
        const { error } = await admin
          .from("cinecore_opportunity_applications")
          .upsert(row, { onConflict: "opportunity_id,applicant_uid" });
        if (error) throw error;
        if (opp.owner_uid && opp.owner_uid !== uid) {
          await pushNotifications([opp.owner_uid], {
            kind: "opportunity_application",
            title: "New Casting Application",
            body: `${row.applicant_name || "An artist"} applied to "${opp.title || "your call"}"`,
            targetPage: "opportunities",
            actorName: row.applicant_name,
            metadata: { opportunityId, applicationId: id },
          });
        }
        return json(req, {
          application: {
            id, opportunityId, applicantUid: uid,
            applicantName: row.applicant_name, applicantEmail: row.applicant_email,
            applicantPhone: row.applicant_phone, coverNote: row.cover_note,
            attachedMediaIds: row.attached_media_ids, portfolioSnapshot: row.portfolio_snapshot,
            status, createdAt, updatedAt: now,
          },
        });
      }

      case "list_my_applications": {
        const { data: rows, error } = await admin
          .from("cinecore_opportunity_applications")
          .select("*")
          .eq("applicant_uid", uid)
          .order("created_at", { ascending: false });
        if (error) throw error;
        return json(req, {
          applications: (rows || []).map((r) => ({
            id: r.id, opportunityId: r.opportunity_id, applicantUid: r.applicant_uid,
            applicantName: r.applicant_name, applicantEmail: r.applicant_email,
            applicantPhone: r.applicant_phone, coverNote: r.cover_note,
            attachedMediaIds: r.attached_media_ids || [], portfolioSnapshot: r.portfolio_snapshot || {},
            status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
          })),
        });
      }

      case "list_opportunity_applicants": {
        const opportunityId = typeof body.opportunityId === "string" ? body.opportunityId : "";
        if (!isSafeSegment(opportunityId)) return json(req, { error: "Invalid opportunityId" }, 400);
        const [{ data: opp }, { data: rows, error }] = await Promise.all([
          admin.from("cinecore_opportunities").select("owner_uid").eq("id", opportunityId).maybeSingle(),
          admin
            .from("cinecore_opportunity_applications")
            .select("*")
            .eq("opportunity_id", opportunityId)
            .order("created_at", { ascending: false }),
        ]);
        if (!opp || opp.owner_uid !== uid) return json(req, { error: "Forbidden" }, 403);
        if (error) throw error;

        // Collect all valid storage paths across ALL applicants and sign in ONE batched call (zero N+1)
        const rawRows = rows || [];
        const allPaths: string[] = [];
        const parsedSnaps = rawRows.map((r) => {
          const snap = (r.portfolio_snapshot && typeof r.portfolio_snapshot === "object"
            ? { ...(r.portfolio_snapshot as Record<string, unknown>) }
            : {}) as { attachedMedia?: Array<Record<string, unknown>> };
          if (Array.isArray(snap.attachedMedia)) {
            snap.attachedMedia = snap.attachedMedia.map((m) => ({ ...m }));
            for (const m of snap.attachedMedia) {
              const p = typeof m.storagePath === "string" ? m.storagePath : "";
              if (p.startsWith(`${r.applicant_uid}/portfolio/`) && !p.includes("..") && !p.includes("\\")) {
                allPaths.push(p);
              }
            }
          }
          return snap;
        });

        const urlMap = new Map<string, string>();
        if (allPaths.length > 0) {
          const { data: signedList } = await admin.storage.from(BUCKET).createSignedUrls(allPaths, SIGNED_URL_TTL_SECONDS);
          for (const item of signedList || []) {
            if (item?.path && item?.signedUrl) urlMap.set(item.path, item.signedUrl);
          }
        }

        const applications = rawRows.map((r, idx) => {
          const snap = parsedSnaps[idx];
          if (Array.isArray(snap.attachedMedia)) {
            for (const m of snap.attachedMedia) {
              const p = typeof m.storagePath === "string" ? m.storagePath : "";
              const signed = urlMap.get(p);
              if (signed) m.url = signed;
            }
          }
          return {
            id: r.id, opportunityId: r.opportunity_id, applicantUid: r.applicant_uid,
            applicantName: r.applicant_name, applicantEmail: r.applicant_email,
            applicantPhone: r.applicant_phone, coverNote: r.cover_note,
            attachedMediaIds: r.attached_media_ids || [], portfolioSnapshot: snap,
            status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
          };
        });
        return json(req, { applications });
      }

      case "review_opportunity_application": {
        const applicationId = typeof body.applicationId === "string" ? body.applicationId : "";
        const status = String(body.status || "");
        if (!isSafeSegment(applicationId) || !["applied", "shortlisted", "audition", "selected", "declined"].includes(status)) {
          return json(req, { error: "Invalid status update" }, 400);
        }
        const { data: app } = await admin.from("cinecore_opportunity_applications").select("opportunity_id, applicant_uid").eq("id", applicationId).maybeSingle();
        if (!app) return json(req, { error: "Not found" }, 404);
        const { data: opp } = await admin.from("cinecore_opportunities").select("owner_uid, title").eq("id", app.opportunity_id).maybeSingle();
        if (!opp || opp.owner_uid !== uid) return json(req, { error: "Forbidden" }, 403);
        await admin.from("cinecore_opportunity_applications").update({ status, updated_at: new Date().toISOString() }).eq("id", applicationId);
        if (app.applicant_uid && app.applicant_uid !== uid) {
          await pushNotifications([app.applicant_uid], {
            kind: "application_status",
            title: "Application Updated",
            body: `"${opp.title || "Casting Call"}" status changed to ${status}.`,
            targetPage: "opportunities",
            metadata: { opportunityId: app.opportunity_id, applicationId, status },
          });
        }
        return json(req, { ok: true });
      }

      case "withdraw_application": {
        const applicationId = typeof body.applicationId === "string" ? body.applicationId : "";
        if (!isSafeSegment(applicationId)) return json(req, { error: "Invalid applicationId" }, 400);
        await admin.from("cinecore_opportunity_applications").delete().eq("id", applicationId).eq("applicant_uid", uid);
        return json(req, { ok: true });
      }

      case "list_notifications": {
        const { data: rows, error } = await admin
          .from("cinecore_notifications")
          .select("*")
          .eq("recipient_uid", uid)
          .order("created_at", { ascending: false })
          .limit(50);
        if (error) throw error;
        const notifications = (rows || []).map((r) => ({
          id: r.id,
          recipientUid: r.recipient_uid,
          kind: r.kind,
          title: r.title,
          body: r.body,
          projectId: r.project_id,
          targetPage: r.target_page,
          actorName: r.actor_name,
          metadata: r.metadata || {},
          isRead: Boolean(r.is_read),
          createdAt: r.created_at,
        }));
        const unreadCount = notifications.reduce((sum, n) => sum + (n.isRead ? 0 : 1), 0);
        return json(req, { notifications, unreadCount });
      }

      case "mark_notifications_read": {
        if (body.all === true) {
          const { error } = await admin
            .from("cinecore_notifications")
            .update({ is_read: true })
            .eq("recipient_uid", uid)
            .eq("is_read", false);
          if (error) throw error;
          return json(req, { ok: true });
        }
        const ids = Array.isArray(body.notificationIds)
          ? body.notificationIds.filter((x): x is string => isSafeSegment(x)).slice(0, 50)
          : [];
        if (ids.length > 0) {
          const { error } = await admin
            .from("cinecore_notifications")
            .update({ is_read: true })
            .eq("recipient_uid", uid)
            .in("id", ids);
          if (error) throw error;
        }
        return json(req, { ok: true });
      }

      case "clear_read_notifications": {
        const { error } = await admin
          .from("cinecore_notifications")
          .delete()
          .eq("recipient_uid", uid)
          .eq("is_read", true);
        if (error) throw error;
        return json(req, { ok: true });
      }

      case "delete_account": {
        if (body.confirm !== "DELETE_MY_DATA") {
          return json(req, { error: "Confirmation token required." }, 400);
        }
        // Fetch Storage object paths for project media + personal artist portfolio media in parallel
        const [{ data: mediaRows, error: listErr }, { data: artistMediaRows, error: artistListErr }] = await Promise.all([
          admin.from("cinecore_media").select("storage_path").eq("owner_id", uid),
          admin.from("cinecore_artist_media").select("storage_path").eq("owner_id", uid),
        ]);
        if (listErr) throw listErr;
        if (artistListErr) throw artistListErr;

        const paths = [...(mediaRows || []), ...(artistMediaRows || [])]
          .map((m) => String(m.storage_path || ""))
          .filter((p) => p.startsWith(`${uid}/`) && !p.includes("..") && !p.includes("\\"));
        await removeStoragePathsBatched(BUCKET, paths);

        // Delete ALL user-owned child rows across all tables in parallel, then projects
        const childDeletes = await Promise.all([
          admin.from("cinecore_opportunity_applications").delete().eq("applicant_uid", uid),
          admin.from("cinecore_opportunities").delete().eq("owner_uid", uid),
          admin.from("cinecore_artist_media").delete().eq("owner_id", uid),
          admin.from("cinecore_artist_profiles").delete().eq("uid", uid),
          admin.from("cinecore_script_comments").delete().eq("author_uid", uid),
          admin.from("cinecore_join_requests").delete().eq("requester_uid", uid),
          admin.from("cinecore_project_members").delete().eq("user_id", uid),
          admin.from("cinecore_scenes").delete().eq("owner_id", uid),
          admin.from("cinecore_documents").delete().eq("owner_id", uid),
          admin.from("cinecore_drive_cursors").delete().eq("owner_id", uid),
          admin.from("cinecore_doc_links").delete().eq("owner_id", uid),
          admin.from("cinecore_project_snapshots").delete().eq("owner_id", uid),
          admin.from("cinecore_media").delete().eq("owner_id", uid),
          admin.from("cinecore_user_profiles").delete().eq("uid", uid),
          admin.from("cinecore_notifications").delete().eq("recipient_uid", uid),
        ]);
        for (const res of childDeletes) {
          if (res.error) console.error("cinecore-sync delete_account child warning:", res.error.message);
        }
        const { error: delProjErr } = await admin.from("cinecore_projects").delete().eq("owner_id", uid);
        if (delProjErr) throw delProjErr;
        return json(req, { ok: true, deletedMedia: paths.length });
      }

      default:
        return json(req, { error: `Unknown action: ${action}` }, 400);
    }
  } catch (err) {
    console.error("cinecore-sync error:", action, err);
    if (err instanceof HttpError) {
      return json(req, { error: err.message }, err.status);
    }
    return json(req, { error: "Database or storage operation failed." }, 500);
  }
});
