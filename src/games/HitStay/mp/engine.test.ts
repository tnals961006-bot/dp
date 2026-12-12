import test from 'node:test';
import assert from 'node:assert/strict';
import { hitStayEngine as E, type HSState } from './engine';

function seeded(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}
function ok(r: ReturnType<typeof E.apply>): HSState {
  if ('error' in r) throw new Error(r.error);
  return r.state;
}

test('roll deals, collects ante and hides face-down cards publicly', () => {
  let s = E.init({ p1: 'a', p2: 'b' });
  assert.ok('error' in E.apply(s, 'p2', { type: 'ROLL' }), 'only first mover or display rolls');
  s = ok(E.apply(s, 'display', { type: 'ROLL' }, seeded(3)));
  assert.equal(s.phase, 'betting-1');
  assert.equal(s.pot, 2);
  assert.deepEqual(s.chips, { p1: 29, p2: 29 });
  const pv = E.publicView(s) as { hands: { p1: { value: number | null }[] } };
  assert.notEqual(pv.hands.p1[0].value, null);
  assert.equal(pv.hands.p1[1].value, null);
  const priv = E.privateView(s, 'p1') as { hand: { value: number }[] };
  assert.equal(typeof priv.hand[1].value, 'number');
});

test('betting, hit/stay, showdown and fold flows', () => {
  let s = ok(E.apply(E.init({ p1: 'a', p2: 'b' }), 'p1', { type: 'ROLL' }, seeded(7)));
  assert.ok('error' in E.apply(s, 'p2', { type: 'CALL' }), 'turn enforced');
  s = ok(E.apply(s, 'p1', { type: 'RAISE', amount: 3 }));
  assert.equal(s.turn, 'p2');
  s = ok(E.apply(s, 'p2', { type: 'CALL' }));
  assert.equal(s.phase, 'hit-stay');
  assert.equal(s.pot, 8);
  s = ok(E.apply(s, 'p1', { type: 'HIT' }));
  assert.equal(s.hands.p1.length, 4);
  s = ok(E.apply(s, 'p2', { type: 'STAY' }));
  assert.equal(s.turn, 'p1', 'p1 keeps acting after p2 stayed');
  s = ok(E.apply(s, 'p1', { type: 'STAY' }));
  assert.equal(s.phase, 'betting-2');
  s = ok(E.apply(s, 'p1', { type: 'CALL' }));
  s = ok(E.apply(s, 'p2', { type: 'CALL' }));
  assert.equal(s.phase, 'showdown');
  assert.equal(s.chips.p1 + s.chips.p2 + s.carry, 60, 'chips conserved');
  s = ok(E.apply(s, 'display', { type: 'FINISH_ROUND' }));
  assert.equal(s.round, 2);
  s = ok(E.apply(s, 'p2', { type: 'ROLL' }, seeded(9)));
  assert.equal(s.turn, 'p2');
  s = ok(E.apply(s, 'p2', { type: 'FOLD' }));
  assert.equal(s.phase, 'fold-result');
  assert.equal(s.chips.p1 + s.chips.p2 + s.carry, 60);
});

test('match ends after 5 rounds with a winner or sudden death', () => {
  let s = E.init({ p1: 'a', p2: 'b' });
  const rng = seeded(11);
  for (let i = 0; i < 12 && !E.outcome(s); i++) {
    if (s.phase === 'tie-decision') s = ok(E.apply(s, 'display', { type: 'SUDDEN' }));
    s = ok(E.apply(s, 'display', { type: 'ROLL' }, rng));
    s = ok(E.apply(s, s.turn, { type: 'FOLD' }));
    s = ok(E.apply(s, s.fold!.winner, { type: 'KEEP_HAND', round: s.round }));
    s = ok(E.apply(s, 'display', { type: 'FINISH_ROUND' }));
  }
  assert.ok(E.outcome(s));
});
