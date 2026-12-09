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
  const turnAccent = turnPlayer === 'player1' ? '#D4A84B' : '#93B5D6';

  const selectedPiece = pieces.find((p) => p.id === selectedPieceId) ?? null;

  return (
    <div className="mx-auto w-full max-w-[335px] sm:max-w-[370px]">
      <div
        data-testid="card-janggi-board"
        className="grid aspect-[5/6] w-full grid-cols-5 grid-rows-6 border-[3px] border-[#3B445C] bg-[#0D1017] shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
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
                className={`group relative flex items-center justify-center border border-[#222838] transition-colors duration-150 focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4AF37] ${
                  isAlt ? 'bg-[#151A26]' : 'bg-[#11151F]'
                } ${isClickable ? 'cursor-pointer' : 'cursor-default'} ${
                  isValidDest && !isCaptureDest ? 'hover:bg-[#1E2638]' : ''
                }`}
              >
                {/* 직전 수 하이라이트 (lichess의 last-move 표시 방식) */}
                {(isLastFrom || isLastTo) && (
                  <span
                    aria-hidden="true"
                    data-last-move={isLastTo ? 'to' : 'from'}
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundColor: `rgba(${lastAccent}, ${isLastTo ? 0.16 : 0.07})`,
                      boxShadow: `inset 0 0 0 ${isLastTo ? 2 : 1}px rgba(${lastAccent}, ${isLastTo ? 0.6 : 0.3})`,
                    }}
                  >
                    {isLastTo && lastMove?.captured && (
                      <span className="absolute right-0.5 top-0.5 bg-[#C0392B] px-1 text-[8px] font-bold leading-[12px] text-white">
                        포획
                      </span>
                    )}
                  </span>
                )}

                {/* Goal Throne Subtle Architectural Markers */}
                {(isP1Goal || isP2Goal) && (
                  <div
                    className="pointer-events-none absolute inset-[3px] border border-dashed"
                    style={{
                      borderColor: isP1Goal
                        ? 'rgba(212, 168, 75, 0.5)'
                        : 'rgba(107, 140, 174, 0.55)',
                      backgroundColor: isP1Goal
                        ? 'rgba(212, 168, 75, 0.08)'
                        : 'rgba(107, 140, 174, 0.08)',
                    }}
                  >
                    <span
                      className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[8px] font-bold leading-none whitespace-nowrap"
                      style={{
                        color: isP1Goal
                          ? 'rgba(212, 168, 75, 0.85)'
                          : 'rgba(147, 181, 214, 0.85)',
                      }}
                    >
                      {isP1Goal ? 'P1 ● 목표' : 'P2 ◆ 목표'}
                    </span>
                  </div>
                )}

                {/* Valid Empty Destination Highlight */}
                {isValidDest && !isCaptureDest && (
                  <span
                    className="pointer-events-none absolute inset-[12%] flex items-center justify-center border-2 border-dashed transition-transform duration-150 group-hover:scale-105"
                    style={{
                      borderColor: isGoalWinDest ? '#2ECC71' : turnAccent,
                      backgroundColor: isGoalWinDest
                        ? 'rgba(46, 204, 113, 0.22)'
                        : turnPlayer === 'player1'
                          ? 'rgba(212, 168, 75, 0.16)'
                          : 'rgba(107, 140, 174, 0.18)',
                    }}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: isGoalWinDest ? '#2ECC71' : turnAccent,
                      }}
                    />
                  </span>
                )}

                {/* Capture Highlight Overlay */}
                {isCaptureDest && (
                  <span className="pointer-events-none absolute inset-[5%] z-10 border-2 border-[#C0392B] bg-[#C0392B]/25 shadow-[inset_0_0_12px_rgba(192,57,43,0.5)]" />
                )}

                {/* Piece Rendering with Smooth Spring Glide: King (王 + Crown) vs Pawn (卒 + Circle) */}
                {piece && (
                  <motion.div
                    layoutId={`cj-piece-${piece.id}`}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    data-piece={piece.id}
                    className={`relative z-[5] flex flex-col items-center justify-center border-2 ${
                      piece.role === 'king'
                        ? 'h-[78%] w-[78%] rounded-[6px]'
                        : 'h-[64%] w-[64%] rounded-full'
                    } ${
                      isSelected
                        ? 'scale-108 ring-2 ring-[#FFFFFF] shadow-[0_0_16px_rgba(255,255,255,0.4)]'
                        : isMovableOwn
                          ? 'ring-1 ring-[#F3F4F6]/60 group-hover:scale-105'
                          : ''
                    }`}
                    style={{
                      borderColor:
                        piece.owner === 'player1' ? '#D4A84B' : '#6B8CAE',
                      backgroundColor:
                        piece.owner === 'player1' ? '#2A220D' : '#132234',
                      boxShadow:
                        isMovableOwn && !isSelected
                          ? `0 0 12px ${
                              piece.owner === 'player1'
                                ? 'rgba(212, 168, 75, 0.48)'
                                : 'rgba(107, 140, 174, 0.5)'
                            }`
                          : '0 2px 6px rgba(0, 0, 0, 0.5)',
                    }}
                  >
                    {piece.role === 'king' ? (
                      <>
                        <Crown
                          className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                          style={{
                            color:
                              piece.owner === 'player1' ? '#F5D87A' : '#93B5D6',
                          }}
                          aria-hidden="true"
                        />
                        <span
                          className="mt-0.5 text-[11px] font-bold leading-none sm:text-xs"
                          style={{
                            color:
                              piece.owner === 'player1' ? '#F5D87A' : '#93B5D6',
                          }}
                        >
                          王
                        </span>
                      </>
                    ) : (
                      <span
                        className="text-xs font-bold leading-none sm:text-sm"
                        style={{
                          color:
                            piece.owner === 'player1' ? '#D4A84B' : '#93B5D6',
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
  );
}
