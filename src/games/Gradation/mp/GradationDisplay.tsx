import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import type { EngineDisplayProps } from '../../../multiplayer/views';
import { P_STYLE } from '../../../multiplayer/views';
import type { PlayerRole } from '../../../multiplayer/types';
import { TUBE_SPECS } from '../logic';
import { ArenaDuelTube, TubeVisual } from '../TubeVisual';
import type { GradPhase, GradRoundRecord } from './engine';

interface PickView {
  role: PlayerRole;
  slot: number;
  value: number | null;
}

interface GradPublicView {
  phase: GradPhase;
  round: number;
  totalRounds: number;
  firstMover: PlayerRole;
  mover: PlayerRole | null;
  setupDone: { p1: boolean; p2: boolean };
  used: { p1: Record<string, number>; p2: Record<string, number> };
  scores: { p1: number; p2: number };
  firstPick: PickView | null;
  secondPick: PickView | null;
  history: GradRoundRecord[];
  sd: { round: number; submitted: { p1: boolean; p2: boolean }; values: { p1: number | null; p2: number | null } | null };
  winner: PlayerRole | null;
  endReason: string | null;
  revealedArrangements: { p1: number[] | null; p2: number[] | null } | null;
}

const ROLES: PlayerRole[] = ['p1', 'p2'];

function ActionButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-[52px] items-center justify-center bg-[#D4A84B] px-8 text-base font-bold text-[#0B0D14] transition-colors hover:bg-[#EAC46D]"
    >
      {children}
    </button>
  );
}

export function GradationDisplay({ view, names, sound, onAction }: EngineDisplayProps) {
  const v = view as GradPublicView;
  const prevPhase = useRef<GradPhase | null>(null);

  // 방송 느낌 효과음: 공개 순간, 승리 순간
  useEffect(() => {
    if (prevPhase.current && prevPhase.current !== v.phase) {
      if (v.phase === 'round-reveal' || v.phase === 'sd-reveal') {
        const last = v.history[v.history.length - 1];
        if (v.phase === 'round-reveal' && last?.winner) sound.roundWin();
        else sound.reveal();
      } else if (v.phase === 'finished') sound.gameVictory();
      else if (v.phase === 'turn-second' || v.phase === 'turn-first') sound.cardFlip();
    }
    prevPhase.current = v.phase;
  }, [v.phase, v.history, sound]);

  const lastRecord = v.history[v.history.length - 1];
  const revealed = v.phase === 'round-reveal';

  const arenaTube = (pick: PickView | null, role: PlayerRole, label: string) => {
    const st = P_STYLE[role];
    if (!pick) {
      return (
        <div className="flex flex-col items-center">
          <p className="mb-2 text-sm font-bold" style={{ color: st.text }}>
            {st.symbol} {names[role]} <span className="font-normal text-[#8B93A7]">· {label}</span>
          </p>
          <div className="flex h-44 w-28 items-center justify-center border border-dashed border-[#3A4258] text-sm text-[#6B7280]">
            {v.mover === role ? '고르는 중…' : '대기'}
          </div>
        </div>
      );
    }
    const spec = TUBE_SPECS[pick.slot];
    const isWinner = revealed && lastRecord?.winner === role;
    return (
      <ArenaDuelTube
        playerName={names[role]}
        playerSymbol={st.symbol}
        playerAccent={st.accent}
        roleLabel={label}
        colorHex={spec.hex}
        colorLabel={spec.label}
        isLightSurface={spec.isLightSurface}
        value={pick.value}
        revealed={pick.value !== null}
        isWinner={isWinner}
        isDraw={revealed && lastRecord?.winner === null}
      />
    );
  };

  const first = v.firstMover;
  const second: PlayerRole = first === 'p1' ? 'p2' : 'p1';
  const pickOf = (role: PlayerRole) =>
    v.firstPick?.role === role ? v.firstPick : v.secondPick?.role === role ? v.secondPick : null;

  const isActive = (role: PlayerRole) =>
    v.mover === role ||
    (v.phase === 'setup' && !v.setupDone[role]) ||
    (v.phase === 'sd-commit' && !v.sd.submitted[role]);

  const scoreBlock = (role: PlayerRole) => {
    const st = P_STYLE[role];
    const right = role === 'p2';
    const active = isActive(role);
    return (
      <div className={`flex items-center gap-4 ${right ? 'flex-row-reverse text-right' : ''}`}>
        <div>
          <p className="text-lg font-bold" style={{ color: st.text }}>
            {st.symbol} {names[role]}
          </p>
          <p className={`text-xs ${active ? 'text-[#2ECC71]' : 'text-[#6B7280]'}`}>
            {active ? '● 폰 입력 중' : '대기'}
          </p>
        </div>
        <motion.span
          key={v.scores[role]}
          initial={{ scale: 1.5, opacity: 0.4 }}
          animate={{ scale: 1, opacity: 1 }}
          className="font-display text-5xl font-bold tabular-nums text-[#F3F4F6]"
        >
          {v.scores[role]}
        </motion.span>
      </div>
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-5">
      {/* 점수판 */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border border-[#283044] bg-[#0B0D14] px-6 py-4">
        {scoreBlock('p1')}
        <div className="text-center">
          <p className="font-display text-xs tracking-[0.3em] text-[#8B93A7]">ROUND</p>
          <p className="font-display text-3xl font-bold text-[#D4A84B]">
            {v.phase.startsWith('sd') || v.phase === 'tie-decision' ? 'SD' : `${v.round}/${v.totalRounds}`}
          </p>
        </div>
        {scoreBlock('p2')}
      </div>

      {/* 중앙 무대 */}
      <div className="flex min-h-[300px] flex-1 flex-col items-center justify-center gap-6 border border-[#283044] bg-[radial-gradient(ellipse_at_center,rgba(212,168,75,0.08),transparent_70%)] p-6">
        {v.phase === 'setup' && (
          <div className="text-center">
            <p className="font-display text-sm tracking-[0.3em] text-[#8B93A7]">SECRET SETUP</p>
            <p className="mt-2 text-2xl font-bold text-[#F3F4F6]">각자 폰에서 7개 통에 비밀 숫자를 배치하세요</p>
            <p className="mt-1 text-sm text-[#8B93A7]">왼쪽부터 오름차순 · 합계 30 이하 · 같은 숫자 최대 2개</p>
            <div className="mt-6 flex justify-center gap-10">
              {ROLES.map((r) => (
                <p key={r} className="text-lg font-semibold" style={{ color: v.setupDone[r] ? '#2ECC71' : '#8B93A7' }}>
                  {P_STYLE[r].symbol} {names[r]} {v.setupDone[r] ? '배치 완료 ✓' : '배치 중…'}
                </p>
              ))}
            </div>
          </div>
        )}

        {(v.phase === 'turn-first' || v.phase === 'turn-second' || v.phase === 'round-reveal') && (
          <>
            <div className="flex items-end justify-center gap-10 sm:gap-20">
              {arenaTube(pickOf(first), first, '선공')}
              <span className="pb-16 font-display text-2xl font-bold text-[#6B7280]">VS</span>
              {arenaTube(pickOf(second), second, '후공')}
            </div>
            {revealed && (
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-2xl font-bold"
                style={{ color: lastRecord?.winner ? P_STYLE[lastRecord.winner].text : '#B4BCCF' }}
              >
                {lastRecord?.winner ? `${names[lastRecord.winner]} 라운드 승리!` : '무승부'}
              </motion.p>
            )}
          </>
        )}

        {v.phase === 'tie-decision' && (
          <div className="text-center">
            <p className="text-3xl font-bold text-[#F3F4F6]">
              {v.scores.p1} : {v.scores.p2} 동점!
            </p>
            <p className="mt-2 text-[#8B93A7]">서든데스: 각자 0~9 중 숫자 하나를 비밀로 내고 큰 쪽이 승리</p>
          </div>
        )}

        {(v.phase === 'sd-commit' || v.phase === 'sd-reveal') && (
          <div className="text-center">
            <p className="font-display text-sm tracking-[0.3em] text-[#C0392B]">SUDDEN DEATH · {v.sd.round}</p>
            <div className="mt-5 flex justify-center gap-16">
              {ROLES.map((r) => (
                <div key={r} className="flex flex-col items-center">
                  <p className="mb-2 font-semibold" style={{ color: P_STYLE[r].text }}>
                    {P_STYLE[r].symbol} {names[r]}
                  </p>
                  <motion.div
                    key={`${v.sd.round}-${v.sd.values?.[r] ?? 'x'}`}
                    initial={{ rotateY: 90 }}
                    animate={{ rotateY: 0 }}
                    className="flex h-28 w-24 items-center justify-center border-2 font-display text-5xl font-bold"
                    style={{ borderColor: P_STYLE[r].accent, color: '#F3F4F6' }}
                  >
                    {v.sd.values ? v.sd.values[r] : v.sd.submitted[r] ? '✓' : '?'}
                  </motion.div>
                </div>
              ))}
            </div>
          </div>
        )}

        {v.phase === 'finished' && v.winner && (
          <div className="text-center">
            <p className="font-display text-sm tracking-[0.3em] text-[#8B93A7]">WINNER</p>
            <p className="mt-2 text-4xl font-bold" style={{ color: P_STYLE[v.winner].text }}>
              {names[v.winner]}
            </p>
            <p className="mt-2 text-[#B4BCCF]">{v.endReason}</p>
          </div>
        )}

        {/* 진행 버튼 (스탠바이미 화면을 터치하거나, 폰에서도 누를 수 있음) */}
        <div>
          {v.phase === 'round-reveal' && (
            <ActionButton onClick={() => { sound.click(); onAction({ type: 'NEXT' }); }}>
              {v.round < v.totalRounds ? `${v.round + 1}라운드 시작` : '최종 결과 보기'}
            </ActionButton>
          )}
          {v.phase === 'tie-decision' && (
            <ActionButton onClick={() => { sound.click(); onAction({ type: 'START_SD' }); }}>서든데스 시작</ActionButton>
          )}
          {v.phase === 'sd-reveal' && (
            <ActionButton onClick={() => { sound.click(); onAction({ type: 'SD_NEXT' }); }}>결과 판정</ActionButton>
          )}
        </div>
      </div>

      {/* 두 사람의 통 현황 (색만 공개, 숫자는 비밀) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {ROLES.map((r) => (
          <div key={r} className="border border-[#283044] bg-[#141824] p-4">
            <p className="mb-3 text-sm font-semibold" style={{ color: P_STYLE[r].text }}>
              {P_STYLE[r].symbol} {names[r]}의 통 · 사용 {Object.keys(v.used[r]).length}/7
            </p>
            <div className="flex justify-between gap-1.5">
              {TUBE_SPECS.map((spec) => {
                const usedRound = v.used[r][String(spec.index)] ?? null;
                const histVal = usedRound
                  ? v.history.find((h) => h.round === usedRound)?.[r]?.value ?? null
                  : null;
                const finalVal = v.revealedArrangements?.[r]?.[spec.index] ?? null;
                const value = finalVal ?? histVal;
                // 공개된 숫자는 그대로 보여 주고, 이미 쓴 통은 살짝 어둡게
                return (
                  <div key={spec.index} className={`flex flex-col items-center gap-1 ${usedRound && v.phase !== 'finished' ? 'opacity-55' : ''}`}>
                    <TubeVisual
                      spec={spec}
                      value={value}
                      hidden={value === null}
                      usedRound={value === null ? usedRound : null}
                      size="compact"
                      disabled
                    />
                    <span className="font-mono text-[10px] text-[#6B7280]">{usedRound ? `${usedRound}R` : '·'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
