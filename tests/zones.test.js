'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ring = require('../ring');
const { initial, zone, simulate, place } = require('../zones');
const run = changes => simulate({ ...initial, ...changes });

test('known colocated key, histogram and deterministic reset', () => {
  const { standard, spread } = run();
  assert.deepEqual(standard.rows[0].owners, ['A', 'B', 'E']);
  assert.deepEqual(spread.rows[0].owners, ['A', 'E', 'D']);
  assert.deepEqual(standard.histogram, [15, 86, 19, 0]);
  assert.deepEqual(spread.histogram, [0, 120, 0, 0]);
  assert.deepEqual([standard.readable, spread.readable], [101, 120]);
  standard.rows[0].owners.pop();
  run({ count: 0 });
  assert.deepEqual(run(), simulate(initial));
  assert.equal(run().standard.rows[0].owners.length, 3);
});

test('ties, repeated vnodes, wraparound and fallback preserve clockwise order', () => {
  const points = [...'AABDCFE'].map((node, i) => ({ node, at: i < 3 ? 10 : i * 10, i }));
  const expected = { standard: [...'ABDCFE'], spread: [...'ADFBCE'] };
  assert.deepEqual(place(points, 10, 8), expected);
  assert.deepEqual(place(points, 99, 6), expected);
  assert.deepEqual(place(points, 11, 4).spread, [...'DFAC']);
});

test('every key shares primary and physical order, maximal spread for RF 1..8', () => {
  const cluster = { nodes: [...'ABCDEF'], copies: 16 };
  for (const seed of [0, 42, 4294967295]) {
    const count = 1000;
    const pair = Ring.compare(cluster, cluster, seed, count);
    for (let rf = 1; rf <= 8; rf++) {
      const { standard, spread } = run({ count, seed, rf, required: 1 });
      pair.keys.forEach(({ id, at }, i) => {
        const primary = Ring.route(pair.ring, at).node;
        assert.deepEqual(standard.rows[i].owners, Ring.placement(pair.ring, at, rf).owners);
        for (const row of [standard.rows[i], spread.rows[i]]) {
          assert.equal(row.id, id);
          assert.equal(row.owners[0], primary);
          assert.equal(row.owners.length, Math.min(6, rf));
          assert.equal(new Set(row.owners).size, row.owners.length);
          assert.equal(row.replicaGap, Math.max(0, rf - 6));
          assert.equal(row.zoneGap, rf - new Set(row.owners.map(n => zone[n])).size);
        }
        const prefix = spread.rows[i].owners.slice(0, 3);
        assert.equal(new Set(prefix.map(n => zone[n])).size, Math.min(3, rf));
      });
    }
  }
});

test('all outages and thresholds preserve owners and reconcile every bucket', () => {
  const members = ['', 'AB', 'CD', 'EF'];
  for (let rf = 1; rf <= 8; rf++) {
    const base = run({ rf, required: 1, outage: 0 });
    for (let required = 1; required <= rf; required++) for (let outage = 0; outage <= 3; outage++) {
      const model = run({ rf, required, outage });
      for (const policy of ['standard', 'spread']) {
        const { rows, readable, histogram } = model[policy];
        const expected = Array(Math.min(6, rf) + 1).fill(0);
        let passed = 0;
        rows.forEach((row, i) => {
          assert.deepEqual(row.owners, base[policy].rows[i].owners);
          const lost = row.owners.filter(n => members[outage].includes(n));
          assert.deepEqual(row.lost, lost);
          expected[lost.length]++;
          assert.equal(row.remaining + row.replicaGap + lost.length, rf);
          assert.equal(row.ok, row.remaining >= required);
          if (row.ok) passed++;
        });
        assert.deepEqual(histogram, expected);
        assert.equal(histogram.reduce((a, b) => a + b), initial.count);
        assert.equal(readable, passed);
      }
    }
  }
});

test('zero keys and unattainable R never fabricate successful reads', () => {
  for (const arm of Object.values(run({ count: 0 }))) {
    assert.deepEqual(arm, { rows: [], readable: 0, histogram: [0, 0, 0, 0] });
  }
  for (const arm of Object.values(run({ rf: 8, required: 7, outage: 0 }))) {
    assert.equal(arm.readable, 0);
    assert.equal(arm.histogram[0], 120);
  }
});

test('reject invalid bounds, fractions and implicit conversions', () => {
  assert.throws(() => simulate());
  for (const [key, low, high] of [['seed', 0, 4294967295], ['count', 0, 1000], ['rf', 1, 8],
    ['required', 1, 3], ['outage', 0, 3]]) {
    for (const value of [low - 1, high + 1, 1.5, '1', NaN, Infinity, null, undefined]) {
      assert.throws(() => run({ [key]: value }));
    }
  }
});
