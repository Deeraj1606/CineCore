import { FormEvent, ReactNode, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { useAiLock } from '../../services/aiLock';
import { useCineCoreStore } from '../../store/useCineCoreStore';
import { Badge, Button, Input } from './ui';

export function AiPinGate({
  featureName,
  modelLabel,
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (unlock(pin)) {
      setPin('');
      setWrongPin(false);
      showToast('AI features unlocked for this session.', 'success');
    } else {
      setWrongPin(true);
    }
  };

  if (!unlocked) {
    return (
      <section className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)]/80 p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] flex items-center justify-center shrink-0">
              <Lock className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                {featureName}
              </div>
              <div className="text-[10px] text-[var(--ink-muted)]">
                Locked to prevent API charges
              </div>
            </div>
          </div>
          {modelLabel && <Badge tone="neutral">{modelLabel}</Badge>}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <Input
            type="password"
            inputMode="numeric"
            maxLength={8}
            placeholder="Enter PIN"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              if (wrongPin) setWrongPin(false);
            }}
            className="text-xs font-mono-ui tracking-[0.25em]"
            aria-label="AI unlock PIN"
          />
          <Button type="submit" size="sm" variant="primary" className="shrink-0">
            <Unlock className="w-3 h-3" /> Unlock
          </Button>
        </form>

        {wrongPin && (
          <p className="text-[10px] font-medium text-red-600 dark:text-red-400">
            Incorrect PIN. AI features remain locked.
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
            showToast('All AI features locked.', 'info');
          }}
          className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <Lock className="w-2.5 h-2.5" /> Lock AI features
        </button>
      </div>
    </div>
  );
}
