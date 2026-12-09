import test from 'node:test';
import assert from 'node:assert/strict';
import { equationEngine as E, type EQState } from './engine';
import { generateRandomEquation, validateEquation } from '../logic';

function ok(r: ReturnType<typeof E.apply>): EQState {
  if ('error' in r) throw new Error(r.error);
  return r.state;
}

test('secrets, alternating guesses, last chance and finish', () => {
  const a = generateRandomEquation();
  const b = generateRandomEquation();
  assert.ok(validateEquation(a).valid && validateEquation(b).valid);
  let s = E.init({ p1: 'a', p2: 'b' });
  assert.ok('error' in E.apply(s, 'p1', { type: 'SECRET', equation: '123456789' }));
  s = ok(E.apply(s, 'p1', { type: 'SECRET', equation: a }));
  s = ok(E.apply(s, 'p2', { type: 'SECRET', equation: b }));
  assert.equal(s.phase, 'playing');
  assert.ok('error' in E.apply(s, 'p2', { type: 'GUESS', guess: a }));
  s = ok(E.apply(s, 'p1', { type: 'GUESS', guess: a === b ? generateRandomEquation() : a }));
  assert.equal(s.turn, 'p2');
  s = ok(E.apply(s, 'p2', { type: 'GUESS', guess: b === a ? a : b }));
  assert.equal(s.turn, 'p1');
  s = ok(E.apply(s, 'p1', { type: 'GUESS', guess: b }));
  assert.ok(s.awaitingLastChance);
  s = ok(E.apply(s, 'p2', { type: 'GUESS', guess: b === a ? generateRandomEquation() : b }));
  assert.ok(E.outcome(s)?.winner === 'p1' || s.phase === 'draw');
  const pv = E.publicView(s) as { secrets: unknown };
  assert.ok(pv.secrets);
});
