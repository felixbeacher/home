(function () {
  'use strict';

  // Procedural high-resolution single-feather texture (shaft + hundreds of delicate angled barbs + gossamer alpha)
  function createFeatherTexture(THREE) {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // Outer translucent feather silhouette mask
    const cx = w * 0.5;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, h - 10);
    // Asymmetric natural vane (left slightly narrower leading vane, right fuller trailing vane)
    ctx.bezierCurveTo(cx - 58, h * 0.78, cx - 92, h * 0.34, cx - 44, h * 0.08);
    ctx.quadraticCurveTo(cx, 6, cx + 48, h * 0.09);
    ctx.bezierCurveTo(cx + 108, h * 0.36, cx + 74, h * 0.78, cx, h - 10);
    ctx.closePath();
    ctx.clip();

    // Soft opalescent base fill fading gently toward outer vane edges
    const baseGrad = ctx.createRadialGradient(cx, h * 0.48, 8, cx, h * 0.48, w * 0.52);
    baseGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
    baseGrad.addColorStop(0.55, 'rgba(244, 250, 255, 0.88)');
    baseGrad.addColorStop(0.84, 'rgba(220, 240, 255, 0.58)');
    baseGrad.addColorStop(1.0, 'rgba(210, 236, 255, 0.08)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Fine diagonal feather barbs radiating from the central rachis
    for (let y = 34; y < h - 32; y += 3.2) {
      const progress = y / h;
      const notch = (Math.sin(y * 0.37) > 0.92) ? 0.65 : 1.0;
      const alpha = (0.28 + 0.32 * Math.sin(progress * Math.PI)) * notch;
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.4;

      // Left vane barbs
      ctx.beginPath();
      ctx.moveTo(cx - 1, y);
      ctx.quadraticCurveTo(cx - 42, y - 16, cx - 104, y - 34);
      ctx.stroke();

      // Right vane barbs
      ctx.beginPath();
      ctx.moveTo(cx + 1, y);
      ctx.quadraticCurveTo(cx + 48, y - 15, cx + 114, y - 32);
      ctx.stroke();
    }

    // Subtle cool sky-pearl shadow lines between barb groups for tactile depth
    ctx.strokeStyle = 'rgba(170, 200, 235, 0.22)';
    ctx.lineWidth = 1.2;
    for (let y = 44; y < h - 40; y += 11) {
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(cx - 96, y - 30);
      ctx.moveTo(cx, y);
      ctx.lineTo(cx + 106, y - 28);
      ctx.stroke();
    }

    // Luminous central rachis (feather quill shaft) tapering to the tip
    const shaftGrad = ctx.createLinearGradient(cx, h - 10, cx, 18);
    shaftGrad.addColorStop(0, 'rgba(255, 252, 240, 1.0)');
    shaftGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.92)');
    shaftGrad.addColorStop(1, 'rgba(255, 255, 255, 0.25)');
    ctx.strokeStyle = shaftGrad;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, h - 8);
    ctx.lineTo(cx, 20);
    ctx.stroke();

    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  // Procedural soft scalloped body-plumage texture for torso, neck & mantle
  function createBodyPlumageTexture(THREE) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fbff';
    ctx.fillRect(0, 0, size, size);

    const rows = 14;
    const cols = 10;
    const dx = size / cols;
    const dy = size / rows;
    for (let r = -1; r <= rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const x = (c + (r % 2) * 0.5) * dx;
        const y = r * dy;
        const grad = ctx.createRadialGradient(x, y, 2, x, y + dy * 0.2, dx * 0.72);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        grad.addColorStop(0.7, 'rgba(232, 242, 255, 0.72)');
        grad.addColorStop(1, 'rgba(186, 208, 238, 0.45)');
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

  // Build an organically curved 3D feather blade (cambered along length and cupped slightly across width)
  function createCurvedFeatherGeometry(THREE, length, width, archY, curlTipY) {
    const segL = 8;
    const segW = 2;
    const geo = new THREE.PlaneGeometry(width, length, segW, segL);
    // Anchor base of feather at y = 0, extending toward +Y (we orient after)
    geo.translate(0, length * 0.5, 0);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, y / length));
      // Smooth aerodynamic camber + subtle aeroelastic tip up-curl
      const camber = Math.sin(t * Math.PI) * (archY || 0.05) + Math.pow(t, 2.4) * (curlTipY || 0.06);
      // Slight concave cup across feather width
      const cup = -(Math.abs(x) / Math.max(0.001, width * 0.5)) * 0.018;
      pos.setZ(i, camber + cup);
    }
    geo.computeVertexNormals();
    // Lay flat in XZ plane pointing outward along +X (quill base at origin)
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(-Math.PI / 2);
    return geo;
  }

  // Build a smooth sculpted cambered airfoil wing section (thick rounded leading edge -> thin trailing edge)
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
      const thick = thickness * (1 - u * 0.72);
      const zOff = u * sweepZ - Math.sin(u * Math.PI) * 0.08;
      const yArch = Math.sin(u * Math.PI * 0.85) * 0.06;

      for (let j = 0; j <= profileSegs; j++) {
        const v = j / profileSegs;
        const theta = v * Math.PI * 2;
        // Airfoil contour: leading edge at -chord*0.35, trailing edge at +chord*0.65
        const xc = (1 - Math.cos(theta)) * 0.5; // 0 at leading edge, 1 at trailing edge
        const zLocal = (xc - 0.34) * chord;
        // Camber line + NACA-like smooth thickness distribution
        const camberY = Math.sin(xc * Math.PI) * thick * 0.55;
        const halfThick =
          Math.sin(theta) *
          thick *
          (0.65 * Math.sqrt(Math.max(0.001, xc)) * (1 - xc * 0.82) + 0.05 * (1 - xc));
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

  // Sculpted avian fuselage via organic Lathe + dorsal/ventral shaping
  function createAvianTorsoGeometry(THREE) {
    // Profile along local Y (from tail base at -1.0 to chest/neck collar at +1.05), rotated to face -Z
    const pts = [
      new THREE.Vector2(0.02, -1.06),
      new THREE.Vector2(0.11, -0.92),
      new THREE.Vector2(0.21, -0.68),
      new THREE.Vector2(0.32, -0.35),
      new THREE.Vector2(0.41, 0.02),
      new THREE.Vector2(0.43, 0.34),
      new THREE.Vector2(0.37, 0.64),
      new THREE.Vector2(0.25, 0.88),
      new THREE.Vector2(0.15, 1.04)
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    // Rotate so +Y points toward -Z (forward)
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      const z = pos.getZ(i);
      // Slight avian horizontal slimming + proud rounded breast keel + sleek arched spine
      x *= 0.9;
      if (y < 0) {
        y *= 0.86; // fuller breast curve underneath
        if (z < 0 && z > -0.8) y -= 0.055 * Math.sin((-z / 0.8) * Math.PI);
      } else {
        y *= 0.74; // sleek aerodynamic back/mantle
        y += 0.04 * Math.exp(-Math.pow((z + 0.15) * 2.1, 2));
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Smooth translucent Fresnel halo material for ethereal rim-lit silhouette
  function createFresnelRimMaterial(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xeef7ff) },
        uGlowColor: { value: new THREE.Color(0x9be8ff) },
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
          float rim = fres * fres * (0.45 + uBoost * 0.45);
          vec3 col = mix(uColor, uGlowColor, fres);
          gl_FragColor = vec4(col, rim * 0.58);
        }
      `
    });
  }

  // Shared texture cache so mini-birds & main bird share GPU textures cleanly
  let cachedFeatherTex = null;
  let cachedPlumageTex = null;
  function getTextures(THREE) {
    if (!cachedFeatherTex) cachedFeatherTex = createFeatherTexture(THREE);
    if (!cachedPlumageTex) cachedPlumageTex = createBodyPlumageTexture(THREE);
    return { featherTex: cachedFeatherTex, plumageTex: cachedPlumageTex };
  }

  function createBird(THREE, scene) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    bodyGroup.scale.setScalar(0.84);
    root.add(bodyGroup);

    const { featherTex, plumageTex } = getTextures(THREE);

    // High-fidelity opalescent translucent white plumage materials
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: plumageTex,
      bumpMap: plumageTex,
      bumpScale: 0.014,
      emissive: 0xd5e8ff,
      emissiveIntensity: 0.36,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
      iridescence: 0.78,
      iridescenceIOR: 1.38,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });

    const wingArmMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: plumageTex,
      emissive: 0xdceeff,
      emissiveIntensity: 0.38,
      roughness: 0.2,
      metalness: 0.04,
      clearcoat: 0.55,
      iridescence: 0.72,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide
    });

    const featherMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: featherTex,
      emissive: 0xe6f2ff,
      emissiveIntensity: 0.44,
      roughness: 0.18,
      metalness: 0.03,
      iridescence: 0.82,
      iridescenceIOR: 1.35,
      transparent: true,
      opacity: 0.9,
      alphaTest: 0.03,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const covertMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbfdff,
      map: featherTex,
      emissive: 0xd8ecff,
      emissiveIntensity: 0.36,
      roughness: 0.22,
      iridescence: 0.68,
      transparent: true,
      opacity: 0.82,
      alphaTest: 0.04,
      side: THREE.DoubleSide
    });

    const beakMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff3d8,
      emissive: 0xffe2a8,
      emissiveIntensity: 0.25,
      roughness: 0.16,
      metalness: 0.15,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.92
    });

    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: 0x10182b,
      roughness: 0.05,
      metalness: 0.2,
      clearcoat: 1.0
    });

    const innerGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfff8e6,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const fresnelMat = createFresnelRimMaterial(THREE);

    // 1. Anatomically sculpted avian fuselage + translucent Fresnel outer mantle + luminous soul heart
    const torsoGeo = createAvianTorsoGeometry(THREE);
    const torso = new THREE.Mesh(torsoGeo, bodyMat);
    bodyGroup.add(torso);

    const rimShell = new THREE.Mesh(torsoGeo, fresnelMat);
    rimShell.scale.setScalar(1.035);
    bodyGroup.add(rimShell);

    const heartGeo = new THREE.SphereGeometry(0.22, 16, 12);
    heartGeo.scale(0.85, 0.72, 1.9);
    const heart = new THREE.Mesh(heartGeo, innerGlowMat);
    heart.position.set(0, 0.02, -0.08);
    bodyGroup.add(heart);

    // Subtle dorsal mantle feathers bridging shoulder blades cleanly
    for (let i = 0; i < 5; i++) {
      const t = (i - 2) / 2;
      const mfGeo = createCurvedFeatherGeometry(THREE, 0.56, 0.22, 0.03, -0.02);
      const mf = new THREE.Mesh(mfGeo, covertMat);
      mf.position.set(t * 0.14, 0.27 - Math.abs(t) * 0.03, -0.22 + Math.abs(t) * 0.08);
      mf.rotation.y = Math.PI * 0.5 - t * 0.18;
      mf.rotation.z = -0.1;
      bodyGroup.add(mf);
    }

    // 2. Sculpted S-Curved Neck, Articulated Head, Eyes, Plume Crest & Two-Part Beak
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.08, -0.88);
    bodyGroup.add(headPivot);

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, 0.14),
      new THREE.Vector3(0, 0.1, -0.12),
      new THREE.Vector3(0, 0.21, -0.34)
    ]);
    const neckGeo = new THREE.TubeGeometry(neckCurve, 12, 0.16, 14, false);
    // Taper neck radius smoothly from chest toward head
    const nPos = neckGeo.attributes.position;
    for (let i = 0; i < nPos.count; i++) {
      const z = nPos.getZ(i);
      const t = Math.max(0, Math.min(1, (0.14 - z) / 0.48));
      const taper = 1.0 - t * 0.28;
      nPos.setX(i, nPos.getX(i) * taper);
    }
    neckGeo.computeVertexNormals();
    const neck = new THREE.Mesh(neckGeo, bodyMat);
    headPivot.add(neck);

    const craniumGeo = new THREE.SphereGeometry(0.215, 20, 16);
    craniumGeo.scale(0.86, 0.84, 1.18);
    const cranium = new THREE.Mesh(craniumGeo, bodyMat);
    cranium.position.set(0, 0.23, -0.45);
    headPivot.add(cranium);

    const craniumRim = new THREE.Mesh(craniumGeo, fresnelMat);
    craniumRim.position.copy(cranium.position);
    craniumRim.scale.setScalar(1.04);
    headPivot.add(craniumRim);

    // Glossy obsidian eyes with delicate specular catchlights
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), eyeMat);
      eye.position.set(side * 0.155, 0.255, -0.53);
      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.011, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      glint.position.set(side * 0.178, 0.268, -0.552);
      headPivot.add(eye, glint);
    });

    // Two-part sculpted ivory beak (arched upper culmen + sleek lower mandible)
    const upperBeakGeo = new THREE.ConeGeometry(0.062, 0.36, 10);
    upperBeakGeo.scale(0.88, 1.0, 0.72);
    upperBeakGeo.rotateX(-Math.PI * 0.52);
    const upperBeak = new THREE.Mesh(upperBeakGeo, beakMat);
    upperBeak.position.set(0, 0.215, -0.78);
    headPivot.add(upperBeak);

    const lowerBeakGeo = new THREE.ConeGeometry(0.045, 0.26, 8);
    lowerBeakGeo.scale(0.85, 1.0, 0.6);
    lowerBeakGeo.rotateX(-Math.PI * 0.48);
    const lowerBeak = new THREE.Mesh(lowerBeakGeo, beakMat);
    lowerBeak.position.set(0, 0.185, -0.73);
    headPivot.add(lowerBeak);

    // Sweeping translucent crest plumes trailing back gracefully from the crown
    const crestPlumes = [];
    [-0.14, 0, 0.14].forEach((angle, idx) => {
      const len = idx === 1 ? 0.56 : 0.44;
      const cGeo = createCurvedFeatherGeometry(THREE, len, 0.11, 0.05, 0.04);
      const plume = new THREE.Mesh(cGeo, featherMat);
      plume.position.set(angle * 0.3, 0.37, -0.4);
      plume.rotation.y = Math.PI * 0.5 + angle;
      plume.rotation.z = 0.18;
      headPivot.add(plume);
      crestPlumes.push(plume);
    });

    // Subtle streamlined tucked talons under lower belly
    [-0.1, 0.1].forEach((lx) => {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.28, 8), bodyMat);
      thigh.rotation.x = Math.PI * 0.42;
      thigh.position.set(lx, -0.26, 0.35);
      bodyGroup.add(thigh);
    });

    // 3. Lush Two-Tiered Articulated Tail (9 individual curved rectrices + 5 upper coverts)
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.03, 0.88);
    bodyGroup.add(tailPivot);

    const tailFeathers = [];
    const TAIL_COUNT = 9;
    for (let i = 0; i < TAIL_COUNT; i++) {
      const norm = (i / (TAIL_COUNT - 1)) * 2 - 1; // -1 .. +1
      const baseAngle = norm * 0.44;
      // Graceful subtly forked/rounded dove-swallow tail silhouette
      const len = 1.48 - Math.abs(norm) * 0.14 + Math.pow(Math.abs(norm), 2.2) * 0.22;
      const width = 0.28 - Math.abs(norm) * 0.04;
      const fGeo = createCurvedFeatherGeometry(THREE, len, width, 0.03, 0.05);
      const f = new THREE.Mesh(fGeo, featherMat);
      f.position.set(norm * 0.11, -Math.abs(norm) * 0.02, 0.02);
      f.rotation.y = Math.PI * 0.5 + baseAngle;
      tailPivot.add(f);
      tailFeathers.push({ mesh: f, norm, baseAngle });
    }

    // 5 soft overlapping upper tail-coverts bridging rump to tail fan
    for (let i = 0; i < 5; i++) {
      const norm = (i / 4) * 2 - 1;
      const ucGeo = createCurvedFeatherGeometry(THREE, 0.64 - Math.abs(norm) * 0.08, 0.22, 0.035, 0.01);
      const uc = new THREE.Mesh(ucGeo, covertMat);
      uc.position.set(norm * 0.12, 0.07 - Math.abs(norm) * 0.015, -0.08);
      uc.rotation.y = Math.PI * 0.5 + norm * 0.26;
      tailPivot.add(uc);
    }

    // 4. TRUE 3-STAGE ARTICULATED LAYERED WINGS (Shoulder -> Forearm -> Wrist + Individual Primaries)
    function buildHiFiWing(side) {
      // side: -1 left, +1 right
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.27, 0.11, -0.18);

      // Inner sculpted cambered wing airfoil (shoulder -> elbow)
      const innerSpan = 1.18;
      const innerAirfoilGeo = createWingAirfoilGeometry(THREE, innerSpan, 0.88, 0.74, 0.15, 0.12, side);
      const innerArm = new THREE.Mesh(innerAirfoilGeo, wingArmMat);
      shoulder.add(innerArm);

      // Upper inner coverts (2 overlapping scalloped rows roofing the inner wing)
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 6; i++) {
          const u = (i + 0.3) / 6;
          const len = (row === 0 ? 0.52 : 0.68) - u * 0.08;
          const fGeo = createCurvedFeatherGeometry(THREE, len, 0.25, 0.035, -0.02);
          const cov = new THREE.Mesh(fGeo, covertMat);
          cov.position.set(
            side * (0.1 + u * (innerSpan - 0.12)),
            0.08 - row * 0.025,
            -0.12 + row * 0.18 + u * 0.08
          );
          // Point feather backward along trailing edge with slight outward rake
          cov.rotation.y = Math.PI * 0.5 - side * (0.16 + u * 0.12);
          cov.rotation.z = -0.08;
          shoulder.add(cov);
        }
      }

      // 6 Secondary flight feathers along inner trailing edge
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.25) / 6;
        const len = 1.08 - u * 0.08;
        const sGeo = createCurvedFeatherGeometry(THREE, len, 0.27, 0.04, -0.05);
        const sec = new THREE.Mesh(sGeo, featherMat);
        sec.position.set(side * (0.12 + u * (innerSpan - 0.08)), 0.02, 0.12 + u * 0.12);
        sec.rotation.y = Math.PI * 0.5 - side * (0.12 + u * 0.18);
        shoulder.add(sec);
      }

      // --- MID-WING / ELBOW JOINT ---
      const elbow = new THREE.Group();
      elbow.position.set(side * innerSpan, 0.02, 0.12);
      shoulder.add(elbow);

      const midSpan = 0.92;
      const midAirfoilGeo = createWingAirfoilGeometry(THREE, midSpan, 0.72, 0.44, 0.1, 0.14, side);
      const midArm = new THREE.Mesh(midAirfoilGeo, wingArmMat);
      elbow.add(midArm);

      // Mid-wing upper coverts + 4 outer secondary feathers
      for (let i = 0; i < 4; i++) {
        const u = (i + 0.3) / 4;
        const covGeo = createCurvedFeatherGeometry(THREE, 0.58 - u * 0.1, 0.23, 0.03, -0.02);
        const cov = new THREE.Mesh(covGeo, covertMat);
        cov.position.set(side * (u * midSpan * 0.9), 0.045, -0.02 + u * 0.12);
        cov.rotation.y = Math.PI * 0.5 - side * (0.28 + u * 0.22);
        elbow.add(cov);

        const sGeo = createCurvedFeatherGeometry(THREE, 1.05 - u * 0.12, 0.25, 0.035, -0.04);
        const sec = new THREE.Mesh(sGeo, featherMat);
        sec.position.set(side * (u * midSpan * 0.92), 0.0, 0.14 + u * 0.1);
        sec.rotation.y = Math.PI * 0.5 - side * (0.3 + u * 0.26);
        elbow.add(sec);
      }

      // --- OUTER WRIST / PRIMARY HAND JOINT ---
      const wrist = new THREE.Group();
      wrist.position.set(side * midSpan, 0.01, 0.14);
      elbow.add(wrist);

      // Authentic tiny Alula (leading-edge thumb feather tuft at wrist)
      const alulaGeo = createCurvedFeatherGeometry(THREE, 0.42, 0.12, 0.02, 0.04);
      const alula = new THREE.Mesh(alulaGeo, covertMat);
      alula.position.set(side * 0.06, 0.04, -0.14);
      alula.rotation.y = side > 0 ? 0.22 : Math.PI - 0.22;
      wrist.add(alula);

      // 8 Individually articulated long Primary Flight Feathers fanning gracefully outward!
      const primaries = [];
      const PRIM_COUNT = 8;
      for (let i = 0; i < PRIM_COUNT; i++) {
        const t = i / (PRIM_COUNT - 1); // 0 = outermost longest leading primary, 1 = innermost primary
        const len = 1.62 - Math.abs(t - 0.22) * 0.58;
        const width = 0.23 + t * 0.04;
        // Outermost primaries have graceful upward aeroelastic tip curl!
        const tipCurl = 0.16 * (1 - t * 0.7);
        const pGeo = createCurvedFeatherGeometry(THREE, len, width, 0.045, tipCurl);
        const pMesh = new THREE.Mesh(pGeo, featherMat);
        // Base orientation: 0 -> swept cleanly outward along wingtip, 1 -> fanned progressively back
        const sweepAngle = -0.12 + t * 0.96;
        const baseRotY = side > 0 ? -sweepAngle : Math.PI + sweepAngle;
        pMesh.position.set(side * (0.04 * (1 - t)), 0.01 - t * 0.02, -0.08 + t * 0.22);
        pMesh.rotation.y = baseRotY;
        wrist.add(pMesh);
        primaries.push({ mesh: pMesh, t, baseRotY });
      }

      // Wingtip marker for silky ribbon & sparkle trail
      const tipMarker = new THREE.Object3D();
      tipMarker.position.set(side * 1.56, 0.14, 0.05);
      wrist.add(tipMarker);

      return { shoulder, elbow, wrist, primaries, tipMarker, side };
    }

    const leftWing = buildHiFiWing(-1);
    const rightWing = buildHiFiWing(1);
    bodyGroup.add(leftWing.shoulder);
    bodyGroup.add(rightWing.shoulder);

    // Soft opalescent local glow light around the bird
    const birdLight = new THREE.PointLight(0xeef6ff, 1.75, 24, 1.5);
    birdLight.position.set(0, 0.6, 0);
    bodyGroup.add(birdLight);

    // 5. SILKY TRANSLUCENT WINGTIP RIBBON TRAILS (2 continuous tapering gossamer ribbons!)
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
        opacity: 0.42,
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

    // Delicate glowing sparkle motes drifting behind the wings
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
      size: 0.52,
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const trailPoints = new THREE.Points(trailGeo, trailMat);
    trailPoints.frustumCulled = false;
    scene.add(trailPoints);

    let trailCursor = 0;
    let trailSpawnAccum = 0;

    // Animation state
    let flapPhase = 0;
    let prevSin = 0;
    let currentBank = 0;
    let currentPitchVis = 0;
    let currentFlapAmp = 0.52;
    let glideBlend = 0;

    const tmpL = new THREE.Vector3();
    const tmpR = new THREE.Vector3();
    const tmpUp = new THREE.Vector3(0, 1, 0);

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

      const halfWidthBase = 0.14 + boostGlow * 0.12;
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

        // Opalescent white -> soft cyan/gold shimmer along trail
        const rC = fade * (0.88 + boostGlow * 0.12);
        const gC = fade * (0.94 + boostGlow * 0.06);
        const bC = fade * 1.0;
        ribbon.colors[idx] = rC;
        ribbon.colors[idx + 1] = gC;
        ribbon.colors[idx + 2] = bC;
        ribbon.colors[idx + 3] = rC * 0.85;
        ribbon.colors[idx + 4] = gC * 0.92;
        ribbon.colors[idx + 5] = bC;
      }
      ribbon.geo.attributes.position.needsUpdate = true;
      ribbon.geo.attributes.color.needsUpdate = true;
      ribbon.mat.opacity = (0.18 + effectsIntensity * 0.32) * (0.85 + boostGlow * 0.5);
    }

    function spawnTrailPoint(pos, boostGlow) {
      const idx = trailCursor % TRAIL_COUNT;
      trailCursor++;
      trailPositions[idx * 3] = pos.x + (Math.random() - 0.5) * 0.16;
      trailPositions[idx * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.16;
      trailPositions[idx * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.16;
      trailAges[idx] = 0;
      if (boostGlow > 0.35) {
        trailColors[idx * 3] = 1.0;
        trailColors[idx * 3 + 1] = 0.92;
        trailColors[idx * 3 + 2] = 0.72;
      } else {
        trailColors[idx * 3] = 0.82;
        trailColors[idx * 3 + 1] = 0.94;
        trailColors[idx * 3 + 2] = 1.0;
      }
    }

    function animateWing(wing, s, c, flapAmp, glideB, boostB) {
      const side = wing.side;
      // Organic 3-joint avian wingbeat wave (shoulder leads -> elbow follows -> wrist whips smoothly)
      const dihedral = 0.15 * glideB;
      const shoulderFlap = s * flapAmp * 0.92 + dihedral;
      const shoulderSweep = -c * flapAmp * 0.16 * (1 - glideB) - 0.12 * glideB;
      const shoulderTwist = c * flapAmp * 0.22 * (1 - glideB);

      const elbowLag = Math.sin(flapPhase - 0.52);
      const elbowFlap = elbowLag * flapAmp * 0.42 - 0.05 * glideB;

      const wristLag = Math.sin(flapPhase - 1.15);
      const wristFlap = wristLag * flapAmp * 0.68 - 0.08 * glideB;
      const wristFold = Math.max(0, -c) * flapAmp * 0.24 * (1 - glideB);

      wing.shoulder.rotation.set(shoulderTwist, side * shoulderSweep, side * shoulderFlap);
      wing.elbow.rotation.set(0, side * (-0.06 * glideB), side * elbowFlap);
      wing.wrist.rotation.set(0, side * wristFold, side * wristFlap);

      // Dynamic individual primary feather splay & lift-load curl!
      const downstrokeLoad = Math.max(0, -s) * (1 - glideB) + boostB * 0.45 + glideB * 0.25;
      for (let i = 0; i < wing.primaries.length; i++) {
        const p = wing.primaries[i];
        const tipFlex = (1 - p.t) * (0.14 + downstrokeLoad * 0.26);
        const splay = (p.t - 0.35) * downstrokeLoad * 0.16;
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

      // Wingbeat cadence & amplitude increase vividly with speed
      const flapFreq = (2.6 + speedNorm * 4.8 + boostBurst * 2.1) * (1 - glideBlend * 0.8);
      const targetAmp = (0.44 + speedNorm * 0.5 + boostBurst * 0.22) * (1 - glideBlend * 0.9);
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

      // Subtle vertical body counter-bob on downstrokes
      bodyGroup.position.y = -s * currentFlapAmp * 0.1;

      // Bank naturally into turns + head gracefully leads turn direction
      const targetBank = Math.max(-0.84, Math.min(0.84, -turnRate * 0.74));
      currentBank += (targetBank - currentBank) * Math.min(1, dt * 7.2);
      bodyGroup.rotation.z = currentBank;

      headPivot.rotation.y = Math.max(-0.32, Math.min(0.32, turnRate * 0.22));
      headPivot.rotation.z = -currentBank * 0.35; // stabilizes head horizon subtly like a real bird!
      headPivot.rotation.x = Math.max(-0.2, Math.min(0.2, pitchRate * 0.14));

      // Crest plumes flutter softly in slipstream
      crestPlumes.forEach((plume, idx) => {
        plume.rotation.z = 0.16 + Math.sin(flapPhase * 1.4 + idx) * (0.04 + speedNorm * 0.05);
      });

      // Pitch expression & dynamic fanning rudder tail
      const targetPitchVis = Math.max(-0.26, Math.min(0.26, pitchRate * 0.2));
      currentPitchVis += (targetPitchVis - currentPitchVis) * Math.min(1, dt * 7.0);
      bodyGroup.rotation.x = currentPitchVis;
      tailPivot.rotation.x = -currentPitchVis * 0.9 - s * 0.055;
      tailPivot.rotation.z = -currentBank * 0.22;

      const spreadMult = 1.0 + glideBlend * 0.38 + Math.min(0.25, Math.abs(turnRate) * 0.18);
      for (let i = 0; i < tailFeathers.length; i++) {
        const tf = tailFeathers[i];
        tf.mesh.rotation.y = Math.PI * 0.5 + tf.baseAngle * spreadMult;
      }

      // Luminous boost aura & Fresnel rim intensity
      innerGlowMat.opacity = 0.42 + boostBurst * 0.38 + speedNorm * 0.12;
      bodyMat.emissiveIntensity = 0.34 + boostBurst * 0.36;
      fresnelMat.uniforms.uBoost.value = Math.min(1.0, speedNorm * 0.4 + boostBurst * 0.85);

      // Update silky wingtip ribbon trails & sparkle motes
      root.updateMatrixWorld(true);
      leftWing.tipMarker.getWorldPosition(tmpL);
      rightWing.tipMarker.getWorldPosition(tmpR);
      updateRibbon(leftRibbon, tmpL, boostBurst, effectsIntensity);
      updateRibbon(rightRibbon, tmpR, boostBurst, effectsIntensity);

      trailMat.opacity = (0.26 + effectsIntensity * 0.4) * (0.8 + boostBurst * 0.45);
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
          trailColors[i * 3 + 1] *= 0.964;
          trailColors[i * 3 + 2] *= 0.972;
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

  // High-fidelity miniature translucent bird for the Hall of Mirrors overhead spirit companion
  function createMiniBird(THREE) {
    const { featherTex, plumageTex } = getTextures(THREE);
    const group = new THREE.Group();

    const matBody = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: plumageTex,
      emissive: 0xdceeff,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      iridescence: 0.72,
      transparent: true,
      opacity: 0.82
    });
    const matFeather = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: featherTex,
      emissive: 0xe8f4ff,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.86,
      alphaTest: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const torso = new THREE.Mesh(createAvianTorsoGeometry(THREE), matBody);
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), matBody);
    head.position.set(0, 0.28, -1.22);
    group.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 8), matBody);
    beak.rotateX(-Math.PI * 0.5);
    beak.position.set(0, 0.25, -1.5);
    group.add(beak);

    // 5 fanned translucent tail feathers
    for (let i = 0; i < 5; i++) {
      const n = (i / 4) * 2 - 1;
      const tf = new THREE.Mesh(createCurvedFeatherGeometry(THREE, 1.2, 0.26, 0.03, 0.04), matFeather);
      tf.position.set(n * 0.08, 0.02, 0.88);
      tf.rotation.y = Math.PI * 0.5 + n * 0.38;
      group.add(tf);
    }

    // Articulated layered wings
    const wings = [-1, 1].map((side) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.26, 0.1, -0.15);
      const arm = new THREE.Mesh(createWingAirfoilGeometry(THREE, 1.45, 0.76, 0.34, 0.11, 0.18, side), matBody);
      wg.add(arm);
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const pf = new THREE.Mesh(
          createCurvedFeatherGeometry(THREE, 1.45 - t * 0.28, 0.25, 0.04, 0.12 * (1 - t)),
          matFeather
        );
        pf.position.set(side * (0.45 + (1 - t) * 0.9), 0.01, -0.04 + t * 0.26);
        pf.rotation.y = side > 0 ? -(-0.1 + t * 1.15) : Math.PI + (-0.1 + t * 1.15);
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
          wg.rotation.z = side * Math.sin(t * 5.8) * 0.58;
        });
      }
    };
  }

  window.MirrorsBird = { createBird, createMiniBird };
})();
