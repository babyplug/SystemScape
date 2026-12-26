'use strict';

const Reshard = (() => {
  const keys = Object.freeze(['SKU-1', 'SKU-2', 'SKU-3']);
  const limit = 30;

  function initial() {
    const source = {};
    keys.forEach((key, i) => { source[key] = { price: 100 * (i + 1), version: 1 }; });
    return { source, target: {}, snapshot: null, copied: 0, log: [], applied: 0, writes: 0, owner: 'A' };
  }

  // Snapshot rows and log records use the same monotonic destination guard.
  function apply(target, key, record) {
    const current = target[key];
    if (current && current.version >= record.version) {
      if (current.version === record.version && current.price !== record.price) {
        throw new Error('Conflicting price for identical version');
      }
      return target;
    }
    return { ...target, [key]: { price: record.price, version: record.version } };
  }

  function inspect(state) {
    const { owner, source, target, snapshot, copied, applied, log } = state;
    const phase = owner === 'B' ? 'cutover' : !snapshot ? 'initial' : copied < keys.length ? 'copy' : 'catch-up';
    const missing = keys.filter(key => !target[key]);
    const different = keys.filter(key => target[key] &&
      (source[key].version !== target[key].version || source[key].price !== target[key].price));
    const pending = log.slice(applied);
    const ready = phase === 'catch-up' && copied === keys.length && !missing.length &&
      !different.length && applied === log.length;
    return { phase, missing, different, pending, ready };
  }

  // One invocation is one indivisible logical action. Records are never edited in place.
  function act(state, action) {
    const { owner, source, target, copied, snapshot, log, applied, writes } = state;
    const { phase, ready } = inspect(state);
    switch (action.type) {
      case 'write': {
        const { key, price } = action;
        if (!keys.includes(key) || !Number.isInteger(price) || price < 0 || price > 9999) {
          throw new RangeError('Invalid SKU or price');
        }
        const field = owner === 'A' ? 'source' : 'target';
        const current = state[field][key];
        if (current.price === price) return state;
        if (writes >= limit) throw new RangeError('Write limit reached');
        const record = { price, version: current.version + 1 };
        const capture = snapshot && owner === 'A';
        return {
          ...state, writes: writes + 1, [field]: { ...state[field], [key]: record },
          log: capture ? [...log, { seq: log.length + 1, key, ...record }] : log,
        };
      }
      case 'step': {
        if (phase === 'initial') return { ...state, snapshot: { ...source } };
        if (phase === 'copy') {
          const key = keys[copied];
          return { ...state, target: apply(target, key, snapshot[key]), copied: copied + 1 };
        }
        if (phase === 'catch-up' && applied < log.length) {
          const event = log[applied];
          return { ...state, target: apply(target, event.key, event), applied: applied + 1 };
        }
        return state;
      }
      case 'cutover':
        // Re-check the complete barrier here, never trust a previous UI result.
        return ready ? { ...state, owner: 'B' } : state;
      default:
        throw new RangeError('Unknown action');
    }
  }

  return { keys, limit, initial, inspect, apply, act };
})();
if (typeof module !== 'undefined') module.exports = Reshard;
