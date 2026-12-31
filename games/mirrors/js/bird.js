(function () {
  'use strict';

  // High-resolution procedural Golden Eagle feather textures
  // Variants: 'primary' (slotted fingered dark tip), 'secondary' (broad dark umber),
  // 'covert' (rich chestnut with warm tawny-gold edge), 'gold' (gleaming golden nape shawl),
  // 'tail' (banded bronze-and-ebony eagle tail)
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
      // Classic deeply slotted (emarginated) Golden Eagle wingtip finger silhouette
      ctx.bezierCurveTo(cx - 58, h * 0.84, cx - 70, h * 0.5, cx - 30, h * 0.3);
      ctx.bezierCurveTo(cx - 24, h * 0.14, cx - 16, 12, cx, 6);
      ctx.bezierCurveTo(cx + 18, 12, cx + 30, h * 0.15, cx + 36, h * 0.32);
      ctx.bezierCurveTo(cx + 84, h * 0.52, cx + 68, h * 0.84, cx, h - 8);
    } else {
      ctx.bezierCurveTo(cx - 72, h * 0.8, cx - 100, h * 0.32, cx - 44, h * 0.08);
      ctx.quadraticCurveTo(cx, 6, cx + 46, h * 0.08);
      ctx.bezierCurveTo(cx + 104, h * 0.34, cx + 76, h * 0.8, cx, h - 8);
    }
    ctx.closePath();
    ctx.clip();

    const grad = ctx.createLinearGradient(0, h, 0, 0);
    if (isGold) {
      // Silky burnished gold nape & crown hackles (natural sunlit amber, never neon)
      grad.addColorStop(0.0, '#5a3212');
      grad.addColorStop(0.32, '#a3681e');
      grad.addColorStop(0.68, '#dfa842');
      grad.addColorStop(0.94, '#f5cf6e');
      grad.addColorStop(1.0, '#ffe399');
    } else if (isTail) {
      // Banded Golden Eagle tail: warm mottled bronze-ash -> deep dark sub-terminal band -> soft cream edge
      grad.addColorStop(0.0, '#4f331d');
      grad.addColorStop(0.34, '#7d5938');
      grad.addColorStop(0.52, '#4c321e');
      grad.addColorStop(0.62, '#1e130c');
      grad.addColorStop(0.93, '#130b07');
      grad.addColorStop(0.975, '#bfa074');
      grad.addColorStop(1.0, '#d9be94');
    } else if (isPrimary) {
      // Sleek dark espresso-ebony primary flight feathers with subtle warm umber base
      grad.addColorStop(0.0, '#4a2e18');
      grad.addColorStop(0.32, '#2a180d');
      grad.addColorStop(0.72, '#170e08');
      grad.addColorStop(1.0, '#0f0905');
    } else if (isCovert) {
      // Rich dark walnut-chestnut coverts with subtle golden-tawny carpal bar highlights
      grad.addColorStop(0.0, '#301c0e');
      grad.addColorStop(0.5, '#4e2f17');
      grad.addColorStop(0.82, '#7d5025');
      grad.addColorStop(0.95, '#b67d38');
      grad.addColorStop(1.0, '#cc974e');
    } else {
      // Broad deep walnut secondary feathers
      grad.addColorStop(0.0, '#422613');
      grad.addColorStop(0.48, '#301b0d');
      grad.addColorStop(0.88, '#1d1008');
      grad.addColorStop(1.0, '#5e3b1c');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Delicate organic subtle barring on inner vanes
    if (isTail || isPrimary || !isGold) {
      ctx.fillStyle = isTail ? 'rgba(205, 166, 114, 0.13)' : 'rgba(180, 130, 74, 0.06)';
      for (let b = 0; b < 7; b++) {
        ctx.fillRect(0, h * (0.22 + b * 0.1), w, 13);
      }
    }

    // Crisp fine diagonal feather barbs
    const barbLight = isGold
      ? 'rgba(255, 232, 166, 0.42)'
      : isCovert
        ? 'rgba(214, 164, 96, 0.25)'
        : 'rgba(176, 132, 82, 0.18)';
    const barbDark = isGold ? 'rgba(110, 62, 14, 0.22)' : 'rgba(10, 5, 2, 0.34)';

    for (let y = 26; y < h - 22; y += 3.2) {
      const notch = Math.sin(y * 0.39) > 0.92 ? 0.5 : 1.0;
      ctx.strokeStyle = y % 6.4 < 3.2 ? barbLight : barbDark;
      ctx.lineWidth = 1.3 * notch;

      ctx.beginPath();
      ctx.moveTo(cx - 1, y);
      ctx.quadraticCurveTo(cx - 44, y - 15, cx - 106, y - 34);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + 1, y);
      ctx.quadraticCurveTo(cx + 46, y - 14, cx + 110, y - 32);
      ctx.stroke();
    }

    // Natural tapered pale-horn central rachis shaft
    const shaftGrad = ctx.createLinearGradient(cx, h - 6, cx, 14);
    shaftGrad.addColorStop(0, isGold ? '#f7df99' : '#c4a476');
    shaftGrad.addColorStop(0.65, isGold ? '#e0b44e' : '#856642');
    shaftGrad.addColorStop(1, isGold ? '#edd07c' : '#3d2c1b');
    ctx.strokeStyle = shaftGrad;
    ctx.lineWidth = isPrimary ? 4.4 : 3.6;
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

  // Smooth scalloped dark-walnut eagle body plumage
  function createEagleBodyTexture(THREE) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#2d190c';
    ctx.fillRect(0, 0, size, size);

    const rows = 16;
    const cols = 12;
    const dx = size / cols;
    const dy = size / rows;
    for (let r = -1; r <= rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const x = (c + (r % 2) * 0.5) * dx;
        const y = r * dy;
        const grad = ctx.createRadialGradient(x, y - dy * 0.12, 2, x, y + dy * 0.18, dx * 0.68);
        grad.addColorStop(0.0, '#5a361a');
        grad.addColorStop(0.58, '#3b2210');
        grad.addColorStop(0.88, '#201108');
        grad.addColorStop(1.0, '#875a2b');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, dx * 0.58, 0, Math.PI * 2);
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

  // Refined burnished-gold nape & crown shawl texture
  function createGoldenNapeTexture(THREE) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 0, size);
    bg.addColorStop(0, '#5a3414');
    bg.addColorStop(0.32, '#b87a24');
    bg.addColorStop(0.65, '#e8b648');
    bg.addColorStop(1, '#7a481a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Fine directional lance-hackle feather strokes
    for (let i = 0; i < 190; i++) {
      const x = (i * 29) % size;
      const y = (i * 53) % size;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 232, 152, 0.45)' : 'rgba(92, 50, 14, 0.3)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ((i % 3) - 1) * 3, y + 26);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  // Smoothly cambered 3D feather blade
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
      const camber = Math.sin(t * Math.PI) * (archY || 0.04) + Math.pow(t, 2.3) * (curlTipY || 0.05);
      const cup = -(Math.abs(x) / Math.max(0.001, width * 0.5)) * 0.016;
      pos.setZ(i, camber + cup);
    }
    geo.computeVertexNormals();
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(-Math.PI / 2);
    return geo;
  }

  // Long, straight, broad plank-like Golden Eagle wing airfoil section
  function createWingAirfoilGeometry(THREE, span, rootChord, tipChord, thickness, sweepZ, side) {
    const spanSegs = 10;
    const profileSegs = 14;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= spanSegs; i++) {
      const u = i / spanSegs;
      const x = side * u * span;
      // Broad plank-like chord tapering gently only near the outer wrist
      const chord = rootChord + (tipChord - rootChord) * Math.pow(u, 1.15);
      const thick = thickness * (1 - u * 0.64);
      const zOff = u * sweepZ - Math.sin(u * Math.PI) * 0.05;
      const yArch = Math.sin(u * Math.PI * 0.85) * 0.055;

      for (let j = 0; j <= profileSegs; j++) {
        const v = j / profileSegs;
        const theta = v * Math.PI * 2;
        const xc = (1 - Math.cos(theta)) * 0.5;
        const zLocal = (xc - 0.34) * chord;
        const camberY = Math.sin(xc * Math.PI) * thick * 0.56;
        const halfThick =
          Math.sin(theta) *
          thick *
          (0.66 * Math.sqrt(Math.max(0.001, xc)) * (1 - xc * 0.82) + 0.045 * (1 - xc));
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

  // Sleek, aerodynamic Golden Eagle fuselage (proud chest, clean dorsal line, streamlined tail base)
  function createEagleTorsoGeometry(THREE) {
    const pts = [
      new THREE.Vector2(0.02, -1.24),
      new THREE.Vector2(0.11, -1.04),
      new THREE.Vector2(0.21, -0.74),
      new THREE.Vector2(0.32, -0.34),
      new THREE.Vector2(0.41, 0.06),
      new THREE.Vector2(0.44, 0.4),
      new THREE.Vector2(0.38, 0.74),
      new THREE.Vector2(0.26, 1.0),
      new THREE.Vector2(0.16, 1.18)
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      const z = pos.getZ(i);
      x *= 0.88; // sleek streamlined raptor torso
      if (y < 0) {
        y *= 0.88;
        if (z < 0 && z > -0.92) y -= 0.06 * Math.sin((-z / 0.92) * Math.PI);
      } else {
        y *= 0.72;
        y += 0.035 * Math.exp(-Math.pow((z + 0.16) * 2.0, 2));
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Authentic deep curved downward-hooked eagle beak
  function createHookedBeakGeometry(THREE) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0.0),
      new THREE.Vector3(0, 0.032, -0.16),
      new THREE.Vector3(0, -0.008, -0.31),
      new THREE.Vector3(0, -0.115, -0.37)
    ]);
    const tubularSegs = 14;
    const radialSegs = 10;
    const geo = new THREE.TubeGeometry(curve, tubularSegs, 0.088, radialSegs, false);

    const pos = geo.attributes.position;
    const ringStride = radialSegs + 1;
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const center = curve.getPointAt(t);
      const taperX = Math.pow(1 - t, 0.88) * 0.74 + 0.05;
      const taperY = Math.pow(1 - t, 0.72) * 1.08 + 0.05;
      for (let j = 0; j < ringStride; j++) {
        const idx = i * ringStride + j;
        const vx = pos.getX(idx) - center.x;
        const vy = pos.getY(idx) - center.y;
        const vz = pos.getZ(idx) - center.z;
        pos.setXYZ(idx, center.x + vx * taperX, center.y + vy * taperY, center.z + vz * taperY);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Whisper-subtle warm sunlit rim sheen (keeps the dark eagle crisp against the kaleidoscope without glowing)
  function createGoldenRimMaterial(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffdfa0) },
        uGlowColor: { value: new THREE.Color(0xe69f48) },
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
          float rim = fres * fres * fres * (0.42 + uBoost * 0.35);
          vec3 col = mix(uColor, uGlowColor, fres * 0.5);
          gl_FragColor = vec4(col, rim * 0.38);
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

    // Natural, refined Golden Eagle PBR feather materials (silky walnut-chestnut + burnished gold nape)
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.body,
      bumpMap: tex.body,
      bumpScale: 0.018,
      emissive: 0x261408,
      emissiveIntensity: 0.28,
      roughness: 0.44,
      metalness: 0.08,
      clearcoat: 0.16,
      side: THREE.DoubleSide
    });

    const goldenNapeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.nape,
      emissive: 0x6b420e,
      emissiveIntensity: 0.34,
      roughness: 0.32,
      metalness: 0.24,
      clearcoat: 0.32,
      side: THREE.DoubleSide
    });

    const wingArmMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.body,
      emissive: 0x241307,
      emissiveIntensity: 0.26,
      roughness: 0.42,
      metalness: 0.08,
      side: THREE.DoubleSide
    });

    const primaryMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.primary,
      emissive: 0x180d06,
      emissiveIntensity: 0.26,
      roughness: 0.38,
      metalness: 0.1,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const secondaryMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.secondary,
      emissive: 0x241307,
      emissiveIntensity: 0.28,
      roughness: 0.42,
      metalness: 0.08,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const covertMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.covert,
      emissive: 0x3b210b,
      emissiveIntensity: 0.3,
      roughness: 0.38,
      metalness: 0.12,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const goldFeatherMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.gold,
      emissive: 0x734810,
      emissiveIntensity: 0.36,
      roughness: 0.3,
      metalness: 0.24,
      transparent: true,
      alphaTest: 0.06,
      side: THREE.DoubleSide
    });

    const tailMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.tail,
      emissive: 0x261509,
      emissiveIntensity: 0.3,
      roughness: 0.4,
      metalness: 0.1,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const cereMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4c430,
      emissive: 0x5c3e06,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      clearcoat: 0.5
    });

    const beakMat = new THREE.MeshPhysicalMaterial({
      color: 0x252220,
      emissive: 0x100d0b,
      emissiveIntensity: 0.18,
      roughness: 0.18,
      metalness: 0.24,
      clearcoat: 0.8
    });

    const irisMat = new THREE.MeshBasicMaterial({ color: 0xf0b22e });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x080607 });

    const talonGoldMat = new THREE.MeshStandardMaterial({
      color: 0xe8b636,
      emissive: 0x4f3406,
      emissiveIntensity: 0.2,
      roughness: 0.4
    });

    const clawMat = new THREE.MeshStandardMaterial({
      color: 0x151313,
      roughness: 0.22,
      metalness: 0.3
    });

    const fresnelMat = createGoldenRimMaterial(THREE);

    // 1. Sleek Sculpted Golden Eagle Fuselage + Subtle Warm Rim Sheen
    const torsoGeo = createEagleTorsoGeometry(THREE);
    const torso = new THREE.Mesh(torsoGeo, bodyMat);
    bodyGroup.add(torso);

    const rimShell = new THREE.Mesh(torsoGeo, fresnelMat);
    rimShell.scale.setScalar(1.022);
    bodyGroup.add(rimShell);

    // Tightly shingled dorsal mantle & scapular feathers bridging neck and wings cleanly
    for (let i = 0; i < 7; i++) {
      const t = (i - 3) / 3;
      const mfGeo = createCurvedFeatherGeometry(THREE, 0.72 - Math.abs(t) * 0.1, 0.28, 0.03, -0.02);
      const mf = new THREE.Mesh(mfGeo, Math.abs(t) < 0.38 ? goldFeatherMat : covertMat);
      mf.position.set(t * 0.19, 0.29 - Math.abs(t) * 0.035, -0.34 + Math.abs(t) * 0.12);
      mf.rotation.y = Math.PI * 0.5 - t * 0.18;
      mf.rotation.z = -0.11;
      bodyGroup.add(mf);
    }

    // 2. Proud Extended Golden-Hackled Neck, Flat-Crowned Raptor Head, Fierce Brow & Hooked Beak
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.09, -1.04);
    bodyGroup.add(headPivot);

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.01, 0.2),
      new THREE.Vector3(0, 0.08, -0.14),
      new THREE.Vector3(0, 0.16, -0.44)
    ]);
    const neckGeo = new THREE.TubeGeometry(neckCurve, 12, 0.2, 14, false);
    const nPos = neckGeo.attributes.position;
    for (let i = 0; i < nPos.count; i++) {
      const z = nPos.getZ(i);
      const t = Math.max(0, Math.min(1, (0.2 - z) / 0.64));
      const taper = 1.0 - t * 0.26;
      nPos.setX(i, nPos.getX(i) * taper);
    }
    neckGeo.computeVertexNormals();
    const neck = new THREE.Mesh(neckGeo, goldenNapeMat);
    headPivot.add(neck);

    // Sleek flat-topped Golden Eagle cranium
    const craniumGeo = new THREE.SphereGeometry(0.225, 20, 16);
    craniumGeo.scale(0.86, 0.76, 1.32);
    const cranium = new THREE.Mesh(craniumGeo, goldenNapeMat);
    cranium.position.set(0, 0.18, -0.56);
    headPivot.add(cranium);

    // Sleek flush golden nape shawl feathers lying smoothly backward along the neck (no spiky crest!)
    for (let i = 0; i < 5; i++) {
      const norm = (i - 2) / 2;
      const len = 0.54 - Math.abs(norm) * 0.08;
      const hGeo = createCurvedFeatherGeometry(THREE, len, 0.16, 0.025, -0.02);
      const shawl = new THREE.Mesh(hGeo, goldFeatherMat);
      shawl.position.set(norm * 0.1, 0.3 - Math.abs(norm) * 0.04, -0.48 + Math.abs(norm) * 0.05);
      shawl.rotation.y = Math.PI * 0.5 + norm * 0.2;
      shawl.rotation.z = -0.14;
      headPivot.add(shawl);
    }

    // Prominent raptor supraorbital brow ridges + piercing amber-gold eyes
    [-1, 1].forEach((side) => {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 0.18), bodyMat);
      brow.position.set(side * 0.145, 0.238, -0.66);
      brow.rotation.z = side * -0.24;
      brow.rotation.y = side * 0.16;
      headPivot.add(brow);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), irisMat);
      iris.position.set(side * 0.158, 0.198, -0.66);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 8), pupilMat);
      pupil.position.set(side * 0.182, 0.198, -0.674);
      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.009, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      glint.position.set(side * 0.192, 0.208, -0.682);
      headPivot.add(iris, pupil, glint);
    });

    // Yellow waxy cere + bold hooked dark-horn eagle beak
    const cere = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), cereMat);
    cere.scale.set(0.92, 0.88, 1.18);
    cere.position.set(0, 0.168, -0.84);
    headPivot.add(cere);

    const upperHook = new THREE.Mesh(createHookedBeakGeometry(THREE), beakMat);
    upperHook.position.set(0, 0.168, -0.84);
    headPivot.add(upperHook);

    const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 8), beakMat);
    lowerBeak.scale.set(0.84, 1.0, 0.62);
    lowerBeak.rotateX(-Math.PI * 0.46);
    lowerBeak.position.set(0, 0.122, -0.92);
    headPivot.add(lowerBeak);

    // Booted feathered legs + tucked golden feet & dark curved talons
    [-0.12, 0.12].forEach((lx) => {
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.04, 0.34, 10), covertMat);
      boot.rotation.x = Math.PI * 0.45;
      boot.position.set(lx, -0.26, 0.4);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), talonGoldMat);
      foot.position.set(lx, -0.24, 0.6);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.1, 6), clawMat);
      claw.rotation.x = Math.PI * 0.72;
      claw.position.set(lx, -0.28, 0.66);
      bodyGroup.add(boot, foot, claw);
    });

    // 3. Broad, Graceful Banded Golden Eagle Wedge Tail (9 rectrices + 5 upper tail-coverts)
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.03, 1.06);
    bodyGroup.add(tailPivot);

    const tailFeathers = [];
    const TAIL_COUNT = 9;
    for (let i = 0; i < TAIL_COUNT; i++) {
      const norm = (i / (TAIL_COUNT - 1)) * 2 - 1;
      const baseAngle = norm * 0.42;
      const len = 1.72 - Math.pow(Math.abs(norm), 1.8) * 0.26;
      const width = 0.34 - Math.abs(norm) * 0.03;
      const fGeo = createCurvedFeatherGeometry(THREE, len, width, 0.03, 0.03);
      const f = new THREE.Mesh(fGeo, tailMat);
      f.position.set(norm * 0.12, -Math.abs(norm) * 0.018, 0.02);
      f.rotation.y = Math.PI * 0.5 + baseAngle;
      tailPivot.add(f);
      tailFeathers.push({ mesh: f, norm, baseAngle });
    }

    for (let i = 0; i < 5; i++) {
      const norm = (i / 4) * 2 - 1;
      const ucGeo = createCurvedFeatherGeometry(THREE, 0.78 - Math.abs(norm) * 0.08, 0.26, 0.035, 0.01);
      const uc = new THREE.Mesh(ucGeo, covertMat);
      uc.position.set(norm * 0.13, 0.075 - Math.abs(norm) * 0.014, -0.09);
      uc.rotation.y = Math.PI * 0.5 + norm * 0.25;
      tailPivot.add(uc);
    }

    // 4. LONG, BROAD, PLANK-LIKE 3-STAGE ARTICULATED GOLDEN EAGLE WINGS
    function buildEagleWing(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.28, 0.12, -0.22);

      // Broad straight plank inner wing airfoil (shoulder -> elbow)
      const innerSpan = 1.38;
      const innerAirfoilGeo = createWingAirfoilGeometry(THREE, innerSpan, 1.08, 0.94, 0.17, 0.06, side);
      const innerArm = new THREE.Mesh(innerAirfoilGeo, wingArmMat);
      shoulder.add(innerArm);

      // Two tightly shingled covert rows (with subtle warm tawny-gold upper carpal bar)
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 7; i++) {
          const u = (i + 0.3) / 7;
          const len = (row === 0 ? 0.62 : 0.82) - u * 0.05;
          const fGeo = createCurvedFeatherGeometry(THREE, len, 0.29, 0.03, -0.02);
          const useGoldBand = row === 0 && i >= 1 && i <= 4;
          const cov = new THREE.Mesh(fGeo, useGoldBand ? goldFeatherMat : covertMat);
          cov.position.set(
            side * (0.08 + u * (innerSpan - 0.08)),
            0.09 - row * 0.025,
            -0.18 + row * 0.22 + u * 0.05
          );
          cov.rotation.y = Math.PI * 0.5 - side * (0.1 + u * 0.08);
          cov.rotation.z = -0.07;
          shoulder.add(cov);
        }
      }

      // 7 Broad dark-walnut inner secondary feathers along trailing edge
      for (let i = 0; i < 7; i++) {
        const u = (i + 0.25) / 7;
        const len = 1.28 - u * 0.05;
        const sGeo = createCurvedFeatherGeometry(THREE, len, 0.31, 0.04, -0.04);
        const sec = new THREE.Mesh(sGeo, secondaryMat);
        sec.position.set(side * (0.1 + u * (innerSpan - 0.05)), 0.015, 0.18 + u * 0.07);
        sec.rotation.y = Math.PI * 0.5 - side * (0.08 + u * 0.12);
        shoulder.add(sec);
      }

      // --- MID-WING / ELBOW JOINT ---
      const elbow = new THREE.Group();
      elbow.position.set(side * innerSpan, 0.02, 0.06);
      shoulder.add(elbow);

      const midSpan = 1.06;
      const midAirfoilGeo = createWingAirfoilGeometry(THREE, midSpan, 0.92, 0.6, 0.12, 0.08, side);
      const midArm = new THREE.Mesh(midAirfoilGeo, wingArmMat);
      elbow.add(midArm);

      // Mid-wing flush coverts + 5 outer secondaries
      for (let i = 0; i < 5; i++) {
        const u = (i + 0.3) / 5;
        const covGeo = createCurvedFeatherGeometry(THREE, 0.68 - u * 0.09, 0.26, 0.03, -0.02);
        const cov = new THREE.Mesh(covGeo, i < 3 ? covertMat : goldFeatherMat);
        cov.position.set(side * (u * midSpan * 0.92), 0.052, -0.04 + u * 0.09);
        cov.rotation.y = Math.PI * 0.5 - side * (0.2 + u * 0.16);
        elbow.add(cov);

        const sGeo = createCurvedFeatherGeometry(THREE, 1.24 - u * 0.1, 0.29, 0.038, -0.035);
        const sec = new THREE.Mesh(sGeo, secondaryMat);
        sec.position.set(side * (u * midSpan * 0.94), 0.0, 0.18 + u * 0.08);
        sec.rotation.y = Math.PI * 0.5 - side * (0.22 + u * 0.18);
        elbow.add(sec);
      }

      // --- OUTER WRIST / SQUARE SLOTTED EAGLE WINGTIP FINGERS ---
      const wrist = new THREE.Group();
      wrist.position.set(side * midSpan, 0.01, 0.09);
      elbow.add(wrist);

      // Authentic tiny Alula feather at leading edge of wrist
      const alulaGeo = createCurvedFeatherGeometry(THREE, 0.46, 0.14, 0.02, 0.04);
      const alula = new THREE.Mesh(alulaGeo, covertMat);
      alula.position.set(side * 0.06, 0.05, -0.18);
      alula.rotation.y = side > 0 ? 0.18 : Math.PI - 0.18;
      wrist.add(alula);

      // 7 Iconic Widely-Slotted Fingered Golden Eagle Primary Feathers curling upward gracefully!
      const primaries = [];
      const PRIM_COUNT = 7;
      for (let i = 0; i < PRIM_COUNT; i++) {
        const t = i / (PRIM_COUNT - 1);
        // Classic broad squared-off eagle wingtip profile (middle primaries nearly equal length!)
        const len = 1.66 - Math.pow(Math.abs(t - 0.3), 1.6) * 0.48;
        const width = 0.24 + t * 0.05;
        const tipCurl = 0.26 * (1 - t * 0.6);
        const pGeo = createCurvedFeatherGeometry(THREE, len, width, 0.045, tipCurl);
        const pMesh = new THREE.Mesh(pGeo, primaryMat);
        const sweepAngle = -0.16 + t * 1.02;
        const baseRotY = side > 0 ? -sweepAngle : Math.PI + sweepAngle;
        pMesh.position.set(side * (0.04 * (1 - t)), 0.01 - t * 0.02, -0.12 + t * 0.26);
        pMesh.rotation.y = baseRotY;
        wrist.add(pMesh);
        primaries.push({ mesh: pMesh, t, baseRotY });
      }

      return { shoulder, elbow, wrist, primaries, side };
    }

    const leftWing = buildEagleWing(-1);
    const rightWing = buildEagleWing(1);
    bodyGroup.add(leftWing.shoulder);
    bodyGroup.add(rightWing.shoulder);

    // Warm sunlit local key light so chestnut & golden feathers stay crisp and rich in the dark void
    const birdLight = new THREE.PointLight(0xffe4ad, 2.1, 24, 1.4);
    birdLight.position.set(0, 1.8, 1.0);
    bodyGroup.add(birdLight);

    // Relaxed, majestic Golden Eagle soaring & slow-wingbeat state
    let flapPhase = 0;
    let prevSin = 0;
    let currentBank = 0;
    let currentPitchVis = 0;
    let currentFlapAmp = 0.28;
    let glideBlend = 0.6; // starts serene & poised
    let soarClock = 0;
    let thermalTime = 0;

    function resetTrail() {
      // No wingtip trails or dots — clean open air around the eagle
    }

    function animateWing(wing, s, c, flapAmp, glideB, boostB, thermalWave) {
      const side = wing.side;
      // Golden Eagles soar with an iconic relaxed upward V-dihedral and subtle thermal poise
      const dihedral = 0.17 * glideB + 0.05 * (1 - glideB);
      const thermalSway = thermalWave * 0.032 * glideB;
      const shoulderFlap = s * flapAmp * 0.85 + dihedral + thermalSway;
      const shoulderSweep = -c * flapAmp * 0.14 * (1 - glideB) - 0.06 * glideB;
      const shoulderTwist = c * flapAmp * 0.18 * (1 - glideB);

      const elbowLag = Math.sin(flapPhase - 0.58);
      const elbowFlap = elbowLag * flapAmp * 0.36 - 0.05 * glideB;

      const wristLag = Math.sin(flapPhase - 1.2);
      const wristFlap = wristLag * flapAmp * 0.58 - 0.06 * glideB;
      const wristFold = Math.max(0, -c) * flapAmp * 0.18 * (1 - glideB);

      wing.shoulder.rotation.set(shoulderTwist, side * shoulderSweep, side * shoulderFlap);
      wing.elbow.rotation.set(0, side * (-0.04 * glideB), side * elbowFlap);
      wing.wrist.rotation.set(0, side * wristFold, side * wristFlap);

      // Slotted eagle wingtip fingers spread gracefully and curl upward under soaring lift
      const liftLoad = Math.max(0, -s) * (1 - glideB) * 0.7 + boostB * 0.4 + glideB * 0.65;
      for (let i = 0; i < wing.primaries.length; i++) {
        const p = wing.primaries[i];
        const tipFlex = (1 - p.t) * (0.18 + liftLoad * 0.24);
        const splay = (p.t - 0.35) * liftLoad * 0.22;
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
      const onFlap = params.onFlap;

      thermalTime += dt;
      soarClock += dt;

      // Authentic relaxed Golden Eagle flight rhythm:
      // - Shift/Glide: continuous serene wide-winged soaring
      // - Boost/Hoop surge (speedNorm > 0.62 or boostBurst > 0.15): deep, steady, commanding eagle wingbeats
      // - Normal cruise: alternates naturally between 2–3 slow dignified wingbeats (~2.2s)
      //   and a long graceful soaring glide (~3.6s)!
      const isActivePower = !isGliding && (speedNorm > 0.62 || boostBurst > 0.15);
      const cyclePos = soarClock % 5.8;
      const cruiseSoaring = !isActivePower && cyclePos >= 2.2;
      const targetGlide = isGliding ? 1.0 : cruiseSoaring ? 0.92 : 0.0;
      glideBlend += (targetGlide - glideBlend) * Math.min(1, dt * 2.6);

      // Slow, dignified, unhurried eagle cadence (1.25 Hz cruise -> 2.3 Hz powerful boost)
      const baseFreq = isActivePower ? 1.75 + speedNorm * 0.75 + boostBurst * 0.55 : 1.18 + speedNorm * 0.35;
      const flapFreq = baseFreq * (1 - glideBlend * 0.72);
      const targetAmp = (isActivePower ? 0.48 + boostBurst * 0.16 : 0.36) * (1 - glideBlend * 0.92);
      currentFlapAmp += (targetAmp - currentFlapAmp) * Math.min(1, dt * 3.8);

      flapPhase += dt * flapFreq * Math.PI * 2;
      const s = Math.sin(flapPhase);
      const c = Math.cos(flapPhase);

      if (glideBlend < 0.55 && prevSin >= 0 && s < 0 && onFlap) {
        onFlap(Math.min(0.85, speedNorm * 0.75 + boostBurst * 0.4));
      }
      prevSin = s;

      const thermalWave = Math.sin(thermalTime * 1.15);
      animateWing(leftWing, s, c, currentFlapAmp, glideBlend, boostBurst, thermalWave);
      animateWing(rightWing, s, c, currentFlapAmp, glideBlend, boostBurst, thermalWave);

      // Gentle unhurried vertical float opposite slow downstrokes
      bodyGroup.position.y = -s * currentFlapAmp * 0.065 + thermalWave * 0.025 * glideBlend;

      // Silky, unhurried regal banking into turns.
      // Sign: turnRate > 0 is a left turn (yaw increases, forward veers screen-left).
      // The bird faces -Z with its left wing at -X, so a positive rotation.z drops
      // the left wing and raises the right — i.e. banks left, into the turn.
      const targetBank = Math.max(-0.76, Math.min(0.76, turnRate * 0.68));
      currentBank += (targetBank - currentBank) * Math.min(1, dt * 4.4);
      bodyGroup.rotation.z = currentBank;

      // Eagle head stabilizes cleanly to horizon and gazes smoothly into turns
      headPivot.rotation.y = Math.max(-0.28, Math.min(0.28, turnRate * 0.22));
      headPivot.rotation.z = -currentBank * 0.48;
      headPivot.rotation.x = Math.max(-0.18, Math.min(0.18, pitchRate * 0.12));

      const targetPitchVis = Math.max(-0.22, Math.min(0.22, pitchRate * 0.17));
      currentPitchVis += (targetPitchVis - currentPitchVis) * Math.min(1, dt * 4.6);
      bodyGroup.rotation.x = currentPitchVis;
      tailPivot.rotation.x = -currentPitchVis * 0.85 - s * 0.03;
      tailPivot.rotation.z = -currentBank * 0.22;

      const spreadMult = 1.0 + glideBlend * 0.36 + Math.min(0.24, Math.abs(turnRate) * 0.18);
      for (let i = 0; i < tailFeathers.length; i++) {
        const tf = tailFeathers[i];
        tf.mesh.rotation.y = Math.PI * 0.5 + tf.baseAngle * spreadMult;
      }

      // Subtle warm sunlit rim highlight on boost
      fresnelMat.uniforms.uBoost.value = Math.min(1.0, speedNorm * 0.35 + boostBurst * 0.75);
    }

    scene.add(root);

    return {
      root,
      bodyGroup,
      update,
      resetTrail
    };
  }

  // Serene miniature Golden Eagle soaring overhead inside the Hall of Mirrors
  function createMiniBird(THREE) {
    const tex = getTextures(THREE);
    const group = new THREE.Group();

    const matBody = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.body,
      emissive: 0x261408,
      emissiveIntensity: 0.3,
      roughness: 0.42
    });
    const matGold = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.nape,
      emissive: 0x6b420e,
      emissiveIntensity: 0.36,
      roughness: 0.32,
      metalness: 0.22
    });
    const matPrimary = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.primary,
      emissive: 0x1a0e06,
      emissiveIntensity: 0.28,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });
    const matTail = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.tail,
      emissive: 0x261509,
      emissiveIntensity: 0.3,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });

    const torso = new THREE.Mesh(createEagleTorsoGeometry(THREE), matBody);
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), matGold);
    head.scale.set(0.88, 0.78, 1.28);
    head.position.set(0, 0.2, -1.32);
    group.add(head);

    const beak = new THREE.Mesh(createHookedBeakGeometry(THREE), new THREE.MeshStandardMaterial({ color: 0x24201e }));
    beak.position.set(0, 0.18, -1.52);
    group.add(beak);

    for (let i = 0; i < 5; i++) {
      const n = (i / 4) * 2 - 1;
      const tf = new THREE.Mesh(createCurvedFeatherGeometry(THREE, 1.45, 0.3, 0.03, 0.03), matTail);
      tf.position.set(n * 0.1, 0.02, 1.02);
      tf.rotation.y = Math.PI * 0.5 + n * 0.38;
      group.add(tf);
    }

    const wings = [-1, 1].map((side) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.28, 0.11, -0.2);
      const arm = new THREE.Mesh(createWingAirfoilGeometry(THREE, 1.65, 0.94, 0.48, 0.13, 0.1, side), matBody);
      wg.add(arm);
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const pf = new THREE.Mesh(
          createCurvedFeatherGeometry(THREE, 1.56 - t * 0.26, 0.26, 0.04, 0.2 * (1 - t)),
          matPrimary
        );
        pf.position.set(side * (0.55 + (1 - t) * 1.0), 0.01, -0.05 + t * 0.26);
        pf.rotation.y = side > 0 ? -(-0.14 + t * 1.1) : Math.PI + (-0.14 + t * 1.1);
        wg.add(pf);
      }
      group.add(wg);
      return { wg, side };
    });

    group.scale.setScalar(0.42);
    return {
      group,
      update(t) {
        // Serene slow soaring thermal glide in the Hall of Mirrors
        const glideCycle = Math.max(0, Math.sin(t * 0.55));
        wings.forEach(({ wg, side }) => {
          wg.rotation.z = side * (0.14 + Math.sin(t * 2.4) * 0.34 * glideCycle);
        });
      }
    };
  }

  window.MirrorsBird = { createBird, createMiniBird };
})();
