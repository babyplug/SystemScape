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
let current, result, seed, count;
const percent = (n) => (count ? (100 * n) / count : 0).toFixed(1) + '%';
const angle = (at) => (at / 4294967296) * 2 * Math.PI;
const xy = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
const dot = (a, r, size, fill) => {
  const [x, y] = xy(a, r);
  return `<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}"/>`;
};

function draw() {
  const { ring, keys, moved } = result;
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
      parts.push(
        dot(
          angle(k.at),
          111 + (i % 7) * 6.4,
          count > 350 ? 2 : 3.2,
          movedOnly ? '#ffac54' : '#b1c7cb',
        ),
      );
    });
  }
  $('ring').innerHTML =
    parts.join('') +
    labels.join('') +
    `
    <g text-anchor="middle" fill="#c1d7d8">
      <text y="-34" font-size="14">คีย์ที่ย้ายโหนด</text>
      <text y="13" font-size="41" font-weight="700" fill="#fff">${percent(moved)}</text>
      <text y="43" font-size="15">${moved} จาก ${count} คีย์</text>
    </g>`;
}

function table() {
  const filter = $('filter').value;
  const keys = result.keys.filter(
    (k) => filter === 'all' || (filter === 'moved') === (k.from !== k.to),
  );
  $('total').textContent = '(' + keys.length + ')';
  $('keys').innerHTML =
    keys
      .map(
        (k) =>
          `<tr><td>${k.id}</td><td>${k.at.toString(16).padStart(8, '0')}</td><td class="${k.from !== k.to ? 'changed' : ''}">${k.from} → ${k.to}</td><td>${k.modFrom} → ${k.modTo}</td></tr>`,
      )
      .join('') || '<tr><td colspan="4">ไม่มีคีย์ในกลุ่มนี้</td></tr>';
  document.querySelector('.scroll').scrollTop = 0;
}

function transition(before, after, action) {
  current = after;
  result = Ring.compare(before, after, seed, count);
  const { moved, stayed, modulo, distribution } = result;
  $('change').textContent = action;
  $('order').textContent =
    `Seed ${seed} · ลำดับโหนด ${before.nodes.join('')} → ${after.nodes.join('')}`;
  $('moved').textContent = moved;
  $('stayed').textContent = stayed;
  $('add').disabled = after.nodes.length === 8;
  const bar = (n, color) =>
    `<div class="bar"><div style="width:${percent(n)};background:${color}"></div></div>`;
  $('nodes').innerHTML = [...distribution]
    .map(
      ([node, d]) => `
    <div class="row"><span class="node"><i style="background:${colors[node]}"></i>${node}</span>
    ${bar(d.after, colors[node])}<span class="num">${d.before} → ${d.after}</span>
    ${after.nodes.includes(node) ? `<button type="button" data-node="${node}" aria-label="ลบโหนด ${node}" ${after.nodes.length === 1 ? 'disabled' : ''}>×</button>` : '<small>ลบแล้ว</small>'}</div>`,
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
  $('inputs').reset();
  $('filter').value = 'all';
  seed = 480;
  count = 120;
  transition(
    { nodes: [...'ABC'], copies: 1 },
    { nodes: [...'ABCD'], copies: 1 },
    'เพิ่ม D · 3 → 4 โหนด',
  );
}
$('reset').onclick = reset;
$('inputs').onsubmit = (e) => {
  e.preventDefault();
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
reset();
