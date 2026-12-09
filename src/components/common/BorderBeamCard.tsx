import type { ReactNode } from 'react';

export type BorderBeamVariant = 'gold' | 'steel' | 'red' | 'emerald';

interface BorderBeamCardProps {
  children: ReactNode;
  active?: boolean;
  variant?: BorderBeamVariant;
  className?: string;
  innerClassName?: string;
}

const BEAM_COLORS: Record<
  BorderBeamVariant,
  { primary: string; glow: string; staticBorder: string }
> = {
  gold: {
    primary: '#D4A84B',
    glow: 'rgba(212, 168, 75, 0.35)',
    staticBorder: 'rgba(212, 168, 75, 0.65)',
  },
  steel: {
    primary: '#6B8CAE',
    glow: 'rgba(107, 140, 174, 0.38)',
    staticBorder: 'rgba(107, 140, 174, 0.72)',
  },
  red: {
    primary: '#C0392B',
    glow: 'rgba(192, 57, 43, 0.38)',
    staticBorder: 'rgba(192, 57, 43, 0.7)',
  },
  emerald: {
    primary: '#2ECC71',
    glow: 'rgba(46, 204, 113, 0.35)',
    staticBorder: 'rgba(46, 204, 113, 0.7)',
  },
};

/**
 * Luxury metallic card featuring a Magic UI-style rotating conic-gradient border beam
 * when `active` is true. Automatically respects `prefers-reduced-motion`.
 */
export function BorderBeamCard({
  children,
  active = false,
  variant = 'gold',
  className = '',
  innerClassName = '',
}: BorderBeamCardProps) {
  const palette = BEAM_COLORS[variant];

  return (
    <div
      className={`relative overflow-hidden p-[1.5px] transition-shadow duration-300 ${className}`}
      style={{
        backgroundColor: active ? palette.staticBorder : '#283044',
        boxShadow: active ? `0 0 24px -6px ${palette.glow}` : undefined,
      }}
    >
      {/* Rotating Conic-Gradient Beam Layer */}
      {active && (
        <div
          aria-hidden="true"
          className="hdp-border-beam-spin pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[220%]"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, transparent 250deg, ${palette.primary} 305deg, #FFF7E0 332deg, ${palette.primary} 352deg, transparent 360deg)`,
          }}
        />
      )}

      {/* Metallic Inner Surface */}
      <div
        className={`relative z-10 h-full w-full bg-[#141824] ${innerClassName}`}
        style={{
          backgroundImage:
            'linear-gradient(180deg, rgba(255,255,255,0.025) 0%, rgba(255,255,255,0) 32%)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
