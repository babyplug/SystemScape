'use strict';

const ColdCache = (() => {
  const ring = typeof module === 'undefined' ? Ring : require('./ring');
  const initial = Object.freeze({ seed: 3, count: 120, capacity: 80, budget: 8 });
  const ticks = 12, perTick = 50;

  function simulate({ seed, count, capacity, budget } = {}) {
    for (const [value, max] of [[count, 200], [capacity, 200], [budget, 200]]) {
      if (!Number.isInteger(value) || value < 0 || value > max) throw new RangeError('Invalid cache input');
    }
    const pair = ring.compare({ nodes: ['A', 'B'], copies: 16 }, { nodes: ['A', 'B', 'C'], copies: 16 }, seed, count);
    // Static popularity, independent of the observed request trace. Ties use key ID.
    const hot = Math.ceil(count / 5);
    const ranked = pair.keys.map(({ id, from, to }, i) => ({ id, from, to, weight: i < hot ? 16 : 1 }))
      .sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
    const moved = ranked.filter(key => key.to === 'C');
    const pool = ranked.flatMap(key => Array(key.weight).fill(key));
    const requests = Array.from({ length: count ? ticks * perTick : 0 }, (_, i) =>
      pool[ring.hash(JSON.stringify([seed, 'request', i])) % pool.length]);

    function replay(limit) {
      const warmed = moved.slice(0, Math.min(capacity, limit)).map(key => key.id);
      // Set insertion order is LRU to MRU. Start A/B with their pre-cutover hot sets.
      const caches = {};
      for (const node of ['A', 'B']) {
        const local = ranked.filter(key => key.from === node).slice(0, capacity);
        caches[node] = new Set(local.reverse().map(key => key.id));
      }
      caches.C = new Set([...warmed].reverse());
      const rows = [{ tick: 0, hits: 0, reads: warmed.length, rate: null }];
      let demand = 0, streak = 0, recovery = null;
      for (let tick = 1; tick <= ticks; tick++) {
        const batch = requests.slice((tick - 1) * perTick, tick * perTick);
        let hits = 0;
        for (const { id, to } of batch) {
          const cache = caches[to];
          if (cache.delete(id)) hits++;
          if (capacity > 0) {
            if (cache.size === capacity) cache.delete(cache.values().next().value);
            cache.add(id);
          }
        }
        const reads = batch.length - hits;
        const rate = batch.length ? hits / batch.length : null;
        rows.push({ tick, hits, reads, rate });
        demand += reads;
        streak = rate !== null && rate >= 0.9 ? streak + 1 : 0;
        if (streak === 2 && recovery === null) recovery = tick;
      }
      const peakDemand = Math.max(...rows.slice(1).map(row => row.reads));
      return {
        warmed, rows, demand, total: demand + warmed.length, peakDemand,
        peak: Math.max(peakDemand, warmed.length), recovery,
      };
    }
    return { ranked, moved, requests, cold: replay(0), warm: replay(budget) };
  }
  return { initial, simulate, ticks, perTick };
})();
if (typeof module !== 'undefined') module.exports = ColdCache;
