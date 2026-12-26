'use strict';

const Weighted = (() => {
  const ring = typeof module === 'undefined' ? Ring : require('./ring');
  const initial = Object.freeze({ a: 1, b: 2, c: 4, multiplier: 8, seed: 0, count: 1000 });
  const nodes = ['A', 'B', 'C'];

  function simulate({ a, b, c, multiplier, seed, count } = {}) {
    for (const n of [a, b, c, multiplier]) {
      if (!Number.isInteger(n) || n < 1 || n > 8) throw new RangeError('Expected 1..8');
    }
    if (!Number.isInteger(count) || count < 0 || count > 1000) throw new RangeError('Invalid count');
    const capacity = { A: a, B: b, C: c };
    const total = a + b + c;
    const copies = Math.min(a, b, c) * multiplier;
    const baseline = { nodes, copies };
    const sample = ring.compare(baseline, baseline, seed, count);
    // Filtering the canonical sorted points retains identities and tie order.
    const points = ring.points(nodes, Math.max(a, b, c) * multiplier, seed)
      .filter(({ node, i }) => i < capacity[node] * multiplier);
    const transfers = new Map();
    const keys = sample.keys.map(({ id, at, from }) => {
      const to = ring.route(points, at).node;
      if (from !== to) {
        const pair = from + ' → ' + to;
        transfers.set(pair, (transfers.get(pair) || 0) + 1);
      }
      return { id, at, from, to };
    });
    const moved = keys.filter(key => key.from !== key.to).length;

    function summarize(positions, field) {
      const rows = nodes.map(node => {
        const weight = capacity[node];
        const target = weight / total;
        const owned = keys.filter(key => key[field] === node).length;
        const share = count ? owned / count : null;
        return {
          node, weight, target, owned, share, load: owned / weight,
          deviation: count ? share - target : null,
          vnodes: positions.filter(point => point.node === node).length,
        };
      });
      const peak = Math.max(...rows.map(row => row.load));
      return { rows, positions, imbalance: count ? peak / (count / total) : null };
    }
    return {
      equal: summarize(sample.ring, 'from'), weighted: summarize(points, 'to'),
      keys, moved, fraction: count ? moved / count : null, transfers,
    };
  }

  return { initial, simulate };
})();
if (typeof module !== 'undefined') module.exports = Weighted;
