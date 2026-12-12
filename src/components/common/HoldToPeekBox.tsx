import { useEffect, useCallback, useState, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface HoldToPeekBoxProps {
  children: ReactNode;
  label?: string;
  hint?: string;
  accentColor?: string;
  className?: string;
}

/**
 * Anti-peeking secret information box for living-room side-by-side play.
 * Content remains hidden until the player actively holds down their finger/pointer.
 */
export function HoldToPeekBox({
  children,
  label = '비공개 정보 (길게 눌러 확인)',
  hint = '손을 떼면 즉시 가려집니다',
  accentColor = '#D4A84B',
  className = '',
}: HoldToPeekBoxProps) {
  const [peeking, setPeeking] = useState<boolean>(false);

  const reveal = () => setPeeking(true);
  const conceal = useCallback(() => setPeeking(false), []);
  useEffect(() => {
    window.addEventListener('blur', conceal);
    document.addEventListener('visibilitychange', conceal);
    return () => {
      window.removeEventListener('blur', conceal);
      document.removeEventListener('visibilitychange', conceal);
    };
  }, [conceal]);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={peeking}
      aria-label={`${label}. ${hint}`}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => { if (event.button === 0) reveal(); }}
      onPointerUp={conceal}
      onPointerLeave={conceal}
      onPointerCancel={conceal}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          reveal();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          conceal();
        }
      }}
      onBlur={conceal}
      className={`relative select-none overflow-hidden border bg-[#0B0D14] p-4 transition-colors ${className}`}
      style={{
        borderColor: peeking ? accentColor : '#283044',
        touchAction: 'none',
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      {/* Underlying Secret Content */}
      <div
        aria-hidden={!peeking}
        className={peeking ? '' : 'invisible pointer-events-none'}
      >
        {children}
      </div>

      {/* Frosted Privacy Shield Overlay when NOT peeking */}
      {!peeking && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0D14]/65 px-4 text-center backdrop-blur-[2px]">
          <div
            className="flex h-9 w-9 items-center justify-center border bg-[#141824]"
            style={{ borderColor: accentColor }}
          >
            <EyeOff className="h-4 w-4" style={{ color: accentColor }} aria-hidden="true" />
          </div>
          <p className="mt-2 text-xs font-bold text-[#F3F4F6]">{label}</p>
          <p className="mt-0.5 text-[11px] text-[#8B93A7]">{hint}</p>
        </div>
      )}

      {/* Subtle Active Indicator when peeking */}
      {peeking && (
        <div
          className="pointer-events-none absolute right-2.5 top-2 inline-flex items-center gap-1 bg-[#0B0D14]/85 px-2 py-0.5 text-[10px] font-bold"
          style={{ color: accentColor }}
        >
          <Eye className="h-3 w-3" aria-hidden="true" />
          <span>확인 중</span>
        </div>
      )}
    </div>
  );
}
