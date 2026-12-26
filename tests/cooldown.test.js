'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ring = require('../ring');
const { initial, spike, simulate } = require('../cooldown');
const run = changes => simulate({ ...initial, ...changes });

test('zero cooldown reproduces the immediate replay exactly', () => {
  for (const loads of [initial.loads, spike, [0, 201, 300, 301, 999, 0]]) {
    const m = run({ wait: 0, loads });
    assert.deepEqual(m.immediate, m.delayed);
  }
});

test('boundary oscillation counts repeated moves separately from distinct returning keys', () => {
  const m = run();
  assert.equal(m.start[3], 'B');
  assert.deepEqual(m.immediate.rows.map(row => row.owners[3]), [...'CBCBCBCBCB']);
  assert.deepEqual([m.immediate.changes, m.immediate.moves, m.immediate.returned.length, m.immediate.overload],
    [10, 350, 35, 0]);
  assert.deepEqual([m.delayed.changes, m.delayed.moves, m.delayed.returned.length, m.delayed.overload],
    [0, 0, 0, 5]);
  assert.equal(run({ loads: [201] }).immediate.returned.length, 0);
  assert.equal(run({ loads: [201, 290, 300, 200] }).immediate.returned.length, 35);
});

test('equality does not grow, removal at exact remaining capacity is allowed', () => {
  const arm = run({ loads: [200, 201, 300, 301, 400, 300, 200, 0] }).immediate;
  assert.deepEqual(arm.rows.map(row => row.change), [0, 1, 0, 1, 0, -1, -1, 0]);
  assert.equal(arm.overload, 0);
});

test('streak resets on neutral ticks, opposite direction and every scaling action', () => {
  const arm = run({ wait: 1, loads: [201, 200, 201, 201, 350, 180, 350, 350, 0, 0] }).delayed;
  assert.deepEqual(arm.rows.map(row => row.observed), [1, 0, 1, 2, 1, 1, 1, 2, 1, 2]);
  assert.deepEqual(arm.rows.map(row => row.change), [0, 0, 0, 1, 0, 0, 0, 1, 0, -1]);
});

test('sustained spike and fall have equal movement but unequal overload, bounded at 2 and 4', () => {
  const m = run({ loads: spike });
  assert.deepEqual(m.delayed.rows.map(row => row.active.length), [2,2,3,3,3,4,4,4,3,3,3,2]);
  for (const arm of [m.immediate, m.delayed]) {
    assert.equal(arm.moves, 110);
    assert.equal(arm.changes, 4);
    assert.deepEqual(arm.rows.at(-1).owners, m.start);
  }
  assert.deepEqual([m.immediate.overload, m.delayed.overload], [1, 5]);
  const extremes = run({ loads: [...Array(10).fill(999), ...Array(10).fill(0)] }).delayed;
  assert.equal(extremes.overload, 10);
  assert.equal(extremes.changes, 4);
  assert.ok(extremes.rows.every(row => row.active.length >= 2 && row.active.length <= 4));
});

test('independent ring lookup and compressed owner histories reconcile all metrics', () => {
  for (const seed of [0, 47, 4294967295]) for (let wait = 0; wait <= 5; wait++) {
    const loads = [...spike, 250, 250, 250, 199, 199, 199, 300, 200];
    const m = run({ seed, wait, loads });
    assert.equal(new Set(m.keys).size, 120);
    for (const arm of [m.immediate, m.delayed]) {
      const history = m.start.map(node => [node]);
      let changes = 0, moves = 0, overload = 0, before = 'AB';
      arm.rows.forEach((row, i) => {
        assert.equal(row.load, loads[i]);
        const config = active => ({ nodes: [...active], copies: 16 });
        const pair = Ring.compare(config(before), config(row.active), seed, 120);
        assert.deepEqual(row.owners, pair.keys.map(k => k.to));
        assert.equal(row.moved, pair.moved);
        moves += pair.moved;
        if (before !== row.active) changes++;
        if (loads[i] > 100 * row.active.length) overload++;
        before = row.active;
        row.owners.forEach((node, j) => {
          if (history[j].at(-1) !== node) history[j].push(node);
        });
      });
      const returned = m.keys.filter((_, j) => history[j].some((node, i, h) => i >= 2 && h[i - 2] === node));
      assert.deepEqual(arm.returned.slice().sort(), returned);
      assert.deepEqual([arm.moves, arm.changes, arm.overload], [moves, changes, overload]);
    }
  }
});

test('invalid inputs and out-of-bounds sequences are rejected, reset is deterministic', () => {
  assert.throws(() => simulate());
  for (const loads of [[], Array(21).fill(0), Array(2), null, '1', [-1], [1000], [NaN], [1.1], ['1']]) {
    assert.throws(() => run({ loads }), RangeError);
  }
  for (const wait of [-1, 6, 0.5, '1', NaN]) assert.throws(() => run({ wait }), RangeError);
  for (const seed of [-1, 4294967296, '1', NaN]) assert.throws(() => run({ seed }));
  assert.deepEqual(run(), simulate(initial));
});
