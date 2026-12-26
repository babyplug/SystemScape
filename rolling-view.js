'use strict';

(() => {
  const el = key => document.getElementById('rm-' + key);
  const scroll = document.querySelector('.rm-scroll');

  function render() {
    const config = { continuous: el('continuous').checked };
    el('duration').disabled = config.continuous;
    const errors = [];
    for (const key of ['backlog', 'bandwidth', 'reserve', 'batch', 'dirty', 'duration', 'horizon']) {
      const field = el(key);
      const invalid = !field.disabled && !field.validity.valid;
      field.setAttribute('aria-invalid', String(invalid));
      if (invalid) errors.push(`${field.labels[0].textContent} 0–${field.max}`);
      config[key] = field.disabled ? 0 : field.valueAsNumber;
    }
    el('error').textContent = errors.length ? 'กรอกจำนวนเต็ม ' + errors.join(' · ') : '';
    el('error').hidden = !errors.length;
    el('data').hidden = !!errors.length;
    if (errors.length) return;

    const model = Rolling.simulate(config);
    const { completed, remaining, reserved, service, added, moved, rows } = model;
    el('result').textContent = completed === null
      ? `ยังไม่เสร็จที่ ${config.horizon} วินาที · ค้าง ${remaining} MiB`
      : `ย้ายเสร็จใน ${completed} วินาที`;
    el('budget').textContent = `กันไว้ ${reserved} MiB/s · โอนได้สูงสุด ${service} MiB/s`;
    el('totals').textContent = `เริ่ม ${config.backlog} + เข้า ${added} − โอน ${moved} = ค้าง ${remaining} MiB`;
    const notes = [];
    if (service === 0 && (config.backlog || model.pressure !== 'none')) notes.push('ไม่มีงบโอน งานค้างจะไม่ลดลง');
    if (model.pressure === 'growing') notes.push('ข้อมูลเข้าเร็วกว่าโอน คิวโตขึ้นทุกวินาทีที่มีข้อมูลเข้า');
    if (model.pressure === 'flat') notes.push('ข้อมูลเข้าเท่าที่โอนได้ ระบายยอดค้างเดิมไม่ได้จนกว่าจะหยุดเพิ่ม');
    if (model.pending) notes.push('ยังมีข้อมูลเข้าหลังช่วงจำลอง แม้คิวว่างก็ยังไม่เสร็จ');
    el('warning').hidden = !notes.length;
    el('warning').textContent = notes.join(' · ');

    const body = el('rows');
    body.replaceChildren();
    scroll.hidden = !rows.length;
    scroll.scrollTop = 0;
    for (const item of rows) {
      const row = body.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = item.tick;
      row.append(heading);
      for (const name of ['before', 'arrived', 'reserved', 'migrated', 'remaining']) {
        row.insertCell().textContent = item[name];
      }
    }
  }

  function preset(changes = {}) {
    const config = { ...Rolling.initial, ...changes };
    for (const [key, value] of Object.entries(config)) {
      if (key === 'continuous') el(key).checked = value;
      else el(key).value = value;
    }
    render();
  }
  document.querySelector('.rm-controls').addEventListener('input', render);
  el('equal').onclick = () => preset({ dirty: 15, continuous: true });
  el('growing').onclick = () => preset({ dirty: 20, continuous: true });
  el('stop').onclick = () => preset({ reserve: 100 });
  el('reset').onclick = () => preset();
  document.getElementById('reset').addEventListener('click', () => preset());
  preset();
})();
