import { motion } from 'framer-motion';
import { Crown } from 'lucide-react';
import type { PlayerId, PlayersMap } from '../types';
import { BOARD_COLS, BOARD_ROWS, getGoalCoordForPlayer } from './logic';
import type { Coord, JanggiPiece } from './types';

interface JanggiBoardProps {
  players: PlayersMap;
  pieces: readonly JanggiPiece[];
  turnPlayer: PlayerId;
  movablePieceIds: readonly string[];
  selectedPieceId: string | null;
  validMoves: readonly Coord[];
  interactive: boolean;
  onCellClick: (r: number, c: number) => void;
  /** 직전 수 하이라이트 (출발 칸 → 도착 칸) */
  lastMove?: { owner: PlayerId; from: Coord; to: Coord; captured: boolean } | null;
}

export function JanggiBoard({
  players,
  pieces,
  turnPlayer,
  movablePieceIds,
  selectedPieceId,
  validMoves,
  interactive,
  onCellClick,
  lastMove = null,
}: JanggiBoardProps) {
  const movableSet = new Set(movablePieceIds);
  const validMoveSet = new Set(validMoves.map((m) => `${m.r},${m.c}`));
  const p1Goal = getGoalCoordForPlayer('player1'); // (0, 2)
  const p2Goal = getGoalCoordForPlayer('player2'); // (5, 2)
  const isP1Turn = turnPlayer === 'player1';
  const turnAccent = isP1Turn ? '#EAC46D' : '#93B5D6';

  const selectedPiece = pieces.find((p) => p.id === selectedPieceId) ?? null;

  return (
    <div className="mx-auto w-full max-w-[350px] sm:max-w-[390px]">
      <div className="hdp-goldline shadow-[0_18px_42px_rgba(0,0,0,0.72)]">
        <div
          data-testid="card-janggi-board"
          className="grid aspect-[5/6] w-full grid-cols-5 grid-rows-6 border-[4px] border-[#161B28] bg-[#0B0D14]"
          style={{
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
          }}
        >
          {Array.from({ length: BOARD_ROWS }).map((_, r) =>
            Array.from({ length: BOARD_COLS }).map((__, c) => {
              const key = `${r},${c}`;
              const piece = pieces.find((p) => p.r === r && p.c === c);
              const isP1Goal = r === p1Goal.r && c === p1Goal.c;
              const isP2Goal = r === p2Goal.r && c === p2Goal.c;
              const isSelected = piece?.id === selectedPieceId;
              const isMovableOwn =
                interactive && piece !== undefined && movableSet.has(piece.id);
              const isValidDest = interactive && validMoveSet.has(key);
              const isCaptureDest =
                isValidDest && piece !== undefined && piece.owner !== turnPlayer;
              const isGoalWinDest =
                isValidDest &&
                selectedPiece?.role === 'king' &&
                ((turnPlayer === 'player1' && isP1Goal) ||
                  (turnPlayer === 'player2' && isP2Goal));

              const isClickable = interactive && (isMovableOwn || isValidDest);

              const pieceLabel = piece
                ? `${players[piece.owner].name} ${piece.role === 'king' ? '큰 말(王)' : '작은 말(卒)'}`
                : '빈 칸';
              const goalLabel = isP1Goal
                ? `, ${players.player1.name} 입성 목표 칸`
                : isP2Goal
                  ? `, ${players.player2.name} 입성 목표 칸`
                  : '';
              const stateLabel = isCaptureDest
                ? ', 포획 가능'
                : isValidDest
                  ? ', 이동 가능'
                  : isMovableOwn
                    ? ', 이동 가능한 말'
                    : '';

              const isAlt = (r + c) % 2 === 1;
              const isLastTo =
                lastMove !== null && lastMove.to.r === r && lastMove.to.c === c;
              const isLastFrom =
                lastMove !== null && lastMove.from.r === r && lastMove.from.c === c;
              const lastAccent =
                lastMove?.owner === 'player1' ? '234, 196, 109' : '147, 181, 214';

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!isClickable}
                  onClick={() => onCellClick(r, c)}
                  aria-label={`${r + 1}행 ${c + 1}열, ${pieceLabel}${goalLabel}${stateLabel}${isLastTo ? ', 직전에 이동한 칸' : ''}`}
                  data-cell={`${r}-${c}`}
                  className={`group relative flex items-center justify-center border border-[#D4A84B]/18 transition-colors duration-150 focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#EAC46D] ${
                    isAlt ? 'bg-[#111520]' : 'bg-[#0D1019]'
                  } ${isClickable ? 'cursor-pointer' : 'cursor-default'} ${
                    isValidDest && !isCaptureDest ? 'hover:bg-[#1B2336]' : ''
                  }`}
                >
                  {/* 직전 수 이동 흔적 하이라이트 */}
                  {(isLastFrom || isLastTo) && (
                    <span
                      aria-hidden="true"
                      data-last-move={isLastTo ? 'to' : 'from'}
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundColor: `rgba(${lastAccent}, ${isLastTo ? 0.16 : 0.07})`,
                        boxShadow: `inset 0 0 0 ${isLastTo ? 1.5 : 1}px rgba(${lastAccent}, ${isLastTo ? 0.56 : 0.28})`,
                      }}
                    >
                      {isLastTo && lastMove?.captured && (
                        <span className="absolute right-0.5 top-0.5 bg-[#D13838] px-1 font-sans text-[8px] font-bold leading-[12px] text-[#F6EEDC]">
                          포획
                        </span>
                      )}
                    </span>
                  )}

                  {/* 양측 본진 입성 목표 칸 표시 (● 목표 / ◆ 목표) */}
                  {(isP1Goal || isP2Goal) && (
                    <div
                      className="pointer-events-none absolute inset-[3px] border border-dashed"
                      style={{
                        borderColor: isP1Goal
                          ? 'rgba(212, 168, 75, 0.52)'
                          : 'rgba(93, 162, 232, 0.52)',
                        backgroundColor: isP1Goal
                          ? 'rgba(212, 168, 75, 0.08)'
                          : 'rgba(93, 162, 232, 0.08)',
                      }}
                    >
                      <span
                        className="font-kr-display absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[9px] font-bold leading-none whitespace-nowrap"
                        style={{
                          color: isP1Goal
                            ? 'rgba(234, 196, 109, 0.9)'
                            : 'rgba(147, 181, 214, 0.9)',
                        }}
                      >
                        {isP1Goal ? '● 목표' : '◆ 목표'}
                      </span>
                    </div>
                  )}

                  {/* 이동 가능 빈 칸 강조 (초록색 배제 -> 현재 차례 참가자 색 적용) */}
                  {isValidDest && !isCaptureDest && (
                    <span
                      className={`pointer-events-none absolute inset-[11%] flex items-center justify-center border-dashed transition-transform duration-150 group-hover:scale-105 ${
                        isGoalWinDest ? 'border-2' : 'border-[1.5px]'
                      }`}
                      style={{
                        borderColor: turnAccent,
                        backgroundColor: isP1Turn
                          ? isGoalWinDest
                            ? 'rgba(212, 168, 75, 0.28)'
                            : 'rgba(212, 168, 75, 0.16)'
                          : isGoalWinDest
                            ? 'rgba(93, 162, 232, 0.28)'
                            : 'rgba(93, 162, 232, 0.18)',
                        boxShadow: isGoalWinDest
                          ? `0 0 16px ${
                              isP1Turn
                                ? 'rgba(234, 196, 109, 0.55)'
                                : 'rgba(147, 181, 214, 0.55)'
                            }`
                          : undefined,
                      }}
                    >
                      <span
                        className={`rotate-45 ${
                          isGoalWinDest ? 'h-3 w-3' : 'h-2 w-2'
                        }`}
                        style={{
                          backgroundColor: turnAccent,
                        }}
                      />
                    </span>
                  )}

                  {/* 포획 가능 상대 말 강조 */}
                  {isCaptureDest && (
                    <span className="pointer-events-none absolute inset-[5%] z-10 border-2 border-[#D13838] bg-[#D13838]/25 shadow-[inset_0_0_12px_rgba(209,56,56,0.55)]" />
                  )}

                  {/* 장기 말 렌더링: 큰 말(王) vs 작은 말(卒) */}
                  {piece && (
                    <motion.div
                      layoutId={`cj-piece-${piece.id}`}
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32,
                      }}
                      data-piece={piece.id}
                      className={`relative z-[5] flex flex-col items-center justify-center border-[1.5px] ${
                        piece.role === 'king'
                          ? 'h-[78%] w-[78%] rounded-[5px]'
                          : 'h-[64%] w-[64%] rounded-full'
                      } ${
                        isSelected
                          ? 'scale-108 ring-2 ring-[#F6EEDC]'
                          : isMovableOwn
                            ? 'ring-1 ring-[#F6EEDC]/65 group-hover:scale-105'
                            : ''
                      }`}
                      style={{
                        borderColor:
                          piece.owner === 'player1' ? '#D4A84B' : '#5DA2E8',
                        backgroundImage:
                          piece.owner === 'player1'
                            ? 'linear-gradient(160deg, #2C2312 0%, #17120A 58%, #0C0A06 100%)'
                            : 'linear-gradient(160deg, #152538 0%, #0D1724 58%, #080D14 100%)',
                        boxShadow: isSelected
                          ? piece.owner === 'player1'
                            ? 'inset 0 1px 0 rgba(255, 240, 200, 0.38), 0 0 18px rgba(234, 196, 109, 0.5)'
                            : 'inset 0 1px 0 rgba(201, 226, 250, 0.38), 0 0 18px rgba(147, 181, 214, 0.5)'
                          : isMovableOwn
                            ? piece.owner === 'player1'
                              ? 'inset 0 1px 0 rgba(255, 240, 200, 0.3), 0 0 14px rgba(212, 168, 75, 0.48)'
                              : 'inset 0 1px 0 rgba(201, 226, 250, 0.3), 0 0 14px rgba(93, 162, 232, 0.48)'
                            : piece.owner === 'player1'
                              ? 'inset 0 1px 0 rgba(255, 240, 200, 0.25), 0 3px 8px rgba(0, 0, 0, 0.65)'
                              : 'inset 0 1px 0 rgba(201, 226, 250, 0.25), 0 3px 8px rgba(0, 0, 0, 0.65)',
                      }}
                    >
                      {piece.role === 'king' ? (
                        <>
                          <Crown
                            className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                            style={{
                              color:
                                piece.owner === 'player1'
                                  ? '#EAC46D'
                                  : '#93B5D6',
                            }}
                            aria-hidden="true"
                          />
                          <span
                            className="font-kr-display mt-0.5 text-[11px] font-bold leading-none sm:text-xs"
                            style={{
                              color:
                                piece.owner === 'player1'
                                  ? '#EAC46D'
                                  : '#93B5D6',
                            }}
                          >
                            王
                          </span>
                        </>
                      ) : (
                        <span
                          className="font-kr-display text-xs font-bold leading-none sm:text-sm"
                          style={{
                            color:
                              piece.owner === 'player1'
                                ? '#EAC46D'
                                : '#93B5D6',
                          }}
                        >
                          卒
                        </span>
                      )}
                    </motion.div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}