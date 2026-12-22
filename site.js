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
    let lamp = -1; for (const [t, n] of this.tops) if (y + .56 * vh > t) lamp = n; light(lamp);      // dark until a project section is reached
  }
};

/* ------------------------------------------------------------------ software: ride along the wall */
const ride = $('#ride'), track = $('#track'), station = $('#station');
$('#benches').innerHTML = '<img class="bench" src="bench.webp" width="905" height="517" alt="">'.repeat(3); $('#posts').innerHTML = '<div class="post"></div>'.repeat(3);
const software = {
  lay() {
    if (still) { ride.style.height = ''; this.D = 0; return; }
    this.top = ride.offsetTop; this.D = Math.max(0, track.offsetWidth - vw); ride.style.height = vh + this.D + 'px';
    const u = vh / 1660, w = 905 * u, D = this.D, at = q => $(q).offsetLeft, B = 1.22, P = 1.85;
    // a thing in a nearer layer is placed by where it should be on screen when the wall has moved this far
    const spot = (x, when, rate) => x + when * rate;
    const low = Math.max(...$$('.about,.screen').map(e => e.getBoundingClientRect().bottom - station.getBoundingClientRect().top)), room = !small || low < 940 * u;
    [spot(small ? -.42 * w : vw < 1000 ? -.14 * w : Math.max(.52 * vw, vw - w * 1.12), 0, B), room ? spot(.5 * vw - w / 2, at('#build-calculator') - .5 * vw, B) : -9999, spot(vw - w * (small ? .8 : 1.1), D, B)]
      .forEach((x, i) => { $$('.bench')[i].style.left = x + 'px'; });
    [spot(.5 * vw, at('#ebb') - .42 * vw, P), spot(.5 * vw, at('#build-calculator') - .5 * vw, P), spot(1.02 * vw, D, P)].forEach((x, i) => { $$('.post')[i].style.left = x + 'px'; });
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
  if (cam.view === 'machines') drone.tick(dt);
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
    scrollTo({ top: how === 'back' && memory[view] != null ? memory[view] : spotOf(view, e), behavior: move || still ? 'instant' : 'smooth' });
    if (move) { cam.y = scrollY; cam.old = null; draw(); if (!first && how !== 'back') (e ? $('h2', e) : $('h1', $('#' + view)))?.focus({ preventScroll: true }); wake(); }
  };
  if (!move || first || still || !document.startViewTransition) return arrive();
  const stage = $('#' + view + ' .stage'); if (scene) scene.style.viewTransitionName = 'scene';
  const t = document.startViewTransition(() => { if (scene) { scene.style.viewTransitionName = ''; stage.style.viewTransitionName = 'scene'; } arrive(); });
  t.finished.finally(() => { stage.style.viewTransitionName = ''; }); t.ready.catch(() => {});
}
addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault(); const y = scrollY, hash = a.getAttribute('href'); memory[cam.view] = y;
  if (location.hash !== hash) location.hash = hash; station.scrollLeft = 0; scrollTo({ top: y, behavior: 'instant' }); travel('click', $('.scene', a));
});
addEventListener('hashchange', () => { station.scrollLeft = 0; if (location.hash !== shown) travel('back'); });
addEventListener('scroll', () => { memory[cam.view] = scrollY; }, { passive: true });

/* ------------------------------------------------------------------ the notch: music steps back */
{
  const mac = $('#mac'), bar = $('#notch i'), says = $('#says'), pct = $('#pct'), b = $('#speak'); let level = 1, goal = 1, timers = [], raf = 0;
  const run = () => { cancelAnimationFrame(raf); const step = () => { level += (goal - level) * (goal < level ? .16 : .045); if (Math.abs(goal - level) < .004) level = goal; pct.textContent = Math.round(level * 100) + '%'; bar.style.setProperty('--v', level); if (level !== goal) raf = requestAnimationFrame(step); }; step(); };
  const quiet = () => { mac.classList.remove('talk'); says.textContent = 'Quiet again, so it waits a moment'; b.textContent = 'Let a video speak'; timers.push(setTimeout(() => { goal = 1; says.textContent = 'Music has the room'; run(); }, 1500)); };
  b.onclick = () => { timers.forEach(clearTimeout); timers = []; if (mac.classList.contains('talk')) return quiet(); mac.classList.add('talk'); goal = .2; says.textContent = 'A video speaks, music steps back'; b.textContent = 'Stop the video'; run(); timers.push(setTimeout(quiet, 5000)); };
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
  if (!gl) { $('#glass').remove(); return { draw() {} }; }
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
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(P)); $('#glass').remove(); return { draw() {} }; }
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
