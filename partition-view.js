'use strict';

(() => {
  const el = key => document.getElementById('np-' + key);
  const list = nodes => nodes.join(', ') || 'ไม่มี';
  const verdict = ok => ok ? 'ผ่าน' : 'ไม่ผ่าน';
  const messages = {
    groups: 'ใช้ A–F ครบหนึ่งครั้งต่อเครื่อง คั่นกลุ่มด้วย / ห้ามมีกลุ่มว่าง',
    owners: 'ระบุเครื่อง A–F ไม่ซ้ำกัน ตั้งแต่ 1 เครื่องถึง RF',
    rf: 'กรอก RF เป็นจำนวนเต็ม 1–8',
    r: 'กรอก R เป็นจำนวนเต็ม 1–RF',
    w: 'กรอก W เป็นจำนวนเต็ม 1–RF',
    ingress: 'เลือกจุดเข้า A–F',
  };
  function append(parent, tag, text) {
    const child = document.createElement(tag);
    child.textContent = text;
    parent.append(child);
    return child;
  }

  function render() {
    const config = {};
    for (const key of ['groups', 'owners', 'ingress']) config[key] = el(key).value.toUpperCase();
    for (const key of ['rf', 'r', 'w']) config[key] = el(key).valueAsNumber;
    const bad = Partition.invalid(config);
    for (const key of Object.keys(config)) el(key).setAttribute('aria-invalid', String(bad.includes(key)));
    el('error').textContent = bad.map(key => messages[key]).join(' · ');
    el('error').hidden = !bad.length;
    el('data').hidden = !!bad.length;
    if (bad.length) return;

    const { components, paths, selected, shortfall } = Partition.simulate(config);
    const { node, component, local, direct } = selected;
    const { rf, r, w, owners } = config;
    const outcome = group => `อ่าน R ${r} ${verdict(group.read)} · เขียน W ${w} ${verdict(group.write)}`;
    const route = el('route');
    route.replaceChildren();
    append(route, 'strong', `เข้า ${node} · ${local ? 'มีสำเนา นับตัวเอง 1 ครั้ง' : 'ไม่มีสำเนา ไม่นับตัวเอง'}`);
    append(route, 'p', `ทางตรงจาก ${node} → ${list(direct)} · ไปไม่ถึง ${list(component.blocked)}`);
    append(route, 'p', `วางไว้ที่ ${owners} · ขาด ${shortfall} จาก RF ${rf} · เข้าถึง ${component.replicas.length} สำเนา`);
    append(route, 'strong', outcome(component));

    const cards = el('groups-view');
    cards.replaceChildren();
    for (const group of components) {
      const card = append(cards, 'div', '');
      const balance = ['เสียงข้างน้อย', 'ครึ่งหนึ่ง', 'เสียงข้างมาก'][group.majority + 1];
      append(card, 'strong', `กลุ่ม ${group.reachable.join('')} · ${group.reachable.length} เครื่อง`);
      append(card, 'p', `สำเนา ${list(group.replicas)} · ${group.replicas.length}/${rf} · ${balance}`);
      append(card, 'p', outcome(group));
    }
    const body = el('paths');
    body.replaceChildren();
    for (const path of paths) {
      const row = body.insertRow();
      const group = path.component;
      if (path === selected) row.setAttribute('aria-current', 'true');
      append(row, 'th', (path === selected ? '▶ ' : '') + path.node).scope = 'row';
      row.insertCell().textContent = group.reachable.join('');
      row.insertCell().textContent = group.replicas.join('') || 'ไม่มี';
      for (const ok of [group.read, group.write]) {
        const cell = row.insertCell();
        cell.textContent = verdict(ok);
        cell.dataset.ok = ok;
      }
    }
  }

  function reset() {
    for (const [key, value] of Object.entries(Partition.initial)) el(key).value = value;
    render();
  }
  for (const [key, value] of Object.entries({
    even: 'ABC/DEF', uneven: 'ACDF/BE', isolate: 'C/ABDEF', heal: 'ABCDEF',
  })) {
    el(key).onclick = () => {
      el('groups').value = value;
      render();
    };
  }
  document.querySelector('.np-controls').addEventListener('input', render);
  el('reset').onclick = reset;
  document.getElementById('reset').addEventListener('click', reset);
  reset();
})();
