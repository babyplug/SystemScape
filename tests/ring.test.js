'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { hash, points, owner, compare, traffic, placement, assignments, availability, migrationBudget } = require('../ring.js');
const config = (ids, copies = 1) => ({ nodes: [...ids], copies });

test('fixed UTF-8 hash vectors', () => {
  assert.equal(hash('hello'), 2290972270);
  assert.equal(hash('ทดสอบ'), 753858999);
});

test('worked example including exact matches, predecessor and wraparound', () => {
  const ring = [20, 60, 90].map((at, i) => ({ at, node: 'ABC'[i] }));
  const next = [ring[0], { at: 40, node: 'D' }, ...ring.slice(1)];
  const keys = [0, 10, 20, 25, 40, 55, 60, 90, 95, 4294967295];
  assert.equal(keys.map((k) => owner(ring, k)).join(''), 'AAABBBBCAA');
  assert.equal(keys.map((k) => owner(next, k)).join(''), 'AAADDBBCAA');
});

test('repeatable default example and conservation of key counts', () => {
  const run = () => compare(config('ABC'), config('ABCD'), 480, 120);
  const r = run();
  assert.deepEqual(r, run());
  assert.deepEqual([r.moved, r.stayed, r.modulo], [27, 93, 80]);
  for (const [id, d] of r.distribution) {
    assert.equal(d.before, r.keys.filter((k) => k.from === id).length);
    assert.equal(d.after, r.keys.filter((k) => k.to === id).length);
  }
});

test('joining only transfers to the new node, removing only from that node', () => {
  for (const seed of [0, 1, 42, 4294967295])
    for (const v of [1, 8, 32]) {
      const a = config('ACD', v),
        b = config('ABCD', v);
      const add = compare(a, b, seed, 500),
        remove = compare(b, a, seed, 500);
      assert.equal(add.moved, remove.moved);
      assert.ok(add.keys.every((k) => k.from === k.to || k.to === 'B'));
      assert.ok(remove.keys.every((k) => k.from === k.to || k.from === 'B'));
      assert.deepEqual(
        add.keys.map((k) => k.at),
        remove.keys.map((k) => k.at),
      );
      assert.deepEqual(
        add.ring.filter((p) => p.node !== 'B'),
        remove.ring,
      );
      for (const k of add.keys) {
        assert.equal(k.modFrom, a.nodes[k.at % 3]);
        assert.equal(k.modTo, b.nodes[k.at % 4]);
      }
    }
});

test('same topology moves nothing, including one node and zero keys', () => {
  for (const c of [config('A'), config('ABC', 16)])
    for (const count of [0, 100]) {
      const r = compare(c, c, 12, count);
      assert.deepEqual([r.moved, r.modulo, r.stayed], [0, 0, count]);
    }
});

test('membership order affects modulo but not ring ownership', () => {
  const r = compare(config('ABC'), config('CAB'), 9, 200);
  assert.equal(r.moved, 0);
  assert.equal(r.modulo, 200);
});

test('more virtual nodes retain existing points and do not affect modulo', () => {
  const r = compare(config('AB'), config('AB', 8), 100, 200);
  assert.equal(r.modulo, 0);
  assert.equal(r.ring.length, 16);
  assert.deepEqual(
    r.ring.filter((p) => p.i === 0),
    points(['A', 'B'], 1, 100),
  );
});

test('seed changes both coordinates and key hashes', () => {
  const c = config('ABC');
  const a = compare(c, c, 42, 4),
    b = compare(c, c, 43, 4);
  assert.notDeepEqual(a.ring, b.ring);
  assert.notDeepEqual(
    a.keys.map((k) => k.at),
    b.keys.map((k) => k.at),
  );
});

test('binary search picks the first point on an exact tie', () => {
  assert.equal(
    owner(
      [
        { at: 1, node: 'A' },
        { at: 1, node: 'B' },
      ],
      1,
    ),
    'A',
  );
});

test('reject empty rings, duplicate nodes, invalid counts, copies and seeds', () => {
  assert.throws(() => owner([], 0));
  for (const ids of [[], ['A', 'A'], ['']]) assert.throws(() => points(ids, 1, 0));
  for (const v of [0, 65, 1.5]) assert.throws(() => points(['A'], v, 1));
  for (const seed of [-1, 2 ** 32, NaN]) assert.throws(() => points(['A'], 1, seed));
  for (const n of [-1, 1.1, 10001]) assert.throws(() => compare(config('A'), config('B'), 0, n));
});

test('worked example uses the same paired lookup for the path and the table', () => {
  const { workedExample, route } = require('../ring.js');
  const pair = workedExample();
  assert.equal(pair.size, 100);
  assert.deepEqual(
    pair.keys.filter((k) => k.from !== k.to).map((k) => k.at),
    [25, 40],
  );
  for (const k of pair.keys) {
    assert.equal(route(pair.old, k.at).node, k.from);
    assert.equal(route(pair.ring, k.at).node, k.to);
  }
  assert.deepEqual(route(pair.ring, 25), { node: 'D', at: 40, exact: false, wrap: false });
  assert.deepEqual(route(pair.ring, 40), { node: 'D', at: 40, exact: true, wrap: false });
  for (const ring of [pair.old, pair.ring]) {
    assert.deepEqual(route(ring, 95), { node: 'A', at: 20, exact: false, wrap: true });
  }
});

test('trace resolves the actual replica before and after a node removal', () => {
  const { route } = require('../ring.js');
  const pair = compare(config('ABC', 8), config('AC', 8), 123, 200);
  const prior = JSON.stringify(pair.keys);
  for (const k of pair.keys) {
    for (const ring of [pair.old, pair.ring]) {
      const expected = ring.find((p) => p.at >= k.at) ?? ring[0];
      const point = route(ring, k.at);
      assert.equal(point.at, expected.at);
      assert.equal(point.node, expected.node);
      assert.equal(point.wrap, expected.at < k.at);
    }
  }
  assert.equal(JSON.stringify(pair.keys), prior);
});

test('changing virtual points keeps inputs fixed and conserves physical counts', () => {
  const base = config('ABCD');
  const inputs = (pair) => pair.keys.map(({ id, at }) => [id, at]);
  const original = inputs(compare(base, base, 480, 120));
  for (const copies of [1, 2, 4, 8, 16, 32]) {
    const next = config('ABCD', copies);
    const pair = compare(base, next, 480, 120);
    assert.deepEqual(pair, compare(base, next, 480, 120));
    assert.deepEqual(inputs(pair), original);
    for (const side of ['before', 'after']) {
      const counts = [...pair.distribution.values()].map((d) => d[side]);
      assert.equal(
        counts.reduce((a, b) => a + b),
        120,
      );
      assert.equal(pair.load[side].ratio, Math.max(...counts) / 30);
    }
  }
  const { load } = compare(config('ABCD', 2), config('ABCD', 4), 480, 120);
  assert.equal(load.before.peak, 41);
  assert.equal(load.after.peak, 58);
});

test('load includes idle machines and excludes removed machines; empty ratio is undefined mathematically', () => {
  const one = config('A', 32),
    many = config('ABC');
  const { load } = compare(many, one, 7, 1);
  assert.deepEqual(load.before, { peak: 1, mean: 1 / 3, ratio: 3 });
  assert.deepEqual(load.after, { peak: 1, mean: 1, ratio: 1 });
  const empty = compare(one, many, 0, 0);
  for (const side of ['before', 'after'])
    assert.deepEqual(empty.load[side], { peak: 0, mean: 0, ratio: null });
});

test('colliding physical node positions assign every key to the same tie winner in either order', () => {
  for (const nodes of [
    ['zhv6bt', '1m0ddpr'],
    ['1m0ddpr', 'zhv6bt'],
  ]) {
    const topology = { nodes, copies: 1 };
    const pair = compare(topology, topology, 42, 100);
    assert.deepEqual(
      pair.ring.map((p) => p.at),
      [1634864427, 1634864427],
    );
    assert.equal(owner(pair.ring, 1634864427), '1m0ddpr');
    assert.equal(pair.distribution.get('1m0ddpr').after, 100);
    assert.equal(pair.distribution.get('zhv6bt').after, 0);
    assert.equal(pair.load.after.ratio, 2);
  }
});

test('seed 808 moves two of four keys between distinct physical owners', () => {
  const before = config('ABC'), after = config('ABC', 8);
  const pair = compare(before, after, 808, 4);
  assert.deepEqual(pair.keys.map(({ from, to }) => from + to), ['AA', 'AB', 'BB', 'BC']);
  assert.equal(pair.moved, 2);
  assert.equal(pair.stayed, 2);
  assert.deepEqual(pair.transfers, [
    { from: 'A', to: 'B', count: 1 },
    { from: 'B', to: 'C', count: 1 },
  ]);
  for (const result of [compare(before, after, 808, 0), compare(after, after, 808, 4)]) {
    assert.equal(result.moved, 0);
    assert.deepEqual(result.transfers, []);
  }
});

test('group repeated moves by directed owner pair across addition and removal', () => {
  const a = config('ABC'), b = config('ABCD');
  for (const [before, after] of [[a, b], [b, a]]) {
    const { keys, moved, transfers } = compare(before, after, 480, 120);
    assert.equal(moved, 27);
    assert.equal(transfers.reduce((sum, pair) => sum + pair.count, 0), moved);
    assert.equal(new Set(transfers.map(p => p.from + p.to)).size, transfers.length);
    for (const { from, to, count } of transfers) {
      assert.notEqual(from, to);
      assert.equal(count, keys.filter(k => k.from === from && k.to === to).length);
    }
  }
});

test('five keys at 1000 RPS keep their weights as ownership changes', () => {
  const base = config('ABCD');
  for (const copies of [1, 2, 4, 8, 16, 32]) {
    const pair = compare(base, config('ABCD', copies), 480, 5);
    const original = structuredClone(pair);
    const equal = traffic(pair, 1000);
    assert.equal(equal.regularRate, 200);
    for (const row of equal.nodes) assert.equal(row.rps, row.keys * 200);
    for (const key of pair.keys) {
      const load = traffic(pair, 1000, key.id);
      assert.equal(load.hotRate, 600);
      assert.equal(load.regularRate, 100);
      assert.equal(load.nodes.reduce((sum, row) => sum + row.rps, 0), 1000);
      for (const row of load.nodes) {
        assert.equal(row.hasHot, key.to === row.node);
        const expected = pair.keys.filter(k => k.to === row.node)
          .reduce((sum, k) => sum + (k.id === key.id ? 600 : 100), 0);
        assert.equal(row.rps, expected);
      }
    }
    assert.deepEqual(pair, original);
  }
});

test('traffic handles empty rings of keys, one key, zero rate and rejected input', () => {
  const a = config('ABC');
  const empty = compare(a, a, 480, 0);
  assert.equal(traffic(empty, 1000).assigned, 0);
  assert.ok(traffic(empty, 1000).nodes.every(row => row.rps === 0));
  const one = compare(a, a, 480, 1);
  for (const id of [null, 'key-001']) {
    const rows = traffic(one, 1000, id).nodes;
    assert.deepEqual(rows.map(row => row.rps), rows.map(row => row.keys * 1000));
    assert.ok(traffic(one, 0, id).nodes.every(row => row.rps === 0));
  }
  for (const rate of [-1, 0.5, NaN, Infinity, '1000', 1e9 + 1])
    assert.throws(() => traffic(one, rate), RangeError);
  assert.throws(() => traffic(one, 1000, 'unknown'), RangeError);
});

test('fractional loads stay on current physical machines after removal and addition', () => {
  for (const names of ['AB', 'ABCD']) {
    const pair = compare(config('ABC'), config(names, 4), 42, 120);
    for (const id of [null, 'key-045']) {
      const { nodes } = traffic(pair, 1001, id);
      assert.deepEqual(nodes.map(row => row.node), [...names]);
      assert.ok(Math.abs(nodes.reduce((sum, row) => sum + row.rps, 0) - 1001) < 1e-9);
    }
  }
});

test('RF 3 walks A,A,B,A,C and takes only distinct physical owners', () => {
  const a = config('ABC', 4);
  const pair = compare(a, a, 119, 1);
  const original = structuredClone(pair);
  const plan = placement(pair.ring, pair.keys[0].at, 3);
  assert.deepEqual(plan.steps.map(s => s.node), [...'AABAC']);
  assert.deepEqual(plan.steps.map(s => s.skipped), [false, true, false, true, false]);
  assert.deepEqual(plan.owners, [...'ABC']);
  assert.equal(plan.shortfall, 0);
  assert.deepEqual(pair, original);
});

test('one traversal bounds shortfalls even for an oversized RF', () => {
  const ring = points(['A', 'B'], 4, 119);
  for (const rf of [3, 8, Number.MAX_SAFE_INTEGER]) {
    const plan = placement(ring, 1783951004, rf);
    assert.deepEqual(plan.owners, ['A', 'B']);
    assert.equal(plan.shortfall, rf - 2);
    assert.equal(plan.steps.length, ring.length);
    assert.equal(new Set(plan.steps.map(s => s.at)).size, ring.length);
  }
});

test('placement includes exact positions and wraps at either lookup or traversal', () => {
  const ring = [...'ABC'].map((node, i) => ({ node, at: (i + 1) * 10 }));
  for (const [at, expected] of [[20, 'BCA'], [21, 'CAB'], [30, 'CAB'], [31, 'ABC']]) {
    assert.deepEqual(placement(ring, at, 3).owners, [...expected]);
    const first = placement(ring, at, 1);
    assert.deepEqual(first.owners, [owner(ring, at)]);
    assert.equal(first.steps.length, 1);
    assert.equal(first.shortfall, 0);
  }
});

test('collisions retain distinct machines but skip repeated virtual positions', () => {
  const real = points(['zhv6bt', '1m0ddpr'], 1, 42);
  assert.deepEqual(placement(real, 1634864427, 2).owners, ['1m0ddpr', 'zhv6bt']);
  const ring = [...'AAB'].map((node, i) => ({ node, i, at: 7 }));
  const plan = placement(ring, 7, 3);
  assert.deepEqual(plan.owners, ['A', 'B']);
  assert.deepEqual(plan.steps.map(s => s.skipped), [false, true, false]);
  assert.equal(plan.shortfall, 1);
});

test('placement rejects invalid factors and an empty ring', () => {
  const ring = points(['A'], 1, 0);
  for (const rf of [0, -1, 1.5, NaN, Infinity, undefined, '3', 2 ** 53])
    assert.throws(() => placement(ring, 0, rf), RangeError);
  assert.throws(() => placement([], 0, 1), /empty ring/);
});

test('RF 3, R 2 preserves assignments during outages and restores all reads', () => {
  const a = config('ABC', 4);
  const pair = compare(a, a, 119, 5);
  const fixed = assignments(pair, 3);
  const snapshot = structuredClone({ pair, fixed });
  const down = new Set();
  const read = () => availability(fixed, 2, down);
  const initial = read();
  assert.deepEqual(initial.counts, { full: 5, degraded: 0, unavailable: 0 });
  down.add('A');
  assert.deepEqual(read().counts, { full: 0, degraded: 5, unavailable: 0 });
  assert.deepEqual(read().keys.get('key-001').responding, ['B', 'C']);
  down.add('B');
  assert.deepEqual(read().counts, { full: 0, degraded: 0, unavailable: 5 });
  assert.deepEqual(read().keys.get('key-001').responding, ['C']);
  down.clear();
  assert.deepEqual(read(), initial);
  assert.deepEqual({ pair, fixed }, snapshot);
});

test('a fourth machine cannot replace a failed owner, even for a failed primary', () => {
  const a = config('ABCD');
  const fixed = assignments(compare(a, a, 480, 120), 3);
  const down = new Set('AB');
  const result = availability(fixed, 2, down);
  assert.deepEqual(result.counts, { full: 0, degraded: 52, unavailable: 68 });
  for (const [id, plan] of fixed.plans) {
    const row = result.keys.get(id);
    assert.deepEqual(row.responding, plan.owners.filter(node => !down.has(node)));
    assert.equal(row.status, row.responding.length >= 2 ? 'degraded' : 'unavailable');
  }
  const primary = availability(fixed, 2, new Set('D'));
  assert.deepEqual(primary.keys.get('key-002'), { responding: ['C', 'B'], status: 'degraded' });
});

test('under-replication never reduces R or counts missing copies as healthy', () => {
  const a = config('AB', 8);
  const fixed = assignments(compare(a, a, 119, 1), 3);
  assert.equal(availability(fixed, 2, new Set()).counts.degraded, 1);
  assert.equal(availability(fixed, 3, new Set()).counts.unavailable, 1);
  const b = config('A', 32);
  const pair = compare(b, b, 119, 1);
  for (const rf of [1, 3]) {
    const one = assignments(pair, rf);
    assert.equal(availability(one, 1, new Set()).keys.get('key-001').status,
      rf === 1 ? 'full' : 'degraded');
    assert.equal(availability(one, 1, new Set('A')).counts.unavailable, 1);
  }
});

test('empty samples have no reads, and invalid R is rejected even with no keys', () => {
  const a = config('ABC');
  const fixed = assignments(compare(a, a, 0, 0), 3);
  const result = availability(fixed, 2, new Set('ABC'));
  assert.deepEqual(result.counts, { full: 0, degraded: 0, unavailable: 0 });
  assert.equal(result.keys.size, 0);
  for (const r of [0, -1, 1.5, 4, NaN, Infinity, '2', undefined])
    assert.throws(() => availability(fixed, r, new Set()), RangeError);
});

test('seed 204 budgets 250 primary moves over three directed pairs at shared bandwidth', () => {
  const pair = compare(config('ABCD'), config('ABCD', 2), 204, 500);
  const original = structuredClone(pair);
  const budget = migrationBudget(pair.transfers, 4, 100);
  assert.deepEqual(budget.total, { count: 250, mib: 1000, seconds: 10 });
  assert.deepEqual(budget.pairs, [
    { from: 'B', to: 'D', count: 75, mib: 300, seconds: 3 },
    { from: 'A', to: 'C', count: 135, mib: 540, seconds: 5.4 },
    { from: 'C', to: 'B', count: 40, mib: 160, seconds: 1.6 },
  ]);
  assert.equal(budget.total.count, pair.moved);
  assert.deepEqual(pair, original);
});

test('budget follows reversed transfers and accepts fractional MiB and MiB/s', () => {
  const a = config('ABC'), b = config('ABCD');
  for (const [before, after, from, to] of [[a, b, 'C', 'D'], [b, a, 'D', 'C']]) {
    const pair = compare(before, after, 480, 120);
    const budget = migrationBudget(pair.transfers, 0.5, 2.5);
    assert.deepEqual(budget.pairs, [{ from, to, count: 27, mib: 13.5, seconds: 5.4 }]);
    assert.equal(budget.total.mib, 13.5);
  }
});

test('zero keys and unchanged topology both require zero volume and time', () => {
  const a = config('ABC');
  for (const pair of [compare(a, config('ABCD'), 480, 0), compare(a, a, 480, 120)]) {
    assert.deepEqual(migrationBudget(pair.transfers, 4, 100), {
      total: { count: 0, mib: 0, seconds: 0 }, pairs: [],
    });
  }
});

test('reject invalid sizes, bandwidth, counts, overflow and time underflow', () => {
  const pairs = [{ from: 'A', to: 'B', count: 1 }];
  for (const invalid of [0, -1, Infinity, NaN, '4', null, undefined, Number.MAX_VALUE]) {
    assert.throws(() => migrationBudget([], 4, invalid), RangeError);
    assert.throws(() => migrationBudget(pairs, invalid, 100), RangeError);
  }
  for (const count of [-1, 1.5, Infinity, NaN, 2 ** 53])
    assert.throws(() => migrationBudget([{ count }], 4, 100), RangeError);
  assert.throws(() => migrationBudget([...pairs, ...pairs], 5e15, 1), RangeError);
  assert.throws(() => migrationBudget(pairs, 4, Number.MIN_VALUE), RangeError);
  assert.throws(() => migrationBudget(pairs, Number.MIN_VALUE, 100), RangeError);
});
