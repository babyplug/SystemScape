'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, simulate, p99 } = require('../routing');
const run = config => simulate({ ...initial, ...config });

test('nearest-rank p99 includes every sample, preserves input and handles empty data', () => {
  assert.equal(p99([]), null);
  for (const n of [1, 2, 99, 100, 101, 199, 200, 1000]) {
    const values = Array.from({ length: n }, (_, i) => n - i);
    assert.equal(p99(values), n - Math.floor(n / 100));
    assert.equal(values[0], n);
  }
  assert.equal(p99([5, 5, 5]), 5);
});

test('known slow nearest and expensive remote presets give opposite rankings', () => {
  const m = run();
  assert.deepEqual(m.random.traffic.map(t => t.count), [102, 95, 103]);
  assert.deepEqual([m.random.p99, m.nearest.p99, m.shortest.p99], [935, 4476, 37]);
  assert.deepEqual(m.nearest.rows[2], { id: 3, at: 8, depths: [2, 0, 0], name: 'A',
    start: 36, wait: 28, service: 18, end: 54, network: 1, response: 55, latency: 47 });
  const burst = run({ count: 6, gap: 0, a: 4, nb: 90, nc: 100 });
  assert.deepEqual([burst.nearest.p99, burst.shortest.p99], [25, 108]);
});

test('simultaneous offers count in-service jobs and tie-break by A/B/C', () => {
  const m = run({ count: 7, gap: 0, a: 4, na: 0, nb: 0, nc: 0 });
  assert.deepEqual(m.shortest.rows.map(r => r.name), [...'ABCABCA']);
  assert.deepEqual(m.shortest.rows.map(r => r.wait), [0,0,0,4,4,4,8]);
  assert.deepEqual(m.nearest.rows.map(r => r.start), [0,4,8,12,16,20,24]);
  assert.deepEqual(m.shortest.rows[1].depths, [1, 0, 0]);
  assert.equal(run({ count: 1, na: 9, nb: 1, nc: 1 }).nearest.rows[0].name, 'B');
});

test('completion at arrival frees the worker even with a response in transit', () => {
  const { rows } = run({ a: 4, count: 2, na: 100 }).shortest;
  assert.equal(rows[0].end, rows[1].at);
  assert.ok(rows[0].response > rows[1].at);
  assert.deepEqual(rows[1].depths, [0, 0, 0]);
  assert.equal(rows[1].name, 'A');
  assert.equal(rows[1].wait, 0);
});

test('seeded offers repeat and remain independent of service and network settings', () => {
  const m = run();
  assert.deepEqual(m, simulate(initial));
  assert.deepEqual(m.offers, run({ a: 1, b: 2, nb: 20 }).offers);
  assert.notDeepEqual(m.offers, run({ seed: 4 }).offers);
  assert.deepEqual(m.offers.slice(0, 20), run({ count: 20 }).offers);
});

test('independent FIFO accounting checks every offer, depth, routing choice and latency', () => {
  for (const seed of [0, 3, 4294967295]) for (const gap of [0, 1, 5, 20]) for (const a of [1, 4, 100]) {
    const m = run({ seed, gap, a, count: 80 });
    for (const policy of ['random', 'nearest', 'shortest']) {
      const arm = m[policy];
      const ends = [[], [], []];
      assert.equal(arm.rows.length, m.offers.length);
      arm.rows.forEach((row, i) => {
        const { id, at, random } = m.offers[i];
        const depths = ends.map(history => history.filter(t => t > at).length);
        const node = policy === 'random' ? random : policy === 'nearest' ? 0 : depths.indexOf(Math.min(...depths));
        const service = [a, 4, 4][node], network = [1, 5, 9][node];
        const start = Math.max(at, ...ends[node]);
        assert.equal(row.id, id);
        assert.equal(row.at, at);
        assert.deepEqual(row.depths, depths);
        assert.equal(row.name, 'ABC'[node]);
        assert.equal(row.start, start);
        assert.equal(row.wait, start - at);
        assert.equal(row.end, start + service);
        assert.equal(row.response, start + service + network);
        assert.equal(row.latency, row.wait + service + network);
        ends[node].push(row.end);
      });
      assert.deepEqual(arm.traffic.map(t => t.count), ends.map(e => e.length));
      assert.deepEqual(arm.traffic.map(t => t.share), ends.map(e => e.length / 80));
      assert.equal(arm.p99, Math.max(...arm.rows.map(r => r.latency)));
    }
  }
});

test('empty and maximum workloads are bounded, invalid settings rejected', () => {
  const empty = run({ count: 0 });
  for (const arm of [empty.random, empty.nearest, empty.shortest]) {
    assert.equal(arm.p99, null);
    assert.equal(arm.rows.length, 0);
    assert.ok(arm.traffic.every(t => !t.count && t.share === null && t.p99 === null));
  }
  const m = run({ count: 1000, gap: 0, a: 100, na: 100, nb: 100, nc: 100 });
  assert.equal(m.nearest.rows.at(-1).response, 100100);
  assert.throws(() => simulate(), RangeError);
  for (const key of Object.keys(initial)) {
    const max = { seed: 4294967295, count: 1000, gap: 20 }[key] ?? 100;
    for (const value of ['abc'.includes(key) ? 0 : -1, max + 1, 0.5, null, '1', NaN, Infinity, undefined]) {
      assert.throws(() => run({ [key]: value }), RangeError);
    }
  }
});
