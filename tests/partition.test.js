'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, simulate } = require('../partition');
const run = changes => simulate({ ...initial, ...changes });

test('non-owner can coordinate without adding a vote, local owner counts once', () => {
  const model = run();
  assert.deepEqual(model.selected.direct, ['A', 'B']);
  assert.equal(model.selected.local, false);
  const [left, right] = model.components;
  assert.deepEqual(left.replicas, ['A', 'B']);
  assert.deepEqual(right.replicas, ['E']);
  assert.deepEqual([left.majority, right.majority], [1, -1]);
  assert.deepEqual([left.read, right.read], [true, false]);
  assert.deepEqual(run({ ingress: 'A' }).selected.direct, ['B', 'C']);
  assert.equal(run({ ingress: 'A' }).selected.component.replicas.length, 2);
});

test('larger group can hold fewer copies and thresholds are independent', () => {
  const [large, small] = run({ groups: 'ACDF/BE', r: 1, w: 2 }).components;
  assert.deepEqual([large.read, large.write, small.read, small.write], [true, false, true, true]);
  assert.deepEqual(small.blocked, [...'ACDF']);
  const isolated = run({ groups: 'C/ABDEF', r: 1, w: 1 }).selected;
  assert.deepEqual(isolated.direct, []);
  assert.equal(isolated.component.read, false);
  assert.equal(isolated.component.write, false);
});

test('healing preserves assignments, shortfall and configured thresholds', () => {
  const plan = { owners: 'EBA', rf: 6, r: 3, w: 4 };
  const before = run({ ...plan, groups: 'ABCDEF' });
  const split = run({ ...plan, groups: 'A/B/C/D/E/F' });
  assert.equal(split.shortfall, 3);
  assert.deepEqual(split.components.flatMap(g => g.replicas).sort(), [...'ABE']);
  const after = run({ ...plan, groups: 'ABCDEF' });
  assert.deepEqual(after, before);
  const group = after.selected.component;
  assert.deepEqual(group.replicas, [...plan.owners]);
  assert.deepEqual([group.read, group.write, group.majority], [true, false, 0]);
  assert.equal(run({ groups: 'ABCDEF', owners: 'ABCDEF', rf: 8, w: 7 }).selected.component.write, false);
  assert.deepEqual(run(), simulate(initial));
});

// Insert the next node into each existing block or append a new block.
function* partitions(rest, blocks = []) {
  if (!rest) {
    yield blocks;
    return;
  }
  for (let i = 0; i <= blocks.length; i++) {
    const next = blocks.slice();
    next[i] = (next[i] || '') + rest[0];
    yield* partitions(rest.slice(1), next);
  }
}

test('all partitions, nonempty owner subsets and ingress paths on six nodes', () => {
  const nodes = [...'ABCDEF'];
  const patterns = new Set();
  let checked = 0;
  for (const blocks of partitions('ABCDEF')) {
    const groups = blocks.join('/');
    patterns.add(groups);
    for (let mask = 1; mask < 64; mask++) {
      const owners = nodes.filter((_, i) => mask & (1 << i)).join('');
      const model = run({ groups, owners, rf: 6, r: 2, w: 3 });
      assert.deepEqual(model.components.flatMap(g => g.replicas).sort(), [...owners]);
      for (const path of model.paths) {
        const block = blocks.find(b => b.includes(path.node));
        const expected = [...block].filter(node => owners.includes(node));
        const group = path.component;
        assert.deepEqual(group.reachable, [...block]);
        assert.deepEqual(group.replicas, expected);
        assert.deepEqual(group.blocked, nodes.filter(n => !block.includes(n)));
        assert.deepEqual([path.node, ...path.direct].sort(), [...block]);
        assert.equal(path.local, owners.includes(path.node));
        assert.equal(group.read, expected.length >= 2);
        assert.equal(group.write, expected.length >= 3);
        checked++;
      }
    }
    for (const ingress of nodes) assert.equal(run({ groups, ingress }).selected.node, ingress);
  }
  assert.equal(patterns.size, 203);
  assert.equal(checked, 76734);
});

test('all R and W boundaries for RF 1..8 include equality', () => {
  for (let rf = 1; rf <= 8; rf++) {
    const owners = 'ABCDEF'.slice(0, rf);
    for (let r = 1; r <= rf; r++) for (let w = 1; w <= rf; w++) {
      for (const group of run({ rf, owners, r, w }).components) {
        assert.equal(group.read, group.replicas.length >= r);
        assert.equal(group.write, group.replicas.length >= w);
      }
    }
  }
});

test('invalid topology, owners and thresholds fail closed', () => {
  assert.throws(() => simulate(), RangeError);
  const invalid = {
    groups: ['', 'ABC//DEF', 'AB/AB', 'ABC/DE', 'ABC/DEG', '/ABCDEF', 'ABCDEF/', 'ABC DEF', 0],
    owners: ['', 'AA', 'ABCD', 'X', 'A B', null],
    ingress: ['', 'AB', 'Z', 1],
    rf: [0, -1, 9, 1.5, '3', NaN, Infinity],
    r: [0, 4, '1', 1.2, null],
    w: [0, 4, '2', 1.2, undefined],
  };
  for (const [key, values] of Object.entries(invalid)) {
    for (const value of values) assert.throws(() => run({ [key]: value }), RangeError);
  }
});
