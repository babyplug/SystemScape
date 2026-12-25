'use strict';
const $ = (id) => document.getElementById(id);
const colors = {
  A: '#41c8ae',
  B: '#8589f2',
  C: '#e992ba',
  D: '#b5d85e',
  E: '#53b7ee',
  F: '#edce62',
  G: '#eb7970',
  H: '#bda2ff',
};
let current, result, seed, count, selected, saved, visible;
const coordinate = (at) => (result.size === 100 ? String(at) : at.toString(16).padStart(8, '0'));
const percent = (n) => (count ? (100 * n) / count : 0).toFixed(1) + '%';
const angle = (at) => (at / result.size) * 2 * Math.PI;
const xy = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
const dot = (a, r, size, fill) => {
  const [x, y] = xy(a, r);
  return `<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}"/>`;
};

function draw() {
  const { ring, keys } = result;
  const parts = ['<circle r="101" stroke="#406066" stroke-dasharray="2 6" fill="#102b30"/>'];
  for (let i = 0; i < 72; i++) {
    const a = (Math.PI * i) / 36;
    parts.push(`<path d="M${xy(a, 175)} L${xy(a, i % 6 ? 179 : 184)}" stroke="#507075"/>`);
  }
  const labels = [],
    used = [];
  ring.forEach(({ at, node }, i) => {
    const end = angle(at);
    const start = angle(ring[(i + ring.length - 1) % ring.length].at) - (i ? 0 : 2 * Math.PI);
    const fill = colors[node];
    if (ring.length === 1)
      parts.push(`<circle r="163" fill="none" stroke="${fill}" stroke-width="7"/>`);
    else if (end > start)
      parts.push(
        `<path d="M${xy(start, 163)} A163 163 0 ${end - start > Math.PI ? 1 : 0} 1 ${xy(end, 163)}" fill="none" stroke="${fill}" stroke-width="7"/>`,
      );
    labels.push(
      `<path d="M${xy(end, 154)} L${xy(end, 173)}" stroke="${fill}" stroke-width="3"><title>${node} · ${at}</title></path>`,
    );
    if (current.copies === 1) {
      // Move crowded badges only. The tick marks stay at the actual hashes.
      let badge = end;
      for (let j = 1; used.some((a) => Math.cos(a - badge) > 0.988); j++) {
        badge = end + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.16;
      }
      used.push(badge);
      const [x, y] = xy(badge, 191);
      if (badge !== end) labels.push(`<path d="M${xy(end, 173)} L${x},${y}" stroke="${fill}"/>`);
      labels.push(
        dot(badge, 191, 13, fill),
        `<text x="${x}" y="${y + 5}" text-anchor="middle" fill="#102b30" font-weight="750" font-size="15">${node}</text>`,
      );
    }
  });
  for (const movedOnly of [false, true]) {
    keys.forEach((k, i) => {
      if ((k.from !== k.to) !== movedOnly) return;
      const [x, y] = xy(angle(k.at), 111 + (i % 7) * 6.4);
      parts.push(
        `<circle class="key-dot" data-id="${k.id}" role="radio" aria-label="${k.id} ตำแหน่ง ${coordinate(k.at)} จาก ${k.from} ไป ${k.to}" cx="${x}" cy="${y}" r="${count > 350 ? 2 : 3.2}" fill="${movedOnly ? '#ffac54' : '#b1c7cb'}"/>`,
      );
    });
  }
  $('ring').innerHTML =
    parts.join('') +
    labels.join('') +
    `
    <g id="overlay" aria-hidden="true" pointer-events="none"></g>`;
}

function table() {
  const filter = $('filter').value;
  const keys = result.keys.filter((k) => {
    if (Object.hasOwn(readLabels, filter)) return reads.keys.get(k.id).status === filter;
    return filter === 'all' || (filter === 'moved') === (k.from !== k.to);
  });
  visible = keys;
  if (!keys.some((k) => k.id === selected)) selected = keys[0]?.id;
  $('total').textContent = '(' + keys.length + ')';
  $('keys').innerHTML =
    keys
      .map(
        (k) =>
          `<tr data-id="${k.id}"><td><button type="button" aria-describedby="summary">${k.id}</button></td><td>${coordinate(k.at)}</td><td class="${k.from !== k.to ? 'changed' : ''}">${k.from} → ${k.to}</td><td>${k.modFrom} → ${k.modTo}</td></tr>`,
      )
      .join('') || '<tr><td colspan="4">ไม่มีคีย์ในกลุ่มนี้</td></tr>';
  document.querySelector('.scroll').scrollTop = 0;
  const allowed = new Set(keys.map((k) => k.id));
  for (const el of $('ring').querySelectorAll('.key-dot')) {
    el.setAttribute('aria-hidden', String(!allowed.has(el.dataset.id)));
  }
  selectKey(selected);
}

const budgetNumber = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 9 });

function renderBudget() {
  const size = $('size-mib');
  const link = $('bandwidth');
  const summary = $('budget-result');
  const table = $('budget-table');
  table.hidden = true;
  $('budget-pairs').replaceChildren();
  $('budget-total').replaceChildren();
  const errors = [];
  for (const [input, label] of [[size, 'ขนาดต่อคีย์'], [link, 'แบนด์วิดท์รวม']]) {
    const n = input.valueAsNumber;
    const invalid = !Number.isFinite(n) || n <= 0 || n > Number.MAX_SAFE_INTEGER;
    input.setAttribute('aria-invalid', String(invalid));
    if (invalid) errors.push(label);
  }
  if (errors.length) {
    summary.textContent = errors.join(' และ ') + ' ต้องมากกว่า 0 และไม่เกิน 9,007,199,254,740,991';
    return;
  }
  let budget;
  try {
    budget = Ring.migrationBudget(result.transfers, size.valueAsNumber, link.valueAsNumber);
  } catch (err) {
    if (!(err instanceof RangeError)) throw err;
    summary.textContent = 'ผลลัพธ์อยู่นอกช่วงที่คำนวณได้ กรุณาปรับขนาดหรือแบนด์วิดท์';
    return;
  }
  const fmt = (n) => n > 0 && n < 0.000001 ? n.toExponential(4) : budgetNumber.format(n);
  const { total, pairs } = budget;
  const action = !count ? 'ไม่มีคีย์ในชุดนี้' : total.count ? `ย้าย ${total.count} คีย์` : 'ไม่มีคีย์ย้าย';
  summary.textContent = `${action} · ${fmt(total.mib)} MiB · ขั้นต่ำ ${fmt(total.seconds)} วินาที`;
  if (!total.count) return;

  function addRow(section, name, cost) {
    const row = section.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = name;
    row.append(heading);
    for (const n of [cost.count, cost.mib, cost.seconds]) row.insertCell().textContent = fmt(n);
  }
  for (const pair of pairs) addRow($('budget-pairs'), `${pair.from} → ${pair.to}`, pair);
  addRow($('budget-total'), 'รวม', total);
  table.hidden = false;
}

$('size-mib').oninput = $('bandwidth').oninput = renderBudget;

function transition(before, after, action, required) {
  present(Ring.compare(before, after, seed, count), action, undefined, required);
}

const formatRate = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });

function renderTraffic() {
  const hot = $('mode').value === 'hot' && count > 0;
  $('hot-key').disabled = !hot;
  const total = $('rps').valueAsNumber;
  const rows = $('traffic-rows');
  rows.replaceChildren();
  if (!$('rps').validity.valid) {
    $('rates').textContent = 'กรอก RPS เป็นจำนวนเต็มตั้งแต่ 0 ถึง 1,000,000,000';
    return;
  }
  const id = hot ? $('hot-key').value : null;
  const load = Ring.traffic(result, total, id);
  const fmt = (n) => formatRate.format(n);
  const split = !hot
    ? `คีย์ละ ${fmt(load.regularRate)} RPS`
    : count === 1
      ? `${id} รับทั้งหมด`
      : `${id} รับ ${fmt(load.hotRate)} RPS · อีก ${count - 1} คีย์รับคีย์ละ ${fmt(load.regularRate)} RPS`;
  $('rates').textContent = count
    ? `รวม ${fmt(load.assigned)} RPS · ${split}`
    : 'ไม่มีคีย์ · แจกจ่ายได้ 0 RPS';
  const meter = (value, sum) =>
    `<div>${fmt(value)}<div class="bar"><div style="width:${sum ? 100 * value / sum : 0}%"></div></div></div>`;
  for (const { node, keys, rps, hasHot } of load.nodes) {
    const row = document.createElement('div');
    row.className = 'traffic-row';
    row.innerHTML = `<strong>${node}${hasHot ? '<small>Hot</small>' : ''}</strong>` +
      meter(keys, count) + meter(rps, total);
    rows.append(row);
  }
}

$('mode').onchange = $('hot-key').onchange = $('rps').oninput = renderTraffic;

function present(pair, action, hotId = $('hot-key').value, required = Number($('required').value)) {
  result = pair;
  const { before, after } = result;
  current = after;
  count = result.keys.length;
  prepareReads(required);
  $('hot-key').replaceChildren(...result.keys.map(({ id }) => new Option(id, id)));
  if (result.keys.some((key) => key.id === hotId)) $('hot-key').value = hotId;
  renderTraffic();
  $('change').textContent = action;
  $('hashLabel').textContent = saved ? 'ตำแหน่ง' : 'Hash (hex)';
  $('example').setAttribute('aria-pressed', String(!!saved));
  $('example').textContent = saved ? 'กลับไปชุดคีย์เดิม' : 'ลองวงแหวน 0–99';
  for (const field of $('inputs').elements) field.disabled = !!saved;
  $('inputs').hidden = !!saved;

  const { moved, stayed, modulo, distribution } = result;

  $('order').textContent =
    `${saved ? '0–99' : 'Seed ' + seed} · ลำดับโหนด ${before.nodes.join('')} → ${after.nodes.join('')}`;
  $('load').innerHTML = ['before', 'after']
    .map((side) => {
      const { peak, mean, ratio } = result.load[side];
      const label = side === 'before' ? 'ก่อน' : 'หลัง';
      const value =
        ratio === null ? '— ไม่มีคีย์' : `${peak} ÷ ${mean.toFixed(2)} ≈ ${ratio.toFixed(2)}×`;
      return `<div><span>${label} · ${result[side].nodes.length} เครื่อง</span><b>${value}</b></div>`;
    })
    .join('');
  $('movement-total').textContent = !count
    ? 'ไม่มีข้อมูล · ไม่มีคีย์ในชุดนี้'
    : `ย้าย ${moved}/${count} คีย์ (${percent(moved)})` +
      (moved ? ' · สัดส่วนแต่ละเส้นทางคิดจากคีย์ที่ย้าย' : ' · ไม่มีคีย์ย้าย');
  $('transfers').replaceChildren(
    ...result.transfers.map(({ from, to, count: n }) => {
      const item = document.createElement('li');
      item.textContent = `${from} → ${to} · ${n} คีย์ (${((100 * n) / moved).toFixed(1)}%)`;
      return item;
    }),
  );
  renderBudget();
  $('moved').textContent = moved;
  $('stayed').textContent = stayed;
  $('add').disabled = !!saved || after.nodes.length === 8;
  const bar = (n, color) =>
    `<div class="bar"><div style="width:${percent(n)};background:${color}"></div></div>`;
  $('nodes').innerHTML = [...distribution]
    .map(
      ([node, d]) => `
    <div class="row"><span class="node"><i style="background:${colors[node]}"></i>${node}</span>
    ${bar(d.after, colors[node])}<span class="num">${d.before} → ${d.after}</span>
    ${after.nodes.includes(node) ? `<button type="button" data-node="${node}" aria-label="ลบโหนด ${node}" ${saved || after.nodes.length === 1 ? 'disabled' : ''}>×</button>` : '<small>ลบแล้ว</small>'}</div>`,
    )
    .join('');
  $('metrics').innerHTML = [
    ['Consistent hashing', moved, '#158371'],
    ['Modulo', modulo, '#7972c8'],
  ]
    .map(
      ([name, n, color]) =>
        `<div class="metric"><span>${name}</span><b><small>${n} คีย์</small>${percent(n)}</b></div>${bar(n, color)}`,
    )
    .join('');
  const diff = Math.abs(modulo - moved);
  $('note').textContent = !count
    ? 'เพิ่มจำนวนคีย์เพื่อทดลองการย้าย'
    : before === after
      ? 'ตั้งค่าตั้งต้นแล้ว ลองเพิ่มหรือลบโหนดเพื่อเปรียบเทียบ'
      : !diff
        ? 'รอบนี้ทั้งสองวิธีย้ายคีย์เท่ากัน'
        : `รอบนี้วงแหวนย้ายคีย์${moved < modulo ? 'น้อย' : 'มาก'}กว่า Modulo ${diff} คีย์ จากทั้งหมด ${count} คีย์`;
  draw();
  table();
}

function reset() {
  saved = null;
  down = new Set();
  selected = 'key-002';
  $('inputs').reset();
  $('size-mib').value = $('size-mib').defaultValue;
  $('bandwidth').value = $('bandwidth').defaultValue;
  $('rf').value = '3';
  $('walk').open = false;
  $('mode').value = 'equal';
  $('rps').value = $('rps').defaultValue;
  $('hot-key').replaceChildren();
  $('filter').value = 'all';
  seed = 480;
  count = 120;
  transition(
    { nodes: [...'ABC'], copies: 1 },
    { nodes: [...'ABCD'], copies: 1 },
    'เพิ่ม D · 3 → 4 โหนด',
    2,
  );
}
$('reset').onclick = reset;
$('inputs').onsubmit = (e) => {
  e.preventDefault();
  selected = null;
  seed = $('seed').valueAsNumber;
  count = $('count').valueAsNumber;
  transition(current, current, 'ชุดใหม่ · ' + current.nodes.length + ' โหนด');
};
$('copies').onchange = (e) => {
  const copies = Number(e.target.value);
  transition(current, { ...current, copies }, `ตำแหน่งต่อโหนด ${current.copies} → ${copies}`);
};
$('add').onclick = () => {
  const node = Object.keys(colors).find((n) => !current.nodes.includes(n));
  if (!node) return;
  const nodes = [...current.nodes, node];
  transition(
    current,
    { ...current, nodes },
    `เพิ่ม ${node} · ${nodes.length - 1} → ${nodes.length} โหนด`,
  );
};
$('nodes').onclick = (e) => {
  const node = e.target.dataset.node;
  if (!node || current.nodes.length === 1) return;
  const nodes = current.nodes.filter((n) => n !== node);
  transition(
    current,
    { ...current, nodes },
    `ลบ ${node} · ${nodes.length + 1} → ${nodes.length} โหนด`,
  );
};
$('filter').onchange = table;

$('example').onclick = () => {
  if (saved) {
    const original = saved;
    saved = null;
    selected = original.selected;
    $('filter').value = original.filter;
    $('rf').value = original.rf;
    $('mode').value = original.mode;
    $('rps').value = original.rps;
    $('size-mib').value = original.size;
    $('bandwidth').value = original.bandwidth;
    down = original.down;
    present(original.pair, original.action, original.hotId, original.required);
  } else {
    saved = {
      pair: result, action: $('change').textContent, selected, filter: $('filter').value,
      size: $('size-mib').value, bandwidth: $('bandwidth').value,
      down, required: Number($('required').value),
      rf: $('rf').value, mode: $('mode').value, rps: $('rps').value, hotId: $('hot-key').value,
    };
    down = new Set();
    selected = 'key-25';
    $('filter').value = 'all';
    present(Ring.workedExample(), 'เพิ่ม D ที่ 40');
  }
};

function describe(point) {
  const label = point.node + ' ที่ ' + coordinate(point.at);
  if (point.exact) return 'ตรงกับ ' + label + ' พอดี จึงใช้โหนดนี้ทันที';
  if (point.wrap) return 'เลยโหนดสุดท้าย จึงวนกลับไป ' + label;
  return 'ตามเข็มนาฬิกาเจอ ' + label + ' ก่อน';
}

// Concentric tracks let the old endpoint remain visible after node removal.
function track(at, point, r, old) {
  const a = angle(at),
    b = angle(point.at);
  const color = old ? '#f6c780' : '#75ffe2';
  const dash = old ? 'stroke-dasharray="4 4"' : '';
  const arc = point.exact
    ? ''
    : `<path d="M${xy(a, r)} A${r} ${r} 0 ${b - a + (point.wrap ? 2 * Math.PI : 0) > Math.PI ? 1 : 0} 1 ${xy(b, r)}" stroke="${color}" stroke-width="3" ${dash} fill="none"/>`;
  return `<g data-owner="${point.node}" data-at="${point.at}">${arc}${dot(b, r, 6, '#102b30')}${dot(b, r, 4, color)}</g>`;
}

function renderPlacement(key) {
  const status = $('replica-status');
  const owners = $('owners');
  const steps = $('steps');
  owners.replaceChildren();
  steps.replaceChildren();
  $('walk').hidden = !key;
  status.classList.remove('shortfall');
  if (!key) {
    status.textContent = count ? 'ไม่มีคีย์ตรงกับตัวกรอง' : 'ไม่มีคีย์ในชุดนี้';
    $('walk-title').textContent = '';
    return;
  }
  const rf = Number($('rf').value);
  const plan = fixed.plans.get(key.id);
  status.textContent = `${key.id} · เลือกได้ ${plan.owners.length}/${rf} เครื่อง` +
    (plan.shortfall ? ` · ขาด ${plan.shortfall} สำเนา เพราะเครื่องจริงไม่พอ` : ' · ครบตาม RF');
  status.classList.toggle('shortfall', plan.shortfall > 0);
  plan.owners.forEach((node, i) => {
    const item = document.createElement('li');
    item.textContent = `${i ? 'Replica ' + i : 'Primary'} · ${node}`;
    owners.append(item);
  });
  $('walk-title').textContent = `เส้นทางตามเข็ม · ตรวจ ${plan.steps.length}/${result.ring.length} ตำแหน่ง` +
    ` · ข้ามซ้ำ ${plan.steps.length - plan.owners.length} ครั้ง`;
  for (const { node, at, skipped } of plan.steps) {
    const item = document.createElement('li');
    item.textContent = `${node} · ${coordinate(at)} · ${skipped ? 'ข้ามเครื่องซ้ำ' : 'เลือก'}`;
    item.classList.toggle('skipped', skipped);
    steps.append(item);
  }
}

const readLabels = {
  full: 'อ่านได้ครบทุกสำเนา',
  degraded: 'อ่านได้แต่สำเนาไม่ครบ',
  unavailable: 'อ่านไม่ได้',
};
let down = new Set();
let fixed, reads;

function prepareReads(required) {
  const rf = Number($('rf').value);
  fixed = Ring.assignments(result, rf);
  $('required').replaceChildren(...Array.from({ length: rf }, (_, i) => new Option(i + 1, i + 1)));
  $('required').value = String(Math.min(required, rf));
  down = new Set(current.nodes.filter(node => down.has(node)));
  $('machines').replaceChildren(...current.nodes.map(node => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.machine = node;
    button.onclick = () => {
      if (down.has(node)) down.delete(node);
      else down.add(node);
      refreshReads();
    };
    return button;
  }));
  updateReads();
}

function updateReads() {
  reads = Ring.availability(fixed, Number($('required').value), down);
  for (const button of $('machines').children) {
    const node = button.dataset.machine;
    button.setAttribute('aria-pressed', String(!down.has(node)));
    button.textContent = node + (down.has(node) ? ' · ปิด' : ' · เปิด');
  }
  for (const status of Object.keys(readLabels)) $(status).textContent = reads.counts[status];
  $('read-total').textContent = count
    ? `อ่านได้ ${count - reads.counts.unavailable}/${count} คีย์ · RF ${fixed.rf} · R ${$('required').value}`
    : 'ไม่มีคีย์ในชุดนี้';
}

function selectedRead() {
  const info = reads.keys.get(selected);
  $('read-key').textContent = info
    ? `${selected} · ${readLabels[info.status]} · ตอบ ${info.responding.length}/${fixed.rf} เครื่อง (${info.responding.join(', ') || 'ไม่มีเครื่องตอบ'})`
    : count ? 'ไม่มีคีย์ตรงกับตัวกรอง' : '';
}

function refreshReads() {
  updateReads();
  if (Object.hasOwn(readLabels, $('filter').value)) table();
  else selectedRead();
}

$('required').onchange = refreshReads;
$('rf').onchange = () => {
  prepareReads(Number($('required').value));
  table();
};



function selectKey(id) {
  selected = id;
  const key = visible.find((k) => k.id === id);
  const scroll = document.querySelector('.scroll');
  for (const row of $('keys').querySelectorAll('tr[data-id]')) {
    const on = row.dataset.id === id;
    const button = row.querySelector('button');
    button.setAttribute('aria-pressed', String(on));
    button.tabIndex = on ? 0 : -1;
    row.classList.toggle('selected', on);
    if (on) {
      const bounds = row.getBoundingClientRect(),
        box = scroll.getBoundingClientRect();
      if (
        bounds.top < box.top + scroll.querySelector('thead').offsetHeight ||
        bounds.bottom > box.bottom
      )
        scroll.scrollTop += bounds.top - box.top - box.height / 2;
    }
  }
  for (const el of $('ring').querySelectorAll('.key-dot')) {
    const on = el.dataset.id === id;
    el.setAttribute('aria-checked', String(on));
    el.setAttribute('tabindex', on ? '0' : '-1');
  }
  renderPlacement(key);
  selectedRead();
  $('jump').hidden = !key;
  if (!key) {
    $('overlay').innerHTML = '';
    $('trace').textContent = $('summary').textContent = count
      ? 'ไม่มีคีย์ตรงกับตัวกรอง'
      : 'ไม่มีคีย์ในชุดนี้';
    return;
  }
  const prev = Ring.route(result.old, key.at),
    next = Ring.route(result.ring, key.at);
  const a = angle(key.at),
    r = 111 + (result.keys.indexOf(key) % 7) * 6.4;
  const ownerText = prev.node + ' → ' + next.node;
  const distance = (point) => (point.at - key.at + result.size) % result.size;
  let reason;
  if (prev.node === next.node) {
    reason =
      prev.at === next.at
        ? `อยู่ที่เดิม เพราะ ${next.node} ยังเป็นโหนดแรกที่รับคีย์นี้`
        : `อยู่ที่เดิม แม้ตำแหน่งเปลี่ยน แต่ทั้งสองจุดเป็นของ ${next.node}`;
  } else if (distance(next) < distance(prev)) {
    reason = `ย้ายจาก ${prev.node} ไป ${next.node} เพราะพบ ${next.node} ก่อนถึงตำแหน่งเดิมของ ${prev.node}`;
  } else {
    reason = `ย้ายจาก ${prev.node} ไป ${next.node} เพราะตำแหน่งเดิมของ ${prev.node} ถูกนำออกจากวงแหวน`;
  }
  $('overlay').innerHTML = `
  <path d="M${xy(a, 99)} L${xy(a, 174)}" stroke="white" stroke-width="1.5"/>
  ${track(key.at, prev, 104, true)}${track(key.at, next, 155, false)}
  <circle cx="${xy(a, r)[0]}" cy="${xy(a, r)[1]}" r="7" stroke="white" stroke-width="2.5" fill="#102b30"/>
  ${dot(a, r, 3, key.from === key.to ? '#b1c7cb' : '#ffac54')}
  <g text-anchor="middle" fill="#c1d7d8">
    <text y="-44" font-size="16">${key.id}</text>
    <text y="-18" font-family="monospace" font-size="15">#${coordinate(key.at)}</text>
    <text y="23" font-weight="700" font-size="32"><tspan fill="#f6c780">${prev.node}</tspan> → <tspan fill="#75ffe2">${next.node}</tspan></text>
    <text y="52" font-size="15">${key.from === key.to ? 'อยู่ที่เดิม' : 'ย้ายโหนด'}</text>
  </g>`;
  $('trace').innerHTML = `<strong>${key.id} · ${coordinate(key.at)} · ${ownerText}</strong>
 <div><b>ก่อน</b> ${describe(prev)}</div><div><b>หลัง</b> ${describe(next)}</div><div>${reason}</div>`;
  $('summary').textContent = key.id + ' · ' + reason;
}

function focusSelected(area) {
  const target = area === $('ring') ? '[aria-checked="true"]' : '[aria-pressed="true"]';
  area.querySelector(target)?.focus({ preventScroll: true });
}
for (const area of [$('keys'), $('ring')]) {
  area.onclick = (e) => {
    const target = e.target.closest('[data-id]');
    if (!target || target.getAttribute('aria-hidden') === 'true') return;
    selectKey(target.dataset.id);
    focusSelected(area);
  };
  area.onkeydown = (e) => {
    if (!visible.length || !e.target.closest('[data-id]')) return;
    const i = visible.findIndex((k) => k.id === selected);
    const positions = {
      ArrowLeft: i - 1,
      ArrowUp: i - 1,
      ArrowRight: i + 1,
      ArrowDown: i + 1,
      Home: 0,
      End: visible.length - 1,
      Enter: i,
      ' ': i,
    };
    if (!Object.hasOwn(positions, e.key)) return;
    e.preventDefault();
    selectKey(visible[(positions[e.key] + visible.length) % visible.length].id);
    focusSelected(area);
  };
}
$('jump').onclick = (e) => {
  e.preventDefault();
  $('ring').scrollIntoView({ block: 'center' });
  focusSelected($('ring'));
};
reset();
