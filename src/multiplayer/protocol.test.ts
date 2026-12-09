import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROOM_TTL_MS,
  applyValidatedInput,
  createInitialHostState,
  generateRoomCode,
  isFirebaseConfigReady,
  isRoomSlotAvailable,
  isValidRoomCode,
  roomPaths,
  validatePlayerInput,
} from './protocol';

test('room code generation, validation, and 12-hour TTL availability check work accurately', () => {
  for (let i = 0; i < 50; i++) {
    const code = generateRoomCode();
    assert.equal(isValidRoomCode(code), true);
    assert.equal(code.length, 4);
  }
  assert.equal(isValidRoomCode('123'), false);
  assert.equal(isValidRoomCode('12ab'), false);

  const now = 1_750_000_000_000;
  assert.equal(isRoomSlotAvailable(null, now), true);
  assert.equal(isRoomSlotAvailable(undefined, now), true);
  // Active room created 11h 59m ago -> NOT available (must re-roll)
  assert.equal(isRoomSlotAvailable(now - (ROOM_TTL_MS - 60_000), now), false);
  // Expired room created exactly 12h ago -> available to overwrite
  assert.equal(isRoomSlotAvailable(now - ROOM_TTL_MS, now), true);
  assert.equal(isRoomSlotAvailable(now - ROOM_TTL_MS - 5000, now), true);
});

test('roomPaths enforces exact isolated RTDB paths with no root list path', () => {
  const p = roomPaths('4829');
  assert.equal(p.createdAt, 'rooms/4829/createdAt');
  assert.equal(p.hostState, 'rooms/4829/hostState');
  assert.equal(p.publicState, 'rooms/4829/publicState');
  assert.equal(p.presenceRoot, 'rooms/4829/presence');
  assert.equal(p.presenceOf('p1'), 'rooms/4829/presence/p1');
  assert.equal(p.privateOf('p2'), 'rooms/4829/private/p2');
  assert.equal(p.privateErrorOf('p1'), 'rooms/4829/private/p1/error');
  assert.equal(p.inputOf('p1'), 'rooms/4829/inputs/p1');
});

test('validatePlayerInput deduplicates lastInputId and validates turn, round, integer, and bounds', () => {
  const base = createInitialHostState({
    roomCode: '7777',
    createdAt: 1000,
    penalty: '설거지',
    names: { p1: '지민', p2: '수호' },
    pieces: { p1: 0, p2: 0 },
    selectedGame: 'gradation',
  });

  // Transition into Round 1 active secret-commit game
  const activeHost = {
    ...base,
    stage: 'game' as const,
    round: 1,
    phase: 'secret-commit',
    turn: 'p1' as const,
    lastInputId: { p1: 'p1-prev', p2: null },
    privateSnapshots: {
      p1: {
        ...base.privateSnapshots.p1,
        canAct: true,
        allowedActions: ['SUBMIT_SECRET_VALUE'],
        numericBounds: { field: 'value', min: 1, max: 10, label: '비밀 숫자' },
      },
      p2: {
        ...base.privateSnapshots.p2,
        canAct: true,
        allowedActions: ['SUBMIT_SECRET_VALUE'],
        numericBounds: { field: 'value', min: 1, max: 10, label: '비밀 숫자' },
      },
    },
  };

  // Duplicate inputId is ignored safely without error
  assert.equal(
    validatePlayerInput(
      'p1',
      { inputId: 'p1-prev', type: 'SUBMIT_SECRET_VALUE', payload: { value: 5 }, round: 1, ts: 2000 },
      activeHost
    ).status,
    'duplicate'
  );

  // Wrong turn rejected
  const wrongTurn = validatePlayerInput(
    'p2',
    { inputId: 'p2-1', type: 'SUBMIT_SECRET_VALUE', payload: { value: 5 }, round: 1, ts: 2001 },
    activeHost
  );
  assert.equal(wrongTurn.status, 'invalid');
  assert.match(wrongTurn.reason ?? '', /차례/);

  // Wrong round rejected
  const wrongRound = validatePlayerInput(
    'p1',
    { inputId: 'p1-2', type: 'SUBMIT_SECRET_VALUE', payload: { value: 5 }, round: 2, ts: 2002 },
    activeHost
  );
  assert.equal(wrongRound.status, 'invalid');
  assert.match(wrongRound.reason ?? '', /라운드/);

  // Non-integer value rejected
  const nonInt = validatePlayerInput(
    'p1',
    { inputId: 'p1-3', type: 'SUBMIT_SECRET_VALUE', payload: { value: 3.5 }, round: 1, ts: 2003 },
    activeHost
  );
  assert.equal(nonInt.status, 'invalid');
  assert.match(nonInt.reason ?? '', /정수/);

  // Out-of-bounds value rejected
  const outOfBounds = validatePlayerInput(
    'p1',
    { inputId: 'p1-4', type: 'SUBMIT_SECRET_VALUE', payload: { value: 15 }, round: 1, ts: 2004 },
    activeHost
  );
  assert.equal(outOfBounds.status, 'invalid');
  assert.match(outOfBounds.reason ?? '', /범위/);

  // Valid input accepted
  const ok = validatePlayerInput(
    'p1',
    { inputId: 'p1-5', type: 'SUBMIT_SECRET_VALUE', payload: { value: 7 }, round: 1, ts: 2005 },
    activeHost
  );
  assert.equal(ok.status, 'accepted');
});

test('applyValidatedInput updates lastInputId without deleting inputs and resolves dual secret commit', () => {
  const base = createInitialHostState({
    roomCode: '3030',
    createdAt: 1000,
    penalty: '야식 쏘기',
    names: { p1: 'P1', p2: 'P2' },
    pieces: { p1: 0, p2: 0 },
    selectedGame: 'gradation',
  });

  const gameHost = {
    ...base,
    stage: 'game' as const,
    round: 1,
    phase: 'secret-commit',
    turn: 'both' as const,
    publicSnapshot: {
      ...base.publicSnapshot,
      stage: 'game' as const,
      round: 1,
      phase: 'secret-commit',
      turn: 'both' as const,
    },
    privateSnapshots: {
      p1: {
        ...base.privateSnapshots.p1,
        canAct: true,
        allowedActions: ['SUBMIT_SECRET_VALUE'],
        numericBounds: { field: 'value', min: 1, max: 10, label: '비밀 숫자' },
      },
      p2: {
        ...base.privateSnapshots.p2,
        canAct: true,
        allowedActions: ['SUBMIT_SECRET_VALUE'],
        numericBounds: { field: 'value', min: 1, max: 10, label: '비밀 숫자' },
      },
    },
  };

  const afterP1 = applyValidatedInput(
    'p1',
    { inputId: 'in-p1-1', type: 'SUBMIT_SECRET_VALUE', payload: { value: 8 }, round: 1, ts: 2000 },
    gameHost,
    2000
  );
  assert.equal(afterP1.lastInputId.p1, 'in-p1-1');
  assert.equal(afterP1.privateSnapshots.p1.canAct, false);
  assert.equal(afterP1.round, 1);

  const afterP2 = applyValidatedInput(
    'p2',
    { inputId: 'in-p2-1', type: 'SUBMIT_SECRET_VALUE', payload: { value: 4 }, round: 1, ts: 2500 },
    afterP1,
    2500
  );
  assert.equal(afterP2.lastInputId.p2, 'in-p2-1');
  assert.equal(afterP2.publicSnapshot.scores.p1, 1);
  assert.equal(afterP2.publicSnapshot.scores.p2, 0);
  assert.equal(afterP2.round, 2);
});

test('isFirebaseConfigReady detects placeholder values vs real config accurately', () => {
  assert.equal(
    isFirebaseConfigReady({
      apiKey: 'YOUR_API_KEY',
      databaseURL: 'https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com',
      projectId: 'YOUR_PROJECT_ID',
      appId: 'YOUR_APP_ID',
    }),
    false
  );

  assert.equal(
    isFirebaseConfigReady({
      apiKey: 'AIzaSyRealExampleKey12345',
      databaseURL: 'https://my-game-rtdb.asia-southeast1.firebasedatabase.app',
      projectId: 'my-game-12345',
      appId: '1:1234567890:web:abcdef123456',
    }),
    true
  );
});
