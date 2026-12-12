import { useState } from 'react';
import { QUICK_RULES } from '../../games/quickRules';
import type { GameId } from '../../games/types';

export function QuickPlay({ id }: { id: GameId }) {
  const rule = QUICK_RULES[id];
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <section className="space-y-3 break-keep">
      <h3 className="text-lg font-bold text-[#efd397]">{rule.first}</h3>
      <p>{rule.play}</p>
      <div className="border border-[#e9c575]/40 bg-[#101523] p-4">
        <strong className="text-xs text-[#efd397]">실전 연습 · 한 수 고르기</strong>
        <p className="mt-2 text-base font-semibold text-white">{rule.question}</p>
        <div className="my-3 grid grid-cols-2 gap-2">
          {rule.options.map((option,i) => (
            <button type="button" key={option} aria-pressed={picked===i} onClick={() => setPicked(i)}
              className="min-h-12 border border-white/25 px-2 font-bold aria-pressed:border-[#ecd092] aria-pressed:bg-[#eed091] aria-pressed:text-[#15110a]">
              {option}
            </button>
          ))}
        </div>
        <div role="status">{picked !== null && <>
          <strong className="text-[#f8d98d]">{picked === rule.answer ? '정답!' : '이때는 ' + rule.options[rule.answer] + '!'}</strong>
          <p>{rule.why}</p>
        </>}</div>
      </div>
    </section>
  );
}
