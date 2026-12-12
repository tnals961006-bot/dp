import { useEffect, useState } from 'react';
import type { EnginePhoneProps } from '../../../multiplayer/views';
import { P_STYLE } from '../../../multiplayer/views';
import type { PlayerRole } from '../../../multiplayer/types';
import { HoldToConfirmButton } from '../../../components/common/HoldToConfirmButton';
import { TUBE_SPECS, publicTubeSpec } from '../logic';
import { TubeVisual } from '../TubeVisual';
import { SetupPhase } from '../SetupPhase';
import type { BlackDuel, GradPhase } from './engine';

interface GradPrivateView {
  role: PlayerRole;
  arrangement: number[] | null;
  used: Record<string, number>;
  sdSubmitted: number | null;
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="border border-white/10 bg-gradient-to-b from-[#151823] to-[#0E1119] p-4 shadow-[inset_0_1px_0_rgba(255,240,200,0.08)]">
      {children}
    </div>
  );
}

export function GradationPhone({ role, view, publicView, names, sound, send }: EnginePhoneProps) {
  const me = view as GradPrivateView | null;
  const pub = publicView as {
    phase: GradPhase;
    revealing?: boolean;
    round: number;
    totalRounds: number;
    mover: PlayerRole | null;
    firstPick: { role: PlayerRole; slot?: number; colorKey?: string; value: number | null } | null;
    scores: { p1: number; p2: number };
    history: { round: number; winner: PlayerRole | null }[];
    sd: { round: number; duel?: BlackDuel; submitted: Record<PlayerRole, boolean>; values: { p1: number | null; p2: number | null } | null };
    winner: PlayerRole | null;
  } | null;
  const [selected, setSelected] = useState<number | null>(null);
  const [sdValue, setSdValue] = useState<number | null>(null);
  const st = P_STYLE[role];
  const opp: PlayerRole = role === 'p1' ? 'p2' : 'p1';

  useEffect(() => {
    setSelected(null);
  }, [pub?.phase, pub?.round]);
  useEffect(() => {
    setSdValue(null);
  }, [pub?.sd.round]);

  if (!me || !pub) return null;

  // 1) 비밀 배치: 로컬 게임과 같은 배치 화면 재사용
  if (pub.phase === 'setup' && !me.arrangement) {
    return (
      <SetupPhase
        player={{ id: role === 'p1' ? 'player1' : 'player2', name: names[role], pieces: 0, color: st.accent }}
        stepNumber={role === 'p1' ? 1 : 2}
        sound={sound}
        onComplete={(arr) => send({ type: 'SETUP', arrangement: arr })}
      />
    );
  }

  const duel = pub.sd.duel;
  const hiding = duel?.hider === role;
  const canChoose = !duel || hiding || pub.sd.submitted[duel.hider];
  const myTurn = pub.mover === role;
  const isSecond = pub.phase === 'turn-second' && myTurn;
  const oppFirst = isSecond && pub.firstPick?.role === opp ? publicTubeSpec(pub.firstPick) : null;
  const lastRecord = pub.history[pub.history.length - 1];

  return (
    <div className="flex flex-col gap-3 pb-24 sm:pb-4">
      {/* 상태 */}
      <Panel>
        <div className="flex items-center justify-between text-sm">
          <span className="font-kr-display font-black" style={{ color: st.text }}>
            {st.symbol} {names[role]}
          </span>
          <span className="font-display text-base font-bold tabular-nums text-[#CFC6B4]">
            {pub.scores[role]} : {pub.scores[opp]}
          </span>
        </div>
        <p className="mt-2 font-kr-display text-base font-black text-[#F6EEDC]">
          {pub.phase === 'setup' && '배치 완료! 상대를 기다리는 중…'}
          {(pub.phase === 'turn-first' || pub.phase === 'turn-second') &&
            (myTurn ? `${pub.round}라운드 · 낼 통을 고르세요` : `${pub.round}라운드 · 상대가 고르는 중…`)}
          {pub.phase === 'round-reveal' &&
            (lastRecord?.winner === role ? '이번 라운드 승리!' : lastRecord?.winner ? '이번 라운드 패배' : '무승부')}
          {pub.phase === 'tie-decision' && (duel
            ? `동점! ${names[duel.hider]} 님이 검정 통을 숨깁니다. 상대가 맞히면 상대 승리!`
            : '동점! 서든데스로 승부를 가립니다')}
          {pub.phase === 'sd-commit' && (
            me.sdSubmitted !== null ? '선택 완료! 상대를 기다리는 중…'
            : !duel ? `서든데스 ${pub.sd.round}차전 · 0~9 비밀 숫자`
            : hiding ? '검정 통 하나를 숨기세요. 상대가 틀리면 승리합니다.'
            : canChoose ? '상대가 숨긴 숫자는 무엇일까요? 맞히면 승리합니다.'
            : '상대가 검정 통을 고르고 있어요.'
          )}
          {pub.phase === 'sd-reveal' && (duel
            ? `숨긴 숫자 ${pub.sd.values?.[duel.hider]} · 예상 ${pub.sd.values?.[hiding ? opp : role]}`
            : `서든데스 공개 · 나 ${pub.sd.values?.[role]} vs 상대 ${pub.sd.values?.[opp]}`)}
          {pub.phase === 'finished' && (pub.winner === role ? '최종 승리!' : '경기 종료 · 다음엔 꼭!')}
        </p>
        {oppFirst && (
          <p className="mt-2 flex items-center gap-2 text-sm text-[#CFC6B4]">
            상대가 낸 통 색:
            <span className="inline-block h-4 w-4 border border-white/30" style={{ backgroundColor: oppFirst.hex }} />
            <strong className="text-[#F6EEDC]">{oppFirst.label}</strong>
          </p>
        )}
      </Panel>

      {/* 내 통 */}
      {me.arrangement && pub.phase !== 'sd-commit' && pub.phase !== 'sd-reveal' && (
        <Panel>
          <p className="mb-3 text-xs text-[#9F9378]">내 비밀 통 (나만 보임)</p>
          <div className="flex justify-between gap-1.5">
            {TUBE_SPECS.map((spec) => {
              const usedRound = me.used[String(spec.index)] ?? null;
              const canPick = myTurn && usedRound === null;
              return (
                <TubeVisual
                  key={spec.index}
                  spec={spec}
                  value={me.arrangement![spec.index]}
                  usedRound={usedRound}
                  selected={selected === spec.index}
                  disabled={!canPick}
                  size="compact"
                  accentHex={st.accent}
                  onClick={
                    canPick
                      ? () => {
                          sound.click();
                          setSelected(spec.index);
                        }
                      : undefined
                  }
                  ariaLabel={`${spec.label} 통 ${me.arrangement![spec.index]}`}
                />
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="mt-2.5 h-[3px] w-full rounded-full border border-white/10"
            style={{
              background:
                'linear-gradient(90deg, #111318 0%, #4B5563 18%, #9CA3AF 35%, #FAF7F0 50%, #9CA3AF 65%, #4B5563 82%, #111318 100%)',
            }}
          />
          {myTurn && (
            <div className="mt-4">
              <HoldToConfirmButton
                variant={role === 'p1' ? 'gold' : 'steel'}
                disabled={selected === null}
                onConfirm={() => {
                  if (selected === null) return;
                  sound.cardFlip();
                  send({ type: 'PICK', slot: selected });
                }}
                className="w-full"
              >
                {selected === null ? '통을 먼저 고르세요' : `${TUBE_SPECS[selected].label} 통 내기 (꾹 누르기)`}
              </HoldToConfirmButton>
            </div>
          )}
        </Panel>
      )}

      {/* 서든데스 숫자 */}
      {pub.phase === 'sd-commit' && me.sdSubmitted === null && canChoose && (
        <Panel>
          <div className={duel ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-5 gap-2'}>
            {(duel?.choices ?? Array.from({ length: 10 }, (_, d) => d)).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  sound.click();
                  setSdValue(d);
                }}
                className={`h-14 border font-bold tabular-nums ${duel ? "text-base" : "font-display text-2xl"} ${
                  sdValue === d
                    ? 'border-[#D4A84B] bg-[#D4A84B]/15 text-[#EAC46D]'
                    : 'border-white/10 bg-[#0A0C12] text-[#F6EEDC]'
                }`}
              >
                {duel ? (d === duel.choices[0] ? '낮은 쪽 · ' : '높은 쪽 · ') : ''}{d}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <HoldToConfirmButton
              variant="red"
              disabled={sdValue === null}
              onConfirm={() => sdValue !== null && send({ type: 'SD_PICK', value: sdValue })}
              className="w-full"
            >
              {sdValue === null ? '숫자를 고르세요' : `${sdValue} 제출 (꾹 누르기)`}
            </HoldToConfirmButton>
          </div>
        </Panel>
      )}

      {/* 진행 버튼 (공용 화면에서도 누를 수 있음) */}
      {pub.revealing && <p role="status" className="text-center text-[#F5DC93]">두 통의 숫자를 공개합니다.</p>}
      {pub.phase === 'round-reveal' && !pub.revealing && (
        <button
          type="button"
          onClick={() => send({ type: 'NEXT' })}
          className="min-h-[52px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] font-bold text-[#0B0D14]"
        >
          {pub.round < pub.totalRounds ? '다음 라운드' : '최종 결과'}
        </button>
      )}
      {pub.phase === 'tie-decision' && (
        <button
          type="button"
          onClick={() => send({ type: 'START_SD' })}
          className="min-h-[52px] bg-[#C0392B] font-bold text-white"
        >
          서든데스 시작
        </button>
      )}
      {pub.phase === 'sd-reveal' && !pub.revealing && (
        <button
          type="button"
          onClick={() => send({ type: 'SD_NEXT' })}
          className="min-h-[52px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] font-bold text-[#0B0D14]"
        >
          결과 판정
        </button>
      )}
    </div>
  );
}