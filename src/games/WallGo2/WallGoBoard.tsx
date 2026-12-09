import { motion } from 'framer-motion';
import type { PlayerId, PlayersMap } from '../types';
import { BOARD_SIZE } from './logic';
import type {
  Coord,
  Piece,
  TerritoryAnalysis,
  WallGoPhase,
  WallOwner,
  WallSlot,
} from './types';
import { PieceToken } from './PieceToken';

interface WallGoBoardProps {
  players: PlayersMap;
  pieces: readonly Piece[];
  hWalls: readonly (readonly WallOwner[])[];
  vWalls: readonly (readonly WallOwner[])[];
  phase: WallGoPhase;
  currentTurn: PlayerId;
  selectedPieceId: string | null;
  movedPieceId: string | null;
  validMoves: readonly Coord[];
  availableWalls: readonly WallSlot[];
  territoryAnalysis: TerritoryAnalysis | null;
  onCellClick: (r: number, c: number) => void;
  onWallClick: (slot: WallSlot) => void;
  /** 직전 턴(상대가 방금 둔 수) 하이라이트: 이동 출발/도착 칸과 마지막 벽 */
  lastTurn?: LastTurnMarker | null;
}

export interface LastTurnMarker {
  owner: PlayerId;
  from: Coord;
  to: Coord;
  wall: Pick<WallSlot, 'orientation' | 'r' | 'c'>;
}

const CELL_PCT = 100 / BOARD_SIZE;

function directionLabel(dir?: WallSlot['directionFromPiece']): string {
  switch (dir) {
    case 'up':
      return '위쪽';
    case 'down':
      return '아래쪽';
    case 'left':
      return '왼쪽';
    case 'right':
      return '오른쪽';
    default:
      return '';
  }
}

export function WallGoBoard({
  players,
  pieces,
  hWalls,
  vWalls,
  phase,
  currentTurn,
  selectedPieceId,
  movedPieceId,
  validMoves,
  availableWalls,
  territoryAnalysis,
  onCellClick,
  onWallClick,
  lastTurn = null,
}: WallGoBoardProps) {
  const showTerritories =
    (phase === 'territory-reveal' || phase === 'finished') &&
    territoryAnalysis !== null;

  const validMoveSet = new Set(validMoves.map((m) => `${m.r},${m.c}`));
  const turnAccent = currentTurn === 'player1' ? '#D4A84B' : '#93B5D6';

  // Map labelCell -> region for displaying territory area badges at game end
  const labelCellMap = new Map<
    string,
    { size: number; owner: 'player1' | 'player2' | 'contested' | 'neutral' }
  >();
  if (showTerritories && territoryAnalysis) {
    for (const region of territoryAnalysis.regions) {
      labelCellMap.set(`${region.labelCell.r},${region.labelCell.c}`, {
        size: region.size,
        owner: region.owner,
      });
    }
  }

  return (
    <div className="mx-auto w-full max-w-[470px] sm:max-w-[520px]">
      {/* Architectural Outer Wall Frame */}
      <div
        data-testid="wallgo-board"
        className="relative aspect-square w-full select-none border-[5px] border-[#424B63] bg-[#0F1219] shadow-[0_14px_36px_rgba(0,0,0,0.55)]"
      >
        {/* 7x7 Grid Cells */}
        <div className="grid h-full w-full grid-cols-7 grid-rows-7">
          {Array.from({ length: BOARD_SIZE }).map((_, r) =>
            Array.from({ length: BOARD_SIZE }).map((__, c) => {
              const key = `${r},${c}`;
              const piece = pieces.find((p) => p.r === r && p.c === c);
              const isSelected = piece?.id === selectedPieceId;
              const isMovedPiece =
                phase === 'place-wall' && piece?.id === movedPieceId;
              const isValidMove =
                phase === 'select-piece' && validMoveSet.has(key);
              const isStayTarget = isSelected && isValidMove;
              const isPlacementTarget = phase === 'placement' && !piece;
              const isSelectablePiece =
                phase === 'select-piece' && piece?.owner === currentTurn;

              const isClickable =
                isPlacementTarget || isSelectablePiece || isValidMove;

              // Territory overlay coloring on end
              let territoryBg: string | undefined;
              if (showTerritories && territoryAnalysis) {
                const regionId = territoryAnalysis.cellRegionMap[r][c];
                const region = territoryAnalysis.regions[regionId];
                if (region?.owner === 'player1') {
                  territoryBg = 'rgba(212, 168, 75, 0.28)';
                } else if (region?.owner === 'player2') {
                  territoryBg = 'rgba(107, 140, 174, 0.30)';
                } else if (region?.owner === 'neutral') {
                  territoryBg = 'rgba(100, 116, 139, 0.22)';
                }
              }

              const areaBadge = labelCellMap.get(key);

              // Build accessible label
              const pieceDesc = piece
                ? `${players[piece.owner].name} ${piece.shape === 'circle' ? '원형 말' : '사각 말'}`
                : '빈 칸';
              const actionDesc = isPlacementTarget
                ? ', 사각 말 배치 가능'
                : isStayTarget
                  ? ', 제자리 유지 후 벽 설치'
                  : isValidMove
                    ? ', 이동 가능'
                    : isSelectablePiece
                      ? ', 선택 가능'
                      : '';
              const lastDesc =
                lastTurn && !showTerritories && lastTurn.to.r === r && lastTurn.to.c === c
                  ? ', 직전에 이동한 칸'
                  : '';
              const ariaLabel = `${r + 1}행 ${c + 1}열, ${pieceDesc}${actionDesc}${lastDesc}`;

              const isCheckerAlt = (r + c) % 2 === 1;
              const showLast = lastTurn !== null && !showTerritories;
              const isLastFrom =
                showLast &&
                lastTurn.from.r === r &&
                lastTurn.from.c === c &&
                !(lastTurn.to.r === r && lastTurn.to.c === c);
              const isLastTo =
                showLast && lastTurn.to.r === r && lastTurn.to.c === c;
              const lastAccent =
                lastTurn?.owner === 'player1'
                  ? 'rgba(234, 196, 109, 0.55)'
                  : 'rgba(147, 181, 214, 0.55)';

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!isClickable}
                  onClick={() => onCellClick(r, c)}
                  aria-label={ariaLabel}
                  data-cell={`${r}-${c}`}
                  className={`group relative flex items-center justify-center border border-[#1E2330] transition-colors duration-150 focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4AF37] ${
                    isCheckerAlt ? 'bg-[#141822]' : 'bg-[#11151E]'
                  } ${
                    isClickable ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isPlacementTarget
                      ? 'hover:bg-[#1E2536]'
                      : isValidMove && !isStayTarget
                        ? 'hover:bg-[#232B3E]'
                        : ''
                  }`}
                  style={{
                    backgroundColor: territoryBg,
                  }}
                >
                  {/* 직전 수 하이라이트 (lichess의 last-move 표시 방식) */}
                  {(isLastFrom || isLastTo) && (
                    <span
                      aria-hidden="true"
                      data-last-move={isLastTo ? 'to' : 'from'}
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundColor: isLastTo
                          ? lastAccent.replace('0.55', '0.16')
                          : lastAccent.replace('0.55', '0.08'),
                        boxShadow: isLastTo
                          ? `inset 0 0 0 2px ${lastAccent}`
                          : `inset 0 0 0 1px ${lastAccent.replace('0.55', '0.3')}`,
                      }}
                    />
                  )}

                  {/* Valid Move Highlight Overlay */}
                  {isValidMove && !isStayTarget && (
                    <span
                      className="pointer-events-none absolute inset-[10%] flex items-center justify-center border border-dashed transition-transform duration-150 group-hover:scale-105"
                      style={{
                        borderColor: turnAccent,
                        backgroundColor:
                          currentTurn === 'player1'
                            ? 'rgba(212, 168, 75, 0.16)'
                            : 'rgba(107, 140, 174, 0.18)',
                      }}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: turnAccent }}
                      />
                    </span>
                  )}

                  {/* Placement Subtle Target Dot on Hover */}
                  {isPlacementTarget && (
                    <span
                      className="pointer-events-none h-2 w-2 rounded-[2px] opacity-25 transition-opacity group-hover:opacity-90"
                      style={{ backgroundColor: turnAccent }}
                    />
                  )}

                  {/* Piece Token with Smooth Layout Spring Movement */}
                  {piece && (
                    <motion.div
                      layoutId={`wallgo-piece-${piece.id}`}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="flex h-full w-full items-center justify-center"
                    >
                      <PieceToken
                        owner={piece.owner}
                        shape={piece.shape}
                        isSelected={isSelected}
                        isActiveMoved={isMovedPiece}
                        isSelectable={isSelectablePiece}
                      />
                    </motion.div>
                  )}

                  {/* Stay-in-Place Hint Pill on Selected Piece */}
                  {isStayTarget && (
                    <span className="pointer-events-none absolute bottom-0.5 left-1/2 z-10 -translate-x-1/2 bg-[#0B0D14]/90 px-1 py-[1px] text-[9px] font-bold leading-none text-[#F3F4F6] whitespace-nowrap">
                      제자리
                    </span>
                  )}

                  {/* Territory Area Size Badge (Game End) */}
                  {areaBadge && (
                    <span
                      className={`pointer-events-none absolute z-10 border px-1.5 py-0.5 font-mono text-xs font-bold leading-none tabular-nums shadow-md ${
                        piece ? 'bottom-0.5 right-0.5 text-[10px]' : ''
                      }`}
                      style={{
                        backgroundColor: '#0B0D14',
                        borderColor:
                          areaBadge.owner === 'player1'
                            ? '#D4A84B'
                            : areaBadge.owner === 'player2'
                              ? '#6B8CAE'
                              : '#6B7280',
                        color:
                          areaBadge.owner === 'player1'
                            ? '#F5D87A'
                            : areaBadge.owner === 'player2'
                              ? '#93B5D6'
                              : '#9CA3AF',
                      }}
                    >
                      {areaBadge.owner === 'neutral'
                        ? `중립 ${areaBadge.size}`
                        : `+${areaBadge.size}`}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Placed Walls Layer (Pointer-Events None) */}
        <div className="pointer-events-none absolute inset-0 z-10">
          {/* 마지막으로 세운 벽 강조 링 */}
          {lastTurn && !showTerritories && (
            <motion.div
              key={`last-wall-${lastTurn.wall.orientation}-${lastTurn.wall.r}-${lastTurn.wall.c}`}
              aria-hidden="true"
              data-last-wall
              initial={{ opacity: 0.9 }}
              animate={{ opacity: [0.9, 0.35, 0.9] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute rounded-full"
              style={
                lastTurn.wall.orientation === 'h'
                  ? {
                      top: `${(lastTurn.wall.r + 1) * CELL_PCT}%`,
                      marginTop: '-7px',
                      left: `calc(${lastTurn.wall.c * CELL_PCT}% - 6px)`,
                      width: `calc(${CELL_PCT}% + 12px)`,
                      height: '14px',
                      border: '1.5px solid rgba(255,255,255,0.75)',
                    }
                  : {
                      left: `${(lastTurn.wall.c + 1) * CELL_PCT}%`,
                      marginLeft: '-7px',
                      top: `calc(${lastTurn.wall.r * CELL_PCT}% - 6px)`,
                      height: `calc(${CELL_PCT}% + 12px)`,
                      width: '14px',
                      border: '1.5px solid rgba(255,255,255,0.75)',
                    }
              }
            />
          )}
          {/* Horizontal Walls: hWalls[r][c] between (r, c) and (r+1, c) */}
          {hWalls.map((row, r) =>
            row.map((owner, c) => {
              if (!owner) return null;
              const color = owner === 'P1' ? '#D4A84B' : '#6B8CAE';
              const glow =
                owner === 'P1'
                  ? 'rgba(212, 168, 75, 0.6)'
                  : 'rgba(107, 140, 174, 0.6)';
              return (
                <motion.div
                  key={`hw-${r}-${c}`}
                  data-wall={`h-${r}-${c}-${owner}`}
                  initial={{ scaleX: 0, opacity: 0 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                  className="absolute rounded-full"
                  style={{
                    top: `${(r + 1) * CELL_PCT}%`,
                    marginTop: '-3px',
                    left: `calc(${c * CELL_PCT}% - 2px)`,
                    width: `calc(${CELL_PCT}% + 4px)`,
                    height: '6px',
                    backgroundColor: color,
                    boxShadow: `0 0 10px ${glow}`,
                    transformOrigin: 'center',
                  }}
                />
              );
            })
          )}

          {/* Vertical Walls: vWalls[r][c] between (r, c) and (r, c+1) */}
          {vWalls.map((row, r) =>
            row.map((owner, c) => {
              if (!owner) return null;
              const color = owner === 'P1' ? '#D4A84B' : '#6B8CAE';
              const glow =
                owner === 'P1'
                  ? 'rgba(212, 168, 75, 0.6)'
                  : 'rgba(107, 140, 174, 0.6)';
              return (
                <motion.div
                  key={`vw-${r}-${c}`}
                  data-wall={`v-${r}-${c}-${owner}`}
                  initial={{ scaleY: 0, opacity: 0 }}
                  animate={{ scaleY: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                  className="absolute rounded-full"
                  style={{
                    left: `${(c + 1) * CELL_PCT}%`,
                    marginLeft: '-3px',
                    top: `calc(${r * CELL_PCT}% - 2px)`,
                    height: `calc(${CELL_PCT}% + 4px)`,
                    width: '6px',
                    backgroundColor: color,
                    boxShadow: `0 0 10px ${glow}`,
                    transformOrigin: 'center',
                  }}
                />
              );
            })
          )}
        </div>

        {/* Interactive Wall Placement Hitboxes (Step 3: place-wall) */}
        {phase === 'place-wall' && availableWalls.length > 0 && (
          <div className="pointer-events-none absolute inset-0 z-20">
            {availableWalls.map((slot) => {
              const isH = slot.orientation === 'h';
              const dirText = directionLabel(slot.directionFromPiece);
              const wallAria = isH
                ? `${dirText} 가로 벽 설치 (${slot.r + 1}행과 ${slot.r + 2}행 사이, ${slot.c + 1}열)`
                : `${dirText} 세로 벽 설치 (${slot.r + 1}행, ${slot.c + 1}열과 ${slot.c + 2}열 사이)`;

              if (isH) {
                return (
                  <button
                    key={`slot-h-${slot.r}-${slot.c}`}
                    type="button"
                    onClick={() => onWallClick(slot)}
                    aria-label={wallAria}
                    data-wall-slot={`h-${slot.r}-${slot.c}`}
                    className="group pointer-events-auto absolute flex h-7 -translate-y-1/2 cursor-pointer items-center justify-center focus-visible:outline-none"
                    style={{
                      top: `${(slot.r + 1) * CELL_PCT}%`,
                      left: `${(slot.c + 0.1) * CELL_PCT}%`,
                      width: `${0.8 * CELL_PCT}%`,
                    }}
                  >
                    <span
                      className="h-[6px] w-full rounded-full border-2 border-dashed transition-all duration-150 group-hover:scale-y-125 group-hover:border-solid group-focus-visible:border-solid"
                      style={{
                        borderColor: turnAccent,
                        backgroundColor:
                          currentTurn === 'player1'
                            ? 'rgba(212, 175, 55, 0.35)'
                            : 'rgba(56, 189, 248, 0.35)',
                        boxShadow: `0 0 12px ${
                          currentTurn === 'player1'
                            ? 'rgba(212, 175, 55, 0.65)'
                            : 'rgba(56, 189, 248, 0.65)'
                        }`,
                      }}
                    />
                  </button>
                );
              }

              return (
                <button
                  key={`slot-v-${slot.r}-${slot.c}`}
                  type="button"
                  onClick={() => onWallClick(slot)}
                  aria-label={wallAria}
                  data-wall-slot={`v-${slot.r}-${slot.c}`}
                  className="group pointer-events-auto absolute flex w-7 -translate-x-1/2 cursor-pointer items-center justify-center focus-visible:outline-none"
                  style={{
                    left: `${(slot.c + 1) * CELL_PCT}%`,
                    top: `${(slot.r + 0.1) * CELL_PCT}%`,
                    height: `${0.8 * CELL_PCT}%`,
                  }}
                >
                  <span
                    className="h-full w-[6px] rounded-full border-2 border-dashed transition-all duration-150 group-hover:scale-x-125 group-hover:border-solid group-focus-visible:border-solid"
                    style={{
                      borderColor: turnAccent,
                      backgroundColor:
                        currentTurn === 'player1'
                          ? 'rgba(212, 175, 55, 0.35)'
                          : 'rgba(56, 189, 248, 0.35)',
                      boxShadow: `0 0 12px ${
                        currentTurn === 'player1'
                          ? 'rgba(212, 175, 55, 0.65)'
                          : 'rgba(56, 189, 248, 0.65)'
                      }`,
                    }}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
