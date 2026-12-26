'use strict';

const Zones = (() => {
  const ring = typeof module === 'undefined' ? Ring : require('./ring');
  const zone = Object.freeze({ A: 1, B: 1, C: 2, D: 2, E: 3, F: 3 });
  const cluster = { nodes: Object.keys(zone), copies: 16 };
  const initial = Object.freeze({ seed: 0, count: 120, rf: 3, required: 2, outage: 1 });

  // Keep the first owner of each zone. Deferred owners retain ring order.
  function place(points, at, rf) {
    const { owners } = ring.placement(points, at, cluster.nodes.length);
    const seen = new Set(), first = [], fallback = [];
    for (const node of owners) {
      (seen.has(zone[node]) ? fallback : first).push(node);
      seen.add(zone[node]);
    }
    return { standard: owners.slice(0, rf), spread: first.concat(fallback).slice(0, rf) };
  }

  function simulate({ seed, count, rf, required, outage } = {}) {
    for (const [value, min, max] of [[rf, 1, 8], [required, 1, rf], [outage, 0, 3]]) {
      if (!Number.isInteger(value) || value < min || value > max) throw new RangeError('Invalid placement input');
    }
    if (!Number.isInteger(count) || count < 0 || count > 1000) throw new RangeError('Invalid key count');
    const pair = ring.compare(cluster, cluster, seed, count);
    const plans = pair.keys.map(key => place(pair.ring, key.at, rf));

    function policy(name) {
      const histogram = Array(Math.min(rf, cluster.nodes.length) + 1).fill(0);
      let readable = 0;
      const rows = plans.map((plan, i) => {
        const owners = plan[name];
        const distinct = new Set(owners.map(node => zone[node])).size;
        const lost = owners.filter(node => zone[node] === outage);
        const remaining = owners.length - lost.length;
        const ok = remaining >= required;
        histogram[lost.length]++;
        if (ok) readable++;
        return {
          id: pair.keys[i].id, owners, lost, remaining, ok, distinct,
          replicaGap: rf - owners.length, zoneGap: rf - distinct,
        };
      });
      return { rows, histogram, readable };
    }
    return { standard: policy('standard'), spread: policy('spread') };
  }
  return { initial, zone, simulate, place };
})();
if (typeof module !== 'undefined') module.exports = Zones;
