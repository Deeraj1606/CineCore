import { useEffect, useState } from 'react';

/**
 * Prototype cost-guard PIN for all Gemini AI features.
 * Note: Client-side PIN locking prevents accidental API calls during prototyping,
 * not determined attackers inspecting frontend code. For production, enforce auth
 * and rate limits on a backend / Supabase Edge Function.
 */
const AI_UNLOCK_PIN = '0303';
const SESSION_KEY = 'cinecore_ai_unlocked';

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function isAiUnlocked(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function unlockAi(pin: string): boolean {
  if (pin.trim() !== AI_UNLOCK_PIN) return false;
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
  notify();
  return true;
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
    throw new Error('AI features are locked to prevent API charges. Unlock with your PIN first.');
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
