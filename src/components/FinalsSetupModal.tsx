import { useEffect, useState } from 'react';
import { X, Trophy, Check, ArrowRight } from 'lucide-react';
import { GAMES_REGISTRY, getGameById } from '../games/registry';
import type { GameId, SoundEffects } from '../games/types';
import {
  TOURNAMENT_BONUS_PIECES,
  TOURNAMENT_GAME_COUNT,
  toggleTournamentSelection,
} from '../utils/tournament';
import { GameEmblem } from './common/GameEmblem';
import { PieceBadge } from './common/PieceBadge';

interface FinalsSetupModalProps {
  open: boolean;
  sound: SoundEffects;
  onClose: () => void;
  onStartTournament: (selectedGames: GameId[]) => void;
}

export function FinalsSetupModal({
  open,
  sound,
  onClose,
  onStartTournament,
}: FinalsSetupModalProps) {
  const [selectedGames, setSelectedGames] = useState<GameId[]>([
    'gradation',
    'hit-stay',
    'formula-light',
  ]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const isReady = selectedGames.length === TOURNAMENT_GAME_COUNT;

  const handleToggle = (gameId: GameId) => {
    sound.playClick();
    setSelectedGames((prev) => toggleTournamentSelection(prev, gameId));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="finals-modal-title"
      data-testid="finals-setup-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col border border-[#2A2F3D] bg-[#161922]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#2A2F3D] px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#D4AF37]">
              <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-display tracking-[0.2em]">FINALS · BEST OF 3</span>
            </div>
            <h2
              id="finals-modal-title"
              className="mt-1.5 text-xl font-bold text-[#F3F4F6] sm:text-2xl"
            >
              결승전 3판 2선승 모드
            </h2>
            <p className="mt-1 text-sm text-[#8B93A7]">
              6개 게임 중 원하는 3개를 순서대로 선택하세요. 먼저 2승을 거둔 최종 우승자에게 보너스 피스가 지급됩니다.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="결승전 설정 닫기"
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#2A2F3D] bg-[#0B0D12] text-[#B4BCCF] transition-colors hover:border-[#D4AF37] hover:text-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Selected Order Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((slotIdx) => {
              const gameId = selectedGames[slotIdx];
              const game = gameId ? getGameById(gameId) : null;
              return (
                <div
                  key={slotIdx}
                  className={`border px-3 py-2.5 text-left ${
                    game
                      ? 'border-[#D4AF37]/60 bg-[#0B0D12]'
                      : 'border-dashed border-[#2A2F3D] bg-[#0B0D12]/60'
                  }`}
                >
                  <div className="font-mono text-[11px] font-semibold text-[#D4AF37]">
                    {slotIdx + 1}차전
                  </div>
                  <div className="mt-0.5 truncate text-sm font-semibold text-[#F3F4F6]">
                    {game ? game.title : '미선택'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 6-Game Picker */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {GAMES_REGISTRY.map((game) => {
              const orderIdx = selectedGames.indexOf(game.id);
              const isSelected = orderIdx !== -1;
              const isDisabled = !isSelected && selectedGames.length >= TOURNAMENT_GAME_COUNT;

              return (
                <button
                  key={game.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleToggle(game.id)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[68px] items-center justify-between gap-3 border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                    isSelected
                      ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                      : isDisabled
                        ? 'border-[#2A2F3D]/60 bg-[#0B0D12]/40 opacity-50'
                        : 'border-[#2A2F3D] bg-[#0B0D12] hover:border-[#4A5268]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <GameEmblem gameId={game.id} className="h-11 w-11 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#F3F4F6]">
                        {game.title}
                      </div>
                      <div className="text-xs text-[#8B93A7]">
                        {game.category} · {game.duration}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isSelected ? (
                      <span className="inline-flex h-7 w-7 items-center justify-center bg-[#D4AF37] font-mono text-xs font-bold text-[#0B0D12]">
                        {orderIdx + 1}
                      </span>
                    ) : (
                      <span className="inline-flex h-7 w-7 items-center justify-center border border-[#2A2F3D] text-[#6B7280]">
                        <Check className="h-3.5 w-3.5 opacity-30" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bonus Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 border border-[#2A2F3D] bg-[#0B0D12] px-4 py-3">
            <div className="text-xs text-[#B4BCCF]">
              매 라운드 승리 시 +1 피스, 최종 2선승 달성 시 우승 보너스 지급
            </div>
            <PieceBadge
              count={TOURNAMENT_BONUS_PIECES}
              variant="emerald"
              size="sm"
              showSign
              label={`최종 우승 보너스 +${TOURNAMENT_BONUS_PIECES} 피스`}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-2.5 border-t border-[#2A2F3D] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono text-xs tabular-nums text-[#8B93A7]">
            선택 완료: {selectedGames.length} / {TOURNAMENT_GAME_COUNT}
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setSelectedGames([]);
              }}
              disabled={selectedGames.length === 0}
              className="min-h-[44px] border border-[#2A2F3D] bg-[#0B0D12] px-4 py-2 text-xs font-medium text-[#B4BCCF] transition-colors hover:border-[#4A5268] hover:text-[#F3F4F6] disabled:opacity-40 whitespace-nowrap"
            >
              선택 비우기
            </button>

            <button
              type="button"
              disabled={!isReady}
              onClick={() => {
                sound.playClick();
                onStartTournament(selectedGames);
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#D4AF37] px-6 py-2 text-sm font-bold text-[#0B0D12] transition-colors hover:bg-[#E5C158] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] whitespace-nowrap"
            >
              <span>결승전 시작</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
