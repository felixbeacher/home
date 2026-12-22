(function (G) {
  const { clamp, lerp, smoothstep, damp } = G;

/* ============================================================================
   PROCEDURAL REALISTIC FEATHER & PLUMAGE TEXTURES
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

  // Neutral bright base so vertex colors & material tint blend naturally
  ctx.fillStyle = '#dcd9d2';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, size, size);

  const rows = 26;
  const cols = 18;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = -1; r <= rows + 1; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * colW + offset;
      const cy = r * rowH;
      const fw = colW * 0.62;
      const fh = rowH * 1.42;

      // Soft shadow beneath each overlapping contour feather
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + fh * 0.14, fw * 1.02, fh * 0.92, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(26, 22, 20, 0.24)';
      ctx.fill();

      // Feather vane gradient (warm light edge, deeper core)
      const grad = ctx.createRadialGradient(cx, cy - fh * 0.12, fw * 0.1, cx, cy, fh);
      const tone = 212 + ((r * 13 + c * 29) % 24);
      grad.addColorStop(0, `rgb(${tone}, ${tone - 3}, ${tone - 8})`);
      grad.addColorStop(0.75, `rgb(${tone - 22}, ${tone - 25}, ${tone - 28})`);
      grad.addColorStop(1, `rgb(${tone + 18}, ${tone + 14}, ${tone + 8})`);

      ctx.beginPath();
      ctx.ellipse(cx, cy, fw, fh * 0.88, 0, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle barb lines & rachis shaft
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.35)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy - fh * 0.72);
      ctx.lineTo(cx, cy + fh * 0.75);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(40, 35, 32, 0.14)';
      ctx.lineWidth = 0.7;
      for (let b = -3; b <= 3; b++) {
        const by = cy + b * (fh * 0.18);
        ctx.beginPath();
        ctx.moveTo(cx, by - 2);
        ctx.lineTo(cx + fw * 0.78, by + 3);
        ctx.moveTo(cx, by - 2);
        ctx.lineTo(cx - fw * 0.78, by + 3);
        ctx.stroke();
      }
      ctx.restore();

      // Matching bump relief
      const bGrad = bctx.createRadialGradient(cx, cy - fh * 0.1, fw * 0.08, cx, cy, fh);
      bGrad.addColorStop(0, '#dedede');
      bGrad.addColorStop(0.8, '#8a8a8a');
      bGrad.addColorStop(1, '#343434');
      bctx.beginPath();
      bctx.ellipse(cx, cy, fw, fh * 0.88, 0, 0, Math.PI * 2);
      bctx.fillStyle = bGrad;
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.2, 2.2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.2, 2.2);

  return { map, bumpMap };
}

function createFlightFeatherTexture() {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Natural dark-to-light plumage gradient along the flight feather
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#d8d2c6');   // Base near wing covert
  grad.addColorStop(0.45, '#7e7974');  // Mid-vane slate-umber
  grad.addColorStop(0.78, '#464a54');  // Deep outer vane
  grad.addColorStop(1.0, '#2c323d');   // Dark aerodynamic tip
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine diagonal feather barbules radiating from central rachis
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.16)';
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 4) {
    ctx.beginPath();
    ctx.moveTo(w * 0.44, y);
    ctx.lineTo(w, y + 18);
    ctx.moveTo(w * 0.44, y);
    ctx.lineTo(0, y + 16);
    ctx.stroke();
  }

  // Subtle dark barring (classic hawk / sea-eagle feather banding!)
  ctx.fillStyle = 'rgba(20, 22, 28, 0.16)';
  for (let band = 0; band < 7; band++) {
    ctx.fillRect(0, 68 + band * 58, w, 16);
  }

  // Crisp ivory-cream central quill shaft (rachis)
  const shaftGrad = ctx.createLinearGradient(0, 0, 0, h);
  shaftGrad.addColorStop(0, 'rgba(255, 248, 232, 0.92)');
  shaftGrad.addColorStop(0.7, 'rgba(232, 224, 210, 0.65)');
  shaftGrad.addColorStop(1, 'rgba(180, 175, 165, 0.2)');
  ctx.strokeStyle = shaftGrad;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(w * 0.44, 0);
  ctx.lineTo(w * 0.48, h);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ============================================================================
   CUSTOM SCULPTED AVIAN GEOMETRY BUILDERS
   ============================================================================ */

/**
 * Smooth anatomically lofted avian torso with keeled sternum, rounded back,
 * slender waist, and natural top-to-bottom plumage vertex coloring.
 */
function buildAvianTorsoGeometry() {
  // Seamless anatomical loft from skull base (-Z) through arched neck, keeled chest, and slender tail base (+Z)
  const stations = [
    { z: -2.22, rx: 0.23, ryTop: 0.22, ryBot: 0.22, yc: 0.36, neckBlend: 1.0 },
    { z: -1.94, rx: 0.28, ryTop: 0.25, ryBot: 0.26, yc: 0.31, neckBlend: 0.88 },
    { z: -1.64, rx: 0.38, ryTop: 0.31, ryBot: 0.36, yc: 0.20, neckBlend: 0.45 },
    { z: -1.26, rx: 0.56, ryTop: 0.39, ryBot: 0.50, yc: 0.10, neckBlend: 0.12 },
    { z: -0.82, rx: 0.68, ryTop: 0.45, ryBot: 0.59, yc: 0.04, neckBlend: 0.0 },
    { z: -0.32, rx: 0.72, ryTop: 0.48, ryBot: 0.61, yc: 0.02, neckBlend: 0.0 },
    { z:  0.26, rx: 0.64, ryTop: 0.44, ryBot: 0.50, yc: 0.03, neckBlend: 0.0 },
    { z:  0.86, rx: 0.48, ryTop: 0.33, ryBot: 0.35, yc: 0.04, neckBlend: 0.0 },
    { z:  1.38, rx: 0.30, ryTop: 0.20, ryBot: 0.20, yc: 0.04, neckBlend: 0.0 },
    { z:  1.78, rx: 0.16, ryTop: 0.10, ryBot: 0.09, yc: 0.04, neckBlend: 0.0 }
  ];

  const radialSegs = 22;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  // Realistic sea-eagle / peregrine-inspired warm natural plumage palette
  const colBack = new THREE.Color(0x364454);    // Deep oceanic slate-charcoal mantle
  const colFlank = new THREE.Color(0x6b5d56);   // Warm umber-taupe flank blend
  const colChest = new THREE.Color(0xf4ede0);   // Sunlit warm cream-ivory chest & neck
  const colTmp = new THREE.Color();

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    const vCoord = s / (stations.length - 1);
    for (let r = 0; r <= radialSegs; r++) {
      const uCoord = r / radialSegs;
      const theta = uCoord * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Keeled sternum pinch on the bottom half (sinT < 0), relaxing into rounded neck up front
      let x = cosT * st.rx;
      let y;
      if (sinT >= 0) {
        y = st.yc + sinT * st.ryTop;
      } else {
        const keel = Math.pow(-sinT, lerp(0.82, 1.0, st.neckBlend));
        x *= 1.0 - keel * 0.14 * (1.0 - st.neckBlend);
        y = st.yc - keel * st.ryBot;
      }

      positions.push(x, y, st.z);
      uvs.push(uCoord, vCoord);

      // Smooth anatomical countershading (dark dorsal mantle -> warm flank -> cream belly -> pale sea-eagle neck)
      if (sinT > 0.12) {
        colTmp.copy(colFlank).lerp(colBack, smoothstep(0.12, 0.65, sinT));
      } else {
        colTmp.copy(colChest).lerp(colFlank, smoothstep(-0.35, 0.18, sinT));
      }
      if (st.neckBlend > 0) {
        // Keep a narrow dark nape ridge blending cleanly from the falcon crown while pale throat wraps the neck
        const napeMask = smoothstep(0.55, 0.95, sinT) * (1.0 - st.neckBlend * 0.55);
        colTmp.lerp(colChest, st.neckBlend * (1.0 - napeMask * 0.65));
      } else if (vCoord < 0.45 && sinT < 0.25) {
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
      // Outward-facing CCW winding so the feathered mantle renders solid from every angle
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Close front (inside skull) & rear (tail base) caps cleanly with outward normals
  const frontCenter = positions.length / 3;
  positions.push(0, 0.36, -2.28);
  uvs.push(0.5, 0);
  colors.push(colChest.r, colChest.g, colChest.b);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(frontCenter, r + 1, r);
  }

  const backCenter = positions.length / 3;
  const lastRingStart = (stations.length - 1) * ringStride;
  positions.push(0, 0.04, 1.84);
  uvs.push(0.5, 1);
  colors.push(colBack.r, colBack.g, colBack.b);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(backCenter, lastRingStart + r, lastRingStart + r + 1);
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
 * Smooth cambered avian wing airfoil section spanning from root (x=0) to span (x=side*spanLen).
 */
function buildWingAirfoilGeometry(side, spanLen, rootChord, tipChord, rootThick, tipThick, sweepZ) {
  const spanSegs = 8;
  const chordPts = 14; // around airfoil cross-section
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const colTop = new THREE.Color(0x3a4959);
  const colEdge = new THREE.Color(0x5d5752);
  const colUnder = new THREE.Color(0xebe3d4);
  const colTmp = new THREE.Color();

  for (let s = 0; s <= spanSegs; s++) {
    const t = s / spanSegs;
    const x = side * t * spanLen;
    const chord = lerp(rootChord, tipChord, t);
    const thick = lerp(rootThick, tipThick, t);
    const zLead = t * sweepZ;
    const archY = Math.sin(t * Math.PI) * 0.04;

    for (let c = 0; c <= chordPts; c++) {
      const u = c / chordPts; // 0 = trailing edge top -> 0.5 = leading edge -> 1.0 = trailing edge bottom
      const isTop = u <= 0.5;
      // Parameter p from 0 (leading edge) to 1 (trailing edge)
      const p = isTop ? 1.0 - u * 2.0 : (u - 0.5) * 2.0;

      // Realistic cambered bird wing airfoil equation (thick rounded leading edge, concave underwing)
      const camber = Math.sin(p * Math.PI) * chord * 0.095;
      const halfThick = thick * (1.15 * Math.sqrt(Math.max(0.0001, p)) * (1.0 - p) * (1.35 - 0.35 * p));
      const y = archY + camber + (isTop ? halfThick : -halfThick * 0.52);
      const z = zLead + p * chord;

      positions.push(x, y, z);
      uvs.push(t, u);

      if (isTop) {
        colTmp.copy(colTop).lerp(colEdge, p * 0.45);
      } else {
        colTmp.copy(colUnder).lerp(colEdge, (1.0 - p) * 0.22);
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
        indices.push(a, d, b);
        indices.push(b, d, e);
      } else {
        indices.push(a, b, d);
        indices.push(b, e, d);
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
 * Curved tapered single flight feather geometry extending along +Z (length) with gentle camber & arch.
 */
function buildCurvedFeatherGeometry(width, length, curveDown = 0.08, tipCurveUp = 0.06, isGlowTipOnly = false) {
  const segsL = 7;
  const segsW = 2;
  const positions = [];
  const uvs = [];
  const indices = [];

  const startFrac = isGlowTipOnly ? 0.62 : 0.0;

  for (let i = 0; i <= segsL; i++) {
    const tLocal = i / segsL;
    const t = lerp(startFrac, 1.0, tLocal);
    // Natural tapered feather vane outline (fuller mid-blade, rounded/emarginated tip)
    const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI) * (1.0 - 0.18 * t);
    const halfW = Math.max(0.012, width * 0.5 * widthProfile);
    const z = t * length;
    const yArch = Math.sin(t * Math.PI) * -curveDown + Math.pow(t, 3.2) * tipCurveUp;

    for (let j = 0; j <= segsW; j++) {
      const wFrac = j / segsW; // 0, 0.5, 1
      const x = (wFrac - 0.5) * 2.0 * halfW;
      // Subtle convex cross-section along central quill
      const yQuill = (1.0 - Math.abs(wFrac - 0.5) * 2.0) * 0.018 * (1.0 - t * 0.6);
      positions.push(x, yArch + yQuill + (isGlowTipOnly ? 0.006 : 0), z);
      uvs.push(wFrac, t);
    }
  }

  const stride = segsW + 1;
  for (let i = 0; i < segsL; i++) {
    for (let j = 0; j < segsW; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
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
  const segs = 9;
  const radial = 8;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -t * 0.88;
    const yCenter = -Math.pow(t, 2.35) * 0.34;
    const rx = (1.0 - Math.pow(t, 0.92)) * 0.165 + 0.006;
    const ry = (1.0 - Math.pow(t, 0.85)) * 0.185 + 0.006;

    for (let r = 0; r <= radial; r++) {
      const a = (r / radial) * Math.PI * 2;
      const vx = Math.cos(a) * rx;
      // Flatter lower cutting edge (tomia), arched dorsal ridge (culmen)
      const vy = yCenter + (Math.sin(a) > 0 ? Math.sin(a) * ry : Math.sin(a) * ry * 0.45);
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
      // Outward-facing CCW winding for the hooked beak
      indices.push(a, c, b);
      indices.push(b, c, d);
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
  const flightFeatherTex = createFlightFeatherTexture();

  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.035,
    roughness: 0.64,
    metalness: 0.05
  });

  const headPlumageMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee3, // Noble osprey / sea-eagle pale crown & face
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.02,
    roughness: 0.62,
    metalness: 0.04
  });

  const darkMaskMat = new THREE.MeshStandardMaterial({
    color: 0x2b3644, // Peregrine / osprey eye-stripe & crown mantle
    map: plumageMap,
    roughness: 0.58,
    metalness: 0.06
  });

  const wingAirfoilMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: plumageMap,
    bumpMap: plumageBump,
    bumpScale: 0.03,
    roughness: 0.56,
    metalness: 0.06,
    side: THREE.DoubleSide
  });

  const flightFeatherMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0d5,
    map: flightFeatherTex,
    roughness: 0.54,
    metalness: 0.07,
    side: THREE.DoubleSide
  });

  const tailFeatherMat = new THREE.MeshStandardMaterial({
    color: 0xd9d2c5,
    map: flightFeatherTex,
    roughness: 0.56,
    metalness: 0.06,
    side: THREE.DoubleSide
  });

  const beakHornMat = new THREE.MeshStandardMaterial({
    color: 0x3b3d46, // Realistic dark slate-horn raptor beak
    roughness: 0.28,
    metalness: 0.16
  });

  const cereGoldMat = new THREE.MeshStandardMaterial({
    color: 0xe8ad38, // Golden cere & avian feet scales
    roughness: 0.42,
    metalness: 0.08
  });

  const talonMat = new THREE.MeshStandardMaterial({
    color: 0x1d1e24,
    roughness: 0.25,
    metalness: 0.2
  });

  // Dynamic glowing feather tips material (blends seamlessly onto primary tips & tail!)
  const featherGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff1c9,
    emissive: 0xffd275,
    emissiveIntensity: 0.4,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide
  });

  // 1. Sculpted Organic Torso + Seamless Integrated Neck (zero separate cylinder / cap / plug!)
  const torsoMesh = new THREE.Mesh(buildAvianTorsoGeometry(), bodyMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyGroup.add(torsoMesh);

  // 2. Articulated Raptor Head nested seamlessly onto the lofted neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.34, -2.14);
  bodyGroup.add(headPivot);

  // Cranium (organic stretched smooth sphere)
  const skullGeo = new THREE.SphereGeometry(0.36, 18, 14);
  skullGeo.scale(0.88, 0.84, 1.24);
  const skull = new THREE.Mesh(skullGeo, headPlumageMat);
  skull.position.set(0, 0.04, -0.14);
  skull.castShadow = true;
  headPivot.add(skull);

  // Dark falcon/osprey crown cap & aerodynamic eye-mask stripe
  const crownGeo = new THREE.SphereGeometry(0.355, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
  crownGeo.scale(0.89, 0.86, 1.26);
  const crown = new THREE.Mesh(crownGeo, darkMaskMat);
  crown.position.set(0, 0.06, -0.11);
  headPivot.add(crown);

  // Sculpted eagle brow ridges + glossy iris eyes + catchlights
  const eyeOuterMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.2, metalness: 0.1 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.06, metalness: 0.3 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  [-1, 1].forEach((side) => {
    // Supraorbital brow ridge
    const browGeo = new THREE.BoxGeometry(0.08, 0.055, 0.24);
    const brow = new THREE.Mesh(browGeo, darkMaskMat);
    brow.position.set(side * 0.26, 0.14, -0.26);
    brow.rotation.z = side * -0.32;
    brow.rotation.y = side * 0.18;
    headPivot.add(brow);

    // Iris + glossy pupil + specular catchlight
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), eyeOuterMat);
    iris.position.set(side * 0.255, 0.075, -0.28);
    headPivot.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), pupilMat);
    pupil.position.set(side * 0.285, 0.075, -0.295);
    headPivot.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), glintMat);
    glint.position.set(side * 0.312, 0.095, -0.325);
    headPivot.add(glint);

    // Swept aerodynamic nape hackles hugging the upper neck
    const hackle = new THREE.Mesh(buildCurvedFeatherGeometry(0.1, 0.46, 0.04, 0.01), darkMaskMat);
    hackle.position.set(side * 0.09, 0.17, 0.06);
    hackle.rotation.set(-0.18, side * 0.14, 0);
    headPivot.add(hackle);
  });

  // Golden fleshy cere at beak base + curved hooked raptor beak
  const cere = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8), cereGoldMat);
  cere.scale.set(0.95, 0.85, 0.9);
  cere.position.set(0, 0.02, -0.52);
  headPivot.add(cere);

  const upperBeak = new THREE.Mesh(buildRaptorBeakGeometry(), beakHornMat);
  upperBeak.position.set(0, 0.02, -0.52);
  headPivot.add(upperBeak);

  const lowerBeakGeo = new THREE.ConeGeometry(0.105, 0.44, 6);
  lowerBeakGeo.rotateX(-Math.PI * 0.5);
  const lowerBeak = new THREE.Mesh(lowerBeakGeo, beakHornMat);
  lowerBeak.position.set(0, -0.055, -0.72);
  headPivot.add(lowerBeak);

  // 3. Tucked Avian Legs & Curved Talons under rear belly
  const feetGroup = new THREE.Group();
  feetGroup.position.set(0, -0.34, 0.65);
  bodyGroup.add(feetGroup);

  [-1, 1].forEach((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.22, 0, 0);

    const thigh = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 8), bodyMat);
    thigh.rotation.x = Math.PI * 0.38;
    leg.add(thigh);

    const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.38, 6), cereGoldMat);
    tarsus.rotation.x = Math.PI * 0.46;
    tarsus.position.set(0, -0.06, 0.28);
    leg.add(tarsus);

    // Three curled dark talons
    for (let t = -1; t <= 1; t++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.18, 5), talonMat);
      claw.position.set(t * 0.042, -0.1, 0.48);
      claw.rotation.x = Math.PI * 0.68;
      leg.add(claw);
    }
    feetGroup.add(leg);
  });

  // 4. Articulated 11-Feather Fan Tail (spreads wide on climbs/turns, narrows on dive!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.05, 1.54);
  bodyGroup.add(tailPivot);

  const tailFeathers = [];
  const tailCount = 11;
  for (let i = 0; i < tailCount; i++) {
    const norm = (i / (tailCount - 1)) * 2 - 1; // -1..+1
    const absN = Math.abs(norm);
    const fLen = 2.05 - absN * absN * 0.32;
    const fWidth = 0.34 - absN * 0.04;
    const fPivot = new THREE.Group();
    fPivot.position.set(norm * 0.14, -absN * 0.02, 0);

    const mesh = new THREE.Mesh(buildCurvedFeatherGeometry(fWidth, fLen, 0.06, 0.04), tailFeatherMat);
    mesh.castShadow = true;
    fPivot.add(mesh);

    // Subtle luminous outer feather tips on the tail fan
    const glowTip = new THREE.Mesh(buildCurvedFeatherGeometry(fWidth * 0.96, fLen, 0.06, 0.04, true), featherGlowMat);
    fPivot.add(glowTip);

    tailPivot.add(fPivot);
    tailFeathers.push({ pivot: fPivot, norm });
  }

  // 5. True 3-Segment Articulated Feathered Wings (Shoulder -> Elbow/Forearm -> Wrist/Hand)
  function buildRealisticWing(side) {
    // side: +1 = Right Wing (+X), -1 = Left Wing (-X)
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.56, 0.16, -0.48);

    // INNER WING (Humerus / Scapulars): length 1.55
    const innerSpan = 1.58;
    const innerFoil = new THREE.Mesh(
      buildWingAirfoilGeometry(side, innerSpan, 1.38, 1.18, 0.24, 0.16, 0.16),
      wingAirfoilMat
    );
    innerFoil.castShadow = true;
    innerFoil.receiveShadow = true;
    shoulder.add(innerFoil);

    // Inner secondary feathers trailing smoothly from inner wing
    for (let s = 0; s < 5; s++) {
      const frac = (s + 0.4) / 5;
      const secLen = 1.15 - frac * 0.08;
      const sec = new THREE.Mesh(buildCurvedFeatherGeometry(0.38, secLen, 0.07, 0.02), flightFeatherMat);
      sec.position.set(side * (0.2 + frac * (innerSpan - 0.15)), -0.01, 0.72 + frac * 0.12);
      sec.rotation.y = side * (-0.06 - frac * 0.06);
      sec.castShadow = true;
      shoulder.add(sec);
    }

    // ELBOW / FOREARM PIVOT (Ulna/Radius): length 1.52
    const elbow = new THREE.Group();
    elbow.position.set(side * innerSpan, 0.02, 0.16);
    shoulder.add(elbow);

    const midSpan = 1.52;
    const midFoil = new THREE.Mesh(
      buildWingAirfoilGeometry(side, midSpan, 1.16, 0.84, 0.16, 0.11, 0.18),
      wingAirfoilMat
    );
    midFoil.castShadow = true;
    midFoil.receiveShadow = true;
    elbow.add(midFoil);

    // Outer secondary remiges along the forearm
    for (let s = 0; s < 5; s++) {
      const frac = s / 4;
      const secLen = 1.12 - frac * 0.16;
      const sec = new THREE.Mesh(buildCurvedFeatherGeometry(0.35, secLen, 0.06, 0.03), flightFeatherMat);
      sec.position.set(side * (0.14 + frac * (midSpan - 0.18)), -0.01, 0.68 + frac * 0.08);
      sec.rotation.y = side * (-0.12 - frac * 0.1);
      sec.castShadow = true;
      elbow.add(sec);
    }

    // WRIST / HAND PIVOT (Manus) + Alula + 8 Slotted Curved Primary Flight Feathers!
    const wrist = new THREE.Group();
    wrist.position.set(side * midSpan, 0.01, 0.18);
    elbow.add(wrist);

    const handSpan = 0.92;
    const handFoil = new THREE.Mesh(
      buildWingAirfoilGeometry(side, handSpan, 0.82, 0.34, 0.11, 0.05, 0.22),
      wingAirfoilMat
    );
    handFoil.castShadow = true;
    wrist.add(handFoil);

    // Alula (thumb feather cluster on leading edge of wrist — flares during slow climbs!)
    const alulaPivot = new THREE.Group();
    alulaPivot.position.set(side * 0.12, 0.04, 0.02);
    const alulaMesh = new THREE.Mesh(buildCurvedFeatherGeometry(0.16, 0.58, 0.02, 0.05), darkMaskMat);
    alulaMesh.rotation.y = side * 1.12;
    alulaPivot.add(alulaMesh);
    wrist.add(alulaPivot);

    // 8 Distinct Overlapping Curved Primary Flight Feathers (soaring eagle slotted tips!)
    const primaries = [];
    const pCount = 8;
    for (let p = 0; p < pCount; p++) {
      const frac = p / (pCount - 1); // 0 = outermost leading primary, 1 = innermost primary
      const pLen = (2.15 - Math.abs(frac - 0.26) * 0.88) * (1.0 - frac * 0.18);
      const pWidth = 0.27 - (1.0 - frac) * 0.05;

      const pGroup = new THREE.Group();
      pGroup.position.set(
        side * lerp(handSpan * 0.94, 0.16, frac),
        0.01 - frac * 0.02,
        lerp(0.18, 0.56, frac)
      );

      // Build feather extending along +Z, then orient outward toward wingtip (+X or -X)
      const fMesh = new THREE.Mesh(buildCurvedFeatherGeometry(pWidth, pLen, 0.04, 0.18), flightFeatherMat);
      fMesh.castShadow = true;
      pGroup.add(fMesh);

      // Glowing luminous feather tip overlay
      const tipGlowMesh = new THREE.Mesh(
        buildCurvedFeatherGeometry(pWidth * 1.02, pLen, 0.04, 0.18, true),
        featherGlowMat
      );
      pGroup.add(tipGlowMesh);

      // Fan angle: outermost primary points nearly straight out along wingtip, progressively sweeping back!
      const baseFanY = side * lerp(1.38, 0.34, frac);
      pGroup.rotation.y = baseFanY;
      wrist.add(pGroup);
      primaries.push({ group: pGroup, baseFanY, frac });
    }

    // Exact wingtip anchor for ribbon trail & glow halo
    const tipAnchor = new THREE.Object3D();
    tipAnchor.position.set(side * (handSpan + 1.88), 0.14, 0.42);
    wrist.add(tipAnchor);

    bodyGroup.add(shoulder);
    return { shoulder, elbow, wrist, alulaPivot, primaries, tipAnchor };
  }

  const rightWing = buildRealisticWing(1);
  const leftWing = buildRealisticWing(-1);

  /* ==========================================================================
     6. PROGRESSIVE 6-STAGE VISUAL EVOLUTION ANATOMY (EVOLVES EACH LEVEL!)
     ========================================================================== */
  const evoAccentMat = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: 0xffc660,
    emissiveIntensity: 0.9,
    roughness: 0.22,
    metalness: 0.32,
    side: THREE.DoubleSide
  });

  const evoRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xd8f5ff,
    emissive: 0x70d8f5,
    emissiveIntensity: 0.75,
    roughness: 0.28,
    metalness: 0.15,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide
  });

  const evoHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfff0c2,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const evoSpiritWingMat = new THREE.MeshBasicMaterial({
    color: 0xfff4cf,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // A) Stage 1+: Sweeping Luminous Mystic Crest Plumes on the Head
  const evoCrestGroup = new THREE.Group();
  evoCrestGroup.visible = false;
  const evoCrestPlumes = [];
  [-1, 1].forEach((side) => {
    const outerPlume = new THREE.Mesh(buildCurvedFeatherGeometry(0.15, 1.38, -0.18, 0.24), evoAccentMat);
    outerPlume.position.set(side * 0.14, 0.24, -0.05);
    outerPlume.rotation.set(0.24, side * 0.26, side * -0.18);
    evoCrestGroup.add(outerPlume);
    evoCrestPlumes.push({ mesh: outerPlume, side, baseX: 0.24 });

    const innerPlume = new THREE.Mesh(buildCurvedFeatherGeometry(0.11, 0.95, -0.12, 0.16), evoRibbonMat);
    innerPlume.position.set(side * 0.08, 0.28, -0.02);
    innerPlume.rotation.set(0.36, side * 0.12, side * -0.08);
    evoCrestGroup.add(innerPlume);
    evoCrestPlumes.push({ mesh: innerPlume, side, baseX: 0.36 });
  });
  headPivot.add(evoCrestGroup);

  // B) Stage 2+: Armored / Luminous Shoulder Covert Plumes on Both Wings
  const evoShoulderGroups = [];
  [
    { wing: rightWing, side: 1 },
    { wing: leftWing, side: -1 }
  ].forEach(({ wing, side }) => {
    const sg = new THREE.Group();
    sg.visible = false;
    for (let k = 0; k < 4; k++) {
      const f = new THREE.Mesh(buildCurvedFeatherGeometry(0.28, 1.15 - k * 0.1, 0.05, 0.14), evoAccentMat);
      f.position.set(side * (0.28 + k * 0.36), 0.14 - k * 0.015, 0.22 + k * 0.08);
      f.rotation.set(-0.14, side * (0.35 + k * 0.14), side * 0.08);
      sg.add(f);
    }
    wing.shoulder.add(sg);
    evoShoulderGroups.push(sg);
  });

  // C) Stage 2+ (Twin) & Stage 4+ (Triple Phoenix): Articulated Flowing Tail Streamers
  const evoTailStreamers = [];
  [
    { side: -1, offset: -0.34, len: 1.55, isCenter: false },
    { side: 1,  offset: 0.34,  len: 1.55, isCenter: false },
    { side: 0,  offset: 0,     len: 1.85, isCenter: true }
  ].forEach((spec) => {
    const seg1 = new THREE.Group();
    seg1.position.set(spec.offset, 0.02, 0.72);
    seg1.visible = false;

    const m1 = new THREE.Mesh(buildCurvedFeatherGeometry(0.16, spec.len, 0.03, 0.02), evoRibbonMat);
    seg1.add(m1);

    const seg2 = new THREE.Group();
    seg2.position.set(0, 0, spec.len * 0.92);
    const m2 = new THREE.Mesh(buildCurvedFeatherGeometry(0.14, spec.len * 0.95, 0.03, 0.04), evoRibbonMat);
    seg2.add(m2);

    const seg3 = new THREE.Group();
    seg3.position.set(0, 0, spec.len * 0.88);
    // Sculpted glowing phoenix/peacock eye-spade tip!
    const tipGeo = new THREE.OctahedronGeometry(0.24, 0);
    tipGeo.scale(0.85, 0.22, 1.9);
    const tipMesh = new THREE.Mesh(tipGeo, evoAccentMat);
    tipMesh.position.z = 0.42;
    seg3.add(tipMesh);

    seg2.add(seg3);
    seg1.add(seg2);
    tailPivot.add(seg1);
    evoTailStreamers.push({ ...spec, seg1, seg2, seg3 });
  });

  // D) Stage 3+ (Single), Stage 4+ (Dual Solar), Stage 5 (Triple Sacred): Rotating Wisdom Halos
  const evoHaloGroup = new THREE.Group();
  evoHaloGroup.position.set(0, 0.65, -0.85);
  evoHaloGroup.visible = false;

  const haloRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.038, 8, 42), evoHaloMat);
  const haloRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.032, 8, 48), evoHaloMat);
  haloRing2.visible = false;
  const haloRing3 = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.026, 8, 56), evoHaloMat);
  haloRing3.visible = false;

  // Orbiting radiant wisdom diamond nodes along the halo
  const haloGems = new THREE.Group();
  const gemGeo = new THREE.OctahedronGeometry(0.12, 0);
  for (let g = 0; g < 6; g++) {
    const a = (g / 6) * Math.PI * 2;
    const gem = new THREE.Mesh(gemGeo, evoAccentMat);
    gem.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0);
    haloGems.add(gem);
  }
  haloRing2.add(haloGems);
  evoHaloGroup.add(haloRing1, haloRing2, haloRing3);
  bodyGroup.add(evoHaloGroup);

  // E) Stage 5 (Celestial Seraph): Ethereal Glowing Spirit-Wings trailing behind physical wings!
  const evoSpiritWings = [];
  [-1, 1].forEach((side) => {
    const swGroup = new THREE.Group();
    swGroup.position.set(side * 0.72, 0.24, 0.12);
    swGroup.visible = false;
    for (let f = 0; f < 7; f++) {
      const frac = f / 6;
      const fLen = 3.4 - frac * 1.1;
      const plume = new THREE.Mesh(buildCurvedFeatherGeometry(0.42, fLen, 0.08, 0.28), evoSpiritWingMat);
      plume.position.set(side * (0.35 + (1 - frac) * 1.45), 0.12 * (1 - frac), 0.15 + frac * 0.45);
      plume.rotation.y = side * lerp(1.32, 0.42, frac);
      swGroup.add(plume);
    }
    bodyGroup.add(swGroup);
    evoSpiritWings.push({ group: swGroup, side });
  });

  // Visual Evolution Stage Palettes (Stage 0 = Realm I -> Stage 5 = Realm VI)
  const EVO_PRESETS = [
    // Stage 0: Wild Sea-Raptor (Sunlit Sanctuary)
    {
      bodyTint: 0xffffff, bodyEmissive: 0x000000, bodyEmissiveInt: 0,
      headColor: 0xf4eee3, maskColor: 0x2b3644,
      wingTint: 0xffffff, featherTint: 0xe6e0d5, tailTint: 0xd9d2c5,
      beakColor: 0x3b3d46, eyeColor: 0xd99b26,
      accentColor: 0xffe49c, accentEmissive: 0xffc660, ribbonColor: 0xfff0c8, haloColor: 0xffe59e
    },
    // Stage 1: Prism-Crested Mystic (Prism Dreamscape)
    {
      bodyTint: 0xc8e8ff, bodyEmissive: 0x1e1245, bodyEmissiveInt: 0.22,
      headColor: 0xe8f4ff, maskColor: 0x3e2478,
      wingTint: 0xbce6ff, featherTint: 0xcde8ff, tailTint: 0xd8c8ff,
      beakColor: 0x52467a, eyeColor: 0x45fff0,
      accentColor: 0xff7ae8, accentEmissive: 0xd942ff, ribbonColor: 0x62fff5, haloColor: 0xff8ef2
    },
    // Stage 2: Storm-Forged Sovereign (Ashen Bastion)
    {
      bodyTint: 0xcbd8e6, bodyEmissive: 0x162536, bodyEmissiveInt: 0.28,
      headColor: 0xe2edf5, maskColor: 0x253242,
      wingTint: 0xd2e2f2, featherTint: 0xcad8e6, tailTint: 0xc0d2e2,
      beakColor: 0x8ea4b8, eyeColor: 0x9ce8ff,
      accentColor: 0xd4f0ff, accentEmissive: 0x72c8f2, ribbonColor: 0xbbe6ff, haloColor: 0xbbe6ff
    },
    // Stage 3: Astral Voyager (Saturnine Drift)
    {
      bodyTint: 0x99b8ff, bodyEmissive: 0x162a68, bodyEmissiveInt: 0.42,
      headColor: 0xd8ecff, maskColor: 0x1f3675,
      wingTint: 0xa6cbff, featherTint: 0xbde2ff, tailTint: 0xb0d0ff,
      beakColor: 0x9beeff, eyeColor: 0x62faff,
      accentColor: 0x7ef8ff, accentEmissive: 0x38d8ff, ribbonColor: 0xa68eff, haloColor: 0x84f5ff
    },
    // Stage 4: Solar Phoenix (Crimson Caldera)
    {
      bodyTint: 0xffc694, bodyEmissive: 0x6b1d08, bodyEmissiveInt: 0.5,
      headColor: 0xffe4b8, maskColor: 0x5c1c14,
      wingTint: 0xffb36b, featherTint: 0xffc882, tailTint: 0xff9e54,
      beakColor: 0xffcf5c, eyeColor: 0xfff08a,
      accentColor: 0xffd562, accentEmissive: 0xff6e1a, ribbonColor: 0xff9c42, haloColor: 0xffc854
    },
    // Stage 5: Rift Weaver (Phantasm Wormhole)
    {
      bodyTint: 0xa6e8ff, bodyEmissive: 0x3b146b, bodyEmissiveInt: 0.56,
      headColor: 0xe6fbff, maskColor: 0x2b125c,
      wingTint: 0x8ef2ff, featherTint: 0xc8f0ff, tailTint: 0xdda8ff,
      beakColor: 0x72f8ff, eyeColor: 0x5effea,
      accentColor: 0x62fcff, accentEmissive: 0xff48d8, ribbonColor: 0xff7ae8, haloColor: 0x5efcff
    },
    // Stage 6: Tide Weaver (Abyssal Deep)
    {
      bodyTint: 0x72f0e6, bodyEmissive: 0x0b4c6e, bodyEmissiveInt: 0.52,
      headColor: 0xdffef9, maskColor: 0x0b3a59,
      wingTint: 0x4de2dc, featherTint: 0xbefcf5, tailTint: 0x8ef0ff,
      beakColor: 0xffe296, eyeColor: 0x6effea,
      accentColor: 0xffe38f, accentEmissive: 0x22e8d8, ribbonColor: 0x6ef8ff, haloColor: 0x8cfcf0
    },
    // Stage 7: Celestial Seraph (Astral Infinite)
    {
      bodyTint: 0xfff9eb, bodyEmissive: 0x5c4b22, bodyEmissiveInt: 0.55,
      headColor: 0xffffff, maskColor: 0xd9b86c,
      wingTint: 0xfff8e6, featherTint: 0xfff6dc, tailTint: 0xfff3d0,
      beakColor: 0xffe38a, eyeColor: 0xffffff,
      accentColor: 0xfff5c8, accentEmissive: 0xffda75, ribbonColor: 0xd8fbff, haloColor: 0xfff4c2
    }
  ];

  let currentEvolutionStage = 0;

  function setEvolutionStage(stageIdx) {
    const s = clamp(Math.floor(stageIdx), 0, EVO_PRESETS.length - 1);
    currentEvolutionStage = s;
    const p = EVO_PRESETS[s];

    // Evolve plumage colors, metallic sheen & celestial glow
    bodyMat.color.setHex(p.bodyTint);
    bodyMat.emissive.setHex(p.bodyEmissive);
    bodyMat.emissiveIntensity = p.bodyEmissiveInt;
    bodyMat.metalness = 0.05 + s * 0.05;

    headPlumageMat.color.setHex(p.headColor);
    darkMaskMat.color.setHex(p.maskColor);
    wingAirfoilMat.color.setHex(p.wingTint);
    wingAirfoilMat.emissive.setHex(p.bodyEmissive);
    wingAirfoilMat.emissiveIntensity = p.bodyEmissiveInt * 0.85;
    flightFeatherMat.color.setHex(p.featherTint);
    tailFeatherMat.color.setHex(p.tailTint);
    beakHornMat.color.setHex(p.beakColor);
    beakHornMat.metalness = 0.16 + s * 0.08;
    eyeOuterMat.color.setHex(p.eyeColor);
    eyeOuterMat.emissive.setHex(p.eyeColor);
    eyeOuterMat.emissiveIntensity = s >= 2 ? 0.55 + s * 0.15 : 0.1;

    evoAccentMat.color.setHex(p.accentColor);
    evoAccentMat.emissive.setHex(p.accentEmissive);
    evoAccentMat.emissiveIntensity = 0.75 + s * 0.22;

    evoRibbonMat.color.setHex(p.ribbonColor);
    evoRibbonMat.emissive.setHex(p.ribbonColor);
    evoRibbonMat.emissiveIntensity = 0.55 + s * 0.18;

    evoHaloMat.color.setHex(p.haloColor);
    evoSpiritWingMat.color.setHex(p.haloColor);

    // Progressive physical anatomy unlocks per level!
    evoCrestGroup.visible = s >= 1;
    evoCrestGroup.scale.setScalar(s >= 4 ? 1.28 : s >= 2 ? 1.12 : 0.96);

    evoShoulderGroups.forEach((sg) => {
      sg.visible = s >= 2;
      sg.scale.setScalar(s >= 4 ? 1.2 : 1.0);
    });

    evoTailStreamers.forEach((ts) => {
      ts.seg1.visible = ts.isCenter ? s >= 4 : s >= 2;
      const lenScale = s >= 4 ? 1.25 : 1.0;
      ts.seg1.scale.set(1, 1, lenScale);
    });

    evoHaloGroup.visible = s >= 3;
    haloRing1.visible = s >= 3;
    haloRing2.visible = s >= 4;
    haloRing3.visible = s >= 5;

    evoSpiritWings.forEach(({ group }) => {
      group.visible = s >= 7;
    });
  }

  // Soft Radial Luminous Halo Sprite texture (also reused by Crystal Spheres!)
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

  const tipGlowMat = new THREE.SpriteMaterial({
    map: auraTex,
    color: 0xffe4a0,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const leftTipGlow = new THREE.Sprite(tipGlowMat);
  leftTipGlow.scale.set(1.6, 1.6, 1);
  leftWing.tipAnchor.add(leftTipGlow);

  const rightTipGlow = new THREE.Sprite(tipGlowMat);
  rightTipGlow.scale.set(1.6, 1.6, 1);
  rightWing.tipAnchor.add(rightTipGlow);

  // Sonic Mach Vapor Cone (Large / Sky Titan high speed!)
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
        float fresnel = pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vView)))), 1.5);
        float rim = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.18, 1.0, vUv.y));
        float streak = 0.72 + 0.28 * sin(vUv.x * 25.13 + uTime * 14.0);
        vec3 col = mix(vec3(0.78, 0.98, 1.0), vec3(1.0, 0.95, 0.76), vUv.y);
        gl_FragColor = vec4(col, (0.3 + fresnel * 0.7) * rim * streak * uOpacity);
      }
    `
  });
  const machCone = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4.6, 26, 1, true), machMat);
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

    // Aerodynamic upward lift bend on outer wingtips during gliding & high-G banked turns
    const liftLoad = clamp(speedNorm * 0.075 + Math.abs(roll) * 0.14, 0, 0.28) * (1 - diveBlend * 0.85);

    let shFlapZ, shProtractY, shTwistX;
    let elFlexZ, elFoldY;
    let wrFlexZ, wrFoldY;
    let bodyBobY, bodyPitchBob;

    if (flapTimer > 0) {
      // Authentic Figure-8 Avian Power Stroke + Folded Upstroke Recovery!
      const phase = (1 - flapTimer) * Math.PI * 2;
      const downStroke = Math.sin(phase);          // >0 = downstroke, <0 = upstroke
      const upFold = Math.max(0, -downStroke);     // elbows/wrists tuck cleanly on upstroke

      shFlapZ = -downStroke * 0.66 + 0.12;         // negative Z lowers right wing
      shProtractY = -downStroke * 0.16;            // sweeps forward slightly on power downstroke
      shTwistX = downStroke * 0.22;                // aerodynamic wing pronation

      elFlexZ = -Math.sin(phase - 0.55) * 0.48 + liftLoad;
      elFoldY = upFold * 0.34;

      wrFlexZ = -Math.sin(phase - 1.05) * 0.54 + liftLoad * 1.3;
      wrFoldY = upFold * 0.42;

      bodyBobY = downStroke * 0.2;
      bodyPitchBob = -downStroke * 0.055;
    } else {
      // Serene eagle soaring with living micro-adjustments & occasional calm wingbeats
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

    // Smooth Peregrine-Falcon Stoop Tuck during Shift Dive!
    const d = diveBlend;
    const finalShZ = lerp(shFlapZ, -0.14, d);
    const finalShY = lerp(shProtractY, 0.72, d);
    const finalShX = lerp(shTwistX, -0.16, d);

    const finalElZ = lerp(elFlexZ, -0.24, d);
    const finalElY = lerp(elFoldY, 0.62, d);

    const finalWrZ = lerp(wrFlexZ, -0.16, d);
    const finalWrY = lerp(wrFoldY, 0.48, d);

    // Subtle asymmetric wingtip trim when rolling sharply
    const rollTrim = clamp(yawVel * 0.045, -0.09, 0.09);

    rightWing.shoulder.rotation.set(finalShX, -finalShY, finalShZ - rollTrim);
    leftWing.shoulder.rotation.set(finalShX, finalShY, -finalShZ - rollTrim);

    rightWing.elbow.rotation.set(0, -finalElY, finalElZ);
    leftWing.elbow.rotation.set(0, finalElY, -finalElZ);

    rightWing.wrist.rotation.set(0, -finalWrY, finalWrZ);
    leftWing.wrist.rotation.set(0, finalWrY, -finalWrZ);

    // Alula thumb-feathers flare slightly on high-lift climbs & strong flaps!
    const alulaFlare = clamp((flapTimer > 0 ? 0.26 : 0) + Math.max(0, pitchVel) * 0.2, 0, 0.38) * (1 - d);
    rightWing.alulaPivot.rotation.set(-alulaFlare, 0, alulaFlare * 0.7);
    leftWing.alulaPivot.rotation.set(-alulaFlare, 0, -alulaFlare * 0.7);

    // Individual slotted primary feathers flex upward under aerodynamic load & streamline during dives!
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

    // Dynamic 11-feather tail: fans wide on climbs/turns, narrows into sleek arrow on dives!
    const fanSpread = lerp(0.46 + Math.abs(roll) * 0.28 + Math.max(0, pitchVel) * 0.18, 0.14, d);
    tailPivot.rotation.x = clamp(-pitchVel * 0.24 - d * 0.1, -0.38, 0.36);
    tailPivot.rotation.z = clamp(roll * 0.32, -0.4, 0.4);
    for (let i = 0; i < tailFeathers.length; i++) {
      const tf = tailFeathers[i];
      tf.pivot.rotation.y = tf.norm * fanSpread;
      tf.pivot.rotation.x = Math.sin(elapsed * 9 + i * 0.7) * 0.018 * speedNorm;
    }

    // Head stabilization & natural avian gaze into turns!
    headPivot.rotation.y = damp(headPivot.rotation.y, clamp(yawVel * 0.26, -0.42, 0.42), 7, dt);
    headPivot.rotation.x = damp(headPivot.rotation.x, clamp(pitchVel * 0.16 + d * 0.12, -0.28, 0.28), 7, dt);
    headPivot.rotation.z = damp(headPivot.rotation.z, clamp(-roll * 0.35, -0.35, 0.35), 6, dt);

    // Subtle tucked talons adjustment
    feetGroup.rotation.x = lerp(0.05 + (flapTimer > 0 ? -0.14 : 0), 0.22, d);

    // Torso micro-lift + optional barrel roll spin
    bodyGroup.position.y = bodyBobY;
    bodyGroup.rotation.x = bodyPitchBob;
    bodyGroup.rotation.z = info.barrelSpin || 0;

    // Animate Progressive Visual Evolution Anatomy (Crest, Flowing Ribbons, Sacred Halos, Spirit Wings!)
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

    if (currentEvolutionStage >= 3) {
      evoHaloGroup.position.y = 0.65 + Math.sin(elapsed * 2.4) * 0.07;
      haloRing1.rotation.z = elapsed * 0.65;
      haloRing1.rotation.x = 0.22 + Math.sin(elapsed * 1.3) * 0.14;
      if (haloRing2.visible) {
        haloRing2.rotation.z = -elapsed * 0.45;
        haloRing2.rotation.y = Math.cos(elapsed * 0.9) * 0.24;
      }
      if (haloRing3.visible) {
        haloRing3.rotation.z = elapsed * 0.28;
        haloRing3.rotation.x = -0.25 + Math.sin(elapsed * 0.8) * 0.18;
      }
    }

    if (currentEvolutionStage >= 7) {
      const spiritFlap = Math.sin(elapsed * 3.4) * 0.16 + finalShZ * 0.62;
      evoSpiritWingMat.opacity = 0.22 + 0.12 * Math.sin(elapsed * 4.2) + flapTimer * 0.16;
      for (let i = 0; i < evoSpiritWings.length; i++) {
        const sw = evoSpiritWings[i];
        sw.group.rotation.z = sw.side * spiritFlap + sw.side * 0.22;
        sw.group.rotation.y = -sw.side * (0.28 + d * 0.45);
      }
    }

    // Glowing feather tips intensify smoothly across Growth Tiers!
    const glowPulse = 0.88 + 0.12 * Math.sin(elapsed * (3.2 + tierIndex));
    const boostExtra = flapTimer * 0.6 + d * 0.32 + currentEvolutionStage * 0.16;
    const targetGlowCol = currentEvolutionStage >= 1
      ? tier.glowColor.clone().lerp(evoAccentMat.emissive, 0.45)
      : tier.glowColor;
    featherGlowMat.emissive.lerp(targetGlowCol, 1 - Math.exp(-3.2 * dt));
    featherGlowMat.emissiveIntensity = (tier.glowIntensity + boostExtra) * glowPulse;
    featherGlowMat.opacity = clamp(0.32 + tierIndex * 0.22 + currentEvolutionStage * 0.06 + boostExtra * 0.18, 0.3, 0.98);

    tipGlowMat.color.copy(targetGlowCol);
    tipGlowMat.opacity = clamp(0.14 + tierIndex * 0.19 + currentEvolutionStage * 0.05 + boostExtra * 0.22, 0.12, 0.92);
    const glowScale = 1.3 + tierIndex * 0.6 + currentEvolutionStage * 0.14 + boostExtra * 0.72;
    leftTipGlow.scale.set(glowScale, glowScale, 1);
    rightTipGlow.scale.set(glowScale, glowScale, 1);

    // Mach Vapor Cone at Large/Titan high speeds
    const sonicFactor =
      tierIndex >= 2 ? smoothstep(tier.cruiseSpeed * 1.1, tier.maxSpeed * 1.04, speed) : 0;
    machMat.uniforms.uTime.value = elapsed;
    machMat.uniforms.uOpacity.value = damp(
      machMat.uniforms.uOpacity.value,
      sonicFactor * (tierIndex >= 3 ? 0.56 : 0.34),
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
