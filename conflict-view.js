'use strict';

(() => {
  const el = key => document.getElementById('cf-' + key);
  const fields = ['base', 'a', 'b', 'ta', 'tb'];
  const signed = n => n < 0 ? '− ' + Math.abs(n) : '+ ' + n;

  function card(parent, title, detail) {
    const box = document.createElement('div');
    const label = document.createElement('strong');
    const text = document.createElement('p');
    label.textContent = title;
    text.textContent = detail;
    box.append(label, text);
    parent.append(box);
  }

  function render() {
    const config = { order: el('order').value, replay: el('replay').value };
    const errors = [];
    for (const key of fields) {
      const input = el(key);
      input.setAttribute('aria-invalid', String(!input.validity.valid));
      if (!input.validity.valid) errors.push(`${input.labels[0].textContent} ต้องเป็นจำนวนเต็ม ${input.min} ถึง ${input.max}`);
      config[key] = input.valueAsNumber;
    }
    let model;
    if (!errors.length) {
      try {
        model = Conflict.simulate(config);
      } catch (error) {
        if (!(error instanceof Conflict.Collision)) throw error;
        errors.push(`ปฏิเสธการรวม · ID ${config.order[0]}-1 ซ้ำแต่จำนวนต่างกัน กรุณาตรวจต้นทาง`);
      }
    }
    el('data').hidden = !!errors.length;
    el('error').hidden = !errors.length;
    el('error').textContent = errors.join(' · ');
    if (errors.length) return;

    const { base, a, b } = config;
    const { winner, discarded, absolute, total, duplicates } = model;
    el('local').replaceChildren();
    for (const { id, delta, time } of Object.values(model.sides)) {
      card(el('local'), `${id} · เวลา ${time}`, `${base} ${signed(delta)} = ${base + delta} ชิ้น`);
    }
    el('results').replaceChildren();
    card(el('results'), `LWW · ${absolute} ชิ้น`, `เลือก ${winner} · ทิ้งยอดจาก ${discarded}`);
    card(el('results'), `รวมรายการ · ${total} ชิ้น`, `${base} ${signed(a)} ${signed(b)} · ข้ามซ้ำ ${duplicates} ครั้ง`);
    el('warning').hidden = total >= 0 && absolute >= 0 && base + a >= 0 && base + b >= 0;
    el('warning').textContent = 'พบยอดติดลบ · เสี่ยงขายเกินสต็อก ไม่มีการปรับยอดเป็นศูนย์';
    const body = el('trace');
    body.replaceChildren();
    for (const step of model.trace) {
      const row = body.insertRow();
      row.insertCell().textContent = step.id;
      row.insertCell().textContent = step.duplicate ? 'ข้ามซ้ำ' : 'นับ';
      row.insertCell().textContent = step.absolute + ' (' + step.winner + ')';
      row.insertCell().textContent = step.total;
    }
  }

  function reset(changes = {}) {
    for (const [key, value] of Object.entries({ ...Conflict.initial, ...changes })) el(key).value = value;
    render();
  }
  document.querySelector('.cf-controls').addEventListener('input', render);
  el('negative').onclick = () => reset({ base: 1, a: -1, b: -1 });
  el('tie').onclick = () => reset({ a: 5, b: -2, ta: 2 });
  el('reset').onclick = () => reset();
  document.getElementById('reset').addEventListener('click', () => reset());
  reset();
})();
