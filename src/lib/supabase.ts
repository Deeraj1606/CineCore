import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { auth } from './firebase';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);
export const CINECORE_MEDIA_BUCKET = 'cinecore-media';
export const CINECORE_SYNC_URL = supabaseUrl ? `${supabaseUrl}/functions/v1/cinecore-sync` : '';

/**
 * Plain Supabase client (no Firebase JWT header) used strictly for signed Storage
 * uploads authorized by one-time tokens minted by the `cinecore-sync` Edge Function.
 */
export const supabaseStorage: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

const SYNC_TIMEOUT_MS = 15_000;
const DEDUPE_READ_ACTIONS = new Set([
  'whoami',
  'list_projects',
  'list_media',
  'list_doc_links',
  'list_scene_deltas',
  'get_drive_cursor',
  'get_my_profile',
  'list_project_members',
  'list_join_requests',
  'list_contacts',
  'list_script_comments',
  'get_artist_profile',
  'list_opportunities',
  'list_my_applications',
  'list_opportunity_applicants',
  'list_notifications',
]);
const inFlightReads = new Map<string, Promise<unknown>>();

export interface CineCoreSyncOptions {
  forceRefreshToken?: boolean;
  /** Assert that the currently signed-in Firebase UID matches before/during the request */
  expectedUid?: string;
  timeoutMs?: number;
}

/**
 * Calls the `cinecore-sync` Supabase Edge Function with the signed-in Firebase user's
 * ID token. Enforces bounded AbortController timeouts and deduplicates identical
 * concurrent read calls to eliminate duplicate cold-start spikes.
 */
export async function callCineCoreSync<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
  opts?: CineCoreSyncOptions
): Promise<T> {
  if (!isSupabaseConfigured || !CINECORE_SYNC_URL) {
    throw new Error('Cloud sync is not configured.');
  }

  const currentUid = auth?.currentUser?.uid || '';
  const dedupeKey =
    !opts?.forceRefreshToken && DEDUPE_READ_ACTIONS.has(action)
      ? `${currentUid}:${action}:${JSON.stringify(payload)}`
      : null;

  if (dedupeKey) {
    const existing = inFlightReads.get(dedupeKey);
    if (existing) return existing as Promise<T>;
  }

  const timeoutMs = opts?.timeoutMs ?? SYNC_TIMEOUT_MS;

  const execute = async (forceRefresh: boolean): Promise<{ res: Response; requestUid: string }> => {
    const user = auth?.currentUser;
    if (!user) {
      throw new Error('Sign in to sync your projects.');
    }
    const requestUid = user.uid;
    if (opts?.expectedUid && requestUid !== opts.expectedUid) {
      throw new Error('Active account changed — cancelled stale sync request.');
    }

    const idToken = await user.getIdToken(forceRefresh);
    if (auth?.currentUser?.uid !== requestUid) {
      throw new Error('Active account changed — cancelled stale sync request.');
    }

    const ctrl = new AbortController();
    const timer = globalThis.setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(CINECORE_SYNC_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabasePublishableKey,
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ action, ...payload }),
        signal: ctrl.signal,
      });
      return { res, requestUid };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new Error('Connection timed out — edits remain saved on this device.');
      }
      throw err;
    } finally {
      globalThis.clearTimeout(timer);
    }
  };

  const run = (async (): Promise<T> => {
    let { res, requestUid } = await execute(Boolean(opts?.forceRefreshToken));

    // Retry once with a force-refreshed Firebase ID token if a 401 occurs and the account is unchanged
    if (res.status === 401 && !opts?.forceRefreshToken && auth?.currentUser?.uid === requestUid) {
      const retried = await execute(true);
      res = retried.res;
      requestUid = retried.requestUid;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string })?.error || `Supabase sync failed (HTTP ${res.status})`);
    }
    return data as T;
  })();

  if (dedupeKey) {
    inFlightReads.set(dedupeKey, run);
    try {
      return await run;
    } finally {
      inFlightReads.delete(dedupeKey);
    }
  }
  return run;
}

export { supabaseUrl, supabasePublishableKey };
