'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { simulate, initial } = require('../repair');
const run = options => simulate({ ...initial, ...options });
const kinds = arm => arm.events.map(event => event.kind);

test('one snapshot triggers parallel repairs with different response times', () => {
  const { version, targets, blocking, async } = run();
  assert.equal(version, 2);
  assert.deepEqual(targets, ['B', 'C']);
  assert.deepEqual([blocking.latency, blocking.matchedAt], [40, 40]);
  assert.deepEqual([async.latency, async.matchedAt], [10, 120]);
  for (const arm of [blocking, async]) {
    assert.deepEqual([arm.attempts, arm.applied], [2, 2]);
    assert.deepEqual(arm.final, { A: 2, B: 2, C: 2 });
    assert.deepEqual(arm.events[0].versions, { A: 2, B: 1, C: 1 });
  }
  assert.deepEqual(async.events[2].versions, { A: 2, B: 1, C: 1 });
  blocking.final.B = 99;
  assert.equal(async.final.B, 2);
  assert.deepEqual(run(), simulate(initial));
});

test('all 27 participation combinations use only replies, never a hidden maximum', () => {
  const choices = ['read', 'skip', 'down'];
  for (const A of choices) for (const B of choices) for (const C of choices) {
    const model = run({ A, B, C });
    const result = A === 'read' ? 2 : B === 'read' || C === 'read' ? 1 : null;
    assert.equal(model.version, result);
    const count = result === 2 ? [B, C].filter(s => s === 'read').length : 0;
    for (const arm of [model.async, model.blocking]) {
      assert.equal(arm.attempts, count);
      assert.equal(arm.applied, count);
      assert.equal(arm.matchedAt !== null, count === 2);
      assert.equal(arm.events.find(e => e.kind === 'response').value, result);
      if (!count) assert.equal(arm.latency, 10);
    }
  }
});

test('newer data before, on and after async completion, temporary match revoked', () => {
  for (const after of [60, 109, 110, 111]) {
    const { blocking, async, version } = run({ after, incoming: 3 });
    assert.equal(version, 2);
    for (const arm of [blocking, async]) {
      assert.equal(arm.final.B, 3);
      assert.equal(arm.matchedAt, null);
    }
    assert.equal(blocking.applied, 2);
    assert.equal(async.attempts, 2);
    assert.equal(async.applied, after > 110 ? 2 : 1);
    assert.equal(kinds(async).includes('newer'), after <= 110);
  }
});

test('equal version is a no-op, including ties with immediate writes', () => {
  const { async } = run({ after: 110, incoming: 2 });
  assert.deepEqual(kinds(async).slice(-3), ['incoming', 'same', 'applied']);
  assert.equal(async.applied, 1);
  assert.equal(async.matchedAt, 120);
  const both = run({ after: 0, delay: 0, cost: 0, incoming: 2 });
  assert.deepEqual(kinds(both.async), ['start', 'snapshot', 'incoming', 'response', 'attempt', 'attempt', 'same', 'applied']);
  assert.deepEqual(kinds(both.blocking).slice(-3), ['same', 'applied', 'response']);
  assert.equal(both.blocking.matchedAt, 10);
});

test('rejected C, inclusive deadline and timeout with no late application', () => {
  const failed = run({ fail: true });
  assert.equal(failed.blocking.latency, 40);
  assert.equal(failed.blocking.applied, 1);
  assert.equal(failed.async.matchedAt, null);
  assert.ok(kinds(failed.async).includes('failed'));
  assert.equal(run({ cost: 100 }).blocking.matchedAt, 110);
  const expired = run({ cost: 101, fail: true });
  assert.equal(expired.blocking.latency, 110);
  assert.equal(expired.async.latency, 10);
  for (const arm of [expired.blocking, expired.async]) {
    assert.equal(arm.attempts, 2);
    assert.equal(arm.applied, 0);
    assert.equal(arm.matchedAt, null);
    assert.equal(kinds(arm).filter(k => k === 'expired').length, 2);
    assert.equal(arm.final.C, 1);
  }
});

test('external arrival can complete a match independently of repair', () => {
  const { blocking, async } = run({ B: 'down', incoming: 2, after: 60 });
  assert.equal(blocking.matchedAt, 70);
  assert.equal(async.matchedAt, 120);
  assert.equal(blocking.attempts, 1);
});

test('bounded event log, no regression and accurate accounting across schedules', () => {
  for (const incoming of [0, 2, 3]) for (const after of [0, 1, 100, 500])
    for (const cost of [0, 100, 101, 500]) for (const delay of [0, 500]) {
      const model = run({ incoming, after, cost, delay });
      for (const arm of [model.blocking, model.async]) {
        assert.ok(arm.events.length <= 8);
        assert.equal(kinds(arm).filter(k => k === 'applied').length, arm.applied);
        let previous = arm.events[0];
        for (const event of arm.events) {
          assert.ok(event.at >= previous.at && event.at <= 610);
          for (const node of 'ABC') assert.ok(event.versions[node] >= previous.versions[node]);
          previous = event;
        }
        assert.equal(arm.matchedAt !== null, new Set(Object.values(arm.final)).size === 1);
      }
    }
});

test('reject invalid participants, events and times', () => {
  assert.throws(() => simulate(), RangeError);
  for (const key of ['after', 'cost', 'delay']) {
    for (const bad of [-1, 501, '0', null, NaN, Infinity, 0.1]) assert.throws(() => run({ [key]: bad }), RangeError);
  }
  for (const key of 'ABC') assert.throws(() => run({ [key]: 'unknown' }), RangeError);
  assert.throws(() => run({ incoming: 1 }), TypeError);
  assert.throws(() => run({ fail: 1 }), TypeError);
});
