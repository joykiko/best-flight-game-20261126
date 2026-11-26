// The renderer: a pseudo-3D chase view drawn with plain canvas paths. The valley is a
// strip of terrain slices projected from the plane's own position and heading, the
// plane is a hand-drawn vector Kestrel, and the cockpit strip carries three lit gauges.
// Everything is drawn from world state — no images, no fonts, no network.

import { LEVELS, PLANE, RING, SCREEN_CLEAR, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, TIME_BONUS_PER_SEC, VALLEY, VIEW } from './config.js';

const FOG_FAR = VALLEY.drawDistance;

/** Parse a #rrggbb or rgb(r,g,b) colour into [r, g, b]. */
function toRgb(colour) {
  if (colour.startsWith('#')) {
    const p = parseInt(colour.slice(1), 16);
    return [(p >> 16) & 255, (p >> 8) & 255, p & 255];
  }
  const m = colour.match(/\d+(\.\d+)?/g);
  return [Number(m[0]), Number(m[1]), Number(m[2])];
}

/** Mix two colours, t in 0..1. Accepts hex or rgb() strings. */
function mix(a, b, t) {
  const pa = toRgb(a);
  const pb = toRgb(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function shade(hex, f) {
  const [r, g, b] = toRgb(hex);
  return `rgb(${Math.min(255, Math.round(r * f))},${Math.min(255, Math.round(g * f))},${Math.min(255, Math.round(b * f))})`;
}

const SLICES = [];
for (let d = 26; d < FOG_FAR; d *= 1.145) SLICES.push(d);
SLICES.push(FOG_FAR);
const LATERAL = [-1700, -1250, -950, -720, -540, -400, -300, -225, -165, -115, -70, -25, 25, 70, 115, 165, 225, 300, 400, 540, 720, 950, 1250, 1700];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = VIEW.width;
  const H = VIEW.height;

  function frame(world, screen, opts) {
    const level = world.level;
    const p = world.plane;
    const headingRad = (p.headingDeg * Math.PI) / 180;
    const sinH = Math.sin(headingRad);
    const cosH = Math.cos(headingRad);
    const camY = p.y + 7;
    const focal = 600 + (p.speedKt - PLANE.startSpeedKt) * 0.9;
    const cx = W / 2;
    const horizonY = H * 0.46 + p.pitch * 44;
    const roll = (-p.bankDeg * 0.30 * Math.PI) / 180;

    function project(x, y, z) {
      const dx = x - p.x;
      const dz = z - p.z;
      const viewZ = dx * sinH + dz * cosH;
      if (viewZ < 4) return null;
      const viewX = dx * cosH - dz * sinH;
      let sx = cx + (viewX * focal) / viewZ;
      let sy = horizonY - ((y - camY) * focal) / viewZ;
      if (roll !== 0) {
        const rx = sx - cx;
        const ry = sy - horizonY;
        sx = cx + rx * Math.cos(roll) - ry * Math.sin(roll);
        sy = horizonY + rx * Math.sin(roll) + ry * Math.cos(roll);
      }
      return { x: sx, y: sy, z: viewZ };
    }

    drawSky(world, level, headingRad, horizonY);
    drawTerrain(world, level, project, sinH, cosH);
    drawAirfield(world, project);
    drawDecor(world, level, project);
    drawClouds(world, project, false);
    drawRings(world, project, headingRad);
    drawParticles(world, project);
    drawClouds(world, project, true);
    if (level.rain > 0 && screen === SCREEN_PLAY) drawRain(world, level);
    if (!(screen === SCREEN_OVER && world.over === 'crash')) drawPlane(world, project, cx);
    drawGuideArrow(world, project);
    if (screen === SCREEN_PLAY) drawHud(world, level, opts);
    if (screen === SCREEN_TITLE) drawTitle(world, level, opts);
    if (screen === SCREEN_OVER) drawOver(world, opts);
    if (screen === SCREEN_CLEAR) drawClear(world, opts);
    if (screen === SCREEN_WIN) drawWin(world, opts);
    if (opts && opts.paused) drawPaused();
  }

  function drawSky(world, level, headingRad, horizonY) {
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    grad.addColorStop(0, level.sky[0]);
    grad.addColorStop(0.62, level.sky[1]);
    grad.addColorStop(1, level.sky[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Ground haze below the horizon, so a low camera never shows bare sky under the terrain.
    ctx.fillStyle = mix(level.floor, level.fog, 0.3);
    ctx.fillRect(0, Math.max(0, horizonY - 2), W, H);
    // Sun: fixed in the world at a bearing, so it swings as the plane turns.
    const sunBearing = Math.atan2(level.sun.x - 0.5, 1.6);
    let rel = sunBearing - headingRad;
    const sx = W / 2 + Math.tan(Math.max(-1.2, Math.min(1.2, rel))) * W * 0.62;
    const sy = level.sun.y * H;
    if (Math.abs(rel) < 1.25) {
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 130);
      glow.addColorStop(0, level.sun.colour);
      glow.addColorStop(0.25, level.sun.colour + 'aa');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 140, sy - 140, 280, 280);
      ctx.beginPath();
      ctx.arc(sx, sy, 26, 0, Math.PI * 2);
      ctx.fillStyle = level.sun.colour;
      ctx.fill();
    }
    // Distant mountain silhouettes along the horizon.
    ctx.beginPath();
    ctx.moveTo(0, H * 0.47);
    for (let x = 0; x <= W; x += 32) {
      const n = Math.sin(x * 0.011 + world.seed * 3.1) * 14 + Math.sin(x * 0.004 + world.seed) * 22;
      ctx.lineTo(x, H * 0.47 - 26 - n - (x % 96 === 0 ? 9 : 0));
    }
    ctx.lineTo(W, H * 0.47);
    ctx.closePath();
    ctx.fillStyle = level.ridgeFar;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawTerrain(world, level, project, sinH, cosH) {
    const p = world.plane;
    let prev = null;
    for (let i = SLICES.length - 1; i >= 0; i -= 1) {
      const d = SLICES[i];
      const wx = p.x + sinH * d;
      const wz = p.z + cosH * d;
      const row = [];
      for (const lat of LATERAL) {
        const px = wx + cosH * lat;
        const pz = wz - sinH * lat;
        const h = world.terrainHeight(px, pz);
        row.push({ pt: project(px, h, pz), lat, h, wx: px, wz: pz });
      }
      if (prev !== null) {
        const fogT = Math.min(1, d / FOG_FAR);
        for (let j = 0; j < LATERAL.length - 1; j += 1) {
          const a = row[j];
          const b = row[j + 1];
          const c = prev[j + 1];
          const e = prev[j];
          if (!a.pt || !b.pt || !c.pt || !e.pt) continue;
          const midX = (a.wx + b.wx) / 2;
          const midZ = (a.wz + b.wz) / 2;
          const avgH = (a.h + b.h) / 2;
          let colour;
          if (avgH < 2.5) {
            // Valley floor: chequered fields, with the river where it crosses.
            if (Math.abs(midX - world.riverX(midZ)) < 21) {
              colour = level.river;
            } else {
              colour = (i + j) % 2 === 0 ? level.floor : level.floorAlt;
            }
          } else {
            const slopeShade = 0.72 + Math.min(0.5, avgH / 620) * 0.5;
            colour = shade(level.ridgeNear, slopeShade);
            if (avgH > 330) colour = mix(colour, '#e8eef4', Math.min(0.75, (avgH - 330) / 300));
          }
          ctx.beginPath();
          ctx.moveTo(a.pt.x, a.pt.y);
          ctx.lineTo(b.pt.x, b.pt.y);
          ctx.lineTo(c.pt.x, c.pt.y);
          ctx.lineTo(e.pt.x, e.pt.y);
          ctx.closePath();
          ctx.fillStyle = mix(colour, level.fog, fogT * 0.55);
          ctx.fill();
        }
      }
      prev = row;
    }
  }

  function drawAirfield(world, project) {
    const a = world.airfield;
    const corners = [
      project(a.x - a.width / 2, 0.4, a.z0),
      project(a.x + a.width / 2, 0.4, a.z0),
      project(a.x + a.width / 2, 0.4, a.z1),
      project(a.x - a.width / 2, 0.4, a.z1),
    ];
    if (corners.some((c) => c === null)) return;
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.fillStyle = '#3a3f46';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    for (let z = a.z0 + 40; z < a.z1 - 30; z += 62) {
      const l = project(a.x, 0.5, z);
      const r = project(a.x, 0.5, z + 26);
      if (!l || !r) continue;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
    }
  }

  function drawDecor(world, level, project) {
    const items = [];
    for (const t of world.trees) {
      const pt = project(t.x, 0, t.z);
      if (pt && pt.z < FOG_FAR) items.push({ kind: 'tree', pt, s: t.s, hue: t.hue, groundY: pt.y });
    }
    for (const hse of world.houses) {
      const pt = project(hse.x, 0, hse.z);
      if (pt && pt.z < FOG_FAR) items.push({ kind: 'house', pt, w: hse.w, h: hse.h, tone: hse.tone });
    }
    items.sort((a, b) => b.pt.z - a.pt.z);
    for (const it of items) {
      const scale = 620 / it.pt.z;
      if (it.kind === 'tree') {
        const th = 15 * it.s * scale;
        const tw = 6.5 * it.s * scale;
        if (th < 2) continue;
        ctx.fillStyle = '#4a3421';
        ctx.fillRect(it.pt.x - tw * 0.09, it.groundY - th * 0.3, tw * 0.18, th * 0.3);
        ctx.beginPath();
        ctx.moveTo(it.pt.x - tw / 2, it.groundY - th * 0.22);
        ctx.lineTo(it.pt.x, it.groundY - th);
        ctx.lineTo(it.pt.x + tw / 2, it.groundY - th * 0.22);
        ctx.closePath();
        ctx.fillStyle = mix('#2c5a30', '#5d8a3c', it.hue);
        ctx.fill();
      } else {
        const w = it.w * scale;
        const h = it.h * scale;
        if (w < 3) continue;
        ctx.fillStyle = mix('#cbb79a', '#a88f6d', it.tone);
        ctx.fillRect(it.pt.x - w / 2, it.groundY - h, w, h);
        ctx.beginPath();
        ctx.moveTo(it.pt.x - w * 0.62, it.groundY - h);
        ctx.lineTo(it.pt.x, it.groundY - h * 1.5);
        ctx.lineTo(it.pt.x + w * 0.62, it.groundY - h);
        ctx.closePath();
        ctx.fillStyle = mix('#8a4a34', '#6e3a2c', it.tone);
        ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(it.pt.x - w * 0.18, it.groundY - h * 0.62, w * 0.14, h * 0.2);
      }
    }
  }

  function drawClouds(world, project, near) {
    const sorted = [...world.clouds].sort((a, b) => b.z - a.z);
    for (const c of sorted) {
      const pt = project(c.x, c.y, c.z);
      if (!pt) continue;
      const isNear = pt.z < 300;
      if (isNear !== near) continue;
      const s = (c.s * 620) / pt.z;
      if (s < 6 || s > 900) continue;
      ctx.globalAlpha = c.a * (near ? 0.5 : 0.8);
      ctx.fillStyle = '#ffffff';
      for (const [ox, oy, os] of [[0, 0, 1], [-0.55, 0.1, 0.66], [0.55, 0.08, 0.72], [0.1, -0.16, 0.6]]) {
        ctx.beginPath();
        ctx.ellipse(pt.x + ox * s, pt.y + oy * s * 0.4, s * 0.52 * os, s * 0.2 * os, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRings(world, project, headingRad) {
    const facing = Math.max(0.16, Math.abs(Math.cos(headingRad)));
    const sorted = [...world.rings].sort((a, b) => b.z - a.z);
    for (const ring of sorted) {
      const pt = project(ring.x, ring.y, ring.z);
      if (!pt || pt.z > FOG_FAR) continue;
      const rx = (RING.radiusM * 620) / pt.z;
      if (rx < 3) continue;
      const ry = rx * facing;
      let colour = '#39d0c4';
      let alpha = 0.85;
      let width = Math.max(2, rx * 0.13);
      if (ring.state === 'next') {
        colour = '#ffd34d';
        alpha = 1;
        width = Math.max(3, rx * 0.17);
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, rx * 1.22, ry * 1.22, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,211,77,0.35)';
        ctx.lineWidth = width * 1.6;
        ctx.stroke();
      } else if (ring.state === 'hit') {
        colour = '#7be382';
        alpha = 0.4;
      } else if (ring.state === 'missed') {
        colour = '#9aa3ad';
        alpha = 0.32;
      }
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = Math.max(1, width * 0.32);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawParticles(world, project) {
    for (const pt of world.particles) {
      const s = project(pt.x, pt.y, pt.z);
      if (!s) continue;
      const t = 1 - pt.life / pt.maxLife;
      ctx.globalAlpha = t * 0.9;
      ctx.fillStyle = pt.colour;
      const size = Math.max(1, (pt.size * 620) / s.z) * t;
      ctx.fillRect(s.x - size / 2, s.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  function drawRain(world, level) {
    ctx.strokeStyle = 'rgba(200,220,255,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const n = 130;
    for (let i = 0; i < n; i += 1) {
      const x = ((i * 197.3 + world.time * 620) % (W + 80)) - 40;
      const y = (i * 89.7 + world.time * 980) % (H + 40);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 17);
    }
    ctx.stroke();
  }

  function drawPlane(world, project, cx) {
    const p = world.plane;
    // Ground shadow first: a soft ellipse where the plane's shadow falls.
    const ground = world.terrainHeight(p.x, p.z + 6);
    const sh = project(p.x, ground + 1, p.z + 6);
    if (sh) {
      const sw = Math.max(8, 3400 / sh.z);
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#10240f';
      ctx.beginPath();
      ctx.ellipse(sh.x, sh.y, sw, sw * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const px = cx + p.bankDeg * 0.55;
    const py = H * 0.615 + p.pitch * 20;
    const scale = 1 + (p.speedKt - PLANE.startSpeedKt) * 0.0007;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((p.bankDeg * Math.PI) / 180);
    ctx.scale(scale, scale);
    // Propeller blur, behind the fuselage from this chase view.
    ctx.globalAlpha = 0.30;
    ctx.fillStyle = '#dfe8ee';
    ctx.beginPath();
    ctx.ellipse(0, 16, 64, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(240,248,255,0.5)';
    ctx.lineWidth = 2;
    const propA = p.propPhase % Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(propA) * -62, 16 + Math.sin(propA) * 9);
    ctx.lineTo(Math.cos(propA) * 62, 16 - Math.sin(propA) * 9);
    ctx.stroke();
    // Main wing.
    ctx.beginPath();
    ctx.moveTo(-118, 2);
    ctx.quadraticCurveTo(-60, -7, 0, -4);
    ctx.quadraticCurveTo(60, -7, 118, 2);
    ctx.quadraticCurveTo(60, 10, 0, 9);
    ctx.quadraticCurveTo(-60, 10, -118, 2);
    ctx.closePath();
    const wingGrad = ctx.createLinearGradient(-118, 0, 118, 0);
    wingGrad.addColorStop(0, '#e2574c');
    wingGrad.addColorStop(0.5, '#f4f6f7');
    wingGrad.addColorStop(1, '#e2574c');
    ctx.fillStyle = wingGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,40,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Tailplane.
    ctx.beginPath();
    ctx.moveTo(-44, -34);
    ctx.quadraticCurveTo(0, -41, 44, -34);
    ctx.quadraticCurveTo(0, -29, -44, -34);
    ctx.closePath();
    ctx.fillStyle = '#e2574c';
    ctx.fill();
    // Vertical fin.
    ctx.beginPath();
    ctx.moveTo(-4, -30);
    ctx.quadraticCurveTo(0, -66, 5, -68);
    ctx.quadraticCurveTo(10, -50, 7, -30);
    ctx.closePath();
    ctx.fillStyle = '#c9403a';
    ctx.fill();
    // Fuselage, tail at top to nose at the bottom.
    const bodyGrad = ctx.createLinearGradient(0, -52, 0, 26);
    bodyGrad.addColorStop(0, '#fdfdfd');
    bodyGrad.addColorStop(1, '#cfd8dc');
    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.quadraticCurveTo(13, -30, 12, 2);
    ctx.quadraticCurveTo(11, 20, 0, 24);
    ctx.quadraticCurveTo(-11, 20, -12, 2);
    ctx.quadraticCurveTo(-13, -30, 0, -54);
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,40,0.3)';
    ctx.stroke();
    // Canopy.
    ctx.beginPath();
    ctx.ellipse(0, -16, 6.4, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#274b63';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-2, -20, 2.2, 5.5, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(190,230,255,0.85)';
    ctx.fill();
    // Stripe + spinner.
    ctx.fillStyle = '#e2574c';
    ctx.fillRect(-11, 6, 22, 4);
    ctx.beginPath();
    ctx.arc(0, 17, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#37474f';
    ctx.fill();
    // Navigation lights: red left, green right, white tail strobe.
    ctx.beginPath();
    ctx.arc(-117, 3, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#ff4444';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(117, 3, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#44ff77';
    ctx.fill();
    if (Math.floor(world.time * 1.4) % 2 === 0) {
      ctx.beginPath();
      ctx.arc(0, -52, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    ctx.restore();
    // Speed streaks when fast.
    if (p.speedKt > 165 && world.over === null) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const y = 90 + ((i * 131 + world.time * 900) % (H - 220));
        const x = (i * 257) % W;
        ctx.moveTo(x, y);
        ctx.lineTo(x + 46, y);
      }
      ctx.stroke();
    }
  }

  function drawGuideArrow(world, project) {
    const ring = world.rings[world.nextRing];
    if (!ring || world.over !== null || world.cleared) return;
    const pt = project(ring.x, ring.y, ring.z);
    if (pt && pt.x > 30 && pt.x < W - 30 && pt.y > 30 && pt.y < H - 130) return;
    const dx = ring.x - world.plane.x;
    const dz = ring.z - world.plane.z;
    const ang = Math.atan2(dx, dz) - (world.plane.headingDeg * Math.PI) / 180;
    const ax = W / 2 + Math.sin(ang) * 120;
    const ay = H * 0.30 - Math.cos(ang) * 0; // arrow rides a small arc over the nose
    ctx.save();
    ctx.translate(ax, ay + Math.cos(ang) * 26);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(8, 8);
    ctx.lineTo(0, 3);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,211,77,0.9)';
    ctx.fill();
    ctx.restore();
  }

  function gauge(cxg, cyg, r, label, valueText, frac, colour) {
    ctx.beginPath();
    ctx.arc(cxg, cyg, r, 0, Math.PI * 2);
    ctx.fillStyle = '#141a22';
    ctx.fill();
    ctx.strokeStyle = '#3d4a58';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(cxg + Math.cos(a) * r * 0.78, cyg + Math.sin(a) * r * 0.78);
      ctx.lineTo(cxg + Math.cos(a) * r * 0.9, cyg + Math.sin(a) * r * 0.9);
      ctx.strokeStyle = '#8fa5b5';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cxg, cyg);
    ctx.lineTo(cxg + Math.cos(a) * r * 0.72, cyg + Math.sin(a) * r * 0.72);
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cxg, cyg, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#dfe8ee';
    ctx.fill();
    ctx.fillStyle = '#9fb4c4';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cxg, cyg + r * 0.52);
    ctx.fillStyle = '#f2f7fa';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(valueText, cxg, cyg + r * 0.78);
  }

  function drawHud(world, level, opts) {
    const p = world.plane;
    const altFt = Math.max(0, Math.round(p.y * 3.281));
    const hdg = ((Math.round(p.headingDeg) % 360) + 360) % 360;
    // Top-left digital readouts.
    ctx.textAlign = 'left';
    ctx.font = '700 21px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(8,14,20,0.55)';
    ctx.fillRect(14, 12, 300, 34);
    ctx.fillRect(14, 52, 300, 30);
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(`ALT ${altFt} FT`, 24, 37);
    ctx.fillText(`SPD ${Math.round(p.speedKt)} KT`, 24 + 158, 37);
    ctx.font = '700 17px ui-monospace, monospace';
    ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, 24, 74);
    ctx.fillStyle = world.windGust !== 0 ? '#ffd34d' : '#7d93a5';
    ctx.fillText(`WIND ${world.windGust >= 0 ? '→' : '←'} ${Math.abs(world.windGust).toFixed(0)}`, 150, 74);
    // Top-centre: level + timer.
    ctx.textAlign = 'center';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(8,14,20,0.55)';
    const mins = Math.floor(world.timeLeft / 60);
    const secs = Math.floor(world.timeLeft % 60);
    ctx.fillRect(W / 2 - 130, 12, 260, 34);
    ctx.fillStyle = world.timeLeft < 25 ? '#ff7b6b' : '#eaf6ff';
    ctx.fillText(`${level.name} · ${mins}:${String(secs).padStart(2, '0')}`, W / 2, 37);
    // Top-right: score block.
    ctx.fillStyle = 'rgba(8,14,20,0.55)';
    ctx.fillRect(W - 314, 12, 300, 64);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd34d';
    ctx.font = '700 21px ui-monospace, monospace';
    ctx.fillText(`SCORE ${world.score}`, W - 24, 37);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '700 17px ui-monospace, monospace';
    ctx.fillText(`RINGS ${world.ringsHit}/${world.level.rings}${world.ringsMissed > 0 ? ` · MISS ${world.ringsMissed}` : ''}`, W - 24, 64);
    if (world.combo > 1) {
      ctx.fillStyle = '#7be382';
      ctx.fillText(`COMBO ×${world.combo}`, W - 150, 64);
    }
    const next = world.rings[world.nextRing];
    if (next) {
      const dist = Math.max(0, Math.round(next.z - p.z));
      ctx.textAlign = 'center';
      ctx.font = '600 15px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(234,246,255,0.85)';
      ctx.fillText(`NEXT RING ${dist} M · ${world.level.rings - world.nextRing} TO GO`, W / 2, 66);
    }
    if (p.speedKt < PLANE.stallKt && world.over === null) {
      if (Math.floor(world.time * 2.4) % 2 === 0) {
        ctx.textAlign = 'center';
        ctx.font = '800 30px system-ui, sans-serif';
        ctx.fillStyle = '#ff5147';
        ctx.fillText('STALL', W / 2, H * 0.30);
      }
    }
    // Cockpit strip with gauges.
    const dashY = H - 96;
    ctx.fillStyle = 'rgba(10,15,20,0.88)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, dashY + 16);
    ctx.quadraticCurveTo(W / 2, dashY - 14, W, dashY + 16);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,170,190,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    gauge(90, H - 48, 40, 'SPD KT', String(Math.round(p.speedKt)), (p.speedKt - 40) / 200, '#ffd34d');
    gauge(W - 90, H - 48, 40, 'ALT FT', String(altFt), altFt / 1400, '#7be382');
    // Artificial horizon, centre.
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, H - 48, 40, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#141a22';
    ctx.fillRect(W / 2 - 42, H - 90, 84, 84);
    ctx.translate(W / 2, H - 48);
    ctx.rotate((-p.bankDeg * Math.PI) / 180);
    ctx.fillStyle = '#3f7fbf';
    ctx.fillRect(-46, -46 + p.pitch * 14, 92, 46);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-46, p.pitch * 14, 92, 46);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(W / 2, H - 48, 40, 0, Math.PI * 2);
    ctx.strokeStyle = '#3d4a58';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 20, H - 48);
    ctx.lineTo(W / 2 - 6, H - 48);
    ctx.lineTo(W / 2, H - 42);
    ctx.lineTo(W / 2 + 6, H - 48);
    ctx.lineTo(W / 2 + 20, H - 48);
    ctx.stroke();
    ctx.fillStyle = '#9fb4c4';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HORIZON', W / 2, H - 48 + 34);
    // Compass ribbon left of horizon, throttle bar right of it.
    ctx.textAlign = 'center';
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, W / 2 - 130, H - 42);
    ctx.fillStyle = '#9fb4c4';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('COMPASS', W / 2 - 130, H - 24);
    const thr = (p.speedKt - PLANE.minSpeedKt) / (PLANE.maxSpeedKt - PLANE.minSpeedKt);
    ctx.fillStyle = '#26313c';
    ctx.fillRect(W / 2 + 108, H - 82, 14, 62);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(W / 2 + 108, H - 82 + 62 * (1 - thr), 14, 62 * thr);
    ctx.fillStyle = '#9fb4c4';
    ctx.fillText('THR', W / 2 + 115, H - 88);
    if (opts && opts.muted) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7d93a5';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText('SOUND OFF (M)', W - 16, H - 106);
    }
  }

  function panel(w, h) {
    ctx.fillStyle = 'rgba(8,13,20,0.72)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - w / 2, H / 2 - h / 2, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,200,230,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawTitle(world, level, opts) {
    ctx.fillStyle = 'rgba(6,10,18,0.30)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd34d';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText('S K Y V A L E', W / 2, 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 74px system-ui, sans-serif';
    ctx.fillText('RING RUN', W / 2, 178);
    ctx.fillStyle = '#cfe6f5';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Fly the Kestrel SV-1 through every ring in the valley — three valleys, one pilot.', W / 2, 216);
    panel(560, 226);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '600 17px system-ui, sans-serif';
    const lines = [
      'Bank and turn — arrow keys or A / D',
      'Climb and dive — arrow keys or W / S',
      'Throttle — Shift / Ctrl, or E / Q',
      'Mouse — hold and steer toward the pointer',
      'Gold ring is next · a miss breaks the combo',
      'P / Esc — pause · M — sound on/off',
    ];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 - 76 + i * 30));
    ctx.fillStyle = '#ffd34d';
    ctx.font = '800 24px system-ui, sans-serif';
    const blink = Math.floor(world.time * 1.6) % 2 === 0;
    if (blink) ctx.fillText('PRESS ENTER OR CLICK TO TAKE OFF', W / 2, H / 2 + 128);
    ctx.fillStyle = '#9fc6e2';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(level.sub, W / 2, H - 118);
    if (opts && opts.best > 0) ctx.fillText(`Best score so far: ${opts.best}`, W / 2, H - 92);
  }

  function statRows(rows, y0) {
    ctx.font = '600 19px system-ui, sans-serif';
    rows.forEach(([k, v], i) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9fc6e2';
      ctx.fillText(k, W / 2 - 170, y0 + i * 32);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(v, W / 2 + 170, y0 + i * 32);
    });
    ctx.textAlign = 'center';
  }

  function drawOver(world, opts) {
    ctx.fillStyle = 'rgba(10,6,6,0.45)';
    ctx.fillRect(0, 0, W, H);
    panel(520, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff7b6b';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(world.over === 'time' ? 'OUT OF TIME' : 'CRASHED', W / 2, H / 2 - 118);
    ctx.fillStyle = '#cfe6f5';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(
      world.over === 'time'
        ? `The clock ran out over ${world.level.name} with rings still lit.`
        : `The Kestrel came down in ${world.level.name}. The valley keeps the pieces.`,
      W / 2,
      H / 2 - 84,
    );
    statRows(
      [
        ['Score', String(world.score)],
        ['Rings flown through', `${world.ringsHit} of ${world.level.rings}`],
        ['Rings missed', String(world.ringsMissed)],
        ['Best combo', `×${world.bestCombo}`],
      ],
      H / 2 - 34,
    );
    ctx.fillStyle = '#ffd34d';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText('ENTER — FLY THIS VALLEY AGAIN', W / 2, H / 2 + 128);
    if (opts && opts.best > 0) {
      ctx.fillStyle = '#9fc6e2';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText(`Best score so far: ${opts.best}`, W / 2, H / 2 + 152);
    }
  }

  function drawClear(world, opts) {
    ctx.fillStyle = 'rgba(6,14,8,0.42)';
    ctx.fillRect(0, 0, W, H);
    panel(520, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7be382';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText('VALLEY FLOWN', W / 2, H / 2 - 118);
    ctx.fillStyle = '#cfe6f5';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(`${world.level.name} is behind you. The next valley is waiting.`, W / 2, H / 2 - 84);
    statRows(
      [
        ['Score', String(world.score)],
        ['Rings flown through', `${world.ringsHit} of ${world.level.rings}`],
        ['Best combo', `×${world.bestCombo}`],
        ['Time bonus already added', `${Math.round(world.timeLeft) * TIME_BONUS_PER_SEC} pts`],
      ],
      H / 2 - 34,
    );
    ctx.fillStyle = '#ffd34d';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText('ENTER — NEXT VALLEY', W / 2, H / 2 + 128);
  }

  function drawWin(world, opts) {
    ctx.fillStyle = 'rgba(8,10,20,0.45)';
    ctx.fillRect(0, 0, W, H);
    panel(540, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd34d';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText('ALL THREE VALLEYS FLOWN', W / 2, H / 2 - 118);
    ctx.fillStyle = '#cfe6f5';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('Dawn, noon and storm — the Kestrel is home before dark.', W / 2, H / 2 - 84);
    statRows(
      [
        ['Final score', String(world.score)],
        ['Best combo of the run', `×${world.bestCombo}`],
        ['Best score so far', String(Math.max(world.score, (opts && opts.best) || 0))],
        ['Rings on the last valley', `${world.ringsHit} of ${world.level.rings}`],
      ],
      H / 2 - 34,
    );
    ctx.fillStyle = '#ffd34d';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText('ENTER — FLY THE WHOLE RUN AGAIN', W / 2, H / 2 + 128);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,10,16,0.5)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillStyle = '#cfe6f5';
    ctx.fillText('P — back to the air', W / 2, H / 2 + 34);
  }

  return { frame };
}
