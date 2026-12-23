'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t), settle = t => 1 - (1 - t) ** 4;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const put = (el, x, y, s = 1, flip = 1) => { el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${(s * flip).toFixed(4)},${s.toFixed(4)})`; };

const fit = (el, width, most) => { el.style.fontSize = '100px'; const s = Math.min(100 * width / el.getBoundingClientRect().width * (el.dataset.k || 1), most); el.style.fontSize = s + 'px'; return s; };

/* ------------------------------------------------------------------ camera
   cam.y follows the page's scroll with a little weight, cam.px/py follow the
   pointer. Each scene turns those into positions for its own layers. */
const cam = { view: 'home', y: 0, px: 0, py: 0, tx: 0, ty: 0, born: 0, rise: 1 };
let vw = 0, vh = 0, pad = 0, small = false, still = false, drift = [];

/* ------------------------------------------------------------------ home */
const LAMPS = [183, 330, 479, 628], MOUTH = [340, 343, 345, 347];          // on the near signal, in photo pixels
const COLORS = [['#ff2a14', '#ffd0c4'], ['#ffae00', '#fff0bf'], ['#00d47e', '#d5ffe9'], ['#00d47e', '#d5ffe9']];
$('#beams').innerHTML = COLORS.map(([c], i) => {
  const x = MOUTH[i] - 190, y = LAMPS[i];
  return `<svg viewBox="0 0 1100 900"><defs>
    <linearGradient id="ray${i}"><stop offset="0" stop-color="${c}" stop-opacity=".8"/><stop offset=".3" stop-color="${c}" stop-opacity=".36"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>
    <radialGradient id="glow${i}"><stop offset="0" stop-color="${c}" stop-opacity=".8"/><stop offset=".35" stop-color="${c}" stop-opacity=".3"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
    <filter id="soft${i}" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="17"/></filter></defs>
    <path d="M${x - 30} ${y - 46}L${x + 900} ${y - 250}V${y + 250}L${x - 30} ${y + 46}z" fill="url(#ray${i})" filter="url(#soft${i})"/><circle cx="${x + 4}" cy="${y}" r="180" fill="url(#glow${i})"/></svg>`;
}).join('');
$('#lips').innerHTML = COLORS.map(([, hot], i) => `<svg viewBox="0 0 1100 900"><filter id="lip${i}" x="-300%" y="-40%" width="700%" height="180%"><feGaussianBlur stdDeviation="3.500"/></filter><ellipse cx="${MOUTH[i] - 190}" cy="${LAMPS[i]}" rx="8" ry="52" fill="${hot}" filter="url(#lip${i})"/></svg>`).join('');
const beams = $$('#beams svg'), lips = $$('#lips svg'), light = n => [beams, lips].forEach(s => s.forEach((b, i) => b.classList.toggle('on', i === n)));

const home = {
  lay() {
    const wide = vw >= 1000, S = Math.max(vw / 2016, vh / 1512) * 1.08;
    const s0 = (small ? .57 : .62) * vh / 780, s1 = wide ? Math.min(.8 * vh / 780, .27 * vw / 315) : Math.min(.74 * vh / 780, .85);
    const lip = wide ? pad + 315 * s1 : clamp(vw * .17, 62, 170);          // where the visors end once the signal has moved aside
    const Sc = Math.max(vw / 2600 * 1.12, vh / 1180), f = small ? .5 * vh / 844 : .66 * vh / 900;
    Object.assign(this, {
      S, ox: vw / 2 - (small ? 935 : 1008) * S, oy: -.03 * vh, f, Sc, cx: (vw - 2600 * Sc) / 2,
      a: small ? { s: s0, x: vw + 5 - 347 * s0, y: .145 * vh } : { s: s0, x: .585 * vw - 32 * s0, y: .33 * vh },
      b: { s: s1, x: lip - 347 * s1, y: (vh - 780 * s1) / 2 - 20 * s1 },
      c: small ? { s: s0 * .9, x: vw + 5 - 347 * s0 * .9, y: .385 * vh } : { s: s0, x: .66 * vw - 32 * s0, y: .35 * vh },
      far: small ? { x: -42 * f, y: .285 * vh } : { x: .335 * vw, y: .5 * vh },
      hill: [small ? .67 * vh - 560 * Sc : .86 * vh - 520 * Sc, .1 * vh - 400 * Sc, -.13 * vh - 400 * Sc, small ? .7 * vh - 560 * Sc : .82 * vh - 520 * Sc]
    });
    const n = $('#name'), t = $('#turn');
    this.fs = fit(n, (vw - 2 * pad) * 1.035, .62 * vh); this.ny = small ? 78 : Math.max(76, .115 * vh);
    t.innerHTML = small ? 'Your<br>turn' : 'Your turn'; fit(t, vw - 2 * pad, small ? .3 * vh : vh < 480 ? .36 * vh : .56 * vh);
    root.style.setProperty('--gx', lip + (wide ? clamp(.04 * vw, 30, 76) : clamp(.05 * vw, 18, 44)) + 'px');
    root.style.setProperty('--lab', clamp(.145 * vw, 150, 240) + 'px');
    this.parts = [['#out-now', 2], ['#in-progress', 1], ['#on-hold', 0], ['#your-turn', -1]].map(([q, lamp]) => {
      const e = $(q); e.style.setProperty('--lamp', this.b.y + (LAMPS[lamp] || 0) * s1 + 'px'); return [e, lamp];
    });
    this.tops = this.parts.map(([e, lamp]) => [e.offsetTop, lamp]);
    this.end = $('#your-turn').offsetTop;
  },
  draw(y, k) {
    let q = ease(clamp(y / (.7 * vh))), e = ease(clamp((y - this.end + .56 * vh) / (.54 * vh)));
    if (still) { q = +(y > .35 * vh); e = +(y > this.end - .5 * vh); }
    const mid = clamp((y - vh) / Math.max(1, this.end - 2 * vh)), X = cam.px, Y = cam.py, { S, ox, oy, a, b, c, far, hill } = this;
    $('#front p').style.opacity = clamp(1 - y / (.2 * vh));
    const near = { s: mix(mix(a.s, b.s, q), c.s, e), x: mix(mix(a.x, b.x, q), c.x, e), y: mix(mix(a.y, b.y, q), c.y, e) }, aside = q * (1 - e);
    put($('#back'), ox - 4 * X, oy - 3 * Y - .03 * vh * mid, S);
    put($('#bankL'), ox + .034 * vw * aside - 9 * X, oy - 5 * Y - .03 * vh * mid, S);
    put($('#bankR'), ox - .034 * vw * aside - 9 * X, oy - 5 * Y - .03 * vh * mid, S);
    put($('#far'), far.x + (small ? (vh < 760 ? -160 * e : 0) : .115 * vw * e) - .16 * vw * aside - 13 * X, far.y + (small ? .075 * vh * e : 0) + .3 * vh * aside - 7 * Y + .1 * vh * k, this.f);
    put($('#name'), pad - .068 * this.fs - 12 * X, this.ny + .44 * vh * q - 6 * Y + .03 * vh * k); $('#name').style.visibility = q < 1 ? '' : 'hidden';
    put($('#turn'), pad - 12 * X, (small ? 84 : Math.max(vh < 480 ? 50 : 76, .12 * vh)) + .5 * vh * (1 - e) - 6 * Y); $('#turn').style.visibility = e > .12 ? '' : 'hidden';
    put($('#cover'), this.cx - 20 * X - .03 * vw * mid, mix(mix(hill[0], mix(hill[1], hill[2], mid), q), hill[3], e) - 9 * Y + .14 * vh * k, this.Sc);
    put($('#near'), near.x - 30 * X * (1 - .6 * aside), near.y - 14 * Y + .2 * vh * k, near.s);
    let lamp = -1; for (const [t, n] of this.tops) if (y + .56 * vh > t) lamp = n; if (lamp !== this.lamp) { this.lamp = lamp; light(lamp); sound.hold(lamp === 0); }      // dark until a project section is reached
  }
};

/* ------------------------------------------------------------------ software: ride along the wall */
const ride = $('#ride'), track = $('#track'), station = $('#station');
$('#benches').innerHTML = '<img class="bench" src="bench.webp" width="905" height="517" alt="">'.repeat(4); $('#posts').innerHTML = '<div class="post"></div>'.repeat(7);
const software = {
  lay() {
    if (still) { ride.style.height = ''; this.D = 0; return; }
    this.top = ride.offsetTop; this.D = Math.max(0, track.offsetWidth - vw); ride.style.height = vh + this.D + 'px';
    const u = vh / 1660, w = 905 * u, D = this.D, at = q => $(q).offsetLeft, B = 1.22, P = 1.85;
    // a thing in a nearer layer is placed by where it should be on screen when the wall has moved this far
    const spot = (x, when, rate) => x + when * rate;
    const low = Math.max(...$$('.about,.screen').map(e => e.getBoundingClientRect().bottom - station.getBoundingClientRect().top)), room = !small || low < 940 * u;
    [spot(small ? -.42 * w : vw < 1000 ? -.14 * w : Math.max(.52 * vw, vw - w * 1.12), 0, B), ...['#plein-air', '#build-calculator'].map(k => !room ? -9999 : small ? spot(.5 * vw - w / 2, at(k) - .5 * vw, B) : spot(.06 * vw + $('.about', $(k)).getBoundingClientRect().left - $(k).getBoundingClientRect().left - 26 - w, at(k) - .06 * vw, B)),      // clear of the words once you stop there
      spot(vw - w * (small ? .8 : 1.1), D, B)]
      .forEach((x, i) => { $$('.bench')[i].style.left = x + 'px'; });
    [...$$('.stop').slice(1).map(e => spot(.5 * vw, e.offsetLeft - .5 * vw, P)), spot(1.02 * vw, D, P)].forEach((x, i) => { $$('.post')[i].style.left = x + 'px'; });
    this.rib = 370 * u;
  },
  draw(y) {
    if (still) return;
    const x = clamp(y - this.top, 0, this.D), X = cam.px;
    put(track, -x, 0); put($('#benches'), -x * 1.22 - 12 * X, -4 * cam.py); put($('#edge'), -((x * 1.45 + 18 * X + 400) % this.rib), 0); put($('#posts'), -x * 1.85 - 40 * X, 0);
  }
};
track.addEventListener('focusin', e => {                                    // keyboard users ride along too
  station.scrollLeft = 0; station.scrollTop = 0; if (still) return;
  const r = e.target.getBoundingClientRect(); if (r.left > 0 && r.right < vw) return;
  let x = 0, n = e.target; while (n && n !== track) { x += n.offsetLeft; n = n.offsetParent; }
  scrollTo(0, software.top + clamp(x - .2 * vw, 0, software.D));
});

/* ------------------------------------------------------------------ machines: the terraces rise over the name */
const machines = {
  lay() {
    const S = this.S = Math.max(vw / 2016, vh / 1512) * 1.04; this.ox = small ? Math.max(vw - 2016 * S, -735 * S) : (vw - 2016 * S) / 2; this.oy = small ? .02 * vh : -.075 * vh;
    const t = $('#m-title'); this.fs = fit(t, (vw - 2 * pad) * 1.02, .44 * vh); this.ty = small ? 66 : .085 * vh;
    root.style.setProperty('--open', this.oy + 1512 * S + .04 * vh + 'px');
  },
  draw(y, k) {
    const d = still ? 0 : Math.min(y, 1.7 * vh), t = 1 - k, X = cam.px, Y = cam.py, { S, ox, oy } = this;
    [[.05, 5], [.32, 11], [.56, 19], [.84, 30]].forEach(([rate, p], i) => {
      const e = $('#r' + i); put(e, ox - p * X, oy - rate * d - p * .5 * Y, S); e.style.opacity = still ? 1 : clamp(.12 + cam.rise * 3.4 - (3 - i) * .55);      // lights come on from the ground up
    });
    put($('#m-title'), pad - .035 * this.fs - 8 * X, this.ty + .02 * d - 4 * Y); $('#m-title').style.opacity = still ? 1 : clamp(cam.rise * 2.6 - .7);
    $('#m-intro').style.opacity = clamp(1 - d / (.28 * vh)) * (still ? 1 : clamp(cam.rise * 3 - 1.4));
  }
};

/* ------------------------------------------------------------------ games: dusk falls, the trees close in */
const games = {
  lay() {
    const S = this.S = Math.max(vw / 2016, vh / 1512) * 1.05; this.ox = small ? -215 * S : (vw - 2016 * S) / 2; this.oy = vh - 1512 * S;
    const t = $('#g-title'); this.fs = fit(t, (vw - 2 * pad) * 1.03, .56 * vh); this.ty = small ? 92 : .125 * vh; root.style.setProperty('--open', 1.3 * vh + 'px');
  },
  draw(y, k) {
    const d = still ? 0 : Math.min(y, 1.7 * vh), X = cam.px, Y = cam.py, { S, ox, oy } = this;
    put($('#clouds'), ox - 5 * X - 50 * k, Math.min(0, oy + .2 * vh) - .035 * d - 3 * Y - 4, S);
    put($('#g-title'), pad - .056 * this.fs - 10 * X, this.ty + .05 * d - 5 * Y);
    put($('#t1'), ox - 14 * X, oy + 930 * S - .42 * d - 6 * Y + .08 * vh * k, S);
    put($('#t2'), vw + .16 * vw + 34 * X, vh * 1.0 - .82 * d - 12 * Y + .1 * vh * k, S * 1.5, -1);
    $('#dusk').style.opacity = (still ? .1 : .1 + .85 * clamp(d / (1.15 * vh))); $('#g-intro').style.opacity = clamp(1 - d / (.25 * vh));
  }
};
const scenes = { home, software, machines, games };
for (const s of $$('.stage')) s.addEventListener('scroll', () => { s.scrollLeft = s.scrollTop = 0; });

/* ------------------------------------------------------------------ frames */
function measure() {
  const v = $('#' + cam.view), stage = $('.stage', v);
  still = calm.matches || innerHeight < 480; root.classList.toggle('still', still);
  vw = root.clientWidth; vh = cam.view === 'software' && still ? innerHeight : stage.clientHeight; small = vw < 700;
  pad = parseFloat(getComputedStyle($('.nav', v)).left); scenes[cam.view].lay();
  const items = still ? [] : $$('[data-in],[data-p]', v); items.forEach(e => { e.style.transform = 'none'; });
  drift = items.map(e => { const r = e.getBoundingClientRect(); const v = +(e.dataset.in || e.dataset.p) * (small && e.dataset.p ? .5 : 1);
    // a band's near layer starts level with the far one, then only ever rises over it
    return { e, c: r.top + r.height / 2 + scrollY, v, o: e.matches('.stone,.wood') ? (v - .12) * (vh + e.parentNode.offsetHeight) / 2 : 0 };
  });
  cam.old = null;
}
function draw() {
  const y = cam.y, s = scenes[cam.view];
  s.draw(y, still ? 0 : 1 - settle(cam.rise));
  for (const { e, c, v, o } of drift) { const d = c - y - vh / 2; if (Math.abs(d) < vh * 1.5) e.style.transform = `translate3d(0,${(o - d * v).toFixed(2)}px,0)`; }
}
let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const f = still ? 1 : 1 - Math.exp(-dt * 15), g = 1 - Math.exp(-dt * 5);
  cam.y += (scrollY - cam.y) * f; if (Math.abs(scrollY - cam.y) < .15) cam.y = scrollY;
  cam.px += (cam.tx - cam.px) * g; cam.py += (cam.ty - cam.py) * g;
  cam.rise = clamp((now - cam.born) / 1700);
  const key = cam.y.toFixed(1) + cam.px.toFixed(3) + cam.py.toFixed(3) + cam.rise; if (key !== cam.old) { cam.old = key; draw(); }
  if (cam.view === 'machines') drone.tick(dt); sound.tick(now);
  requestAnimationFrame(frame);
}
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !still) { cam.tx = e.clientX / vw * 2 - 1; cam.ty = e.clientY / vh * 2 - 1; } });
root.addEventListener('pointerleave', () => { cam.tx = cam.ty = 0; });
new ResizeObserver(() => measure()).observe(document.body); addEventListener('resize', measure); calm.addEventListener('change', measure);

/* ------------------------------------------------------------------ places and addresses: #software, #ebb, #on-hold ... */
const TITLES = { home: 'Ezcky', software: 'Software, Ezcky', machines: 'Machines, Ezcky', games: 'Games, Ezcky' }, SKY = { home: '#5b84ba', software: '#3a1c05', machines: '#050505', games: '#5a77b4' };
const memory = {}; let shown = null; history.scrollRestoration = 'manual';
function target() { const id = decodeURIComponent(location.hash.slice(1)) || 'home', e = document.getElementById(id), v = e && e.closest('.view'); return v ? { view: v.id, e: e === v ? null : e } : { view: 'home', e: null }; }
function spotOf(view, e) {
  if (!e) return 0;
  if (view === 'software' && !still) return software.top + clamp(e.offsetLeft - (small ? 0 : .06 * vw), 0, software.D);
  const top = e.getBoundingClientRect().top + scrollY; if (e.id === 'your-turn') return 1e6;
  return Math.max(0, top - (view === 'home' ? .24 : .03) * vh);
}
function travel(how, scene) {
  const { view, e } = target(), from = cam.view, first = shown === null, move = first || view !== from; shown = location.hash;
  const arrive = () => {
    if (move) {
      for (const v of $$('.view')) v.hidden = v.id !== view; cam.view = view; root.dataset.view = view; document.title = TITLES[view]; $('meta[name=theme-color]').content = SKY[view];
      cam.born = performance.now(); cam.rise = 0; cam.tx = cam.ty = cam.px = cam.py = 0; measure();
      if (view === 'software' && !e && !still) { const s = $('#software'); s.classList.remove('arrive'); void s.offsetWidth; s.classList.add('arrive'); }
    }
    const left = how === 'back' ? history.state?.y ?? (e || !move ? null : memory[view]) : null; scrollTo({ top: left ?? spotOf(view, e), behavior: move || still ? 'instant' : 'smooth' });
    if (move) { cam.y = scrollY; cam.old = null; draw(); sound.play(view); if (!first && how !== 'back') (e ? $('h2', e) : $('h1', $('#' + view)))?.focus({ preventScroll: true }); wake(); }
  };
  if (!move || first || still || !document.startViewTransition) return arrive();
  const stage = $('#' + view + ' .stage'); if (scene) scene.style.viewTransitionName = 'scene';
  const t = document.startViewTransition(() => { if (scene) { scene.style.viewTransitionName = ''; stage.style.viewTransitionName = 'scene'; } arrive(); });
  t.finished.finally(() => { stage.style.viewTransitionName = ''; }); t.ready.catch(() => {});
}
addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault(); const y = scrollY, hash = a.getAttribute('href'); memory[cam.view] = y;
  if (location.hash !== hash) { history.replaceState({ y }, ''); location.hash = hash; } station.scrollLeft = 0; scrollTo({ top: y, behavior: 'instant' }); travel('click', $('.scene', a));
});
addEventListener('hashchange', () => { station.scrollLeft = 0; if (location.hash !== shown) travel('back'); });
addEventListener('scroll', () => { memory[cam.view] = scrollY; }, { passive: true });

/* ------------------------------------------------------------------ sound: two sets of music to pick from. In each, every place plays the same tune its own way.
   Fetched only after the first click, always in step within a set, never more than two pieces in memory. */
const sound = (() => {
  const btn = $('#music'), bars = $$('i', btn), LOOP = 80, LEAD = .5, AC = window.AudioContext || window.webkitAudioContext, V = '';
  let ac = null, mixer, duck, line1, line2, ears, heard = null, t0 = 0, cur = null, ask = 0, on = true, awake = false, held = false, pick = 'acoustic'; const kept = new Map(), clips = new Map(), SETS = { acoustic: { dir: 'music/', beat: 60 / 72 }, synth: { dir: 'music/synth/', beat: 60 / 96 } }, clocks = {}, styles = $$('#band button');
  try { on = localStorage.getItem('music') !== 'off'; if (localStorage.getItem('band') in SETS) pick = localStorage.getItem('band'); } catch { /* private window: just start on */ }
  const show = () => { const v = on && awake; btn.setAttribute('aria-pressed', v); btn.title = v ? 'Music is on' : 'Music is off'; };
  function wake() {
    if (!AC) return false; if (!ac) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* older Safari */ }
      ac = new AC({ latencyHint: 'playback' }); mixer = ac.createGain(); duck = ac.createGain(); line1 = ac.createBiquadFilter(); line2 = ac.createBiquadFilter(); ears = ac.createAnalyser(); ears.fftSize = 512; ears.smoothingTimeConstant = .72; heard = new Uint8Array(256);
      line1.type = 'highpass'; line1.frequency.value = 12; line2.type = 'lowpass'; line2.frequency.value = 20000; mixer.gain.value = .85; if (held) { line1.frequency.value = 420; line2.frequency.value = 2600; } mixer.connect(line1); line1.connect(line2); line2.connect(duck); duck.connect(ears); ears.connect(ac.destination);
    }
    if (ac.state !== 'running') ac.resume().catch(() => {}); return true;
  }
  const get = (store, url) => { if (!store.has(url)) store.set(url, fetch(url).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).catch(e => { store.delete(url); throw e; })); return store.get(url); };
  async function play(view) {
    const mine = ++ask; btn.classList.remove('wait'); if (!on || !ac || (cur && cur.view === view && cur.pick === pick)) return; const chosen = pick, url = `${SETS[chosen].dir}${view}.mp3${V}`; let buf; btn.classList.add('wait'); try { buf = await get(kept, url); } catch { btn.classList.remove('wait'); return; } if (mine !== ask) return; btn.classList.remove('wait'); if (!on) return;
    const s = ac.createBufferSource(), g = ac.createGain(), now = ac.currentTime + .06, old = cur; t0 = clocks[chosen] ??= now; s.buffer = buf; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + LOOP; s.connect(g); g.connect(mixer); g.gain.setValueAtTime(0, now); g.gain.setTargetAtTime(1, now, old ? .7 : 1.1); s.start(now, LEAD + (((now - t0) % LOOP) + LOOP) % LOOP); cur = { view, s, g, pick: chosen };
    if (old) hush(old, now); for (const k of kept.keys()) if (k !== url && kept.size > 2) kept.delete(k);
  }
  const hush = (o, now) => { o.g.gain.cancelScheduledValues(now); o.g.gain.setTargetAtTime(0, now, .55); o.s.stop(now + 3.5); };
  function set(v) { on = v; try { localStorage.setItem('music', v ? 'on' : 'off'); } catch { /* fine */ } show(); if (v) { if (wake()) { duck.gain.setTargetAtTime(1, ac.currentTime, .1); play(cam.view); } } else { ask++; btn.classList.remove('wait'); if (cur) { hush(cur, ac.currentTime); cur = null; } } }
  // the small switch: each set starts from its first bar and then keeps its own time, so going back and forth loses nothing
  const mark = () => styles.forEach(b => b.setAttribute('aria-pressed', b.dataset.band === pick)); mark();
  styles.forEach(b => b.onclick = () => { pick = b.dataset.band; try { localStorage.setItem('band', pick); } catch { /* fine */ } mark(); awake = true; if (on && cur) play(cam.view); else set(true); });
  btn.onclick = () => { const playing = !!cur || btn.classList.contains('wait'); awake = true; set(!playing); }; show();
  // browsers only let a page make sound after somebody has touched it
  const first = e => { if (awake || e.target.closest?.('#music') || e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab') return; const a = e.target.closest?.('a[href]'); if (a && !a.getAttribute('href').startsWith('#')) return; awake = true; show(); if (on && wake()) setTimeout(() => play(cam.view), 120); }; addEventListener('click', first); addEventListener('keydown', first);
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (on && cur) ac.resume(); });
  let shown = 0; return {
    get on() { return on && !!cur; }, wake, ac: () => ac, clip: url => get(clips, url), play,
    beat: () => cur ? { t0, len: SETS[cur.pick].beat } : null, get synth() { return pick === 'synth'; },
    step(to, slow = .12) { if (ac) duck.gain.setTargetAtTime(to, ac.currentTime, slow); },
    hold(v) { held = v; if (!ac) return; const t = ac.currentTime; line1.frequency.setTargetAtTime(v ? 420 : 12, t, .16); line2.frequency.setTargetAtTime(v ? 2600 : 20000, t, .16); },
    out: () => ears,
    tick(now) { if (now - shown < 70) return; shown = now; if (!on || !cur || !ears) { if (btn.dataset.up) { bars.forEach(b => { b.style.transform = ''; }); btn.dataset.up = ''; } return; } btn.dataset.up = 1; ears.getByteFrequencyData(heard); [[1, 3], [3, 6], [6, 12], [12, 30]].forEach(([a, b], i) => { let m = 0; for (let k = a; k < b; k++) m = Math.max(m, heard[k]); bars[i].style.transform = `scaleY(${still ? .7 : clamp((m - 70 + i * 14) / 150, .14, 1).toFixed(2)})`; }); }
  };
})();

/* ------------------------------------------------------------------ the notch: music steps back */
{
  const mac = $('#mac'), bar = $('#notch i'), says = $('#says'), pct = $('#pct'), b = $('#speak'); let level = 1, goal = 1, timers = [], raf = 0, voice = null;
  const run = () => { cancelAnimationFrame(raf); const step = () => { level += (goal - level) * (goal < level ? .16 : .045); if (Math.abs(goal - level) < .004) level = goal; pct.textContent = Math.round(level * 100) + '%'; bar.style.setProperty('--v', level); if (level !== goal) raf = requestAnimationFrame(step); }; step(); };
  const quiet = () => { sound.step(1, .5); voice?.stop(); voice = null; mac.classList.remove('talk'); says.textContent = 'Quiet again, so it waits a moment'; b.textContent = 'Let a video speak'; timers.push(setTimeout(() => { goal = 1; says.textContent = 'Music has the room'; run(); }, 1500)); };
  b.onclick = () => { timers.forEach(clearTimeout); timers = []; if (mac.classList.contains('talk')) return quiet(); mac.classList.add('talk'); goal = .2; says.textContent = 'A video speaks, music steps back'; b.textContent = 'Stop the video'; run(); timers.push(setTimeout(quiet, 5000));
    if (sound.on) { sound.step(.2, .1); sound.clip('voice.mp3').then(buf => { if (!mac.classList.contains('talk')) return; const a = sound.ac(); voice = a.createBufferSource(); voice.buffer = buf; voice.connect(a.destination); voice.start(a.currentTime + .35); }).catch(() => {}); } };
}
/* what armor does to a basic attack: damage x 100 / (100 + armor) */
{
  const I = ['ad', 'as', 'ar'].map(i => [$(`#${i}-in`), $(`#${i}-out`)]), sum = () => {
    const [ad, as, ar] = I.map(([i]) => +i.value), hit = ad * 100 / (100 + ar);
    I[0][1].textContent = ad; I[1][1].textContent = as.toFixed(2); I[2][1].textContent = ar; $('#hit').textContent = Math.round(hit); $('#dps').textContent = Math.round(hit * as);
  }; I.forEach(([i]) => { i.oninput = sum; }); sum();
}

/* ------------------------------------------------------------------ the Mandelbrot set as carved stone, lit from below */
const fractal = (() => {
  const c = $('#fractal'), out = $('#out'), depth = $('#depth'), gl = c.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) { $('#glass').remove(); $('#go-in').remove(); $('#mandelbrot').style.paddingBottom = '14svh'; return { draw() {} }; }
  const FS = `precision highp float;uniform vec2 r,c;uniform float s,lim,aa;
  vec3 carve(vec2 px){vec2 p=(px*2.-r)/r.y,k=c+p*s,z=vec2(0.),d=vec2(0.);float n=-1.;
   for(int i=0;i<900;i++){if(float(i)>=lim)break;d=2.*vec2(z.x*d.x-z.y*d.y,z.x*d.y+z.y*d.x)+vec2(s,0.);z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+k;if(dot(z,z)>4e3){n=float(i);break;}}
   if(n<0.)return vec3(.012,.010,.009);
   float m=dot(z,z),l=log(m)*.5,mu=n+1.-log2(l/.6931),dist=sqrt(m)*l*2./length(d);
   vec2 u=vec2(z.x*d.x+z.y*d.y,z.y*d.x-z.x*d.y);u/=length(u);
   float lit=(dot(u,normalize(vec2(-.35,-1.)))+1.1)/2.1;                       /* lamps on the ground, a little to the left */
   float course=.5+.5*cos(mu*.55),far=exp(-.055*mu);
   vec3 dark=vec3(.055,.030,.016),mid=vec3(.50,.31,.17),hot=vec3(1.,.83,.58);
   vec3 col=mix(dark,mid,smoothstep(.05,.62,lit));col=mix(col,hot,pow(lit,3.2)*.95);col*=.80+.20*course;
   col*=mix(1.,.16,smoothstep(.25,1.,far));col+=vec3(1.,.62,.28)*exp(-dist*9.)*.16;
   return col;}
  void main(){vec3 a=vec3(0.);for(int i=0;i<4;i++){if(float(i)>=aa)break;vec2 o=aa<2.?vec2(0.):vec2(mod(float(i),2.)-.5,floor(float(i)/2.)-.5)*.5;a+=carve(gl_FragCoord.xy+o);}a/=aa;
   float y=gl_FragCoord.y/r.y;a*=smoothstep(0.,.13,y)*smoothstep(1.,.90,y);gl_FragColor=vec4(pow(a,vec3(.92)),1.);}`;
  const sh = (t, q) => { const x = gl.createShader(t); gl.shaderSource(x, q); gl.compileShader(x); return x; }, P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(P)); $('#glass').remove(); $('#go-in').remove(); $('#mandelbrot').style.paddingBottom = '14svh'; return { draw() {} }; }
  gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(P, n), u = { r: U('r'), c: U('c'), s: U('s'), lim: U('lim'), aa: U('aa') }, START = () => ({ x: -.66, y: 0, s: Math.max(1.28, 1.44 * c.height / c.width) });
  let v = null, raf = 0, size = '';
  const render = aa => { gl.viewport(0, 0, c.width, c.height); gl.uniform2f(u.r, c.width, c.height); gl.uniform2f(u.c, v.x, v.y); gl.uniform1f(u.s, v.s); gl.uniform1f(u.lim, clamp(170 + 62 * Math.log2(1.28 / v.s), 170, 900)); gl.uniform1f(u.aa, aa); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const draw = () => { const b = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.6), key = [b.width, b.height, d].join(); if (!b.width) return; if (key !== size) { size = key; c.width = Math.round(b.width * d); c.height = Math.round(b.height * d); v = v || START(); } render(4); };
  const say = () => { const z = START().s / v.s; out.hidden = z < 1.5; depth.textContent = z < 1.5 ? 'Tap anywhere to go closer' : v.s < 2.4e-5 ? 'As deep as this one goes' : `${Math.round(z).toLocaleString('en')} times closer`; };
  const fly = to => { cancelAnimationFrame(raf); const a = { ...v }, t0 = performance.now(), T = still ? 1 : 900, step = now => { const t = clamp((now - t0) / T), q = ease(t), s = a.s * (to.s / a.s) ** q, m = Math.abs(a.s - to.s) < 1e-9 ? q : (a.s - s) / (a.s - to.s); v = { s, x: mix(a.x, to.x, m), y: mix(a.y, to.y, m) }; render(t < 1 ? 1 : 4); if (t < 1) raf = requestAnimationFrame(step); else say(); }; raf = requestAnimationFrame(step); };
  // inside or outside the set, on the processor this time; used to keep every tap aimed at an edge
  const inside = (x, y, n) => { let a = 0, b = 0, i = 0; for (; i < n && a * a + b * b < 16; i++) { const t = a * a - b * b + x; b = 2 * a * b + y; a = t; } return i === n; };
  const edge = (x, y) => {
    const n = Math.round(clamp(240 + 80 * Math.log2(1.28 / v.s), 240, 1200)), was = inside(x, y, n);
    for (let k = 1; k <= 220; k++) for (let m = 0; m < 40; m++) {
      const q = v.s * .02 * k, u = x + q * Math.cos(m * .15708), w = y + q * Math.sin(m * .15708); if (inside(u, w, n) === was) continue;
      let a = [x, y], b = [u, w]; for (let i = 0; i < 22; i++) { const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (inside(c[0], c[1], n) === was) a = c; else b = c; } return b;
    } return [x, y];
  };
  const into = (fx, fy) => {
    if (v.s < 2.4e-5) return; const s = v.s / 3.2; let x = v.x + (fx * 2 - 1) * v.s * c.width / c.height, y = v.y - (fy * 2 - 1) * v.s; const [ex, ey] = edge(x, y);
    if (Math.hypot(ex - x, ey - y) > .45 * s) { x = ex; y = ey; } fly({ x, y, s });
  };
  c.onclick = e => { const b = c.getBoundingClientRect(); into((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); };
  c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); into(.5, .5); } }; out.onclick = () => { fly(START()); c.focus({ preventScroll: true }); };
  new ResizeObserver(() => { if (cam.view === 'machines') draw(); }).observe(c);
  return { draw };
})();

/* ------------------------------------------------------------------ the drone: its own CAD model, lit from the ground */
const drone = (() => {
  const shed = $('#hangar'); if (!shed) return { tick() {} };
  const box = $('.room', shed), c = $('canvas', box), btn = $('#apart'), lines = $('svg', box), list = $('#parts'), words = $('.txt', shed);
  // every part: how far it slides along the body and away from it when taken apart, its colour, its shine [strength, tightness, metal]
  const BONE = [.60, .55, .47], CARBON = [.022, .023, .026], IN = {
    nose: [347, 0, [.82, .155, .018], [.30, 34, 0]], battery: [313, 0, [.045, .062, .115], [.42, 46, 0]], bay: [133, 0, BONE, [.16, 18, 0]], esc: [120, 0, [.30, .31, .33], [.55, 40, .7]],
    hub: [0, 0, BONE, [.16, 18, 0]], plate: [0, 6, CARBON, [.5, 60, 0]], fairing: [0, 24, BONE, [.16, 18, 0]], cup: [0, 36, BONE, [.16, 18, 0]], cone: [-30, 36, BONE, [.16, 18, 0]],
    base: [22, 36, [.09, .09, .10], [.5, 50, .5]], copper: [22, 36, [.70, .24, .07], [.8, 30, .8]], bell: [22, 36, [.13, .13, .145], [.8, 70, .6]], shaft: [22, 36, [.55, .54, .52], [.9, 80, .9]], prop: [44, 36, [.035, .036, .040], [.7, 54, 0]],
    fc: [-20, 0, [.012, .085, .055], [.4, 40, 0]], tail: [-68, 0, BONE, [.16, 18, 0]], stand: [-156, 0, [.085, .078, .070], [.12, 14, 0]] };
  const FOV = Math.tan(13 * Math.PI / 180), FLOOR = -38, ARMS = [45, 135, 225, 315].map(a => a * Math.PI / 180);
  let gl = null, D = null, P = {}, raf = 0, W = 0, H = 0, apart = 0, goal = 0, spin = .42, lean = .05, swing = 0, vs = 0, vl = 0, held = null, key = '', state = 'idle';

  /* 4 x 4 matrices, column by column */
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const rz = a => { const s = Math.sin(a), k = Math.cos(a); return new Float32Array([k, s, 0, 0, -s, k, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const ry = a => { const s = Math.sin(a), k = Math.cos(a); return new Float32Array([k, 0, -s, 0, 0, 1, 0, 0, s, 0, k, 0, 0, 0, 0, 1]); };
  const flip = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const lens = (t, asp, n, f, ox = 0, oy = 0) => new Float32Array([1 / (t * asp), 0, 0, 0, 0, 1 / t, 0, 0, -ox, -oy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const look = (e, t) => { const z = unit([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = unit(cross([0, 0, 1], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
  const at = (m, p) => { const o = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) o[i] = m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]; return o; };

  const VS = `#version 300 es
  layout(location=0) in vec3 p;layout(location=1) in vec4 q;uniform mat4 M,V,L;uniform float mixed,slack;out vec3 w,n;out float ao;out vec4 s;
  void main(){vec3 k=vec3(q.xy,1.-abs(q.x)-abs(q.y));if(k.z<0.)k.xy=(1.-abs(k.yx))*vec2(k.x<0.?-1.:1.,k.y<0.?-1.:1.);
   vec4 a=M*vec4(p,1.);w=a.xyz;n=mat3(M)*normalize(k);ao=mix(q.z,q.w,mixed);s=L*vec4(w+normalize(n)*slack,1.);gl_Position=V*a;}`;
  const FS = `#version 300 es
  precision highp float;precision highp sampler2DShadow;in vec3 w,n;in float ao;in vec4 s;uniform vec3 eye,base,shine,k1,k2;uniform vec2 far;uniform float ground;uniform sampler2DShadow dark;out vec4 o;
  float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float open(){vec3 c=s.xyz/s.w*.5+.5;if(s.w<0.||c.z>1.||c.x<0.||c.x>1.||c.y<0.||c.y>1.)return 1.;float t=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)t+=texture(dark,vec3(c.xy+vec2(x,y)*.0011,c.z-.0007));return t/9.;}
  vec3 lamp(vec3 at,vec3 col,float r,vec3 N,vec3 E,vec3 b){vec3 d=at-w;float q=dot(d,d);d*=inversesqrt(q);float u=max(dot(N,d),0.);vec3 h=normalize(d+E);
   float g=pow(max(dot(N,h),0.),shine.y)*(shine.y+8.)*.04*shine.x*(.2+.8*pow(1.-max(dot(E,h),0.),3.));return col*(r*r/(q+r*r*.10))*u*(b*(1.-shine.z*.6)+g*mix(vec3(1.),b*1.6,shine.z));}
  void main(){vec3 E=normalize(eye-w),N=normalize(n);if(!gl_FrontFacing&&ground==0.)N=dot(N,E)<0.?-N:N;vec3 b=base;float a=ao;
   vec3 warm=vec3(1.,.60,.27),glow=vec3(1.,.66,.36);
   if(ground>0.){float r=length(w.xy);b*=.55+.9*noise(w.xy*.05)*noise(w.xy*.31+7.);a=1.-.86*exp(-max(r-84.,0.)/26.);}
   float o1=open();vec3 l=lamp(k1,warm*2.7,far.x,N,E,b)*o1*mix(1.,a,.45)+lamp(k2,glow*1.15,far.y,N,E,b)*a;
   float edge=pow(1.-max(dot(N,E),0.),3.);l+=a*(.5+.5*N.z)*(b*vec3(.055,.070,.105)+edge*vec3(.030,.042,.070)*step(ground,0.))+b*a*vec3(.10,.054,.024)*(.5-.5*N.z);
   float m=max(max(l.r,l.g),l.b)+1e-5,t=1.-exp(-m*1.3);l=mix(l/m*t,1.-exp(-l*1.3),.78);l=pow(l,vec3(1./2.2));vec3 night=vec3(.0196);
   if(ground>0.)l=mix(night,l,smoothstep(640.,40.,length(w.xy))*ground);o=vec4(max(l,night*.9),1.);}`;
  const SH = `#version 300 es
  layout(location=0) in vec3 p;uniform mat4 M,L;void main(){gl_Position=L*(M*vec4(p,1.));}`;
  function program(v, f) {
    const q = gl.createProgram(), add = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(q, x); return x; };
    const a = add(gl.VERTEX_SHADER, v), b = add(gl.FRAGMENT_SHADER, f); gl.linkProgram(q);
    if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw Error([gl.getShaderInfoLog(a), gl.getShaderInfoLog(b), gl.getProgramInfoLog(q)].join('\n'));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(q, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(q, i).name; u[k] = gl.getUniformLocation(q, k); } return { q, u };
  }
  function unpack(j) {
    const raw = Uint8Array.from(atob(j.data), x => x.charCodeAt(0)); let k = 0;
    const ints = n => { const end = k + n, o = []; while (k < end) { let x = 0, s = 1, b; do { b = raw[k++]; x += (b & 127) * s; s *= 128; } while (b & 128); o.push(x & 1 ? -(x + 1) / 2 : x / 2); } return o; };
    return j.parts.map(p => {
      const d = ints(p.p), pos = new Float32Array(d.length), run = [0, 0, 0]; d.forEach((x, i) => { run[i % 3] += x; pos[i] = run[i % 3] * j.step; });
      const q = new Int8Array(p.v * 4); for (let l = 0; l < 4; l++) { let r = 0; for (let i = 0; i < p.v; i++) { r = (r + raw[k++]) & 255; q[i * 4 + l] = l < 2 ? r << 24 >> 24 : r * 2; } }
      let r = 0; return { n: p.n, copies: p.c, pos, q, idx: Uint16Array.from(ints(p.i), x => (r += x)) };
    });
  }
  function setup() {
    gl = c.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw Error('no webgl2');
    P.main = program(VS, FS); P.shade = program(SH, '#version 300 es\nprecision mediump float;void main(){}');
    const mesh = m => {
      m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.pos, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.q, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    };
    D.parts.forEach(mesh); const R = 900; mesh(D.floor = { pos: new Float32Array([-R, -R, FLOOR, R, -R, FLOOR, R, R, FLOOR, -R, R, FLOOR]), q: new Int8Array([0, 0, 127, 127, 0, 0, 127, 127, 0, 0, 127, 127, 0, 0, 127, 127]), idx: new Uint16Array([0, 1, 2, 0, 2, 3]) });
    P.map = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, P.map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1536, 1536, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    P.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, P.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, P.map, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);
  }
  /* where everything is for the state it is in; wide screens lay the parts out sideways, tall ones upwards */
  function pose() {
    const wide = W > H * 1.15, x = apart, h = wide ? ease(clamp(x / .6)) : 0, s = ease(clamp((x - .18) / .82)), up = ease(clamp(x / .5)), asp = W / H;
    const turn = spin + (still ? 0 : -.55 * P.scroll + .10 * cam.px), e = mix(lean, wide ? .12 : .10, up * .9) + (still ? 0 : .03 * cam.py);
    const high = mix(Math.max(560, 372 / asp), wide ? Math.max(1090 / asp, 600) : Math.max(1230, 420 / asp), up), dist = high / (2 * FOV), mid = mix(188, 286, s), centre = [0, 0, 188 + 150 * up];
    const eye = [0, -dist * Math.cos(e), centre[2] + dist * Math.sin(e)], ox = wide ? mix(-.30, 0, up) : 0, oy = mix(.02, wide ? -.07 : .085, up);
    const view = mul(lens(FOV, asp, dist * .25, dist * 3, ox, oy), look(eye, centre)), body = mul(mul(move(...centre), mul(rz(swing * h), ry(-Math.PI / 2 * h))), move(0, 0, -mid));
    const k1 = [mix(-238, -360, up), mix(-214, -900, up), mix(-12, -170, up)], k2 = [mix(330, 620, up), mix(120, 60, up), mix(-6, -240, up)];
    return { wide, h, s, up, turn, view, body, eye, centre, k1, k2, far: [mix(300, 930, up), mix(330, 760, up)], reach: mix(290, 620, up) };
  }
  const place = (q, m, a, i) => { const [z, r] = IN[m], t = q.s; let M = mul(q.body, rz(q.turn + a)); M = mul(M, move(r * t, 0, z * t)); if (m === 'prop') { const [x, , y] = D.motor; M = mul(M, move(x, 0, y)); if (i & 1) M = mul(M, flip); M = mul(M, rz(.5 + i * 1.1)); M = mul(M, move(-x, 0, -y)); } return M; };
  function render() {
    const q = pose(), l1 = Math.hypot(...q.k1.map((v, i) => v - q.centre[i])), L = mul(lens(q.reach / Math.sqrt(l1 * l1 - q.reach * q.reach * .8), 1, Math.max(40, l1 - q.reach), l1 + q.reach), look(q.k1, q.centre));
    const each = f => { for (const m of D.parts) { if (q.s === 0 && (m.n === 'battery' || m.n === 'esc')) continue; const four = m.copies > 1; for (let i = 0; i < m.copies; i++) f(m, place(q, m.n, four ? (m.n === 'esc' ? i * Math.PI / 2 : ARMS[i]) : 0, i)); } };
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.fb); gl.viewport(0, 0, 1536, 1536); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(P.shade.q); gl.uniformMatrix4fv(P.shade.u.L, false, L); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    each((m, M) => { gl.uniformMatrix4fv(P.shade.u.M, false, M); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.idx.length, gl.UNSIGNED_SHORT, 0); }); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.width, c.height); gl.clearColor(.0196, .0196, .0196, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { u } = P.main; gl.useProgram(P.main.q); gl.uniformMatrix4fv(u.V, false, q.view); gl.uniformMatrix4fv(u.L, false, L); gl.uniform3fv(u.eye, q.eye); gl.uniform3fv(u.k1, q.k1); gl.uniform3fv(u.k2, q.k2); gl.uniform2fv(u.far, q.far); gl.uniform1f(u.mixed, q.s); gl.uniform1f(u.slack, mix(1.2, 2.6, q.up)); gl.uniform1i(u.dark, 0); gl.uniform1f(u.ground, 0);
    each((m, M) => { const [, , b, s] = IN[m.n]; gl.uniformMatrix4fv(u.M, false, M); gl.uniform3fv(u.base, b); gl.uniform3fv(u.shine, s); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.idx.length, gl.UNSIGNED_SHORT, 0); });
    if (q.up < 1) { gl.uniformMatrix4fv(u.M, false, move(0, 0, 0)); gl.uniform3f(u.base, .20, .165, .13); gl.uniform3f(u.shine, .1, 10, 0); gl.uniform1f(u.ground, 1 - q.up); gl.bindVertexArray(D.floor.vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); }
    label(q);
  }
  /* names: a line from each part to a word beside it. [part, where on the part, wide: where the word goes, tall: where the word goes] in mm along and across the body */
  const NAMES = [['nose', 376, 0, [723, 150], [742, 74]], ['battery', 267, 0, [580, -150], [600, 74]], ['bay', 267, 42, [404, 150], [420, 74]], ['esc', 160, 14, [276, -205], [299, 60]], ['prop', 221, 190, [262, 262], [266, 206]], ['bell', 200, 124, [190, -248], [214, 165]], ['fairing', 150, 78, [146, 262], [132, 165]], ['fc', 94, 12, [74, -150], [12, 74]], ['tail', 50, 34, [-14, 150], [-38, 74]], ['stand', 20, 60, [-146, -150], [-150, 104]]];
  function label(q) {
    const on = clamp((q.s - .8) / .2); words.style.opacity = q.wide ? 1 - clamp(q.up * 3) : 1; lines.style.opacity = list.style.opacity = on; list.classList.toggle('tall', !q.wide); if (!on) return;
    const to = p => { const o = at(q.view, p); return [(o[0] / o[3] * .5 + .5) * W, (.5 - o[1] / o[3] * .5) * H]; }, axis = z => at(q.body, [0, 0, z]).slice(0, 3);
    let d = ''; NAMES.forEach(([m, z, r, w, t], i) => {
      const [za, ra] = IN[m], A = axis(z + za), [lz, lr] = q.wide ? w : t, B = axis(lz), side = q.wide ? Math.sign(lr) : 1; let a;
      if (r > 60 && m !== 'stand') { let best = -1e9; for (const g of ARMS) { const p = to(at(q.body, [Math.cos(q.turn + g) * (r + ra), Math.sin(q.turn + g) * (r + ra), z + za])), v = q.wide ? -side * p[1] : p[0]; if (v > best) { best = v; a = p; } } }
      else a = to(q.wide ? [A[0], A[1], A[2] + side * r] : [A[0] + r, A[1], A[2]]);
      const b = to(q.wide ? [B[0], B[1], B[2] + lr] : [B[0] + lr, B[1], B[2]]), e = list.children[i];
      e.style.transform = `translate(${b[0].toFixed(1)}px,${b[1].toFixed(1)}px) translate(${q.wide ? '-50%' : '6px'},${q.wide ? (side > 0 ? '-100%' : '0') : '-50%'})`;
      d += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    }); lines.firstElementChild.setAttribute('d', d);
  }
  function size() { const b = c.getBoundingClientRect(), r = Math.min(devicePixelRatio || 1, 2), w = Math.round(b.width * r), h = Math.round(b.height * r); W = b.width; H = b.height; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; key = ''; } }
  function load() {
    if (state !== 'idle') return; state = 'loading';
    fetch('drone.json?v=196873b1').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(j => { D = { parts: unpack(j), motor: j.motor }; setup(); state = 'ready'; shed.classList.add('ready'); size(); }).catch(e => { console.warn('drone', e); state = 'flat'; shed.classList.add('flat'); });
  }
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); state = 'lost'; }); c.addEventListener('webglcontextrestored', () => { setup(); state = 'ready'; key = ''; });
  new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) load(); }, { rootMargin: '120% 0px' }).observe(box); new ResizeObserver(() => { if (state === 'ready') size(); }).observe(c);
  const turnBy = (dx, dy) => { const h = W > H * 1.15 ? ease(clamp(apart / .6)) : 0, k = 5.2 / Math.min(W, 900); spin += (dx * (1 - h) + dy * h) * k; lean = clamp(lean + dy * k * .55 * (1 - h), .015, .95); swing = clamp(swing + dx * k * .5 * h, -.8, .8); };
  c.onpointerdown = e => { if (e.button) return; held = { id: e.pointerId, x: e.clientX, y: e.clientY }; vs = vl = 0; c.setPointerCapture(e.pointerId); shed.classList.add('held', 'turned'); };
  c.onpointermove = e => { if (!held || e.pointerId !== held.id) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; held.x = e.clientX; held.y = e.clientY; turnBy(dx, dy); vs = mix(vs, dx, .5); vl = mix(vl, dy, .5); };
  c.onpointerup = c.onpointercancel = c.onlostpointercapture = () => { held = null; shed.classList.remove('held'); };
  c.onkeydown = e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k) return; e.preventDefault(); turnBy(k[0] * 26, k[1] * 26); };
  btn.onclick = () => { goal = goal ? 0 : 1; btn.textContent = goal ? 'Put it back together' : 'Take it apart'; shed.classList.toggle('open', !!goal); list.setAttribute('aria-hidden', !goal); if (goal) swing = 0; };
  return { tick(dt) {
    if (state !== 'ready') return; const b = box.getBoundingClientRect().top; if (b > vh || b + H < 0) return;
    if (!held && !still && (Math.abs(vs) > .05 || Math.abs(vl) > .05)) { turnBy(vs, vl); const f = Math.exp(-dt * 4.2); vs *= f; vl *= f; }
    if (apart !== goal) { const v = dt / 1.7; apart = still ? goal : goal > apart ? Math.min(1, apart + v) : Math.max(0, apart - v); }
    P.scroll = clamp((b + H / 2 - vh / 2) / vh, -1, 1); const k = [apart, spin, lean, swing, still ? 0 : P.scroll, cam.px, cam.py].map(x => x.toFixed(4)).join() + W + 'x' + H; if (k === key) return; key = k; render();
  } };
})();

/* ------------------------------------------------------------------ scenes in plain characters
   A port of my own ascii-engine: rays or points of light land in character cells, bright cells glow into their
   neighbours, and each cell takes the character whose ink fits the light in its four quarters. */
const type = (() => {
  const RAMP = ' .`,:;i!lI1tfjLCJUOQ0G8%B@', SPACE = ' .,:;=+*o#%@';
  const INK = Float32Array.from('0000433266008aa8977c922aa59d230054744456860034670053113300230671ba986669599579694a6aa759a8895a539a89ba7923232353355555555355494279cc789adaba9585a9a9c8a5b991968aab9988773a58b8989095cc88c88baa88bb92aa9cba99a65a88449999887799aa887899446ba663846017464866000055310036acb6a954846b9a56a96a4466dfb6885668486aa4a7935678ab6688669966f9669f558064798656559a557744aa557755c846865686335573861034', h => Math.min(1, parseInt(h, 16) / 12));
  const lum = (r, g, b) => .2126 * r + .7152 * g + .0722 * b, tone = l => Math.pow(l < 0 ? 0 : l > 1 ? 1 : l, .75), CSS = [], LET = Array.from({ length: 127 }, (_, i) => String.fromCharCode(i));
  const pack = (r, g, b) => (r * 31.99 | 0) << 10 | (g * 31.99 | 0) << 5 | (b * 31.99 | 0), css = c => CSS[c] ||= `rgb(${(c >> 10) * 8.2 | 0},${(c >> 5 & 31) * 8.2 | 0},${(c & 31) * 8.2 | 0})`;
  function grid(cols, rows, aspect) { const n = cols * rows, F = k => new Float32Array(n * k); return { cols, rows, n, aspect, rgb: F(3), q: F(4), cover: F(1), a: F(3), b: F(3), ch: new Uint8Array(n), col: new Uint16Array(n) }; }
  function clear(g) { g.rgb.fill(0); g.q.fill(0); g.cover.fill(0); }
  function light(g, cell, r, gg, b, quarter = -1) { const i = cell * 3, l = lum(r, gg, b); g.rgb[i] += r; g.rgb[i + 1] += gg; g.rgb[i + 2] += b; for (let k = 0; k < 4; k++) g.q[cell * 4 + k] += quarter < 0 ? l : k === quarter ? l * 1.9 : l * .7; }
  function blur(src, dst, g, rad, across) {
    const { cols, rows } = g, lines = across ? rows : cols, len = across ? cols : rows, step = across ? 3 : cols * 3, jump = across ? cols * 3 : 3, k = 1 / (2 * rad + 1);
    for (let l = 0; l < lines; l++) for (let ch = 0; ch < 3; ch++) { const o = l * jump + ch; let s = 0; for (let i = -rad; i < len + rad; i++) { if (i + rad < len) s += src[o + (i + rad) * step]; if (i - rad - 1 >= 0) s -= src[o + (i - rad - 1) * step]; if (i >= 0 && i < len) dst[o + i * step] = Math.max(0, s) * k; } }
  }
  function bloom(g) {
    const { rgb, a, b, q, n } = g; a.fill(0); let any = false;
    for (let i = 0; i < n; i++) { const l = lum(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]); if (l > .7) { const k = Math.min(2.5, l - .7) / l; for (let c = 0; c < 3; c++) a[i * 3 + c] = rgb[i * 3 + c] * k; any = true; } }
    if (!any) return; const ry = Math.max(1, Math.round(Math.max(g.cols, g.rows) / 70)), rx = Math.max(1, Math.round(ry / g.aspect));
    for (let p = 0; p < 3; p++) { blur(a, b, g, rx, true); blur(b, a, g, ry, false); }
    for (let i = 0; i < n; i++) { const r = a[i * 3] * 1.69, gg = a[i * 3 + 1] * 1.69, bb = a[i * 3 + 2] * 1.69; if (r + gg + bb < .002) continue; light(g, i, r, gg, bb); }
  }
  function choose(g) {
    const { rgb, q, cover, ch, col, n } = g, t = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const r = Math.min(1, rgb[i * 3]), gg = Math.min(1, rgb[i * 3 + 1]), b = Math.min(1, rgb[i * 3 + 2]), l = lum(r, gg, b), empty = cover[i] === 0;
      if (empty && l < .035) { ch[i] = 32; continue; }
      let c; if (empty) { c = SPACE.charCodeAt(Math.round(tone(l) * 11)); if (c === 32) c = 46; }
      else {
        let lo = 1, hi = 0; for (let k = 0; k < 4; k++) { t[k] = tone(q[i * 4 + k]); lo = Math.min(lo, t[k]); hi = Math.max(hi, t[k]); }
        if (hi - lo > .2) { let best = 0, err = 9; for (let k = 0; k < 95; k++) { let e = 0; for (let j = 0; j < 4; j++) { const d = t[j] - INK[k * 4 + j]; e += d * d; } if (e < err) { err = e; best = k; } } c = 32 + best; } else c = RAMP.charCodeAt(Math.round(tone(l) * 25));
      }
      ch[i] = c; const peak = Math.max(r, gg, b), k = peak > 0 ? (empty ? Math.min(1, .3 + l * 1.4) : Math.min(1, .35 + l)) / peak : 0; col[i] = pack(r * k, gg * k, b * k);
    }
  }
  /* write a word into the grid; the cells round it are left empty, as the game does */
  function word(g, c, r, s, rgb) { if (r < 0 || r >= g.rows) return; c = Math.round(c); r = Math.round(r); for (let i = -1; i <= s.length; i++) { const x = c + i; if (x < 0 || x >= g.cols) continue; const k = r * g.cols + x; g.ch[k] = i < 0 || i === s.length ? 32 : s.charCodeAt(i); g.col[k] = rgb; } }
  function draw(x, g, cw, rh, px) {
    x.font = `600 ${px}px ui-monospace,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace`; x.textBaseline = 'middle'; x.textAlign = 'center'; let last = -1;
    for (let r = 0, i = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++, i++) { const k = g.ch[i]; if (k === 32) continue; if (g.col[i] !== last) { last = g.col[i]; x.fillStyle = css(last); } x.fillText(LET[k], (c + .5) * cw, (r + .5) * rh); }
  }
  /* the size of a cell, and a canvas to match its box */
  function fitTo(c, want) { const b = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), x = c.getContext('2d'); x.font = '600 100px ui-monospace,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace'; const adv = x.measureText('M').width / 100, cols = Math.max(20, Math.round(b.width / want)), cw = b.width / cols, px = cw / adv, rows = Math.max(8, Math.round(b.height / (px * 1.12))), rh = b.height / rows; c.width = Math.round(b.width * d); c.height = Math.round(b.height * d); return { g: grid(cols, rows, cw / rh), cw, rh, px, d, x, W: b.width, H: b.height }; }
  /* java.util.Random, so the same seeds give the same skies */
  function random(seed) {
    let hi = Math.floor(seed / 16777216) ^ 0x5DE, lo = (seed % 16777216) ^ 0xECE66D, spare = null; const A = 0x5DE, B = 0xECE66D;
    const step = () => { const l = lo * B + 11, h = hi * B + lo * A + Math.floor(l / 16777216); lo = l % 16777216; hi = h % 16777216; };
    const next = bits => { step(); return bits <= 24 ? Math.floor(hi / 2 ** (24 - bits)) : hi * 2 ** (bits - 24) + Math.floor(lo / 2 ** (48 - bits)); };
    const num = () => (next(26) * 134217728 + next(27)) / 9007199254740992;
    const bell = () => { if (spare !== null) { const v = spare; spare = null; return v; } let a, b, s; do { a = 2 * num() - 1; b = 2 * num() - 1; s = a * a + b * b; } while (s >= 1 || s === 0); const m = Math.sqrt(-2 * Math.log(s) / s); spare = b * m; return a * m; };
    return { num, bell };
  }
  /* stars fixed in the sky */
  const SKY = (() => { let S = null; return () => { if (S) return S; const r = random(1612); S = new Float32Array(3200 * 6); for (let i = 0; i < 3200; i++) { const x = r.bell(), y = r.bell(), z = r.bell(), l = Math.hypot(x, y, z); S.set([x / l, y / l, z / l, Math.pow(r.num(), 2.2), r.num() * Math.PI * 2, r.num()], i * 6); } return S; }; })();
  function camera(eye, to, fov, g) {
    let fx = to[0] - eye[0], fy = to[1] - eye[1], fz = to[2] - eye[2]; let l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l; let rx = fz, rz = -fx; l = Math.hypot(rx, rz); rx /= l; rz /= l; const ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx, tan = Math.tan(fov * Math.PI / 360), tv = tan * g.rows / g.cols / g.aspect;
    return { eye, f: [fx, fy, fz], r: [rx, 0, rz], u: [ux, uy, uz], tan, tv, at(x, y, z, out) { x -= eye[0]; y -= eye[1]; z -= eye[2]; const d = x * fx + y * fy + z * fz; if (d <= 1e-6) return false; out[0] = ((x * rx + z * rz) / d / tan + 1) / 2 * g.cols; out[1] = (1 - (x * ux + y * uy + z * uz) / d / tv) / 2 * g.rows; out[2] = Math.hypot(x, y, z); return true; } };
  }
  function sky(g, cam, time, few = 1) {
    const S = SKY(), o = [0, 0, 0], e = cam.eye; for (let s = 0; s < 3200 * few; s++) { const i = s * 6; if (!cam.at(e[0] + S[i] * 1e5, e[1] + S[i + 1] * 1e5, e[2] + S[i + 2] * 1e5, o) || o[0] < 0 || o[1] < 0 || o[0] >= g.cols || o[1] >= g.rows) continue; const k = (o[1] | 0) * g.cols + (o[0] | 0); if (g.ch[k] !== 32 || g.cover[k]) continue; const b = S[i + 3] * (.8 + .2 * Math.sin(time * 1.7 + S[i + 4])), w = S[i + 5], v = (95 + 150 * Math.min(1, b * 1.4)) / 256; g.ch[k] = b > .62 ? 42 : b > .36 ? 43 : b > .1 ? 46 : 44; g.col[k] = pack(v * (.8 + .2 * w), v * .85, v * (1 - .25 * w)); }
  }
  return { grid, clear, light, bloom, choose, word, draw, fitTo, random, camera, sky, pack, lum };
})();
/* drag to turn: works for touch without stopping the page from scrolling */
function turnable(c, go, tap) {
  let h = null; c.style.touchAction = 'pan-y'; c.addEventListener('pointerdown', e => { if (e.button) return; h = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (!h || e.pointerId !== h.id) return; const dx = e.clientX - h.x, dy = e.clientY - h.y; h.x = e.clientX; h.y = e.clientY; h.far += Math.abs(dx) + Math.abs(dy); go(dx, dy); });
  c.addEventListener('pointerup', e => { if (h && h.far < 7 && tap) { const b = c.getBoundingClientRect(); tap(e.clientX - b.left, e.clientY - b.top); } h = null; }); c.addEventListener('pointercancel', () => { h = null; });
  c.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); go(k[0] * 24, k[1] * 24); } });
}
/* runs a drawing about 30 times a second while it is on screen, and never otherwise */
function whileSeen(c, view, step) {
  let seen = false, raf = 0, last = 0; const loop = now => { raf = 0; if (!seen || document.hidden || cam.view !== view) return; if (now - last > (step.calm ? 58 : 30)) { step(now / 1000, Math.min(.06, (now - last) / 1000)); last = now; } if (!still || step.again) raf = requestAnimationFrame(loop); }, go = () => { if (!raf) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(l => { seen = l[l.length - 1].isIntersecting; if (seen) go(); }, { rootMargin: '10%' }).observe(c); new ResizeObserver(() => { c.fresh = true; go(); }).observe(c); document.addEventListener('visibilitychange', go); return go;
}

/* ------------------------------------------------------------------ a ringed planet, one ray for every character */
(() => {
  const c = $('#tracer'); if (!c) return;
  const hash = (x, y, z, s) => { let h = s ^ Math.imul(x, 0x9E3779B1) ^ Math.imul(y, 0x85EBCA77) ^ Math.imul(z, 0xC2B2AE3D); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
  const value = (x, y, z, s) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = ease(x - i), b = ease(y - j), d = ease(z - k), n = (p, q, r) => hash(i + p, j + q, k + r, s); return mix(mix(mix(n(0, 0, 0), n(1, 0, 0), a), mix(n(0, 1, 0), n(1, 1, 0), a), b), mix(mix(n(0, 0, 1), n(1, 0, 1), a), mix(n(0, 1, 1), n(1, 1, 1), a), b), d); };
  const fbm = (x, y, z, s, o) => { let sum = 0, amp = .5, all = 0; for (let i = 0; i < o; i++) { sum += amp * value(x, y, z, s + i); all += amp; amp *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return sum / all; };
  const MW = 320, MH = 160, BASE = [1, .70, .40], RING = [.98, .74, .48], MOON = [.66, .68, .76], L = (l => l.map(v => v / Math.hypot(...l)))([-.86, .42, -.62]), N = (l => l.map(v => v / Math.hypot(...l)))([.26, 1, .16]);
  let map = null, bands = null, F = null, theta = .5, phi = null, spin = 0, T = 0; const out = [0, 0, 0];
  function bake() {                                                        // the gas giant's belts, storms and ovals, worked out once
    map = new Float32Array(MW * MH * 3); for (let v = 0; v < MH; v++) for (let u = 0; u < MW; u++) {
      const la = (v + .5) / MH * Math.PI - Math.PI / 2, lo = u / MW * 2 * Math.PI, x = Math.cos(la) * Math.cos(lo), y = Math.sin(la), z = Math.cos(la) * Math.sin(lo), warp = fbm(x * 2.5, y * 2.5, z * 2.5, 112, 4) - .5, fine = fbm(x * 3, y * 26, z * 3, 117, 3) - .5, oval = value(x * 5, y * 9, z * 5, 121);
      const a = clamp(.56 + Math.sin(y * 18 + warp * 6) * .26 + Math.sin(y * 43 + warp * 9) * .08 + fine * .22 + (oval > .8 ? (oval - .8) * 1.6 : 0), .05, 1), t = ease(clamp((a - .35) / .45)), dim = [.95, .72, .6]; for (let k = 0; k < 3; k++) map[(v * MW + u) * 3 + k] = a * mix(BASE[k] * dim[k], mix(BASE[k], 1, .35), t);
    }
    bands = Float32Array.from({ length: 256 }, (_, i) => { const p = i / 255; return p > .6 && p < .68 ? .08 : .5 + .3 * Math.sin(p * 14) + .2 * (value(p * 40, .5, .5, 112) - .5); });
  }
  let mx = 0, my = 0, mz = 0; const MR = .15, R0 = 1.34, R1 = 1.98;
  const ball = (ox, oy, oz, dx, dy, dz, cx, cy, cz, r) => { ox -= cx; oy -= cy; oz -= cz; const b = ox * dx + oy * dy + oz * dz, q = ox * ox + oy * oy + oz * oz - r * r, d = b * b - q; if (d < 0 || (q > 0 && b > 0)) return 1e9; const s = Math.sqrt(d); return -b - s > 1e-3 ? -b - s : -b + s > 1e-3 ? -b + s : 1e9; };
  const disc = (ox, oy, oz, dx, dy, dz) => { const q = dx * N[0] + dy * N[1] + dz * N[2]; if (Math.abs(q) < 1e-9) return 1e9; const t = -(ox * N[0] + oy * N[1] + oz * N[2]) / q; if (t < 1e-3) return 1e9; const r = Math.hypot(ox + dx * t, oy + dy * t, oz + dz * t); return r > R0 && r < R1 ? t : 1e9; };
  function ray(ox, oy, oz, dx, dy, dz) {
    const a = ball(ox, oy, oz, dx, dy, dz, 0, 0, 0, 1), b = ball(ox, oy, oz, dx, dy, dz, mx, my, mz, MR), d = disc(ox, oy, oz, dx, dy, dz), t = Math.min(a, b, d); if (t > 1e8) return false;
    const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t; let nx, ny, nz, r, g, u, rim = 0;
    if (t === a) { nx = x; ny = y; nz = z; const lo = Math.atan2(z, x) + spin, v = Math.min(MH - 1, (Math.asin(clamp(y, -1, 1)) / Math.PI + .5) * MH | 0), i = (v * MW + ((lo / 6.2831853 % 1 + 1) % 1 * MW | 0)) * 3; r = map[i]; g = map[i + 1]; u = map[i + 2]; rim = Math.pow(1 - Math.max(0, -(nx * dx + ny * dy + nz * dz)), 3); }
    else if (t === b) { nx = (x - mx) / MR; ny = (y - my) / MR; nz = (z - mz) / MR; const m = .55 + .45 * value(nx * 4, ny * 4, nz * 4, 7); r = MOON[0] * m; g = MOON[1] * m; u = MOON[2] * m; }
    else { const s = dx * N[0] + dy * N[1] + dz * N[2] < 0 ? 1 : -1; nx = N[0] * s; ny = N[1] * s; nz = N[2] * s; const m = bands[(Math.hypot(x, y, z) - R0) / (R1 - R0) * 255 | 0]; r = RING[0] * m; g = RING[1] * m; u = RING[2] * m; }
    let f = nx * L[0] + ny * L[1] + nz * L[2]; const day = Math.max(0, f + .25); if (t === d) f = Math.abs(f) * .9 + .12; f = Math.max(0, f);
    if (f > 0) { const px = x + nx * 2e-3, py = y + ny * 2e-3, pz = z + nz * 2e-3; if ((t !== a && ball(px, py, pz, L[0], L[1], L[2], 0, 0, 0, 1) < 1e8) || (t !== b && ball(px, py, pz, L[0], L[1], L[2], mx, my, mz, MR) < 1e8)) f = 0; else if (t !== d && disc(px, py, pz, L[0], L[1], L[2]) < 1e8) f *= .22; }
    const k = .07 + f * 1.95, e = rim * .6 * Math.min(1, day * 1.5); out[0] = r * k + BASE[0] * e; out[1] = g * k + BASE[1] * e; out[2] = u * k + BASE[2] * e; return true;
  }
  const step = (now, dt) => {
    if (!map) bake(); if (phi === null) phi = small ? .60 : .30; if (!F || c.fresh) { F = type.fitTo(c, small ? 6.4 : 7.2); c.fresh = false; } if (!still) { T += dt; spin += dt * .10; }
    const { g, x, cw, rh, px, d } = F, a = 1.1 + T * .16; mx = Math.cos(a) * 2.5; my = .30 * Math.sin(a); mz = Math.sin(a) * 2.5; type.clear(g);
    const far = small ? 4.75 : 4.15, eye = [Math.sin(theta) * Math.cos(phi) * far, Math.sin(phi) * far, -Math.cos(theta) * Math.cos(phi) * far], q = type.camera(eye, [0, 0, 0], 50, g), l1 = g.a, one = (u, v) => { const X = q.f[0] + q.r[0] * u + q.u[0] * v, Y = q.f[1] + q.u[1] * v, Z = q.f[2] + q.r[2] * u + q.u[2] * v, n = 1 / Math.hypot(X, Y, Z); return ray(eye[0], eye[1], eye[2], X * n, Y * n, Z * n); };
    for (let r = 0, i = 0; r < g.rows; r++) for (let k = 0; k < g.cols; k++, i++) { l1[i] = 0; if (one(((k + .5) / g.cols * 2 - 1) * q.tan, (1 - (r + .5) / g.rows * 2) * q.tv)) { g.cover[i] = 1; type.light(g, i, out[0], out[1], out[2]); l1[i] = type.lum(out[0], out[1], out[2]) + 1; } }
    // cells on an edge are looked at four times, so outlines come out as / \ ' and commas
    const { cols, rows } = g; for (let r = 0, i = 0; r < rows; r++) for (let k = 0; k < cols; k++, i++) {
      const l = l1[i]; if (!((k && Math.abs(l - l1[i - 1]) > .05) || (k < cols - 1 && Math.abs(l - l1[i + 1]) > .05) || (r && Math.abs(l - l1[i - cols]) > .05) || (r < rows - 1 && Math.abs(l - l1[i + cols]) > .05))) continue;
      let R = 0, G = 0, B = 0, hits = 0; for (let s = 0; s < 4; s++) { const h = one(((k + (s & 1 ? .75 : .25)) / cols * 2 - 1) * q.tan, (1 - (r + (s > 1 ? .75 : .25)) / rows * 2) * q.tv); g.q[i * 4 + s] = 0; if (h) { hits++; R += out[0]; G += out[1]; B += out[2]; g.q[i * 4 + s] = type.lum(out[0], out[1], out[2]); } } g.rgb[i * 3] = R / 4; g.rgb[i * 3 + 1] = G / 4; g.rgb[i * 3 + 2] = B / 4; g.cover[i] = hits / 4;
    }
    type.bloom(g); type.choose(g); type.sky(g, q, T); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, F.W, F.H); type.draw(x, g, cw, rh, px);
  };
  const go = whileSeen(c, 'software', step); turnable(c, (dx, dy) => { theta -= dx * .008; phi = clamp(phi + dy * .006, -1.2, 1.2); go(); });
})();

/* ------------------------------------------------------------------ the galaxy from Assembly of Patents: the same seed, the same stars */
(() => {
  const c = $('#galaxy'); if (!c) return; const tell = $('#star'), CORE = [6, 0, 5], T5 = type.random(340), num = T5.num, bell = T5.bell;
  const NODES = `halcyon,0,0,0,1/.95/.8,ffd98a,Throne world. The Emperor is 94, and lucid an hour a day.;corriveth,13,1,7,1/.85/.6,ff8f55,House Varkhal's junction. It strangles Thessaly's trade.;thessaly,24,-1.2,15,1/.9/.75,b99cff,Your shipyard, and the seat of House Oriel. A dead end.;lethe,21,1.8,-3,.95/.75/.6,ffe08c,Contested. You petition for it, and Varkhal says it is theirs.;caul,-12,-1,9,.75/.85/1,7fe0ff,An ice moon, held by the people who built the Gates.;vesper,-9,1.6,-13,.9/.5/.4,e8a59a,Dark for six centuries. One of twelve dead Gates.;ardent,6,.5,-8,,,A quiet transfer point between the Throne and Lethe.;morrow,30,.8,2,,,Ore-rich and lawless. Whoever plants a starbase first keeps it.;kesh,20,-.6,24,,,Frontier houses come here to hire crews.;sable,8,-.8,18,,,Dark dust lanes and good hiding. Smugglers like it.;tallow,-4,.6,20,,,Rendering yards for dead hulls.;brine,-22,.4,2,,,A salt-sea colony that pays its tithe in silence.;harrow,-20,-.5,-10,,,Farms under glass. Feeds three systems and resents all of them.;quill,-2,.9,-20,,,A scriptorium world. Copies of everything, originals of nothing.;wend,16,-.4,-16,,,Crossroads of the lower arm. Four lanes and no law.;pyre,34,.2,-10,,,A red star and a refinery belt. Good fuel, bad neighbours.;cairn,28,1.1,28,,,Markers for ships that did not come back.;orrin,-14,.7,24,,,A listening post that changes hands whenever the garrison is paid more.;ember,43,.3,8,,,A dim coal of a star.;thane,40,-.5,22,,,Seat of a house that lost its patent. The heirs still hold court.;lumen,12,.6,33,,,A bright young star that grinds optics for half the arm.;dross,0,-.4,35,,,Where Tallow sends what even Tallow cannot use.;marrow,-18,.5,37,,,Deep mines, deeper debts.;vigil,-33,.2,14,,,A watch-station facing the rim. Nobody says what it watches for.;gallow,-35,-.6,-4,,,A penal world. Its Gate opens inward far more often than outward.;sorrel,-27,.7,-24,,,Red-leafed forests under a red sun.;tarn,-10,-.3,-33,,,Black lakes. Good pilots train here, and bad ones stay.;ossuary,8,.4,-31,,,A graveyard of hulls from a war nobody recorded.;flint,26,-.7,-28,,,Hard people on a hard rock, selling arms to both sides of anything.;hollow,45,.5,-22,,,A Gate nobody admits to building.`.split(';').map(l => { const [k, x, y, z, col, ink, ...note] = l.split(','); let h = 0; for (const q of k) h = Math.imul(h, 31) + q.charCodeAt(0) | 0; h = Math.abs(h % 100) / 100; return { k, name: k[0].toUpperCase() + k.slice(1), at: [+x, +y, +z], col: col ? col.split('/').map(Number) : [1, .7 + .28 * h, .5 + .5 * h], ink: ink ? [0, 2, 4].map(i => parseInt(ink.slice(i, i + 2), 16) / 256) : [.80, .80, .88], main: !!ink, note: note.join(',') }; });
  const LANES = 'halcyon corriveth,corriveth thessaly,corriveth lethe,halcyon caul,halcyon vesper x,halcyon ardent,ardent lethe,lethe morrow,corriveth kesh,kesh sable,kesh cairn,sable tallow,tallow caul,tallow orrin,caul brine,orrin brine,brine harrow,harrow quill,quill ardent,ardent wend,quill wend,wend morrow,morrow pyre,wend pyre,pyre ember,morrow ember,ember thane,cairn thane,kesh lumen,sable lumen,lumen dross,tallow dross,dross marrow,orrin marrow,orrin vigil,brine vigil,vigil gallow,harrow gallow,gallow sorrel,harrow sorrel,sorrel tarn,quill tarn,tarn ossuary,quill ossuary,ossuary flint,wend flint,flint hollow,pyre hollow'.split(',');
  let S = null, M = 0, F = null, T = 0, neb = null, nebKey = '', pick = null; const home = { t: CORE, th: -.2505, ph: .5625, d: 112 }, v = { t: [...CORE], th: -.2505, ph: .5625, d: 112 }, goal = { ...home };
  function build() {                                                       // star for star the order the game draws its random numbers in
    S = new Float32Array(17800 * 9); const put = (x, y, z, r, g, b, k, p, w) => S.set([x, y, z, r, g, b, k, p, w], M++ * 9), star = (x, y, z, r, g, b, k) => put(x, y, z, r, g, b, k, num() * 6.28, .16 / (Math.hypot(x, z) + 8));
    for (let i = 0; i < 3000; i++) { const r = Math.abs(bell()) * 4.2, x = bell(), y = bell() * .55, z = bell(), l = Math.hypot(x, y, z), g = .84 + num() * .1, b = .55 + num() * .2; star(x / l * r, y / l * r * .6, z / l * r, 1, g, b, .2); }
    for (let i = 0; i < 9500; i++) { const arm = i % 4, r = 5 + 47 * Math.pow(num(), .85), th = arm * Math.PI / 2 + 2.2 * Math.log(r / 5) + bell() * (.13 + .5 / r), q = r + bell() * 1.1, y = bell() * (.25 + .9 * Math.exp(-r / 22)), k = num(), o = k < .08 ? [1, .45, .7] : k < .2 ? [1, .9, .65] : [.66 + num() * .15, .8, 1]; star(Math.cos(th) * q, y, Math.sin(th) * q, ...o, (.2 + num() * .25) * (arm % 2 ? .7 : 1)); }
    for (let i = 0; i < 2600; i++) { const r = Math.sqrt(num()) * 52, th = num() * Math.PI * 2; star(Math.cos(th) * r, bell() * .5, Math.sin(th) * r, .85, .8, .9, .1); }
    for (let i = 0; i < 310; i++) { const r = 6 + 42 * num(), th = (i % 4) * Math.PI / 2 + 2.2 * Math.log(r / 5) + bell() * .12; star(Math.cos(th) * r, bell() * .4, Math.sin(th) * r, .95, .97, 1, .7); }
    const by = Object.fromEntries(NODES.map(n => [n.k, n.at])); for (const l of LANES) { const [a, b, x] = l.split(' '), A = by[a], B = by[b], len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.floor(len / .36); for (let i = 1; i < n; i++) put(A[0] + (B[0] - A[0]) * i / n, A[1] + (B[1] - A[1]) * i / n, A[2] + (B[2] - A[2]) * i / n, ...(x ? [.6, .2, .18, .2, i * .9, 0] : [.3, .5, .62, .26, -1, 0])); }
  }
  const step = (now, dt) => {
    if (!S) build(); if (!F || c.fresh) { F = type.fitTo(c, small ? 6 : vw > 1500 ? 7.6 : 6.8); c.fresh = false; nebKey = ''; home.d = small ? 97 : 112; home.ph = small ? .92 : .5625; if (pick) choose(pick); else { goal.d = home.d; if (T < .2) { goal.ph = v.ph = home.ph; v.d = home.d; } } }
    if (!still) T += dt; const f = still ? 1 : 1 - Math.exp(-dt * 3.4); for (let i = 0; i < 3; i++) v.t[i] += (goal.t[i] - v.t[i]) * f; v.d *= (goal.d / v.d) ** f; v.th += (goal.th - v.th) * (still ? 1 : 1 - Math.exp(-dt * 10)); v.ph += (goal.ph - v.ph) * (still ? 1 : 1 - Math.exp(-dt * 10)); step.calm = Math.abs(goal.th - v.th) + Math.abs(goal.ph - v.ph) + Math.abs(Math.log(goal.d / v.d)) + Math.hypot(...goal.t.map((a, i) => a - v.t[i])) * .02 < .006;      // half the pace when it only twinkles
    const { g, x, cw, rh, px, d } = F, { cols, rows } = g, cp = Math.cos(v.ph), eye = [v.t[0] + Math.sin(v.th) * cp * v.d, v.t[1] + Math.sin(v.ph) * v.d, v.t[2] - Math.cos(v.th) * cp * v.d], q = type.camera(eye, v.t, 60, g), o = [0, 0, 0], dim = mix(clamp(g.n / 21000, .15, 1), 1, clamp((90 - v.d) / 56)); type.clear(g);      // fewer, larger cells each catch more stars, so each star counts for less
    const nk = [v.th, v.ph].map(a => a.toFixed(3)).join() + cols; if (nk !== nebKey) {                        // the thin violet cloud behind everything
      nebKey = nk; neb = neb && neb.length === g.n * 3 ? neb : new Float32Array(g.n * 3); for (let r = 0, i = 0; r < rows; r++) for (let k = 0; k < cols; k++, i++) { const u = ((k + .5) / cols * 2 - 1) * q.tan, w = (1 - (r + .5) / rows * 2) * q.tv; let X = q.f[0] + q.r[0] * u + q.u[0] * w, Y = q.f[1] + q.u[1] * w, Z = q.f[2] + q.r[2] * u + q.u[2] * w; const n = 1 / Math.hypot(X, Y, Z); X *= n; Y *= n; Z *= n; const s = 2.59, p = Math.sin(X * 3.1 + s + 1.7 * Math.sin(Y * 2.3 + s * 2)) + Math.sin(Y * 3.7 - s + 1.5 * Math.sin(Z * 2.9)) + Math.sin(Z * 3.3 + 1.9 * Math.sin(X * 2.1 - s)), m = Math.max(0, .07 * p + .035 * Math.sin(X * 23 + 5 * Math.sin(Y * 17)) + .03 * Math.sin(Z * 31 + 4 * Math.sin(X * 19))) * 3.2, e = m * m * .75, h = .5 + .5 * Math.sin(X * 2.1 + Z * 1.7 + s); neb[i * 3] = e * mix(.4, .6, h); neb[i * 3 + 1] = e * mix(.22, .4, h); neb[i * 3 + 2] = e * mix(.6, .22, h); }
    }
    for (let i = 0; i < g.n; i++) if (neb[i * 3 + 2] + neb[i * 3] > .02) type.light(g, i, neb[i * 3], neb[i * 3 + 1], neb[i * 3 + 2]);
    for (let i = 0; i < M; i++) {
      const k = i * 9; let X = S[k], Y = S[k + 1], Z = S[k + 2]; const w = S[k + 8]; if (w) { const a = w * T, s = Math.sin(a), e = Math.cos(a), t = X * e - Z * s; Z = X * s + Z * e + CORE[2]; X = t + CORE[0]; }
      if (!q.at(X, Y, Z, o) || o[0] < 0 || o[1] < 0 || o[0] >= cols || o[1] >= rows) continue; const a = dim * S[k + 6] * (S[k + 7] < 0 ? 1 : .72 + .28 * Math.sin(T * 2.6 + S[k + 7])) * clamp(105 / o[2], .35, 3), C = o[0] | 0, R = o[1] | 0; type.light(g, R * cols + C, S[k + 3] * a, S[k + 4] * a, S[k + 5] * a, (o[1] - R >= .5 ? 2 : 0) + (o[0] - C >= .5 ? 1 : 0));
    }
    for (const n of NODES) { n.seen = q.at(...n.at, o) && o[0] > 0 && o[1] > 0 && o[0] < cols && o[1] < rows; if (!n.seen) continue; n.x = o[0]; n.y = o[1]; n.far = o[2]; const R = (n.main ? .6 : .42) / o[2] / q.tan * cols / 2, V = R * g.aspect; for (let r = Math.floor(n.y - V); r <= n.y + V; r++) for (let k = Math.floor(n.x - R); k <= n.x + R; k++) { if (r < 0 || k < 0 || r >= rows || k >= cols) continue; let hit = 0; for (let s = 0; s < 4; s++) { const a = (k + (s & 1 ? .75 : .25) - n.x) / Math.max(R, .35), b = (r + (s > 1 ? .75 : .25) - n.y) / Math.max(V, .35), i = r * cols + k; const inn = a * a + b * b < 1; hit += inn; if (inn) g.q[i * 4 + s] = 1.6; } if (hit) { const i = r * cols + k; g.cover[i] = hit / 4; for (let s = 0; s < 3; s++) g.rgb[i * 3 + s] = n.col[s] * 1.6 * hit / 4; } } }
    type.bloom(g); type.choose(g); type.sky(g, q, T, .7);
    const used = []; for (const n of [...NODES].sort((a, b) => (b === pick) - (a === pick) || b.main - a.main || a.far - b.far)) { n.box = null; if (!n.seen || (cols < 90 && !n.main && n !== pick)) continue; const w = n === pick ? `> ${n.name} <` : n.name, C = Math.round(Math.min(n.x + 2, cols - w.length - 1)), R = Math.round(n.y - .5); if (used.some(u => u[1] === R && C < u[0] + u[2] + 2 && C + w.length + 2 > u[0])) continue; used.push([C, R, w.length]); type.word(g, C, R, w, type.pack(...n.ink)); n.box = [C * cw, R * rh, w.length * cw, rh]; }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, F.W, F.H); type.draw(x, g, cw, rh, px);
  };
  function choose(n) { pick = n; if (n) { goal.t = n.at; goal.d = 34; tell.innerHTML = ''; const b = document.createElement('b'); b.textContent = n.name; tell.append(b, ' ' + n.note); } else { goal.t = home.t; goal.d = home.d; tell.textContent = 'Drag to turn it, or pick a name to go there.'; } go(); }
  const go = whileSeen(c, 'games', step); choose(null);
  turnable(c, (dx, dy) => { goal.th -= dx * .006; goal.ph = clamp(goal.ph + dy * .005, -1.35, 1.35); go(); }, (x, y) => { let best = null, d = 30; for (const n of NODES) { if (!n.seen) continue; const b = n.box, q = Math.min(Math.hypot(n.x * F.cw - x, n.y * F.rh - y), b ? Math.hypot(Math.max(b[0] - x, 0, x - b[0] - b[2]), Math.max(b[1] - y, 0, y - b[1] - b[3])) : 99); if (q < d) { d = q; best = n; } } choose(best === pick ? null : best); });
  c.addEventListener('keydown', e => { if (e.key === 'Enter') { const m = NODES.filter(n => n.main), i = m.indexOf(pick); choose(m[i + 1] || null); } if (e.key === 'Escape') choose(null); });
})();


/* ------------------------------------------------------------------ Plein Air, in small: paint notes on the sky and hear them */
(() => {
  const c = $('#brush'); if (!c) return; const x = c.getContext('2d'), play = $('#perform'), wipe = $('#wipe'), pots = $$('#pots button'), COLS = 16, ROWS = [78, 76, 74, 71, 69, 66, 64, 62], NAMES = ['F sharp', 'E', 'D', 'B', 'A', 'F sharp', 'E', 'D'];
  const PAINT = [['#c26a2b', '#eba35c', '#8a4218'], ['#dba324', '#f6d571', '#a8740f'], ['#5f7d2c', '#9db859', '#37511a']].map(p => p.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)))), SET = ['guitar', 'chimes', 'marimba'];
  const MAP = { guitar: [[62.08, .12, 1.5], [66.03, 1.65, 1.5], [70, 3.18, 1.5], [77, 4.71, 1.3]], marimba: [[59.03, 6.04, 1], [65, 7.07, 1], [72.05, 8.1, 1], [78.98, 9.13, 1]], chimes: [[62.1, 10.16, 2], [68, 12.19, 2], [74, 14.22, 2], [80.05, 16.25, 2]] };
  let notes = [[0, 0, 3, 0], [1, 3, 1, 0], [2, 4, 2, 0], [4, 6, 2, 0], [3, 8, 2, 0], [2, 10, 2, 0], [1, 12, 4, 0], [7, 0, 2, 2], [5, 2, 2, 2], [6, 4, 2, 2], [4, 6, 1, 2], [7, 8, 2, 2], [5, 11, 1, 2], [6, 12, 2, 2], [0, 14, 2, 1], [2, 7, 1, 1]].map(([r, t, l, p], i) => ({ r, t, l, p, s: i * 7 + 3 }));
  let W = 0, H = 0, D = 1, pot = 0, on = false, from = 0, sent = 0, held = null, buf = null, cur = [0, 0], shown = false; const ready = () => small ? 'Play it' : 'Play the painting'; const shots = new Map(), STEP = 60 / 72 / 2;
  /* one stroke, pixel by pixel, as Plein Air paints it: grooves run along it, paint is thick at the rim, and it ends ragged */
  const RND = Float32Array.from({ length: 4096 }, (_, i) => { let h = Math.imul(i + 11, 0x9E3779B1); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); return ((h ^ h >>> 13) >>> 0) / 4294967296; }), rnd = (a, b, k) => RND[(a * 157 + b * 911 + k * 389) & 4095], sm = (a, b, v) => ease(clamp((v - a) / (b - a)));
  const noise = (a, b, k) => { const i = Math.floor(a), j = Math.floor(b), u = ease(a - i), v = ease(b - j); return (rnd(i, j, k) * (1 - u) + rnd(i + 1, j, k) * u) * (1 - v) + (rnd(i, j + 1, k) * (1 - u) + rnd(i + 1, j + 1, k) * u) * v; };
  function stroke(w, h, [b, l, k], seed) {
    const pad = Math.ceil(4 * D), IW = Math.round(w * D) + pad * 2, IH = Math.round(h * D) + pad * 2, cw = IW - pad * 2, r = (IH - pad * 2) / 2, T = new Float32Array(IW * IH), A = new Float32Array(IW * IH), cap = Math.min(r * 1.05, cw * .5), tail = Math.min(r * 1.5, cw * .36);
    for (let y = 0; y < IH; y++) { const v = y - pad + .5 - r, e = cw - tail * (.08 + .62 * noise(v / (3.6 * D) + 9, seed, 8) ** 2 + .42 * noise(v / (1.5 * D) + 40, seed, 7) ** 2) - tail * .25 * Math.min(1.3, Math.abs(v) / r) ** 2.4;
      for (let q = 0; q < IW; q++) { const u = q - pad + .5; let hh = r * (.93 + .07 * noise(u / (r * 1.4), seed, 5)); if (u < cap) { const t = 1 - Math.max(0, u) / cap; hh *= Math.sqrt(Math.max(0, 1 - t * t * .96)); } const d = (hh - Math.abs(v)) / D; if (d < -.8) continue; let a = sm(-.5, .64, d) * (u < 0 ? sm(-1.6 * D, .4 * D, u) : 1); if (u > e - 2.2 * D) a *= 1 - sm(-2.2 * D, 1.6 * D, u - e); if (a <= 0) continue; const z = (d - 1.7) / 1.35, i = y * IW + q; A[i] = a; T[i] = a * (.55 + .34 * noise(u / (26 * D) + seed, v / (1.15 * D) + 60, 9) + .41 * noise(u / (60 * D) + seed, v / (2.7 * D) + 30, 10) + (d < 6 ? Math.exp(-z * z) * .62 : 0) + .32 * (1 - sm(0, cw * .6, u))); } }
    const im = new ImageData(IW, IH), o = im.data, sy = Math.round(1.6 * D), sx = Math.round(1.1 * D);
    for (let y = 1; y < IH - 1; y++) for (let q = 1; q < IW - 1; q++) { const i = y * IW + q, a = A[i], sh = y >= sy && q >= sx ? A[i - sy * IW - sx] * .3 * (1 - a) : 0; if (a < .004 && sh < .004) continue; const s = clamp((-(T[i + 1] - T[i - 1]) * .31 - (T[i + IW] - T[i - IW]) * .5) * 2.1 * Math.sqrt(D), -.42, .62), m = clamp((noise(q / (70 * D) + seed, y / (2.2 * D), 12) - .42 + .25 * (T[i] - .9)) * 1.25, -1, 1), t = m > 0 ? l : k, f = Math.abs(m) * .75, C = [0, 1, 2].map(j => { const v = b[j] + (t[j] - b[j]) * f; return s > 0 ? v + ([255, 250, 238][j] - v) * s * .7 : v * (1 + s * 1.05); }), al = a + sh; for (let j = 0; j < 3; j++) o[i * 4 + j] = C[j] * a / al; o[i * 4 + 3] = al * 255; }
    const cv = document.createElement('canvas'); cv.width = IW; cv.height = IH; cv.getContext('2d').putImageData(im, 0, 0); return { cv, pad: pad / D, w: IW / D, h: IH / D };
  }
  const box = () => ({ x: W * .02, y: H * .04, w: W * .96, h: H * .72 }), cell = () => { const b = box(); return [b.w / COLS, b.h / ROWS.length]; };
  const shot = (n, w, h) => { const k = [n.p, n.s, w.toFixed(1), h.toFixed(1), D].join(); if (!shots.has(k)) { if (shots.size > 160) shots.clear(); shots.set(k, stroke(w, h, PAINT[n.p], n.s)); } return shots.get(k); };
  const where = () => { const a = sound.ac(); return on && a ? (a.currentTime - from) / STEP : -1; };
  function draw() {
    const [cw, ch] = cell(), b = box(), at = where(), head = at >= 0 ? at % COLS : -1; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H);
    x.fillStyle = 'rgba(28,34,24,.13)'; for (let i = 0; i <= COLS; i += 4) x.fillRect(b.x + i * cw, b.y, 1, b.h);
    for (const n of notes) { const w = Math.max(ch * .8, n.l * cw - 3), h = ch * .62, s = shot(n, w, h), y = b.y + (n.r + .5) * ch - h / 2, lit = head >= n.t && head < n.t + n.l; if (lit) { x.save(); x.shadowColor = '#fffbe0'; x.shadowBlur = 16; } x.drawImage(s.cv, b.x + n.t * cw + 1 - s.pad, y - s.pad - (lit ? 1.5 : 0), s.w, s.h); if (lit) x.restore(); }
    if (head >= 0) { x.fillStyle = '#1c2218'; x.fillRect(b.x + head * cw, b.y - 6, 2, b.h + 12); }
    if (shown) { x.strokeStyle = '#1c2218'; x.lineWidth = 2; x.strokeRect(b.x + cur[1] * cw, b.y + cur[0] * ch, cw, ch); }
  }
  async function load() { if (!buf) buf = await sound.clip('notes.mp3'); return buf; }
  function ring(n, when = 0, dur = 9) { const a = sound.ac(); if (!a || !buf) return; const m = ROWS[n.r] - (n.p === 2 ? 0 : 0), z = MAP[SET[n.p]].reduce((p, q) => Math.abs(q[0] - m) < Math.abs(p[0] - m) ? q : p), s = a.createBufferSource(), g = a.createGain(), t = Math.max(a.currentTime, when); s.buffer = buf; s.playbackRate.value = 2 ** ((m - z[0]) / 12); g.gain.setValueAtTime(n.p === 1 ? 1.5 : 1.9, t); g.gain.setTargetAtTime(0, t + Math.max(.25, dur), .16); s.connect(g); g.connect(a.destination); s.start(t, z[1], z[2]); }
  const pump = () => { const a = sound.ac(); if (!on || !a) return; while (from + sent * STEP < a.currentTime + .14) { const k = sent % COLS, t = from + sent * STEP; if (t > a.currentTime - .05) for (const n of notes) if (n.t === k) ring(n, t, n.l * STEP); sent++; } };
  async function start() { if (!sound.wake()) return; play.textContent = 'Loading'; try { await load(); } catch { play.textContent = ready(); return; } const a = sound.ac(), b = sound.beat(); from = b ? b.t0 + Math.ceil((a.currentTime + .1 - b.t0) / b.len) * b.len : a.currentTime + .12; sent = 0; on = true; sound.step(sound.synth ? 0 : .45, .3); play.textContent = 'Stop'; go(); }
  function stop() { if (!on) return; on = false; sound.step(1, .5); play.textContent = ready(); go(); }
  play.onclick = () => on ? stop() : start(); wipe.onclick = () => { notes = []; go(); }; pots.forEach((p, i) => { p.onclick = () => { pot = i; pots.forEach(q => q.setAttribute('aria-pressed', q === p)); }; });
  const spot = e => { const r = c.getBoundingClientRect(), b = box(), [cw, ch] = cell(); return [clamp(Math.floor((e.clientY - r.top - b.y) / ch), 0, ROWS.length - 1), clamp(Math.floor((e.clientX - r.left - b.x) / cw), 0, COLS - 1), e.clientY - r.top < b.y + b.h + 8]; };
  const add = (r, t) => { const n = { r, t, l: 1, p: pot, s: Math.random() * 900 | 0 }; notes.push(n); if (sound.wake()) load().then(() => { if (!on) ring(n, 0, .5); }).catch(() => {}); return n; };
  c.addEventListener('pointerdown', e => { if (e.button) return; const [r, t, inn] = spot(e); if (!inn) return; const hit = notes.findIndex(n => n.r === r && t >= n.t && t < n.t + n.l && n.p === pot); c.setPointerCapture(e.pointerId); if (hit >= 0) { notes.splice(hit, 1); held = null; } else held = { id: e.pointerId, n: add(r, t) }; go(); });
  c.addEventListener('pointermove', e => { if (!held || e.pointerId !== held.id) return; const [r, t] = spot(e), n = held.n; if (r === n.r) { if (t >= n.t) n.l = Math.max(n.l, t - n.t + 1); } else if (t >= n.t) { n.l = Math.max(1, Math.min(n.l, t - n.t || 1)); held.n = add(r, t); } go(); }); c.addEventListener('pointerup', () => { held = null; }); c.addEventListener('pointercancel', () => { held = null; });
  c.addEventListener('focus', () => { shown = c.matches(':focus-visible'); go(); }); c.addEventListener('blur', () => { shown = false; go(); });
  c.addEventListener('keydown', e => { const k = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (k) { e.preventDefault(); shown = true; cur = [clamp(cur[0] + k[0], 0, 7), clamp(cur[1] + k[1], 0, 15)]; go(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const i = notes.findIndex(n => n.r === cur[0] && cur[1] >= n.t && cur[1] < n.t + n.l); i >= 0 ? notes.splice(i, 1) : add(...cur); go(); } });
  const step = () => { const b = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (b.width !== W || b.height !== H || d !== D || c.fresh) { W = b.width; H = b.height; D = d; c.width = Math.round(W * d); c.height = Math.round(H * d); c.fresh = false; if (!on) play.textContent = ready(); } draw(); step.again = on; }; const go = whileSeen(c, 'software', step);
  new IntersectionObserver(l => { if (!l[l.length - 1].isIntersecting) stop(); }).observe(c); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }); setInterval(pump, 40);
})();

/* ------------------------------------------------------------------ Afar, in small: every satellite on the public list, on its own orbit.
   satellites.bin: three whole numbers (how many, how many are Starlink, when), then orbits a day for each, then five 16 bit numbers for each:
   eccentricity, tilt, node, perigee, place in the orbit. Starlink comes first and the Space Station last. */
(() => {
  const c = $('#globe'); if (!c) return; const box = $('#above'), tally = $('#tally'), iss = $('#iss'), less = $('#less'), back = $('#back-off'), D = Math.PI / 180, SPEED = 120, J2 = 1.5 * 1.08262668e-3;
  let gl = null, P, Q, sky = null, N = 0, S = 0, all = true, yaw = null, tilt = .42, far = 0, goal = 0, T = 0, W = 0, H = 0, dead = false; const born = Date.now(), pics = [];
  const FAR = 14, orbit = (n, e, i) => { const a = Math.cbrt(398600.4418 / (n * 2 * Math.PI / 86400) ** 2) / 6378.137; return [a, J2 / (a * (1 - e * e)) ** 2 * n]; };   // size in Earth radii, and how fast Earth's bulge swings the orbit round
  const POINT = `#version 300 es
  layout(location=0) in float n;layout(location=1) in vec2 k;layout(location=2) in vec3 g;uniform vec3 eye,r,u,f,sun;uniform vec2 lens;uniform float t,size;out float lit;
  const float TAU=6.2831853;void main(){float e=k.x,i=k.y*3.14159265,q=n*TAU/86400.,a=pow(398600.4418/(q*q),1./3.)/6378.137,j=${J2.toExponential(6)}/pow(a*(1.-e*e),2.)*n*t;
   float O=(g.x-j*cos(i))*TAU,w=(g.y+j*(2.-2.5*sin(i)*sin(i)))*TAU,m=fract(g.z+n*t)*TAU,E=e>.6?3.14159265:m;for(int s=0;s<7;s++)E-=(E-e*sin(E)-m)/(1.-e*cos(E));
   vec2 p=a*vec2(cos(E)-e,sqrt(1.-e*e)*sin(E));p=vec2(p.x*cos(w)-p.y*sin(w),p.x*sin(w)+p.y*cos(w));vec3 x=vec3(p.x*cos(O)-p.y*cos(i)*sin(O),p.x*sin(O)+p.y*cos(i)*cos(O),p.y*sin(i));
   vec3 d=x-eye,h=normalize(d);float b=dot(eye,h),hit=b*b-dot(eye,eye)+1.;bool gone=hit>0.&&-b-sqrt(max(hit,0.))<length(d);
   float s=dot(x,sun);lit=s<0.&&length(x-s*sun)<1.?.34:1.;float z=dot(d,f);gl_Position=gone||z<.1?vec4(2.,2.,2.,1.):vec4(dot(d,r)*lens.x,dot(d,u)*lens.y,0.,z);gl_PointSize=size;}`;
  const DOT = `#version 300 es
  precision highp float;uniform vec3 tint;in float lit;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(tint*lit*smoothstep(1.,.35,d),0.);}`;
  const FLAT = `#version 300 es
  layout(location=0) in vec2 a;out vec2 p;void main(){p=a;gl_Position=vec4(a,0.,1.);}`;
  const BALL = `#version 300 es
  precision highp float;in vec2 p;uniform vec3 eye,r,u,f,sun;uniform vec2 lens;uniform float turn;uniform sampler2D day,night;out vec4 o;
  void main(){vec3 d=normalize(f+r*p.x/lens.x+u*p.y/lens.y);float b=dot(eye,d),q=dot(eye,eye)-b*b;vec3 near=eye-d*b;
   float side=smoothstep(-.35,.5,dot(normalize(near),sun)),halo=q>1.?exp(-(sqrt(q)-1.)*26.)*side:0.;vec3 col=vec3(.20,.42,.85)*halo*.75;
   float cover=clamp((1.-q)/max(fwidth(q),1e-5)+.5,0.,1.);
   if(cover>0.){vec3 n=normalize(eye+d*(-b-sqrt(max(1.-q,0.))));float l=atan(n.y,n.x)-turn,v=.5-asin(clamp(n.z,-1.,1.))/3.14159265,x=fract(l/6.2831853+.5),y=fract(l/6.2831853)+.5;vec2 at=vec2(fwidth(x)<fwidth(y)?x:y,v);
    vec3 A=texture(day,at).rgb,B=texture(night,at).rgb;A=A*A;B=B*B;float s=dot(n,sun),up=max(-dot(n,d),0.),sea=smoothstep(.10,.02,max(A.r,A.g));A+=vec3(.012,.045,.12)*sea;
    vec3 h=normalize(sun-d);vec3 g=A*(max(s,0.)*2.1+.01)+vec3(1.,.93,.8)*pow(max(dot(n,h),0.),60.)*sea*.35*step(0.,s)+B*smoothstep(.08,-.16,s)*1.5;
    g+=vec3(.22,.44,.9)*pow(1.-up,3.)*smoothstep(-.2,.5,s)*.8;col=mix(col,g,cover);}
   o=vec4(sqrt(1.-exp(-col*1.35)),1.);}`;
  const program = (a, b) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return new Proxy({ p }, { get: (o, k) => k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k)) }); };
  const say = () => { if (N) tally.textContent = (all ? N : N - S).toLocaleString('en'); less.textContent = all ? 'Hide Starlink' : 'Show Starlink'; back.textContent = goal ? 'Come closer' : 'Step back'; };
  function start() {
    gl = c.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) throw Error('no WebGL 2');
    P = program(POINT, DOT); Q = program(FLAT, BALL); sky = [gl.createVertexArray(), gl.createVertexArray()];
    gl.bindVertexArray(sky[0]); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ['earth.webp', 'night.webp'].forEach((src, i) => {
      const t = pics[i] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([4, 6, 16, 255]));
      const m = new Image(); m.onload = () => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); go(); }; m.src = src;
    });
    fetch('satellites.bin').then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => {
      const [count, star, when] = new Uint32Array(b, 0, 3), n = new Float32Array(b, 12, count), q = new Uint16Array(b, 12 + 4 * count, 5 * count), a = new Float32Array(count * 5), days = (born / 1000 - when) / 86400, part = x => x - Math.floor(x);
      for (let i = 0; i < count; i++) {                                    // bring everybody up to this moment
        const e = q[i * 5] / 65535, k = q[i * 5 + 1] / 65535, s = Math.sin(k * Math.PI), [, j] = orbit(n[i], e); a.set([e, k, part(q[i * 5 + 2] / 65536 - j * Math.cos(k * Math.PI) * days), part(q[i * 5 + 3] / 65536 + j * (2 - 2.5 * s * s) * days), part(q[i * 5 + 4] / 65536 + n[i] * days)], i * 5);
      }
      gl.bindVertexArray(sky[1]); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, n, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); [1, 2].forEach(i => gl.enableVertexAttribArray(i)); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 20, 8);
      N = count; S = star; iss.at = [n[N - 1], ...a.subarray((N - 1) * 5)]; say(); go();
    }).catch(() => { tally.parentNode.hidden = less.hidden = true; });
  }
  // the Space Station once more, on the processor, to hang its name on
  const station = t => { const [n, e, k, o, w, m] = iss.at, i = k * Math.PI, [a, j] = orbit(n, e), O = (o - j * Math.cos(i) * t) * 2 * Math.PI, v = (w + j * (2 - 2.5 * Math.sin(i) ** 2) * t + m + n * t) * 2 * Math.PI, x = a * Math.cos(v), y = a * Math.sin(v); return [x * Math.cos(O) - y * Math.cos(i) * Math.sin(O), x * Math.sin(O) + y * Math.cos(i) * Math.cos(O), y * Math.sin(i)]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const step = (now, dt) => {
    if (dead) return; if (!gl) try { start(); } catch (e) { console.warn(e.message); dead = true; box.classList.add('bare'); return; }
    const b = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!b.width) return; if (c.fresh || W !== b.width || H !== b.height) { W = b.width; H = b.height; c.width = Math.round(W * d); c.height = Math.round(H * d); c.fresh = false; }
    if (!still) T += dt * SPEED; far = still ? goal : far + (goal - far) * (1 - Math.exp(-dt * 4)); if (Math.abs(goal - far) < .001) far = goal;
    const day = (born / 1000 + T) / 86400 - 10957.5, turn = (280.46061837 + 360.98564736629 * day) % 360 * D, g = (357.528 + .9856003 * day) * D, l = (280.46 + .9856474 * day + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * D, sun = [Math.cos(l), Math.sin(l) * Math.cos(23.439 * D), Math.sin(l) * Math.sin(23.439 * D)];
    if (yaw === null) yaw = Math.atan2(sun[1], sun[0]) - .75;             // start where day meets night
    const f = [-Math.cos(yaw) * Math.cos(tilt), -Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt)], r = [-Math.sin(yaw), Math.cos(yaw), 0], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], eye = f.map(v => -v * FAR);
    const half = Math.min(W, H) / 2, z = mix(half * .66, half * .125, ease(far)) * FAR, lens = [z / (W / 2), z / (H / 2)];             // near: Earth and the low orbits. Far: out past the ring of TV satellites
    const set = p => { gl.useProgram(p.p); gl.uniform3fv(p.eye, eye); gl.uniform3fv(p.r, r); gl.uniform3fv(p.u, u); gl.uniform3fv(p.f, f); gl.uniform3fv(p.sun, sun); gl.uniform2fv(p.lens, lens); };
    gl.viewport(0, 0, c.width, c.height); gl.disable(gl.BLEND); set(Q); gl.uniform1f(Q.turn, turn); gl.uniform1i(Q.day, 0); gl.uniform1i(Q.night, 1); pics.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.bindVertexArray(sky[0]); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
    if (N) {
      const t = T / 86400; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); set(P); gl.uniform1f(P.t, t); gl.bindVertexArray(sky[1]); const some = (col, size, from, n) => { gl.uniform3fv(P.tint, col); gl.uniform1f(P.size, size * d * (1 - .3 * far)); gl.drawArrays(gl.POINTS, from, n); };
      if (all) some([.36, .50, .78], 2, 0, S); some([.95, .86, .66], 2.3, S, N - S - 1); some([1, 1, 1], 6.5, N - 1, 1);
      const s = station(t), v = s.map((q, i) => q - eye[i]), k = dot(v, f), x = W / 2 + dot(v, r) * z / k, y = H / 2 - dot(v, u) * z / k, L = Math.hypot(...v), h = -dot(eye, v) / L, q = h * h - FAR * FAR + 1;
      iss.style.opacity = +(!(q > 0 && h - Math.sqrt(q) < L) && goal === 0 && far < .1); iss.style.transform = `translate(${(x > W - 130 ? x - 9 - iss.offsetWidth : x + 9).toFixed(1)}px,${(y - 11).toFixed(1)}px)`;
    }
    step.again = far !== goal;
  };
  const go = whileSeen(c, 'software', step); turnable(c, (dx, dy) => { yaw -= dx * .008; tilt = clamp(tilt + dy * .006, -1.4, 1.4); go(); });
  less.onclick = () => { all = !all; say(); go(); }; back.onclick = () => { goal = 1 - goal; say(); go(); };
})();

/* ------------------------------------------------------------------ 54 liquids: the ones with both numbers in the coolant project's NIST table */
(() => {
  const box = $('#liquids'); if (!box) return; const DATA = [["Fluoroethane",-37,0.11],["R-1234yf",-30,0.065],["Dimethyl ether",-25,0.148],["R-1234ze(E)",-19,0.076],["R-245fa",15,0.089],["Diethyl ether",36,0.125],["2,3-dimethyl-1-butene",56,0.106],["2,3-dimethylbutane",58,0.1],["2-methylpentane",60,0.105],["3-methylpentane",63,0.107],["Hex-1-ene",63,0.116],["Methanol",65,0.192],["Diisopropyl ether",68,0.107],["Hexane",69,0.117],["Methylcyclopentane",72,0.115],["2,3-dimethyl-2-butene",73,0.123],["Ethyl acetate",77,0.141],["Ethanol",78,0.165],["Cyclohexane-d12",79,0.11],["Benzene-d6",79,0.132],["Benzene",80,0.14],["Butanone",80,0.148],["Cyclohexane",81,0.117],["Acetonitrile",82,0.195],["Cyclohexene",83,0.128],["3-thiapentane",92,0.14],["Isooctane",99,0.095],["Ethyl propanoate",99,0.138],["Methylcyclohexane",101,0.106],["Methyl butanoate",102,0.139],["Toluene",110,0.13],["Toluene-d8",110,0.125],["Ethyl butanoate",121,0.136],["Tetrahydrothiophene",121,0.115],["Oct-1-ene",121,0.124],["Octane",126,0.126],["Methyl pentanoate",127,0.137],["Ethylbenzene",136,0.128],["1,4-dimethylbenzene",138,0.128],["1,3-dimethylbenzene",139,0.13],["2-methoxyethyl ethanoate",142,0.156],["1,2-dimethylbenzene",144,0.13],["Ethyl pentanoate",146,0.136],["Isopropylbenzene",152,0.12],["Ethyl hexanoate",167,0.138],["1,2,4-trimethylbenzene",169,0.128],["Pentanoic acid",186,0.141],["Ethyl heptanoate",187,0.137],["Dimethyl sulfoxide",189,0.186],["Octan-1-ol",195,0.154],["Ethylene glycol",197,0.247],["2-ethylhexyl acetate",199,0.129],["Diethyl butanedioate",218,0.148],["Glycerol",290,0.284]];
  const NS = 'http://www.w3.org/2000/svg', svg = $('svg', box), out = $('#liquid'), make = (t, a, p = svg) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; }, X0 = -50, X1 = 310, Y0 = .04, Y1 = .30, NAMED = { 'Ethylene glycol': [-12, 5, 'end'], Glycerol: [-12, 5, 'end'], Ethanol: [12, 5, 'start'], 'R-1234yf': [-6, 21, 'start'] };
  let dots = [], at = -1, W = 0, H = 0; const say = i => { at = i; dots.forEach((d, k) => d.c.classList.toggle('on', k === i)); if (i < 0) { out.textContent = 'Pick a dot to see which liquid it is.'; return; } const [n, b, k] = DATA[i]; out.textContent = ''; const s = document.createElement('b'); s.textContent = n; out.append(s, ` boils at ${b < 0 ? '−' + -b : b} °C and conducts ${k.toFixed(3)} W/mK.`); };
  function lay() {
    W = svg.clientWidth; H = svg.clientHeight; if (!W) return; svg.replaceChildren(); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const L = 44, R = 14, T = 12, B = 30, x = v => L + (v - X0) / (X1 - X0) * (W - L - R), y = v => H - B - (v - Y0) / (Y1 - Y0) * (H - T - B);
    for (const v of [.1, .2, .3]) { make('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }); make('text', { x: L - 8, y: y(v) + 5, 'text-anchor': 'end' }).textContent = v.toFixed(1); }
    for (const v of W < 420 ? [0, 100, 200, 300] : [0, 50, 100, 150, 200, 250, 300]) make('text', { x: x(v), y: H - 8, 'text-anchor': 'middle' }).textContent = v;
    dots = DATA.map(([n, b, k]) => ({ x: x(b), y: y(k), c: make('circle', { cx: x(b), cy: y(k), r: 5 }) })); for (const n in NAMED) { const i = DATA.findIndex(d => d[0] === n), [dx, dy, a] = n === 'Ethanol' && W < 420 ? [-11, 5, 'end'] : NAMED[n]; make('text', { x: dots[i].x + dx, y: dots[i].y + dy, 'text-anchor': a, class: 'name' }).textContent = n; } say(at);
  }
  const near = e => { const b = svg.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top; let i = -1, d = 60; dots.forEach((q, k) => { const r = Math.hypot(q.x - px, q.y - py); if (r < d) { d = r; i = k; } }); if (i !== at) say(i); };
  svg.addEventListener('pointermove', near); svg.addEventListener('pointerdown', near); svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') say(-1); }); svg.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); say((at + k + DATA.length) % DATA.length); } });
  $('#liquid-table').innerHTML = '<caption>Liquids, boiling point in °C, heat conduction in W/mK near 25 °C</caption>'; for (const d of DATA) { const r = $('#liquid-table').insertRow(); d.forEach(v => { r.insertCell().textContent = v; }); } new ResizeObserver(lay).observe(svg);
})();

/* ------------------------------------------------------------------ Feed the Blob, with the game's own growth rule: 4 + 1.6 x mass^0.4 */
(() => {
  const pen = $('#pen'); if (!pen) return; const c = $('canvas', pen), x = c.getContext('2d'), say = $('#stage-name'), STAGES = [['Tiny', 0, [122, 230, 170]], ['Small', 25, [110, 205, 255]], ['Chunky', 100, [255, 200, 90]], ['Huge', 400, [255, 140, 170]], ['Massive', 1500, [190, 140, 255]], ['Colossal', 5000, [255, 105, 95]]], VALUE = [1, 3, 6, 15, 60];
  const body = new Image(), food = new Image(); let W = 0, H = 0, D = 1, mass = 0, size = 0, vel = 0, sq = 0, sv = 0, mouth = 0, blink = 0, next = 2, tint = null, stage = -1, fly = [], bits = [], look = [0, 0], goal = 0; const wide = m => 4 + 1.6 * Math.max(0, m) ** .4, px = m => Math.min(H * .84, 128 * (wide(m) / 4) ** .46 * (small ? .8 : 1)), which = m => STAGES.findLastIndex ? STAGES.findLastIndex(s => m >= s[1]) : STAGES.reduce((a, s, i) => m >= s[1] ? i : a, 0);
  function colour() { const s = which(mass); if (s === stage) return; const up = stage >= 0; stage = s; const cv = document.createElement('canvas'); cv.width = body.width; cv.height = body.height; const g = cv.getContext('2d'); g.drawImage(body, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${STAGES[s][2]})`; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(body, 0, 0); tint = cv; if (up) { sv += 9; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = 120 + Math.random() * 260; bits.push({ x: 0, y: -size * .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, t: 0, r: 3 + Math.random() * 6 }); } } }
  const tell = () => { say.textContent = ''; const b = document.createElement('b'); b.textContent = `${STAGES[stage][0]} blob`; const n = STAGES[stage + 1]; say.append(b, mass ? ` Mass ${mass.toLocaleString('en')}.${n ? ` ${n[0]} at ${n[1].toLocaleString('en')}.` : ' It can’t get bigger than this. Well done.'}` : ' It’s hungry.'); };
  const step = (now, dt) => {
    const b = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (b.width !== W || b.height !== H || c.fresh) { W = b.width; H = b.height; D = d; c.width = Math.round(W * d); c.height = Math.round(H * d); c.fresh = false; size = goal = px(mass); } if (!body.complete || !food.complete || !body.width) { step.again = true; return; } if (!tint) { colour(); tell(); }
    goal = px(mass); if (still) { size = goal; sq = 0; } else { const n = 3; for (let i = 0; i < n; i++) { const h = dt / n; vel += ((goal - size) * 170 - vel * 11) * h; size += vel * h; sv += (-sq * 260 - sv * 9) * h; sq += sv * h; } }
    const gy = H - 26, cx = W / 2, wob = still ? 0 : Math.sin(now * 2.1) * .012, sx = 1 + clamp(sq * .05, -.3, .3) - wob, sy = 1 - clamp(sq * .05, -.3, .3) + wob, w = size * sx, h = size * 1.06 * sy; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H);
    const sh = x.createRadialGradient(cx, gy, 0, cx, gy, w * .66); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(0, gy); x.scale(1, .16); x.translate(0, -gy); x.fillStyle = sh; x.beginPath(); x.arc(cx, gy, w * .66, 0, 7); x.fill(); x.restore();
    x.drawImage(tint, cx - w / 2, gy - h, w, h); if (now > next) { blink = now + .13; next = now + 2 + Math.random() * 3.5; }
    const ey = gy - h * .62, er = size * .085, lid = now < blink ? .12 : 1; for (const s of [-1, 1]) { const X = cx + s * w * .17; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(X, ey, er, er * 1.15 * lid, 0, 0, 7); x.fill(); if (lid === 1) { x.fillStyle = '#1d1430'; x.beginPath(); x.arc(X + look[0] * er * .42, ey + look[1] * er * .42, er * .55, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X + look[0] * er * .42 - er * .18, ey + look[1] * er * .42 - er * .2, er * .17, 0, 7); x.fill(); } }
    mouth += ((fly.length ? 1 : 0) - mouth) * (1 - Math.exp(-dt * 16)); const my = gy - h * .42; x.fillStyle = '#3a1230'; x.beginPath(); x.ellipse(cx, my, size * (.07 + .03 * mouth), size * (.018 + .075 * mouth), 0, 0, 7); x.fill();
    for (const f of fly) { f.t += dt / .34; const t = Math.min(1, f.t), X = mix(f.x, cx, t), Y = mix(f.y, my, t) - Math.sin(t * Math.PI) * 60, r = 46 * (1 - .55 * t); x.drawImage(food, f.i * 184, 0, 184, 184, X - r, Y - r, r * 2, r * 2); if (t === 1) { mass = Math.min(8000, mass + VALUE[f.i]); sv += 2.2 * Math.min(6, 2 + VALUE[f.i] ** .5); colour(); tell(); } } fly = fly.filter(f => f.t < 1);
    for (const q of bits) { q.t += dt; q.vy += 520 * dt; q.x += q.vx * dt; q.y += q.vy * dt; x.globalAlpha = Math.max(0, 1 - q.t / 1.1); x.fillStyle = `rgb(${STAGES[stage][2]})`; x.beginPath(); x.arc(cx + q.x, gy + q.y, q.r, 0, 7); x.fill(); } x.globalAlpha = 1; bits = bits.filter(q => q.t < 1.1); step.again = fly.length > 0 || bits.length > 0;
  };
  const go = whileSeen(c, 'games', step); body.onload = food.onload = go; new IntersectionObserver((l, o) => { if (l.some(e => e.isIntersecting)) { body.src = 'blob.webp'; food.src = 'food.webp'; o.disconnect(); } }, { rootMargin: '80%' }).observe(pen);
  $$('button', pen).forEach((b, i) => { b.onclick = () => { const r = b.getBoundingClientRect(), q = c.getBoundingClientRect(); fly.push({ i, x: r.left + r.width / 2 - q.left, y: r.top + r.height / 2 - q.top, t: 0 }); go(); }; });
  pen.addEventListener('pointermove', e => { const q = c.getBoundingClientRect(), dx = e.clientX - q.left - W / 2, dy = e.clientY - q.top - (H - size * .65), l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 120); look = [dx / l * k, dy / l * k]; });
})();

/* ------------------------------------------------------------------ fireflies, at different depths */
const flies = (() => {
  const c = $('#flies'), g = c.getContext('2d'); let list = [], raf = 0, on = false;
  const loop = now => {
    raf = 0; if (!on || document.hidden) return; const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d)) { c.width = w * d; c.height = h * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const t = now / 1000, y0 = cam.y, seen = clamp((cam.y - .9 * vh) / (.7 * vh));
    for (const f of list) {
      const b = Math.max(0, Math.sin(t * f.w + f.p)) ** 3 * seen; if (b < .02) continue; const H = h + 80;
      const x = ((f.x + .02 * Math.sin(t * .31 * f.w + f.p * 3) + .012 * Math.sin(t * .83 + f.p)) * w), y = ((f.y * H + 18 * Math.sin(t * .5 + f.p * 2) - y0 * f.z * .5) % H + H) % H - 40, r = 1 + 2.4 * f.z;
      const q = g.createRadialGradient(x, y, 0, x, y, r * 7); q.addColorStop(0, `rgba(232,255,150,${.95 * b})`); q.addColorStop(.16, `rgba(205,240,110,${.55 * b})`); q.addColorStop(1, 'rgba(160,210,70,0)'); g.fillStyle = q; g.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
    }
    raf = requestAnimationFrame(loop);
  };
  return { set(v) { on = v && !still; if (on && !list.length) list = Array.from({ length: small ? 16 : 30 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), w: .5 + Math.random() * .8, p: Math.random() * 7 })); if (on && !raf) raf = requestAnimationFrame(loop); } };
})();
document.addEventListener('visibilitychange', () => { if (!document.hidden) flies.set(cam.view === 'games'); });

/* ------------------------------------------------------------------ in or out: one ball at a time */
const court = (() => {
  const box = $('#court'), c = $('canvas', box), g = c.getContext('2d'), call = $('#call'), serve = $('#serve'), hit = $('#hitit'), leave = $('#leave'), score = $('#score');
  // metres. The camera stands behind your baseline: x across, y up, z away.
  const BASE = 6.6, HALF = 4.115, NET = BASE + 11.885, FAR = BASE + 23.77, EYE = 3.5, BOX = 6.4; let W = 0, H = 0, ball = null, you = 0, them = 0, raf = 0, mark = null;
  const P = (x, y, z) => { const f = Math.min(H * .98, W * .76) / z; return [W / 2 + x * f, H * .27 + (EYE - y) * f, f]; };
  const line = (a, b, w = .05, o = .9) => { const [x, y, f] = P(...a), [X, Y, F] = P(...b); g.strokeStyle = `rgba(150,255,160,${o})`; g.lineWidth = Math.max(1, w * (f + F) / 2); g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); };
  const quad = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(...p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.fill(); };
  const at = (b, t) => { const T = b.T, s = t / T; return [mix(b.x0, b.x1, s), b.y0 + (-b.y0 + .5 * b.G * T * T) / T * t - .5 * b.G * t * t, mix(b.z0, b.z1, s)]; };
  function paint(now) {
    raf = 0; const d = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; if (!W) return; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.lineCap = 'round'; g.shadowBlur = 0;
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#010402'); sky.addColorStop(.27, '#04150a'); sky.addColorStop(.28, '#061f0e'); sky.addColorStop(1, '#0a3318'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = -7; i <= 7; i++) { const [x, y, f] = P(i * 2.2, 0, FAR + 7); g.fillStyle = 'rgba(90,200,110,.10)'; g.fillRect(x, y - 3.2 * f, 1.5, 3.2 * f); }       // back fence
    quad([[-HALF, 0, BASE], [HALF, 0, BASE], [HALF, 0, FAR], [-HALF, 0, FAR]], 'rgba(60,170,85,.20)');
    g.shadowColor = '#7dff8c'; g.shadowBlur = 7;
    line([-HALF, 0, BASE], [HALF, 0, BASE], .1); line([-HALF, 0, BASE], [-HALF, 0, FAR]); line([HALF, 0, BASE], [HALF, 0, FAR]); line([-HALF, 0, FAR], [HALF, 0, FAR]); line([-HALF, 0, NET - BOX], [HALF, 0, NET - BOX]); line([-HALF, 0, NET + BOX], [HALF, 0, NET + BOX]); line([0, 0, NET - BOX], [0, 0, NET + BOX]);
    { const [x, y, f] = P(ball ? ball.x0 : 0, 0, FAR + .4); g.fillStyle = 'rgba(150,255,165,.55)'; g.beginPath(); g.arc(x, y - 1.68 * f, .17 * f, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - .24 * f, y - 1.46 * f); g.lineTo(x + .24 * f, y - 1.46 * f); g.lineTo(x + .17 * f, y); g.lineTo(x - .17 * f, y); g.fill(); g.strokeStyle = 'rgba(150,255,165,.55)'; g.lineWidth = .07 * f; g.beginPath(); g.moveTo(x + .2 * f, y - 1.35 * f); g.lineTo(x + .62 * f, y - 1.05 * f); g.stroke(); g.beginPath(); g.ellipse(x + .8 * f, y - .95 * f, .2 * f, .16 * f, .6, 0, 7); g.stroke(); }
    quad([[-5, 0, NET], [5, 0, NET], [5, 1, NET], [-5, 1, NET]], 'rgba(130,240,145,.16)'); line([-5, 1, NET], [5, 1, NET], .08, .95); line([-5, 0, NET], [-5, 1.07, NET], .08, .7); line([5, 0, NET], [5, 1.07, NET], .08, .7);
    if (mark) { const [x, y, f] = P(mark.x, 0, mark.z), r = .16 * f; g.strokeStyle = mark.out ? '#ffffff' : '#c9ffce'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, r * 1.6, r * .75, 0, 0, 7); g.stroke(); }
    if (ball) {
      const t = (now - ball.t) / 1000; let p;
      if (ball.back) { const s = (now - ball.back) / 700; p = [mix(ball.from[0], -ball.from[0], s), ball.from[1] + 5 * s - 4.4 * s * s, mix(ball.from[2], FAR + 2, s)]; if (s > 1) ball.gone = true; }
      else if (t <= ball.T) p = at(ball, t);
      else { const s = t - ball.T; p = [ball.x1 + s * (ball.x1 - ball.x0) / ball.T * .6, Math.max(0, 4.1 * s - 6.5 * s * s), Math.max(1.2, ball.z1 - s * 7)]; if (!ball.done) judge(null); if (s > .62) ball.gone = true; }
      if (!ball.gone) {
        if (!ball.back) for (let i = 7; i > 0; i--) if (t - i * .022 > 0 && t <= ball.T) { const [x, y, f] = P(...at(ball, t - i * .022)); g.globalAlpha = .22 * (1 - i / 8); g.fillStyle = '#d8ffd9'; g.beginPath(); g.arc(x, y, Math.max(2, .085 * f), 0, 7); g.fill(); } g.globalAlpha = 1;
        const [sx, sy, sf] = P(p[0], 0, p[2]); g.shadowBlur = 0; g.fillStyle = 'rgba(0,10,3,.6)'; g.beginPath(); g.ellipse(sx, sy, Math.max(4.5, .19 * sf), Math.max(1.8, .065 * sf), 0, 0, 7); g.fill();
        const [x, y, f] = P(...p); g.shadowBlur = 18; g.fillStyle = '#f2fff0'; g.beginPath(); g.arc(x, y, Math.max(3.6, .13 * f), 0, 7); g.fill();
      }
    }
    g.shadowBlur = 0; g.fillStyle = 'rgba(0,8,2,.20)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.4);
    const v = g.createRadialGradient(W / 2, H * .5, H * .3, W / 2, H * .5, Math.max(W, H) * .72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,6,2,.78)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (ball && !ball.gone) raf = requestAnimationFrame(paint); else if (ball && ball.gone && ball.done) { ball = null; raf = requestAnimationFrame(paint); }
  }
  const draw = () => { if (!raf) raf = requestAnimationFrame(paint); };
  function start() {
    const out = Math.random() < .52, near = .12 + Math.random() ** 1.5 * 1.25, wide = Math.random() < .38, side = Math.random() < .5 ? -1 : 1; let x1 = (Math.random() * 2 - 1) * 2.9, z1 = BASE + 1 + Math.random() * 7;
    if (wide) x1 = side * (HALF + (out ? near : -near)); else z1 = BASE + (out ? -Math.min(near, 1.5) : near);
    const T = clamp(1.75 - .06 * (you + them), 1.15, 1.75); ball = { t: performance.now(), T, G: 9.8 * .9 / (T * T) * 2.1, x0: (Math.random() * 2 - 1) * 2.6, y0: 1.1, z0: FAR, x1, z1, out }; mark = null; call.textContent = 'In or out?'; serve.hidden = true; hit.hidden = leave.hidden = false; hit.focus({ preventScroll: true }); draw();
  }
  function judge(play) {                                                    // play: true hit, false left, null too slow
    if (!ball || ball.done) return; ball.done = true; const { out } = ball, win = play === true ? !out : out; win ? you++ : them++; mark = { x: ball.x1, z: ball.z1, out };
    if (play === true) { ball.back = performance.now(); ball.from = at(ball, Math.min(ball.T, (ball.back - ball.t) / 1000)); }
    call.textContent = play === true ? (out ? 'That was going out. You kept it alive, so the point is theirs.' : 'It was in, and you played it. Your point.') : out ? (play === null ? 'You froze, and it sailed out. Your point anyway.' : 'Out on the full. Your point.') : 'It was in. Their point.';
    score.textContent = `You ${you}, them ${them}`; serve.textContent = 'Next ball'; hit.hidden = leave.hidden = true; serve.hidden = false; serve.focus({ preventScroll: true });
  }
  serve.onclick = start; hit.onclick = () => judge(true); leave.onclick = () => judge(false); new ResizeObserver(draw).observe(c);
  return { draw };
})();

/* ------------------------------------------------------------------ start */
function wake() { flies.set(cam.view === 'games'); if (cam.view === 'machines') fractal.draw(); if (cam.view === 'games') court.draw(); }
travel('first'); requestAnimationFrame(frame); document.fonts?.ready.then(measure);
addEventListener('load', () => { measure(); setTimeout(() => { for (const f of ['wall', 'grain', 'bench', 'train', 'edge', 'stone', 'clouds', 'trees']) new Image().src = f + '.webp'; }, 1200); });
