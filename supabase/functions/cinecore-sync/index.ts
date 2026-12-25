import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

// Immutable GCP/Firebase project ID must stay set via FIREBASE_PROJECT_ID secret (falls back to existing project).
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
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per file (free-tier safe)
const MAX_COUNT_BOUND = 10_000_000;
const SIGNED_URL_TTL_SECONDS = 3600;
const DELETE_BATCH_SIZE = 100;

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
    headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
  });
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

async function verifyFirebaseUser(req: Request): Promise<string> {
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
  return uid;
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }
  if (req.method !== "POST") {
    return json(req, { error: "Method not allowed" }, 405);
  }

  let uid: string;
  try {
    uid = await verifyFirebaseUser(req);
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

  if (rawBody.length > MAX_REQUEST_BYTES || encoder.encode(rawBody).byteLength > MAX_REQUEST_BYTES) {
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
        const { data, error } = await admin
          .from("cinecore_projects")
          .select("data, updated_at")
          .eq("owner_id", uid)
          .order("updated_at", { ascending: false });
        if (error) throw error;
        return json(req, { projects: (data || []).map((r) => r.data).filter(Boolean) });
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

      case "delete_account": {
        if (body.confirm !== "DELETE_MY_DATA") {
          return json(req, { error: "Confirmation token required." }, 400);
        }
        // Remove all Storage objects owned by this UID in batches
        const { data: mediaRows, error: listErr } = await admin
          .from("cinecore_media")
          .select("storage_path")
          .eq("owner_id", uid);
        if (listErr) throw listErr;
        const paths = (mediaRows || [])
          .map((m) => String(m.storage_path || ""))
          .filter((p) => p.startsWith(`${uid}/`));
        for (let i = 0; i < paths.length; i += DELETE_BATCH_SIZE) {
          await admin.storage.from(BUCKET).remove(paths.slice(i, i + DELETE_BATCH_SIZE));
        }
        // Delete child rows then projects strictly scoped to verified UID
        await admin.from("cinecore_doc_links").delete().eq("owner_id", uid);
        await admin.from("cinecore_project_snapshots").delete().eq("owner_id", uid);
        await admin.from("cinecore_media").delete().eq("owner_id", uid);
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
