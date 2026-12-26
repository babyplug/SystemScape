'use strict';

(() => {
  const el = key => document.getElementById('z-' + key);
  const keys = el('key');
  const fields = ['seed', 'count', 'rf', 'required'];
  let model;

  function append(parent, tag, text) {
    const child = document.createElement(tag);
    child.textContent = text;
    parent.append(child);
    return child;
  }

  function showKey() {
    el('cards').replaceChildren();
    if (keys.selectedIndex < 0) return;
    for (const [policy, title] of [['standard', 'ตามวงแหวน'], ['spread', 'กระจายโซน']]) {
      const row = model[policy].rows[keys.selectedIndex];
      const card = append(el('cards'), 'div', '');
      append(card, 'strong', title);
      const badges = append(card, 'div', '');
      badges.className = 'z-map';
      row.owners.forEach((node, i) => {
        const down = row.lost.includes(node);
        const badge = append(badges, 'span', (i ? '' : '★ ') + node + ' · Z' + Zones.zone[node] + (down ? ' ×' : ''));
        badge.dataset.down = down;
      });
      append(card, 'p', `วางได้ ${row.owners.length} สำเนา · ${row.distinct} โซน`);
      append(card, 'p', `ขาด ${row.replicaGap} สำเนา · ขาด ${row.zoneGap} โซน`);
      append(card, 'strong', `หาย ${row.lost.length} · เหลือ ${row.remaining} · ${row.ok ? 'ผ่าน' : 'ไม่ผ่าน'} R`);
    }
  }

  function render() {
    const config = { outage: Number(el('outage').value) };
    el('required').max = el('rf').validity.valid ? el('rf').valueAsNumber : 8;
    const errors = [];
    for (const key of fields) {
      const input = el(key);
      input.setAttribute('aria-invalid', String(!input.validity.valid));
      if (!input.validity.valid) errors.push(input.labels[0].textContent + ' ' + input.min + '–' + input.max);
      config[key] = input.valueAsNumber;
    }
    el('error').textContent = errors.length ? 'กรอกจำนวนเต็ม ' + errors.join(' · ') : '';
    el('error').hidden = !errors.length;
    el('data').hidden = !!errors.length;
    el('map').replaceChildren();
    ['A/B', 'C/D', 'E/F'].forEach((pair, i) => {
      const down = config.outage === i + 1;
      append(el('map'), 'span', `Z${i + 1} · ${pair}` + (down ? ' × ปิด' : ' เปิด')).dataset.down = down;
    });
    if (errors.length) return;

    model = Zones.simulate(config);
    const { standard, spread } = model;
    const { count, required } = config;
    el('summary').textContent = count
      ? `ผ่าน R = ${required} จาก ${count} คีย์ · ตามวงแหวน ${standard.readable} · กระจายโซน ${spread.readable}`
      : 'ไม่มีคีย์ให้เปรียบเทียบ';
    el('detail').hidden = !count;
    if (keys.length !== count) {
      const previous = keys.selectedIndex;
      keys.replaceChildren(...standard.rows.map(row => new Option(row.id, row.id)));
      if (count) keys.selectedIndex = Math.min(count - 1, Math.max(0, previous));
    }
    showKey();
    const table = el('hist');
    table.replaceChildren();
    standard.histogram.forEach((num, i) => {
      const row = table.insertRow();
      append(row, 'th', i + ' สำเนา').scope = 'row';
      row.insertCell().textContent = num;
      row.insertCell().textContent = spread.histogram[i];
    });
  }

  function reset() {
    for (const [key, value] of Object.entries(Zones.initial)) el(key).value = value;
    keys.selectedIndex = 0;
    render();
  }
  document.querySelector('.z-controls').addEventListener('input', render);
  keys.onchange = showKey;
  el('reset').onclick = reset;
  document.getElementById('reset').addEventListener('click', reset);
  reset();
})();
