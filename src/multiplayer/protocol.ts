import type { GameId } from '../games/types';
import type {
  HostAuthoritativeState,
  InputValidationOutcome,
  PlayerInputMessage,
  PlayerRole,
  PrivatePlayerState,
  PublicRoomState,
  RoomRole,
} from './types';
import { getEngine, MULTIPLAYER_ENGINES } from './engines';
import { finalMoment, hitPeak, type Peak, type DecisiveMoment } from '../utils/decisiveMomentBuilders';
import type { HSPublicView } from '../games/HitStay/mp/HitStayDisplay';
import { safeParse } from './engine';
import {
  advanceSeries, createSeries, finishSet, projectSeriesPrivate, projectSeriesPublic,
  seriesInputError, submitChoice, type SeriesAction, type SeriesHostState,
} from './seriesEngine';

/** 12 hours in milliseconds: active rooms within 12h are never overwritten */
export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;

export const MP_SESSION_STORAGE_KEY = 'hdp_multiplayer_session_v2';

// 경로별 권한은 public/database.rules.json에서 동일하게 검사한다.
export function roomPaths(code: string) {
  const safeCode = code.trim();
  return {
    room: `rooms/${safeCode}`,
    createdAt: `rooms/${safeCode}/createdAt`,
    closed: `rooms/${safeCode}/closed`,
    seatOf: (role: RoomRole) => `rooms/${safeCode}/seats/${role}`,
    hostState: `rooms/${safeCode}/hostState`,
    publicState: `rooms/${safeCode}/publicState`,
    presenceRoot: `rooms/${safeCode}/presence`,
    presenceOf: (role: RoomRole) => `rooms/${safeCode}/presence/${role}`,
    privateOf: (role: PlayerRole) => `rooms/${safeCode}/private/${role}`,
    privateErrorOf: (role: PlayerRole) => `rooms/${safeCode}/private/${role}/error`,
    inputOf: (role: PlayerRole) => `rooms/${safeCode}/inputs/${role}`,
  } as const;
}

export function isValidRoomCode(code: string): boolean {
  return /^\d{4}$/.test(code.trim());
}

/** Generates a random 4-digit numeric room code (1000..9999) */
export function generateRoomCode(rng: () => number = Math.random): string {
  const num = 1000 + Math.floor(rng() * 9000);
  return String(num);
}

/**
 * Checks whether a room slot at `/rooms/{code}/createdAt` is free to claim:
 * returns true ONLY if empty or at least 12 hours old.
 */
export function isRoomSlotAvailable(
  createdAt: unknown,
  now: number = Date.now()
): boolean {
  if (createdAt === null || createdAt === undefined) {
    return true;
  }
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) {
    return true;
  }
  return now - createdAt >= ROOM_TTL_MS;
}

export function createUniqueInputId(role: PlayerRole): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${role}-${Date.now()}-${rand}`;
}

export function isFirebaseConfigReady(config: {
  apiKey?: string;
  authDomain?: string;
  databaseURL?: string;
  projectId?: string;
  appId?: string;
}): boolean {
  const required = [
    config.apiKey,
    config.databaseURL,
    config.projectId,
    config.appId,
  ];
  return required.every(
    (val) =>
      typeof val === 'string' &&
      val.trim().length > 0 &&
      !val.includes('YOUR_') &&
      !val.includes('PLACEHOLDER')
  );
}

export function createInitialHostState(params: {
  roomCode: string;
  createdAt: number;
  names: { p1: string; p2: string };
  pieces: { p1: number; p2: number };
  selectedGame?: GameId | null;
}): HostAuthoritativeState {
  const now = params.createdAt;
  const publicSnapshot: PublicRoomState = {
    sessionId: params.createdAt,
    roomCode: params.roomCode,
    stage: 'lobby',
    selectedGame: params.selectedGame ?? null,
    round: 0,
    phase: 'waiting-players',
    turn: null,
    names: { ...params.names },
    pieces: { ...params.pieces },
    scores: { p1: 0, p2: 0 },
    statusBanner: '플레이어 1과 플레이어 2의 입장을 기다리고 있습니다.',
    lastActionLog: null,
    winnerRole: null,
    gamePublic: null,
    updatedAt: now,
  };

  const basePrivate = (): PrivatePlayerState => ({
    canAct: false,
    prompt: '게임을 고르고 두 사람 모두 준비를 누르면 시작합니다.',
    allowedActions: ['SELECT_GAME', 'READY_TOGGLE', 'UPDATE_NAME'],
    secretLabel: null,
    secretValue: null,
    numericBounds: null,
    error: null,
    updatedAt: now,
  });

  return {
    roomCode: params.roomCode,
    createdAt: params.createdAt,
    stage: 'lobby',
    selectedGame: params.selectedGame ?? null,
    round: 0,
    phase: 'waiting-players',
    turn: null,
    lastInputId: { p1: null, p2: null },
    secretData: {
      ready: { p1: false, p2: false },
    },
    publicSnapshot,
    privateSnapshots: {
      p1: basePrivate(),
      p2: basePrivate(),
    },
  };
}

// 재경기에서도 이전 판의 준비·진행 입력이 뒤늦게 적용되지 않도록 구분한다.
export function roomLobby(
  host: HostAuthoritativeState,
  gameId: GameId | null,
  now = Date.now()
): HostAuthoritativeState {
  if (!host.seriesJson && host.stage === 'lobby' && host.selectedGame === gameId) return host;
  const lobby = createInitialHostState({
    roomCode: host.roomCode,
    createdAt: host.createdAt,
    names: host.publicSnapshot.names,
    pieces: host.publicSnapshot.pieces,
    selectedGame: gameId,
  });
  if (host.nextHider) lobby.nextHider = host.nextHider;
  lobby.lastInputId = host.lastInputId ?? lobby.lastInputId;
  lobby.publicSnapshot.sessionId = (host.publicSnapshot.sessionId ?? 0) + 1;
  lobby.privateSnapshots.p1.sessionId = lobby.privateSnapshots.p2.sessionId = lobby.publicSnapshot.sessionId;
  lobby.publicSnapshot.statusBanner = '게임을 고르고 두 사람 모두 준비를 누르면 시작합니다.';
  lobby.publicSnapshot.updatedAt = now;
  lobby.privateSnapshots.p1.updatedAt = now;
  lobby.privateSnapshots.p2.updatedAt = now;
  return lobby;
}

export function canReturnToLobby(room: PublicRoomState): boolean {
  if (room.seriesViewJson) return false;
  if (room.stage === 'result') return true;
  if (room.stage !== 'game') return false;
  return isDraw(room);
}

/** 진행 중인 승부만 두 폰의 동의로 중단할 수 있다. 공개 연출 중에는 기다린다. */
export function canRequestExit(room: PublicRoomState): boolean {
  const series = safeParse<{ phase: string; deadline: number | null }>(room.seriesViewJson);
  if (series) return series.deadline === null && series.phase !== 'series-finished';
  return room.stage === 'game' && !isDraw(room);
}

function isDraw(room: PublicRoomState): boolean {
  return drawnView(safeParse(room.gameViewJson));
}

function drawnView(value: unknown) {
  const view = value as { phase?: string; winner?: string } | null;
  return view?.phase === 'draw' || view?.winner === 'draw';
}

type ExitAction = { type: 'ASK_EXIT' } | { type: 'ANSWER_EXIT'; id: string; accept: boolean };

function readExitAction(input: PlayerInputMessage) {
  const action = input.type === 'GAME_ACTION' ? safeParse<ExitAction>(input.payload?.actionJson) : null;
  return action?.type === 'ASK_EXIT' || action?.type === 'ANSWER_EXIT' ? action : null;
}

function readSeriesAction(input: PlayerInputMessage) {
  const action = input.type === 'GAME_ACTION' ? safeParse<SeriesAction>(input.payload?.actionJson) : null;
  return action?.type === 'SERIES' ? action : null;
}

/** 입력과 같은 원자적 갱신에 TV 원본, 공용 화면과 각자 폰의 선택을 담는다. */
function seriesSnapshot(host: HostAuthoritativeState, s: SeriesHostState, now: number): HostAuthoritativeState {
  const revision = (host.publicSnapshot.revision ?? 0) + 1;
  const privateOf = (role: PlayerRole): PrivatePlayerState => {
    const view = projectSeriesPrivate(s, role);
    const base = host.privateSnapshots[role];
    const canAct = s.phase === 'in-game' ? base.canAct : view.canAct;
    return {
      ...base, canAct, revision,
      allowedActions: s.phase === 'in-game' ? base.allowedActions : canAct ? ['GAME_ACTION'] : [],
      prompt: host.phase === 'engine' ? base.prompt : '결승전 · 휴대폰에서 진행해 주세요.',
      sessionId: host.publicSnapshot.sessionId ?? 0,
      seriesViewJson: JSON.stringify({ ...view, canAct }),
      error: null, updatedAt: now,
    };
  };
  return {
    ...host, seriesJson: JSON.stringify(s),
    publicSnapshot: {
      ...host.publicSnapshot,
      revision, seriesViewJson: JSON.stringify(projectSeriesPublic(s)),
      exitRequest: s.deadline !== null ? null : host.publicSnapshot.exitRequest ?? null,
      updatedAt: now,
    },
    privateSnapshots: { p1: privateOf('p1'), p2: privateOf('p2') },
  };
}

function applySeriesInput(host: HostAuthoritativeState, role: PlayerRole, a: SeriesAction, now: number) {
  const series = safeParse<SeriesHostState>(host.seriesJson);
  if (seriesInputError(series, role, a)) return host;
  if (a.command === 'LOBBY') return roomLobby(host, null, now);
  if (a.command === 'OPEN' || a.command === 'RESET') {
    const base = roomLobby(host, null, now);
    const sessionId = (host.publicSnapshot.sessionId ?? 0) + 1;
    const lobby = { ...base, publicSnapshot: { ...base.publicSnapshot, sessionId } };
    return seriesSnapshot(lobby, createSeries([host.roomCode, host.createdAt, sessionId].join('-')), now);
  }
  if (!series) return host;
  if (a.command === 'START_SET') {
    const gameId = series.lineup[series.currentSetIndex].gameId;
    const game = startEngineGame({
      ...host, selectedGame: gameId,
      publicSnapshot: { ...host.publicSnapshot, selectedGame: gameId },
    }, now);
    return game ? seriesSnapshot(game, { ...series, phase: 'in-game' }, now) : host;
  }
  if (a.command === 'SUBMIT_BAN' || a.command === 'SUBMIT_PICK') {
    const next = submitChoice(series, role, a.gameId, now);
    if (a.command === 'SUBMIT_BAN' && typeof a.profile === 'string' && /^[a-f0-9-]{36}$/.test(a.profile)) {
      next.profiles = { ...series.profiles, [role]: a.profile };
    }
    return seriesSnapshot(host, next, now);
  }
  return host;
}

// 시간은 TV가 관리한다. 복귀해도 이미 시작한 공개 시간을 다시 부여하지 않는다.
export function roomDeadline(host: HostAuthoritativeState | null): number | null {
  if (!host) return null;
  const series = safeParse<SeriesHostState>(host.seriesJson);
  if (series?.deadline != null) return series.deadline;
  if (host.phase !== 'engine') return null;
  const s = safeParse<{ revealUntil?: number; fold?: { decideBy?: number } }>(host.secretData?.engineJson);
  return s?.fold?.decideBy ?? s?.revealUntil ?? null;
}

export function advanceRoomClock(host: HostAuthoritativeState, now: number): HostAuthoritativeState {
  const deadline = roomDeadline(host);
  if (deadline == null || now < deadline) return host;
  if (safeParse<SeriesHostState>(host.seriesJson)?.deadline != null) return advanceSeriesClock(host, now);
  const round = safeParse<{round:number}>(host.secretData.engineJson)?.round;
  const action = host.selectedGame === 'hit-stay' ? { type: 'EXPIRE_HAND', round } : { type: 'END_REVEAL' };
  return applyEngineAction(host, 'display', JSON.stringify(action), now);
}

export function advanceSeriesClock(host: HostAuthoritativeState, now: number): HostAuthoritativeState {
  const series = safeParse<SeriesHostState>(host.seriesJson);
  if (!series) return host;
  const next = advanceSeries(series, now);
  if (next === series) return host;
  // 세트가 끝나면 엔진과 비공개 패를 비우고, 이전 판의 명령을 무효화한다.
  const base = host.phase === 'engine' ? roomLobby(host, null, now) : host;
  return seriesSnapshot(base, next, now);
}

/**
 * Authoritative DISPLAY-side validation for every incoming `/rooms/{code}/inputs/{p1|p2}` payload.
 * Never deletes inputs; uses `hostState.lastInputId[role]` to ignore already-processed inputs.
 */
export function validatePlayerInput(
  role: PlayerRole,
  input: PlayerInputMessage | null | undefined,
  hostState: HostAuthoritativeState
): InputValidationOutcome {
  if (!input || typeof input !== 'object') {
    return { status: 'invalid', reason: '입력 데이터 형식이 올바르지 않습니다.' };
  }

  if (typeof input.inputId !== 'string' || input.inputId.trim().length === 0) {
    return { status: 'invalid', reason: '유효하지 않은 입력 식별자(inputId)입니다.' };
  }

  // Deduplication check: ignore inputs already processed by DISPLAY
  if (hostState.lastInputId?.[role] === input.inputId) {
    return { status: 'duplicate' };
  }

  if (typeof input.type !== 'string' || input.type.trim().length === 0) {
    return { status: 'invalid', reason: '요청 액션 유형이 누락되었습니다.' };
  }

  if (typeof input.round !== 'number' || !Number.isInteger(input.round)) {
    return { status: 'invalid', reason: '라운드 번호는 정수여야 합니다.' };
  }

  const seriesAction = readSeriesAction(input);
  if ((hostState.seriesJson || seriesAction) && input.sessionId !== (hostState.publicSnapshot.sessionId ?? 0)) {
    return { status: 'duplicate' };
  }
  if (input.sessionId !== undefined && input.sessionId !== (hostState.publicSnapshot.sessionId ?? 0)) {
    // 양쪽에서 같은 게임이나 다음 경기 버튼을 동시에 눌러도 두 번째 입력은 조용히 무시한다.
    if (hostState.stage === 'lobby' && (input.type === 'RETURN_LOBBY' ||
        (input.type === 'SELECT_GAME' && input.payload?.gameId === hostState.selectedGame))) {
      return { status: 'duplicate' };
    }
    return { status: 'invalid', reason: '경기가 바뀌었습니다. 현재 화면을 확인해 주세요.' };
  }

  // 여기서 round는 입력 단계다. 각 종목 고유의 라운드와 턴은 gameViewJson에서 읽는다.
  if (input.type === 'GAME_ACTION' && !seriesAction && getEngine(hostState.selectedGame) &&
      (input.sessionId !== hostState.publicSnapshot.sessionId || input.round !== hostState.round)) {
    return { status: 'duplicate' };
  }

  const exit = readExitAction(input);
  if (exit) {
    const room = hostState.publicSnapshot;
    const request = room.exitRequest;
    if (input.sessionId !== room.sessionId || !canRequestExit(room)) return { status: 'duplicate' };
    if (exit.type === 'ASK_EXIT') return { status: request ? 'duplicate' : 'accepted' };
    if (!request || exit.id !== request.id) return { status: 'duplicate' };
    if (exit.accept === false || (exit.accept === true && request.by !== role)) {
      return { status: 'accepted' };
    }
    return { status: 'invalid', reason: '상대의 동의가 필요합니다.' };
  }

  if (seriesAction || hostState.seriesJson) {
    const series = safeParse<SeriesHostState>(hostState.seriesJson);
    if (seriesAction && (series || hostState.stage === 'lobby')) {
      const reason = seriesInputError(series, role, seriesAction);
      return reason ? { status: 'invalid', reason } : { status: 'accepted' };
    }
    if (seriesAction || series?.phase !== 'in-game' || input.type !== 'GAME_ACTION') {
      return { status: 'invalid', reason: '현재 결승전 단계에서 할 수 없는 동작이에요.' };
    }
  }

  if (input.type === 'RETURN_LOBBY') {
    return canReturnToLobby(hostState.publicSnapshot)
      ? { status: 'accepted' }
      : { status: 'invalid', reason: '경기가 끝나면 다음 게임을 고를 수 있습니다.' };
  }

  // Lobby utility actions are allowed in lobby stage
  if (hostState.stage === 'lobby') {
    if (input.type === 'SELECT_GAME') {
      const id = input.payload?.gameId;
      return typeof id === 'string' && Object.prototype.hasOwnProperty.call(MULTIPLAYER_ENGINES, id)
        ? { status: 'accepted' }
        : { status: 'invalid', reason: '선택할 수 없는 게임입니다.' };
    }
    if (input.type === 'READY_TOGGLE' && !hostState.selectedGame) {
      return { status: 'invalid', reason: '먼저 게임을 골라 주세요.' };
    }
    if (input.type === 'READY_TOGGLE' || input.type === 'UPDATE_NAME') {
      return { status: 'accepted' };
    }
    return {
      status: 'invalid',
      reason: '아직 게임이 시작되지 않았습니다. 두 사람 모두 준비를 눌러 주세요.',
    };
  }

  // 진짜 규칙 엔진 게임: 차례·범위 판정은 엔진이 담당
  if (input.type === 'GAME_ACTION' && getEngine(hostState.selectedGame)) {
    return hostState.stage === 'game'
      ? { status: 'accepted' }
      : { status: 'invalid', reason: '경기가 진행 중이 아닙니다.' };
  }

  // During active game: enforce round match
  if (input.round !== hostState.round) {
    return {
      status: 'invalid',
      reason: `라운드가 일치하지 않습니다. (현재 ${hostState.round}라운드)`,
    };
  }

  // Enforce turn ownership
  if (hostState.turn !== role && hostState.turn !== 'both') {
    return {
      status: 'invalid',
      reason: '현재 본인 차례가 아닙니다. 상대방의 차례가 끝날 때까지 기다려 주세요.',
    };
  }

  const playerPrivate = hostState.privateSnapshots[role];
  if (!playerPrivate.canAct) {
    return {
      status: 'invalid',
      reason: '이미 이번 단계의 행동을 완료했습니다.',
    };
  }

  if (
    playerPrivate.allowedActions.length > 0 &&
    !playerPrivate.allowedActions.includes(input.type)
  ) {
    return {
      status: 'invalid',
      reason: '현재 단계에서는 허용되지 않는 행동입니다.',
    };
  }

  // Numeric integer & bounds validation when configured
  const bounds = playerPrivate.numericBounds;
  if (bounds && input.payload && bounds.field in input.payload) {
    const rawVal = input.payload[bounds.field];
    if (
      typeof rawVal !== 'number' ||
      !Number.isFinite(rawVal) ||
      !Number.isInteger(rawVal)
    ) {
      return {
        status: 'invalid',
        reason: `${bounds.label} 값은 정수로만 입력할 수 있습니다.`,
      };
    }
    if (rawVal < bounds.min || rawVal > bounds.max) {
      return {
        status: 'invalid',
        reason: `${bounds.label} 범위(${bounds.min}~${bounds.max})를 벗어났습니다.`,
      };
    }
  }

  return { status: 'accepted' };
}

/**
 * Applies a validated multiplayer input on the authoritative DISPLAY host.
 * Supports lobby ready/name sync + synchronized secret-commitment / turn-based game rounds.
 */
export function applyValidatedInput(
  role: PlayerRole,
  input: PlayerInputMessage,
  hostState: HostAuthoritativeState,
  now: number = Date.now()
): HostAuthoritativeState {
  const nextLastInputId = {
    ...hostState.lastInputId,
    [role]: input.inputId,
  };

  const exit = readExitAction(input);
  if (exit) {
    if (exit.type === 'ANSWER_EXIT' && exit.accept === true) {
      return { ...roomLobby(hostState, null, now), lastInputId: nextLastInputId };
    }
    const exitRequest = exit.type === 'ASK_EXIT' ? { by: role, id: input.inputId } : null;
    return { ...hostState, lastInputId: nextLastInputId,
      publicSnapshot: { ...hostState.publicSnapshot, exitRequest, updatedAt: now } };
  }

  const seriesAction = readSeriesAction(input);
  if (seriesAction) {
    return { ...applySeriesInput(hostState, role, seriesAction, now), lastInputId: nextLastInputId };
  }

  if (input.type === 'RETURN_LOBBY') {
    return { ...roomLobby(hostState, hostState.selectedGame, now), lastInputId: nextLastInputId };
  }

  if (hostState.stage === 'lobby') {
    if (input.type === 'SELECT_GAME') {
      return { ...roomLobby(hostState, input.payload.gameId as GameId, now), lastInputId: nextLastInputId };
    }
    const prevReady = (hostState.secretData.ready as {
      p1: boolean;
      p2: boolean;
    }) ?? { p1: false, p2: false };

    if (input.type === 'READY_TOGGLE') {
      const nextReady = {
        ...prevReady,
        [role]: typeof input.payload?.ready === 'boolean' ? input.payload.ready : !prevReady[role],
      };
      if (nextReady.p1 && nextReady.p2) {
        const started = startEngineGame({ ...hostState, lastInputId: nextLastInputId }, now);
        if (started) return started;
      }
      return {
        ...hostState,
        lastInputId: nextLastInputId,
        secretData: {
          ...hostState.secretData,
          ready: nextReady,
        },
        publicSnapshot: {
          ...hostState.publicSnapshot,
          lastActionLog: `${hostState.publicSnapshot.names[role]}님이 ${
            nextReady[role] ? '준비 완료' : '준비 해제'
          }했습니다.`,
          gamePublic: {
            ...(hostState.publicSnapshot.gamePublic ?? {}),
            ready: nextReady,
          },
          updatedAt: now,
        },
        privateSnapshots: {
          ...hostState.privateSnapshots,
          [role]: {
            ...hostState.privateSnapshots[role],
            error: null,
            updatedAt: now,
          },
        },
      };
    }

    if (input.type === 'UPDATE_NAME') {
      const rawName =
        typeof input.payload.name === 'string'
          ? input.payload.name.trim().slice(0, 12)
          : '';
      const safeName =
        rawName || (role === 'p1' ? '플레이어 1' : '플레이어 2');
      return {
        ...hostState,
        lastInputId: nextLastInputId,
        publicSnapshot: {
          ...hostState.publicSnapshot,
          names: {
            ...hostState.publicSnapshot.names,
            [role]: safeName,
          },
          updatedAt: now,
        },
      };
    }
  }

  if (input.type === 'GAME_ACTION') {
    const applied = applyEngineAction(hostState, role, input.payload?.actionJson, now);
    return { ...applied, lastInputId: nextLastInputId };
  }

  // Active game secret-number / bid commitment turn handler (works across all hidden-info rounds)
  if (input.type === 'SUBMIT_SECRET_VALUE') {
    const val = Number(input.payload.value);
    const prevCommitted =
      (hostState.secretData.committed as Record<string, number>) ?? {};
    const nextCommitted = { ...prevCommitted, [role]: val };

    const bothCommitted =
      typeof nextCommitted.p1 === 'number' &&
      typeof nextCommitted.p2 === 'number';

    if (!bothCommitted) {
      const waitingFor: PlayerRole = role === 'p1' ? 'p2' : 'p1';
      return {
        ...hostState,
        lastInputId: nextLastInputId,
        secretData: {
          ...hostState.secretData,
          committed: nextCommitted,
        },
        publicSnapshot: {
          ...hostState.publicSnapshot,
          statusBanner: `${hostState.publicSnapshot.names[role]} 선택 완료! ${hostState.publicSnapshot.names[waitingFor]}의 선택을 기다리는 중...`,
          lastActionLog: `${hostState.publicSnapshot.names[role]}님이 비밀 선택을 제출했습니다.`,
          gamePublic: {
            ...(hostState.publicSnapshot.gamePublic ?? {}),
            submitted: {
              p1: typeof nextCommitted.p1 === 'number',
              p2: typeof nextCommitted.p2 === 'number',
            },
          },
          updatedAt: now,
        },
        privateSnapshots: {
          ...hostState.privateSnapshots,
          [role]: {
            ...hostState.privateSnapshots[role],
            canAct: false,
            secretLabel: '제출 완료한 비밀 선택',
            secretValue: val,
            prompt: '상대방의 선택이 완료되면 공용 화면에서 동시에 공개됩니다.',
            error: null,
            updatedAt: now,
          },
        },
      };
    }

    // Both submitted -> resolve round cleanly on DISPLAY
    const p1Val = nextCommitted.p1;
    const p2Val = nextCommitted.p2;
    const nextScores = { ...hostState.publicSnapshot.scores };
    let roundLog = `동시 공개! ${hostState.publicSnapshot.names.p1}(${p1Val}) vs ${hostState.publicSnapshot.names.p2}(${p2Val}) — 무승부`;
    if (p1Val > p2Val) {
      nextScores.p1 += 1;
      roundLog = `동시 공개! ${hostState.publicSnapshot.names.p1}(${p1Val}) 승! (+1점)`;
    } else if (p2Val > p1Val) {
      nextScores.p2 += 1;
      roundLog = `동시 공개! ${hostState.publicSnapshot.names.p2}(${p2Val}) 승! (+1점)`;
    }

    const nextRound = hostState.round + 1;
    const isFinished = nextScores.p1 >= 3 || nextScores.p2 >= 3;
    const winnerRole: PlayerRole | null = isFinished
      ? nextScores.p1 > nextScores.p2
        ? 'p1'
        : 'p2'
      : null;

    const nextPieces = { ...hostState.publicSnapshot.pieces };
    if (winnerRole) {
      nextPieces[winnerRole] += 1;
    }

    return {
      ...hostState,
      stage: isFinished ? 'result' : 'game',
      round: isFinished ? hostState.round : nextRound,
      phase: isFinished ? 'match-finished' : 'secret-commit',
      turn: isFinished ? null : 'both',
      lastInputId: nextLastInputId,
      secretData: {
        ...hostState.secretData,
        committed: {},
        lastReveal: { p1: p1Val, p2: p2Val },
      },
      publicSnapshot: {
        ...hostState.publicSnapshot,
        stage: isFinished ? 'result' : 'game',
        round: isFinished ? hostState.round : nextRound,
        phase: isFinished ? 'match-finished' : 'secret-commit',
        turn: isFinished ? null : 'both',
        scores: nextScores,
        pieces: nextPieces,
        winnerRole,
        statusBanner: isFinished
          ? `${hostState.publicSnapshot.names[winnerRole!]} 최종 승리! (+1 피스)`
          : `${nextRound}라운드 시작 — 각자 폰에서 비밀 숫자를 선택하세요.`,
        lastActionLog: roundLog,
        gamePublic: {
          ...(hostState.publicSnapshot.gamePublic ?? {}),
          submitted: { p1: false, p2: false },
          lastReveal: { p1: p1Val, p2: p2Val },
        },
        updatedAt: now,
      },
      privateSnapshots: {
        p1: {
          canAct: !isFinished,
          prompt: isFinished
            ? '경기가 종료되었습니다. 공용 화면에서 결과를 확인하세요.'
            : `${nextRound}라운드 비밀 숫자(1~10)를 선택해 제출하세요.`,
          allowedActions: isFinished ? [] : ['SUBMIT_SECRET_VALUE'],
          numericBounds: isFinished
            ? null
            : { field: 'value', min: 1, max: 10, label: '비밀 숫자' },
          secretLabel: '직전 라운드 공개',
          secretValue: p1Val,
          error: null,
          updatedAt: now,
        },
        p2: {
          canAct: !isFinished,
          prompt: isFinished
            ? '경기가 종료되었습니다. 공용 화면에서 결과를 확인하세요.'
            : `${nextRound}라운드 비밀 숫자(1~10)를 선택해 제출하세요.`,
          allowedActions: isFinished ? [] : ['SUBMIT_SECRET_VALUE'],
          numericBounds: isFinished
            ? null
            : { field: 'value', min: 1, max: 10, label: '비밀 숫자' },
          secretLabel: '직전 라운드 공개',
          secretValue: p2Val,
          error: null,
          updatedAt: now,
        },
      },
    };
  }

  return {
    ...hostState,
    lastInputId: nextLastInputId,
  };
}

/* ------------------------------------------------------------------ */
/* 실시간 게임 엔진 (게임별 진짜 규칙) 연동                              */
/* ------------------------------------------------------------------ */

const ENGINE_STATE_KEY = 'engineJson';

function engineErrorNotice(message: string, now: number) {
  return { id: `engine-${now}-${Math.random().toString(36).slice(2, 6)}`, message, ts: now };
}

/** 엔진 상태를 공용/개인 스냅샷으로 투영 (경기 종료 시 결과 단계로 전환, 승자 +1 피스) */
export function projectEngineState(
  host: HostAuthoritativeState,
  engineState: unknown,
  now: number,
  log: string | null,
  wasFinished = false
): HostAuthoritativeState {
  const engine = getEngine(host.selectedGame);
  if (!engine) return host;
  const names = host.publicSnapshot.names;
  const outcome = engine.outcome(engineState);
  const finished = Boolean(outcome);
  const view = engine.publicView(engineState);
  const peak = host.selectedGame === 'hit-stay'
    ? hitPeak(view as HSPublicView, safeParse<Peak>(host.secretData?.peakJson)) : null;
  const moment: DecisiveMoment | null = outcome && host.selectedGame
    ? peak?.moment ?? finalMoment(host.selectedGame, view, outcome.winner) ?? {
      gameId: host.selectedGame, actor: outcome.winner, badge: '최종 결과',
      headline: outcome.summary, metrics: [{ label: '세트 승리', value: '+1피스' }],
      commentary: '공개된 경기 결과입니다.',
    } : null;
  const pieces = { ...host.publicSnapshot.pieces };
  if (outcome && !wasFinished) pieces[outcome.winner] += 1;
  const stage = finished ? 'result' : 'game';
  const turn = finished ? null : engine.turn(engineState);
  const banner = engine.banner(engineState, names);
  const revision = (host.publicSnapshot.revision ?? 0) + 1;
  // 동시 제출에서 먼저 들어온 한 건은 상대의 같은 단계 입력을 무효화하지 않는다.
  const pending = host.turn === 'both' && (turn === 'p1' || turn === 'p2');
  const simultaneous = wasFinished
    ? host.publicSnapshot.simultaneous ?? (turn === 'both')
    : turn === 'both' || pending;
  const round = wasFinished || pending || host.phase !== 'engine' ? host.round : host.round + 1;

  const privateOf = (role: PlayerRole): PrivatePlayerState => ({
    sessionId: host.publicSnapshot.sessionId ?? 0, revision,
    canAct: turn === 'both' || turn === role,
    prompt: banner,
    allowedActions: finished ? [] : ['GAME_ACTION'],
    secretLabel: null,
    secretValue: null,
    numericBounds: null,
    error: null,
    gameViewJson: JSON.stringify(engine.privateView(engineState, role)),
    updatedAt: now,
  });

  return {
    ...host,
    stage, round,
    phase: 'engine',
    turn,
    secretData: { ...host.secretData, ...(peak ? { peakJson: JSON.stringify(peak) } : {}), [ENGINE_STATE_KEY]: JSON.stringify(engineState) },
    publicSnapshot: {
      ...host.publicSnapshot,
      stage, round, revision, simultaneous,
      phase: 'engine',
      turn,
      exitRequest: finished || drawnView(view) ? null : host.publicSnapshot.exitRequest ?? null,
      scores: engine.scores(engineState),
      pieces,
      winnerRole: outcome?.winner ?? null,
      statusBanner: outcome ? `${names[outcome.winner]} 최종 승리! (+1 피스) · ${outcome.summary}` : banner,
      lastActionLog: log ?? host.publicSnapshot.lastActionLog,
      gameViewJson: JSON.stringify(view),
      momentJson: moment ? JSON.stringify(moment) : null,
      updatedAt: now,
    },
    privateSnapshots: { p1: privateOf('p1'), p2: privateOf('p2') },
  };
}

/** 공용 화면에서 선택한 게임을 진짜 규칙 엔진으로 시작 */
export function startEngineGame(host: HostAuthoritativeState, now: number = Date.now()): HostAuthoritativeState | null {
  const engine = getEngine(host.selectedGame);
  if (!engine) return null;
  const state = engine.init(host.publicSnapshot.names);
  if (host.nextHider && host.selectedGame === 'gradation') state.nextHider = host.nextHider;
  if (host.seriesJson && host.selectedGame === 'card-janggi') state.targetWins = 1;
  return projectEngineState(
    {
      ...host,
      round: 1,
      secretData: {},
      publicSnapshot: {
        ...host.publicSnapshot,
        exitRequest: null,
        sessionId: (host.publicSnapshot.sessionId ?? 0) + 1,
        round: 1,
        winnerRole: null,
        gamePublic: null,
      },
    },
    state,
    now,
    '경기를 시작했습니다.'
  );
}

// 이전 버전에서 저장한 화면도 현재의 비공개 정보 처리 방식으로 다시 만든다.
export function restoreEngineViews(host: HostAuthoritativeState): HostAuthoritativeState {
  const now = Date.now();
  const state = host.phase === 'engine' ? safeParse(host.secretData?.[ENGINE_STATE_KEY]) : null;
  const restored = state === null ? host : projectEngineState(host, state, now, null, true);
  const series = safeParse<SeriesHostState>(host.seriesJson);
  return advanceRoomClock(series ? seriesSnapshot(restored, series, now) : restored, now);
}

/** 폰(p1/p2) 또는 공용 화면의 게임 행동을 엔진에 적용 */
export function applyEngineAction(
  host: HostAuthoritativeState,
  actor: PlayerRole | 'display',
  actionJson: unknown,
  now: number = Date.now()
): HostAuthoritativeState {
  const engine = getEngine(host.selectedGame);
  const current = safeParse<unknown>(host.secretData[ENGINE_STATE_KEY]);
  const fail = (message: string): HostAuthoritativeState => {
    if (actor === 'display') return host;
    return {
      ...host,
      privateSnapshots: {
        ...host.privateSnapshots,
        [actor]: { ...host.privateSnapshots[actor], error: engineErrorNotice(message, now), updatedAt: now },
      },
    };
  };
  if (!engine || current === null) return fail('게임이 진행 중이 아닙니다.');
  if (engine.outcome(current)) return fail('이미 끝난 경기입니다.');
  const action = safeParse<unknown>(actionJson);
  if (!action || typeof action !== 'object') return fail('행동 형식이 올바르지 않습니다.');
  const series = safeParse<SeriesHostState>(host.seriesJson);
  if (series && (series.phase !== 'in-game' ||
      (actor === 'display' && !['ADVANCE_REVEAL', 'EXPIRE_HAND', 'END_REVEAL'].includes((action as { type: string }).type)))) return host;
  // 클라이언트가 형식이 맞지 않는 행동을 보내도 호스트의 입력 처리를 중단하지 않는다.
  let res: ReturnType<typeof engine.apply>;
  try {
    res = engine.apply(current, actor, action, Math.random, now);
  } catch {
    return fail('유효하지 않은 게임 입력입니다.');
  }
  if ('error' in res) return fail(res.error);
  const projected = projectEngineState(host, res.state, now, res.log ?? null);
  if (host.selectedGame === 'gradation' && res.state.phase === 'tie-decision' && res.state.sd.duel) {
    projected.nextHider = res.state.sd.duel.hider === 'p1' ? 'p2' : 'p1';
  }
  if (!series) return projected;
  const result = engine.outcome(res.state) ?? (isDraw(projected.publicSnapshot) ? 'draw' : null);
  const next = result ? finishSet(series, result, now,
    safeParse<DecisiveMoment>(projected.publicSnapshot.momentJson)) : series;
  // 세트 승리 1피스는 projectEngineState에서 이미 지급했다. 우승으로 전환될 때만 추가 정산한다.
  if (next.seriesWinner && !series.seriesWinner && next.bonus) {
    projected.publicSnapshot.pieces[next.seriesWinner] += next.bonus;
    projected.publicSnapshot.statusBanner = `${projected.publicSnapshot.names[next.seriesWinner]} 우승 · 세트 +1피스 · 우승 +${next.bonus}피스`;
  }
  return seriesSnapshot(projected, next, now);
}
