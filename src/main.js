import { soundings, dayIndex, dateOf, longestSilence } from './depth.js';
import { makeWorld, draw, drawIcon, PX, LEFT } from './scene.js';

const $ = id => document.getElementById(id);
const year = await fetch('data/year.json').then(r => r.json());
const depths = soundings(year.days);
const finds = year.finds.map(f => ({ ...f, day: dayIndex(f.date) })).sort((a, b) => a.day - b.day);
const w = makeWorld(depths, finds, year.days);
const silence = longestSilence(year.days);
const LAST = depths.length - 1;

// The trench is a stop on the tour even though nothing was made there. That is the point of it.
const mid = silence.start + Math.floor(silence.length / 2);
const trench = { id: 'trench', kind: 'trench', title: 'The trench', day: mid, x: w.dayX(mid), stop: { x: w.dayX(mid), y: w.floorY(w.dayX(mid)) - 74 } };
const stops = [...w.items, trench].sort((a, b) => a.x - b.x);

const still = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('sea'), ctx = canvas.getContext('2d');
const view = { W: 0, H: 0, dpr: 1, scale: 1, cx: 0, cy: 0 };
const diver = { x: w.dayX(0), y: 60, vx: 0, vy: 0, speed: 0, face: 1, turn: 1, lean: -.2, aim: .1, phase: .9, power: .5, breath: 0 };
const state = { t: 0, diving: false, near: null, bubbles: [], silence, still: still.matches };
const keys = new Set();
let target = null, tour = null, docked = null, intro = 0, dirty = true, cardId = null;

const fmt = (iso, opts = { month: 'long', day: 'numeric' }) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
const plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
const clampX = x => Math.min(w.dayX(LAST) + 90, Math.max(w.dayX(0) - 60, x));
const clampY = (x, y) => Math.max(16, Math.min(w.floorY(x) - 24, y));

function resize() {
  view.W = innerWidth; view.H = innerHeight; view.dpr = Math.min(2, devicePixelRatio || 1);
  view.far = Math.max(.24, Math.min(.5, innerHeight / 1900));
  view.near = Math.min(1.15, Math.max(.68, Math.min(innerHeight / 800, innerWidth / 760)));
  canvas.width = view.W * view.dpr; canvas.height = view.H * view.dpr;
  dirty = true;
}

function status(f) {
  if (f.kind === 'trench') return `${fmt(dateOf(silence.start))} to ${fmt(dateOf(silence.start + silence.length - 1))}`;
  if (f.kind === 'post') return `Bottle. A post I published ${fmt(f.date)}`;
  return `${f.afloat ? 'Buoy' : 'Wreck'}. Started ${fmt(f.date)}, ${f.afloat ? 'still afloat' : `last touched ${fmt(f.last)}`}, ${plural(f.commits, 'commit')}`;
}
function links(f) {
  const out = [];
  if (f.live) out.push([f.live, 'Open it']);
  if (f.url) out.push([f.url, f.kind === 'post' ? 'Read the post' : 'See the code']);
  return out.map(([href, text]) => { const a = document.createElement('a'); a.href = href; a.textContent = text; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', `${text}: ${f.title} (new tab)`); return a; });
}
function trenchLine() {
  const sep = year.days.slice(243, 273);
  return `${silence.length} days with nothing recorded, the longest silence of my year. All of September came to ${plural(sep.reduce((a, b) => a + b), 'contribution')} on ${plural(sep.filter(Boolean).length, 'day')}.`;
}
function el(tag, text, cls) { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }

function showCard(f) {
  if ((f && f.id) === cardId) return;
  cardId = f ? f.id : null;
  const card = $('card');
  card.hidden = !f;
  if (!f) return;
  $('hint').hidden = true;
  const line = f.kind === 'trench' ? trenchLine() : f.line;
  const kids = [el('h2', f.title), el('p', status(f), 'meta'), el('p', line)];
  const note = f.kind === 'trench' ? year.notes.trench : null;
  if (note) kids.push(el('p', note, 'note'));
  const l = links(f);
  if (l.length) { const d = el('div', '', 'links'); d.append(...l); kids.push(d); }
  card.replaceChildren(...kids);
}

// Things explain themselves the first time you meet them, and only then.
const said = new Set();
let sayUntil = 0;
function say(id, text, seconds = 6) {
  if (said.has(id)) return;
  said.add(id);
  $('hint').textContent = text; $('hint').hidden = false;
  sayUntil = performance.now() + seconds * 1000;
}
function narrate(depth) {
  const now = performance.now();
  if (!$('hint').hidden) { if (now > sayUntil) $('hint').hidden = true; else return; }
  if (cardId || intro > 0) return;
  if (diver.x < w.dayX(24) && diver.speed > 40) say('depth', 'It\'s deep here because January started quiet. The more I worked, the shallower it gets.', 7);
  if (said.has('fish') && said.has('dark')) return;
  if (!$('hint').hidden) return;
  const school = w.schools.find(s => Math.hypot(s.x - diver.x, s.y - diver.y) < 330);
  if (school) return say('fish', 'Each school of fish is one week of my work. Busier week, more fish.');
  if (depth > 68) say('dark', 'Hardly any fish down here. This is what a quiet stretch looks like.');
}

function start() {
  if (state.diving) return;
  state.diving = true;
  intro = still.matches ? 0 : 1;
  if (still.matches) snapCamera();
  $('title').hidden = true; $('readout').hidden = false;
  const touch = matchMedia('(pointer: coarse)').matches;
  say('controls', touch ? 'Hold a finger where you want to swim. The arrows below jump between finds.' : 'Hold the mouse where you want to swim, scroll, or use the arrow keys.', 6);
  dirty = true;
}
function go(s) {
  const { x, y } = s.stop;
  start(); target = null; docked = null;
  if (still.matches) { docked = s; diver.face = 1; Object.assign(diver, { x, y, vx: 0, vy: 0, speed: 0 }); snapCamera(); dirty = true; return; }
  const dist = Math.hypot(x - diver.x, y - diver.y);
  tour = { s, x0: diver.x, y0: diver.y, x, y, t: 0, dur: Math.min(3.2, .5 + dist / 900) };
}
function hop(dir) {
  const from = tour ? tour.x : diver.x;
  const here = tour ? tour.y : diver.y;
  const at = stops.findIndex(s => Math.abs(s.stop.x - from) < 2 && Math.abs(s.stop.y - here) < 2);
  const list = dir > 0 ? stops : [...stops].reverse();
  const s = at >= 0 ? stops[at + dir] : list.find(s => dir > 0 ? s.x > from + 2 : s.x < from - 2);
  if (s) go(s);
}

function camera() {
  const vh = view.H / view.scale;
  // The opening looks at the trench from far enough back to see both walls
  if (!state.diving) return { x: trench.x - (innerWidth > 900 ? view.W / view.scale * .24 : 0), y: vh * .42 };
  // Leave the lower part of the screen to the controls
  return { x: Math.max(view.W / view.scale / 2, Math.min(w.width - view.W / view.scale / 2, diver.x)) - (innerHeight < 520 && innerWidth > innerHeight ? view.W / view.scale * .2 : 0), y: Math.max(-130 + vh / 2, diver.y + vh * .09) };
}
function snapCamera() { view.scale = state.diving ? view.near : view.far; const c = camera(); view.cx = c.x; view.cy = c.y; }

function step(dt) {
  const ox = diver.x, oy = diver.y;
  if (tour) {
    tour.t = Math.min(1, tour.t + dt / tour.dur);
    const k = tour.t < .5 ? 4 * tour.t ** 3 : 1 - (-2 * tour.t + 2) ** 3 / 2;
    diver.x = tour.x0 + (tour.x - tour.x0) * k;
    diver.y = clampY(diver.x, tour.y0 + (tour.y - tour.y0) * k);
    if (tour.t === 1) { docked = tour.s; tour = null; diver.vx = diver.vy = 0; diver.face = 1; }
  } else {
    let ax = 0, ay = 0;
    if (keys.size || target) docked = null;
    if (keys.has('ArrowLeft')) ax--; if (keys.has('ArrowRight')) ax++;
    if (keys.has('ArrowUp')) ay--; if (keys.has('ArrowDown')) ay++;
    if (target) {
      const p = toWorld(target.x, target.y), dx = p.x - diver.x, dy = p.y - diver.y, d = Math.hypot(dx, dy);
      if (d > 12) { const m = Math.min(1, d / 160); ax = dx / d * m; ay = dy / d * m; }
    }
    // Water: slow to get going, and a long glide after the last kick
    const drag = ax || ay ? 2.6 : 1.25;
    diver.vx += (ax * 620 - diver.vx) * Math.min(1, dt * drag);
    diver.vy += (ay * 480 - diver.vy) * Math.min(1, dt * drag);
    diver.x = clampX(diver.x + diver.vx * dt);
    diver.y = clampY(diver.x, diver.y + diver.vy * dt);
  }
  const mx = (diver.x - ox) / (dt || 1), my = (diver.y - oy) / (dt || 1);
  diver.speed = Math.hypot(mx, my);
  if (Math.abs(mx) > 12) diver.face = Math.sign(mx);
  // Swimming, the body lines up with its path. Hovering, the feet drift down.
  const effort = Math.min(1, diver.speed / 340);
  const path = Math.max(-1.15, Math.min(1.15, Math.atan2(my, Math.abs(mx) + 40)));
  const ease = Math.min(1, dt * 3.4);
  diver.lean += (path * Math.min(1, effort * 3) - .3 * (1 - Math.min(1, effort * 3)) - diver.lean) * ease;
  const gliding = !tour && !target && !keys.size && diver.speed > 60;
  diver.power += ((gliding ? .22 : .42 + effort * .58) - diver.power) * ease;
  if (!state.still) diver.phase += dt * (gliding ? 1.6 : 2.2 + effort * 7.5);
  diver.turn = state.still ? diver.face : diver.turn + (diver.face - diver.turn) * Math.min(1, dt * 7);
  const beam = Math.max(-.7, Math.min(.9, diver.lean + .28));
  diver.aim = diver.face > 0 ? beam : Math.PI - beam;
  if (!state.still) {
    // Bubbles come with each breath out, faster when working hard
    diver.breath = (diver.breath + dt / (3.4 - effort * 1.4)) % 1;
    if (state.diving && diver.breath < .3 && Math.random() < dt * 17) state.bubbles.push({ x: diver.x + diver.face * 20, y: diver.y - 14, r: 1.5 + Math.random() * 4, life: 1.6 });
    for (const b of state.bubbles) { b.y -= (50 + b.r * 9) * dt; b.x += Math.sin(b.y / 14) * .5; b.life -= dt * .6; }
    state.bubbles = state.bubbles.filter(b => b.life > 0 && b.y > 4);
  }
  // On the first press the view swims back from the trench to January
  if (intro > 0) {
    intro = Math.max(0, intro - dt / 2.6);
    const e = 1 - intro, s = e * e * (3 - 2 * e);
    view.scale = view.far + (view.near - view.far) * s * s;
    const c = camera(), from = { x: trench.x, y: view.H / view.far * .42 };
    view.cx = from.x + (c.x - from.x) * s; view.cy = from.y + (c.y - from.y) * s;
    return;
  }
  view.scale = state.diving ? view.near : view.far;
  const c = camera(), k = state.still ? 1 : Math.min(1, dt * 5);
  view.cx += (c.x - view.cx) * k; view.cy += (c.y - view.cy) * k;
}

let shownDay = -1, shownDepth = -1;
function readouts() {
  if (!state.diving) return;
  let best = docked, bd = 120;
  if (!best) for (const s of stops) { const d = Math.hypot(s.stop.x - diver.x, s.stop.y - diver.y); if (d < bd) { bd = d; best = s; } }
  state.near = best;
  if (!tour || best === tour.s) showCard(best); else showCard(null);
  // Docked beside a find, the date is the find's own, not the water the diver floats in
  const day = docked ? docked.day : Math.max(0, Math.min(LAST, Math.round((diver.x - LEFT) / PX)));
  const depth = Math.round(w.fathoms(diver.y));
  if (day !== shownDay) {
    shownDay = day;
    $('r-date').textContent = fmt(dateOf(day), { month: innerWidth < 640 ? 'short' : 'long', day: 'numeric' });
    $('r-count').textContent = `${plural(year.days[day], 'contribution')} that day`;
    if (document.activeElement !== $('scrub') || +$('scrub').value !== day) $('scrub').value = day;
    $('scrub').setAttribute('aria-valuetext', `${fmt(dateOf(day))}, seafloor at ${Math.round(depths[day])} fathoms, ${plural(year.days[day], 'contribution')}`);
  }
  if (depth !== shownDepth) { shownDepth = depth; $('r-depth').textContent = `${plural(depth, 'fathom')} down`; }
  narrate(depth);
}

function toWorld(x, y) { return { x: view.cx + (x - view.W / 2) / view.scale, y: view.cy + (y - view.H / 2) / view.scale }; }

let then = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - then) / 1000); then = now;
  const moving = keys.size || target || tour || diver.speed > 1;
  // With reduced motion the picture only redraws when something changed.
  if (!state.still || moving || dirty) {
    if (!state.still) state.t += dt;
    step(dt); readouts(); draw(ctx, w, view, diver, state); dirty = false;
  }
  requestAnimationFrame(frame);
}

// Controls
canvas.addEventListener('pointerdown', e => {
  start(); tour = docked = null;
  const p = toWorld(e.clientX, e.clientY);
  const hit = stops.find(s => s.kind !== 'trench' && Math.abs(s.x - p.x) < 60 && Math.abs((s.lane === 'floor' ? s.y - 30 : s.y - 20) - p.y) < 60);
  if (hit) return go(hit);
  target = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => { if (target) target = { x: e.clientX, y: e.clientY }; });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { target = null; });
canvas.addEventListener('wheel', e => {
  e.preventDefault(); start(); tour = docked = null;
  const delta = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 30 : 1);
  const x = clampX(diver.x + delta * 1.3);
  // Scrolling glides along above the seafloor, so the wheel alone tours the whole year
  const want = w.floorY(x) - 110;
  diver.x = x; diver.y = clampY(x, diver.y + (want - diver.y) * Math.min(.35, Math.abs(delta) / 500)); dirty = true;
}, { passive: false });
addEventListener('keydown', e => {
  if ($('log').open || e.target.matches('input')) return;
  if (e.key.startsWith('Arrow')) { e.preventDefault(); start(); tour = null; keys.add(e.key); }
});
addEventListener('keyup', e => keys.delete(e.key));
addEventListener('blur', () => { keys.clear(); target = null; });
$('dive').addEventListener('click', () => { start(); $('next').focus({ preventScroll: true }); });
$('next').addEventListener('click', () => hop(1));
$('prev').addEventListener('click', () => hop(-1));
$('scrub').max = LAST;
$('scrub').addEventListener('input', e => {
  start(); tour = target = docked = null;
  const x = w.dayX(+e.target.value);
  diver.x = x; diver.y = clampY(x, w.floorY(x) - 110); diver.vx = diver.vy = 0; dirty = true;
});
addEventListener('resize', () => { resize(); snapCamera(); });
still.addEventListener('change', () => { state.still = still.matches; dirty = true; });

// Profile strip
{
  const svg = $('profile'), n = depths.length, H = 100;
  svg.setAttribute('viewBox', `0 0 ${n - 1} ${H}`);
  const y = d => 14 + d * .74;
  const pts = depths.map((d, i) => `${i},${y(d).toFixed(1)}`).join(' ');
  svg.innerHTML = `<rect width="${n}" height="${H}" y="14" fill="#6bacb9"/><polygon points="0,${H} ${pts} ${n - 1},${H}" fill="#d8bd82"/><polyline points="${pts}" fill="none" stroke="#112b3c" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`
    + finds.map(f => { const top = f.afloat ? 5 : f.kind === 'post' ? y(depths[f.day]) * .5 : y(depths[f.day]) - 7; return `<line x1="${f.day}" x2="${f.day}" y1="${top}" y2="${top + 9}" stroke="${f.afloat ? '#a81e63' : f.kind === 'post' ? '#faf2da' : '#112b3c'}" stroke-width="4" vector-effect="non-scaling-stroke"/>`; }).join('');
}

// Logbook: everything on the chart, as text
{
  const total = year.days.reduce((a, b) => a + b), active = year.days.filter(Boolean).length;
  const projects = finds.filter(f => f.kind === 'project'), up = projects.filter(f => f.afloat).length;
  $('log-sum').textContent = `${total.toLocaleString('en-US')} contributions on ${active} days. ${projects.length} public projects on the chart: ${up} afloat, ${projects.length - up} on the bottom.`;
  $('log-list').append(...stops.map(f => {
    const li = document.createElement('li'), t = el('time', fmt(dateOf(f.day), { month: 'short', day: 'numeric' })), d = document.createElement('div');
    t.dateTime = dateOf(f.day);
    d.append(el('strong', f.title), el('p', status(f), 'where'), el('p', f.kind === 'trench' ? trenchLine() : f.line));
    const l = links(f); if (l.length) { const x = el('div', '', 'links'); x.append(...l); d.append(x); }
    li.append(t, d); return li;
  }));
  const months = Array.from({ length: 12 }, () => [0, 0]);
  year.days.forEach((c, i) => { const m = +dateOf(i).slice(5, 7) - 1; months[m][0] += c; if (c) months[m][1]++; });
  $('log-months').append(...months.map((m, i) => { const tr = document.createElement('tr'); tr.append(el('td', fmt(`2026-${String(i + 1).padStart(2, '0')}-01`, { month: 'long' })), el('td', m[0]), el('td', m[1])); return tr; }));
  $('log-survey').textContent = `Surveyed ${fmt(year.surveyed, { month: 'long', day: 'numeric', year: 'numeric' })}.`;
  $('open-log').addEventListener('click', () => $('log').showModal());
  $('close-log').addEventListener('click', () => $('log').close());
  $('log').addEventListener('click', e => { if (e.target === $('log')) $('log').close(); });
}

document.querySelectorAll('.key canvas').forEach(drawIcon);
resize(); snapCamera();
await document.fonts.ready;
await Promise.allSettled([document.fonts.load('italic 20px Caslon'), document.fonts.load('700 17px Franklin')]);
dirty = true;
requestAnimationFrame(frame);
