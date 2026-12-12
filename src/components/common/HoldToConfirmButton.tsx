import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface HoldToConfirmButtonProps {
  children: ReactNode;
  onConfirm: () => void;
  holdDurationMs?: number;
  disabled?: boolean;
  variant?: 'gold' | 'steel' | 'red' | 'emerald';
  className?: string;
  hint?: string;
}

const VARIANT_COLORS: Record<
  NonNullable<HoldToConfirmButtonProps['variant']>,
  { border: string; fill: string; text: string }
> = {
  gold: {
    border: '#D4A84B',
    fill: 'rgba(212, 168, 75, 0.32)',
    text: '#D4A84B',
  },
  steel: {
    border: '#6B8CAE',
    fill: 'rgba(107, 140, 174, 0.34)',
    text: '#93B5D6',
  },
  red: {
    border: '#C0392B',
    fill: 'rgba(192, 57, 43, 0.34)',
    text: '#FCA5A5',
  },
  emerald: {
    border: '#2ECC71',
    fill: 'rgba(46, 204, 113, 0.32)',
    text: '#6EE7A0',
  },
};

/**
 * Press-and-hold confirmation button (default 0.6s) preventing accidental phone taps.
 * Triggers `navigator.vibrate?.(40)` upon completion.
 */
export function HoldToConfirmButton({
  children,
  onConfirm,
  holdDurationMs = 600,
  disabled = false,
  variant = 'gold',
  className = '',
  hint = '0.6초 길게 눌러 확정',
}: HoldToConfirmButtonProps) {
  const [progress, setProgress] = useState<number>(0);
  const [holding, setHolding] = useState<boolean>(false);

  const rafRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  const cancelHold = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setHolding(false);
    setProgress(0);
    completedRef.current = false;
  }, []);

  useEffect(() => {
    if (disabled) cancelHold();
  }, [disabled, cancelHold]);

  useEffect(() => {
    window.addEventListener('blur', cancelHold);
    document.addEventListener('visibilitychange', cancelHold);
    return () => {
      window.removeEventListener('blur', cancelHold);
      document.removeEventListener('visibilitychange', cancelHold);
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [cancelHold]);

  const startHold = useCallback(() => {
    if (disabled || holding) return;
    setHolding(true);
    completedRef.current = false;
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const ratio = Math.min(1, elapsed / holdDurationMs);
      setProgress(ratio);

      if (ratio >= 1 && !completedRef.current) {
        completedRef.current = true;
        setHolding(false);
        setProgress(0);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(40);
          } catch {
            // Ignore restricted vibration errors
          }
        }
        onConfirmRef.current();
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [disabled, holdDurationMs, holding]);

  const palette = VARIANT_COLORS[variant];

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        startHold();
      }}
      onBlur={cancelHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onContextMenu={(e) => e.preventDefault()}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          cancelHold();
        }
      }}
      className={`relative flex min-h-[50px] w-full select-none items-center justify-center overflow-hidden border bg-[#0B0D14] px-5 py-3 text-sm font-bold transition-colors disabled:opacity-40 ${className}`}
      style={{
        borderColor: palette.border,
        color: holding ? '#F3F4F6' : palette.text,
        touchAction: 'none',
        // 아이폰: 길게 누를 때 뜨는 복사/미리보기 메뉴가 누르기를 끊지 않게
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      {/* Animated Fill Gauge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0"
        style={{
          width: `${Math.round(progress * 100)}%`,
          backgroundColor: palette.fill,
        }}
      />

      <span className="relative z-10 flex flex-col items-center leading-tight">
        <span className="inline-flex items-center gap-2">{children}</span>
        <span className="mt-0.5 font-mono text-[10px] font-medium text-[#8B93A7]">
          {holding ? `확정 중... ${Math.round(progress * 100)}%` : hint}
        </span>
      </span>
    </button>
  );
}
