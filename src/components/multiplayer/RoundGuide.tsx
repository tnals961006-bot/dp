import type { GameId } from '../../games/types';

const guides: Record<GameId, [string, string]> = {
  gradation: ['7라운드 동안 더 큰 수를 많이 내세요. 동점이면 검정 통 읽기로 결정해요.', '후공이 내기 전에는 통의 색만 보여요.'],
  'hit-stay': ['한계에 가깝게 카드를 모아 5라운드 후 더 많은 칩을 남기세요.', '첫 카드와 HIT 카드는 공개돼요. 폴드로 이기면 내 패 공개 여부를 고를 수 있어요.'],
  'point-omok': ['세 칸에 입찰해 돌을 놓고 정확히 다섯 개를 이으세요. 동률인 칸은 후공이 가져가요.', '두 사람 모두 확정한 뒤 입찰액이 공개돼요.'],
  'formula-light': ['상대의 아홉 칸 수식을 먼저 맞히세요. 선공이 맞히면 후공에게도 한 번의 기회가 있어요.', '추리한 식과 색 힌트가 공개돼요. 정답은 경기가 끝나야 보여요.'],
  'wall-baduk': ['벽으로 두 진영을 분리하고 더 넓은 영토를 차지하세요.', '말의 위치와 세운 벽은 모두 보여요.'],
  'card-janggi': ['상대 왕을 잡거나 내 왕을 상대 왕의 시작 칸까지 옮기세요.', '이번에 쓸 카드만 열리고 예약 순서는 숨겨져요.'],
};

export function RoundGuide({ id }: { id: GameId }) {
  const [goal, visible] = guides[id];
  return (
    <aside aria-label="경기 안내" className="space-y-1.5 border-l-2 border-[#BE914D] bg-[#191713] px-3 py-2 text-sm leading-relaxed break-keep text-[#E9DFCD]">
      <p><b className="mr-2 text-[#F5D386]">승리 조건</b>{goal}</p>
      <p><b className="mr-2 text-[#AFCBE7]">상대에게 보이는 정보</b>{visible}</p>
    </aside>
  );
}
