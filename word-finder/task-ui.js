// Class tasks. The teacher opens them per class; each open task gets a tab, and drafts are saved on the server.
let task = 'none'; // the task on the screen last
let draft = {}; // its draft: always drafts[task]
let drafts = {};
let open = [];
let closed = false; // the teacher closed the whole tool for this class
let saveTimer = null;
const dirty = new Set();

function showTab(name) {
  $('words').hidden = closed || name !== 'words';
  $('task').hidden = name === 'words';
  $('tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.task || 'words') === name)));
  if (name === 'words' || name === task) return;
  saveDraft();
  task = name;
  draft = drafts[name] = drafts[name] || {};
  $('task').replaceChildren(el('p', 'about', TASKS[name].about));
  RENDER[name]($('task'));
}
$('tabWords').onclick = () => showTab('words');

function note(text) { const n = $('saveState'); if (n) n.textContent = text; }
async function saveDraft() {
  clearTimeout(saveTimer);
  if (!me) return;
  const token = me.token;
  await Promise.all([...dirty].map(async (name) => {
    dirty.delete(name);
    const say = (text) => { if (name === task) note(text); };
    try {
      await rpc('student_save_draft', { p_token: token, p_task: name, p_data: drafts[name] });
      say('已儲存');
    } catch (e) {
      if (e.detail?.code === '22023') { say('老師已經關閉這個功能。'); return; }
      if (me?.token === token) dirty.add(name);
      say('還沒存到，等一下會再試。');
    }
  }));
}
function changed() {
  dirty.add(task);
  note('儲存中…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 1200);
}
function setClosed(on) {
  closed = on;
  $('closed').hidden = !on;
  $('words').hidden = on || !$('task').hidden;
}
function drawTabs() {
  $('tabs').querySelectorAll('[data-task]').forEach((b) => b.remove());
  open.forEach((name) => {
    const b = el('button', '', TASKS[name].title);
    b.type = 'button'; b.dataset.task = name; b.onclick = () => showTab(name);
    $('tabWords').before(b);
  });
  $('tabs').hidden = !open.length;
}
window.closeTask = () => {
  saveDraft();
  setEnglish(false);
  task = 'none'; draft = {}; drafts = {}; open = []; dirty.clear();
  drawTabs();
  $('task').replaceChildren();
  setClosed(false);
  showTab('words');
};
let asked = null; // the sign-in whose tasks are on the screen
window.checkTask = async () => {
  if (!me) return;
  await saveDraft();
  if (!me) return;
  const token = me.token;
  let now;
  try { now = await rpc('student_tasks', { p_token: token }); } catch { return; }
  if (!me || me.token !== token) return;
  setEnglish(Boolean(now.english));
  const next = Object.keys(RENDER).filter((name) => now.open.includes(name));
  const first = asked !== token;
  asked = token;
  if (next.join() === open.join()) { setClosed(Boolean(now.paused)); return; }
  const current = $('task').hidden ? 'words' : task;
  open.filter((name) => !next.includes(name)).forEach((name) => { delete drafts[name]; dirty.delete(name); if (task === name) task = 'none'; });
  next.filter((name) => !open.includes(name)).forEach((name) => { drafts[name] = now.drafts[name] || {}; });
  open = next;
  drawTabs();
  // After sign-in the first task shows. Later on, a new tab appears without moving the student away from their work.
  showTab(first && open.length ? open[0] : current === 'words' || open.includes(current) ? current : 'words');
  setClosed(Boolean(now.paused));
};
setInterval(() => { if (me && !document.hidden) checkTask(); }, 20000);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveDraft(); });

// Puts a frame or a word where the cursor is. A word fills the next blank.
function insert(area, text, isFrame) {
  const v = area.value;
  const blank = v.indexOf('___');
  if (!isFrame && blank >= 0) area.value = v.slice(0, blank) + text + v.slice(blank + 3);
  else area.value = v + (v && !/\s$/.test(v) ? (isFrame && area.tagName === 'TEXTAREA' && task === 'affirmation' ? '\n' : ' ') : '') + text;
  area.dispatchEvent(new Event('input'));
}
function frameList(frames, area) {
  const box = el('div', 'frames');
  frames.forEach((f) => {
    const b = el('button', 'frame', f);
    b.type = 'button'; b.onclick = () => insert(area, f, true);
    box.append(b);
  });
  return box;
}
function wordList(words, area) {
  const box = el('div', 'chips');
  words.forEach(([en, zh]) => {
    const b = el('button', 'chip two');
    b.type = 'button'; b.onclick = () => insert(area, en, false);
    b.append(el('span', '', en), el('small', '', zh));
    box.append(b);
  });
  return box;
}

const RENDER = {
  affirmation(root) {
    const T = TASKS.affirmation;
    const area = el('textarea');
    area.id = 'affText'; area.rows = 5; area.maxLength = 600; area.spellcheck = false;
    area.value = draft.text || '';
    area.oninput = () => { draft.text = area.value; changed(); };
    const help = el('div');
    const moods = el('div', 'chips');
    const pick = (m) => {
      draft.mood = m.zh;
      [...moods.children].forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === m.zh)));
      help.replaceChildren(
        el('h2', '', '2. 選一個句框'), frameList(m.frames, area),
        el('p', 'also', '把 ___ 換成你要的詞：'), wordList(m.words, area),
        el('p', 'tip', '例句：' + m.ex));
    };
    T.moods.forEach((m) => {
      const b = el('button', 'chip', m.zh);
      b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.onclick = () => { pick(m); changed(); };
      moods.append(b);
    });
    const label = el('label', 'field', '3. 寫下你今天要對自己說的話');
    label.htmlFor = 'affText';
    const say = el('button', 'quiet', '🔊 聽聽看');
    say.type = 'button'; say.onclick = () => speak(area.value.replace(/_+/g, ''));
    const row = el('div', 'saveRow');
    const state = el('span', 'tip'); state.id = 'saveState';
    row.append(say, state);
    const list = el('ul', 'checks');
    T.checks.forEach((c) => list.append(el('li', '', c)));
    root.append(el('h2', 'first', '1. 你今天的心情或情況是？'), moods, help, label, area, row, el('p', 'also', '寫完檢查：'), list,
      el('p', 'tip', '想用別的字？按上面的「查單字」。'));
    const old = T.moods.find((m) => m.zh === draft.mood);
    if (old) pick(old); else help.append(el('h2', '', '2. 選一個句框'), el('p', 'tip', '先選上面的心情，這裡就會出現句框。'));
  },

  poster(root) {
    const T = TASKS.poster;
    draft.ideas = draft.ideas || {};
    const steps = [['回想', stepRecall], ['想情節', stepIdeas], ['選類型', stepGenre], ['寫', stepWrite], ['檢查', stepCheck]];
    const nav = el('div', 'steps');
    const body = el('div');
    const state = el('p', 'tip'); state.id = 'saveState';
    const go = (i) => {
      draft.step = i;
      [...nav.children].forEach((b, n) => { if (n === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      body.replaceChildren();
      steps[i][1](body, T);
      if (i < steps.length - 1) {
        const next = el('button', 'primary next', '下一步：' + steps[i + 1][0]);
        next.type = 'button'; next.onclick = () => { go(i + 1); changed(); $('task').scrollIntoView(); };
        body.append(next);
      }
    };
    steps.forEach(([name], i) => {
      const b = el('button', '', `${i + 1} ${name}`);
      b.type = 'button'; b.onclick = () => { go(i); changed(); };
      nav.append(b);
    });
    root.append(el('p', 'question', T.question), nav, body, state);
    go(steps[draft.step] ? draft.step : 0);
  },
};

function stepRecall(body, T) {
  body.append(el('h2', '', '小說告訴我們的三件事'));
  T.clues.forEach((c) => {
    const box = el('div', 'clue');
    box.append(el('b', '', c.page), el('p', 'ex', c.en), el('p', 'tip', c.zh));
    body.append(box);
  });
  body.append(el('p', '', '所以，Fleance 逃走以後發生了什麼事，他最後才當上國王？這就是你們要寫的電影。'));
}
function stepIdeas(body, T) {
  body.append(el('h2', '', '先想故事，可以用中文寫'));
  T.ideas.forEach(([key, q]) => {
    const label = el('label', 'field', q);
    const area = el('textarea'); area.rows = 2; area.maxLength = 200;
    area.value = draft.ideas[key] || '';
    area.oninput = () => { draft.ideas[key] = area.value; changed(); };
    label.append(area); body.append(label);
  });
  askBox(body, 'idea', '卡住了，請 AI 問我一個問題', () => ({ genre: draft.genre || '', ideas: draft.ideas }), (a) => {
    const box = el('div', 'answer');
    if (a.praise) box.append(el('p', '', a.praise));
    if (a.question) box.append(el('p', 'askText', a.question));
    if (a.directions?.length) {
      box.append(el('p', 'also', '可以往這些方向想：'));
      const ul = el('ul', 'checks'); a.directions.forEach((d) => ul.append(el('li', '', d))); box.append(ul);
    }
    return box;
  });
}
function stepGenre(body, T) {
  body.append(el('h2', '', '你們的電影是哪一種？'));
  const row = el('div', 'chips'), words = el('div');
  const pick = (g) => {
    draft.genre = g.en;
    [...row.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === g.en)));
    const list = el('ul', 'wordTable');
    g.words.forEach(([en, zh]) => { const li = el('li'); li.append(el('b', '', en), el('span', '', zh)); list.append(li); });
    words.replaceChildren(el('h2', '', '這種電影常用的字'), list, el('p', 'also', '可以用的句框：'), el('p', 'ex', g.frame));
  };
  T.genres.forEach((g) => {
    const b = el('button', 'chip two'); b.type = 'button'; b.dataset.g = g.en;
    b.setAttribute('aria-pressed', 'false');
    b.append(el('span', '', g.en), el('small', '', g.zh));
    b.onclick = () => { pick(g); changed(); };
    row.append(b);
  });
  body.append(row, words);
  const old = T.genres.find((g) => g.en === draft.genre);
  if (old) pick(old);
}
const posterText = () => TASKS.poster.parts.filter(([k]) => k !== 'title').map(([k]) => (draft[k] || '').trim()).filter(Boolean).join('\n');
const wordCount = (s) => (s.match(/[A-Za-z][A-Za-z'’-]*/g) || []).length;
function stepWrite(body, T) {
  body.append(el('h2', '', '一次寫一格英文'), el('p', 'tip', T.goal + ' 點句框可以放進格子，再把 ___ 改成你的內容。'));
  const count = el('p', 'count');
  const recount = () => { count.textContent = `現在有 ${wordCount(posterText())} 個字`; };
  const g = T.genres.find((x) => x.en === draft.genre);
  T.parts.forEach(([key, en, zh, hint, frames, rows]) => {
    const box = el('section', 'part');
    const area = el(rows === 1 ? 'input' : 'textarea');
    if (rows === 1) area.type = 'text'; else area.rows = rows;
    area.id = 'p_' + key; area.maxLength = rows === 1 ? 80 : 600; area.spellcheck = false;
    area.value = draft[key] || '';
    area.oninput = () => { draft[key] = area.value; recount(); changed(); };
    const label = el('label', 'field', `${en} ${zh}`); label.htmlFor = area.id;
    box.append(label, el('p', 'tip', hint), frameList(key === 'plot' && g ? [...frames, g.frame] : frames, area), area);
    body.append(box);
  });
  recount(); body.append(count);
}
function stepCheck(body, T) {
  const text = posterText();
  body.append(el('h2', '', draft.title || '（還沒有片名）'), el('div', 'pre script', text || '還沒有內容，請先回到步驟 4。'));
  const n = wordCount(text);
  const list = el('ul', 'checks');
  const todo = T.parts.filter(([k]) => !(draft[k] || '').trim()).map(([, en, zh]) => `${en} ${zh}`);
  if (!draft.genre) todo.push('Genre 類型');
  list.append(el('li', '', todo.length ? '還沒寫：' + todo.join('、') : '每一格都寫了。'), el('li', '', `現在有 ${n} 個字。${T.goal}`));
  if (/[\u4e00-\u9fff]/.test(text + (draft.title || ''))) list.append(el('li', 'bad', '還有中文字。按上面的「查單字」，換成英文。'));
  if (/___/.test(text + (draft.title || ''))) list.append(el('li', 'bad', '還有 ___ 沒有填。'));
  body.append(el('p', 'also', '自己先檢查：'), list);
  if (text) {
    const copy = el('button', 'quiet', '複製全文'); copy.type = 'button';
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText([draft.title, draft.genre && `Genre: ${draft.genre}`, text].filter(Boolean).join('\n')); copy.textContent = '已複製，可以貼到 Google 文件'; }
      catch { copy.textContent = '不能自動複製，請長按文字來複製'; }
    };
    body.append(copy);
  }
  askBox(body, 'check', '請 AI 看看我的英文稿', () => ({ genre: draft.genre || '', ...Object.fromEntries(T.parts.map(([k]) => [k, draft[k] || ''])) }), (a) => {
    const box = el('div', 'answer');
    a.good.forEach((g) => box.append(el('h3', '', '寫得好'), el('p', 'ex', g.quote), el('p', '', g.why)));
    a.fixes.forEach((f, i) => {
      const b = T.bank[f.code];
      box.append(el('h3', '', `可以改 ${i + 1}：${b.name}`));
      if (f.quote) box.append(el('p', 'ex', f.quote));
      if (f.note) box.append(el('p', '', f.note));
      box.append(el('p', 'tip', b.why), el('p', 'sample', '✗ ' + b.bad), el('p', 'sample', '✓ ' + b.good));
    });
    if (!a.fixes.length && a.good.length) box.append(el('p', '', '這次沒有一定要改的地方。'));
    if (a.think) box.append(el('h3', '', '再想一想'), el('p', '', a.think));
    return box;
  });
}

// The AI button. It is hidden until the teacher's AI key is set up.
let aiReady = null;
const HELP_ERROR = {
  not_ready: 'AI 小幫手還沒準備好，先用上面的句框。', limit: '今天的次數用完了。請問同組同學或老師。',
  closed: '老師已經關閉這個功能。', sign_in: '登入時間到了，請按「換人」再登入一次。', too_short: '英文太少了，先寫 2–3 句再請 AI 看。',
};
const lastAnswer = {};
function askBox(body, kind, label, input, view) {
  const wrap = el('div', 'ask'); wrap.hidden = true;
  const btn = el('button', 'primary', label); btn.type = 'button';
  const msg = el('p', 'tip', 'AI 只會提問和提醒，不會幫你寫英文。老師看得到內容。'), out = el('div'); out.setAttribute('aria-live', 'polite');
  wrap.append(btn, msg, out); body.append(wrap);
  const show = (a) => {
    if (a.flag === 'concern') out.replaceChildren(el('div', 'answer', '謝謝你願意寫出來。這件事很重要，請現在就找老師或你信任的大人聊一聊，也可以打 1925 安心專線或 113 保護專線，24 小時都有人接。'));
    else if (a.flag === 'off_topic') out.replaceChildren(el('div', 'answer', '這好像和 Fleance 的故事沒有關係。改一下內容，再試一次。'));
    else out.replaceChildren(view(a));
  };
  if (lastAnswer[kind]?.who === me.token) show(lastAnswer[kind].a);
  const ready = () => { wrap.hidden = !aiReady; };
  if (aiReady) ready();
  else fetch(CONFIG.helper).then((r) => r.json()).then((r) => { aiReady = r.ready; ready(); }).catch(() => {});
  btn.onclick = async () => {
    btn.disabled = true; msg.textContent = 'AI 正在看，大約 10 秒…';
    const token = me.token;
    saveDraft();
    try {
      const res = await fetch(CONFIG.helper, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, kind, data: input() }) });
      const r = await res.json();
      if (!me || me.token !== token) return;
      if (!res.ok) { msg.textContent = HELP_ERROR[r.error] || 'AI 現在很忙，請過一下再試。這次不算次數。'; return; }
      lastAnswer[kind] = { who: token, a: r.answer };
      show(r.answer);
      msg.textContent = `今天還可以用 ${r.left} 次。`;
    } catch { msg.textContent = '現在連不上網路，請過一下再試。'; } finally { btn.disabled = false; }
  };
}
if (me) checkTask();
