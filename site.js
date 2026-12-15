/* ההקלטות והבועות שנדלקות איתן, הבחירה בין אפליקציות, וקישורי ההורדה.
   בלי JavaScript הדף שלם: כל ההסברים גלויים, ובמקום כל הקלטה יש תמונה של התוצאה. */
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, at = document) => at.querySelector(s);
  const $$ = (s, at = document) => [...at.querySelectorAll(s)];

  // ---- הקלטה, ולידה מה שנאמר ----

  const RATE = 20;   // data-voice: עוצמת הדיבור, 20 ספרות לשנייה, מהרגע data-from

  function take(root) {
    const video = $('video', root), halt = $('.halt', root), shape = $('.stage > .shape', root), phone = $('.phone', root);
    const from = +root.dataset.from || 0, voice = [...(root.dataset.voice || '')].map(d => d / 9);
    const heard = voice.map((v, i) => [v, i]).filter(([v]) => v > .12).map(([, i]) => i);
    const start = from + (heard[0] || 0) / RATE, end = from + ((heard.at(-1) || 0) + 1) / RATE;

    const said = $('.say .words', root), words = [];
    if (said && voice.length) {
      const list = said.textContent.trim().split(/\s+/), letters = list.join('').length;
      let at = 0;
      said.replaceChildren(...list.flatMap(w => {
        const e = Object.assign(document.createElement('s'), { textContent: w });
        words.push([e, start + (end - start) * at / letters]);
        at += w.length;
        return [e, ' '];
      }));
    }

    const level = t => {
      const x = (t - from) * RATE, i = Math.floor(x);
      return x < 0 ? 0 : (voice[i] || 0) + ((voice[i + 1] || 0) - (voice[i] || 0)) * (x - i);
    };

    let frame = 0, run = 0, v = 0, seen = false, wanted = !calm.matches;
    function draw() {
      const t = video.currentTime;
      v += (level(t) - v) * .35;
      if (v > .02) run = (run + 1.4) % 24;
      root.style.setProperty('--v', v.toFixed(3));
      root.style.setProperty('--run', (run - 24).toFixed(1));
      if (shape && video.duration) root.style.setProperty('--turn', (t / video.duration * (+shape.dataset.turn || 0)).toFixed(2));
      for (const [e, at] of words) e.classList.toggle('on', t >= at);
      frame = video.paused ? 0 : requestAnimationFrame(draw);
    }

    const sync = () => {
      if (seen && wanted && !root.hidden) video.play().catch(() => root.classList.add('still'));
      else video.pause();
    };
    video.addEventListener('play', () => {
      root.classList.add('playing'); root.classList.remove('still');
      halt.setAttribute('aria-label', 'עצירה');
      if (!frame) draw();
    });
    video.addEventListener('pause', () => { root.classList.remove('playing'); halt.setAttribute('aria-label', 'הפעלה'); });
    halt.addEventListener('click', () => { wanted = video.paused; sync(); });
    root.addEventListener('show', () => { if (video.readyState) video.currentTime = 0; sync(); });
    root.addEventListener('hide', sync);
    if (calm.matches) root.classList.add('still');
    new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; sync(); }, { threshold: .3 }).observe(phone);
  }

  // ---- בחירה: רשימת האפליקציות, ומצב הטלפון ----

  function tabs(list) {
    const all = $$('[role="tab"]', list), panel = t => document.getElementById(t.getAttribute('aria-controls'));
    const show = (tab, focus) => {
      for (const t of all) {
        const on = t === tab;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        panel(t).hidden = !on;
        panel(t).dispatchEvent(new Event(on ? 'show' : 'hide'));
      }
      if (focus) tab.focus({ preventScroll: true });
      if (list.scrollWidth > list.clientWidth) {
        const a = list.getBoundingClientRect(), b = tab.getBoundingClientRect();
        list.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2, behavior: calm.matches ? 'auto' : 'smooth' });
      }
    };
    all.forEach((t, i) => {
      t.addEventListener('click', () => show(t));
      t.addEventListener('keydown', e => {
        const step = { ArrowDown: 1, ArrowLeft: 1, ArrowUp: -1, ArrowRight: -1 }[e.key];
        const to = step ? all[(i + step + all.length) % all.length] : { Home: all[0], End: all.at(-1) }[e.key];
        if (to) { e.preventDefault(); show(to, true); }
      });
    });
    const chosen = all.find(t => t.getAttribute('aria-selected') === 'true') || all[0];
    for (const t of all) { t.tabIndex = t === chosen ? 0 : -1; panel(t).hidden = t !== chosen; }
  }

  // ---- הורדה ----

  const megabytes = n => (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'MB';    // כמו באפליקציה ובהגדרות של אנדרואיד

  /** קולמוס: הכתובות, הגרסאות והגדלים באים מאותה רשימה שהאפליקציה קוראת כשבודקים עדכון. */
  async function kulmus(root) {
    let v = null;
    try {
      const r = await fetch(root.dataset.list, { cache: 'no-cache' });
      if (r.ok) v = Object.fromEntries((await r.text()).split('\n').filter(l => /^\w+\.\w+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
    } catch { /* אין רשימה: הכפתורים אומרים שעוד לא פורסם */ }
    for (const part of ['app', 'model']) {
      const url = v && v[part + '.url'];
      if (!/^https:\/\//.test(url || '')) continue;
      for (const a of $$(`[data-get="${part}"]`)) { a.href = url; a.removeAttribute('data-soon'); }
      for (const e of $$(`[data-version="${part}"]`)) e.textContent = v[part + '.name'];
      for (const e of $$(`[data-size="${part}"]`)) e.textContent = megabytes(v[part + '.size']);
    }
  }

  /** עוזר: הקבצים של ה-Release האחרון ב-GitHub. אם אין תשובה, הקישורים מובילים לעמוד ההורדות שם. */
  async function ozer() {
    try {
      const r = await fetch('https://api.github.com/repos/efrul/ozer-ishi-android/releases/latest');
      if (!r.ok) return;
      const release = await r.json();
      for (const a of $$('[data-ends]')) {
        const f = release.assets.find(x => x.name.endsWith(a.dataset.ends));
        if (!f) continue;
        a.href = f.browser_download_url;
        for (const e of $$(`[data-size-of="${a.dataset.ends}"]`)) e.textContent = megabytes(f.size);
      }
      for (const e of $$('[data-ozer-version]')) e.textContent = release.tag_name.replace(/^ozer13-v/, '');
    } catch { /* נשארים עם עמוד ההורדות */ }
  }

  let snack, timer;
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-soon]');
    if (!a) return;
    e.preventDefault();
    if (!snack) {
      snack = Object.assign(document.createElement('p'), { className: 'snack' });
      snack.setAttribute('role', 'status');
      document.body.append(snack);
      snack.getBoundingClientRect();
    }
    snack.textContent = 'הקובץ עוד לא פורסם.';
    snack.classList.add('up');
    clearTimeout(timer);
    timer = setTimeout(() => snack.classList.remove('up'), 4000);
  });

  $$('.apps, .group').forEach(tabs);
  $$('[data-voice]').forEach(take);
  $$('[data-list]').forEach(kulmus);
  if ($('[data-ends]')) ozer();
})();
