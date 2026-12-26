'use strict';

(() => {
  const el = (id) => document.getElementById(id);
  const b = el('lag-b'), c = el('lag-c'), from = el('read-from'), time = el('read-time');
  const exact = el('read-ms');
  const result = el('timeline-result'), lanes = el('lanes'), events = el('timeline-events');
  const percent = (ms) => (ms * 100 / Timeline.end) + '%';

  function render() {
    const replica = from.value;
    const at = exact.valueAsNumber;
    if (exact.validity.valid) {
      time.value = at;
      time.setAttribute('aria-valuetext', at + ' มิลลิวินาที');
    }
    for (const field of [b, c, exact]) field.setAttribute('aria-invalid', String(!field.validity.valid));
    lanes.replaceChildren();
    events.replaceChildren();
    const invalid = !b.validity.valid || !c.validity.valid || !exact.validity.valid;
    el('timeline-data').hidden = invalid;
    if (invalid) {
      result.dataset.state = 'invalid';
      result.textContent = exact.validity.valid
        ? 'กรุณากรอกเวลาหน่วงเป็นจำนวนเต็ม 0–500 ms ทั้งสองช่อง'
        : 'กรุณากรอกเวลาอ่านเป็นจำนวนเต็ม 0–600 ms';
      return;
    }
    const model = Timeline.simulate({ b: b.valueAsNumber, c: c.valueAsNumber, replica, time: at });
    const freshness = model.stale ? 'ข้อมูลเก่า' : 'ข้อมูลล่าสุด';
    result.dataset.state = model.stale ? 'stale' : 'fresh';
    result.textContent = `อ่าน ${replica} สำเร็จ · v${model.version} · ${freshness}ที่ ${at} ms` +
      (model.stale ? ` · อีก ${model.arrivals[replica] - at} ms จึงจะได้รับ v2` : '');
    for (const [node, arrival] of Object.entries(model.arrivals)) {
      const lane = document.createElement('div');
      lane.className = 'lane';
      if (node === replica) lane.setAttribute('aria-current', 'true');
      const label = document.createElement('strong');
      label.textContent = `${node} · v${model.versions[node]}`;
      const track = document.createElement('div');
      track.className = 'version-track';
      track.setAttribute('aria-hidden', 'true');
      track.style.setProperty('--arrival', percent(arrival));
      track.style.setProperty('--cursor', percent(at));
      const stamp = document.createElement('span');
      stamp.textContent = `v2 @ ${arrival} ms`;
      lane.append(label, track, stamp);
      lanes.append(lane);
    }
    for (const { at, kind, node } of model.events) {
      const row = events.insertRow();
      row.insertCell().textContent = at;
      row.insertCell().textContent = {
        init: 'เริ่มด้วย v1 ทุกเครื่อง',
        write: 'A เขียน v2',
        receive: `${node} ได้รับ v2`,
        read: `อ่าน ${node} ได้ v${model.version} · ${freshness}`,
      }[kind];
      if (kind === 'read') row.className = 'read-event';
    }
  }

  function resetTimeline() {
    const initial = Timeline.initial;
    b.value = initial.b;
    c.value = initial.c;
    from.value = initial.replica;
    exact.value = initial.time;
    render();
  }
  time.addEventListener('input', () => {
    exact.value = time.value;
    render();
  });
  for (const field of [b, c, from, exact]) field.addEventListener('input', render);
  for (const id of ['timeline-reset', 'reset']) el(id).addEventListener('click', resetTimeline);
  resetTimeline();
})();
