import { useCallback, useEffect, useRef, useState } from 'react';
import {
  get,
  goOnline,
  onValue,
  ref,
  serverTimestamp,
  set,
  update,
  type Database,
  type Unsubscribe,
} from 'firebase/database';
import { getRealtimeDb, getRoomUid, isFirebaseConfigured } from '../config/firebase';
import {
  assignSeat, claimRoom, permissionDenied, tryClaimSeat, watchConnection,
  type PlayerJoinRequest,
} from '../multiplayer/roomAccess';
import { writeSavedSession } from '../multiplayer/roomSession';
import { isConnectionError, onRoomResume } from '../multiplayer/roomResume';
import type { GameId } from '../games/types';
import {
  advanceRoomClock, roomDeadline,
  applyValidatedInput,
  createInitialHostState,
  createUniqueInputId,
  isRoomSlotAvailable,
  isValidRoomCode,
  roomPaths,
  roomLobby,
  restoreEngineViews,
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

/** Writes ONLY DISPLAY-authorized paths (never touches inputs or presence) */
async function writeDisplaySnapshots(
  db: Database,
  code: string,
  state: HostAuthoritativeState
): Promise<void> {
  // 공용 화면과 두 폰이 서로 다른 경기 상태로 저장되지 않도록 한 번에 갱신한다.
  await update(ref(db, `rooms/${code}`), {
    hostState: state,
    publicState: state.publicSnapshot,
    'private/p1': state.privateSnapshots.p1,
    'private/p2': state.privateSnapshots.p2,
  });
}

export interface UseRoomSyncResult {
  isConfigured: boolean;
  paused: boolean;
  restoring: boolean;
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
    request: PlayerJoinRequest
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

export function useRoomSync(initialSession: SavedRoomSession | null): UseRoomSyncResult {
  const [restoring, setRestoring] = useState(initialSession);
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

  const [online, setOnline] = useState(false);
  const presenceRef = useRef<RoomPresenceMap>({});
  const onlineRef = useRef(false);
  const roomActive = useRef(false);
  const unsubsRef = useRef<Unsubscribe[]>([]);
  const hostStateRef = useRef<HostAuthoritativeState | null>(null);
  const lastSeenErrorIdRef = useRef<string | null>(null);
  const activeSession = useRef<SavedRoomSession | null>(null);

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

  const stopSession = useCallback((error?: unknown) => {
    roomActive.current = false;
    activeSession.current = null;
    clearSubscriptions();
    setRestoring(null);
    writeSavedSession(null);
    hostStateRef.current = null;
    presenceRef.current = {};
    onlineRef.current = false;
    setOnline(false);
    setRoomCode(null);
    setRole(null);
    setPublicState(null);
    setPrivateState(null);
    setPresence({});
    setHostState(null);
    setToastError(null);
    setStatus(error ? 'error' : 'idle');
    setConnectionError(!error ? null : permissionDenied(error)
      ? '이 방이 만료되었거나 접근 권한이 없어요. TV에서 새 방을 열어 주세요.'
      : error instanceof Error ? error.message : '연결이 종료되었어요. 다시 입장해 주세요.');
  }, [clearSubscriptions]);

  const onRoomError = useCallback((error: unknown) => {
    if (!roomActive.current) return;
    if (activeSession.current && isConnectionError(error) && !permissionDenied(error)) {
      // 연결 실패만으로 저장된 자리와 URL을 지우지 않는다.
      roomActive.current = false;
      clearSubscriptions();
      onlineRef.current = false;
      setOnline(false);
      setRestoring(activeSession.current);
      return;
    }
    stopSession(error);
  }, [clearSubscriptions, stopSession]);

  const connect = useCallback((db: Database, session: SavedRoomSession) => {
    roomActive.current = true;
    activeSession.current = session;
    setRestoring(null);
    const { roomCode: code, role, playerName } = session;
    writeSavedSession(session);
    setRoomCode(code);
    setRole(role);
    setStatus('connected');
    setConnectionError(null);
    unsubsRef.current.push(watchConnection(db, code, role, playerName, (value) => {
      onlineRef.current = value;
      setOnline(value);
    }, onRoomError));
  }, [onRoomError]);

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
        presenceRef.current = nextPresence;
        setPresence(nextPresence);

        // Reflect connected phone names into publicState if changed
        const currentHost = hostStateRef.current;
        if (!currentHost) return;
        const p1Name = nextPresence.p1?.name?.trim();
        const p2Name = nextPresence.p2?.name?.trim();
        const nameChanged =
          (p1Name && p1Name !== currentHost.publicSnapshot.names.p1) ||
          (p2Name && p2Name !== currentHost.publicSnapshot.names.p2);

        // 대기 중 나간 사람의 준비 상태로 다음 사람이 곧바로 경기에 들어가지 않게 한다.
        const ready = currentHost.secretData?.ready as Record<PlayerRole, boolean> | undefined;
        const resetReady = currentHost.stage === 'lobby' && ready &&
          ((ready.p1 && !nextPresence.p1?.connected) || (ready.p2 && !nextPresence.p2?.connected));
        if (nameChanged || resetReady) {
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
          if (resetReady) {
            const connectedReady = {
              p1: ready.p1 && Boolean(nextPresence.p1?.connected),
              p2: ready.p2 && Boolean(nextPresence.p2?.connected),
            };
            updatedHost.secretData = { ...currentHost.secretData, ready: connectedReady };
            updatedHost.publicSnapshot.gamePublic = { ready: connectedReady };
          }
          hostStateRef.current = updatedHost;
          setHostState(updatedHost);
          setPublicState(updatedHost.publicSnapshot);
          void writeDisplaySnapshots(db, code, updatedHost).catch(onRoomError);
        }
      }, onRoomError);

      const bindPlayerInput = (playerRole: PlayerRole) =>
        onValue(ref(db, paths.inputOf(playerRole)), (snap) => {
          const incoming = snap.val() as PlayerInputMessage | null;
          if (!incoming) return;
          const currentHost = hostStateRef.current;
          if (!currentHost) return;

          const verdict = validatePlayerInput(playerRole, incoming, currentHost);
          const seats = presenceRef.current;
          if (verdict.status === 'accepted' && incoming.type === 'GAME_ACTION' &&
              (!seats.p1?.connected || !seats.p2?.connected)) {
            verdict.status = 'invalid';
            verdict.reason = '두 사람이 다시 연결되면 진행할 수 있어요.';
          }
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
            void writeDisplaySnapshots(db, code, nextHost).catch(onRoomError);
            return;
          }

          // Accepted input -> apply authoritative state update (NEVER deletes inputs/{role})
          const nextHost = applyValidatedInput(playerRole, incoming, currentHost);
          hostStateRef.current = nextHost;
          setHostState(nextHost);
          setPublicState(nextHost.publicSnapshot);
          void writeDisplaySnapshots(db, code, nextHost).catch(onRoomError);
        }, onRoomError);

      unsubsRef.current = [
        unsubPresence,
        bindPlayerInput('p1'),
        bindPlayerInput('p2'),
      ];
    },
    [clearSubscriptions, onRoomError]
  );

  /** 폰에서는 공개 상태와 접속 현황, 본인에게 발급된 비밀 화면만 구독한다. */
  const attachPhoneListeners = useCallback(
    (db: Database, code: string, myRole: PlayerRole) => {
      clearSubscriptions();
      const paths = roomPaths(code);

      // 구독 두 개가 서로 다른 순서로 도착해도 같은 판정의 화면을 함께 그린다.
      // 다른 폰이 먼저 확정했을 때 이 폰에서 작성 중인 수식과 배치도 유지한다.
      let pub: PublicRoomState | null = null;
      let mine: PrivatePlayerState | null = null;
      const publishPair = () => {
        if (!pub || !mine) return;
        if (pub.phase === 'engine' || pub.seriesViewJson) {
          if (pub.sessionId !== mine.sessionId || pub.revision !== mine.revision) return;
        }
        setPublicState(pub);
        setPrivateState(mine);
      };
      const unsubPublic = onValue(ref(db, paths.publicState), (snap) => {
        pub = snap.val() as PublicRoomState | null;
        publishPair();
      }, onRoomError);

      const unsubPresence = onValue(ref(db, paths.presenceRoot), (snap) => {
        presenceRef.current = (snap.val() as RoomPresenceMap | null) ?? {};
        setPresence(presenceRef.current);
      }, onRoomError);

      const unsubPrivate = onValue(ref(db, paths.privateOf(myRole)), (snap) => {
        const nextPrivate = (snap.val() as PrivatePlayerState | null) ?? null;
        mine = nextPrivate;
        publishPair();
        if (
          nextPrivate?.error &&
          nextPrivate.error.id !== lastSeenErrorIdRef.current
        ) {
          lastSeenErrorIdRef.current = nextPrivate.error.id;
          setToastError(nextPrivate.error);
        }
      }, onRoomError);

      unsubsRef.current = [unsubPublic, unsubPresence, unsubPrivate];
    },
    [clearSubscriptions, onRoomError]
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
        const uid = await getRoomUid();
        const { code, createdAt } = await claimRoom(db, uid);
        const initialHost = createInitialHostState({
          roomCode: code, createdAt, names: params.names, pieces: params.pieces,
        });
        await writeDisplaySnapshots(db, code, initialHost);
        hostStateRef.current = initialHost;
        setHostState(initialHost);
        setPublicState(initialHost.publicSnapshot);
        attachDisplayListeners(db, code);
        connect(db, { roomCode: code, createdAt, uid, role: 'display', playerName: 'TV' });
        return true;
      } catch (err) {
        setStatus('error');
        setConnectionError(
          permissionDenied(err) ? '방 생성 권한이 없어요. Firebase의 익명 인증과 방 규칙을 확인해 주세요.'
            : err instanceof Error ? `방 생성 실패 · ${err.message}`
            : '방 생성 중 오류가 발생했습니다.'
        );
        return false;
      }
    },
    [attachDisplayListeners, connect]
  );

  const joinRoomAsPlayer = useCallback(
    async (
      rawCode: string,
      request: PlayerJoinRequest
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
        const uid = await getRoomUid();
        const paths = roomPaths(code);
        const createdAt = (await get(ref(db, paths.createdAt))).val();
        if (isRoomSlotAvailable(createdAt)) {
          throw new Error('방이 없거나 만료됐어요. TV의 최신 QR을 확인해 주세요.');
        }
        const seat = await assignSeat(request, (role) => tryClaimSeat(db, code, role, uid));
        const safeName = seat.name.trim().slice(0, 12) ||
          (seat.role === 'p1' ? '플레이어 1' : '플레이어 2');
        attachPhoneListeners(db, code, seat.role);
        connect(db, { roomCode: code, createdAt, uid, role: seat.role, playerName: safeName });
        return true;
      } catch (err) {
        setStatus('error');
        setConnectionError(permissionDenied(err)
          ? '이미 사용 중인 자리이거나 입장이 끝난 방이에요. 기존 자리는 처음 입장한 브라우저에서 열어 주세요.'
          : err instanceof Error ? err.message : '방 입장에 실패했습니다.');
        return false;
      }
    },
    [attachPhoneListeners, connect]
  );

  // TV와 두 폰 모두 같은 복구 경로를 사용한다. 복구 중에는 빈자리를 새로 선점하지 않는다.
  useEffect(() => {
    if (!restoring) return;
    const saved = restoring;
    const db = getRealtimeDb();
    if (!db) {
      stopSession(new Error('멀티플레이 설정을 확인해 주세요.'));
      return;
    }

    let cancelled = false;
    let running = false;
    let retries = 0;
    let timer: number | undefined;
    const paths = roomPaths(saved.roomCode);
    const invalidSeat = () => stopSession(new Error('이 방이나 자리가 만료됐어요. TV의 최신 QR을 확인해 주세요.'));

    const recover = async () => {
      if (cancelled || running) return;
      window.clearTimeout(timer);
      if (isRoomSlotAvailable(saved.createdAt)) return invalidSeat();
      if (navigator.onLine === false) {
        setConnectionError('인터넷에 다시 연결되면 원래 자리로 돌아가요.');
        return;
      }
      running = true;
      setStatus('connecting');
      setConnectionError(null);
      try {
        const uid = await getRoomUid();
        if (cancelled) return;
        if (uid !== saved.uid) return invalidSeat();

        // 방 전체 또는 상대 패를 읽지 않고 생성 시각과 본인 자리만 대조한다.
        const [created, owner] = await Promise.all([
          get(ref(db, paths.createdAt)),
          get(ref(db, paths.seatOf(saved.role))),
        ]);
        if (cancelled) return;
        if (created.val() !== saved.createdAt || owner.val() !== uid) return invalidSeat();

        if (saved.role === 'display') {
          const savedHost = (await get(ref(db, paths.hostState))).val() as HostAuthoritativeState | null;
          if (cancelled) return;
          if (!savedHost || savedHost.createdAt !== saved.createdAt) return invalidSeat();
          const host = restoreEngineViews(savedHost);
          if (host !== savedHost) await writeDisplaySnapshots(db, saved.roomCode, host);
          if (cancelled) return;
          hostStateRef.current = host;
          setHostState(host);
          setPublicState(host.publicSnapshot);
          attachDisplayListeners(db, saved.roomCode);
        } else {
          attachPhoneListeners(db, saved.roomCode, saved.role);
        }
        connect(db, saved);
      } catch (error) {
        if (cancelled) return;
        if (permissionDenied(error) || !isConnectionError(error)) return stopSession(error);
        setConnectionError('연결이 잠시 끊겼어요. 원래 자리로 다시 연결하고 있어요.');
        timer = window.setTimeout(recover, Math.min(1000 * 2 ** retries++, 15000));
      } finally {
        running = false;
      }
    };
    const unbind = onRoomResume(() => {
      goOnline(db);
      void recover();
    });
    void recover();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      unbind();
    };
  }, [restoring, attachPhoneListeners, attachDisplayListeners, connect, stopSession]);

  // TV만 공개 시점을 결정한다. 잠금 해제나 새로고침으로 늦어진 타이머도 원본부터 재검사한다.
  const deadline = roomDeadline(hostState);
  useEffect(() => {
    if (role !== 'display' || !roomCode || !online || restoring || deadline == null) return;
    const db = getRealtimeDb();
    if (!db) return;
    let timer: number;
    const tick = () => {
      window.clearTimeout(timer);
      const host = hostStateRef.current;
      if (!roomActive.current || !host || host.roomCode !== roomCode ||
          roomDeadline(host) !== deadline) return;
      const now = Date.now();
      if (now < deadline) {
        timer = window.setTimeout(tick, deadline - now);
        return;
      }
      const next = advanceRoomClock(host, now);
      if (next === host) return;
      hostStateRef.current = next;
      setHostState(next);
      setPublicState(next.publicSnapshot);
      void writeDisplaySnapshots(db, roomCode, next).catch(onRoomError);
    };
    tick();
    const unbind = onRoomResume(tick);
    return () => { unbind(); window.clearTimeout(timer); };
  }, [deadline, role, roomCode, online, restoring, onRoomError]);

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

      const here = presenceRef.current;
      if (!onlineRef.current || !here.display?.connected ||
          (type === 'GAME_ACTION' && (!here.p1?.connected || !here.p2?.connected))) {
        setToastError({ id: createUniqueInputId(role), message: '연결이 복구되면 다시 눌러 주세요.', ts: Date.now() });
        return false;
      }
      const msg: PlayerInputMessage = {
        inputId: createUniqueInputId(role),
        sessionId: publicState?.sessionId ?? 0,
        type,
        payload,
        round: explicitRound ?? publicState?.round ?? 0,
        ts: Date.now(),
      };

      try {
        // 플레이어 본인 자리의 입력만 쓴다.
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
    [publicState?.round, publicState?.sessionId, role, roomCode]
  );

  const displaySelectGame = useCallback(
    async (gameId: GameId | null) => {
      if (role !== 'display' || !roomCode || !hostStateRef.current) return;
      const db = getRealtimeDb();
      if (!db) return;

      if (hostStateRef.current.stage !== 'lobby' || hostStateRef.current.seriesJson) return;
      const nextHost = roomLobby(hostStateRef.current, gameId);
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
    if (current.seriesJson || current.stage !== 'lobby' || !current.selectedGame ||
        !onlineRef.current || !presenceRef.current.p1?.connected || !presenceRef.current.p2?.connected) return;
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
      // 이미 확정한 입찰 연출은 마무리하되 새 행동은 두 사람이 연결된 뒤에만 받는다.
      if ((action as { type?: string })?.type !== 'ADVANCE_REVEAL' &&
          (!onlineRef.current || !presenceRef.current.p1?.connected || !presenceRef.current.p2?.connected)) return;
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
    if (role !== 'display' || !roomCode || !hostStateRef.current || hostStateRef.current.seriesJson) return;
    const current = hostStateRef.current;
    const db = getRealtimeDb();
    if (!db) return;

    const nextHost = roomLobby(current, current.selectedGame);
    hostStateRef.current = nextHost;
    setHostState(nextHost);
    setPublicState(nextHost.publicSnapshot);
    await writeDisplaySnapshots(db, roomCode, nextHost);
  }, [role, roomCode]);

  const leaveRoom = useCallback(async () => {
    const db = getRealtimeDb();
    const connected = onlineRef.current;
    stopSession();
    if (db && roomCode && role && connected) {
      const paths = roomPaths(roomCode);
      try {
        if (role === 'display') await set(ref(db, paths.closed), true);
        else await update(ref(db, paths.presenceOf(role)), { connected: false, lastSeen: serverTimestamp() });
      } catch {
        setConnectionError('방 연결이 끊겼어요. 다시 입장할 때는 같은 브라우저를 사용해 주세요.');
      }
    }
  }, [stopSession, role, roomCode]);

  const paused = (publicState?.stage === 'game' || !!publicState?.seriesViewJson) && (!online || !presence.display?.connected ||
    !presence.p1?.connected || !presence.p2?.connected);

  return {
    paused,
    restoring: Boolean(restoring),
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
