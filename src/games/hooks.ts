import type { GameId } from './types';

/** 게임마다 한 줄로 보여주는 짧은 소개 (로비·TV 게임 고르기 공용) */
export const GAME_HOOKS: Record<GameId, string> = {
  gradation: '색만 보고 숫자를 읽어라',
  'hit-stay': '한계 직전에서 멈춰라',
  'formula-light': '신호등으로 상대 수식을 풀어라',
  'wall-baduk': '벽을 세워 더 넓은 땅을 가둬라',
  'card-janggi': '숨긴 카드 순서로 왕을 노려라',
  'point-omok': '포인트를 걸고 정확히 5목',
};
