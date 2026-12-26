'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, keys, act, inspect, apply, limit } = require('../reshard');
const step = state => act(state, { type: 'step' });
const cut = state => act(state, { type: 'cutover' });
const write = (state, key, price) => act(state, { type: 'write', key, price });
const [one, two, three] = keys;

test('snapshot includes pre-copy edits and excludes later edits on either side of the copy cursor', () => {
  const start = initial();
  const boundary = step(write(start, one, 110));
  assert.equal(start.source[one].price, 100);
  assert.deepEqual(boundary.snapshot[one], { price: 110, version: 2 });
  assert.equal(boundary.log.length, 0);
  let s = step(boundary);
  s = write(s, one, 111);
  s = write(s, three, 310);
  s = step(step(s));
  assert.deepEqual(s.target, boundary.snapshot);
  assert.deepEqual(inspect(s).different, [one, three]);
  assert.deepEqual(s.log.map(e => [e.seq, e.key, e.version]), [[1, one, 3], [2, three, 2]]);
  assert.strictEqual(cut(s), s);
  s = step(s);
  assert.deepEqual(inspect(s).different, [three]);
  assert.deepEqual(inspect(s).pending, [s.log[1]]);
  s = step(s);
  assert.deepEqual(s.source, s.target);
  assert.equal(inspect(s).ready, true);
});

test('cutover checks copy, log cursor, version and price at the current barrier', () => {
  let s = initial();
  for (let i = 0; i < 4; i++) {
    assert.strictEqual(cut(s), s);
    s = step(s);
  }
  assert.equal(inspect(s).ready, true);
  for (const bad of [{ price: 100, version: 2 }, { price: 99, version: 1 }, undefined]) {
    const mismatch = { ...s, target: { ...s.target, [one]: bad } };
    assert.strictEqual(cut(mismatch), mismatch);
  }
  s = write(s, two, 220);
  const ahead = { ...s, target: { ...s.source } };
  assert.strictEqual(cut(ahead), ahead);
  assert.strictEqual(cut(s), s);
  s = write(s, two, 200);
  assert.equal(s.source[two].price, s.target[two].price);
  assert.equal(inspect(s).ready, false);
  s = step(s);
  assert.equal(s.target[two].price, 220);
  assert.strictEqual(cut(s), s);
  s = step(s);
  assert.deepEqual(s.target[two], { price: 200, version: 3 });
  assert.equal(cut(s).owner, 'B');
});

test('duplicate replay and delayed snapshot or log never regress newer prices', () => {
  const s = write(write(step(initial()), one, 0), one, 9999);
  const latest = apply({}, one, s.log[1]);
  for (const record of [s.snapshot[one], s.log[0], s.log[1]]) {
    assert.strictEqual(apply(latest, one, record), latest);
  }
  assert.deepEqual(latest[one], { price: 9999, version: 3 });
  assert.throws(() => apply(latest, one, { price: 20, version: 3 }), /Conflicting/);
  let replay = { ...s, target: latest };
  for (let i = 0; i < 5; i++) {
    replay = step(replay);
    assert.deepEqual(replay.target[one], latest[one]);
  }
  assert.equal(inspect(replay).ready, true);
});

test('post-cutover writes only reach B and cannot restart the old copy', () => {
  const copied = keys.reduce(step, step(initial()));
  const done = cut(copied);
  const after = write(write(done, one, 0), one, 80);
  assert.equal(after.owner, 'B');
  assert.deepEqual(after.target[one], { price: 80, version: 3 });
  assert.deepEqual(after.source[one], { price: 100, version: 1 });
  assert.equal(after.log.length, 0);
  assert.strictEqual(cut(after), after);
  assert.strictEqual(step(after), after);
  assert.equal(inspect(after).ready, false);
});

test('bounded deterministic runs preserve accepted edits and drain in sequence', () => {
  function exercise(offset) {
    let s = step(initial());
    for (let i = 0; i < limit; i++) {
      s = write(s, keys[(i + offset) % 3], i);
      if ((i + offset) % 2 === 0) s = step(s);
      assert.equal(s.writes, i + 1);
      assert.equal(s.applied + inspect(s).pending.length, i + 1);
      assert.equal(s.log[i].seq, i + 1);
    }
    assert.throws(() => write(s, one, 500), RangeError);
    for (let i = 0; i < limit; i++) s = step(s);
    assert.equal(s.applied, limit);
    assert.deepEqual(s.source, s.target);
    assert.equal(cut(s).owner, 'B');
    return s;
  }
  for (let offset = 0; offset < 3; offset++) assert.deepEqual(exercise(offset), exercise(offset));
});

test('invalid inputs and no-op edits do not change state, reset has no history', () => {
  const s = step(initial());
  for (const price of [null, -1, 10000, 0.1, '1', Infinity, NaN, undefined]) {
    assert.throws(() => write(s, two, price), RangeError);
  }
  assert.throws(() => write(s, 'unknown', 20), RangeError);
  assert.throws(() => act(s, { type: 'unknown' }), RangeError);
  assert.strictEqual(write(s, two, 200), s);
  assert.equal(s.log.length, 0);
  assert.deepEqual(step(initial()), s);
  assert.deepEqual(inspect(initial()).missing, keys);
});
