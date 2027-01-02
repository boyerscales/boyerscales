/* boyerscales.com homepage: one phone that holds the live dashboard, a text thread, a call and the booking page,
   and the calendar to book a call with Elijah. */
(() => {
  const CALL_API = 'https://preview.boyerscales.com/call';
  const ELIJAH_SMS = '+19167082759';
  // The two things in the phone that are the real product, not a recording.
  const LIVE = {
    dash: { url: 'https://dashboard.boyerscales.com/?demo', open: 'https://dashboard.boyerscales.com/?demo', title: 'Demo · sample customers' },
    page: { url: 'https://valleydetails.site/?demo=1', open: 'https://valleydetails.site/?demo=1', title: 'Demo booking page' },
  };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = () => matchMedia('(min-width: 900px)').matches;
  const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));
  const track = (name, data) => { try { window.bsTrack && window.bsTrack.event(name, data || {}); } catch (_) {} };
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const root = document.documentElement;
  // One lock for everything that opens over the page, so the page behind can't scroll or bounce.
  let locks = 0;
  const lock = on => {
    locks = Math.max(0, locks + (on ? 1 : -1)); root.classList.toggle('lock', locks > 0 && wide());
    $$('.skip, .top, #main, #bar').forEach(n => { n.inert = locks > 0; }); // Tab stays inside what is open
    if (!on) deadUntil = performance.now() + 450;
  };
  // A second tap on Close must not land on whatever was underneath it.
  let deadUntil = 0;
  addEventListener('click', e => { if (performance.now() < deadUntil && e.isTrusted) { e.preventDefault(); e.stopPropagation(); } }, true);
  // On a phone, the form and the live demo become the page itself (a fixed layer turns Safari's bars black).
  // The back swipe closes them and puts the visitor back where they were.
  let solo = null, opened = null, leaving = false;
  function enter(close, form, y = scrollY) {
    opened = { close, form, y };
    if (wide()) return;
    solo = { y, close }; leaving = false;
    history.pushState({ bs: 1 }, ''); try { history.scrollRestoration = 'manual'; } catch (_) {}
    root.classList.add('solo'); root.classList.toggle('solo-form', !!form); scrollTo(0, 0);
  }
  function leave() { // true when the back step will do the closing
    if (leaving) return true;
    if (solo && history.state && history.state.bs) { leaving = true; history.back(); return true; }
    return false;
  }
  addEventListener('popstate', () => {
    leaving = false; if (!solo) return;
    const s = solo; solo = null;
    root.classList.remove('solo', 'solo-form'); s.close(); scrollTo(0, s.y);
  });

  // Turning a big phone crosses the two layouts while something is open.
  matchMedia('(min-width: 900px)').addEventListener('change', () => {
    if (!locks || !opened) return;
    root.classList.toggle('lock', wide());
    if (!wide() && !solo) enter(opened.close, opened.form, opened.y);
  });

  /* ---------- the floating button ---------- */
  // The bar shows once the hero's setup button has scrolled away, and steps aside while another setup button
  // or the link under the phone is on screen, so the same button never shows twice.
  const bar = $('#bar'), heroBtn = $('.hero .btn-go'), others = $$('.stage-foot, .deal .btn-go, .end .btn-go');
  let ticking = false;
  function setBar() {
    ticking = false;
    const vh = innerHeight, a = heroBtn.getBoundingClientRect();
    const near = others.some(n => { const b = n.getBoundingClientRect(); return b.top < vh && b.bottom > 0; });
    bar.classList.toggle('on', a.bottom < 0 && !near);
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(setBar); } }, { passive: true });
  addEventListener('resize', setBar);
  setBar();

  /* ================= the stage: four things in one phone ================= */
  const seg = $('.seg'), tabs = $$('.seg [role=tab]'), cap = $('#stageCap'), phone = $('#phone');
  const ORDER = ['dash', 'texts', 'calls', 'page'];
  const CAPS = {
    dash: 'The real owner dashboard, running on sample customers.',
    texts: 'You are the customer. Tap a question to send it.',
    calls: 'A sample call. It answers, quotes the price and books.',
    page: '',
  };
  let current = 'dash', touched = false, tour = null;
  // The way to the real thing sits under the phone, so nothing covers the screen.
  const act = $('#stageAct');
  const ACTS = {
    dash: { text: 'Use it yourself', href: 'https://dashboard.boyerscales.com/?demo', live: 'dash', used: 'Open it in its own tab' },
    texts: { text: 'Text me for real: (916) 708-2759', href: 'sms:' + ELIJAH_SMS + '?&body=' + encodeURIComponent('Hey Elijah, I saw the site. Show me the texts on my shop.'), tag: 'text-elijah' },
    calls: { text: 'Call it yourself: (916) 659-8131', href: 'tel:+19166598131', tag: 'call' },
    page: { text: 'Try booking on my real page', href: 'https://valleydetails.site/?demo=1', live: 'page', used: 'Open it in its own tab' },
  };
  const inUse = k => ACTS[k].live && live[ACTS[k].live].box.classList.contains('use');
  function setAct() { const a = ACTS[current]; act.textContent = inUse(current) ? a.used : a.text; act.href = a.href; if (inUse(current)) { act.target = '_blank'; act.rel = 'noopener'; } else { act.removeAttribute('target'); act.removeAttribute('rel'); } }
  act.addEventListener('click', e => {
    const a = ACTS[current];
    if (a.live && !inUse(current)) { e.preventDefault(); use(a.live); }
    else track('DemoTap', { demo: a.tag || a.live + '-open' });
  });
  const stopTour = () => { touched = true; clearTimeout(tour); seg.classList.remove('auto'); };

  function select(tab, byUser) {
    if (byUser) { stopTour(); track('DemoTab', { tab }); }
    if (tab === current && byUser) return restart(tab);
    current = tab;
    seg.style.setProperty('--i', ORDER.indexOf(tab));
    tabs.forEach(t => { const on = t.dataset.tab === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    ORDER.forEach(k => { $('#pane-' + k).hidden = k !== tab; });
    if (CAPS[tab]) cap.textContent = CAPS[tab];
    setAct();
    restart(tab);
    if (!touched) schedule();
  }
  function restart(tab) {
    stopCall(); stopStory();
    if (tab === 'texts') startTexts();
    if (tab === 'calls') startCall();
    if (tab === 'page') startStory();
  }
  tabs.forEach(t => t.addEventListener('click', () => select(t.dataset.tab, true)));
  seg.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const n = ORDER[(ORDER.indexOf(current) + (fwd ? 1 : 3)) % 4];
    select(n, true); $('#tab-' + n).focus();
  });
  // Until they touch the phone, it walks through all four on its own so nobody has to guess what is in there.
  const DWELL = { dash: 7000, texts: 11000, calls: 21000, page: 14000 };
  function schedule() {
    clearTimeout(tour);
    if (reduce || touched) return;
    seg.style.setProperty('--dwell', DWELL[current] + 'ms');
    seg.classList.remove('auto'); void seg.offsetWidth; seg.classList.add('auto');
    tour = setTimeout(() => { if (!touched && inView && !document.hidden) select(ORDER[(ORDER.indexOf(current) + 1) % 4], false); else schedule(); }, DWELL[current]);
  }
  let inView = true;
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: .4 }).observe(phone);
  phone.addEventListener('pointerdown', stopTour, { passive: true });

  /* ---------- the live things: the dashboard and the booking page, right in the phone ---------- */
  const sheet = $('#sheet'), sheetBody = $('#sheetBody'), sheetTitle = $('#sheetTitle'), sheetOpen = $('#sheetOpen');
  const live = { dash: { box: $('#dashLive'), pane: $('#pane-dash'), frame: null, sheetFrame: null },
                 page: { box: $('#pageLive'), pane: $('#pane-page'), frame: null, sheetFrame: null } };
  let lastFocus = null;
  // The dashboard follows the phone's light or dark setting. Inside this page it is always light, to match its still picture.
  const mkFrame = kind => { const f = document.createElement('iframe'); f.src = LIVE[kind].url; f.title = LIVE[kind].title; if (kind === 'dash') f.style.colorScheme = 'light'; return f; };
  // The phone on the page is narrower than a real one, so the live page is laid out at 390 wide and scaled to fit.
  function fit(kind) {
    const L = live[kind]; if (!L.frame || !L.box.clientWidth) return;
    const k = L.box.clientWidth / 390;
    L.frame.style.width = '390px'; L.frame.style.height = Math.ceil(L.box.clientHeight / k) + 'px'; L.frame.style.transform = 'scale(' + k + ')';
  }
  function mount(kind) {
    const L = live[kind]; if (L.frame) return;
    L.frame = mkFrame(kind); L.frame.tabIndex = -1; L.frame.setAttribute('aria-hidden', 'true');
    L.frame.addEventListener('load', () => setTimeout(() => L.box.classList.add('on'), kind === 'dash' ? 900 : 300));
    L.box.append(L.frame); fit(kind);
    new ResizeObserver(() => fit(kind)).observe(L.box);
  }
  function use(kind) {
    const L = live[kind];
    stopTour(); track(kind === 'dash' ? 'DemoDashboardOpen' : 'DemoBookingOpen', {});
    if (wide()) { // big screen: use it right there in the phone
      mount(kind);
      L.box.classList.add('on', 'use'); L.frame.removeAttribute('aria-hidden'); L.frame.tabIndex = 0;
      L.pane.classList.add('using'); setAct();
      if (kind === 'page') { stopStory(); cap.textContent = 'My real booking page. Pick a job and a time. Book is switched off here, so nothing lands on my calendar.'; }
      return;
    }
    // phone: full screen, with a way back and a way out to the real thing
    lastFocus = document.activeElement;
    $$('iframe', sheetBody).forEach(f => { f.hidden = true; });
    if (!L.sheetFrame) { L.sheetFrame = mkFrame(kind); sheetBody.append(L.sheetFrame); }
    L.sheetFrame.hidden = false;
    sheetTitle.textContent = LIVE[kind].title; sheetOpen.href = LIVE[kind].open;
    sheet.hidden = false; lock(true); enter(shutSheet);
    $('#sheetClose').focus();
  }
  function shutSheet() { if (sheet.hidden) return; sheet.hidden = true; lock(false); if (lastFocus) lastFocus.focus({ preventScroll: true }); }
  function closeSheet() { if (!sheet.hidden && !leave()) shutSheet(); }
  live.dash.pane.addEventListener('click', () => { if (!live.dash.box.classList.contains('use')) use('dash'); });
  $('#sheetClose').addEventListener('click', closeSheet);
  const warm = () => setTimeout(() => mount('dash'), 200);
  if (document.readyState === 'complete') warm(); else addEventListener('load', warm);

  /* ---------- texts: tap what a customer would send ---------- */
  // Prices are Valley Details' real ones (Full: $150 sedan, $170 SUV, $190 truck or 3-row). The open times are examples.
  // The caller in the call demo has a Tahoe, which is a 3-row, so that one is $190.
  const QA = [
    { q: 'How much for a full detail on an SUV?', a: 'A full detail on an SUV is $170, inside and out, and we come to you. Want me to find you a time?' },
    { q: 'Do you come to me?', a: "Yep, we're mobile. We come to your driveway around Elk Grove and south Sacramento. We just need an outlet and a spigot." },
    { q: 'Anything open Saturday?', a: 'Saturday has 9:00 AM and 1:00 PM open. Want one of those?',
      next: { q: '9 works', a: "You're booked with Valley Details on Saturday at 9:00 AM. I'll text you a reminder the day before." } },
  ];
  const thread = $('#thread'), chips = $('#chips');
  let textRun = 0, left = [];
  const down = () => { thread.scrollTop = thread.scrollHeight; };
  function renderChips(my) {
    chips.innerHTML = '';
    if (my !== textRun) return;
    if (!left.length) {
      thread.append(el('div', 'note', 'On your shop it answers with your prices and your calendar.'));
      const b = el('button', '', 'Start over'); b.type = 'button'; b.addEventListener('click', () => { track('DemoTextRestart', {}); startTexts(true); }); chips.append(b);
      down(); // after the button is in, or it covers the last line
      return;
    }
    left.forEach(item => { const b = el('button', '', item.q); b.type = 'button'; b.addEventListener('click', () => { track('DemoTextSend', { q: item.q }); send(item, my); }); chips.append(b); });
    down(); // the choices take room from the thread, so scroll once they are in or they cover the newest reply
  }
  async function send(item, my) {
    chips.innerHTML = '';
    left = left.filter(x => x !== item);
    thread.append(el('div', 'bub out', item.q)); down();
    await wait(650); if (my !== textRun) return;
    const dots = el('div', 'dots'); dots.innerHTML = '<i></i><i></i><i></i>'; thread.append(dots); down();
    await wait(1100 + Math.min(900, item.a.length * 6)); if (my !== textRun) return;
    dots.remove(); thread.append(el('div', 'bub in', item.a)); down();
    if (item.next) left.unshift(item.next);
    await wait(500); renderChips(my);
  }
  async function startTexts(skipIntro) {
    const my = ++textRun; thread.innerHTML = ''; chips.innerHTML = ''; left = QA.slice();
    thread.append(el('div', 'note', 'Demo thread. Prices are Valley Details’ real ones, times are examples.'));
    if (skipIntro || touched) return renderChips(my);
    await wait(700); if (my !== textRun) return;
    send(left[0], my); // play the first one on its own so the screen is never just sitting there
  }

  /* ---------- calls: a call gets answered and booked ---------- */
  // The caller talks the way people do on the phone: half sentences, a change of mind, a question out of order.
  const CALL = [
    { who: 'Caller', t: "Hey, uh, yeah. Do you guys do Saturdays? I got a Tahoe that's, honestly, it's pretty bad. Kids.", ms: 4300 },
    { who: 'AI receptionist', ai: 1, t: 'We see a lot of those. Yes, Saturday at 9 is open. A full detail on a Tahoe is $190, inside and out.', ms: 4400 },
    { who: 'Caller', t: 'Okay. Wait, do I gotta bring it somewhere?', ms: 2300 },
    { who: 'AI receptionist', ai: 1, t: 'No, we come to your driveway. We just need an outlet and a spigot. Want the 9?', ms: 3700 },
    { who: 'Caller', t: "Oh nice. Yeah, yeah, let's do that.", ms: 2100 },
    { who: 'AI receptionist', ai: 1, t: "You're set for Saturday at 9. I just texted you the confirmation.", ms: 3200 },
  ];
  const lines = $('#callLines'), wave = $('#wave'), callTime = $('#callTime');
  let callRun = 0, clock = null;
  function stopCall() { callRun++; clearInterval(clock); wave.classList.remove('talk'); }
  async function startCall() {
    stopCall(); const my = callRun; lines.innerHTML = '';
    let s = 0; callTime.textContent = '0:00';
    clock = setInterval(() => { s++; callTime.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, 1000);
    await wait(900);
    for (const l of CALL) {
      if (my !== callRun) return;
      $$('.cl', lines).forEach(n => n.classList.add('old'));
      const d = el('div', 'cl ' + (l.ai ? 'ai' : 'who')); d.append(el('small', '', l.who), document.createTextNode(l.t)); lines.append(d);
      wave.classList.add('talk');
      await wait(l.ms); wave.classList.remove('talk'); await wait(l.ai ? 450 : 250);
    }
    if (my !== callRun) return;
    clearInterval(clock);
    $$('.cl', lines).forEach(n => n.classList.add('old'));
    const b = el('div', 'cl booked'); b.append(el('small', '', 'On the calendar before they hung up'), document.createTextNode('Saturday 9:00 AM · Full detail, 3\u2011row\u00a0·\u00a0$190')); lines.append(b);
  }

  /* ---------- booking page: four screens play, and the real page is one tap away ---------- */
  const story = $('#pane-page'), shots = $$(':scope > img', story), bars = $$('.story-bars i', story);
  const SHOT_CAPS = ['Their photos, the price and a Book button on the first screen.', 'Two prices, shown by photo. They tap the one that looks like their car.', 'Step 1: pick a time. Taken times are crossed out.', 'Step 2: name and number. Booked, and it lands in the dashboard.'];
  let shot = 0, storyTimer = null;
  const usingPage = () => story.classList.contains('using');
  function stopStory() { clearTimeout(storyTimer); }
  function show(n) {
    shot = (n + shots.length) % shots.length;
    shots.forEach((im, k) => im.classList.toggle('on', k === shot));
    bars.forEach((b, k) => { b.className = ''; void b.offsetWidth; b.className = k < shot ? 'done' : k === shot ? 'cur' : ''; });
    cap.textContent = SHOT_CAPS[shot];
    clearTimeout(storyTimer); if (!reduce) storyTimer = setTimeout(() => { if (current === 'page' && !usingPage()) show(shot + 1); }, 3400);
  }
  function startStory() { if (usingPage()) { cap.textContent = 'My real booking page. Book is off here, so nothing gets booked.'; return; } show(0); }
  story.addEventListener('click', e => { if (usingPage()) return; const r = story.getBoundingClientRect(); show(e.clientX - r.left < r.width * .3 ? shot - 1 : shot + 1); track('DemoBookingStory', { screen: shot + 1 }); });
  story.addEventListener('keydown', e => { if (usingPage() || e.target !== story) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(shot + 1); } });

  select('dash', false);

  /* ---------- book a call, then the form. The same calendar as preview.boyerscales.com/call, so a time
     booked there, in the DMs or in Elijah's own calendar is gone here too. ---------- */
  const free = $('#free'), form = $('#freeForm'), fName = $('#fName'), fShop = $('#fShop'), fPhone = $('#fPhone'), err = $('#freeErr'), go = $('#freeGo');
  const pick = $('#bkPick'), done = $('#freeDone'), daysEl = $('#bkDays'), timesEl = $('#bkTimes'), tzEl = $('#bkTz'), bkErr = $('#bkErr');
  let freeFrom = 'page', freeFocus = null, sending = false, slots = null, loadedAt = 0, picked = null, dayOn = '';
  const coarse = matchMedia('(pointer: coarse)').matches;
  const TEXT_ME = 'Text me at <a href="sms:' + ELIJAH_SMS + '">(916) 708-2759</a> and we’ll find a time.';

  // Open times are Elijah's Pacific wall clock. They show in the visitor's own zone and book as the Pacific time.
  const PT = 'America/Los_Angeles', pad = n => String(n).padStart(2, '0'), hm = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const ZONES = { 'America/Los_Angeles': 'Pacific', 'America/Denver': 'Mountain', 'America/Phoenix': 'Arizona', 'America/Chicago': 'Central', 'America/New_York': 'Eastern', 'America/Anchorage': 'Alaska', 'Pacific/Honolulu': 'Hawaii' };
  let tz = PT; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || PT; } catch (_) {}
  if (!ZONES[tz]) ZONES[tz] = tz.split('/').pop().replace(/_/g, ' ');
  Object.keys(ZONES).forEach(z => { const o = el('option', '', ZONES[z] + ' time'); o.value = z; tzEl.append(o); });
  tzEl.value = tz; tzEl.addEventListener('change', () => { tz = tzEl.value; dayOn = ''; drawDays(); });
  const parts = (ms, zone) => { const p = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ms)) p[x.type] = +x.value; return p; };
  const dayOf = ms => { const p = parts(ms, tz); return p.year + '-' + pad(p.month) + '-' + pad(p.day); };
  const instant = key => {
    const wall = Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10), +key.slice(11, 13), +key.slice(14, 16)); let ms = wall;
    for (let i = 0; i < 2; i++) { const p = parts(ms, PT); ms = wall - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - ms); }
    return ms;
  };
  const timeOf = ms => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(ms);
  const whenOf = ms => new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric' }).format(ms) + ' at ' + timeOf(ms) + ' ' + ZONES[tz] + ' time';

  function allSlots() {
    const c = slots, out = [], now = parts(Date.now(), PT), floor = Date.now() + c.lead_hours * 36e5, held = new Set(c.held || []);
    for (let i = c.min_days_ahead || 0; i < 15; i++) {
      const d = new Date(Date.UTC(now.year, now.month - 1, now.day + i, 12)), day = d.toISOString().slice(0, 10);
      for (const [a, b] of c.windows[d.getUTCDay()] || []) for (let m = hm(a); m + c.minutes <= hm(b); m += c.step) {
        const key = day + 'T' + pad(Math.floor(m / 60)) + ':' + pad(m % 60), at = instant(key);
        if (at < floor) continue;
        const taken = c.booked.some(x => x.start.slice(0, 10) === day && m < hm(x.start.slice(11)) + (x.minutes || c.minutes) && hm(x.start.slice(11)) < m + c.minutes);
        out.push({ key, at, day: dayOf(at), state: taken ? 'Taken' : held.has(key) ? 'Not open' : '' });
      }
    }
    return out;
  }
  function drawDays() {
    const by = new Map(); allSlots().forEach(s => { if (!by.has(s.day)) by.set(s.day, []); by.get(s.day).push(s); });
    const days = [...by.keys()].sort().filter(k => by.get(k).some(s => !s.state)).slice(0, slots.horizon_days);
    daysEl.textContent = ''; timesEl.textContent = '';
    if (!days.length) { $('#bkDay').textContent = ''; timesEl.innerHTML = '<p class="bk-wait">Nothing open in the next few days. ' + TEXT_ME + '</p>'; return; }
    if (!days.includes(dayOn)) dayOn = days[0];
    const today = dayOf(Date.now()), tmrw = dayOf(Date.now() + 864e5);
    days.forEach(k => {
      const d = new Date(k + 'T12:00:00Z'), f = o => d.toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
      const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', k === dayOn);
      b.append(el('span', '', k === today ? 'Today' : k === tmrw ? 'Tomorrow' : f({ weekday: 'short' })), el('b', '', f({ month: 'short', day: 'numeric' })));
      b.addEventListener('click', () => { dayOn = k; drawDays(); daysEl.children[days.indexOf(k)].focus({ preventScroll: true }); });
      daysEl.append(b);
      if (k === dayOn) $('#bkDay').textContent = f({ weekday: 'long' });
    });
    by.get(dayOn).forEach(s => {
      const b = el('button', s.state ? 'off' : '', null); b.type = 'button'; b.append(el(s.state ? 's' : 'span', '', timeOf(s.at)));
      if (s.state) { b.disabled = true; b.append(el('small', '', s.state)); }
      else b.addEventListener('click', () => { picked = s; bkErr.hidden = true; $('#bkWhen').textContent = whenOf(s.at); step(form); track('CallTimePicked', { from: freeFrom }); });
      timesEl.append(b);
    });
  }
  async function loadSlots() {
    try {
      const j = await (await fetch(CALL_API + '/slots', { cache: 'no-store', credentials: 'omit' })).json();
      if (!j || j.ok !== true) throw 0;
      slots = j; loadedAt = Date.now(); drawDays();
    } catch (_) { if (!slots) { daysEl.textContent = ''; timesEl.innerHTML = '<p class="bk-wait">Open times didn’t load. ' + TEXT_ME + '</p>'; } }
  }
  // One thing on screen at a time: the time, then who it's for, then the form.
  function step(to) {
    [pick, form, done].forEach(n => { n.hidden = n !== to; });
    if (solo) scrollTo(0, 0); else free.scrollTop = 0;
    if (to === form && !coarse) fName.focus({ preventScroll: true }); else if (to === done) done.focus({ preventScroll: true });
  }
  $('#bkBack').addEventListener('click', () => { step(pick); const b = $('button:not(.off)', timesEl); if (b) b.focus({ preventScroll: true }); });

  function openFree(from) {
    if (!free.hidden) return;
    freeFrom = from || 'page'; freeFocus = document.activeElement;
    free.hidden = false; lock(true); bar.classList.remove('on'); enter(shutFree, true);
    track('FreeWeekOpen', { from: freeFrom });
    if (Date.now() - loadedAt > 45e3 && done.hidden) loadSlots();
    $('.free-x', free).focus({ preventScroll: true });
  }
  function closeFree() { if (!free.hidden && !leave()) shutFree(); }
  function shutFree() { if (free.hidden) return; free.hidden = true; lock(false); setBar(); if (freeFocus && freeFocus.focus) freeFocus.focus({ preventScroll: true }); }
  $$('[data-free]').forEach(b => b.addEventListener('click', () => openFree(b.dataset.free)));
  $$('[data-free-close]').forEach(b => b.addEventListener('click', closeFree));
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!free.hidden) closeFree(); else closeSheet(); });
  const fail = html => { err.innerHTML = html; err.hidden = false; };
  const pretty = d => '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
  [fName, fShop, fPhone].forEach(i => i.addEventListener('input', () => { err.hidden = true; }));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    const clean = i => i.value.replace(/\s+/g, ' ').trim(), name = clean(fName), shop = clean(fShop);
    let d = fPhone.value.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1);
    if (name.length < 2) { fail('Type your name so I know who I’m calling.'); fName.focus(); return; }
    if (shop.length < 2) { fail('Type your shop name or Instagram.'); fShop.focus(); return; }
    if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) { fail('Use your 10 digit cell number.'); fPhone.focus(); return; }
    err.hidden = true; sending = true; go.disabled = true; go.textContent = 'Booking';
    let r = null, j = {};
    try { r = await fetch(CALL_API + '/book', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, phone: d, shop, start: picked.key, from: 'site' }) }); j = await r.json().catch(() => ({})); } catch (_) {}
    sending = false; go.disabled = false; go.textContent = 'Book my call';
    if (!r || !r.ok || j.ok !== true) {
      track('CallBookError', { from: freeFrom });
      if (r && r.status === 409) { slots = null; await loadSlots(); bkErr.textContent = 'That time just got taken. Pick another one.'; bkErr.hidden = false; step(pick); return; }
      if (r && (r.status === 400 || r.status === 429) && j.error) { err.textContent = String(j.error).slice(0, 120); err.hidden = false; return; }
      fail('That didn’t go through on my end. ' + TEXT_ME); return;
    }
    bkErr.hidden = true; loadedAt = 0;
    track('Schedule', { content_name: 'call', from: freeFrom });
    track('Lead', { content_name: 'call booked', from: freeFrom });
    // The form on the next page starts with what they just typed. This tab only.
    try { sessionStorage.setItem('bsHandoff', JSON.stringify({ name, shop, phone: d })); } catch (_) {}
    $('#bkDoneWhen').textContent = whenOf(picked.at);
    $('#freeDoneP').textContent = 'I’ll call you at ' + pretty(d) + '. A text to confirm is on its way.';
    step(done);
  });
  $$('[data-try]').forEach(n => n.addEventListener('click', () => track('DemoTap', { demo: n.dataset.try })));
})();
