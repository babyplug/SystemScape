'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ring = require('../ring');
const { initial, simulate } = require('../weighted');
const run = config => simulate({ ...initial, ...config });

test('capacity targets, per-unit load, signed deviations and peak normalization', () => {
  const m = run();
  assert.deepEqual(m.equal.rows.map(row => row.vnodes), [8, 8, 8]);
  assert.deepEqual(m.weighted.rows.map(row => row.vnodes), [8, 16, 32]);
  assert.deepEqual(m.equal.rows.map(row => row.owned), [454, 219, 327]);
  assert.deepEqual(m.weighted.rows.map(row => row.owned), [137, 379, 484]);
  assert.deepEqual(m.weighted.rows.map(row => row.load), [137, 189.5, 121]);
  for (const arm of [m.equal, m.weighted]) {
    assert.deepEqual(arm.rows.map(row => row.target), [1 / 7, 2 / 7, 4 / 7]);
    for (const row of arm.rows) {
      assert.equal(row.share, row.owned / 1000);
      assert.equal(row.deviation, row.share - row.target);
    }
  }
  assert.equal(m.equal.imbalance, 454 / (1000 / 7));
  assert.equal(m.weighted.imbalance, 189.5 / (1000 / 7));
  assert.equal(m.moved, 529);
  assert.equal(m.fraction, 0.529);
  assert.deepEqual(Object.fromEntries(m.transfers), { 'A → C': 251, 'A → B': 66, 'B → C': 59, 'C → B': 153 });
});

test('uniform weights leave every primary and position unchanged', () => {
  for (let n = 1; n <= 8; n++) {
    const m = run({ a: n, b: n, c: n });
    assert.deepEqual(m.equal, m.weighted);
    assert.equal(m.moved, 0);
    assert.equal(m.transfers.size, 0);
    assert.ok(m.keys.every(key => key.from === key.to));
  }
});

test('growing one node retains all previous positions and only gains keys', () => {
  for (const seed of [0, 7, 4294967295]) for (const node of 'ABC') {
    const config = { a: 3, b: 2, c: 4, seed };
    let prior = run({ ...config, [node.toLowerCase()]: 1 });
    for (let weight = 2; weight <= 8; weight++) {
      const next = run({ ...config, [node.toLowerCase()]: weight });
      const retained = next.weighted.positions.filter(p => p.node !== node || p.i < (weight - 1) * 8);
      assert.deepEqual(retained, prior.weighted.positions);
      assert.equal(next.weighted.positions.length, retained.length + 8);
      next.keys.forEach((key, i) => {
        assert.equal(key.at, prior.keys[i].at);
        if (key.to !== prior.keys[i].to) assert.equal(key.to, node);
      });
      prior = next;
    }
  }
});

test('all weight triples preserve identities, accounting and canonical ring lookup', () => {
  for (let a = 1; a <= 8; a++) for (let b = 1; b <= 8; b++) for (let c = 1; c <= 8; c++) {
    const seed = 100 * a + 10 * b + c;
    const m = run({ a, b, c, seed, multiplier: 2, count: 50 });
    assert.equal(new Set(m.keys.map(k => k.id)).size, 50);
    assert.equal(m.keys.length, 50);
    for (const arm of [m.equal, m.weighted]) assert.equal(arm.rows.reduce((n, row) => n + row.owned, 0), 50);
    const positions = Ring.points([...'ABC'], 16, seed).filter(p => p.i < { A: a, B: b, C: c }[p.node] * 2);
    assert.deepEqual(m.weighted.positions, positions);
    const counts = new Map();
    for (const { id, at, from, to } of m.keys) {
      assert.equal(at, Ring.hash(JSON.stringify([seed, 'key', id])));
      assert.equal(from, Ring.route(m.equal.positions, at).node);
      assert.equal(to, Ring.route(positions, at).node);
      if (from === to) continue;
      const pair = from + ' → ' + to;
      counts.set(pair, (counts.get(pair) || 0) + 1);
    }
    assert.deepEqual(m.transfers, counts);
    assert.equal(m.moved, [...counts.values()].reduce((n, value) => n + value, 0));
    assert.equal(m.fraction, m.moved / 50);
  }
});

test('zero keys have no sample ratios, reset reproduces the original result', () => {
  const empty = run({ count: 0 });
  assert.deepEqual(empty.keys, []);
  assert.equal(empty.fraction, null);
  assert.equal(empty.moved, 0);
  for (const arm of [empty.equal, empty.weighted]) {
    assert.equal(arm.imbalance, null);
    assert.ok(arm.rows.every(r => r.share === null && r.deviation === null && r.load === 0));
  }
  assert.deepEqual(run(), simulate(initial));
});

test('invalid weights, multiplier, count and seed fail without coercion', () => {
  assert.throws(() => simulate());
  for (const key of Object.keys(initial)) {
    const max = key === 'seed' ? 4294967295 : key === 'count' ? 1000 : 8;
    for (const value of [max === 8 ? 0 : -1, max + 1, null, undefined, '1', 1.5, NaN, Infinity]) {
      assert.throws(() => run({ [key]: value }));
    }
  }
});
