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
  /** Optional cancel callback in 1-device local mode to return to board without submitting */
  onCancelLocal?: () => void;
}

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
  const accent = isP1 ? '#D4A84B' : '#6B8CAE';
  const textHex = isP1 ? '#D4A84B' : '#93B5D6';
  const symbol = isP1 ? 'P1 ●' : 'P2 ◆';
  const beamVariant = isP1 ? 'gold' : 'steel';

  const minBid = publicState.options.minBid;
  const available = privateState.availablePoints;

  // Step A draft 3-cell selection (used on firstPlayer's phone in 3-device mode)
  const [draftCells, setDraftCells] = useState<PGCoord[]>([]);
  const [selectHint, setSelectHint] = useState<string | null>(null);

  // Step B bid inputs
  const [bids, setBids] = useState<PGBidTuple>([minBid, minBid, minBid]);

  // Vibrate when player's active turn arrives
  const prevCanActRef = useRef<boolean>(false);
  useEffect(() => {
    if (privateState.canAct && !prevCanActRef.current) {
      vibrateTurnArrival();
    }
    prevCanActRef.current = privateState.canAct;
  }, [privateState.canAct, publicState.turnNumber, publicState.phase]);

  // Reset draft & bids whenever turn or phase changes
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
        setSelectHint('이 칸에서는 연속 3칸을 만들 수 없습니다. 다른 칸을 선택하세요.');
        return;
      }
      sound.click();
      setDraftCells([coord]);
      setSelectHint('인접 8방향 하이라이트 칸 중 두 번째 칸을 선택하세요.');
      return;
    }

    if (draftCells.length === 1) {
      const validSeconds = getSecondCellCandidates(
        publicState.board,
        publicState.options.boardSize,
        draftCells[0]
      );
      if (!validSeconds.some((c) => sameCoord(c, coord))) {
        setSelectHint('하이라이트된 인접 칸만 선택할 수 있습니다.');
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
        setSelectHint('하이라이트된 직선 양 끝 후보를 선택하세요.');
        return;
      }
      sound.playPiece();
      setDraftCells(sortThreeCells([draftCells[0], draftCells[1], coord]));
      setSelectHint('A · B · C 3칸이 완성되었습니다. 하단 버튼을 길게 눌러 확정하세요.');
    }
  };

  // STEP A: Phone 3-cell selector for First Player
  if (publicState.phase === 'select-cells') {
    if (!privateState.canAct) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 border border-[#283044] bg-[#141824] p-6 text-center">
          <Tv className="h-8 w-8 text-[#D4A84B]" aria-hidden="true" />
          <p className="font-mono text-xs font-bold text-[#D4A84B]">
            TURN {publicState.turnNumber} · STEP A
          </p>
          <h3 className="text-xl font-bold text-[#F3F4F6]">
            스탠바이미를 보세요 👀
          </h3>
          <p className="text-xs leading-relaxed text-[#B4BCCF] break-keep">
            {privateState.prompt}
          </p>
          <p className="mt-2 font-mono text-sm tabular-nums text-[#8B93A7]">
            내 보유 포인트:{' '}
            <strong style={{ color: textHex }}>
              <CountUpNumber value={available} suffix="P" />
            </strong>
          </p>
        </div>
      );
    }

    return (
      <BorderBeamCard
        active
        variant={beamVariant}
        className="flex flex-1 flex-col"
        innerClassName="flex flex-1 flex-col justify-between gap-3 p-4"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p
                className="font-mono text-xs font-bold"
                style={{ color: textHex }}
              >
                {symbol} · TURN {publicState.turnNumber} 선공 3칸 지정
              </p>
              <h3 className="text-base font-bold text-[#F3F4F6]">
                연속된 빈 칸 3개를 선택하세요
              </h3>
            </div>
            <span
              className="border px-2.5 py-1 font-mono text-sm font-bold tabular-nums"
              style={{ borderColor: accent, color: textHex }}
            >
              <CountUpNumber value={available} suffix="P" />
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
            <p className="border border-[#283044] bg-[#0B0D14] px-3 py-2 text-xs text-[#B4BCCF] break-keep">
              {selectHint}
            </p>
          )}
        </div>

        {/* Thumb-friendly Bottom Action Area (>= 56px) */}
        <div className="mt-2 flex items-stretch gap-2 pt-2">
          <button
            type="button"
            disabled={draftCells.length === 0}
            onClick={() => {
              sound.click();
              setDraftCells([]);
              setSelectHint(null);
            }}
            className="inline-flex min-h-[56px] items-center justify-center gap-1 border border-[#283044] bg-[#0B0D14] px-3.5 text-xs font-semibold text-[#B4BCCF] disabled:opacity-40 whitespace-nowrap"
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
    );
  }

  // STEP B: Secret Bid Allocator (with live dual validation & post-confirm lock)
  if (publicState.phase === 'bidding' && publicState.selectedCells) {
    // Locked state after confirming bid
    if (privateState.mySubmittedBid !== null || !privateState.canAct) {
      const locked = privateState.mySubmittedBid ?? [0, 0, 0];
      return (
        <BorderBeamCard
          active
          variant="emerald"
          className="flex flex-1 flex-col"
          innerClassName="flex flex-1 flex-col justify-between gap-4 p-5"
        >
          <div>
            <div className="flex items-center gap-2 text-[#2ECC71]">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="font-mono text-xs font-bold">
                입찰 확정 완료 · 수정 잠금
              </span>
            </div>
            <h3 className="mt-2 text-2xl font-bold text-[#F3F4F6]">
              스탠바이미를 보세요 👀
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#B4BCCF] break-keep">
              {symbol} {playerName}님의 비밀 입찰이 잠겼습니다. 상대방이 입찰을
              완료하면 공용 화면에서 3·2·1 카운트다운 후 동시에 공개됩니다.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {publicState.selectedCells.map((coord, idx) => (
                <div
                  key={SLOT_LABELS[idx]}
                  className="border border-[#283044] bg-[#0B0D14] p-3 text-center"
                >
                  <p className="font-mono text-xs font-bold text-[#D4A84B]">
                    {SLOT_LABELS[idx]} (
                    {formatCoordLabel(coord, publicState.options.boardSize)})
                  </p>
                  <p
                    className="mt-1.5 font-mono text-2xl font-bold tabular-nums"
                    style={{ color: textHex }}
                  >
                    {locked[idx]}P
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex min-h-[56px] items-center justify-center gap-2 border border-dashed border-[#2ECC71]/50 bg-[#0B0D14] px-4 py-3 text-sm font-bold text-[#2ECC71]">
            <Tv className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>잠금 완료 · 스탠바이미를 보세요 👀</span>
          </div>
        </BorderBeamCard>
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
      <BorderBeamCard
        active
        variant={beamVariant}
        className="flex flex-1 flex-col"
        innerClassName="flex flex-1 flex-col justify-between gap-4 p-5"
      >
        <div data-testid="pg-bid-controller" className="space-y-4">
          {/* Header with available points & remaining budget */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#283044] pb-3.5">
            <div>
              <p
                className="font-mono text-xs font-bold"
                style={{ color: textHex }}
              >
                {symbol} · TURN {publicState.turnNumber} 비밀 입찰 ({playerName})
              </p>
              <h3 className="mt-0.5 text-lg font-bold text-[#F3F4F6]">
                A · B · C 세 칸에 포인트를 분배하세요
              </h3>
            </div>
            <div className="text-right font-mono">
              <p className="text-[11px] tabular-nums text-[#8B93A7]">
                보유 {available}P · 최소 {minBid}P/칸
              </p>
              <p
                className={`text-base font-bold tabular-nums ${
                  remainingToAllocate < 0 ? 'text-[#EF4444]' : 'text-[#2ECC71]'
                }`}
              >
                합계 {totalBid}P / {available}P
              </p>
            </div>
          </div>

          {/* Mini board preview */}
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

          {/* A / B / C Bid Adjusters */}
          <div className="space-y-2.5">
            {([0, 1, 2] as const).map((idx) => {
              const coord = publicState.selectedCells![idx];
              const slotLabel = SLOT_LABELS[idx];
              const val = bids[idx];
              const maxAllowedForSlot = available - (totalBid - val);

              return (
                <div
                  key={slotLabel}
                  className="flex flex-wrap items-center justify-between gap-2 border border-[#283044] bg-[#0B0D14] px-3.5 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center border border-[#D4A84B] font-mono text-sm font-bold text-[#D4A84B]">
                      {slotLabel}
                    </span>
                    <div>
                      <p className="font-mono text-xs font-bold text-[#F3F4F6]">
                        {formatCoordLabel(coord, publicState.options.boardSize)}
                      </p>
                      <p className="text-[11px] text-[#8B93A7]">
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
                      className="flex h-11 w-11 items-center justify-center border border-[#283044] bg-[#141824] text-[#F3F4F6] transition-colors hover:border-[#D4A84B] disabled:opacity-35"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <span
                      data-testid={`pg-bid-val-${slotLabel}`}
                      className="min-w-[46px] text-center font-mono text-2xl font-bold tabular-nums"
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
                      className="flex h-11 w-11 items-center justify-center border border-[#283044] bg-[#141824] text-[#F3F4F6] transition-colors hover:border-[#D4A84B] disabled:opacity-35"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setSlotExact(idx, Math.max(minBid, maxAllowedForSlot))
                      }
                      disabled={remainingToAllocate <= 0}
                      className="ml-1 h-11 border border-[#283044] bg-[#141824] px-2.5 font-mono text-xs font-bold text-[#B4BCCF] hover:border-[#D4A84B] hover:text-[#D4A84B] disabled:opacity-35"
                    >
                      MAX
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {!validation.valid && (
            <div
              role="alert"
              className="flex items-center gap-2 border border-[#C0392B] bg-[#C0392B]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5]"
            >
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
              <span>{validation.reason}</span>
            </div>
          )}
        </div>

        {/* Thumb-friendly Bottom HoldToConfirmButton (>= 56px) */}
        <div className="flex items-stretch gap-2 pt-2">
          {onCancelLocal && (
            <button
              type="button"
              onClick={() => {
                sound.click();
                onCancelLocal();
              }}
              className="min-h-[56px] border border-[#283044] bg-[#0B0D14] px-4 text-xs font-semibold text-[#B4BCCF] hover:text-[#F3F4F6] whitespace-nowrap"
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
    );
  }

  // Fallback waiting screen during coin-toss / reveal / finished
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 border border-[#283044] bg-[#141824] p-6 text-center">
      <Tv className="h-8 w-8 text-[#D4A84B]" aria-hidden="true" />
      <p className="font-mono text-xs font-bold" style={{ color: textHex }}>
        {symbol} · TURN {publicState.turnNumber} · {playerName}
      </p>
      <p className="text-xl font-bold text-[#F3F4F6]">스탠바이미를 보세요 👀</p>
      <p className="text-xs text-[#B4BCCF]">{privateState.prompt}</p>
      <p className="mt-1 font-mono text-sm tabular-nums text-[#8B93A7]">
        현재 보유 포인트:{' '}
        <strong style={{ color: textHex }}>
          <CountUpNumber value={available} suffix="P" />
        </strong>
      </p>
    </div>
  );
}
