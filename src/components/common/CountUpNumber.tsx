import { useEffect, useRef, useState } from 'react';

interface CountUpNumberProps {
  value: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  showSign?: boolean;
  className?: string;
}

/**
 * Smooth requestAnimationFrame numeric ticker supporting both count-up and count-down.
 * Always renders with `tabular-nums` to prevent horizontal layout jitter.
 */
export function CountUpNumber({
  value,
  durationMs = 420,
  prefix = '',
  suffix = '',
  showSign = false,
  className = '',
}: CountUpNumberProps) {
  const [displayed, setDisplayed] = useState<number>(value);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    const startVal = prevValueRef.current;
    const endVal = value;
    prevValueRef.current = value;

    if (startVal === endVal || durationMs <= 0) {
      setDisplayed(endVal);
      return;
    }

    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplayed(endVal);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startVal + (endVal - startVal) * eased);
      setDisplayed(current);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setDisplayed(endVal);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [value, durationMs]);

  const sign = showSign && displayed > 0 ? '+' : '';

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {sign}
      {displayed}
      {suffix}
    </span>
  );
}
