import test from 'node:test';
import assert from 'node:assert/strict';
import { gradationEngine as E, type GradState } from './engine';

const A = [0, 1, 3, 4, 6, 8, 8]; // sum 30
const B = [1, 2, 3, 4, 5, 6, 7]; // sum 28

function ok(r: ReturnType<typeof E.apply>): GradState {
  if ('error' in r) throw new Error(r.error);
  return r.state;
}

function reveal(s: GradState) {
  assert.ok(s.revealUntil);
  assert.ok('error' in E.apply(s, 'p1', { type: 'END_REVEAL' }, Math.random, s.revealUntil!));
  assert.ok('error' in E.apply(s, 'display', { type: 'END_REVEAL' }, Math.random, s.revealUntil! - 1));
  return ok(E.apply(s, 'display', { type: 'END_REVEAL' }, Math.random, s.revealUntil!));
}

test('setup is simultaneous and validated', () => {
  let s = E.init({ p1: 'a', p2: 'b' });
  assert.ok('error' in E.apply(s, 'p1', { type: 'SETUP', arrangement: [9, 9, 9, 9, 9, 9, 9] }));
  s = ok(E.apply(s, 'p2', { type: 'SETUP', arrangement: B }));
  assert.equal(s.phase, 'setup');
  s = ok(E.apply(s, 'p1', { type: 'SETUP', arrangement: A }));
  assert.equal(s.phase, 'turn-first');
  assert.equal(E.turn(s), 'p1');
});

test('turn order, hidden values, scoring and full match to finish', () => {
  let s = E.init({ p1: 'a', p2: 'b' });
  s = ok(E.apply(s, 'p1', { type: 'SETUP', arrangement: A }));
  s = ok(E.apply(s, 'p2', { type: 'SETUP', arrangement: B }));
  assert.ok('error' in E.apply(s, 'p2', { type: 'PICK', slot: 0 }), 'p2 cannot move first in round 1');
  s = ok(E.apply(s, 'p1', { type: 'PICK', slot: 6 })); // 8
  const pv = E.publicView(s) as { firstPick: { value: number | null } };
  assert.equal(pv.firstPick.value, null, 'value hidden before reveal');
  assert.ok('error' in E.apply(s, 'p1', { type: 'PICK', slot: 5 }));
  s = ok(E.apply(s, 'p2', { type: 'PICK', slot: 0 })); // 1
  assert.equal(s.phase, 'round-reveal');
  assert.deepEqual(s.scores, { p1: 1, p2: 0 });
  s = ok(E.apply(reveal(s), 'display', { type: 'NEXT' }));
  assert.equal(E.turn(s), 'p2', 'round 2 first mover is p2');
  assert.ok('error' in E.apply(s, 'p2', { type: 'PICK', slot: 0 }), 'used slot rejected');
  // play remaining rounds with slots in order
  const p1Slots = [0, 1, 2, 3, 4, 5];
  const p2Slots = [1, 2, 3, 4, 5, 6];
  for (let r = 2; r <= 7; r++) {
    const first = r % 2 === 1 ? 'p1' : 'p2';
    const second = first === 'p1' ? 'p2' : 'p1';
    const take = (role: 'p1' | 'p2') => (role === 'p1' ? p1Slots : p2Slots).shift()!;
    s = ok(E.apply(s, first, { type: 'PICK', slot: take(first) }));
    s = ok(E.apply(s, second, { type: 'PICK', slot: take(second) }));
    s = ok(E.apply(reveal(s), 'p1', { type: 'NEXT' }));
  }
  assert.ok(['finished', 'tie-decision'].includes(s.phase));
  if (s.phase === 'finished') assert.ok(E.outcome(s));
});

test('sudden death resolves ties', () => {
  let s: GradState = { ...E.init({ p1: 'a', p2: 'b' }), phase: 'tie-decision' };
  s = ok(E.apply(s, 'display', { type: 'START_SD' }));
  s = ok(E.apply(s, 'p1', { type: 'SD_PICK', value: 4 }));
  assert.equal((E.publicView(s) as { sd: { values: unknown } }).sd.values, null);
  s = ok(E.apply(s, 'p2', { type: 'SD_PICK', value: 4 }));
  s = ok(E.apply(reveal(s), 'display', { type: 'SD_NEXT' }));
  assert.equal(s.phase, 'sd-commit');
  assert.equal(s.sd.round, 2);
  s = ok(E.apply(s, 'p1', { type: 'SD_PICK', value: 2 }));
  s = ok(E.apply(s, 'p2', { type: 'SD_PICK', value: 7 }));
  s = ok(E.apply(reveal(s), 'display', { type: 'SD_NEXT' }));
  assert.equal(E.outcome(s)?.winner, 'p2');
});
