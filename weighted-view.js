'use strict';

(() => {
  const el = key => document.getElementById('wn-' + key);
  const percent = value => (value * 100).toFixed(1) + '%';
  const fixed = value => value === null ? 'ไม่มีข้อมูล' : value.toFixed(2);

  function add(parent, tag, text) {
    const child = document.createElement(tag);
    child.textContent = text;
    parent.append(child);
    return child;
  }

  function render() {
    const config = {};
    const errors = [];
    for (const key of Object.keys(Weighted.initial)) {
      const input = el(key);
      input.setAttribute('aria-invalid', String(!input.validity.valid));
      if (!input.validity.valid) errors.push(`${input.labels[0].textContent} ${input.min}–${input.max}`);
      config[key] = input.valueAsNumber;
    }
    el('error').textContent = errors.length ? 'กรอกจำนวนเต็ม ' + errors.join(' · ') : '';
    el('error').hidden = !errors.length;
    el('data').hidden = !!errors.length;
    if (errors.length) return;
    const { equal, weighted, moved, fraction, transfers } = Weighted.simulate(config);
    const summary = el('summary');
    summary.replaceChildren();
    add(summary, 'strong', fraction === null ? 'ไม่มีคีย์ให้เปรียบเทียบ'
      : `เปลี่ยน primary ${moved} จาก ${config.count} คีย์ (${percent(fraction)})`);
    add(summary, 'p', `vnode รวม ${equal.positions.length} → ${weighted.positions.length} · ` +
      (fraction === null ? 'ยังวัดความไม่สมดุลไม่ได้' :
        `ความไม่สมดุล ${fixed(equal.imbalance)} → ${fixed(weighted.imbalance)} เท่า`));

    const cards = el('cards');
    cards.replaceChildren();
    equal.rows.forEach(({ node, weight, target }, index) => {
      const card = add(cards, 'div', '');
      add(card, 'strong', `${node} · ${weight} หน่วย · เป้า ${percent(target)}`);
      for (const [title, row] of [['เท่ากัน', equal.rows[index]], ['ถ่วงน้ำหนัก', weighted.rows[index]]]) {
        const block = add(card, 'div', '');
        add(block, 'strong', `${title} · ${row.vnodes} vnode`);
        add(block, 'p', `${row.owned} คีย์ · ${fixed(row.load)} คีย์/หน่วย`);
        if (row.share !== null) {
          const track = add(block, 'div', '');
          track.className = 'wn-track';
          add(track, 'span', '').style.width = (100 * row.share) + '%';
          const delta = (row.deviation * 100).toFixed(1);
          add(block, 'p', `จริง ${percent(row.share)} · ${Number(delta) > 0 ? '+' : ''}${delta} จุด`);
        }
      }
    });
    el('pairs').textContent = transfers.size
      ? 'คีย์ที่ย้ายตามทิศทาง · ' + [...transfers].map(([pair, n]) => pair + ' จำนวน ' + n).join(' · ')
      : config.count ? 'ไม่มีคีย์ย้าย' : '';
  }

  function reset() {
    for (const [key, value] of Object.entries(Weighted.initial)) el(key).value = value;
    render();
  }
  document.querySelector('.wn-controls').addEventListener('input', render);
  el('uniform').onclick = () => {
    for (const key of ['a', 'b', 'c']) el(key).value = 2;
    render();
  };
  el('reset').onclick = reset;
  document.getElementById('reset').addEventListener('click', reset);
  reset();
})();
