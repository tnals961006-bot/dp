import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { EngineDisplayProps } from '../../../multiplayer/views';
import { P_STYLE } from '../../../multiplayer/views';
import type { PlayerRole } from '../../../multiplayer/types';
import { PlayingCard } from '../PlayingCard';
import type { ShowdownResult } from '../types';
import type { HSPhase } from './engine';

interface CardPub {
  id: string;
  faceUp: boolean;
  value: number | null;
}

export interface HSPublicView {
  phase: HSPhase;
  round: number;
  totalRounds: number;
  isSuddenDeath: boolean;
  firstMover: PlayerRole;
  chips: { p1: number; p2: number };
  pot: number;
  carry: number;
  target: number | null;
  deckCount: number;
  turn: PlayerRole | null;
  streetBets: { p1: number; p2: number };
  stayed: { p1: boolean; p2: boolean };
  hands: { p1: CardPub[]; p2: CardPub[] };
  showdown: ShowdownResult | null;
  fold: import('./engine').HSState['fold'];
  logs: { round: number; winner: PlayerRole | null; summary: string }[];
  lastAction: string | null;
  winner: PlayerRole | null;
  endReason: string | null;
}

const BASE_URL = import.meta.env.BASE_URL;
const ROLES: PlayerRole[] = ['p1', 'p2'];

const PHASE_LABEL: Record<HSPhase, string> = {
  'dice-roll': '한계 숫자 결정',
  'betting-1': '1차 베팅',
  'hit-stay': 'HIT / STAY',
  'betting-2': '2차 베팅',
  showdown: '쇼다운',
  'fold-result': '폴드 종료',
  'tie-decision': '동점 연장',
  finished: '최종 결과',
};

/** 주사위 결과가 나오면 잠깐 숫자가 굴러가는 연출 */
function RollingTarget({
  target,
  onSettle,
}: {
  target: number | null;
  onSettle: () => void;
}) {
  const [shown, setShown] = useState<number | null>(target);
  const prev = useRef<number | null>(target);
  useEffect(() => {
    if (target !== null && prev.current === null) {
      let n = 0;
      const id = window.setInterval(() => {
        n += 1;
        setShown(5 + Math.floor(Math.random() * 8));
        if (n >= 10) {
          window.clearInterval(id);
          setShown(target);
          onSettle();
        }
      }, 70);
      prev.current = target;
      return () => window.clearInterval(id);
    }
    prev.current = target;
    setShown(target);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return <>{shown ?? '—'}</>;
}

function ActionButton({
  children,
  onClick,
  tone = 'gold',
}: {
  children: React.ReactNode;
  onClick: () => void;
  tone?: 'gold' | 'red';
}) {
  return (
    <button
      data-tv-advance=""
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-[54px] items-center justify-center px-9 font-sans text-base font-bold transition-all whitespace-nowrap ${
        tone === 'gold'
          ? 'bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] text-[#0B0D14] hover:brightness-105'
          : 'bg-[#D13838] text-[#F6EEDC] hover:brightness-110'
      }`}
      style={{
        boxShadow:
          tone === 'gold'
            ? 'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.5)'
            : 'inset 0 1px 0 rgba(255, 255, 255, 0.25)',
      }}
    >
      {children}
    </button>
  );
}

export function HitStayDisplay({
  view,
  names,
  sound,
  onAction,
}: EngineDisplayProps) {
  const v = view as HSPublicView;
  const prevPhase = useRef<HSPhase | null>(null);
  const prevHandSize = useRef(0);

  useEffect(() => {
    if (prevPhase.current && prevPhase.current !== v.phase) {
      if (v.phase === 'showdown' || v.phase === 'fold-result') sound.dramaticReveal();
      else if (
        v.phase === 'betting-1' ||
        v.phase === 'betting-2' ||
        v.phase === 'hit-stay'
      )
        sound.click();
    }
    prevPhase.current = v.phase;
  }, [v.phase, v.showdown, sound]);

  const handSize = v.hands.p1.length + v.hands.p2.length;
  useEffect(() => {
    if (handSize > prevHandSize.current && prevHandSize.current > 0)
      sound.cardFlip();
    prevHandSize.current = handSize;
  }, [handSize, sound]);

  const showdownWinner: PlayerRole | null = v.showdown?.winnerId
    ? v.showdown.winnerId === 'player1'
      ? 'p1'
      : 'p2'
    : null;

  const chipBlock = (role: PlayerRole) => {
    const st = P_STYLE[role];
    const right = role === 'p2';
    const active = v.turn === role;
    const pieceFile =
      role === 'p1' ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp';

    return (
      <div
        className={`flex items-center gap-3.5 ${
          right ? 'flex-row-reverse text-right' : ''
        }`}
      >
        <img
          src={`${BASE_URL}${pieceFile}`}
          alt=""
          aria-hidden="true"
          className="h-11 w-11 shrink-0 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div>
          <p
            className="font-kr-display text-lg font-bold"
            style={{ color: st.text }}
          >
            {st.symbol} {names[role]}
          </p>
          <p className="font-sans text-xs text-[#9CA3AF]">
            {v.firstMover === role ? '선공' : '후공'}
            {v.stayed[role] && v.phase === 'hit-stay' ? ' · STAY 확정' : ''}
            {active ? (
              <span className="font-semibold" style={{ color: st.text }}>
                {' '}
                · 진행 차례
              </span>
            ) : null}
          </p>
        </div>
        <div className={right ? 'mr-auto text-left' : 'ml-auto text-right'}>
          <p className="font-sans text-[11px] font-medium text-[#9CA3AF]">
            보유 칩
          </p>
          <motion.p
            key={v.chips[role]}
            initial={{ scale: 1.25, opacity: 0.55 }}
            animate={{ scale: 1, opacity: 1 }}
            className="font-display text-4xl font-bold tabular-nums leading-none text-[#F6EEDC]"
          >
            {v.chips[role]}
          </motion.p>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* 상단 HUD */}
      <div className="hdp-goldline">
        <div
          className="grid grid-cols-[1fr_auto_1fr] items-center gap-5 bg-[#0E111A] px-6 py-4"
          style={{
            backgroundImage:
              'radial-gradient(50% 90% at 50% 0%, rgba(212, 168, 75, 0.14), transparent 70%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
          }}
        >
          {chipBlock('p1')}

          <div className="flex items-center gap-6 border-x border-[#283044] px-7 text-center">
            <div>
              <p className="font-sans text-xs font-semibold text-[#EAC46D]">
                한계 숫자
              </p>
              <p className="mt-0.5 font-display text-5xl font-bold tabular-nums leading-none text-[#EAC46D]">
                <RollingTarget
                  target={v.target}
                  onSettle={() => sound.reveal()}
                />
              </p>
            </div>
            <div className="flex flex-col items-center">
              <span className="h-4 w-[1px] bg-[#D13838]/60" />
              <span className="my-1 font-display text-xs font-bold tracking-widest text-[#D13838]">
                VS
              </span>
              <span className="h-4 w-[1px] bg-[#D13838]/60" />
            </div>
            <div>
              <p className="font-sans text-xs font-semibold text-[#CBD2E1]">
                현재 팟
              </p>
              <motion.p
                key={v.pot}
                initial={{ y: -6, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="mt-0.5 font-display text-4xl font-bold tabular-nums leading-none text-[#F6EEDC]"
              >
                {v.pot}
              </motion.p>
            </div>
          </div>

          {chipBlock('p2')}
        </div>
      </div>

      {/* 라운드 · 단계 바 */}
      <div
        className="flex items-center justify-between border border-[#283044] bg-[#0B0D14] px-4 py-2 font-sans text-xs text-[#9CA3AF]"
        style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)' }}
      >
        <span className="font-semibold text-[#EAC46D]">
          {v.isSuddenDeath
            ? `서든데스 ${v.round}라운드`
            : `${v.round} / ${v.totalRounds} 라운드`}{' '}
          · <span className="text-[#F6EEDC]">{PHASE_LABEL[v.phase]}</span>
        </span>
        <span className="tabular-nums">
          남은 카드 <strong className="font-display text-[#F6EEDC]">{v.deckCount}</strong>장{' '}
          {v.carry > 0 ? `· 이월 ${v.carry}칩` : ''}
        </span>
      </div>

      {/* 아레나 메인 테이블 */}
      <div
        className="relative flex flex-1 flex-col justify-center gap-6 overflow-hidden border border-[#2C344A] bg-[#0E111A] bg-cover bg-center p-6"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(11, 13, 20, 0.86) 0%, rgba(14, 17, 26, 0.82) 50%, rgba(11, 13, 20, 0.92) 100%), url('${BASE_URL}bg-stage-arena.webp')`,
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
        }}
      >
        {ROLES.map((role) => {
          const st = P_STYLE[role];
          const hand = v.hands[role];
          const isTurn = v.turn === role;
          const summary = v.showdown
            ? role === 'p1'
              ? v.showdown.p1Summary
              : v.showdown.p2Summary
            : null;
          return (
            <div
              key={role}
              className="flex items-center gap-5 border bg-[#0B0D14]/80 px-5 py-4 backdrop-blur-[2px] transition-colors"
              style={{
                borderColor: isTurn ? st.accent : 'rgba(40, 48, 68, 0.85)',
                boxShadow: isTurn
                  ? `inset 0 1px 0 rgba(255, 240, 200, 0.2), 0 0 24px -10px ${st.accent}`
                  : 'inset 0 1px 0 rgba(255, 240, 200, 0.1)',
              }}
            >
              <div className="w-36 shrink-0">
                <p
                  className="font-kr-display text-base font-bold"
                  style={{ color: st.text }}
                >
                  {st.symbol} {names[role]}
                </p>
                {(v.phase === 'betting-1' || v.phase === 'betting-2') && (
                  <p className="mt-1 font-sans text-xs tabular-nums text-[#9CA3AF]">
                    이번 베팅{' '}
                    <strong className="font-display text-[#F6EEDC]">
                      {v.streetBets[role]}
                    </strong>
                    칩
                  </p>
                )}
                {summary && (
                  <p
                    className={`mt-1 font-sans text-sm font-bold ${
                      summary.isBust ? 'text-[#FCA5A5]' : 'text-[#F6EEDC]'
                    }`}
                  >
                    합계{' '}
                    <span className="font-display text-lg">{summary.sum}</span>
                    {summary.isBust ? ' · 버스트' : ''}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5">
                <AnimatePresence initial={false}>
                  {hand.map((c) => (
                    <motion.div
                      key={c.id}
                      initial={{ y: -24, opacity: 0, rotate: -5 }}
                      animate={{ y: 0, opacity: 1, rotate: 0 }}
                    >
                      <PlayingCard
                        card={{
                          id: c.id,
                          value: c.value ?? 0,
                          faceUp: c.faceUp,
                        }}
                        showValue={c.value !== null}
                        ownerAccent={st.accent}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
                {hand.length === 0 && (
                  <p className="font-sans text-sm text-[#6B7280]">
                    배분된 카드 없음
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {/* 중앙 무대 상태 안내 및 조작 */}
        <div className="pt-1 text-center">
          {v.phase === 'dice-roll' && (
            <div className="space-y-3">
              <p className="font-kr-display text-2xl font-bold text-[#F6EEDC]">
                {v.round}라운드 · 선공{' '}
                <span style={{ color: P_STYLE[v.firstMover].text }}>
                  {P_STYLE[v.firstMover].symbol} {names[v.firstMover]}
                </span>
              </p>
              <ActionButton
                onClick={() => {
                  sound.click();
                  onAction({ type: 'ROLL' });
                }}
              >
                한계 숫자 주사위 굴리기
              </ActionButton>
            </div>
          )}

          {(v.phase === 'betting-1' ||
            v.phase === 'betting-2' ||
            v.phase === 'hit-stay') &&
            v.turn && (
              <p
                className="font-kr-display text-xl font-bold"
                style={{ color: P_STYLE[v.turn].text }}
              >
                {P_STYLE[v.turn].symbol} {names[v.turn]}의 기기에서{' '}
                {v.phase === 'hit-stay' ? 'HIT 또는 STAY' : '베팅'}을 선택하는
                중
              </p>
            )}

          {v.lastAction && v.phase !== 'dice-roll' && (
            <p className="mt-1.5 font-sans text-sm text-[#9CA3AF]">
              직전 행동: {v.lastAction}
            </p>
          )}

          {v.phase === 'showdown' && v.showdown && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 space-y-3"
            >
              <p
                className="font-kr-display text-3xl font-bold"
                style={{
                  color: showdownWinner
                    ? P_STYLE[showdownWinner].text
                    : '#EAC46D',
                }}
              >
                {showdownWinner
                  ? `${P_STYLE[showdownWinner].symbol} ${names[showdownWinner]} 팟 획득`
                  : '무승부 · 팟 반분'}
              </p>
              <p className="font-sans text-sm text-[#CBD2E1]">
                {v.showdown.reasonLabel}
              </p>
              <ActionButton
                onClick={() => {
                  sound.click();
                  onAction({ type: 'FINISH_ROUND' });
                }}
              >
                다음으로
              </ActionButton>
            </motion.div>
          )}

          {v.phase === 'fold-result' && v.fold && (
            <div className="mt-2 space-y-3">
              <p
                className="font-kr-display text-3xl font-bold"
                style={{ color: P_STYLE[v.fold.winner].text }}
              >
                {names[v.fold.by]} 폴드 · {P_STYLE[v.fold.winner].symbol}{' '}
                {names[v.fold.winner]} · 팟 {v.fold.pot}칩
              </p>
              <p className="text-[#E9DFCD]">
                {v.fold.net != null && `순이익 +${v.fold.net}칩　·　`}
                {v.fold.decideBy ? '승자가 패 공개 여부를 정하고 있습니다' : v.fold.revealed
                  ? `승자의 패 공개 · 합계 ${v.hands[v.fold.winner].reduce((n,c) => n + (c.value ?? 0), 0)}` : '승자의 패 비공개'}
              </p>
              {!v.fold.decideBy && <ActionButton
                onClick={() => {
                  sound.click();
                  onAction({ type: 'FINISH_ROUND' });
                }}
              >
                다음으로
              </ActionButton>}
            </div>
          )}

          {v.phase === 'tie-decision' && (
            <div className="space-y-3">
              <p className="font-kr-display text-3xl font-bold text-[#F6EEDC]">
                보유 칩 <span className="font-display">{v.chips.p1}</span> :{' '}
                <span className="font-display">{v.chips.p2}</span> 동점
              </p>
              <ActionButton
                tone="red"
                onClick={() => {
                  sound.click();
                  onAction({ type: 'SUDDEN' });
                }}
              >
                서든데스 라운드
              </ActionButton>
            </div>
          )}

          {v.phase === 'finished' && v.winner && (
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
                최종 승자
              </p>
              <p
                className="font-kr-display mt-2 text-4xl font-bold"
                style={{ color: P_STYLE[v.winner].text }}
              >
                {P_STYLE[v.winner].symbol} {names[v.winner]}
              </p>
              <p className="mt-2 font-sans text-sm text-[#CBD2E1]">
                {v.endReason}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 라운드 기록 스트립 */}
      {v.logs.length > 0 && (
        <div className="flex flex-wrap gap-2 font-sans text-xs">
          {v.logs.map((l, i) => (
            <span
              key={i}
              className="border border-[#283044] bg-[#0E111A] px-2.5 py-1 text-[#CBD2E1]"
              style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.1)' }}
            >
              <span className="font-display font-bold text-[#EAC46D]">
                {l.round}R
              </span>{' '}
              ·{' '}
              {l.winner ? (
                <b style={{ color: P_STYLE[l.winner].text }}>
                  {P_STYLE[l.winner].symbol} {names[l.winner]}
                </b>
              ) : (
                '반분'
              )}{' '}
              · {l.summary}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}