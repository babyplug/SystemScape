'use strict';

const Splitting = (() => {
  const ring = typeof module === 'undefined' ? Ring : require('./ring');
  const nodes = [...'ABCD'];
  const keys = Object.freeze(Array.from({ length: 10 }, (_, i) => 'key-' + String(i + 1).padStart(3, '0')));
  const initial = Object.freeze({ key: keys[0], seed: 47, copies: 16, parts: 4, writes: 1000 });

  function simulate({ key, seed, copies, parts, writes } = {}) {
    if (!keys.includes(key)) throw new RangeError('Unknown counter');
    for (const [value, min, max] of [[copies, 1, 64], [parts, 1, 32], [writes, 0, 100000]]) {
      if (!Number.isInteger(value) || value < min || value > max) throw new RangeError('Invalid counter input');
    }
    const points = ring.points(nodes, copies, seed);

    function replay(k) {
      // Keep the original key as shard zero, even when K grows.
      const shards = Array.from({ length: k }, (_, i) => {
        const id = i ? key + '#' + i : key;
        const at = ring.hash(JSON.stringify([seed, 'key', id]));
        return { id, at, node: ring.route(points, at).node, value: 0 };
      });
      for (let update = 0; update < writes; update++) shards[update % k].value++;
      const machines = nodes.map(node => {
        const local = shards.filter(shard => shard.node === node);
        return { node, parts: local.length, writes: local.reduce((sum, shard) => sum + shard.value, 0) };
      });
      return {
        shards, machines,
        total: shards.reduce((sum, shard) => sum + shard.value, 0),
        peak: Math.max(...machines.map(machine => machine.writes)),
        readers: machines.filter(machine => machine.parts > 0).length,
        writers: machines.filter(machine => machine.writes > 0).length,
      };
    }
    return { single: replay(1), split: replay(parts) };
  }
  return { keys, initial, simulate };
})();
if (typeof module !== 'undefined') module.exports = Splitting;
