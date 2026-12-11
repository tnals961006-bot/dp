import type { PlayerRole } from './types';
import type { SeriesHostState, SeriesPublicView } from './seriesEngine';

const PREFIX = 'hdp_final_v1_';
type Names = Record<PlayerRole, string>;
type Profiles = SeriesHostState['profiles'];
type Entry = { names: Names; winner: PlayerRole; profiles?: Profiles };

// 인증 UID와 무관한 폰 브라우저별 전적 키. 공개 화면이나 상대 폰으로 보내지 않는다.
export function seasonProfile(): string | undefined {
  try {
    const key = 'hdp_player_profile_v1';
    const id = localStorage.getItem(key) || crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch { return undefined; }
}

export function finalEarnings(s: SeriesPublicView, role: PlayerRole) {
  return s.wins[role] + (s.seriesWinner === role ? s.bonus ?? 0 : 0);
}

// 같은 결과를 새로고침하거나 화면이 다시 그려져도 한 번만 축하한다.
export function celebrateOnce(id: string, play: () => void) {
  try {
    const key = 'hdp_last_celebration';
    if (sessionStorage.getItem(key) === id) return;
    sessionStorage.setItem(key, id);
  } catch { /* 저장소 사용이 제한되어도 경기를 계속한다. */ }
  play();
}

/** 한 결승전에 키 하나. 새로고침, 중복 렌더링, 좌석 교체 시에도 같은 우승은 한 번만 센다. */
export function recordFinal(store: Storage, s: SeriesPublicView, names: Names, profiles?: Profiles) {
  if (!s.seriesWinner) return null;
  const key = PREFIX + s.id;
  if (store.getItem(key) === null) {
    store.setItem(key, JSON.stringify({
      names, profiles, winner: s.seriesWinner, finishedAt: s.finishedAt,
      sets: s.lineup.filter(slot => slot.winner).map(({ gameId, winner }) => ({ gameId, winner })),
      earned: { p1: finalEarnings(s, 'p1'), p2: finalEarnings(s, 'p2') },
    }));
  }
  const tally = { p1: 0, p2: 0 };
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k?.startsWith(PREFIX)) continue;
    try {
      const entry = JSON.parse(store.getItem(k)!) as Entry;
      const { winner } = entry;
      if (winner !== 'p1' && winner !== 'p2') continue;
      // 예전 저장분에만 닉네임을 사용한다. 새 기록은 동명이인이거나 자리가 바뀌어도 구분한다.
      const keyed = profiles?.p1 && profiles.p2 && entry.profiles?.p1 && entry.profiles.p2;
      const pair = keyed ? entry.profiles! : entry.names;
      const current = keyed ? profiles! : names;
      if (current.p1 === pair.p1 && current.p2 === pair.p2) tally[winner]++;
      else if (current.p1 === pair.p2 && current.p2 === pair.p1) tally[winner === 'p1' ? 'p2' : 'p1']++;
    } catch { /* 손상된 기록은 건너뛴다. */ }
  }
  return tally;
}
