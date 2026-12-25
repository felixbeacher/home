(function (G) {
  const { clamp, lerp, smoothstep, damp } = G;

/* ============================================================================
   HIGH-CRAFT PROCEDURAL REALISTIC FEATHER, PLUMAGE & OCELLUS TEXTURES
   ============================================================================ */
function createPlumageTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  // Neutral luminous ivory-grey base so vertex countershading & realm tints blend cleanly
  ctx.fillStyle = '#ddd9d0';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#5a5a5a';
  bctx.fillRect(0, 0, size, size);

  const rows = 34;
  const cols = 22;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = -1; r <= rows + 1; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * colW + offset;
      const cy = r * rowH;
      const fw = colW * 0.64;
      const fh = rowH * 1.56;

      // Soft ambient-occlusion shadow nestled beneath each overlapping contour plume
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + fh * 0.16, fw * 1.04, fh * 0.92, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(22, 18, 16, 0.28)';
      ctx.fill();

      // Natural contour feather gradient: deep velvet core -> warm sunlit scalloped tip rim
      const grad = ctx.createRadialGradient(cx, cy - fh * 0.18, fw * 0.08, cx, cy + fh * 0.08, fh * 0.98);
      const tone = 208 + ((r * 17 + c * 31) % 26);
      grad.addColorStop(0.0, `rgb(${tone - 18}, ${tone - 20}, ${tone - 22})`);
      grad.addColorStop(0.55, `rgb(${tone}, ${tone - 2}, ${tone - 6})`);
      grad.addColorStop(0.84, `rgb(${tone - 16}, ${tone - 18}, ${tone - 22})`);
      grad.addColorStop(1.0, `rgb(${Math.min(255, tone + 28)}, ${Math.min(255, tone + 24)}, ${Math.min(255, tone + 16)})`);

      ctx.beginPath();
      ctx.ellipse(cx, cy, fw, fh * 0.88, 0, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Fine radiating feather barbules + luminous pale rachis quill
      ctx.strokeStyle = 'rgba(255, 250, 238, 0.44)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(cx, cy - fh * 0.72);
      ctx.lineTo(cx, cy + fh * 0.76);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(32, 26, 22, 0.16)';
      ctx.lineWidth = 0.65;
      for (let b = -4; b <= 4; b++) {
        const by = cy + b * (fh * 0.14);
        ctx.beginPath();
        ctx.moveTo(cx, by - 2);
        ctx.lineTo(cx + fw * 0.82, by + 3.5);
        ctx.moveTo(cx, by - 2);
        ctx.lineTo(cx - fw * 0.82, by + 3.5);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp matching bump height relief for sunlit raking highlights across individual plumes
      const bGrad = bctx.createRadialGradient(cx, cy - fh * 0.1, fw * 0.06, cx, cy, fh * 0.92);
      bGrad.addColorStop(0.0, '#ededed');
      bGrad.addColorStop(0.75, '#929292');
      bGrad.addColorStop(1.0, '#2a2a2a');
      bctx.beginPath();
      bctx.ellipse(cx, cy, fw, fh * 0.88, 0, 0, Math.PI * 2);
      bctx.fillStyle = bGrad;
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.4, 2.4);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.4, 2.4);

  return { map, bumpMap };
}

/**
 * High-resolution alpha-cutout realistic Bald Eagle flight, secondary, covert, and snow-white tail
 * feather textures with authentic rounded paddle tips for tail/secondaries and emarginated fingers for primaries!
 * @param {'primary'|'secondary'|'covert'|'white'} variant
 */
function createFlightFeatherTexture(variant = 'primary') {
  const isCovert = variant === 'covert';
  const isSecondary = variant === 'secondary';
  const isWhite = variant === 'white';
  const isBroad = isCovert || isSecondary || isWhite;
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Broad rounded paddle silhouette for tail & secondaries; emarginated fingered silhouette for primaries!
  const rachisX = (t) => w * (isBroad ? 0.50 : 0.42 + t * 0.04);
  const leftEdge = (t) => {
    const rawSin = Math.max(0, Math.sin(Math.pow(t, isBroad ? 0.62 : 0.54) * Math.PI));
    const env = isBroad ? Math.pow(rawSin, 0.48) : rawSin;
    const emarg = !isBroad && t > 0.50 ? 1.0 - smoothstep(0.50, 0.84, t) * 0.36 : 1.0;
    return rachisX(t) - w * (isBroad ? 0.47 : 0.37) * env * emarg;
  };
  const rightEdge = (t) => {
    const rawSin = Math.max(0, Math.sin(Math.pow(t, isBroad ? 0.64 : 0.58) * Math.PI));
    const env = isBroad ? Math.pow(rawSin, 0.48) : rawSin;
    const emarg = !isBroad && t > 0.48 ? 1.0 - smoothstep(0.48, 0.82, t) * 0.40 : 1.0;
    return rachisX(t) + w * (isBroad ? 0.47 : 0.51) * env * emarg;
  };

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(rachisX(0.01), h * 0.01);
  for (let i = 1; i <= 64; i++) {
    const t = i / 64;
    ctx.lineTo(rightEdge(t), t * h);
  }
  for (let i = 63; i >= 0; i--) {
    const t = i / 64;
    ctx.lineTo(leftEdge(t), t * h);
  }
  ctx.closePath();
  ctx.clip();

  // Authentic Bald Eagle feather longitudinal coloration
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (isWhite) {
    // Pure snow-white Bald Eagle tail rectrix & hooded nape hackle feather
    grad.addColorStop(0.0, '#efeae0');
    grad.addColorStop(0.18, '#faf8f3');
    grad.addColorStop(0.75, '#ffffff');
    grad.addColorStop(1.0, '#f7f4ec');
  } else if (isCovert) {
    // Rich dark espresso-chocolate eagle wing covert with warm sunlit chestnut-bronze tip margin
    grad.addColorStop(0.0, '#2a1a11');
    grad.addColorStop(0.45, '#3b2517');
    grad.addColorStop(0.80, '#4c3220');
    grad.addColorStop(0.94, '#6e4c32');
    grad.addColorStop(1.0, '#856042');
  } else {
    // Deep velvety dark-chocolate / umber-black eagle primary & secondary flight feather
    grad.addColorStop(0.0, '#4a3324');  // Warm brown hidden quill base
    grad.addColorStop(0.24, '#362317'); // Rich dark mahogany inner blade
    grad.addColorStop(0.58, '#241710'); // Deep espresso-umber mid-vane
    grad.addColorStop(0.86, '#170f0a'); // Velvety dark umber-black fingered tip
    grad.addColorStop(1.0, '#100a07');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle natural dark mottling / faint eagle vane sheen bands
  if (!isCovert && !isWhite) {
    ctx.fillStyle = 'rgba(10, 6, 4, 0.22)';
    for (let band = 0; band < 6; band++) {
      const by = 82 + band * 58;
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.quadraticCurveTo(w * 0.45, by - 9, w, by + 5);
      ctx.lineTo(w, by + 20);
      ctx.quadraticCurveTo(w * 0.45, by + 5, 0, by + 14);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Dense silky diagonal feather barbules radiating gracefully outward along the vane
  for (let y = 8; y < h - 8; y += 3) {
    const t = y / h;
    const rx = rachisX(t);
    const bright = (y % 9 === 0);
    if (isWhite) {
      ctx.strokeStyle = bright ? 'rgba(255, 255, 255, 0.55)' : 'rgba(182, 172, 158, 0.22)';
    } else {
      ctx.strokeStyle = bright ? 'rgba(166, 126, 92, 0.24)' : 'rgba(14, 8, 5, 0.24)';
    }
    ctx.lineWidth = bright ? 1.15 : 0.85;
    ctx.beginPath();
    ctx.moveTo(rx, y);
    ctx.lineTo(w, y + 26);
    ctx.moveTo(rx, y);
    ctx.lineTo(0, y + 22);
    ctx.stroke();
  }

  // Delicate sunlit edge rim along the feather margin
  ctx.strokeStyle = isWhite
    ? 'rgba(255, 255, 255, 0.82)'
    : isCovert
      ? 'rgba(176, 134, 92, 0.48)'
      : 'rgba(148, 114, 84, 0.22)';
  ctx.lineWidth = isCovert ? 4.2 : 2.8;
  ctx.beginPath();
  for (let i = 1; i <= 64; i++) {
    const t = i / 64;
    if (i === 1) ctx.moveTo(rightEdge(t), t * h);
    else ctx.lineTo(rightEdge(t), t * h);
  }
  ctx.stroke();

  // Crisp glossy central quill shaft (rachis) tapering cleanly to the tip
  const shaftGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (isWhite) {
    shaftGrad.addColorStop(0.0, 'rgba(232, 224, 210, 0.92)');
    shaftGrad.addColorStop(0.65, 'rgba(246, 242, 234, 0.78)');
    shaftGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.35)');
  } else {
    shaftGrad.addColorStop(0.0, 'rgba(196, 168, 136, 0.88)');
    shaftGrad.addColorStop(0.55, 'rgba(128, 98, 72, 0.68)');
    shaftGrad.addColorStop(1.0, 'rgba(66, 48, 36, 0.28)');
  }
  ctx.strokeStyle = shaftGrad;
  ctx.lineWidth = isCovert ? 3.6 : 5.0;
  ctx.beginPath();
  ctx.moveTo(rachisX(0), 0);
  ctx.quadraticCurveTo(rachisX(0.5), h * 0.5, rachisX(1), h * 0.96);
  ctx.stroke();
  ctx.restore();

  // Carve delicate tiny natural barb-notches only on outer splayed primary feathers
  if (!isBroad) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    [0.34, 0.56, 0.74].forEach((nt, idx) => {
      const ny = nt * h;
      const ex = rightEdge(nt);
      ctx.beginPath();
      ctx.moveTo(ex + 6, ny);
      ctx.lineTo(ex - (14 + idx * 4), ny - 9);
      ctx.lineTo(ex + 6, ny - 5);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Iridescent peacock/phoenix ocellus feather-eye plume texture for graceful flowing tail streamers!
 */
function createOcellusFeatherTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Delicate teardrop feather plume silhouette
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 4);
  ctx.bezierCurveTo(w * 0.92, h * 0.28, w * 0.96, h * 0.78, w * 0.5, h - 4);
  ctx.bezierCurveTo(w * 0.04, h * 0.78, w * 0.08, h * 0.28, w * 0.5, 4);
  ctx.closePath();
  ctx.clip();

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, 'rgba(255, 248, 224, 0.95)');
  bg.addColorStop(0.45, 'rgba(218, 244, 255, 0.92)');
  bg.addColorStop(0.85, 'rgba(255, 226, 152, 0.96)');
  bg.addColorStop(1.0, 'rgba(255, 252, 238, 0.98)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Delicate radiating silk barbules
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.0;
  for (let y = 12; y < h - 10; y += 5) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5, y);
    ctx.lineTo(w, y + 18);
    ctx.moveTo(w * 0.5, y);
    ctx.lineTo(0, y + 18);
    ctx.stroke();
  }

  // Luminous iridescent ocellus eye-spot near tip
  const ey = h * 0.68;
  const g1 = ctx.createRadialGradient(w * 0.5, ey, 4, w * 0.5, ey, 36);
  g1.addColorStop(0.0, '#1a2f6e');
  g1.addColorStop(0.32, '#24b8d8');
  g1.addColorStop(0.62, '#ffe082');
  g1.addColorStop(0.86, 'rgba(255, 245, 214, 0.75)');
  g1.addColorStop(1.0, 'rgba(255, 245, 214, 0)');
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, ey, 34, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Specular jewel glint inside the ocellus
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.ellipse(w * 0.44, ey - 8, 6, 9, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Central delicate quill
  ctx.strokeStyle = 'rgba(255, 252, 240, 0.9)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 0);
  ctx.lineTo(w * 0.5, h * 0.9);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Lifelike avian radial iris texture with fine striated fibers and crisp dark limbal ring.
 */
function createIrisTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s * 0.5;
  const cy = s * 0.5;
  const g = ctx.createRadialGradient(cx, cy, s * 0.14, cx, cy, s * 0.49);
  g.addColorStop(0.0, '#ffffff');
  g.addColorStop(0.32, '#f0f0f0');
  g.addColorStop(0.76, '#c8c8c8');
  g.addColorStop(0.92, '#424242');
  g.addColorStop(1.0, '#121212');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Fine radial iris muscle striations (neutral luminance so species iris colors tint purely!)
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.36)' : 'rgba(30, 30, 30, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * s * 0.16, cy + Math.sin(a) * s * 0.16);
    ctx.lineTo(cx + Math.cos(a) * s * 0.46, cy + Math.sin(a) * s * 0.46);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ============================================================================
   CUSTOM SCULPTED AVIAN GEOMETRY BUILDERS
   ============================================================================ */

/**
 * Smooth anatomically lofted Bald Eagle torso with muscular keeled chest, strong arched white neck,
 * dark espresso-chocolate body & flanks, and crisp scalloped white hood transition!
 */
function buildAvianTorsoGeometry() {
  const stations = [
    { z: -2.36, rx: 0.27, ryTop: 0.26, ryBot: 0.26, yc: 0.43, neckBlend: 1.0 },
    { z: -2.06, rx: 0.34, ryTop: 0.30, ryBot: 0.31, yc: 0.36, neckBlend: 0.90 },
    { z: -1.72, rx: 0.46, ryTop: 0.36, ryBot: 0.42, yc: 0.24, neckBlend: 0.54 },
    { z: -1.30, rx: 0.64, ryTop: 0.45, ryBot: 0.56, yc: 0.13, neckBlend: 0.14 },
    { z: -0.82, rx: 0.76, ryTop: 0.51, ryBot: 0.65, yc: 0.06, neckBlend: 0.0 },
    { z: -0.26, rx: 0.78, ryTop: 0.52, ryBot: 0.65, yc: 0.04, neckBlend: 0.0 },
    { z:  0.34, rx: 0.68, ryTop: 0.46, ryBot: 0.52, yc: 0.05, neckBlend: 0.0 },
    { z:  0.94, rx: 0.50, ryTop: 0.34, ryBot: 0.35, yc: 0.05, neckBlend: 0.0 },
    { z:  1.46, rx: 0.32, ryTop: 0.21, ryBot: 0.20, yc: 0.06, neckBlend: 0.0 },
    { z:  1.88, rx: 0.17, ryTop: 0.11, ryBot: 0.10, yc: 0.06, neckBlend: 0.0 }
  ];

  const radialSegs = 28;
  const positions = [];
  const uvs = [];
  const colors = [];
  const zones = []; // Per-vertex zone weights for instant realistic bird-skin recoloring!
  const indices = [];

  // Authentic Iconic Adult Bald Eagle Plumage: snow-white hood & deep espresso-chocolate body!
  const colBack = new THREE.Color(0x281911);      // Deep espresso-umber dorsal mantle
  const colShoulder = new THREE.Color(0x3f291b);  // Warm sunlit mahogany scapular sheen
  const colChest = new THREE.Color(0x24150e);     // Rich dark chocolate muscular chest & belly
  const colWhiteHood = new THREE.Color(0xfefcf8); // Pure snow-white Bald Eagle head/neck hood
  const colTmp = new THREE.Color();

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const vCoord = s / (stations.length - 1);
    for (let r = 0; r <= radialSegs; r++) {
      const uCoord = r / radialSegs;
      const theta = uCoord * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let x = cosT * st.rx;
      let y;
      if (sinT >= 0) {
        y = st.yc + sinT * st.ryTop;
      } else {
        const keel = Math.pow(-sinT, lerp(0.82, 1.0, st.neckBlend));
        x *= 1.0 - keel * 0.13 * (1.0 - st.neckBlend);
        y = st.yc - keel * st.ryBot;
      }

      positions.push(x, y, st.z);
      uvs.push(uCoord, vCoord);

      // Rich dark-espresso body with warm mahogany shoulder highlights
      if (sinT > 0.05) {
        colTmp.copy(colShoulder).lerp(colBack, smoothstep(0.05, 0.72, sinT));
      } else {
        colTmp.copy(colChest).lerp(colShoulder, smoothstep(-0.55, 0.12, sinT) * 0.45);
      }

      // Iconic Bald Eagle scalloped snow-white hood extending cleanly down the neck & upper chest!
      const hoodBoundaryZ = -1.42 + Math.sin(theta * 6.0) * 0.075 + (sinT < 0 ? 0.14 : -0.04);
      const whiteHoodMix = 1.0 - smoothstep(hoodBoundaryZ - 0.14, hoodBoundaryZ + 0.16, st.z);
      if (whiteHoodMix > 0.001) {
        colTmp.lerp(colWhiteHood, whiteHoodMix);
      }

      // Clean white transition at the very tip of the rump where the snow-white tail coverts root
      const rumpMix = st.z > 1.46 ? smoothstep(1.48, 1.88, st.z) * 0.88 : 0;
      if (rumpMix > 0.001) {
        colTmp.lerp(colWhiteHood, rumpMix);
      }

      colors.push(colTmp.r, colTmp.g, colTmp.b);
      zones.push({ sinT, hoodMix: whiteHoodMix, rumpMix });
    }
  }

  const ringStride = radialSegs + 1;
  for (let s = 0; s < stations.length - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * ringStride + r;
      const b = a + 1;
      const c = (s + 1) * ringStride + r;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const frontCenter = positions.length / 3;
  positions.push(0, 0.43, -2.42);
  uvs.push(0.5, 0);
  colors.push(colWhiteHood.r, colWhiteHood.g, colWhiteHood.b);
  zones.push({ sinT: 0, hoodMix: 1.0, rumpMix: 0 });
  for (let r = 0; r < radialSegs; r++) indices.push(frontCenter, r + 1, r);

  const backCenter = positions.length / 3;
  const lastRingStart = (stations.length - 1) * ringStride;
  positions.push(0, 0.06, 1.94);
  uvs.push(0.5, 1);
  colors.push(colWhiteHood.r, colWhiteHood.g, colWhiteHood.b);
  zones.push({ sinT: 0, hoodMix: 0, rumpMix: 1.0 });
  for (let r = 0; r < radialSegs; r++) indices.push(backCenter, lastRingStart + r, lastRingStart + r + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.colorZones = zones;
  return geo;
}

/**
 * Smoothly sculpted anatomical Bald Eagle cranium with proud flat crown & fierce overhanging brow!
 */
function buildRaptorSkullGeometry() {
  const stations = [
    { z:  0.34, yc:  0.02, rx: 0.29, ryTop: 0.27, ryBot: 0.25 }, // thick snow-white nape junction
    { z:  0.10, yc:  0.05, rx: 0.36, ryTop: 0.31, ryBot: 0.28 }, // broad rear cranium
    { z: -0.15, yc:  0.06, rx: 0.35, ryTop: 0.29, ryBot: 0.26 }, // flat-topped noble eagle crown
    { z: -0.38, yc:  0.04, rx: 0.27, ryTop: 0.25, ryBot: 0.21 }, // deep orbital eye socket & brow shelf
    { z: -0.56, yc:  0.02, rx: 0.19, ryTop: 0.18, ryBot: 0.15 }  // broad cere / lore bridge
  ];
  const radialSegs = 24;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const v = s / (stations.length - 1);
    for (let r = 0; r <= radialSegs; r++) {
      const u = r / radialSegs;
      const th = u * Math.PI * 2;
      const ca = Math.cos(th);
      const sa = Math.sin(th);
      // Bold overhanging Bald Eagle supraorbital brow ridge shading the fierce golden eyes!
      const isBrowBand = sa > 0.20 && sa < 0.78;
      const browBoost = isBrowBand ? (s === 3 ? 0.095 : s === 2 ? 0.056 : 0) * Math.abs(ca) : 0;
      const browLift = isBrowBand && s === 3 ? 0.026 * Math.abs(ca) : 0;
      const x = ca * (st.rx + browBoost);
      const y = st.yc + (sa >= 0 ? sa * st.ryTop : sa * st.ryBot) + browLift;
      positions.push(x, y, st.z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let s = 0; s < stations.length - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * stride + r;
      const b = a + 1;
      const c = (s + 1) * stride + r;
      const d = c + 1;
      // Note stations move from +Z to -Z so (a, c, b) & (b, c, d) face outward!
      indices.push(a, c, b, b, c, d);
    }
  }

  const backC = positions.length / 3;
  positions.push(0, 0.02, 0.42);
  uvs.push(0.5, 0);
  for (let r = 0; r < radialSegs; r++) indices.push(backC, r, r + 1);

  const frontC = positions.length / 3;
  const lastRow = (stations.length - 1) * stride;
  positions.push(0, 0.02, -0.62);
  uvs.push(0.5, 1);
  for (let r = 0; r < radialSegs; r++) indices.push(frontC, lastRow + r + 1, lastRow + r);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth cambered Bald Eagle broad wing airfoil section spanning from root (x=0) to span (x=side*spanLen).
 */
function buildWingAirfoilGeometry(side, spanLen, rootChord, tipChord, rootThick, tipThick, sweepZ) {
  const spanSegs = 10;
  const chordPts = 16;
  const positions = [];
  const uvs = [];
  const colors = [];
  const wingZones = [];
  const indices = [];

  // Authentic deep espresso-chocolate Bald Eagle upper & lower wing plumage
  const colTop = new THREE.Color(0x281910);
  const colEdge = new THREE.Color(0x4a301f);
  const colUnder = new THREE.Color(0x322015);
  const colTmp = new THREE.Color();

  for (let s = 0; s <= spanSegs; s++) {
    const t = s / spanSegs;
    const x = side * t * spanLen;
    const chord = lerp(rootChord, tipChord, t);
    const thick = lerp(rootThick, tipThick, t);
    const zLead = t * sweepZ;
    const archY = Math.sin(t * Math.PI) * 0.05;

    for (let c = 0; c <= chordPts; c++) {
      const u = c / chordPts;
      const isTop = u <= 0.5;
      const p = isTop ? 1.0 - u * 2.0 : (u - 0.5) * 2.0;

      const camber = Math.sin(p * Math.PI) * chord * 0.095;
      const halfThick = thick * (1.16 * Math.sqrt(Math.max(0.0001, p)) * (1.0 - p) * (1.35 - 0.35 * p));
      const y = archY + camber + (isTop ? halfThick : -halfThick * 0.50);
      const z = zLead + p * chord;

      positions.push(x, y, z);
      uvs.push(t, u);

      if (isTop) {
        colTmp.copy(colTop).lerp(colEdge, (1.0 - p) * 0.42);
      } else {
        colTmp.copy(colUnder).lerp(colEdge, (1.0 - p) * 0.25);
      }
      colors.push(colTmp.r, colTmp.g, colTmp.b);
      wingZones.push({ isTop, edgeMix: isTop ? (1.0 - p) * 0.42 : (1.0 - p) * 0.25 });
    }
  }

  const stride = chordPts + 1;
  for (let s = 0; s < spanSegs; s++) {
    for (let c = 0; c < chordPts; c++) {
      const a = s * stride + c;
      const b = a + 1;
      const d = (s + 1) * stride + c;
      const e = d + 1;
      if (side > 0) {
        indices.push(a, d, b, b, d, e);
      } else {
        indices.push(a, b, d, b, e, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.wingZones = wingZones;
  return geo;
}

/**
 * Curved sculpted single feather geometry extending along +Z (length) with natural camber,
 * graceful lateral curvature, and central rachis arch.
 */
function buildCurvedFeatherGeometry(width, length, curveDown = 0.08, tipCurveUp = 0.06, isGlowTipOnly = false, curveSide = 0.0, broadTip = false) {
  const segsL = 8;
  const segsW = 4;
  const positions = [];
  const uvs = [];
  const indices = [];

  const startFrac = isGlowTipOnly ? 0.68 : 0.0;

  for (let i = 0; i <= segsL; i++) {
    const tLocal = i / segsL;
    const t = lerp(startFrac, 1.0, tLocal);
    // Broad paddle contour for eagle tail/secondaries; tapered fingered contour for outer primaries!
    const rawSin = Math.max(0, Math.sin(Math.pow(t, broadTip ? 0.50 : 0.55) * Math.PI * 0.96 + 0.04));
    const widthProfile = broadTip ? 0.58 + 0.42 * Math.pow(rawSin, 0.42) : 0.35 + 0.65 * rawSin;
    const halfW = Math.max(0.015, width * 0.5 * widthProfile);
    const z = t * length;
    const yArch = Math.sin(t * Math.PI) * -curveDown + Math.pow(t, 3.0) * tipCurveUp;
    const xSweep = curveSide * t * t * length;

    for (let j = 0; j <= segsW; j++) {
      const wFrac = j / segsW;
      const x = xSweep + (wFrac - 0.5) * 2.0 * halfW;
      const yQuill = (1.0 - Math.abs(wFrac - 0.5) * 2.0) * 0.024 * (1.0 - t * 0.55);
      positions.push(x, yArch + yQuill + (isGlowTipOnly ? 0.008 : 0), z);
      uvs.push(wFrac, 1.0 - t); // flipY=true maps v=1 at base (canvas y=0) to v=0 at tip (canvas y=h)!
    }
  }

  const stride = segsW + 1;
  for (let i = 0; i < segsL; i++) {
    for (let j = 0; j < segsW; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Compact, deep, powerfully arched & steeply hooked Bald Eagle upper mandible (points along -Z).
 */
function buildRaptorBeakGeometry() {
  const segs = 16;
  const radial = 12;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    // Authentic compact Bald Eagle bill: strong forward arch turning steeply downward into a meat-tearing hook!
    const z = -Math.sin(t * Math.PI * 0.5) * 0.76;
    const hookDrop = Math.pow(Math.max(0, (t - 0.24) / 0.76), 2.35) * 0.40;
    const yCenter = Math.sin(Math.min(1, t * 1.35) * Math.PI) * 0.042 - hookDrop;

    // Deep, thick, heavy eagle culmen stays tall past midpoint before tapering into the sharp vertical hook!
    const rx = (1.0 - Math.pow(t, 1.38)) * 0.172 + 0.006;
    const ryTop = (1.0 - Math.pow(t, 2.05)) * 0.242 + 0.007;
    const ryBot = (1.0 - Math.pow(t, 1.65)) * 0.105 + 0.005;

    for (let r = 0; r <= radial; r++) {
      const a = (r / radial) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ridgePinch = sa > 0.30 ? 1.0 - (sa - 0.30) * 0.28 : 1.0;
      const vx = ca * rx * ridgePinch;
      const vy = yCenter + (sa > 0 ? sa * ryTop : sa * ryBot);
      positions.push(vx, vy, z);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let r = 0; r < radial; r++) {
      const a = i * stride + r;
      const b = a + 1;
      const c = (i + 1) * stride + r;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Close sharp eagle hook tip cleanly pointing steeply downward
  const tipIdx = positions.length / 3;
  positions.push(0, -0.43, -0.75);
  const lastRow = segs * stride;
  for (let r = 0; r < radial; r++) {
    indices.push(tipIdx, lastRow + r + 1, lastRow + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tightly-fitted golden Bald Eagle lower mandible nesting cleanly inside the upper beak (zero gap!).
 */
function buildEagleLowerBeakGeometry() {
  const segs = 10;
  const radial = 10;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -t * 0.56;
    const yCenter = -0.048 - Math.pow(t, 1.9) * 0.045;
    const rx = (1.0 - Math.pow(t, 1.25)) * 0.135 + 0.006;
    const ryTop = (1.0 - Math.pow(t, 1.5)) * 0.075 + 0.004;
    const ryBot = (1.0 - Math.pow(t, 1.35)) * 0.095 + 0.005;

    for (let r = 0; r <= radial; r++) {
      const a = (r / radial) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      positions.push(ca * rx, yCenter + (sa > 0 ? sa * ryTop : sa * ryBot), z);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let r = 0; r < radial; r++) {
      const a = i * stride + r;
      const b = a + 1;
      const c = (i + 1) * stride + r;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const tipIdx = positions.length / 3;
  positions.push(0, -0.098, -0.58);
  const lastRow = segs * stride;
  for (let r = 0; r < radial; r++) {
    indices.push(tipIdx, lastRow + r + 1, lastRow + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================================
   REALISTIC ARTICULATED 3D BIRD FACTORY
   ============================================================================ */
function createRealisticBird(scene) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const { map: plumageMap, bumpMap: plumageBump } = createPlumageTextures();
  const flightFeatherTex = createFlightFeatherTexture('primary');
  const secondaryFeatherTex = createFlightFeatherTexture('secondary');
  const covertFeatherTex = createFlightFeatherTexture('covert');
  const whiteFeatherTex = createFlightFeatherTexture('white');
  const ocellusFeatherTex = createOcellusFeatherTexture();
  const irisTex = createIrisTexture();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.044,
    roughness: 0.56,
    metalness: 0.05,
    sheen: 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xc8a47c)
  });

  // Pure snow-white Bald Eagle head, neck hood & brow feathers
  const headPlumageMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.028,
    roughness: 0.48,
    metalness: 0.02,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xffffff)
  });

  const whiteHoodFeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: whiteFeatherTex,
    alphaTest: 0.35,
    roughness: 0.46,
    metalness: 0.03,
    sheen: 0.58,
    sheenColor: new THREE.Color(0xffffff),
    side: THREE.DoubleSide
  });

  const wingAirfoilMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.04,
    roughness: 0.54,
    metalness: 0.06,
    sheen: 0.46,
    sheenColor: new THREE.Color(0xc29970),
    side: THREE.DoubleSide
  });

  const covertFeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4ece2,
    map: covertFeatherTex,
    alphaTest: 0.35,
    roughness: 0.50,
    metalness: 0.06,
    sheen: 0.48,
    sheenColor: new THREE.Color(0xd1a87e),
    side: THREE.DoubleSide
  });

  const flightFeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2eae0,
    map: flightFeatherTex,
    alphaTest: 0.35,
    roughness: 0.48,
    metalness: 0.06,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xcba37a),
    side: THREE.DoubleSide
  });

  const secondaryFeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2eae0,
    map: secondaryFeatherTex,
    alphaTest: 0.35,
    roughness: 0.48,
    metalness: 0.06,
    sheen: 0.46,
    sheenColor: new THREE.Color(0xcba37a),
    side: THREE.DoubleSide
  });

  // Pure gleaming snow-white Bald Eagle fanned tail rectrices!
  const tailFeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: whiteFeatherTex,
    alphaTest: 0.35,
    roughness: 0.45,
    metalness: 0.03,
    sheen: 0.62,
    sheenColor: new THREE.Color(0xffffff),
    side: THREE.DoubleSide
  });

  // Iconic massive glossy bright-golden Bald Eagle hooked beak keratin!
  const beakHornMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7bd24,
    emissive: 0x3a2200,
    emissiveIntensity: 0.14,
    roughness: 0.22,
    metalness: 0.12,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16
  });

  // Rich golden fleshy cere, orbital eye ring & scaly eagle tarsi
  const cereGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf4b620,
    roughness: 0.36,
    metalness: 0.08
  });

  const nareDarkMat = new THREE.MeshStandardMaterial({
    color: 0x261608,
    roughness: 0.72,
    metalness: 0.04
  });

  const talonMat = new THREE.MeshPhysicalMaterial({
    color: 0x161414,
    roughness: 0.20,
    metalness: 0.28,
    clearcoat: 0.6
  });

  // Refined sunlit luminous feather-tip shimmer (soft & natural — never washes out the eagle!)
  const featherGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d8,
    map: flightFeatherTex,
    alphaTest: 0.35,
    emissive: 0xffd275,
    emissiveIntensity: 0.32,
    roughness: 0.26,
    metalness: 0.14,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide
  });

  // 1. Sculpted Organic Bald Eagle Torso + Seamless Snow-White Hooded Neck
  const torsoGeo = buildAvianTorsoGeometry();
  const torsoMesh = new THREE.Mesh(torsoGeo, bodyMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyGroup.add(torsoMesh);

  // Sculpted throat/breast hackle plumes blending the hooded neck seamlessly into the chest
  for (let h = -2; h <= 2; h++) {
    const throatPlume = new THREE.Mesh(buildCurvedFeatherGeometry(0.24, 0.56 - Math.abs(h) * 0.04, -0.02, 0.01, false, 0.0, true), whiteHoodFeatherMat);
    throatPlume.position.set(h * 0.14, 0.14 - Math.abs(h) * 0.04, -1.78 + Math.abs(h) * 0.06);
    throatPlume.rotation.set(-0.34, h * 0.18, h * 0.24);
    bodyGroup.add(throatPlume);
  }

  // Rich dark-chocolate shingled dorsal mantle feathers hugging the broad upper back & rump
  for (let row = 0; row < 3; row++) {
    for (let col = -2; col <= 2; col++) {
      const mp = new THREE.Mesh(buildCurvedFeatherGeometry(0.36, 0.78, 0.04, 0.01, false, 0.0, true), covertFeatherMat);
      mp.position.set(col * 0.22, 0.56 - row * 0.035 - (col * col) * 0.022, -0.66 + row * 0.56);
      mp.rotation.set(0.06 + row * 0.09, col * -0.06, col * -0.22);
      bodyGroup.add(mp);
    }
  }

  // 2. Anatomically Sculpted Pure Snow-White Bald Eagle Head, Fierce Overhanging Brow & Massive Golden Hooked Beak!
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.42, -2.28);
  bodyGroup.add(headPivot);

  const skull = new THREE.Mesh(buildRaptorSkullGeometry(), headPlumageMat);
  skull.castShadow = true;
  headPivot.add(skull);

  // Fierce bright golden-yellow Bald Eagle eyes with striated iris + animated blinking eyelids!
  const eyeOuterMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: irisTex,
    emissive: 0x8a5804,
    emissiveIntensity: 0.24,
    roughness: 0.05,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03
  });
  const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.04, clearcoat: 1.0 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyelids = [];

  [-1, 1].forEach((side) => {
    // Sculpted flush snow-white overhanging eagle brow ridge shading the fierce golden eye (zero gap!)
    const browMain = new THREE.Mesh(buildCurvedFeatherGeometry(0.14, 0.36, -0.01, 0.01, false, 0.0, true), whiteHoodFeatherMat);
    browMain.position.set(side * 0.24, 0.165, -0.43);
    browMain.rotation.set(0.04, side * 0.14, side * -0.46);
    headPivot.add(browMain);

    // Golden-yellow orbital eyelid rim framing the piercing golden eagle iris
    const lidRim = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.016, 6, 16), cereGoldMat);
    lidRim.position.set(side * 0.275, 0.092, -0.30);
    lidRim.rotation.y = side * (Math.PI * 0.42);
    headPivot.add(lidRim);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.086, 14, 12), eyeOuterMat);
    iris.position.set(side * 0.268, 0.092, -0.30);
    iris.rotation.y = side * Math.PI * 0.5;
    headPivot.add(iris);

    // Animated upper eyelid hemisphere for natural periodic blinking!
    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.093, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      headPlumageMat
    );
    eyelid.position.set(side * 0.270, 0.092, -0.30);
    eyelid.rotation.set(-0.85, side * 0.14, side * -0.12);
    headPivot.add(eyelid);
    eyelids.push({ mesh: eyelid, side });

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), pupilMat);
    pupil.position.set(side * 0.304, 0.092, -0.320);
    headPivot.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.019, 6, 6), glintMat);
    glint.position.set(side * 0.330, 0.115, -0.344);
    headPivot.add(glint);

    // Sleek snow-white nape plumes hugging the upper neck smoothly into the torso hood
    for (let h = 0; h < 2; h++) {
      const hackle = new THREE.Mesh(
        buildCurvedFeatherGeometry(0.18, 0.56 + h * 0.10, 0.05, 0.0, false, 0.0, true),
        whiteHoodFeatherMat
      );
      hackle.position.set(side * (0.08 + h * 0.08), 0.23 - h * 0.05, 0.12 + h * 0.08);
      hackle.rotation.set(0.20, side * (0.12 + h * 0.08), side * (-0.18 * h));
      headPivot.add(hackle);
    }

    // Recessed dark slanted nostril nare sculpted flush on each side of the golden cere
    const nare = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), nareDarkMat);
    nare.scale.set(0.50, 1.35, 1.75);
    nare.position.set(side * 0.158, 0.11, -0.62);
    nare.rotation.z = side * 0.28;
    headPivot.add(nare);
  });

  // Broad golden fleshy cere + compact heavy deeply-hooked golden Bald Eagle beak!
  const cere = new THREE.Mesh(new THREE.SphereGeometry(0.192, 14, 12), cereGoldMat);
  cere.scale.set(0.95, 1.02, 0.90);
  cere.position.set(0, 0.055, -0.54);
  headPivot.add(cere);

  const upperBeak = new THREE.Mesh(buildRaptorBeakGeometry(), beakHornMat);
  upperBeak.position.set(0, 0.055, -0.54);
  upperBeak.castShadow = true;
  headPivot.add(upperBeak);

  // Tightly-fitted golden lower mandible nested cleanly inside the hooked upper eagle beak (zero V-gap!)
  const lowerBeak = new THREE.Mesh(buildEagleLowerBeakGeometry(), beakHornMat);
  lowerBeak.position.set(0, 0.045, -0.52);
  headPivot.add(lowerBeak);

  // 3. Feathered Dark-Brown Eagle "Trousers", Bright Golden Scaly Feet & 4 Curved Black Talons!
  const feetGroup = new THREE.Group();
  feetGroup.position.set(0, -0.36, 0.70);
  bodyGroup.add(feetGroup);

  [-1, 1].forEach((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.26, 0, 0);

    // Full feathered dark-brown eagle tibiotarsus ("trousers")
    const thigh = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.52, 10), bodyMat);
    thigh.rotation.x = Math.PI * 0.38;
    leg.add(thigh);

    // Bright golden scaly eagle tarsus
    const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.44, 8), cereGoldMat);
    tarsus.rotation.x = Math.PI * 0.46;
    tarsus.position.set(0, -0.07, 0.34);
    leg.add(tarsus);

    // 3 powerful golden forward toes + 1 rear hallux toe, each tipped with a sharp curved black eagle talon!
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.22, 6), cereGoldMat);
      toe.position.set(t * 0.056, -0.10, 0.52);
      toe.rotation.set(Math.PI * 0.48, t * 0.22, 0);
      leg.add(toe);

      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.24, 6), talonMat);
      claw.position.set(t * 0.068, -0.17, 0.62);
      claw.rotation.x = Math.PI * 0.76;
      leg.add(claw);
    }
    const halluxClaw = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.24, 6), talonMat);
    halluxClaw.position.set(0, -0.17, 0.42);
    halluxClaw.rotation.x = -Math.PI * 0.74;
    leg.add(halluxClaw);

    feetGroup.add(leg);
  });

  // 4. Iconic Pure Snow-White Broad Wedge-Shaped 13-Feather Eagle Tail + Snow-White Tail Coverts!
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.06, 1.58);
  bodyGroup.add(tailPivot);

  const tailFeathers = [];
  const tailCount = 13;
  for (let i = 0; i < tailCount; i++) {
    const norm = (i / (tailCount - 1)) * 2 - 1;
    const absN = Math.abs(norm);
    // Authentic rounded wedge-shaped Bald Eagle tail contour (broad central feathers tapering gently!)
    const fLen = 2.52 - absN * absN * 0.54;
    const fWidth = 0.44 - absN * 0.05;
    const fPivot = new THREE.Group();
    fPivot.position.set(norm * 0.16, -absN * 0.024, 0);

    const mesh = new THREE.Mesh(buildCurvedFeatherGeometry(fWidth, fLen, 0.05, 0.03, false, 0.0, true), tailFeatherMat);
    mesh.castShadow = true;
    fPivot.add(mesh);

    const glowTip = new THREE.Mesh(buildCurvedFeatherGeometry(fWidth * 0.96, fLen, 0.05, 0.03, true, 0.0, true), featherGlowMat);
    fPivot.add(glowTip);

    tailPivot.add(fPivot);
    tailFeathers.push({ pivot: fPivot, norm });
  }

  // Lush shingled snow-white upper & lower tail coverts framing the tail root crisply!
  for (let c = -3; c <= 3; c++) {
    const uCov = new THREE.Mesh(buildCurvedFeatherGeometry(0.34, 1.02 - Math.abs(c) * 0.08, 0.04, 0.01, false, 0.0, true), whiteHoodFeatherMat);
    uCov.position.set(c * 0.10, 0.08 - Math.abs(c) * 0.012, -0.16);
    uCov.rotation.y = c * 0.12;
    tailPivot.add(uCov);
  }
  for (let c = -2; c <= 2; c++) {
    const lCov = new THREE.Mesh(buildCurvedFeatherGeometry(0.32, 0.90 - Math.abs(c) * 0.08, -0.03, 0.0, false, 0.0, true), whiteHoodFeatherMat);
    lCov.position.set(c * 0.11, -0.06 + Math.abs(c) * 0.01, -0.14);
    lCov.rotation.y = c * 0.12;
    tailPivot.add(lCov);
  }

  // 5. Commanding Broad Plank-Like Soaring Eagle Wings (Scapulars -> Coverts -> Underwing Coverts -> Broad Secondaries -> 9 Splayed Fingered Primaries!)
  const wingFoils = [];
  function buildRealisticWing(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.60, 0.18, -0.50);

    // INNER WING (Broad muscular Humerus / Scapulars): length 1.82, broad eagle chord 1.62 -> 1.44
    const innerSpan = 1.82;
    const innerFoilGeo = buildWingAirfoilGeometry(side, innerSpan, 1.62, 1.44, 0.28, 0.20, 0.14);
    wingFoils.push(innerFoilGeo);
    const innerFoil = new THREE.Mesh(
      innerFoilGeo,
      wingAirfoilMat
    );
    innerFoil.castShadow = true;
    innerFoil.receiveShadow = true;
    shoulder.add(innerFoil);

    // Lush underwing lining coverts so banking & overhead swoops look richly feathered from below!
    for (let u = 0; u < 6; u++) {
      const uf = u / 5;
      const uCov = new THREE.Mesh(buildCurvedFeatherGeometry(0.46, 0.96 - uf * 0.08, -0.04, -0.01), covertFeatherMat);
      uCov.position.set(side * (0.12 + uf * (innerSpan - 0.16)), -0.06, 0.36 + uf * 0.14);
      uCov.rotation.set(-0.06, side * (-0.05 - uf * 0.05), 0);
      shoulder.add(uCov);
    }

    // Dense dark-chocolate shingled scapular & greater upper covert rows across the broad inner wing
    for (let s = 0; s < 7; s++) {
      const frac = s / 6;
      const archLift = Math.sin(frac * Math.PI) * 0.05;
      const covUpper = new THREE.Mesh(buildCurvedFeatherGeometry(0.46, 0.98 - frac * 0.06, 0.05, 0.01), covertFeatherMat);
      covUpper.position.set(side * (0.08 + frac * (innerSpan - 0.12)), lerp(0.30, 0.23, frac) + archLift, 0.24 + frac * 0.14);
      covUpper.rotation.set(0.06, side * (-0.04 - frac * 0.05), side * -0.04);
      shoulder.add(covUpper);

      const covGreater = new THREE.Mesh(buildCurvedFeatherGeometry(0.46, 1.20 - frac * 0.06, 0.05, 0.01), covertFeatherMat);
      covGreater.position.set(side * (0.14 + frac * (innerSpan - 0.10)), lerp(0.28, 0.22, frac) + archLift, 0.58 + frac * 0.14);
      covGreater.rotation.set(0.16, side * (-0.05 - frac * 0.05), side * -0.02);
      shoulder.add(covGreater);
    }

    // 8 Broad Overlapping Inner Secondary Remiges creating a smooth, lush plank-like eagle wing trailing edge!
    for (let s = 0; s < 8; s++) {
      const frac = (s + 0.2) / 8;
      const secLen = 1.54 - frac * 0.08;
      const sec = new THREE.Mesh(buildCurvedFeatherGeometry(0.50, secLen, 0.07, 0.02, false, 0.0, true), secondaryFeatherMat);
      sec.position.set(side * (0.14 + frac * (innerSpan - 0.12)), 0.0, 0.84 + frac * 0.12);
      sec.rotation.y = side * (-0.04 - frac * 0.05);
      sec.castShadow = true;
      shoulder.add(sec);
    }

    // ELBOW / FOREARM PIVOT (Broad Ulna/Radius): length 1.72, chord 1.42 -> 1.12
    const elbow = new THREE.Group();
    elbow.position.set(side * innerSpan, 0.02, 0.14);
    shoulder.add(elbow);

    const midSpan = 1.72;
    const midFoilGeo = buildWingAirfoilGeometry(side, midSpan, 1.42, 1.12, 0.20, 0.13, 0.16);
    wingFoils.push(midFoilGeo);
    const midFoil = new THREE.Mesh(
      midFoilGeo,
      wingAirfoilMat
    );
    midFoil.castShadow = true;
    midFoil.receiveShadow = true;
    elbow.add(midFoil);

    // Underwing forearm coverts
    for (let u = 0; u < 5; u++) {
      const uf = u / 4;
      const uCov = new THREE.Mesh(buildCurvedFeatherGeometry(0.42, 0.88 - uf * 0.14, -0.03, -0.01), covertFeatherMat);
      uCov.position.set(side * (0.10 + uf * (midSpan - 0.16)), -0.045, 0.34 + uf * 0.12);
      uCov.rotation.set(-0.05, side * (-0.08 - uf * 0.07), 0);
      elbow.add(uCov);
    }

    // Shingled dorsal forearm coverts
    for (let s = 0; s < 7; s++) {
      const frac = s / 6;
      const archLift = Math.sin(frac * Math.PI) * 0.05;
      const cov = new THREE.Mesh(buildCurvedFeatherGeometry(0.42, 0.98 - frac * 0.14, 0.05, 0.01), covertFeatherMat);
      cov.position.set(side * (0.08 + frac * (midSpan - 0.14)), lerp(0.24, 0.16, frac) + archLift, 0.34 + frac * 0.14);
      cov.rotation.set(0.14, side * (-0.08 - frac * 0.07), 0);
      elbow.add(cov);
    }

    // 7 Broad Outer Secondary Remiges along the forearm
    for (let s = 0; s < 7; s++) {
      const frac = s / 6;
      const secLen = 1.44 - frac * 0.18;
      const sec = new THREE.Mesh(buildCurvedFeatherGeometry(0.47, secLen, 0.06, 0.03, false, 0.0, true), secondaryFeatherMat);
      sec.position.set(side * (0.12 + frac * (midSpan - 0.16)), -0.01, 0.78 + frac * 0.10);
      sec.rotation.y = side * (-0.09 - frac * 0.09);
      sec.castShadow = true;
      elbow.add(sec);
    }

    // WRIST / HAND PIVOT (Manus) + Alula + 9 Prominently Splayed Upturned Slotted Eagle Primary "Fingers"!
    const wrist = new THREE.Group();
    wrist.position.set(side * midSpan, 0.01, 0.16);
    elbow.add(wrist);

    const handSpan = 1.06;
    const handFoilGeo = buildWingAirfoilGeometry(side, handSpan, 1.10, 0.48, 0.13, 0.06, 0.22);
    wingFoils.push(handFoilGeo);
    const handFoil = new THREE.Mesh(
      handFoilGeo,
      wingAirfoilMat
    );
    handFoil.castShadow = true;
    wrist.add(handFoil);

    // Primary covert feathers overlapping the root of the primary quills cleanly above the hand airfoil
    for (let c = 0; c < 5; c++) {
      const cf = c / 4;
      const pCov = new THREE.Mesh(buildCurvedFeatherGeometry(0.34, 0.84 - cf * 0.14, 0.03, 0.03), covertFeatherMat);
      pCov.position.set(side * (0.14 + cf * 0.76), lerp(0.16, 0.08, cf) + Math.sin(cf * Math.PI) * 0.038, 0.28 + cf * 0.14);
      pCov.rotation.set(0.10, side * lerp(0.50, 1.06, cf), 0);
      wrist.add(pCov);
    }

    // Alula (thumb feather cluster on leading edge of wrist)
    const alulaPivot = new THREE.Group();
    alulaPivot.position.set(side * 0.14, 0.06, 0.02);
    const alulaMesh = new THREE.Mesh(buildCurvedFeatherGeometry(0.20, 0.70, 0.02, 0.05), covertFeatherMat);
    alulaMesh.rotation.y = side * 1.12;
    alulaPivot.add(alulaMesh);
    wrist.add(alulaPivot);

    // 9 Distinct Prominently Splayed & Upturned Emarginated Eagle Primary "Finger" Feathers!
    const primaries = [];
    const pCount = 9;
    for (let p = 0; p < pCount; p++) {
      const frac = p / (pCount - 1); // 0 = outermost leading primary, 1 = innermost primary
      const pLen = (2.64 - Math.abs(frac - 0.24) * 0.92) * (1.0 - frac * 0.16);
      const pWidth = 0.35 - (1.0 - frac) * 0.07;

      const pGroup = new THREE.Group();
      pGroup.position.set(
        side * lerp(handSpan * 0.96, 0.16, frac),
        0.02 - frac * 0.024,
        lerp(0.20, 0.72, frac)
      );

      // Strong upward curl on the outer slotted eagle "fingers" under soaring lift!
      const tipCurlUp = lerp(0.32, 0.10, frac);
      const fMesh = new THREE.Mesh(
        buildCurvedFeatherGeometry(pWidth, pLen, 0.04, tipCurlUp, false, side * -0.045 * (1 - frac)),
        flightFeatherMat
      );
      fMesh.castShadow = true;
      pGroup.add(fMesh);

      const tipGlowMesh = new THREE.Mesh(
        buildCurvedFeatherGeometry(pWidth * 1.01, pLen, 0.04, tipCurlUp, true, side * -0.045 * (1 - frac)),
        featherGlowMat
      );
      pGroup.add(tipGlowMesh);

      const baseFanY = side * lerp(1.52, 0.28, frac);
      pGroup.rotation.y = baseFanY;
      wrist.add(pGroup);
      primaries.push({ group: pGroup, baseFanY, frac });
    }

    const tipAnchor = new THREE.Object3D();
    tipAnchor.position.set(side * (handSpan + 2.35), 0.26, 0.46);
    wrist.add(tipAnchor);

    bodyGroup.add(shoulder);
    return { shoulder, elbow, wrist, alulaPivot, primaries, tipAnchor };
  }

  const rightWing = buildRealisticWing(1);
  const leftWing = buildRealisticWing(-1);

  /* ==========================================================================
     6. PROGRESSIVE 8-STAGE VISUAL EVOLUTION ANATOMY (ORGANIC, REGAL & FEATHERED!)
     ========================================================================== */
  const evoAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe49c,
    map: covertFeatherTex,
    alphaTest: 0.32,
    emissive: 0xffc660,
    emissiveIntensity: 0.65,
    roughness: 0.28,
    metalness: 0.26,
    sheen: 0.7,
    side: THREE.DoubleSide
  });

  const evoRibbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8f5ff,
    map: flightFeatherTex,
    alphaTest: 0.3,
    emissive: 0x70d8f5,
    emissiveIntensity: 0.52,
    roughness: 0.3,
    metalness: 0.18,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide
  });

  const evoOcellusMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff4d4,
    map: ocellusFeatherTex,
    alphaTest: 0.35,
    emissive: 0xffc660,
    emissiveIntensity: 0.55,
    roughness: 0.24,
    metalness: 0.32,
    side: THREE.DoubleSide
  });

  const evoSpiritWingMat = new THREE.MeshBasicMaterial({
    color: 0xfff4cf,
    map: flightFeatherTex,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // A) Stage 1+: Sleek Regal Swept Crown Hackle Plumes behind the Eagle Brow
  const evoCrestGroup = new THREE.Group();
  evoCrestGroup.visible = false;
  const evoCrestPlumes = [];
  [-1, 1].forEach((side) => {
    const outerPlume = new THREE.Mesh(buildCurvedFeatherGeometry(0.14, 0.96, -0.10, 0.14), evoAccentMat);
    outerPlume.position.set(side * 0.14, 0.25, 0.04);
    outerPlume.rotation.set(0.18, side * 0.20, side * -0.16);
    evoCrestGroup.add(outerPlume);
    evoCrestPlumes.push({ mesh: outerPlume, side, baseX: 0.18 });

    const innerPlume = new THREE.Mesh(buildCurvedFeatherGeometry(0.10, 0.68, -0.06, 0.10), evoRibbonMat);
    innerPlume.position.set(side * 0.07, 0.28, 0.08);
    innerPlume.rotation.set(0.26, side * 0.09, side * -0.07);
    evoCrestGroup.add(innerPlume);
    evoCrestPlumes.push({ mesh: innerPlume, side, baseX: 0.26 });
  });
  headPivot.add(evoCrestGroup);

  // B) Stage 2+: Shingled Luminous Ornamental Shoulder Mantle Plumes on Both Wings
  const evoShoulderGroups = [];
  [
    { wing: rightWing, side: 1 },
    { wing: leftWing, side: -1 }
  ].forEach(({ wing, side }) => {
    const sg = new THREE.Group();
    sg.visible = false;
    for (let k = 0; k < 4; k++) {
      const kf = k / 3;
      const f = new THREE.Mesh(buildCurvedFeatherGeometry(0.36, 1.24 - k * 0.1, 0.04, 0.12), evoAccentMat);
      f.position.set(side * (0.30 + k * 0.40), lerp(0.32, 0.26, kf), 0.30 + k * 0.10);
      f.rotation.set(0.08, side * (0.32 + k * 0.14), side * 0.04);
      sg.add(f);
    }
    wing.shoulder.add(sg);
    evoShoulderGroups.push(sg);
  });

  // C) Stage 2+ (Twin) & Stage 4+ (Triple): Articulated Flowing Eagle Tail Plumes with Iridescent Tips!
  const evoTailStreamers = [];
  [
    { side: -1, offset: -0.36, len: 1.62, isCenter: false },
    { side: 1,  offset: 0.36,  len: 1.62, isCenter: false },
    { side: 0,  offset: 0,     len: 1.94, isCenter: true }
  ].forEach((spec) => {
    const seg1 = new THREE.Group();
    seg1.position.set(spec.offset, 0.02, 0.78);
    seg1.visible = false;

    const m1 = new THREE.Mesh(buildCurvedFeatherGeometry(0.18, spec.len, 0.03, 0.02), evoRibbonMat);
    seg1.add(m1);

    const seg2 = new THREE.Group();
    seg2.position.set(0, 0, spec.len * 0.90);
    const m2 = new THREE.Mesh(buildCurvedFeatherGeometry(0.16, spec.len * 0.94, 0.03, 0.04), evoRibbonMat);
    seg2.add(m2);

    const seg3 = new THREE.Group();
    seg3.position.set(0, 0, spec.len * 0.86);
    const ocellusMesh = new THREE.Mesh(buildCurvedFeatherGeometry(0.54, 1.08, 0.04, 0.08), evoOcellusMat);
    seg3.add(ocellusMesh);

    seg2.add(seg3);
    seg1.add(seg2);
    tailPivot.add(seg1);
    evoTailStreamers.push({ ...spec, seg1, seg2, seg3 });
  });

  // D) Stage 6 (Celestial Seraph Eagle): Ethereal Feathered Spirit-Wings trailing softly behind physical wings!
  const evoSpiritWings = [];
  [-1, 1].forEach((side) => {
    const swGroup = new THREE.Group();
    swGroup.position.set(side * 0.78, 0.26, 0.14);
    swGroup.visible = false;
    for (let f = 0; f < 7; f++) {
      const frac = f / 6;
      const fLen = 3.8 - frac * 1.15;
      const plume = new THREE.Mesh(buildCurvedFeatherGeometry(0.52, fLen, 0.08, 0.30), evoSpiritWingMat);
      plume.position.set(side * (0.38 + (1 - frac) * 1.65), 0.14 * (1 - frac), 0.18 + frac * 0.48);
      plume.rotation.y = side * lerp(1.38, 0.42, frac);
      swGroup.add(plume);
    }
    bodyGroup.add(swGroup);
    evoSpiritWings.push({ group: swGroup, side });
  });

  // Visual Evolution Stage Palettes (Stage 0 = Realm I -> Stage 6 = Realm VII)
  // Every stage preserves the unmistakable Bald Eagle identity: pure snow-white hooded head & tail,
  // massive bright-golden hooked beak, and broad dark-chocolate eagle wings with realm sheen!
  const EVO_PRESETS = [
    // Stage 0: Wild Bald Eagle (Sunlit Sanctuary) — authentic snow-white head & tail, dark espresso wings, golden beak
    {
      bodyTint: 0xffffff, bodyEmissive: 0x000000, bodyEmissiveInt: 0,
      headColor: 0xffffff, tailTint: 0xffffff,
      wingTint: 0xffffff, covertTint: 0xf6eee4, featherTint: 0xf4ece2,
      beakColor: 0xf7bd24, eyeColor: 0xf8ce28,
      accentColor: 0xffe49c, accentEmissive: 0xffc660, ribbonColor: 0xfff5d8, haloColor: 0xffe59e
    },
    // Stage 1: Prism-Crested Eagle (Prism Dreamscape) — authentic Bald Eagle with subtle iridescent aurora luster
    {
      bodyTint: 0xf4ecff, bodyEmissive: 0x160a2e, bodyEmissiveInt: 0.14,
      headColor: 0xffffff, tailTint: 0xffffff,
      wingTint: 0xeee4ff, covertTint: 0xf0e4ff, featherTint: 0xede6ff,
      beakColor: 0xf9c62e, eyeColor: 0xffd638,
      accentColor: 0xffb8f4, accentEmissive: 0xd442ff, ribbonColor: 0x8efcf5, haloColor: 0xff9ef6
    },
    // Stage 2: Storm-Sovereign Eagle (Ashen Bastion) — Bald Eagle with silver-frost wing sheen
    {
      bodyTint: 0xe6edf5, bodyEmissive: 0x0f1924, bodyEmissiveInt: 0.16,
      headColor: 0xffffff, tailTint: 0xf7fbff,
      wingTint: 0xe2eaf2, covertTint: 0xe4ecf4, featherTint: 0xe4ecf4,
      beakColor: 0xf7c436, eyeColor: 0xffd84a,
      accentColor: 0xdcf4ff, accentEmissive: 0x6ec4f0, ribbonColor: 0xcceeff, haloColor: 0xbbe6ff
    },
    // Stage 3: Starlight Eagle (Saturnine Drift) — Bald Eagle with deep sapphire starlight rim sheen
    {
      bodyTint: 0xdbe6ff, bodyEmissive: 0x0d1c42, bodyEmissiveInt: 0.22,
      headColor: 0xffffff, tailTint: 0xf8fbff,
      wingTint: 0xd4e2ff, covertTint: 0xd8e4ff, featherTint: 0xd8e4ff,
      beakColor: 0xffcb3d, eyeColor: 0xffe066,
      accentColor: 0x88f8ff, accentEmissive: 0x38d8ff, ribbonColor: 0xb098ff, haloColor: 0x84f5ff
    },
    // Stage 4: Solar-Gilded Eagle (Crimson Caldera) — Bald Eagle with warm burnished copper-gold mantle glow
    {
      bodyTint: 0xffead6, bodyEmissive: 0x421204, bodyEmissiveInt: 0.28,
      headColor: 0xfffaf0, tailTint: 0xfff8e8,
      wingTint: 0xffe0c4, covertTint: 0xffd4ae, featherTint: 0xffe2c6,
      beakColor: 0xffd23d, eyeColor: 0xfff08a,
      accentColor: 0xffdc70, accentEmissive: 0xff6e1a, ribbonColor: 0xffb05c, haloColor: 0xffc854
    },
    // Stage 5: Sea-Sovereign Eagle (Abyssal Deep) — Bald Eagle with subtle deep-ocean emerald luster
    {
      bodyTint: 0xdcf7f2, bodyEmissive: 0x072b42, bodyEmissiveInt: 0.24,
      headColor: 0xffffff, tailTint: 0xf7fffe,
      wingTint: 0xd4f2ec, covertTint: 0xd8f0ec, featherTint: 0xdcf2ee,
      beakColor: 0xffcd38, eyeColor: 0xffe252,
      accentColor: 0xffe594, accentEmissive: 0x22e8d8, ribbonColor: 0x7ef8ff, haloColor: 0x8cfcf0
    },
    // Stage 6: Celestial White Eagle (Astral Infinite) — radiant golden-mantled eagle apotheosis!
    {
      bodyTint: 0xfff6e0, bodyEmissive: 0x3b2a10, bodyEmissiveInt: 0.26,
      headColor: 0xffffff, tailTint: 0xffffff,
      wingTint: 0xfff2d2, covertTint: 0xffe8ba, featherTint: 0xfff0cf,
      beakColor: 0xffd84a, eyeColor: 0xfff29c,
      accentColor: 0xfff5c8, accentEmissive: 0xffda75, ribbonColor: 0xe6fcff, haloColor: 0xfff4c2
    }
  ];

  const wardrobe = G.buildWardrobeRig ? G.buildWardrobeRig(THREE, headPivot, bodyGroup) : null;
  let currentEvolutionStage = 0;
  let activeSkin = null;
  let activeTrailColor = new THREE.Color(0xfff1d2);
  let blinkTimer = 2.6;
  let blinkProgress = 0;

  function recolorTorsoGeometry(pal) {
    const zones = torsoGeo.userData.colorZones;
    const colAttr = torsoGeo.attributes.color;
    if (!zones || !colAttr) return;
    const cBack = new THREE.Color(pal.back);
    const cSh = new THREE.Color(pal.shoulder);
    const cCh = new THREE.Color(pal.chest);
    const cHood = new THREE.Color(pal.hood);
    const cRump = new THREE.Color(pal.rump !== undefined ? pal.rump : pal.hood);
    const tmp = new THREE.Color();
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (z.sinT > 0.05) {
        tmp.copy(cSh).lerp(cBack, smoothstep(0.05, 0.72, z.sinT));
      } else {
        tmp.copy(cCh).lerp(cSh, smoothstep(-0.55, 0.12, z.sinT) * 0.45);
      }
      if (z.hoodMix > 0.001) tmp.lerp(cHood, z.hoodMix);
      if (z.rumpMix > 0.001) tmp.lerp(cRump, z.rumpMix);
      colAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    colAttr.needsUpdate = true;
  }

  function recolorWingFoils(pal) {
    const cTop = new THREE.Color(pal.wingTop);
    const cEdge = new THREE.Color(pal.wingEdge);
    const cUnder = new THREE.Color(pal.wingUnder);
    const tmp = new THREE.Color();
    for (let f = 0; f < wingFoils.length; f++) {
      const geo = wingFoils[f];
      const wz = geo.userData.wingZones;
      const colAttr = geo.attributes.color;
      if (!wz || !colAttr) continue;
      for (let i = 0; i < wz.length; i++) {
        const z = wz[i];
        tmp.copy(z.isTop ? cTop : cUnder).lerp(cEdge, z.edgeMix);
        colAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
      }
      colAttr.needsUpdate = true;
    }
  }

  function applySkin(skinDef) {
    if (!skinDef || !skinDef.palette) return;
    activeSkin = skinDef;
    const pal = skinDef.palette;

    recolorTorsoGeometry(pal);
    recolorWingFoils(pal);

    // Note: Flight/covert/secondary feather textures are dark brown by default for Bald Eagle;
    // when a brightly colored bird (Macaw, Snowy Owl, Blue Jay, Solar Phoenix, Celestial, Albatross) is equipped,
    // swap to the clean white feather base texture so vibrant species colors render authentically without muddying!
    const isDarkEagleFeather = skinDef.id === 'bald-eagle' || skinDef.id === 'golden-eagle';
    const baseCovTex = isDarkEagleFeather ? covertFeatherTex : whiteFeatherTex;
    const baseSecTex = isDarkEagleFeather ? secondaryFeatherTex : whiteFeatherTex;
    const basePriTex = isDarkEagleFeather ? flightFeatherTex : whiteFeatherTex;

    covertFeatherMat.map = baseCovTex;
    covertFeatherMat.needsUpdate = true;
    secondaryFeatherMat.map = baseSecTex;
    secondaryFeatherMat.needsUpdate = true;
    flightFeatherMat.map = basePriTex;
    flightFeatherMat.needsUpdate = true;

    bodyMat.color.setHex(0xffffff);
    bodyMat.emissive.setHex(pal.emissive || 0x000000);
    bodyMat.emissiveIntensity = pal.emissiveInt || 0;
    bodyMat.metalness = pal.metallic || 0.06;
    if (bodyMat.sheenColor) bodyMat.sheenColor.setHex(pal.sheen || 0xc8a47c);

    headPlumageMat.color.setHex(pal.headTint || 0xffffff);
    headPlumageMat.emissive.setHex(pal.emissive || 0x000000);
    headPlumageMat.emissiveIntensity = (pal.emissiveInt || 0) * 0.45;
    whiteHoodFeatherMat.color.setHex(pal.headTint || 0xffffff);

    wingAirfoilMat.color.setHex(0xffffff);
    wingAirfoilMat.emissive.setHex(pal.emissive || 0x000000);
    wingAirfoilMat.emissiveIntensity = (pal.emissiveInt || 0) * 0.72;
    wingAirfoilMat.metalness = pal.metallic || 0.06;

    covertFeatherMat.color.setHex(pal.covertTint || 0xf6eee4);
    covertFeatherMat.emissive.setHex(pal.emissive || 0x000000);
    covertFeatherMat.emissiveIntensity = (pal.emissiveInt || 0) * 0.55;

    flightFeatherMat.color.setHex(pal.primaryTint || 0xf4ece2);
    flightFeatherMat.emissive.setHex(pal.emissive || 0x000000);
    flightFeatherMat.emissiveIntensity = (pal.emissiveInt || 0) * 0.45;

    secondaryFeatherMat.color.setHex(pal.primaryTint || 0xf4ece2);
    secondaryFeatherMat.emissive.setHex(pal.emissive || 0x000000);
    secondaryFeatherMat.emissiveIntensity = (pal.emissiveInt || 0) * 0.45;

    tailFeatherMat.color.setHex(pal.tailTint || 0xffffff);
    tailFeatherMat.emissive.setHex(pal.emissive || 0x000000);
    tailFeatherMat.emissiveIntensity = (pal.emissiveInt || 0) * 0.45;

    beakHornMat.color.setHex(pal.beak || 0xf7bd24);
    cereGoldMat.color.setHex(pal.cere || pal.beak || 0xf4b620);

    eyeOuterMat.color.setHex(pal.eye || 0xf8ce28);
    eyeOuterMat.emissive.setHex(pal.eye || 0x8a5804);
    eyeOuterMat.emissiveIntensity = 0.28;

    activeTrailColor.setHex(pal.trail || 0xfff1d2);

    if (wardrobe) {
      wardrobe.applySpeciesCrest(
        pal.crestStyle || 'none',
        pal.headTint || pal.hood || 0xffffff,
        pal.emissive || 0x000000,
        (pal.emissiveInt || 0) * 0.8
      );
    }
  }

  function applyClothing(loadout) {
    if (wardrobe) wardrobe.applyClothing(loadout);
  }

  function getTrailColor() {
    return activeTrailColor;
  }

  function setEvolutionStage(stageIdx) {
    const s = clamp(Math.floor(stageIdx), 0, EVO_PRESETS.length - 1);
    currentEvolutionStage = s;
    const p = EVO_PRESETS[s];

    // If a custom bird skin is equipped, keep its faithful species plumage colors and apply subtle evolution aura accents only!
    if (!activeSkin || activeSkin.id === 'bald-eagle') {
      bodyMat.color.setHex(p.bodyTint);
      bodyMat.emissive.setHex(p.bodyEmissive);
      bodyMat.emissiveIntensity = p.bodyEmissiveInt;
      bodyMat.metalness = 0.05 + s * 0.025;

      headPlumageMat.color.setHex(p.headColor);
      whiteHoodFeatherMat.color.setHex(p.headColor);
      wingAirfoilMat.color.setHex(p.wingTint);
      wingAirfoilMat.emissive.setHex(p.bodyEmissive);
      wingAirfoilMat.emissiveIntensity = p.bodyEmissiveInt * 0.72;
      covertFeatherMat.color.setHex(p.covertTint || p.wingTint);
      covertFeatherMat.emissive.setHex(p.bodyEmissive);
      covertFeatherMat.emissiveIntensity = p.bodyEmissiveInt * 0.60;
      flightFeatherMat.color.setHex(p.featherTint);
      flightFeatherMat.emissive.setHex(p.bodyEmissive);
      flightFeatherMat.emissiveIntensity = p.bodyEmissiveInt * 0.45;
      secondaryFeatherMat.color.setHex(p.featherTint);
      secondaryFeatherMat.emissive.setHex(p.bodyEmissive);
      secondaryFeatherMat.emissiveIntensity = p.bodyEmissiveInt * 0.45;
      tailFeatherMat.color.setHex(p.tailTint);
      beakHornMat.color.setHex(p.beakColor);
      beakHornMat.metalness = 0.12 + s * 0.04;
      eyeOuterMat.color.setHex(p.eyeColor);
      eyeOuterMat.emissive.setHex(p.eyeColor);
      eyeOuterMat.emissiveIntensity = s >= 2 ? 0.34 + s * 0.08 : 0.22;
    }

    evoAccentMat.color.setHex(p.accentColor);
    evoAccentMat.emissive.setHex(p.accentEmissive);
    evoAccentMat.emissiveIntensity = 0.55 + s * 0.14;

    evoRibbonMat.color.setHex(p.ribbonColor);
    evoRibbonMat.emissive.setHex(p.ribbonColor);
    evoRibbonMat.emissiveIntensity = 0.42 + s * 0.12;

    evoOcellusMat.color.setHex(p.accentColor);
    evoOcellusMat.emissive.setHex(p.accentEmissive);
    evoOcellusMat.emissiveIntensity = 0.45 + s * 0.12;

    evoSpiritWingMat.color.setHex(p.haloColor);

    evoCrestGroup.visible = s >= 2 && (!activeSkin || activeSkin.id === 'bald-eagle');
    evoCrestGroup.scale.setScalar(s >= 4 ? 1.14 : 1.0);

    evoShoulderGroups.forEach((sg) => {
      sg.visible = s >= 3;
      sg.scale.setScalar(s >= 5 ? 1.12 : 1.0);
    });

    evoTailStreamers.forEach((ts) => {
      ts.seg1.visible = ts.isCenter ? s >= 5 : s >= 3;
      const lenScale = s >= 5 ? 1.15 : 1.0;
      ts.seg1.scale.set(1, 1, lenScale);
    });

    evoSpiritWings.forEach(({ group }) => {
      group.visible = s >= 6;
    });
  }

  // Soft Radial Luminous Aura Sprite texture (also reused by target spheres!)
  const auraCanvas = document.createElement('canvas');
  auraCanvas.width = 128;
  auraCanvas.height = 128;
  const actx = auraCanvas.getContext('2d');
  const grad = actx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 246, 214, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 215, 132, 0.45)');
  grad.addColorStop(0.7, 'rgba(165, 244, 240, 0.12)');
  grad.addColorStop(1, 'rgba(255, 215, 132, 0)');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, 128, 128);
  const auraTex = new THREE.CanvasTexture(auraCanvas);

  // Subtle whisper-soft wingtip sun-glint (never washes out the sculpted eagle primary feathers!)
  const tipGlowMat = new THREE.SpriteMaterial({
    map: auraTex,
    color: 0xffe4a0,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const leftTipGlow = new THREE.Sprite(tipGlowMat);
  leftTipGlow.scale.set(0.95, 0.95, 1);
  leftWing.tipAnchor.add(leftTipGlow);

  const rightTipGlow = new THREE.Sprite(tipGlowMat);
  rightTipGlow.scale.set(0.95, 0.95, 1);
  rightWing.tipAnchor.add(rightTipGlow);

  // Subtle translucent Mach Vapor Cone at peak Sky Titan dive speeds
  const machMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOpacity: { value: 0 },
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float fresnel = pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vView)))), 1.6);
        float rim = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.18, 1.0, vUv.y));
        float streak = 0.72 + 0.28 * sin(vUv.x * 25.13 + uTime * 14.0);
        vec3 col = mix(vec3(0.78, 0.98, 1.0), vec3(1.0, 0.95, 0.76), vUv.y);
        gl_FragColor = vec4(col, (0.22 + fresnel * 0.65) * rim * streak * uOpacity);
      }
    `
  });
  const machCone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4.4, 26, 1, true), machMat);
  machCone.rotation.x = -Math.PI * 0.5;
  machCone.position.set(0, 0.08, 0.35);
  machCone.visible = false;
  bodyGroup.add(machCone);

  scene.add(root);

  /**
   * Realistic 3-segment avian wingbeat, lift flex, head look-into-turn, and dynamic tail fan.
   */
  function updateAnimation(dt, elapsed, info) {
    const { tier, tierIndex, speed, flapTimer, glideCycle, diveBlend, yawVel, pitchVel, roll } = info;
    const boostBlend = clamp(info.boostBlend || 0, 0, 1);
    const speedNorm = clamp(speed / tier.cruiseSpeed, 0.5, 2.5);
    const liftLoad = clamp(speedNorm * 0.075 + Math.abs(roll) * 0.14, 0, 0.28) * (1 - Math.max(diveBlend, boostBlend * 0.75) * 0.85);

    let shFlapZ, shProtractY, shTwistX;
    let elFlexZ, elFoldY;
    let wrFlexZ, wrFoldY;
    let bodyBobY, bodyPitchBob;

    if (flapTimer > 0) {
      const phase = (1 - flapTimer) * Math.PI * 2;
      const downStroke = Math.sin(phase);
      const upFold = Math.max(0, -downStroke);

      shFlapZ = -downStroke * 0.66 + 0.12;
      shProtractY = -downStroke * 0.16;
      shTwistX = downStroke * 0.22;

      elFlexZ = -Math.sin(phase - 0.55) * 0.48 + liftLoad;
      elFoldY = upFold * 0.34;

      wrFlexZ = -Math.sin(phase - 1.05) * 0.54 + liftLoad * 1.3;
      wrFoldY = upFold * 0.42;

      bodyBobY = downStroke * 0.2;
      bodyPitchBob = -downStroke * 0.055;
    } else {
      // Majestic unhurried Bald Eagle soaring plank posture with organic micro-turbulence & occasional commanding wingbeats
      const breath = Math.sin(glideCycle) * 0.036;
      const soarMicro = Math.sin(elapsed * 2.1) * 0.016 + Math.cos(elapsed * 3.7) * 0.010;
      const calmBeatEnv = Math.pow(Math.max(0, Math.sin(elapsed * 0.42)), 10);
      const calmBeat = calmBeatEnv * Math.sin(elapsed * 5.6);

      shFlapZ = 0.05 + breath + soarMicro - calmBeat * 0.36;
      shProtractY = 0.03 - calmBeat * 0.07;
      shTwistX = 0.03 + calmBeat * 0.08;

      elFlexZ = -0.02 + liftLoad * 0.85 - calmBeat * 0.28 + Math.sin(glideCycle - 0.5) * 0.025;
      elFoldY = 0.04 + Math.max(0, -calmBeat) * 0.16;

      wrFlexZ = 0.06 + liftLoad * 1.35 - calmBeat * 0.34 + soarMicro * 1.5;
      wrFoldY = 0.05 + Math.max(0, -calmBeat) * 0.2;

      bodyBobY = calmBeat * 0.11;
      bodyPitchBob = -calmBeat * 0.024;
    }

    // Smooth falcon/eagle high-speed sweep during Dive OR Boost!
    const d = Math.max(diveBlend, boostBlend * 0.72);
    const boostFlutter = boostBlend * Math.sin(elapsed * 28.0) * 0.035;
    const finalShZ = lerp(shFlapZ, -0.14, d) + boostFlutter * 0.4;
    const finalShY = lerp(shProtractY, 0.72, d);
    const finalShX = lerp(shTwistX, -0.16, d);

    const finalElZ = lerp(elFlexZ, -0.24, d) + boostFlutter * 0.6;
    const finalElY = lerp(elFoldY, 0.62, d);

    const finalWrZ = lerp(wrFlexZ, -0.16, d) + boostFlutter;
    const finalWrY = lerp(wrFoldY, 0.48, d);

    const rollTrim = clamp(yawVel * 0.048, -0.11, 0.11);

    rightWing.shoulder.rotation.set(finalShX, -finalShY, finalShZ - rollTrim);
    leftWing.shoulder.rotation.set(finalShX, finalShY, -finalShZ - rollTrim);

    rightWing.elbow.rotation.set(0, -finalElY, finalElZ);
    leftWing.elbow.rotation.set(0, finalElY, -finalElZ);

    rightWing.wrist.rotation.set(0, -finalWrY, finalWrZ);
    leftWing.wrist.rotation.set(0, finalWrY, -finalWrZ);

    const alulaFlare = clamp((flapTimer > 0 ? 0.26 : 0) + Math.max(0, pitchVel) * 0.2, 0, 0.38) * (1 - d);
    rightWing.alulaPivot.rotation.set(-alulaFlare, 0, alulaFlare * 0.7);
    leftWing.alulaPivot.rotation.set(-alulaFlare, 0, -alulaFlare * 0.7);

    const splayExtra = (flapTimer > 0 ? 0.10 : 0.04) + liftLoad * 0.24;
    const microFlutter = Math.sin(elapsed * (14 + speedNorm * 6 + boostBlend * 12)) * (0.014 + boostBlend * 0.018) * speedNorm;
    for (let i = 0; i < rightWing.primaries.length; i++) {
      const rp = rightWing.primaries[i];
      const lp = leftWing.primaries[i];
      // Iconic upturned Bald Eagle primary "fingers" curling skyward under soaring lift!
      const tipCurl = (1 - rp.frac) * (0.20 + liftLoad * 0.95) * (1 - d * 0.85) + microFlutter * (1 - rp.frac);
      const fanSweep = lerp(rp.baseFanY + splayExtra * (1 - rp.frac), 0.18 + rp.frac * 0.10, d * 0.78);
      rp.group.rotation.y = fanSweep;
      rp.group.rotation.x = -tipCurl;
      lp.group.rotation.y = -fanSweep;
      lp.group.rotation.x = -tipCurl;
    }

    const fanSpread = lerp(0.52 + Math.abs(roll) * 0.26 + Math.max(0, pitchVel) * 0.18, 0.16, d);
    tailPivot.rotation.x = clamp(-pitchVel * 0.24 - d * 0.1, -0.38, 0.36);
    tailPivot.rotation.z = clamp(roll * 0.32, -0.4, 0.4);
    for (let i = 0; i < tailFeathers.length; i++) {
      const tf = tailFeathers[i];
      tf.pivot.rotation.y = tf.norm * fanSpread;
      tf.pivot.rotation.x = Math.sin(elapsed * 9 + i * 0.7) * (0.018 + boostBlend * 0.014) * speedNorm;
    }

    // Natural head gaze anticipation + aerodynamic neck stretch during boost/dive!
    headPivot.rotation.y = damp(headPivot.rotation.y, clamp(yawVel * 0.28, -0.44, 0.44), 7.5, dt);
    headPivot.rotation.x = damp(headPivot.rotation.x, clamp(pitchVel * 0.18 + d * 0.14, -0.30, 0.30), 7.5, dt);
    headPivot.rotation.z = damp(headPivot.rotation.z, clamp(-roll * 0.36, -0.36, 0.36), 6.5, dt);
    headPivot.position.z = damp(headPivot.position.z, -2.28 - d * 0.14, 7.0, dt);

    // Lifelike periodic eyelid blinking + subtle fierce high-speed squint
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkTimer = 3.2 + Math.random() * 3.4;
      blinkProgress = 1.0;
    }
    if (blinkProgress > 0) {
      blinkProgress = Math.max(0, blinkProgress - dt * 5.8);
    }
    const blinkAmt = Math.sin(blinkProgress * Math.PI);
    const lidRotX = lerp(-0.88 + d * 0.22, 0.16, blinkAmt);
    for (let i = 0; i < eyelids.length; i++) {
      eyelids[i].mesh.rotation.x = lidRotX;
    }

    // Subtle organic thoracic breathing expansion
    const chestBreath = 1.0 + Math.sin(elapsed * 2.4) * 0.018;
    bodyGroup.scale.set(chestBreath, 1.0 + Math.sin(elapsed * 2.4) * 0.014, 1.0);

    feetGroup.rotation.x = lerp(0.05 + (flapTimer > 0 ? -0.14 : 0), 0.26, d);

    bodyGroup.position.y = bodyBobY;
    bodyGroup.rotation.x = bodyPitchBob;
    bodyGroup.rotation.z = info.barrelSpin || 0;

    if (wardrobe) {
      wardrobe.updateFlutter(elapsed, speedNorm, yawVel, boostBlend);
    }

    if (currentEvolutionStage >= 1 && evoCrestGroup.visible) {
      for (let i = 0; i < evoCrestPlumes.length; i++) {
        const cp = evoCrestPlumes[i];
        cp.mesh.rotation.x = cp.baseX + Math.sin(elapsed * 6.5 + i) * 0.045 * speedNorm - d * 0.22;
      }
    }

    if (currentEvolutionStage >= 2) {
      for (let i = 0; i < evoTailStreamers.length; i++) {
        const ts = evoTailStreamers[i];
        if (!ts.seg1.visible) continue;
        const freq = 6.2 + speedNorm * 3.4;
        const amp = 0.09 + speedNorm * 0.05;
        ts.seg1.rotation.x = Math.sin(elapsed * freq + ts.side) * amp;
        ts.seg1.rotation.y = ts.side * lerp(0.18, 0.04, d) - yawVel * 0.1;
        ts.seg2.rotation.x = Math.sin(elapsed * freq - 1.0 + ts.side) * amp * 1.45;
        ts.seg2.rotation.y = -yawVel * 0.08;
        ts.seg3.rotation.x = Math.sin(elapsed * freq - 2.0 + ts.side) * amp * 1.85;
      }
    }

    if (currentEvolutionStage >= 6) {
      const spiritFlap = Math.sin(elapsed * 3.4) * 0.16 + finalShZ * 0.62;
      evoSpiritWingMat.opacity = 0.18 + 0.09 * Math.sin(elapsed * 4.2) + flapTimer * 0.12 + boostBlend * 0.16;
      for (let i = 0; i < evoSpiritWings.length; i++) {
        const sw = evoSpiritWings[i];
        sw.group.rotation.z = sw.side * spiritFlap + sw.side * 0.22;
        sw.group.rotation.y = -sw.side * (0.28 + d * 0.45);
      }
    }

    // Subtle sunlit feather-tip glow (boost amplifies trail gleam cleanly!)
    const glowPulse = 0.90 + 0.10 * Math.sin(elapsed * (3.2 + tierIndex));
    const boostExtra = flapTimer * 0.35 + d * 0.22 + boostBlend * 0.55 + currentEvolutionStage * 0.08;
    const targetGlowCol = boostBlend > 0.15
      ? activeTrailColor.clone().lerp(new THREE.Color(0x7ef7ff), boostBlend * 0.55)
      : activeTrailColor;
    featherGlowMat.emissive.lerp(targetGlowCol, 1 - Math.exp(-3.6 * dt));
    featherGlowMat.emissiveIntensity = (0.32 + tierIndex * 0.25 + boostExtra) * glowPulse;
    featherGlowMat.opacity = clamp(0.20 + tierIndex * 0.10 + boostExtra * 0.16, 0.18, 0.78);

    tipGlowMat.color.copy(targetGlowCol);
    tipGlowMat.opacity = clamp(0.06 + tierIndex * 0.05 + boostExtra * 0.12, 0.05, 0.42);
    const glowScale = 0.85 + tierIndex * 0.16 + boostExtra * 0.34;
    leftTipGlow.scale.set(glowScale, glowScale, 1);
    rightTipGlow.scale.set(glowScale, glowScale, 1);

    const sonicFactor = Math.max(
      boostBlend * 0.92,
      tierIndex >= 2 ? smoothstep(tier.cruiseSpeed * 1.18, tier.maxSpeed * 1.06, speed) : 0
    );
    machMat.uniforms.uTime.value = elapsed;
    machMat.uniforms.uOpacity.value = damp(
      machMat.uniforms.uOpacity.value,
      sonicFactor * 0.36,
      7.5,
      dt
    );
    machCone.visible = machMat.uniforms.uOpacity.value > 0.015;
  }

  return {
    root,
    bodyGroup,
    headPivot,
    leftWing,
    rightWing,
    tailPivot,
    featherGlowMat,
    tipGlowMat,
    auraTex,
    machCone,
    machMat,
    applySkin,
    applyClothing,
    getTrailColor,
    setEvolutionStage,
    updateAnimation
  };
}

/* ============================================================================
   DYNAMIC WINGTIP RIBBON TRAILS
   ============================================================================ */
class RibbonTrail {
  constructor(scene, segments = 44) {
    this.segments = segments;
    this.points = Array.from({ length: segments }, () => new THREE.Vector3());
    this.initialized = false;

    const positions = new Float32Array(segments * 2 * 3);
    const alphas = new Float32Array(segments * 2);
    const indices = [];

    for (let i = 0; i < segments; i++) {
      const t = 1 - i / (segments - 1);
      alphas[i * 2] = t;
      alphas[i * 2 + 1] = t;
      if (i < segments - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aProgress', new THREE.BufferAttribute(alphas, 1));
    this.geometry.setIndex(indices);

    this.uniforms = {
      uColor: { value: new THREE.Color(0xfff1d2) },
      uOpacity: { value: 0.45 }
    };

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute float aProgress;
        varying float vProgress;
        void main() {
          vProgress = aProgress;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vProgress;
        void main() {
          float fade = pow(max(0.0, vProgress), 1.85) * (1.0 - smoothstep(0.92, 1.0, vProgress));
          gl_FragColor = vec4(uColor, fade * uOpacity);
        }
      `
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  reset(pos) {
    for (let i = 0; i < this.segments; i++) this.points[i].copy(pos);
    this.initialized = true;
  }

  update(tipPos, sideVec, baseWidth, opacity, color) {
    if (!this.initialized) this.reset(tipPos);
    for (let i = this.segments - 1; i > 0; i--) {
      this.points[i].copy(this.points[i - 1]);
    }
    this.points[0].copy(tipPos);

    const posArr = this.geometry.attributes.position.array;
    for (let i = 0; i < this.segments; i++) {
      const t = 1 - i / (this.segments - 1);
      const halfW = baseWidth * (0.14 + t * 0.86);
      const p = this.points[i];
      const idx = i * 6;
      posArr[idx] = p.x - sideVec.x * halfW;
      posArr[idx + 1] = p.y - sideVec.y * halfW;
      posArr[idx + 2] = p.z - sideVec.z * halfW;
      posArr[idx + 3] = p.x + sideVec.x * halfW;
      posArr[idx + 4] = p.y + sideVec.y * halfW;
      posArr[idx + 5] = p.z + sideVec.z * halfW;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.uniforms.uOpacity.value = opacity;
    this.uniforms.uColor.value.copy(color);
  }
}

  G.createRealisticBird = createRealisticBird;
  G.RibbonTrail = RibbonTrail;
})(window.GaleGame = window.GaleGame || {});
