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
