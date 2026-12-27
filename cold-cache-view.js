'use strict';

(() => {
  const el = name => document.getElementById('cc-' + name);

  function add(parent, tag, text) {
    const item = document.createElement(tag);
    item.textContent = text;
    parent.append(item);
    return item;
  }

  function render() {
    const config = {};
    const errors = [];
    for (const key of Object.keys(ColdCache.initial)) {
      const field = el(key);
      field.setAttribute('aria-invalid', String(!field.validity.valid));
      if (!field.validity.valid) errors.push(field.labels[0].textContent + ' 0–' + field.max);
      config[key] = field.valueAsNumber;
    }
    el('error').textContent = errors.length ? 'กรอกจำนวนเต็ม ' + errors.join(' · ') : '';
    el('error').hidden = !errors.length;
    el('data').hidden = !!errors.length;
    if (errors.length) return;

    const { moved, requests, cold, warm } = ColdCache.simulate(config);
    el('work').textContent = `ย้ายมา C ${moved.length}/${config.count} คีย์ · ` +
      (requests.length ? `${requests.length} คำขอ · ${ColdCache.ticks} รอบ รอบละ ${ColdCache.perTick} คำขอ` : 'ไม่มีคีย์หรือคำขอ');
    const cards = el('results');
    cards.replaceChildren();
    for (const [title, arm] of [['รับทันที', cold], ['อุ่นก่อน', warm]]) {
      const card = add(cards, 'div', '');
      add(card, 'strong', title + ' · อ่านฐานข้อมูลรวม ' + arm.total + ' ครั้ง');
      add(card, 'p', `อุ่น ${arm.warmed.length} · รับงาน ${arm.demand}`);
      add(card, 'p', `สูงสุดต่อรอบ ${arm.peak} · เฉพาะช่วงรับงาน ${arm.peakDemand}`);
      add(card, 'strong', !requests.length ? 'ไม่มีข้อมูล' :
        arm.recovery === null ? 'ยังไม่ฟื้นในช่วงจำลอง' : 'ฟื้นรอบ ' + arm.recovery);
    }
    el('list').textContent = warm.warmed.join(', ') || 'ไม่ได้อุ่นคีย์';
    const body = el('rows');
    body.replaceChildren();
    for (const row of cold.rows) {
      const tr = body.insertRow();
      add(tr, 'th', row.tick || '0 · อุ่น').scope = 'row';
      for (const item of [row, warm.rows[row.tick]]) {
        const rate = item.rate === null ? '—' : Math.round(item.rate * 100) + '%';
        tr.insertCell().textContent = item.reads + ' ครั้ง · ' + rate;
      }
    }
  }

  function preset(changes = {}) {
    for (const [key, value] of Object.entries({ ...ColdCache.initial, ...changes })) el(key).value = value;
    render();
  }
  document.querySelector('.cc-controls').addEventListener('input', render);
  el('reset').onclick = () => preset();
  el('all').onclick = () => preset({ budget: 200 });
  el('small').onclick = () => preset({ capacity: 2 });
  document.getElementById('reset').addEventListener('click', () => preset());
  preset();
})();
