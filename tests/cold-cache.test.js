'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, simulate, ticks, perTick } = require('../cold-cache');
const Ring = require('../ring');
const run = changes => simulate({ ...initial, ...changes });

test('known trace separates demand, warming and both peak measures', () => {
  const { cold, warm, moved } = run();
  assert.equal(moved.length, 36);
  assert.deepEqual(cold.rows.map(r => r.reads), [0,9,2,1,1,3,0,3,0,4,2,1,0]);
  assert.deepEqual(warm.rows.map(r => r.reads), [8,4,1,1,1,3,0,2,0,4,2,1,0]);
  assert.deepEqual([cold.total, cold.peak, cold.recovery], [26, 9, 3]);
  assert.deepEqual([warm.demand, warm.total, warm.peakDemand, warm.peak, warm.recovery], [19, 27, 4, 8, 2]);
  const all = run({ budget: 200 }).warm;
  assert.deepEqual([all.demand, all.total, all.peak], [0, 36, 36]);
});

test('identical seeded workload and ring owners regardless of budget or capacity', () => {
  const m = run();
  const changed = run({ capacity: 1, budget: 0 });
  assert.deepEqual(m.requests, changed.requests);
  assert.deepEqual(m.moved, changed.moved);
  assert.deepEqual(changed.cold, changed.warm);
  assert.deepEqual(m, simulate(initial));
  const pair = Ring.compare({ nodes: [...'AB'], copies: 16 }, { nodes: [...'ABC'], copies: 16 }, 3, 120);
  assert.deepEqual(m.moved.map(k => k.id), pair.keys.filter(k => k.from !== k.to).map(k => k.id));
  const hot = m.ranked.filter(k => k.weight === 16);
  assert.equal(hot.length, 24);
  assert.ok(m.requests.filter(k => k.weight === 16).length > 400);
  assert.deepEqual(m.warm.warmed, m.moved.slice(0, 8).map(k => k.id));
  assert.deepEqual(m.warm.warmed, [...m.warm.warmed].sort());
});

test('zero requests, no remap and no storage', () => {
  const empty = run({ count: 0 });
  assert.equal(empty.requests.length, 0);
  assert.equal(empty.warm.recovery, null);
  assert.ok(empty.warm.rows.every(row => row.rate === null && row.reads === 0));
  const same = run({ count: 1, seed: 0 });
  assert.equal(same.moved.length, 0);
  assert.deepEqual(same.cold, same.warm);
  assert.equal(same.warm.total, 0);
  const none = run({ capacity: 0 });
  assert.deepEqual(none.cold, none.warm);
  assert.equal(none.warm.total, 600);
  assert.equal(none.warm.recovery, null);
  assert.equal(run({ capacity: 2 }).warm.recovery, null);
});

test('inclusive recovery threshold requires two request ticks', () => {
  const m = run({ seed: 0 });
  assert.equal(m.cold.rows[1].rate, 0.9);
  assert.equal(m.cold.recovery, 2);
  assert.equal(m.warm.rows[0].rate, null);
});

test('independent array LRU replay verifies both policies on 288 small configurations', () => {
  for (const seed of [0, 2, 3, 4294967295]) for (const count of [0, 1, 2, 5, 9, 20])
    for (const capacity of [0, 1, 3, 20]) for (const budget of [0, 2, 200]) {
      const m = run({ seed, count, capacity, budget });
      for (const arm of [m.cold, m.warm]) {
        const n = arm === m.warm ? Math.min(capacity, budget, m.moved.length) : 0;
        const cache = { C: m.moved.slice(0, n).map(k => k.id) };
        for (const node of 'AB') cache[node] = m.ranked.filter(k => k.from === node).slice(0, capacity).map(k => k.id);
        const reads = Array(ticks + 1).fill(0);
        reads[0] = n;
        m.requests.forEach(({ id, to }, i) => {
          if (!cache[to].includes(id)) reads[1 + Math.floor(i / perTick)]++;
          cache[to] = [id, ...cache[to].filter(old => old !== id)].slice(0, capacity);
        });
        assert.deepEqual(arm.rows.map(row => row.reads), reads);
        assert.equal(arm.total, reads.reduce((a, b) => a + b));
        assert.equal(arm.peak, Math.max(...reads));
        assert.equal(arm.demand + arm.rows.reduce((sum, row) => sum + row.hits, 0), m.requests.length);
        const recovered = arm.rows.find((row, i) => i >= 2 && row.hits >= 45 && arm.rows[i - 1].hits >= 45);
        assert.equal(arm.recovery, recovered?.tick ?? null);
      }
    }
});

test('reject malformed and unbounded values', () => {
  assert.throws(() => simulate());
  for (const key of Object.keys(initial)) {
    const max = key === 'seed' ? 4294967295 : 200;
    for (const value of [-1, max + 1, null, undefined, '1', NaN, Infinity, 0.5]) {
      assert.throws(() => run({ [key]: value }));
    }
  }
});
