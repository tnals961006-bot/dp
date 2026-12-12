import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blackTubeChoices, blackTubeWinner,
  MAX_TOTAL_SUM,
  TUBE_SPECS,
  createEmptyArrangement,
  determineMatchWinner,
  generateRandomArrangement,
  getFirstMoverForRound,
  getSecondMoverForRound,
  judgeRound,
  validateArrangement,
} from './logic';

test('tube specs match exact 7-slot symmetric gradient palette', () => {
  assert.equal(TUBE_SPECS.length, 7);
  assert.deepEqual(
    TUBE_SPECS.map((t) => t.hex),
    [
      '#111318',
      '#4B5563',
      '#9CA3AF',
      '#F3F4F6',
      '#9CA3AF',
      '#4B5563',
      '#111318',
    ]
  );
});

test('validateArrangement accepts ascending sum <= 30 with at most 2 duplicates', () => {
  const valid = validateArrangement([0, 2, 2, 4, 6, 8, 8]);
  assert.equal(valid.isComplete, true);
  assert.equal(valid.sum, 30);
  assert.equal(valid.isAscendingValid, true);
  assert.equal(valid.isSumValid, true);
  assert.equal(valid.isDuplicateValid, true);
  assert.equal(valid.isValid, true);
});

test('validateArrangement flags ascending violation, sum > 30, and 3x duplicates independently', () => {
  const badOrder = validateArrangement([1, 4, 3, 4, 5, 6, 7]);
  assert.equal(badOrder.isAscendingValid, false);
  assert.deepEqual(badOrder.ascendingViolationIndices, [1, 2]);
  assert.equal(badOrder.isValid, false);

  const badSum = validateArrangement([2, 3, 4, 5, 5, 6, 6]);
  assert.equal(badSum.sum, 31);
  assert.equal(badSum.isSumValid, false);
  assert.equal(badSum.isValid, false);

  const badDup = validateArrangement([1, 1, 1, 2, 3, 4, 5]);
  assert.equal(badDup.isDuplicateValid, false);
  assert.deepEqual(badDup.overusedDigits, [1]);
  assert.equal(badDup.isValid, false);

  const empty = validateArrangement(createEmptyArrangement());
  assert.equal(empty.isComplete, false);
  assert.equal(empty.isValid, false);
});

test('generateRandomArrangement always produces valid arrangements', () => {
  for (let i = 0; i < 100; i += 1) {
    const arr = generateRandomArrangement();
    const res = validateArrangement(arr);
    assert.equal(res.isValid, true);
    assert.ok(res.sum <= MAX_TOTAL_SUM);
  }
});

test('round turn order alternates odd=P1, even=P2 and judgment scores accurately', () => {
  assert.equal(getFirstMoverForRound(1), 'player1');
  assert.equal(getSecondMoverForRound(1), 'player2');
  assert.equal(getFirstMoverForRound(2), 'player2');
  assert.equal(getSecondMoverForRound(2), 'player1');
  assert.equal(getFirstMoverForRound(7), 'player1');

  assert.equal(judgeRound(8, 3), 'player1');
  assert.equal(judgeRound(2, 9), 'player2');
  assert.equal(judgeRound(5, 5), null);

  assert.equal(determineMatchWinner({ player1: 4, player2: 2 }), 'player1');
  assert.equal(determineMatchWinner({ player1: 2, player2: 4 }), 'player2');
  assert.equal(determineMatchWinner({ player1: 3, player2: 3 }), null);
});

test('검정 통은 실제 양 끝 숫자만 사용하고 숨긴 사람과 무관하게 한 번에 판정한다', () => {
  assert.deepEqual(blackTubeChoices([0, 1, 2, 2, 4, 5, 8]), [0, 8]);
  for (const [hider, guesser] of [['player1', 'player2'], ['player2', 'player1']]) {
    for (const hidden of [0, 8]) {
      assert.equal(blackTubeWinner(hider, guesser, hidden, hidden), guesser);
      assert.equal(blackTubeWinner(hider, guesser, hidden, 8 - hidden), hider);
    }
  }
});
