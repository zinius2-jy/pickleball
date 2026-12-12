import { CFG } from './config.js';
import { project } from './layout.js';
import { predictLanding } from './physics.js';
import { STICK_RADIUS } from './stick.js';

const COLORS = {
  bg: '#2f6e4f',
  court: '#2f6fb3',
  kitchen: '#3a7fc4',
  line: '#ffffff',
  net: 'rgba(235,240,245,0.22)',
  ball: '#e8ff3a',
  shadow: 'rgba(0,0,0,0.28)',
  me: '#ff7a45',
  ai: '#a46bff',
  text: '#ffffff',
  dim: 'rgba(10,20,30,0.62)',
};

const W = CFG.COURT_HALF_W, L = CFG.COURT_HALF_L, K = CFG.KITCHEN;

const RESULT_TEXT = {
  out: '아웃!', net: '네트!', kitchen: '키친 폴트!', 'serve-fault': '서브 폴트!', 'return-volley': '서브는 튄 다음에!',
};

function poly(ctx, Lo, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => { const p = project(Lo, x, y, 0); i ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy); });
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function line(ctx, Lo, x0, y0, x1, y1, width) {
  const a = project(Lo, x0, y0, 0), b = project(Lo, x1, y1, 0);
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy);
  ctx.lineWidth = width; ctx.strokeStyle = COLORS.line; ctx.stroke();
}

function drawCourt(ctx, Lo) {
  ctx.fillStyle = COLORS.bg; ctx.fillRect(-40, -40, Lo.w + 80, Lo.h + 80);
  poly(ctx, Lo, [[-W, -L], [W, -L], [W, L], [-W, L]], COLORS.court);
  poly(ctx, Lo, [[-W, -K], [W, -K], [W, K], [-W, K]], COLORS.kitchen);
  const lw = Math.max(1.5, Lo.scale * 0.05);
  line(ctx, Lo, -W, -L, W, -L, lw); line(ctx, Lo, -W, L, W, L, lw);
  line(ctx, Lo, -W, -L, -W, L, lw); line(ctx, Lo, W, -L, W, L, lw);
  line(ctx, Lo, -W, -K, W, -K, lw); line(ctx, Lo, -W, K, W, K, lw);
  line(ctx, Lo, 0, -L, 0, -K, lw); line(ctx, Lo, 0, K, 0, L, lw);
}

function drawNet(ctx, Lo) {
  const a = project(Lo, -W - 0.3, 0, 0), b = project(Lo, W + 0.3, 0, 0);
  const at = project(Lo, -W - 0.3, 0, CFG.NET_H), bt = project(Lo, W + 0.3, 0, CFG.NET_H);
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.lineTo(bt.sx, bt.sy); ctx.lineTo(at.sx, at.sy); ctx.closePath();
  ctx.fillStyle = COLORS.net; ctx.fill();
  // Mesh lines so it reads as a net, not a wall.
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(20,30,40,0.35)';
  for (let i = 1; i < 14; i++) {
    const x = -W - 0.3 + (2 * W + 0.6) * i / 14;
    const g = project(Lo, x, 0, 0), top = project(Lo, x, 0, CFG.NET_H);
    ctx.beginPath(); ctx.moveTo(g.sx, g.sy); ctx.lineTo(top.sx, top.sy); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(at.sx, at.sy); ctx.lineTo(bt.sx, bt.sy);
  ctx.lineWidth = Math.max(2, Lo.scale * 0.06); ctx.strokeStyle = '#fff'; ctx.stroke();
}

// Per-side animation memory: walk cycle from distance moved, swing from the last hit.
const anim = { player: { x: 0, y: 0, phase: 0, moving: 0, swingT: -9 }, ai: { x: 0, y: 0, phase: 0, moving: 0, swingT: -9 } };
const SKIN = '#f2c29b', HAIR = '#3b2a20', SHORTS = '#26324a', SHOE = '#f4f4f4';

function stroke(ctx, a, b, width, color) {
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy);
  ctx.lineWidth = width; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.stroke();
}

// A small person: back view for me (facing the net, up the screen), front view for the opponent.
function drawPlayer(ctx, Lo, pos, color, facingUp, glow, a, now) {
  const P = (z, dx = 0, dy = 0) => project(Lo, pos.x + dx, pos.y + dy, z);
  const foot = P(0);
  const m = Lo.scale * foot.r; // px per metre at this depth
  ctx.beginPath(); ctx.ellipse(foot.sx, foot.sy, m * 0.42, m * 0.16, 0, 0, Math.PI * 2); ctx.fillStyle = COLORS.shadow; ctx.fill();
  if (glow) {
    ctx.beginPath(); ctx.ellipse(foot.sx, foot.sy, Lo.scale * CFG.REACH * foot.r, Lo.scale * CFG.REACH * foot.r * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
  }
  const side = facingUp ? 1 : -1; // racket hand appears on screen right for me, left for the opponent
  const stride = 0.2 * a.moving * Math.sin(a.phase);

  // legs + shoes
  const hipL = P(0.62, -0.09), hipR = P(0.62, 0.09);
  const footL = P(0.04, -0.12, stride), footR = P(0.04, 0.12, -stride);
  stroke(ctx, hipL, footL, m * 0.11, SKIN); stroke(ctx, hipR, footR, m * 0.11, SKIN);
  stroke(ctx, footL, P(0, -0.12, stride), m * 0.13, SHOE); stroke(ctx, footR, P(0, 0.12, -stride), m * 0.13, SHOE);
  // shorts and shirt
  stroke(ctx, P(0.6), P(0.82), m * 0.3, SHORTS);
  stroke(ctx, P(0.86), P(1.3), m * 0.34, color);

  // arms: free arm hangs, racket arm swings up after a hit
  const sh = P(1.3), shFree = { sx: sh.sx - side * m * 0.15, sy: sh.sy }, shRacket = { sx: sh.sx + side * m * 0.15, sy: sh.sy };
  const armLen = m * 0.5;
  const handFree = { sx: shFree.sx - side * armLen * 0.35, sy: shFree.sy + armLen * 0.92 };
  stroke(ctx, shFree, handFree, m * 0.09, SKIN);
  const age = now - a.swingT;
  const k = age >= 0 && age < 0.3 ? Math.sin((age / 0.3) * Math.PI) : 0; // 0 → 1 → 0
  const ang = 0.7 + k * 1.9; // radians from straight down, swinging outward and up
  const hand = { sx: shRacket.sx + side * armLen * Math.sin(ang), sy: shRacket.sy + armLen * Math.cos(ang) };
  stroke(ctx, shRacket, hand, m * 0.09, SKIN);
  // paddle: short handle then a round face, continuing the arm's line
  const dx = (hand.sx - shRacket.sx) / armLen, dy = (hand.sy - shRacket.sy) / armLen;
  const face = { sx: hand.sx + dx * m * 0.22, sy: hand.sy + dy * m * 0.22 };
  stroke(ctx, hand, face, m * 0.05, '#333');
  ctx.beginPath(); ctx.ellipse(face.sx + dx * m * 0.08, face.sy + dy * m * 0.08, m * 0.12, m * 0.15, Math.atan2(dy, dx) + Math.PI / 2, 0, Math.PI * 2);
  ctx.fillStyle = '#222'; ctx.fill();

  // neck + head
  const head = P(1.55), hr = m * 0.15;
  stroke(ctx, P(1.3), P(1.42), m * 0.09, SKIN);
  ctx.beginPath(); ctx.arc(head.sx, head.sy, hr, 0, Math.PI * 2); ctx.fillStyle = facingUp ? HAIR : SKIN; ctx.fill();
  if (facingUp) {
    // back of the head: mostly hair, a bit of neck skin at the bottom
    ctx.beginPath(); ctx.arc(head.sx, head.sy, hr, Math.PI * 0.2, Math.PI * 0.8); ctx.closePath(); ctx.fillStyle = SKIN; ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(head.sx, head.sy, hr, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fillStyle = HAIR; ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(head.sx - hr * 0.38, head.sy + hr * 0.1, Math.max(1, hr * 0.12), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(head.sx + hr * 0.38, head.sy + hr * 0.1, Math.max(1, hr * 0.12), 0, Math.PI * 2); ctx.fill();
  }
}

function updateAnim(s, now) {
  for (const who of ['player', 'ai']) {
    const a = anim[who], p = s[who];
    const d = Math.hypot(p.x - a.x, p.y - a.y);
    if (d > 0.5) { a.x = p.x; a.y = p.y; continue; } // teleport (new point): no walk step
    a.phase += d * 9;
    a.moving += ((d > 0.002 ? 1 : 0) - a.moving) * 0.25;
    a.x = p.x; a.y = p.y;
  }
  // After a hit the ball heads away from the hitter: towards y<0 means I hit it.
  if (s.events.includes('hit')) anim[s.ball.vy < 0 ? 'player' : 'ai'].swingT = now;
}

function drawBall(ctx, Lo, ball, fx, trailPts) {
  const g = project(Lo, ball.x, ball.y, 0);
  const p = project(Lo, ball.x, ball.y, Math.max(0, ball.z));
  const r = Math.max(4, Lo.scale * 0.11 * p.r);
  ctx.beginPath(); ctx.ellipse(g.sx, g.sy, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fillStyle = COLORS.shadow; ctx.fill();
  if (fx.trail > 0) {
    trailPts.forEach((t, i) => {
      const q = project(Lo, t.x, t.y, Math.max(0, t.z));
      ctx.beginPath(); ctx.arc(q.sx, q.sy, r * (i / trailPts.length), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232,255,58,${0.35 * (i / trailPts.length) * (fx.trail / 0.35)})`; ctx.fill();
    });
  }
  ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2); ctx.fillStyle = COLORS.ball; ctx.fill();
  if (fx.flash > 0) { ctx.beginPath(); ctx.arc(p.sx, p.sy, r * (1 + fx.flash), 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${fx.flash})`; ctx.fill(); }
}

function text(ctx, str, x, y, size, color = COLORS.text, weight = 700, align = 'center') {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText(str, x + 1.5, y + 2);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

function dim(ctx, Lo) { ctx.fillStyle = COLORS.dim; ctx.fillRect(0, 0, Lo.w, Lo.h); }

function drawHud(ctx, Lo, s, fx) {
  const u = Math.min(Lo.w, Lo.h * 0.6) / 20;
  const y = Lo.hudY;
  const popScale = 1 + fx.pop * 0.8;
  // Top left: score, and the level under it.
  const x = u * 0.9;
  text(ctx, `나 ${s.match.score.player} : ${s.match.score.ai} 상대`, x, y, u * 1.15 * popScale, COLORS.text, 700, 'left');
  ctx.save(); ctx.globalAlpha = 0.85; text(ctx, `레벨 ${s.level}`, x, y + u * 1.35, u * 0.75, '#fff', 600, 'left'); ctx.restore();
}

function formatTime(sec) {
  const m = Math.floor(sec / 60), r = Math.round(sec % 60);
  return m > 0 ? `${m}분 ${r}초` : `${r}초`;
}

function drawFinger(ctx, Lo, t) {
  const k = (t % 1.4) / 1.4;
  const x = Lo.w / 2, y0 = Lo.h * 0.8, y1 = Lo.h * 0.62;
  const y = y0 + (y1 - y0) * Math.min(1, k * 1.4);
  ctx.globalAlpha = k < 0.8 ? 1 : (1 - k) * 5;
  ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, Lo.w * 0.05, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.globalAlpha = 1;
}

// Left-thumb stick: base ring where the thumb went down, knob following it.
// With no thumb down, a faint ghost in the lower left shows where to steer.
function drawStick(ctx, Lo, stick) {
  const R = STICK_RADIUS;
  let ox, oy, kx, ky, alpha;
  if (stick) {
    ox = stick.ox; oy = stick.oy;
    const dx = stick.x - ox, dy = stick.y - oy, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
    kx = ox + dx * k; ky = oy + dy * k; alpha = 0.55;
  } else {
    ox = kx = Lo.w * 0.2; oy = ky = Lo.h * 0.9; alpha = 0.22;
  }
  ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(ox, oy, R, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.beginPath(); ctx.arc(kx, ky, R * 0.45, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.globalAlpha = 1;
}

// Where a ball coming to me will land: steering needs a target.
function drawLandingMark(ctx, Lo, s) {
  if (!s.rally || s.rally.lastHitter !== 'ai' || s.ball.vy <= 0 || s.rally.bouncesSinceHit > 0) return;
  const land = predictLanding(s.ball);
  if (land.y <= 0) return;
  const p = project(Lo, land.x, land.y, 0), m = Lo.scale * p.r;
  ctx.beginPath(); ctx.ellipse(p.sx, p.sy, m * 0.3, m * 0.12, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(232,255,58,0.8)'; ctx.stroke();
}

export function render(ctx, Lo, s, fx, ui) {
  const u = Math.min(Lo.w, Lo.h * 0.6) / 20;
  ctx.save();
  const sh = fx.shakeOffset(); ctx.translate(sh.dx, sh.dy);
  drawCourt(ctx, Lo);

  const comingToPlayer = s.rally && s.ball.vy > 0 && s.rally.lastHitter === 'ai' && s.ball.y > 0;
  const glow = comingToPlayer && Math.hypot(s.ball.x - s.player.x, s.ball.y - s.player.y) <= CFG.REACH * 1.2;
  updateAnim(s, ui.t);
  if (s.phase === 'rally') drawLandingMark(ctx, Lo, s);
  const items = [
    { y: s.ai.y, draw: () => drawPlayer(ctx, Lo, s.ai, COLORS.ai, false, false, anim.ai, ui.t) },
    { y: s.player.y, draw: () => drawPlayer(ctx, Lo, s.player, COLORS.me, true, glow, anim.player, ui.t) },
    { y: s.ball.y + 0.01, draw: () => drawBall(ctx, Lo, s.ball, fx, ui.trail) },
  ].sort((a, b) => a.y - b.y);
  // Things beyond the net are drawn before it, the rest after.
  for (const it of items.filter(i => i.y < 0)) it.draw();
  drawNet(ctx, Lo);
  for (const it of items.filter(i => i.y >= 0)) it.draw();
  ctx.restore();
  if (s.manual && (s.phase === 'serve' || s.phase === 'rally' || s.phase === 'pointEnd')) drawStick(ctx, Lo, ui.stick);

  if (s.phase !== 'title') drawHud(ctx, Lo, s, fx);

  switch (s.phase) {
    case 'title':
      dim(ctx, Lo);
      text(ctx, '피클볼 한 판', Lo.w / 2, Lo.h * 0.36, u * 2.2);
      text(ctx, `최고 레벨 ${ui.best}`, Lo.w / 2, Lo.h * 0.45, u * 0.95, '#e8ff3a', 600);
      text(ctx, '탭해서 시작', Lo.w / 2, Lo.h * 0.62 + Math.sin(ui.t * 4) * 4, u * 1.1);
      break;
    case 'tutorial':
      dim(ctx, Lo);
      if (s.manual) {
        text(ctx, '왼쪽: 끌어서 움직이기', Lo.w / 2, Lo.h * 0.24, u * 1.2);
        text(ctx, '오른쪽: 위로 쓸어서 치기', Lo.w / 2, Lo.h * 0.31, u * 1.2);
      } else {
        text(ctx, '위로 쓸어서 치기', Lo.w / 2, Lo.h * 0.3, u * 1.5);
      }
      text(ctx, '짧게 = 살짝 (딩크)   길고 빠르게 = 세게', Lo.w / 2, Lo.h * 0.38, u * 0.8, '#fff', 500);
      text(ctx, '키친(네트 앞)에 떨어지는 공은', Lo.w / 2, Lo.h * 0.46, u * 0.8, '#fff', 500);
      text(ctx, '한 번 튄 다음에 쳐요', Lo.w / 2, Lo.h * 0.5, u * 0.8, '#fff', 500);
      drawFinger(ctx, Lo, ui.t);
      text(ctx, '쓸어서 시작', Lo.w / 2, Lo.h * 0.9, u * 0.9);
      break;
    case 'serve':
      if (s.match.server === 'player') text(ctx, s.manual ? '오른쪽을 위로 쓸어서 서브' : '위로 쓸어서 서브', s.manual ? Lo.w * 0.68 : Lo.w / 2, Lo.h * 0.92, u * 0.85, '#fff', 600);
      break;
    case 'pointEnd': {
      const r = s.lastResult;
      const mine = r.winner === 'player';
      const msg = RESULT_TEXT[r.reason] || (mine ? '득점!' : '실점');
      text(ctx, msg, Lo.w / 2, Lo.h * 0.46, u * 2, mine ? '#e8ff3a' : '#ffb3a0');
      break;
    }
    case 'matchEnd': {
      dim(ctx, Lo);
      const won = s.match.winner === 'player';
      text(ctx, won ? '이겼어요!' : '졌어요', Lo.w / 2, Lo.h * 0.36, u * 2.4, won ? '#e8ff3a' : '#fff');
      text(ctx, `${s.match.score.player} : ${s.match.score.ai}   ·   ${formatTime(s.time)}`, Lo.w / 2, Lo.h * 0.45, u * 1, '#fff', 600);
      text(ctx, won ? `다음 상대: 레벨 ${s.level + 1}` : `다시 레벨 ${s.level}`, Lo.w / 2, Lo.h * 0.51, u * 0.85, '#fff', 500);
      text(ctx, '탭해서 다시 하기', Lo.w / 2, Lo.h * 0.66 + Math.sin(ui.t * 4) * 4, u * 1.1);
      break;
    }
    case 'paused':
      dim(ctx, Lo);
      text(ctx, '일시정지', Lo.w / 2, Lo.h * 0.42, u * 2);
      text(ctx, '탭해서 계속', Lo.w / 2, Lo.h * 0.52, u * 1);
      break;
  }

  if (Lo.rotateHint) {
    ctx.fillStyle = '#163a2a'; ctx.fillRect(0, 0, Lo.w, Lo.h);
    text(ctx, '세로로 돌려주세요', Lo.w / 2, Lo.h / 2, Math.min(Lo.w, Lo.h) / 12);
    text(ctx, '(탭하면 그냥 하기)', Lo.w / 2, Lo.h / 2 + Math.min(Lo.w, Lo.h) / 8, Math.min(Lo.w, Lo.h) / 22);
  }
}
