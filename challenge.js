'use strict';

const Challenge = (() => {
  const ring = typeof module === 'undefined' ? Ring : require('./ring');
  const initial = Object.freeze({ seed: 4, size: 4, remove: 'B' });
  const count = 6;

  function start({ seed, size, remove } = {}) {
    if (!Number.isInteger(size) || size < 2 || size > 4) throw new RangeError('Invalid size');
    const nodes = [...'ABCD'].slice(0, size);
    if (!nodes.includes(remove)) throw new RangeError('Invalid removal');
    const pair = ring.compare({ nodes, copies: 2 }, { nodes: nodes.filter(n => n !== remove), copies: 2 }, seed, count);
    return {
      config: { seed, size, remove }, before: pair.old, after: pair.ring,
      keys: pair.keys.map(({ id, at }) => ({ id, at })),
      index: 0, score: 0, answer: null,
    };
  }

  // Before is in canonical coordinate, node, vnode order. Insert the key
  // before all equal coordinates to match Ring.route's inclusive lookup.
  function insertion(before, at) {
    const i = before.findIndex(point => point.at >= at);
    return i < 0 ? before.length : i;
  }

  function path(before, after, at, remove) {
    const from = ring.route(before, at), to = ring.route(after, at);
    const start = insertion(before, at);
    const steps = [];
    for (let i = 0; i < before.length; i++) {
      const index = (start + i) % before.length;
      const point = before[index];
      steps.push({ ...point, index, skipped: point.node === remove, wrap: start + i === before.length });
      if (point.node !== remove) break;
    }
    return { from: from.node, to: to.node, moved: from.node !== to.node, steps };
  }

  function reveal(state, guess, destination = '') {
    if (state.answer) return state;
    if (typeof guess !== 'boolean' || (destination !== '' &&
        (!guess || !state.after.some(p => p.node === destination)))) throw new RangeError('Invalid guess');
    const result = path(state.before, state.after, state.keys[state.index].at, state.config.remove);
    const correct = guess === result.moved && (!destination || result.to === destination);
    return { ...state, answer: { ...result, guess, destination, correct }, score: state.score + Number(correct) };
  }

  function next(state) {
    if (!state.answer || state.index === count - 1) return state;
    return { ...state, index: state.index + 1, answer: null };
  }

  function replay(state, changeSeed = false) {
    const seed = state.config.seed;
    return start({ ...state.config, seed: changeSeed ? (seed + 1) >>> 0 : seed });
  }
  return { initial, count, start, insertion, path, reveal, next, replay };
})();
if (typeof module !== 'undefined') module.exports = Challenge;
