// Timberline Drive - High-Resolution Procedural PBR Botanical & Landscape Textures
import * as THREE from '../vendor/three.module.min.js';

const T = (window.Timberline = window.Timberline || {});
const M = T.Math;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function finalizeTex(canvas, repeat, isColor) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Tileable C2-continuous Quintic value noise on independent integer X/Y periods (100% seamless!)
function tileNoiseXY(x, y, px, py, seed) {
  const fx = x * px, fy = y * py;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy;
  // Quintic fade curve (6t^5 - 15t^4 + 10t^3): zero derivative creases in bump/normal maps!
  const ux = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
  const uy = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
  const h = (a, b) => M.hash2(((a % px) + px) % px + seed * 37, ((b % py) + py) % py + seed * 91);
  return M.lerp(M.lerp(h(ix, iy), h(ix + 1, iy), ux), M.lerp(h(ix, iy + 1), h(ix + 1, iy + 1), ux), uy);
}

function tileFbmXY(u, v, px, py, octaves, seed) {
  let sum = 0, amp = 0.5, norm = 0, cx = px, cy = py;
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileNoiseXY(u, v, cx, cy, seed + i * 13);
    norm += amp;
    amp *= 0.5;
    cx *= 2;
    cy *= 2;
  }
  return sum / norm;
}

function tileFbm(u, v, basePeriod, octaves, seed) {
  return tileFbmXY(u, v, basePeriod, basePeriod, octaves, seed);
}

// Seamless domain-warped FBM on unit torus [0, 1)^2
function tileWarpedFbm(u, v, period, octaves, seed, warpAmp) {
  const wx = (tileFbm(u, v, period, 2, seed + 101) - 0.5) * warpAmp;
  const wy = (tileFbm(u, v, period, 2, seed + 211) - 0.5) * warpAmp;
  return tileFbm(((u + wx) % 1 + 1) % 1, ((v + wy) % 1 + 1) % 1, period, octaves, seed);
}

// Fast precomputed 2D Tileable Cellular / Worley sampler on unit torus [0, 1)^2!
function createTileWorley(period, seed) {
  const n = period * period;
  const ptsX = new Float32Array(n);
  const ptsY = new Float32Array(n);
  for (let cy = 0; cy < period; cy++) {
    for (let cx = 0; cx < period; cx++) {
      const i = cy * period + cx;
      ptsX[i] = M.hash2(cx + seed * 19, cy + seed * 53);
      ptsY[i] = M.hash2(cx + seed * 71 + 131, cy + seed * 29 + 47);
    }
  }
  return function sample(u, v) {
    const fx = u * period, fy = v * period;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    let f1 = 9.0, f2 = 9.0;
    for (let dy = -1; dy <= 1; dy++) {
      const cy = iy + dy;
      const wy = ((cy % period) + period) % period;
      const row = wy * period;
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx;
        const wx = ((cx % period) + period) % period;
        const idx = row + wx;
        const ddx = fx - (cx + ptsX[idx]);
        const ddy = fy - (cy + ptsY[idx]);
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 < f1) { f2 = f1; f1 = d2; }
        else if (d2 < f2) { f2 = d2; }
      }
    }
    const d1 = Math.sqrt(f1), d2 = Math.sqrt(f2);
    return { f1: d1 < 1 ? d1 : 1, edge: (d2 - d1) < 1 ? (d2 - d1) : 1 };
  };
}

// =========================================================================
// 1. SEAMLESS TERRAIN PBR TEXTURES (Forest Moss/Needles, Gravel Road, Granite, Pebbles)
// =========================================================================
function createForestFloorTextures() {
  const sz = 384;
  const colC = makeCanvas(sz, sz), bmpC = makeCanvas(sz, sz);
  const ctx = colC.getContext('2d'), bctx = bmpC.getContext('2d');
  const img = ctx.createImageData(sz, sz), bimg = bctx.createImageData(sz, sz);
  const d = img.data, bd = bimg.data;

  for (let y = 0; y < sz; y++) {
    const v = y / sz;
    for (let x = 0; x < sz; x++) {
      const u = x / sz;
      const n1 = tileWarpedFbm(u, v, 6, 4, 11, 0.14);
      const n2 = tileFbm(u, v, 24, 3, 29);
      const mossPatch = M.smoothstep(0.32, 0.72, n1);
      const soilPatch = M.smoothstep(0.58, 0.84, tileWarpedFbm(u, v, 5, 3, 53, 0.12));

      // Rich organic domain-warped woodland moss + deep soil + sunlit clover greens
      let r = M.lerp(42, 66, mossPatch) + (n2 - 0.5) * 28;
      let g = M.lerp(70, 118, mossPatch) + (n2 - 0.5) * 36;
      let b = M.lerp(30, 44, mossPatch) + (n2 - 0.5) * 18;

      // Blend warm pine-needle forest humus pockets
      r = M.lerp(r, 84 + n2 * 24, soilPatch * 0.62);
      g = M.lerp(g, 64 + n2 * 18, soilPatch * 0.62);
      b = M.lerp(b, 38 + n2 * 12, soilPatch * 0.62);

      const idx = (y * sz + x) * 4;
      d[idx] = M.clamp(r, 0, 255);
      d[idx + 1] = M.clamp(g, 0, 255);
      d[idx + 2] = M.clamp(b, 0, 255);
      d[idx + 3] = 255;

      const bv = M.clamp(108 + (n2 - 0.5) * 130 + mossPatch * 34 - soilPatch * 22, 0, 255);
      bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
      bd[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  // Scatter hundreds of crisp fallen pine needles, tiny moss tufts & clover flecks seamlessly!
  const rng = M.createRNG(8811);
  for (let i = 0; i < 1900; i++) {
    const x = rng() * sz, y = rng() * sz;
    const len = 4 + rng() * 9;
    const ang = rng() * M.TWO_PI;
    const isGreen = rng() < 0.45;
    ctx.strokeStyle = isGreen
      ? `rgba(${52 + (rng() * 35) | 0}, ${96 + (rng() * 48) | 0}, ${34 + (rng() * 22) | 0}, 0.65)`
      : `rgba(${98 + (rng() * 42) | 0}, ${68 + (rng() * 30) | 0}, ${36 + (rng() * 18) | 0}, 0.58)`;
    ctx.lineWidth = 1.0 + rng() * 0.9;
    bctx.strokeStyle = 'rgba(220,220,220,0.4)';
    bctx.lineWidth = 1.1;
    for (const ox of [-sz, 0, sz]) {
      for (const oy of [-sz, 0, sz]) {
        const px = x + ox, py = y + oy;
        if (px < -12 || px > sz + 12 || py < -12 || py > sz + 12) continue;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); ctx.stroke();
        bctx.beginPath(); bctx.moveTo(px, py); bctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); bctx.stroke();
      }
    }
  }

  return { map: finalizeTex(colC, true, true), bump: finalizeTex(bmpC, true, false) };
}

function createGravelRoadTextures() {
  const sz = 384;
  const colC = makeCanvas(sz, sz), bmpC = makeCanvas(sz, sz);
  const ctx = colC.getContext('2d'), bctx = bmpC.getContext('2d');
  const img = ctx.createImageData(sz, sz), bimg = bctx.createImageData(sz, sz);
  const d = img.data, bd = bimg.data;

  const gravelWorley = createTileWorley(24, 149);
  for (let y = 0; y < sz; y++) {
    const v = y / sz;
    for (let x = 0; x < sz; x++) {
      const u = x / sz;
      const n1 = tileWarpedFbm(u, v, 7, 4, 101, 0.12);
      const n2 = tileFbm(u, v, 32, 3, 211);
      const wCell = gravelWorley(u, v);
      const grit = (1.0 - wCell.f1) * 26.0;
      const base = 92 + (n1 - 0.5) * 40 + (n2 - 0.5) * 26 + grit * 0.55;
      const idx = (y * sz + x) * 4;
      d[idx] = M.clamp(base * 1.13, 0, 255);
      d[idx + 1] = M.clamp(base * 0.98, 0, 255);
      d[idx + 2] = M.clamp(base * 0.79, 0, 255);
      d[idx + 3] = 255;

      const bv = M.clamp(116 + (n2 - 0.5) * 125 + grit * 1.4, 0, 255);
      bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
      bd[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  // Scatter realistic packed road gravel stones
  const rng = M.createRNG(3344);
  for (let i = 0; i < 1600; i++) {
    const x = rng() * sz, y = rng() * sz;
    const r = 1.1 + rng() * 2.6;
    const shade = 75 + (rng() * 88) | 0;
    ctx.fillStyle = `rgb(${Math.min(255, shade + 14)}, ${shade + 4}, ${Math.max(0, shade - 10)})`;
    bctx.fillStyle = `rgb(${Math.min(255, shade + 60)}, ${Math.min(255, shade + 60)}, ${Math.min(255, shade + 60)})`;
    for (const ox of [-sz, 0, sz]) {
      for (const oy of [-sz, 0, sz]) {
        const px = x + ox, py = y + oy;
        if (px < -5 || px > sz + 5 || py < -5 || py > sz + 5) continue;
        ctx.beginPath(); ctx.arc(px, py, r, 0, M.TWO_PI); ctx.fill();
        bctx.beginPath(); bctx.arc(px, py, r, 0, M.TWO_PI); bctx.fill();
      }
    }
  }

  return { map: finalizeTex(colC, true, true), bump: finalizeTex(bmpC, true, false) };
}

function createGraniteRockTextures() {
  const sz = 384;
  const colC = makeCanvas(sz, sz), bmpC = makeCanvas(sz, sz);
  const ctx = colC.getContext('2d'), bctx = bmpC.getContext('2d');
  const img = ctx.createImageData(sz, sz), bimg = bctx.createImageData(sz, sz);
  const d = img.data, bd = bimg.data;

  const rockWorley = createTileWorley(6, 389);
  for (let y = 0; y < sz; y++) {
    const v = y / sz;
    for (let x = 0; x < sz; x++) {
      const u = x / sz;
      // Seamless stratified alpine granite cliff: sheared geological strata + ridged ledges + subtle sparse cracks!
      const warpX = (tileFbmXY(u, v, 4, 4, 3, 281) - 0.5) * 0.22;
      const warpY = (tileFbmXY(u, v, 4, 6, 3, 293) - 0.5) * 0.18;
      const wu = ((u + warpX) % 1 + 1) % 1;
      const wv = ((v + warpY) % 1 + 1) % 1;
      const strata = tileFbmXY(wu, wv, 4, 16, 4, 307);
      const ridge = 1.0 - Math.abs(tileFbmXY(wu, wv, 7, 10, 3, 353) * 2.0 - 1.0);
      const wPlate = rockWorley(wu, ((v * 2.0 + warpY) % 1 + 1) % 1);
      const grain = tileFbm(u, v, 36, 3, 409);
      const mica = tileFbm(u, v, 96, 2, 461);
      // Sparse natural cliff fissures (modulated by strata so it NEVER looks like cobblestone!)
      const fissureMask = M.smoothstep(0.42, 0.72, tileFbm(u, v, 5, 2, 521));
      const crack = M.lerp(1.0, M.smoothstep(0.015, 0.085, wPlate.edge), fissureMask * 0.58);

      const base = 78 + (strata - 0.5) * 64 + (ridge - 0.5) * 52 + (1.0 - wPlate.f1) * 14 + (grain - 0.5) * 42 + (mica - 0.5) * 28;
      const lum = base * (0.76 + 0.24 * crack);
      const warm = (strata - 0.5) * 18;
      const idx = (y * sz + x) * 4;
      d[idx] = M.clamp(lum * 1.03 + warm, 0, 255);
      d[idx + 1] = M.clamp(lum * 1.01 + warm * 0.5, 0, 255);
      d[idx + 2] = M.clamp(lum * 0.96 - warm * 0.4, 0, 255);
      d[idx + 3] = 255;

      const bv = M.clamp((108 + (strata - 0.5) * 92 + (ridge - 0.5) * 82 + (grain - 0.5) * 56) * (0.35 + 0.65 * crack), 0, 255);
      bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
      bd[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  return { map: finalizeTex(colC, true, true), bump: finalizeTex(bmpC, true, false) };
}

function createRiverPebbleTextures() {
  const sz = 512;
  const colC = makeCanvas(sz, sz), bmpC = makeCanvas(sz, sz);
  const ctx = colC.getContext('2d'), bctx = bmpC.getContext('2d');
  ctx.fillStyle = '#4e4638';
  ctx.fillRect(0, 0, sz, sz);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, sz, sz);

  const rng = M.createRNG(7766);
  for (let i = 0; i < 650; i++) {
    const x = rng() * sz, y = rng() * sz;
    const rx = 5 + rng() * 14, ry = 4 + rng() * 10;
    const ang = rng() * M.PI;
    const tone = 72 + (rng() * 76) | 0;
    const warm = (rng() * 24 - 10) | 0;
    for (const ox of [-sz, 0, sz]) {
      for (const oy of [-sz, 0, sz]) {
        const px = x + ox, py = y + oy;
        if (px < -20 || px > sz + 20 || py < -20 || py > sz + 20) continue;
        ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
        const g = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 1, 0, 0, rx);
        g.addColorStop(0, `rgb(${M.clamp(tone + warm + 28, 0, 255)}, ${M.clamp(tone + 20, 0, 255)}, ${M.clamp(tone - warm + 12, 0, 255)})`);
        g.addColorStop(1, `rgb(${M.clamp(tone + warm - 26, 0, 255)}, ${M.clamp(tone - 24, 0, 255)}, ${M.clamp(tone - warm - 22, 0, 255)})`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, M.TWO_PI); ctx.fill();
        ctx.restore();

        bctx.save(); bctx.translate(px, py); bctx.rotate(ang);
        const bg = bctx.createRadialGradient(0, 0, 1, 0, 0, rx);
        bg.addColorStop(0, '#f0f0f0'); bg.addColorStop(1, '#444444');
        bctx.fillStyle = bg;
        bctx.beginPath(); bctx.ellipse(0, 0, rx, ry, 0, 0, M.TWO_PI); bctx.fill();
        bctx.restore();
      }
    }
  }
  return { map: finalizeTex(colC, true, true), bump: finalizeTex(bmpC, true, false) };
}

// =========================================================================
// 2. REALISTIC TREE BARK TEXTURES (Pine/Fir, Giant Redwood, Silver Birch)
// =========================================================================
function createBarkTextures(kind) {
  const w = 256, h = 512;
  const colC = makeCanvas(w, h), bmpC = makeCanvas(w, h);
  const ctx = colC.getContext('2d'), bctx = bmpC.getContext('2d');
  const img = ctx.createImageData(w, h), bimg = bctx.createImageData(w, h);
  const d = img.data, bd = bimg.data;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;
      if (kind === 'birch') {
        // Papery white birch bark with seamless dark horizontal lenticel streaks
        const paper = tileFbmXY(u, v, 6, 8, 3, 601);
        const streak = tileFbmXY(u, v, 4, 42, 3, 619);
        const knot = tileFbmXY(u, v, 5, 6, 3, 641);
        let r = 218 + (paper - 0.5) * 34;
        let g = 214 + (paper - 0.5) * 32;
        let b = 202 + (paper - 0.5) * 30;
        let bv = 165;
        if (streak > 0.67) {
          const t = M.smoothstep(0.67, 0.78, streak);
          r = M.lerp(r, 40, t); g = M.lerp(g, 36, t); b = M.lerp(b, 32, t);
          bv = M.lerp(bv, 55, t);
        }
        if (knot > 0.74) {
          const t = M.smoothstep(0.74, 0.85, knot);
          r = M.lerp(r, 54, t * 0.85); g = M.lerp(g, 48, t * 0.85); b = M.lerp(b, 40, t * 0.85);
          bv = M.lerp(bv, 40, t);
        }
        d[idx] = M.clamp(r, 0, 255); d[idx + 1] = M.clamp(g, 0, 255); d[idx + 2] = M.clamp(b, 0, 255); d[idx + 3] = 255;
        bd[idx] = bd[idx + 1] = bd[idx + 2] = M.clamp(bv, 0, 255); bd[idx + 3] = 255;
      } else {
        // Deeply plated, fibrous, 100% seamless conifer / giant redwood bark!
        const plate = tileFbmXY(u, v, 14, 4, 4, kind === 'redwood' ? 701 : 733);
        const fiber = tileFbmXY(u, v, 36, 12, 3, 757);
        const micro = tileFbmXY(u, v, 64, 32, 2, 769);
        // Sharp vertical bark fissures with crisp raised ridges
        const furrow = M.smoothstep(0.26, 0.64, plate * 0.78 + fiber * 0.22);
        const cracks = M.smoothstep(0.03, 0.14, Math.abs(plate - 0.36));
        const depth = furrow * (0.45 + 0.55 * cracks);
        let r, g, b;
        if (kind === 'redwood') {
          r = M.lerp(46, 134, depth) + (fiber - 0.5) * 34 + (micro - 0.5) * 18;
          g = M.lerp(22, 62, depth) + (fiber - 0.5) * 20 + (micro - 0.5) * 12;
          b = M.lerp(16, 38, depth) + (fiber - 0.5) * 14 + (micro - 0.5) * 8;
        } else {
          r = M.lerp(36, 98, depth) + (fiber - 0.5) * 28 + (micro - 0.5) * 16;
          g = M.lerp(26, 72, depth) + (fiber - 0.5) * 22 + (micro - 0.5) * 12;
          b = M.lerp(18, 48, depth) + (fiber - 0.5) * 16 + (micro - 0.5) * 10;
        }
        // Subtle woodland moss / lichen fleck
        const lichen = tileFbmXY(u, v, 8, 8, 2, 787);
        if (lichen > 0.75) {
          const lt = M.smoothstep(0.75, 0.88, lichen) * 0.38;
          r = M.lerp(r, 72, lt); g = M.lerp(g, 102, lt); b = M.lerp(b, 50, lt);
        }
        d[idx] = M.clamp(r, 0, 255); d[idx + 1] = M.clamp(g, 0, 255); d[idx + 2] = M.clamp(b, 0, 255); d[idx + 3] = 255;
        const bv = M.clamp(25 + depth * 195 + (fiber - 0.5) * 45, 0, 255);
        bd[idx] = bd[idx + 1] = bd[idx + 2] = bv; bd[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  return { map: finalizeTex(colC, true, true), bump: finalizeTex(bmpC, true, false) };
}

// =========================================================================
// 3. BOTANICAL ALPHA-CUTOUT FOLIAGE TEXTURES (Pine Bough, Redwood Spray, Maple/Oak, Birch, Fern, Grass)
// =========================================================================
function createConiferBoughTexture(isRedwood) {
  const sz = 512;
  const c = makeCanvas(sz, sz);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, sz, sz);
  const rng = M.createRNG(isRedwood ? 9102 : 9101);

  // Draw organic woody branch skeleton FIRST so lush radiating needle clusters naturally wrap over it!
  function drawNeedleShoot(x0, y0, x1, y1, thickness, needleLen, density, shadeBoost) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);

    // Subtle dark woody twig underneath
    ctx.strokeStyle = isRedwood ? '#4b2d1c' : '#3e2b1b';
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Dense feathery radiating pine / redwood needle clusters wrapping over the shoot!
    const steps = Math.max(10, Math.floor(len * density));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bx = x0 + dx * t + (rng() - 0.5) * 3.0;
      const by = y0 + dy * t + (rng() - 0.5) * 3.0;
      const nLen = needleLen * (1.05 - t * 0.38) * (0.72 + rng() * 0.56);

      // Multi-angle needle whorl (both outer fans + forward-sweeping tufts over the twig!)
      const sprays = isRedwood ? [-1, 1, -0.35, 0.35] : [-1, 1, -0.45, 0.45, 0.0];
      for (const side of sprays) {
        const spread = side === 0
          ? (rng() - 0.5) * 0.55
          : side * ((isRedwood ? 0.58 : 0.82) + (rng() - 0.5) * 0.38);
        const na = ang + spread;
        const tipX = bx + Math.cos(na) * nLen;
        const tipY = by + Math.sin(na) * nLen;

        // Deep forest shadow interior -> vibrant sunlit yellow-green new-growth tips!
        const lit = M.clamp(0.58 + t * 0.46 + shadeBoost + (rng() - 0.5) * 0.24, 0.32, 1.38);
        const newTip = t > 0.72 ? (t - 0.72) * 32 : 0;
        const r = Math.round(M.clamp((isRedwood ? 36 : 32) * lit + newTip * 0.9, 14, 150));
        const g = Math.round(M.clamp((isRedwood ? 88 : 98) * lit + newTip * 1.1, 30, 185));
        const b = Math.round(M.clamp((isRedwood ? 42 : 36) * lit, 14, 110));

        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = isRedwood ? 2.6 : 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
      }
    }
  }

  // Build organic asymmetric feathered bough silhouette (deep shaded back layer + sunlit front puffs!)
  for (let pass = 0; pass < 2; pass++) {
    const shade = pass === 0 ? -0.18 : 0.14;
    const pairs = isRedwood ? 10 : 9;
    for (let p = 0; p < pairs; p++) {
      const t = 0.08 + (p / pairs) * 0.78;
      const by = 482 - t * 395 + (rng() - 0.5) * 12;
      // Natural conifer bough profile: broad shaggy lower/mid fan tapering smoothly to a rounded plume tip!
      const env = Math.sin(Math.pow(t, 0.75) * Math.PI * 0.90 + 0.22) * (1.08 - t * 0.62);
      const reach = env * (isRedwood ? 225 : 215) * (0.84 + rng() * 0.32) * (pass === 0 ? 1.05 : 0.90);
      for (const side of [-1, 1]) {
        const ang = -Math.PI * 0.5 + side * (0.58 + (1 - t) * 0.52 + (rng() - 0.5) * 0.22);
        const tx = 256 + Math.cos(ang) * reach;
        const ty = Math.max(38, by + Math.sin(ang) * reach * 0.72);
        drawNeedleShoot(256, by, tx, ty, 3.0 * (1 - t * 0.5), isRedwood ? 26 : 32, 0.44, shade);

        // Bushy tertiary sub-twiglets fanning out like real fir needles!
        if (reach > 62) {
          for (const frac of [0.38, 0.68]) {
            const mx = M.lerp(256, tx, frac), my = M.lerp(by, ty, frac);
            const sa = ang + side * (0.32 + rng() * 0.28) * (frac > 0.5 ? -0.6 : 1.0);
            drawNeedleShoot(mx, my, mx + Math.cos(sa) * reach * 0.40, Math.max(34, my + Math.sin(sa) * reach * 0.36), 1.8, isRedwood ? 22 : 25, 0.44, shade + 0.06);
          }
        }
      }
    }
    // Central leader bough
    drawNeedleShoot(256, 494, 256 + (rng() - 0.5) * 8, 42, pass === 0 ? 7 : 4, isRedwood ? 26 : 32, 0.46, shade + 0.08);
  }

  return finalizeTex(c, false, true);
}

function createLeafClusterTexture(kind) {
  const sz = 512;
  const c = makeCanvas(sz, sz);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, sz, sz);
  const rng = M.createRNG(kind === 'birch' ? 4455 : 4411);

  // Branching fine woody twigs inside foliage cluster
  ctx.strokeStyle = kind === 'birch' ? '#564d42' : '#4a3525';
  ctx.lineCap = 'round';
  const twigs = [
    [256, 480, 256, 120, 6],
    [256, 380, 118, 225, 4],
    [256, 360, 396, 210, 4],
    [256, 270, 130, 130, 3.5],
    [256, 250, 382, 120, 3.5],
    [186, 300, 96, 325, 2.8],
    [328, 290, 418, 315, 2.8]
  ];
  for (const [x0, y0, x1, y1, lw] of twigs) {
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }

  // Draw lush individual botanical leaves (darker inner canopy leaves first, brighter sunlit leaves on top!)
  const leafCount = kind === 'birch' ? 320 : 230;
  for (let i = 0; i < leafCount; i++) {
    const layer = i / leafCount; // 0=back shadow, 1=front sunlit
    const ang = rng() * M.TWO_PI;
    const rad = Math.pow(rng(), 0.58) * (kind === 'birch' ? 198 : 208);
    const lx = 256 + Math.cos(ang) * rad;
    const ly = 248 + Math.sin(ang) * rad * 0.92;
    const rot = rng() * M.TWO_PI;
    const sc = (kind === 'birch' ? 19 : 21) * (0.72 + rng() * 0.62);

    // Luminous neutral-warm botanical leaf base so linear InstancedMesh colors produce rich summer greens AND vivid autumn scarlets/golds!
    const lit = 0.48 + layer * 0.56 + (rng() - 0.5) * 0.14;
    const r = Math.round(M.clamp((kind === 'birch' ? 216 : 210) * lit, 32, 248));
    const g = Math.round(M.clamp((kind === 'birch' ? 228 : 222) * lit, 38, 252));
    const b = Math.round(M.clamp((kind === 'birch' ? 196 : 188) * lit, 28, 232));

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = `rgb(${r},${g},${b})`;

    if (kind === 'birch') {
      // Delicate pointed oval birch leaf
      ctx.beginPath();
      ctx.moveTo(0, -sc);
      ctx.quadraticCurveTo(sc * 0.72, -sc * 0.2, 0, sc * 0.9);
      ctx.quadraticCurveTo(-sc * 0.72, -sc * 0.2, 0, -sc);
      ctx.fill();
    } else {
      // Classic 5-lobe maple/oak botanical leaf silhouette!
      ctx.beginPath();
      ctx.moveTo(0, sc * 0.75);
      ctx.lineTo(-sc * 0.88, sc * 0.25);
      ctx.lineTo(-sc * 0.55, 0);
      ctx.lineTo(-sc * 0.95, -sc * 0.48);
      ctx.lineTo(-sc * 0.32, -sc * 0.42);
      ctx.lineTo(0, -sc * 1.05);
      ctx.lineTo(sc * 0.32, -sc * 0.42);
      ctx.lineTo(sc * 0.95, -sc * 0.48);
      ctx.lineTo(sc * 0.55, 0);
      ctx.lineTo(sc * 0.88, sc * 0.25);
      ctx.closePath();
      ctx.fill();
    }
    // Subtle sunlit midrib vein
    ctx.strokeStyle = `rgba(${Math.min(255, r + 35)},${Math.min(255, g + 35)},${Math.min(255, b + 20)},0.45)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(0, sc * 0.65); ctx.lineTo(0, -sc * 0.75); ctx.stroke();
    ctx.restore();
  }

  return finalizeTex(c, false, true);
}

function createFernFrondTexture() {
  const w = 256, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Central arching rachis stem
  ctx.strokeStyle = '#2d5724';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(128, 250); ctx.lineTo(128, 12); ctx.stroke();

  // 20 paired pinnae leaflets tapering gracefully toward the tip
  const pairs = 20;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = 236 - t * 214;
    const env = Math.sin(Math.pow(t, 0.75) * Math.PI * 0.92 + 0.12);
    const len = 102 * env;
    const leafW = 10.5 * (1 - t * 0.45);
    const lit = 0.72 + t * 0.36;
    const gCol = `rgb(${Math.round(48 * lit)}, ${Math.round(126 * lit)}, ${Math.round(38 * lit)})`;

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(128, y);
      ctx.rotate(side * (0.28 + t * 0.22));
      ctx.fillStyle = gCol;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * len * 0.5, -leafW, side * len, -leafW * 0.35);
      ctx.quadraticCurveTo(side * len * 0.5, leafW * 0.85, 0, leafW * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  return finalizeTex(c, false, true);
}

function createGrassTuftTexture() {
  const sz = 256;
  const c = makeCanvas(sz, sz);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, sz, sz);
  const rng = M.createRNG(5599);

  // 42 graceful arching meadow grass blades + occasional tiny wildflower tips!
  for (let i = 0; i < 44; i++) {
    const bx = 30 + rng() * 196;
    const h = 85 + rng() * 145;
    const bend = (rng() - 0.5) * 90;
    const w = 4 + rng() * 4.5;
    const g = 92 + (rng() * 74) | 0;
    const r = 48 + (rng() * 48) | 0;
    const b = 26 + (rng() * 24) | 0;

    const grad = ctx.createLinearGradient(bx, 254, bx + bend, 254 - h);
    grad.addColorStop(0, `rgb(${(r * 0.55) | 0},${(g * 0.6) | 0},${(b * 0.55) | 0})`);
    grad.addColorStop(1, `rgb(${Math.min(255, r + 35)},${Math.min(255, g + 35)},${b + 12})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - w, 256);
    ctx.quadraticCurveTo(bx + bend * 0.45 - w * 0.4, 254 - h * 0.55, bx + bend, 254 - h);
    ctx.quadraticCurveTo(bx + bend * 0.45 + w * 0.4, 254 - h * 0.55, bx + w, 256);
    ctx.closePath();
    ctx.fill();

    // Subtle alpine buttercup / wildflower dot on a few stalks
    if (i % 9 === 0) {
      ctx.fillStyle = i % 18 === 0 ? '#fde047' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(bx + bend, 254 - h, 4.5, 0, M.TWO_PI);
      ctx.fill();
    }
  }
  return finalizeTex(c, false, true);
}

// =========================================================================
// 4. WOOD PLANKS, LOG CABIN WALLS, ROOF SHINGLES & SCROLLING WATER NORMAL MAP
// =========================================================================
function createWoodPlankTextures(isShingle) {
  const sz = 512;
  const colC = makeCanvas(sz, sz), bmpC = makeCanvas(sz, sz);
  const ctx = colC.getContext('2d'), bctx = bmpC.getContext('2d');
  const img = ctx.createImageData(sz, sz), bimg = bctx.createImageData(sz, sz);
  const d = img.data, bd = bimg.data;

  const bands = isShingle ? 10 : 6;
  for (let y = 0; y < sz; y++) {
    const v = y / sz;
    const bandIdx = Math.floor(v * bands);
    const bandF = (v * bands) - bandIdx;
    const seamY = (bandF < 0.05 || bandF > 0.95) ? 0.35 : 1.0;

    for (let x = 0; x < sz; x++) {
      const u = x / sz;
      const grain = tileFbmXY(u, v, 5, 34, 4, 809 + bandIdx * 17);
      const toneVar = 0.85 + M.hash2(bandIdx, isShingle ? Math.floor(u * 8) : 1) * 0.28;
      let seamX = 1.0;
      if (isShingle) {
        const sF = ((u + (bandIdx % 2) * 0.5) * 6) % 1;
        if (sF < 0.04 || sF > 0.96) seamX = 0.45;
      }
      const seam = seamY * seamX;
      const idx = (y * sz + x) * 4;
      if (isShingle) {
        const lum = (54 + grain * 36) * toneVar * seam;
        d[idx] = M.clamp(lum * 0.92, 0, 255);
        d[idx + 1] = M.clamp(lum * 1.04, 0, 255);
        d[idx + 2] = M.clamp(lum * 0.95, 0, 255);
      } else {
        const lum = (86 + grain * 54) * toneVar * seam;
        d[idx] = M.clamp(lum * 1.24, 0, 255);
        d[idx + 1] = M.clamp(lum * 0.86, 0, 255);
        d[idx + 2] = M.clamp(lum * 0.52, 0, 255);
      }
      d[idx + 3] = 255;
      const bv = M.clamp((80 + grain * 135) * seam, 0, 255);
      bd[idx] = bd[idx + 1] = bd[idx + 2] = bv; bd[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  return { map: finalizeTex(colC, true, true), bump: finalizeTex(bmpC, true, false) };
}

function createWaterNormalTexture() {
  const sz = 256;
  const c = makeCanvas(sz, sz);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(sz, sz);
  const d = img.data;

  const hGrid = new Float32Array(sz * sz);
  const waterWorley = createTileWorley(12, 991);
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const u = x / sz, v = y / sz;
      // Domain-warped anisotropic mountain-creek current ripples + fine cellular eddies!
      const flow = tileWarpedFbm(u, v, 6, 4, 941, 0.16);
      const crossRip = tileFbmXY(u, v, 10, 5, 3, 977);
      const eddy = waterWorley(u, v).f1;
      hGrid[y * sz + x] = flow * 0.58 + crossRip * 0.28 + eddy * 0.18;
    }
  }
  for (let y = 0; y < sz; y++) {
    const ym = (y - 1 + sz) % sz, yp = (y + 1) % sz;
    for (let x = 0; x < sz; x++) {
      const xm = (x - 1 + sz) % sz, xp = (x + 1) % sz;
      const dx = (hGrid[y * sz + xp] - hGrid[y * sz + xm]) * 3.8;
      const dy = (hGrid[yp * sz + x] - hGrid[ym * sz + x]) * 3.8;
      const l = Math.hypot(dx, dy, 1.0);
      const idx = (y * sz + x) * 4;
      d[idx]     = Math.round(((-dx / l) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy / l) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((1.0 / l) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTex(c, true, false);
}

export function createEnvironmentTextures() {
  return {
    forestFloor: createForestFloorTextures(),
    gravelRoad: createGravelRoadTextures(),
    graniteRock: createGraniteRockTextures(),
    riverPebbles: createRiverPebbleTextures(),
    barkPine: createBarkTextures('pine'),
    barkRedwood: createBarkTextures('redwood'),
    barkBirch: createBarkTextures('birch'),
    pineBough: createConiferBoughTexture(false),
    redwoodBough: createConiferBoughTexture(true),
    mapleCluster: createLeafClusterTexture('maple'),
    birchCluster: createLeafClusterTexture('birch'),
    fernFrond: createFernFrondTexture(),
    grassTuft: createGrassTuftTexture(),
    woodPlank: createWoodPlankTextures(false),
    roofShingle: createWoodPlankTextures(true),
    waterNormal: createWaterNormalTexture()
  };
}
