const $ = (id) => document.getElementById(id);
const POS = { n: '名詞', v: '動詞', a: '形容詞', d: '副詞', p: '介系詞', c: '連接詞', t: '時間', x: '片語' };
const WHY = {
  subject: '這裡面有主詞和動詞，是一個句子。',
  clause: '這是一個句子的一部分，請把詞拆開查。',
  long: '這個太長了，最多 8 個字。',
  punct: '不要加標點符號，一次查一個詞。',
};
let me = null;
let finder = null;
let ready = null;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
const store = {
  get(k, d) { try { return JSON.parse(sessionStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// ---- dictionary ----
async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return r.json();
}
function loadWords() {
  ready = Promise.all([getJson('curated.json?v=4'), getJson('dict.json?v=4')])
    .then(([c, d]) => { finder = WordFinder.create(c, d); });
  ready.catch(() => {});
}

// ---- lookup log: kept on the iPad until the server has it ----
let sending = false;
async function flush() {
  if (sending) return;
  sending = true;
  try {
    let queue = store.get('queue', []);
    while (queue.length) {
      try { await rpc('log_student_lookup', queue[0]); }
      catch (e) {
        if (!e.status || e.status >= 500 || e.status === 429) break;
        if (e.detail?.code === '28000' && me?.token === queue[0].p_token) signOut('登入時間到了，請再登入一次。');
      }
      queue = store.get('queue', []).slice(1);
      store.set('queue', queue);
    }
  } finally { sending = false; }
}
function record(r) {
  const shown = r.cards ? r.cards.map((c) => (r.status === 'parts' ? c.zh + '=' : '') + c.en).join(' / ') : '';
  const text = { rude: '[不雅]', found: shown, parts: '[拆詞] ' + shown, none: '[查不到]', blocked: '[擋下]' }[r.status];
  store.set('queue', [...store.get('queue', []), {
    p_token: me.token, p_query: r.q.slice(0, 20), p_result: text.slice(0, 200),
    p_found: r.status === 'found' || r.status === 'parts',
  }]);
  flush();
}

// ---- views ----
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text.replace(/（.*?）/g, '').split(';')[0].replace('+ V-ing', '').replace('+ V', ''));
  u.lang = 'en-US'; u.rate = 0.85;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function wordCard(c) {
  const box = el('article', 'card');
  const top = el('div', 'cardTop');
  top.append(el('span', 'zh', c.zh));
  if (POS[c.pos] && c.src === 'curated') top.append(el('span', 'pos', POS[c.pos]));
  const say = el('button', 'quiet', '🔊 聽發音');
  say.type = 'button'; say.onclick = () => speak(c.en);
  top.append(say);
  box.append(top, el('p', 'en', c.en));
  if (c.tip) box.append(el('p', 'tip', c.tip));
  if (c.ex) box.append(el('p', 'ex', c.ex));
  if (c.src === 'dict' && c.en.includes(';')) box.append(el('p', 'tip', '有好幾個意思，選最適合你句子的。'));
  return box;
}
function chips(words) {
  const row = el('div', 'chips');
  words.forEach((w) => {
    const b = el('button', 'chip', w);
    b.type = 'button'; b.onclick = () => { $('q').value = w; search(w); };
    row.append(b);
  });
  return row;
}
function render(r) {
  const out = $('out');
  out.replaceChildren();
  if (r.status === 'notzh') { out.append(el('p', 'message', '請輸入中文，不要混英文或數字。')); return; }
  if (r.status === 'rude') {
    const box = el('div', 'stop');
    box.append(el('h2', '', '這個詞不能在課堂上查'), el('p', '', '這次查詢已經記在你的座號，老師看得到。'));
    out.append(box);
    return;
  }
  if (r.status === 'blocked') {
    const box = el('div', 'stop');
    box.append(el('h2', '', '不能查整個句子'), el('p', '', WHY[r.reason]));
    if (r.hints.length) box.append(el('p', '', '你可以改查：'), chips(r.hints));
    out.append(box);
    return;
  }
  if (r.status === 'none') out.append(el('p', 'message', '查不到這個詞。換一個簡單的說法，或舉手問老師。'));
  if (r.status === 'parts') out.append(el('p', 'message', '沒有整個片語，先看每個詞，再自己組合：'));
  r.cards.forEach((c) => out.append(wordCard(c)));
  if (r.related.length) out.append(el('p', 'also', '也可以查：'), chips(r.related.map((c) => c.zh)));
}
function drawHistory() {
  const list = store.get('history', []);
  $('historyBox').hidden = !list.length;
  $('history').replaceChildren(...list.map((h) => {
    const li = el('li');
    li.append(el('span', '', h.zh), el('b', '', h.en));
    return li;
  }));
}
async function search(raw) {
  checkTime();
  if (!me || !raw.trim()) return;
  if (!finder) {
    $('out').replaceChildren(el('p', 'message', '字典載入中，請等一下…'));
    try { await ready; } catch {
      $('out').replaceChildren(el('p', 'message', '字典沒有載入成功，請檢查網路後再按一次查詢。'));
      loadWords();
      return;
    }
  }
  const r = finder.lookup(raw);
  render(r);
  if (r.status === 'notzh') return;
  record(r);
  if (r.status === 'found' || r.status === 'parts') {
    const list = store.get('history', []);
    r.cards.forEach((c) => {
      const i = list.findIndex((h) => h.zh === c.zh);
      if (i >= 0) list.splice(i, 1);
      list.unshift({ zh: c.zh, en: c.en });
    });
    store.set('history', list.slice(0, 30));
    drawHistory();
  }
}
function signOut(msg) {
  if (window.closeTask) closeTask();
  store.set('me', null); store.set('history', []);
  $('out').replaceChildren();
  $('q').value = ''; $('seat').value = ''; $('pin').value = '';
  $('loginError').textContent = msg || '';
  show();
}
function checkTime() { if (me && Date.now() > me.until) signOut('登入時間到了，請再登入一次。'); }
function show() {
  me = store.get('me', null);
  if (me && (!me.token || Date.now() > me.until)) { store.set('me', null); store.set('history', []); me = null; }
  $('login').hidden = !!me;
  $('app').hidden = !me;
  if (me) { $('who').textContent = `${me.cls} 班 ${me.seat} 號`; drawHistory(); flush(); if (window.checkTask) checkTask(); }
}

CONFIG.classes.forEach((c) => {
  const l = el('label', 'pick');
  const i = el('input'); i.type = 'radio'; i.name = 'cls'; i.value = c;
  l.append(i, el('span', '', c));
  $('classes').append(l);
});
const LOGIN_ERROR = {
  401: '座號或 PIN 碼不對，請再試一次。還沒設定過 PIN 碼，請告訴老師。',
  429: '試太多次了，請等 15 分鐘，或請老師協助。',
};
$('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  const cls = document.querySelector('input[name=cls]:checked')?.value;
  const seat = Number($('seat').value.normalize('NFKC'));
  if (!cls) { $('loginError').textContent = '請選班級。'; return; }
  if (!Number.isInteger(seat) || seat < 1 || seat > 60) { $('loginError').textContent = '請填座號，例如 5。'; return; }
  const pin = $('pin').value.normalize('NFKC').trim();
  if (!/^[0-9]{6}$/.test(pin)) { $('loginError').textContent = '請填 6 個數字的 PIN 碼。'; return; }
  $('loginError').textContent = '';
  $('enter').disabled = true; $('enter').textContent = '登入中…';
  try {
    const res = await fetch(CONFIG.login, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ classCode: cls, seatNumber: seat, pin }),
    });
    if (!res.ok) { $('loginError').textContent = LOGIN_ERROR[res.status] || '現在連不上登入服務，請過一下再試。'; return; }
    const { token, minutes } = await res.json();
    store.set('me', { cls, seat, token, until: Date.now() + minutes * 60000 }); store.set('history', []);
    show();
  } catch {
    $('loginError').textContent = '現在連不上網路，請過一下再試。';
  } finally {
    $('pin').value = '';
    $('enter').disabled = false; $('enter').textContent = '開始查詞';
  }
};
$('switch').onclick = () => signOut();
$('searchForm').onsubmit = (e) => { e.preventDefault(); search($('q').value); };
$('q').addEventListener('focus', () => $('q').select());
window.addEventListener('online', flush);
setInterval(() => { checkTime(); flush(); }, 15000);
loadWords();
show();
