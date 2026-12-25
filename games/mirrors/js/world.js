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

  function createWorld(THREE, scene) {
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // 1. Slowly turning kaleidoscopic void sky dome (NO rapid flashing)
    const skyUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0.75 },
      uColorA: { value: new THREE.Vector3(0.16, 0.08, 0.32) },
      uColorB: { value: new THREE.Vector3(0.06, 0.25, 0.34) },
      uColorC: { value: new THREE.Vector3(0.58, 0.22, 0.44) },
      uEnlightenment: { value: 0.0 }
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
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
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        uniform float uEnlightenment;
        varying vec3 vDir;

        mat2 rot(float a) {
          float s = sin(a), c = cos(a);
          return mat2(c, -s, s, c);
        }

        void main() {
          vec3 d = normalize(vDir);
          // Very slow, hypnotic kaleidoscopic drift
          float t = uTime * 0.09;
          vec3 p = d;
          p.xz = rot(t * 0.55) * p.xz;
          p.xy = rot(t * 0.32) * p.xy;

          float angle = atan(p.y, p.x + 1e-5);
          float elev = acos(clamp(p.z, -1.0, 1.0));

          // 8-fold smooth mirror kaleidoscope fold
          float seg = 6.2831853 / 8.0;
          float folded = abs(mod(angle + t * 0.4, seg) - seg * 0.5);

          // Layered organic stained-glass interference waves (strictly low-frequency)
          float w1 = sin(folded * 9.0 + elev * 5.0 - t * 1.1);
          float w2 = cos(folded * 14.0 - elev * 7.0 + t * 0.85);
          float w3 = sin((folded * 6.0 + sin(elev * 4.0 + t * 0.7)) * 2.5);
          float mandala = (w1 * 0.45 + w2 * 0.35 + w3 * 0.2) * 0.5 + 0.5;

          float ribs = smoothstep(0.62, 0.96, abs(sin(folded * 12.0 + w3 * 1.1)));
          float petals = smoothstep(0.35, 0.88, sin(elev * 6.0 + w1 * 1.4) * 0.5 + 0.5);

          vec3 baseDark = vec3(0.035, 0.028, 0.075);
          vec3 col = mix(uColorA, uColorB, mandala);
          col = mix(col, uColorC, petals * 0.55);
          col += vec3(0.75, 0.65, 1.0) * ribs * 0.22;

          // Subtle pearl-gold radiance in Enlightenment stage
          if (uEnlightenment > 0.01) {
            float fg = max(0.0, -d.z);
            float forwardGlow = fg * fg * fg * fg;
            col += vec3(0.55, 0.45, 0.22) * forwardGlow * uEnlightenment;
          }

          // Blend smoothly with Effects Intensity slider (0 = serene deep starry twilight)
          vec3 finalCol = mix(baseDark + uColorA * 0.22, col, clamp(uIntensity, 0.0, 1.0));

          // Subtle non-flashing distant cosmic star shimmer
          float starSeed = fract(sin(dot(floor(d * 180.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float star = smoothstep(0.992, 0.999, starSeed);
          finalCol += vec3(0.85, 0.9, 1.0) * star * (0.35 + 0.2 * sin(uTime * 0.6 + starSeed * 30.0));

          gl_FragColor = vec4(finalCol, 1.0);
        }
      `
    });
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
    }

    // Build a sculptural bioluminescent glowing mushroom
    function createMushroomEntity(impression, basePos, index) {
      const group = new THREE.Group();
      group.position.copy(basePos);

      // Gentle jewel hues (independent of true category so it never spoils the puzzle)
      const huePalette = [0.52, 0.76, 0.86, 0.44, 0.62, 0.09, 0.34, 0.92, 0.56];
      const hue = huePalette[index % huePalette.length];
      const capColor = new THREE.Color().setHSL(hue, 0.78, 0.64);
      const glowColor = new THREE.Color().setHSL((hue + 0.08) % 1, 0.92, 0.74);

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

      // Outer halo aura ring so mushrooms read clearly from across the void
      const haloMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.12, 8, 32), haloMat);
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

    // Build a kaleidoscope speed hoop
    function createHoopEntity(pos, lookTarget, index) {
      const group = new THREE.Group();
      group.position.copy(pos);
      group.lookAt(lookTarget);

      const outerMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        emissive: new THREE.Color().setHSL((0.12 + index * 0.14) % 1, 0.9, 0.58),
        emissiveIntensity: 0.72,
        roughness: 0.15,
        metalness: 0.3,
        transparent: true,
        opacity: 0.88
      });
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.48, 8, 24), outerMat);
      group.add(outerRing);

      // Faceted kaleidoscope inner petals
      const innerGroup = new THREE.Group();
      const shardGeo = new THREE.OctahedronGeometry(0.95, 0);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const sMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color().setHSL((i / 12 + index * 0.1) % 1, 0.85, 0.72),
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const shard = new THREE.Mesh(shardGeo, sMat);
        shard.position.set(Math.cos(ang) * 8.1, Math.sin(ang) * 8.1, 0);
        shard.rotation.z = ang;
        innerGroup.add(shard);
      }
      group.add(innerGroup);

      // Translucent shimmering membrane
      const membraneMat = new THREE.MeshBasicMaterial({
        color: 0x9ef0ff,
        transparent: true,
        opacity: 0.08,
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
        innerGroup,
        membraneMat,
        pos: pos.clone(),
        cooldown: 0,
        flare: 0,
        radius: 9.8
      };
    }

    // Build a dramatic black hole with swirling accretion ring & gaze-growth support
    function createBlackHoleEntity(basePos, index, isStage3) {
      const group = new THREE.Group();
      group.position.copy(basePos);

      const baseEventRadius = isStage3 ? 11.0 : 8.5;

      // Pitch-black event horizon core
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(baseEventRadius, 28, 22),
        new THREE.MeshBasicMaterial({ color: 0x000000 })
      );
      group.add(core);

      // Luminous photon ring halo
      const photonRingMat = new THREE.MeshBasicMaterial({
        color: 0xd980ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const photonRing = new THREE.Mesh(
        new THREE.TorusGeometry(baseEventRadius * 1.18, 0.42, 10, 48),
        photonRingMat
      );
      group.add(photonRing);

      // Tilted swirling accretion disk
      const diskGroup = new THREE.Group();
      diskGroup.rotation.set(0.45 + index * 0.3, 0.2, index === 0 ? 0.32 : -0.36);

      const disk1 = new THREE.Mesh(
        new THREE.TorusGeometry(baseEventRadius * 1.85, 1.05, 8, 48),
        new THREE.MeshBasicMaterial({
          color: 0x6f28d9,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      disk1.scale.z = 0.25;
      diskGroup.add(disk1);

      const disk2 = new THREE.Mesh(
        new THREE.TorusGeometry(baseEventRadius * 2.5, 0.65, 8, 48),
        new THREE.MeshBasicMaterial({
          color: 0xff6299,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      disk2.scale.z = 0.2;
      diskGroup.add(disk2);
      group.add(diskGroup);

      // Gaze-reactive ominous aura shell (especially visible when growing in Stage 3)
      const gazeAuraMat = new THREE.MeshBasicMaterial({
        color: 0xff3b7d,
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

      // Inward-spiraling captured light motes
      const moteCount = 64;
      const motePos = new Float32Array(moteCount * 3);
      const moteAngles = new Float32Array(moteCount);
      const moteRadii = new Float32Array(moteCount);
      for (let i = 0; i < moteCount; i++) {
        moteAngles[i] = Math.random() * Math.PI * 2;
        moteRadii[i] = baseEventRadius * (1.25 + Math.random() * 2.6);
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
      const moteMat = new THREE.PointsMaterial({
        color: 0xf4c8ff,
        size: 0.85,
        transparent: true,
        opacity: 0.72,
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
        gazeAura,
        gazeAuraMat,
        moteGeo,
        motePos,
        moteAngles,
        moteRadii,
        basePos: basePos.clone(),
        pos: basePos.clone(),
        baseEventRadius,
        basePullRadius: isStage3 ? 72 : 66,
        growthScale: 1.0,
        gazeIntensity: 0.0,
        phase: index * 2.7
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

      // Update sky palette for this life & stage
      const pal = life.palette;
      skyUniforms.uColorA.value.set(pal.voidA[0], pal.voidA[1], pal.voidA[2]);
      skyUniforms.uColorB.value.set(pal.voidB[0], pal.voidB[1], pal.voidB[2]);
      skyUniforms.uColorC.value.set(pal.voidC[0], pal.voidC[1], pal.voidC[2]);
      skyUniforms.uEnlightenment.value = stage.id === 3 ? 1.0 : 0.0;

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

      // Update Kaleidoscope Hoops
      let hoopTriggered = false;
      for (const h of hoops) {
        h.innerGroup.rotation.z = elapsed * 0.85;
        h.outerRing.rotation.z = -elapsed * 0.35;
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
              bh.gazeIntensity = Math.min(1, bh.gazeIntensity + dt * (2.0 + directness * 2.5));
              bh.growthScale = Math.min(4.2, bh.growthScale + dt * (0.65 + directness * 1.65));
            }
          }
          if (!isLooking) {
            bh.gazeIntensity = Math.max(0, bh.gazeIntensity - dt * 1.6);
            // Looking away lets the black hole slowly recede back toward base size
            bh.growthScale = Math.max(1.0, bh.growthScale - dt * 0.28);
          }
          maxGazeIntensity = Math.max(maxGazeIntensity, bh.gazeIntensity);
        } else {
          bh.growthScale = 1.0;
          bh.gazeIntensity = 0.0;
        }

        bh.group.scale.setScalar(bh.growthScale);
        bh.photonRing.lookAt(camera.position);
        bh.diskGroup.rotation.y = elapsed * (0.85 + bh.gazeIntensity * 1.4);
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
          const effectiveHorizon = bh.baseEventRadius * bh.growthScale * 0.98;
          const effectivePullRange = bh.basePullRadius * (0.85 + bh.growthScale * 0.62);

          if (dist < effectiveHorizon) {
            swallowedBy = bh;
            maxPullNorm = 1.0;
          } else if (dist < effectivePullRange) {
            const closeness = 1.0 - (dist - effectiveHorizon) / (effectivePullRange - effectiveHorizon);
            const pullStrength = Math.pow(closeness, 2.15) * (34.0 + bh.growthScale * 14.0);
            tmpVec.normalize().multiplyScalar(pullStrength);
            pullVector.add(tmpVec);
            maxPullNorm = Math.max(maxPullNorm, closeness);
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
      resetBlackHoleGrowth,
      setShowCheatLabels,
      getBoundaryInfo,
      getWaypoints,
      getFirstUncollectedMushroom,
      getMushrooms: () => mushrooms,
      getBlackHoles: () => blackHoles,
      getEnlightenmentRing: () => enlightenmentRing
    };
  }

  window.MirrorsWorld = { createWorld };
})();
