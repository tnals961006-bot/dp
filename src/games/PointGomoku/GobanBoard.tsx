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
  /** Draft cells currently being picked in Step A (0..3) */
  draftCells?: PGCoord[];
  /** Highlighted legal next-step candidates in Step A */
  candidateCells?: PGCoord[];
  /** Confirmed A, B, C cells for Step B / C */
  confirmedCells?: PGCoord[] | null;
  /** Newly placed stones from the latest reveal */
  lastPlacedCells?: PGCoord[];
  /** Exact-5 winning coordinates to emphasize */
  winningLine?: PGCoord[];
  /** Optional accent player color for selection highlights */
  activeColor?: PGPlayer;
  /** Interactive click handler (enabled during Step A selection) */
  onCellClick?: (coord: PGCoord) => void;
  /** Enable pinch-zoom & pan via react-zoom-pan-pinch with top-right reset button */
  zoomable?: boolean;
  /** Optional compact styling */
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

  const accentHex = activeColor === 'p1' ? '#D4A84B' : '#6B8CAE';
  const padding = 28;
  const cellStep = 32;
  const gridSpan = (size - 1) * cellStep;
  const viewBoxSize = padding * 2 + gridSpan;

  const coordToSvg = (coord: PGCoord) => ({
    x: padding + coord.c * cellStep,
    y: padding + coord.r * cellStep,
  });

  // Sort draft cells for A/B/C badge preview when 3 are picked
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
        <radialGradient id="pg-board-bg" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="#241E16" />
          <stop offset="100%" stopColor="#14110D" />
        </radialGradient>
        <radialGradient id="pg-stone-p1" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="48%" stopColor="#D4A84B" />
          <stop offset="100%" stopColor="#8A6914" />
        </radialGradient>
        <radialGradient id="pg-stone-p2" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#CFE3F5" />
          <stop offset="50%" stopColor="#6B8CAE" />
          <stop offset="100%" stopColor="#2B445E" />
        </radialGradient>
      </defs>

      {/* Dark walnut-obsidian Goban surface */}
      <rect
        x={0}
        y={0}
        width={viewBoxSize}
        height={viewBoxSize}
        fill="url(#pg-board-bg)"
      />

      {/* Coordinate axis labels */}
      {Array.from({ length: size }, (_, i) => {
        const pos = padding + i * cellStep;
        const colChar = COL_LETTERS[i] ?? String(i + 1);
        const rowNum = String(size - i);
        return (
          <g key={`axis-${i}`} className="pointer-events-none">
            <text
              x={pos}
              y={13}
              textAnchor="middle"
              fill="#78716C"
              fontSize={size === 19 ? 8.5 : 9.5}
              fontFamily="ui-monospace, monospace"
            >
              {colChar}
            </text>
            <text
              x={11}
              y={pos + 3}
              textAnchor="middle"
              fill="#78716C"
              fontSize={size === 19 ? 8.5 : 9.5}
              fontFamily="ui-monospace, monospace"
            >
              {rowNum}
            </text>
          </g>
        );
      })}

      {/* Grid Lines */}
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
              stroke={isEdge ? '#78684E' : '#4C4334'}
              strokeWidth={isEdge ? 1.5 : 1}
            />
            <line
              x1={pos}
              y1={padding}
              x2={pos}
              y2={padding + gridSpan}
              stroke={isEdge ? '#78684E' : '#4C4334'}
              strokeWidth={isEdge ? 1.5 : 1}
            />
          </g>
        );
      })}

      {/* Star Points (화점) */}
      {Array.from(starPointSet).map((key) => {
        const [rStr, cStr] = key.split(',');
        const { x, y } = coordToSvg({ r: Number(rStr), c: Number(cStr) });
        return (
          <circle
            key={`star-${key}`}
            cx={x}
            cy={y}
            r={3.2}
            fill="#9A8868"
          />
        );
      })}

      {/* Highlight connector for A-B-C 3-cell segment */}
      {lineSegment && (
        <line
          x1={lineSegment[0].x}
          y1={lineSegment[0].y}
          x2={lineSegment[1].x}
          y2={lineSegment[1].y}
          stroke={accentHex}
          strokeWidth={4}
          strokeDasharray="6 4"
          strokeOpacity={0.75}
        />
      )}

      {/* Winning exact-5 connecting beam */}
      {winSegment && (
        <line
          x1={winSegment[0].x}
          y1={winSegment[0].y}
          x2={winSegment[1].x}
          y2={winSegment[1].y}
          stroke="#2ECC71"
          strokeWidth={7}
          strokeLinecap="round"
          strokeOpacity={0.8}
        />
      )}

      {/* Intersections, Stones, Candidates & Badges (SVG-internal click coords remain 100% exact at any zoom!) */}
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
              {/* Generous invisible hit area */}
              <rect
                x={x - cellStep / 2}
                y={y - cellStep / 2}
                width={cellStep}
                height={cellStep}
                fill="transparent"
              />

              {/* Candidate highlight ring (Step A 8-dir / collinear endpoints) */}
              {isCandidate && !isDraft && (
                <g>
                  <circle
                    cx={x}
                    cy={y}
                    r={11.5}
                    fill={accentHex}
                    fillOpacity={0.24}
                    stroke={accentHex}
                    strokeWidth={1.8}
                    strokeDasharray="3 2"
                  />
                  <circle cx={x} cy={y} r={3.5} fill={accentHex} />
                </g>
              )}

              {/* Placed Stone */}
              {stone && (
                <g>
                  <circle
                    cx={x + 1.2}
                    cy={y + 1.8}
                    r={13}
                    fill="#000000"
                    fillOpacity={0.45}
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
                        ? '#2ECC71'
                        : isLastPlaced
                          ? '#FFFFFF'
                          : stone === 'p1'
                            ? '#FEF08A'
                            : '#CFE3F5'
                    }
                    strokeWidth={isWinning ? 3 : isLastPlaced ? 2.2 : 0.9}
                  />
                  {isLastPlaced && !isWinning && (
                    <circle
                      cx={x}
                      cy={y}
                      r={4}
                      fill="#0B0D14"
                      fillOpacity={0.75}
                    />
                  )}
                  {isWinning && (
                    <circle
                      cx={x}
                      cy={y}
                      r={15.2}
                      fill="none"
                      stroke="#2ECC71"
                      strokeWidth={1.8}
                      strokeOpacity={0.9}
                    />
                  )}
                </g>
              )}

              {/* Draft 3-cell selection badge */}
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
                    fontSize={12}
                    fontWeight="bold"
                    fontFamily="ui-monospace, monospace"
                  >
                    {draftDisplayLabels.get(key)}
                  </text>
                </g>
              )}

              {/* Confirmed A / B / C zone badge */}
              {isConfirmed && !isDraft && (
                <g>
                  {!stone ? (
                    <>
                      <rect
                        x={x - 11.5}
                        y={y - 11.5}
                        width={23}
                        height={23}
                        rx={4}
                        fill="#0B0D14"
                        stroke="#D4A84B"
                        strokeWidth={2}
                      />
                      <text
                        x={x}
                        y={y + 4.5}
                        textAnchor="middle"
                        fill="#D4A84B"
                        fontSize={12.5}
                        fontWeight="bold"
                        fontFamily="ui-monospace, monospace"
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
                      fontFamily="ui-monospace, monospace"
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
        className={`relative overflow-hidden border border-[#D4A84B]/40 bg-[#15120E] ${
          compact ? 'mx-auto w-full max-w-[460px]' : 'mx-auto w-full max-w-[680px]'
        }`}
      >
        {svgBoard}
      </div>
    );
  }

  return (
    <div
      className={`relative border border-[#D4A84B]/45 bg-[#15120E] ${
        compact ? 'mx-auto w-full max-w-[480px]' : 'mx-auto w-full max-w-[580px]'
      }`}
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
            {/* Top Toolbar + Top-Right [원래 크기로] Reset Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#283044] bg-[#0B0D14]/95 px-3 py-2 text-xs">
              <span className="font-mono text-[11px] tabular-nums text-[#8B93A7]">
                {size}×{size} 핀치 줌 ·{' '}
                <strong className="text-[#D4A84B]">{scale.toFixed(1)}×</strong>
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => zoomOut(0.45)}
                  aria-label="바둑판 축소"
                  className="inline-flex h-8 w-8 items-center justify-center border border-[#283044] bg-[#141824] text-[#B4BCCF] hover:border-[#D4A84B] hover:text-[#D4A84B]"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => zoomIn(0.45)}
                  aria-label="바둑판 확대"
                  className="inline-flex h-8 w-8 items-center justify-center border border-[#283044] bg-[#141824] text-[#B4BCCF] hover:border-[#D4A84B] hover:text-[#D4A84B]"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="pg-zoom-reset-btn"
                  onClick={() => {
                    resetTransform();
                    setScale(1);
                  }}
                  className="inline-flex h-8 items-center gap-1 border border-[#D4A84B]/70 bg-[#141824] px-2.5 text-[11px] font-bold text-[#D4A84B] transition-colors hover:bg-[#D4A84B] hover:text-[#0B0D14] whitespace-nowrap"
                >
                  <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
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
  );
}
