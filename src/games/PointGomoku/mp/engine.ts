import type { MultiplayerGameEngine } from '../../../multiplayer/engine';
import {
  advanceToNextTurn,
  createInitialPointGomokuState,
  project,
  reducer,
  startFirstTurnAfterCoinToss,
} from '../engine';
import type { PGBidTuple, PGCoord, PGHostState } from '../types';

/** 포인트 오목: 원래 있던 호스트 엔진(reducer/project)을 공통 멀티플레이 규약에 연결 */
export type PGMpAction =
  | { type: 'START' }
  | { type: 'CELLS'; cells: PGCoord[] }
  | { type: 'BID'; bids: PGBidTuple }
  | { type: 'NEXT' };

let seq = 0;
const uid = () => `mp-${Date.now()}-${(seq += 1)}`;

export const pointGomokuEngine: MultiplayerGameEngine<PGHostState, PGMpAction> = {
  id: 'point-omok',

  init(_names, rng) {
    return createInitialPointGomokuState({ boardSize: 19, minBid: 0 }, rng);
  },

  apply(s, actor, action) {
    switch (action.type) {
      case 'START':
        if (s.phase !== 'coin-toss') return { error: '이미 시작했습니다.' };
        return { state: startFirstTurnAfterCoinToss(s) };
      case 'NEXT':
        if (s.phase !== 'reveal') return { error: '아직 다음 턴으로 갈 수 없습니다.' };
        return { state: advanceToNextTurn(s) };
      case 'CELLS':
      case 'BID': {
        if (actor === 'display') return { error: '폰에서만 할 수 있습니다.' };
        const res = reducer(s, actor, {
          inputId: uid(),
          type: action.type === 'CELLS' ? 'PG_CONFIRM_CELLS' : 'PG_SUBMIT_BID',
          payload: action.type === 'CELLS' ? { cells: action.cells } : { bids: action.bids },
          round: s.turnNumber,
        });
        if (res.error) return { error: res.error };
        return { state: res.nextState };
      }
      default:
        return { error: '알 수 없는 행동입니다.' };
    }
  },

  publicView(s) {
    return project(s).publicState;
  },

  privateView(s, role) {
    return project(s).private[role];
  },

  outcome(s) {
    if (s.phase === 'finished' && (s.winner === 'p1' || s.winner === 'p2')) {
      return { winner: s.winner, summary: s.winReason ?? `${s.turnNumber}턴 만에 5목 완성` };
    }
    return null;
  },

  banner(s, names) {
    switch (s.phase) {
      case 'coin-toss':
        return `코인 토스! 선공은 ${names[s.firstPlayer]}`;
      case 'select-cells':
        return `${s.turnNumber}턴 · ${names[s.firstPlayer]}이(가) 폰에서 연속 3칸을 고르는 중`;
      case 'bidding':
        return `${s.turnNumber}턴 · 두 사람 모두 폰에서 3칸에 비밀 입찰`;
      case 'reveal':
        return `${s.turnNumber}턴 입찰 공개!`;
      case 'finished':
        return s.winner === 'draw' ? '무승부로 종료' : `${names[s.winner as 'p1' | 'p2']} 5목 완성!`;
    }
  },

  scores(s) {
    return s.points;
  },

  turn(s) {
    if (s.phase === 'select-cells') return s.firstPlayer;
    if (s.phase === 'bidding') return 'both';
    return null;
  },
};
