'use strict';

// Each row replays the same acknowledged write in an independent session.
const AddressSession = (() => {
  const placement = typeof module === 'undefined' ? Ring : require('./ring');
  const initial = Object.freeze({ seed: 7, delay: 120, timeout: 120, stalled: false });

  function simulate({ seed, delay, timeout, stalled } = {}) {
    for (const value of [seed, delay, timeout]) {
      if (!Number.isInteger(value) || value < 0 || value > 1000) throw new RangeError('Expected 0..1000');
    }
    if (typeof stalled !== 'boolean') throw new TypeError('Expected a boolean stall flag');
    const arrivals = { A: 0, B: delay, C: stalled ? Infinity : delay };
    const rows = Array.from({ length: 8 }, (_, i) => {
      const at = i * 50;
      const node = 'ABC'[placement.hash(seed + ':address:' + i) % 3];
      const arrival = arrivals[node];
      const needed = Math.max(0, arrival - at);
      // Apply replication before observing a read or expiring its deadline.
      return {
        node, at, arrival,
        ordinary: { version: needed === 0 ? 2 : 1, wait: 0 },
        session: { version: needed <= timeout ? 2 : null, wait: Math.min(needed, timeout) },
      };
    });
    function summary(key) {
      const counts = { old: 0, fresh: 0, expired: 0, wait: 0 };
      for (const row of rows) {
        const { version, wait } = row[key];
        if (version === null) counts.expired++;
        else if (version === 1) counts.old++;
        else counts.fresh++;
        counts.wait += wait;
      }
      return counts;
    }
    return { rows, ordinary: summary('ordinary'), session: summary('session') };
  }
  return { initial, simulate };
})();
if (typeof module !== 'undefined') module.exports = AddressSession;
