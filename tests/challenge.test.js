'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ring = require('../ring');
const { initial, count, start, path, reveal, next, replay } = require('../challenge');

test('stable replay clears answers, preserves seed and keeps other ring data unchanged', () => {
  const base = start(initial);
  const saved = structuredClone(base);
  const revealed = reveal(base, true, 'D');
  assert.deepEqual(base, saved);
  assert.deepEqual(replay(revealed), saved);
  assert.deepEqual(replay(revealed, true), start({ ...initial, seed: 5 }));
  assert.equal(replay(start({ ...initial, seed: 4294967295 }), true).config.seed, 0);
  assert.ok(base.keys.every(key => Object.keys(key).join() === 'id,at'));
  assert.equal(base.answer, null);
});

test('one score per reveal, optional destination must match, no skipping or advancing past end', () => {
  let s = start(initial);
  assert.strictEqual(next(s), s);
  assert.equal(reveal(s, true, 'A').score, 0);
  assert.equal(reveal(s, false).score, 0);
  assert.equal(reveal(s, true).score, 1);
  for (let i = 0; i < count; i++) {
    assert.equal(s.index, i);
    assert.equal(s.answer, null);
    s = reveal(s, i === 0 || i === 3);
    assert.equal(s.score, i + 1);
    assert.strictEqual(reveal(s, false), s);
    if (i + 1 < count) s = next(s);
  }
  assert.strictEqual(next(s), s);
  assert.equal(s.answer.steps[0].wrap, true);
});

test('owners and walks agree with stable physical removal across 3456 questions', () => {
  let checked = 0;
  for (let seed = 0; seed < 64; seed++) for (let size = 2; size <= 4; size++) {
    const nodes = [...'ABCD'].slice(0, size);
    for (const remove of nodes) {
      const source = Ring.compare({ nodes, copies: 2 }, { nodes: nodes.filter(n => n !== remove), copies: 2 }, seed, count);
      let s = start({ seed, size, remove });
      assert.deepEqual(s.after, s.before.filter(p => p.node !== remove));
      assert.equal(s.after.length, 2 * (size - 1));
      for (const key of source.keys) {
        const moved = key.from !== key.to;
        s = reveal(s, moved, moved ? key.to : '');
        const { from, to, steps, correct } = s.answer;
        assert.deepEqual([from, to, correct], [key.from, key.to, true]);
        assert.equal(moved, from === remove);
        assert.equal(steps[0].node, from);
        assert.equal(steps.at(-1).node, to);
        assert.ok(steps.slice(0, -1).every(p => p.skipped && p.node === remove));
        assert.equal(steps.some(p => p.wrap), Ring.route(s.after, key.at).wrap);
        for (let i = 1; i < steps.length; i++) {
          assert.equal(steps[i].index, (steps[i - 1].index + 1) % s.before.length);
        }
        if (size === 2) assert.equal(to, s.after[0].node);
        checked++;
        s = next(s);
      }
      assert.equal(s.score, count);
    }
  }
  assert.equal(checked, 3456);
});

test('exact coordinate ties retain node and vnode ordering and wrap after skipped points', () => {
  const before = [
    { node: 'A', at: 10, i: 0 }, { node: 'A', at: 10, i: 1 },
    { node: 'B', at: 10, i: 0 }, { node: 'B', at: 20, i: 1 },
  ];
  const tied = path(before, before.slice(2), 10, 'A');
  assert.deepEqual(tied.steps.map(s => s.index), [0, 1, 2]);
  assert.deepEqual([tied.from, tied.to], ['A', 'B']);
  const crossed = path(before, before.slice(0, 2), 20, 'B');
  assert.deepEqual(crossed.steps.map(s => s.wrap), [false, true]);
  assert.equal(path(before, before.slice(2), 21, 'A').steps[0].wrap, true);
});

test('invalid seeds, sizes, removals and guesses fail without scoring', () => {
  assert.throws(() => start());
  for (const seed of [-1, 4294967296, NaN, '4', 1.5]) assert.throws(() => start({ ...initial, seed }));
  for (const size of [1, 5, '2', 2.5]) assert.throws(() => start({ ...initial, size }), RangeError);
  for (const remove of ['D', 'AB', '', null]) assert.throws(() => start({ ...initial, size: 2, remove }), RangeError);
  const s = start(initial);
  for (const args of [[null], ['move'], [false, 'A'], [true, 'B'], [true, 'Z']]) {
    assert.throws(() => reveal(s, ...args), RangeError);
  }
  assert.equal(s.score, 0);
  assert.equal(s.answer, null);
});
