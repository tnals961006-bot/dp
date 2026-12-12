import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import type { EngineDisplayProps } from '../../../multiplayer/views';
import { P_STYLE } from '../../../multiplayer/views';
import type { PlayerRole } from '../../../multiplayer/types';
import { TUBE_SPECS, publicTubeSpec } from '../logic';
import { ArenaDuelTube, TubeVisual } from '../TubeVisual';
import type { BlackDuel, GradPhase, GradRoundRecord } from './engine';

interface PickView {
  role: PlayerRole;
  slot?: number;
  colorKey?: string;
  value: number | null;
}

interface GradPublicView {
  phase: GradPhase;
  revealing?: boolean;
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
  sd: {
    duel?: BlackDuel;
    round: number;
    submitted: { p1: boolean; p2: boolean };
    values: { p1: number | null; p2: number | null } | null;
  };
  winner: PlayerRole | null;
  endReason: string | null;
  revealedArrangements: { p1: number[] | null; p2: number[] | null } | null;
}

const ROLES: PlayerRole[] = ['p1', 'p2'];

function ActionButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      data-tv-advance=""
      type="button"
      onClick={onClick}
      className="inline-flex min-h-[54px] items-center justify-center bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-8 text-base font-bold text-[#0B0D14] shadow-[0_8px_24px_-6px_rgba(212,168,75,0.5)] transition-all hover:brightness-105"
    >
      {children}
    </button>
  );
}

export function GradationDisplay({ view, names, sound, onAction }: EngineDisplayProps) {
  const v = view as GradPublicView;
  const prevPhase = useRef<GradPhase | null>(null);

  useEffect(() => {
    if (prevPhase.current && prevPhase.current !== v.phase) {
      if (v.phase === 'round-reveal' || v.phase === 'sd-reveal') {
        sound.dramaticReveal();
      } else if (v.phase === 'turn-second' || v.phase === 'turn-first') sound.cardFlip();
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
            <span className="font-kr-display">
              {st.symbol} {names[role]}
            </span>{' '}
            <span className="font-normal text-[#9F9378]">· {label}</span>
          </p>
          <div className="flex h-44 w-32 items-center justify-center border border-dashed border-[#D4A84B]/30 bg-[#0A0C12]/70 text-sm text-[#8C8578] sm:h-48 sm:w-36">
            {v.mover === role ? '고르는 중…' : '대기'}
          </div>
        </div>
      );
    }
    const spec = publicTubeSpec(pick);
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

  const duel = v.sd.duel;
  const isActive = (role: PlayerRole) =>
    v.mover === role ||
    (v.phase === 'setup' && !v.setupDone[role]) ||
    (v.phase === 'sd-commit' && !v.sd.submitted[role] &&
      (!duel || role === duel.hider || v.sd.submitted[duel.hider]));

  const scoreBlock = (role: PlayerRole) => {
    const st = P_STYLE[role];
    const right = role === 'p2';
    const active = isActive(role);
    return (
      <div className={`flex items-center gap-4 ${right ? 'flex-row-reverse text-right' : ''}`}>
        <div>
          <p className="font-kr-display text-lg font-black sm:text-xl" style={{ color: st.text }}>
            {st.symbol} {names[role]}
          </p>
          <p className={`text-xs font-medium ${active ? 'text-[#F6EEDC]' : 'text-[#8C8578]'}`}>
            {active ? '● 폰 입력 중' : '대기'}
          </p>
        </div>
        <motion.span
          key={v.scores[role]}
          initial={{ scale: 1.5, opacity: 0.4 }}
          animate={{ scale: 1, opacity: 1 }}
          className="font-display text-5xl font-bold tabular-nums text-[#F6EEDC]"
        >
          {v.scores[role]}
        </motion.span>
      </div>
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-5">
      {/* 점수판 */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border border-[#D4A84B]/30 bg-gradient-to-b from-[#141722] to-[#0A0C12] px-6 py-4 shadow-[inset_0_1px_0_rgba(255,240,200,0.16)]">
        {scoreBlock('p1')}
        <div className="text-center">
          <p className="font-display text-xs text-[#9F9378]">라운드</p>
          <p className="hdp-gold-text font-display text-3xl font-bold sm:text-4xl">
            {v.phase.startsWith('sd') || v.phase === 'tie-decision' ? '서든데스' : `${v.round}/${v.totalRounds}`}
          </p>
        </div>
        {scoreBlock('p2')}
      </div>

      {/* 중앙 무대 */}
      <div className="hdp-noise relative flex min-h-[300px] flex-1 flex-col items-center justify-center gap-6 overflow-hidden border border-white/10 bg-[#10131C] bg-[radial-gradient(ellipse_at_center,rgba(212,168,75,0.12),transparent_70%)] p-6">
        {v.phase === 'setup' && (
          <div className="text-center">
            <p className="hdp-gold-text font-display text-sm font-semibold tracking-[0.3em]">비밀 배치</p>
            <p className="mt-2 font-kr-display text-2xl font-black text-[#F6EEDC] sm:text-3xl">
              각자 폰에서 7개 통에 비밀 숫자를 배치하세요
            </p>
            <p className="mt-1.5 text-sm text-[#9F9378]">
              왼쪽부터 오름차순 · 합계 30 이하 · 같은 숫자 최대 2개
            </p>
            <div className="mt-6 flex justify-center gap-10">
              {ROLES.map((r) => (
                <p
                  key={r}
                  className="font-kr-display text-lg font-bold"
                  style={{ color: v.setupDone[r] ? P_STYLE[r].text : '#9F9378' }}
                >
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
              <span className="pb-16 font-display text-2xl font-bold italic text-[#D13838]">VS</span>
              {arenaTube(pickOf(second), second, '후공')}
            </div>
            {revealed && (
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="font-kr-display text-2xl font-black"
                style={{ color: lastRecord?.winner ? P_STYLE[lastRecord.winner].text : '#CFC6B4' }}
              >
                {lastRecord?.winner ? `${names[lastRecord.winner]} 라운드 승리!` : '무승부'}
              </motion.p>
            )}
          </>
        )}

        {v.phase === 'tie-decision' && (
          <div className="text-center">
            <p className="font-kr-display text-3xl font-black text-[#F6EEDC]">
              {v.scores.p1} : {v.scores.p2} 동점!
            </p>
            <p className="mt-2 text-[#9F9378]">
              {duel
                ? `${names[duel.hider]} 님이 ${duel.choices.join(' 또는 ')} 중 하나를 숨깁니다. 상대가 맞히면 상대 승리!`
                : '각자 0~9 중 숫자 하나를 비밀로 내고 큰 쪽이 승리'}
            </p>
          </div>
        )}

        {(v.phase === 'sd-commit' || v.phase === 'sd-reveal') && (
          <div className="text-center">
            <p className="font-display text-sm font-semibold tracking-[0.3em] text-[#E56B5E]">
              {duel ? `검정 통 읽기 · ${duel.choices.join(' 또는 ')}` : `서든데스 ${v.sd.round}차전`}
            </p>
            {duel && v.phase === 'sd-commit' ? (
              <div className="mt-4 flex flex-col items-center gap-3">
                <TubeVisual spec={TUBE_SPECS[0]} value={null} hidden />
                <p className="text-xl text-[#F6EEDC]">{v.sd.submitted[duel.hider]
                  ? `${names[duel.hider === 'p1' ? 'p2' : 'p1']}님, 상대가 숨긴 숫자는 어느 쪽일까요?`
                  : `${names[duel.hider]}님이 검정 통 하나를 고르고 있습니다.`}</p>
              </div>
            ) : <div className="mt-5 flex justify-center gap-16">
              {ROLES.map((r) => (
                <div key={r} className="flex flex-col items-center">
                  <p className="mb-2 font-kr-display font-bold" style={{ color: P_STYLE[r].text }}>
                    {P_STYLE[r].symbol} {names[r]}
                    {duel && (duel.hider === r ? ' · 숨기기' : ' · 맞히기')}
                  </p>
                  <motion.div
                    key={`${v.sd.round}-${v.sd.values?.[r] ?? 'x'}`}
                    initial={{ rotateY: 90 }}
                    animate={{ rotateY: 0 }}
                    className="flex h-28 w-24 items-center justify-center border-2 bg-[#0A0C12] font-display text-5xl font-bold"
                    style={{ borderColor: P_STYLE[r].accent, color: '#F6EEDC' }}
                  >
                    {v.sd.values ? v.sd.values[r] : v.sd.submitted[r] ? '✓' : '?'}
                  </motion.div>
                </div>
              ))}
            </div>}
          </div>
        )}

        {v.phase === 'finished' && v.winner && (
          <div className="text-center">
            <p className="hdp-gold-text font-display text-sm font-semibold ">최종 승리</p>
            <p className="mt-2 font-kr-display text-4xl font-black" style={{ color: P_STYLE[v.winner].text }}>
              {names[v.winner]}
            </p>
            <p className="mt-2 text-[#CFC6B4]">{v.endReason}</p>
          </div>
        )}

        {/* 진행 버튼 */}
        <div>
          {v.phase === 'round-reveal' && !v.revealing && (
            <ActionButton onClick={() => { sound.click(); onAction({ type: 'NEXT' }); }}>
              {v.round < v.totalRounds ? `${v.round + 1}라운드 시작` : '최종 결과 보기'}
            </ActionButton>
          )}
          {v.phase === 'tie-decision' && (
            <ActionButton onClick={() => { sound.click(); onAction({ type: 'START_SD' }); }}>
              서든데스 시작
            </ActionButton>
          )}
          {v.phase === 'sd-reveal' && !v.revealing && (
            <ActionButton onClick={() => { sound.click(); onAction({ type: 'SD_NEXT' }); }}>
              결과 판정
            </ActionButton>
          )}
        </div>
      </div>

      {/* 두 사람의 통 현황 (색만 공개, 숫자는 비밀) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {ROLES.map((r) => (
          <div key={r} className="border border-white/10 bg-[#12151F] p-4">
            <p className="mb-3 font-kr-display text-sm font-bold" style={{ color: P_STYLE[r].text }}>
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
                return (
                  <div
                    key={spec.index}
                    className={`flex flex-1 flex-col items-center gap-1 ${
                      usedRound && v.phase !== 'finished' ? 'opacity-55' : ''
                    }`}
                  >
                    <TubeVisual
                      spec={spec}
                      value={value}
                      hidden={value === null}
                      usedRound={value === null ? usedRound : null}
                      size="compact"
                      disabled
                    />
                    <span className="font-mono text-[10px] text-[#8C8578]">
                      {usedRound ? `${usedRound}R` : '·'}
                    </span>
                  </div>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="mt-2 h-[3px] w-full rounded-full border border-white/10"
              style={{
                background:
                  'linear-gradient(90deg, #111318 0%, #4B5563 18%, #9CA3AF 35%, #FAF7F0 50%, #9CA3AF 65%, #4B5563 82%, #111318 100%)',
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}