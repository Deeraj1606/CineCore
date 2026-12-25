import { FormEvent, ReactNode, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { useAiLock } from '../../services/aiLock';
import { useCineCoreStore } from '../../store/useCineCoreStore';
import { Button, Input } from './ui';

export function AiPinGate({
  featureName,
  children,
}: {
  featureName: string;
  modelLabel?: string;
  children: ReactNode;
}) {
  const { unlocked, unlock, lock } = useAiLock();
  const showToast = useCineCoreStore((s) => s.showToast);
  const [pin, setPin] = useState('');
  const [wrongPin, setWrongPin] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setChecking(true);
    const ok = await unlock(pin);
    setChecking(false);
    if (ok) {
      setPin('');
      setWrongPin(false);
      showToast('AI Studio unlocked for this session.', 'success');
    } else {
      setWrongPin(true);
    }
  };

  if (!unlocked) {
    return (
      <section className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)]/80 p-4 space-y-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--ink-primary)] truncate">
              {featureName}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">
              Enter your access PIN to continue
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <Input
            type="password"
            inputMode="numeric"
            maxLength={12}
            autoComplete="off"
            placeholder="Access PIN"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              if (wrongPin) setWrongPin(false);
            }}
            className="text-xs font-mono-ui tracking-[0.25em]"
            aria-label="Access PIN"
          />
          <Button type="submit" size="sm" variant="primary" disabled={checking || !pin.trim()} className="shrink-0">
            <Unlock className="w-3 h-3" /> Unlock
          </Button>
        </form>

        {wrongPin && (
          <p className="text-[11px] font-medium text-red-500">
            Incorrect PIN. Please try again.
          </p>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-1.5">
      {children}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            lock();
            showToast('AI Studio locked.', 'info');
          }}
          className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <Lock className="w-2.5 h-2.5" /> Lock AI Studio
        </button>
      </div>
    </div>
  );
}
