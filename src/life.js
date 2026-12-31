// Everything that swims. The diver moves smoothly; the fish are animated at
// 12 poses a second, like cut-paper puppets shot one frame at a time.
const INK = '#112b3c', CREAM = '#faf2da', SUIT = '#dda23a', RUST = '#b8621b', CORAL = '#d9694a';
const noise = i => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

// Fish gather where the work was: more contributions in a week, a bigger school.
// A week with nothing has no fish at all.
export function makeSchools(days, dayX, floorY) {
  const schools = [];
  for (let d = 0; d < days.length; d += 7) {
    const sum = days.slice(d, d + 7).reduce((a, b) => a + b, 0);
    if (!sum) continue;
    const x = dayX(d + 3), column = floorY(x);
    if (column < 80) continue;
    schools.push({
      x, y: Math.max(48, column * (.42 + noise(d) * .3)), kind: Math.floor(noise(d + 5) * 4), seed: d,
      dir: noise(d + 2) > .5 ? 1 : -1, n: Math.max(1, Math.min(11, Math.round(Math.sqrt(sum) * 1.1)))
    });
  }
  return schools;
}

const COATS = [['#d9694a', CREAM], ['#e3b04b', '#7a3b4e'], ['#7a3b4e', '#e8a98f'], [CREAM, '#2f7f78']];

export function drawSchool(ctx, s, floorY, diver, t) {
  const pose = Math.floor(t * 12) / 12;
  for (let i = 0; i < s.n; i++) {
    const a = s.seed * 3 + i * 11, size = .72 + noise(a) * .5;
    const loop = pose * (.16 + noise(a + 1) * .05) + noise(s.seed) * 6 + i * .13;
    let x = s.x + Math.cos(loop) * 74 * s.dir + (noise(a + 2) - .5) * 130;
    let y = s.y + Math.sin(loop * 2) * 9 + (noise(a + 3) - .5) * 80;
    let dir = -Math.sin(loop) * s.dir > 0 ? 1 : -1;
    // They make room for the diver
    const dx = x - diver.x, dy = y - diver.y, gap = Math.hypot(dx, dy);
    if (gap < 130) { const push = (130 - gap) * .75 / (gap || 1); x += dx * push; y += dy * push; dir = dx > 0 ? 1 : -1; }
    y = Math.max(22, Math.min(floorY(x) - 20, y));
    fish(ctx, x, y, dir, size, s.kind, Math.sin(pose * 9 + i * 1.7));
  }
}

export function fish(ctx, x, y, dir, size, kind, wag) {
  const [coat, trim] = COATS[kind];
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * size, size); ctx.rotate(wag * .05);
  ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  if (kind === 3) { // ribbon eel
    ctx.lineCap = 'round';
    const path = () => { ctx.beginPath(); for (let k = 0; k <= 12; k++) { const px = 20 - k * 4.4, py = Math.sin(k * .7 + wag * 1.6) * k * .55; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); };
    ctx.lineWidth = 9; path(); ctx.strokeStyle = coat; ctx.lineWidth = 6; path();
    ctx.setLineDash([3, 6]); ctx.lineCap = 'butt'; ctx.strokeStyle = trim; path(); ctx.setLineDash([]);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(18, -1, 1.5, 0, 7); ctx.fill();
    ctx.restore(); return;
  }
  const h = kind === 2 ? 17 : kind === 1 ? 12 : 8, l = kind === 2 ? 15 : 19;
  ctx.fillStyle = trim; ctx.beginPath();
  ctx.moveTo(-l + 4, 0); ctx.lineTo(-l - 9, -8 + wag * 4); ctx.lineTo(-l - 5, wag * 3); ctx.lineTo(-l - 9, 8 + wag * 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  const body = new Path2D(); body.moveTo(l, 1); body.quadraticCurveTo(4, -h * 1.5, -l + 2, 0); body.quadraticCurveTo(4, h * 1.5, l, 1); body.closePath();
  ctx.fillStyle = coat; ctx.fill(body);
  ctx.save(); ctx.clip(body); ctx.fillStyle = trim;
  if (kind === 1) for (const [a, b] of [[-8, -3], [-2, 4], [1, -5], [5, 2], [-7, 4]]) { ctx.beginPath(); ctx.arc(a, b, 1.9, 0, 7); ctx.fill(); }
  else for (const a of kind ? [-8, 0] : [-10, -4, 2]) ctx.fillRect(a, -20, kind ? 4 : 3, 40);
  ctx.restore(); ctx.stroke(body);
  ctx.fillStyle = CREAM; ctx.beginPath(); ctx.arc(l - 7, -1.5, 3, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(l - 6.4, -1.5, 1.3, 0, 7); ctx.fill();
  ctx.restore();
}

const end = (x, y, a, l) => [x + Math.cos(a) * l, y + Math.sin(a) * l];

function limb(ctx, pts, width, color) {
  for (const [w, c] of [[width + 3.4, INK], [width, color]]) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.stroke();
  }
}

// A flutter kick starts at the hip. The knee follows late, and the fin later still.
function leg(ctx, phase, power, far) {
  const hip = [-17, 1];
  const thigh = Math.PI - .04 + Math.sin(phase) * .36 * power;
  const shin = thigh + .1 + (.5 + .5 * Math.sin(phase - 1.25)) * .55 * power;
  const blade = shin - .05 + Math.sin(phase - 2.2) * .5 * power, tip = blade + Math.sin(phase - 3) * .45 * power;
  const knee = end(...hip, thigh, 17), ankle = end(...knee, shin, 16);
  const m = end(...ankle, blade, 13), e = end(...m, tip, 14);
  const nx = -Math.sin(tip), ny = Math.cos(tip), bx = -Math.sin(blade), by = Math.cos(blade);
  ctx.fillStyle = far ? '#a94c35' : CORAL; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(ankle[0] + bx * 3, ankle[1] + by * 3);
  ctx.quadraticCurveTo(m[0] + bx * 4, m[1] + by * 4, e[0] + nx * 5, e[1] + ny * 5);
  ctx.lineTo(e[0] - nx * 5, e[1] - ny * 5);
  ctx.quadraticCurveTo(m[0] - bx * 4, m[1] - by * 4, ankle[0] - bx * 3, ankle[1] - by * 3);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  limb(ctx, [hip, knee, ankle], far ? 6.5 : 7.5, far ? '#a97722' : SUIT);
}

export function drawDiver(ctx, d) {
  const p = d.phase, power = d.power;
  const lampX = Math.cos(d.aim) * 26, lampY = Math.sin(d.aim) * 26;
  ctx.save(); ctx.translate(d.x, d.y);
  const g = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, 220);
  g.addColorStop(0, 'rgba(255,217,122,.42)'); g.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(lampX, lampY); ctx.arc(lampX, lampY, 220, d.aim - .34, d.aim + .34); ctx.closePath(); ctx.fill();

  // Turning around passes through edge-on, the way a body does
  const turn = Math.abs(d.turn) < .16 ? .16 * (d.turn < 0 ? -1 : 1) : d.turn;
  ctx.scale(turn, 1);
  ctx.rotate(d.lean + Math.sin(p) * .035 * power);
  ctx.lineCap = ctx.lineJoin = 'round';
  leg(ctx, p + Math.PI, power, true);
  // Far arm trails along the body
  limb(ctx, [[8, 3], end(8, 3, 2.5 + Math.sin(p * .5) * .1, 11), end(...end(8, 3, 2.5 + Math.sin(p * .5) * .1, 11), 2.95, 10)], 5, '#a97722');
  leg(ctx, p, power, false);
  // Twin tanks
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  for (const [y, c] of [[-16, '#2f7f78'], [-12, '#3f9a91']]) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-15, y, 23, 7, 3.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = CREAM; ctx.fillRect(-7, y + 1.2, 3, 4.6);
  }
  // Torso: broad at the shoulder, narrow at the hip
  ctx.fillStyle = SUIT; ctx.beginPath();
  ctx.moveTo(-19, -4); ctx.quadraticCurveTo(-4, -9, 12, -8); ctx.quadraticCurveTo(17, 0, 11, 8);
  ctx.quadraticCurveTo(-5, 9, -19, 5); ctx.quadraticCurveTo(-22, 0, -19, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = CREAM; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-17, 1.5); ctx.quadraticCurveTo(-4, 2, 9, 1); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(-11, 7); ctx.stroke();
  // Air hose
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(8, -13); ctx.quadraticCurveTo(12, -21, 20, -15); ctx.stroke();
  // Copper helmet
  ctx.fillStyle = RUST; ctx.beginPath(); ctx.arc(21, -4, 11.5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#e09a55'; ctx.beginPath(); ctx.arc(21, -4, 8.6, 3.5, 4.9); ctx.stroke();
  ctx.strokeStyle = INK; ctx.fillStyle = '#bfe0dd'; ctx.beginPath(); ctx.arc(25.5, -3.5, 5.8, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = CREAM; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(25.5, -3.5, 3.4, 3.4, 4.6); ctx.stroke();
  // Near arm reaches ahead with the lamp
  const reach = .32 + Math.sin(p * .5) * .06, elbow = end(9, 3, reach + .75, 11), hand = end(...elbow, reach - .2, 13);
  limb(ctx, [[9, 3], elbow, hand], 5.5, SUIT);
  ctx.fillStyle = CREAM; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.roundRect(hand[0] - 2, hand[1] - 4, 10, 8, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(hand[0] + 8, hand[1], 3.4, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
}
