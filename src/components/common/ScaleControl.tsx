import { useEffect, useState } from 'react';
import { applyScale, getCurrentScale, saveScale, SCALE_STEPS } from '../../utils/displayScale';

/** 화면 크기 조절 (가−/가+). 스탠바이미 같은 큰 화면용, 기기별로 저장됨 */
export function ScaleControl({ onClick }: { onClick?: () => void }) {
  const [scale, setScale] = useState<number>(() => getCurrentScale());

  useEffect(() => {
    const h = (e: Event) => setScale((e as CustomEvent<number>).detail);
    window.addEventListener('hdp-ui-scale', h);
    return () => window.removeEventListener('hdp-ui-scale', h);
  }, []);

  const step = (dir: 1 | -1) => {
    onClick?.();
    const idx = SCALE_STEPS.findIndex((s) => s >= scale - 0.001);
    const cur = idx === -1 ? SCALE_STEPS.length - 1 : idx;
    const next = SCALE_STEPS[Math.max(0, Math.min(SCALE_STEPS.length - 1, cur + dir))];
    saveScale(next);
    applyScale(next);
  };

  const btn =
    'flex h-10 w-10 items-center justify-center text-[#B4BCCF] transition-colors hover:text-[#F3F4F6] disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A84B]';

  return (
    <div
      role="group"
      aria-label={`화면 크기 ${Math.round(scale * 100)}%`}
      className="hidden items-center border border-[#283044] bg-[#141824] md:flex"
    >
      <button
        type="button"
        className={btn}
        onClick={() => step(-1)}
        disabled={scale <= SCALE_STEPS[0]}
        aria-label="화면 작게"
        title="화면 작게"
      >
        <span className="text-xs font-bold">가−</span>
      </button>
      <span className="hidden w-11 text-center font-mono text-[11px] tabular-nums text-[#8B93A7] sm:inline">
        {Math.round(scale * 100)}%
      </span>
      <button
        type="button"
        className={btn}
        onClick={() => step(1)}
        disabled={scale >= SCALE_STEPS[SCALE_STEPS.length - 1]}
        aria-label="화면 크게"
        title="화면 크게"
      >
        <span className="text-sm font-bold">가+</span>
      </button>
    </div>
  );
}
