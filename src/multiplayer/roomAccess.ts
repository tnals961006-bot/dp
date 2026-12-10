import {
  get, onDisconnect, onValue, ref, runTransaction, serverTimestamp, set,
  type Database, type Unsubscribe,
} from 'firebase/database';
import { generateRoomCode, isRoomSlotAvailable, roomPaths } from './protocol';
import type { PlayerRole, RoomRole } from './types';

export function permissionDenied(error: unknown): boolean {
  const err = error as { code?: string; message?: string };
  return /permission[_ -]?denied/i.test(`${err?.code} ${err?.message}`);
}

// 후보 조회는 불필요한 쓰기를 줄인다. 최종 선점은 서버의 생성 전용 .write 규칙이 판정한다.
// 새 방에는 생성 시각과 호스트 UID만 남기므로 만료된 방의 패·자리·입력이 넘어오지 않는다.
export async function claimRoom(db: Database, uid: string) {
  for (let i = 0; i < 15; i += 1) {
    const code = generateRoomCode();
    const paths = roomPaths(code);
    const prior = (await get(ref(db, paths.createdAt))).val();
    if (!isRoomSlotAvailable(prior)) continue;
    try {
      await set(ref(db, paths.room), { createdAt: serverTimestamp(), seats: { display: uid } });
    } catch (error) {
      if (!permissionDenied(error)) throw error;
      // 동시에 생성한 TV가 이 번호를 먼저 확보했다면 다른 번호로 다시 시도한다.
      const occupied = (await get(ref(db, paths.createdAt))).val();
      if (typeof occupied === 'number' && occupied !== prior) continue;
      throw error;
    }
    const createdAt = (await get(ref(db, paths.createdAt))).val();
    if (typeof createdAt !== 'number') throw new Error('방 생성 시각을 확인하지 못했습니다.');
    return { code, createdAt };
  }
  throw new Error('사용 가능한 방을 찾지 못했습니다. 잠시 후 다시 시도해 주세요.');
}

export async function claimSeat(db: Database, code: string, role: PlayerRole, uid: string) {
  const seat = ref(db, roomPaths(code).seatOf(role));
  const result = await runTransaction(seat, (owner) => {
    if (owner !== null && owner !== uid) return;
    return uid;
  }, { applyLocally: false });
  if (!result.committed) throw new Error('이미 다른 기기가 사용 중인 자리예요.');
}

// 접속 표시는 좌석 소유권과 별개다. 끊어질 때마다 서버에 등록한 작업은 소진된다.
export function watchConnection(
  db: Database, code: string, role: RoomRole, name: string,
  onStatus: (online: boolean) => void, onDenied: (error: unknown) => void,
): Unsubscribe {
  const path = roomPaths(code);
  const presence = ref(db, path.presenceOf(role));
  let version = 0;
  const watchOnline = onValue(ref(db, '.info/connected'), (snapshot) => {
    const request = ++version;
    onStatus(false);
    if (snapshot.val() !== true) return;
    const record = (connected: boolean) => ({ name, connected, lastSeen: serverTimestamp() });
    void (async () => {
      await onDisconnect(presence).set(record(false));
      if (version !== request) return;
      await set(presence, record(true));
      if (version === request) onStatus(true);
    })().catch((error) => {
      if (version === request) onDenied(error);
    });
  });
  const watchClose = onValue(ref(db, path.closed), (snap) => {
    if (snap.val() === true) onDenied(new Error('TV에서 방을 닫았어요. 새 방으로 입장해 주세요.'));
  }, onDenied);
  return () => {
    ++version;
    watchOnline();
    watchClose();
    void onDisconnect(presence).cancel().catch(() => {});
  };
}
