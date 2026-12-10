import { EyeOff, ArrowRight } from 'lucide-react';
import type { PlayerProfile } from '../../games/types';
import { BorderBeamCard } from './BorderBeamCard';

interface PrivacyCurtainProps {
  visible: boolean;
  player: PlayerProfile;
  note?: string;
  onConfirm: () => void;
}

export function PrivacyCurtain({
  visible,
  player,
  note,
  onConfirm,
}: PrivacyCurtainProps) {
  if (!visible) {
    return null;
  }

  const isPlayer1 = player.id === 'player1';
  const accentColor = isPlayer1 ? '#D4A84B' : '#93B5D6';
  const borderColor = isPlayer1 ? '#D4A84B' : '#5DA2E8';
  const roleSymbol = isPlayer1 ? '●' : '◆';
  const buttonClasses = isPlayer1
    ? 'bg-gradient-to-b from-[#EAC46D] to-[#C89B3C] text-[#0B0D14] hover:brightness-105 focus-visible:ring-[#D4A84B]'
    : 'bg-gradient-to-b from-[#93B5D6] to-[#5DA2E8] text-[#0B0D14] hover:brightness-105 focus-visible:ring-[#93B5D6]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-curtain-title"
      data-testid="privacy-curtain"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0D14] px-6 py-10 text-center"
    >
      <BorderBeamCard
        active
        variant={isPlayer1 ? 'gold' : 'steel'}
        className="w-full max-w-md"
        innerClassName="px-7 py-10 sm:px-10 sm:py-12"
      >
        <div
          className="mx-auto mb-6 flex h-16 w-16 items-center justify-center border bg-[#0B0D14]"
          style={{ borderColor }}
        >
          <EyeOff
            className="h-7 w-7"
            style={{ color: accentColor }}
            aria-hidden="true"
          />
        </div>

        <p
          className="font-sans text-xs font-bold"
          style={{ color: accentColor }}
        >
          {roleSymbol} 기기를 넘겨 주세요
        </p>

        <h2
          id="privacy-curtain-title"
          className="font-kr-display mt-4 text-balance text-2xl font-bold leading-snug text-[#F6EEDC] sm:text-3xl"
        >
          <span style={{ color: accentColor }}>{player.name}</span>의 차례입니다.
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-[#B4BCCF] sm:text-base">
          기기를 넘긴 뒤 아래 버튼을 눌러주세요.
        </p>

        {note && (
          <p className="mt-4 border-t border-[#283044] pt-4 text-xs text-[#8B93A7] break-keep">
            {note}
          </p>
        )}

        <button
          type="button"
          onClick={onConfirm}
          className={`mt-8 inline-flex min-h-[52px] w-full items-center justify-center gap-2 px-6 py-3.5 text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141824] ${buttonClasses}`}
        >
          <span>{player.name} 확인 및 화면 열기</span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      </BorderBeamCard>
    </div>
  );
}
