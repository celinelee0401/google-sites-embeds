// English to Chinese lookup, with the same rule: words and phrases only, no whole sentences.
(function (root) {
  const set = (s) => new Set(s.split(' '));
  const SUBJECT = set('i he she we they');
  const CAN_BE_SUBJECT = set('you it this that these those there here who what everyone everybody someone somebody nobody everything something nothing');
  const HELPER = set("am is are was were do does did will would can could shall should may might must has have had isn't aren't wasn't weren't don't doesn't didn't won't wouldn't can't cannot couldn't shouldn't mustn't haven't hasn't hadn't");
  const SHORT = /^(i'm|i've|i'll|i'd|you're|you've|you'll|you'd|he's|he'll|he'd|she's|she'll|she'd|it's|it'll|we're|we've|we'll|we'd|they're|they've|they'll|they'd|that's|there's|here's|what's|who's|let's)$/;
  const PERSON = set('mom mother dad father brother sister grandma grandpa grandmother grandfather uncle aunt cousin friend friends teacher teachers student students classmate classmates boy boys girl girls man men woman women people child children kid kids dog dogs cat cats parents baby player star singer');
  const OWNER = set('my your his her our their the a an this that these those some many');
  const CLAUSE = set('because if when although though while but so since unless until before after');
  const LITTLE = set("a an the of to in on at for with by from and or be is am are was were not one's my your his her its our their it him them me us you someone something sb sth oneself myself yourself himself herself themselves ourselves");
  const RUDE = /^(fuck\w*|motherfuck\w*|shit\w{0,3}|bullshit|bitch\w*|bastard\w*|asshole\w*|arsehole\w*|ass|asses|dick|dicks|dickhead\w*|cock|cocks|pussy|pussies|cunt\w*|whore\w*|slut\w*|penis\w*|vagina\w*|porn\w*|boob\w*|tits|titties|nigg\w+|fag|fags|faggot\w*|sex|sexy|sexual\w*|masturbat\w*|orgasm\w*|blowjob\w*|handjob\w*|retard\w*|rape|raped|rapist\w*|horny|nude\w*|naked|dildo\w*|condom\w*|jerk off|wtf|stfu|milf|hentai|cum|semen|sperm|anus|anal|erection\w*|prostitute\w*)$/;
  const FORM = { p: '過去式', d: '過去分詞', i: '進行式（V-ing）', 3: '第三人稱單數', s: '複數', r: '比較級', t: '最高級' };

  function create(data, curated) {
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const words = data.words;
    const forms = data.forms;
    const keys = Object.keys(words);
    // Our own list the other way round. It adds phrases and example sentences.
    const own = new Map();
    curated.forEach((e) => {
      const k = e[2].toLowerCase().replace(/（.*?）/g, '').replace(/ \+ .*$/, '').replace(/^(a|an|the|be) (?=\S)/, '').trim();
      if (/^[a-z][a-z' -]*$/.test(k) && !own.has(k)) own.set(k, e);
    });

    function clean(raw) {
      return raw.normalize('NFKC').replace(/[‘’′`]/g, "'").replace(/[“”]/g, '"').toLowerCase().replace(/\s+/g, ' ')
        .replace(/^[\s"'(\[.]+|[\s"')\].]+$/g, '').trim();
    }
    const meanings = (s) => s.split('|').map((g) => { const [pos, zh] = g.split(/:(.*)/s); return { pos, zh: zh.split(',').join('、') }; });
    function plain(k) {
      const mine = own.get(k);
      if (has(words, k)) return { en: k, groups: meanings(words[k]), ex: mine ? mine[3] : '' };
      if (mine) return { en: k, groups: [{ pos: k.includes(' ') ? '' : mine[1], zh: mine[0].slice(0, 2).join('、') }], ex: mine[3] };
      return null;
    }
    function base(w) { return has(forms, w) ? forms[w].split('|') : null; }
    // One word or a phrase, also when a word is in another form: went, looked after, my → one's.
    function card(k) {
      const b = base(k);
      const hit = plain(k);
      if (b) {
        const root = plain(b[0]);
        if (!root) return hit;
        const both = /[s3]/.test(b[1]) && ['n', 'v'].every((p) => root.groups.some((g) => g.pos === p));
        const name = both ? '複數，或第三人稱單數' : b[1] === '3' && root.groups[0].pos === 'n' ? FORM.s : FORM[b[1]] || '變化形';
        return { ...root, en: k, note: `${k} 是 ${b[0]} 的${name}。`, groups: hit ? hit.groups : root.groups };
      }
      if (hit) return hit;
      const t = k.split(' ');
      if (t.length < 2) return null;
      const tries = [];
      if (/^(a|an|the|to)$/.test(t[0])) tries.push(t.slice(1));
      const first = base(t[0]);
      if (first) tries.push([first[0], ...t.slice(1)]);
      const last = base(t[t.length - 1]);
      if (last && last[1] === 's') tries.push([...t.slice(0, -1), last[0]]);
      const ones = t.map((w) => (/^(my|your|his|her|our|their)$/.test(w) ? "one's" : w));
      if (ones.includes("one's")) { tries.push(ones); if (first) tries.push([first[0], ...ones.slice(1)]); }
      for (const x of tries) {
        const key = x.join(' ');
        const c = plain(key) || (x.length === 1 ? card(key) : null);
        if (c) return { ...c, note: c.note || (key === k ? '' : `字典裡的寫法：${key}`) };
      }
      return null;
    }

    const main = (w) => (has(words, w) ? words[w][0] : has(forms, w) && has(words, forms[w].split('|')[0]) ? words[forms[w].split('|')[0]][0] : '');
    const verbForm = (w) => { const b = base(w); return Boolean(b) && 'pd3'.includes(b[1]) && main(b[0]) === 'v'; };
    function sentenceReason(q) {
      if (/[,.?!;:"]/.test(q)) return 'punct';
      const t = q.split(' ');
      if (t.length < 2) return '';
      if (has(words, q) || own.has(q)) return '';
      const last = t.length - 1;
      for (let i = 0; i < last; i++) {
        if (SHORT.test(t[i])) return 'subject';
        if (SUBJECT.has(t[i])) return 'subject';
        if (CAN_BE_SUBJECT.has(t[i]) && HELPER.has(t[i + 1])) return 'subject';
      }
      if ((t[0] === 'you' || t[0] === 'it') && t[1] !== 'and' && t[1] !== 'or') return 'subject';
      if (HELPER.has(t[0]) && (SUBJECT.has(t[1]) || t[1] === 'you' || t[1] === 'it' || (OWNER.has(t[1]) && t.length > 3 && t[0] !== 'do' && t[0] !== 'have'))) return 'subject';
      for (let i = 1; i < last; i++) {
        if (HELPER.has(t[i]) && !HELPER.has(t[i - 1]) && !/^(to|not|and|or|how|what|please|never|always)$/.test(t[i - 1])) return 'subject';
        const named = PERSON.has(t[i - 1]) || (OWNER.has(t[0]) && i > 1 && main(t[i - 1]) === 'n');
        if (named && verbForm(t[i])) return 'subject';
      }
      if (last > 0 && PERSON.has(t[last - 1]) && verbForm(t[last])) return 'subject';
      if (CLAUSE.has(t[0]) && t[1] !== 'of' && t.length > 3) return 'clause';
      return t.length > 6 ? 'long' : '';
    }

    // Longest known phrase first, then single words.
    function pieces(q) {
      const t = q.replace(/[^a-z' -]/g, ' ').trim().split(/\s+/);
      const out = [];
      for (let i = 0; i < t.length;) {
        let step = 1;
        let hit = null;
        for (let n = Math.min(4, t.length - i); n > 1 && !hit; n--) {
          if (n === t.length || SUBJECT.has(t[i]) || SHORT.test(t[i]) || t.slice(i, i + n).every((w) => LITTLE.has(w) || HELPER.has(w))) continue;
          hit = plain(t.slice(i, i + n).join(' '));
          if (hit) step = n;
        }
        if (!hit && !LITTLE.has(t[i]) && !HELPER.has(t[i]) && !SUBJECT.has(t[i]) && !SHORT.test(t[i])) hit = card(t[i]);
        if (hit && !out.some((c) => c.en === hit.en)) out.push(hit);
        i += step;
      }
      return out;
    }

    // One letter wrong, missing, extra or swapped. The word list has common words first.
    let rank = null;
    function similar(q) {
      if (q.length < 4 || q.includes(' ')) return [];
      if (!rank) { rank = new Map(); keys.forEach((k, i) => { if (!k.includes(' ')) rank.set(k, i); }); }
      const found = new Set();
      const add = (w) => { if (rank.has(w)) found.add(w); };
      for (let i = 0; i <= q.length; i++) {
        const a = q.slice(0, i), b = q.slice(i);
        if (b) add(a + b.slice(1));
        if (b.length > 1) add(a + b[1] + b[0] + b.slice(2));
        for (const c of 'abcdefghijklmnopqrstuvwxyz') { add(a + c + b); if (b) add(a + c + b.slice(1)); }
      }
      return [...found].filter((w) => !RUDE.test(w)).sort((x, y) => rank.get(x) - rank.get(y)).slice(0, 4);
    }

    function lookup(raw) {
      const q = clean(raw);
      if (!/[a-z]/.test(q) || /[^a-z0-9\s'",.?!;:()/&-]/.test(q)) return { status: 'notword', q };
      const t = q.replace(/[^a-z' ]/g, ' ').split(/\s+/);
      if (t.some((w) => RUDE.test(w)) || RUDE.test(t.join(''))) return { status: 'rude', q };
      const reason = sentenceReason(q);
      if (reason) return { status: 'blocked', q, reason, hints: pieces(q).slice(0, 4).map((c) => c.en) };
      const hit = card(q);
      if (hit) return { status: 'found', q, cards: [hit], related: [] };
      if (q.includes(' ')) {
        const parts = pieces(q);
        if (parts.length) return { status: 'parts', q, cards: parts, related: [] };
      }
      return { status: 'none', q, cards: [], related: similar(q) };
    }
    return { lookup };
  }
  root.EnglishFinder = { create };
  if (typeof module !== 'undefined') module.exports = { create };
})(typeof self !== 'undefined' ? self : globalThis);
