import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Send,
  Tv,
} from 'lucide-react';
import type { SoundEffects } from '../../games/types';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import { CountUpNumber } from '../../components/common/CountUpNumber';
import { HoldToConfirmButton } from '../../components/common/HoldToConfirmButton';
import { vibrateTurnArrival } from '../../utils/haptics';
import { GobanBoard } from './GobanBoard';
import {
  SLOT_LABELS,
  formatCoordLabel,
  getSecondCellCandidates,
  getThirdCellCandidates,
  sameCoord,
  sortThreeCells,
  validateBid,
} from './engine';
import type {
  PGBidTuple,
  PGCoord,
  PGPlayer,
  PGPrivateState,
  PGPublicState,
} from './types';

interface PointGomokuControllerViewProps {
  role: PGPlayer;
  playerName: string;
  publicState: PGPublicState;
  privateState: PGPrivateState;
  sound: SoundEffects;
  onConfirmCells: (cells: PGCoord[]) => void;
  onSubmitBid: (bids: PGBidTuple) => void;
  /** 한 기기 모드에서 바둑판 화면으로 돌아가기 위한 선택 콜백 */
  onCancelLocal?: () => void;
}

const BASE_URL = import.meta.env.BASE_URL;

export function PointGomokuControllerView({
  role,
  playerName,
  publicState,
  privateState,
  sound,
  onConfirmCells,
  onSubmitBid,
  onCancelLocal,
}: PointGomokuControllerViewProps) {
  const isP1 = role === 'p1';
  const accent = isP1 ? '#D4A84B' : '#5DA2E8';
  const textHex = isP1 ? '#EAC46D' : '#93B5D6';
  const symbol = isP1 ? '●' : '◆';
  const beamVariant = isP1 ? 'gold' : 'steel';
  const pieceFile = isP1 ? 'piece-gold-3d.webp' : 'piece-blue-3d.webp';

  const minBid = publicState.options.minBid;
  const available = privateState.availablePoints;

  // 1단계 선공 3칸 지정 상태
  const [draftCells, setDraftCells] = useState<PGCoord[]>([]);
  const [selectHint, setSelectHint] = useState<string | null>(null);

  // 2단계 비밀 입찰 배분 상태
  const [bids, setBids] = useState<PGBidTuple>([minBid, minBid, minBid]);

  const prevCanActRef = useRef<boolean>(false);
  useEffect(() => {
    if (privateState.canAct && !prevCanActRef.current) {
      vibrateTurnArrival();
    }
    prevCanActRef.current = privateState.canAct;
  }, [privateState.canAct, publicState.turnNumber, publicState.phase]);

  useEffect(() => {
    setDraftCells([]);
    setSelectHint(null);
    setBids([minBid, minBid, minBid]);
  }, [publicState.turnNumber, publicState.phase, minBid, role]);

  const candidateCells: PGCoord[] = (() => {
    if (publicState.phase !== 'select-cells' || !privateState.canAct) return [];
    if (draftCells.length === 1) {
      return getSecondCellCandidates(
        publicState.board,
        publicState.options.boardSize,
        draftCells[0]
      );
    }
    if (draftCells.length === 2) {
      return getThirdCellCandidates(
        publicState.board,
        publicState.options.boardSize,
        draftCells[0],
        draftCells[1]
      );
    }
    return [];
  })();

  const handleBoardTap = (coord: PGCoord) => {
    if (publicState.phase !== 'select-cells' || !privateState.canAct) return;

    const existingIdx = draftCells.findIndex((c) => sameCoord(c, coord));
    if (existingIdx !== -1) {
      sound.click();
      setDraftCells(draftCells.slice(0, existingIdx));
      setSelectHint(null);
      return;
    }

    if (draftCells.length === 0) {
      const nextSeconds = getSecondCellCandidates(
        publicState.board,
        publicState.options.boardSize,
        coord
      );
      if (nextSeconds.length === 0) {
        setSelectHint(
          '이 칸에서는 연속 3칸을 만들 수 없습니다. 다른 빈 칸을 선택하세요.'
        );
        return;
      }
      sound.click();
      setDraftCells([coord]);
      setSelectHint('인접한 8방향 강조 칸 중 두 번째 칸을 선택하세요.');
      return;
    }

    if (draftCells.length === 1) {
      const validSeconds = getSecondCellCandidates(
        publicState.board,
        publicState.options.boardSize,
        draftCells[0]
      );
      if (!validSeconds.some((c) => sameCoord(c, coord))) {
        setSelectHint('강조된 인접 칸만 선택할 수 있습니다.');
        return;
      }
      sound.click();
      setDraftCells([draftCells[0], coord]);
      setSelectHint('직선의 양 끝 후보 중 세 번째 칸을 선택하세요.');
      return;
    }

    if (draftCells.length === 2) {
      const validThirds = getThirdCellCandidates(
        publicState.board,
        publicState.options.boardSize,
        draftCells[0],
        draftCells[1]
      );
      if (!validThirds.some((c) => sameCoord(c, coord))) {
        setSelectHint('강조된 직선 양 끝 후보를 선택하세요.');
        return;
      }
      sound.playPiece();
      setDraftCells(sortThreeCells([draftCells[0], draftCells[1], coord]));
      setSelectHint(
        'A · B · C 3칸이 완성되었습니다. 하단 버튼을 길게 눌러 확정하세요.'
      );
    }
  };

  // 1단계: 선공 연속 3칸 지정
  if (publicState.phase === 'select-cells') {
    if (!privateState.canAct) {
      return (
        <div
          className="flex flex-1 flex-col items-center justify-center gap-3 border border-[#2C344A] bg-[#10131D] p-6 pb-24 text-center sm:pb-6"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)' }}
        >
          <Tv className="h-8 w-8 text-[#EAC46D]" aria-hidden="true" />
          <p className="font-sans text-xs font-semibold text-[#EAC46D]">
            {publicState.turnNumber}턴 · 1단계 3칸 지정
          </p>
          <h3 className="font-kr-display text-xl font-bold text-[#F6EEDC]">
            공용 화면을 확인하세요
          </h3>
          <p className="font-sans text-xs leading-relaxed text-[#CBD2E1] break-keep">
            {privateState.prompt}
          </p>
          <p className="mt-2 font-sans text-sm tabular-nums text-[#9CA3AF]">
            내 보유 포인트{' '}
            <strong className="font-display text-lg" style={{ color: textHex }}>
              <CountUpNumber
                value={available}
                suffix="P"
                className="font-display"
              />
            </strong>
          </p>
        </div>
      );
    }

    return (
      <div className="flex flex-1 flex-col pb-24 sm:pb-4">
        <BorderBeamCard
          active
          variant={beamVariant}
          className="flex flex-1 flex-col"
          innerClassName="flex flex-1 flex-col justify-between gap-3 p-4"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <img
                  src={`${BASE_URL}${pieceFile}`}
                  alt=""
                  aria-hidden="true"
                  className="h-6 w-6 shrink-0 object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div>
                  <p
                    className="font-sans text-xs font-semibold"
                    style={{ color: textHex }}
                  >
                    {symbol} {publicState.turnNumber}턴 · 선공 3칸 지정
                  </p>
                  <h3 className="font-kr-display text-base font-bold text-[#F6EEDC]">
                    연속된 빈 칸 3개를 선택하세요
                  </h3>
                </div>
              </div>
              <span
                className="border bg-[#0B0D14] px-3 py-1 font-display text-base font-bold tabular-nums"
                style={{
                  borderColor: accent,
                  color: textHex,
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)',
                }}
              >
                <CountUpNumber
                  value={available}
                  suffix="P"
                  className="font-display"
                />
              </span>
            </div>

            <GobanBoard
              board={publicState.board}
              size={publicState.options.boardSize}
              draftCells={draftCells}
              candidateCells={candidateCells}
              lastPlacedCells={publicState.lastPlacedCells}
              activeColor={role}
              onCellClick={handleBoardTap}
              zoomable
              compact
            />

            {selectHint && (
              <p
                className="border border-[#283044] bg-[#0B0D14] px-3 py-2 font-sans text-xs text-[#CBD2E1] break-keep"
                style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.1)' }}
              >
                {selectHint}
              </p>
            )}
          </div>

          {/* 하단 조작 버튼 */}
          <div className="mt-2 flex items-stretch gap-2 pt-2">
            <button
              type="button"
              disabled={draftCells.length === 0}
              onClick={() => {
                sound.click();
                setDraftCells([]);
                setSelectHint(null);
              }}
              className="inline-flex min-h-[56px] items-center justify-center gap-1.5 border border-[#2C344A] bg-[#0B0D14] px-3.5 font-sans text-xs font-semibold text-[#CBD2E1] transition-colors hover:border-[#EAC46D] hover:text-[#F6EEDC] disabled:opacity-40 whitespace-nowrap"
              style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)' }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>초기화</span>
            </button>

            <div className="flex-1">
              <HoldToConfirmButton
                variant={beamVariant}
                disabled={draftCells.length !== 3}
                className="min-h-[56px]"
                onConfirm={() => {
                  if (draftCells.length === 3) {
                    sound.playPiece();
                    onConfirmCells(sortThreeCells(draftCells));
                  }
                }}
              >
                <span>3칸 확정 ({draftCells.length}/3)</span>
              </HoldToConfirmButton>
            </div>
          </div>
        </BorderBeamCard>
      </div>
    );
  }

  // 2단계: 비밀 입찰 배분
  if (publicState.phase === 'bidding' && publicState.selectedCells) {
    // 입찰 확정 완료 후 잠금 상태 (초록색 배제 -> 참가자 색 금색/파란색 적용)
    if (privateState.mySubmittedBid !== null || !privateState.canAct) {
      const locked = privateState.mySubmittedBid ?? [0, 0, 0];
      return (
        <div className="flex flex-1 flex-col pb-24 sm:pb-4">
          <BorderBeamCard
            active
            variant={beamVariant}
            className="flex flex-1 flex-col"
            innerClassName="flex flex-1 flex-col justify-between gap-4 p-5"
          >
            <div>
              <div
                className="flex items-center gap-2 font-sans text-xs font-bold"
                style={{ color: textHex }}
              >
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>입찰 확정 완료 · 수정 잠금</span>
              </div>
              <h3 className="font-kr-display mt-2 text-2xl font-bold text-[#F6EEDC]">
                공용 화면을 확인하세요
              </h3>
              <p className="mt-1 font-sans text-xs leading-relaxed text-[#CBD2E1] break-keep">
                <span
                  className="font-kr-display font-bold"
                  style={{ color: textHex }}
                >
                  {symbol} {playerName}
                </span>
                의 비밀 입찰이 잠겼습니다. 상대방이 입찰을 마치면 공용 화면에서
                카운트다운 후 동시에 공개됩니다.
              </p>

              <div className="mt-5 grid grid-cols-3 gap-2.5">
                {publicState.selectedCells.map((coord, idx) => (
                  <div
                    key={SLOT_LABELS[idx]}
                    className="border border-[#2C344A] bg-[#0B0D14] p-3 text-center"
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.14)',
                    }}
                  >
                    <p className="font-display text-xs font-bold text-[#EAC46D]">
                      {SLOT_LABELS[idx]} (
                      {formatCoordLabel(coord, publicState.options.boardSize)})
                    </p>
                    <p
                      className="mt-1.5 font-display text-2xl font-bold tabular-nums"
                      style={{ color: textHex }}
                    >
                      {locked[idx]}P
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="flex min-h-[56px] items-center justify-center gap-2 border border-dashed bg-[#0B0D14] px-4 py-3 font-sans text-sm font-bold"
              style={{
                borderColor: accent,
                color: textHex,
                boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
              }}
            >
              <Tv className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>입찰 잠금 완료 · 공용 화면 대기 중</span>
            </div>
          </BorderBeamCard>
        </div>
      );
    }

    const totalBid = bids[0] + bids[1] + bids[2];
    const remainingToAllocate = available - totalBid;
    const validation = validateBid(bids, available, minBid);

    const adjustSlot = (idx: 0 | 1 | 2, delta: number) => {
      sound.click();
      setBids((prev) => {
        const next: PGBidTuple = [...prev] as PGBidTuple;
        const proposed = Math.max(minBid, prev[idx] + delta);
        next[idx] = proposed;
        return next;
      });
    };

    const setSlotExact = (idx: 0 | 1 | 2, value: number) => {
      sound.click();
      setBids((prev) => {
        const next: PGBidTuple = [...prev] as PGBidTuple;
        next[idx] = Math.max(0, Math.floor(value));
        return next;
      });
    };

    return (
      <div className="flex flex-1 flex-col pb-24 sm:pb-4">
        <BorderBeamCard
          active
          variant={beamVariant}
          className="flex flex-1 flex-col"
          innerClassName="flex flex-1 flex-col justify-between gap-4 p-4 sm:p-5"
        >
          <div data-testid="pg-bid-controller" className="space-y-4">
            {/* 상단 보유 포인트 및 배분 합계 헤더 */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#283044] pb-3.5">
              <div>
                <p
                  className="font-sans text-xs font-semibold"
                  style={{ color: textHex }}
                >
                  {symbol} {publicState.turnNumber}턴 · 비밀 입찰 ({playerName})
                </p>
                <h3 className="font-kr-display mt-0.5 text-lg font-bold text-[#F6EEDC]">
                  A · B · C 세 칸에 포인트를 분배하세요
                </h3>
              </div>
              <div className="text-right font-sans">
                <p className="text-[11px] tabular-nums text-[#9CA3AF]">
                  보유{' '}
                  <span className="font-display font-bold text-[#F6EEDC]">
                    {available}P
                  </span>{' '}
                  · 칸당 최소{' '}
                  <span className="font-display font-bold text-[#F6EEDC]">
                    {minBid}P
                  </span>
                </p>
                <p
                  className="font-display text-base font-bold tabular-nums"
                  style={{
                    color: remainingToAllocate < 0 ? '#D13838' : textHex,
                  }}
                >
                  합계 {totalBid}P / {available}P
                </p>
              </div>
            </div>

            {/* 바둑판 위치 미리보기 */}
            <div className="mx-auto max-w-[300px]">
              <GobanBoard
                board={publicState.board}
                size={publicState.options.boardSize}
                confirmedCells={publicState.selectedCells}
                lastPlacedCells={publicState.lastPlacedCells}
                activeColor={publicState.firstPlayer}
                compact
              />
            </div>

            {/* A / B / C 구역별 입찰 조절기 */}
            <div className="space-y-2.5">
              {([0, 1, 2] as const).map((idx) => {
                const coord = publicState.selectedCells![idx];
                const slotLabel = SLOT_LABELS[idx];
                const val = bids[idx];
                const maxAllowedForSlot = available - (totalBid - val);

                return (
                  <div
                    key={slotLabel}
                    className="flex flex-wrap items-center justify-between gap-2 border border-[#2C344A] bg-[#0B0D14] px-3.5 py-3"
                    style={{
                      boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.14)',
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-flex h-9 w-9 items-center justify-center border border-[#EAC46D] bg-[#10131D] font-display text-sm font-bold text-[#EAC46D]"
                        style={{
                          boxShadow:
                            'inset 0 1px 0 rgba(255, 240, 200, 0.2)',
                        }}
                      >
                        {slotLabel}
                      </span>
                      <div>
                        <p className="font-display text-sm font-bold text-[#F6EEDC]">
                          {formatCoordLabel(
                            coord,
                            publicState.options.boardSize
                          )}
                        </p>
                        <p className="font-sans text-[11px] text-[#9CA3AF]">
                          {publicState.secondPlayer === role
                            ? '동률 시 내 돌 착수'
                            : '동률 시 상대 돌 착수'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`pg-bid-dec-${slotLabel}`}
                        disabled={val <= minBid}
                        onClick={() => adjustSlot(idx, -1)}
                        aria-label={`${slotLabel} 구역 1포인트 감소`}
                        className="flex h-11 w-11 items-center justify-center border border-[#2C344A] bg-[#10131D] text-[#F6EEDC] transition-colors hover:border-[#EAC46D] disabled:opacity-35"
                        style={{
                          boxShadow:
                            'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                        }}
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <span
                        data-testid={`pg-bid-val-${slotLabel}`}
                        className="min-w-[46px] text-center font-display text-2xl font-bold tabular-nums"
                        style={{ color: textHex }}
                      >
                        {val}
                      </span>

                      <button
                        type="button"
                        data-testid={`pg-bid-inc-${slotLabel}`}
                        disabled={remainingToAllocate <= 0}
                        onClick={() => adjustSlot(idx, 1)}
                        aria-label={`${slotLabel} 구역 1포인트 증가`}
                        className="flex h-11 w-11 items-center justify-center border border-[#2C344A] bg-[#10131D] text-[#F6EEDC] transition-colors hover:border-[#EAC46D] disabled:opacity-35"
                        style={{
                          boxShadow:
                            'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                        }}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setSlotExact(idx, Math.max(minBid, maxAllowedForSlot))
                        }
                        disabled={remainingToAllocate <= 0}
                        className="ml-1 h-11 border border-[#D4A84B]/55 bg-[#10131D] px-2.5 font-sans text-xs font-bold text-[#EAC46D] transition-colors hover:border-[#EAC46D] disabled:opacity-35 whitespace-nowrap"
                        style={{
                          boxShadow:
                            'inset 0 1px 0 rgba(255, 240, 200, 0.14)',
                        }}
                      >
                        최대
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {!validation.valid && (
              <div
                role="alert"
                className="flex items-center gap-2 border border-[#D13838] bg-[#D13838]/15 px-3 py-2 font-sans text-xs font-semibold text-[#FCA5A5]"
              >
                <AlertTriangle
                  className="h-4 w-4 shrink-0 text-[#D13838]"
                  aria-hidden="true"
                />
                <span>{validation.reason}</span>
              </div>
            )}
          </div>

          {/* 하단 입찰 확정 버튼 */}
          <div className="flex items-stretch gap-2 pt-2">
            {onCancelLocal && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onCancelLocal();
                }}
                className="min-h-[56px] border border-[#2C344A] bg-[#0B0D14] px-4 font-sans text-xs font-semibold text-[#CBD2E1] hover:border-[#EAC46D] hover:text-[#F6EEDC] whitespace-nowrap"
                style={{
                  boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                }}
              >
                돌아가기
              </button>
            )}
            <div className="flex-1" data-testid="pg-confirm-bid-btn">
              <HoldToConfirmButton
                variant={beamVariant}
                disabled={!validation.valid}
                className="min-h-[56px]"
                onConfirm={() => {
                  if (validation.valid) {
                    sound.playPiece();
                    onSubmitBid(validation.bids);
                  }
                }}
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>입찰 확정 ({totalBid}P 사용)</span>
              </HoldToConfirmButton>
            </div>
          </div>
        </BorderBeamCard>
      </div>
    );
  }

  // 코인토스 / 공개 / 종료 대기 화면
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-3 border border-[#2C344A] bg-[#10131D] p-6 pb-24 text-center sm:pb-6"
      style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)' }}
    >
      <Tv className="h-8 w-8 text-[#EAC46D]" aria-hidden="true" />
      <p
        className="font-sans text-xs font-semibold"
        style={{ color: textHex }}
      >
        {symbol} {publicState.turnNumber}턴 · {playerName}
      </p>
      <p className="font-kr-display text-xl font-bold text-[#F6EEDC]">
        공용 화면을 확인하세요
      </p>
      <p className="font-sans text-xs text-[#CBD2E1]">{privateState.prompt}</p>
      <p className="mt-1 font-sans text-sm tabular-nums text-[#9CA3AF]">
        현재 보유 포인트{' '}
        <strong className="font-display text-lg" style={{ color: textHex }}>
          <CountUpNumber
            value={available}
            suffix="P"
            className="font-display"
          />
        </strong>
      </p>
    </div>
  );
}