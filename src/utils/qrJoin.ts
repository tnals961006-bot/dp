import { isValidRoomCode } from '../multiplayer/protocol';
import type { PlayerRole } from '../multiplayer/types';

export interface ParsedRoomJoinQuery {
  roomCode: string;
  role: PlayerRole;
}

/**
 * Builds the StandbyME QR code URL for direct P1/P2 phone auto-join:
 * `${origin}${pathname}?room=${roomCode}&role=${role}`
 */
export function buildRoomJoinUrl(
  origin: string,
  pathname: string,
  roomCode: string,
  role: PlayerRole
): string {
  const cleanCode = roomCode.trim();
  const basePath = pathname || '/';
  return `${origin}${basePath}?room=${encodeURIComponent(cleanCode)}&role=${role}`;
}

/**
 * Parses `?room=XXXX&role=p1|p2` from URL search string.
 * Returns null if room code is not a valid 4-digit code or role is invalid.
 */
export function parseRoomJoinQuery(search: string): ParsedRoomJoinQuery | null {
  if (!search || !search.includes('room=')) return null;
  const params = new URLSearchParams(search);
  const rawRoom = params.get('room')?.trim() ?? '';
  const rawRole = params.get('role')?.trim().toLowerCase() ?? '';

  if (!isValidRoomCode(rawRoom)) return null;
  if (rawRole !== 'p1' && rawRole !== 'p2') return null;

  return {
    roomCode: rawRoom,
    role: rawRole,
  };
}
