'use strict';

(() => {
  const el = id => document.getElementById('ry-' + id);
  const fields = ['seed', 'delay', 'timeout'].map(el);

  function describe({ old, fresh, expired, wait }) {
    return `เก่า ${old} · ใหม่ ${fresh} · หมดเวลา ${expired} · รอรวม ${wait} ms`;
  }

  function badge(cell, version) {
    const tag = document.createElement('strong');
    tag.className = version === null ? 'ry-expired' : version === 1 ? 'ry-old' : 'ry-fresh';
    tag.textContent = version === null ? 'หมดเวลา' : 'v' + version;
    cell.append(tag);
  }

  function render() {
    for (const field of fields) field.setAttribute('aria-invalid', String(!field.validity.valid));
    const invalid = fields.some(field => !field.validity.valid);
    el('error').hidden = !invalid;
    el('data').hidden = invalid;
    if (invalid) return;
    const [seed, delay, timeout] = fields.map(field => field.valueAsNumber);
    const model = AddressSession.simulate({ seed, delay, timeout, stalled: el('stalled').checked });
    el('ordinary').textContent = describe(model.ordinary);
    el('session').textContent = describe(model.session);
    const { node, ordinary, session, arrival } = model.rows[0];
    const outcome = session.version === null ? 'หมดเวลา' : 'ได้ v2';
    const update = Number.isFinite(arrival) ? `v2 ถึง ${node} ที่ ${arrival} ms` : `${node} ไม่ได้รับ v2`;
    const readNow = `อ่าน ${node} ทันที ได้ v${ordinary.version} แบบปกติ`;
    const finish = `เซสชัน${outcome} ที่ ${session.wait} ms`;
    const steps = [readNow, finish];
    steps.splice(arrival === 0 ? 0 : arrival <= session.wait ? 1 : 2, 0, update);
    el('trace').textContent = ['ครั้งแรก · A ยืนยัน v2 ที่ 0 ms', ...steps].join(' → ');
    const body = el('rows');
    body.replaceChildren();
    for (const read of model.rows) {
      const row = body.insertRow();
      row.insertCell().textContent = read.at;
      row.insertCell().textContent = read.node;
      badge(row.insertCell(), read.ordinary.version);
      badge(row.insertCell(), read.session.version);
      row.insertCell().textContent = read.session.wait;
    }
  }

  function reset() {
    const defaults = AddressSession.initial;
    for (const key of ['seed', 'delay', 'timeout']) el(key).value = defaults[key];
    el('stalled').checked = defaults.stalled;
    render();
  }
  for (const input of [...fields, el('stalled')]) input.addEventListener('input', render);
  el('reset').onclick = reset;
  document.getElementById('reset').addEventListener('click', reset);
  reset();
})();
