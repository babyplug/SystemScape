'use strict';

(() => {
  const el = key => document.getElementById('lr-' + key);
  const price = el('price'), selector = el('key');
  for (const key of Reshard.keys) selector.add(new Option(key, key));
  const format = row => row ? `${row.price} · v${row.version}` : '—';
  const eventText = e => `#${e.seq} ${e.key} · ${format(e)}`;
  let state;

  function add(parent, tag, text) {
    const child = document.createElement(tag);
    child.textContent = text;
    parent.append(child);
    return child;
  }

  function render(message, blocked = false) {
    const { phase, ready, missing, different, pending } = Reshard.inspect(state);
    const done = phase === 'cutover';
    const titles = { initial: 'ก่อนเริ่ม', copy: 'Copy', 'catch-up': 'Catch-up', cutover: 'Cutover สำเร็จ' };
    el('phase').textContent = `${titles[phase]} · อ่านและเขียนที่ ${state.owner}${ready ? ' · พร้อมสลับ' : ''}`;
    el('counts').textContent = `คัดลอก ${state.copied}/3 · ตามแล้ว ${state.applied}/${state.log.length} · รอ ${pending.length} · แก้ราคา ${state.writes}/${Reshard.limit}`;
    el('message').textContent = message;
    el('message').dataset.blocked = blocked;
    el('switch').disabled = done;
    el('write').disabled = state.writes >= Reshard.limit;
    el('step').disabled = done || (phase === 'catch-up' && !pending.length);
    el('step').textContent = {
      initial: 'เริ่ม Copy · จับ snapshot', copy: 'คัดลอก ' + Reshard.keys[state.copied],
      'catch-up': pending.length ? 'ตามรายการ #' + pending[0].seq : 'ตามครบแล้ว', cutover: 'ย้ายเสร็จแล้ว',
    }[phase];

    const body = el('items');
    body.replaceChildren();
    for (const key of Reshard.keys) {
      const row = body.insertRow();
      add(row, 'th', key).scope = 'row';
      for (const store of [state.source, state.snapshot, state.target]) row.insertCell().textContent = format(store?.[key]);
      const status = missing.includes(key) ? 'ยังไม่คัดลอก' : different.includes(key) ? (done ? 'A เก่า' : 'B ตามไม่ทัน') : 'ตรงกัน';
      row.insertCell().textContent = status;
      row.dataset.match = status === 'ตรงกัน';
    }
    el('pending').replaceChildren();
    if (!pending.length) add(el('pending'), 'li', 'ไม่มีรายการค้าง');
    for (const event of pending) add(el('pending'), 'li', eventText(event));
    const trace = el('trace');
    const item = document.createElement('li');
    item.textContent = message;
    trace.prepend(item);
    if (trace.children.length > 10) trace.lastElementChild.remove();
    trace.scrollTop = 0;
  }

  function validate() {
    price.setAttribute('aria-invalid', String(!price.validity.valid));
    el('error').hidden = price.validity.valid;
    el('error').textContent = price.validity.valid ? '' : 'กรอกราคาเป็นจำนวนเต็ม 0–9999 บาท';
    return price.validity.valid;
  }

  function select() {
    const owner = state.owner === 'A' ? state.source : state.target;
    price.value = owner[selector.value].price;
    validate();
  }
  selector.onchange = select;
  price.oninput = validate;
  el('write').onclick = () => {
    if (!validate()) return;
    const key = selector.value;
    const next = Reshard.act(state, { type: 'write', key, price: price.valueAsNumber });
    if (next === state) return render(key + ' ราคาเดิม ไม่มีการแก้ไข');
    state = next;
    const owner = state.owner === 'A' ? state.source : state.target;
    const suffix = state.writes === Reshard.limit ? ' · ครบโควตาแก้ราคาแล้ว' : '';
    render(`เขียนที่ ${state.owner} · ${key} · ${format(owner[key])}${suffix}`);
  };
  el('step').onclick = () => {
    const previous = state;
    state = Reshard.act(state, { type: 'step' });
    if (!previous.snapshot) return render('จับ snapshot ที่ A และเริ่มบันทึกการแก้ไข');
    if (state.copied > previous.copied) {
      const key = Reshard.keys[previous.copied];
      return render(`คัดลอก ${key} · ${format(state.snapshot[key])} ไป B`);
    }
    render('ตามรายการ ' + eventText(previous.log[previous.applied]));
  };
  el('switch').onclick = () => {
    const next = Reshard.act(state, { type: 'cutover' });
    if (next === state) {
      const { missing, pending } = Reshard.inspect(state);
      return render(`ปฏิเสธการสลับ · ยังไม่คัดลอก ${missing.length} · รอ ${pending.length} รายการ`, true);
    }
    state = next;
    render('สลับจาก A ไป B แล้ว · เก็บ A ไว้ดูย้อนหลัง');
  };
  function reset() {
    state = Reshard.initial();
    selector.selectedIndex = 0;
    select();
    el('trace').replaceChildren();
    render('เริ่มรอบใหม่ · A เป็นเจ้าของทั้ง 3 SKU');
  }
  el('reset').onclick = reset;
  document.getElementById('reset').addEventListener('click', reset);
  reset();
})();
