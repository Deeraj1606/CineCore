import { useEffect, useState } from 'react';

/**
 * Session-scoped client access gate for optional AI tools.
 * Note: For public multi-user production billing, enforce authentication
 * and quotas on a server-side Edge Function.
 */
const PIN_SALT = 'cinecore_ai_gate_v1:';
const EXPECTED_PIN_SHA256 = 'b76e2579cfe6e1dcf33304bd210ed7c8c52039c13d443556a12053c018e8f9ad';
const SESSION_KEY = 'cinecore_ai_unlocked';

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isAiUnlocked(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export async function unlockAi(pin: string): Promise<boolean> {
  try {
    const hash = await sha256Hex(`${PIN_SALT}${pin.trim()}`);
    if (hash !== EXPECTED_PIN_SHA256) return false;
    sessionStorage.setItem(SESSION_KEY, '1');
    notify();
    return true;
  } catch {
    return false;
  }
}

export function lockAi(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
  notify();
}

export function assertAiUnlocked(): void {
  if (!isAiUnlocked()) {
    throw new Error('AI Studio is locked. Enter your access PIN to unlock.');
  }
}

export function subscribeAiLock(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAiLock() {
  const [unlocked, setUnlocked] = useState<boolean>(() => isAiUnlocked());

  useEffect(() => {
    return subscribeAiLock(() => setUnlocked(isAiUnlocked()));
  }, []);

  return {
    unlocked,
    unlock: unlockAi,
    lock: lockAi,
  };
}
