import {
  get, goOffline, goOnline, onDisconnect, onValue, ref, runTransaction, serverTimestamp, set,
  type Database, type Unsubscribe,
} from 'firebase/database';
import { generateRoomCode, isRoomSlotAvailable, roomPaths } from './protocol';
import { onRoomResume } from './roomResume';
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

/** 자리 정보는 소유자에게만 보인다. 이미 찬 자리는 읽기 자체가 거부될 수도 있다. */
export async function tryClaimSeat(db: Database, code: string, role: PlayerRole, uid: string) {
  const seat = ref(db, roomPaths(code).seatOf(role));
  try {
    const result = await runTransaction(seat, (owner) => {
      if (owner !== null && owner !== uid) return;
      return uid;
    }, { applyLocally: false });
    return result.committed;
  } catch (error) {
    if (permissionDenied(error)) return false;
    throw error;
  }
}

export type PlayerJoinRequest =
  | { role: PlayerRole; name: string }
  | { role: 'auto'; preferred?: PlayerRole; names: Record<PlayerRole, string> };

/** QR만 다른 자리에 재시도한다. 두 폰이 같은 QR을 찍어도 서버가 승인한 자리로 이름까지 확정한다. */
export async function assignSeat(
  request: PlayerJoinRequest,
  tryClaim: (role: PlayerRole) => Promise<boolean>,
) {
  if (request.role !== 'auto') {
    if (await tryClaim(request.role)) return { role: request.role, name: request.name };
    throw new Error('이미 사용 중인 자리이거나 입장이 끝난 방이에요. 기존 자리는 처음 입장한 브라우저에서 열어 주세요.');
  }
  const first = request.preferred ?? 'p1';
  const order: PlayerRole[] = [first, first === 'p1' ? 'p2' : 'p1'];
  for (const role of order) {
    if (await tryClaim(role)) return { role, name: request.names[role] };
  }
  throw new Error('입장할 수 있는 빈자리가 없어요. 재접속하려면 처음 입장한 브라우저에서 열어 주세요.');
}

// 접속 표시는 좌석 소유권과 별개다. 끊어질 때마다 서버에 등록한 작업은 소진된다.
export function watchConnection(
  db: Database, code: string, role: RoomRole, name: string,
  onStatus: (online: boolean) => void, onDenied: (error: unknown) => void,
): Unsubscribe {
  const path = roomPaths(code);
  const presence = ref(db, path.presenceOf(role));
  const record = (connected: boolean) => ({ name, connected, lastSeen: serverTimestamp() });
  let version = 0;
  let connected = false;
  let pending = false;
  let timeout: number | undefined;

  const confirmPresence = async (register: boolean) => {
    if (!connected || pending) return;
    pending = true;
    const request = version;
    try {
      if (register) await onDisconnect(presence).set(record(false));
      if (request !== version) return;
      await set(presence, record(true));
      if (request === version) onStatus(true);
    } catch (error) {
      if (request === version) onDenied(error);
    } finally {
      if (request === version) {
        pending = false;
        window.clearTimeout(timeout);
      }
    }
  };

  const watchOnline = onValue(ref(db, '.info/connected'), (snapshot) => {
    ++version;
    window.clearTimeout(timeout);
    pending = false;
    connected = snapshot.val() === true;
    onStatus(false);
    if (connected) void confirmPresence(true);
  });

  // 새로고침 직전의 이전 소켓이 늦게 종료되어 현재 접속 표시를 덮어쓴 경우에만 복구한다.
  const watchSelf = onValue(presence, (snapshot) => {
    if (snapshot.val()?.connected === false) void confirmPresence(false);
  }, onDenied);

  const unbindResume = onRoomResume(() => {
    if (!connected) {
      goOnline(db);
      return;
    }
    // 정상 연결은 유지한다. 잠들었던 소켓이 여전히 연결로 표시되면 서버의 쓰기 응답을 확인한다.
    void confirmPresence(false);
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => {
      if (!connected || !pending || document.visibilityState !== 'visible' || navigator.onLine === false) return;
      goOffline(db);
      goOnline(db);
    }, 8000);
  });
  const watchClose = onValue(ref(db, path.closed), (snap) => {
    if (snap.val() === true) onDenied(new Error('TV에서 방을 닫았어요. 새 방으로 입장해 주세요.'));
  }, onDenied);
  return () => {
    ++version;
    connected = false;
    window.clearTimeout(timeout);
    unbindResume();
    watchSelf();
    watchOnline();
    watchClose();
    void onDisconnect(presence).cancel().catch(() => {});
  };
}
