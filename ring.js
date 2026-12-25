'use strict';
// FNV-1a over UTF-8 followed by MurmurHash3's 32-bit final mixer.
// Hashing is for placement only. Coordinates range from 0 to 2^32 - 1.
const Ring = (() => {
  const encoder = new TextEncoder();
  function hash(text) {
    let h = 2166136261;
    for (const b of encoder.encode(text)) h = Math.imul(h ^ b, 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function integer(value, min, max) {
    if (!Number.isInteger(value) || value < min || value > max)
      throw new RangeError('invalid simulation input');
  }

  function points(nodes, copies, seed) {
    integer(seed, 0, 4294967295);
    integer(copies, 1, 64);
    if (!nodes.length || new Set(nodes).size !== nodes.length)
      throw new Error('expected unique nodes');
    const ring = [];
    for (const node of nodes) {
      if (typeof node !== 'string' || !node) throw new Error('invalid node');
      for (let i = 0; i < copies; i++) {
        ring.push({ node, i, at: hash(JSON.stringify([seed, 'node', node, i])) });
      }
    }
    // Stable tie breaking independent of physical node order.
    return ring.sort(
      (a, b) => a.at - b.at || (a.node === b.node ? a.i - b.i : a.node < b.node ? -1 : 1),
    );
  }

  function lowerBound(ring, position) {
    if (!ring.length) throw new Error('empty ring');
    let lo = 0,
      hi = ring.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (ring[mid].at < position) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function route(ring, position) {
    const lo = lowerBound(ring, position);
    const point = ring[lo % ring.length];
    return {
      node: point.node,
      at: point.at,
      exact: point.at === position,
      wrap: lo === ring.length,
    };
  }

  // RF includes the primary. Count positions, not coordinates: distinct
  // physical nodes may share a coordinate and still be eligible.
  function placement(ring, position, rf) {
    integer(rf, 1, Number.MAX_SAFE_INTEGER);
    const start = lowerBound(ring, position) % ring.length;
    const owners = new Set();
    const steps = [];
    for (let i = 0; i < ring.length && owners.size < rf; i++) {
      const { node, at } = ring[(start + i) % ring.length];
      const skipped = owners.has(node);
      steps.push({ node, at, skipped });
      if (!skipped) owners.add(node);
    }
    return { owners: [...owners], steps, shortfall: rf - owners.size };
  }

  // Placement is independent of liveness. Never walk past a failed owner
  // to recruit a replacement, or silently lower the requested response count.
  function assignments(pair, rf) {
    integer(rf, 1, Number.MAX_SAFE_INTEGER);
    const plans = new Map();
    for (const key of pair.keys) plans.set(key.id, placement(pair.ring, key.at, rf));
    return { rf, plans };
  }

  function availability({ rf, plans }, required, down) {
    integer(required, 1, rf);
    const counts = { full: 0, degraded: 0, unavailable: 0 };
    const keys = new Map();
    for (const [id, plan] of plans) {
      const responding = plan.owners.filter(node => !down.has(node));
      const status = responding.length < required ? 'unavailable'
        : responding.length < rf ? 'degraded' : 'full';
      counts[status]++;
      keys.set(id, { responding, status });
    }
    return { counts, keys };
  }

  // Each pair contributes volume / aggregate bandwidth to the same budget.
  // Do not give each concurrent route a separate copy of the link capacity.
  function migrationBudget(transfers, sizeMiB, bandwidth) {
    for (const value of [sizeMiB, bandwidth]) {
      if (!Number.isFinite(value) || value <= 0 || value > Number.MAX_SAFE_INTEGER)
        throw new RangeError('invalid migration input');
    }
    function estimate(count) {
      integer(count, 0, Number.MAX_SAFE_INTEGER);
      const mib = count * sizeMiB;
      const seconds = mib / bandwidth;
      if (mib > Number.MAX_SAFE_INTEGER || seconds > Number.MAX_SAFE_INTEGER ||
          (count > 0 && seconds === 0))
        throw new RangeError('migration result outside supported range');
      return { count, mib, seconds };
    }
    let moved = 0;
    const pairs = transfers.map(({ from, to, count }) => {
      const cost = estimate(count);
      moved += count;
      return { from, to, ...cost };
    });
    return { pairs, total: estimate(moved) };
  }

  function owner(ring, position) {
    return route(ring, position).node;
  }

  function compare(before, after, seed, count) {
    integer(count, 0, 10000);
    const old = points(before.nodes, before.copies, seed);
    const ring = points(after.nodes, after.copies, seed);
    const inputs = Array.from({ length: count }, (_, i) => {
      const id = 'key-' + String(i + 1).padStart(3, '0');
      return { id, at: hash(JSON.stringify([seed, 'key', id])) };
    });
    return measure(before, after, old, ring, inputs, 2 ** 32);
  }

  function workedExample() {
    const before = { nodes: [...'ABC'], copies: 1 },
      after = { nodes: [...'ABCD'], copies: 1 };
    const old = [20, 60, 90].map((at, i) => ({ node: before.nodes[i], at, i: 0 }));
    const ring = [old[0], { node: 'D', at: 40, i: 0 }, ...old.slice(1)];
    const inputs = [10, 25, 40, 55, 95].map((at) => ({ id: 'key-' + at, at }));
    return measure(before, after, old, ring, inputs, 100);
  }

  // Count idle machines, but exclude machines absent from this side of the change.
  function physicalLoad(nodes, distribution, side, total) {
    const peak = nodes.reduce((max, node) => Math.max(max, distribution.get(node)[side]), 0);
    const mean = total / nodes.length;
    return { peak, mean, ratio: mean ? peak / mean : null };
  }

  function measure(before, after, old, ring, inputs, size) {
    const distribution = new Map(
      [...before.nodes, ...after.nodes].sort().map((node) => [node, { before: 0, after: 0 }]),
    );
    const keys = [];
    // Preserve first occurrence order and keep node IDs as separate values.
    const transfers = [];
    const bySource = new Map();
    let moved = 0,
      modulo = 0;
    for (const { id, at } of inputs) {
      const from = owner(old, at),
        to = owner(ring, at);
      const modFrom = before.nodes[at % before.nodes.length];
      const modTo = after.nodes[at % after.nodes.length];
      distribution.get(from).before++;
      distribution.get(to).after++;
      if (from !== to) {
        moved++;
        if (!bySource.has(from)) bySource.set(from, new Map());
        const targets = bySource.get(from);
        if (!targets.has(to)) {
          const pair = { from, to, count: 0 };
          targets.set(to, pair);
          transfers.push(pair);
        }
        targets.get(to).count++;
      }
      if (modFrom !== modTo) modulo++;
      keys.push({ id, at, from, to, modFrom, modTo });
    }
    return {
      before,
      after,
      old,
      ring,
      size,
      keys,
      distribution,
      load: {
        before: physicalLoad(before.nodes, distribution, 'before', keys.length),
        after: physicalLoad(after.nodes, distribution, 'after', keys.length),
      },
      moved,
      transfers,
      stayed: keys.length - moved,
      modulo,
    };
  }

  // Aggregate by current physical owner, including idle machines. Keep fractional
  // rates until display so rounding individual keys cannot change a node's load.
  function traffic(pair, total, hotId = null) {
    if (!Number.isSafeInteger(total) || total < 0 || total > 1e9)
      throw new RangeError('invalid RPS');
    const n = pair.keys.length;
    const hot = hotId === null ? null : pair.keys.find((key) => key.id === hotId);
    if (hot === undefined) throw new RangeError('unknown hot key');
    const hotRate = hot ? (n === 1 ? total : total * 0.6) : 0;
    const others = hot ? n - 1 : n;
    const regularRate = others ? (total - hotRate) / others : 0;
    const nodes = pair.after.nodes.map((node) => {
      const keys = pair.distribution.get(node).after;
      const hasHot = hot?.to === node;
      const rps = hasHot ? hotRate + (keys - 1) * regularRate : keys * regularRate;
      return { node, keys, rps, hasHot };
    });
    return { nodes, hotRate, regularRate, assigned: n ? total : 0 };
  }

  return { hash, points, owner, compare, route, workedExample, traffic, placement, assignments, availability, migrationBudget };
})();
if (typeof module !== 'undefined') module.exports = Ring;
