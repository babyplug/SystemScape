'use strict';

const ReadRepair = (() => {
  const nodes = ['A', 'B', 'C'];
  const start = { A: 2, B: 1, C: 1 };
  const readAt = 10, budget = 100;
  const initial = Object.freeze({
    A: 'read', B: 'read', C: 'read', cost: 30, delay: 80,
    incoming: 0, after: 60, fail: false,
  });

  function simulate(config = {}) {
    const { cost, delay, incoming, after, fail } = config;
    for (const value of [cost, delay, after]) {
      if (!Number.isInteger(value) || value < 0 || value > 500) throw new RangeError('Expected 0..500');
    }
    if (![0, 2, 3].includes(incoming) || typeof fail !== 'boolean') throw new TypeError('Invalid event');
    for (const node of nodes) {
      if (!['read', 'skip', 'down'].includes(config[node])) throw new RangeError('Invalid participant');
    }
    const replies = nodes.filter(node => config[node] === 'read');
    const version = replies.length ? Math.max(...replies.map(node => start[node])) : null;
    const targets = replies.filter(node => start[node] < version);

    function replay(blocking) {
      const state = { ...start };
      const events = [];
      const dispatch = readAt + (blocking ? 0 : delay);
      const finish = dispatch + Math.min(cost, budget);
      const latency = blocking && targets.length ? finish : readAt;
      function add(at, kind, node, value) {
        events.push({ at, kind, node, value });
      }
      // Stable order on ties: snapshot, incoming, async response, dispatch,
      // parallel write decisions in node order, blocking response.
      add(0, 'start');
      add(readAt, 'snapshot', replies.join(''), version);
      if (incoming) add(readAt + after, 'incoming', 'B', incoming);
      if (!blocking) add(latency, 'response', undefined, version);
      for (const node of targets) add(dispatch, 'attempt', node, version);
      for (const node of targets) add(finish, 'repair', node, version);
      if (blocking) add(latency, 'response', undefined, version);
      events.sort((a, b) => a.at - b.at);

      let matchedAt = null, applied = 0;
      for (const event of events) {
        const { kind, node, value, at } = event;
        if (kind === 'incoming') state[node] = value;
        if (kind === 'repair') {
          if (cost > budget) event.kind = 'expired';
          else if (fail && node === 'C') event.kind = 'failed';
          else if (state[node] >= value) event.kind = state[node] === value ? 'same' : 'newer';
          else {
            state[node] = value;
            event.kind = 'applied';
            applied++;
          }
        }
        event.versions = { ...state };
        // Revoke a transient match if a later update makes replicas diverge.
        if (state.A === state.B && state.B === state.C) matchedAt ??= at;
        else matchedAt = null;
      }
      return { events, final: state, latency, matchedAt, attempts: targets.length, applied };
    }
    return { version, replies, targets, blocking: replay(true), async: replay(false) };
  }
  return { initial, simulate };
})();
if (typeof module !== 'undefined') module.exports = ReadRepair;
