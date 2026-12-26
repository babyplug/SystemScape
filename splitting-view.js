'use strict';

(() => {
  const el = key => document.getElementById('hs-' + key);
  for (const key of Splitting.keys) el('key').add(new Option(key, key));

  function add(parent, tag, text) {
    const child = document.createElement(tag);
    child.textContent = text;
    parent.append(child);
    return child;
  }

  function row(body, label, values) {
    const tr = body.insertRow();
    add(tr, 'th', label).scope = 'row';
    for (const value of values) tr.insertCell().textContent = value;
  }

  function render() {
    const config = { key: el('key').value };
    const errors = [];
    for (const key of ['parts', 'writes', 'seed', 'copies']) {
      const field = el(key);
      field.setAttribute('aria-invalid', String(!field.validity.valid));
      if (!field.validity.valid) errors.push(`${field.labels[0].textContent} ${field.min}–${field.max}`);
      config[key] = field.valueAsNumber;
    }
    el('error').textContent = errors.length ? 'กรอกจำนวนเต็ม ' + errors.join(' · ') : '';
    el('error').hidden = !errors.length;
    el('data').hidden = !!errors.length;
    if (errors.length) return;

    const { single, split } = Splitting.simulate(config);
    el('results').replaceChildren();
    for (const [label, arm] of [['ไม่แบ่ง', single], ['หลังแบ่ง', split]]) {
      const card = add(el('results'), 'div', '');
      add(card, 'strong', `${label} · เขียนสูงสุด ${arm.peak} ครั้ง/เครื่อง`);
      add(card, 'p', `ส่งงานเขียนไป ${arm.writers} เครื่อง`);
      add(card, 'p', `อ่าน ${arm.shards.length} ชาร์ด จาก ${arm.readers} เครื่อง`);
      add(card, 'strong', `ยอดรวม ${arm.total}`);
    }
    const shared = split.machines.filter(machine => machine.parts > 1)
      .map(machine => machine.node + ' ถือ ' + machine.parts + ' ชาร์ด');
    el('note').textContent = config.parts === 1 ? 'K = 1 ใช้เส้นทางเดิมทุกคำสั่ง'
      : shared.length ? 'ชาร์ดอยู่ร่วมกัน · ' + shared.join(' · ') + ' จึงต้องรวมงานเขียนบนเครื่องเดียวกัน'
      : 'แต่ละชาร์ดอยู่คนละเครื่อง';
    el('nodes').replaceChildren();
    split.machines.forEach(({ node, writes, parts }, i) => {
      row(el('nodes'), node, [single.machines[i].writes, writes, parts]);
    });
    el('shards').replaceChildren();
    for (const shard of split.shards) row(el('shards'), shard.id, [shard.node, shard.value]);
  }

  function preset(key) {
    for (const [name, value] of Object.entries({ ...Splitting.initial, key })) el(name).value = value;
    el('shards').closest('details').open = true;
    render();
  }
  document.querySelector('.hs-controls').addEventListener('input', render);
  el('together').onclick = () => preset('key-005');
  el('reset').onclick = () => preset(Splitting.initial.key);
  document.getElementById('reset').addEventListener('click', () => preset(Splitting.initial.key));
  preset(Splitting.initial.key);
})();
