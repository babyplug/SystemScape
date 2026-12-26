'use strict';

const Rolling = (() => {
  const initial = Object.freeze({
    backlog: 60, bandwidth: 20, reserve: 25, batch: 16,
    dirty: 5, duration: 4, continuous: false, horizon: 10,
  });

  function simulate(config = {}) {
    const { backlog, bandwidth, reserve, batch, dirty, duration, continuous, horizon } = config;
    for (const [field, max] of [[backlog, 9999], [bandwidth, 999], [reserve, 100],
      [batch, 999], [dirty, 999], [duration, 120], [horizon, 120]]) {
      if (!Number.isInteger(field) || field < 0 || field > max) throw new RangeError('Invalid migration input');
    }
    if (typeof continuous !== 'boolean') throw new TypeError('Invalid arrival mode');

    // One second per tick, whole MiB only. Round the reservation up first.
    const reserved = Math.ceil(bandwidth * reserve / 100);
    const service = Math.min(batch, bandwidth - reserved);
    const lastArrival = dirty === 0 ? 0 : continuous ? Infinity : duration;
    const rows = [];
    let remaining = backlog, added = 0, moved = 0;
    let completed = !remaining && !lastArrival ? 0 : null;
    for (let tick = 1; tick <= horizon && completed === null; tick++) {
      const before = remaining;
      const arrived = tick <= lastArrival ? dirty : 0;
      const migrated = Math.min(before + arrived, service);
      remaining = before + arrived - migrated;
      added += arrived;
      moved += migrated;
      rows.push({ tick, before, arrived, reserved, migrated, remaining });
      if (remaining === 0 && tick >= lastArrival) completed = tick;
    }
    return {
      reserved, service, rows, remaining, added, moved, completed,
      pending: lastArrival > horizon,
      pressure: !lastArrival ? 'none' : dirty > service ? 'growing' : dirty === service ? 'flat' : 'draining',
    };
  }

  return { initial, simulate };
})();
if (typeof module !== 'undefined') module.exports = Rolling;
