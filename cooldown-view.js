'use strict';

(() => {
  const el = key => document.getElementById('cd-' + key);
  const loads = el('loads'), key = el('key');
  function add(parent, tag, text) {
    const child = document.createElement(tag);
    child.textContent = text;
    parent.append(child);
    return child;
  }

  function render() {
    const values = loads.value.split(',').map(token => token.trim());
    const errors = [];
    const invalid = values.length > 20 || values.some(token => !/^[0-9]{1,3}$/.test(token));
    loads.setAttribute('aria-invalid', String(invalid));
    if (invalid) errors.push('กรอกโหลด 1–20 ค่า ตัวเลข 1–3 หลัก คั่นด้วยจุลภาค');
    for (const input of [el('wait'), el('seed')]) {
      input.setAttribute('aria-invalid', String(!input.validity.valid));
      if (!input.validity.valid) errors.push(input.labels[0].textContent + ' จำนวนเต็ม 0–' + input.max);
    }
    el('error').textContent = errors.join(' · ');
    el('error').hidden = !errors.length;
    el('data').hidden = !!errors.length;
    if (errors.length) return;

    const wait = el('wait').valueAsNumber;
    const model = Cooldown.simulate({ seed: el('seed').valueAsNumber, wait, loads: values.map(Number) });
    if (!key.length) {
      for (const id of model.keys) key.add(new Option(id, id));
      key.value = 'key-004';
    }
    const selected = key.selectedIndex;
    const results = el('results');
    results.replaceChildren();
    for (const [title, arm] of [['ปรับทันที', model.immediate], ['รอเพิ่ม ' + wait + ' รอบ', model.delayed]]) {
      const card = add(results, 'div', '');
      add(card, 'strong', title + ' · โหลดเกิน ' + arm.overload + '/' + values.length + ' รอบ');
      add(card, 'p', `ปรับ ${arm.changes} ครั้ง · ย้าย ${arm.moves} ครั้ง`);
      add(card, 'p', `ย้ายกลับ ${arm.returned.length} คีย์จาก 120 คีย์`);
    }
    el('caption').textContent = `${key.value} เริ่มที่ ${model.start[selected]} · เครื่องที่เปิด / กำลังรวม · เจ้าของคีย์ · จำนวนครั้งที่ย้ายทุกคีย์`;
    const body = el('rows');
    body.replaceChildren();
    model.immediate.rows.forEach((row, i) => {
      const tr = body.insertRow();
      add(tr, 'th', row.tick).scope = 'row';
      tr.insertCell().textContent = row.load;
      for (const item of [row, model.delayed.rows[i]]) {
        const cell = tr.insertCell();
        cell.dataset.over = item.overloaded;
        add(cell, 'strong', item.active + ' / ' + item.capacity);
        add(cell, 'div', `คีย์ที่ ${item.owners[selected]} · ย้าย ${item.moved}`);
        const action = item.change ? (item.change > 0 ? 'เพิ่ม' : 'ลด') :
          item.direction ? 'รอ' + (item.direction > 0 ? 'เพิ่ม ' : 'ลด ') + item.observed : 'คงเดิม';
        add(cell, 'div', action + (item.overloaded ? ' · เกิน' : ' · รับไหว'));
      }
    });
  }
  function preset(sequence) {
    loads.value = sequence.join(',');
    render();
  }
  function reset() {
    el('seed').value = Cooldown.initial.seed;
    el('wait').value = Cooldown.initial.wait;
    key.value = 'key-004';
    preset(Cooldown.initial.loads);
  }
  for (const input of [loads, key, el('seed'), el('wait')]) input.addEventListener('input', render);
  el('wave').onclick = () => preset(Cooldown.initial.loads);
  el('spike').onclick = () => preset(Cooldown.spike);
  el('reset').onclick = reset;
  document.getElementById('reset').addEventListener('click', reset);
  reset();
})();
