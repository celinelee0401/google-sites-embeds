// PIN sign-in for a quiz link. Uses the same sign-in service as the word finder.
const Student = (() => {
  const KEY = 'sentence-student';
  const by = (id) => document.getElementById(id);
  const quiz = QUIZZES[(location.hash.match(/q=([\w-]+)/) || [])[1]] ? location.hash.match(/q=([\w-]+)/)[1] : '';
  const self = { quiz, me: null, start, home, out };
  const WRONG = { 401: '座號或 PIN 碼不對，請再試一次。還沒設定過 PIN 碼，請告訴老師。', 429: '試太多次了，請等 15 分鐘，或請老師協助。' };

  function keep(me) { self.me = me; try { me ? sessionStorage.setItem(KEY, JSON.stringify(me)) : sessionStorage.removeItem(KEY); } catch {} }
  function start() {
    let me = null; try { me = JSON.parse(sessionStorage.getItem(KEY)); } catch {}
    by('classes').append(...QUIZZES[quiz].classes.map((c) => {
      const l = document.createElement('label'), i = document.createElement('input');
      Object.assign(i, { type: 'radio', name: 'cls', value: c, checked: new URLSearchParams(location.search).get('class') === c });
      l.className = 'pick'; l.append(i, c); return l;
    }));
    if (me && Date.now() < me.until) { keep(me); home(); } else out('');
  }
  function out(text) { keep(null); fixing = null; shootText(); by('who').hidden = true; by('seat').value = by('pin').value = ''; show('login'); say(text, true); }
  async function home() {
    by('who').hidden = false; by('who').firstElementChild.textContent = `${self.me.cls} 班 ${self.me.seat} 號`;
    say('讀取中…');
    let now;
    try { now = await rpc('student_sentences', { p_token: self.me.token, p_quiz: quiz }); }
    catch (e) { if (e.detail?.code === '28000') out('登入時間到了，請再登入一次。'); else { show('closed'); say('沒有連上網路，請再按一次。', true); } return; }
    const { stage, last } = now; fixing = null; shootText(); say('');
    if (stage === 'fix' && last) { show('marks'); Grade.restore(last); }
    else if (stage === 'exam' && last) { Grade.exam(last.score); show('scored'); }
    else if (stage === 'exam') show('shoot');
    else { by('closedSay').textContent = stage === 'fix' ? '現在是訂正時間，但是沒有你的考卷。請告訴老師。' : '老師現在沒有開放這份測驗。'; show('closed'); }
    scrollTo(0, 0);
  }
  by('retry').onclick = home;
  by('switch').onclick = () => out('');
  by('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const cls = document.querySelector('input[name=cls]:checked')?.value, seat = Number(by('seat').value.normalize('NFKC')), pin = by('pin').value.normalize('NFKC').trim();
    if (!cls) return say('請選班級。', true);
    if (!Number.isInteger(seat) || seat < 1 || seat > 60) return say('請填座號，例如 5。', true);
    if (!/^[0-9]{6}$/.test(pin)) return say('請填 6 個數字的 PIN 碼。', true);
    by('enter').disabled = true; say('登入中…');
    try {
      const res = await fetch(CONFIG.login, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ classCode: cls, seatNumber: seat, pin }) });
      if (!res.ok) { say(WRONG[res.status] || '現在連不上登入服務，請過一下再試。', true); return; }
      const { token, minutes } = await res.json();
      keep({ cls, seat, token, until: Date.now() + minutes * 60000 });
      await home();
    } catch { say('現在連不上網路，請過一下再試。', true); }
    finally { by('pin').value = ''; by('enter').disabled = false; }
  };
  return self;
})();
