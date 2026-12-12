import { useEffect, useState } from 'react';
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

function Panel({
  children,
  highlight = false,
}: {
  children: React.ReactNode;
  highlight?: boolean;
}) {
  const inner = (
    <div
      className="border border-[#2C344A] bg-[#10131D] p-4"
      style={{
        backgroundImage:
          'linear-gradient(180deg, rgba(255,240,200,0.03) 0%, transparent 35%)',
        boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
      }}
    >
      {children}
    </div>
  );

  if (!highlight) return inner;
  return (
    <div className="hdp-goldline">
      <div
        className="bg-[#10131D] p-4"
        style={{
          backgroundImage:
            'radial-gradient(75% 65% at 50% 0%, rgba(212, 168, 75, 0.12), transparent 70%)',
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
        }}
      >
        {children}
      </div>
    </div>
  );
}

function DecisionClock({ deadline }: { deadline: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="tabular-nums">{Math.max(0, Math.min(8, Math.ceil((deadline - now) / 1000)))}초 후 자동 비공개</span>;
}

export function HitStayPhone({
  role,
  view,
  publicView,
  names,
  sound,
  send,
}: EnginePhoneProps) {
  const me = view as HSPrivateView | null;
  const pub = publicView as HSPublicView | null;
  if (!me || !pub) return null;

  const st = P_STYLE[role];
  const opp: PlayerRole = role === 'p1' ? 'p2' : 'p1';
  const myTurn = pub.turn === role || (!!pub.fold?.decideBy && pub.fold.winner === role);
  const betting = pub.phase === 'betting-1' || pub.phase === 'betting-2';
  const winnerRole: PlayerRole | null = pub.showdown?.winnerId
    ? pub.showdown.winnerId === 'player1'
      ? 'p1'
      : 'p2'
    : null;

  const fillRatio =
    pub.target !== null && pub.target > 0
      ? Math.min(100, Math.round((me.sum / pub.target) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-3 pb-24 sm:pb-4">
      {/* 상단 현황 패널 */}
      <Panel highlight={myTurn}>
        <div className="flex items-center justify-between font-sans text-xs">
          <span
            className="font-kr-display text-sm font-bold"
            style={{ color: st.text }}
          >
            {st.symbol} {names[role]}
          </span>
          <span className="tabular-nums text-[#9CA3AF]">
            내 칩{' '}
            <b className="font-display text-sm text-[#F6EEDC]">
              {pub.chips[role]}
            </b>{' '}
            · 상대{' '}
            <span className="font-display text-[#CBD2E1]">
              {pub.chips[opp]}
            </span>{' '}
            · 팟{' '}
            <span className="font-display text-[#EAC46D]">{pub.pot}</span>
          </span>
        </div>

        <div className="mt-3 flex items-end justify-between border-t border-[#283044]/80 pt-3">
          <div>
            <p className="font-sans text-xs font-medium text-[#9CA3AF]">
              한계 숫자
            </p>
            <p className="mt-0.5 font-display text-4xl font-bold tabular-nums leading-none text-[#EAC46D]">
              {pub.target ?? '—'}
            </p>
          </div>

          {me.hand.length > 0 && (
            <div className="text-right">
              <p className="font-sans text-xs font-medium text-[#9CA3AF]">
                내 합계
              </p>
              <p
                className={`mt-0.5 font-display text-4xl font-bold tabular-nums leading-none ${
                  me.bust ? 'text-[#FCA5A5]' : 'text-[#F6EEDC]'
                }`}
              >
                {me.sum}
                {me.bust && (
                  <span className="ml-1.5 border border-[#D13838] bg-[#D13838]/25 px-1.5 py-0.5 font-sans text-xs font-bold text-[#FCA5A5]">
                    버스트
                  </span>
                )}
              </p>
            </div>
          )}
        </div>

        {/* 한계 근접 게이지 바 */}
        {pub.target !== null && me.hand.length > 0 && (
          <div className="mt-2.5 h-1.5 w-full overflow-hidden bg-[#1A2030]">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${fillRatio}%`,
                backgroundColor: me.bust ? '#D13838' : st.accent,
              }}
            />
          </div>
        )}

        <p className="mt-3 font-sans text-sm font-semibold text-[#F6EEDC]">
          {pub.phase === 'dice-roll' &&
            (pub.firstMover === role
              ? '내가 선공입니다 · 주사위를 굴려 한계 숫자를 정하세요'
              : `${names[pub.firstMover]}이(가) 주사위를 굴리는 중`)}
          {betting && (myTurn ? '내 베팅 차례입니다' : '상대가 베팅 중')}
          {pub.phase === 'hit-stay' &&
            (myTurn
              ? 'HIT 또는 STAY를 선택하세요'
              : pub.stayed[role]
                ? 'STAY 확정 · 상대 진행 중'
                : '상대가 선택 중')}
          {pub.phase === 'showdown' &&
            (winnerRole
              ? winnerRole === role
                ? '쇼다운 승리 · 팟 획득'
                : '쇼다운 패배'
              : '무승부 · 팟 반분')}
          {pub.phase === 'fold-result' &&
            (pub.fold?.winner === role
              ? '상대 폴드 · 팟 획득'
              : '폴드했습니다')}
          {pub.phase === 'tie-decision' && '보유 칩 동점 · 서든데스 라운드'}
          {pub.phase === 'finished' &&
            (pub.winner === role ? '최종 승리' : '경기 종료')}
        </p>
      </Panel>

      {pub.phase === 'fold-result' && pub.fold && (
        <div className="space-y-2 border border-[#A98444]/60 bg-[#181510] p-3 text-center text-sm text-[#F5DC93]">
          <p>{names[pub.fold.winner]} · 팟 {pub.fold.pot}칩{pub.fold.net != null && ` · 순이익 +${pub.fold.net}칩`}</p>
          {pub.fold.decideBy ? pub.fold.winner === role ? (
            <>
              <p className="text-xs text-[#D9CFBB]"><DecisionClock deadline={pub.fold.decideBy} /></p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="min-h-14 border border-[#D9BE7E] font-bold"
                  onClick={() => send({ type: 'KEEP_HAND', round: pub.round })}>비밀로 유지</button>
                <HoldToConfirmButton variant={role === 'p1' ? 'gold' : 'steel'}
                  onConfirm={() => send({ type: 'SHOW_HAND', round: pub.round })}
                  hint="0.6초 길게 누르기">내 패 공개</HoldToConfirmButton>
              </div>
            </>
          ) : <p role="status">상대가 공개 여부를 정하고 있어요.</p> : (
            <p role="status">{pub.fold.revealed
              ? `공개한 패　${pub.hands[pub.fold.winner].map(c => c.value).join(' + ')} = ${pub.hands[pub.fold.winner].reduce((sum, c) => sum + (c.value ?? 0), 0)}`
              : '승자의 패는 비공개입니다.'}</p>
          )}
        </div>
      )}

      {/* 내 보유 카드 */}
      {me.hand.length > 0 && (
        <Panel>
          <p className="mb-2.5 font-sans text-xs text-[#9CA3AF]">
            {pub.fold?.revealed && pub.fold.winner === role || pub.showdown ? '내 카드 · 공개됨' : '내 카드 · 뒷면 카드는 나만 볼 수 있어요'}
          </p>
          <div className="flex flex-wrap gap-2">
            {me.hand.map((c) => (
              <PlayingCard
                key={c.id}
                card={c}
                showValue
                ownerAccent={st.accent}
                compact
              />
            ))}
          </div>
        </Panel>
      )}

      {/* 선공 주사위 굴리기 */}
      {pub.phase === 'dice-roll' && pub.firstMover === role && (
        <button
          type="button"
          onClick={() => {
            sound.click();
            send({ type: 'ROLL' });
          }}
          className="min-h-[56px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
          style={{
            boxShadow:
              'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
          }}
        >
          한계 숫자 주사위 굴리기
        </button>
      )}

      {/* 베팅 조작 */}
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

      {/* HIT / STAY 조작 */}
      {pub.phase === 'hit-stay' && myTurn && (
        <div className="grid grid-cols-2 gap-2.5">
          <HoldToConfirmButton
            variant={role === 'p1' ? 'gold' : 'steel'}
            disabled={!me.canHit}
            onConfirm={() => {
              sound.cardFlip();
              send({ type: 'HIT' });
            }}
            className="min-h-[64px]"
            hint="카드 1장 받기 · 0.6초 길게 누르기"
          >
            <span className="font-display text-lg font-bold tracking-wider">
              HIT
            </span>
          </HoldToConfirmButton>
          <HoldToConfirmButton
            variant={role === 'p1' ? 'steel' : 'gold'}
            onConfirm={() => send({ type: 'STAY' })}
            className="min-h-[64px]"
            hint="현재 패 고정 · 0.6초 길게 누르기"
          >
            <span className="font-display text-lg font-bold tracking-wider">
              STAY
            </span>
          </HoldToConfirmButton>
        </div>
      )}

      {/* 라운드 종료 후 다음 단계 */}
      {(pub.phase === 'showdown' || (pub.phase === 'fold-result' && !pub.fold?.decideBy)) && (
        <button
          type="button"
          onClick={() => send({ type: 'FINISH_ROUND' })}
          className="min-h-[54px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
          style={{
            boxShadow: 'inset 0 1px 0 rgba(255, 248, 225, 0.5)',
          }}
        >
          다음으로
        </button>
      )}

      {/* 동점 서든데스 */}
      {pub.phase === 'tie-decision' && (
        <button
          type="button"
          onClick={() => send({ type: 'SUDDEN' })}
          className="min-h-[54px] bg-[#D13838] font-sans text-base font-bold text-[#F6EEDC] transition-all hover:brightness-110"
          style={{
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.25)',
          }}
        >
          서든데스 라운드
        </button>
      )}
    </div>
  );
}