import { useMemo, useRef, useState } from 'react';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  SLOT_LABELS,
  coordKey,
  getBoardCell,
  getStarPoints,
} from './engine';
import type { PGBoardSize, PGCoord, PGPlayer } from './types';

interface GobanBoardProps {
  board: string;
  size: PGBoardSize;
  /** 1단계에서 지정 중인 후보 칸 (0..3) */
  draftCells?: PGCoord[];
  /** 다음 선택 가능한 인접·일직선 후보 칸 */
  candidateCells?: PGCoord[];
  /** 확정된 A, B, C 구역 좌표 */
  confirmedCells?: PGCoord[] | null;
  /** 직전 공개에서 새로 착수된 돌 */
  lastPlacedCells?: PGCoord[];
  /** 정확히 5목을 완성한 승리 좌표 */
  winningLine?: PGCoord[];
  /** 현재 강조 색 기준 참가자 */
  activeColor?: PGPlayer;
  /** 교차점 클릭 핸들러 */
  onCellClick?: (coord: PGCoord) => void;
  /** 핀치 줌 및 확대/축소 도구 모음 활성화 */
  zoomable?: boolean;
  /** 컴팩트 크기 여부 */
  compact?: boolean;
}

const COL_LETTERS = 'ABCDEFGHJKLMNOPQRST';

export function GobanBoard({
  board,
  size,
  draftCells = [],
  candidateCells = [],
  confirmedCells = null,
  lastPlacedCells = [],
  winningLine = [],
  activeColor = 'p1',
  onCellClick,
  zoomable = false,
  compact = false,
}: GobanBoardProps) {
  const [scale, setScale] = useState<number>(1);
  const draggedRef = useRef<boolean>(false);

  const starPointSet = useMemo(
    () => new Set(getStarPoints(size).map(coordKey)),
    [size]
  );

  const candidateSet = useMemo(
    () => new Set(candidateCells.map(coordKey)),
    [candidateCells]
  );

  const lastPlacedSet = useMemo(
    () => new Set(lastPlacedCells.map(coordKey)),
    [lastPlacedCells]
  );

  const winningSet = useMemo(
    () => new Set(winningLine.map(coordKey)),
    [winningLine]
  );

  const draftIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    draftCells.forEach((c, idx) => map.set(coordKey(c), idx));
    return map;
  }, [draftCells]);

  const confirmedIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    if (confirmedCells) {
      confirmedCells.forEach((c, idx) => map.set(coordKey(c), idx));
    }
    return map;
  }, [confirmedCells]);

  const accentHex = activeColor === 'p1' ? '#EAC46D' : '#5DA2E8';

  const winOwner: PGPlayer | null =
    winningLine.length > 0
      ? getBoardCell(board, size, winningLine[0].r, winningLine[0].c)
      : null;
  const winBeamColor = winOwner === 'p2' ? '#93B5D6' : '#EAC46D';

  const padding = 28;
  const cellStep = 32;
  const gridSpan = (size - 1) * cellStep;
  const viewBoxSize = padding * 2 + gridSpan;

  const coordToSvg = (coord: PGCoord) => ({
    x: padding + coord.c * cellStep,
    y: padding + coord.r * cellStep,
  });

  const draftDisplayLabels = useMemo(() => {
    const map = new Map<string, string>();
    if (draftCells.length === 3) {
      const sorted = [...draftCells].sort((a, b) =>
        a.r !== b.r ? a.r - b.r : a.c - b.c
      );
      sorted.forEach((c, i) => map.set(coordKey(c), SLOT_LABELS[i]));
    } else {
      draftCells.forEach((c, i) => map.set(coordKey(c), String(i + 1)));
    }
    return map;
  }, [draftCells]);

  const lineSegment = useMemo(() => {
    if (confirmedCells && confirmedCells.length === 3) {
      return [coordToSvg(confirmedCells[0]), coordToSvg(confirmedCells[2])];
    }
    if (draftCells.length === 3) {
      const sorted = [...draftCells].sort((a, b) =>
        a.r !== b.r ? a.r - b.r : a.c - b.c
      );
      return [coordToSvg(sorted[0]), coordToSvg(sorted[2])];
    }
    return null;
  }, [confirmedCells, draftCells]);

  const winSegment = useMemo(() => {
    if (winningLine.length !== 5) return null;
    return [coordToSvg(winningLine[0]), coordToSvg(winningLine[4])];
  }, [winningLine]);

  const svgBoard = (
    <svg
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      className="block h-auto w-full select-none"
      role="grid"
      aria-label={`${size}×${size} 포인트 오목 바둑판`}
    >
      <defs>
        <radialGradient id="pg-board-bg" cx="50%" cy="42%" r="68%">
          <stop offset="0%" stopColor="#161B29" />
          <stop offset="60%" stopColor="#0F121C" />
          <stop offset="100%" stopColor="#090B11" />
        </radialGradient>
        <radialGradient id="pg-stone-p1" cx="34%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#FFF5D4" />
          <stop offset="45%" stopColor="#EAC46D" />
          <stop offset="82%" stopColor="#B8892D" />
          <stop offset="100%" stopColor="#7C5818" />
        </radialGradient>
        <radialGradient id="pg-stone-p2" cx="34%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#E3F1FF" />
          <stop offset="45%" stopColor="#93B5D6" />
          <stop offset="82%" stopColor="#5DA2E8" />
          <stop offset="100%" stopColor="#264C78" />
        </radialGradient>
      </defs>

      {/* 다크 옵시디언 아레나 바둑판 표면 */}
      <rect
        x={0}
        y={0}
        width={viewBoxSize}
        height={viewBoxSize}
        fill="url(#pg-board-bg)"
      />

      {/* 좌표 눈금 라벨 */}
      {Array.from({ length: size }, (_, i) => {
        const pos = padding + i * cellStep;
        const colChar = COL_LETTERS[i] ?? String(i + 1);
        const rowNum = String(size - i);
        return (
          <g key={`axis-${i}`} className="pointer-events-none">
            <text
              x={pos}
              y={14}
              textAnchor="middle"
              fill="#9CA3AF"
              fontSize={size === 19 ? 8.5 : 9.5}
              fontFamily='"Bodoni Moda", Georgia, serif'
              fontWeight="600"
            >
              {colChar}
            </text>
            <text
              x={12}
              y={pos + 3}
              textAnchor="middle"
              fill="#9CA3AF"
              fontSize={size === 19 ? 8.5 : 9.5}
              fontFamily='"Bodoni Moda", Georgia, serif'
              fontWeight="600"
            >
              {rowNum}
            </text>
          </g>
        );
      })}

      {/* 금빛 격자선 */}
      {Array.from({ length: size }, (_, i) => {
        const pos = padding + i * cellStep;
        const isEdge = i === 0 || i === size - 1;
        return (
          <g key={`grid-${i}`}>
            <line
              x1={padding}
              y1={pos}
              x2={padding + gridSpan}
              y2={pos}
              stroke={isEdge ? '#B89246' : '#D4A84B'}
              strokeOpacity={isEdge ? 0.72 : 0.24}
              strokeWidth={isEdge ? 1.5 : 0.9}
            />
            <line
              x1={pos}
              y1={padding}
              x2={pos}
              y2={padding + gridSpan}
              stroke={isEdge ? '#B89246' : '#D4A84B'}
              strokeOpacity={isEdge ? 0.72 : 0.24}
              strokeWidth={isEdge ? 1.5 : 0.9}
            />
          </g>
        );
      })}

      {/* 화점 */}
      {Array.from(starPointSet).map((key) => {
        const [rStr, cStr] = key.split(',');
        const { x, y } = coordToSvg({ r: Number(rStr), c: Number(cStr) });
        return (
          <circle
            key={`star-${key}`}
            cx={x}
            cy={y}
            r={3.2}
            fill="#EAC46D"
            fillOpacity={0.85}
          />
        );
      })}

      {/* A-B-C 연속 3칸 연결선 */}
      {lineSegment && (
        <line
          x1={lineSegment[0].x}
          y1={lineSegment[0].y}
          x2={lineSegment[1].x}
          y2={lineSegment[1].y}
          stroke={accentHex}
          strokeWidth={4}
          strokeDasharray="6 4"
          strokeOpacity={0.82}
        />
      )}

      {/* 5목 완성 승리 광선 (초록색 배제 -> 승리 참가자 금색/파란색 적용) */}
      {winSegment && (
        <g>
          <line
            x1={winSegment[0].x}
            y1={winSegment[0].y}
            x2={winSegment[1].x}
            y2={winSegment[1].y}
            stroke={winBeamColor}
            strokeWidth={9}
            strokeLinecap="round"
            strokeOpacity={0.42}
          />
          <line
            x1={winSegment[0].x}
            y1={winSegment[0].y}
            x2={winSegment[1].x}
            y2={winSegment[1].y}
            stroke="#FFF8E1"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeOpacity={0.95}
          />
        </g>
      )}

      {/* 교차점, 바둑돌, 후보 칸 및 A/B/C 배지 */}
      {Array.from({ length: size }, (_, r) =>
        Array.from({ length: size }, (_, c) => {
          const coord = { r, c };
          const key = coordKey(coord);
          const { x, y } = coordToSvg(coord);
          const stone = getBoardCell(board, size, r, c);
          const isCandidate = candidateSet.has(key);
          const isDraft = draftIndexMap.has(key);
          const confirmedIdx = confirmedIndexMap.get(key);
          const isConfirmed = confirmedIdx !== undefined;
          const isLastPlaced = lastPlacedSet.has(key);
          const isWinning = winningSet.has(key);
          const canClick = Boolean(onCellClick) && stone === null;

          return (
            <g
              key={key}
              data-cell={`${r}-${c}`}
              onClick={() => {
                if (draggedRef.current) return;
                if (canClick && onCellClick) {
                  onCellClick(coord);
                }
              }}
              className={canClick ? 'cursor-pointer' : undefined}
            >
              {/* 터치 영역 */}
              <rect
                x={x - cellStep / 2}
                y={y - cellStep / 2}
                width={cellStep}
                height={cellStep}
                fill="transparent"
              />

              {/* 선택 가능한 다음 후보 교차점 */}
              {isCandidate && !isDraft && (
                <g>
                  <circle
                    cx={x}
                    cy={y}
                    r={11.5}
                    fill={accentHex}
                    fillOpacity={0.22}
                    stroke={accentHex}
                    strokeWidth={1.8}
                    strokeDasharray="3 2"
                  />
                  <circle cx={x} cy={y} r={3.6} fill={accentHex} />
                </g>
              )}

              {/* 착수된 입체 바둑돌 */}
              {stone && (
                <g>
                  <circle
                    cx={x + 1.4}
                    cy={y + 2}
                    r={13}
                    fill="#000000"
                    fillOpacity={0.55}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={12.8}
                    fill={
                      stone === 'p1'
                        ? 'url(#pg-stone-p1)'
                        : 'url(#pg-stone-p2)'
                    }
                    stroke={
                      isWinning
                        ? '#FFF8E1'
                        : isLastPlaced
                          ? '#F6EEDC'
                          : stone === 'p1'
                            ? '#FFF0C8'
                            : '#CFE6FF'
                    }
                    strokeWidth={isWinning ? 2.8 : isLastPlaced ? 2.2 : 0.9}
                  />
                  {isLastPlaced && !isWinning && (
                    <circle
                      cx={x}
                      cy={y}
                      r={4}
                      fill="#0B0D14"
                      fillOpacity={0.78}
                    />
                  )}
                  {isWinning && (
                    <circle
                      cx={x}
                      cy={y}
                      r={15.6}
                      fill="none"
                      stroke={winBeamColor}
                      strokeWidth={2}
                      strokeOpacity={0.95}
                    />
                  )}
                </g>
              )}

              {/* 1단계 지정 중인 임시 배지 */}
              {isDraft && !stone && (
                <g>
                  <circle
                    cx={x}
                    cy={y}
                    r={12.5}
                    fill={accentHex}
                    stroke="#0B0D14"
                    strokeWidth={2}
                  />
                  <text
                    x={x}
                    y={y + 4.5}
                    textAnchor="middle"
                    fill="#0B0D14"
                    fontSize={12.5}
                    fontWeight="bold"
                    fontFamily='"Bodoni Moda", Georgia, serif'
                  >
                    {draftDisplayLabels.get(key)}
                  </text>
                </g>
              )}

              {/* 확정된 A / B / C 구역 표식 */}
              {isConfirmed && !isDraft && (
                <g>
                  {!stone ? (
                    <>
                      <rect
                        x={x - 11.5}
                        y={y - 11.5}
                        width={23}
                        height={23}
                        rx={3}
                        fill="#0B0D14"
                        stroke="#EAC46D"
                        strokeWidth={1.8}
                      />
                      <text
                        x={x}
                        y={y + 4.5}
                        textAnchor="middle"
                        fill="#EAC46D"
                        fontSize={12.5}
                        fontWeight="bold"
                        fontFamily='"Bodoni Moda", Georgia, serif'
                      >
                        {SLOT_LABELS[confirmedIdx]}
                      </text>
                    </>
                  ) : (
                    <text
                      x={x}
                      y={y + 4.2}
                      textAnchor="middle"
                      fill="#0B0D14"
                      fontSize={11.5}
                      fontWeight="bold"
                      fontFamily='"Bodoni Moda", Georgia, serif'
                    >
                      {SLOT_LABELS[confirmedIdx]}
                    </text>
                  )}
                </g>
              )}
            </g>
          );
        })
      )}
    </svg>
  );

  if (!zoomable) {
    return (
      <div
        className={`hdp-goldline shadow-[0_18px_42px_rgba(0,0,0,0.72)] ${
          compact ? 'mx-auto w-full max-w-[460px]' : 'mx-auto w-full max-w-[680px]'
        }`}
      >
        <div
          className="relative overflow-hidden bg-[#0B0D14]"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)' }}
        >
          {svgBoard}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`hdp-goldline shadow-[0_18px_42px_rgba(0,0,0,0.72)] ${
        compact ? 'mx-auto w-full max-w-[480px]' : 'mx-auto w-full max-w-[580px]'
      }`}
    >
      <div
        className="relative bg-[#0B0D14]"
        style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)' }}
      >
        <TransformWrapper
          initialScale={1}
          minScale={1}
          maxScale={3.2}
          centerOnInit
          doubleClick={{ mode: 'zoomIn', step: 0.6 }}
          wheel={{ step: 0.15 }}
          panning={{ velocityDisabled: true }}
          onTransform={(_ref, state) => {
            setScale(state.scale);
          }}
          onPanning={() => {
            draggedRef.current = true;
          }}
          onPanningStop={() => {
            window.setTimeout(() => {
              draggedRef.current = false;
            }, 80);
          }}
        >
          {({ zoomIn, zoomOut, resetTransform }) => (
            <>
              {/* 상단 확대·축소 도구 모음 */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#283044] bg-[#0E111A]/95 px-3 py-2 font-sans text-xs">
                <span className="tabular-nums text-[#9CA3AF]">
                  <span className="font-display font-bold text-[#F6EEDC]">
                    {size}×{size}
                  </span>{' '}
                  손가락 확대 ·{' '}
                  <strong className="font-display text-sm text-[#EAC46D]">
                    {scale.toFixed(1)}배
                  </strong>
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => zoomOut(0.45)}
                    aria-label="바둑판 축소"
                    className="inline-flex h-9 w-9 items-center justify-center border border-[#2C344A] bg-[#10131D] text-[#CBD2E1] transition-colors hover:border-[#EAC46D] hover:text-[#EAC46D]"
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                    }}
                  >
                    <ZoomOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => zoomIn(0.45)}
                    aria-label="바둑판 확대"
                    className="inline-flex h-9 w-9 items-center justify-center border border-[#2C344A] bg-[#10131D] text-[#CBD2E1] transition-colors hover:border-[#EAC46D] hover:text-[#EAC46D]"
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                    }}
                  >
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="pg-zoom-reset-btn"
                    onClick={() => {
                      resetTransform();
                      setScale(1);
                    }}
                    className="inline-flex h-9 items-center gap-1 border border-[#D4A84B]/65 bg-[#10131D] px-2.5 font-sans text-xs font-bold text-[#EAC46D] transition-colors hover:border-[#EAC46D] hover:bg-[#191E2D] whitespace-nowrap"
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>원래 크기로</span>
                  </button>
                </div>
              </div>

              <div className="relative aspect-square w-full overflow-hidden">
                <TransformComponent
                  wrapperStyle={{ width: '100%', height: '100%' }}
                  contentStyle={{ width: '100%', height: '100%' }}
                >
                  {svgBoard}
                </TransformComponent>
              </div>
            </>
          )}
        </TransformWrapper>
      </div>
    </div>
  );
}