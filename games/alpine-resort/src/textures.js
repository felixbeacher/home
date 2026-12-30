import * as THREE from '../vendor/three.module.min.js';

const texCache = new Map();

function cachedTexture(key, width, height, drawFn, opts = {}) {
  if (texCache.has(key)) return texCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

// Helper: draw stylized charging Red Bull twin-bulls & sun emblem
function drawRedBullEmblem(ctx, cx, cy, scale = 1, textColor = '#ffffff') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Golden sun disc behind bulls
  const sunGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
  sunGrad.addColorStop(0, '#fde047');
  sunGrad.addColorStop(0.7, '#facc15');
  sunGrad.addColorStop(1, '#eab308');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.fill();

  // Draw two mirrored charging bull silhouettes
  const drawBull = (dir) => {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = '#dc143c';
    ctx.beginPath();
    // Rear flank -> arched back -> muscular shoulder -> charging lowered head & horns
    ctx.moveTo(-42, 4);
    ctx.quadraticCurveTo(-30, -14, -14, -12);
    ctx.quadraticCurveTo(-4, -16, 4, -8);
    // Horn
    ctx.lineTo(10, -16);
    ctx.lineTo(7, -6);
    // Snout & chest
    ctx.lineTo(13, 2);
    ctx.lineTo(4, 7);
    // Front leg charging
    ctx.lineTo(10, 17);
    ctx.lineTo(2, 16);
    ctx.lineTo(-4, 8);
    // Belly
    ctx.quadraticCurveTo(-18, 9, -27, 6);
    // Hind leg kicking back
    ctx.lineTo(-37, 17);
    ctx.lineTo(-44, 15);
    ctx.lineTo(-34, 4);
    // Whipping tail
    ctx.lineTo(-48, -6);
    ctx.lineTo(-43, -9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawBull(1);  // Left bull charging right
  drawBull(-1); // Right bull charging left

  // Optional crisp label underneath
  if (textColor) {
    ctx.fillStyle = textColor;
    ctx.font = '900 17px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Red Bull', 0, 26);
  }
  ctx.restore();
}

export function createSkiTexture(brand) {
  return cachedTexture(`ski_${brand.id}`, 160, 1024, (ctx, w, h) => {
    const [c0, c1, c2, c3] = brand.palette;
    ctx.fillStyle = c0;
    ctx.fillRect(0, 0, w, h);

    // Subtle metallic sheen gradient down length
    const sheen = ctx.createLinearGradient(0, 0, w, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.22)');

    switch (brand.pattern) {
      case 'atomic_cosmic': {
        // Cosmic swirls & mountain waves (Bent Chetler tribute)
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(0.35, '#1e3a8a');
        bg.addColorStop(0.65, '#881337');
        bg.addColorStop(1, '#0f172a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 14; i++) {
          ctx.strokeStyle = i % 2 === 0 ? c2 : c1;
          ctx.lineWidth = 6;
          ctx.beginPath();
          const y0 = 60 + i * 68;
          ctx.moveTo(0, y0);
          ctx.bezierCurveTo(w * 0.35, y0 - 45, w * 0.65, y0 + 45, w, y0 - 10);
          ctx.stroke();
        }
        // Iconic Atomic red mountain crest near tip
        ctx.fillStyle = c1;
        ctx.beginPath();
        ctx.moveTo(w / 2, 70);
        ctx.lineTo(w - 22, 165);
        ctx.lineTo(22, 165);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(w / 2, 102);
        ctx.lineTo(w - 45, 165);
        ctx.lineTo(45, 165);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'faction_stripes': {
        // Bold Verbier diagonal ribbons
        ctx.fillStyle = c3;
        ctx.fillRect(0, 0, w, h);
        const stripes = [c1, c0, c2, c1, c0, c2, c1];
        stripes.forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          const y = i * 150 - 30;
          ctx.moveTo(0, y);
          ctx.lineTo(w, y + 85);
          ctx.lineTo(w, y + 150);
          ctx.lineTo(0, y + 65);
          ctx.closePath();
          ctx.fill();
        });
        break;
      }
      case 'rossi_racing': {
        // French tricolor vertical racing stripes + bold chevron
        ctx.fillStyle = c0;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = c1;
        ctx.fillRect(14, 0, 32, h);
        ctx.fillStyle = c2;
        ctx.fillRect(46, 0, 22, h);
        ctx.fillStyle = c3;
        ctx.fillRect(68, 0, 26, h);
        // Chevrons
        ctx.fillStyle = c1;
        for (let y = 110; y < h - 100; y += 220) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w / 2, y - 55);
          ctx.lineTo(w, y);
          ctx.lineTo(w, y + 32);
          ctx.lineTo(w / 2, y - 23);
          ctx.lineTo(0, y + 32);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'head_oblivion': {
        // Jesper Tjäder aggressive neon lime geometric shards
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = c1;
        for (let i = 0; i < 9; i++) {
          const y = i * 115;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y + 40);
          ctx.lineTo(w, y + 72);
          ctx.lineTo(0, y + 30);
          ctx.closePath();
          ctx.fill();
        }
        // Electric white slash down center
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(28, 60);
        ctx.lineTo(w - 28, h - 60);
        ctx.stroke();
        break;
      }
      case 'armada_graffiti': {
        // Street-art neon strokes
        ctx.fillStyle = c0;
        ctx.fillRect(0, 0, w, h);
        const cols = [c1, c2, c3, '#38bdf8'];
        for (let i = 0; i < 24; i++) {
          ctx.fillStyle = cols[i % cols.length];
          ctx.save();
          ctx.translate((i * 37) % w, 50 + i * 40);
          ctx.rotate((i % 5 - 2) * 0.35);
          ctx.fillRect(-55, -14, 110, 28);
          ctx.restore();
        }
        break;
      }
      case 'line_claws': {
        // Bold yellow/black street jib claw stripes
        ctx.fillStyle = c1;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = c0;
        for (let y = 0; y < h; y += 90) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y + 38);
          ctx.lineTo(w, y + 72);
          ctx.lineTo(0, y + 34);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = c3;
        ctx.fillRect(w / 2 - 12, 0, 24, h);
        break;
      }
      case 'k2_checker': {
        // Punk orange & black checkerboard
        const cell = 32;
        for (let y = 0; y < h; y += cell) {
          for (let x = 0; x < w; x += cell) {
            const odd = ((x / cell) + (y / cell)) % 2 === 0;
            ctx.fillStyle = odd ? c0 : c1;
            ctx.fillRect(x, y, cell, cell);
          }
        }
        ctx.fillStyle = c0;
        ctx.fillRect(0, h * 0.34, w, h * 0.32);
        break;
      }
      case 'volkl_splatter': {
        // Vibrant neon artist paint splatters
        ctx.fillStyle = c0;
        ctx.fillRect(0, 0, w, h);
        const cols = [c1, c2, c3, '#ffffff'];
        for (let i = 0; i < 55; i++) {
          ctx.fillStyle = cols[i % cols.length];
          const px = ((i * 53 + 19) % (w - 20)) + 10;
          const py = ((i * 89 + 41) % (h - 60)) + 30;
          const r = 10 + (i * 17) % 28;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'salomon_tech': {
        // Sleek alpine technical blocks
        ctx.fillStyle = c0;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = c1;
        ctx.fillRect(0, 80, w, 240);
        ctx.fillStyle = c2;
        ctx.fillRect(0, 320, w, 90);
        ctx.fillStyle = c3;
        ctx.fillRect(0, 740, w, 140);
        ctx.strokeStyle = c1;
        ctx.lineWidth = 6;
        ctx.strokeRect(12, 12, w - 24, h - 24);
        break;
      }
      case 'on3p_topo': {
        // Handcrafted teal & orange topographic contours
        ctx.fillStyle = c0;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = c1;
        ctx.lineWidth = 4;
        for (let i = 0; i < 18; i++) {
          ctx.beginPath();
          ctx.ellipse(w * 0.5 + Math.sin(i) * 30, 80 + i * 52, 35 + (i % 4) * 20, 22 + (i % 3) * 14, i * 0.4, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
      case 'vishnu_minimal': {
        // Clean indie white + violet/gold sacred geometry
        ctx.fillStyle = c0;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = c1;
        ctx.lineWidth = 7;
        for (let y = 130; y < h - 80; y += 160) {
          ctx.beginPath();
          ctx.moveTo(w / 2, y - 55);
          ctx.lineTo(w - 22, y);
          ctx.lineTo(w / 2, y + 55);
          ctx.lineTo(22, y);
          ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = c2;
          ctx.beginPath();
          ctx.arc(w / 2, y, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'jskis_synth': {
        // Sunset synthwave gradient + retro grid
        const sg = ctx.createLinearGradient(0, 0, 0, h);
        sg.addColorStop(0, '#1e1b4b');
        sg.addColorStop(0.35, '#ec4899');
        sg.addColorStop(0.55, '#facc15');
        sg.addColorStop(0.75, '#0284c7');
        sg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        for (let y = 0; y < h; y += 36) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        break;
      }
    }

    // Gloss overlay
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    // Bold Brand Typography printed along the ski tip & tail
    ctx.save();
    ctx.translate(w / 2, 275);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '900 44px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(brand.brand.toUpperCase(), 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(brand.brand.toUpperCase(), 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(w / 2, 765);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '800 32px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(brand.brand.toUpperCase(), 0, 0);
    ctx.fillStyle = c1 === '#000000' ? '#ffffff' : c3;
    ctx.fillText(brand.brand.toUpperCase(), 0, 0);
    ctx.restore();

    // Twin-tip metal edge border
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  });
}

export function createSnowboardTexture(brand) {
  return cachedTexture(`sb_${brand.id}`, 256, 1024, (ctx, w, h) => {
    const [c0, c1, c2, c3] = brand.palette;
    ctx.fillStyle = c0;
    ctx.fillRect(0, 0, w, h);

    if (brand.pattern === 'burton_custom') {
      // Iconic bold minimalist racing bands + geometric peak crest
      ctx.fillStyle = c2;
      ctx.fillRect(0, 0, w, h * 0.24);
      ctx.fillStyle = c1;
      ctx.fillRect(0, h * 0.24, w, 60);
      ctx.fillStyle = c3;
      ctx.fillRect(w * 0.44, 0, w * 0.12, h);
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.68);
      ctx.lineTo(w - 24, h * 0.86);
      ctx.lineTo(24, h * 0.86);
      ctx.closePath();
      ctx.fill();
    } else if (brand.pattern === 'capita_doa') {
      // Bold vibrant Mothership neon stripes & diagonal lightning
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, c0);
      grad.addColorStop(0.5, '#3b0764');
      grad.addColorStop(1, c0);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? c1 : c2;
        ctx.beginPath();
        const y = i * 130;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + 60);
        ctx.lineTo(w, y + 92);
        ctx.lineTo(0, y + 32);
        ctx.closePath();
        ctx.fill();
      }
    } else if (brand.pattern === 'libtech_orca') {
      // Surfy Pacific Northwest ocean wave & orange slash
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#082f49');
      grad.addColorStop(0.45, '#0e7490');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        ctx.strokeStyle = i % 3 === 0 ? c2 : c1;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(0, 80 + i * 76);
        ctx.bezierCurveTo(w * 0.35, 30 + i * 76, w * 0.65, 130 + i * 76, w, 80 + i * 76);
        ctx.stroke();
      }
    } else if (brand.pattern === 'jones_peaks') {
      // Layered alpine mountain ridge silhouettes
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      [c1, c3, c2].forEach((col, idx) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        const base = 240 + idx * 240;
        ctx.moveTo(0, base + 120);
        ctx.lineTo(w * 0.25, base - 40);
        ctx.lineTo(w * 0.55, base + 45);
        ctx.lineTo(w * 0.8, base - 75);
        ctx.lineTo(w, base + 120);
        ctx.closePath();
        ctx.fill();
      });
    } else {
      // Vibrant diagonal twin freestyle art for Nitro / Bataleon / Ride / Salomon
      const cols = [c1, c2, c3, c1];
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = cols[i % cols.length];
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        const y = i * 105 - 20;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + 48);
        ctx.lineTo(w, y + 84);
        ctx.lineTo(0, y + 36);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Center brand typography across waist & nose
    ctx.save();
    ctx.translate(w / 2, h * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '900 72px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(brand.brand.toUpperCase(), 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(brand.brand.toUpperCase(), 0, 0);
    ctx.restore();

    // Steel wrap-around edge highlight
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });
}

export function createPisteMarkerTexture(label, bg = '#2563eb', textCol = '#ffffff') {
  return cachedTexture(`piste_disc_${label}_${bg}`, 128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = textCol;
    ctx.font = '900 50px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2 + 2);
  });
}

export function createSlalomFlagTexture(color, gateNum) {
  return cachedTexture(`slalom_flag_${color}_${gateNum}`, 128, 96, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);
    ctx.font = '900 40px Impact, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(gateNum), w / 2, h / 2 + 2);
  });
}

export function createHelmetTexture(opt) {
  return cachedTexture(`helmet_${opt.id}`, 512, 256, (ctx, w, h) => {
    if (opt.style === 'redbull_classic' || opt.style === 'redbull_stealth' || opt.style === 'redbull_ice') {
      const darkCol = opt.style === 'redbull_classic' ? '#0b224f' : (opt.style === 'redbull_stealth' ? '#0f172a' : '#f1f5f9');
      const lightCol = opt.style === 'redbull_classic' ? '#d4dbe5' : (opt.style === 'redbull_stealth' ? '#94a3b8' : '#0284c7');
      const txtCol = opt.style === 'redbull_ice' ? '#0b224f' : '#ffffff';

      // Iconic Red Bull quartered metallic check pattern wrapping around helmet
      ctx.fillStyle = darkCol;
      ctx.fillRect(0, 0, w, h);

      // Brushed silver/accent metallic panels (classic Red Bull split!)
      const silverGrad = ctx.createLinearGradient(0, 0, w, h);
      silverGrad.addColorStop(0, lightCol);
      silverGrad.addColorStop(0.5, '#f8fafc');
      silverGrad.addColorStop(1, lightCol);
      ctx.fillStyle = silverGrad;
      ctx.fillRect(0, 0, w * 0.25, h * 0.56);
      ctx.fillRect(w * 0.5, 0, w * 0.25, h * 0.56);
      ctx.fillRect(w * 0.25, h * 0.56, w * 0.25, h * 0.44);
      ctx.fillRect(w * 0.75, h * 0.56, w * 0.25, h * 0.44);

      // Bold crimson racing trim band at lower rim
      ctx.fillStyle = '#dc143c';
      ctx.fillRect(0, h - 22, w, 12);

      // Twin charging bulls & sun emblem on front, back, left & right!
      drawRedBullEmblem(ctx, w * 0.25, h * 0.46, 0.92, txtCol);
      drawRedBullEmblem(ctx, w * 0.75, h * 0.46, 0.92, txtCol);
      drawRedBullEmblem(ctx, w * 0.50, h * 0.36, 0.72, null);
      drawRedBullEmblem(ctx, w * 0.0, h * 0.36, 0.72, null);
      drawRedBullEmblem(ctx, w * 1.0, h * 0.36, 0.72, null);
      return;
    }

    if (opt.style === 'carbon') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        for (let x = 0; x < w; x += 8) {
          ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#1e293b' : '#334155';
          ctx.fillRect(x, y, 7, 7);
        }
      }
      ctx.fillStyle = opt.accent;
      ctx.fillRect(0, h - 18, w, 8);
      return;
    }

    if (opt.style === 'beanie') {
      // Knitted rib texture
      ctx.fillStyle = opt.color;
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 10) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x, 0, 4, h);
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(x + 5, 0, 3, h);
      }
      // Folded cuff stripe
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, h - 56, w, 4);
      ctx.fillStyle = opt.accent;
      ctx.fillRect(w * 0.45, h - 42, 46, 22);
      return;
    }

    // Solid or racing stripe helmet
    ctx.fillStyle = opt.color;
    ctx.fillRect(0, 0, w, h);
    if (opt.style === 'stripe') {
      ctx.fillStyle = opt.accent;
      ctx.fillRect(w * 0.22, 0, 26, h);
      ctx.fillRect(w * 0.72, 0, 26, h);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, h - 14, w, 14);
  });
}

export function createJacketTexture(topStyle, primary, accent) {
  return cachedTexture(`jacket_${topStyle}_${primary}_${accent}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, w, h);

    if (topStyle === 'redbull_pro') {
      // Navy/primary pro team jacket with diagonal silver/crimson chest stripe & front + back Red Bull emblem
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 92, w, 26);
      ctx.fillStyle = '#dc143c';
      ctx.fillRect(0, 116, w, 16);
      // Front chest (u=0.5) & rear back (u=0/1 seam) Red Bull emblems!
      drawRedBullEmblem(ctx, w * 0.5, 118, 0.88, '#ffffff');
      drawRedBullEmblem(ctx, 0, 118, 0.82, '#ffffff');
      drawRedBullEmblem(ctx, w, 118, 0.82, '#ffffff');
    } else if (topStyle === 'puffer') {
      // Horizontal down baffles
      for (let y = 0; y < h; y += 32) {
        const g = ctx.createLinearGradient(0, y, 0, y + 32);
        g.addColorStop(0, 'rgba(255,255,255,0.14)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.0)');
        g.addColorStop(1, 'rgba(0,0,0,0.28)');
        ctx.fillStyle = g;
        ctx.fillRect(0, y, w, 32);
      }
    } else if (topStyle === 'retro_anorak') {
      // Bold 90s colorblock V chevron
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, 50);
      ctx.lineTo(w / 2, 145);
      ctx.lineTo(w, 50);
      ctx.lineTo(w, 120);
      ctx.lineTo(w / 2, 210);
      ctx.lineTo(0, 120);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 195, w, 14);
    } else if (topStyle === 'jersey') {
      // Athletic jersey stripes & bold number "7" (for Cork 7 / JT!)
      ctx.fillStyle = accent;
      ctx.fillRect(0, 20, w, 22);
      ctx.fillRect(0, h - 38, w, 22);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 105px Impact, "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('07', w / 2, h / 2 + 4);
    } else if (topStyle === 'hoodie') {
      // Tall park hoodie kangaroo pocket & drawstrings
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(w * 0.22, h * 0.62, w * 0.56, h * 0.26);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(w * 0.43, 18);
      ctx.lineTo(w * 0.43, 108);
      ctx.moveTo(w * 0.57, 18);
      ctx.lineTo(w * 0.57, 108);
      ctx.stroke();
      // Subtle park chest graphic
      ctx.fillStyle = accent;
      ctx.fillRect(w * 0.25, h * 0.42, w * 0.5, 10);
    } else {
      // Alpine shell: contrast shoulders, waterproof zippers
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, w, 58);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.25, 130);
      ctx.lineTo(w * 0.38, 178);
      ctx.moveTo(w * 0.75, 130);
      ctx.lineTo(w * 0.62, 178);
      ctx.stroke();
    }
  });
}

export function createPantsTexture(pantsStyle, color, accent) {
  return cachedTexture(`pants_${pantsStyle}_${color}_${accent}`, 128, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);

    if (pantsStyle === 'camo') {
      const blobs = ['#ffffff', '#cbd5e1', '#475569', '#1e293b'];
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = blobs[i % blobs.length];
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.ellipse((i * 37) % w, (i * 59) % h, 14 + (i % 15), 10 + (i % 12), i * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (pantsStyle === 'stripe') {
      ctx.fillStyle = accent;
      ctx.fillRect(10, 0, 14, h);
      ctx.fillRect(w - 24, 0, 14, h);
    } else if (pantsStyle === 'cargo') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(16, h * 0.38, w - 32, 46);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 3;
      ctx.strokeRect(16, h * 0.38, w - 32, 46);
    } else if (pantsStyle === 'bibs') {
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, w, 28);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(0, h * 0.48, w, 34);
    }

    // Subtle fabric crease shading
    const sh = ctx.createLinearGradient(0, 0, w, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0.2)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    sh.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, w, h);
  });
}

// Seamless periodic value noise for silky wind-sculpted alpine snow drifts & normal maps
function periodicSnowHeight(u, v) {
  const tau = Math.PI * 2;
  const a = u * tau;
  const b = v * tau;
  // Layered soft wind-blown snow pillows (100% tileable, ZERO harsh dots or grid artifacts!)
  const drift1 = Math.sin(a * 2 + Math.cos(b * 2) * 0.7) * 0.36;
  const drift2 = Math.cos(b * 3 - Math.sin(a * 2) * 0.6) * 0.26;
  const drift3 = Math.sin(a * 5 + b * 4) * 0.14 + Math.cos(a * 7 - b * 5) * 0.08;
  const ripple = Math.sin(a * 11 + b * 3) * 0.045;
  // Very subtle corduroy micro-undulation along Z (downhill)
  const cord = Math.sin(a * 32) * 0.022;
  return drift1 + drift2 + drift3 + ripple + cord;
}

export function createSnowTexture(tint = '#fbfdff') {
  return cachedTexture(`snow_v5_${tint}`, 512, 512, (ctx, w, h) => {
    const base = new THREE.Color(tint);
    const img = ctx.createImageData(w, h);
    const d = img.data;
    // Pure high-albedo sunlit alpine snow with ultra-soft sky-blue drift troughs (ZERO grey static!)
    const warmR = Math.min(255, Math.round(base.r * 255 * 1.01 + 3));
    const warmG = Math.min(255, Math.round(base.g * 255 * 1.005 + 2));
    const warmB = Math.min(255, Math.round(base.b * 255));
    const coolR = Math.max(216, Math.round(base.r * 255 * 0.90));
    const coolG = Math.max(230, Math.round(base.g * 255 * 0.95));
    const coolB = Math.min(255, Math.round(base.b * 255 * 1.02 + 4));

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const hVal = periodicSnowHeight(u, v);
        // Map [-0.85..+0.85] -> [0..1] smoothly so crests are luminous pure white & troughs soft icy blue
        const t = Math.max(0, Math.min(1, 0.54 + hVal * 0.44));
        const idx = (y * w + x) * 4;
        d[idx] = Math.round(coolR + (warmR - coolR) * t);
        d[idx + 1] = Math.round(coolG + (warmG - coolG) * t);
        d[idx + 2] = Math.round(coolB + (warmB - coolB) * t);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat: [110, 110] });
}

export function createSnowNormalTexture() {
  return cachedTexture('snow_normal_v6', 512, 512, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const eps = 1 / w;
    const strength = 0.28;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const hL = periodicSnowHeight(u - eps, v);
        const hR = periodicSnowHeight(u + eps, v);
        const hD = periodicSnowHeight(u, v - eps);
        const hU = periodicSnowHeight(u, v + eps);
        const dx = (hL - hR) * strength * 40;
        const dy = (hD - hU) * strength * 40;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const idx = (y * w + x) * 4;
        d[idx] = Math.round(((dx * inv) * 0.5 + 0.5) * 255);
        d[idx + 1] = Math.round(((dy * inv) * 0.5 + 0.5) * 255);
        d[idx + 2] = Math.round(((inv) * 0.5 + 0.5) * 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat: [110, 110], linear: true });
}

export function createSnowBumpTexture() {
  return cachedTexture('snow_bump_v6', 256, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const val = Math.max(0, Math.min(255, Math.round(128 + periodicSnowHeight(x / w, y / h) * 72)));
        const idx = (y * w + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = val;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat: [110, 110], linear: true });
}

export function createSnowRoughnessTexture() {
  return cachedTexture('snow_rough_v6', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#bababa'; // Soft velvety snowpack roughness (~0.73) with crisp sheen
    ctx.fillRect(0, 0, w, h);
    // Gentle sunlit ice-crust sheen patches (smooth transitions, zero speckled static)
    for (let i = 0; i < 42; i++) {
      const gx = (i * 73) % w;
      const gy = (i * 139) % h;
      const r = 18 + (i * 17) % 34;
      const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(138,138,138,0.48)' : 'rgba(216,216,216,0.42)');
      g.addColorStop(1, 'rgba(186,186,186,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { repeat: [96, 96], linear: true });
}

// Realistic Human Face Texture (warm natural skin, eyebrows, expressive eyes, nose shading, cheeks & lips!)
export function createFaceTexture() {
  return cachedTexture('human_face_v1', 256, 256, (ctx, w, h) => {
    // Warm healthy alpine sun-kissed skin base
    const skin = ctx.createLinearGradient(0, 0, 0, h);
    skin.addColorStop(0, '#4a3222');   // Natural hair crown under helmet
    skin.addColorStop(0.24, '#5a3d2b');
    skin.addColorStop(0.29, '#ebb894'); // Forehead
    skin.addColorStop(0.62, '#f1bfa0'); // Cheeks
    skin.addColorStop(1.0, '#d8a280');  // Chin / jaw shadow
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, w, h);

    // Subtle rosy alpine cold-air cheek warmth on front face (u = 0.5 -> x = 128!)
    [102, 154].forEach((cx) => {
      const g = ctx.createRadialGradient(cx, 152, 2, cx, 152, 20);
      g.addColorStop(0, 'rgba(224, 118, 108, 0.32)');
      g.addColorStop(1, 'rgba(224, 118, 108, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, 152, 20, 0, Math.PI * 2);
      ctx.fill();
    });

    // Subtle nose bridge & nostril shadow
    ctx.fillStyle = 'rgba(166, 108, 78, 0.25)';
    ctx.fillRect(124, 128, 8, 28);
    ctx.fillStyle = 'rgba(128, 78, 56, 0.36)';
    ctx.beginPath();
    ctx.ellipse(128, 159, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Natural eyebrows
    ctx.strokeStyle = '#3c2719';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 116); ctx.quadraticCurveTo(107, 111, 117, 115);
    ctx.moveTo(139, 115); ctx.quadraticCurveTo(149, 111, 160, 116);
    ctx.stroke();

    // Expressive eyes (visible below goggles or when wearing beanie/visor!)
    [107, 149].forEach((ex) => {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(ex, 128, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2c4c6e';
      ctx.beginPath();
      ctx.arc(ex, 128, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex, 128, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 1.5, 126.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
    });

    // Natural subtle mouth & confident smile
    ctx.fillStyle = '#c47b6a';
    ctx.beginPath();
    ctx.moveTo(116, 180);
    ctx.quadraticCurveTo(128, 187, 140, 180);
    ctx.quadraticCurveTo(128, 176, 116, 180);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 56, 44, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(115, 180);
    ctx.quadraticCurveTo(128, 184, 141, 180);
    ctx.stroke();

    // Back-of-head hair wrap (u = 0 & u = 1)
    ctx.fillStyle = '#473020';
    ctx.fillRect(0, 0, 54, 175);
    ctx.fillRect(w - 54, 0, 54, 175);
  });
}

// Warm Polished Alpine Chalet Hardwood Floor Planks (for walkable Restaurant Interior!)
export function createWoodFloorTexture() {
  return cachedTexture('chalet_floor_v1', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7c4e28';
    ctx.fillRect(0, 0, w, h);
    const plankH = 32;
    for (let row = 0; row < h / plankH; row++) {
      const y = row * plankH;
      const shade = ['#87562d', '#764924', '#8f5d32', '#6f4320'][row % 4];
      ctx.fillStyle = shade;
      ctx.fillRect(0, y + 1, w, plankH - 2);
      ctx.fillStyle = '#3d220e';
      ctx.fillRect(0, y, w, 2);
      const joint = ((row * 97) % 180) + 36;
      ctx.fillRect(joint, y, 2, plankH);
      for (let g = 0; g < 18; g++) {
        ctx.fillStyle = g % 2 === 0 ? 'rgba(42,20,6,0.12)' : 'rgba(210,158,104,0.10)';
        ctx.fillRect((g * 31 + row * 19) % w, y + 4 + (g * 5) % (plankH - 8), 26 + (g % 24), 1.5);
      }
    }
  }, { repeat: [6, 4] });
}

export function createFabricBumpTexture() {
  return cachedTexture('fabric_bump_v1', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    // Fine Gore-Tex ripstop weave + soft garment fold shadows
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(x, 0, 1, h);
    }
    // Natural horizontal cloth creases
    for (let i = 0; i < 18; i++) {
      const y = (i * 37) % h;
      const g = ctx.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, w, 16);
    }
  }, { repeat: [2, 2] });
}

export function createBarkTexture() {
  return cachedTexture('pine_bark_v1', 128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4a3322';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const x = (i * 23) % w;
      const y = (i * 47) % h;
      const bw = 4 + (i % 7);
      const bh = 18 + (i % 34);
      ctx.fillStyle = i % 3 === 0 ? '#2f1e12' : (i % 3 === 1 ? '#5e422c' : '#3b2618');
      ctx.fillRect(x, y, bw, bh);
    }
  }, { repeat: [1, 2] });
}

export function createRockTexture(repX = 14, repY = 7) {
  return cachedTexture(`alpine_rock_v1_${repX}_${repY}`, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#b4bcc6';
    ctx.fillRect(0, 0, w, h);

    // Stratified jagged alpine granite/limestone fissures & sediment bands
    for (let y = 0; y < h; y += 10) {
      ctx.fillStyle = y % 20 === 0 ? 'rgba(40,52,68,0.16)' : 'rgba(255,255,255,0.10)';
      ctx.fillRect(0, y, w, 4 + (y % 5));
    }

    // Craggy diagonal rock fractures & snow-filled crevices
    for (let i = 0; i < 260; i++) {
      const x = (i * 97) % w;
      const y = (i * 151) % h;
      const rw = 16 + (i * 29) % 72;
      const rh = 6 + (i * 13) % 24;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((i % 7) - 3) * 0.14);
      ctx.fillStyle = i % 5 === 0 ? 'rgba(245,250,255,0.38)' : (i % 2 === 0 ? 'rgba(35,45,58,0.28)' : 'rgba(130,145,162,0.24)');
      ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
      ctx.restore();
    }

    // Fine mineral rock grain
    for (let i = 0; i < 3200; i++) {
      const px = (i * 193 + (i >> 3) * 37) % w;
      const py = (i * 317 + (i >> 4) * 59) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20,28,38,0.18)' : 'rgba(255,255,255,0.16)';
      ctx.fillRect(px, py, 2, 2);
    }
  }, { repeat: [repX, repY] });
}

export function createTimberTexture() {
  return cachedTexture('chalet_timber_v1', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6c4527';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 24) {
      const g = ctx.createLinearGradient(0, y, 0, y + 24);
      g.addColorStop(0, '#7c5130');
      g.addColorStop(0.55, '#664023');
      g.addColorStop(0.92, '#4a2d17');
      g.addColorStop(1, '#2d1a0c');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, w, 24);
    }
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(35,18,6,0.16)' : 'rgba(160,115,75,0.12)';
      ctx.fillRect((i * 37) % w, (i * 19) % h, 24 + (i % 38), 2);
    }
  }, { repeat: [2, 2] });
}

export function createSignTexture(title, subtitle, bg = '#0f172a', accent = '#facc15', textCol = '#ffffff', redBullStyle = false) {
  const key = `sign_${title}_${subtitle}_${bg}_${accent}_${redBullStyle}`;
  return cachedTexture(key, 512, 160, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Racing border bars
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);

    if (redBullStyle) {
      drawRedBullEmblem(ctx, 76, h / 2 - 4, 0.9, null);
      drawRedBullEmblem(ctx, w - 76, h / 2 - 4, 0.9, null);
    }

    ctx.fillStyle = textCol;
    ctx.font = '900 46px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, subtitle ? h * 0.42 : h * 0.52);

    if (subtitle) {
      ctx.fillStyle = accent;
      ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(subtitle, w / 2, h * 0.74);
    }
  });
}
