import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EQUATION_LENGTH,
  computeKeypadStates,
  evaluateGuess,
  generateRandomEquation,
  validateEquation,
} from './logic';
import type { GuessEntry } from './types';

test('validateEquation accepts valid 9-char equations with ^, ×, ÷, +, -, and chained =', () => {
  const validCases = [
    '2^3+1=3×3',
    '100-25=75',
    '2×3=6=1+5',
    '0+12+3=15',
    '48÷6+7=15',
    '2^3^2=512',
    '1÷3×3=1+0',
  ];

  for (const eq of validCases) {
    const res = validateEquation(eq);
    assert.equal(res.valid, true, `Expected valid for ${eq}, got error: ${res.error}`);
  }
});

test('validateEquation rejects invalid length, math mismatch, div0, consecutive ops, edge ops, and leading zeros', () => {
  assert.equal(validateEquation('1+2=3').valid, false);

  const mismatch = validateEquation('12+10=200');
  assert.equal(mismatch.valid, false);
  assert.ok(mismatch.error?.includes('22') && mismatch.error?.includes('200'));

  const div0 = validateEquation('12÷0+1=13');
  assert.equal(div0.valid, false);
  assert.ok(div0.error?.includes('0으로 나눌 수 없습니다'));

  assert.equal(validateEquation('12++3=150').valid, false);
  assert.equal(validateEquation('12+3==150').valid, false);
  assert.equal(validateEquation('+12+3=150').valid, false);
  assert.equal(validateEquation('12+3=150+').valid, false);
  assert.equal(validateEquation('123456789').valid, false);

  const leadingZero = validateEquation('05+4+1=10');
  assert.equal(leadingZero.valid, false);
  assert.ok(leadingZero.error?.includes('05'));
});

test('evaluateGuess enforces strict 2-Pass marking without over-marking yellow duplicates', () => {
  // Secret has ONE '2' (idx 0) and ONE '+' (idx 7)
  // Guess puts '2' at idx 0, 2, 6, 8 and '+' at idx 1, 7
  const secret = '2×3=6=1+5';
  const guess = '2+2=4=2+2';
  const signals = evaluateGuess(guess, secret);

  // idx 0: '2' === '2' -> green (consumes only '2')
  // idx 1: '+' -> RED because idx 7 '+' is green in Pass 1 and consumes the only '+'!
  // idx 2: '2' -> RED (no '2' left)
  // idx 3: '=' === '=' -> green
  // idx 4: '4' -> red
  // idx 5: '=' === '=' -> green
  // idx 6: '2' -> red
  // idx 7: '+' === '+' -> green
  // idx 8: '2' -> red
  assert.deepEqual(signals, [
    'green',
    'red',
    'red',
    'green',
    'red',
    'green',
    'red',
    'green',
    'red',
  ]);

  // Duplicate yellow count cap: secret has TWO '1's (idx 0, idx 6), guess has THREE '1's at wrong spots
  const signals2 = evaluateGuess('1+1+1=3+0', '0+2+1=2+1');
  // idx 0: '1' -> yellow (pool '1' goes 2 -> 1)
  // idx 1: '+' === '+' -> green
  // idx 2: '1' -> yellow (pool '1' goes 1 -> 0)
  // idx 3: '+' === '+' -> green
  // idx 4: '1' === '1' -> WAIT idx 4 IS '1' in secret! So Pass 1 marks idx 4 GREEN (pool 2 -> 1)!
  // Then Pass 2: idx 0 '1' -> yellow (pool 1 -> 0), idx 2 '1' -> RED!
  assert.equal(signals2[4], 'green');
  assert.equal(signals2[0], 'yellow');
  assert.equal(signals2[2], 'red');
});

test('computeKeypadStates enforces Green > Yellow > Red priority across multiple guesses', () => {
  const entries: GuessEntry[] = [
    {
      guess: '100-25=75',
      signals: ['red', 'yellow', 'red', 'green', 'red', 'yellow', 'green', 'red', 'red'],
      isSolved: false,
    },
    {
      guess: '100-25=75',
      signals: ['yellow', 'green', 'red', 'red', 'red', 'red', 'yellow', 'red', 'red'],
      isSolved: false,
    },
  ];

  const keyStates = computeKeypadStates(entries);
  assert.equal(keyStates['1'], 'yellow'); // yellow beats red
  assert.equal(keyStates['0'], 'green'); // green beats yellow & red
  assert.equal(keyStates['-'], 'green'); // green beats red
  assert.equal(keyStates['='], 'green'); // green beats yellow
  assert.equal(keyStates['5'], 'yellow'); // yellow beats red
  assert.equal(keyStates['7'], 'red');
  assert.equal(keyStates['^'], 'unused');
});

test('generateRandomEquation always creates valid 9-char equations', () => {
  for (let i = 0; i < 100; i += 1) {
    const eq = generateRandomEquation();
    assert.equal(eq.length, EQUATION_LENGTH, `Wrong length: ${eq}`);
    const check = validateEquation(eq);
    assert.equal(check.valid, true, `Invalid generated equation ${eq}: ${check.error}`);
  }
});
