'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { replicas, evaluate } = require('../quorum.js');

const initial = { n: 4, r: 2, w: 2, acks: ['A', 'B'], reads: ['C', 'D'] };

test('threshold equality allows both stale and fresh successful reads', () => {
  const disjoint = evaluate(initial);
  assert.equal(disjoint.guaranteed, false);
  assert.deepEqual(disjoint.overlap, []);
  assert.equal(disjoint.version, 1);
  assert.equal(disjoint.stale, true);
  const shared = evaluate({ ...initial, reads: ['C', 'B'] });
  assert.equal(shared.guaranteed, false);
  assert.deepEqual(shared.overlap, ['B']);
  assert.equal(shared.version, 2);
  assert.equal(shared.stale, false);
});

test('all exact ACK/read subset pairs for N=1..6 attain the tight lower bound', () => {
  let pairs = 0;
  for (let n = 1; n <= 6; n++) {
    const nodes = replicas(n);
    const sets = Array.from({ length: (1 << n) - 1 }, (_, i) =>
      nodes.filter((_, bit) => (i + 1) & (1 << bit)));
    const minimum = Array.from({ length: n + 1 }, () => Array(n + 1).fill(Infinity));
    for (const acks of sets) {
      for (const reads of sets) {
        const w = acks.length, r = reads.length;
        const s = evaluate({ n, r, w, acks, reads });
        const common = reads.filter(id => acks.includes(id));
        assert.deepEqual(s.overlap, common);
        assert.equal(s.minimum, Math.max(0, r + w - n));
        assert.equal(s.guaranteed, r + w > n);
        assert.ok(s.writeOK && s.readOK && common.length >= s.minimum);
        assert.equal(s.version, common.length ? 2 : 1);
        assert.equal(s.stale, !common.length);
        minimum[r][w] = Math.min(minimum[r][w], common.length);
        pairs++;
      }
    }
    for (let r = 1; r <= n; r++) {
      for (let w = 1; w <= n; w++) assert.equal(minimum[r][w], Math.max(0, r + w - n));
    }
  }
  assert.equal(pairs, 5214);
});

test('underfilled reads never return a value, even if one responder has v2', () => {
  for (const reads of [[], ['A'], ['C']]) {
    const s = evaluate({ ...initial, reads, w: 3, acks: ['A', 'B', 'C'] });
    assert.ok(s.guaranteed && s.writeOK && !s.readOK);
    assert.equal(s.version, null);
    assert.equal(s.stale, null);
  }
});

test('failed writes may expose v2 or v1 with no freshness verdict', () => {
  for (const acks of [[], ['A'], ['A', 'C']]) {
    const s = evaluate({ ...initial, acks, w: 3 });
    assert.ok(s.guaranteed && !s.writeOK && s.readOK);
    assert.equal(s.version, acks.includes('C') ? 2 : 1);
    assert.equal(s.stale, null);
  }
});

test('supersets use all answers and preserve the replica order', () => {
  const s = evaluate({ n: 8, r: 1, w: 1, acks: ['H', 'B'], reads: ['C', 'H', 'B'] });
  assert.deepEqual(s.overlap, ['B', 'H']);
  assert.equal(s.minimum, 0);
  assert.equal(s.version, 2);
  assert.deepEqual(s.members.map(m => m.version), [1, 2, 1, 1, 1, 1, 1, 2]);
  assert.deepEqual(evaluate(initial), evaluate({ ...initial, acks: ['B', 'A'] }));
});

test('reject invalid counts, duplicate votes and out-of-universe replicas', () => {
  for (const key of ['n', 'r', 'w']) {
    for (const value of [undefined, null, '1', 0, -1, 1.5, Infinity, NaN, key === 'n' ? 9 : 5]) {
      assert.throws(() => evaluate({ ...initial, [key]: value }), RangeError);
    }
  }
  for (const key of ['acks', 'reads']) {
    for (const value of [null, 'A', ['A', 'A'], ['E'], ['a'], [1], Array(1)]) {
      assert.throws(() => evaluate({ ...initial, [key]: value }), RangeError);
    }
  }
});
