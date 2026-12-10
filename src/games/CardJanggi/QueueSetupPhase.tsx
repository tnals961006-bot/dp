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
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center py-3 pb-24 sm:pb-4">
      <div className="hdp-goldline w-full">
        <div
          className="bg-[#10131D] p-5 sm:p-8"
          style={{
            backgroundImage:
              'radial-gradient(70% 55% at 50% 0%, rgba(212, 168, 75, 0.14), transparent 70%), linear-gradient(180deg, #131723 0%, #0B0D14 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.22)',
          }}
        >
          <p className="font-sans text-xs font-semibold tracking-wider text-[#EAC46D]">
            5종 행마 카드 심리전
          </p>
          <h2 className="font-kr-display mt-2 text-2xl font-bold text-[#F6EEDC] sm:text-3xl">
            카드 장기 경기 설정
          </h2>
          <p className="mt-1.5 font-sans text-sm leading-relaxed text-[#CBD2E1]">
            5종의 동물 행마 카드를 비밀 순서대로 예약해 두고, 상대의 큰
            말(王)을 포획하거나 상대 본진(王)에 먼저 입성하면 승리합니다.
          </p>

          {/* 경기 방식 선택 */}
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
              className={`flex min-h-[56px] items-start gap-3 border p-4 text-left transition-all ${
                mode === 'bo3'
                  ? 'border-[#EAC46D] bg-[#0B0D14]'
                  : 'border-[#2C344A] bg-[#0B0D14]/55 hover:border-[#D4A84B]/55'
              }`}
              style={{
                boxShadow:
                  mode === 'bo3'
                    ? 'inset 0 1px 0 rgba(255, 240, 200, 0.24)'
                    : 'inset 0 1px 0 rgba(255, 240, 200, 0.1)',
              }}
            >
              <Trophy
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  mode === 'bo3' ? 'text-[#EAC46D]' : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-kr-display text-sm font-bold text-[#F6EEDC]">
                    3판 2선승
                  </span>
                  <span className="font-sans text-[11px] font-semibold text-[#EAC46D]">
                    공식 규칙
                  </span>
                </div>
                <p className="mt-1 font-sans text-xs leading-relaxed text-[#9CA3AF]">
                  라운드마다 선공이 교대(1라운드 ● · 2라운드 ◆ · 3라운드 ●)되며
                  먼저 2승을 달성하면 최종 승리합니다.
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
              className={`flex min-h-[56px] items-start gap-3 border p-4 text-left transition-all ${
                mode === 'single'
                  ? 'border-[#EAC46D] bg-[#0B0D14]'
                  : 'border-[#2C344A] bg-[#0B0D14]/55 hover:border-[#D4A84B]/55'
              }`}
              style={{
                boxShadow:
                  mode === 'single'
                    ? 'inset 0 1px 0 rgba(255, 240, 200, 0.24)'
                    : 'inset 0 1px 0 rgba(255, 240, 200, 0.1)',
              }}
            >
              <Swords
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  mode === 'single' ? 'text-[#EAC46D]' : 'text-[#6B7280]'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="font-kr-display text-sm font-bold text-[#F6EEDC]">
                  단판 승부
                </span>
                <p className="mt-1 font-sans text-xs leading-relaxed text-[#9CA3AF]">
                  1라운드 단판으로 빠르게 승부를 가립니다. (
                  <span className="text-[#EAC46D]">
                    ● {players.player1.name}
                  </span>{' '}
                  선공 5장 ·{' '}
                  <span className="text-[#93B5D6]">
                    ◆ {players.player2.name}
                  </span>{' '}
                  후공 4장)
                </p>
              </div>
            </button>
          </div>

          {/* 행마 카드 5종 미리보기 */}
          <div className="mt-5 border-t border-[#283044] pt-4">
            <p className="font-sans text-xs font-semibold text-[#9CA3AF]">
              행마 카드 5종 (절대 좌표 기준)
            </p>
            <div className="mt-2.5 grid grid-cols-5 gap-2">
              {ALL_ANIMAL_CARD_IDS.map((cid) => (
                <div
                  key={cid}
                  className="flex flex-col items-center gap-1.5 border border-[#283044] bg-[#0B0D14] px-1.5 py-2.5 text-center"
                  style={{
                    boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)',
                  }}
                >
                  <MovementDiagram cardId={cid} accentHex="#EAC46D" size="sm" />
                  <span className="font-kr-display text-xs font-bold text-[#F6EEDC]">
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
            className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] px-6 py-3 font-sans text-base font-bold text-[#0B0D14] transition-all hover:brightness-105 whitespace-nowrap"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(255, 248, 225, 0.5), 0 10px 24px -8px rgba(212, 168, 75, 0.45)',
            }}
          >
            <span>1라운드 시작 — ● {players.player1.name} 카드 비밀 배치</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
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
  const accentHex = isP1 ? '#EAC46D' : '#93B5D6';
  const playerSymbol = isP1 ? '●' : '◆';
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
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between gap-4 pb-24 sm:pb-4">
      <BorderBeamCard
        active
        variant={isP1 ? 'gold' : 'steel'}
        innerClassName="p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-sans text-xs text-[#9CA3AF]">
              <EyeOff
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: accentHex }}
                aria-hidden="true"
              />
              <span className="font-semibold" style={{ color: accentHex }}>
                {isRefill
                  ? `${roundNumber}라운드 · 5장 재배치`
                  : requiredCount === 5
                    ? `${roundNumber}라운드 · 선공 5장 배치`
                    : `${roundNumber}라운드 · 후공 4장 선택 배치`}
              </span>
              <span aria-hidden="true">·</span>
              <span>상대방은 화면을 보지 마세요</span>
            </div>

            <h2 className="font-kr-display mt-1.5 text-lg font-bold text-[#F6EEDC] sm:text-2xl">
              <span style={{ color: accentHex }}>
                {playerSymbol} {player.name}
              </span>{' '}
              행마 카드 {requiredCount}장 순서 예약
            </h2>

            <p className="mt-1 font-sans text-xs leading-relaxed text-[#9CA3AF]">
              {requiredCount === 4
                ? '후공 첫 세팅 규칙: 5장 중 원하는 4장만 골라 차례대로 누르세요. (1장은 첫 사이클에서 제외)'
                : '아래 동물 카드를 누르면 1번부터 순서대로 예약됩니다. 예약된 슬롯을 다시 누르면 취소됩니다.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRandom}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#D4A84B]/55 bg-[#0B0D14] px-3.5 py-2 font-sans text-xs font-semibold text-[#EAC46D] transition-colors hover:border-[#EAC46D] hover:bg-[#161B28] whitespace-nowrap"
              style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.16)' }}
            >
              <Dice5
                className="h-4 w-4 shrink-0 text-[#EAC46D]"
                aria-hidden="true"
              />
              <span>랜덤 배치</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={selectedQueue.length === 0}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#2C344A] bg-[#0B0D14] px-3.5 py-2 font-sans text-xs font-semibold text-[#CBD2E1] transition-colors hover:border-[#D4A84B]/55 hover:text-[#F6EEDC] disabled:opacity-40 whitespace-nowrap"
              style={{ boxShadow: 'inset 0 1px 0 rgba(255, 240, 200, 0.12)' }}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>비우기</span>
            </button>
          </div>
        </div>

        {/* 예약 슬롯 (1번 -> 2번 -> ... -> N번) */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between font-sans text-xs text-[#9CA3AF]">
            <span>발동 순서 (1번 카드가 가장 먼저 공개됩니다)</span>
            <span
              className="font-display text-sm font-bold tabular-nums"
              style={{ color: accentHex }}
            >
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
                  className={`relative flex min-h-[100px] flex-col items-center justify-center gap-1 border px-1.5 pb-2 pt-5 transition-colors ${
                    cardId
                      ? 'cursor-pointer bg-[#0B0D14] hover:border-[#D13838]'
                      : isNextSlot
                        ? 'border-dashed bg-[#0B0D14]/80'
                        : 'border-dashed border-[#283044] bg-[#0B0D14]/45'
                  }`}
                  style={{
                    borderColor: cardId
                      ? accentHex
                      : isNextSlot
                        ? accentHex
                        : undefined,
                    boxShadow: cardId
                      ? 'inset 0 1px 0 rgba(255, 240, 200, 0.18)'
                      : undefined,
                  }}
                >
                  <span
                    className="font-display absolute left-1.5 top-1 text-[11px] font-bold tabular-nums"
                    style={{
                      color: cardId || isNextSlot ? accentHex : '#6B7280',
                    }}
                  >
                    {idx + 1}번
                  </span>
                  {cardId ? (
                    <>
                      <X
                        className="absolute right-1 top-1 h-3 w-3 text-[#7B8499]"
                        aria-hidden="true"
                      />
                      <MovementDiagram
                        cardId={cardId}
                        accentHex={accentHex}
                        size="xs"
                      />
                      <span className="font-kr-display text-xs font-bold text-[#F6EEDC]">
                        {ANIMAL_CARDS[cardId].name}
                      </span>
                    </>
                  ) : (
                    <span className="font-sans text-[11px] text-[#6B7280]">
                      {isNextSlot ? '선택 대기' : '빈 칸'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 동물 카드 5종 선택 팔레트 */}
        <div className="mt-5 border-t border-[#283044] pt-4">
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

        {/* 비밀 배치 확정 버튼 */}
        <div className="mt-5">
          <HoldToConfirmButton
            variant={isP1 ? 'gold' : 'steel'}
            disabled={!isComplete}
            onConfirm={handleConfirm}
            hint={isComplete ? '0.6초 길게 눌러 확정' : undefined}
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