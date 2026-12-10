import { useEffect, useMemo, useRef, useState } from 'react';
import type { EngineDisplayProps, EnginePhoneProps } from '../../../multiplayer/views';
import { P_STYLE } from '../../../multiplayer/views';
import type { PlayerRole } from '../../../multiplayer/types';
import type { PlayersMap } from '../../types';
import {
  ANIMAL_CARDS,
  getMovablePieceIds,
  getPieceAt,
  getValidMovesForPiece,
} from '../logic';
import type { AnimalCardId, JanggiPiece } from '../types';
import { JanggiBoard } from '../JanggiBoard';
import { AnimalCardTile, MovementDiagram } from '../AnimalCardView';
import { QueueSetupScreen } from '../QueueSetupPhase';
import type { CJPhase } from './engine';

interface CJPublic {
  phase: CJPhase;
  round: number;
  wins: { p1: number; p2: number };
  targetWins: number;
  pieces: JanggiPiece[];
  turn: PlayerRole | null;
  firstPlayer: PlayerRole;
  activeCard: AnimalCardId | null;
  remaining: { p1: number; p2: number };
  used: { p1: AnimalCardId[]; p2: AnimalCardId[] };
  setupDone: { p1: boolean; p2: boolean };
  lastMove: any;
  outcome: { winner: PlayerRole; reason: string; card: AnimalCardId } | null;
  winner: PlayerRole | null;
  endReason: string | null;
  lastAction: string | null;
}

const BASE_URL = import.meta.env.BASE_URL;
const pidOf = (r: PlayerRole) =>
  (r === 'p1' ? 'player1' : 'player2') as 'player1' | 'player2';

function playersMap(names: { p1: string; p2: string }): PlayersMap {
  return {
    player1: {
      id: 'player1',
      name: names.p1,
      pieces: 0,
      color: P_STYLE.p1.accent,
    },
    player2: {
      id: 'player2',
      name: names.p2,
      pieces: 0,
      color: P_STYLE.p2.accent,
    },
  };
}

function SidePanel({
  v,
  role,
  names,
}: {
  v: CJPublic;
  role: PlayerRole;
  names: { p1: string; p2: string };
}) {
  const st = P_STYLE[role];
  const active = v.turn === role;
  const pieceFile =
    role === 'p1' ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp';

  return (
    <div
      className="flex flex-col justify-between border bg-[#0B0D14]/85 p-4 backdrop-blur-[2px] transition-all"
      style={{
        borderColor: active ? st.accent : 'rgba(44, 52, 74, 0.9)',
        boxShadow: active
          ? `inset 0 1px 0 rgba(255, 240, 200, 0.24), 0 0 28px -10px ${st.accent}`
          : 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src={`${BASE_URL}${pieceFile}`}
              alt=""
              aria-hidden="true"
              className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]"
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
                {v.firstPlayer === role ? '선공' : '후공'}
                {v.phase === 'setup'
                  ? v.setupDone[role]
                    ? ' · 배치 완료'
                    : ' · 배치 중'
                  : ''}
              </p>
            </div>
          </div>

          <p className="font-display text-3xl font-bold tabular-nums text-[#F6EEDC]">
            {v.wins[role]}
            <span className="font-sans text-sm font-semibold text-[#9CA3AF]">
              /{v.targetWins}승
            </span>
          </p>
        </div>

        {/* 남은 비밀 카드 스택 시각화 */}
        <div className="mt-3 flex items-center justify-between border-y border-[#283044] py-2 font-sans text-xs text-[#9CA3AF]">
          <span>남은 비밀 카드</span>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, i) => {
                const filled = i < v.remaining[role];
                return (
                  <span
                    key={i}
                    className="inline-flex h-5 w-3.5 items-center justify-center border"
                    style={{
                      borderColor: filled ? st.accent : '#283044',
                      backgroundImage: filled
                        ? 'linear-gradient(180deg, #1E2436 0%, #0E111A 100%)'
                        : undefined,
                      boxShadow: filled
                        ? 'inset 0 1px 0 rgba(255, 240, 200, 0.25)'
                        : undefined,
                    }}
                  >
                    {filled && (
                      <span
                        className="h-1.5 w-1.5 rotate-45"
                        style={{ backgroundColor: st.accent }}
                      />
                    )}
                  </span>
                );
              })}
            </div>
            <span className="font-display text-base font-bold tabular-nums text-[#F6EEDC]">
              {v.remaining[role]}장
            </span>
          </div>
        </div>

        {/* 현재 공개 카드 스포트라이트 */}
        {active && v.activeCard && (
          <div
            className="mt-3.5 flex items-center gap-3.5 border bg-[#10131D] p-3.5"
            style={{
              borderColor: st.accent,
              boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
            }}
          >
            <MovementDiagram
              cardId={v.activeCard}
              accentHex={st.accent}
              size="md"
            />
            <div>
              <p className="font-sans text-xs text-[#9CA3AF]">이번 공개 카드</p>
              <p className="font-kr-display text-2xl font-bold text-[#F6EEDC]">
                {ANIMAL_CARDS[v.activeCard].name}
              </p>
              <p className="mt-0.5 font-sans text-xs text-[#CBD2E1]">
                {ANIMAL_CARDS[v.activeCard].summary}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 이번 사이클 사용 카드 이력 */}
      <div className="mt-3 pt-1">
        <p className="font-sans text-[11px] text-[#7B8499]">사용 완료 카드</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {v.used[role].length === 0 ? (
            <span className="font-sans text-xs text-[#6B7280]">없음</span>
          ) : (
            v.used[role].map((c, idx) => (
              <span
                key={`${c}-${idx}`}
                className="font-kr-display border border-[#2C344A] bg-[#10131D] px-2 py-0.5 text-xs font-bold text-[#CBD2E1]"
              >
                {ANIMAL_CARDS[c].name}
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function CardJanggiMpDisplay({
  view,
  names,
  sound,
  onAction,
}: EngineDisplayProps) {
  const v = view as CJPublic;
  const prevMove = useRef<string>('');
  const prevPhase = useRef(v.phase);

  useEffect(() => {
    const key = JSON.stringify(v.lastMove);
    if (prevMove.current && key !== prevMove.current) {
      if (v.lastMove?.captured) sound.playPiece();
      else sound.click();
    }
    prevMove.current = key;
  }, [v.lastMove, sound]);

  useEffect(() => {
    if (prevPhase.current !== v.phase) {
      if (v.phase === 'round-over') sound.roundWin();
      if (v.phase === 'finished') sound.dramaticReveal();
      if (v.phase === 'playing' && prevPhase.current !== 'playing')
        sound.cardFlip();
    }
    prevPhase.current = v.phase;
  }, [v.phase, sound]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* 아레나 메인 보드 구역 */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-4 border border-[#2C344A] bg-[#0E111A] bg-cover bg-center p-3 sm:p-4 lg:grid-cols-[1fr_minmax(300px,360px)_1fr]"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(11, 13, 20, 0.88) 0%, rgba(14, 17, 26, 0.84) 50%, rgba(11, 13, 20, 0.92) 100%), url('${BASE_URL}bg-stage-arena.webp')`,
          boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
        }}
      >
        <SidePanel v={v} role="p2" names={names} />

        <div className="mx-auto flex w-full max-w-[360px] items-center justify-center">
          <JanggiBoard
            players={playersMap(names)}
            pieces={v.pieces}
            turnPlayer={pidOf(v.turn ?? v.firstPlayer)}
            movablePieceIds={[]}
            selectedPieceId={null}
            validMoves={[]}
            interactive={false}
            onCellClick={() => undefined}
            lastMove={v.lastMove}
          />
        </div>

        <SidePanel v={v} role="p1" names={names} />
      </div>

      {/* 하단 무대 중계 상태 바 */}
      <div className="hdp-goldline">
        <div
          className="bg-[#0E111A] px-4 py-3 text-center"
          style={{
            backgroundImage:
              'radial-gradient(60% 80% at 50% 0%, rgba(212, 168, 75, 0.12), transparent 70%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.2)',
          }}
        >
          {v.phase === 'setup' && (
            <p className="font-kr-display text-xl font-bold text-[#F6EEDC]">
              각자 기기에서 행마 카드 순서를 비밀로 정하세요 (선공 5장 · 후공
              4장)
            </p>
          )}
          {v.phase === 'refill' && v.turn && (
            <p
              className="font-kr-display text-xl font-bold"
              style={{ color: P_STYLE[v.turn].text }}
            >
              {P_STYLE[v.turn].symbol} {names[v.turn]}의 카드 소진 · 5장 다시
              비밀 배치 중
            </p>
          )}
          {v.phase === 'playing' && v.turn && (
            <p className="mb-1 font-sans text-xs font-semibold text-[#EAC46D]">
              {v.round}라운드 · {v.targetWins > 1 ? '3판 2선승' : '단판 승부'}
            </p>
          )}
          {v.phase === 'playing' && v.turn && (
            <p
              className="font-kr-display text-xl font-bold"
              style={{ color: P_STYLE[v.turn].text }}
            >
              {P_STYLE[v.turn].symbol} {names[v.turn]}이(가) 기기에서 말을
              움직이는 중
            </p>
          )}
          {v.phase === 'round-over' && v.outcome && (
            <div className="space-y-3">
              <p
                className="font-kr-display text-3xl font-bold"
                style={{ color: P_STYLE[v.outcome.winner].text }}
              >
                {P_STYLE[v.outcome.winner].symbol} {names[v.outcome.winner]}{' '}
                {v.round}라운드 승리 (
                {v.outcome.reason === 'capture-king' ? '王 포획' : '본진 입성'})
              </p>
              <button
                data-tv-advance=""
                type="button"
                onClick={() => {
                  sound.click();
                  onAction({ type: 'NEXT_ROUND' });
                }}
                className="min-h-[52px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-8 font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
                }}
              >
                다음 라운드 시작
              </button>
            </div>
          )}
          {v.phase === 'finished' && v.winner && (
            <div>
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CardJanggiMpPhone({
  role,
  view,
  publicView,
  names,
  sound,
  send,
}: EnginePhoneProps) {
  const v = publicView as CJPublic | null;
  const me = view as {
    queue: AnimalCardId[];
    needSetup: boolean;
    requiredCount: 4 | 5 | null;
  } | null;
  const [selected, setSelected] = useState<string | null>(null);
  const moveKey =
    JSON.stringify(v?.lastMove ?? null) +
    (v?.activeCard ?? '') +
    (v?.turn ?? '');

  useEffect(() => setSelected(null), [moveKey]);

  const myTurn = !!v && v.phase === 'playing' && v.turn === role && !!v.activeCard;
  const movable = useMemo(
    () =>
      myTurn && v ? getMovablePieceIds(pidOf(role), v.activeCard!, v.pieces) : [],
    [myTurn, v, role]
  );
  const selPiece =
    v && selected ? v.pieces.find((p) => p.id === selected) ?? null : null;
  const validMoves = useMemo(
    () =>
      myTurn && v && selPiece
        ? getValidMovesForPiece(selPiece, v.activeCard!, v.pieces)
        : [],
    [myTurn, v, selPiece]
  );

  if (!v || !me) return null;
  const st = P_STYLE[role];
  const pieceFile =
    role === 'p1' ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp';

  if (me.needSetup && me.requiredCount) {
    return (
      <QueueSetupScreen
        player={playersMap(names)[pidOf(role)]}
        requiredCount={me.requiredCount}
        isRefill={v.phase === 'refill'}
        roundNumber={v.round}
        sound={sound}
        onConfirmQueue={(queue) => send({ type: 'QUEUE', queue })}
      />
    );
  }

  const onCell = (r: number, c: number) => {
    if (!myTurn) return;
    if (selPiece && validMoves.some((m) => m.r === r && m.c === c)) {
      sound.click();
      send({ type: 'MOVE', pieceId: selPiece.id, r, c });
      return;
    }
    const p = getPieceAt(v.pieces, r, c);
    if (p && movable.includes(p.id)) {
      sound.click();
      setSelected(p.id);
    }
  };

  return (
    <div className="flex flex-col gap-3 pb-24 sm:pb-4">
      {/* 상단 내 차례 & 공개 카드 패널 */}
      <div className={myTurn ? 'hdp-goldline' : ''}>
        <div
          className="border border-[#2C344A] bg-[#10131D] p-4"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(255,240,200,0.03) 0%, transparent 35%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
          }}
        >
          <div className="flex items-center justify-between font-sans text-xs">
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
              <span
                className="font-kr-display text-sm font-bold"
                style={{ color: st.text }}
              >
                {st.symbol} {names[role]}
              </span>
            </div>
            <span className="tabular-nums text-[#CBD2E1]">
              <strong className="font-display text-sm text-[#F6EEDC]">
                {v.wins[role]}
              </strong>{' '}
              :{' '}
              <span className="font-display text-sm">
                {v.wins[role === 'p1' ? 'p2' : 'p1']}
              </span>{' '}
              ({v.round}라운드 · {v.targetWins > 1 ? '3판 2선승' : '단판 승부'})
            </span>
          </div>

          <p className="mt-1.5 font-sans text-base font-semibold text-[#F6EEDC]">
            {v.phase === 'setup' && '배치 완료 · 상대를 기다리는 중'}
            {v.phase === 'refill' && '상대가 카드를 다시 배치하는 중'}
            {v.phase === 'playing' &&
              (myTurn
                ? movable.length
                  ? selPiece
                    ? '갈 칸을 누르세요'
                    : '움직일 말을 고르세요'
                  : '움직일 수 있는 말이 없습니다'
                : '상대 차례')}
            {v.phase === 'round-over' &&
              (v.outcome?.winner === role ? '라운드 승리' : '라운드 패배')}
            {v.phase === 'finished' &&
              (v.winner === role ? '최종 승리' : '경기 종료')}
          </p>

          {myTurn && v.activeCard && (
            <div
              className="mt-3 flex items-center gap-3 border bg-[#0B0D14] p-2.5"
              style={{
                borderColor: st.accent,
                boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
              }}
            >
              <MovementDiagram
                cardId={v.activeCard}
                accentHex={st.accent}
                size="xs"
              />
              <div className="font-sans text-xs text-[#CBD2E1]">
                <span>이번 카드 · </span>
                <b className="font-kr-display text-sm font-bold text-[#F6EEDC]">
                  {ANIMAL_CARDS[v.activeCard].name}
                </b>
                <p className="text-[11px] text-[#9CA3AF]">
                  {ANIMAL_CARDS[v.activeCard].summary}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6x5 장기판 */}
      <JanggiBoard
        players={playersMap(names)}
        pieces={v.pieces}
        turnPlayer={pidOf(role)}
        movablePieceIds={myTurn ? movable : []}
        selectedPieceId={selected}
        validMoves={validMoves}
        interactive={myTurn}
        onCellClick={onCell}
        lastMove={v.lastMove}
      />

      {/* 이동 가능한 말 없을 때 패스 버튼 */}
      {myTurn && movable.length === 0 && (
        <button
          type="button"
          onClick={() => send({ type: 'PASS' })}
          className="min-h-[52px] bg-[#D13838] font-sans text-sm font-bold text-[#F6EEDC] transition-all hover:brightness-110"
          style={{
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.25)',
          }}
        >
          패스 (카드만 소모)
        </button>
      )}

      {/* 내 다음 비밀 카드 순서 */}
      {me.queue.length > 0 && (
        <div
          className="border border-[#2C344A] bg-[#10131D] p-3"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.14)' }}
        >
          <p className="mb-2 font-sans text-xs text-[#9CA3AF]">
            내 다음 카드 순서 (내 기기에서만 표시)
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {me.queue.map((c, i) => (
              <AnimalCardTile
                key={`${c}-${i}`}
                cardId={c}
                accentHex={st.accent}
                orderNumber={i + 1}
                disabled
              />
            ))}
          </div>
        </div>
      )}

      {/* 라운드 종료 후 다음 라운드 시작 버튼 */}
      {v.phase === 'round-over' && (
        <button
          type="button"
          onClick={() => send({ type: 'NEXT_ROUND' })}
          className="min-h-[54px] bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105"
          style={{
            boxShadow: 'inset 0 1px 0 rgba(255, 248, 225, 0.5)',
          }}
        >
          다음 라운드 시작
        </button>
      )}
    </div>
  );
}