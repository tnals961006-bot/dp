import { isValidRoomCode } from '../multiplayer/protocol';
import type { PlayerRole } from '../multiplayer/types';

export interface ParsedRoomJoinQuery {
  roomCode: string;
  /** 이전 버전 TV에서 만든 QR에만 있는 자리 힌트. */
  role?: PlayerRole;
}

/** TV는 두 사람이 함께 찍는 방 링크 하나를 계속 표시한다. */
export function buildRoomJoinUrl(
  origin: string,
  pathname: string,
  roomCode: string,
  role?: PlayerRole
): string {
  const cleanCode = roomCode.trim();
  const basePath = pathname || '/';
  const url = `${origin}${basePath}?room=${encodeURIComponent(cleanCode)}`;
  return role ? `${url}&role=${role}` : url;
}

/** 예전 QR도 계속 받되, 잘못된 자리 지정은 자동 입장으로 해석하지 않는다. */
export function parseRoomJoinQuery(search: string): ParsedRoomJoinQuery | null {
  if (!search || !search.includes('room=')) return null;
  const params = new URLSearchParams(search);
  const rawRoom = params.get('room')?.trim() ?? '';
  const rawRole = params.get('role')?.trim().toLowerCase() ?? '';

  if (!isValidRoomCode(rawRoom)) return null;
  if (!params.has('role')) return { roomCode: rawRoom };
  if (rawRole !== 'p1' && rawRole !== 'p2') return null;

  return {
    roomCode: rawRoom,
    role: rawRole,
  };
}
