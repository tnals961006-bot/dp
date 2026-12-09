import type { EnginePhoneProps } from '../../../multiplayer/views';
import { P_STYLE } from '../../../multiplayer/views';
import type { PlayerRole } from '../../../multiplayer/types';
import { HoldToConfirmButton } from '../../../components/common/HoldToConfirmButton';
import { PlayingCard } from '../PlayingCard';
import { BettingControls } from '../BettingControls';
import type { HSPublicView } from './HitStayDisplay';

interface HSPrivateView {
  role: PlayerRole;
  hand: { id: string; value: number; faceUp: boolean }[];
  sum: number;
  bust: boolean;
  callAmount: number;
  maxRaise: number;
  canHit: boolean;
}

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="border border-[#283044] bg-[#141824] p-4">{children}</div>;
}

export function HitStayPhone({ role, view, publicView, names, sound, send }: EnginePhoneProps) {
  const me = view as HSPrivateView | null;
  const pub = publicView as HSPublicView | null;
  if (!me || !pub) return null;
  const st = P_STYLE[role];
  const opp: PlayerRole = role === 'p1' ? 'p2' : 'p1';
  const myTurn = pub.turn === role;
  const betting = pub.phase === 'betting-1' || pub.phase === 'betting-2';

  return (
    <div className="flex flex-col gap-3">
      <Panel>
        <div className="flex items-center justify-between text-sm">
          <span className="font-bold" style={{ color: st.text }}>
            {st.symbol} {names[role]}
          </span>
          <span className="font-mono tabular-nums text-[#B4BCCF]">
            내 칩 <b className="text-[#F3F4F6]">{pub.chips[role]}</b> · 상대 {pub.chips[opp]} · 팟 {pub.pot}
          </span>
        </div>
        <div className="mt-3 flex items-end justify-between">
          <div>
            <p className="text-xs text-[#8B93A7]">한계 숫자</p>
            <p className="font-display text-4xl font-bold text-[#D4A84B]">{pub.target ?? '—'}</p>
          </div>
          {me.hand.length > 0 && (
            <div className="text-right">
              <p className="text-xs text-[#8B93A7]">내 합계</p>
              <p className={`font-display text-4xl font-bold ${me.bust ? 'text-[#E74C3C]' : 'text-[#F3F4F6]'}`}>
                {me.sum}
                {me.bust && <span className="ml-1 text-base">BUST</span>}
              </p>
            </div>
          )}
        </div>
        <p className="mt-2 text-sm font-semibold text-[#F3F4F6]">
          {pub.phase === 'dice-roll' && (pub.firstMover === role ? '내가 선공! 주사위를 굴리세요' : '선공이 주사위를 굴리는 중…')}
          {betting && (myTurn ? '내 베팅 차례' : '상대가 베팅 중…')}
          {pub.phase === 'hit-stay' && (myTurn ? 'HIT 할까, STAY 할까?' : pub.stayed[role] ? 'STAY 완료 · 상대 진행 중…' : '상대가 고르는 중…')}
          {pub.phase === 'showdown' && (pub.showdown?.winnerId ? (pub.showdown.winnerId === (role === 'p1' ? 'player1' : 'player2') ? '쇼다운 승리!' : '쇼다운 패배') : '팟 반분')}
          {pub.phase === 'fold-result' && (pub.fold?.winner === role ? '상대 폴드! 팟 획득' : '폴드했습니다')}
          {pub.phase === 'tie-decision' && '동점! 서든데스 라운드'}
          {pub.phase === 'finished' && (pub.winner === role ? '🏆 최종 승리!' : '경기 종료 · 다음엔 꼭!')}
        </p>
      </Panel>

      {me.hand.length > 0 && (
        <Panel>
          <p className="mb-2 text-xs text-[#8B93A7]">내 카드 (뒷면 카드는 나만 보임)</p>
          <div className="flex flex-wrap gap-2">
            {me.hand.map((c) => (
              <PlayingCard key={c.id} card={c} showValue ownerAccent={st.accent} compact />
            ))}
          </div>
        </Panel>
      )}

      {pub.phase === 'dice-roll' && pub.firstMover === role && (
        <button type="button" onClick={() => { sound.click(); send({ type: 'ROLL' }); }} className="min-h-[56px] bg-[#D4A84B] text-lg font-bold text-[#0B0D14]">
          🎲 주사위 굴리기
        </button>
      )}

      {betting && myTurn && (
        <Panel>
          <BettingControls
            actorId={role === 'p1' ? 'player1' : 'player2'}
            actorName={names[role]}
            callAmount={me.callAmount}
            maxRaise={me.maxRaise}
            sound={sound}
            onCheckOrCall={() => send({ type: 'CALL' })}
            onRaise={(amount) => send({ type: 'RAISE', amount })}
            onFold={() => send({ type: 'FOLD' })}
          />
        </Panel>
      )}

      {pub.phase === 'hit-stay' && myTurn && (
        <div className="grid grid-cols-2 gap-2">
          <HoldToConfirmButton variant="emerald" disabled={!me.canHit} onConfirm={() => { sound.cardFlip(); send({ type: 'HIT' }); }} className="min-h-[64px]">
            HIT (카드 받기)
          </HoldToConfirmButton>
          <HoldToConfirmButton variant={role === 'p1' ? 'gold' : 'steel'} onConfirm={() => send({ type: 'STAY' })} className="min-h-[64px]">
            STAY (멈추기)
          </HoldToConfirmButton>
        </div>
      )}

      {(pub.phase === 'showdown' || pub.phase === 'fold-result') && (
        <button type="button" onClick={() => send({ type: 'FINISH_ROUND' })} className="min-h-[48px] bg-[#D4A84B] font-bold text-[#0B0D14]">
          다음으로
        </button>
      )}
      {pub.phase === 'tie-decision' && (
        <button type="button" onClick={() => send({ type: 'SUDDEN' })} className="min-h-[48px] bg-[#C0392B] font-bold text-white">
          서든데스 라운드
        </button>
      )}
    </div>
  );
}
