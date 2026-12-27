'use strict';

(() => {
  const el = key => document.getElementById('rc-' + key);
  const seed = el('seed'), size = el('size'), remove = el('remove'), dest = el('dest');
  const name = point => point.node + point.i;
  let state;

  function draw() {
    const svg = el('ring');
    svg.replaceChildren();
    function shape(tag, attributes, text = '') {
      const item = document.createElementNS(svg.namespaceURI, tag);
      for (const [key, value] of Object.entries(attributes)) item.setAttribute(key, value);
      item.textContent = text;
      svg.append(item);
    }
    const points = state.before.map((point, index) => ({ label: name(point), index }));
    const start = Challenge.insertion(state.before, state.keys[state.index].at);
    points.splice(start, 0, { label: 'K', index: -1 });
    el('order').textContent = 'ตามเข็มจากศูนย์ · ' + points.map(p => p.label).join(' → ');
    const angle = 2 * Math.PI / points.length;
    const xy = i => [150 + 116 * Math.sin((i + 0.5) * angle), 150 - 116 * Math.cos((i + 0.5) * angle)];
    shape('circle', { cx: 150, cy: 150, r: 116, fill: 'none', stroke: '#c2d7ce', 'stroke-width': 4 });
    shape('text', { x: 150, y: 15 }, '0');
    shape('text', { x: 150, y: 141 }, '↻ ตามเข็ม');
    shape('text', { x: 150, y: 166 }, 'ถอด ' + state.config.remove);
    const steps = state.answer?.steps || [];
    for (let i = 0; i < steps.length; i++) {
      const [x, y] = xy(start + i), [u, v] = xy(start + i + 1);
      shape('path', { d: `M ${x} ${y} A 116 116 0 0 1 ${u} ${v}`, stroke: '#0b6857', 'stroke-width': 7, fill: 'none' });
    }
    points.forEach(({ label, index }, i) => {
      const [cx, cy] = xy(i);
      const step = steps.find(s => s.index === index);
      const fill = index < 0 ? '#353e8d' : step ? (step.skipped ? '#98401d' : '#095346') : '#edf4f1';
      shape('circle', { cx, cy, r: 22, fill });
      shape('text', { x: cx, y: cy + 5, fill: index < 0 || step ? 'white' : '#15393b' },
        step?.skipped ? '×' + label : step ? '✓' + label : label);
    });
  }

  function guessChanged() {
    dest.disabled = !el('move').checked;
    if (dest.disabled) dest.value = '';
    el('reveal').disabled = !!state.answer || !(el('move').checked || el('stay').checked);
  }

  function render() {
    const { answer, index, score, keys } = state;
    const finished = answer && index === keys.length - 1;
    el('progress').textContent = (finished ? 'จบรอบ' : `ข้อ ${index + 1}/${keys.length}`) + ` · คะแนน ${score}/${keys.length}`;
    el('question').textContent = `${keys[index].id} · ถอด ${state.config.remove} แล้วจะย้ายไหม?`;
    el('choices').disabled = !!answer;
    el('next').disabled = !answer || !!finished;
    const feedback = el('feedback');
    feedback.replaceChildren();
    if (!answer) {
      el('move').checked = el('stay').checked = false;
    } else {
      const verdict = answer.correct ? 'ถูกต้อง +1' : 'ยังไม่ถูก +0';
      const path = answer.steps.map(s => (s.wrap ? 'วนผ่านศูนย์ → ' : '') + (s.skipped ? 'ข้าม ' : 'ถึง ') + name(s));
      feedback.textContent = `${verdict} · ก่อนถอด ${answer.from} → หลังถอด ${answer.to} · K → ${path.join(' → ')}`;
    }
    guessChanged();
    draw();
  }

  function restart(config) {
    if (seed.valueAsNumber !== config.seed) seed.value = config.seed;
    size.value = config.size;
    const nodes = [...'ABCD'].slice(0, config.size);
    remove.replaceChildren(...nodes.map(node => new Option(node, node)));
    remove.value = nodes.includes(config.remove) ? config.remove : nodes.at(-1);
    dest.replaceChildren(new Option('ไม่ระบุ', ''), ...nodes.filter(node => node !== remove.value).map(node => new Option(node, node)));
    state = Challenge.start({ ...config, remove: remove.value });
    seed.setAttribute('aria-invalid', 'false');
    el('error').hidden = true;
    el('data').hidden = false;
    render();
  }

  function configure() {
    const invalid = !seed.validity.valid;
    seed.setAttribute('aria-invalid', String(invalid));
    el('error').hidden = !invalid;
    el('data').hidden = invalid;
    if (!invalid) restart({ seed: seed.valueAsNumber, size: Number(size.value), remove: remove.value });
  }
  seed.oninput = configure;
  size.onchange = remove.onchange = configure;
  el('choices').onchange = guessChanged;
  el('reveal').onclick = () => {
    state = Challenge.reveal(state, el('move').checked, dest.value);
    render();
    if (!el('next').disabled) el('next').focus();
    else el('replay').focus();
  };
  el('next').onclick = () => {
    state = Challenge.next(state);
    render();
    el('stay').focus();
  };
  el('replay').onclick = () => restart(Challenge.replay(state).config);
  el('new').onclick = () => restart(Challenge.replay(state, true).config);
  el('reset').onclick = () => restart(Challenge.initial);
  document.getElementById('reset').addEventListener('click', () => restart(Challenge.initial));
  restart(Challenge.initial);
})();
