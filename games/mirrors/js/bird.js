(function () {
  'use strict';

  // Procedural high-resolution eagle feather texture with rich chestnut-bronze, golden-nape,
  // dark primary, or banded tail variants (shaft + angled barbs + natural feathered alpha)
  function createEagleFeatherTexture(THREE, variant) {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const isPrimary = variant === 'primary';
    const isGold = variant === 'gold';
    const isTail = variant === 'tail';
    const isCovert = variant === 'covert';

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, h - 8);
    if (isPrimary) {
      // Emarginated (slotted) eagle primary wingtip silhouette — tapers cleanly toward fingered tip!
      ctx.bezierCurveTo(cx - 64, h * 0.82, cx - 78, h * 0.45, cx - 36, h * 0.24);
      ctx.bezierCurveTo(cx - 28, h * 0.12, cx - 18, 12, cx, 6);
      ctx.bezierCurveTo(cx + 22, 12, cx + 38, h * 0.14, cx + 46, h * 0.28);
      ctx.bezierCurveTo(cx + 96, h * 0.48, cx + 76, h * 0.82, cx, h - 8);
    } else {
      ctx.bezierCurveTo(cx - 72, h * 0.78, cx - 102, h * 0.32, cx - 46, h * 0.08);
      ctx.quadraticCurveTo(cx, 6, cx + 48, h * 0.08);
      ctx.bezierCurveTo(cx + 108, h * 0.34, cx + 78, h * 0.78, cx, h - 8);
    }
    ctx.closePath();
    ctx.clip();

    // Rich vertical plumage gradient tailored per feather region
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    if (isGold) {
      // Shimmering Golden Eagle nape & crown hackles
      grad.addColorStop(0.0, '#6e3f16');
      grad.addColorStop(0.28, '#ba7924');
      grad.addColorStop(0.65, '#f0be4f');
      grad.addColorStop(0.92, '#ffe082');
      grad.addColorStop(1.0, '#fff1b8');
    } else if (isTail) {
      // Banded Golden Eagle tail: mottled warm bronze base -> deep ebony sub-terminal band -> gilded tip
      grad.addColorStop(0.0, '#5a3b22');
      grad.addColorStop(0.32, '#8a623c');
      grad.addColorStop(0.5, '#593b24');
      grad.addColorStop(0.6, '#23160f');
      grad.addColorStop(0.92, '#160d08');
      grad.addColorStop(0.97, '#cfa05e');
      grad.addColorStop(1.0, '#e8c488');
    } else if (isPrimary) {
      // Dark velvety chestnut-ebony primary flight feathers with subtle tawny inner-base glow
      grad.addColorStop(0.0, '#5a381d');
      grad.addColorStop(0.3, '#331e10');
      grad.addColorStop(0.7, '#1d110a');
      grad.addColorStop(1.0, '#120a06');
    } else if (isCovert) {
      // Rich chestnut-brown coverts edged with warm tawny-gold bar highlights
      grad.addColorStop(0.0, '#3a2211');
      grad.addColorStop(0.45, '#5b371b');
      grad.addColorStop(0.78, '#8a5828');
      grad.addColorStop(0.94, '#c78c40');
      grad.addColorStop(1.0, '#e0ac5e');
    } else {
      // Deep umber-chestnut secondary flight feathers
      grad.addColorStop(0.0, '#4d2d16');
      grad.addColorStop(0.42, '#3a2110');
      grad.addColorStop(0.84, '#24140a');
      grad.addColorStop(1.0, '#7a4d24');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic raptor barring bands across inner vane
    if (isTail || isPrimary || !isGold) {
      ctx.fillStyle = isTail ? 'rgba(220, 178, 118, 0.14)' : 'rgba(205, 148, 78, 0.08)';
      for (let b = 0; b < 7; b++) {
        const by = h * (0.22 + b * 0.1);
        ctx.fillRect(0, by, w, 14);
      }
    }

    // Hundreds of crisp diagonal feather barbs radiating from the central rachis
    const barbLight = isGold
      ? 'rgba(255, 240, 185, 0.48)'
      : isCovert
        ? 'rgba(232, 180, 104, 0.3)'
        : 'rgba(195, 142, 84, 0.22)';
    const barbDark = isGold ? 'rgba(130, 74, 18, 0.24)' : 'rgba(12, 6, 3, 0.34)';

    for (let y = 26; y < h - 22; y += 3.2) {
      const notch = Math.sin(y * 0.39) > 0.92 ? 0.5 : 1.0;
      ctx.strokeStyle = y % 6.4 < 3.2 ? barbLight : barbDark;
      ctx.lineWidth = 1.35 * notch;

      ctx.beginPath();
      ctx.moveTo(cx - 1, y);
      ctx.quadraticCurveTo(cx - 44, y - 15, cx - 108, y - 34);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + 1, y);
      ctx.quadraticCurveTo(cx + 48, y - 14, cx + 114, y - 32);
      ctx.stroke();
    }

    // Crisp luminous cream/golden central rachis shaft
    const shaftGrad = ctx.createLinearGradient(cx, h - 6, cx, 14);
    shaftGrad.addColorStop(0, isGold ? '#fff2c2' : '#d6b482');
    shaftGrad.addColorStop(0.65, isGold ? '#ffd870' : '#9c784c');
    shaftGrad.addColorStop(1, isGold ? '#ffe89c' : '#4a3520');
    ctx.strokeStyle = shaftGrad;
    ctx.lineWidth = isPrimary ? 4.8 : 4.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, h - 6);
    ctx.lineTo(cx, 16);
    ctx.stroke();

    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  // Procedural overlapping chestnut-bronze raptor body plumage texture
  function createEagleBodyTexture(THREE) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#382010';
    ctx.fillRect(0, 0, size, size);

    const rows = 14;
    const cols = 10;
    const dx = size / cols;
    const dy = size / rows;
    for (let r = -1; r <= rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const x = (c + (r % 2) * 0.5) * dx;
        const y = r * dy;
        const grad = ctx.createRadialGradient(x, y - dy * 0.15, 2, x, y + dy * 0.2, dx * 0.72);
        grad.addColorStop(0.0, '#6b4120');
        grad.addColorStop(0.55, '#462814');
        grad.addColorStop(0.86, '#261409');
        grad.addColorStop(1.0, '#a67136'); // subtle bronze-gold feather fringe
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, dx * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  // Procedural gleaming Golden Nape / Crown hackle texture
  function createGoldenNapeTexture(THREE) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 0, size);
    bg.addColorStop(0, '#c48428');
    bg.addColorStop(0.5, '#f2be4c');
    bg.addColorStop(1, '#7d4918');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Fine lance-shaped golden hackle streaks
    for (let i = 0; i < 160; i++) {
      const x = (i * 29) % size;
      const y = (i * 53) % size;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 238, 165, 0.55)' : 'rgba(135, 76, 18, 0.35)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (i % 3 - 1) * 4, y + 28);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  // Organically curved 3D feather blade (cambered along span + aeroelastic tip curl)
  function createCurvedFeatherGeometry(THREE, length, width, archY, curlTipY) {
    const segL = 8;
    const segW = 2;
    const geo = new THREE.PlaneGeometry(width, length, segW, segL);
    geo.translate(0, length * 0.5, 0);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, y / length));
      const camber = Math.sin(t * Math.PI) * (archY || 0.05) + Math.pow(t, 2.3) * (curlTipY || 0.06);
      const cup = -(Math.abs(x) / Math.max(0.001, width * 0.5)) * 0.02;
      pos.setZ(i, camber + cup);
    }
    geo.computeVertexNormals();
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(-Math.PI / 2);
    return geo;
  }

  // Broad, muscular cambered raptor wing airfoil section
  function createWingAirfoilGeometry(THREE, span, rootChord, tipChord, thickness, sweepZ, side) {
    const spanSegs = 10;
    const profileSegs = 14;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= spanSegs; i++) {
      const u = i / spanSegs;
      const x = side * u * span;
      const chord = rootChord + (tipChord - rootChord) * Math.pow(u, 0.85);
      const thick = thickness * (1 - u * 0.68);
      const zOff = u * sweepZ - Math.sin(u * Math.PI) * 0.09;
      const yArch = Math.sin(u * Math.PI * 0.85) * 0.07;

      for (let j = 0; j <= profileSegs; j++) {
        const v = j / profileSegs;
        const theta = v * Math.PI * 2;
        const xc = (1 - Math.cos(theta)) * 0.5;
        const zLocal = (xc - 0.34) * chord;
        const camberY = Math.sin(xc * Math.PI) * thick * 0.58;
        const halfThick =
          Math.sin(theta) *
          thick *
          (0.68 * Math.sqrt(Math.max(0.001, xc)) * (1 - xc * 0.8) + 0.05 * (1 - xc));
        const yLocal = camberY + halfThick;

        positions.push(x, yLocal + yArch, zLocal + zOff);
        uvs.push(u, v);
      }
    }

    const row = profileSegs + 1;
    for (let i = 0; i < spanSegs; i++) {
      for (let j = 0; j < profileSegs; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + (j + 1);
        const d = i * row + (j + 1);
        if (side > 0) {
          indices.push(a, b, d, b, c, d);
        } else {
          indices.push(a, d, b, b, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // Sculpted powerful Golden Eagle fuselage (deep muscular chest, broad shoulders, sleek tail taper)
  function createEagleTorsoGeometry(THREE) {
    const pts = [
      new THREE.Vector2(0.02, -1.12),
      new THREE.Vector2(0.13, -0.95),
      new THREE.Vector2(0.24, -0.68),
      new THREE.Vector2(0.36, -0.32),
      new THREE.Vector2(0.46, 0.06),
      new THREE.Vector2(0.49, 0.38),
      new THREE.Vector2(0.42, 0.7),
      new THREE.Vector2(0.29, 0.94),
      new THREE.Vector2(0.18, 1.1)
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      const z = pos.getZ(i);
      x *= 0.95; // powerful broad eagle shoulders
      if (y < 0) {
        y *= 0.92;
        if (z < 0 && z > -0.88) y -= 0.07 * Math.sin((-z / 0.88) * Math.PI);
      } else {
        y *= 0.76;
        y += 0.045 * Math.exp(-Math.pow((z + 0.18) * 2.0, 2));
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Sculpted hooked raptor beak (curved upper culmen tapering to a sharp downward hook!)
  function createHookedBeakGeometry(THREE) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0.0),
      new THREE.Vector3(0, 0.03, -0.15),
      new THREE.Vector3(0, -0.005, -0.29),
      new THREE.Vector3(0, -0.1, -0.35)
    ]);
    const tubularSegs = 14;
    const radialSegs = 10;
    const geo = new THREE.TubeGeometry(curve, tubularSegs, 0.088, radialSegs, false);

    // Taper smoothly from stout beak base to sharp hooked raptor tip
    const pos = geo.attributes.position;
    const frames = curve.computeFrenetFrames(tubularSegs, false);
    const ringStride = radialSegs + 1;
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const center = curve.getPointAt(t);
      const taperX = Math.pow(1 - t, 0.85) * 0.78 + 0.06;
      const taperY = Math.pow(1 - t, 0.75) * 1.05 + 0.06;
      for (let j = 0; j < ringStride; j++) {
        const idx = i * ringStride + j;
        const vx = pos.getX(idx) - center.x;
        const vy = pos.getY(idx) - center.y;
        const vz = pos.getZ(idx) - center.z;
        pos.setXYZ(idx, center.x + vx * taperX, center.y + vy * taperY, center.z + vz * taperY);
      }
    }
    // Keep frames referenced cleanly
    void frames;
    geo.computeVertexNormals();
    return geo;
  }

  // Sunlit bronze-gold Fresnel rim halo so the dark Golden Eagle glows unmistakably in the kaleidoscope
  function createGoldenRimMaterial(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffd26b) },
        uGlowColor: { value: new THREE.Color(0xff9238) },
        uBoost: { value: 0.0 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uGlowColor;
        uniform float uBoost;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fres = 1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
          float rim = fres * fres * (0.55 + uBoost * 0.55);
          vec3 col = mix(uColor, uGlowColor, fres * 0.6);
          gl_FragColor = vec4(col, rim * 0.62);
        }
      `
    });
  }

  let texCache = null;
  function getTextures(THREE) {
    if (!texCache) {
      texCache = {
        body: createEagleBodyTexture(THREE),
        nape: createGoldenNapeTexture(THREE),
        primary: createEagleFeatherTexture(THREE, 'primary'),
        secondary: createEagleFeatherTexture(THREE, 'secondary'),
        covert: createEagleFeatherTexture(THREE, 'covert'),
        gold: createEagleFeatherTexture(THREE, 'gold'),
        tail: createEagleFeatherTexture(THREE, 'tail')
      };
    }
    return texCache;
  }

  function createBird(THREE, scene) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    bodyGroup.scale.setScalar(0.84);
    root.add(bodyGroup);

    const tex = getTextures(THREE);

    // Rich Golden Eagle PBR plumage materials (warm chestnut-bronze, radiant gold nape, dark primaries)
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.body,
      bumpMap: tex.body,
      bumpScale: 0.02,
      emissive: 0x3b200c,
      emissiveIntensity: 0.42,
      roughness: 0.36,
      metalness: 0.14,
      clearcoat: 0.28,
      iridescence: 0.35,
      iridescenceIOR: 1.4,
      side: THREE.DoubleSide
    });

    const goldenNapeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.nape,
      emissive: 0x996014,
      emissiveIntensity: 0.52,
      roughness: 0.24,
      metalness: 0.32,
      clearcoat: 0.5,
      iridescence: 0.45,
      side: THREE.DoubleSide
    });

    const wingArmMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.body,
      emissive: 0x381f0b,
      emissiveIntensity: 0.4,
      roughness: 0.34,
      metalness: 0.15,
      clearcoat: 0.25,
      side: THREE.DoubleSide
    });

    const primaryMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.primary,
      emissive: 0x24140a,
      emissiveIntensity: 0.36,
      roughness: 0.32,
      metalness: 0.16,
      iridescence: 0.28,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const secondaryMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.secondary,
      emissive: 0x361e0c,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.14,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const covertMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.covert,
      emissive: 0x5c3412,
      emissiveIntensity: 0.44,
      roughness: 0.3,
      metalness: 0.2,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const goldFeatherMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.gold,
      emissive: 0xa66b18,
      emissiveIntensity: 0.52,
      roughness: 0.24,
      metalness: 0.32,
      transparent: true,
      alphaTest: 0.06,
      side: THREE.DoubleSide
    });

    const tailMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.tail,
      emissive: 0x3b2210,
      emissiveIntensity: 0.42,
      roughness: 0.34,
      metalness: 0.16,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const cereMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7c936,
      emissive: 0x7d5708,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      clearcoat: 0.6
    });

    const beakMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a2624,
      emissive: 0x161210,
      emissiveIntensity: 0.25,
      roughness: 0.16,
      metalness: 0.28,
      clearcoat: 0.85
    });

    const irisMat = new THREE.MeshBasicMaterial({ color: 0xf5b832 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090708 });

    const talonGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf0be3c,
      emissive: 0x6b4708,
      emissiveIntensity: 0.3,
      roughness: 0.35
    });

    const clawMat = new THREE.MeshStandardMaterial({
      color: 0x161414,
      roughness: 0.2,
      metalness: 0.35
    });

    const fresnelMat = createGoldenRimMaterial(THREE);

    // 1. Muscular Sculpted Golden Eagle Torso + Golden Sunlit Rim Shell
    const torsoGeo = createEagleTorsoGeometry(THREE);
    const torso = new THREE.Mesh(torsoGeo, bodyMat);
    bodyGroup.add(torso);

    const rimShell = new THREE.Mesh(torsoGeo, fresnelMat);
    rimShell.scale.setScalar(1.03);
    bodyGroup.add(rimShell);

    // Layered chestnut & golden-fringed shoulder mantle feathers visible right from behind!
    for (let i = 0; i < 7; i++) {
      const t = (i - 3) / 3;
      const mfGeo = createCurvedFeatherGeometry(THREE, 0.66 - Math.abs(t) * 0.1, 0.26, 0.04, -0.02);
      const mf = new THREE.Mesh(mfGeo, Math.abs(t) < 0.45 ? goldFeatherMat : covertMat);
      mf.position.set(t * 0.2, 0.33 - Math.abs(t) * 0.04, -0.28 + Math.abs(t) * 0.12);
      mf.rotation.y = Math.PI * 0.5 - t * 0.22;
      mf.rotation.z = -0.1;
      bodyGroup.add(mf);
    }

    // 2. Sculpted Golden-Hackled Neck, Fierce Raptor Head, Brow Ridges, Amber Eyes & Hooked Beak
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.1, -0.94);
    bodyGroup.add(headPivot);

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, 0.18),
      new THREE.Vector3(0, 0.11, -0.12),
      new THREE.Vector3(0, 0.22, -0.36)
    ]);
    const neckGeo = new THREE.TubeGeometry(neckCurve, 12, 0.21, 14, false);
    const nPos = neckGeo.attributes.position;
    for (let i = 0; i < nPos.count; i++) {
      const z = nPos.getZ(i);
      const t = Math.max(0, Math.min(1, (0.18 - z) / 0.54));
      const taper = 1.0 - t * 0.24;
      nPos.setX(i, nPos.getX(i) * taper);
    }
    neckGeo.computeVertexNormals();
    const neck = new THREE.Mesh(neckGeo, goldenNapeMat);
    headPivot.add(neck);

    // Sculpted raptor cranium (golden crown & nape fading into deep chestnut cheeks)
    const craniumGeo = new THREE.SphereGeometry(0.24, 20, 16);
    craniumGeo.scale(0.88, 0.84, 1.24);
    const cranium = new THREE.Mesh(craniumGeo, goldenNapeMat);
    cranium.position.set(0, 0.24, -0.48);
    headPivot.add(cranium);

    const craniumRim = new THREE.Mesh(craniumGeo, fresnelMat);
    craniumRim.position.copy(cranium.position);
    craniumRim.scale.setScalar(1.04);
    headPivot.add(craniumRim);

    // Sweeping golden hackle plumes down the nape & crown (iconic Golden Eagle signature!)
    const hacklePlumes = [];
    for (let i = 0; i < 7; i++) {
      const norm = (i - 3) / 3;
      const len = 0.58 - Math.abs(norm) * 0.12;
      const hGeo = createCurvedFeatherGeometry(THREE, len, 0.14, 0.04, -0.03);
      const plume = new THREE.Mesh(hGeo, goldFeatherMat);
      plume.position.set(norm * 0.12, 0.39 - Math.abs(norm) * 0.05, -0.44 + Math.abs(norm) * 0.05);
      plume.rotation.y = Math.PI * 0.5 + norm * 0.25;
      plume.rotation.z = 0.08;
      headPivot.add(plume);
      hacklePlumes.push(plume);
    }

    // Prominent eagle supraorbital brow ridges + piercing amber-gold raptor eyes
    [-1, 1].forEach((side) => {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.036, 0.16), bodyMat);
      brow.position.set(side * 0.155, 0.305, -0.57);
      brow.rotation.z = side * -0.26;
      brow.rotation.y = side * 0.18;
      headPivot.add(brow);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), irisMat);
      iris.position.set(side * 0.168, 0.258, -0.57);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), pupilMat);
      pupil.position.set(side * 0.194, 0.258, -0.584);
      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.01, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      glint.position.set(side * 0.205, 0.27, -0.592);
      headPivot.add(iris, pupil, glint);
    });

    // Bright yellow waxy cere + sculpted downward-hooked raptor beak!
    const cere = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), cereMat);
    cere.scale.set(0.95, 0.92, 1.15);
    cere.position.set(0, 0.225, -0.74);
    headPivot.add(cere);

    const upperHook = new THREE.Mesh(createHookedBeakGeometry(THREE), beakMat);
    upperHook.position.set(0, 0.225, -0.74);
    headPivot.add(upperHook);

    const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 8), beakMat);
    lowerBeak.scale.set(0.85, 1.0, 0.65);
    lowerBeak.rotateX(-Math.PI * 0.46);
    lowerBeak.position.set(0, 0.175, -0.82);
    headPivot.add(lowerBeak);

    // Booted feathered thighs + tucked golden feet & dark curved talons
    [-0.13, 0.13].forEach((lx) => {
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.042, 0.34, 10), covertMat);
      boot.rotation.x = Math.PI * 0.44;
      boot.position.set(lx, -0.29, 0.38);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), talonGoldMat);
      foot.position.set(lx, -0.27, 0.58);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.11, 6), clawMat);
      claw.rotation.x = Math.PI * 0.72;
      claw.position.set(lx, -0.31, 0.64);
      bodyGroup.add(boot, foot, claw);
    });

    // 3. Broad Banded Golden Eagle Tail Fan (9 banded rectrices + 5 chestnut-gold upper coverts)
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.04, 0.94);
    bodyGroup.add(tailPivot);

    const tailFeathers = [];
    const TAIL_COUNT = 9;
    for (let i = 0; i < TAIL_COUNT; i++) {
      const norm = (i / (TAIL_COUNT - 1)) * 2 - 1;
      const baseAngle = norm * 0.46;
      // Authentic broad rounded wedge-fan eagle tail
      const len = 1.62 - Math.pow(Math.abs(norm), 1.8) * 0.24;
      const width = 0.33 - Math.abs(norm) * 0.03;
      const fGeo = createCurvedFeatherGeometry(THREE, len, width, 0.035, 0.04);
      const f = new THREE.Mesh(fGeo, tailMat);
      f.position.set(norm * 0.13, -Math.abs(norm) * 0.02, 0.02);
      f.rotation.y = Math.PI * 0.5 + baseAngle;
      tailPivot.add(f);
      tailFeathers.push({ mesh: f, norm, baseAngle });
    }

    // 5 chestnut-bronze upper tail-coverts bridging rump seamlessly to tail fan
    for (let i = 0; i < 5; i++) {
      const norm = (i / 4) * 2 - 1;
      const ucGeo = createCurvedFeatherGeometry(THREE, 0.72 - Math.abs(norm) * 0.08, 0.25, 0.04, 0.01);
      const uc = new THREE.Mesh(ucGeo, covertMat);
      uc.position.set(norm * 0.14, 0.085 - Math.abs(norm) * 0.015, -0.08);
      uc.rotation.y = Math.PI * 0.5 + norm * 0.28;
      tailPivot.add(uc);
    }

    // 4. BROAD 3-STAGE ARTICULATED GOLDEN EAGLE WINGS WITH SLOTTED FINGERED PRIMARIES
    function buildEagleWing(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.3, 0.13, -0.2);

      // Broad muscular inner wing airfoil (shoulder -> elbow)
      const innerSpan = 1.24;
      const innerAirfoilGeo = createWingAirfoilGeometry(THREE, innerSpan, 1.02, 0.84, 0.18, 0.12, side);
      const innerArm = new THREE.Mesh(innerAirfoilGeo, wingArmMat);
      shoulder.add(innerArm);

      // Two overlapping upper covert rows (with warm tawny-gold carpal wing bar!)
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 6; i++) {
          const u = (i + 0.3) / 6;
          const len = (row === 0 ? 0.58 : 0.76) - u * 0.06;
          const fGeo = createCurvedFeatherGeometry(THREE, len, 0.28, 0.04, -0.02);
          // Warm golden-tawny carpal patch on leading upper coverts
          const useGoldBand = row === 0 && i >= 1 && i <= 4;
          const cov = new THREE.Mesh(fGeo, useGoldBand ? goldFeatherMat : covertMat);
          cov.position.set(
            side * (0.1 + u * (innerSpan - 0.1)),
            0.095 - row * 0.026,
            -0.16 + row * 0.2 + u * 0.08
          );
          cov.rotation.y = Math.PI * 0.5 - side * (0.14 + u * 0.12);
          cov.rotation.z = -0.08;
          shoulder.add(cov);
        }
      }

      // 6 Broad deep-chestnut secondary flight feathers along inner trailing edge
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.25) / 6;
        const len = 1.22 - u * 0.06;
        const sGeo = createCurvedFeatherGeometry(THREE, len, 0.31, 0.045, -0.05);
        const sec = new THREE.Mesh(sGeo, secondaryMat);
        sec.position.set(side * (0.12 + u * (innerSpan - 0.06)), 0.02, 0.16 + u * 0.12);
        sec.rotation.y = Math.PI * 0.5 - side * (0.1 + u * 0.16);
        shoulder.add(sec);
      }

      // --- MID-WING / ELBOW JOINT ---
      const elbow = new THREE.Group();
      elbow.position.set(side * innerSpan, 0.02, 0.12);
      shoulder.add(elbow);

      const midSpan = 0.96;
      const midAirfoilGeo = createWingAirfoilGeometry(THREE, midSpan, 0.82, 0.48, 0.12, 0.12, side);
      const midArm = new THREE.Mesh(midAirfoilGeo, wingArmMat);
      elbow.add(midArm);

      // Mid-wing tawny-gold coverts + 4 outer secondaries
      for (let i = 0; i < 4; i++) {
        const u = (i + 0.3) / 4;
        const covGeo = createCurvedFeatherGeometry(THREE, 0.64 - u * 0.1, 0.25, 0.035, -0.02);
        const cov = new THREE.Mesh(covGeo, i < 2 ? covertMat : goldFeatherMat);
        cov.position.set(side * (u * midSpan * 0.9), 0.055, -0.03 + u * 0.12);
        cov.rotation.y = Math.PI * 0.5 - side * (0.26 + u * 0.2);
        elbow.add(cov);

        const sGeo = createCurvedFeatherGeometry(THREE, 1.18 - u * 0.1, 0.29, 0.04, -0.04);
        const sec = new THREE.Mesh(sGeo, secondaryMat);
        sec.position.set(side * (u * midSpan * 0.92), 0.0, 0.16 + u * 0.1);
        sec.rotation.y = Math.PI * 0.5 - side * (0.28 + u * 0.24);
        elbow.add(sec);
      }

      // --- OUTER WRIST / SLOTTED PRIMARY FINGERS ---
      const wrist = new THREE.Group();
      wrist.position.set(side * midSpan, 0.01, 0.13);
      elbow.add(wrist);

      // Leading-edge Alula thumb feather tuft
      const alulaGeo = createCurvedFeatherGeometry(THREE, 0.48, 0.14, 0.025, 0.05);
      const alula = new THREE.Mesh(alulaGeo, covertMat);
      alula.position.set(side * 0.06, 0.05, -0.16);
      alula.rotation.y = side > 0 ? 0.2 : Math.PI - 0.2;
      wrist.add(alula);

      // 8 Iconic Slotted Golden Eagle Primary Wingtip Fingers curling upward under soaring lift!
      const primaries = [];
      const PRIM_COUNT = 8;
      for (let i = 0; i < PRIM_COUNT; i++) {
        const t = i / (PRIM_COUNT - 1);
        const len = 1.72 - Math.abs(t - 0.24) * 0.54;
        const width = 0.25 + t * 0.05;
        // Golden eagles have strong upward fingered wingtip curl when soaring!
        const tipCurl = 0.24 * (1 - t * 0.65);
        const pGeo = createCurvedFeatherGeometry(THREE, len, width, 0.05, tipCurl);
        const pMesh = new THREE.Mesh(pGeo, primaryMat);
        const sweepAngle = -0.14 + t * 0.98;
        const baseRotY = side > 0 ? -sweepAngle : Math.PI + sweepAngle;
        pMesh.position.set(side * (0.04 * (1 - t)), 0.01 - t * 0.02, -0.1 + t * 0.24);
        pMesh.rotation.y = baseRotY;
        wrist.add(pMesh);
        primaries.push({ mesh: pMesh, t, baseRotY });
      }

      const tipMarker = new THREE.Object3D();
      tipMarker.position.set(side * 1.62, 0.2, 0.04);
      wrist.add(tipMarker);

      return { shoulder, elbow, wrist, primaries, tipMarker, side };
    }

    const leftWing = buildEagleWing(-1);
    const rightWing = buildEagleWing(1);
    bodyGroup.add(leftWing.shoulder);
    bodyGroup.add(rightWing.shoulder);

    // Warm golden sunlit local light so the chestnut & gold plumage gleams richly in the dark void
    const birdLight = new THREE.PointLight(0xffdf9e, 2.2, 26, 1.4);
    birdLight.position.set(0, 1.4, 0.6);
    bodyGroup.add(birdLight);

    // 5. WARM LIQUID-GOLD WINGTIP RIBBON TRAILS + GOLDEN SPARKS
    const RIBBON_SEGS = 44;
    function createRibbonTrail() {
      const positions = new Float32Array(RIBBON_SEGS * 2 * 3);
      const colors = new Float32Array(RIBBON_SEGS * 2 * 3);
      const indices = [];
      for (let i = 0; i < RIBBON_SEGS - 1; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setIndex(indices);

      const mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);

      const history = [];
      for (let i = 0; i < RIBBON_SEGS; i++) {
        history.push(new THREE.Vector3(0, -9999, 0));
      }
      return { geo, mat, positions, colors, history, initialized: false };
    }

    const leftRibbon = createRibbonTrail();
    const rightRibbon = createRibbonTrail();

    const TRAIL_COUNT = 96;
    const trailPositions = new Float32Array(TRAIL_COUNT * 3);
    const trailAges = new Float32Array(TRAIL_COUNT);
    const trailColors = new Float32Array(TRAIL_COUNT * 3);
    for (let i = 0; i < TRAIL_COUNT; i++) {
      trailAges[i] = 99;
      trailPositions[i * 3 + 1] = -9999;
    }

    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
    const trailMat = new THREE.PointsMaterial({
      size: 0.56,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const trailPoints = new THREE.Points(trailGeo, trailMat);
    trailPoints.frustumCulled = false;
    scene.add(trailPoints);

    let trailCursor = 0;
    let trailSpawnAccum = 0;

    // Flight biomechanics state
    let flapPhase = 0;
    let prevSin = 0;
    let currentBank = 0;
    let currentPitchVis = 0;
    let currentFlapAmp = 0.5;
    let glideBlend = 0;

    const tmpL = new THREE.Vector3();
    const tmpR = new THREE.Vector3();

    function resetTrail() {
      for (let i = 0; i < TRAIL_COUNT; i++) {
        trailAges[i] = 99;
        trailPositions[i * 3 + 1] = -9999;
        trailColors[i * 3] = 0;
        trailColors[i * 3 + 1] = 0;
        trailColors[i * 3 + 2] = 0;
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.color.needsUpdate = true;

      [leftRibbon, rightRibbon].forEach((r) => {
        r.initialized = false;
        for (let i = 0; i < RIBBON_SEGS; i++) {
          r.history[i].set(0, -9999, 0);
        }
        r.positions.fill(0);
        r.geo.attributes.position.needsUpdate = true;
      });
    }

    function updateRibbon(ribbon, tipPos, boostGlow, effectsIntensity) {
      if (!ribbon.initialized) {
        for (let i = 0; i < RIBBON_SEGS; i++) {
          ribbon.history[i].copy(tipPos);
        }
        ribbon.initialized = true;
      } else {
        for (let i = RIBBON_SEGS - 1; i > 0; i--) {
          ribbon.history[i].copy(ribbon.history[i - 1]);
        }
        ribbon.history[0].copy(tipPos);
      }

      const halfWidthBase = 0.14 + boostGlow * 0.13;
      for (let i = 0; i < RIBBON_SEGS; i++) {
        const t = i / (RIBBON_SEGS - 1);
        const fade = Math.pow(1 - t, 1.75);
        const hw = halfWidthBase * fade;
        const p = ribbon.history[i];

        const idx = i * 6;
        ribbon.positions[idx] = p.x;
        ribbon.positions[idx + 1] = p.y + hw;
        ribbon.positions[idx + 2] = p.z;

        ribbon.positions[idx + 3] = p.x;
        ribbon.positions[idx + 4] = p.y - hw;
        ribbon.positions[idx + 5] = p.z;

        // Sunlit warm gold -> amber trail
        const rC = fade * 1.0;
        const gC = fade * (0.82 + boostGlow * 0.14);
        const bC = fade * (0.38 + boostGlow * 0.32);
        ribbon.colors[idx] = rC;
        ribbon.colors[idx + 1] = gC;
        ribbon.colors[idx + 2] = bC;
        ribbon.colors[idx + 3] = rC * 0.92;
        ribbon.colors[idx + 4] = gC * 0.78;
        ribbon.colors[idx + 5] = bC * 0.65;
      }
      ribbon.geo.attributes.position.needsUpdate = true;
      ribbon.geo.attributes.color.needsUpdate = true;
      ribbon.mat.opacity = (0.18 + effectsIntensity * 0.34) * (0.85 + boostGlow * 0.5);
    }

    function spawnTrailPoint(pos, boostGlow) {
      const idx = trailCursor % TRAIL_COUNT;
      trailCursor++;
      trailPositions[idx * 3] = pos.x + (Math.random() - 0.5) * 0.18;
      trailPositions[idx * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.18;
      trailPositions[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.18;
      trailAges[idx] = 0;
      if (boostGlow > 0.35) {
        trailColors[idx * 3] = 1.0;
        trailColors[idx * 3 + 1] = 0.94;
        trailColors[idx * 3 + 2] = 0.65;
      } else {
        trailColors[idx * 3] = 1.0;
        trailColors[idx * 3 + 1] = 0.78;
        trailColors[idx * 3 + 2] = 0.34;
      }
    }

    function animateWing(wing, s, c, flapAmp, glideB, boostB) {
      const side = wing.side;
      // Golden Eagles soar with an iconic graceful upward V-dihedral!
      const dihedral = 0.19 * glideB;
      const shoulderFlap = s * flapAmp * 0.9 + dihedral;
      const shoulderSweep = -c * flapAmp * 0.16 * (1 - glideB) - 0.1 * glideB;
      const shoulderTwist = c * flapAmp * 0.22 * (1 - glideB);

      const elbowLag = Math.sin(flapPhase - 0.52);
      const elbowFlap = elbowLag * flapAmp * 0.4 - 0.04 * glideB;

      const wristLag = Math.sin(flapPhase - 1.15);
      const wristFlap = wristLag * flapAmp * 0.66 - 0.06 * glideB;
      const wristFold = Math.max(0, -c) * flapAmp * 0.22 * (1 - glideB);

      wing.shoulder.rotation.set(shoulderTwist, side * shoulderSweep, side * shoulderFlap);
      wing.elbow.rotation.set(0, side * (-0.05 * glideB), side * elbowFlap);
      wing.wrist.rotation.set(0, side * wristFold, side * wristFlap);

      // Slotted eagle primary wingtips curl upward prominently under soaring lift!
      const liftLoad = Math.max(0, -s) * (1 - glideB) + boostB * 0.45 + glideB * 0.55;
      for (let i = 0; i < wing.primaries.length; i++) {
        const p = wing.primaries[i];
        const tipFlex = (1 - p.t) * (0.2 + liftLoad * 0.3);
        const splay = (p.t - 0.35) * liftLoad * 0.2;
        p.mesh.rotation.y = p.baseRotY + side * splay;
        p.mesh.rotation.z = side * tipFlex;
      }
    }

    function update(dt, params) {
      const speedNorm = params.speedNorm || 0.45;
      const isGliding = Boolean(params.isGliding);
      const turnRate = params.turnRate || 0;
      const pitchRate = params.pitchRate || 0;
      const boostBurst = params.boostBurst || 0;
      const effectsIntensity = params.effectsIntensity !== undefined ? params.effectsIntensity : 0.75;
      const onFlap = params.onFlap;

      const targetGlide = isGliding ? 1.0 : 0.0;
      glideBlend += (targetGlide - glideBlend) * Math.min(1, dt * 6.0);

      // Majestic, powerful eagle wingbeat cadence scaling strongly with speed
      const flapFreq = (2.1 + speedNorm * 4.2 + boostBurst * 1.9) * (1 - glideBlend * 0.82);
      const targetAmp = (0.42 + speedNorm * 0.52 + boostBurst * 0.22) * (1 - glideBlend * 0.9);
      currentFlapAmp += (targetAmp - currentFlapAmp) * Math.min(1, dt * 7.5);

      flapPhase += dt * flapFreq * Math.PI * 2;
      const s = Math.sin(flapPhase);
      const c = Math.cos(flapPhase);

      if (!isGliding && prevSin >= 0 && s < 0 && onFlap) {
        onFlap(Math.min(1, speedNorm + boostBurst * 0.5));
      }
      prevSin = s;

      animateWing(leftWing, s, c, currentFlapAmp, glideBlend, boostBurst);
      animateWing(rightWing, s, c, currentFlapAmp, glideBlend, boostBurst);

      bodyGroup.position.y = -s * currentFlapAmp * 0.11;

      const targetBank = Math.max(-0.84, Math.min(0.84, -turnRate * 0.74));
      currentBank += (targetBank - currentBank) * Math.min(1, dt * 7.2);
      bodyGroup.rotation.z = currentBank;

      // Eagle head stabilizes horizon & locks gaze smoothly into turns
      headPivot.rotation.y = Math.max(-0.34, Math.min(0.34, turnRate * 0.24));
      headPivot.rotation.z = -currentBank * 0.42;
      headPivot.rotation.x = Math.max(-0.2, Math.min(0.2, pitchRate * 0.14));

      hacklePlumes.forEach((plume, idx) => {
        plume.rotation.z = 0.08 + Math.sin(flapPhase * 1.3 + idx) * (0.03 + speedNorm * 0.04);
      });

      const targetPitchVis = Math.max(-0.26, Math.min(0.26, pitchRate * 0.2));
      currentPitchVis += (targetPitchVis - currentPitchVis) * Math.min(1, dt * 7.0);
      bodyGroup.rotation.x = currentPitchVis;
      tailPivot.rotation.x = -currentPitchVis * 0.9 - s * 0.055;
      tailPivot.rotation.z = -currentBank * 0.24;

      const spreadMult = 1.0 + glideBlend * 0.42 + Math.min(0.28, Math.abs(turnRate) * 0.2);
      for (let i = 0; i < tailFeathers.length; i++) {
        const tf = tailFeathers[i];
        tf.mesh.rotation.y = Math.PI * 0.5 + tf.baseAngle * spreadMult;
      }

      // Warm golden boost illumination & Fresnel rim shimmer
      goldenNapeMat.emissiveIntensity = 0.5 + boostBurst * 0.45;
      fresnelMat.uniforms.uBoost.value = Math.min(1.0, speedNorm * 0.45 + boostBurst * 0.9);

      // Update golden wingtip ribbons & sparks
      root.updateMatrixWorld(true);
      leftWing.tipMarker.getWorldPosition(tmpL);
      rightWing.tipMarker.getWorldPosition(tmpR);
      updateRibbon(leftRibbon, tmpL, boostBurst, effectsIntensity);
      updateRibbon(rightRibbon, tmpR, boostBurst, effectsIntensity);

      trailMat.opacity = (0.28 + effectsIntensity * 0.4) * (0.8 + boostBurst * 0.45);
      trailSpawnAccum += dt * (14 + speedNorm * 22 + boostBurst * 18);
      if (trailSpawnAccum >= 1) {
        trailSpawnAccum = 0;
        spawnTrailPoint(tmpL, boostBurst);
        spawnTrailPoint(tmpR, boostBurst);
      }

      for (let i = 0; i < TRAIL_COUNT; i++) {
        if (trailAges[i] < 1.45) {
          trailAges[i] += dt;
          const fade = Math.max(0, 1 - trailAges[i] / 1.4);
          trailColors[i * 3] *= 0.96;
          trailColors[i * 3 + 1] *= 0.955;
          trailColors[i * 3 + 2] *= 0.94;
          if (fade <= 0.02) {
            trailPositions[i * 3 + 1] = -9999;
          }
        }
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.color.needsUpdate = true;
    }

    scene.add(root);

    return {
      root,
      bodyGroup,
      update,
      resetTrail
    };
  }

  // High-fidelity miniature Golden Eagle circling overhead inside the Hall of Mirrors
  function createMiniBird(THREE) {
    const tex = getTextures(THREE);
    const group = new THREE.Group();

    const matBody = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.body,
      emissive: 0x3b200c,
      emissiveIntensity: 0.45,
      roughness: 0.34
    });
    const matGold = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.nape,
      emissive: 0x996014,
      emissiveIntensity: 0.52,
      roughness: 0.25,
      metalness: 0.3
    });
    const matPrimary = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.primary,
      emissive: 0x261409,
      emissiveIntensity: 0.38,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });
    const matTail = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.tail,
      emissive: 0x3b2210,
      emissiveIntensity: 0.42,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const torso = new THREE.Mesh(createEagleTorsoGeometry(THREE), matBody);
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 10), matGold);
    head.position.set(0, 0.28, -1.25);
    group.add(head);

    const beak = new THREE.Mesh(createHookedBeakGeometry(THREE), new THREE.MeshStandardMaterial({ color: 0x2a2420 }));
    beak.position.set(0, 0.26, -1.46);
    group.add(beak);

    // 5 banded eagle tail feathers
    for (let i = 0; i < 5; i++) {
      const n = (i / 4) * 2 - 1;
      const tf = new THREE.Mesh(createCurvedFeatherGeometry(THREE, 1.35, 0.3, 0.035, 0.04), matTail);
      tf.position.set(n * 0.1, 0.03, 0.92);
      tf.rotation.y = Math.PI * 0.5 + n * 0.4;
      group.add(tf);
    }

    const wings = [-1, 1].map((side) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.28, 0.12, -0.18);
      const arm = new THREE.Mesh(createWingAirfoilGeometry(THREE, 1.55, 0.88, 0.38, 0.13, 0.16, side), matBody);
      wg.add(arm);
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const pf = new THREE.Mesh(
          createCurvedFeatherGeometry(THREE, 1.58 - t * 0.28, 0.27, 0.045, 0.18 * (1 - t)),
          matPrimary
        );
        pf.position.set(side * (0.48 + (1 - t) * 0.95), 0.01, -0.04 + t * 0.28);
        pf.rotation.y = side > 0 ? -(-0.12 + t * 1.15) : Math.PI + (-0.12 + t * 1.15);
        wg.add(pf);
      }
      group.add(wg);
      return { wg, side };
    });

    group.scale.setScalar(0.42);
    return {
      group,
      update(t) {
        wings.forEach(({ wg, side }) => {
          wg.rotation.z = side * Math.sin(t * 4.8) * 0.54;
        });
      }
    };
  }

  window.MirrorsBird = { createBird, createMiniBird };
})();
