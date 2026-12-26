'use strict';

// Logical milliseconds. A read observes all updates at its timestamp.
const Timeline = (() => {
  const writeAt = 100;
  const maxDelay = 500;
  const end = writeAt + maxDelay;
  const initial = Object.freeze({ b: 80, c: 200, replica: 'C', time: 200 });

  function simulate({ b, c, replica, time } = {}) {
    for (const [value, limit] of [[b, maxDelay], [c, maxDelay], [time, end]]) {
      if (!Number.isInteger(value) || value < 0 || value > limit) {
        throw new RangeError('Invalid logical time or delay');
      }
    }
    if (!['A', 'B', 'C'].includes(replica)) throw new RangeError('Unknown replica');
    const arrivals = { A: writeAt, B: writeAt + b, C: writeAt + c };
    const versions = { A: 1, B: 1, C: 1 };
    // Stable sort preserves write, B, C, read order on ties.
    const events = [
      { at: 0, kind: 'init' },
      { at: arrivals.A, kind: 'write', node: 'A' },
      { at: arrivals.B, kind: 'receive', node: 'B' },
      { at: arrivals.C, kind: 'receive', node: 'C' },
      { at: time, kind: 'read', node: replica },
    ].sort((left, right) => left.at - right.at);
    for (const event of events) {
      if (event.kind === 'read') break;
      if (event.node) versions[event.node] = 2;
    }
    const version = versions[replica];
    return { arrivals, events, versions, version, stale: version < versions.A };
  }

  return { simulate, initial, writeAt, maxDelay, end };
})();
if (typeof module !== 'undefined') module.exports = Timeline;
