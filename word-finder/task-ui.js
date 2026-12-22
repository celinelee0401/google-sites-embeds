// The "task of the day" tab. The teacher opens it per class; drafts are saved on the server.
let task = 'none';
let draft = {};
let saveTimer = null;
let dirty = false;

function showTab(name) {
  $('task').hidden = name !== 'task';
  $('words').hidden = name !== 'words';
  $('tabTask').setAttribute('aria-pressed', String(name === 'task'));
  $('tabWords').setAttribute('aria-pressed', String(name === 'words'));
}
$('tabTask').onclick = () => showTab('task');
$('tabWords').onclick = () => showTab('words');

function note(text) { const n = $('saveState'); if (n) n.textContent = text; }
async function saveDraft() {
  clearTimeout(saveTimer);
  if (!dirty || !me || task === 'none') return;
  dirty = false;
  const token = me.token;
  try {
    await rpc('student_save_draft', { p_token: token, p_task: task, p_data: draft });
    note('已儲存');
  } catch (e) {
    if (e.detail?.code === '22023') { note('老師已經關閉這個任務。'); return; }
    dirty = true;
    note('還沒存到，等一下會再試。');
  }
}
function changed() {
  dirty = true;
  note('儲存中…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 1200);
}
window.closeTask = () => {
  saveDraft();
  task = 'none'; draft = {}; dirty = false;
  $('tabs').hidden = true;
  $('task').replaceChildren();
  showTab('words');
};
window.checkTask = async () => {
  if (!me) return;
  await saveDraft();
  const token = me.token;
  let now;
  try { now = await rpc('student_task', { p_token: token }); } catch { return; }
  if (!me || me.token !== token || now.task === task) return;
  if (!RENDER[now.task]) { if (task !== 'none') closeTask(); return; }
  task = now.task;
  draft = now.draft || {};
  $('tabTask').textContent = TASKS[task].title;
  $('tabs').hidden = false;
  $('task').replaceChildren();
  RENDER[task]($('task'));
  showTab('task');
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
    if (old) pick(old);
  },
};
if (me) checkTask();
