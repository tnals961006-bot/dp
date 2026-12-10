import type { PlayerRole } from './types';
import type { SeriesPublicView } from './seriesEngine';

const PREFIX = 'hdp_final_v1_';
type Names = Record<PlayerRole, string>;
type Entry = { names: Names; winner: PlayerRole };

/** 한 결승전에 키 하나. 새로고침, 중복 렌더링, 좌석 교체 시에도 같은 우승은 한 번만 센다. */
export function recordFinal(store: Storage, s: SeriesPublicView, names: Names) {
  if (!s.seriesWinner) return null;
  const key = PREFIX + s.id;
  if (store.getItem(key) === null) {
    store.setItem(key, JSON.stringify({ names, winner: s.seriesWinner }));
  }
  const tally = { p1: 0, p2: 0 };
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k?.startsWith(PREFIX)) continue;
    try {
      const entry = JSON.parse(store.getItem(k)!) as Entry;
      const { winner, names: pair } = entry;
      if (winner !== 'p1' && winner !== 'p2') continue;
      if (names.p1 === pair.p1 && names.p2 === pair.p2) tally[winner]++;
      else if (names.p1 === pair.p2 && names.p2 === pair.p1) tally[winner === 'p1' ? 'p2' : 'p1']++;
    } catch { /* 손상된 기록은 건너뛴다. */ }
  }
  return tally;
}
