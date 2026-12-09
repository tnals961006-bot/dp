import { useEffect, useRef, useState } from 'react';

interface CountdownRingProps {
  seconds?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  onTick?: (remainingSecond: number) => void;
  onComplete: () => void;
}

function getStageColor(remaining: number, total: number): string {
  if (remaining <= 1) return '#C0392B'; // Deathmatch Red
  if (remaining <= Math.max(2, Math.ceil(total * 0.67))) return '#F59E0B'; // Amber / Orange
  return '#D4A84B'; // Devil's Gold
}

/**
 * SVG circular gauge countdown (3 -> 2 -> 1).
 * Transitions color Gold -> Orange -> Red each second and fires onTick/onComplete.
 */
export function CountdownRing({
  seconds = 3,
  size = 144,
  strokeWidth = 8,
  label = '동시 공개 카운트다운',
  onTick,
  onComplete,
}: CountdownRingProps) {
  const totalMs = Math.max(1, seconds) * 1000;
  const [remainingMs, setRemainingMs] = useState<number>(totalMs);

  const onTickRef = useRef(onTick);
  const onCompleteRef = useRef(onComplete);
  onTickRef.current = onTick;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    setRemainingMs(totalMs);
    const startTime = performance.now();
    let lastTickSec = seconds;
    let rafId = 0;
    let finished = false;

    onTickRef.current?.(seconds);

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const nextRemaining = Math.max(0, totalMs - elapsed);
      setRemainingMs(nextRemaining);

      const currentSec = Math.ceil(nextRemaining / 1000);
      if (currentSec > 0 && currentSec < lastTickSec) {
        lastTickSec = currentSec;
        onTickRef.current?.(currentSec);
      }

      if (nextRemaining <= 0 && !finished) {
        finished = true;
        onCompleteRef.current();
        return;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [seconds, totalMs]);

  const displaySec = Math.max(1, Math.ceil(remainingMs / 1000));
  const progress = Math.max(0, Math.min(1, remainingMs / totalMs));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const strokeColor = getStageColor(displaySec, seconds);

  return (
    <div
      role="timer"
      aria-live="assertive"
      aria-label={`${label} ${displaySec}초`}
      className="inline-flex flex-col items-center gap-2.5"
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="rgba(11, 13, 20, 0.85)"
            stroke="#283044"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              filter: `drop-shadow(0 0 10px ${strokeColor})`,
              transition: 'stroke 180ms ease',
            }}
          />
        </svg>

        <span
          className="absolute font-mono text-5xl font-bold tabular-nums transition-colors duration-200"
          style={{ color: strokeColor }}
        >
          {displaySec}
        </span>
      </div>

      {label && (
        <span className="font-mono text-xs font-semibold tracking-wider text-[#B4BCCF]">
          {label}
        </span>
      )}
    </div>
  );
}
