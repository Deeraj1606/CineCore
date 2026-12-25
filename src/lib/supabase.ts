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

export interface CineCoreSyncOptions {
  forceRefreshToken?: boolean;
  /** Assert that the currently signed-in Firebase UID matches before/during the request */
  expectedUid?: string;
}

/**
 * Calls the `cinecore-sync` Supabase Edge Function with the signed-in Firebase user's
 * ID token. The Edge Function verifies the RS256 Google/Firebase JWT directly via
 * JWKS (100% Free Tier — no Firebase Blaze / Blocking Functions required) and
 * scopes every Postgres & Storage operation strictly to the verified `sub` UID.
 */
export async function callCineCoreSync<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
  opts?: CineCoreSyncOptions
): Promise<T> {
  if (!isSupabaseConfigured || !CINECORE_SYNC_URL) {
    throw new Error('Supabase is not configured. Check VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY.');
  }

  const execute = async (forceRefresh: boolean): Promise<{ res: Response; requestUid: string }> => {
    const user = auth?.currentUser;
    if (!user) {
      throw new Error('Sign in with Firebase first to sync with Supabase.');
    }
    const requestUid = user.uid;
    if (opts?.expectedUid && requestUid !== opts.expectedUid) {
      throw new Error('Active account changed — cancelled stale sync request.');
    }

    const idToken = await user.getIdToken(forceRefresh);
    // Re-verify active user after async token retrieval in case of rapid account switch / sign-out
    if (auth?.currentUser?.uid !== requestUid) {
      throw new Error('Active account changed — cancelled stale sync request.');
    }

    const res = await fetch(CINECORE_SYNC_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabasePublishableKey,
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ action, ...payload }),
    });
    return { res, requestUid };
  };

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
}

export { supabaseUrl, supabasePublishableKey };
