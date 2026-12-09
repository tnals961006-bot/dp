import { EyeOff, Trophy, Volume2 } from 'lucide-react';
import type { GameModuleProps } from './types';
import { GameEmblem } from '../components/common/GameEmblem';

export function GamePlaceholder({
  game,
  players,
  sound,
  onGameEnd,
  onRequestCurtain,
}: GameModuleProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center py-6">
      <div className="w-full border border-[#2A2F3D] bg-[#161922] p-6 sm:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-20 w-20 items-center justify-center border border-[#2A2F3D] bg-[#0B0D12]">
            <GameEmblem gameId={game.id} className="h-12 w-12" />
          </div>

          <p className="mt-5 font-display text-xs tracking-[0.24em] text-[#D4AF37]">
            MODULE {String(game.order).padStart(2, '0')} · {game.englishTitle}
          </p>

          <h2 className="mt-2 text-2xl font-bold text-[#F3F4F6] sm:text-3xl">
            {game.title}
          </h2>

          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#B4BCCF]">
            {game.tagline}
          </p>

          <p className="mt-4 text-xs font-medium text-[#8B93A7]">
            게임 모듈 구현 준비 중 · 아래 도구로 공통 프레임워크 동작을 바로 테스트할 수 있습니다
          </p>
        </div>

        {/* Interactive Framework Sandbox Controls */}
        <div className="mt-8 border-t border-[#2A2F3D] pt-6">
          <p className="text-xs font-semibold text-[#8B93A7]">
            공통 프레임워크 테스트
          </p>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                sound.playCurtain();
                onRequestCurtain(
                  'player1',
                  `${game.title} — ${players.player1.name}의 비공개 패 확인`
                );
              }}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 border border-[#2A2F3D] bg-[#0B0D12] px-4 py-2.5 text-sm font-medium text-[#F3F4F6] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <EyeOff className="h-4 w-4 shrink-0 text-[#D4AF37]" aria-hidden="true" />
              <span className="truncate">{players.player1.name} 가림막 테스트</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playCurtain();
                onRequestCurtain(
                  'player2',
                  `${game.title} — ${players.player2.name}의 비공개 패 확인`
                );
              }}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 border border-[#2A2F3D] bg-[#0B0D12] px-4 py-2.5 text-sm font-medium text-[#F3F4F6] transition-colors hover:border-[#38BDF8] hover:text-[#38BDF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <EyeOff className="h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden="true" />
              <span className="truncate">{players.player2.name} 가림막 테스트</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onGameEnd({
                  winnerId: 'player1',
                  loserId: 'player2',
                  reason: '테스트 승리 판정',
                });
              }}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#D4AF37] px-4 py-2.5 text-sm font-bold text-[#0B0D12] transition-colors hover:bg-[#E5C158] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{players.player1.name} 승리 테스트</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onGameEnd({
                  winnerId: 'player2',
                  loserId: 'player1',
                  reason: '테스트 승리 판정',
                });
              }}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#38BDF8] px-4 py-2.5 text-sm font-bold text-[#0B0D12] transition-colors hover:bg-[#60CEF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{players.player2.name} 승리 테스트</span>
            </button>
          </div>

          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={() => sound.playTimer()}
              className="inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium text-[#8B93A7] transition-colors hover:text-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>타이머 효과음 미리듣기</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
