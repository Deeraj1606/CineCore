const OUTBOX_PREFIX = 'cinecore_sync_outbox_v1:';
const BACKOFF_MS = [2000, 5000, 15000, 30000];

export interface OutboxEntry {
  projectId: string;
  attempts: number;
  nextAttemptAt: number;
}

const outboxMemoryCache = new Map<string, OutboxEntry[]>();

function readOutbox(uid: string): OutboxEntry[] {
  if (!uid || typeof localStorage === 'undefined') return [];
  const cached = outboxMemoryCache.get(uid);
  if (cached) return cached;
  try {
    const raw = localStorage.getItem(`${OUTBOX_PREFIX}${uid}`);
    if (!raw) {
      outboxMemoryCache.set(uid, []);
      return [];
    }
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : [];
    outboxMemoryCache.set(uid, list);
    return list;
  } catch {
    return [];
  }
}

function writeOutbox(uid: string, list: OutboxEntry[]): void {
  if (!uid || typeof localStorage === 'undefined') return;
  outboxMemoryCache.set(uid, list);
  try {
    if (list.length === 0) localStorage.removeItem(`${OUTBOX_PREFIX}${uid}`);
    else localStorage.setItem(`${OUTBOX_PREFIX}${uid}`, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function enqueueProjectSync(uid: string, projectId: string): OutboxEntry {
  const list = readOutbox(uid);
  const existing = list.find((e) => e.projectId === projectId);
  const attempts = Math.min((existing?.attempts || 0) + 1, BACKOFF_MS.length);
  const delay = BACKOFF_MS[attempts - 1];
  const entry: OutboxEntry = {
    projectId,
    attempts,
    nextAttemptAt: Date.now() + delay,
  };
  writeOutbox(
    uid,
    [...list.filter((e) => e.projectId !== projectId), entry]
  );
  return entry;
}

export function removeFromOutbox(uid: string, projectId: string): void {
  const list = readOutbox(uid);
  const next = list.filter((e) => e.projectId !== projectId);
  if (next.length !== list.length) writeOutbox(uid, next);
}

export function getDueOutboxProjectIds(uid: string, ignoreBackoff = false): string[] {
  const now = Date.now();
  return readOutbox(uid)
    .filter((e) => ignoreBackoff || e.nextAttemptAt <= now)
    .map((e) => e.projectId);
}

export function getNextBackoffDelay(uid: string): number | null {
  const list = readOutbox(uid);
  if (list.length === 0) return null;
  const earliest = Math.min(...list.map((e) => e.nextAttemptAt));
  return Math.max(1000, earliest - Date.now());
}

export function clearOutbox(uid: string): void {
  writeOutbox(uid, []);
}
