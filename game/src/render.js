// Skyvale Ring Run — canvas renderer: sky, terrain, rings, the plane
// and the whole HUD. Reads World state, never changes it.

import { KEYS_HELP, PLANE, VALLEYS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { waveNoise } from './random.js';
import { clamp, rad } from './world.js';

const W = VIEW_WIDTH;
const H = VIEW_HEIGHT;
const HORIZON = 208;

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.rainDrops = [];
    for (let i = 0; i < 130; i += 1) {
      this.rainDrops.push({ x: Math.random() * W, y: Math.random() * H, s: 9 + Math.random() * 14 });
    }
  }

  draw(world, timeSec) {
    const ctx = this.ctx;
    const spec = VALLEYS[world.valleyIndex];
    ctx.clearRect(0, 0, W, H);
    this.drawSky(spec, timeSec);
    this.drawHills(spec, world.plane.dist, -1);
    this.drawHills(spec, world.plane.dist, 1);
    this.drawGround(spec, world.plane.dist);
    this.drawRiver(spec, world.plane.dist);
    this.drawRings(world);
    this.drawPlane(world, timeSec);
    if (spec.rain) this.drawRain(timeSec);
    this.drawVignette(spec);
    this.drawHud(world, spec);
    if (world.mode === 'title') this.drawTitle(world, spec);
    if (world.mode === 'paused') this.drawBanner('PAUSED', 'Escape or click to resume — the valley waits.');
    if (world.mode === 'valleyClear') this.drawValleyClear(world, spec);
    if (world.mode === 'complete') this.drawComplete(world);
    if (world.mode === 'timeUp') this.drawTimeUp(world, spec);
  }

  drawSky(spec, timeSec) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
    grad.addColorStop(0, spec.skyTop);
    grad.addColorStop(0.62, spec.skyMid);
    grad.addColorStop(1, spec.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, HORIZON + 60);
    // Sun / low light disc.
    ctx.fillStyle = spec.sun;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(spec.sunX * W, spec.sunY * H, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(spec.sunX * W, spec.sunY * H, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Slow clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 6; i += 1) {
      const cx = ((i * 190 + timeSec * (4 + i)) % (W + 180)) - 90;
      const cy = 34 + (i % 3) * 34;
      this.cloud(cx, cy, 34 + (i % 2) * 16);
    }
  }

  cloud(x, y, r) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 0.8, y + 4, r * 0.72, 0, Math.PI * 2);
    ctx.arc(x - r * 0.8, y + 5, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHills(spec, dist, layer) {
    const ctx = this.ctx;
    const depth = layer < 0 ? 0.35 : 0.62;
    const base = HORIZON - (layer < 0 ? 26 : 4);
    ctx.fillStyle = layer < 0 ? spec.farHill : spec.nearHill;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON + 40);
    for (let x = 0; x <= W; x += 24) {
      const n = waveNoise((x + dist * depth) * 0.004, 1.1, 2.7 + layer);
      const peak = base - 34 - n * 30 - (layer > 0 ? 12 : 0);
      ctx.lineTo(x, peak);
    }
    ctx.lineTo(W, HORIZON + 40);
    ctx.closePath();
    ctx.fill();
    // Snow caps on the far range.
    if (layer < 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let x = 40; x < W; x += 150) {
        const n = waveNoise((x + dist * depth) * 0.004, 1.1, 1.7);
        const y = base - 58 - n * 30;
        ctx.beginPath();
        ctx.moveTo(x - 13, y + 13);
        ctx.lineTo(x, y);
        ctx.lineTo(x + 13, y + 13);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  drawGround(spec, dist) {
    const ctx = this.ctx;
    ctx.fillStyle = spec.ground;
    ctx.fillRect(0, HORIZON + 30, W, H - HORIZON - 30);
    // Perspective field stripes scrolling with distance.
    const stripeH = 26;
    const offset = (dist * 0.55) % (stripeH * 2);
    for (let y = HORIZON + 30 - stripeH * 2 + offset; y < H; y += stripeH) {
      const t = (y - HORIZON) / (H - HORIZON);
      ctx.fillStyle = spec.groundAlt;
      ctx.globalAlpha = 0.35 + t * 0.3;
      ctx.fillRect(0, y, W, stripeH * (0.4 + t));
    }
    ctx.globalAlpha = 1;
    // Valley walls closing in at the edges.
    ctx.fillStyle = spec.nearHill;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON + 24);
    ctx.lineTo(150, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W, HORIZON + 24);
    ctx.lineTo(W - 150, H);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  drawRiver(spec, dist) {
    const ctx = this.ctx;
    ctx.strokeStyle = spec.river;
    ctx.lineWidth = 13;
    ctx.beginPath();
    for (let y = HORIZON + 36; y <= H; y += 18) {
      const t = (y - HORIZON) / (H - HORIZON);
      const cx = W / 2 + Math.sin((y + dist * 0.4) * 0.012) * 120 * t + 60 * t;
      if (y === HORIZON + 36) ctx.moveTo(cx, y);
      else ctx.lineTo(cx, y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  project(world, ring) {
    const ahead = ring.dist - world.plane.dist;
    if (ahead < -30 || ahead > 2600) return null;
    const t = clamp(1 - ahead / 2600, 0, 1);
    const scale = 0.06 + t * t * 0.95;
    const x = W / 2 + (ring.lateral - world.plane.lateral) * scale * 1.35 + (ring.lateral - world.plane.lateral) * 0.12;
    const y = HORIZON + 66 - (ring.altFt - world.plane.altFt) * 0.055 * (0.4 + scale) + (1 - scale) * 26;
    return { x, y, scale, ahead };
  }

  drawRings(world) {
    const ctx = this.ctx;
    // Draw far to near so near rings paint over far ones.
    const sorted = [...world.rings].sort((a, b) => b.dist - a.dist);
    for (const ring of sorted) {
      const p = this.project(world, ring);
      if (!p) continue;
      const r = 64 * p.scale + 5;
      let stroke = '#ffc93c';
      if (ring.state === 'cleared') stroke = '#7de38b';
      if (ring.state === 'missed') stroke = '#e35d5d';
      const isNext = world.rings[world.nextRing] === ring;
      ctx.lineWidth = Math.max(2, 7 * p.scale);
      ctx.strokeStyle = stroke;
      ctx.globalAlpha = ring.state === 'pending' ? 0.65 + p.scale * 0.35 : 0.45;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (isNext && ring.state === 'pending') {
        ctx.fillStyle = 'rgba(255,201,60,0.16)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff7dd';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('NEXT', p.x, p.y - r - 8);
      }
    }
    ctx.lineWidth = 1;
  }

  drawPlane(world, timeSec) {
    const ctx = this.ctx;
    const plane = world.plane;
    const cx = W / 2 + plane.lateral * 0.18;
    const cy = 392 + Math.sin(timeSec * 2.1) * 3 - plane.pitchDeg * 1.1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad(plane.bankDeg) * 0.55);
    // Shadow of the wing line, then the little prop plane from behind.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 58, 74, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wings.
    ctx.fillStyle = '#e8eef4';
    ctx.strokeStyle = '#31435c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-86, 6);
    ctx.lineTo(-14, -6);
    ctx.lineTo(14, -6);
    ctx.lineTo(86, 6);
    ctx.lineTo(78, 16);
    ctx.lineTo(-78, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wing tips in valley gold.
    ctx.fillStyle = '#ffc93c';
    ctx.fillRect(-86, 4, 12, 10);
    ctx.fillRect(74, 4, 12, 10);
    // Fuselage.
    ctx.fillStyle = '#f4f7fa';
    ctx.beginPath();
    ctx.ellipse(0, 2, 17, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tail.
    ctx.fillStyle = '#d84f4f';
    ctx.beginPath();
    ctx.moveTo(-4, -34);
    ctx.lineTo(0, -52);
    ctx.lineTo(5, -34);
    ctx.closePath();
    ctx.fill();
    // Cockpit glass.
    ctx.fillStyle = '#79c7e8';
    ctx.beginPath();
    ctx.ellipse(0, -8, 8, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spinning prop blur at the nose (bottom, coming toward viewer).
    ctx.strokeStyle = 'rgba(30,40,55,0.55)';
    ctx.lineWidth = 3;
    const propAngle = plane.propSpin % Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(propAngle) * -20, 26 + Math.sin(propAngle) * 5);
    ctx.lineTo(Math.cos(propAngle) * 20, 26 - Math.sin(propAngle) * 5);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.restore();
  }

  drawRain(timeSec) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(190,215,240,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const drop of this.rainDrops) {
      const y = (drop.y + timeSec * 320) % H;
      const x = (drop.x + timeSec * 60) % W;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + drop.s);
    }
    ctx.stroke();
  }

  drawVignette(spec) {
    const ctx = this.ctx;
    ctx.fillStyle = spec.fog;
    ctx.fillRect(0, HORIZON - 10, W, 60);
  }

  panel(x, y, w, h) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,18,30,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.stroke();
  }

  instrument(label, value, x, y, colour) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y);
    ctx.fillStyle = colour || '#b8f0c0';
    ctx.font = 'bold 21px ui-monospace, monospace';
    ctx.fillText(value, x, y + 24);
  }

  drawHud(world, spec) {
    const ctx = this.ctx;
    const plane = world.plane;
    this.panel(14, 12, 428, 58);
    this.instrument('ALT ft', String(Math.round(plane.altFt)), 26, 30);
    this.instrument('SPD kt', String(Math.round(plane.speedKt)), 118, 30, plane.stalled ? '#ff8f7a' : '#b8f0c0');
    this.instrument('HDG', String(Math.round(plane.headingDeg)).padStart(3, '0') + '°', 210, 30);
    this.instrument('THR', Math.round(plane.throttle * 100) + '%', 302, 30, '#ffd98f');
    // Artificial horizon strip.
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(386, 22, 44, 38, 5);
    ctx.clip();
    ctx.fillStyle = '#5ea9e6';
    ctx.fillRect(386, 22, 44, 38);
    ctx.fillStyle = '#8a6844';
    const horizonShift = clamp(plane.pitchDeg, -18, 18) * 0.7;
    ctx.save();
    ctx.translate(408, 41 + horizonShift);
    ctx.rotate(rad(-plane.bankDeg) * 0.6);
    ctx.fillRect(-30, 0, 60, 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-14, -1, 28, 2);
    ctx.restore();
    ctx.restore();
    ctx.fillStyle = '#ffc93c';
    ctx.fillRect(406, 39, 4, 4);

    // Mission panel, top right.
    this.panel(W - 300, 12, 286, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(spec.name, W - 288, 32);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3f5';
    const info = world.nextRingInfo();
    const nextText = info ? 'Next ring ' + Math.round(info.ahead) + ' m' : 'Final ring passed';
    ctx.fillText(nextText + '  ·  Rings left ' + world.ringsRemaining(), W - 288, 50);
    ctx.fillText('MISS ' + world.misses + '  ·  Combo x' + Math.max(1, world.combo) + '  ·  ' + formatTime(world.timeLeft), W - 288, 66 - 2);

    // Score strip, bottom left.
    this.panel(14, H - 52, 330, 38);
    ctx.fillStyle = '#ffd98f';
    ctx.font = 'bold 16px ui-monospace, monospace';
    ctx.fillText('SCORE ' + (world.totalScore + world.valleyScore), 26, H - 27);
    ctx.fillStyle = '#cfe3f5';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('valley ' + world.valleyScore, 190, H - 27);

    if (plane.stalled && world.mode === 'flying') {
      ctx.fillStyle = Math.floor(performance.now() / 300) % 2 ? '#ff5a3c' : '#ffd0c2';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STALL — ADD THROTTLE', W / 2, 108);
    }
    if (world.messageT > 0 && world.message) {
      ctx.fillStyle = 'rgba(255,247,221,0.95)';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.message, W / 2, 138);
    }
    if (VALLEYS[world.valleyIndex].wind && world.mode === 'flying') {
      const wind = Math.round(world.windAt());
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('GUST ' + (wind >= 0 ? '+' : '') + wind, W - 16, H - 18);
    }
  }

  drawTitle(world, spec) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,14,24,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffc93c';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('SKYVALE RING RUN', W / 2, 148);
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Fly the little prop plane through every gold ring across three valleys.', W / 2, 182);
    ctx.fillText('Dawn, Noon Peaks and Storm Dusk — 36 rings, one clock per valley.', W / 2, 206);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3f5';
    KEYS_HELP.forEach((line, i) => {
      ctx.fillText(line, W / 2, 252 + i * 22);
    });
    ctx.fillStyle = '#7de38b';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('Press any key or click to take off', W / 2, 386);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('First valley: ' + spec.name + ' — clear rings in a row to grow your combo.', W / 2, 420);
    void world;
  }

  drawBanner(title, sub) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,14,24,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(title, W / 2, 250);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3f5';
    ctx.fillText(sub, W / 2, 282);
  }

  drawValleyClear(world, spec) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,20,14,0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7de38b';
    ctx.font = 'bold 38px system-ui, sans-serif';
    ctx.fillText(spec.short + ' CLEARED', W / 2, 216);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Valley score ' + world.valleyScore + ' (time bonus ' + (world.timeBonus || 0) + ')', W / 2, 252);
    ctx.fillText('Best combo x' + world.bestCombo + ' · misses ' + world.misses, W / 2, 278);
    ctx.fillStyle = '#ffd98f';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('Press any key for the next valley', W / 2, 322);
  }

  drawComplete(world) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,14,24,0.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffc93c';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.fillText('ALL VALLEYS FLOWN', W / 2, 208);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Final score ' + world.totalScore, W / 2, 250);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3f5';
    ctx.fillText('Rings cleared ' + world.totalCleared + ' of 36 · missed ' + world.totalMissed, W / 2, 280);
    ctx.fillText('Best combo x' + world.bestCombo, W / 2, 306);
    ctx.fillStyle = '#7de38b';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Press R or any key to fly it again', W / 2, 348);
  }

  drawTimeUp(world, spec) {
    this.drawBanner('OUT OF TIME', spec.short + ' — press R to retry this valley. Score so far: ' + (world.totalScore + world.valleyScore));
  }
}

export function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + String(r).padStart(2, '0');
}
