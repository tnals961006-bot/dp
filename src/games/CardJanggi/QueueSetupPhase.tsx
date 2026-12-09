import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Dice5,
  EyeOff,
  RotateCcw,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { BorderBeamCard } from '../../components/common/BorderBeamCard';
import { HoldToConfirmButton } from '../../components/common/HoldToConfirmButton';
import type { PlayerProfile, SoundEffects } from '../types';
import {
  ALL_ANIMAL_CARD_IDS,
  ANIMAL_CARDS,
  generateRandomQueue,
} from './logic';
import type { AnimalCardId, MatchMode } from './types';
import { AnimalCardTile, MovementDiagram } from './AnimalCardView';

interface MatchOptionsScreenProps {
  players: { player1: PlayerProfile; player2: PlayerProfile };
  mode: MatchMode;
  sound: SoundEffects;
  onSelectMode: (mode: MatchMode) => void;
  onStartMatch: () => void;
}

export function MatchOptionsScreen({
  players,
  mode,
  sound,
  onSelectMode,
  onStartMatch,
}: MatchOptionsScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center py-3">
      <BorderBeamCard active variant="gold" className="w-full" innerClassName="p-5 sm:p-8">
        <p className="font-display text-xs tracking-[0.24em] text-[#D4A84B]">
          CARD JANGGI · ASYMMETRIC TACTICS
        </p>
        <h2 className="mt-2 text-2xl font-bold text-[#F3F4F6]">
          카드 장기 경기 설정
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#B4BCCF]">
          5종의 동물 행마 카드를 비밀 순서대로 예약해 두고, 상대의 큰 말(王)을
          포획하거나 상대 본진(王)에 먼저 입성하면 승리합니다.
        </p>

        {/* Match Mode Selection */}
        <div
          role="radiogroup"
          aria-label="경기 방식 선택"
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'bo3'}
            onClick={() => {
              sound.playClick();
              onSelectMode('bo3');
            }}
            className={`flex items-start gap-3 border p-4 text-left transition-colors ${
              mode === 'bo3'
                ? 'border-[#D4AF37] bg-[#0B0D12]'
                : 'border-[#2A2F3D] bg-[#0B0D12]/50 hover:border-[#424B63]'
            }`}
          >
            <Trophy
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                mode === 'bo3' ? 'text-[#D4AF37]' : 'text-[#6B7280]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#F3F4F6]">
                  3판 2선승
                </span>
                <span className="text-[11px] font-semibold text-[#D4AF37]">
                  원작 공식
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#8B93A7]">
                라운드마다 선공이 교대(1R P1 · 2R P2 · 3R P1)되며 먼저 2승을
                달성하면 최종 승리합니다.
              </p>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={mode === 'single'}
            onClick={() => {
              sound.playClick();
              onSelectMode('single');
            }}
            className={`flex items-start gap-3 border p-4 text-left transition-colors ${
              mode === 'single'
                ? 'border-[#D4AF37] bg-[#0B0D12]'
                : 'border-[#2A2F3D] bg-[#0B0D12]/50 hover:border-[#424B63]'
            }`}
          >
            <Swords
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                mode === 'single' ? 'text-[#D4AF37]' : 'text-[#6B7280]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="text-sm font-bold text-[#F3F4F6]">
                단판 승부
              </span>
              <p className="mt-1 text-xs leading-relaxed text-[#8B93A7]">
                1라운드 단판으로 빠르게 승부를 가립니다. ({players.player1.name}{' '}
                선공 5장 · {players.player2.name} 후공 4장)
              </p>
            </div>
          </button>
        </div>

        {/* 5 Animal Cards Compact Preview */}
        <div className="mt-5 border-t border-[#2A2F3D] pt-4">
          <p className="text-xs font-semibold text-[#8B93A7]">
            행마 카드 5종 (절대 좌표 기준)
          </p>
          <div className="mt-2.5 grid grid-cols-5 gap-2">
            {ALL_ANIMAL_CARD_IDS.map((cid) => (
              <div
                key={cid}
                className="flex flex-col items-center gap-1.5 border border-[#2A2F3D] bg-[#0B0D12] px-1.5 py-2 text-center"
              >
                <MovementDiagram cardId={cid} accentHex="#D4AF37" size="sm" />
                <span className="text-[11px] font-bold text-[#F3F4F6]">
                  {ANIMAL_CARDS[cid].name}
                </span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onStartMatch();
          }}
          className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-[#D4A84B] px-6 py-3 text-base font-bold text-[#0B0D14] transition-colors hover:bg-[#E5C158] whitespace-nowrap"
        >
          <span>1라운드 시작 — P1 ● {players.player1.name} 카드 비밀 배치</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </BorderBeamCard>
    </div>
  );
}

interface QueueSetupScreenProps {
  player: PlayerProfile;
  requiredCount: 4 | 5;
  isRefill: boolean;
  roundNumber: number;
  sound: SoundEffects;
  onConfirmQueue: (queue: AnimalCardId[]) => void;
}

export function QueueSetupScreen({
  player,
  requiredCount,
  isRefill,
  roundNumber,
  sound,
  onConfirmQueue,
}: QueueSetupScreenProps) {
  const [selectedQueue, setSelectedQueue] = useState<AnimalCardId[]>([]);

  const isP1 = player.id === 'player1';
  const accentHex = isP1 ? '#D4A84B' : '#93B5D6';
  const playerSymbol = isP1 ? 'P1 ●' : 'P2 ◆';
  const isComplete = selectedQueue.length === requiredCount;

  const handleToggleCard = (cardId: AnimalCardId) => {
    const existingIdx = selectedQueue.indexOf(cardId);
    if (existingIdx !== -1) {
      sound.playClick();
      setSelectedQueue((prev) => prev.filter((id) => id !== cardId));
      return;
    }
    if (selectedQueue.length >= requiredCount) return;
    sound.playClick();
    setSelectedQueue((prev) => [...prev, cardId]);
  };

  const handleRemoveSlot = (slotIdx: number) => {
    if (slotIdx >= selectedQueue.length) return;
    sound.playClick();
    setSelectedQueue((prev) => prev.filter((_, i) => i !== slotIdx));
  };

  const handleRandom = () => {
    sound.playClick();
    setSelectedQueue(generateRandomQueue(requiredCount));
  };

  const handleClear = () => {
    sound.playClick();
    setSelectedQueue([]);
  };

  const handleConfirm = () => {
    if (!isComplete) return;
    sound.playPiece();
    onConfirmQueue(selectedQueue);
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between gap-4">
      <BorderBeamCard
        active
        variant={isP1 ? 'gold' : 'steel'}
        innerClassName="p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#8B93A7]">
              <EyeOff
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: accentHex }}
                aria-hidden="true"
              />
              <span className="font-mono font-semibold" style={{ color: accentHex }}>
                {isRefill
                  ? `ROUND ${roundNumber} · 5장 재배치`
                  : requiredCount === 5
                    ? `ROUND ${roundNumber} · 선공 5장 배치`
                    : `ROUND ${roundNumber} · 후공 4장 선택 배치`}
              </span>
              <span aria-hidden="true">·</span>
              <span>상대방은 화면을 보지 마세요</span>
            </div>

            <h2 className="mt-1 text-lg font-bold text-[#F3F4F6] sm:text-2xl">
              <span style={{ color: accentHex }}>
                {playerSymbol} {player.name}
              </span>{' '}
              행마 카드 {requiredCount}장 순서 예약
            </h2>

            <p className="mt-0.5 text-xs leading-relaxed text-[#8B93A7]">
              {requiredCount === 4
                ? '후공 첫 세팅 규칙: 5장 중 원하는 4장만 골라 차례대로 터치하세요. (1장은 첫 사이클에서 제외)'
                : '아래 동물 카드를 터치하면 1번부터 순서대로 예약됩니다. 예약된 슬롯을 다시 누르면 취소됩니다.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRandom}
              className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#2A2F3D] bg-[#0B0D12] px-3 py-1.5 text-xs font-semibold text-[#F3F4F6] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] whitespace-nowrap"
            >
              <Dice5 className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" aria-hidden="true" />
              <span>랜덤 배치</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={selectedQueue.length === 0}
              className="inline-flex min-h-[38px] items-center gap-1 border border-[#2A2F3D] bg-[#0B0D12] px-3 py-1.5 text-xs font-semibold text-[#8B93A7] transition-colors hover:text-[#F3F4F6] disabled:opacity-40 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>비우기</span>
            </button>
          </div>
        </div>

        {/* Ordered Queue Slots (1번 -> 2번 -> ... -> N번) */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs text-[#8B93A7]">
            <span>발동 순서 (1번 카드가 가장 먼저 공개됩니다)</span>
            <span className="font-mono font-bold tabular-nums" style={{ color: accentHex }}>
              {selectedQueue.length} / {requiredCount}
            </span>
          </div>

          <div
            className={`grid gap-2 ${
              requiredCount === 5 ? 'grid-cols-5' : 'grid-cols-4'
            }`}
          >
            {Array.from({ length: requiredCount }).map((_, idx) => {
              const cardId = selectedQueue[idx] ?? null;
              const isNextSlot = idx === selectedQueue.length;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!cardId}
                  onClick={() => handleRemoveSlot(idx)}
                  aria-label={
                    cardId
                      ? `${idx + 1}번 슬롯 ${ANIMAL_CARDS[cardId].name}, 눌러서 취소`
                      : `${idx + 1}번 빈 슬롯`
                  }
                  data-queue-slot={idx + 1}
                  className={`relative flex min-h-[96px] flex-col items-center justify-center gap-1 border px-1.5 pb-2 pt-5 transition-colors ${
                    cardId
                      ? 'cursor-pointer bg-[#0B0D12] hover:border-[#EF4444]'
                      : isNextSlot
                        ? 'border-dashed bg-[#0B0D12]/80'
                        : 'border-dashed border-[#2A2F3D] bg-[#0B0D12]/40'
                  }`}
                  style={{
                    borderColor: cardId
                      ? accentHex
                      : isNextSlot
                        ? accentHex
                        : undefined,
                  }}
                >
                  <span
                    className="absolute left-1.5 top-1 font-mono text-[10px] font-bold"
                    style={{ color: cardId || isNextSlot ? accentHex : '#6B7280' }}
                  >
                    {idx + 1}번
                  </span>
                  {cardId ? (
                    <>
                      <X
                        className="absolute right-1 top-1 h-3 w-3 text-[#6B7280]"
                        aria-hidden="true"
                      />
                      <MovementDiagram
                        cardId={cardId}
                        accentHex={accentHex}
                        size="xs"
                      />
                      <span className="text-[11px] font-bold text-[#F3F4F6]">
                        {ANIMAL_CARDS[cardId].name}
                      </span>
                    </>
                  ) : (
                    <span className="text-[11px] text-[#6B7280]">
                      {isNextSlot ? '선택 대기' : '빈 칸'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5 Animal Cards Palette */}
        <div className="mt-5 border-t border-[#2A2F3D] pt-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {ALL_ANIMAL_CARD_IDS.map((cardId) => {
              const idx = selectedQueue.indexOf(cardId);
              const orderNumber = idx === -1 ? null : idx + 1;
              const isFullAndUnpicked =
                orderNumber === null && selectedQueue.length >= requiredCount;

              return (
                <AnimalCardTile
                  key={cardId}
                  cardId={cardId}
                  accentHex={accentHex}
                  orderNumber={orderNumber}
                  disabled={isFullAndUnpicked}
                  onClick={() => handleToggleCard(cardId)}
                />
              );
            })}
          </div>
        </div>

        {/* Confirm CTA */}
        <div className="mt-5">
          <HoldToConfirmButton
            variant={isP1 ? 'gold' : 'steel'}
            disabled={!isComplete}
            onConfirm={handleConfirm}
            hint={isComplete ? '꾹 눌러 확정' : undefined}
            className="min-h-[56px] w-full"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isComplete
                ? `${playerSymbol} ${player.name} ${requiredCount}장 비밀 배치 확정`
                : `${requiredCount - selectedQueue.length}장 더 선택하세요`}
            </span>
          </HoldToConfirmButton>
        </div>
      </BorderBeamCard>
    </div>
  );
}
