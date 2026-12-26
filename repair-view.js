'use strict';

(() => {
  const el = key => document.getElementById('rr-' + key);
  const numeric = ['cost', 'delay', 'after'];
  const modes = { blocking: 'Blocking · รอซ่อม', async: 'Async · ตอบก่อน' };
  const versions = state => `A v${state.A} · B v${state.B} · C v${state.C}`;

  function line(parent, tag, text) {
    const child = document.createElement(tag);
    child.textContent = text;
    parent.append(child);
    return child;
  }

  function describe({ kind, node, value }) {
    const result = value === null ? 'ไม่มีคำตอบ' : 'v' + value;
    return {
      start: 'เริ่มอ่าน',
      snapshot: 'ผลอ่านจาก ' + node + ' · ' + result,
      incoming: 'B รับ ' + result + ' จากภายนอก',
      response: value === null ? 'อ่านไม่สำเร็จ' : 'ตอบ ' + result,
      attempt: 'ลองเขียน ' + result + ' ที่ ' + node,
      expired: node + ' หมดเวลา',
      failed: node + ' ปฏิเสธ',
      same: node + ' รุ่นเท่ากัน ข้าม',
      newer: node + ' มีรุ่นใหม่กว่า ข้าม',
      applied: node + ' เปลี่ยนเป็น ' + result,
    }[kind];
  }

  function render() {
    const config = {};
    for (const key of ['A', 'B', 'C']) config[key] = el(key).value;
    config.incoming = Number(el('incoming').value);
    config.fail = el('fail').checked;
    for (const key of numeric) {
      config[key] = el(key).valueAsNumber;
      el(key).setAttribute('aria-invalid', String(!el(key).validity.valid));
    }
    const invalid = numeric.some(key => !el(key).validity.valid);
    el('error').hidden = !invalid;
    el('data').hidden = invalid;
    if (invalid) return;

    const model = ReadRepair.simulate(config);
    const status = { read: 'ตอบ', skip: 'ไม่ได้ติดต่อ', down: 'ติดต่อไม่ได้' };
    const participants = ['A', 'B', 'C'].map(node => node + ' ' + status[config[node]]);
    const result = model.version === null ? 'อ่านไม่สำเร็จ' : 'อ่านได้ v' + model.version;
    el('read').textContent = [result, ...participants].join(' · ');
    el('metrics').replaceChildren();
    el('events').replaceChildren();
    for (const [key, title] of Object.entries(modes)) {
      const { final, latency, matchedAt, attempts, applied, events } = model[key];
      const card = line(el('metrics'), 'div', '');
      line(card, 'strong', title);
      line(card, 'p', (model.version === null ? 'แจ้งว่าอ่านไม่สำเร็จใน ' : 'ตอบใน ') + latency + ' ms');
      line(card, 'p', `ลองเขียน ${attempts} · เปลี่ยนจริง ${applied}`);
      line(card, 'p', 'เมื่อจบ · ' + versions(final));
      line(card, 'strong', matchedAt === null ? 'ยังไม่ตรงกัน' : `ตรงกันที่ ${matchedAt} ms`)
        .className = matchedAt === null ? 'rr-warn' : 'rr-ok';

      const trace = line(el('events'), 'div', '');
      line(trace, 'strong', title);
      const list = line(trace, 'ol', '');
      for (const event of events) {
        const item = line(list, 'li', event.at + ' ms · ' + describe(event));
        if (['start', 'incoming', 'applied'].includes(event.kind)) {
          line(item, 'small', versions(event.versions));
        }
      }
    }
  }

  function reset(changes = {}) {
    const config = { ...ReadRepair.initial, ...changes };
    for (const key of ['A', 'B', 'C', ...numeric, 'incoming']) el(key).value = config[key];
    el('fail').checked = config.fail;
    render();
  }
  document.querySelector('.rr-controls').addEventListener('input', render);
  document.getElementById('reset').addEventListener('click', () => reset());
  el('reset').onclick = () => reset();
  el('hidden').onclick = () => reset({ A: 'skip' });
  el('newer').onclick = () => reset({ incoming: 3 });
  el('tie').onclick = () => reset({ incoming: 2, after: 110 });
  el('expire').onclick = () => reset({ cost: 101 });
  reset();
})();
