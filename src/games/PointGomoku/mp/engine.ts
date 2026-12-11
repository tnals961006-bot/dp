import { pendingTurn, type MultiplayerGameEngine } from '../../../multiplayer/engine';
import {
  advanceToNextTurn,
  createInitialPointGomokuState,
  project,
  reducer,
  startFirstTurnAfterCoinToss,
} from '../engine';
import type { PGBidTuple, PGCoord, PGHostState, PGRevealStep } from '../types';

/** 포인트 오목: 원래 있던 호스트 엔진(reducer/project)을 공통 멀티플레이 규약에 연결 */
type LiveState = PGHostState & {
  presentation?: { step: PGRevealStep; previousBoard: string };
};

export type PGMpAction =
  | { type: 'ADVANCE_REVEAL'; turn: number; step: PGRevealStep }
  | { type: 'START' }
  | { type: 'CELLS'; cells: PGCoord[] }
  | { type: 'BID'; bids: PGBidTuple }
  | { type: 'NEXT' };

let seq = 0;
const uid = () => `mp-${Date.now()}-${(seq += 1)}`;

export const pointGomokuEngine: MultiplayerGameEngine<LiveState, PGMpAction> = {
  id: 'point-omok',

  init(_names, rng) {
    return createInitialPointGomokuState({ boardSize: 19, minBid: 0 }, rng);
  },

  apply(s, actor, action) {
    // TV가 현재 단계의 연출을 마쳐야만 다음 단계로 이동한다. 재접속해도 같은 단계에서 재개한다.
    if (s.presentation) {
      const { step, previousBoard } = s.presentation;
      if (actor !== 'display' || action.type !== 'ADVANCE_REVEAL' ||
          action.turn !== s.turnNumber || action.step !== step) {
        return { error: '입찰 결과를 공개하고 있습니다.' };
      }
      if (step === 'countdown') {
        return { state: { ...s, presentation: { step: 'bids', previousBoard } } };
      }
      if (step === 'bids') {
        return { state: { ...s, presentation: { step: 'stones', previousBoard } } };
      }
      if (step === 'stones' && s.phase === 'finished' && s.winningLine.length) {
        return { state: { ...s, presentation: { step: 'line', previousBoard } } };
      }
      const { presentation, ...settled } = s;
      return { state: settled };
    }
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
        if (action.type === 'BID' && res.nextState.currentReveal) {
          return { state: {
            ...res.nextState,
            presentation: { step: 'countdown', previousBoard: s.board },
          } };
        }
        return { state: res.nextState };
      }
      default:
        return { error: '알 수 없는 행동입니다.' };
    }
  },

  publicView(s) {
    const view = project(s).publicState;
    if (!s.presentation) return view;
    const { step, previousBoard } = s.presentation;
    return {
      ...view,
      phase: 'reveal',
      revealStep: step,
      board: step === 'stones' || step === 'line' ? view.board : previousBoard,
      currentReveal: step === 'countdown' ? null : view.currentReveal,
      lastPlacedCells: step === 'stones' || step === 'line' ? view.lastPlacedCells : [],
      winningLine: step === 'line' ? view.winningLine : [],
      winner: null,
      winReason: null,
    };
  },

  privateView(s, role) {
    return project(s.presentation ? { ...s, phase: 'reveal' } : s).private[role];
  },

  outcome(s) {
    if (s.presentation) return null;
    if (s.phase === 'finished' && (s.winner === 'p1' || s.winner === 'p2')) {
      return { winner: s.winner, summary: s.winReason ?? `${s.turnNumber}턴 만에 5목 완성` };
    }
    return null;
  },

  banner(s, names) {
    if (s.presentation?.step === 'countdown') return '입찰 완료 · 잠시 후 동시에 공개합니다';
    if (s.presentation?.step === 'bids') return '두 사람의 입찰 금액을 공개합니다';
    if (s.presentation?.step === 'stones') return '착수 결과를 확인하세요';
    if (s.presentation?.step === 'line') return '다섯 돌이 이어졌습니다';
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
    if (s.phase === 'bidding') return pendingTurn(s.secretBids.p1 !== null, s.secretBids.p2 !== null);
    return null;
  },
};
