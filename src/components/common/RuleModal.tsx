import { useEffect } from 'react';
import { X, BookOpen, Trophy } from 'lucide-react';
import type { GameDefinition } from '../../games/types';

interface RuleModalProps {
  open: boolean;
  game: GameDefinition | null;
  onClose: () => void;
}

export function RuleModal({ open, game, onClose }: RuleModalProps) {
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

  if (!open || !game) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rule-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-xl flex-col border border-[#2A2F3D] bg-[#161922]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#2A2F3D] px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#D4AF37]">
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-display tracking-[0.18em]">GAME RULES</span>
              <span aria-hidden="true">·</span>
              <span>{game.category}</span>
            </div>
            <h2
              id="rule-modal-title"
              className="mt-1.5 text-xl font-bold text-[#F3F4F6] sm:text-2xl"
            >
              {game.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="규칙 창 닫기"
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#2A2F3D] bg-[#0B0D12] text-[#B4BCCF] transition-colors hover:border-[#D4AF37] hover:text-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-[#CBD2E1]">
          <p className="text-base text-[#F3F4F6]">{game.rules.summary}</p>

          <div className="border-t border-[#2A2F3D] pt-4">
            <h3 className="text-xs font-semibold tracking-wide text-[#8B93A7]">
              게임 준비
            </h3>
            <p className="mt-1.5">{game.rules.setup}</p>
          </div>

          {game.rules.sections.map((section, idx) => (
            <div key={section.heading} className="border-t border-[#2A2F3D] pt-4">
              <h3 className="text-sm font-semibold text-[#F3F4F6]">
                {String(idx + 1).padStart(2, '0')}. {section.heading}
              </h3>
              <ul className="mt-2 space-y-1.5 pl-4 text-[#B4BCCF]">
                {section.items.map((item) => (
                  <li key={item} className="list-disc">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="border border-[#2ECC71]/35 bg-[#0B0D12] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#2ECC71]">
              <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>승리 조건</span>
            </div>
            <p className="mt-1.5 text-sm text-[#F3F4F6]">{game.rules.winCondition}</p>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#2A2F3D] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] bg-[#D4AF37] px-6 py-2.5 text-sm font-bold text-[#0B0D12] transition-colors hover:bg-[#E5C158] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] whitespace-nowrap"
          >
            규칙 확인 완료
          </button>
        </div>
      </div>
    </div>
  );
}
