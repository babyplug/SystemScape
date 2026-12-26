'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, simulate, merge, Collision } = require('../conflict');
const run = config => simulate({ ...initial, ...config });

test('absolute winner drops one decrement, union counts two IDs once', () => {
  const m = run();
  assert.deepEqual([m.winner, m.discarded, m.absolute, m.total], ['B-1', 'A-1', 6, 3]);
  assert.deepEqual(m.trace.map(step => [step.id, step.duplicate, step.absolute, step.total]), [
    ['A-1', false, 7, 7], ['B-1', false, 6, 3], ['A-1', true, 6, 3],
  ]);
  assert.equal(m.duplicates, 1);
  assert.deepEqual(merge([m.sides.A], [m.sides.B]), merge([m.sides.B], [m.sides.A]));
  m.events[0].delta = 999;
  assert.deepEqual(run(), simulate(initial));
  assert.equal(run().events[0].delta, -3);
});

test('set union is commutative, associative and idempotent across overlapping sets', () => {
  const pool = [
    { id: 'B-1', delta: -3, time: 2 }, { id: 'A-1', delta: -3, time: 2 },
    { id: 'A-2', delta: 7, time: 3 }, { id: 'B-2', delta: 0, time: 3 },
  ];
  const sets = Array.from({ length: 16 }, (_, mask) => pool.filter((_, i) => mask & (1 << i)));
  for (const x of sets) {
    assert.deepEqual(merge(x, x), merge([], x));
    assert.deepEqual(merge(x, [...x, ...x]), merge(x, []));
    for (const y of sets) {
      assert.deepEqual(merge(x, y), merge(y, x));
      for (const z of sets) {
        assert.deepEqual(merge(merge(x, y), z), merge(x, merge(y, z)));
      }
    }
  }
});

test('delivery order and replay do not change the outcome, ties go to B', () => {
  for (const ta of [0, 1, 2, 999]) for (const tb of [0, 1, 2, 999]) {
    for (const order of ['AB', 'BA']) for (const replay of ['none', 'same']) {
      const m = run({ a: 5, b: -2, ta, tb, order, replay });
      assert.equal(m.total, 13);
      assert.equal(m.absolute, ta > tb ? 15 : 8);
      assert.equal(m.winner, ta > tb ? 'A-1' : 'B-1');
      assert.equal(m.trace[0].id, order[0] + '-1');
      assert.equal(m.duplicates, replay === 'none' ? 0 : 1);
      assert.equal(m.events.length, 2);
    }
  }
});

test('same ID with conflicting quantity or time fails in either direction', () => {
  const original = { id: 'A-1', delta: 0, time: 1 };
  for (const changed of [{ ...original, delta: 1 }, { ...original, time: 2 }]) {
    assert.throws(() => merge([original], [changed]), Collision);
    assert.throws(() => merge([changed], [original]), Collision);
  }
  for (const order of ['AB', 'BA']) {
    assert.throws(() => run({ order, replay: 'conflict', a: 999, b: -999 }), Collision);
  }
});

test('independent equal sales can oversell, totals are never clamped', () => {
  const sold = run({ base: 1, a: -1, b: -1, ta: 0, tb: 0 });
  assert.deepEqual([sold.absolute, sold.total], [0, -1]);
  assert.equal(run({ base: 0, a: 0, b: 0 }).total, 0);
  assert.equal(run({ base: 0, a: -999, b: -999 }).total, -1998);
  assert.equal(run({ base: 999, a: 999, b: 999 }).total, 2997);
});

test('invalid scenarios and malformed events are rejected', () => {
  assert.throws(() => simulate(), RangeError);
  for (const key of ['base', 'a', 'b', 'ta', 'tb']) {
    for (const bad of [undefined, null, '0', 1.5, NaN, Infinity, 1000, ['a', 'b'].includes(key) ? -1000 : -1]) {
      assert.throws(() => run({ [key]: bad }), RangeError);
    }
  }
  assert.throws(() => run({ order: 'AA' }), RangeError);
  assert.throws(() => run({ replay: true }), RangeError);
  for (const change of [{ id: '' }, { id: 1 }, { delta: 1000 }, { time: -1 }, { extra: 3 }]) {
    assert.throws(() => merge([], [{ id: 'A-1', delta: 1, time: 0, ...change }]), RangeError);
  }
});
