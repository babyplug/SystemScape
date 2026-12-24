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

  function owner(ring, position) {
    if (!ring.length) throw new Error('empty ring');
    let lo = 0,
      hi = ring.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (ring[mid].at < position) lo = mid + 1;
      else hi = mid;
    }
    return ring[lo % ring.length].node;
  }

  function compare(before, after, seed, count) {
    integer(count, 0, 10000);
    const old = points(before.nodes, before.copies, seed);
    const ring = points(after.nodes, after.copies, seed);
    const distribution = new Map(
      [...before.nodes, ...after.nodes].sort().map((node) => [node, { before: 0, after: 0 }]),
    );
    const keys = [];
    let moved = 0,
      modulo = 0;
    for (let i = 1; i <= count; i++) {
      const id = 'key-' + String(i).padStart(3, '0');
      const at = hash(JSON.stringify([seed, 'key', id]));
      const from = owner(old, at),
        to = owner(ring, at);
      const modFrom = before.nodes[at % before.nodes.length];
      const modTo = after.nodes[at % after.nodes.length];
      distribution.get(from).before++;
      distribution.get(to).after++;
      if (from !== to) moved++;
      if (modFrom !== modTo) modulo++;
      keys.push({ id, at, from, to, modFrom, modTo });
    }
    return { ring, keys, distribution, moved, stayed: count - moved, modulo };
  }

  return { hash, points, owner, compare };
})();
if (typeof module !== 'undefined') module.exports = Ring;
