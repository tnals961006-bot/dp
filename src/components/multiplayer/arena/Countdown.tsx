import { useEffect, useRef, useState } from 'react';

/** 대기실 → 게임으로 넘어가는 순간을 잡아 카운트다운을 켬 */
export function useCountdownOnStart(stage: string | undefined): [boolean, () => void] {
  const prev = useRef(stage);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (prev.current === 'lobby' && stage === 'game') setOn(true);
    prev.current = stage;
  }, [stage]);
  return [on, () => setOn(false)];
}

const STEPS = ['3', '2', '1', '시작'] as const;

/**
 * 화면 전체를 덮는 3 · 2 · 1 · 시작
 * - TV: unit에 무대 단위(var(--u))를 넘겨 크기를 맞춤
 * - 폰: unit 없이 화면 크기(vmin) 기준
 */
export function CountdownOverlay({
  onTick,
  onStart,
  onDone,
  unit = '1.6vmin',
}: {
  onTick?: (n: number) => void;
  onStart?: () => void;
  onDone: () => void;
  unit?: string;
}) {
  const [i, setI] = useState(0);
  const cbs = useRef({ onTick, onStart, onDone });
  cbs.current = { onTick, onStart, onDone };

  useEffect(() => {
    if (i < 3) cbs.current.onTick?.(3 - i);
    else cbs.current.onStart?.();
    const t = window.setTimeout(() => {
      if (i < 3) setI(i + 1);
      else cbs.current.onDone();
    }, i < 3 ? 800 : 700);
    return () => window.clearTimeout(t);
  }, [i]);

  const isGo = i === 3;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0B090A]/80" role="status" aria-live="assertive">
      {isGo && (
        <div
          aria-hidden="true"
          className="hdp-flash absolute inset-0"
          style={{ background: 'radial-gradient(circle at 50% 50%, rgba(255,242,198,0.9), rgba(212,168,75,0.35) 40%, rgba(11,9,10,0) 75%)' }}
        />
      )}
      <span
        key={i}
        className={`hdp-count-pop font-bold ${isGo ? 'font-kr-display' : 'font-display'} hdp-gold-text`}
        style={{
          fontSize: `calc(${unit} * ${isGo ? 14 : 22})`,
          lineHeight: 1,
          filter: 'drop-shadow(0 0 calc(var(--u, 1vmin) * 3) rgba(212,168,75,0.55))',
        }}
      >
        {STEPS[i]}
      </span>
    </div>
  );
}
