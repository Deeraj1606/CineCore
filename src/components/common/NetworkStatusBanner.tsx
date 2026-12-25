import { useEffect, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useCineCoreStore } from '../../store/useCineCoreStore';
import { getDueOutboxProjectIds } from '../../utils/syncQueue';

export function NetworkStatusBanner() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [justRestored, setJustRestored] = useState(false);

  useEffect(() => {
    let restoreTimer: ReturnType<typeof globalThis.setTimeout> | null = null;

    const handleOffline = () => {
      if (restoreTimer) globalThis.clearTimeout(restoreTimer);
      setJustRestored(false);
      setOnline(false);
    };

    const handleOnline = () => {
      setOnline(true);
      setJustRestored(true);
      const { activeOwnerUid, syncActiveProjectToCloud } = useCineCoreStore.getState();
      if (activeOwnerUid) {
        const queued = getDueOutboxProjectIds(activeOwnerUid, true);
        if (queued.length > 0) {
          queued.forEach((projectId) => {
            void syncActiveProjectToCloud({ silent: true, projectId, expectedUid: activeOwnerUid });
          });
        } else {
          void syncActiveProjectToCloud({ silent: true, expectedUid: activeOwnerUid });
        }
      }
      restoreTimer = globalThis.setTimeout(() => setJustRestored(false), 2600);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      if (restoreTimer) globalThis.clearTimeout(restoreTimer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (online && !justRestored) return null;

  return (
    <div
      className="no-print fixed bottom-[78px] md:bottom-5 left-1/2 -translate-x-1/2 max-w-[92vw] z-50 px-4 py-2 rounded-full border border-[var(--border-strong)] apple-glass shadow-xl flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)] animate-enter whitespace-nowrap"
      role="status"
      aria-live="polite"
    >
      {online ? (
        <>
          <Wifi className="w-3.5 h-3.5 text-[#30d158] shrink-0" />
          <span>Back online — saving changes</span>
        </>
      ) : (
        <>
          <WifiOff className="w-3.5 h-3.5 text-[#ff9f0a] shrink-0" />
          <span>Signal lost — edits stay safe on this device</span>
          <a
            href="/offline.html"
            className="text-[var(--accent-primary)] hover:underline font-semibold ml-1"
          >
            Details
          </a>
        </>
      )}
    </div>
  );
}
