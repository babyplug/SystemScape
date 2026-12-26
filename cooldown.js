'use strict';

const Cooldown = (() => {
  const ring = typeof module === 'undefined' ? Ring : require('./ring');
  const initial = Object.freeze({ seed: 0, wait: 2, loads: Object.freeze([201,199,201,199,201,199,201,199,201,199]) });
  const spike = Object.freeze([350,350,350,350,350,350,180,180,180,180,180,180]);
  const nodes = 'ABCD';

  function simulate({ seed, wait, loads } = {}) {
    if (!Number.isInteger(wait) || wait < 0 || wait > 5) throw new RangeError('Invalid wait');
    if (!Array.isArray(loads) || !loads.length || loads.length > 20 ||
        !Array.from(loads).every(n => Number.isInteger(n) && n >= 0 && n <= 999)) {
      throw new RangeError('Invalid load sequence');
    }
    const base = { nodes: ['A', 'B'], copies: 16 };
    const keys = ring.compare(base, base, seed, 120).keys;
    const owners = {};
    for (let size = 2; size <= 4; size++) {
      const points = ring.points([...nodes.slice(0, size)], base.copies, seed);
      owners[size] = keys.map(key => ring.route(points, key.at).node);
    }

    function replay(delay) {
      let size = 2, prior = 0, streak = 0, moves = 0, overload = 0, changes = 0;
      const previous = new Map(), returned = new Set();
      const rows = loads.map((load, index) => {
        const before = size;
        const direction = load > size * 100 && size < 4 ? 1
          : load <= (size - 1) * 100 && size > 2 ? -1 : 0;
        streak = !direction ? 0 : direction === prior ? streak + 1 : 1;
        prior = direction;
        const observed = streak;
        let moved = 0;
        if (streak > delay) {
          size += direction;
          changes++;
          streak = prior = 0;
          keys.forEach(({ id }, i) => {
            const from = owners[before][i], to = owners[size][i];
            if (from === to) return;
            // Ignore unchanged ticks. Compare with the owner before the last move.
            if (previous.get(id) === to) returned.add(id);
            previous.set(id, from);
            moved++;
          });
        }
        moves += moved;
        const capacity = size * 100;
        const overloaded = load > capacity;
        if (overloaded) overload++;
        return { tick: index + 1, load, active: nodes.slice(0, size), capacity, overloaded,
          direction, observed, change: size - before, moved, owners: owners[size] };
      });
      return { rows, moves, overload, changes, returned: [...returned] };
    }
    return { keys: keys.map(key => key.id), start: owners[2], immediate: replay(0), delayed: replay(wait) };
  }
  return { initial, spike, simulate };
})();
if (typeof module !== 'undefined') module.exports = Cooldown;
