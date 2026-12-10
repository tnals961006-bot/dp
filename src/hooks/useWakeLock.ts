import { useEffect, useState } from 'react';

/** TV와 두 폰에서 보이는 동안만 화면 잠금을 방지한다. 브라우저가 거절해도 경기는 계속된다. */
export function useWakeLock(enabled: boolean): { isActive: boolean } {
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !navigator.wakeLock?.request) {
      setIsActive(false);
      return;
    }

    let cancelled = false;
    let pending = false;
    let sentinel: WakeLockSentinel | null = null;
    const release = () => {
      const lock = sentinel;
      sentinel = null;
      if (lock && !lock.released) void lock.release().catch(() => {});
    };
    const acquire = async () => {
      if (cancelled || pending || document.visibilityState !== 'visible' ||
          (sentinel && !sentinel.released)) return;
      pending = true;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled || document.visibilityState !== 'visible') {
          await lock.release();
          return;
        }
        sentinel = lock;
        setIsActive(!lock.released);
        lock.addEventListener('release', () => {
          if (sentinel !== lock) return;
          sentinel = null;
          if (!cancelled) setIsActive(false);
        }, { once: true });
      } catch {
        if (!cancelled) setIsActive(false);
      } finally {
        pending = false;
      }
    };
    const hide = () => {
      release();
      setIsActive(false);
    };
    const sync = () => {
      if (document.visibilityState === 'visible') void acquire();
      else hide();
    };

    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', sync);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', sync);
      release();
    };
  }, [enabled]);

  return { isActive };
}
