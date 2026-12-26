'use strict';

const Quorum = (() => {
  function replicas(n) {
    if (!Number.isInteger(n) || n < 1 || n > 8) throw new RangeError('N must be 1..8');
    return [...'ABCDEFGH'].slice(0, n);
  }

  function evaluate({ n, r, w, acks, reads }) {
    const nodes = replicas(n);
    for (const threshold of [r, w]) {
      if (!Number.isInteger(threshold) || threshold < 1 || threshold > n) {
        throw new RangeError('R and W must be 1..N');
      }
    }
    for (const group of [acks, reads]) {
      if (!Array.isArray(group) || new Set(group).size !== group.length ||
          ![...group].every(node => nodes.includes(node))) {
        throw new RangeError('Expected unique members of the current replica set');
      }
    }

    // One attempt to write v2. Even a failed write can leave partial copies.
    const members = nodes.map(node => ({
      node, ack: acks.includes(node), read: reads.includes(node),
      version: acks.includes(node) ? 2 : 1,
    }));
    const overlap = members.filter(m => m.ack && m.read).map(m => m.node);
    const writeOK = acks.length >= w;
    const readOK = reads.length >= r;
    const version = readOK ? Math.max(...members.filter(m => m.read).map(m => m.version)) : null;
    const minimum = Math.max(0, r + w - n);
    return {
      members, overlap, minimum, guaranteed: minimum > 0, writeOK, readOK, version,
      stale: writeOK && readOK ? version === 1 : null,
    };
  }

  return { replicas, evaluate };
})();
if (typeof module !== 'undefined') module.exports = Quorum;
