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
  /** 직전 턴 하이라이트: 이동 출발/도착 칸과 마지막 벽 */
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
  const isP1Turn = currentTurn === 'player1';
  const turnAccent = isP1Turn ? '#EAC46D' : '#93B5D6';

  // 종료 시 영토 영역 크기 배지 매핑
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
      {/* 샴페인→브론즈 외곽 프레임 */}
      <div className="hdp-goldline shadow-[0_18px_42px_rgba(0,0,0,0.72)]">
        <div
          data-testid="wallgo-board"
          className="relative aspect-square w-full select-none border-[4px] border-[#161B28] bg-[#0B0D14]"
          style={{
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
          }}
        >
          {/* 7x7 바둑판 격자 */}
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

                // 종료 시 참가자별 영토 은은한 채색
                let territoryBg: string | undefined;
                if (showTerritories && territoryAnalysis) {
                  const regionId = territoryAnalysis.cellRegionMap[r][c];
                  const region = territoryAnalysis.regions[regionId];
                  if (region?.owner === 'player1') {
                    territoryBg = 'rgba(212, 168, 75, 0.22)';
                  } else if (region?.owner === 'player2') {
                    territoryBg = 'rgba(93, 162, 232, 0.22)';
                  } else if (region?.owner === 'neutral') {
                    territoryBg = 'rgba(148, 163, 184, 0.12)';
                  }
                }

                const areaBadge = labelCellMap.get(key);

                // 접근성 및 자동 검증용 aria-label 유지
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
                  lastTurn &&
                  !showTerritories &&
                  lastTurn.to.r === r &&
                  lastTurn.to.c === c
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
                    ? 'rgba(234, 196, 109, 0.52)'
                    : 'rgba(147, 181, 214, 0.52)';

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!isClickable}
                    onClick={() => onCellClick(r, c)}
                    aria-label={ariaLabel}
                    data-cell={`${r}-${c}`}
                    className={`group relative flex items-center justify-center border border-[#D4A84B]/18 transition-colors duration-150 focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#EAC46D] ${
                      isCheckerAlt ? 'bg-[#111520]' : 'bg-[#0D1019]'
                    } ${isClickable ? 'cursor-pointer' : 'cursor-default'} ${
                      isPlacementTarget
                        ? 'hover:bg-[#192032]'
                        : isValidMove && !isStayTarget
                          ? 'hover:bg-[#1B2336]'
                          : ''
                    }`}
                    style={{
                      backgroundColor: territoryBg,
                    }}
                  >
                    {/* 직전 수 이동 흔적 하이라이트 */}
                    {(isLastFrom || isLastTo) && (
                      <span
                        aria-hidden="true"
                        data-last-move={isLastTo ? 'to' : 'from'}
                        className="pointer-events-none absolute inset-0"
                        style={{
                          backgroundColor: isLastTo
                            ? lastAccent.replace('0.52', '0.16')
                            : lastAccent.replace('0.52', '0.08'),
                          boxShadow: isLastTo
                            ? `inset 0 0 0 1.5px ${lastAccent}`
                            : `inset 0 0 0 1px ${lastAccent.replace('0.52', '0.28')}`,
                        }}
                      />
                    )}

                    {/* 이동 가능 칸 강조 */}
                    {isValidMove && !isStayTarget && (
                      <span
                        className="pointer-events-none absolute inset-[11%] flex items-center justify-center border border-dashed transition-transform duration-150 group-hover:scale-105"
                        style={{
                          borderColor: turnAccent,
                          backgroundColor: isP1Turn
                            ? 'rgba(212, 168, 75, 0.16)'
                            : 'rgba(93, 162, 232, 0.18)',
                        }}
                      >
                        <span
                          className="h-2 w-2 rotate-45"
                          style={{ backgroundColor: turnAccent }}
                        />
                      </span>
                    )}

                    {/* 사각 말 배치 가능 칸 표시 */}
                    {isPlacementTarget && (
                      <span
                        className="pointer-events-none h-2 w-2 border opacity-30 transition-all group-hover:scale-125 group-hover:opacity-95"
                        style={{
                          borderColor: turnAccent,
                          backgroundColor: isP1Turn
                            ? 'rgba(212, 168, 75, 0.35)'
                            : 'rgba(93, 162, 232, 0.35)',
                        }}
                      />
                    )}

                    {/* 말 토큰 */}
                    {piece && (
                      <motion.div
                        layoutId={`wallgo-piece-${piece.id}`}
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32,
                        }}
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

                    {/* 선택된 말 제자리 유지 힌트 */}
                    {isStayTarget && (
                      <span
                        className="pointer-events-none absolute bottom-0.5 left-1/2 z-10 -translate-x-1/2 border border-[#D4A84B]/50 bg-[#0B0D14]/95 px-1 py-[1px] font-sans text-[9px] font-bold leading-none text-[#F6EEDC] whitespace-nowrap"
                      >
                        제자리
                      </span>
                    )}

                    {/* 게임 종료 시 영역 칸 수 배지 */}
                    {areaBadge && (
                      <span
                        className={`pointer-events-none absolute z-10 border px-1.5 py-0.5 font-display font-bold leading-none tabular-nums shadow-md ${
                          piece ? 'bottom-0.5 right-0.5 text-[10px]' : 'text-xs'
                        } ${areaBadge.owner === 'neutral' ? 'opacity-55 !text-[10px]' : ''}`}
                        style={{
                          backgroundColor: '#0B0D14',
                          borderColor:
                            areaBadge.owner === 'player1'
                              ? '#EAC46D'
                              : areaBadge.owner === 'player2'
                                ? '#93B5D6'
                                : '#4B5563',
                          color:
                            areaBadge.owner === 'player1'
                              ? '#EAC46D'
                              : areaBadge.owner === 'player2'
                                ? '#93B5D6'
                                : '#9CA3AF',
                          boxShadow:
                            'inset 0 1px 0 rgba(255, 240, 200, 0.18)',
                        }}
                      >
                        {areaBadge.owner === 'neutral'
                          ? `${areaBadge.size}`
                          : `+${areaBadge.size}`}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* 설치된 벽 레이어 */}
          <div className="pointer-events-none absolute inset-0 z-10">
            {/* 직전 턴에 세운 벽 외곽 맥동 표시 */}
            {lastTurn && !showTerritories && (
              <motion.div
                key={`last-wall-${lastTurn.wall.orientation}-${lastTurn.wall.r}-${lastTurn.wall.c}`}
                aria-hidden="true"
                data-last-wall
                initial={{ opacity: 0.9 }}
                animate={{ opacity: [0.9, 0.35, 0.9] }}
                transition={{
                  duration: 1.8,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="absolute rounded-full"
                style={
                  lastTurn.wall.orientation === 'h'
                    ? {
                        top: `${(lastTurn.wall.r + 1) * CELL_PCT}%`,
                        marginTop: '-8px',
                        left: `calc(${lastTurn.wall.c * CELL_PCT}% - 6px)`,
                        width: `calc(${CELL_PCT}% + 12px)`,
                        height: '16px',
                        border: '1.5px solid rgba(246, 238, 220, 0.72)',
                      }
                    : {
                        left: `${(lastTurn.wall.c + 1) * CELL_PCT}%`,
                        marginLeft: '-8px',
                        top: `calc(${lastTurn.wall.r * CELL_PCT}% - 6px)`,
                        height: `calc(${CELL_PCT}% + 12px)`,
                        width: '16px',
                        border: '1.5px solid rgba(246, 238, 220, 0.72)',
                      }
                }
              />
            )}

            {/* 가로 벽 */}
            {hWalls.map((row, r) =>
              row.map((owner, c) => {
                if (!owner) return null;
                const isP1Wall = owner === 'P1';
                const gradient = isP1Wall
                  ? 'linear-gradient(90deg, #B8892D 0%, #EAC46D 50%, #B8892D 100%)'
                  : 'linear-gradient(90deg, #4B89C8 0%, #93B5D6 50%, #4B89C8 100%)';
                const glow = isP1Wall
                  ? 'rgba(212, 168, 75, 0.65)'
                  : 'rgba(93, 162, 232, 0.65)';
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
                      marginTop: '-3.5px',
                      left: `calc(${c * CELL_PCT}% - 2px)`,
                      width: `calc(${CELL_PCT}% + 4px)`,
                      height: '7px',
                      backgroundImage: gradient,
                      boxShadow: `inset 0 1px 0 rgba(255, 248, 225, 0.45), 0 0 12px ${glow}`,
                      transformOrigin: 'center',
                    }}
                  />
                );
              })
            )}

            {/* 세로 벽 */}
            {vWalls.map((row, r) =>
              row.map((owner, c) => {
                if (!owner) return null;
                const isP1Wall = owner === 'P1';
                const gradient = isP1Wall
                  ? 'linear-gradient(180deg, #B8892D 0%, #EAC46D 50%, #B8892D 100%)'
                  : 'linear-gradient(180deg, #4B89C8 0%, #93B5D6 50%, #4B89C8 100%)';
                const glow = isP1Wall
                  ? 'rgba(212, 168, 75, 0.65)'
                  : 'rgba(93, 162, 232, 0.65)';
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
                      marginLeft: '-3.5px',
                      top: `calc(${r * CELL_PCT}% - 2px)`,
                      height: `calc(${CELL_PCT}% + 4px)`,
                      width: '7px',
                      backgroundImage: gradient,
                      boxShadow: `inset 0 1px 0 rgba(255, 248, 225, 0.45), 0 0 12px ${glow}`,
                      transformOrigin: 'center',
                    }}
                  />
                );
              })
            )}
          </div>

          {/* 벽 설치 가능 슬롯 (모바일 터치 영역 36px 확장) */}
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
                      className="group pointer-events-auto absolute flex h-9 -translate-y-1/2 cursor-pointer items-center justify-center focus-visible:outline-none"
                      style={{
                        top: `${(slot.r + 1) * CELL_PCT}%`,
                        left: `${(slot.c + 0.08) * CELL_PCT}%`,
                        width: `${0.84 * CELL_PCT}%`,
                      }}
                    >
                      <span
                        className="h-[7px] w-full rounded-full border-2 border-dashed transition-all duration-150 group-hover:scale-y-125 group-hover:border-solid group-focus-visible:border-solid"
                        style={{
                          borderColor: turnAccent,
                          backgroundColor: isP1Turn
                            ? 'rgba(212, 168, 75, 0.34)'
                            : 'rgba(93, 162, 232, 0.34)',
                          boxShadow: isP1Turn
                            ? '0 0 14px rgba(212, 168, 75, 0.65)'
                            : '0 0 14px rgba(93, 162, 232, 0.65)',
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
                    className="group pointer-events-auto absolute flex w-9 -translate-x-1/2 cursor-pointer items-center justify-center focus-visible:outline-none"
                    style={{
                      left: `${(slot.c + 1) * CELL_PCT}%`,
                      top: `${(slot.r + 0.08) * CELL_PCT}%`,
                      height: `${0.84 * CELL_PCT}%`,
                    }}
                  >
                    <span
                      className="h-full w-[7px] rounded-full border-2 border-dashed transition-all duration-150 group-hover:scale-x-125 group-hover:border-solid group-focus-visible:border-solid"
                      style={{
                        borderColor: turnAccent,
                        backgroundColor: isP1Turn
                          ? 'rgba(212, 168, 75, 0.34)'
                          : 'rgba(93, 162, 232, 0.34)',
                        boxShadow: isP1Turn
                          ? '0 0 14px rgba(212, 168, 75, 0.65)'
                          : '0 0 14px rgba(93, 162, 232, 0.65)',
                      }}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}