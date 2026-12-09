import type { GameId } from '../games/types';
import type {
  HostAuthoritativeState,
  InputValidationOutcome,
  PlayerInputMessage,
  PlayerRole,
  PrivatePlayerState,
  PublicRoomState,
} from './types';

/** 12 hours in milliseconds: active rooms within 12h are never overwritten */
export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;

export const MP_SESSION_STORAGE_KEY = 'hdp_multiplayer_session_v1';

/**
 * Exact Firebase Realtime Database path builders enforcing strict role isolation:
 * - Never exposes `/rooms` list path.
 * - Phones (`p1`/`p2`) ONLY write `inputs/{role}` & `presence/{role}`.
 * - Phones (`p1`/`p2`) ONLY subscribe to `publicState`, `presence`, and `private/{role}`.
 * - `DISPLAY` ONLY writes `createdAt`, `hostState`, `publicState`, and `private/{p1|p2}`.
 */
export function roomPaths(code: string) {
  const safeCode = code.trim();
  return {
    createdAt: `rooms/${safeCode}/createdAt`,
    hostState: `rooms/${safeCode}/hostState`,
    publicState: `rooms/${safeCode}/publicState`,
    presenceRoot: `rooms/${safeCode}/presence`,
    presenceOf: (role: PlayerRole) => `rooms/${safeCode}/presence/${role}`,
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
  penalty: string;
  names: { p1: string; p2: string };
  pieces: { p1: number; p2: number };
  selectedGame?: GameId | null;
}): HostAuthoritativeState {
  const now = params.createdAt;
  const publicSnapshot: PublicRoomState = {
    roomCode: params.roomCode,
    stage: 'lobby',
    selectedGame: params.selectedGame ?? null,
    penalty: params.penalty,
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

  const basePrivate = (role: PlayerRole): PrivatePlayerState => ({
    canAct: true,
    prompt:
      role === 'p1'
        ? '공용 화면(DISPLAY)에서 게임을 선택하고 시작할 때까지 대기해 주세요.'
        : '공용 화면(DISPLAY)에서 게임을 선택하고 시작할 때까지 대기해 주세요.',
    allowedActions: ['READY_TOGGLE', 'UPDATE_NAME'],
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
    penalty: params.penalty,
    round: 0,
    phase: 'waiting-players',
    turn: null,
    lastInputId: { p1: null, p2: null },
    secretData: {
      ready: { p1: false, p2: false },
    },
    publicSnapshot,
    privateSnapshots: {
      p1: basePrivate('p1'),
      p2: basePrivate('p2'),
    },
  };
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
  if (hostState.lastInputId[role] === input.inputId) {
    return { status: 'duplicate' };
  }

  if (typeof input.type !== 'string' || input.type.trim().length === 0) {
    return { status: 'invalid', reason: '요청 액션 유형이 누락되었습니다.' };
  }

  if (typeof input.round !== 'number' || !Number.isInteger(input.round)) {
    return { status: 'invalid', reason: '라운드 번호는 정수여야 합니다.' };
  }

  // Lobby utility actions are allowed in lobby stage
  if (hostState.stage === 'lobby') {
    if (input.type === 'READY_TOGGLE' || input.type === 'UPDATE_NAME') {
      return { status: 'accepted' };
    }
    return {
      status: 'invalid',
      reason: '아직 게임이 시작되지 않았습니다. 공용 화면에서 게임을 시작해 주세요.',
    };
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

  if (hostState.stage === 'lobby') {
    const prevReady = (hostState.secretData.ready as {
      p1: boolean;
      p2: boolean;
    }) ?? { p1: false, p2: false };

    if (input.type === 'READY_TOGGLE') {
      const nextReady = {
        ...prevReady,
        [role]: !prevReady[role],
      };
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
