import { useEffect, useRef, useState } from 'react';
import { ChamferBox, P_THEME, PIECE_IMG } from './Arena';

type Role = 'p1' | 'p2';
const u = (n: number) => `calc(var(--u)*${n})`;

/** 게임 → 판 결과로 넘어가는 순간을 잡음 */
export function useResultOnFinish(stage: string | undefined): [boolean, () => void] {
  const prev = useRef(stage);
  const [on, setOn] = useState(stage === 'result');
  useEffect(() => {
    if (prev.current !== 'result' && stage === 'result') setOn(true);
    if (stage !== 'result') setOn(false);
    prev.current = stage;
  }, [stage]);
  return [on, () => setOn(false)];
}

export type ResultPhase = 'title' | 'fly' | 'landed';

/**
 * 판 결과 + 피스 이동 연출
 * title(제목 등장) → fly(피스가 이긴 사람 이름표로 날아감) → landed(숫자 올라가고 버튼 표시)
 */
export function ResultSequence({
  winner,
  recap,
  winnerName,
  summary,
  onPhase,
  onNext,
  onClose,
  onLand,
}: {
  winner: Role;
  recap?: React.ReactNode;
  winnerName: string;
  summary: string;
  onPhase: (p: ResultPhase) => void;
  onNext: () => void;
  onClose: () => void;
  onLand?: () => void;
}) {
  const [phase, setPhase] = useState<ResultPhase>('title');
  const cbs = useRef({ onPhase, onLand });
  cbs.current = { onPhase, onLand };
  const t = P_THEME[winner];
  const left = winner === 'p1';

  useEffect(() => {
    cbs.current.onPhase(phase);
    if (phase === 'title') {
      const id = window.setTimeout(() => setPhase('fly'), 1400);
      return () => window.clearTimeout(id);
    }
    if (phase === 'fly') {
      const id = window.setTimeout(() => {
        setPhase('landed');
        cbs.current.onLand?.();
      }, 1050);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [phase]);

  // 피스 출발점(무대 가운데)과 도착점(이긴 사람 이름표의 피스 자리), 단위: --u
  const start = { x: 50, y: 30 };
  const target = left ? { x: 15, y: 52 } : { x: 85, y: 52 };
  const dx = target.x - start.x;
  const dy = target.y - start.y;

  return (
    <div className="absolute inset-0 z-30" role="status" aria-live="polite">
      {/* 어둡게 누르고 이긴 쪽에만 조명 */}
      <div aria-hidden="true" className="absolute inset-0 bg-[#080b12]/95 backdrop-blur-sm" />
      <div
        aria-hidden="true"
        className="absolute top-0 transition-opacity duration-700"
        style={{
          left: left ? u(-6) : undefined,
          right: left ? undefined : u(-6),
          width: u(48),
          height: '100%',
          background: `linear-gradient(180deg, ${t.bright}55 0%, ${t.main}22 55%, rgba(0,0,0,0) 100%)`,
          clipPath: left ? 'polygon(30% 0, 52% 0, 100% 100%, 0 100%)' : 'polygon(48% 0, 70% 0, 100% 100%, 0 100%)',
        }}
      />

      {/* 제목 */}
      <div className="absolute inset-x-0 flex flex-col items-center text-center" style={{ top: u(recap ? 6 : 10), gap: u(1.4) }}>
        <p className="hdp-fade-up text-[#E9DDBF]" style={{ fontSize: u(1.6) }}>판 결과</p>
        <h2
          className="hdp-title-in font-kr-display font-black"
          style={{
            fontSize: u(recap ? 5 : 9.5),
            lineHeight: 1.05,
            background: left
              ? 'linear-gradient(180deg,#FFF6D8 0%,#F5DC93 45%,#A97B28 100%)'
              : 'linear-gradient(180deg,#FFFFFF 0%,#C9E2FA 45%,#3E78B8 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            filter: `drop-shadow(0 0 ${u(2.5)} ${t.glow})`,
          }}
        >
          {winnerName} 승리
        </h2>
        {summary && (
          <ChamferBox small border={`${t.main}aa`} bg="rgba(11,9,10,0.85)" className="hdp-fade-up" style={{ animationDelay: '0.35s' }} innerStyle={{ padding: `${u(0.6)} ${u(2.4)}` }}>
            <p style={{ fontSize: u(1.6), color: '#F2ECE1' }}>{summary}</p>
          </ChamferBox>
        )}
      </div>

      {/* 피스 */}
      {phase === 'title' && (
        <img
          src={PIECE_IMG[left ? 'gold' : 'blue']}
          alt=""
          aria-hidden="true"
          className="hdp-title-in absolute"
          style={{ left: u(start.x), top: u(start.y), width: u(7), height: u(7), transform: 'translate(-50%,-50%) scale(1.7)', filter: 'drop-shadow(0 0 calc(var(--u)*2.5) rgba(245,220,147,0.8))', animationDelay: '0.4s' }}
        />
      )}
      {phase === 'fly' && (
        <img
          src={PIECE_IMG[left ? 'gold' : 'blue']}
          alt=""
          aria-hidden="true"
          className="hdp-fly absolute"
          style={{
            left: u(start.x),
            top: u(start.y),
            width: u(7),
            height: u(7),
            ['--tx' as string]: u(dx),
            ['--ty' as string]: u(dy),
            ['--mx' as string]: u(dx * 0.55),
            ['--my' as string]: u(dy * 0.2 - 9),
            filter: 'drop-shadow(0 0 calc(var(--u)*2) rgba(245,220,147,0.9))',
          }}
        />
      )}

      {/* 착지 후: 이번 판 승리 배지 + 버튼 */}
      {phase === 'landed' && (
        <>
          <div
            className="hdp-fade-up absolute"
            style={{ left: left ? u(2.5) : undefined, right: left ? undefined : u(2.5), bottom: u(8.6) }}
          >
            <span
              className="hdp-chamfer hdp-chamfer-sm inline-block font-kr-display font-bold text-[#1A1206]"
              style={{ background: `linear-gradient(180deg, ${t.bright}, ${t.main})`, padding: `${u(0.45)} ${u(1.4)}`, fontSize: u(1.3), boxShadow: `0 0 ${u(2)} ${t.glow}` }}
            >
              이번 판 승리 · 피스 +1
            </span>
          </div>
          {recap && <div className="absolute inset-x-[10%]" style={{top:u(24)}}>{recap}</div>}
          <div className="hdp-fade-up absolute inset-x-0 flex justify-center" style={{ top: u(recap ? 41 : 36), gap: u(1.4) }}>
            <button
              type="button"
              onClick={onNext}
              className="hdp-chamfer font-kr-display font-bold text-[#1A1206] transition-transform hover:scale-[1.02]"
              style={{ height: u(4.4), padding: `0 ${u(3.6)}`, fontSize: u(1.9), background: 'linear-gradient(180deg,#FFF2C6,#D4A84B 60%,#A97B28)', boxShadow: `0 0 ${u(3)} rgba(212,168,75,0.5)` }}
            >
              다음 게임 고르기 ▶
            </button>
            <button
              type="button"
              onClick={onClose}
              className="hdp-chamfer font-kr-display font-bold text-[#F2ECE1] transition-colors hover:bg-[#3A2E1C]"
              style={{ height: u(4.4), padding: `0 ${u(2.8)}`, fontSize: u(1.6), background: 'rgba(40,32,24,0.92)' }}
            >
              판 기록 보기
            </button>
          </div>
        </>
      )}
    </div>
  );
}
