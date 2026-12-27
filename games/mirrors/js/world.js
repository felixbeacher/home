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
      uHueShift: { value: 0.0 },
      uRealm: { value: 0.0 }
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
        uniform float uRealm;
        varying vec3 vDir;

        vec3 pal(float x) {
          return 0.5 + 0.5 * cos(6.2831853 * (x + vec3(0.0, 0.33, 0.62)));
        }

        vec3 palAda(float x) {
          // Luminous emerald / teal / sapphire / antique brass-gold palette for Life 2
          vec3 c0 = vec3(0.03, 0.28, 0.32);
          vec3 c1 = vec3(0.10, 0.78, 0.66);
          vec3 c2 = vec3(0.20, 0.50, 0.94);
          vec3 c3 = vec3(0.96, 0.74, 0.30);
          float f = fract(x);
          vec3 col = mix(c0, c1, smoothstep(0.0, 0.32, f));
          col = mix(col, c2, smoothstep(0.28, 0.62, f));
          col = mix(col, c3, smoothstep(0.58, 0.86, f));
          col = mix(col, c0, smoothstep(0.84, 1.0, f));
          return col;
        }

        void main() {
          vec3 d = normalize(vDir);
          float r = acos(clamp(-d.z, -1.0, 1.0));
          float rawA = atan(d.y, d.x + 1e-5);
          float inten = clamp(uIntensity, 0.0, 1.0);

          vec3 finalCol;
          if (uRealm > 0.5) {
            // LIFE 2 REALM: Celestial Astrolabe, Flowing Emerald-Sapphire Aurora & Golden Mathematical Lattice
            float lat = asin(clamp(d.y, -1.0, 1.0));
            float lon = atan(d.x, -d.z);
            float t = uTime * 0.08;

            // Layered silk aurora curtains sweeping across the sky dome
            float wave1 = sin(lon * 3.0 + t * 1.4 + sin(lat * 4.0 - t) * 1.3);
            float wave2 = cos(lon * 5.0 - t * 1.1 + cos(lat * 6.0 + t * 0.8) * 1.2);
            float ribbon = smoothstep(-0.2, 0.95, wave1 * 0.55 + wave2 * 0.45);
            float ribbon2 = smoothstep(0.1, 0.98, sin(r * 3.8 - t * 1.5 + wave2 * 1.4));
            vec3 aurora = palAda(ribbon * 0.45 + lat * 0.22 + uHueShift + t * 0.12) * (0.28 + 0.48 * ribbon);
            aurora += palAda(ribbon2 * 0.5 + 0.38 + uHueShift) * ribbon2 * 0.24;

            // Rotating brass celestial astrolabe & interlocking logarithmic-spiral sacred lattice
            float seg = max(6.0, uSeg);
            float aFold = abs(fract((rawA + uTime * 0.018) * seg / 6.2831853) - 0.5) * 2.0;
            float meridian = exp(-aFold * 22.0);
            float parallel = exp(-abs(fract(r * 2.4 - uTime * 0.03) - 0.5) * 26.0);
            float spiral = exp(-abs(fract((rawA * 4.0 / 6.2831853) + r * 1.35 - uTime * 0.04) - 0.5) * 24.0);
            float spiralRev = exp(-abs(fract((-rawA * 4.0 / 6.2831853) + r * 1.35 + uTime * 0.035) - 0.5) * 24.0);

            float brassLines = max(meridian * 0.65, parallel * 0.72) + (spiral + spiralRev) * 0.42;
            vec3 goldGlow = vec3(0.98, 0.79, 0.38) * brassLines * 0.55;
            vec3 tealSpark = vec3(0.24, 0.95, 0.86) * (meridian * parallel) * 1.15;

            vec3 col = aurora + goldGlow + tealSpark;
            if (uBloom > 0.01) {
              float fg = max(0.0, -d.z);
              float forwardGlow = fg * fg * fg * fg;
              col += vec3(0.45, 0.62, 0.42) * forwardGlow * uBloom * 0.65;
            }
            finalCol = vec3(0.015, 0.068, 0.092) + col * (0.28 + 0.64 * inten + uBloom * 0.28);
          } else {
            // LIFE 1 REALM: Velvet Violet-Gold Stained-Glass Kali Fractal Kaleidoscope
            float a = rawA + uTime * 0.025;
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

            if (uBloom > 0.01) {
              float fg = max(0.0, -d.z);
              float forwardGlow = fg * fg * fg * fg;
              col += vec3(0.55, 0.45, 0.22) * forwardGlow * uBloom * 0.6;
            }
            finalCol = vec3(0.06, 0.03, 0.16) + col * (0.24 + 0.64 * inten + uBloom * 0.32);
          }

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

    const BUBBLES_PER_MUSHROOM = 5;
    let mushrooms = [];
    let bubbles = [];
    let popBursts = [];
    let activeMushroom = null;
    let bubbleWaveIndex = 0;
    let currentIsAda = false;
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
      bubbles = [];
      popBursts = [];
      activeMushroom = null;
      bubbleWaveIndex = 0;
      hoops = [];
      blackHoles = [];
      enlightenmentRing = null;
      mirrorDoor = null;
    }

    function clearBubbles() {
      for (const b of bubbles) {
        stageEntitiesGroup.remove(b.group);
      }
      bubbles = [];
    }

    // --- IRIDESCENT FLOATING BUBBLES (POP 5 TO SUMMON A CLUE MUSHROOM) ---
    const sharedBubbleGeo = new THREE.SphereGeometry(3.85, 28, 22);
    const sharedBubbleMoteGeo = new THREE.SphereGeometry(0.42, 10, 10);
    const sharedBurstRingGeo = new THREE.RingGeometry(2.8, 3.6, 32);
    const sharedDropletGeo = new THREE.SphereGeometry(0.28, 8, 8);

    function createBubbleShaderMaterial(phase, isAda) {
      const uniforms = {
        uTime: { value: 0 },
        uPhase: { value: phase },
        uRealm: { value: isAda ? 1.0 : 0.0 },
        uIntensity: { value: 0.75 }
      };

      const vertexShader = `
        uniform float uTime;
        uniform float uPhase;
        varying vec3 vNormalDir;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        void main() {
          float wob = sin(position.x * 1.15 + uTime * 1.45 + uPhase) *
                      cos(position.y * 1.25 - uTime * 1.15 + uPhase * 0.6) * 0.14 +
                      sin(position.z * 1.35 + uTime * 1.05) * 0.08;
          vec3 displaced = position + normal * wob;
          vLocalPos = displaced;
          vNormalDir = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(displaced, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `;

      const fragmentShader = `
        precision highp float;
        uniform float uTime;
        uniform float uPhase;
        uniform float uRealm;
        uniform float uIntensity;
        varying vec3 vNormalDir;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;

        vec3 thinFilm(float t, float realm) {
          vec3 a = mix(vec3(0.62, 0.56, 0.72), vec3(0.45, 0.68, 0.66), realm);
          vec3 b = vec3(0.38, 0.36, 0.34);
          vec3 c = vec3(1.0, 1.0, 1.0);
          vec3 d = mix(vec3(0.05, 0.34, 0.66), vec3(0.42, 0.18, 0.72), realm);
          return a + b * cos(6.28318 * (c * t + d));
        }

        void main() {
          vec3 N = normalize(vNormalDir);
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(max(0.0001, 1.0 - ndotv), 2.05);

          float swirl = sin(vLocalPos.y * 1.6 + uTime * 0.85 + uPhase) * 0.28 +
                        cos(vLocalPos.x * 1.35 - uTime * 0.65 + vLocalPos.z * 0.9) * 0.24;
          vec3 irid = thinFilm(fresnel * 1.35 + swirl + uTime * 0.06, uRealm);

          vec3 L1 = normalize(vec3(0.55, 0.75, 0.45));
          vec3 L2 = normalize(vec3(-0.65, -0.35, 0.65));
          vec3 H1 = normalize(L1 + V);
          vec3 H2 = normalize(L2 + V);
          float spec1 = pow(max(0.0001, dot(N, H1)), 36.0);
          float spec2 = pow(max(0.0001, dot(N, H2)), 14.0) * 0.45;

          vec3 rimCol = mix(irid, vec3(1.0, 0.98, 0.94), 0.35 * fresnel);
          vec3 finalCol = rimCol * (0.72 + 0.38 * uIntensity) + vec3(1.0, 0.99, 0.96) * (spec1 * 1.15 + spec2 * 0.5);
          float alpha = clamp(0.16 + fresnel * 0.74 + spec1 * 0.68 + spec2 * 0.22, 0.0, 0.95);
          gl_FragColor = vec4(finalCol, alpha);
        }
      `;

      return new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
      });
    }

    function createBubbleEntity(basePos, index, isAda) {
      const group = new THREE.Group();
      group.position.copy(basePos);
      group.scale.setScalar(0.05);

      const phase = index * 1.31 + bubbleWaveIndex * 0.85;
      const mat = createBubbleShaderMaterial(phase, isAda);
      const sphere = new THREE.Mesh(sharedBubbleGeo, mat);
      group.add(sphere);

      // Soft glowing inner starlight mote gently orbiting inside the bubble
      const moteMat = new THREE.MeshBasicMaterial({
        color: isAda ? 0x9efce6 : 0xffecfa,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mote = new THREE.Mesh(sharedBubbleMoteGeo, moteMat);
      group.add(mote);

      stageEntitiesGroup.add(group);
      return {
        index,
        group,
        sphere,
        mat,
        mote,
        basePos: basePos.clone(),
        pos: basePos.clone(),
        phase,
        driftRadius: 3.1 + (index % 3) * 0.8,
        pickupRadius: 7.8,
        appearTimer: 0.01,
        popped: false
      };
    }

    function spawnPopBurst(pos, isMushroomBloom, isAda) {
      const group = new THREE.Group();
      group.position.copy(pos);

      const ringColor = isMushroomBloom ? 0xffe47a : isAda ? 0x7efce8 : 0xd8b8ff;
      const ringMat = new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: isMushroomBloom ? 0.85 : 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const ring = new THREE.Mesh(sharedBurstRingGeo, ringMat);
      group.add(ring);

      const droplets = [];
      const dropCount = isMushroomBloom ? 22 : 16;
      const dropPalette = isMushroomBloom
        ? [0xffe47a, 0xfff8dc, 0x8ef5ff]
        : isAda
        ? [0x7efce8, 0x9edbff, 0xffdf82]
        : [0xffb8ec, 0x9ef0ff, 0xffe699];

      for (let i = 0; i < dropCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const dir = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi),
          Math.sin(phi) * Math.sin(theta)
        );
        const speed = (isMushroomBloom ? 14 : 11) + Math.random() * 10;
        const dMat = new THREE.MeshBasicMaterial({
          color: dropPalette[i % dropPalette.length],
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(sharedDropletGeo, dMat);
        mesh.position.copy(dir).multiplyScalar(isMushroomBloom ? 1.8 : 2.6);
        group.add(mesh);
        droplets.push({ mesh, mat: dMat, vel: dir.multiplyScalar(speed) });
      }

      stageEntitiesGroup.add(group);
      popBursts.push({
        group,
        ring,
        ringMat,
        droplets,
        age: 0,
        duration: isMushroomBloom ? 1.05 : 0.72,
        isMushroomBloom
      });
    }

    function isSafeWorldSpot(pos, minBhDist, minDoorDist, avoidPos, minAvoidDist, existingList, minPeerDist) {
      if (pos.distanceTo(currentCenter) > currentSoftRadius * 0.78) return false;
      for (const bh of blackHoles) {
        if (pos.distanceTo(bh.basePos) < minBhDist) return false;
        if (pos.distanceTo(bh.pos) < minBhDist) return false;
      }
      if (mirrorDoor && pos.distanceTo(mirrorDoor.pos) < minDoorDist) return false;
      if (avoidPos && pos.distanceTo(avoidPos) < minAvoidDist) return false;
      if (existingList) {
        for (const other of existingList) {
          if (pos.distanceTo(other) < minPeerDist) return false;
        }
      }
      return true;
    }

    function pickSafeBubblePositions(count, waveIdx, avoidPos) {
      const placed = [];
      const baseAngle = waveIdx * 1.18;
      // Put bubble #0 on a gentle forward arc so the player sees glowing bubbles immediately!
      const templates = currentIsAda
        ? [
            { r: 58, a: -0.18, y: 4 },
            { r: 84, a: 0.92, y: 24 },
            { r: 96, a: 2.15, y: -14 },
            { r: 88, a: 3.55, y: 34 },
            { r: 74, a: 4.82, y: -22 }
          ]
        : [
            { r: 54, a: 0.16, y: 6 },
            { r: 86, a: 1.25, y: 20 },
            { r: 98, a: 2.55, y: -16 },
            { r: 90, a: 3.85, y: 24 },
            { r: 78, a: 5.05, y: -18 }
          ];

      for (let i = 0; i < count; i++) {
        const tpl = templates[i % templates.length];
        let chosen = null;
        for (let attempt = 0; attempt < 24; attempt++) {
          const ang = baseAngle + tpl.a + attempt * 0.34;
          const rad = Math.min(currentSoftRadius * 0.72, tpl.r + (attempt % 4) * 10 - (attempt >= 8 ? 14 : 0));
          const yOff = tpl.y + Math.sin(waveIdx * 1.7 + i * 1.3 + attempt) * 10;
          const cand = new THREE.Vector3(
            currentCenter.x + Math.sin(ang) * rad,
            currentCenter.y + Math.max(-34, Math.min(44, yOff)),
            currentCenter.z - Math.cos(ang) * rad
          );
          if (isSafeWorldSpot(cand, 42, 28, avoidPos, 26, placed, 28)) {
            chosen = cand;
            break;
          }
        }
        if (!chosen) {
          // Guaranteed safe fallback ring position
          const fbAng = baseAngle + (i / count) * Math.PI * 2;
          chosen = new THREE.Vector3(
            currentCenter.x + Math.sin(fbAng) * 62,
            currentCenter.y + (i - 2) * 8,
            currentCenter.z - Math.cos(fbAng) * 62
          );
        }
        placed.push(chosen);
      }
      return placed;
    }

    function spawnBubbleWave(avoidPos) {
      clearBubbles();
      if (currentStageNum === 3) return [];
      const hasRemaining = mushrooms.some((m) => !m.collected);
      if (!hasRemaining) return [];

      const positions = pickSafeBubblePositions(BUBBLES_PER_MUSHROOM, bubbleWaveIndex, avoidPos);
      bubbleWaveIndex++;
      positions.forEach((p, idx) => {
        bubbles.push(createBubbleEntity(p, idx, currentIsAda));
      });
      return bubbles;
    }

    function pickMushroomSpawnPos(birdPos, cameraForward, fallbackPos) {
      if (birdPos && cameraForward) {
        const forward = cameraForward.clone().normalize();
        const right = new THREE.Vector3(-forward.z, 0, forward.x);
        if (right.lengthSq() < 0.001) right.set(1, 0, 0);
        right.normalize();

        const offsets = [
          { fwd: 54, side: 0, up: 4 },
          { fwd: 62, side: 18, up: 8 },
          { fwd: 62, side: -18, up: 6 },
          { fwd: 48, side: 26, up: -6 },
          { fwd: 48, side: -26, up: 12 },
          { fwd: 70, side: 0, up: 14 }
        ];
        for (const o of offsets) {
          const cand = birdPos
            .clone()
            .addScaledVector(forward, o.fwd)
            .addScaledVector(right, o.side);
          cand.y = Math.max(-30, Math.min(44, cand.y + o.up));
          // Pull gently inward if past soft boundary
          const fromCenter = cand.clone().sub(currentCenter);
          if (fromCenter.length() > currentSoftRadius * 0.72) {
            fromCenter.setLength(currentSoftRadius * 0.72);
            cand.copy(currentCenter).add(fromCenter);
          }
          if (isSafeWorldSpot(cand, 44, 28, birdPos, 24, null, 0)) {
            return cand;
          }
        }
      }
      if (fallbackPos && isSafeWorldSpot(fallbackPos, 44, 28, birdPos, 24, null, 0)) {
        return fallbackPos.clone();
      }
      return new THREE.Vector3(currentCenter.x, currentCenter.y + 8, currentCenter.z - 22);
    }

    function revealNextMushroom(birdPos, cameraForward) {
      const next = mushrooms.find((m) => !m.collected && !m.revealed);
      if (!next) return null;
      const spawnPos = pickMushroomSpawnPos(birdPos, cameraForward, next.basePos);
      next.basePos.copy(spawnPos);
      next.pos.copy(spawnPos);
      next.group.position.copy(spawnPos);
      next.revealed = true;
      next.group.visible = true;
      next.regrowTimer = 0.01;
      next.spawnGrace = 0.25;
      next.group.scale.setScalar(0.05);
      activeMushroom = next;
      spawnPopBurst(spawnPos, true, currentIsAda);
      return next;
    }

    function ensureNextWave(avoidPos) {
      if (currentStageNum === 3) return false;
      if (mushrooms.some((m) => !m.collected && m.revealed)) return false;
      if (bubbles.some((b) => !b.popped)) return false;
      if (mushrooms.some((m) => !m.collected)) {
        spawnBubbleWave(avoidPos);
        return true;
      }
      return false;
    }

    // --- PROCEDURAL HIGH-FIDELITY MUSHROOM TEXTURES & GEOMETRY HELPERS ---
    const mushroomStemTexCache = new Map();

    function createMushroomStemTexture(accentColor) {
      const key = accentColor.getHexString();
      if (mushroomStemTexCache.has(key)) return mushroomStemTexCache.get(key);
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (ctx) {
        const baseHex = `#${accentColor.clone().lerp(new THREE.Color(0xffffff), 0.55).getHexString()}`;
        const rootHex = `#${accentColor.clone().multiplyScalar(0.75).getHexString()}`;
        const grad = ctx.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, '#fff9f0');
        grad.addColorStop(0.58, '#f1e8f8');
        grad.addColorStop(0.84, baseHex);
        grad.addColorStop(1, rootHex);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 256);

        // Organic vertical silky fibrous striations
        for (let i = 0; i < 64; i++) {
          const x = (i / 64) * 128;
          ctx.strokeStyle = i % 3 === 0 ? 'rgba(95, 72, 130, 0.16)' : 'rgba(255, 255, 255, 0.24)';
          ctx.lineWidth = 1 + (i % 2);
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.bezierCurveTo(x + Math.sin(i * 1.7) * 2.5, 90, x - Math.cos(i * 1.3) * 2.5, 175, x, 256);
          ctx.stroke();
        }
        // Subtle horizontal botanical growth rings
        for (let r = 0; r < 10; r++) {
          const y = 24 + r * 22;
          ctx.fillStyle = 'rgba(255, 250, 240, 0.08)';
          ctx.fillRect(0, y, 128, 3);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
      mushroomStemTexCache.set(key, tex);
      return tex;
    }

    function createMushroomCapTextures(capColor, glowColor, seed) {
      const size = 256;
      const colCanvas = document.createElement('canvas');
      colCanvas.width = size;
      colCanvas.height = size;
      const cctx = colCanvas.getContext('2d');

      const emCanvas = document.createElement('canvas');
      emCanvas.width = size;
      emCanvas.height = size;
      const ectx = emCanvas.getContext('2d');

      const bmpCanvas = document.createElement('canvas');
      bmpCanvas.width = size;
      bmpCanvas.height = size;
      const bctx = bmpCanvas.getContext('2d');

      const cx = size * 0.5;
      const cy = size * 0.5;
      const maxR = size * 0.49;

      const crownHex = `#${capColor.clone().multiplyScalar(0.52).getHexString()}`;
      const midHex = `#${capColor.getHexString()}`;
      const rimHex = `#${glowColor.clone().lerp(new THREE.Color(0xffffff), 0.35).getHexString()}`;

      if (cctx && ectx && bctx) {
        // Rich velvety radial color gradient from deep jewel crown to luminous translucent margin
        const rGrad = cctx.createRadialGradient(cx, cy, 4, cx, cy, maxR);
        rGrad.addColorStop(0, crownHex);
        rGrad.addColorStop(0.55, midHex);
        rGrad.addColorStop(0.86, rimHex);
        rGrad.addColorStop(1, '#fff6e8');
        cctx.fillStyle = rGrad;
        cctx.fillRect(0, 0, size, size);

        // Emissive map: glowing rim & bioluminescent veins/spots
        const eGrad = ectx.createRadialGradient(cx, cy, 6, cx, cy, maxR);
        eGrad.addColorStop(0, '#140c1e');
        eGrad.addColorStop(0.62, `#${capColor.clone().multiplyScalar(0.42).getHexString()}`);
        eGrad.addColorStop(0.88, `#${glowColor.getHexString()}`);
        eGrad.addColorStop(1, '#ffffff');
        ectx.fillStyle = eGrad;
        ectx.fillRect(0, 0, size, size);

        // Neutral bump base
        bctx.fillStyle = '#808080';
        bctx.fillRect(0, 0, size, size);

        // 56 Delicate organic radial cap striations & glowing veins
        for (let i = 0; i < 56; i++) {
          const ang = (i / 56) * Math.PI * 2 + seed * 0.3;
          const x0 = cx + Math.cos(ang) * 14;
          const y0 = cy + Math.sin(ang) * 14;
          const x1 = cx + Math.cos(ang) * maxR;
          const y1 = cy + Math.sin(ang) * maxR;
          cctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(20, 8, 36, 0.15)';
          cctx.lineWidth = i % 4 === 0 ? 2.2 : 1.1;
          cctx.beginPath();
          cctx.moveTo(x0, y0);
          cctx.lineTo(x1, y1);
          cctx.stroke();

          if (i % 2 === 0) {
            ectx.strokeStyle = 'rgba(255, 248, 224, 0.24)';
            ectx.lineWidth = 1.3;
            ectx.beginPath();
            ectx.moveTo(cx + Math.cos(ang) * (maxR * 0.35), cy + Math.sin(ang) * (maxR * 0.35));
            ectx.lineTo(x1, y1);
            ectx.stroke();
          }

          bctx.strokeStyle = i % 2 === 0 ? 'rgba(220, 220, 220, 0.32)' : 'rgba(40, 40, 40, 0.28)';
          bctx.lineWidth = 1.6;
          bctx.beginPath();
          bctx.moveTo(x0, y0);
          bctx.lineTo(x1, y1);
          bctx.stroke();
        }

        // Organic bioluminescent veil flecks/spots with feathered luminous halos
        let rng = (seed * 9301 + 49297) % 233280;
        const nextRand = () => {
          rng = (rng * 9301 + 49297) % 233280;
          return rng / 233280;
        };
        for (let s = 0; s < 26; s++) {
          const ang = nextRand() * Math.PI * 2;
          const rr = (0.16 + Math.pow(nextRand(), 0.72) * 0.68) * maxR;
          const sx = cx + Math.cos(ang) * rr;
          const sy = cy + Math.sin(ang) * rr;
          const rad = (4.5 + nextRand() * 9.5) * (1.15 - (rr / maxR) * 0.42);

          const spotG = cctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
          spotG.addColorStop(0, 'rgba(255, 253, 242, 0.96)');
          spotG.addColorStop(0.55, 'rgba(255, 244, 215, 0.72)');
          spotG.addColorStop(1, 'rgba(255, 240, 200, 0)');
          cctx.fillStyle = spotG;
          cctx.beginPath();
          cctx.arc(sx, sy, rad, 0, Math.PI * 2);
          cctx.fill();

          const emG = ectx.createRadialGradient(sx, sy, 0, sx, sy, rad * 1.35);
          emG.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
          emG.addColorStop(0.5, 'rgba(255, 235, 190, 0.45)');
          emG.addColorStop(1, 'rgba(255, 220, 160, 0)');
          ectx.fillStyle = emG;
          ectx.beginPath();
          ectx.arc(sx, sy, rad * 1.35, 0, Math.PI * 2);
          ectx.fill();

          const bG = bctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
          bG.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
          bG.addColorStop(1, 'rgba(128, 128, 128, 0)');
          bctx.fillStyle = bG;
          bctx.beginPath();
          bctx.arc(sx, sy, rad, 0, Math.PI * 2);
          bctx.fill();
        }
      }

      const map = new THREE.CanvasTexture(colCanvas);
      const emissiveMap = new THREE.CanvasTexture(emCanvas);
      const bumpMap = new THREE.CanvasTexture(bmpCanvas);
      if ('SRGBColorSpace' in THREE) {
        map.colorSpace = THREE.SRGBColorSpace;
        emissiveMap.colorSpace = THREE.SRGBColorSpace;
      }
      return { map, emissiveMap, bumpMap };
    }

    function buildSculptedCapGeometry(variant, ruffleFreq, phase) {
      const radSegs = 48;
      const ringSegs = 20;
      const positions = [];
      const uvs = [];
      const indices = [];

      function evalCapProfile(t, theta) {
        // t in [0..1] from apex to curled underside margin
        const ruffle =
          (Math.sin(theta * ruffleFreq + phase) * 0.14 + Math.cos(theta * (ruffleFreq - 2) - phase * 0.7) * 0.06) *
          Math.pow(Math.min(1, t / 0.88), 2.4);
        let r, y;
        if (variant === 0) {
          // Graceful parasol bell with gently flared ruffled brim
          const s = Math.min(1, t / 0.88);
          r = Math.pow(s, 0.82) * 3.95 + (t > 0.88 ? -(t - 0.88) * 3.8 : 0);
          y = 3.72 - Math.pow(s, 1.55) * 2.75 + Math.sin(s * Math.PI) * 0.25 + (t > 0.88 ? -(t - 0.88) * 1.15 : 0);
        } else if (variant === 1) {
          // Classic plump woodland amanita dome with turned lip
          const ang = t * Math.PI * 0.62;
          r = Math.sin(ang) * 3.82;
          y = 1.32 + Math.cos(ang) * 2.42;
        } else {
          // Sculpted bioluminescent fairy-bell with fluted scalloped rim
          const s = Math.min(1, t / 0.88);
          r = Math.pow(s, 0.92) * 3.72 * (1.0 + 0.08 * Math.sin(s * Math.PI * 1.6));
          y = 4.05 - Math.pow(s, 1.35) * 3.1 + (t > 0.88 ? -(t - 0.88) * 1.0 : 0);
        }
        return {
          r: Math.max(0.004, r * (1.0 + ruffle * 0.24)),
          y: y + ruffle * 0.85
        };
      }

      for (let ri = 0; ri <= ringSegs; ri++) {
        const t = ri / ringSegs;
        for (let ai = 0; ai <= radSegs; ai++) {
          const theta = (ai / radSegs) * Math.PI * 2;
          const pt = evalCapProfile(t, theta);
          positions.push(Math.cos(theta) * pt.r, pt.y, Math.sin(theta) * pt.r);
          // Seamless planar polar UVs (zero apex pinch, zero radial seam!)
          const uvR = Math.min(0.49, (pt.r / 4.15) * 0.48);
          uvs.push(0.5 + Math.cos(theta) * uvR, 0.5 + Math.sin(theta) * uvR);
        }
      }

      const stride = radSegs + 1;
      for (let ri = 0; ri < ringSegs; ri++) {
        for (let ai = 0; ai < radSegs; ai++) {
          const a = ri * stride + ai;
          const b = a + stride;
          const c = b + 1;
          const d = a + 1;
          indices.push(a, d, b);
          indices.push(d, c, b);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return { geo, evalCapProfile };
    }

    function buildFlutedGillsGeometry(evalCapProfile) {
      // 38 Crisp 3D radial lamellae gill blades radiating from the stem out to the ruffled margin
      const bladeCount = 38;
      const segs = bladeCount * 2; // alternating ridge & trough
      const rings = 6;
      const positions = [];
      const colors = [];
      const indices = [];

      const innerCol = new THREE.Color(0xfff4cf);
      const midCol = new THREE.Color(0xffdfa0);
      const outerCol = new THREE.Color(0xfffaf0);
      const tmpC = new THREE.Color();

      for (let ri = 0; ri <= rings; ri++) {
        const s = ri / rings; // 0 = stem collar, 1 = outer cap edge
        for (let ai = 0; ai <= segs; ai++) {
          const theta = (ai / segs) * Math.PI * 2;
          const isBladeEdge = ai % 2 === 0;
          const edgePt = evalCapProfile(0.88, theta);
          const r = 0.56 + (edgePt.r * 0.94 - 0.56) * s;
          const archY = 1.28 + (edgePt.y - 1.28) * s + Math.sin(s * Math.PI) * 0.34;
          const bladeDepth = Math.sin(s * Math.PI) * (isBladeEdge ? -0.24 : 0.14);
          positions.push(Math.cos(theta) * r, archY + bladeDepth, Math.sin(theta) * r);

          if (isBladeEdge) {
            tmpC.copy(innerCol).lerp(outerCol, s);
          } else {
            tmpC.copy(midCol).multiplyScalar(0.68 + s * 0.25);
          }
          colors.push(tmpC.r, tmpC.g, tmpC.b);
        }
      }

      const stride = segs + 1;
      for (let ri = 0; ri < rings; ri++) {
        for (let ai = 0; ai < segs; ai++) {
          const a = ri * stride + ai;
          const b = a + stride;
          const c = b + 1;
          const d = a + 1;
          indices.push(a, b, d);
          indices.push(d, b, c);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function buildCurvedStemGeometry(index) {
      const leanX = Math.sin(index * 1.9 + 0.5) * 0.45;
      const leanZ = Math.cos(index * 1.4 + 0.3) * 0.35;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-leanX * 0.5, -3.55, -leanZ * 0.5),
        new THREE.Vector3(leanX * 0.4, -2.15, leanZ * 0.4),
        new THREE.Vector3(leanX * 0.85, -0.55, leanZ * 0.7),
        new THREE.Vector3(leanX * 0.25, 0.7, leanZ * 0.2),
        new THREE.Vector3(0, 1.55, 0)
      ]);
      const lengthSegs = 22;
      const radSegs = 20;
      const frames = curve.computeFrenetFrames(lengthSegs, false);
      const positions = [];
      const uvs = [];
      const indices = [];

      for (let i = 0; i <= lengthSegs; i++) {
        const t = i / lengthSegs;
        const p = curve.getPointAt(t);
        const N = frames.normals[i];
        const B = frames.binormals[i];
        // Organic silhouette: bulbous mycelial root -> tapered waist -> soft gill flare
        const bulb = Math.exp(-Math.pow((t - 0.14) / 0.16, 2)) * 0.46;
        const taper = 0.44 + (1 - t) * 0.22;
        const topFlare = Math.pow(Math.max(0, (t - 0.72) / 0.28), 2) * 0.28;
        const baseClose = t < 0.05 ? Math.max(0.06, t / 0.05) : 1.0;
        const radius = (taper + bulb + topFlare) * baseClose;

        for (let j = 0; j <= radSegs; j++) {
          const u = j / radSegs;
          const ang = u * Math.PI * 2;
          const rib = 1.0 + Math.sin(ang * 7 + t * 2.5) * 0.04;
          const r = radius * rib;
          const nx = Math.cos(ang) * N.x + Math.sin(ang) * B.x;
          const ny = Math.cos(ang) * N.y + Math.sin(ang) * B.y;
          const nz = Math.cos(ang) * N.z + Math.sin(ang) * B.z;
          positions.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
          uvs.push(u, 1.0 - t);
        }
      }

      const stride = radSegs + 1;
      for (let i = 0; i < lengthSegs; i++) {
        for (let j = 0; j < radSegs; j++) {
          const a = i * stride + j;
          const b = a + stride;
          const c = b + 1;
          const d = a + 1;
          indices.push(a, b, d);
          indices.push(d, b, c);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return { geo, rootPos: curve.getPointAt(0.03), collarPos: curve.getPointAt(0.76) };
    }

    // Build a sculpted, high-detail bioluminescent botanical mushroom (clean silhouette, zero outer rings!)
    function createMushroomEntity(impression, basePos, index, isAda) {
      const group = new THREE.Group();
      group.position.copy(basePos);

      // Distinct realm palettes (independent of category so it never spoils the puzzle)
      const capHexPalette = isAda
        ? [0x1be0a8, 0x2e88ff, 0xf2c144, 0x16c9d6, 0xe88b3a, 0x52f29c, 0x6ba6ff, 0xdfb25c, 0x2ad9c6]
        : [0xe82b54, 0x1ee8d8, 0xf2b938, 0x8a5bff, 0xf44ea8, 0x2de698, 0xf57834, 0x3da8ff, 0xd85cff];
      const capColor = new THREE.Color(capHexPalette[index % capHexPalette.length]);
      const glowColor = capColor.clone().offsetHSL(0.04, 0.1, 0.14);

      // 1. Organic S-curved fibrous pearlescent stem
      const stemBuilt = buildCurvedStemGeometry(index);
      const stemTex = createMushroomStemTexture(glowColor);
      const stemMat = new THREE.MeshPhysicalMaterial({
        map: stemTex,
        color: 0xffffff,
        emissive: glowColor,
        emissiveIntensity: 0.24,
        roughness: 0.34,
        metalness: 0.02,
        clearcoat: 0.28,
        clearcoatRoughness: 0.35
      });
      const stem = new THREE.Mesh(stemBuilt.geo, stemMat);
      group.add(stem);

      // 2. Delicate translucent ruffled veil skirt (annulus) around upper stem
      const veilPts = [
        new THREE.Vector2(0.46, 0.28),
        new THREE.Vector2(0.68, 0.08),
        new THREE.Vector2(1.06, -0.32),
        new THREE.Vector2(0.98, -0.44)
      ];
      const veilGeo = new THREE.LatheGeometry(veilPts, 28);
      const vPos = veilGeo.attributes.position;
      for (let vi = 0; vi < vPos.count; vi++) {
        const vx = vPos.getX(vi);
        const vy = vPos.getY(vi);
        const vz = vPos.getZ(vi);
        if (vy < 0.05) {
          const a = Math.atan2(vz, vx);
          const wave = Math.sin(a * 9 + index) * 0.12;
          vPos.setY(vi, vy + wave);
          vPos.setX(vi, vx * (1 + wave * 0.6));
          vPos.setZ(vi, vz * (1 + wave * 0.6));
        }
      }
      veilGeo.computeVertexNormals();
      const veilMat = new THREE.MeshPhysicalMaterial({
        color: 0xfff6eb,
        emissive: glowColor,
        emissiveIntensity: 0.32,
        roughness: 0.3,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide
      });
      const veil = new THREE.Mesh(veilGeo, veilMat);
      veil.position.copy(stemBuilt.collarPos);
      group.add(veil);

      // 3. Delicate trailing glowing mycelial root filaments beneath the bulbous base
      const rootMat = new THREE.MeshBasicMaterial({
        color: glowColor.clone().lerp(new THREE.Color(0xffffff), 0.45),
        transparent: true,
        opacity: 0.52
      });
      for (let r = 0; r < 5; r++) {
        const ang = (r / 5) * Math.PI * 2 + index * 0.8;
        const len = 1.45 + (r % 3) * 0.48;
        const rCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(stemBuilt.rootPos.x + Math.cos(ang) * 0.28, stemBuilt.rootPos.y + 0.1, stemBuilt.rootPos.z + Math.sin(ang) * 0.28),
          new THREE.Vector3(stemBuilt.rootPos.x + Math.cos(ang) * 0.62, stemBuilt.rootPos.y - len * 0.48, stemBuilt.rootPos.z + Math.sin(ang) * 0.62),
          new THREE.Vector3(stemBuilt.rootPos.x + Math.cos(ang + 0.35) * 0.42, stemBuilt.rootPos.y - len, stemBuilt.rootPos.z + Math.sin(ang + 0.35) * 0.42)
        ]);
        const tendril = new THREE.Mesh(new THREE.TubeGeometry(rCurve, 8, 0.055, 5, false), rootMat);
        group.add(tendril);
      }

      // 4. Sculpted ruffled bioluminescent cap with procedural painted map, emissiveMap & micro-bump relief
      const variant = index % 3;
      const ruffleFreq = 5 + (index % 4);
      const capBuilt = buildSculptedCapGeometry(variant, ruffleFreq, index * 1.1);
      const capTextures = createMushroomCapTextures(capColor, glowColor, index + 1);
      const capMat = new THREE.MeshPhysicalMaterial({
        map: capTextures.map,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: capTextures.emissiveMap,
        emissiveIntensity: 0.8,
        bumpMap: capTextures.bumpMap,
        bumpScale: 0.12,
        roughness: 0.24,
        metalness: 0.04,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide
      });
      const cap = new THREE.Mesh(capBuilt.geo, capMat);
      group.add(cap);

      // 5. Real 3D fluted radial bioluminescent gills (38 sculpted lamellae blades!)
      const gillGeo = buildFlutedGillsGeometry(capBuilt.evalCapProfile);
      const gillMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        emissive: glowColor.clone().lerp(new THREE.Color(0xfff0c8), 0.55),
        emissiveIntensity: 0.76,
        roughness: 0.36,
        side: THREE.DoubleSide
      });
      const gills = new THREE.Mesh(gillGeo, gillMat);
      group.add(gills);

      // 6. Small pearlescent raised veil scales seated cleanly flush along the sculpted cap surface
      const scaleMat = new THREE.MeshStandardMaterial({
        color: 0xfff8ec,
        emissive: 0xffe9b8,
        emissiveIntensity: 0.45,
        roughness: 0.28
      });
      const scaleGeo = new THREE.SphereGeometry(0.18, 10, 8);
      for (let s = 0; s < 9; s++) {
        const theta = (s / 9) * Math.PI * 2 + index * 0.7;
        const tVal = 0.26 + (s % 3) * 0.18;
        const p0 = capBuilt.evalCapProfile(tVal, theta);
        const p1 = capBuilt.evalCapProfile(Math.min(0.86, tVal + 0.04), theta);
        const dr = p1.r - p0.r;
        const dy = p1.y - p0.y;
        const slopeAng = Math.atan2(-dy, dr);
        const nub = new THREE.Mesh(scaleGeo, scaleMat);
        const sz = 0.65 + (s % 3) * 0.28;
        nub.scale.set(sz, sz * 0.42, sz);
        nub.position.set(Math.cos(theta) * p0.r, p0.y + 0.03, Math.sin(theta) * p0.r);
        nub.rotation.y = -theta;
        nub.rotation.z = -slopeAng;
        group.add(nub);
      }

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
        cheatSprite,
        basePos: basePos.clone(),
        pos: basePos.clone(),
        collected: false,
        revealed: false,
        spawnGrace: 0,
        regrowTimer: 1.0, // 1 = full size; <1 = sprouting back
        phase: index * 1.17 + 0.4,
        driftRadius: 2.8 + (index % 3) * 1.1,
        pickupRadius: 6.4
      };
    }

    // Build a nested geometric kaleidoscope / astrolabe speed hoop (themed per realm!)
    function createHoopEntity(pos, lookTarget, index, isAda) {
      const group = new THREE.Group();
      group.position.copy(pos);
      group.lookAt(lookTarget);

      // Life 1: vibrant cyan / gold / hot-pink kaleidoscope polygons
      // Life 2: burnished brass / emerald-jade / celestial ivory octagonal astrolabe loom rings
      const ringColors = isAda ? [0xe8bd58, 0x26e8b5, 0x84d2ff] : [0x2ff3e0, 0xffd84d, 0xff5fb8];
      const polyRings = [];
      for (let i = 0; i < 3; i++) {
        const radius = 9.4 * (1 - i * 0.16);
        const sides = isAda ? (i === 1 ? 4 : 8) : 6 + i * 3;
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

      // Faceted prism shards around the rim
      const innerGroup = new THREE.Group();
      const shardGeo = new THREE.OctahedronGeometry(0.85, 0);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const sColor = isAda
          ? new THREE.Color().setHSL((0.12 + (i % 3) * 0.17) % 1, 0.82, 0.68)
          : new THREE.Color().setHSL((i / 12 + index * 0.1) % 1, 0.9, 0.72);
        const sMat = new THREE.MeshBasicMaterial({
          color: sColor,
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
        color: isAda ? 0x3ef0be : 0x2ff3e0,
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

    // --- VERIDICAL RELATIVISTIC BLACK HOLE SHADERS (BLACKBODY ACCRETION DISK + GRAVITATIONAL LENSING HALO) ---
    function createAccretionDiskMaterial(innerR, outerR, spinSign) {
      const uniforms = {
        uTime: { value: 0 },
        uInnerR: { value: innerR },
        uOuterR: { value: outerR },
        uGaze: { value: 0 },
        uIntensity: { value: 0.75 },
        uSpinSign: { value: spinSign }
      };

      const vertexShader = `
        uniform float uSpinSign;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        varying vec3 vWorldVel;
        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          // Tangential Keplerian orbital velocity in the equatorial XZ plane (matches lensing billboard Doppler!)
          float r = max(0.001, length(position.xz));
          vec3 localVel = vec3(position.z / r, 0.0, -position.x / r) * uSpinSign;
          vWorldVel = normalize(mat3(modelMatrix) * localVel);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `;

      const fragmentShader = `
        precision highp float;
        uniform float uTime;
        uniform float uInnerR;
        uniform float uOuterR;
        uniform float uGaze;
        uniform float uIntensity;
        uniform float uSpinSign;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        varying vec3 vWorldVel;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = p * 2.05 + vec2(13.7, 7.1);
            a *= 0.5;
          }
          return v;
        }

        vec3 blackbody(float t) {
          vec3 c0 = vec3(0.28, 0.03, 0.005); // cool deep ember
          vec3 c1 = vec3(0.88, 0.25, 0.03);  // hot orange-amber plasma
          vec3 c2 = vec3(1.0, 0.72, 0.28);   // golden yellow
          vec3 c3 = vec3(0.97, 0.96, 1.0);   // scorching blue-white ISCO
          vec3 col = mix(c0, c1, smoothstep(0.0, 0.38, t));
          col = mix(col, c2, smoothstep(0.32, 0.76, t));
          col = mix(col, c3, smoothstep(0.72, 1.2, t));
          return col;
        }

        void main() {
          float r = length(vLocalPos.xz);
          float rn = (r - uInnerR) / max(0.001, uOuterR - uInnerR);
          if (rn < 0.0 || rn > 1.0) discard;

          float ang = atan(vLocalPos.z, vLocalPos.x);
          // Keplerian differential shear: inner gas orbits much faster than outer gas in true spin direction
          float omega = (1.55 + uGaze * 0.85) / pow(rn + 0.26, 1.25);
          float spiralAng = ang * uSpinSign + uTime * omega + log(rn + 0.14) * 5.2;

          // Seamless periodic sampling around the full 2*PI circle
          vec2 polarCoord = vec2(cos(spiralAng), sin(spiralAng)) * (2.6 + rn * 2.2);
          float wisps = fbm(polarCoord + vec2(rn * 9.5, uTime * 0.14));
          float fineStreaks = fbm(vec2(cos(spiralAng * 2.0), sin(spiralAng * 2.0)) * 3.8 + vec2(rn * 17.0, -uTime * 0.2));
          float bands = 0.55 + 0.45 * sin(rn * 22.0 + wisps * 4.5 - uTime * 0.5);
          float density = mix(0.45, 1.25, wisps * 0.65 + fineStreaks * 0.35) * (0.72 + 0.28 * bands);

          // Radial profile: sharp luminous ISCO inner plunge + smooth wispy outer taper
          float innerEdge = smoothstep(0.0, 0.075, rn);
          float outerEdge = pow(max(0.0001, 1.0 - smoothstep(0.04, 1.0, rn)), 1.65);
          float radialProfile = innerEdge * outerEdge;

          // Relativistic Doppler beaming (approaching side brighter & bluer, receding side dimmer & redder)
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float betaDot = clamp(dot(normalize(vWorldVel), viewDir), -1.0, 1.0);
          float doppler = pow(max(0.05, 1.0 + 0.36 * betaDot), 2.5);

          float temp = clamp(pow(max(0.0001, 1.0 - rn), 0.82) * 1.08 + (wisps - 0.45) * 0.28 + betaDot * 0.22 + uGaze * 0.18, 0.0, 1.25);
          vec3 col = blackbody(temp);
          float brightness = radialProfile * density * doppler * (0.85 + 0.35 * uIntensity + 0.45 * uGaze);
          float alpha = clamp(brightness * 0.92, 0.0, 1.0);
          gl_FragColor = vec4(col * brightness, alpha);
        }
      `;

      return new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
    }

    function createLensingHaloMaterial(spinSign) {
      const uniforms = {
        uTime: { value: 0 },
        uGaze: { value: 0 },
        uIntensity: { value: 0.75 },
        uSpinSign: { value: spinSign },
        uEdgeFactor: { value: 0.85 }
      };

      const vertexShader = `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `;

      const fragmentShader = `
        precision highp float;
        uniform float uTime;
        uniform float uGaze;
        uniform float uIntensity;
        uniform float uSpinSign;
        uniform float uEdgeFactor;
        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        vec3 blackbody(float t) {
          vec3 c0 = vec3(0.32, 0.04, 0.008);
          vec3 c1 = vec3(0.92, 0.30, 0.04);
          vec3 c2 = vec3(1.0, 0.78, 0.36);
          vec3 c3 = vec3(0.98, 0.97, 1.0);
          vec3 col = mix(c0, c1, smoothstep(0.0, 0.36, t));
          col = mix(col, c2, smoothstep(0.32, 0.76, t));
          col = mix(col, c3, smoothstep(0.74, 1.18, t));
          return col;
        }

        void main() {
          // Plane spans [-4.2, +4.2] event horizon shadow radii; r = 1.0 is the exact Schwarzschild shadow edge!
          vec2 p = (vUv - 0.5) * 8.4;
          float r = length(p);
          if (r > 4.15) discard;

          // Strictly preserve the pure pitch-black Event Horizon shadow interior
          float outsideShadow = smoothstep(0.985, 1.022, r);
          if (outsideShadow <= 0.001) discard;

          float ang = atan(p.y, p.x);
          // Approaching side matches the 3D equatorial accretion disk Doppler beaming
          float approach = clamp((-p.x / max(r, 0.001)) * uSpinSign, -1.0, 1.0);
          float doppler = pow(max(0.05, 1.0 + 0.32 * approach), 2.2);

          // 1. Razor-sharp relativistic Photon Sphere Ring hugging the exact shadow boundary
          float dCore = (r - 1.032) / 0.036;
          float dSoft = (r - 1.075) / 0.14;
          float photonCore = exp(-(dCore * dCore));
          float photonSoft = exp(-(dSoft * dSoft)) * 0.42;
          float photonRing = (photonCore * 1.45 + photonSoft) * (0.78 + 0.32 * doppler) * (1.0 + uGaze * 0.65);

          // 2. Gravitationally Lensed Far-Side Accretion Disk Arches (bending over top & under bottom of shadow!)
          float swirl = noise2(vec2(cos(ang * 2.0 + uTime * 0.6 * uSpinSign), sin(ang * 2.0 + uTime * 0.6 * uSpinSign)) * 2.8 + vec2(r * 4.2, uTime * 0.18));
          float swirl2 = noise2(vec2(p.x * 1.15 + uTime * 0.28 * uSpinSign, r * 5.8));
          float filaments = 0.62 + 0.38 * (swirl * 0.65 + swirl2 * 0.35);

          float topMask = smoothstep(-0.18, 0.42, p.y / max(r, 0.001));
          float botMask = smoothstep(-0.18, 0.48, -p.y / max(r, 0.001));

          // Primary upper lensed arch (broader, brighter light from far side of disk bent over the top)
          float upperRadial = smoothstep(1.01, 1.08, r) * exp(-pow(max(0.0001, (r - 1.16) / 0.56), 1.55));
          float upperArch = upperRadial * topMask * filaments * doppler * (0.34 + 0.72 * uEdgeFactor);

          // Secondary lower lensed arch (tighter, subtler underside reflection of far disk)
          float lowerRadial = smoothstep(1.00, 1.06, r) * exp(-pow(max(0.0001, (r - 1.10) / 0.34), 1.6));
          float lowerArch = lowerRadial * botMask * filaments * doppler * 0.62 * (0.28 + 0.68 * uEdgeFactor);

          // 3. Soft diffuse Einstein gravitational glow & Stage 3 gaze tidal corona
          float einsteinCorona = exp(-max(0.0, r - 1.02) * 1.55) * (0.22 + 0.28 * uGaze) * (0.65 + 0.35 * swirl);

          vec3 col =
            blackbody(1.12 + approach * 0.12 + uGaze * 0.1) * photonRing +
            blackbody(clamp(0.95 - (r - 1.04) * 0.68 + approach * 0.22, 0.08, 1.18)) * (upperArch * 0.92 + lowerArch * 0.85) +
            blackbody(0.45 + uGaze * 0.25) * einsteinCorona;

          float strength = outsideShadow * (0.82 + 0.28 * uIntensity);
          vec3 finalRgb = col * strength;
          float alpha = clamp(max(finalRgb.r, max(finalRgb.g, finalRgb.b)), 0.0, 1.0);
          gl_FragColor = vec4(finalRgb, alpha);
        }
      `;

      return new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
    }

    // Build a veridical relativistic black hole (event horizon shadow, Keplerian blackbody disk, gravitational lensing arches)
    function createBlackHoleEntity(basePos, index, isStage3) {
      const group = new THREE.Group();
      group.position.copy(basePos);

      const baseEventRadius = isStage3 ? 8.0 : 6.0;
      const spinSign = index % 2 === 0 ? 1.0 : -1.0;

      // 1. Pitch-black Event Horizon Shadow Sphere (writes opaque depth to genuinely occlude rear equatorial disk)
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(baseEventRadius * 0.99, 44, 32),
        new THREE.MeshBasicMaterial({ color: 0x000000 })
      );
      core.renderOrder = 1;
      group.add(core);

      // 2. Camera-aligned Relativistic Gravitational Lensing Billboard (Photon Ring + Upper/Lower Lensed Disk Arches)
      const lensingMat = createLensingHaloMaterial(spinSign);
      const lensingBillboard = new THREE.Mesh(
        new THREE.PlaneGeometry(baseEventRadius * 8.4, baseEventRadius * 8.4),
        lensingMat
      );
      lensingBillboard.renderOrder = 2;
      group.add(lensingBillboard);

      // 3. Tilted 3D Equatorial Relativistic Accretion Disk (front sweeps across shadow, back occluded behind shadow!)
      const diskGroup = new THREE.Group();
      diskGroup.rotation.set(0.24, index * 0.4, index === 0 ? 0.22 : -0.24);

      const innerR = baseEventRadius * 1.12;
      const outerR = baseEventRadius * 3.85;
      const diskGeo = new THREE.RingGeometry(innerR, outerR, 96, 12);
      diskGeo.rotateX(-Math.PI / 2); // Lie flat in diskGroup's equatorial XZ plane!
      const diskMat = createAccretionDiskMaterial(innerR, outerR, spinSign);
      const accretionDisk = new THREE.Mesh(diskGeo, diskMat);
      accretionDisk.renderOrder = 3;
      diskGroup.add(accretionDisk);

      // 4. Delicate fine incandescent plasma embers spiraling inward in the accretion plane
      const moteCount = 96;
      const motePos = new Float32Array(moteCount * 3);
      const moteAngles = new Float32Array(moteCount);
      const moteRadii = new Float32Array(moteCount);
      for (let i = 0; i < moteCount; i++) {
        moteAngles[i] = Math.random() * Math.PI * 2;
        moteRadii[i] = baseEventRadius * (1.25 + Math.random() * 2.55);
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
      const moteMat = new THREE.PointsMaterial({
        color: 0xffe4b8,
        size: 0.42,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const motes = new THREE.Points(moteGeo, moteMat);
      motes.renderOrder = 4;
      diskGroup.add(motes);

      group.add(diskGroup);
      stageEntitiesGroup.add(group);

      return {
        group,
        core,
        lensingBillboard,
        lensingMat,
        diskGroup,
        accretionDisk,
        diskMat,
        spinSign,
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
    function createMirrorDoor(pos, isAda) {
      const group = new THREE.Group();
      group.position.copy(pos);

      const whiteWoodMat = new THREE.MeshStandardMaterial({
        color: isAda ? 0xf5eedb : 0xf4f0e8,
        emissive: 0x26221c,
        emissiveIntensity: 0.25,
        roughness: 0.36,
        metalness: 0.04
      });
      const stoneMat = new THREE.MeshStandardMaterial({
        color: isAda ? 0x9aa4a0 : 0xbeb7aa,
        emissive: 0x1e1c18,
        emissiveIntensity: 0.2,
        roughness: 0.78
      });
      const doorPaintMat = new THREE.MeshPhysicalMaterial({
        color: isAda ? 0x125448 : 0x8f202a, // Life 1: Georgian crimson; Life 2: Victorian London racing-green/teal!
        emissive: isAda ? 0x051e1a : 0x2c070b,
        emissiveIntensity: 0.36,
        roughness: 0.26,
        metalness: 0.06,
        clearcoat: 0.5,
        clearcoatRoughness: 0.22
      });
      const panelRecessMat = new THREE.MeshStandardMaterial({
        color: isAda ? 0x0b3c33 : 0x6e161f,
        emissive: isAda ? 0x031411 : 0x1c0407,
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
      const labelSprite = createCanvasLabel(THREE, 'HALL OF MIRRORS', 'Fly through', '#ffd86b');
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

    // Build giant floating Celestial Brass Astrolabe & Golden Prism Shards exclusively for Life 2's Void!
    let realmDecorGroup = null;
    function populateAdaVoidDecor(center, scaleMult) {
      realmDecorGroup = new THREE.Group();
      realmDecorGroup.position.copy(center);

      const brassBandMat = new THREE.MeshStandardMaterial({
        color: 0xe6be5c,
        emissive: 0x6b4b0e,
        emissiveIntensity: 0.5,
        metalness: 0.85,
        roughness: 0.25,
        transparent: true,
        opacity: 0.42
      });
      const tealArcMat = new THREE.MeshBasicMaterial({
        color: 0x2ef0c8,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const rBase = 175 * scaleMult;
      const astrolabe1 = new THREE.Mesh(new THREE.TorusGeometry(rBase, 1.35 * scaleMult, 10, 72), brassBandMat);
      astrolabe1.rotation.set(0.35, 0.2, 0.12);
      const astrolabe2 = new THREE.Mesh(new THREE.TorusGeometry(rBase * 0.86, 0.9 * scaleMult, 10, 64), tealArcMat);
      astrolabe2.rotation.set(-0.55, 0.85, 0.4);
      const astrolabe3 = new THREE.Mesh(new THREE.TorusGeometry(rBase * 1.12, 1.1 * scaleMult, 10, 72), brassBandMat);
      astrolabe3.rotation.set(1.15, -0.4, 0.65);
      realmDecorGroup.add(astrolabe1, astrolabe2, astrolabe3);

      // Slowly drifting crystalline golden prism diamonds suspended around the teal observatory abyss
      const prismGeo = new THREE.OctahedronGeometry(2.6 * scaleMult, 0);
      const prismMat = new THREE.MeshPhysicalMaterial({
        color: 0xffdf82,
        emissive: 0x42b89b,
        emissiveIntensity: 0.45,
        metalness: 0.72,
        roughness: 0.16,
        transparent: true,
        opacity: 0.65
      });
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        const elev = ((i % 7) - 3) * 26 * scaleMult;
        const rad = (118 + (i % 4) * 24) * scaleMult;
        const prism = new THREE.Mesh(prismGeo, prismMat);
        prism.position.set(Math.cos(ang) * rad, elev, Math.sin(ang) * rad);
        prism.scale.set(0.7, 1.9, 0.7);
        prism.rotation.set(i * 0.4, i * 0.9, i * 0.2);
        realmDecorGroup.add(prism);
      }

      stageEntitiesGroup.add(realmDecorGroup);
    }

    function loadStage(life, stage, collectedIdsSet) {
      clearStageEntities();
      realmDecorGroup = null;
      currentStageNum = stage.id;
      const isAda = life.id === 'ada';
      currentIsAda = isAda;

      // Transform the entire divine void between Life 1 (Mozart Violet Kaleidoscope) & Life 2 (Ada Emerald-Brass Astrolabe)!
      skyUniforms.uRealm.value = isAda ? 1.0 : 0.0;
      skyUniforms.uSeg.value = stage.id === 1 ? 12.0 : stage.id === 2 ? 16.0 : 24.0;
      skyUniforms.uHueShift.value = stage.id === 2 ? 0.12 : stage.id === 3 ? 0.06 : 0.0;
      skyUniforms.uBloom.value = stage.id === 3 ? 0.55 : 0.0;

      // Adapt ambient void lighting, boundary geometry, and floating dust color per realm!
      if (isAda) {
        hemiLight.color.setHex(0xb8fff0);
        hemiLight.groundColor.setHex(0x103846);
        dirLight.color.setHex(0xffe8b8);
        boundaryMat.color.setHex(0xe8bd58);
        boundaryMat.wireframe = false;
        sporeMat.color.setHex(0xb8ffe8);
      } else {
        hemiLight.color.setHex(0xd9e8ff);
        hemiLight.groundColor.setHex(0x3b2466);
        dirLight.color.setHex(0xfff1dc);
        boundaryMat.color.setHex(0xb69eff);
        boundaryMat.wireframe = true;
        sporeMat.color.setHex(0xffffff);
      }

      if (stage.id === 3) {
        // Stage 3: Enlightenment — curving active-steering corridor past 2 gaze-growing black holes to an offset Golden Ring
        currentSoftRadius = 460;
        currentHardRadius = 520;
        currentCenter.set(0, 0, -200);
        boundaryGroup.position.copy(currentCenter);
        boundaryGroup.scale.setScalar(2.2);
        if (isAda) populateAdaVoidDecor(currentCenter, 2.0);

        const ringPos = isAda ? new THREE.Vector3(-48, 22, -405) : new THREE.Vector3(46, 16, -395);
        enlightenmentRing = createEnlightenmentRing(ringPos);

        // Two black holes flanking the curving corridor — calm when looking ahead from spawn,
        // growing dramatically whenever you turn your gaze onto them!
        if (isAda) {
          blackHoles.push(createBlackHoleEntity(new THREE.Vector3(62, 8, -125), 0, true));
          blackHoles.push(createBlackHoleEntity(new THREE.Vector3(-66, 18, -250), 1, true));
        } else {
          blackHoles.push(createBlackHoleEntity(new THREE.Vector3(-60, 6, -120), 0, true));
          blackHoles.push(createBlackHoleEntity(new THREE.Vector3(66, 14, -245), 1, true));
        }

        // 4 curving speed hoops guiding an active S-bend flight line around the singularities
        const hoopCoords = isAda
          ? [
              [0, 4, -55],
              [-18, 10, -155],
              [-12, 16, -255],
              [-34, 20, -335]
            ]
          : [
              [0, 2, -52],
              [18, 6, -150],
              [8, 12, -248],
              [32, 15, -330]
            ];
        hoopCoords.forEach((c, idx) => {
          const nextPt =
            idx + 1 < hoopCoords.length
              ? new THREE.Vector3(hoopCoords[idx + 1][0], hoopCoords[idx + 1][1], hoopCoords[idx + 1][2])
              : ringPos;
          hoops.push(createHoopEntity(new THREE.Vector3(c[0], c[1], c[2]), nextPt, idx, isAda));
        });
        return;
      }

      // Stages 1 & 2: 9 glowing mushrooms + 7 speed hoops + 2 black holes + Front House Door
      currentSoftRadius = 175;
      currentHardRadius = 225;
      currentCenter.set(0, 0, -25);
      boundaryGroup.position.copy(currentCenter);
      boundaryGroup.scale.setScalar(1.0);
      if (isAda) populateAdaVoidDecor(currentCenter, 1.0);

      // Distinct 3D spatial architecture:
      // Life I (Mozart): wide soaring constellation; Life II (Ada): tall rising helical observatory tower!
      const stageOffset = (stage.id === 2 ? 0.58 : 0.0) + (isAda ? 0.28 : 0.0);
      const mushPositions = isAda
        ? [
            new THREE.Vector3(34, -30, -44),
            new THREE.Vector3(-44, -20, -64),
            new THREE.Vector3(56, -8, -96),
            new THREE.Vector3(-68, 4, -30),
            new THREE.Vector3(78, 16, -24),
            new THREE.Vector3(-54, 26, -118),
            new THREE.Vector3(48, 36, -132),
            new THREE.Vector3(-12, 46, -148),
            new THREE.Vector3(24, 18, 56)
          ]
        : [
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
        if (stageOffset > 0) {
          const dx = p.x - currentCenter.x;
          const dz = p.z - currentCenter.z;
          p.x = currentCenter.x + dx * Math.cos(stageOffset) - dz * Math.sin(stageOffset);
          p.z = currentCenter.z + dx * Math.sin(stageOffset) + dz * Math.cos(stageOffset);
        }
        if (stage.id === 2) {
          p.y *= 1.18;
        }
        const m = createMushroomEntity(imp, p, idx, isAda);
        if (collectedIdsSet && collectedIdsSet.has(imp.id)) {
          m.collected = true;
        }
        // Mushrooms stay hidden until 5 floating bubbles are popped to summon them!
        m.revealed = false;
        m.group.visible = false;
        mushrooms.push(m);
      });

      // 2 Black Holes positioned with room to maneuver around them
      const bhPositions =
        stage.id === 1
          ? isAda
            ? [new THREE.Vector3(70, 12, -74), new THREE.Vector3(-74, -14, -86)]
            : [new THREE.Vector3(-68, 8, -76), new THREE.Vector3(74, -14, -84)]
          : [new THREE.Vector3(66, 16, -68), new THREE.Vector3(-72, -18, -104)];
      bhPositions.forEach((p, idx) => {
        blackHoles.push(createBlackHoleEntity(p, idx, false));
      });

      // 7 Speed Hoops creating fun scenic flight lines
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
        hoops.push(createHoopEntity(p, target, idx, isAda));
      });

      // Front House Door to the Hall of Mirrors standing on the horizon of the realm
      const doorPos = stage.id === 1 ? new THREE.Vector3(0, 4, -108) : new THREE.Vector3(0, 10, -114);
      mirrorDoor = createMirrorDoor(doorPos, isAda);
      updateDoorProgress(collectedIdsSet ? collectedIdsSet.size : 0, stage.minToAnswer || 7);

      // Spawn the first wave of 5 iridescent bubbles whenever uncollected clues remain
      if (mushrooms.some((m) => !m.collected)) {
        spawnBubbleWave(new THREE.Vector3(0, 0, 26));
      }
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
      if (collected) {
        m.revealed = false;
        m.group.visible = false;
        if (activeMushroom === m) {
          activeMushroom = mushrooms.find((x) => !x.collected && x.revealed) || null;
        }
      } else {
        // Black hole memory loss: this mushroom grows back directly in the void!
        clearBubbles();
        if (!isSafeWorldSpot(m.basePos, 44, 28, new THREE.Vector3(0, 0, 26), 28, null, 0)) {
          const safe = pickMushroomSpawnPos(new THREE.Vector3(0, 0, 26), new THREE.Vector3(0, 0, -1), m.basePos);
          m.basePos.copy(safe);
          m.pos.copy(safe);
          m.group.position.copy(safe);
        }
        m.revealed = true;
        m.group.visible = true;
        m.spawnGrace = 0;
        m.regrowTimer = 0.01;
        m.group.scale.setScalar(0.05);
        activeMushroom = m;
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
        m.cheatSprite.visible = Boolean(show) && !m.collected && m.revealed;
      }
    }

    const tmpVec = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const tmpDiskUp = new THREE.Vector3();
    const tmpToCam = new THREE.Vector3();
    const tmpScrUp = new THREE.Vector3();
    const tmpScrRight = new THREE.Vector3();
    const tmpBasisMat = new THREE.Matrix4();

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
      if (realmDecorGroup) {
        realmDecorGroup.rotation.y = -elapsed * 0.028;
        realmDecorGroup.rotation.z = Math.sin(elapsed * 0.02) * 0.08;
      }

      // Update Pop & Bloom Particle Bursts
      for (let i = popBursts.length - 1; i >= 0; i--) {
        const burst = popBursts[i];
        burst.age += dt;
        const p = Math.min(1, burst.age / burst.duration);
        if (camera) {
          burst.ring.quaternion.copy(camera.quaternion);
        }
        const ringScale = 1.0 + p * (burst.isMushroomBloom ? 3.8 : 2.5);
        burst.ring.scale.setScalar(ringScale);
        burst.ringMat.opacity = (1.0 - p) * (1.0 - p) * (burst.isMushroomBloom ? 0.85 : 0.7);
        for (const d of burst.droplets) {
          d.mesh.position.addScaledVector(d.vel, dt * (1.0 - p * 0.55));
          d.mat.opacity = Math.max(0, (1.0 - p) * 0.92);
          d.mesh.scale.setScalar(Math.max(0.05, 1.0 - p * 0.75));
        }
        if (burst.age >= burst.duration) {
          stageEntitiesGroup.remove(burst.group);
          popBursts.splice(i, 1);
        }
      }

      // Update Floating Iridescent Bubbles (pop all 5 -> a glowing clue mushroom appears!)
      let bubblePopped = null;
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (b.popped) continue;

        const t = elapsed * 0.44 + b.phase;
        b.pos.set(
          b.basePos.x + Math.sin(t * 0.85) * b.driftRadius,
          b.basePos.y + Math.cos(t * 1.08) * (b.driftRadius * 0.78),
          b.basePos.z + Math.sin(t * 0.68 + 1.4) * b.driftRadius
        );
        b.group.position.copy(b.pos);

        if (b.appearTimer < 1.0) {
          b.appearTimer = Math.min(1.0, b.appearTimer + dt * 1.4);
          const ease = 1 - Math.pow(1 - b.appearTimer, 3);
          b.group.scale.setScalar(0.05 + ease * 0.95);
        } else {
          const pulse = 1.0 + Math.sin(elapsed * 1.6 + b.phase) * 0.045;
          b.group.scale.setScalar(pulse);
        }

        b.mat.uniforms.uTime.value = elapsed;
        b.mat.uniforms.uIntensity.value = effectsIntensity;
        b.mote.position.set(
          Math.cos(elapsed * 1.4 + b.phase) * 1.15,
          Math.sin(elapsed * 1.9 + b.phase) * 0.85,
          Math.sin(elapsed * 1.2 - b.phase) * 1.15
        );

        if (birdPos && !bubblePopped && b.pos.distanceTo(birdPos) < b.pickupRadius) {
          b.popped = true;
          b.group.visible = false;
          spawnPopBurst(b.pos, false, currentIsAda);
          const poppedCount = bubbles.filter((x) => x.popped).length;
          const totalBubbles = bubbles.length;
          if (poppedCount >= totalBubbles) {
            clearBubbles();
            const mushroomAppeared = revealNextMushroom(birdPos, cameraForward);
            bubblePopped = { poppedCount, totalBubbles, allPopped: true, mushroomAppeared };
          } else {
            bubblePopped = { poppedCount, totalBubbles, allPopped: false, mushroomAppeared: null };
          }
          break;
        }
      }

      // Update Revealed Mushrooms
      let collectedMushroomHit = null;
      for (const m of mushrooms) {
        if (m.collected || !m.revealed) continue;

        m.cheatSprite.visible = showCheatLabels;
        if (m.spawnGrace > 0) m.spawnGrace = Math.max(0, m.spawnGrace - dt);

        // Gentle drifting float
        const t = elapsed * 0.38 + m.phase;
        m.pos.set(
          m.basePos.x + Math.sin(t * 0.9) * m.driftRadius,
          m.basePos.y + Math.cos(t * 1.15) * (m.driftRadius * 0.8),
          m.basePos.z + Math.sin(t * 0.7 + 1.2) * m.driftRadius
        );
        m.group.position.copy(m.pos);
        m.group.rotation.y = elapsed * 0.24 + m.phase;
        m.group.rotation.z = Math.sin(t) * 0.07;

        // Smooth bloom / regrowth animation
        if (m.regrowTimer < 1.0) {
          m.regrowTimer = Math.min(1.0, m.regrowTimer + dt * 0.85);
          const ease = 1 - Math.pow(1 - m.regrowTimer, 3);
          m.group.scale.setScalar(0.05 + ease * 0.95);
        } else {
          const breathe = 1.0 + Math.sin(elapsed * 1.4 + m.phase) * 0.035;
          m.group.scale.setScalar(breathe);
        }

        if (birdPos && !collectedMushroomHit && m.spawnGrace <= 0 && m.pos.distanceTo(birdPos) < m.pickupRadius) {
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
      let nearestBhDist = Infinity;
      let nearestBhPan = 0;
      const isAdaNow = skyUniforms.uRealm.value > 0.5;

      for (const bh of blackHoles) {
        bh.group.visible = !blackHolesDisabled;
        if (blackHolesDisabled) continue;

        // Distinct orbital drift: wider stately orbital sweep in Ada's realm, compact calm drift in Stage 3
        const driftAmp = currentStageNum === 3 ? 5.0 : isAdaNow ? 18.5 : 11.0;
        const driftFreq = isAdaNow && currentStageNum < 3 ? 0.17 : 0.24;
        bh.pos.set(
          bh.basePos.x + Math.sin(elapsed * driftFreq + bh.phase) * driftAmp,
          bh.basePos.y + Math.cos(elapsed * (driftFreq * 0.85) + bh.phase) * (driftAmp * 0.62),
          bh.basePos.z + Math.cos(elapsed * (driftFreq * 0.92) + bh.phase) * (driftAmp * 0.55)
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

        // Align the relativistic gravitational lensing billboard cleanly to BOTH camera & 3D disk tilt!
        tmpToCam.subVectors(camera.position, bh.pos).normalize();
        tmpDiskUp.set(0, 1, 0).applyQuaternion(bh.diskGroup.quaternion).normalize();
        const upDot = tmpDiskUp.dot(tmpToCam);
        const edgeFactor = Math.sqrt(Math.max(0.0, 1.0 - upDot * upDot));
        tmpScrUp.copy(tmpDiskUp).addScaledVector(tmpToCam, -upDot);
        if (tmpScrUp.lengthSq() < 0.0001) {
          tmpScrUp.set(0, 1, 0).addScaledVector(tmpToCam, -tmpToCam.y);
          if (tmpScrUp.lengthSq() < 0.0001) tmpScrUp.set(1, 0, 0);
        }
        tmpScrUp.normalize();
        tmpScrRight.crossVectors(tmpScrUp, tmpToCam).normalize();
        tmpBasisMat.makeBasis(tmpScrRight, tmpScrUp, tmpToCam);
        bh.lensingBillboard.quaternion.setFromRotationMatrix(tmpBasisMat);

        bh.diskMat.uniforms.uTime.value = elapsed;
        bh.diskMat.uniforms.uGaze.value = bh.gazeIntensity;
        bh.diskMat.uniforms.uIntensity.value = effectsIntensity;

        bh.lensingMat.uniforms.uTime.value = elapsed;
        bh.lensingMat.uniforms.uGaze.value = bh.gazeIntensity;
        bh.lensingMat.uniforms.uIntensity.value = effectsIntensity;
        bh.lensingMat.uniforms.uEdgeFactor.value = edgeFactor;

        // Update fine inward-spiraling incandescent plasma embers
        const pArr = bh.motePos;
        for (let i = 0; i < bh.moteAngles.length; i++) {
          const rNorm = Math.max(0.2, (bh.moteRadii[i] - bh.baseEventRadius) / (bh.baseEventRadius * 2.8));
          bh.moteAngles[i] -= dt * bh.spinSign * (0.95 / Math.pow(rNorm + 0.25, 1.1)) * (1.0 + bh.gazeIntensity * 0.9);
          bh.moteRadii[i] -= dt * (3.2 + bh.gazeIntensity * 3.0);
          if (bh.moteRadii[i] < bh.baseEventRadius * 1.14) {
            bh.moteRadii[i] = bh.baseEventRadius * (2.6 + Math.random() * 1.25);
          }
          const r = bh.moteRadii[i];
          const a = bh.moteAngles[i];
          pArr[i * 3] = Math.cos(a) * r;
          pArr[i * 3 + 1] = Math.sin(a * 2.0) * 0.42;
          pArr[i * 3 + 2] = Math.sin(a) * r;
        }
        bh.moteGeo.attributes.position.needsUpdate = true;

        // Compute gravitational pull on the bird
        if (birdPos) {
          tmpVec.subVectors(bh.pos, birdPos);
          const dist = tmpVec.length();
          if (dist < nearestBhDist && camera) {
            nearestBhDist = dist;
            tmpDir.copy(tmpVec).divideScalar(Math.max(1, dist));
            tmpScrRight.crossVectors(cameraForward, camera.up).normalize();
            nearestBhPan = Math.max(-1, Math.min(1, tmpDir.dot(tmpScrRight)));
          }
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
        bubblePopped,
        collectedMushroomHit,
        hoopTriggered,
        pullVector,
        maxPullNorm,
        swallowedBy,
        maxGazeIntensity,
        nearestBhDist,
        nearestBhPan,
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
      for (const b of bubbles) {
        if (!b.popped) {
          list.push({ type: 'bubble', pos: b.pos.clone(), index: b.index });
        }
      }
      for (const m of mushrooms) {
        if (!m.collected && m.revealed) {
          list.push({ type: 'mushroom', pos: m.pos.clone(), id: m.id });
        }
      }
      return list;
    }

    function getFirstUnpoppedBubble() {
      return bubbles.find((b) => !b.popped) || null;
    }

    function getFirstUncollectedMushroom() {
      return mushrooms.find((m) => !m.collected && m.revealed) || null;
    }

    function getBubbleProgress() {
      const remainingMushrooms = mushrooms.filter((m) => !m.collected).length;
      const total = bubbles.length > 0 ? bubbles.length : BUBBLES_PER_MUSHROOM;
      const popped = bubbles.length > 0 ? bubbles.filter((b) => b.popped).length : 0;
      const hasActiveMushroom = Boolean(activeMushroom && !activeMushroom.collected && activeMushroom.revealed);
      return {
        popped,
        total,
        unpopped: bubbles.filter((b) => !b.popped).length,
        hasActiveMushroom,
        remainingMushrooms
      };
    }

    return {
      loadStage,
      update,
      setMushroomCollected,
      ensureNextWave,
      clearBubbles,
      updateDoorProgress,
      setDoorCooldown,
      resetBlackHoleGrowth,
      setShowCheatLabels,
      setBloom: (v) => {
        skyUniforms.uBloom.value = v;
      },
      getBoundaryInfo,
      getWaypoints,
      getFirstUnpoppedBubble,
      getFirstUncollectedMushroom,
      getBubbleProgress,
      getBubbles: () => bubbles,
      getActiveMushroom: () => activeMushroom,
      getMushrooms: () => mushrooms,
      getBlackHoles: () => blackHoles,
      getMirrorDoor: () => mirrorDoor,
      getEnlightenmentRing: () => enlightenmentRing,
      getSkyRealm: () => skyUniforms.uRealm.value
    };
  }

  window.MirrorsWorld = { createWorld, createKaleidoscopeSkyMaterial };
})();
