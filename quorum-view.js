'use strict';

(() => {
  const el = name => document.getElementById('q-' + name);
  const n = el('n'), r = el('r'), w = el('w');
  const table = el('members');
  let count = 0;

  function makeRows(nodes, acks, reads) {
    table.replaceChildren();
    for (const node of nodes) {
      const row = table.insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = node;
      row.append(heading);
      for (const [group, label, selected] of [['ack', 'ตอบรับเขียน', acks], ['read', 'ตอบอ่าน', reads]]) {
        const target = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.name = 'q-' + group;
        box.value = node;
        box.checked = selected.includes(node);
        box.setAttribute('aria-label', label + ' ' + node);
        target.append(box);
        row.insertCell().append(target);
      }
      row.insertCell();
      row.insertCell();
    }
    count = nodes.length;
  }

  function selected(group) {
    return Array.from(table.querySelectorAll(`input[name="q-${group}"]:checked`), box => box.value);
  }

  function render() {
    const size = n.valueAsNumber;
    if (n.validity.valid && size !== count) {
      for (const field of [r, w]) {
        if (field.validity.valid && field.valueAsNumber > size) field.value = size;
        field.max = size;
      }
      makeRows(Quorum.replicas(size), selected('ack'), selected('read'));
    }
    const invalid = [n, r, w].filter(field => !field.validity.valid);
    for (const field of [n, r, w]) field.setAttribute('aria-invalid', String(invalid.includes(field)));
    el('data').hidden = invalid.length > 0;
    el('error').hidden = !invalid.length;
    if (invalid.length) {
      el('error').textContent = invalid.includes(n) ? 'กรอก N เป็นจำนวนเต็ม 1–8'
        : `กรอก R และ W เป็นจำนวนเต็ม 1–${size}`;
      return;
    }
    el('error').textContent = '';
    const acks = selected('ack'), reads = selected('read');
    const model = Quorum.evaluate({ n: size, r: r.valueAsNumber, w: w.valueAsNumber, acks, reads });
    model.members.forEach(({ ack, read, version }, index) => {
      const row = table.rows[index];
      const group = ack && read ? 'both' : ack ? 'write' : read ? 'read' : 'none';
      row.dataset.set = group;
      row.cells[3].textContent = { both: 'W∩R', write: 'W', read: 'R', none: '–' }[group];
      row.cells[4].textContent = 'v' + version;
    });
    const sum = r.valueAsNumber + w.valueAsNumber;
    const sign = sum > size ? '>' : sum === size ? '=' : '<';
    el('bound').textContent = `R + W ${sign} N (${r.valueAsNumber} + ${w.valueAsNumber} ${sign} ${size}) · ` +
      (model.guaranteed ? `เมื่อครบเกณฑ์ต้องซ้อนกันอย่างน้อย ${model.minimum} เครื่อง` : 'ไม่รับประกันว่าซ้อนกัน');
    el('actual').textContent = `ซ้อนกันจริง ${model.overlap.length} เครื่อง` +
      (model.overlap.length ? ' · ' + model.overlap.join(', ') : '');
    el('write').textContent = `ACK ${acks.length}/${w.value} · ` +
      (model.writeOK ? 'เขียนสำเร็จ' : 'เขียนไม่สำเร็จ อาจมีข้อมูลบางส่วน');
    let message = `ตอบอ่าน ${reads.length}/${r.value} · `;
    if (!model.readOK) message += 'อ่านไม่สำเร็จ ไม่มีผลอ่าน';
    else {
      message += `อ่านสำเร็จ ได้ v${model.version} · `;
      message += !model.writeOK ? 'สรุปความสดไม่ได้' : model.stale ? 'ข้อมูลเก่า' : 'ข้อมูลล่าสุด';
    }
    el('read').textContent = message;
    el('read').parentElement.dataset.warning = String(model.stale !== false);
  }

  function example(acks = 'AB', reads = 'CD') {
    n.value = r.max = w.max = 4;
    r.value = reads.length;
    w.value = acks.length;
    makeRows(Quorum.replicas(4), acks, reads);
    render();
  }
  for (const field of [n, r, w, table]) field.addEventListener('input', render);
  for (const id of ['q-disjoint', 'q-reset', 'reset']) {
    document.getElementById(id).addEventListener('click', () => example());
  }
  el('overlap').onclick = () => example('AB', 'BC');
  el('guarantee').onclick = () => example('ABC', 'CD');
  example();
})();
