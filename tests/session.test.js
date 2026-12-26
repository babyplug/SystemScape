'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, simulate } = require('../session');
const run = overrides => simulate({ ...initial, ...overrides });

test('same offered schedule, exact outcomes and reset', () => {
  const first = run();
  const schedule = result => result.rows.map(row => [row.node, row.at]);
  assert.deepEqual(schedule(first), Array.from('BBCBBCBC', (node, i) => [node, i * 50]));
  assert.deepEqual(first.ordinary, { old: 3, fresh: 5, expired: 0, wait: 0 });
  assert.deepEqual(first.session, { old: 0, fresh: 8, expired: 0, wait: 210 });
  assert.deepEqual(schedule(run({ delay: 999, timeout: 0, stalled: true })), schedule(first));
  assert.notDeepEqual(schedule(run({ seed: 0 })), schedule(first));
  first.rows[0].session.wait = 999;
  assert.deepEqual(run(), simulate(initial));
  assert.equal(run().rows[0].session.wait, 120);
});

test('arrival immediately before, on and after read at 50 ms', () => {
  for (const delay of [49, 50, 51]) {
    const row = run({ delay }).rows[1];
    assert.equal(row.ordinary.version, delay <= 50 ? 2 : 1);
    assert.deepEqual(row.session, { version: 2, wait: delay === 51 ? 1 : 0 });
  }
});

test('inclusive deadline relative to the read, timeout has no value', () => {
  for (const timeout of [69, 70, 71]) {
    const row = run({ timeout }).rows[1];
    assert.deepEqual(row.session, timeout < 70 ? { version: null, wait: 69 } : { version: 2, wait: 70 });
  }
  assert.deepEqual(run({ timeout: 0 }).session, { old: 0, fresh: 5, expired: 3, wait: 0 });
});

test('zero delay, local A and permanently stalled C', () => {
  const instant = run({ delay: 0, timeout: 0 });
  assert.deepEqual(instant.ordinary, instant.session);
  assert.equal(instant.session.fresh, 8);
  const local = run({ seed: 2, delay: 1000 }).rows[0];
  assert.equal(local.node, 'A');
  assert.deepEqual(local.session, { version: 2, wait: 0 });
  const stuck = run({ stalled: true, delay: 0, timeout: 1000 });
  assert.equal(stuck.ordinary.old, 3);
  assert.deepEqual(stuck.session, { old: 0, fresh: 5, expired: 3, wait: 3000 });
});

test('outcomes reconcile for every seed and waiting stays bounded', () => {
  for (let seed = 0; seed <= 1000; seed++) {
    const timeout = seed % 151;
    const model = run({ seed, stalled: seed % 2 === 0, timeout });
    for (const arm of [model.ordinary, model.session]) {
      assert.equal(arm.old + arm.fresh + arm.expired, 8);
    }
    for (const { at, arrival, ordinary, session } of model.rows) {
      assert.equal(ordinary.version, at >= arrival ? 2 : 1);
      assert.ok(session.wait >= 0 && session.wait <= timeout);
      assert.equal(session.version, at + timeout >= arrival ? 2 : null);
      if (session.version === null) assert.equal(session.wait, timeout);
      else assert.equal(at + session.wait, Math.max(at, arrival));
    }
  }
});

test('invalid config is rejected without coercion', () => {
  assert.throws(() => simulate(), RangeError);
  for (const key of ['seed', 'delay', 'timeout']) {
    for (const value of [-1, 1001, 0.5, '1', NaN, Infinity, null, undefined]) {
      assert.throws(() => run({ [key]: value }), RangeError);
    }
  }
  assert.throws(() => run({ stalled: 1 }), TypeError);
});
