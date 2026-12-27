'use strict';

(() => {
  const el = key => document.getElementById('rt-' + key);
  const labels = { random: 'สุ่ม', nearest: 'ใกล้สุด', shortest: 'คิวสั้นสุด' };
  const selector = el('id');
  let model;
  function add(parent, tag, text) {
    const item = document.createElement(tag);
    item.textContent = text;
    parent.append(item);
    return item;
  }
  for (const key of 'abc') {
    const block = add(el('nodes'), 'div', '');
    for (const [field, label, min] of [[key, 'ทำงาน', 1], ['n' + key, 'เครือข่าย', 0]]) {
      const input = add(add(block, 'label', label + ' ' + key.toUpperCase() + ' (ms)'), 'input', '');
      Object.assign(input, { type: 'number', min, max: 100, required: true, id: 'rt-' + field });
      input.setAttribute('aria-describedby', 'rt-help rt-error');
    }
  }

  function trace() {
    const index = selector.selectedIndex;
    el('detail').hidden = index < 0;
    el('cards').replaceChildren();
    if (index < 0) return;
    el('offer').textContent = `ส่งที่ ${model.offers[index].at} ms · คิว A/B/C ก่อนรับ · เวลาตอบ = รอ + ทำงาน + เครือข่าย (ms)`;
    for (const [key, label] of Object.entries(labels)) {
      const row = model[key].rows[index];
      const card = add(el('cards'), 'div', '');
      add(card, 'strong', label + ' → ' + row.name);
      add(card, 'p', 'คิว ' + row.depths.join(' / '));
      add(card, 'p', `${row.wait} + ${row.service} + ${row.network} = ${row.latency}`);
    }
  }

  function render() {
    const config = {};
    const errors = [];
    for (const key of Object.keys(Routing.initial)) {
      const input = el(key);
      input.setAttribute('aria-invalid', String(!input.validity.valid));
      if (!input.validity.valid) errors.push(input.labels[0].textContent + ' ' + input.min + '–' + input.max);
      config[key] = input.valueAsNumber;
    }
    el('error').textContent = errors.length ? 'กรอกจำนวนเต็ม ' + errors.join(' · ') : '';
    el('error').hidden = !errors.length;
    el('data').hidden = !!errors.length;
    if (errors.length) return;
    model = Routing.simulate(config);
    el('summary').textContent = config.count ? `ตอบครบ ${config.count} คำขอต่อวิธี · p99 อันดับ ${Math.ceil(config.count * 99 / 100)}`
      : 'ไม่มีคำขอ · ไม่มีตัวอย่างสำหรับ p99';
    el('results').replaceChildren();
    for (const [key, label] of Object.entries(labels)) {
      const arm = model[key];
      const row = el('results').insertRow();
      add(row, 'th', label).scope = 'row';
      for (const { count, share } of arm.traffic) {
        const cell = row.insertCell();
        add(cell, 'strong', count);
        add(cell, 'div', share === null ? '—' : (100 * share).toFixed(1) + '%');
      }
      row.insertCell().textContent = arm.p99 ?? '—';
    }
    if (selector.length !== config.count) {
      const prior = selector.selectedIndex;
      selector.replaceChildren(...model.offers.map(({ id }) => new Option('#' + id, id)));
      selector.selectedIndex = Math.min(config.count - 1, Math.max(0, prior));
    }
    trace();
  }

  function preset(changes = {}) {
    for (const [key, value] of Object.entries({ ...Routing.initial, ...changes })) el(key).value = value;
    render();
    selector.value = '3';
    trace();
  }
  for (const key of Object.keys(Routing.initial)) el(key).addEventListener('input', render);
  selector.onchange = trace;
  el('burst').onclick = () => preset({ count: 6, gap: 0, a: 4, nb: 90, nc: 100 });
  el('reset').onclick = () => preset();
  document.getElementById('reset').addEventListener('click', () => preset());
  preset();
})();
