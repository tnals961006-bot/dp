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

const BASE_URL = import.meta.env.BASE_URL;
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
    if (prevPhase.current !== v.phase && (v.phase === 'finished' || v.phase === 'draw')) {
      sound.dramaticReveal();
    }
    prevPhase.current = v.phase;
  }, [v.phase, sound]);

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* 상단 무대 상태 헤더 */}
      <div className="hdp-goldline">
        <div
          className="bg-[#0E111A] px-6 py-4 text-center"
          style={{
            backgroundImage:
              'radial-gradient(60% 80% at 50% 0%, rgba(212, 168, 75, 0.14), transparent 70%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
          }}
        >
          {v.phase === 'setup' && (
            <>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
                비밀 수식 설정 단계
              </p>
              <p className="font-kr-display mt-1.5 text-2xl font-bold text-[#F6EEDC]">
                각자 기기에서 9칸 비밀 정답 수식을 정하세요
              </p>
              <div className="mt-3 flex justify-center gap-10">
                {ROLES.map((r) => {
                  const done = v.setupDone[r];
                  return (
                    <p
                      key={r}
                      className="font-kr-display text-lg font-bold"
                      style={{ color: done ? P_STYLE[r].text : '#8B93A7' }}
                    >
                      {P_STYLE[r].symbol} {names[r]}{' '}
                      <span className="font-sans text-sm font-semibold">
                        {done ? '설정 완료' : '입력 중…'}
                      </span>
                    </p>
                  );
                })}
              </div>
            </>
          )}

          {v.phase === 'playing' && v.turn && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="hidden items-center gap-3 font-sans text-xs text-[#CBD2E1] sm:flex">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 bg-[#2FA36B]" />
                  일치
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 bg-[#E0B43A]" />
                  위치다름
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 bg-[#C9413F]" />
                  없음
                </span>
              </div>

              <p
                className="font-kr-display mx-auto text-2xl font-bold"
                style={{ color: P_STYLE[v.turn].text }}
              >
                {v.awaitingLastChance
                  ? `${P_STYLE.p1.symbol} ${names.p1} 정답 해독 · ${P_STYLE.p2.symbol} ${names.p2}의 마지막 기회`
                  : `${P_STYLE[v.turn].symbol} ${names[v.turn]}의 추리 차례`}
              </p>

              <div className="hidden w-32 sm:block" aria-hidden="true" />
            </div>
          )}

          {v.phase === 'finished' && v.winner && (
            <>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
                최종 승자
              </p>
              <p
                className="font-kr-display mt-1 text-4xl font-bold"
                style={{ color: P_STYLE[v.winner].text }}
              >
                {P_STYLE[v.winner].symbol} {names[v.winner]}
              </p>
              <p className="mt-1 font-sans text-sm text-[#CBD2E1]">
                {v.endReason}
              </p>
            </>
          )}

          {v.phase === 'draw' && (
            <div className="space-y-3">
              <p className="font-kr-display text-3xl font-bold text-[#F6EEDC]">
                동시 해독 무승부
              </p>
              <p className="font-sans text-sm text-[#CBD2E1]">{v.endReason}</p>
              <button
                data-tv-advance=""
                type="button"
                onClick={() => {
                  sound.click();
                  onAction({ type: 'REMATCH' });
                }}
                className="min-h-[52px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-8 font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
                }}
              >
                다시 하기
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 아레나 양측 추리판 (원거리 시인성 강화) */}
      <div
        className="grid flex-1 grid-cols-1 gap-4 bg-cover bg-center lg:grid-cols-2"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(11, 13, 20, 0.88) 0%, rgba(14, 17, 26, 0.84) 50%, rgba(11, 13, 20, 0.92) 100%), url('${BASE_URL}bg-stage-arena.webp')`,
        }}
      >
        {ROLES.map((r) => {
          const st = P_STYLE[r];
          const opp: PlayerRole = r === 'p1' ? 'p2' : 'p1';
          const isTurn = v.turn === r;
          const pieceFile =
            r === 'p1' ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp';

          return (
            <div
              key={r}
              className="flex flex-col justify-between border bg-[#0E111A]/85 p-5 backdrop-blur-[2px] transition-all"
              style={{
                borderColor: isTurn ? st.accent : 'rgba(44, 52, 74, 0.9)',
                boxShadow: isTurn
                  ? `inset 0 1px 0 rgba(255, 240, 200, 0.22), 0 0 28px -10px ${st.accent}`
                  : 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
              }}
            >
              <div>
                <div className="mb-4 flex items-center justify-between border-b border-[#283044] pb-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={`${BASE_URL}${pieceFile}`}
                      alt=""
                      aria-hidden="true"
                      className="h-8 w-8 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                    <p
                      className="font-kr-display text-lg font-bold"
                      style={{ color: st.text }}
                    >
                      {st.symbol} {names[r]}의 추리판
                    </p>
                  </div>
                  <span className="font-sans text-xs text-[#9CA3AF]">
                    시도{' '}
                    <strong
                      className="font-display text-xl font-bold"
                      style={{ color: st.text }}
                    >
                      {v.guesses[r].length}
                    </strong>
                    회
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {v.guesses[r].map((g, i) => (
                    <EquationRow
                      key={i}
                      value={g.guess}
                      signals={g.signals}
                      accentHex={st.accent}
                      turnLabel={`${i + 1}`}
                    />
                  ))}
                  {v.guesses[r].length === 0 && (
                    <p className="py-6 text-center font-sans text-sm text-[#6B7280]">
                      제출된 추리 없음
                    </p>
                  )}
                </div>
              </div>

              {v.secrets?.[opp] && (
                <div className="mt-5 border-t border-[#283044] pt-3.5">
                  <p className="mb-2 font-sans text-xs text-[#9CA3AF]">
                    정답 ({P_STYLE[opp].symbol} {names[opp]}의 비밀 수식)
                  </p>
                  <EquationRow
                    value={v.secrets[opp]!}
                    accentHex={P_STYLE[opp].accent}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EquationMpPhone({
  role,
  view,
  publicView,
  names,
  sound,
  send,
}: EnginePhoneProps) {
  const pub = publicView as EQPublic | null;
  const me = view as {
    secret: string | null;
    keyStates: Record<string, KeyColorState>;
  } | null;
  const [input, setInput] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const myCount = pub?.guesses[role].length ?? 0;

  useEffect(() => {
    setInput('');
    setErr(null);
  }, [myCount]);

  if (!pub || !me) return null;
  const st = P_STYLE[role];
  const pieceFile =
    role === 'p1' ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp';

  if (pub.phase === 'setup' && !me.secret) {
    return (
      <SecretSetupPhase
        player={{
          id: role === 'p1' ? 'player1' : 'player2',
          name: names[role],
          pieces: 0,
          color: st.accent,
        }}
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
    <div className="flex flex-col gap-3 pb-24 sm:pb-4">
      {/* 상단 내 상태 & 비밀 정답 수식 */}
      <div className={myTurn ? 'hdp-goldline' : ''}>
        <div
          className="border border-[#2C344A] bg-[#10131D] p-4"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(255,240,200,0.03) 0%, transparent 35%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img
                src={`${BASE_URL}${pieceFile}`}
                alt=""
                aria-hidden="true"
                className="h-5 w-5 object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <p
                className="font-kr-display text-sm font-bold"
                style={{ color: st.text }}
              >
                {st.symbol} {names[role]}
              </p>
            </div>
            <span className="font-sans text-xs tabular-nums text-[#9CA3AF]">
              추리{' '}
              <strong className="font-display text-sm text-[#F6EEDC]">
                {pub.guesses[role].length}
              </strong>
              회
            </span>
          </div>

          <p className="mt-1.5 font-sans text-base font-semibold text-[#F6EEDC]">
            {pub.phase === 'setup' && '설정 완료 · 상대를 기다리는 중'}
            {pub.phase === 'playing' &&
              (myTurn
                ? pub.awaitingLastChance
                  ? '마지막 기회 · 상대 수식을 맞히면 무승부입니다'
                  : '내 추리 차례입니다'
                : '상대가 추리하는 중')}
            {pub.phase === 'finished' &&
              (pub.winner === role ? '최종 승리' : '경기 종료')}
            {pub.phase === 'draw' && '동시 해독 무승부'}
          </p>

          {me.secret && (
            <div className="mt-3 border-t border-[#283044] pt-3">
              <p className="mb-1.5 font-sans text-[11px] text-[#9CA3AF]">
                내 비밀 정답 수식 (내 기기에서만 표시)
              </p>
              <EquationRow value={me.secret} accentHex={st.accent} compact />
            </div>
          )}
        </div>
      </div>

      {/* 내 이전 추리 기록 */}
      {pub.guesses[role].length > 0 && (
        <div
          className="flex flex-col gap-1.5 border border-[#2C344A] bg-[#10131D] p-3"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.14)' }}
        >
          <div className="mb-1 flex items-center justify-between font-sans text-[11px] text-[#9CA3AF]">
            <span>내 추리 기록</span>
            <div className="flex items-center gap-2.5 text-[#CBD2E1]">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 bg-[#2FA36B]" />
                일치
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 bg-[#E0B43A]" />
                위치다름
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 bg-[#C9413F]" />
                없음
              </span>
            </div>
          </div>
          {pub.guesses[role].map((g, i) => (
            <EquationRow
              key={i}
              value={g.guess}
              signals={g.signals}
              accentHex={st.accent}
              turnLabel={`${i + 1}`}
              compact
            />
          ))}
        </div>
      )}

      {/* 내 차례 추리 입력 및 키패드 */}
      {pub.phase === 'playing' && myTurn && (
        <div
          className="border border-[#2C344A] bg-[#10131D] p-3"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)' }}
        >
          <EquationRow
            value={input}
            accentHex={st.accent}
            isActiveInput
            hasError={!!err}
          />
          {err && (
            <p className="mt-2 font-sans text-xs font-semibold text-[#FCA5A5]">
              {err}
            </p>
          )}
          <div className="mt-3">
            <VirtualKeypad
              keyStates={me.keyStates}
              accentHex={st.accent}
              holdVariant={role === 'p1' ? 'gold' : 'steel'}
              submitLabel="추리 제출"
              canSubmit={input.length === EQUATION_LENGTH}
              canBackspace={input.length > 0}
              onChar={(ch) => {
                setErr(null);
                setInput((p) => (p.length < EQUATION_LENGTH ? p + ch : p));
              }}
              onBackspace={() => {
                setErr(null);
                setInput((p) => p.slice(0, -1));
              }}
              onClear={() => {
                setErr(null);
                setInput('');
              }}
              onSubmit={submit}
            />
          </div>
        </div>
      )}
    </div>
  );
}