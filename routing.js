'use strict';

const Routing = (() => {
  const ring = typeof module === 'undefined' ? Ring : require('./ring');
  const initial = Object.freeze({ seed: 3, count: 300, gap: 3, a: 18, b: 4, c: 4, na: 1, nb: 5, nc: 9 });

  function p99(values) {
    if (!values.length) return null;
    return [...values].sort((a, b) => a - b)[Math.ceil(99 * values.length / 100) - 1];
  }

  function simulate(config = {}) {
    const { seed, count, gap } = config;
    for (const [n, max] of [[seed, 4294967295], [count, 1000], [gap, 20]]) {
      if (!Number.isInteger(n) || n < 0 || n > max) throw new RangeError('Invalid arrival settings');
    }
    const nodes = ['a', 'b', 'c'].map(key => {
      const service = config[key], network = config['n' + key];
      if (!Number.isInteger(service) || service < 1 || service > 100 ||
          !Number.isInteger(network) || network < 0 || network > 100) throw new RangeError('Invalid replica');
      return { name: key.toUpperCase(), service, network };
    });
    let at = 0;
    const offers = Array.from({ length: count }, (_, i) => {
      if (i) at += ring.hash(JSON.stringify([seed, 'gap', i])) % (2 * gap + 1);
      return { id: i + 1, at, random: ring.hash(JSON.stringify([seed, 'route', i])) % 3 };
    });

    function replay(policy) {
      // Each FIFO stores service completion times, not client response times.
      const queues = nodes.map(() => ({ ends: [], head: 0, latencies: [] }));
      const rows = offers.map(({ id, at, random }) => {
        const depths = queues.map(q => {
          while (q.head < q.ends.length && q.ends[q.head] <= at) q.head++;
          return q.ends.length - q.head;
        });
        const costs = policy === 'nearest' ? nodes.map(n => n.network) : depths;
        const index = policy === 'random' ? random : costs.indexOf(Math.min(...costs));
        const { name, service, network } = nodes[index];
        const q = queues[index];
        const start = Math.max(at, q.ends.at(-1) ?? 0);
        const end = start + service;
        const response = end + network;
        q.ends.push(end);
        q.latencies.push(response - at);
        return { id, at, depths, name, start, wait: start - at, service, end, network, response, latency: response - at };
      });
      const traffic = queues.map(({ latencies }, i) => ({
        name: nodes[i].name, count: latencies.length, share: count ? latencies.length / count : null,
        p99: p99(latencies),
      }));
      return { rows, traffic, p99: p99(rows.map(row => row.latency)) };
    }
    return { offers, random: replay('random'), nearest: replay('nearest'), shortest: replay('shortest') };
  }
  return { initial, simulate, p99 };
})();
if (typeof module !== 'undefined') module.exports = Routing;
