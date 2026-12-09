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
  fold: { by: PlayerRole; winner: PlayerRole; pot: number } | null;
  logs: { round: number; winner: PlayerRole | null; summary: string }[];
  lastAction: string | null;
  winner: PlayerRole | null;
  endReason: string | null;
}

const ROLES: PlayerRole[] = ['p1', 'p2'];
const PHASE_LABEL: Record<HSPhase, string> = {
  'dice-roll': 'DICE',
  'betting-1': '1차 베팅',
  'hit-stay': 'HIT / STAY',
  'betting-2': '2차 베팅',
  showdown: 'SHOWDOWN',
  'fold-result': 'FOLD',
  'tie-decision': 'TIE',
  finished: 'FINAL',
};

/** 주사위 결과가 나오면 잠깐 숫자가 굴러가는 연출 */
function RollingTarget({ target, onSettle }: { target: number | null; onSettle: () => void }) {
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

function ActionButton({ children, onClick, tone = 'gold' }: { children: React.ReactNode; onClick: () => void; tone?: 'gold' | 'red' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-[52px] items-center justify-center px-8 text-base font-bold transition-colors ${
        tone === 'gold' ? 'bg-[#D4A84B] text-[#0B0D14] hover:bg-[#EAC46D]' : 'bg-[#C0392B] text-white hover:bg-[#E74C3C]'
      }`}
    >
      {children}
    </button>
  );
}

export function HitStayDisplay({ view, names, sound, onAction }: EngineDisplayProps) {
  const v = view as HSPublicView;
  const prevPhase = useRef<HSPhase | null>(null);
  const prevHandSize = useRef(0);

  useEffect(() => {
    if (prevPhase.current && prevPhase.current !== v.phase) {
      if (v.phase === 'showdown') {
        if (v.showdown?.winnerId) sound.roundWin();
        else sound.reveal();
      } else if (v.phase === 'fold-result') sound.reveal();
      else if (v.phase === 'finished') sound.gameVictory();
      else if (v.phase === 'betting-1' || v.phase === 'betting-2' || v.phase === 'hit-stay') sound.click();
    }
    prevPhase.current = v.phase;
  }, [v.phase, v.showdown, sound]);

  const handSize = v.hands.p1.length + v.hands.p2.length;
  useEffect(() => {
    if (handSize > prevHandSize.current && prevHandSize.current > 0) sound.cardFlip();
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
    return (
      <div className={`flex items-center gap-4 ${right ? 'flex-row-reverse text-right' : ''}`}>
        <div>
          <p className="text-lg font-bold" style={{ color: st.text }}>
            {st.symbol} {names[role]}
          </p>
          <p className="text-xs text-[#8B93A7]">
            {v.firstMover === role ? '선공' : '후공'}
            {v.stayed[role] && v.phase === 'hit-stay' ? ' · STAY' : ''}
            {active ? <span className="text-[#2ECC71]"> · ● 차례</span> : ''}
          </p>
        </div>
        <div className={right ? 'text-left' : 'text-right'}>
          <p className="font-display text-[10px] tracking-[0.25em] text-[#8B93A7]">CHIPS</p>
          <motion.p
            key={v.chips[role]}
            initial={{ scale: 1.3, opacity: 0.5 }}
            animate={{ scale: 1, opacity: 1 }}
            className="font-display text-4xl font-bold tabular-nums text-[#F3F4F6]"
          >
            {v.chips[role]}
          </motion.p>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-5">
      {/* HUD */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border border-[#283044] bg-[#0B0D14] px-6 py-4">
        {chipBlock('p1')}
        <div className="flex items-center gap-6 text-center">
          <div>
            <p className="font-display text-[10px] tracking-[0.25em] text-[#8B93A7]">TARGET</p>
            <p className="font-display text-5xl font-bold text-[#D4A84B]">
              <RollingTarget target={v.target} onSettle={() => sound.reveal()} />
            </p>
          </div>
          <div>
            <p className="font-display text-[10px] tracking-[0.25em] text-[#8B93A7]">POT</p>
            <motion.p key={v.pot} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display text-3xl font-bold tabular-nums text-[#F3F4F6]">
              {v.pot}
            </motion.p>
          </div>
        </div>
        {chipBlock('p2')}
      </div>

      <div className="flex items-center justify-between text-xs text-[#8B93A7]">
        <span className="font-display tracking-[0.2em] text-[#D4A84B]">
          ROUND {v.isSuddenDeath ? `${v.round} · SUDDEN DEATH` : `${v.round}/${v.totalRounds}`} · {PHASE_LABEL[v.phase]}
        </span>
        <span>덱 {v.deckCount}장 {v.carry > 0 ? `· 이월 ${v.carry}칩` : ''}</span>
      </div>

      {/* 테이블 */}
      <div className="flex flex-1 flex-col justify-center gap-6 border border-[#283044] bg-[radial-gradient(ellipse_at_center,rgba(46,90,60,0.18),transparent_70%)] p-6">
        {ROLES.map((role) => {
          const st = P_STYLE[role];
          const hand = v.hands[role];
          const summary = v.showdown ? (role === 'p1' ? v.showdown.p1Summary : v.showdown.p2Summary) : null;
          return (
            <div key={role} className="flex items-center gap-5">
              <div className="w-32 shrink-0">
                <p className="text-sm font-bold" style={{ color: st.text }}>
                  {st.symbol} {names[role]}
                </p>
                {(v.phase === 'betting-1' || v.phase === 'betting-2') && (
                  <p className="mt-1 font-mono text-xs text-[#8B93A7]">이번 베팅 {v.streetBets[role]}칩</p>
                )}
                {summary && (
                  <p className={`mt-1 text-sm font-bold ${summary.isBust ? 'text-[#E74C3C]' : 'text-[#F3F4F6]'}`}>
                    합 {summary.sum}
                    {summary.isBust ? ' · BUST' : ''}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5">
                <AnimatePresence initial={false}>
                  {hand.map((c) => (
                    <motion.div key={c.id} initial={{ y: -30, opacity: 0, rotate: -6 }} animate={{ y: 0, opacity: 1, rotate: 0 }}>
                      <PlayingCard card={{ id: c.id, value: c.value ?? 0, faceUp: c.faceUp }} showValue={c.value !== null} ownerAccent={st.accent} />
                    </motion.div>
                  ))}
                </AnimatePresence>
                {hand.length === 0 && <p className="text-sm text-[#6B7280]">카드 없음</p>}
              </div>
            </div>
          );
        })}

        {/* 상태 안내 */}
        <div className="text-center">
          {v.phase === 'dice-roll' && (
            <div className="space-y-3">
              <p className="text-2xl font-bold text-[#F3F4F6]">
                {v.round}라운드 · 선공 {names[v.firstMover]}
              </p>
              <ActionButton onClick={() => { sound.click(); onAction({ type: 'ROLL' }); }}>🎲 한계 숫자 주사위 굴리기</ActionButton>
            </div>
          )}
          {(v.phase === 'betting-1' || v.phase === 'betting-2' || v.phase === 'hit-stay') && v.turn && (
            <p className="text-xl font-semibold" style={{ color: P_STYLE[v.turn].text }}>
              {names[v.turn]}의 폰에서 {v.phase === 'hit-stay' ? 'HIT 또는 STAY' : '베팅'}을 고르는 중…
            </p>
          )}
          {v.lastAction && v.phase !== 'dice-roll' && <p className="mt-1 text-sm text-[#8B93A7]">직전: {v.lastAction}</p>}
          {v.phase === 'showdown' && v.showdown && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-2 space-y-3">
              <p className="text-3xl font-bold" style={{ color: showdownWinner ? P_STYLE[showdownWinner].text : '#B4BCCF' }}>
                {showdownWinner ? `${names[showdownWinner]} 팟 획득!` : '팟 반분'}
              </p>
              <p className="text-[#B4BCCF]">{v.showdown.reasonLabel}</p>
              <ActionButton onClick={() => { sound.click(); onAction({ type: 'FINISH_ROUND' }); }}>다음으로</ActionButton>
            </motion.div>
          )}
          {v.phase === 'fold-result' && v.fold && (
            <div className="mt-2 space-y-3">
              <p className="text-3xl font-bold" style={{ color: P_STYLE[v.fold.winner].text }}>
                {names[v.fold.by]} 폴드 · {names[v.fold.winner]} +{v.fold.pot}칩
              </p>
              <ActionButton onClick={() => { sound.click(); onAction({ type: 'FINISH_ROUND' }); }}>다음으로</ActionButton>
            </div>
          )}
          {v.phase === 'tie-decision' && (
            <div className="space-y-3">
              <p className="text-3xl font-bold text-[#F3F4F6]">
                칩 {v.chips.p1} : {v.chips.p2} 동점!
              </p>
              <ActionButton tone="red" onClick={() => { sound.click(); onAction({ type: 'SUDDEN' }); }}>서든데스 라운드</ActionButton>
            </div>
          )}
          {v.phase === 'finished' && v.winner && (
            <div>
              <p className="font-display text-sm tracking-[0.3em] text-[#8B93A7]">WINNER</p>
              <p className="mt-2 text-4xl font-bold" style={{ color: P_STYLE[v.winner].text }}>
                {names[v.winner]}
              </p>
              <p className="mt-2 text-[#B4BCCF]">{v.endReason}</p>
            </div>
          )}
        </div>
      </div>

      {v.logs.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {v.logs.map((l, i) => (
            <span key={i} className="border border-[#283044] bg-[#141824] px-2 py-1 text-[#B4BCCF]">
              R{l.round} · {l.winner ? <b style={{ color: P_STYLE[l.winner].text }}>{names[l.winner]}</b> : '반분'} · {l.summary}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
