'use strict';

const Conflict = (() => {
  class Collision extends Error {}
  const initial = Object.freeze({ base: 10, a: -3, b: -4, ta: 1, tb: 2, order: 'AB', replay: 'same' });

  function bounded(value, low) {
    return Number.isInteger(value) && value >= low && value <= 999;
  }

  // For one SKU and baseline, IDs are scoped to an immutable event.
  // Canonical order makes equivalent unions identical even after reordering.
  function merge(left, right) {
    const seen = new Map();
    for (const event of [...left, ...right]) {
      const { id, delta, time } = event;
      if (Object.keys(event).length !== 3 || typeof id !== 'string' || !/^[AB]-[1-9][0-9]*$/.test(id) ||
          !bounded(delta, -999) || !bounded(time, 0)) throw new RangeError('Invalid event');
      const previous = seen.get(id);
      if (previous && (previous.delta !== delta || previous.time !== time)) {
        throw new Collision('Conflicting event ID ' + id);
      }
      seen.set(id, { id, delta, time });
    }
    return [...seen.values()].sort((a, b) => a.id < b.id ? -1 : 1);
  }

  function simulate({ base, a, b, ta, tb, order, replay } = {}) {
    if (![base, ta, tb].every(n => bounded(n, 0)) || ![a, b].every(n => bounded(n, -999)) ||
        !['AB', 'BA'].includes(order) || !['none', 'same', 'conflict'].includes(replay)) {
      throw new RangeError('Invalid conflict scenario');
    }
    const sides = {
      A: { id: 'A-1', delta: a, time: ta },
      B: { id: 'B-1', delta: b, time: tb },
    };
    const deliveries = [...order].map(side => sides[side]);
    if (replay !== 'none') {
      const copy = { ...deliveries[0] };
      if (replay === 'conflict') copy.delta = copy.delta === 999 ? 998 : copy.delta + 1;
      deliveries.push(copy);
    }
    const trace = [];
    let events = [], winner;
    for (const event of deliveries) {
      const next = merge(events, [event]);
      const duplicate = next.length === events.length;
      events = next;
      // One write per side. At equal timestamps B-1 outranks A-1.
      if (!winner || event.time > winner.time || (event.time === winner.time && event.id > winner.id)) {
        winner = event;
      }
      trace.push({
        id: event.id, duplicate, winner: winner.id, absolute: base + winner.delta,
        total: events.reduce((stock, item) => stock + item.delta, base),
      });
    }
    return {
      sides, events, trace, winner: winner.id,
      discarded: events.find(item => item.id !== winner.id).id,
      duplicates: deliveries.length - events.length,
      absolute: trace.at(-1).absolute, total: trace.at(-1).total,
    };
  }
  return { initial, merge, simulate, Collision };
})();
if (typeof module !== 'undefined') module.exports = Conflict;
