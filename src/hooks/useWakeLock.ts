import { useEffect, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

interface NavigatorWakeLockCapable {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keeps the screen awake on StandbyME / TV / Tablet when running as DISPLAY.
 * Safely no-ops on unsupported browsers or restricted iframe contexts.
 */
export function useWakeLock(enabled: boolean): { isActive: boolean } {
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined') {
      setIsActive(false);
      return;
    }

    const nav = navigator as unknown as NavigatorWakeLockCapable;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      setIsActive(false);
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const acquire = async () => {
      try {
        const lock = await nav.wakeLock?.request('screen');
        if (!lock) return;
        if (cancelled) {
          await lock.release().catch(() => undefined);
          return;
        }
        sentinel = lock;
        setIsActive(true);
        lock.addEventListener?.('release', () => {
          if (!cancelled) setIsActive(false);
        });
      } catch {
        if (!cancelled) setIsActive(false);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      setIsActive(false);
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => undefined);
      }
    };
  }, [enabled]);

  return { isActive };
}
