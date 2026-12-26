'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ring = require('../ring');
const { keys, initial, simulate } = require('../splitting');
const run = config => simulate({ ...initial, ...config });

test('same ring and 1000 updates can spread across four machines or stay on C', () => {
  const { single, split } = run();
  assert.deepEqual(single.machines.map(m => m.writes), [0, 1000, 0, 0]);
  assert.deepEqual(split.shards.map(s => s.node), [...'BDCA']);
  assert.deepEqual(split.machines.map(m => m.writes), [250, 250, 250, 250]);
  assert.deepEqual([split.total, split.peak, split.readers, split.writers], [1000, 250, 4, 4]);
  const together = run({ key: 'key-005' });
  assert.deepEqual(together.split.machines.map(m => m.writes), [0, 0, 1000, 0]);
  assert.equal(together.split.peak, together.single.peak);
  assert.equal(together.split.readers, 1);
  assert.equal(together.split.writers, 1);
  assert.ok(together.split.shards.every(s => s.node === 'C' && s.value === 250));
});

test('one shard preserves the original key and ring route', () => {
  for (const seed of [0, 47, 4294967295]) for (const copies of [1, 16, 64]) {
    const cluster = { nodes: [...'ABCD'], copies };
    const pair = Ring.compare(cluster, cluster, seed, keys.length);
    for (const { id, at, to } of pair.keys) {
      const { single, split } = run({ seed, copies, parts: 1, key: id });
      assert.deepEqual(single, split);
      assert.deepEqual(split.shards, [{ id, at, node: to, value: 1000 }]);
    }
  }
});

test('round robin conserves writes and aggregates by physical owner across 3200 workloads', () => {
  for (const key of keys) for (let parts = 1; parts <= 32; parts++) {
    for (const writes of [0, 1, 2, 3, 7, 15, 32, 33, 101, 1000]) {
      const { single, split } = run({ key, parts, writes });
      assert.equal(single.total, writes);
      assert.equal(split.total, single.total);
      assert.equal(split.shards.length, parts);
      assert.equal(new Set(split.shards.map(s => s.id)).size, parts);
      const byOwner = { A: 0, B: 0, C: 0, D: 0 };
      split.shards.forEach(({ node, value }, i) => {
        const expected = Math.floor(writes / parts) + Number(i < writes % parts);
        assert.equal(value, expected);
        byOwner[node] += expected;
      });
      assert.deepEqual(split.machines.map(m => m.writes), Object.values(byOwner));
      assert.equal(split.peak, Math.max(...Object.values(byOwner)));
      assert.equal(split.machines.reduce((sum, m) => sum + m.parts, 0), parts);
      assert.equal(split.readers, new Set(split.shards.map(s => s.node)).size);
      assert.equal(split.writers, Object.values(byOwner).filter(n => n > 0).length);
    }
  }
});

test('empty shards are read once even when no writes reach their owners', () => {
  const empty = run({ writes: 0 }).split;
  assert.deepEqual([empty.writers, empty.readers, empty.total, empty.peak], [0, 4, 0, 0]);
  const sparse = run({ writes: 2 }).split;
  assert.deepEqual(sparse.shards.map(s => s.value), [1, 1, 0, 0]);
  assert.deepEqual([sparse.writers, sparse.readers], [2, 4]);
});

test('growing K retains shard identities and owners, reset restores independent state', () => {
  const full = run({ parts: 32, writes: 100000 }).split;
  assert.equal(full.total, 100000);
  for (let parts = 1; parts <= 32; parts++) {
    const short = run({ parts, writes: 0 }).split;
    assert.deepEqual(short.shards, full.shards.slice(0, parts).map(s => ({ ...s, value: 0 })));
  }
  const first = run();
  first.split.shards[0].value = -1;
  assert.deepEqual(run(), simulate(initial));
  assert.equal(run().split.shards[0].value, 250);
});

test('reject unknown keys, out-of-range and nonintegral inputs', () => {
  assert.throws(() => simulate());
  for (const key of ['key-001#1', '', 'key-011', null, 1]) assert.throws(() => run({ key }), RangeError);
  for (const [field, min, max] of [['seed', 0, 4294967295], ['parts', 1, 32], ['writes', 0, 100000], ['copies', 1, 64]]) {
    for (const value of [min - 1, max + 1, null, undefined, '1', 1.5, NaN, Infinity]) {
      assert.throws(() => run({ [field]: value }));
    }
  }
});
