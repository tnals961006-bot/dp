import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DECK_CONFIG,
  TARGET_MAX,
  TARGET_MIN,
  createShuffledDeck,
  dealInitialHands,
  evaluateHand,
  getCallAmount,
  getMaxRaiseAmount,
  isBettingStreetComplete,
  judgeShowdown,
  rollTargetNumber,
} from './logic';
import type { DeckCard } from './types';

function makeHand(values: number[]): DeckCard[] {
  return values.map((v, i) => ({
    id: `t-${i}-${v}`,
    value: v,
    faceUp: i === 0,
  }));
}

test('DECK_CONFIG builds exactly 28 cards with expected distribution', () => {
  const deck = createShuffledDeck();
  assert.equal(deck.length, 28);

  const counts = new Map<number, number>();
  for (const c of deck) {
    counts.set(c.value, (counts.get(c.value) ?? 0) + 1);
  }
  for (const entry of DECK_CONFIG) {
    assert.equal(counts.get(entry.value), entry.count);
  }
});

test('dealInitialHands deals 1 public and 2 hidden cards per player', () => {
  const deck = createShuffledDeck();
  const { p1Hand, p2Hand, remainingDeck } = dealInitialHands(deck);
  assert.equal(p1Hand.length, 3);
  assert.equal(p2Hand.length, 3);
  assert.equal(remainingDeck.length, 22);
  assert.equal(p1Hand.filter((c) => c.faceUp).length, 1);
  assert.equal(p2Hand.filter((c) => c.faceUp).length, 1);
});

test('rollTargetNumber always lands within 5..12', () => {
  assert.equal(rollTargetNumber(() => 0), TARGET_MIN);
  assert.equal(rollTargetNumber(() => 0.9999), TARGET_MAX);
  for (let i = 0; i < 50; i += 1) {
    const t = rollTargetNumber();
    assert.ok(t >= 5 && t <= 12);
  }
});

test('betting math caps raise at 5 and respects both players remaining chips', () => {
  assert.equal(
    getCallAmount('player2', { player1: 4, player2: 0 }, { player1: 20, player2: 20 }),
    4
  );
  assert.equal(
    getMaxRaiseAmount('player2', { player1: 4, player2: 0 }, { player1: 20, player2: 20 }),
    5
  );
  // Actor only has 6 chips, 4 needed to call -> max raise is 2
  assert.equal(
    getMaxRaiseAmount('player2', { player1: 4, player2: 0 }, { player1: 20, player2: 6 }),
    2
  );
  // Opponent only has 3 chips left -> max raise capped at 3
  assert.equal(
    getMaxRaiseAmount('player2', { player1: 4, player2: 0 }, { player1: 3, player2: 20 }),
    3
  );
  assert.equal(
    isBettingStreetComplete(
      { player1: 4, player2: 4 },
      { player1: true, player2: true },
      { player1: 16, player2: 16 }
    ),
    true
  );
  assert.equal(
    isBettingStreetComplete(
      { player1: 4, player2: 0 },
      { player1: true, player2: false },
      { player1: 16, player2: 20 }
    ),
    false
  );
});

test('judgeShowdown enforces full victory priority and split-pot rules', () => {
  // 1. Closer to target wins
  const r1 = judgeShowdown(makeHand([3, 4, 3]), makeHand([2, 3, 3]), 10, 10, 'player1', false);
  assert.equal(r1.winnerId, 'player1');
  assert.equal(r1.reasonType, 'closer-to-target');
  assert.equal(r1.p1Award, 10);

  // 2. Non-bust beats bust
  const r2 = judgeShowdown(makeHand([5, 4, 3]), makeHand([1, 1, 1]), 11, 8, 'player1', false);
  assert.equal(r2.winnerId, 'player2');
  assert.equal(r2.reasonType, 'opponent-bust');
  assert.equal(r2.p2Award, 8);

  // 3. Equal sum -> more cards wins
  const r3 = judgeShowdown(makeHand([2, 2, 2, 2]), makeHand([3, 3, 2]), 9, 12, 'player1', false);
  assert.equal(r3.winnerId, 'player1');
  assert.equal(r3.reasonType, 'more-cards');

  // 4. Exact tie (same sum and same card count) -> odd pot splits & carries 1 chip over
  const r4 = judgeShowdown(makeHand([3, 3, 2]), makeHand([4, 2, 2]), 9, 9, 'player1', false);
  assert.equal(r4.winnerId, null);
  assert.equal(r4.reasonType, 'exact-tie-split');
  assert.equal(r4.p1Award, 4);
  assert.equal(r4.p2Award, 4);
  assert.equal(r4.carryOverNextRound, 1);

  // 5. Both bust on final round -> odd chip returned to first mover
  const r5 = judgeShowdown(makeHand([5, 5, 2]), makeHand([4, 4, 5]), 10, 7, 'player2', true);
  assert.equal(r5.winnerId, null);
  assert.equal(r5.reasonType, 'both-bust-split');
  assert.equal(r5.p1Award, 3);
  assert.equal(r5.p2Award, 4);
  assert.equal(r5.oddReturnedToFirstMover, true);

  // 6. Exact target is not bust
  const summary = evaluateHand(makeHand([4, 4, 4]), 12);
  assert.equal(summary.isBust, false);
  assert.equal(summary.margin, 0);
});
