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
 * High-resolution alpha-cutout realistic flight feather texture with asymmetric vane,
 * fine silky barbules, delicate natural vane splits, raptor barring & ivory rachis!
 */
function createFlightFeatherTexture(isCovert = false) {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Asymmetric organic feather silhouette (stiff narrower leading vane, lush silky trailing vane)
  const rachisX = (t) => w * (isCovert ? 0.50 : 0.43 + t * 0.04);
  const leftEdge = (t) => {
    const env = Math.sin(Math.pow(t, isCovert ? 0.66 : 0.56) * Math.PI);
    const emarg = !isCovert && t > 0.64 ? 1.0 - smoothstep(0.64, 0.88, t) * 0.24 : 1.0;
    return rachisX(t) - w * (isCovert ? 0.44 : 0.37) * env * emarg;
  };
  const rightEdge = (t) => {
    const env = Math.sin(Math.pow(t, isCovert ? 0.68 : 0.62) * Math.PI);
    const emarg = !isCovert && t > 0.62 ? 1.0 - smoothstep(0.62, 0.86, t) * 0.30 : 1.0;
    return rachisX(t) + w * (isCovert ? 0.44 : 0.50) * env * emarg;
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

  // Rich golden-eagle / sea-raptor natural longitudinal feather shading
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (isCovert) {
    grad.addColorStop(0.0, '#62564e');
    grad.addColorStop(0.38, '#4a4f59');
    grad.addColorStop(0.76, '#5c5550');
    grad.addColorStop(0.93, '#cbb89d'); // Pale sunlit covert tip fringe!
    grad.addColorStop(1.0, '#e8dcc8');
  } else {
    grad.addColorStop(0.0, '#dfd6c7');  // Soft downy cream base
    grad.addColorStop(0.28, '#8a7e72'); // Warm bronze-umber inner blade
    grad.addColorStop(0.62, '#4c525e'); // Deep oceanic slate mid-vane
    grad.addColorStop(0.88, '#2b313c'); // Rich charcoal-black primary tip
    grad.addColorStop(1.0, '#1e242e');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle cross-feather raptor barring bands
  if (!isCovert) {
    ctx.fillStyle = 'rgba(18, 20, 28, 0.19)';
    for (let band = 0; band < 7; band++) {
      const by = 74 + band * 54;
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.quadraticCurveTo(w * 0.45, by - 10, w, by + 6);
      ctx.lineTo(w, by + 22);
      ctx.quadraticCurveTo(w * 0.45, by + 6, 0, by + 16);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Dense silky diagonal feather barbules radiating gracefully outward along the vane
  for (let y = 8; y < h - 8; y += 3) {
    const t = y / h;
    const rx = rachisX(t);
    const bright = (y % 9 === 0);
    ctx.strokeStyle = bright ? 'rgba(255, 248, 234, 0.22)' : 'rgba(22, 20, 24, 0.16)';
    ctx.lineWidth = bright ? 1.15 : 0.85;
    ctx.beginPath();
    ctx.moveTo(rx, y);
    ctx.lineTo(w, y + 26);
    ctx.moveTo(rx, y);
    ctx.lineTo(0, y + 22);
    ctx.stroke();
  }

  // Delicate sunlit edge rim along the feather tip
  ctx.strokeStyle = isCovert ? 'rgba(255, 246, 224, 0.65)' : 'rgba(255, 242, 214, 0.24)';
  ctx.lineWidth = isCovert ? 5.0 : 3.0;
  ctx.beginPath();
  for (let i = 1; i <= 64; i++) {
    const t = i / 64;
    if (i === 1) ctx.moveTo(rightEdge(t), t * h);
    else ctx.lineTo(rightEdge(t), t * h);
  }
  ctx.stroke();

  // Crisp glossy ivory-pearl central quill shaft (rachis) tapering cleanly to the tip
  const shaftGrad = ctx.createLinearGradient(0, 0, 0, h);
  shaftGrad.addColorStop(0.0, 'rgba(255, 250, 236, 0.96)');
  shaftGrad.addColorStop(0.65, 'rgba(235, 226, 210, 0.72)');
  shaftGrad.addColorStop(1.0, 'rgba(170, 165, 158, 0.24)');
  ctx.strokeStyle = shaftGrad;
  ctx.lineWidth = isCovert ? 3.8 : 5.2;
  ctx.beginPath();
  ctx.moveTo(rachisX(0), 0);
  ctx.quadraticCurveTo(rachisX(0.5), h * 0.5, rachisX(1), h * 0.96);
  ctx.stroke();
  ctx.restore();

  // Carve 3 delicate tiny natural barb-notches along trailing edge for airy silhouette!
  if (!isCovert) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    [0.34, 0.56, 0.74].forEach((nt, idx) => {
      const ny = nt * h;
      const ex = rightEdge(nt);
      ctx.beginPath();
      ctx.moveTo(ex + 6, ny);
      ctx.lineTo(ex - (14 + idx * 4), ny - 10);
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

/* ============================================================================
   CUSTOM SCULPTED AVIAN GEOMETRY BUILDERS
   ============================================================================ */

/**
 * Smooth anatomically lofted avian torso with keeled sternum, noble arched neck,
 * tapered tail-base rump, and natural countershaded plumage vertex coloring.
 */
function buildAvianTorsoGeometry() {
  const stations = [
    { z: -2.26, rx: 0.22, ryTop: 0.21, ryBot: 0.21, yc: 0.39, neckBlend: 1.0 },
    { z: -1.98, rx: 0.28, ryTop: 0.25, ryBot: 0.26, yc: 0.33, neckBlend: 0.88 },
    { z: -1.66, rx: 0.40, ryTop: 0.32, ryBot: 0.37, yc: 0.21, neckBlend: 0.46 },
    { z: -1.26, rx: 0.57, ryTop: 0.40, ryBot: 0.51, yc: 0.11, neckBlend: 0.14 },
    { z: -0.82, rx: 0.69, ryTop: 0.46, ryBot: 0.60, yc: 0.05, neckBlend: 0.0 },
    { z: -0.30, rx: 0.72, ryTop: 0.48, ryBot: 0.61, yc: 0.03, neckBlend: 0.0 },
    { z:  0.28, rx: 0.64, ryTop: 0.43, ryBot: 0.49, yc: 0.04, neckBlend: 0.0 },
    { z:  0.88, rx: 0.47, ryTop: 0.32, ryBot: 0.33, yc: 0.05, neckBlend: 0.0 },
    { z:  1.42, rx: 0.29, ryTop: 0.19, ryBot: 0.18, yc: 0.05, neckBlend: 0.0 },
    { z:  1.84, rx: 0.15, ryTop: 0.09, ryBot: 0.08, yc: 0.05, neckBlend: 0.0 }
  ];

  const radialSegs = 28;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  // Regal Golden-Eagle / Sea-Eagle natural plumage palette
  const colBack = new THREE.Color(0x303e4f);    // Deep oceanic slate-bronze mantle
  const colBronze = new THREE.Color(0x6e5a49);  // Warm golden-chestnut scapular blend
  const colChest = new THREE.Color(0xf6efe2);   // Sunlit warm cream-ivory breast & throat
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
        const keel = Math.pow(-sinT, lerp(0.84, 1.0, st.neckBlend));
        x *= 1.0 - keel * 0.13 * (1.0 - st.neckBlend);
        y = st.yc - keel * st.ryBot;
      }

      positions.push(x, y, st.z);
      uvs.push(uCoord, vCoord);

      if (sinT > 0.10) {
        colTmp.copy(colBronze).lerp(colBack, smoothstep(0.10, 0.66, sinT));
      } else {
        colTmp.copy(colChest).lerp(colBronze, smoothstep(-0.34, 0.16, sinT));
      }
      if (st.neckBlend > 0) {
        const napeMask = smoothstep(0.55, 0.95, sinT) * (1.0 - st.neckBlend * 0.52);
        colTmp.lerp(colChest, st.neckBlend * (1.0 - napeMask * 0.62));
      } else if (vCoord < 0.44 && sinT < 0.25) {
        colTmp.lerp(colChest, 0.36);
      }
      colors.push(colTmp.r, colTmp.g, colTmp.b);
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
  positions.push(0, 0.39, -2.32);
  uvs.push(0.5, 0);
  colors.push(colChest.r, colChest.g, colChest.b);
  for (let r = 0; r < radialSegs; r++) indices.push(frontCenter, r + 1, r);

  const backCenter = positions.length / 3;
  const lastRingStart = (stations.length - 1) * ringStride;
  positions.push(0, 0.05, 1.90);
  uvs.push(0.5, 1);
  colors.push(colBack.r, colBack.g, colBack.b);
  for (let r = 0; r < radialSegs; r++) indices.push(backCenter, lastRingStart + r, lastRingStart + r + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smoothly sculpted anatomical raptor cranium & orbital cheek contour (replaces plain spheres!)
 */
function buildRaptorSkullGeometry() {
  const stations = [
    { z:  0.26, yc:  0.02, rx: 0.24, ryTop: 0.23, ryBot: 0.21 }, // occiput / nape junction
    { z:  0.08, yc:  0.05, rx: 0.32, ryTop: 0.30, ryBot: 0.26 }, // rear cranium
    { z: -0.14, yc:  0.06, rx: 0.32, ryTop: 0.29, ryBot: 0.25 }, // broad temporal crown
    { z: -0.34, yc:  0.04, rx: 0.25, ryTop: 0.24, ryBot: 0.20 }, // orbital eye socket taper
    { z: -0.50, yc:  0.02, rx: 0.16, ryTop: 0.15, ryBot: 0.13 }  // cere / lore junction
  ];
  const radialSegs = 22;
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
      // Sculpt subtle noble eagle brow ridge above the eye sockets (s == 3)
      const browBoost = s === 3 && sa > 0.25 && sa < 0.72 ? 0.042 * Math.abs(ca) : 0;
      const x = ca * (st.rx + browBoost);
      const y = st.yc + (sa >= 0 ? sa * st.ryTop : sa * st.ryBot);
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
  positions.push(0, 0.02, 0.34);
  uvs.push(0.5, 0);
  for (let r = 0; r < radialSegs; r++) indices.push(backC, r, r + 1);

  const frontC = positions.length / 3;
  const lastRow = (stations.length - 1) * stride;
  positions.push(0, 0.02, -0.56);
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
 * Smooth cambered avian wing airfoil section spanning from root (x=0) to span (x=side*spanLen).
 */
function buildWingAirfoilGeometry(side, spanLen, rootChord, tipChord, rootThick, tipThick, sweepZ) {
  const spanSegs = 10;
  const chordPts = 16;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const colTop = new THREE.Color(0x344354);
  const colEdge = new THREE.Color(0x69594d);
  const colUnder = new THREE.Color(0xefe7d8);
  const colTmp = new THREE.Color();

  for (let s = 0; s <= spanSegs; s++) {
    const t = s / spanSegs;
    const x = side * t * spanLen;
    const chord = lerp(rootChord, tipChord, t);
    const thick = lerp(rootThick, tipThick, t);
    const zLead = t * sweepZ;
    const archY = Math.sin(t * Math.PI) * 0.045;

    for (let c = 0; c <= chordPts; c++) {
      const u = c / chordPts;
      const isTop = u <= 0.5;
      const p = isTop ? 1.0 - u * 2.0 : (u - 0.5) * 2.0;

      const camber = Math.sin(p * Math.PI) * chord * 0.098;
      const halfThick = thick * (1.16 * Math.sqrt(Math.max(0.0001, p)) * (1.0 - p) * (1.35 - 0.35 * p));
      const y = archY + camber + (isTop ? halfThick : -halfThick * 0.50);
      const z = zLead + p * chord;

      positions.push(x, y, z);
      uvs.push(t, u);

      if (isTop) {
        colTmp.copy(colTop).lerp(colEdge, p * 0.52);
      } else {
        colTmp.copy(colUnder).lerp(colEdge, (1.0 - p) * 0.24);
      }
      colors.push(colTmp.r, colTmp.g, colTmp.b);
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
  return geo;
}

/**
 * Curved sculpted single feather geometry extending along +Z (length) with natural camber,
 * graceful lateral curvature, and central rachis arch.
 */
function buildCurvedFeatherGeometry(width, length, curveDown = 0.08, tipCurveUp = 0.06, isGlowTipOnly = false, curveSide = 0.0) {
  const segsL = 8;
  const segsW = 4;
  const positions = [];
  const uvs = [];
  const indices = [];

  const startFrac = isGlowTipOnly ? 0.68 : 0.0;

  for (let i = 0; i <= segsL; i++) {
    const tLocal = i / segsL;
    const t = lerp(startFrac, 1.0, tLocal);
    // Keep wide rectangular-ish UV quad gently contoured so alpha-cutout feather texture renders crisp!
    const widthProfile = 0.35 + 0.65 * Math.sin(Math.pow(t, 0.55) * Math.PI * 0.96 + 0.04);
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
 * Curved hooked raptor upper mandible geometry (points along -Z and hooks gracefully downward).
 */
function buildRaptorBeakGeometry() {
  const segs = 11;
  const radial = 10;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -t * 0.90;
    const yCenter = -Math.pow(t, 2.35) * 0.36;
    const rx = (1.0 - Math.pow(t, 0.90)) * 0.16 + 0.005;
    const ry = (1.0 - Math.pow(t, 0.84)) * 0.18 + 0.005;

    for (let r = 0; r <= radial; r++) {
      const a = (r / radial) * Math.PI * 2;
      const vx = Math.cos(a) * rx;
      const vy = yCenter + (Math.sin(a) > 0 ? Math.sin(a) * ry : Math.sin(a) * ry * 0.44);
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
  const flightFeatherTex = createFlightFeatherTexture(false);
  const covertFeatherTex = createFlightFeatherTexture(true);
  const ocellusFeatherTex = createOcellusFeatherTexture();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.042,
    roughness: 0.56,
    metalness: 0.06,
    sheen: 0.55,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(0xfff1d4)
  });

  const headPlumageMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6f0e4,
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.025,
    roughness: 0.54,
    metalness: 0.04,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xfff6e5)
  });

  const darkMaskMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a3646,
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.025,
    roughness: 0.5,
    metalness: 0.08,
    sheen: 0.45,
    sheenColor: new THREE.Color(0x9ab8d8)
  });

  const wingAirfoilMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.038,
    roughness: 0.52,
    metalness: 0.07,
    sheen: 0.52,
    sheenColor: new THREE.Color(0xfff0d2),
    side: THREE.DoubleSide
  });

  const covertFeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2ece0,
    map: covertFeatherTex,
    alphaTest: 0.35,
    roughness: 0.48,
    metalness: 0.08,
    sheen: 0.58,
    sheenColor: new THREE.Color(0xffe9c2),
    side: THREE.DoubleSide
  });

  const flightFeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0eae0,
    map: flightFeatherTex,
    alphaTest: 0.35,
    roughness: 0.46,
    metalness: 0.08,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xfff2d6),
    side: THREE.DoubleSide
  });

  const tailFeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0xeae2d4,
    map: flightFeatherTex,
    alphaTest: 0.35,
    roughness: 0.48,
    metalness: 0.08,
    sheen: 0.52,
    sheenColor: new THREE.Color(0xfff0d0),
    side: THREE.DoubleSide
  });

  const beakHornMat = new THREE.MeshPhysicalMaterial({
    color: 0x323640,
    roughness: 0.22,
    metalness: 0.16,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18
  });

  const cereGoldMat = new THREE.MeshStandardMaterial({
    color: 0xebaf3a,
    roughness: 0.38,
    metalness: 0.1
  });

  const talonMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c22,
    roughness: 0.22,
    metalness: 0.24
  });

  // Refined sunlit luminous feather-tip shimmer (soft & natural — never blown-out blobs!)
  const featherGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d8,
    map: flightFeatherTex,
    alphaTest: 0.35,
    emissive: 0xffd275,
    emissiveIntensity: 0.35,
    roughness: 0.26,
    metalness: 0.14,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide
  });

  // 1. Sculpted Organic Torso + Seamless Integrated Neck
  const torsoMesh = new THREE.Mesh(buildAvianTorsoGeometry(), bodyMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyGroup.add(torsoMesh);

  // Subtle shingled dorsal mantle feathers hugging the arched upper back & rump seamlessly
  for (let row = 0; row < 3; row++) {
    for (let col = -2; col <= 2; col++) {
      const mp = new THREE.Mesh(buildCurvedFeatherGeometry(0.32, 0.72, 0.04, 0.01), covertFeatherMat);
      mp.position.set(col * 0.20, 0.52 - row * 0.035 - (col * col) * 0.022, -0.62 + row * 0.54);
      mp.rotation.set(0.06 + row * 0.09, col * -0.06, col * -0.22);
      bodyGroup.add(mp);
    }
  }

  // 2. Anatomically Sculpted Noble Raptor Head nested seamlessly onto the arched neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.37, -2.18);
  bodyGroup.add(headPivot);

  const skull = new THREE.Mesh(buildRaptorSkullGeometry(), headPlumageMat);
  skull.castShadow = true;
  headPivot.add(skull);

  // Sleek tapered dark falcon/sea-eagle crown & ocular mask sweep
  const crownGeo = new THREE.SphereGeometry(0.325, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.48);
  crownGeo.scale(0.92, 0.84, 1.32);
  const crown = new THREE.Mesh(crownGeo, darkMaskMat);
  crown.position.set(0, 0.085, -0.06);
  headPivot.add(crown);

  // Layered glossy raptor eyes + curved sculpted brow feathers + delicate neck hackle ruff
  const eyeOuterMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6a628,
    emissive: 0x704206,
    emissiveIntensity: 0.16,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05
  });
  const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x06080d, roughness: 0.04, clearcoat: 1.0 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  [-1, 1].forEach((side) => {
    // Smooth curved supraorbital eagle brow plume (replaces boxy BoxGeometry!)
    const browCurve = new THREE.Mesh(buildCurvedFeatherGeometry(0.11, 0.34, -0.02, 0.02), darkMaskMat);
    browCurve.position.set(side * 0.24, 0.15, -0.40);
    browCurve.rotation.set(0.06, side * 0.16, side * -0.48);
    headPivot.add(browCurve);

    // Subtle dark eyelid rim framing the glossy golden iris
    const lidRim = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.015, 6, 16), darkMaskMat);
    lidRim.position.set(side * 0.242, 0.08, -0.27);
    lidRim.rotation.y = side * (Math.PI * 0.42);
    headPivot.add(lidRim);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), eyeOuterMat);
    iris.position.set(side * 0.236, 0.08, -0.27);
    headPivot.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), pupilMat);
    pupil.position.set(side * 0.268, 0.08, -0.288);
    headPivot.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), glintMat);
    glint.position.set(side * 0.292, 0.102, -0.312);
    headPivot.add(glint);

    // Swept silky nape hackle plumes hugging the arched neck smoothly down to the mantle
    for (let h = 0; h < 2; h++) {
      const hackle = new THREE.Mesh(buildCurvedFeatherGeometry(0.14, 0.54 + h * 0.12, 0.04, 0.01), covertFeatherMat);
      hackle.position.set(side * (0.08 + h * 0.09), 0.23 - h * 0.04, 0.08 + h * 0.1);
      hackle.rotation.set(0.24, side * (0.14 + h * 0.1), side * (-0.18 * h));
      headPivot.add(hackle);
    }
  });

  // Golden fleshy cere + sculpted nostril nares + curved hooked upper & lower raptor mandibles
  const cere = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 10), cereGoldMat);
  cere.scale.set(0.95, 0.86, 0.92);
  cere.position.set(0, 0.025, -0.50);
  headPivot.add(cere);

  const upperBeak = new THREE.Mesh(buildRaptorBeakGeometry(), beakHornMat);
  upperBeak.position.set(0, 0.025, -0.50);
  headPivot.add(upperBeak);

  const lowerBeakGeo = new THREE.ConeGeometry(0.098, 0.44, 8);
  lowerBeakGeo.rotateX(-Math.PI * 0.5);
  const lowerBeak = new THREE.Mesh(lowerBeakGeo, beakHornMat);
  lowerBeak.position.set(0, -0.052, -0.68);
  headPivot.add(lowerBeak);

  // 3. Tucked Avian Legs & Curved Talons under rear belly
  const feetGroup = new THREE.Group();
  feetGroup.position.set(0, -0.34, 0.66);
  bodyGroup.add(feetGroup);

  [-1, 1].forEach((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.22, 0, 0);

    const thigh = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 8), bodyMat);
    thigh.rotation.x = Math.PI * 0.38;
    leg.add(thigh);

    const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.034, 0.38, 8), cereGoldMat);
    tarsus.rotation.x = Math.PI * 0.46;
    tarsus.position.set(0, -0.06, 0.28);
    leg.add(tarsus);

    for (let t = -1; t <= 1; t++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.18, 6), talonMat);
      claw.position.set(t * 0.042, -0.10, 0.48);
      claw.rotation.x = Math.PI * 0.68;
      leg.add(claw);
    }
    feetGroup.add(leg);
  });

  // 4. Articulated 13-Feather Fan Tail + Shingled Upper Tail Coverts!
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.05, 1.56);
  bodyGroup.add(tailPivot);

  const tailFeathers = [];
  const tailCount = 13;
  for (let i = 0; i < tailCount; i++) {
    const norm = (i / (tailCount - 1)) * 2 - 1;
    const absN = Math.abs(norm);
    const fLen = 2.25 - absN * absN * 0.38;
    const fWidth = 0.38 - absN * 0.05;
    const fPivot = new THREE.Group();
    fPivot.position.set(norm * 0.15, -absN * 0.022, 0);

    const mesh = new THREE.Mesh(buildCurvedFeatherGeometry(fWidth, fLen, 0.06, 0.04), tailFeatherMat);
    mesh.castShadow = true;
    fPivot.add(mesh);

    const glowTip = new THREE.Mesh(buildCurvedFeatherGeometry(fWidth * 0.96, fLen, 0.06, 0.04, true), featherGlowMat);
    fPivot.add(glowTip);

    tailPivot.add(fPivot);
    tailFeathers.push({ pivot: fPivot, norm });
  }

  // Lush shingled upper tail coverts overlapping the root of the tail fan smoothly
  for (let c = -2; c <= 2; c++) {
    const uCov = new THREE.Mesh(buildCurvedFeatherGeometry(0.30, 0.92 - Math.abs(c) * 0.08, 0.04, 0.01), covertFeatherMat);
    uCov.position.set(c * 0.12, 0.06 - Math.abs(c) * 0.012, -0.14);
    uCov.rotation.y = c * 0.14;
    tailPivot.add(uCov);
  }

  // 5. True 3-Segment Articulated Multi-Tiered Feathered Wings (Scapulars -> Coverts -> Secondaries -> 9 Primaries!)
  function buildRealisticWing(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.56, 0.16, -0.48);

    // INNER WING (Humerus / Scapulars): length 1.62
    const innerSpan = 1.62;
    const innerFoil = new THREE.Mesh(
      buildWingAirfoilGeometry(side, innerSpan, 1.42, 1.20, 0.25, 0.17, 0.16),
      wingAirfoilMat
    );
    innerFoil.castShadow = true;
    innerFoil.receiveShadow = true;
    shoulder.add(innerFoil);

    // Sweeping scapular & lesser/greater upper covert shingle rows carpeting the dorsal inner wing airfoil!
    for (let s = 0; s < 6; s++) {
      const frac = s / 5;
      const archLift = Math.sin(frac * Math.PI) * 0.045;
      const covUpper = new THREE.Mesh(buildCurvedFeatherGeometry(0.42, 0.88 - frac * 0.06, 0.05, 0.01), covertFeatherMat);
      covUpper.position.set(side * (0.08 + frac * (innerSpan - 0.12)), lerp(0.26, 0.20, frac) + archLift, 0.22 + frac * 0.14);
      covUpper.rotation.set(0.06, side * (-0.05 - frac * 0.06), side * -0.04);
      shoulder.add(covUpper);

      const covGreater = new THREE.Mesh(buildCurvedFeatherGeometry(0.42, 1.05 - frac * 0.06, 0.05, 0.01), covertFeatherMat);
      covGreater.position.set(side * (0.14 + frac * (innerSpan - 0.10)), lerp(0.25, 0.19, frac) + archLift, 0.50 + frac * 0.14);
      covGreater.rotation.set(0.16, side * (-0.06 - frac * 0.06), side * -0.02);
      shoulder.add(covGreater);
    }

    // 7 Rich Overlapping Inner Secondary Remiges trailing cleanly off the inner wing
    for (let s = 0; s < 7; s++) {
      const frac = (s + 0.25) / 7;
      const secLen = 1.32 - frac * 0.08;
      const sec = new THREE.Mesh(buildCurvedFeatherGeometry(0.44, secLen, 0.07, 0.02), flightFeatherMat);
      sec.position.set(side * (0.14 + frac * (innerSpan - 0.12)), 0.0, 0.70 + frac * 0.14);
      sec.rotation.y = side * (-0.05 - frac * 0.06);
      sec.castShadow = true;
      shoulder.add(sec);
    }

    // ELBOW / FOREARM PIVOT (Ulna/Radius): length 1.56
    const elbow = new THREE.Group();
    elbow.position.set(side * innerSpan, 0.02, 0.16);
    shoulder.add(elbow);

    const midSpan = 1.56;
    const midFoil = new THREE.Mesh(
      buildWingAirfoilGeometry(side, midSpan, 1.18, 0.84, 0.17, 0.11, 0.18),
      wingAirfoilMat
    );
    midFoil.castShadow = true;
    midFoil.receiveShadow = true;
    elbow.add(midFoil);

    // Shingled dorsal forearm coverts riding cleanly atop the cambered mid-wing
    for (let s = 0; s < 6; s++) {
      const frac = s / 5;
      const archLift = Math.sin(frac * Math.PI) * 0.045;
      const cov = new THREE.Mesh(buildCurvedFeatherGeometry(0.38, 0.86 - frac * 0.14, 0.05, 0.01), covertFeatherMat);
      cov.position.set(side * (0.08 + frac * (midSpan - 0.14)), lerp(0.21, 0.14, frac) + archLift, 0.30 + frac * 0.14);
      cov.rotation.set(0.14, side * (-0.10 - frac * 0.08), 0);
      elbow.add(cov);
    }

    // 6 Outer Secondary Remiges along the forearm
    for (let s = 0; s < 6; s++) {
      const frac = s / 5;
      const secLen = 1.24 - frac * 0.18;
      const sec = new THREE.Mesh(buildCurvedFeatherGeometry(0.40, secLen, 0.06, 0.03), flightFeatherMat);
      sec.position.set(side * (0.12 + frac * (midSpan - 0.16)), -0.01, 0.64 + frac * 0.10);
      sec.rotation.y = side * (-0.11 - frac * 0.10);
      sec.castShadow = true;
      elbow.add(sec);
    }

    // WRIST / HAND PIVOT (Manus) + Alula + 9 Slotted Curved Eagle Primary Flight Feathers!
    const wrist = new THREE.Group();
    wrist.position.set(side * midSpan, 0.01, 0.18);
    elbow.add(wrist);

    const handSpan = 0.96;
    const handFoil = new THREE.Mesh(
      buildWingAirfoilGeometry(side, handSpan, 0.84, 0.34, 0.11, 0.05, 0.22),
      wingAirfoilMat
    );
    handFoil.castShadow = true;
    wrist.add(handFoil);

    // Primary covert feathers overlapping the root of the primary quills cleanly above the hand airfoil
    for (let c = 0; c < 4; c++) {
      const cf = c / 3;
      const pCov = new THREE.Mesh(buildCurvedFeatherGeometry(0.30, 0.72 - cf * 0.14, 0.03, 0.03), covertFeatherMat);
      pCov.position.set(side * (0.14 + cf * 0.66), lerp(0.14, 0.07, cf) + Math.sin(cf * Math.PI) * 0.035, 0.24 + cf * 0.14);
      pCov.rotation.set(0.10, side * lerp(0.55, 1.05, cf), 0);
      wrist.add(pCov);
    }

    // Alula (thumb feather cluster on leading edge of wrist)
    const alulaPivot = new THREE.Group();
    alulaPivot.position.set(side * 0.12, 0.05, 0.02);
    const alulaMesh = new THREE.Mesh(buildCurvedFeatherGeometry(0.18, 0.62, 0.02, 0.05), covertFeatherMat);
    alulaMesh.rotation.y = side * 1.12;
    alulaPivot.add(alulaMesh);
    wrist.add(alulaPivot);

    // 9 Distinct Overlapping Emarginated Primary Flight Feathers (soaring eagle fingered tips!)
    const primaries = [];
    const pCount = 9;
    for (let p = 0; p < pCount; p++) {
      const frac = p / (pCount - 1); // 0 = outermost leading primary, 1 = innermost primary
      const pLen = (2.32 - Math.abs(frac - 0.24) * 0.94) * (1.0 - frac * 0.18);
      const pWidth = 0.32 - (1.0 - frac) * 0.06;

      const pGroup = new THREE.Group();
      pGroup.position.set(
        side * lerp(handSpan * 0.95, 0.14, frac),
        0.015 - frac * 0.022,
        lerp(0.18, 0.56, frac)
      );

      const fMesh = new THREE.Mesh(
        buildCurvedFeatherGeometry(pWidth, pLen, 0.04, 0.20, false, side * -0.04 * (1 - frac)),
        flightFeatherMat
      );
      fMesh.castShadow = true;
      pGroup.add(fMesh);

      const tipGlowMesh = new THREE.Mesh(
        buildCurvedFeatherGeometry(pWidth * 1.01, pLen, 0.04, 0.20, true, side * -0.04 * (1 - frac)),
        featherGlowMat
      );
      pGroup.add(tipGlowMesh);

      const baseFanY = side * lerp(1.40, 0.32, frac);
      pGroup.rotation.y = baseFanY;
      wrist.add(pGroup);
      primaries.push({ group: pGroup, baseFanY, frac });
    }

    const tipAnchor = new THREE.Object3D();
    tipAnchor.position.set(side * (handSpan + 2.0), 0.16, 0.42);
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

  // A) Stage 1+: Graceful Sweeping Iridescent Crown Crest Plumes on the Head
  const evoCrestGroup = new THREE.Group();
  evoCrestGroup.visible = false;
  const evoCrestPlumes = [];
  [-1, 1].forEach((side) => {
    const outerPlume = new THREE.Mesh(buildCurvedFeatherGeometry(0.18, 1.42, -0.18, 0.24), evoAccentMat);
    outerPlume.position.set(side * 0.13, 0.23, -0.05);
    outerPlume.rotation.set(0.24, side * 0.24, side * -0.18);
    evoCrestGroup.add(outerPlume);
    evoCrestPlumes.push({ mesh: outerPlume, side, baseX: 0.24 });

    const innerPlume = new THREE.Mesh(buildCurvedFeatherGeometry(0.13, 0.98, -0.12, 0.16), evoRibbonMat);
    innerPlume.position.set(side * 0.07, 0.27, -0.02);
    innerPlume.rotation.set(0.36, side * 0.11, side * -0.08);
    evoCrestGroup.add(innerPlume);
    evoCrestPlumes.push({ mesh: innerPlume, side, baseX: 0.36 });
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
      const f = new THREE.Mesh(buildCurvedFeatherGeometry(0.34, 1.18 - k * 0.1, 0.04, 0.12), evoAccentMat);
      f.position.set(side * (0.28 + k * 0.36), lerp(0.28, 0.23, kf), 0.28 + k * 0.10);
      f.rotation.set(0.08, side * (0.32 + k * 0.14), side * 0.04);
      sg.add(f);
    }
    wing.shoulder.add(sg);
    evoShoulderGroups.push(sg);
  });

  // C) Stage 2+ (Twin) & Stage 4+ (Triple Phoenix): Articulated Flowing Tail Plumes with Iridescent Ocellus Tips!
  const evoTailStreamers = [];
  [
    { side: -1, offset: -0.34, len: 1.55, isCenter: false },
    { side: 1,  offset: 0.34,  len: 1.55, isCenter: false },
    { side: 0,  offset: 0,     len: 1.88, isCenter: true }
  ].forEach((spec) => {
    const seg1 = new THREE.Group();
    seg1.position.set(spec.offset, 0.02, 0.72);
    seg1.visible = false;

    const m1 = new THREE.Mesh(buildCurvedFeatherGeometry(0.18, spec.len, 0.03, 0.02), evoRibbonMat);
    seg1.add(m1);

    const seg2 = new THREE.Group();
    seg2.position.set(0, 0, spec.len * 0.90);
    const m2 = new THREE.Mesh(buildCurvedFeatherGeometry(0.16, spec.len * 0.94, 0.03, 0.04), evoRibbonMat);
    seg2.add(m2);

    const seg3 = new THREE.Group();
    seg3.position.set(0, 0, spec.len * 0.86);
    // Graceful curved peacock/phoenix ocellus feather-eye plume (replaces flat yellow octahedron!)
    const ocellusMesh = new THREE.Mesh(buildCurvedFeatherGeometry(0.56, 1.12, 0.04, 0.08), evoOcellusMat);
    seg3.add(ocellusMesh);

    seg2.add(seg3);
    seg1.add(seg2);
    tailPivot.add(seg1);
    evoTailStreamers.push({ ...spec, seg1, seg2, seg3 });
  });

  // D) Stage 7 (Celestial Seraph): Ethereal Feathered Spirit-Wings trailing softly behind physical wings!
  const evoSpiritWings = [];
  [-1, 1].forEach((side) => {
    const swGroup = new THREE.Group();
    swGroup.position.set(side * 0.72, 0.24, 0.14);
    swGroup.visible = false;
    for (let f = 0; f < 7; f++) {
      const frac = f / 6;
      const fLen = 3.5 - frac * 1.1;
      const plume = new THREE.Mesh(buildCurvedFeatherGeometry(0.48, fLen, 0.08, 0.28), evoSpiritWingMat);
      plume.position.set(side * (0.35 + (1 - frac) * 1.48), 0.12 * (1 - frac), 0.15 + frac * 0.45);
      plume.rotation.y = side * lerp(1.34, 0.42, frac);
      swGroup.add(plume);
    }
    bodyGroup.add(swGroup);
    evoSpiritWings.push({ group: swGroup, side });
  });

  // Visual Evolution Stage Palettes (Stage 0 = Realm I -> Stage 7 = Realm VIII)
  const EVO_PRESETS = [
    // Stage 0: Wild Sea-Raptor (Sunlit Sanctuary) — natural golden-eagle / osprey beauty
    {
      bodyTint: 0xffffff, bodyEmissive: 0x000000, bodyEmissiveInt: 0,
      headColor: 0xf7f1e6, maskColor: 0x2b3645,
      wingTint: 0xffffff, covertTint: 0xf4ede2, featherTint: 0xf0eae0, tailTint: 0xeae2d4,
      beakColor: 0x30343e, eyeColor: 0xe6a628,
      accentColor: 0xffe49c, accentEmissive: 0xffc660, ribbonColor: 0xfff0c8, haloColor: 0xffe59e
    },
    // Stage 1: Prism-Crested Mystic (Prism Dreamscape) — iridescent kingfisher-amethyst sheen
    {
      bodyTint: 0xcce8ff, bodyEmissive: 0x1a1242, bodyEmissiveInt: 0.18,
      headColor: 0xebf5ff, maskColor: 0x3b2475,
      wingTint: 0xc0e4ff, covertTint: 0xd0d8ff, featherTint: 0xd6ebff, tailTint: 0xdccdff,
      beakColor: 0x4c4275, eyeColor: 0x48fff0,
      accentColor: 0xff82ea, accentEmissive: 0xd442ff, ribbonColor: 0x62fff5, haloColor: 0xff8ef2
    },
    // Stage 2: Storm-Forged Sovereign (Ashen Bastion) — noble silver-frost gyrfalcon
    {
      bodyTint: 0xd2deea, bodyEmissive: 0x142232, bodyEmissiveInt: 0.22,
      headColor: 0xeaf2f8, maskColor: 0x222f40,
      wingTint: 0xd6e4f2, covertTint: 0xc8d8e8, featherTint: 0xd4e2ee, tailTint: 0xc8d8e6,
      beakColor: 0x7b92a8, eyeColor: 0x9ce8ff,
      accentColor: 0xd8f2ff, accentEmissive: 0x6ec4f0, ribbonColor: 0xc2eaff, haloColor: 0xbbe6ff
    },
    // Stage 3: Astral Voyager (Saturnine Drift) — deep sapphire-starlight falcon
    {
      bodyTint: 0xa0bfff, bodyEmissive: 0x13265e, bodyEmissiveInt: 0.34,
      headColor: 0xdeeeff, maskColor: 0x1c3270,
      wingTint: 0xaad0ff, covertTint: 0x8eb8ff, featherTint: 0xc4e6ff, tailTint: 0xb6d6ff,
      beakColor: 0x8ee6ff, eyeColor: 0x62faff,
      accentColor: 0x7ef8ff, accentEmissive: 0x38d8ff, ribbonColor: 0xa68eff, haloColor: 0x84f5ff
    },
    // Stage 4: Solar Phoenix (Crimson Caldera) — warm burnished copper-gold plumage
    {
      bodyTint: 0xffcca0, bodyEmissive: 0x5c1906, bodyEmissiveInt: 0.42,
      headColor: 0xffe8c2, maskColor: 0x5c1d14,
      wingTint: 0xffbc7a, covertTint: 0xffa65c, featherTint: 0xffd292, tailTint: 0xffab62,
      beakColor: 0xffcf5c, eyeColor: 0xfff08a,
      accentColor: 0xffd86b, accentEmissive: 0xff6e1a, ribbonColor: 0xffa44d, haloColor: 0xffc854
    },
    // Stage 5: Rift Weaver (Phantasm Wormhole) — ultraviolet & neon-cyan cosmos plumage
    {
      bodyTint: 0xaceaff, bodyEmissive: 0x32115e, bodyEmissiveInt: 0.44,
      headColor: 0xebfcff, maskColor: 0x2a125c,
      wingTint: 0x94f0ff, covertTint: 0xb28eff, featherTint: 0xd0f2ff, tailTint: 0xe0b2ff,
      beakColor: 0x72f8ff, eyeColor: 0x5effea,
      accentColor: 0x62fcff, accentEmissive: 0xff48d8, ribbonColor: 0xff7ae8, haloColor: 0x5efcff
    },
    // Stage 6: Tide Weaver (Abyssal Deep) — pelagic kingfisher turquoise & nacre pearl
    {
      bodyTint: 0x80f2e8, bodyEmissive: 0x093e5e, bodyEmissiveInt: 0.40,
      headColor: 0xe4fefb, maskColor: 0x0b3a59,
      wingTint: 0x5ee6e0, covertTint: 0x48c9d4, featherTint: 0xc8fcf6, tailTint: 0x9af2ff,
      beakColor: 0xffe296, eyeColor: 0x6effea,
      accentColor: 0xffe38f, accentEmissive: 0x22e8d8, ribbonColor: 0x72f8ff, haloColor: 0x8cfcf0
    },
    // Stage 7: Celestial Seraph (Astral Infinite) — sunlit alabaster swan-eagle & warm gold
    {
      bodyTint: 0xfffaf0, bodyEmissive: 0x4c3d1a, bodyEmissiveInt: 0.36,
      headColor: 0xffffff, maskColor: 0xd4b264,
      wingTint: 0xfff9ea, covertTint: 0xf7e6be, featherTint: 0xfff7e0, tailTint: 0xfff2cf,
      beakColor: 0xffe38a, eyeColor: 0xfff5c4,
      accentColor: 0xfff5c8, accentEmissive: 0xffda75, ribbonColor: 0xdcfbff, haloColor: 0xfff4c2
    }
  ];

  let currentEvolutionStage = 0;

  function setEvolutionStage(stageIdx) {
    const s = clamp(Math.floor(stageIdx), 0, EVO_PRESETS.length - 1);
    currentEvolutionStage = s;
    const p = EVO_PRESETS[s];

    bodyMat.color.setHex(p.bodyTint);
    bodyMat.emissive.setHex(p.bodyEmissive);
    bodyMat.emissiveIntensity = p.bodyEmissiveInt;
    bodyMat.metalness = 0.06 + s * 0.04;

    headPlumageMat.color.setHex(p.headColor);
    darkMaskMat.color.setHex(p.maskColor);
    wingAirfoilMat.color.setHex(p.wingTint);
    wingAirfoilMat.emissive.setHex(p.bodyEmissive);
    wingAirfoilMat.emissiveIntensity = p.bodyEmissiveInt * 0.78;
    covertFeatherMat.color.setHex(p.covertTint || p.wingTint);
    covertFeatherMat.emissive.setHex(p.bodyEmissive);
    covertFeatherMat.emissiveIntensity = p.bodyEmissiveInt * 0.65;
    flightFeatherMat.color.setHex(p.featherTint);
    tailFeatherMat.color.setHex(p.tailTint);
    beakHornMat.color.setHex(p.beakColor);
    beakHornMat.metalness = 0.16 + s * 0.06;
    eyeOuterMat.color.setHex(p.eyeColor);
    eyeOuterMat.emissive.setHex(p.eyeColor);
    eyeOuterMat.emissiveIntensity = s >= 2 ? 0.38 + s * 0.10 : 0.12;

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

    evoCrestGroup.visible = s >= 1;
    evoCrestGroup.scale.setScalar(s >= 4 ? 1.24 : s >= 2 ? 1.1 : 0.96);

    evoShoulderGroups.forEach((sg) => {
      sg.visible = s >= 2;
      sg.scale.setScalar(s >= 4 ? 1.16 : 1.0);
    });

    evoTailStreamers.forEach((ts) => {
      ts.seg1.visible = ts.isCenter ? s >= 4 : s >= 2;
      const lenScale = s >= 4 ? 1.22 : 1.0;
      ts.seg1.scale.set(1, 1, lenScale);
    });

    evoSpiritWings.forEach(({ group }) => {
      group.visible = s >= 7;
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
    const speedNorm = clamp(speed / tier.cruiseSpeed, 0.5, 2.3);
    const liftLoad = clamp(speedNorm * 0.075 + Math.abs(roll) * 0.14, 0, 0.28) * (1 - diveBlend * 0.85);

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
      const breath = Math.sin(glideCycle) * 0.045;
      const calmBeatEnv = Math.pow(Math.max(0, Math.sin(elapsed * 0.48)), 10);
      const calmBeat = calmBeatEnv * Math.sin(elapsed * 6.4);

      shFlapZ = 0.09 + breath - calmBeat * 0.34;
      shProtractY = 0.05 - calmBeat * 0.07;
      shTwistX = 0.04 + calmBeat * 0.08;

      elFlexZ = -0.04 + liftLoad - calmBeat * 0.26 + Math.sin(glideCycle - 0.5) * 0.03;
      elFoldY = 0.06 + Math.max(0, -calmBeat) * 0.16;

      wrFlexZ = 0.05 + liftLoad * 1.4 - calmBeat * 0.32;
      wrFoldY = 0.08 + Math.max(0, -calmBeat) * 0.2;

      bodyBobY = calmBeat * 0.1;
      bodyPitchBob = -calmBeat * 0.025;
    }

    const d = diveBlend;
    const finalShZ = lerp(shFlapZ, -0.14, d);
    const finalShY = lerp(shProtractY, 0.72, d);
    const finalShX = lerp(shTwistX, -0.16, d);

    const finalElZ = lerp(elFlexZ, -0.24, d);
    const finalElY = lerp(elFoldY, 0.62, d);

    const finalWrZ = lerp(wrFlexZ, -0.16, d);
    const finalWrY = lerp(wrFoldY, 0.48, d);

    const rollTrim = clamp(yawVel * 0.045, -0.09, 0.09);

    rightWing.shoulder.rotation.set(finalShX, -finalShY, finalShZ - rollTrim);
    leftWing.shoulder.rotation.set(finalShX, finalShY, -finalShZ - rollTrim);

    rightWing.elbow.rotation.set(0, -finalElY, finalElZ);
    leftWing.elbow.rotation.set(0, finalElY, -finalElZ);

    rightWing.wrist.rotation.set(0, -finalWrY, finalWrZ);
    leftWing.wrist.rotation.set(0, finalWrY, -finalWrZ);

    const alulaFlare = clamp((flapTimer > 0 ? 0.26 : 0) + Math.max(0, pitchVel) * 0.2, 0, 0.38) * (1 - d);
    rightWing.alulaPivot.rotation.set(-alulaFlare, 0, alulaFlare * 0.7);
    leftWing.alulaPivot.rotation.set(-alulaFlare, 0, -alulaFlare * 0.7);

    const splayExtra = (flapTimer > 0 ? 0.08 : 0) + liftLoad * 0.2;
    const microFlutter = Math.sin(elapsed * (15 + speedNorm * 6)) * 0.015 * speedNorm;
    for (let i = 0; i < rightWing.primaries.length; i++) {
      const rp = rightWing.primaries[i];
      const lp = leftWing.primaries[i];
      const tipCurl = (1 - rp.frac) * (0.14 + liftLoad * 0.85) * (1 - d * 0.85) + microFlutter * (1 - rp.frac);
      const fanSweep = lerp(rp.baseFanY + splayExtra * (1 - rp.frac), 0.16 + rp.frac * 0.1, d * 0.78);
      rp.group.rotation.y = fanSweep;
      rp.group.rotation.x = -tipCurl;
      lp.group.rotation.y = -fanSweep;
      lp.group.rotation.x = -tipCurl;
    }

    const fanSpread = lerp(0.46 + Math.abs(roll) * 0.28 + Math.max(0, pitchVel) * 0.18, 0.14, d);
    tailPivot.rotation.x = clamp(-pitchVel * 0.24 - d * 0.1, -0.38, 0.36);
    tailPivot.rotation.z = clamp(roll * 0.32, -0.4, 0.4);
    for (let i = 0; i < tailFeathers.length; i++) {
      const tf = tailFeathers[i];
      tf.pivot.rotation.y = tf.norm * fanSpread;
      tf.pivot.rotation.x = Math.sin(elapsed * 9 + i * 0.7) * 0.018 * speedNorm;
    }

    headPivot.rotation.y = damp(headPivot.rotation.y, clamp(yawVel * 0.26, -0.42, 0.42), 7, dt);
    headPivot.rotation.x = damp(headPivot.rotation.x, clamp(pitchVel * 0.16 + d * 0.12, -0.28, 0.28), 7, dt);
    headPivot.rotation.z = damp(headPivot.rotation.z, clamp(-roll * 0.35, -0.35, 0.35), 6, dt);

    feetGroup.rotation.x = lerp(0.05 + (flapTimer > 0 ? -0.14 : 0), 0.22, d);

    bodyGroup.position.y = bodyBobY;
    bodyGroup.rotation.x = bodyPitchBob;
    bodyGroup.rotation.z = info.barrelSpin || 0;

    if (currentEvolutionStage >= 1) {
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

    if (currentEvolutionStage >= 7) {
      const spiritFlap = Math.sin(elapsed * 3.4) * 0.16 + finalShZ * 0.62;
      evoSpiritWingMat.opacity = 0.18 + 0.09 * Math.sin(elapsed * 4.2) + flapTimer * 0.12;
      for (let i = 0; i < evoSpiritWings.length; i++) {
        const sw = evoSpiritWings[i];
        sw.group.rotation.z = sw.side * spiritFlap + sw.side * 0.22;
        sw.group.rotation.y = -sw.side * (0.28 + d * 0.45);
      }
    }

    // Subtle sunlit feather-tip glow (clean & elegant — lets individual sculpted feathers shine!)
    const glowPulse = 0.90 + 0.10 * Math.sin(elapsed * (3.2 + tierIndex));
    const boostExtra = flapTimer * 0.35 + d * 0.2 + currentEvolutionStage * 0.08;
    const targetGlowCol = currentEvolutionStage >= 1
      ? tier.glowColor.clone().lerp(evoAccentMat.emissive, 0.45)
      : tier.glowColor;
    featherGlowMat.emissive.lerp(targetGlowCol, 1 - Math.exp(-3.2 * dt));
    featherGlowMat.emissiveIntensity = (0.35 + tierIndex * 0.28 + boostExtra) * glowPulse;
    featherGlowMat.opacity = clamp(0.24 + tierIndex * 0.12 + boostExtra * 0.14, 0.2, 0.72);

    tipGlowMat.color.copy(targetGlowCol);
    tipGlowMat.opacity = clamp(0.06 + tierIndex * 0.05 + boostExtra * 0.08, 0.05, 0.26);
    const glowScale = 0.85 + tierIndex * 0.16 + boostExtra * 0.25;
    leftTipGlow.scale.set(glowScale, glowScale, 1);
    rightTipGlow.scale.set(glowScale, glowScale, 1);

    const sonicFactor =
      tierIndex >= 2 ? smoothstep(tier.cruiseSpeed * 1.18, tier.maxSpeed * 1.06, speed) : 0;
    machMat.uniforms.uTime.value = elapsed;
    machMat.uniforms.uOpacity.value = damp(
      machMat.uniforms.uOpacity.value,
      sonicFactor * (tierIndex >= 3 ? 0.34 : 0.20),
      6,
      dt
    );
    machCone.visible = machMat.uniforms.uOpacity.value > 0.015;
  }

  return {
    root,
    bodyGroup,
    leftWing,
    rightWing,
    tailPivot,
    featherGlowMat,
    tipGlowMat,
    auraTex,
    machCone,
    machMat,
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
