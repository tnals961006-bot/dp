import { isValidRoomCode, MP_SESSION_STORAGE_KEY } from './protocol';
import type { SavedRoomSession } from './types';
import { parseRoomJoinQuery } from '../utils/qrJoin';

function readSavedSession(): SavedRoomSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MP_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedRoomSession>;
    if (
      typeof parsed.uid === 'string' &&
      typeof parsed.createdAt === 'number' &&
      typeof parsed.roomCode === 'string' &&
      isValidRoomCode(parsed.roomCode) &&
      (parsed.role === 'display' || parsed.role === 'p1' || parsed.role === 'p2')
    ) {
      return {
        uid: parsed.uid,
        createdAt: parsed.createdAt,
        roomCode: parsed.roomCode,
        role: parsed.role,
        playerName: typeof parsed.playerName === 'string' ? parsed.playerName : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

// 같은 방의 링크는 TV도 원래 역할로 복구한다. 다른 방 QR을 찍은 경우에만 새로 입장한다.
export function chooseRoomEntry(saved: SavedRoomSession | null, search: string) {
  const qr = parseRoomJoinQuery(search);
  if (saved && (!qr || saved.roomCode === qr.roomCode)) return { saved, qr: null };
  return { saved: null, qr };
}

export function initialRoomEntry() {
  return chooseRoomEntry(readSavedSession(), typeof window === 'undefined' ? '' : window.location.search);
}

export function roomUrl(href: string, code: string | null) {
  const url = new URL(href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  url.searchParams.delete('role');
  return url.toString();
}

export function writeSavedSession(session: SavedRoomSession | null) {
  if (typeof window === 'undefined') return;
  try {
    if (session) window.localStorage.setItem(MP_SESSION_STORAGE_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(MP_SESSION_STORAGE_KEY);
  } catch {
    // 저장소 접근이 제한된 환경에서도 현재 방은 계속 사용할 수 있다.
  }
  // 공유할 주소에는 방 번호만 남긴다. UID와 역할은 절대 URL에서 신뢰하지 않는다.
  try {
    const href = roomUrl(window.location.href, session?.roomCode ?? null);
    if (href !== window.location.href) window.history.replaceState(window.history.state, '', href);
  } catch {
    // 일부 인앱 브라우저에서는 주소 변경이 제한된다.
  }
}
