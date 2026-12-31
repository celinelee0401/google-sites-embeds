// A 25-second demo of the corrections at home: hint, blue pen, photo, result. Used by the student page and by how.html.
const Demo = (() => {
  const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
  const STEPS = ['號碼對號碼：看 ① 的紅線，再看 ① 的提示。接著看 ②。', '每個號碼都想好了，用藍筆在右邊整句重寫。', '按「我改好了」，拍右邊，四個 ■ 都要拍到。', '看結果。還有錯，就看正解用紅筆寫。'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pen = (color) => { const n = el('i', 'pen'); n.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M2 58 9 42 46 5q4-4 8 0l1 1q4 4 0 8L18 51z" fill="${color}"/><path d="M2 58 9 42l9 9z" fill="#f3d9b1"/></svg>`; return n; };
  let run = 0, speed = 1;
  const wait = (ms, my) => new Promise((ok, stop) => setTimeout(() => (my === run ? ok() : stop(new Error('stopped'))), ms / speed));

  function build(box) {
    const half = (cls, title, lines) => el('div', `half ${cls}`, el('b', 'title', title), ...['tl', 'tr', 'bl', 'br'].map((c) => el('i', `sq ${c}`)),
      ...lines.map((t, i) => el('div', 'cell', el('b', '', String(i + 1)), el('p', 'ink', t), el('p', 'red', ''), el('span', 'tick', ''))));
    const card = el('div', 'hint', el('p', 'ink', 'I ', el('i', 'n n1', '1'), el('u', 'n1', 'has'), ' two ', el('i', 'n n2', '2'), el('u', 'n2', 'dog'), '.'),
      el('p', 'why n1', el('i', 'n', '1'), el('b', '', '動詞 V'), '注意主詞是誰。'), el('p', 'why n2', el('i', 'n', '2'), el('b', '', '名詞 N'), '想想有幾隻。'));
    const paper = el('div', 'paper', half('left', '考試', ['I has two dog.', 'She have a cat.']), half('right', '訂正', ['', '']), el('div', 'frame'), el('div', 'flash'));
    const right = el('div', 'right-answer', el('b', '', '正解　'), 'She has a cat.');
    const stage = el('div', 'demo-stage', paper, card, right);
    const say = el('p', 'demo-say'), dots = el('div', 'demo-dots', ...STEPS.map((t, i) => { const b = el('button', '', String(i + 1)); b.type = 'button'; b.setAttribute('aria-label', `第 ${i + 1} 步：${t}`); b.onclick = () => play(i); return b; }));
    const again = el('button', 'plain', '再看一次'), go = el('button', 'go', '開始訂正');
    again.type = go.type = 'button'; again.onclick = () => play(0);
    box.replaceChildren(el('div', 'demo-in', dots, say, stage, el('div', 'row', go, again)));
    const size = () => stage.style.setProperty('--u', `${stage.clientWidth / 100}px`);
    new ResizeObserver(size).observe(stage); size();
    const cells = [...paper.querySelectorAll('.right .cell')], ink = cells.map((c) => c.querySelector('.ink')), red = cells[1].querySelector('.red'), ticks = cells.map((c) => c.querySelector('.tick'));

    async function write(p, text, color, my) {
      if (calm) { p.textContent = text; return; }
      const tip = pen(color), word = document.createTextNode('');
      p.replaceChildren(word, tip);
      for (const ch of text) { word.data += ch; await wait(85, my); }
      await wait(250, my); tip.remove();
    }
    // Every step starts from what the paper looks like at that point, so a step can also be opened on its own.
    function state(i) {
      stage.className = `demo-stage s${i + 1}`;
      ink[0].textContent = i > 1 ? 'I have two dogs.' : ''; ink[1].textContent = i > 1 ? 'She haves a cat.' : '';
      red.textContent = ''; ticks.forEach((t) => { t.textContent = ''; t.className = 'tick'; });
      right.classList.remove('on'); card.className = 'hint';
      say.replaceChildren(...STEPS[i].split(/([①②])/).map((x) => (x === '①' ? el('i', 'n', '1') : x === '②' ? el('i', 'n', '2') : x)));
      [...dots.children].forEach((b, k) => { b.className = k === i ? 'now' : k < i ? 'past' : ''; });
    }
    const acts = [
      async (my) => { await wait(300, my); card.classList.add('on'); await wait(1300, my); card.classList.add('one'); await wait(2900, my); card.classList.add('two'); await wait(3300, my); },
      async (my) => { await wait(700, my); await write(ink[0], 'I have two dogs.', '#1f49b0', my); await wait(300, my); await write(ink[1], 'She haves a cat.', '#1f49b0', my); await wait(700, my); },
      async (my) => { await wait(2600, my); stage.classList.add('snap'); await wait(1200, my); },
      async (my) => {
        await wait(400, my); ticks[0].textContent = '✓'; ticks[0].className = 'tick yes'; await wait(1300, my);
        ticks[1].textContent = '✗'; ticks[1].className = 'tick no'; await wait(900, my); right.classList.add('on'); await wait(1300, my);
        await write(red, 'She has a cat.', '#c0281e', my); await wait(1200, my);
      },
    ];
    async function play(from) {
      const my = ++run;
      try { for (let i = from; i < acts.length; i++) { state(i); await acts[i](my); } } catch {}
    }
    return { play, go };
  }
  // Fills the box and starts. The button calls done and stops the demo.
  function open(box, { label = '開始訂正', done, fast = 1 } = {}) {
    speed = fast; box.hidden = false;
    const { play, go } = build(box);
    go.textContent = label; go.onclick = () => { run++; box.replaceChildren(); box.hidden = true; done?.(); };
    if (!done) go.remove(); // no button: the demo stays on the page
    play(0);
  }
  return { open };
})();
