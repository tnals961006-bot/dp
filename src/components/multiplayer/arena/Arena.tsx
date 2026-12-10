import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * 방송 무대(클래식 골드 아레나) 공용 부품
 * - 모든 크기는 --u(16:9 무대 폭의 1%)로 잡아 어떤 TV에서도 같은 비율로 보입니다.
 */

const BG_URL = `${import.meta.env.BASE_URL}bg-stage-arena.webp`;

export const P_THEME = {
  p1: { main: '#D4A84B', bright: '#F5DC93', glow: 'rgba(212,168,75,0.55)', panel: 'linear-gradient(160deg, rgba(58,44,20,0.92), rgba(28,21,12,0.92))', label: '참가자 1' },
  p2: { main: '#5DA2E8', bright: '#C9E2FA', glow: 'rgba(93,162,232,0.6)', panel: 'linear-gradient(160deg, rgba(20,38,60,0.92), rgba(12,20,32,0.92))', label: '참가자 2' },
} as const;

/** 화면 크기와 앱 배율(zoom)을 반영해 무대 단위(px)를 계산 */
function useArenaUnit(): number {
  const calc = () => {
    if (typeof window === 'undefined') return 12.8;
    const zoom = Number(document.documentElement.dataset.uiScale || '1') || 1;
    const w = window.innerWidth / zoom;
    const h = window.innerHeight / zoom;
    return Math.min(w / 100, h / 56.25);
  };
  const [u, setU] = useState<number>(calc);
  useEffect(() => {
    const on = () => setU(calc());
    window.addEventListener('resize', on);
    window.addEventListener('hdp-ui-scale', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('hdp-ui-scale', on);
    };
  }, []);
  return u;
}

/** 화면 전체를 덮는 무대. dim: 배경을 얼마나 어둡게 누를지(0~1) */
export function ArenaStage({ dim = 0.2, children }: { dim?: number; children: ReactNode }) {
  const u = useArenaUnit();
  return (
    <div
      className="hdp-arena fixed inset-0 z-40 overflow-hidden bg-[#0B090A]"
      style={{ ['--u' as string]: `${u}px` } as CSSProperties}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ backgroundImage: `url(${BG_URL})`, backgroundSize: 'cover', backgroundPosition: 'center', transform: 'scale(1.03)' }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-colors duration-500"
        style={{ background: `radial-gradient(ellipse 75% 70% at 50% 45%, rgba(11,9,10,${dim}) 0%, rgba(11,9,10,${Math.min(1, dim + 0.45)}) 100%)` }}
      />
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ width: 'calc(var(--u) * 100)', height: 'calc(var(--u) * 56.25)' }}
      >
        {children}
      </div>
    </div>
  );
}

/** 45° 모서리를 깎은 테두리 상자 (바깥=테두리색, 안쪽=판 색) */
export function ChamferBox({
  border = 'rgba(212,168,75,0.7)',
  bg = 'rgba(14,11,10,0.82)',
  thickness = 2,
  small = false,
  className = '',
  innerClassName = '',
  style,
  innerStyle,
  children,
}: {
  border?: string;
  bg?: string;
  thickness?: number;
  small?: boolean;
  className?: string;
  innerClassName?: string;
  style?: CSSProperties;
  innerStyle?: CSSProperties;
  children?: ReactNode;
}) {
  const sm = small ? ' hdp-chamfer-sm' : '';
  return (
    <div className={`hdp-chamfer${sm} ${className}`} style={{ background: border, padding: thickness, ...style }}>
      <div className={`hdp-chamfer${sm} h-full w-full ${innerClassName}`} style={{ background: bg, ...innerStyle }}>
        {children}
      </div>
    </div>
  );
}

/** 상단 방송 표시줄의 작은 깎인 배지 */
export function HudTag({ children, accent = '#D4A84B' }: { children: ReactNode; accent?: string }) {
  return (
    <ChamferBox small border={`${accent}cc`} bg="rgba(11,9,10,0.82)" innerClassName="flex items-center" innerStyle={{ gap: 'calc(var(--u)*0.6)', padding: 'calc(var(--u)*0.55) calc(var(--u)*1.4)' }}>
      <span className="font-medium" style={{ fontSize: 'calc(var(--u)*1.25)', color: '#F2ECE1' }}>{children}</span>
    </ChamferBox>
  );
}

export const PIECE_IMG = {
  gold: `${import.meta.env.BASE_URL}piece-gold-3d.webp`,
  blue: `${import.meta.env.BASE_URL}piece-blue-3d.webp`,
} as const;

/** 입체 피스 그림 (empty: 아직 못 얻은 빈 자리) */
export function HexPiece({ color = 'gold', size = 1.3, empty = false }: { color?: 'gold' | 'blue'; size?: number; empty?: boolean }) {
  const dim = `calc(var(--u)*${size})`;
  if (empty) {
    return (
      <span
        aria-hidden="true"
        className="inline-block"
        style={{ width: dim, height: dim, background: 'rgba(255,255,255,0.12)', clipPath: 'polygon(50% 2%, 94% 26%, 94% 74%, 50% 98%, 6% 74%, 6% 26%)' }}
      />
    );
  }
  return <img src={PIECE_IMG[color]} alt="" aria-hidden="true" draggable={false} style={{ width: dim, height: dim, objectFit: 'contain' }} />;
}

/** 게임 중 화면 아래 양쪽에 붙는 방송 자막형 이름표 */
export function Nameplate({
  role,
  name,
  pieces,
  active = false,
  connected = true,
  align = 'left',
  status,
}: {
  role: 'p1' | 'p2';
  name: string;
  pieces: number;
  active?: boolean;
  connected?: boolean;
  align?: 'left' | 'right';
  /** 차례 대신 붙일 상태 글 (예: ' · 이번 판 승리') */
  status?: string;
}) {
  const t = P_THEME[role];
  return (
    <ChamferBox
      small
      border={connected ? (active ? t.bright : `${t.main}99`) : 'rgba(150,150,150,0.4)'}
      bg={connected ? t.panel : 'rgba(20,20,22,0.9)'}
      className="transition-opacity"
      style={{ opacity: active || !connected ? 1 : 0.72, boxShadow: active ? `0 0 calc(var(--u)*2) ${t.glow}` : undefined }}
      innerClassName={`flex items-center ${align === 'right' ? 'flex-row-reverse text-right' : ''}`}
      innerStyle={{ gap: 'calc(var(--u)*1.2)', padding: 'calc(var(--u)*0.7) calc(var(--u)*1.5)' }}
    >
      <div className="min-w-0">
        <p style={{ fontSize: 'calc(var(--u)*1.05)', color: t.bright }}>
          {t.label}
          {!connected && ' · 연결 끊김'}
          {connected && (status ?? (active ? ' · 차례' : ''))}
        </p>
        <p className="truncate font-kr-display font-bold" style={{ fontSize: 'calc(var(--u)*2.3)', lineHeight: 1.1, maxWidth: 'calc(var(--u)*18)' }}>
          {name}
        </p>
      </div>
      <div className="flex items-center" style={{ gap: 'calc(var(--u)*0.5)' }}>
        <HexPiece color={role === 'p1' ? 'gold' : 'blue'} size={1.5} />
        <span className="font-bold tabular-nums" style={{ fontSize: 'calc(var(--u)*1.9)' }}>{pieces}</span>
      </div>
    </ChamferBox>
  );
}
