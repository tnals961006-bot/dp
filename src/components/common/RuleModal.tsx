import { useEffect, useRef } from 'react';
import { QuickPlay } from './QuickPlay';
import { X, BookOpen, Trophy } from 'lucide-react';
import type { GameDefinition } from '../../games/types';

interface RuleModalProps {
  remote?: boolean;
  inFinals?: boolean;
  open: boolean;
  game: GameDefinition | null;
  onClose: () => void;
}

export function RuleModal({ open, game, onClose, remote, inFinals }: RuleModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open, game]);

  if (!open || !game) {
    return null;
  }

  return (
    <dialog ref={ref}
      onCancel={onClose}
      aria-modal="true"
      aria-labelledby="rule-modal-title"
      className="m-auto w-[94vw] max-w-xl bg-transparent text-[#F3F4F6] backdrop:bg-black/85"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-xl flex-col border border-[#2A2F3D] bg-[#161922]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#2A2F3D] px-4 py-4 sm:px-6">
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

        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 text-sm leading-relaxed text-[#CBD2E1]">
          <QuickPlay id={game.id}/>
          {(remote || (inFinals && game.id === 'card-janggi')) ? (
            <p className="text-[#f2d49a]">
              {remote && '자기 폰에서 입력하고 TV에서 함께 결과를 확인하세요. '}
              {game.id === 'card-janggi' && (inFinals ? '결승전에서는 단판으로 진행합니다.' : '먼저 두 판을 이기면 승리합니다.')}
              {game.id === 'formula-light' && '선공이 먼저 풀면 후공에게 마지막 기회가 있습니다.'}
              {game.id === 'point-omok' && '19×19 바둑판에서 0점부터 입찰할 수 있습니다.'}
              {game.id === 'gradation' && '정규전 동점 시 검정 통 결투로 승부를 가립니다.'}
            </p>
          ) : <>
          <p className="text-base text-[#F3F4F6]">{game.rules.summary}</p>

          <div className="border-t border-[#2A2F3D] pt-4">
            <h3 className="text-xs font-semibold tracking-wide text-[#8B93A7]">
              게임 준비
            </h3>
            <p className="mt-1.5">{game.rules.setup}</p>
          </div>

          </>}
          {game.rules.sections.filter(section => !remote || !['추리 보드 & 마지막 동점 기회'].includes(section.heading)).map((section, idx) => (
            <div key={section.heading} className="border-t border-[#2A2F3D] pt-4">
              <h3 className="text-sm font-semibold text-[#F3F4F6]">
                {String(idx + 1).padStart(2, '0')}. {section.heading}
              </h3>
              <ul className="mt-2 space-y-1.5 pl-4 text-[#B4BCCF]">
                {section.items.map((item) => (
                  <li key={item} className="list-disc">
                    {remote ? item.replace('가림막을 통해 ', '각자 폰에서 ').replace('가림막 뒤에서 ', '각자 폰에서 ') : item}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="border border-[#efd397]/35 bg-[#0B0D12] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#efd397]">
              <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>승리 조건</span>
            </div>
            <p className="mt-1.5 text-sm text-[#F3F4F6]">{remote && game.id === 'gradation' ? '7라운드에 더 많이 이긴 쪽이 승리합니다. 동점이면 한 사람이 검정 통 하나를 숨깁니다. 같은 방에서 다음 결투를 할 때는 역할을 바꿉니다. 상대가 맞히면 상대가, 틀리면 숨긴 사람이 이깁니다.' : game.rules.winCondition}</p>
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
    </dialog>
  );
}
