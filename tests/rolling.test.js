'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, simulate } = require('../rolling');
const run = overrides => simulate({ ...initial, ...overrides });

test('arrivals precede migration, last batch only takes remaining work', () => {
  const m = run();
  assert.deepEqual(m.rows.map(r => r.remaining), [50, 40, 30, 20, 5, 0]);
  assert.deepEqual(m.rows.at(-1), { tick: 6, before: 5, arrived: 0, reserved: 5, migrated: 5, remaining: 0 });
  assert.deepEqual([m.completed, m.added, m.moved, m.pressure], [6, 20, 80, 'draining']);
  const one = run({ backlog: 0, duration: 1, horizon: 1 });
  assert.equal(one.rows[0].migrated, 5);
  assert.equal(one.completed, 1);
  m.rows.pop();
  assert.deepEqual(run(), simulate(initial));
});

test('round reservation up, floor usable bandwidth, enforce batch independently', () => {
  const m = run({ bandwidth: 7, reserve: 25 });
  assert.deepEqual([m.reserved, m.service], [2, 5]);
  assert.equal(run({ bandwidth: 1, reserve: 1 }).service, 0);
  assert.equal(run({ bandwidth: 999, reserve: 0, batch: 3 }).service, 3);
  assert.equal(run({ reserve: 0 }).completed, 5);
  assert.equal(run({ reserve: 50 }).completed, 8);
});

test('no completion on a transient zero or before the last scheduled arrival', () => {
  const finite = run({ backlog: 1, duration: 5, horizon: 4 });
  assert.deepEqual([finite.completed, finite.pending, finite.remaining], [null, true, 0]);
  assert.equal(run({ backlog: 1, duration: 5, horizon: 5 }).completed, 5);
  const ongoing = run({ continuous: true, horizon: 120 });
  assert.deepEqual([ongoing.completed, ongoing.rows.length, ongoing.remaining], [null, 120, 0]);
  assert.equal(run({ horizon: 5 }).completed, null);
  assert.equal(run({ horizon: 6 }).completed, 6);
});

test('growth, equality and eventual drain when arrivals stop', () => {
  for (const [dirty, pressure, remaining] of [[14, 'draining', 50], [15, 'flat', 60], [20, 'growing', 110]]) {
    const m = run({ dirty, continuous: true });
    assert.deepEqual([m.pressure, m.remaining, m.completed], [pressure, remaining, null]);
  }
  assert.equal(run({ dirty: 15 }).completed, 8);
  assert.equal(run({ dirty: 20 }).completed, 10);
});

test('zero work, zero horizon and zero transfer capacity terminate deterministically', () => {
  for (const config of [{ batch: 0 }, { bandwidth: 0 }, { reserve: 100 }]) {
    const m = run(config);
    assert.deepEqual([m.service, m.moved, m.remaining, m.completed], [0, 0, 80, null]);
  }
  assert.equal(run({ duration: 0, backlog: 0 }).completed, 0);
  assert.equal(run({ dirty: 0, continuous: true, backlog: 0, bandwidth: 0 }).completed, 0);
  assert.equal(run({ dirty: 0, continuous: true }).completed, 4);
  const zero = run({ horizon: 0 });
  assert.deepEqual([zero.completed, zero.remaining, zero.rows.length], [null, 60, 0]);
  assert.equal(run({ horizon: 0, backlog: 0 }).completed, null);
  assert.equal(run({ horizon: 0, backlog: 0, dirty: 0 }).completed, 0);
});

test('whole MiB conservation, reserve and termination over 3600 configurations', () => {
  let cases = 0;
  for (const bandwidth of [0, 1, 7, 20, 999]) for (const reserve of [0, 1, 25, 33, 99, 100])
    for (const batch of [0, 1, 16, 999]) for (const dirty of [0, 1, 5, 15, 999])
      for (const duration of [0, 4, 120]) for (const continuous of [false, true]) {
        const m = run({ backlog: 9999, bandwidth, reserve, batch, dirty, duration, continuous, horizon: 120 });
        let remaining = 9999;
        for (const row of m.rows) {
          assert.equal(row.before, remaining);
          assert.equal(row.arrived, continuous || row.tick <= duration ? dirty : 0);
          assert.ok(row.reserved * 100 >= bandwidth * reserve);
          assert.ok(row.migrated + row.reserved <= bandwidth);
          const available = Math.floor(bandwidth * (100 - reserve) / 100);
          assert.equal(row.migrated, Math.min(available, batch, remaining + row.arrived));
          remaining += row.arrived - row.migrated;
          assert.equal(row.remaining, remaining);
        }
        assert.equal(m.rows.length, m.completed ?? 120);
        assert.equal(m.remaining, remaining);
        assert.equal(m.added + 9999, m.moved + remaining);
        assert.equal(m.completed !== null, remaining === 0 && !(continuous && dirty > 0));
        cases++;
      }
  assert.equal(cases, 3600);
});

test('invalid, unbounded or coerced input rejected', () => {
  assert.throws(() => simulate(), RangeError);
  for (const [key, max] of Object.entries({ backlog: 9999, bandwidth: 999, reserve: 100, batch: 999,
    dirty: 999, duration: 120, horizon: 120 })) {
    for (const value of [-1, max + 1, 0.5, '0', null, undefined, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
      assert.throws(() => run({ [key]: value }), RangeError);
    }
  }
  assert.throws(() => run({ continuous: 1 }), TypeError);
});
