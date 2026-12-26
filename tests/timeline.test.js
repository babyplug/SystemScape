'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { simulate, initial } = require('../timeline.js');
const read = (time, replica, delays = {}) => simulate({ ...initial, ...delays, replica, time });

test('initial read succeeds with stale v1 on C', () => {
  const s = simulate(initial);
  assert.deepEqual(s.versions, { A: 2, B: 2, C: 1 });
  assert.equal(s.version, 1);
  assert.equal(s.stale, true);
  assert.deepEqual(s.events.map(e => e.at), [0, 100, 180, 200, 300]);
});

test('v1 is fresh until the write and A immediately sees v2', () => {
  for (const replica of ['A', 'B', 'C']) {
    for (const t of [0, 99]) {
      const s = read(t, replica);
      assert.equal(s.version, 1);
      assert.equal(s.stale, false);
    }
    assert.equal(read(100, replica).stale, replica !== 'A');
  }
  assert.equal(read(100, 'A').version, 2);
});

test('before, at and after arrival on each replica, including reversed order', () => {
  for (const delays of [{ b: 80, c: 200 }, { b: 230, c: 20 }, { b: 33, c: 33 }]) {
    for (const node of ['B', 'C']) {
      const at = 100 + delays[node.toLowerCase()];
      for (const t of [at - 1, at, at + 1]) {
        const s = read(t, node, delays);
        assert.equal(s.stale, t < at);
        assert.equal(s.version, t < at ? 1 : 2);
      }
    }
  }
});

test('zero delays put write before both arrivals and the read last', () => {
  const s = read(100, 'C', { b: 0, c: 0 });
  assert.deepEqual(s.events.map(e => [e.kind, e.node]), [
    ['init', undefined], ['write', 'A'], ['receive', 'B'], ['receive', 'C'], ['read', 'C'],
  ]);
  assert.deepEqual(s.versions, { A: 2, B: 2, C: 2 });
  assert.equal(s.stale, false);
  assert.deepEqual(read(100, 'B', { b: 0, c: 500 }).versions, { A: 2, B: 2, C: 1 });
});

test('backward scrub, upper bound and reset are deterministic', () => {
  const before = simulate(initial);
  assert.equal(read(600, 'B', { b: 500 }).version, 2);
  assert.equal(read(599, 'B', { b: 500 }).version, 1);
  assert.deepEqual(read(0, 'A').versions, { A: 1, B: 1, C: 1 });
  assert.deepEqual(simulate(initial), before);
});

test('reject missing, non-integer, out-of-range and unknown inputs', () => {
  assert.throws(() => simulate(), RangeError);
  for (const key of ['time', 'b', 'c']) {
    for (const value of [-1, 0.5, NaN, Infinity, null, '', '0', undefined, key === 'time' ? 601 : 501]) {
      assert.throws(() => simulate({ ...initial, [key]: value }), RangeError);
    }
  }
  for (const node of ['D', 'a', '', '__proto__', null]) assert.throws(() => read(0, node), RangeError);
});
