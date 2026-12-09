import { useEffect, useRef, useState } from 'react';
import type { EngineDisplayProps, EnginePhoneProps } from '../../../multiplayer/views';
import { P_STYLE } from '../../../multiplayer/views';
import type { PlayerRole } from '../../../multiplayer/types';
import { EQUATION_LENGTH, validateEquation } from '../logic';
import type { GuessEntry, KeyColorState } from '../types';
import { EquationRow } from '../EquationRow';
import { VirtualKeypad } from '../VirtualKeypad';
import { SecretSetupPhase } from '../SecretSetupPhase';
import type { EQPhase } from './engine';

interface EQPublic {
  phase: EQPhase;
  turn: PlayerRole | null;
  setupDone: { p1: boolean; p2: boolean };
  guesses: { p1: GuessEntry[]; p2: GuessEntry[] };
  awaitingLastChance: boolean;
  winner: PlayerRole | null;
  endReason: string | null;
  secrets: { p1: string | null; p2: string | null } | null;
}

const ROLES: PlayerRole[] = ['p1', 'p2'];

export function EquationMpDisplay({ view, names, sound, onAction }: EngineDisplayProps) {
  const v = view as EQPublic;
  const total = v.guesses.p1.length + v.guesses.p2.length;
  const prev = useRef(total);
  const prevPhase = useRef(v.phase);
  useEffect(() => {
    if (total > prev.current) sound.cardFlip();
    prev.current = total;
  }, [total, sound]);
  useEffect(() => {
    if (prevPhase.current !== v.phase && (v.phase === 'finished' || v.phase === 'draw')) sound.gameVictory();
    prevPhase.current = v.phase;
  }, [v.phase, sound]);

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="border border-[#283044] bg-[#0B0D14] px-6 py-4 text-center">
        {v.phase === 'setup' && (
          <>
            <p className="font-display text-sm tracking-[0.3em] text-[#8B93A7]">SECRET EQUATION</p>
            <p className="mt-2 text-2xl font-bold text-[#F3F4F6]">각자 폰에서 9칸 비밀 정답 수식을 정하세요</p>
            <div className="mt-3 flex justify-center gap-10">
              {ROLES.map((r) => (
                <p key={r} className="text-lg font-semibold" style={{ color: v.setupDone[r] ? '#2ECC71' : '#8B93A7' }}>
                  {P_STYLE[r].symbol} {names[r]} {v.setupDone[r] ? '설정 완료 ✓' : '설정 중…'}
                </p>
              ))}
            </div>
          </>
        )}
        {v.phase === 'playing' && v.turn && (
          <p className="text-2xl font-bold" style={{ color: P_STYLE[v.turn].text }}>
            {v.awaitingLastChance ? `🔥 ${names.p1} 정답! ${names.p2}의 마지막 기회` : `${names[v.turn]}의 추리 차례`}
          </p>
        )}
        {v.phase === 'finished' && v.winner && (
          <>
            <p className="font-display text-sm tracking-[0.3em] text-[#8B93A7]">WINNER</p>
            <p className="mt-1 text-4xl font-bold" style={{ color: P_STYLE[v.winner].text }}>
              {names[v.winner]}
            </p>
            <p className="mt-1 text-[#B4BCCF]">{v.endReason}</p>
          </>
        )}
        {v.phase === 'draw' && (
          <div className="space-y-3">
            <p className="text-3xl font-bold text-[#F3F4F6]">무승부!</p>
            <p className="text-[#B4BCCF]">{v.endReason}</p>
            <button type="button" onClick={() => { sound.click(); onAction({ type: 'REMATCH' }); }} className="min-h-[52px] bg-[#D4A84B] px-8 font-bold text-[#0B0D14]">
              다시 하기
            </button>
          </div>
        )}
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
        {ROLES.map((r) => {
          const st = P_STYLE[r];
          const opp: PlayerRole = r === 'p1' ? 'p2' : 'p1';
          return (
            <div key={r} className={`border bg-[#141824] p-4 ${v.turn === r ? 'border-[#D4A84B]' : 'border-[#283044]'}`}>
              <p className="mb-3 text-sm font-semibold" style={{ color: st.text }}>
                {st.symbol} {names[r]}의 추리판 · {v.guesses[r].length}회
              </p>
              <div className="flex flex-col gap-2">
                {v.guesses[r].map((g, i) => (
                  <EquationRow key={i} value={g.guess} signals={g.signals} accentHex={st.accent} turnLabel={`${i + 1}`} compact />
                ))}
                {v.guesses[r].length === 0 && <p className="text-sm text-[#6B7280]">아직 추리 없음</p>}
              </div>
              {v.secrets?.[opp] && (
                <div className="mt-4 border-t border-[#283044] pt-3">
                  <p className="mb-2 text-xs text-[#8B93A7]">정답 ({names[opp]}의 비밀 수식)</p>
                  <EquationRow value={v.secrets[opp]!} accentHex={P_STYLE[opp].accent} compact />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EquationMpPhone({ role, view, publicView, names, sound, send }: EnginePhoneProps) {
  const pub = publicView as EQPublic | null;
  const me = view as { secret: string | null; keyStates: Record<string, KeyColorState> } | null;
  const [input, setInput] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const myCount = pub?.guesses[role].length ?? 0;
  useEffect(() => {
    setInput('');
    setErr(null);
  }, [myCount]);
  if (!pub || !me) return null;
  const st = P_STYLE[role];

  if (pub.phase === 'setup' && !me.secret) {
    return (
      <SecretSetupPhase
        player={{ id: role === 'p1' ? 'player1' : 'player2', name: names[role], pieces: 0, color: st.accent }}
        stepNumber={role === 'p1' ? 1 : 2}
        sound={sound}
        onConfirmSecret={(eq) => send({ type: 'SECRET', equation: eq })}
      />
    );
  }

  const myTurn = pub.turn === role;
  const submit = () => {
    const v = validateEquation(input);
    if (!v.valid) {
      sound.playLose();
      setErr(v.error ?? '올바른 9칸 수식이 아닙니다.');
      return;
    }
    send({ type: 'GUESS', guess: input });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="border border-[#283044] bg-[#141824] p-4">
        <p className="text-sm font-bold" style={{ color: st.text }}>
          {st.symbol} {names[role]}
        </p>
        <p className="mt-1 text-base font-semibold text-[#F3F4F6]">
          {pub.phase === 'setup' && '설정 완료! 상대를 기다리는 중…'}
          {pub.phase === 'playing' && (myTurn ? (pub.awaitingLastChance ? '🔥 마지막 기회! 상대 수식을 맞히면 무승부' : '내 추리 차례') : '상대가 추리하는 중…')}
          {pub.phase === 'finished' && (pub.winner === role ? '🏆 최종 승리!' : '경기 종료 · 다음엔 꼭!')}
          {pub.phase === 'draw' && '무승부!'}
        </p>
        {me.secret && (
          <div className="mt-3">
            <p className="mb-1 text-[11px] text-[#8B93A7]">내 비밀 수식 (나만 보임)</p>
            <EquationRow value={me.secret} accentHex={st.accent} compact />
          </div>
        )}
      </div>

      {pub.guesses[role].length > 0 && (
        <div className="flex flex-col gap-1.5 border border-[#283044] bg-[#141824] p-3">
          {pub.guesses[role].map((g, i) => (
            <EquationRow key={i} value={g.guess} signals={g.signals} accentHex={st.accent} turnLabel={`${i + 1}`} compact />
          ))}
        </div>
      )}

      {pub.phase === 'playing' && myTurn && (
        <div className="border border-[#283044] bg-[#141824] p-3">
          <EquationRow value={input} accentHex={st.accent} isActiveInput hasError={!!err} />
          {err && <p className="mt-2 text-xs text-[#E74C3C]">{err}</p>}
          <div className="mt-3">
            <VirtualKeypad
              keyStates={me.keyStates}
              accentHex={st.accent}
              holdVariant={role === 'p1' ? 'gold' : 'steel'}
              submitLabel="추리 제출"
              canSubmit={input.length === EQUATION_LENGTH}
              canBackspace={input.length > 0}
              onChar={(ch) => { setErr(null); setInput((p) => (p.length < EQUATION_LENGTH ? p + ch : p)); }}
              onBackspace={() => { setErr(null); setInput((p) => p.slice(0, -1)); }}
              onClear={() => { setErr(null); setInput(''); }}
              onSubmit={submit}
            />
          </div>
        </div>
      )}
    </div>
  );
}
