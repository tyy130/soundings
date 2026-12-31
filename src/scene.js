export const PX = 26;          // pixels per day
export const LEFT = 620;       // room for the title before January 1
const FATHOM = 13;             // pixels per fathom
const TOP = 34;
const INK = '#112b3c', PAPER = '#f0e2bb', MAGENTA = '#a81e63', LAMP = '#ffd97a';
// Chart tints, each starting at a contour line.
const TINTS = [[0, '#c3e1dc'], [10, '#9ccdd0'], [25, '#6bacb9'], [50, '#3a7f98'], [75, '#1d5672'], [90, '#103c55']];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export function makeWorld(depths, finds) {
  const n = depths.length;
  const dayX = i => LEFT + i * PX;
  const yAt = f => TOP + f * FATHOM;
  const width = dayX(365) + 760;
  const shore = dayX(365);
  const floorY = x => {
    const t = (x - LEFT) / PX;
    if (t <= 0) return yAt(depths[0]) + Math.sin(x / 90) * 6;
    if (t >= n - 1) { // the bank climbs out of the water into 2027
      const k = Math.min(1, (x - dayX(n - 1)) / 430);
      const from = yAt(depths[n - 1]);
      return from + (-70 - from) * (k * k * (3 - 2 * k));
    }
    // Cubic through each day's sounding, so the curve bends but never misses a number
    const i = Math.floor(t), k = t - i, at = j => depths[Math.max(0, Math.min(n - 1, j))];
    const a = at(i), b = at(i + 1), ma = (b - at(i - 1)) / 2, mb = (at(i + 2) - a) / 2;
    return yAt(a + k * (ma + k * (3 * (b - a) - 2 * ma - mb + k * (2 * (a - b) + ma + mb))));
  };
  const taken = [];
  const items = finds.map(f => {
    let x = dayX(f.day);
    const lane = f.afloat ? 'top' : f.kind === 'post' ? 'mid' : 'floor';
    // Two things from the same week sit beside each other, not on top.
    while (taken.some(t => t.lane === lane && Math.abs(t.x - x) < 150)) x += 26;
    taken.push({ lane, x });
    const y = lane === 'top' ? 0 : lane === 'mid' ? Math.max(70, floorY(x) * .5) : floorY(x);
    const slope = Math.atan2(floorY(x + 40) - floorY(x - 40), 80);
    return { ...f, x, y, lane, slope,
      // The diver pulls up beside a find, never on top of it
      stop: { x: x - 104, y: Math.min(floorY(x - 104) - 34, lane === 'top' ? 48 : lane === 'mid' ? y + 6 : y - 44) } };
  });
  return { depths, items, dayX, yAt, floorY, width, shore, fathoms: y => Math.max(0, (y - TOP) / FATHOM) };
}

const mix = (a, b, t) => a + (b - a) * t;
const noise = i => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };

export function draw(ctx, w, view, diver, state) {
  const { W, H, scale, cx, cy, dpr } = view;
  const vw = W / scale, vh = H / scale, x0 = cx - vw / 2, y0 = cy - vh / 2, x1 = x0 + vw, y1 = y0 + vh;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, -x0 * scale * dpr, -y0 * scale * dpr);

  // Water, printed in flat steps
  TINTS.forEach(([f, c], i) => {
    const top = f ? w.yAt(f) : 0;
    const bottom = i + 1 < TINTS.length ? w.yAt(TINTS[i + 1][0]) : Math.max(y1, w.yAt(130));
    if (bottom < y0 || top > y1) return;
    ctx.fillStyle = c;
    ctx.fillRect(x0, top, vw, bottom - top + 1);
    if (f) { ctx.strokeStyle = 'rgba(17,43,60,.28)'; ctx.lineWidth = 1; line(ctx, x0, top, x1, top); }
  });
  // Surface
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath();
  for (let x = Math.floor(x0 / 12) * 12; x <= x1 + 12; x += 12) {
    const y = Math.sin(x / 46 + state.t * 1.1) * 2.6;
    x <= x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Month names hang in the water, lettered like bays
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const starts = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
  MONTHS.forEach((m, i) => {
    const x = w.dayX((starts[i] + starts[i + 1]) / 2);
    if (x < x0 - 400 || x > x1 + 400) return;
    const y = Math.max(-64, w.floorY(x) * .42);
    ctx.font = 'italic 400 72px Caslon, Georgia, serif';
    ctx.letterSpacing = '22px';
    ctx.fillStyle = y > w.yAt(42) ? 'rgba(240,226,187,.30)' : 'rgba(17,43,60,.24)';
    ctx.fillText(m, x, y);
    ctx.letterSpacing = '0px';
  });

  // Buoy chains and wrecks sit behind the floor's edge
  for (const it of w.items) if (it.x > x0 - 200 && it.x < x1 + 200 && it.lane === 'floor') wreck(ctx, it, state);

  // Seafloor
  ctx.beginPath(); ctx.moveTo(x0 - 10, y1 + 10);
  for (let x = Math.floor(x0 / 10) * 10 - 10; x <= x1 + 20; x += 10) ctx.lineTo(x, w.floorY(x));
  ctx.lineTo(x1 + 20, y1 + 10); ctx.closePath();
  ctx.fillStyle = '#d8bd82'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  // Hachures and grain
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(17,43,60,.38)'; ctx.beginPath();
  for (let i = Math.floor(x0 / 17); i * 17 < x1; i++) {
    const x = i * 17 + noise(i) * 9, y = w.floorY(x), l = 7 + noise(i + 9) * 16;
    ctx.moveTo(x, y + 5); ctx.lineTo(x - 3, y + 5 + l);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(17,43,60,.24)';
  for (let i = Math.floor(x0 / 11); i * 11 < x1; i++) {
    const x = i * 11 + noise(i * 3) * 11, y = w.floorY(x) + 34 + noise(i * 7) * 420;
    if (y < y1) ctx.fillRect(x, y, 2.4, 2.4);
  }
  // Soundings: one printed depth a week
  ctx.font = 'italic 400 19px Caslon, Georgia, serif'; ctx.fillStyle = INK;
  for (let d = 3; d < w.depths.length; d += 7) {
    const x = w.dayX(d); if (x < x0 - 40 || x > x1 + 40) continue;
    ctx.fillText(Math.round(w.depths[d]), x, w.floorY(x) + 46);
  }
  // 2027
  if (x1 > w.shore) {
    ctx.fillStyle = INK;
    ctx.font = 'italic 400 58px Caslon, Georgia, serif'; ctx.fillText('2027', w.shore + 330, 130);
    ctx.font = 'italic 400 22px Caslon, Georgia, serif'; ctx.fillText('not yet surveyed', w.shore + 330, 176);
  }

  // The trench gets its own label, on the wall
  if (state.silence) {
    const x = w.dayX(state.silence.start + state.silence.length / 2);
    if (x > x0 - 400 && x < x1 + 400) {
      const y = w.floorY(x) + 104;
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      const a = w.dayX(state.silence.start), b = w.dayX(state.silence.start + state.silence.length - 1);
      line(ctx, a, y - 26, b, y - 26); line(ctx, a, y - 32, a, y - 20); line(ctx, b, y - 32, b, y - 20);
      ctx.fillStyle = INK; ctx.font = '700 17px Franklin, sans-serif';
      ctx.fillText(`${state.silence.length} days, nothing recorded`, x, y);
    }
  }

  // Darkness closes in with depth. The lamp opens it.
  const dark = Math.min(.9, Math.max(0, (w.fathoms(diver.y) - 38) / 58));
  if (dark > .01 && state.diving) {
    const g = ctx.createRadialGradient(diver.x, diver.y, 60, diver.x, diver.y, mix(900, 400, dark));
    g.addColorStop(0, 'rgba(6,20,32,0)');
    g.addColorStop(.45, `rgba(6,20,32,${dark * .4})`);
    g.addColorStop(1, `rgba(6,20,32,${dark})`);
    ctx.fillStyle = g; ctx.fillRect(x0, 3, vw, Math.max(0, y1 - 3));
  }

  for (const it of w.items) {
    if (it.x < x0 - 220 || it.x > x1 + 220) continue;
    if (it.lane === 'top') buoy(ctx, w, it, state);
    if (it.lane === 'mid') bottle(ctx, it, state);
    label(ctx, w, it, state, diver);
  }
  if (state.diving) {
    for (const b of state.bubbles) {
      ctx.strokeStyle = `rgba(250,242,218,${Math.min(.9, b.life)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke();
    }
    drawDiver(ctx, diver, state);
  }
}

function line(ctx, a, b, c, d) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }

function label(ctx, w, it, state, diver) {
  const near = state.diving && Math.hypot(it.stop.x - diver.x, it.stop.y - diver.y) < 420;
  if (!near && it !== state.near && !(it.lane === 'top' && state.diving)) return;
  const y = it.lane === 'top' ? -78 : it.lane === 'mid' ? it.y - 40 : it.y - 104;
  ctx.font = 'italic 400 22px Caslon, Georgia, serif';
  const tw = ctx.measureText(it.title).width;
  // Long names start clear of the diver
  const x = it.lane === 'top' ? it.x : Math.max(it.x, it.stop.x + 48 + tw / 2);
  if (it.lane !== 'top') {
    ctx.fillStyle = '#faf2da'; ctx.fillRect(x - tw / 2 - 8, y - 15, tw + 16, 30);
  }
  ctx.fillStyle = it === state.near ? MAGENTA : INK;
  ctx.fillText(it.title, x, y);
}

function buoy(ctx, w, it, state) {
  const bob = Math.sin(state.t * 1.4 + it.x) * 3, tilt = Math.sin(state.t * 1.1 + it.x) * .06;
  ctx.strokeStyle = 'rgba(17,43,60,.55)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.moveTo(it.x, bob + 14);
  ctx.quadraticCurveTo(it.x + 26, w.floorY(it.x) * .6, it.x, w.floorY(it.x)); ctx.stroke(); ctx.setLineDash([]);
  ctx.save(); ctx.translate(it.x, bob); ctx.rotate(tilt);
  const on = state.still || (state.t * .5 + noise(it.x)) % 1 < .55;
  if (on) {
    const g = ctx.createRadialGradient(0, -47, 2, 0, -47, 34);
    g.addColorStop(0, 'rgba(168,30,99,.55)'); g.addColorStop(1, 'rgba(168,30,99,0)');
    ctx.fillStyle = g; ctx.fillRect(-36, -84, 72, 72);
  }
  ctx.lineWidth = 2; ctx.strokeStyle = INK;
  ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(-4, -40); ctx.lineTo(4, -40); ctx.lineTo(9, -6);
  ctx.moveTo(-7, -20); ctx.lineTo(6, -28); ctx.moveTo(7, -20); ctx.lineTo(-6, -28); ctx.stroke();
  ctx.fillStyle = MAGENTA; ctx.beginPath(); ctx.arc(0, -46, 6, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c8452f'; ctx.beginPath();
  ctx.moveTo(-23, -6); ctx.lineTo(23, -6); ctx.lineTo(17, 13); ctx.lineTo(-17, 13); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#faf2da'; ctx.fillRect(-20, 0, 40, 5);
  ctx.restore();
}

function wreck(ctx, it, state) {
  // More commits, bigger hull. Each lists its own way.
  const s = .8 + Math.min(12, it.commits) / 22, lean = (noise(it.x) - .5) * .5;
  ctx.save(); ctx.translate(it.x, it.y + 8); ctx.rotate(it.slope * .8 + lean); ctx.scale(s * (noise(it.x + 1) > .5 ? 1 : -1), s);
  ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-10, -22); ctx.lineTo(-4, -74); ctx.moveTo(26, -24); ctx.lineTo(38, -52); ctx.lineTo(50, -48); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -58); ctx.lineTo(18, -50); ctx.stroke();
  ctx.fillStyle = it === state.near ? '#8d6a48' : '#6f5a49';
  ctx.beginPath(); ctx.moveTo(-66, -30); ctx.lineTo(-30, -22); ctx.lineTo(40, -24); ctx.lineTo(62, -36);
  ctx.quadraticCurveTo(56, 4, 34, 14); ctx.lineTo(-40, 14); ctx.quadraticCurveTo(-58, -2, -66, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1b3646'; ctx.beginPath(); ctx.moveTo(-24, -14); ctx.lineTo(-6, -16); ctx.lineTo(0, 4); ctx.lineTo(-18, 7); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1.3; ctx.beginPath();
  for (const x of [-44, 12, 24, 36]) { ctx.moveTo(x, -20); ctx.lineTo(x * .9, 12); }
  ctx.stroke();
  ctx.fillStyle = '#d8bd82'; ctx.beginPath(); ctx.ellipse(-20, 14, 42, 7, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function bottle(ctx, it, state) {
  const y = it.y + Math.sin(state.t * .8 + it.x) * 5;
  ctx.save(); ctx.translate(it.x, y); ctx.rotate(-.5 + Math.sin(state.t * .6 + it.x) * .08);
  ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.fillStyle = 'rgba(214,238,220,.92)';
  ctx.beginPath(); ctx.moveTo(-24, -9); ctx.lineTo(8, -9); ctx.quadraticCurveTo(14, -8, 17, -4); ctx.lineTo(28, -4);
  ctx.lineTo(28, 4); ctx.lineTo(17, 4); ctx.quadraticCurveTo(14, 8, 8, 9); ctx.lineTo(-24, 9); ctx.quadraticCurveTo(-28, 0, -24, -9);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b8621b'; ctx.fillRect(28, -4, 6, 8); ctx.strokeRect(28, -4, 6, 8);
  ctx.fillStyle = PAPER; ctx.fillRect(-18, -5, 24, 10); ctx.lineWidth = 1; ctx.strokeRect(-18, -5, 24, 10);
  ctx.restore();
}

function drawDiver(ctx, d, state) {
  const kick = state.still ? .3 : Math.sin(state.t * 7) * Math.min(1, .25 + d.speed / 260);
  ctx.save(); ctx.translate(d.x, d.y);
  // Lamp beam
  const g = ctx.createRadialGradient(d.face * 22, -6, 2, d.face * 22, -6, 210);
  g.addColorStop(0, 'rgba(255,217,122,.42)'); g.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(d.face * 16, -8);
  const a = d.aim; ctx.arc(d.face * 16, -8, 210, a - .42, a + .42); ctx.closePath(); ctx.fill();
  ctx.scale(d.face, 1); ctx.rotate(d.lean);
  ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.lineJoin = ctx.lineCap = 'round';
  for (const [o, k] of [[-4, kick], [4, -kick]]) { // legs and fins
    ctx.strokeStyle = INK; ctx.lineWidth = 9; line(ctx, -14, o * .6, -30, o + k * 7);
    ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 6; line(ctx, -14, o * .6, -30, o + k * 7);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-30, o + k * 7 - 3); ctx.lineTo(-46, o + k * 13 - 5); ctx.lineTo(-46, o + k * 13 + 5); ctx.lineTo(-30, o + k * 7 + 3); ctx.fill();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.fillStyle = '#5c6d74'; ctx.beginPath(); ctx.roundRect(-13, -17, 20, 9, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8b64c'; ctx.beginPath(); ctx.roundRect(-17, -9, 28, 18, 8); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 8; line(ctx, 4, 3, 17, 10); ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 5; line(ctx, 4, 3, 17, 10);
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.fillStyle = '#b8621b'; ctx.beginPath(); ctx.arc(17, -5, 13, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#bfe0dd'; ctx.beginPath(); ctx.arc(21, -5, 6.5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = LAMP; ctx.beginPath(); ctx.arc(17, -19, 4, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
}
