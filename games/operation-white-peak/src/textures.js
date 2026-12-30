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

function hash2(x, y) {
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

export function createSnowTextures(repeat = [28, 28]) {
  const size = 512;

  const map = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        // Wind-sculpted sastrugi waves + fine powder grain
        const drift = tileNoise(u, v * 0.5, 4) * 0.5 + tileNoise(u * 2, v, 8) * 0.3 + tileNoise(u, v, 24) * 0.2;
        const fine = hash2(x * 0.7, y * 0.7);
        const shade = 0.86 + drift * 0.13 + (fine - 0.5) * 0.035;
        const idx = (y * w + x) * 4;
        // Subtle cool glacial blue in wind hollows, warm sunlit snow on crests
        d[idx]     = Math.min(255, Math.floor((226 + drift * 28) * shade));
        d[idx + 1] = Math.min(255, Math.floor((238 + drift * 18) * shade));
        d[idx + 2] = Math.min(255, Math.floor((252 + drift * 5) * shade));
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
        const h1 = tileNoise(u, v * 0.5, 4) * 0.45 + tileNoise(u * 2, v, 10) * 0.35 + tileNoise(u, v, 28) * 0.2;
        const g = Math.floor(Math.max(0, Math.min(255, h1 * 255)));
        const idx = (y * w + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = g;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat, linear: true });

  // Roughness map with pinpoint crystalline snow sparkles!
  const roughnessMap = makeCanvasTex(size, size, (ctx, w, h) => {
    ctx.fillStyle = 'rgb(198,198,198)'; // Soft powdery matte snow (~0.77 roughness)
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      const sx = Math.random() * w;
      const sy = Math.random() * h;
      // Dark pixels = low roughness = dazzling sunlit ice-crystal glints!
      const v = Math.random() < 0.25 ? 25 : 115;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(sx, sy, 1.8, 1.8);
    }
  }, { repeat, linear: true });

  return { map, bumpMap, roughnessMap };
}

export function createGlacierTextures(repeat = [4, 7]) {
  const size = 512;
  const map = makeCanvasTex(size, size, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n1 = tileNoise(u, v, 6);
        const n2 = tileNoise(u, v * 2, 14);
        const band = 0.5 + 0.5 * Math.sin(v * Math.PI * 10 + n1 * 3.2);
        const frost = Math.pow(n2, 2.2);
        const idx = (y * w + x) * 4;
        d[idx]     = Math.min(255, Math.floor(82 + band * 55 + frost * 115));
        d[idx + 1] = Math.min(255, Math.floor(156 + band * 48 + frost * 85));
        d[idx + 2] = Math.min(255, Math.floor(204 + band * 34 + frost * 48));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Crisp glacial fractures & bright rime crevices
    ctx.strokeStyle = 'rgba(230, 248, 255, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      let cx = Math.random() * w;
      let cy = Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 65;
        cy += (Math.random() - 0.35) * 42;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(20, 68, 108, 0.45)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 24; i++) {
      const cx = Math.random() * w;
      const cy = Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (Math.random() - 0.5) * 90, cy + (Math.random() - 0.5) * 55);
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
        const n = tileNoise(u, v, 8) * 0.55 + tileNoise(u, v, 24) * 0.45;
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
        const n = tileNoise(u, v, 6) * 0.5 + tileNoise(u, v, 18) * 0.35 + hash2(x, y) * 0.15;
        const snowDust = n > 0.72 ? (n - 0.72) * 3.1 : 0;
        const base = 42 + n * 58;
        const idx = (y * w + x) * 4;
        d[idx]     = Math.min(255, Math.floor(base + snowDust * 175));
        d[idx + 1] = Math.min(255, Math.floor(base + 5 + snowDust * 180));
        d[idx + 2] = Math.min(255, Math.floor(base + 14 + snowDust * 185));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat });
  return { map };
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
    grad.addColorStop(0.0, '#0a2042');
    grad.addColorStop(0.28, '#1d4b82');
    grad.addColorStop(0.52, '#629cc9');
    grad.addColorStop(0.67, '#cde6f6');
    grad.addColorStop(0.76, '#f6d8bf'); // Warm sunlit winter horizon glow
    grad.addColorStop(1.0, '#9cbcd4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Radiant winter sun disc & atmospheric corona
    const sx = w * 0.28;
    const sy = h * 0.52;
    const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 180);
    sg.addColorStop(0, 'rgba(255, 252, 240, 1)');
    sg.addColorStop(0.14, 'rgba(255, 236, 198, 0.78)');
    sg.addColorStop(0.45, 'rgba(255, 206, 165, 0.24)');
    sg.addColorStop(1, 'rgba(255, 206, 165, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    // Delicate high-altitude alpine cirrus clouds
    for (let i = 0; i < 42; i++) {
      const cx = Math.random() * w;
      const cy = h * (0.26 + Math.random() * 0.26);
      const cw = 80 + Math.random() * 200;
      const ch = 8 + Math.random() * 22;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.5);
      cg.addColorStop(0, 'rgba(255, 250, 246, 0.34)');
      cg.addColorStop(1, 'rgba(255, 250, 246, 0)');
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
