import * as THREE from '../vendor/three.module.min.js';

function makeCanvasTex(w, h, drawFn, { repeat = null, linear = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

export function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function tileNoise(u, v, freq) {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % freq) + freq) % freq;
  const x1 = (x0 + 1) % freq;
  const y0 = ((iy % freq) + freq) % freq;
  const y1 = (y0 + 1) % freq;
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// Photorealistic Wind-Sculpted Alpine Snow (Albedo + Sastrugi Normal/Bump + Crystalline Sparkle Roughness)
export function createSnowTextures(repeat = [28, 28]) {
  const size = 512;

  const map = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const w1 = tileNoise(u, v * 0.5, 4);
        const w2 = 1 - Math.abs(tileNoise(u * 2, v, 10) * 2 - 1);
        const w3 = tileNoise(u, v, 30);
        const drift = w1 * 0.44 + w2 * 0.36 + w3 * 0.2;
        const grain = (hash2(x * 0.9, y * 0.9) - 0.5) * 0.036;
        const lum = Math.max(0.76, Math.min(1.03, 0.86 + drift * 0.15 + grain));
        const idx = (y * w + x) * 4;
        d[idx]     = Math.min(255, Math.floor((224 + drift * 31) * lum));
        d[idx + 1] = Math.min(255, Math.floor((237 + drift * 19) * lum));
        d[idx + 2] = Math.min(255, Math.floor((252 + drift * 4) * lum));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat });

  const bumpMap = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const w1 = tileNoise(u, v * 0.5, 4);
        const w2 = 1 - Math.abs(tileNoise(u * 2, v, 10) * 2 - 1);
        const w3 = tileNoise(u, v, 32);
        const g = Math.floor(Math.max(0, Math.min(255, (w1 * 0.4 + w2 * 0.4 + w3 * 0.2) * 255)));
        const idx = (y * w + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = g;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat, linear: true });

  const roughnessMap = makeCanvasTex(size, size, (ctx, w, h) => {
    ctx.fillStyle = 'rgb(208,208,208)';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      const sx = Math.random() * w;
      const sy = Math.random() * h;
      const v = Math.random() < 0.32 ? 16 : 102;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
  }, { repeat, linear: true });

  return { map, bumpMap, roughnessMap };
}

export function createMountainDetailTexture(repeat = [22, 22]) {
  const size = 512;
  const map = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n1 = tileNoise(u, v, 6);
        const n2 = 1 - Math.abs(tileNoise(u, v, 18) * 2 - 1);
        const n3 = tileNoise(u, v, 40);
        const strata = 0.5 + 0.5 * Math.sin(v * Math.PI * 18 + n1 * 4.5);
        const val = Math.floor(Math.max(145, Math.min(255, 186 + (n2 * 0.45 + strata * 0.35 + n3 * 0.2) * 66)));
        const idx = (y * w + x) * 4;
        d[idx] = val;
        d[idx + 1] = val;
        d[idx + 2] = Math.min(255, val + 5);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat });

  const bumpMap = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n = tileNoise(u, v, 8) * 0.45 + (1 - Math.abs(tileNoise(u, v, 24) * 2 - 1)) * 0.55;
        const g = Math.floor(n * 255);
        const idx = (y * w + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = g;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat, linear: true });

  return { map, bumpMap };
}

export function createGlacierTextures(repeat = [5, 11]) {
  const size = 512;
  const map = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n1 = tileNoise(u, v, 6);
        const n2 = tileNoise(u, v * 2, 16);
        const band = 0.5 + 0.5 * Math.sin(v * Math.PI * 14 + n1 * 3.8);
        const frost = Math.pow(n2, 2.0);
        const idx = (y * w + x) * 4;
        d[idx]     = Math.min(255, Math.floor(74 + band * 52 + frost * 130));
        d[idx + 1] = Math.min(255, Math.floor(150 + band * 48 + frost * 96));
        d[idx + 2] = Math.min(255, Math.floor(204 + band * 34 + frost * 48));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    ctx.strokeStyle = 'rgba(238, 250, 255, 0.65)';
    ctx.lineWidth = 2.0;
    for (let i = 0; i < 54; i++) {
      let cx = Math.random() * w;
      let cy = Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 68;
        cy += (Math.random() - 0.35) * 42;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(14, 54, 92, 0.5)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 30; i++) {
      const cx = Math.random() * w;
      const cy = Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (Math.random() - 0.5) * 95, cy + (Math.random() - 0.5) * 52);
      ctx.stroke();
    }
  }, { repeat });

  const bumpMap = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n = tileNoise(u, v, 8) * 0.5 + tileNoise(u, v, 24) * 0.5;
        const g = Math.floor(n * 255);
        const idx = (y * w + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = g;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat, linear: true });

  return { map, bumpMap };
}

export function createRockTextures(repeat = [3, 3]) {
  const size = 256;
  const map = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n = tileNoise(u, v, 6) * 0.45 + (1 - Math.abs(tileNoise(u, v, 16) * 2 - 1)) * 0.4 + hash2(x, y) * 0.15;
        const snowDust = n > 0.7 ? (n - 0.7) * 3.1 : 0;
        const base = 36 + n * 58;
        const idx = (y * w + x) * 4;
        d[idx]     = Math.min(255, Math.floor(base + snowDust * 184));
        d[idx + 1] = Math.min(255, Math.floor(base + 5 + snowDust * 188));
        d[idx + 2] = Math.min(255, Math.floor(base + 14 + snowDust * 194));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat });
  return { map };
}

export function createConcreteTexture(repeat = [3, 2]) {
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#475460';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(18, 26, 34, 0.48)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let x = 0; x < w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let i = 0; i < 1800; i++) {
      const shade = 52 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgba(${shade},${shade + 5},${shade + 11},0.28)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
    const frost = ctx.createLinearGradient(0, 0, 0, 44);
    frost.addColorStop(0, 'rgba(232, 246, 255, 0.62)');
    frost.addColorStop(1, 'rgba(232, 246, 255, 0)');
    ctx.fillStyle = frost;
    ctx.fillRect(0, 0, w, 44);
  }, { repeat });
}

export function createCanvasTentTexture() {
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3d4c3b';
    ctx.fillRect(0, 0, w, h);
    // Woven military canvas fabric grain & stitched vertical seams
    ctx.strokeStyle = 'rgba(20, 28, 19, 0.35)';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    // Snow dusted along top roof ridge
    const g = ctx.createLinearGradient(0, 0, 0, 72);
    g.addColorStop(0, 'rgba(236, 248, 255, 0.72)');
    g.addColorStop(1, 'rgba(236, 248, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, 72);
  }, { repeat: [2, 2] });
}

export function createWoodTexture(repeat = [2, 2]) {
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5a3f29';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      const shade = Math.floor(Math.sin(y * 0.14) * 14 + (Math.random() - 0.5) * 12);
      ctx.fillStyle = `rgb(${88 + shade},${62 + Math.floor(shade * 0.7)},${40 + Math.floor(shade * 0.5)})`;
      ctx.fillRect(0, y, w, 3);
    }
    // Frost patches on weathered alpine timber
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = 'rgba(225, 242, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 14 + Math.random() * 24, 4 + Math.random() * 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { repeat });
}

export function createSnowCamoTexture() {
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e7eff5';
    ctx.fillRect(0, 0, w, h);
    const colors = ['#c7d7e2', '#9fb3c2', '#5b6d60', '#dce7ef'];
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 26, 6 + Math.random() * 14, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { repeat: [2, 2] });
}

export function createSnowflakeTexture() {
  return makeCanvasTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.42, 'rgba(228,245,255,0.75)');
    g.addColorStop(1, 'rgba(200,235,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

// Rich Atmospheric Winter Alpine Sky Dome (Rayleigh Cobalt Zenith -> Pale Glacial Horizon -> Warm Low Winter Sun)
export function createAlpineSkyTexture() {
  return makeCanvasTex(2048, 1024, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#0a1f42');
    grad.addColorStop(0.18, '#1b4780');
    grad.addColorStop(0.36, '#437eb8');
    grad.addColorStop(0.50, '#8ec0e3');
    grad.addColorStop(0.60, '#d8ebf7');
    grad.addColorStop(0.67, '#fce6cf'); // Crisp low alpine winter sunlight scattering!
    grad.addColorStop(0.75, '#c2d8e9');
    grad.addColorStop(1.0, '#789cb8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Radiant low winter sun with layered atmospheric Mie scattering corona
    const sx = w * 0.24;
    const sy = h * 0.51;
    const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 420);
    sg.addColorStop(0, 'rgba(255, 254, 245, 1)');
    sg.addColorStop(0.07, 'rgba(255, 244, 214, 0.92)');
    sg.addColorStop(0.24, 'rgba(255, 224, 186, 0.42)');
    sg.addColorStop(0.58, 'rgba(242, 212, 194, 0.12)');
    sg.addColorStop(1, 'rgba(242, 212, 194, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    // Realistic layered high-altitude alpine lenticular & cirrus clouds
    for (let i = 0; i < 95; i++) {
      const cx = Math.random() * w;
      const cy = h * (0.22 + Math.random() * 0.36);
      const cw = 120 + Math.random() * 380;
      const ch = 12 + Math.random() * 38;
      // Clouds closer to sun pick up warm ivory/peach rim lighting
      const nearSun = Math.max(0, 1 - Math.abs(cx - sx) / 560);
      const r = Math.floor(236 + nearSun * 19);
      const gCol = Math.floor(244 + nearSun * 8);
      const b = Math.floor(252 - nearSun * 16);
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.5);
      cg.addColorStop(0, `rgba(${r},${gCol},${b},${0.16 + Math.random() * 0.26})`);
      cg.addColorStop(1, `rgba(${r},${gCol},${b},0)`);
      ctx.fillStyle = cg;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ch / cw);
      ctx.beginPath();
      ctx.arc(0, 0, cw * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
}
