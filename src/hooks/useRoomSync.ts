import { useCallback, useEffect, useRef, useState } from 'react';
import {
  get,
  onDisconnect,
  onValue,
  ref,
  serverTimestamp,
  set,
  update,
  type Database,
  type Unsubscribe,
} from 'firebase/database';
import { getRealtimeDb, isFirebaseConfigured } from '../config/firebase';
import type { GameId } from '../games/types';
import {
  MP_SESSION_STORAGE_KEY,
  applyValidatedInput,
  createInitialHostState,
  createUniqueInputId,
  generateRoomCode,
  isRoomSlotAvailable,
  isValidRoomCode,
  roomPaths,
  validatePlayerInput,
  startEngineGame,
  applyEngineAction,
} from '../multiplayer/protocol';
import type {
  HostAuthoritativeState,
  PlayerInputMessage,
  PlayerRole,
  PrivateErrorNotice,
  PrivatePlayerState,
  PublicRoomState,
  RoomPresenceMap,
  RoomRole,
  SavedRoomSession,
} from '../multiplayer/types';

function readSavedSession(): SavedRoomSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MP_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedRoomSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      isValidRoomCode(parsed.roomCode) &&
      (parsed.role === 'display' || parsed.role === 'p1' || parsed.role === 'p2')
    ) {
      return {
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

function writeSavedSession(session: SavedRoomSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(MP_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(MP_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

/** Writes ONLY DISPLAY-authorized paths (never touches inputs or presence) */
async function writeDisplaySnapshots(
  db: Database,
  code: string,
  state: HostAuthoritativeState,
  includeCreatedAt = false
): Promise<void> {
  const paths = roomPaths(code);
  const writes: Promise<void>[] = [
    set(ref(db, paths.hostState), state),
    set(ref(db, paths.publicState), state.publicSnapshot),
    set(ref(db, paths.privateOf('p1')), state.privateSnapshots.p1),
    set(ref(db, paths.privateOf('p2')), state.privateSnapshots.p2),
  ];
  if (includeCreatedAt) {
    writes.unshift(set(ref(db, paths.createdAt), state.createdAt));
  }
  await Promise.all(writes);
}

export interface UseRoomSyncResult {
  isConfigured: boolean;
  roomCode: string | null;
  role: RoomRole | null;
  status: 'idle' | 'connecting' | 'connected' | 'error';
  connectionError: string | null;
  publicState: PublicRoomState | null;
  privateState: PrivatePlayerState | null;
  presence: RoomPresenceMap;
  hostState: HostAuthoritativeState | null;
  toastError: PrivateErrorNotice | null;
  dismissToastError: () => void;
  /** DISPLAY actions */
  createRoomAsDisplay: (params: {
    names: { p1: string; p2: string };
    pieces: { p1: number; p2: number };
  }) => Promise<boolean>;
  displaySelectGame: (gameId: GameId | null) => Promise<void>;
  displayStartSelectedGame: () => Promise<void>;
  displayReturnToLobby: () => Promise<void>;
  displayGameAction: (action: unknown) => Promise<void>;
  /** Phone (p1 / p2) actions */
  joinRoomAsPlayer: (
    code: string,
    role: PlayerRole,
    playerName: string
  ) => Promise<boolean>;
  sendInput: (
    type: string,
    payload?: Record<string, unknown>,
    explicitRound?: number
  ) => Promise<boolean>;
  sendGameAction: (action: unknown) => Promise<boolean>;
  /** Common */
  leaveRoom: () => Promise<void>;
}

export function useRoomSync(): UseRoomSyncResult {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [role, setRole] = useState<RoomRole | null>(null);
  const [status, setStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'error'
  >('idle');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [publicState, setPublicState] = useState<PublicRoomState | null>(null);
  const [privateState, setPrivateState] = useState<PrivatePlayerState | null>(
    null
  );
  const [presence, setPresence] = useState<RoomPresenceMap>({});
  const [hostState, setHostState] = useState<HostAuthoritativeState | null>(
    null
  );
  const [toastError, setToastError] = useState<PrivateErrorNotice | null>(null);

  const unsubsRef = useRef<Unsubscribe[]>([]);
  const hostStateRef = useRef<HostAuthoritativeState | null>(null);
  const lastSeenErrorIdRef = useRef<string | null>(null);
  const autoRejoinTriedRef = useRef<boolean>(false);

  const clearSubscriptions = useCallback(() => {
    for (const unsub of unsubsRef.current) {
      try {
        unsub();
      } catch {
        // Ignore cleanup errors
      }
    }
    unsubsRef.current = [];
  }, []);

  /**
   * Attaches DISPLAY listeners ONLY to `presence`, `inputs/p1`, and `inputs/p2`.
   * Validates every incoming input against `hostStateRef.current`, deduplicates via `lastInputId`,
   * NEVER deletes `inputs/{p1|p2}`, and writes invalid reasons to `private/{role}/error`.
   */
  const attachDisplayListeners = useCallback(
    (db: Database, code: string) => {
      clearSubscriptions();
      const paths = roomPaths(code);

      const unsubPresence = onValue(ref(db, paths.presenceRoot), (snap) => {
        const nextPresence = (snap.val() as RoomPresenceMap | null) ?? {};
        setPresence(nextPresence);

        // Reflect connected phone names into publicState if changed
        const currentHost = hostStateRef.current;
        if (!currentHost) return;
        const p1Name = nextPresence.p1?.name?.trim();
        const p2Name = nextPresence.p2?.name?.trim();
        const nameChanged =
          (p1Name && p1Name !== currentHost.publicSnapshot.names.p1) ||
          (p2Name && p2Name !== currentHost.publicSnapshot.names.p2);

        if (nameChanged) {
          const updatedHost: HostAuthoritativeState = {
            ...currentHost,
            publicSnapshot: {
              ...currentHost.publicSnapshot,
              names: {
                p1: p1Name || currentHost.publicSnapshot.names.p1,
                p2: p2Name || currentHost.publicSnapshot.names.p2,
              },
              updatedAt: Date.now(),
            },
          };
          hostStateRef.current = updatedHost;
          setHostState(updatedHost);
          setPublicState(updatedHost.publicSnapshot);
          void writeDisplaySnapshots(db, code, updatedHost);
        }
      });

      const bindPlayerInput = (playerRole: PlayerRole) =>
        onValue(ref(db, paths.inputOf(playerRole)), (snap) => {
          const incoming = snap.val() as PlayerInputMessage | null;
          if (!incoming) return;
          const currentHost = hostStateRef.current;
          if (!currentHost) return;

          const verdict = validatePlayerInput(playerRole, incoming, currentHost);
          if (verdict.status === 'duplicate') {
            return;
          }

          if (verdict.status === 'invalid') {
            const errorNotice: PrivateErrorNotice = {
              id: incoming.inputId || `err-${Date.now()}`,
              message: verdict.reason ?? '유효하지 않은 입력입니다.',
              ts: Date.now(),
            };
            // Mark inputId as processed so invalid input is never re-fired, and notify phone via private/{role}/error
            const nextHost: HostAuthoritativeState = {
              ...currentHost,
              lastInputId: {
                ...currentHost.lastInputId,
                [playerRole]: incoming.inputId,
              },
              privateSnapshots: {
                ...currentHost.privateSnapshots,
                [playerRole]: {
                  ...currentHost.privateSnapshots[playerRole],
                  error: errorNotice,
                  updatedAt: Date.now(),
                },
              },
            };
            hostStateRef.current = nextHost;
            setHostState(nextHost);
            void Promise.all([
              set(ref(db, paths.hostState), nextHost),
              set(ref(db, paths.privateErrorOf(playerRole)), errorNotice),
            ]);
            return;
          }

          // Accepted input -> apply authoritative state update (NEVER deletes inputs/{role})
          const nextHost = applyValidatedInput(playerRole, incoming, currentHost);
          hostStateRef.current = nextHost;
          setHostState(nextHost);
          setPublicState(nextHost.publicSnapshot);
          void writeDisplaySnapshots(db, code, nextHost);
        });

      unsubsRef.current = [
        unsubPresence,
        bindPlayerInput('p1'),
        bindPlayerInput('p2'),
      ];
    },
    [clearSubscriptions]
  );

  /**
   * Attaches Phone (`p1` or `p2`) listeners STRICTLY to the 3 permitted paths ONLY:
   * 1) `rooms/{code}/publicState`
   * 2) `rooms/{code}/presence`
   * 3) `rooms/{code}/private/{myRole}`
   * NEVER subscribes to room root, `hostState`, or opponent's `private`.
   */
  const attachPhoneListeners = useCallback(
    (db: Database, code: string, myRole: PlayerRole) => {
      clearSubscriptions();
      const paths = roomPaths(code);

      const unsubPublic = onValue(ref(db, paths.publicState), (snap) => {
        setPublicState((snap.val() as PublicRoomState | null) ?? null);
      });

      const unsubPresence = onValue(ref(db, paths.presenceRoot), (snap) => {
        setPresence((snap.val() as RoomPresenceMap | null) ?? {});
      });

      const unsubPrivate = onValue(ref(db, paths.privateOf(myRole)), (snap) => {
        const nextPrivate = (snap.val() as PrivatePlayerState | null) ?? null;
        setPrivateState(nextPrivate);
        if (
          nextPrivate?.error &&
          nextPrivate.error.id !== lastSeenErrorIdRef.current
        ) {
          lastSeenErrorIdRef.current = nextPrivate.error.id;
          setToastError(nextPrivate.error);
        }
      });

      unsubsRef.current = [unsubPublic, unsubPresence, unsubPrivate];
    },
    [clearSubscriptions]
  );

  const createRoomAsDisplay = useCallback(
    async (params: {
      names: { p1: string; p2: string };
      pieces: { p1: number; p2: number };
    }): Promise<boolean> => {
      const db = getRealtimeDb();
      if (!db) {
        setStatus('error');
        setConnectionError(
          'Firebase Realtime Database 설정이 필요합니다. src/config/firebase.ts에 firebaseConfig를 입력해 주세요.'
        );
        return false;
      }

      setStatus('connecting');
      setConnectionError(null);

      try {
        // Check ONLY `/rooms/{code}/createdAt` (NEVER list `/rooms` root)
        let chosenCode: string | null = null;
        const now = Date.now();
        for (let attempt = 0; attempt < 15; attempt++) {
          const candidate = generateRoomCode();
          const snap = await get(ref(db, roomPaths(candidate).createdAt));
          if (isRoomSlotAvailable(snap.val(), now)) {
            chosenCode = candidate;
            break;
          }
        }

        if (!chosenCode) {
          setStatus('error');
          setConnectionError(
            '사용 가능한 방 코드를 찾지 못했습니다. 잠시 후 다시 시도해 주세요.'
          );
          return false;
        }

        const initialHost = createInitialHostState({
          roomCode: chosenCode,
          createdAt: now,
          names: params.names,
          pieces: params.pieces,
        });

        await writeDisplaySnapshots(db, chosenCode, initialHost, true);
        hostStateRef.current = initialHost;
        setHostState(initialHost);
        setPublicState(initialHost.publicSnapshot);
        setRoomCode(chosenCode);
        setRole('display');
        setStatus('connected');
        writeSavedSession({
          roomCode: chosenCode,
          role: 'display',
          playerName: 'DISPLAY',
        });
        attachDisplayListeners(db, chosenCode);
        return true;
      } catch (err) {
        setStatus('error');
        setConnectionError(
          err instanceof Error
            ? `방 생성 실패: ${err.message}`
            : '방 생성 중 오류가 발생했습니다.'
        );
        return false;
      }
    },
    [attachDisplayListeners]
  );

  const joinRoomAsPlayer = useCallback(
    async (
      rawCode: string,
      playerRole: PlayerRole,
      playerName: string
    ): Promise<boolean> => {
      const code = rawCode.trim();
      if (!isValidRoomCode(code)) {
        setStatus('error');
        setConnectionError('4자리 숫자 방 코드를 정확히 입력해 주세요.');
        return false;
      }

      const db = getRealtimeDb();
      if (!db) {
        setStatus('error');
        setConnectionError(
          'Firebase Realtime Database 설정이 필요합니다. src/config/firebase.ts에 firebaseConfig를 입력해 주세요.'
        );
        return false;
      }

      setStatus('connecting');
      setConnectionError(null);

      try {
        const paths = roomPaths(code);
        // Verify active room by checking ONLY `/rooms/{code}/createdAt`
        const createdSnap = await get(ref(db, paths.createdAt));
        const createdAt = createdSnap.val();
        if (isRoomSlotAvailable(createdAt, Date.now())) {
          setStatus('error');
          setConnectionError(
            '존재하지 않거나 만료(12시간 초과)된 방 코드입니다. 공용 화면(DISPLAY)의 4자리 코드를 확인해 주세요.'
          );
          return false;
        }

        const safeName =
          playerName.trim().slice(0, 12) ||
          (playerRole === 'p1' ? '플레이어 1' : '플레이어 2');

        // Phone write path #1: presence/{role} + onDisconnect() ONLY on this presence path
        const myPresenceRef = ref(db, paths.presenceOf(playerRole));
        await onDisconnect(myPresenceRef).update({
          connected: false,
          lastSeen: serverTimestamp(),
        });
        await set(myPresenceRef, {
          name: safeName,
          connected: true,
          lastSeen: Date.now(),
        });

        setRoomCode(code);
        setRole(playerRole);
        setStatus('connected');
        writeSavedSession({
          roomCode: code,
          role: playerRole,
          playerName: safeName,
        });
        attachPhoneListeners(db, code, playerRole);
        return true;
      } catch (err) {
        setStatus('error');
        setConnectionError(
          err instanceof Error
            ? `방 입장 실패: ${err.message}`
            : '방 입장 중 오류가 발생했습니다.'
        );
        return false;
      }
    },
    [attachPhoneListeners]
  );

  // Automatic refresh recovery from localStorage for DISPLAY, p1, and p2
  useEffect(() => {
    if (!isFirebaseConfigured || autoRejoinTriedRef.current) return;
    autoRejoinTriedRef.current = true;

    const saved = readSavedSession();
    if (!saved) return;

    const db = getRealtimeDb();
    if (!db) return;

    const recover = async () => {
      setStatus('connecting');
      try {
        const paths = roomPaths(saved.roomCode);
        const createdSnap = await get(ref(db, paths.createdAt));
        if (isRoomSlotAvailable(createdSnap.val(), Date.now())) {
          writeSavedSession(null);
          setStatus('idle');
          return;
        }

        if (saved.role === 'display') {
          // DISPLAY recovers full ongoing game & secret state from `/rooms/{code}/hostState`
          const hostSnap = await get(ref(db, paths.hostState));
          const recoveredHost = hostSnap.val() as HostAuthoritativeState | null;
          if (!recoveredHost) {
            writeSavedSession(null);
            setStatus('idle');
            return;
          }
          hostStateRef.current = recoveredHost;
          setHostState(recoveredHost);
          setPublicState(recoveredHost.publicSnapshot);
          setRoomCode(saved.roomCode);
          setRole('display');
          setStatus('connected');
          attachDisplayListeners(db, saved.roomCode);
          return;
        }

        // Phone auto-rejoin
        await joinRoomAsPlayer(saved.roomCode, saved.role, saved.playerName);
      } catch {
        writeSavedSession(null);
        setStatus('idle');
      }
    };

    void recover();
  }, [attachDisplayListeners, joinRoomAsPlayer]);

  // Cleanup subscriptions on unmount
  useEffect(() => {
    return () => {
      clearSubscriptions();
    };
  }, [clearSubscriptions]);

  const sendInput = useCallback(
    async (
      type: string,
      payload: Record<string, unknown> = {},
      explicitRound?: number
    ): Promise<boolean> => {
      if (!roomCode || (role !== 'p1' && role !== 'p2')) return false;
      const db = getRealtimeDb();
      if (!db) return false;

      const msg: PlayerInputMessage = {
        inputId: createUniqueInputId(role),
        type,
        payload,
        round: explicitRound ?? publicState?.round ?? 0,
        ts: Date.now(),
      };

      try {
        // Phone write path #2: ONLY `/rooms/{code}/inputs/{p1|p2}`
        await set(ref(db, roomPaths(roomCode).inputOf(role)), msg);
        return true;
      } catch (err) {
        setToastError({
          id: `local-${Date.now()}`,
          message:
            err instanceof Error
              ? `전송 오류: ${err.message}`
              : '입력 전송에 실패했습니다.',
          ts: Date.now(),
        });
        return false;
      }
    },
    [publicState?.round, role, roomCode]
  );

  const displaySelectGame = useCallback(
    async (gameId: GameId | null) => {
      if (role !== 'display' || !roomCode || !hostStateRef.current) return;
      const db = getRealtimeDb();
      if (!db) return;

      const nextHost: HostAuthoritativeState = {
        ...hostStateRef.current,
        selectedGame: gameId,
        publicSnapshot: {
          ...hostStateRef.current.publicSnapshot,
          selectedGame: gameId,
          updatedAt: Date.now(),
        },
      };
      hostStateRef.current = nextHost;
      setHostState(nextHost);
      setPublicState(nextHost.publicSnapshot);
      await writeDisplaySnapshots(db, roomCode, nextHost);
    },
    [role, roomCode]
  );

  const displayStartSelectedGame = useCallback(async () => {
    if (role !== 'display' || !roomCode || !hostStateRef.current) return;
    const current = hostStateRef.current;
    if (!current.selectedGame) return;
    const db = getRealtimeDb();
    if (!db) return;

    const now = Date.now();
    // 진짜 규칙 엔진이 있는 게임은 엔진으로 시작
    const engineHost = startEngineGame(current, now);
    if (engineHost) {
      hostStateRef.current = engineHost;
      setHostState(engineHost);
      setPublicState(engineHost.publicSnapshot);
      await writeDisplaySnapshots(db, roomCode, engineHost);
      return;
    }
    const nextHost: HostAuthoritativeState = {
      ...current,
      stage: 'game',
      round: 1,
      phase: 'secret-commit',
      turn: 'both',
      secretData: {
        ...current.secretData,
        committed: {},
        lastReveal: null,
      },
      publicSnapshot: {
        ...current.publicSnapshot,
        stage: 'game',
        round: 1,
        phase: 'secret-commit',
        turn: 'both',
        scores: { p1: 0, p2: 0 },
        winnerRole: null,
        statusBanner:
          '1라운드 시작 — 각자 폰에서 비밀 숫자(1~10)를 선택해 제출하세요.',
        lastActionLog: '공용 화면에서 경기를 시작했습니다.',
        gamePublic: {
          submitted: { p1: false, p2: false },
          lastReveal: null,
        },
        updatedAt: now,
      },
      privateSnapshots: {
        p1: {
          canAct: true,
          prompt: '1라운드 비밀 숫자(1~10)를 선택해 제출하세요.',
          allowedActions: ['SUBMIT_SECRET_VALUE'],
          numericBounds: { field: 'value', min: 1, max: 10, label: '비밀 숫자' },
          secretLabel: null,
          secretValue: null,
          error: null,
          updatedAt: now,
        },
        p2: {
          canAct: true,
          prompt: '1라운드 비밀 숫자(1~10)를 선택해 제출하세요.',
          allowedActions: ['SUBMIT_SECRET_VALUE'],
          numericBounds: { field: 'value', min: 1, max: 10, label: '비밀 숫자' },
          secretLabel: null,
          secretValue: null,
          error: null,
          updatedAt: now,
        },
      },
    };

    hostStateRef.current = nextHost;
    setHostState(nextHost);
    setPublicState(nextHost.publicSnapshot);
    await writeDisplaySnapshots(db, roomCode, nextHost);
  }, [role, roomCode]);

  /** 공용 화면(터치)에서 누르는 게임 행동: 다음 라운드, 서든데스 시작 등 */
  const displayGameAction = useCallback(
    async (action: unknown) => {
      if (role !== 'display' || !roomCode || !hostStateRef.current) return;
      const db = getRealtimeDb();
      if (!db) return;
      const nextHost = applyEngineAction(hostStateRef.current, 'display', JSON.stringify(action));
      if (nextHost === hostStateRef.current) return;
      hostStateRef.current = nextHost;
      setHostState(nextHost);
      setPublicState(nextHost.publicSnapshot);
      await writeDisplaySnapshots(db, roomCode, nextHost);
    },
    [role, roomCode]
  );

  /** 폰에서 보내는 게임 행동 */
  const sendGameAction = useCallback(
    (action: unknown) => sendInput('GAME_ACTION', { actionJson: JSON.stringify(action) }),
    [sendInput]
  );

  const displayReturnToLobby = useCallback(async () => {
    if (role !== 'display' || !roomCode || !hostStateRef.current) return;
    const current = hostStateRef.current;
    const db = getRealtimeDb();
    if (!db) return;

    const now = Date.now();
    const nextHost: HostAuthoritativeState = {
      ...current,
      stage: 'lobby',
      round: 0,
      phase: 'waiting-players',
      turn: null,
      secretData: {
        ready: { p1: false, p2: false },
      },
      publicSnapshot: {
        ...current.publicSnapshot,
        stage: 'lobby',
        round: 0,
        phase: 'waiting-players',
        turn: null,
        scores: { p1: 0, p2: 0 },
        winnerRole: null,
        statusBanner: '다음 게임을 선택하고 시작해 주세요.',
        lastActionLog: '로비로 돌아왔습니다.',
        gamePublic: { ready: { p1: false, p2: false } },
        updatedAt: now,
      },
      privateSnapshots: {
        p1: {
          canAct: true,
          prompt: '공용 화면(DISPLAY)에서 다음 게임을 선택할 때까지 대기해 주세요.',
          allowedActions: ['READY_TOGGLE', 'UPDATE_NAME'],
          numericBounds: null,
          secretLabel: null,
          secretValue: null,
          error: null,
          updatedAt: now,
        },
        p2: {
          canAct: true,
          prompt: '공용 화면(DISPLAY)에서 다음 게임을 선택할 때까지 대기해 주세요.',
          allowedActions: ['READY_TOGGLE', 'UPDATE_NAME'],
          numericBounds: null,
          secretLabel: null,
          secretValue: null,
          error: null,
          updatedAt: now,
        },
      },
    };

    hostStateRef.current = nextHost;
    setHostState(nextHost);
    setPublicState(nextHost.publicSnapshot);
    await writeDisplaySnapshots(db, roomCode, nextHost);
  }, [role, roomCode]);

  const leaveRoom = useCallback(async () => {
    const db = getRealtimeDb();
    if (db && roomCode && (role === 'p1' || role === 'p2')) {
      try {
        await update(ref(db, roomPaths(roomCode).presenceOf(role)), {
          connected: false,
          lastSeen: Date.now(),
        });
      } catch {
        // Ignore disconnect write error
      }
    }
    clearSubscriptions();
    writeSavedSession(null);
    hostStateRef.current = null;
    setRoomCode(null);
    setRole(null);
    setPublicState(null);
    setPrivateState(null);
    setPresence({});
    setHostState(null);
    setConnectionError(null);
    setToastError(null);
    setStatus('idle');
  }, [clearSubscriptions, role, roomCode]);

  return {
    displayGameAction,
    sendGameAction,
    isConfigured: isFirebaseConfigured,
    roomCode,
    role,
    status,
    connectionError,
    publicState,
    privateState,
    presence,
    hostState,
    toastError,
    dismissToastError: () => setToastError(null),
    createRoomAsDisplay,
    displaySelectGame,
    displayStartSelectedGame,
    displayReturnToLobby,
    joinRoomAsPlayer,
    sendInput,
    leaveRoom,
  };
}
