(function () {
  'use strict';

  function createCanvasLabel(THREE, line1, line2, colorHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(14, 10, 30, 0.82)';
    ctx.strokeStyle = colorHex || '#ffd670';
    ctx.lineWidth = 4;
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(8, 8, 368, 96, 20);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(8, 8, 368, 96);
      ctx.strokeRect(8, 8, 368, 96);
    }

    ctx.fillStyle = colorHex || '#ffd670';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(line1, 192, 48);

    ctx.fillStyle = '#f2eefc';
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(line2, 192, 84);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(16, 4.7, 1);
    return sprite;
  }

  function createGlowTexture(THREE) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.88)');
    grad.addColorStop(0.42, 'rgba(255,255,255,0.34)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  function createKaleidoscopeSkyMaterial(THREE, initialSeg) {
    const uniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0.8 },
      uBloom: { value: 0.0 },
      uSeg: { value: initialSeg || 12.0 },
      uHueShift: { value: 0.0 }
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uBloom;
        uniform float uSeg;
        uniform float uHueShift;
        varying vec3 vDir;

        vec3 pal(float x) {
          return 0.5 + 0.5 * cos(6.2831853 * (x + vec3(0.0, 0.33, 0.62)));
        }

        void main() {
          vec3 d = normalize(vDir);
          float r = acos(clamp(-d.z, -1.0, 1.0));
          float a = atan(d.y, d.x + 1e-5) + uTime * 0.025;
          float k = 6.2831853 / max(4.0, uSeg);
          a = abs(mod(a, k) - k * 0.5);

          vec2 q = vec2(cos(a), sin(a)) * r * 2.2;
          q.x -= uTime * 0.05;
          q = abs(fract(q * 0.55) - 0.5) * 2.4;

          vec3 col = vec3(0.0);
          float m = 1000.0;
          for (int i = 0; i < 4; i++) {
            q = abs(q) / clamp(dot(q, q), 0.3, 1.6) - vec2(0.82 + 0.06 * sin(uTime * 0.09), 0.7);
            float l = abs(length(q) - 0.55);
            m = min(m, l);
            col += pal(float(i) * 0.17 + r * 0.25 - uTime * 0.02 + uHueShift) * exp(-l * 7.0);
          }
          col = col * 0.34 + pal(m + r * 0.4 + uTime * 0.015 + uHueShift) * 0.16;

          // Gentle golden forward radiance during Stage 3 Enlightenment
          if (uBloom > 0.01) {
            float fg = max(0.0, -d.z);
            float forwardGlow = fg * fg * fg * fg;
            col += vec3(0.55, 0.45, 0.22) * forwardGlow * uBloom * 0.6;
          }

          vec3 finalCol = vec3(0.06, 0.03, 0.16) + col * (0.24 + 0.64 * clamp(uIntensity, 0.0, 1.0) + uBloom * 0.32);
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `
    });

    return { material, uniforms };
  }

  function createWorld(THREE, scene) {
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const glowTex = createGlowTexture(THREE);

    // 1. Vivid fractal kaleidoscope sky dome (12 -> 16 -> 24 fold symmetry, slow hypnotic drift)
    const skyPack = createKaleidoscopeSkyMaterial(THREE, 12.0);
    const skyUniforms = skyPack.uniforms;
    const skyMat = skyPack.material;
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(950, 40, 28), skyMat);
    scene.add(skyDome);

    // Subtle soft ambient & hemisphere light for the flight world
    const hemiLight = new THREE.HemisphereLight(0xd9e8ff, 0x3b2466, 1.15);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(0xfff1dc, 1.1);
    dirLight.position.set(45, 90, 50);
    scene.add(dirLight);

    // 2. Floating parallax cosmic spores throughout the void
    const SPORE_COUNT = 950;
    const sporePos = new Float32Array(SPORE_COUNT * 3);
    const sporeCol = new Float32Array(SPORE_COUNT * 3);
    for (let i = 0; i < SPORE_COUNT; i++) {
      const r = 24 + Math.pow(Math.random(), 0.65) * 260;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      sporePos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      sporePos[i * 3 + 1] = r * Math.cos(phi) * 0.72;
      sporePos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 80;

      const c = new THREE.Color().setHSL(0.52 + Math.random() * 0.35, 0.65, 0.78);
      sporeCol[i * 3] = c.r;
      sporeCol[i * 3 + 1] = c.g;
      sporeCol[i * 3 + 2] = c.b;
    }
    const sporeGeo = new THREE.BufferGeometry();
    sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
    sporeGeo.setAttribute('color', new THREE.BufferAttribute(sporeCol, 3));
    const sporeMat = new THREE.PointsMaterial({
      size: 1.25,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sporeField = new THREE.Points(sporeGeo, sporeMat);
    worldGroup.add(sporeField);

    // 3. Soft boundary geometric veil rings
    const boundaryGroup = new THREE.Group();
    const boundaryMat = new THREE.MeshBasicMaterial({
      color: 0xb69eff,
      transparent: true,
      opacity: 0.14,
      wireframe: true
    });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(215, 0.7, 6, 64), boundaryMat);
      ring.rotation.set(i * 0.9, i * 1.1, 0);
      boundaryGroup.add(ring);
    }
    worldGroup.add(boundaryGroup);

    // Stage dynamic containers
    const stageEntitiesGroup = new THREE.Group();
    worldGroup.add(stageEntitiesGroup);

    let mushrooms = [];
    let hoops = [];
    let blackHoles = [];
    let enlightenmentRing = null;
    let mirrorDoor = null;
    let currentStageNum = 1;
    let currentSoftRadius = 185;
    let currentHardRadius = 232;
    let currentCenter = new THREE.Vector3(0, 0, -20);

    function clearStageEntities() {
      while (stageEntitiesGroup.children.length > 0) {
        stageEntitiesGroup.remove(stageEntitiesGroup.children[0]);
      }
      mushrooms = [];
      hoops = [];
      blackHoles = [];
      enlightenmentRing = null;
      mirrorDoor = null;
    }

    // Build a sculptural bioluminescent glowing mushroom
    function createMushroomEntity(impression, basePos, index) {
      const group = new THREE.Group();
      group.position.copy(basePos);

      // Vivid psychedelic jewel hues (independent of true category so it never spoils the puzzle)
      const capHexPalette = [0xff3b5c, 0x2ff3e0, 0xffd84d, 0x9b6bff, 0xff5fb8, 0x38f5a8, 0xff8c42, 0x52b6ff, 0xe86bff];
      const capColor = new THREE.Color(capHexPalette[index % capHexPalette.length]);
      const glowColor = capColor.clone().offsetHSL(0.03, 0.08, 0.12);

      // Tapered curved stem
      const stemCurvePts = [
        new THREE.Vector2(0.01, -3.3),
        new THREE.Vector2(0.75, -2.9),
        new THREE.Vector2(0.56, -1.2),
        new THREE.Vector2(0.42, 0.4),
        new THREE.Vector2(0.68, 1.35)
      ];
      const stemGeo = new THREE.LatheGeometry(stemCurvePts, 16);
      const stemMat = new THREE.MeshStandardMaterial({
        color: 0xf7f2ff,
        emissive: glowColor,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        transparent: true,
        opacity: 0.88
      });
      const stem = new THREE.Mesh(stemGeo, stemMat);
      group.add(stem);

      // Sculpted translucent undulating cap
      const capPts = [
        new THREE.Vector2(0.01, 3.6),
        new THREE.Vector2(1.25, 3.45),
        new THREE.Vector2(2.65, 2.75),
        new THREE.Vector2(3.65, 1.55),
        new THREE.Vector2(3.85, 0.85),
        new THREE.Vector2(3.15, 0.72),
        new THREE.Vector2(0.7, 1.15)
      ];
      const capGeo = new THREE.LatheGeometry(capPts, 26);
      const capMat = new THREE.MeshPhysicalMaterial({
        color: capColor,
        emissive: glowColor,
        emissiveIntensity: 0.62,
        roughness: 0.2,
        metalness: 0.05,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      group.add(cap);

      // Glowing underside gill ring
      const gillMat = new THREE.MeshBasicMaterial({
        color: 0xfff4d6,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const gills = new THREE.Mesh(new THREE.RingGeometry(0.65, 3.45, 24), gillMat);
      gills.rotation.x = Math.PI / 2;
      gills.position.y = 0.92;
      group.add(gills);

      // Luminous spots on the cap
      const spotMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85
      });
      for (let s = 0; s < 8; s++) {
        const ang = (s / 8) * Math.PI * 2 + index;
        const rad = 1.45 + (s % 2) * 1.15;
        const y = 3.1 - rad * 0.45;
        const spot = new THREE.Mesh(new THREE.SphereGeometry(0.24 + (s % 3) * 0.07, 8, 8), spotMat);
        spot.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        group.add(spot);
      }

      // Soft radial glow sprite halo + ring so mushrooms shine vividly inside the kaleidoscope
      const glowSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: capColor,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0.56
        })
      );
      glowSprite.scale.set(13.5, 13.5, 1);
      glowSprite.position.y = 1.6;
      group.add(glowSprite);

      const haloMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.14, 8, 32), haloMat);
      halo.rotation.x = Math.PI * 0.35;
      group.add(halo);

      // Dev Cheat badge (hidden unless Cheat "Show Answers" enabled)
      const catColors = {
        past: '#d6b78d',
        now: '#ffd666',
        future: '#7be4ff',
        dream: '#e898ff'
      };
      const cheatSprite = createCanvasLabel(
        THREE,
        impression.category.toUpperCase(),
        impression.title,
        catColors[impression.category]
      );
      cheatSprite.position.set(0, 6.6, 0);
      cheatSprite.visible = false;
      group.add(cheatSprite);

      stageEntitiesGroup.add(group);

      return {
        id: impression.id,
        impression,
        group,
        halo,
        cheatSprite,
        basePos: basePos.clone(),
        pos: basePos.clone(),
        collected: false,
        regrowTimer: 1.0, // 1 = full size; <1 = sprouting back
        phase: index * 1.17 + 0.4,
        driftRadius: 2.8 + (index % 3) * 1.1,
        pickupRadius: 8.6
      };
    }

    // Build a tri-color nested geometric kaleidoscope speed hoop
    function createHoopEntity(pos, lookTarget, index) {
      const group = new THREE.Group();
      group.position.copy(pos);
      group.lookAt(lookTarget);

      // 3 nested counter-rotating cyan / gold / hot-pink kaleidoscope polygons
      const ringColors = [0x2ff3e0, 0xffd84d, 0xff5fb8];
      const polyRings = [];
      for (let i = 0; i < 3; i++) {
        const radius = 9.4 * (1 - i * 0.16);
        const sides = 6 + i * 3;
        const rMesh = new THREE.Mesh(
          new THREE.TorusGeometry(radius, 0.34 - i * 0.05, 8, sides),
          new THREE.MeshBasicMaterial({
            color: ringColors[i],
            transparent: true,
            opacity: 0.92 - i * 0.08
          })
        );
        group.add(rMesh);
        polyRings.push(rMesh);
      }
      const outerRing = polyRings[0];

      // Faceted kaleidoscope prism shards around the rim
      const innerGroup = new THREE.Group();
      const shardGeo = new THREE.OctahedronGeometry(0.85, 0);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const sMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color().setHSL((i / 12 + index * 0.1) % 1, 0.9, 0.72),
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const shard = new THREE.Mesh(shardGeo, sMat);
        shard.position.set(Math.cos(ang) * 8.4, Math.sin(ang) * 8.4, 0);
        shard.rotation.z = ang;
        innerGroup.add(shard);
      }
      group.add(innerGroup);

      // Translucent shimmering membrane
      const membraneMat = new THREE.MeshBasicMaterial({
        color: 0x2ff3e0,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const membrane = new THREE.Mesh(new THREE.CircleGeometry(8.8, 24), membraneMat);
      group.add(membrane);

      stageEntitiesGroup.add(group);

      return {
        group,
        outerRing,
        polyRings,
        innerGroup,
        membraneMat,
        pos: pos.clone(),
        cooldown: 0,
        flare: 0,
        radius: 9.8
      };
    }

    // Build a dramatic black hole with multi-band swirling accretion arcs & gaze-growth support
    function createBlackHoleEntity(basePos, index, isStage3) {
      const group = new THREE.Group();
      group.position.copy(basePos);

      const baseEventRadius = isStage3 ? 8.0 : 6.0;

      // Pitch-black event horizon core
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(baseEventRadius, 28, 22),
        new THREE.MeshBasicMaterial({ color: 0x000000 })
      );
      group.add(core);

      // Luminous photon ring halo
      const photonRingMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const photonRing = new THREE.Mesh(
        new THREE.TorusGeometry(baseEventRadius * 1.15, 0.26, 10, 48),
        photonRingMat
      );
      group.add(photonRing);

      // Tilted multi-band swirling accretion arcs (white -> orange -> magenta -> electric violet)
      const diskGroup = new THREE.Group();
      diskGroup.rotation.set(1.12, 0.18, index === 0 ? 0.25 : -0.28);

      const diskArcs = [];
      const arcSpecs = [
        [1.3, 0.46, 0xffffff, 0.9],
        [1.68, 0.4, 0xffa030, 0.8],
        [2.1, 0.32, 0xff3b8c, 0.7],
        [2.56, 0.24, 0x8d6bff, 0.58]
      ];
      arcSpecs.forEach(([mult, tube, col, op], i) => {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(baseEventRadius * mult, tube, 8, 48, Math.PI * 1.72),
          new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: op,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        arc.rotation.z = i * 1.6;
        diskGroup.add(arc);
        diskArcs.push(arc);
      });
      group.add(diskGroup);

      // Gaze-reactive ominous aura shell (especially visible when growing in Stage 3)
      const gazeAuraMat = new THREE.MeshBasicMaterial({
        color: 0xff3b8c,
        transparent: true,
        opacity: 0.0,
        wireframe: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const gazeAura = new THREE.Mesh(
        new THREE.IcosahedronGeometry(baseEventRadius * 1.55, 1),
        gazeAuraMat
      );
      group.add(gazeAura);

      // Inward-spiraling captured stardust motes
      const moteCount = 128;
      const motePos = new Float32Array(moteCount * 3);
      const moteAngles = new Float32Array(moteCount);
      const moteRadii = new Float32Array(moteCount);
      for (let i = 0; i < moteCount; i++) {
        moteAngles[i] = Math.random() * Math.PI * 2;
        moteRadii[i] = baseEventRadius * (1.2 + Math.random() * 2.8);
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
      const moteMat = new THREE.PointsMaterial({
        color: 0xffd0ff,
        size: 0.95,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const motes = new THREE.Points(moteGeo, moteMat);
      diskGroup.add(motes);

      stageEntitiesGroup.add(group);

      return {
        group,
        core,
        photonRing,
        photonRingMat,
        diskGroup,
        diskArcs,
        gazeAura,
        gazeAuraMat,
        moteGeo,
        motePos,
        moteAngles,
        moteRadii,
        basePos: basePos.clone(),
        pos: basePos.clone(),
        baseEventRadius,
        basePullRadius: isStage3 ? 52 : 46,
        growthScale: 1.0,
        gazeIntensity: 0.0,
        phase: index * 2.7
      };
    }

    // Build a classic, unmistakable residential front house door floating in the void (Stages I & II)
    function createMirrorDoor(pos) {
      const group = new THREE.Group();
      group.position.copy(pos);

      const whiteWoodMat = new THREE.MeshStandardMaterial({
        color: 0xf4f0e8,
        emissive: 0x26221c,
        emissiveIntensity: 0.25,
        roughness: 0.36,
        metalness: 0.04
      });
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0xbeb7aa,
        emissive: 0x1e1c18,
        emissiveIntensity: 0.2,
        roughness: 0.78
      });
      const doorPaintMat = new THREE.MeshPhysicalMaterial({
        color: 0x8f202a, // Classic painted Georgian heritage crimson front door
        emissive: 0x2c070b,
        emissiveIntensity: 0.34,
        roughness: 0.28,
        metalness: 0.06,
        clearcoat: 0.45,
        clearcoatRoughness: 0.25
      });
      const panelRecessMat = new THREE.MeshStandardMaterial({
        color: 0x6e161f,
        emissive: 0x1c0407,
        emissiveIntensity: 0.28,
        roughness: 0.35
      });
      const brassMat = new THREE.MeshPhysicalMaterial({
        color: 0xe8c156,
        emissive: 0x5c3e08,
        emissiveIntensity: 0.35,
        metalness: 0.88,
        roughness: 0.2
      });
      const ironMat = new THREE.MeshStandardMaterial({
        color: 0x1e222a,
        metalness: 0.7,
        roughness: 0.35
      });

      // Welcoming stone front doorstep + classic woven doormat
      const step = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.5, 5.2), stoneMat);
      step.position.set(0, -10.5, 1.1);
      const stepLower = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.1, 6.8), stoneMat);
      stepLower.position.set(0, -11.7, 1.5);
      const matMesh = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.24, 2.6),
        new THREE.MeshStandardMaterial({ color: 0xa67c46, roughness: 0.92 })
      );
      matMesh.position.set(0, -9.65, 2.1);
      group.add(step, stepLower, matMesh);

      // White painted residential wooden doorframe & jambs
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 21.0, 2.0), whiteWoodMat);
      jambL.position.set(-5.85, 0.7, 0);
      const jambR = jambL.clone();
      jambR.position.x = 5.85;
      const threshold = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.65, 2.3), whiteWoodMat);
      threshold.position.set(0, -9.55, 0);
      const transomBar = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.95, 2.2), whiteWoodMat);
      transomBar.position.set(0, 10.65, 0);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(14.8, 1.2, 2.9), whiteWoodMat);
      cornice.position.set(0, 11.75, 0.2);
      group.add(jambL, jambR, threshold, transomBar, cornice);

      // Classic semicircular glazed fanlight transom window above the doorway
      const fanGlassMat = new THREE.MeshBasicMaterial({
        color: 0xffefc2,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide
      });
      const fanGlass = new THREE.Mesh(new THREE.CircleGeometry(5.2, 28, 0, Math.PI), fanGlassMat);
      fanGlass.position.set(0, 11.9, 0);
      const fanArch = new THREE.Mesh(new THREE.TorusGeometry(5.55, 0.55, 10, 32, Math.PI), whiteWoodMat);
      fanArch.position.set(0, 11.9, 0);
      group.add(fanGlass, fanArch);

      // Delicate radiating white wooden fanlight spokes + inner Georgian fan arc
      for (let s = 1; s <= 5; s++) {
        const ang = (s / 6) * Math.PI;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.2, 0.34), whiteWoodMat);
        spoke.position.set(Math.cos(ang) * 2.6, 11.9 + Math.sin(ang) * 2.6, 0);
        spoke.rotation.z = ang - Math.PI / 2;
        group.add(spoke);
      }
      const fanInnerArc = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.14, 8, 22, Math.PI), whiteWoodMat);
      fanInnerArc.position.set(0, 11.9, 0);
      group.add(fanInnerArc);

      // Warm interior light glow filling the doorway opening (shines out as the door swings inward!)
      const portalMat = new THREE.MeshBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const portalPlane = new THREE.Mesh(new THREE.PlaneGeometry(10.3, 19.4), portalMat);
      portalPlane.position.set(0, 0.45, -0.05);
      group.add(portalPlane);

      // --- HINGED 6-PANEL PAINTED FRONT DOOR SLAB (pivots on left jamb!) ---
      const doorPivot = new THREE.Group();
      doorPivot.position.set(-5.2, 0.45, 0.05);
      group.add(doorPivot);

      const slabW = 10.4;
      const slabH = 19.6;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, 0.72), doorPaintMat);
      slab.position.set(slabW * 0.5, 0, 0);
      doorPivot.add(slab);

      // 6 traditional rectangular raised/recessed front door panels on BOTH front & back faces
      const panelRows = [
        { y: 6.4, h: 3.4 },
        { y: 0.4, h: 5.8 },
        { y: -5.8, h: 4.2 }
      ];
      [-1, 1].forEach((faceZ) => {
        panelRows.forEach((row) => {
          [-2.35, 2.35].forEach((px) => {
            const outer = new THREE.Mesh(new THREE.BoxGeometry(3.45, row.h, 0.14), panelRecessMat);
            outer.position.set(slabW * 0.5 + px, row.y, faceZ * 0.36);
            const inner = new THREE.Mesh(new THREE.BoxGeometry(2.78, row.h - 0.65, 0.16), doorPaintMat);
            inner.position.set(slabW * 0.5 + px, row.y, faceZ * 0.41);
            doorPivot.add(outer, inner);
          });
        });

        // Brass kickplate along bottom rail
        const kick = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.35, 0.08), brassMat);
        kick.position.set(slabW * 0.5, -9.05, faceZ * 0.39);
        doorPivot.add(kick);

        // Polished brass doorknob + backplate cleanly mounted on the right vertical stile
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 2.4, 0.1), brassMat);
        plate.position.set(slabW - 0.58, -1.25, faceZ * 0.4);
        const knobStem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 10), brassMat);
        knobStem.rotation.x = Math.PI / 2;
        knobStem.position.set(slabW - 0.58, -0.95, faceZ * 0.62);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), brassMat);
        knob.position.set(slabW - 0.58, -0.95, faceZ * 0.94);
        doorPivot.add(plate, knobStem, knob);

        // Classic brass letterbox / mail slot centered cleanly on the middle lock rail
        const mailSlot = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.72, 0.14), brassMat);
        mailSlot.position.set(slabW * 0.5, -3.1, faceZ * 0.42);
        const mailOpening = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.34, 0.16), ironMat);
        mailOpening.position.set(slabW * 0.5, -3.1, faceZ * 0.44);
        doorPivot.add(mailSlot, mailOpening);

        // Classic brass ring door knocker on upper center rail
        const knockerPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 14), brassMat);
        knockerPlate.rotation.x = Math.PI / 2;
        knockerPlate.position.set(slabW * 0.5, 4.25, faceZ * 0.41);
        const knockerRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.11, 8, 20), brassMat);
        knockerRing.position.set(slabW * 0.5, 3.75, faceZ * 0.52);
        doorPivot.add(knockerPlate, knockerRing);
      });

      // 3 brass barrel hinges on the left edge
      [-6.8, 0.4, 7.4].forEach((hy) => {
        const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.9, 8), brassMat);
        hinge.position.set(0.05, hy, 0.36);
        doorPivot.add(hinge);
      });

      // Classic wall-mounted porch sconce lantern beside the right doorframe
      const lanternArm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.9), ironMat);
      lanternArm.position.set(6.95, 5.8, 0.9);
      const lanternGlassMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });
      const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.52, 1.75, 6), lanternGlassMat);
      lanternGlass.position.set(7.45, 5.2, 1.25);
      const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.85, 6), ironMat);
      lanternCap.position.set(7.45, 6.45, 1.25);
      const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.32, 0.42, 6), ironMat);
      lanternBase.position.set(7.45, 4.15, 1.25);
      group.add(lanternArm, lanternGlass, lanternCap, lanternBase);

      // Classic brass doorbell plate + glowing push-button on the right jamb
      const bellPlate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.3, 0.14), brassMat);
      bellPlate.position.set(5.85, 0.2, 1.05);
      const bellButton = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.18, 12),
        new THREE.MeshBasicMaterial({ color: 0xfff3c8 })
      );
      bellButton.rotation.x = Math.PI / 2;
      bellButton.position.set(5.85, 0.2, 1.14);
      group.add(bellPlate, bellButton);

      // Soft warm porch glow halo so the floating house door stands out vividly from afar
      const doorGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffdf96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0.34
        })
      );
      doorGlow.scale.set(30, 38, 1);
      doorGlow.position.set(0, 1.5, -0.8);
      group.add(doorGlow);

      // 9 Small warm porch/lintel bulbs lined cleanly across the cornice molding (1 per mushroom!)
      const crystals = [];
      const bulbGeo = new THREE.SphereGeometry(0.34, 10, 8);
      for (let i = 0; i < 9; i++) {
        const bx = -5.6 + (i / 8) * 11.2;
        const cMat = new THREE.MeshBasicMaterial({
          color: 0x4d4338,
          transparent: true,
          opacity: 0.55
        });
        const bulb = new THREE.Mesh(bulbGeo, cMat);
        bulb.position.set(bx, 11.75, 1.72);
        group.add(bulb);
        crystals.push({ mesh: bulb, mat: cMat });
      }

      // Clean floating label above the front house door
      const labelSprite = createCanvasLabel(THREE, 'HALL OF MIRRORS', 'Fly into the front door', '#ffd86b');
      labelSprite.position.set(0, 20.6, 0);
      labelSprite.scale.set(22, 6.4, 1);
      group.add(labelSprite);

      stageEntitiesGroup.add(group);

      return {
        group,
        doorPivot,
        fanGlassMat,
        lanternGlassMat,
        portalMat,
        doorGlow,
        crystals,
        pos: pos.clone(),
        radius: 12.2,
        ready: false,
        openAngle: 0,
        cooldown: 0
      };
    }

    // Build Stage 3's Distant Ring of Enlightenment
    function createEnlightenmentRing(pos) {
      const group = new THREE.Group();
      group.position.copy(pos);

      const mainRing = new THREE.Mesh(
        new THREE.TorusGeometry(22, 1.35, 16, 64),
        new THREE.MeshPhysicalMaterial({
          color: 0xfff8dc,
          emissive: 0xffd56b,
          emissiveIntensity: 1.15,
          roughness: 0.12,
          metalness: 0.45
        })
      );
      group.add(mainRing);

      const halo1 = new THREE.Mesh(
        new THREE.TorusGeometry(27.5, 0.55, 10, 48),
        new THREE.MeshBasicMaterial({
          color: 0x9cf3ff,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      group.add(halo1);

      const halo2 = new THREE.Mesh(
        new THREE.TorusGeometry(32.5, 0.35, 8, 48),
        new THREE.MeshBasicMaterial({
          color: 0xf5b8ff,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      group.add(halo2);

      // Translucent radiant pearl portal center
      const portal = new THREE.Mesh(
        new THREE.CircleGeometry(21, 48),
        new THREE.MeshBasicMaterial({
          color: 0xfff4d2,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      group.add(portal);

      // Gentle long beacon pillars so the distant ring is an unmistakable horizon guide
      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const beamV = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 3.6, 260, 12, 1, true), beaconMat);
      group.add(beamV);

      stageEntitiesGroup.add(group);
      return {
        group,
        mainRing,
        halo1,
        halo2,
        pos: pos.clone(),
        radius: 24.5
      };
    }

    function loadStage(life, stage, collectedIdsSet) {
      clearStageEntities();
      currentStageNum = stage.id;

      // Escalate kaleidoscope symmetry per stage (12 -> 16 -> 24) and tint hue subtly per life
      skyUniforms.uSeg.value = stage.id === 1 ? 12.0 : stage.id === 2 ? 16.0 : 24.0;
      skyUniforms.uHueShift.value = life.id === 'ada' ? 0.14 : 0.0;
      skyUniforms.uBloom.value = stage.id === 3 ? 0.55 : 0.0;

      if (stage.id === 3) {
        // Stage 3: Enlightenment — NO mushrooms, 2 gaze-growing black holes, distant golden ring
        currentSoftRadius = 460;
        currentHardRadius = 520;
        currentCenter.set(0, 0, -200);
        boundaryGroup.position.copy(currentCenter);
        boundaryGroup.scale.setScalar(2.2);

        const ringPos = new THREE.Vector3(0, 4, -395);
        enlightenmentRing = createEnlightenmentRing(ringPos);

        // Two black holes flanking the corridor — calm when you look ahead at the ring,
        // but growing dramatically whenever you turn to look at them!
        blackHoles.push(createBlackHoleEntity(new THREE.Vector3(-62, 6, -135), 0, true));
        blackHoles.push(createBlackHoleEntity(new THREE.Vector3(68, -7, -265), 1, true));

        // Helpful kaleidoscope speed hoops along the forward path
        const hoopCoords = [
          [0, 2, -62],
          [16, -2, -172],
          [-14, 5, -295]
        ];
        hoopCoords.forEach((c, idx) => {
          hoops.push(createHoopEntity(new THREE.Vector3(c[0], c[1], c[2]), ringPos, idx));
        });
        return;
      }

      // Stages 1 & 2: 9 glowing mushrooms + 7 kaleidoscope hoops + 2 black holes
      currentSoftRadius = 175;
      currentHardRadius = 225;
      currentCenter.set(0, 0, -25);
      boundaryGroup.position.copy(currentCenter);
      boundaryGroup.scale.setScalar(1.0);

      // Harmonious 3D constellation coordinates for the 9 mushrooms (clear of spawn & black holes)
      const stageOffset = stage.id === 2 ? 0.55 : 0.0;
      const mushPositions = [
        new THREE.Vector3(-34, 10, -42),
        new THREE.Vector3(38, 16, -48),
        new THREE.Vector3(-8, -14, -78),
        new THREE.Vector3(-88, 24, -18),
        new THREE.Vector3(92, -12, -26),
        new THREE.Vector3(-56, -24, -124),
        new THREE.Vector3(64, 28, -128),
        new THREE.Vector3(6, 36, -152),
        new THREE.Vector3(-12, -16, 62)
      ];

      stage.impressions.forEach((imp, idx) => {
        const p = mushPositions[idx % mushPositions.length].clone();
        // Slight per-stage rotation around center so Stage 2 feels fresh
        if (stageOffset > 0) {
          const dx = p.x - currentCenter.x;
          const dz = p.z - currentCenter.z;
          p.x = currentCenter.x + dx * Math.cos(stageOffset) - dz * Math.sin(stageOffset);
          p.z = currentCenter.z + dx * Math.sin(stageOffset) + dz * Math.cos(stageOffset);
        }
        const m = createMushroomEntity(imp, p, idx);
        if (collectedIdsSet && collectedIdsSet.has(imp.id)) {
          m.collected = true;
          m.group.visible = false;
        }
        mushrooms.push(m);
      });

      // 2 Black Holes positioned with room to maneuver around them
      const bhPositions =
        stage.id === 1
          ? [new THREE.Vector3(-68, 8, -76), new THREE.Vector3(74, -14, -84)]
          : [new THREE.Vector3(66, 16, -68), new THREE.Vector3(-72, -18, -104)];
      bhPositions.forEach((p, idx) => {
        blackHoles.push(createBlackHoleEntity(p, idx, false));
      });

      // 7 Kaleidoscope Speed Hoops creating fun scenic flight lines
      const hoopPositions = [
        new THREE.Vector3(0, 4, -24),
        new THREE.Vector3(-54, 18, -32),
        new THREE.Vector3(56, 8, -36),
        new THREE.Vector3(-28, -18, -102),
        new THREE.Vector3(34, 24, -106),
        new THREE.Vector3(0, 12, 34),
        new THREE.Vector3(-82, 4, 18)
      ];
      hoopPositions.forEach((p, idx) => {
        const target = mushPositions[(idx + 1) % mushPositions.length];
        hoops.push(createHoopEntity(p, target, idx));
      });

      // Monumental Door to the Hall of Mirrors standing on the far horizon of the realm
      const doorPos = stage.id === 1 ? new THREE.Vector3(0, 4, -108) : new THREE.Vector3(0, 6, -112);
      mirrorDoor = createMirrorDoor(doorPos);
      updateDoorProgress(collectedIdsSet ? collectedIdsSet.size : 0, stage.minToAnswer || 7);
    }

    function updateDoorProgress(collectedCount, minToAnswer) {
      if (!mirrorDoor) return;
      const ready = collectedCount >= (minToAnswer || 7);
      mirrorDoor.ready = ready;
      mirrorDoor.crystals.forEach((cr, idx) => {
        const lit = idx < collectedCount;
        cr.mat.color.setHex(lit ? (ready ? 0xffe47a : 0xffcf75) : 0x4d4338);
        cr.mat.opacity = lit ? 0.98 : 0.45;
        cr.mesh.scale.setScalar(lit ? 1.18 : 0.9);
      });
      mirrorDoor.fanGlassMat.color.setHex(ready ? 0xfff3c4 : 0xffe6a8);
      mirrorDoor.fanGlassMat.opacity = ready ? 0.9 : 0.62;
      mirrorDoor.lanternGlassMat.color.setHex(ready ? 0xfff2b2 : 0xffda8c);
      mirrorDoor.portalMat.color.setHex(ready ? 0xffe594 : 0xffd58a);
      mirrorDoor.portalMat.opacity = ready ? 0.56 : 0.16;
      mirrorDoor.doorGlow.material.color.setHex(ready ? 0xffdc7d : 0xffcf88);
      mirrorDoor.doorGlow.material.opacity = ready ? 0.54 : 0.28;
    }

    function setDoorCooldown(seconds) {
      if (mirrorDoor) mirrorDoor.cooldown = Math.max(0, seconds || 0);
    }

    function setMushroomCollected(id, collected) {
      const m = mushrooms.find((x) => x.id === id);
      if (!m) return;
      m.collected = collected;
      m.group.visible = !collected;
      if (!collected) {
        // Trigger sprouting regrowth animation!
        m.regrowTimer = 0.01;
        m.group.scale.setScalar(0.05);
      }
    }

    function resetBlackHoleGrowth() {
      for (const bh of blackHoles) {
        bh.growthScale = 1.0;
        bh.gazeIntensity = 0.0;
        bh.group.scale.setScalar(1.0);
      }
    }

    function setShowCheatLabels(show) {
      for (const m of mushrooms) {
        m.cheatSprite.visible = Boolean(show) && !m.collected;
      }
    }

    const tmpVec = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();

    function update(dt, elapsed, params) {
      const birdPos = params.birdPos;
      const camera = params.camera;
      const cameraForward = params.cameraForward;
      const effectsIntensity = params.effectsIntensity !== undefined ? params.effectsIntensity : 0.75;
      const blackHolesDisabled = Boolean(params.blackHolesDisabled);
      const showCheatLabels = Boolean(params.showCheatLabels);

      // Keep sky dome centered on camera
      skyDome.position.copy(camera.position);
      skyUniforms.uTime.value = elapsed;
      skyUniforms.uIntensity.value = effectsIntensity;

      // Subtle slow rotation of star spores & boundary rings
      sporeField.rotation.y = elapsed * 0.008;
      sporeMat.opacity = 0.35 + effectsIntensity * 0.38;
      boundaryMat.opacity = 0.05 + effectsIntensity * 0.12;
      boundaryGroup.rotation.y = elapsed * 0.02;
      boundaryGroup.rotation.x = Math.sin(elapsed * 0.015) * 0.15;

      // Update Mushrooms
      let collectedMushroomHit = null;
      for (const m of mushrooms) {
        if (m.collected) continue;

        m.cheatSprite.visible = showCheatLabels;

        // Gentle drifting float
        const t = elapsed * 0.38 + m.phase;
        m.pos.set(
          m.basePos.x + Math.sin(t * 0.9) * m.driftRadius,
          m.basePos.y + Math.cos(t * 1.15) * (m.driftRadius * 0.8),
          m.basePos.z + Math.sin(t * 0.7 + 1.2) * m.driftRadius
        );
        m.group.position.copy(m.pos);
        m.group.rotation.y = elapsed * 0.28 + m.phase;
        m.group.rotation.z = Math.sin(t) * 0.08;
        m.halo.rotation.z = elapsed * 0.55 + m.phase;

        // Regrowth animation after black hole memory loss
        if (m.regrowTimer < 1.0) {
          m.regrowTimer = Math.min(1.0, m.regrowTimer + dt * 0.65);
          const ease = 1 - Math.pow(1 - m.regrowTimer, 3);
          m.group.scale.setScalar(0.05 + ease * 0.95);
        } else {
          const breathe = 1.0 + Math.sin(elapsed * 1.4 + m.phase) * 0.035;
          m.group.scale.setScalar(breathe);
        }

        if (birdPos && !collectedMushroomHit && m.pos.distanceTo(birdPos) < m.pickupRadius) {
          collectedMushroomHit = m;
        }
      }

      // Update Kaleidoscope Hoops (counter-rotating nested polygons)
      let hoopTriggered = false;
      for (const h of hoops) {
        h.innerGroup.rotation.z = elapsed * 0.85;
        if (h.polyRings) {
          h.polyRings.forEach((ringMesh, j) => {
            ringMesh.rotation.z = elapsed * (j % 2 === 0 ? 0.45 : -0.55);
          });
        } else {
          h.outerRing.rotation.z = -elapsed * 0.35;
        }
        if (h.cooldown > 0) h.cooldown = Math.max(0, h.cooldown - dt);
        if (h.flare > 0) {
          h.flare = Math.max(0, h.flare - dt * 1.4);
          const sc = 1.0 + Math.sin(h.flare * Math.PI) * 0.22;
          h.group.scale.setScalar(sc);
          h.membraneMat.opacity = 0.08 + h.flare * 0.36;
        } else {
          h.group.scale.setScalar(1.0);
          h.membraneMat.opacity = 0.06 + effectsIntensity * 0.06;
        }

        if (birdPos && h.cooldown <= 0 && h.pos.distanceTo(birdPos) < h.radius) {
          h.cooldown = 3.2;
          h.flare = 1.0;
          hoopTriggered = true;
        }
      }

      // Update Black Holes (gravity pull + Stage 3 gaze-growth!)
      const pullVector = new THREE.Vector3();
      let maxPullNorm = 0;
      let swallowedBy = null;
      let maxGazeIntensity = 0;

      for (const bh of blackHoles) {
        bh.group.visible = !blackHolesDisabled;
        if (blackHolesDisabled) continue;

        // Subtle orbit drift (smaller in Stage 3 so corridor stays crisp & fair)
        const driftAmp = currentStageNum === 3 ? 5.0 : 11.0;
        bh.pos.set(
          bh.basePos.x + Math.sin(elapsed * 0.24 + bh.phase) * driftAmp,
          bh.basePos.y + Math.cos(elapsed * 0.19 + bh.phase) * (driftAmp * 0.55),
          bh.basePos.z + Math.cos(elapsed * 0.21 + bh.phase) * (driftAmp * 0.45)
        );
        bh.group.position.copy(bh.pos);

        // Stage 3 special rule: Black holes grow while you look at them!
        if (currentStageNum === 3 && camera && cameraForward) {
          tmpDir.subVectors(bh.pos, camera.position);
          const camDist = tmpDir.length();
          let isLooking = false;
          if (camDist > 1 && camDist < 175) {
            tmpDir.divideScalar(camDist);
            const lookDot = cameraForward.dot(tmpDir);
            // Direct gaze cone (> 0.925, ~22 deg): looking straight at the distant ring stays safe,
            // while turning your gaze toward a black hole makes it swell dramatically!
            if (lookDot > 0.925) {
              isLooking = true;
              const directness = Math.min(1, (lookDot - 0.925) / 0.065);
              bh.gazeIntensity = Math.min(1, bh.gazeIntensity + dt * (1.8 + directness * 2.2));
              bh.growthScale = Math.min(3.1, bh.growthScale + dt * (0.55 + directness * 1.25));
            }
          }
          if (!isLooking) {
            bh.gazeIntensity = Math.max(0, bh.gazeIntensity - dt * 1.6);
            // Looking away lets the black hole slowly recede back toward base size
            bh.growthScale = Math.max(1.0, bh.growthScale - dt * 0.34);
          }
          maxGazeIntensity = Math.max(maxGazeIntensity, bh.gazeIntensity);
        } else {
          bh.growthScale = 1.0;
          bh.gazeIntensity = 0.0;
        }

        bh.group.scale.setScalar(bh.growthScale);
        bh.photonRing.lookAt(camera.position);
        if (bh.diskArcs) {
          bh.diskArcs.forEach((arc, j) => {
            arc.rotation.z += dt * (2.2 - j * 0.42) * (1.0 + bh.gazeIntensity * 0.8);
          });
        } else {
          bh.diskGroup.rotation.y = elapsed * (0.85 + bh.gazeIntensity * 1.4);
        }
        bh.gazeAura.rotation.x = elapsed * 0.6;
        bh.gazeAura.rotation.y = -elapsed * 0.8;
        bh.gazeAuraMat.opacity = bh.gazeIntensity * (0.25 + effectsIntensity * 0.35);

        // Update inward-spiraling captured light motes
        const pArr = bh.motePos;
        for (let i = 0; i < bh.moteAngles.length; i++) {
          bh.moteAngles[i] += dt * (1.1 + bh.gazeIntensity * 1.3);
          bh.moteRadii[i] -= dt * (4.5 + bh.gazeIntensity * 4.0);
          if (bh.moteRadii[i] < bh.baseEventRadius * 1.05) {
            bh.moteRadii[i] = bh.baseEventRadius * (2.6 + Math.random() * 1.4);
          }
          const r = bh.moteRadii[i];
          const a = bh.moteAngles[i];
          pArr[i * 3] = Math.cos(a) * r;
          pArr[i * 3 + 1] = Math.sin(a * 2.0) * 1.4;
          pArr[i * 3 + 2] = Math.sin(a) * r;
        }
        bh.moteGeo.attributes.position.needsUpdate = true;

        // Compute gravitational pull on the bird
        if (birdPos) {
          tmpVec.subVectors(bh.pos, birdPos);
          const dist = tmpVec.length();
          const effectiveHorizon = bh.baseEventRadius * bh.growthScale * 0.96;
          const effectivePullRange = bh.basePullRadius * (0.85 + bh.growthScale * 0.52);

          if (dist < effectiveHorizon) {
            swallowedBy = bh;
            maxPullNorm = 1.0;
          } else if (dist < effectivePullRange) {
            const closeness = 1.0 - (dist - effectiveHorizon) / (effectivePullRange - effectiveHorizon);
            const pullStrength = Math.pow(closeness, 2.35) * (20.0 + bh.growthScale * 9.0);
            tmpVec.normalize().multiplyScalar(pullStrength);
            pullVector.add(tmpVec);
            maxPullNorm = Math.max(maxPullNorm, closeness);
          }
        }
      }

      // Stage 1 & 2 Front House Door to the Hall of Mirrors
      let mirrorDoorEntered = false;
      if (mirrorDoor) {
        if (mirrorDoor.cooldown > 0) mirrorDoor.cooldown = Math.max(0, mirrorDoor.cooldown - dt);
        mirrorDoor.group.position.y = mirrorDoor.pos.y + Math.sin(elapsed * 0.7) * 0.55;
        // Swing the crimson front house door gently inward once enough impressions are gathered
        const targetOpen = mirrorDoor.ready ? 0.62 : 0.0;
        mirrorDoor.openAngle += (targetOpen - mirrorDoor.openAngle) * Math.min(1, dt * 2.2);
        mirrorDoor.doorPivot.rotation.y = mirrorDoor.openAngle;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.1);
        mirrorDoor.portalMat.opacity = (mirrorDoor.ready ? 0.48 : 0.14) + pulse * 0.1;
        mirrorDoor.doorGlow.material.opacity = (mirrorDoor.ready ? 0.48 : 0.24) + pulse * 0.08;
        if (birdPos && mirrorDoor.cooldown <= 0) {
          const dDoor = mirrorDoor.pos.distanceTo(birdPos);
          if (dDoor < mirrorDoor.radius) {
            mirrorDoorEntered = true;
            mirrorDoor.cooldown = 3.5;
          }
        }
      }

      // Stage 3 Distant Ring of Enlightenment
      let reachedEnlightenment = false;
      if (enlightenmentRing) {
        enlightenmentRing.mainRing.rotation.z = elapsed * 0.25;
        enlightenmentRing.halo1.rotation.z = -elapsed * 0.4;
        enlightenmentRing.halo1.rotation.x = Math.sin(elapsed * 0.35) * 0.28;
        enlightenmentRing.halo2.rotation.y = elapsed * 0.32;
        if (birdPos) {
          const dRing = enlightenmentRing.pos.distanceTo(birdPos);
          if (dRing < enlightenmentRing.radius) {
            reachedEnlightenment = true;
          }
        }
      }

      return {
        collectedMushroomHit,
        hoopTriggered,
        pullVector,
        maxPullNorm,
        swallowedBy,
        maxGazeIntensity,
        mirrorDoorEntered,
        reachedEnlightenment
      };
    }

    function getBoundaryInfo(pos) {
      const offset = tmpVec.subVectors(pos, currentCenter);
      const dist = offset.length();
      if (dist <= currentSoftRadius) {
        return { outside: false, ratio: 0, inwardDir: null };
      }
      const ratio = Math.min(1, (dist - currentSoftRadius) / (currentHardRadius - currentSoftRadius));
      const inwardDir = offset.clone().normalize().negate();
      return { outside: true, ratio, inwardDir };
    }

    function getWaypoints() {
      const list = [];
      if (enlightenmentRing) {
        list.push({ type: 'ring', pos: enlightenmentRing.pos.clone(), label: 'Ring' });
      }
      if (mirrorDoor) {
        list.push({ type: 'door', pos: mirrorDoor.pos.clone(), ready: mirrorDoor.ready, label: 'Door' });
      }
      for (const m of mushrooms) {
        if (!m.collected) {
          list.push({ type: 'mushroom', pos: m.pos.clone(), id: m.id });
        }
      }
      return list;
    }

    function getFirstUncollectedMushroom() {
      return mushrooms.find((m) => !m.collected) || null;
    }

    return {
      loadStage,
      update,
      setMushroomCollected,
      updateDoorProgress,
      setDoorCooldown,
      resetBlackHoleGrowth,
      setShowCheatLabels,
      setBloom: (v) => {
        skyUniforms.uBloom.value = v;
      },
      getBoundaryInfo,
      getWaypoints,
      getFirstUncollectedMushroom,
      getMushrooms: () => mushrooms,
      getBlackHoles: () => blackHoles,
      getMirrorDoor: () => mirrorDoor,
      getEnlightenmentRing: () => enlightenmentRing
    };
  }

  window.MirrorsWorld = { createWorld, createKaleidoscopeSkyMaterial };
})();
