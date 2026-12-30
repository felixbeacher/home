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

// Smooth tileable 2D value noise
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

// Photorealistic Wind-Sculpted Alpine Snow (Albedo + Detailed Sastrugi Bump + Crystalline Sparkle Roughness)
export function createSnowTextures(repeat = [28, 28]) {
  const size = 512;

  const map = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        // Multi-scale wind-blown sastrugi ridges + powdery micro-grain
        const w1 = tileNoise(u, v * 0.5, 4);
        const w2 = tileNoise(u * 2, v, 10);
        const w3 = tileNoise(u, v, 28);
        const ridged = 1 - Math.abs(w2 * 2 - 1);
        const drift = w1 * 0.45 + ridged * 0.35 + w3 * 0.2;
        const grain = (hash2(x * 0.9, y * 0.9) - 0.5) * 0.04;
        const lum = Math.max(0.75, Math.min(1.03, 0.85 + drift * 0.16 + grain));
        const idx = (y * w + x) * 4;
        // Sunlit warm-white ridges, delicate cool-blue shadow troughs!
        d[idx]     = Math.min(255, Math.floor((222 + drift * 34) * lum));
        d[idx + 1] = Math.min(255, Math.floor((236 + drift * 20) * lum));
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

  // Crystalline sun-glint sparkle roughness map!
  const roughnessMap = makeCanvasTex(size, size, (ctx, w, h) => {
    ctx.fillStyle = 'rgb(205,205,205)';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2800; i++) {
      const sx = Math.random() * w;
      const sy = Math.random() * h;
      const v = Math.random() < 0.3 ? 18 : 105;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
  }, { repeat, linear: true });

  return { map, bumpMap, roughnessMap };
}

// High-Detail Alpine Mountain Terrain Texture (blends seamlessly with slope vertex colors!)
export function createMountainDetailTexture(repeat = [18, 18]) {
  const size = 512;
  const map = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n1 = tileNoise(u, v, 8);
        const n2 = 1 - Math.abs(tileNoise(u, v, 20) * 2 - 1);
        const n3 = hash2(x, y);
        const strata = 0.5 + 0.5 * Math.sin(v * Math.PI * 16 + n1 * 4);
        const val = Math.floor(Math.max(150, Math.min(255, 195 + (n2 * 0.45 + strata * 0.35 + n3 * 0.2) * 58)));
        const idx = (y * w + x) * 4;
        d[idx] = val;
        d[idx + 1] = val;
        d[idx + 2] = Math.min(255, val + 4);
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
        const n = tileNoise(u, v, 10) * 0.5 + (1 - Math.abs(tileNoise(u, v, 24) * 2 - 1)) * 0.5;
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

export function createGlacierTextures(repeat = [5, 10]) {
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
        const band = 0.5 + 0.5 * Math.sin(v * Math.PI * 12 + n1 * 3.5);
        const frost = Math.pow(n2, 2.0);
        const idx = (y * w + x) * 4;
        d[idx]     = Math.min(255, Math.floor(78 + band * 52 + frost * 125));
        d[idx + 1] = Math.min(255, Math.floor(154 + band * 48 + frost * 92));
        d[idx + 2] = Math.min(255, Math.floor(206 + band * 34 + frost * 46));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Crisp glacial fractures & packed snow ledges
    ctx.strokeStyle = 'rgba(238, 250, 255, 0.65)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 48; i++) {
      let cx = Math.random() * w;
      let cy = Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 70;
        cy += (Math.random() - 0.35) * 44;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(18, 62, 102, 0.48)';
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 28; i++) {
      const cx = Math.random() * w;
      const cy = Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (Math.random() - 0.5) * 95, cy + (Math.random() - 0.5) * 55);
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
        const base = 38 + n * 58;
        const idx = (y * w + x) * 4;
        d[idx]     = Math.min(255, Math.floor(base + snowDust * 180));
        d[idx + 1] = Math.min(255, Math.floor(base + 5 + snowDust * 186));
        d[idx + 2] = Math.min(255, Math.floor(base + 14 + snowDust * 192));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat });
  return { map };
}

export function createConcreteTexture(repeat = [3, 2]) {
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#495663';
    ctx.fillRect(0, 0, w, h);
    // Concrete panel seams & weathering
    ctx.strokeStyle = 'rgba(20, 28, 36, 0.45)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let i = 0; i < 1600; i++) {
      const shade = 55 + Math.floor(Math.random() * 45);
      ctx.fillStyle = `rgba(${shade},${shade + 6},${shade + 12},0.25)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
    // Frost along top edge
    const frost = ctx.createLinearGradient(0, 0, 0, 40);
    frost.addColorStop(0, 'rgba(230, 245, 255, 0.55)');
    frost.addColorStop(1, 'rgba(230, 245, 255, 0)');
    ctx.fillStyle = frost;
    ctx.fillRect(0, 0, w, 40);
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
    g.addColorStop(0.45, 'rgba(225,244,255,0.75)');
    g.addColorStop(1, 'rgba(200,235,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

export function createAlpineSkyTexture() {
  return makeCanvasTex(1024, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#0c274f');
    grad.addColorStop(0.24, '#245c9b');
    grad.addColorStop(0.46, '#6ca9d9');
    grad.addColorStop(0.62, '#cfe7f7');
    grad.addColorStop(0.70, '#fae1c8'); // Crisp winter alpenglow horizon
    grad.addColorStop(0.78, '#b5cfe3');
    grad.addColorStop(1.0, '#7ea2bf');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Radiant winter alpine sun & atmospheric halo
    const sx = w * 0.25;
    const sy = h * 0.48;
    const sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, 210);
    sg.addColorStop(0, 'rgba(255, 253, 242, 1)');
    sg.addColorStop(0.12, 'rgba(255, 238, 202, 0.85)');
    sg.addColorStop(0.42, 'rgba(255, 212, 174, 0.28)');
    sg.addColorStop(1, 'rgba(255, 212, 174, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    // Soft layered high-altitude alpine cirrus & mountain cloud wisps
    for (let i = 0; i < 56; i++) {
      const cx = Math.random() * w;
      const cy = h * (0.24 + Math.random() * 0.34);
      const cw = 90 + Math.random() * 240;
      const ch = 10 + Math.random() * 26;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.5);
      cg.addColorStop(0, 'rgba(255, 252, 248, 0.38)');
      cg.addColorStop(1, 'rgba(255, 252, 248, 0)');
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
