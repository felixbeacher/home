(function (G) {
  const { mulberry32, clamp, smoothstep } = G;

  class BubbleManager {
  constructor(scene, auraTex) {
    this.scene = scene;
    this.auraTex = auraTex;
    this.bubbles = [];

    this.targetType = 0;
    this.sharedUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.56, 0.34, -0.75).normalize() },
      uFogColor: { value: new THREE.Color(0xe9b48a) },
      uFogDensity: { value: 0.00112 },
      uPlayerTier: { value: 0 },
      uTargetType: { value: 0 }
    };

    // Shared reusable geometries
    this.sphereGeo = new THREE.SphereGeometry(1, 24, 18);
    this.mediumRingGeo = new THREE.TorusGeometry(1.24, 0.045, 6, 36);
    this.crystalShellGeo = new THREE.IcosahedronGeometry(1.08, 1);
    this.crystalWireGeo = new THREE.EdgesGeometry(this.crystalShellGeo);
    this.crystalShardGeo = new THREE.OctahedronGeometry(0.18, 0);

    this.mediumHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfff0c2,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.crystalArmourMat = new THREE.MeshPhysicalMaterial({
      color: 0xdaf6ff,
      emissive: 0x2c6f8a,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.18,
      transparent: true,
      opacity: 0.34,
      flatShading: true,
      side: THREE.DoubleSide
    });

    this.crystalEdgeMat = new THREE.LineBasicMaterial({
      color: 0xfff2c6,
      transparent: true,
      opacity: 0.84
    });

    this.crystalOrbitShardMat = new THREE.MeshStandardMaterial({
      color: 0xfff4cf,
      emissive: 0x78e8f2,
      emissiveIntensity: 0.72,
      roughness: 0.15,
      metalness: 0.3,
      flatShading: true
    });

    this.paletteMats = { pastel: [], medium: [], crystal: [], bonus: [] };
    this.paletteGlowMats = { pastel: [], medium: [], crystal: [], bonus: [] };
    this.paletteHex = { pastel: [], medium: [], crystal: [], bonus: [] };
  }

  _createBubbleMaterial(tintHex, bubbleTier, seed) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uTime: this.sharedUniforms.uTime,
        uSunDir: this.sharedUniforms.uSunDir,
        uFogColor: this.sharedUniforms.uFogColor,
        uFogDensity: this.sharedUniforms.uFogDensity,
        uPlayerTier: this.sharedUniforms.uPlayerTier,
        uTargetType: this.sharedUniforms.uTargetType,
        uTint: { value: new THREE.Color(tintHex) },
        uBubbleTier: { value: bubbleTier },
        uSeed: { value: seed }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uSeed;
        uniform float uBubbleTier;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying float vFogDepth;

        void main() {
          vLocalPos = position;
          float wobbleAmp = uBubbleTier > 1.5 ? 0.018 : 0.055;
          float w = sin(position.x * 2.6 + uTime * 2.3 + uSeed)
                  * cos(position.y * 2.4 - uTime * 1.9 + uSeed * 0.7)
                  * wobbleAmp;
          vec3 displaced = position + normal * w;
          vec4 wp = modelMatrix * vec4(displaced, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vec4 mv = viewMatrix * wp;
          vFogDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uPlayerTier;
        uniform float uTargetType;
        uniform vec3 uTint;
        uniform float uBubbleTier;
        uniform float uSeed;

        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying float vFogDepth;

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fresnel = pow(max(0.0, 1.0 - ndotv), 2.35);

          float swirl = sin(vLocalPos.x * 3.1 + uTime * 0.9 + uSeed) * 0.55
                      + cos(vLocalPos.y * 3.5 - uTime * 0.7) * 0.55;
          float iridPhase = fresnel * 6.4 + swirl * 1.7 + uTime * 0.55 + uSeed;
          vec3 rainbow = 0.54 + 0.46 * cos(iridPhase + vec3(0.0, 2.094, 4.188));

          float isTarget = 1.0 - step(0.4, abs(uBubbleTier - uTargetType));
          float pulse = 0.84 + 0.16 * sin(uTime * 3.8 + uSeed * 4.0);

          // Target spheres shine vibrantly; non-target spheres recede into soft misty background bubbles
          vec3 baseColor = mix(uTint, rainbow, 0.24 + fresnel * 0.34);
          float luma = dot(baseColor, vec3(0.299, 0.587, 0.114));
          vec3 dimColor = mix(vec3(luma), baseColor, 0.32) * 0.62;
          vec3 activeColor = mix(dimColor, baseColor * (1.08 + 0.18 * pulse), isTarget);

          vec3 R = reflect(-V, N);
          float specSun = pow(max(dot(R, L), 0.0), 38.0);
          float specSky = pow(max(dot(R, normalize(vec3(-0.3, 0.9, 0.25))), 0.0), 10.0);

          vec3 col = activeColor * (0.86 + fresnel * 0.78);
          col += vec3(1.0, 0.98, 0.92) * specSun * mix(0.45, 1.65, isTarget);
          col += vec3(0.78, 0.94, 1.0) * specSky * mix(0.18, 0.44, isTarget);
          col += mix(uTint, vec3(1.0, 0.98, 0.9), 0.35) * fresnel * mix(0.28, 1.25 * pulse, isTarget);

          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor * mix(0.75, 0.36, isTarget), 0.0, 0.85));

          float centerAlpha = uBubbleTier > 1.5 ? 0.66 : (uBubbleTier > 0.5 ? 0.54 : 0.50);
          float alpha = clamp(centerAlpha + fresnel * 0.58 + specSun * 0.55, 0.0, 0.98);
          alpha *= mix(0.32, 1.0, isTarget);
          alpha *= (1.0 - fogFactor * mix(0.6, 0.32, isTarget));

          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  setPlayerTier(tierIdx) {
    this.sharedUniforms.uPlayerTier.value = tierIdx;
  }

  clearBubbles() {
    for (let i = 0; i < this.bubbles.length; i++) {
      this.scene.remove(this.bubbles[i].group);
    }
    this.bubbles.length = 0;
  }

  resetForLevel(levelCfg, world) {
    this.clearBubbles();

    // Dispose old palette materials cleanly
    Object.values(this.paletteMats).forEach((arr) => arr.forEach((m) => m.dispose()));
    Object.values(this.paletteGlowMats).forEach((arr) => arr.forEach((m) => m.dispose()));

    this.targetType = levelCfg.objective ? levelCfg.objective.targetType : 0;
    this.sharedUniforms.uTargetType.value = this.targetType;
    this.sharedUniforms.uSunDir.value.copy(levelCfg.sunDir);
    this.sharedUniforms.uFogColor.value.setHex(levelCfg.fogColor);
    this.sharedUniforms.uFogDensity.value = levelCfg.fogDensity;

    // Emphasize rings/armour only when their sphere type is the active scoring target
    this.mediumHaloMat.opacity = this.targetType === 1 ? 0.88 : 0.2;
    this.crystalEdgeMat.opacity = this.targetType === 2 ? 0.94 : 0.25;
    this.crystalArmourMat.opacity = this.targetType === 2 ? 0.42 : 0.14;
    this.crystalOrbitShardMat.emissiveIntensity = this.targetType === 2 ? 1.0 : 0.2;

    const pal = levelCfg.bubblePalettes;
    this.paletteHex = pal;
    const makeGlow = (hex, opacity) =>
      new THREE.SpriteMaterial({
        map: this.auraTex,
        color: hex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

    this.paletteMats = {
      pastel: pal.pastel.map((hex, i) => this._createBubbleMaterial(hex, 0, i * 1.7 + 0.4)),
      medium: pal.medium.map((hex, i) => this._createBubbleMaterial(hex, 1, i * 2.1 + 1.2)),
      crystal: pal.crystal.map((hex, i) => this._createBubbleMaterial(hex, 2, i * 2.7 + 0.9)),
      bonus: pal.bonus.map((hex, i) => this._createBubbleMaterial(hex, 0, i * 1.3 + 4.0))
    };
    this.paletteGlowMats = {
      pastel: pal.pastel.map((hex) => makeGlow(hex, this.targetType === 0 ? 0.8 : 0.1)),
      medium: pal.medium.map((hex) => makeGlow(hex, this.targetType === 1 ? 0.84 : 0.12)),
      crystal: pal.crystal.map((hex) => makeGlow(hex, this.targetType === 2 ? 0.92 : 0.14)),
      bonus: pal.bonus.map((hex) => makeGlow(hex, this.targetType === 0 ? 0.72 : 0.12))
    };

    const rand = mulberry32(levelCfg.seed + 5150);

    // 1. Graceful pastel ribbons threading through arches & portals
    world.ancientArches.forEach((arch, idx) => {
      if (idx % 2 === 0) {
        this.spawnRibbon(world, arch.center, arch.normal, 7, 10.5, 6, true);
      }
    });

    // 2. Scenic orbital ring along the opening flight path (matching this realm's target sphere type!)
    if (this.targetType === 0) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = 74 + Math.sin(a * 2) * 12;
        const px = Math.cos(a) * r;
        const py = 46 + Math.sin(a * 3) * 11;
        const pz = Math.sin(a) * r;
        if (world.isClearOfIslands(px, py, pz, 6)) {
          this.spawnBubble(0, px, py, pz, { instant: true });
        }
      }
    } else if (this.targetType === 1) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = 82 + Math.sin(a * 2) * 14;
        const px = Math.cos(a) * r;
        const py = 48 + Math.sin(a * 3) * 12;
        const pz = Math.sin(a) * r;
        if (world.isClearOfIslands(px, py, pz, 10)) {
          this.spawnBubble(1, px, py, pz, { instant: true });
        }
      }
    }

    // 3. Additional scattered tiny pastel spheres across the realm
    for (let i = 0; i < 44; i++) {
      const a = rand() * Math.PI * 2;
      const d = 55 + rand() * 340;
      const px = Math.cos(a) * d;
      const py = 12 + rand() * 135;
      const pz = Math.sin(a) * d;
      if (world.isClearOfIslands(px, py, pz, 7)) {
        this.spawnBubble(0, px, py, pz, { instant: true });
      }
    }

    // 4. Shimmering Medium Spheres near island crowns & aerial lanes
    for (let i = 0; i < 36; i++) {
      let px, py, pz;
      if (i < world.islandSpecs.length) {
        const isl = world.islandSpecs[i];
        px = isl.x + (rand() - 0.5) * isl.r * 0.9;
        py = isl.y + 22 + rand() * 24;
        pz = isl.z + (rand() - 0.5) * isl.r * 0.9;
      } else {
        const a = rand() * Math.PI * 2;
        const d = 75 + rand() * 320;
        px = Math.cos(a) * d;
        py = 38 + rand() * 130;
        pz = Math.sin(a) * d;
      }
      if (world.isClearOfIslands(px, py, pz, 11)) {
        this.spawnBubble(1, px, py, pz, { instant: true });
      }
    }

    // 5. Giant Armoured Crystal Spheres majestically suspended in open sky vistas
    const crystalSpots = [
      [0, 92, -62],
      [105, 86, 38],
      [-108, 94, -36],
      [42, 74, 148],
      [-58, 108, -172],
      [198, 106, -124],
      [-214, 114, 118],
      [184, 96, 174],
      [-174, 98, -168],
      [278, 126, 22],
      [-278, 124, -18],
      [16, 148, 225],
      [-24, 152, -255],
      [136, 142, -52],
      [-138, 138, 64]
    ];
    crystalSpots.forEach(([x, y, z]) => {
      if (world.isClearOfIslands(x, y, z, 18)) {
        this.spawnBubble(2, x, y, z, { instant: true });
      }
    });
  }

  spawnBubble(type, x, y, z, options = {}) {
    const isBonus = Boolean(options.isBonus);
    const radius =
      options.radius ||
      (type === 0 ? 3.0 + Math.random() * 1.15 : type === 1 ? 6.0 + Math.random() * 1.6 : 12.2 + Math.random() * 2.6);

    const group = new THREE.Group();
    group.position.set(x, y, z);

    const key = isBonus ? 'bonus' : type === 0 ? 'pastel' : type === 1 ? 'medium' : 'crystal';
    const mats = this.paletteMats[key];
    const glowMats = this.paletteGlowMats[key];
    const hexs = this.paletteHex[key];
    const idx = Math.floor(Math.random() * mats.length);
    const mat = mats[idx];
    const colorHex = hexs[idx];

    const sphere = new THREE.Mesh(this.sphereGeo, mat);
    group.add(sphere);

    // Luminous beacon halo shines brightly on this realm's scoring target spheres
    const isTarget = type === this.targetType;
    const beacon = new THREE.Sprite(glowMats[idx]);
    const beaconScale = isTarget ? (type === 2 ? 3.7 : type === 1 ? 3.3 : 3.1) : 1.75;
    beacon.scale.set(beaconScale, beaconScale, 1);
    group.add(beacon);

    let ring = null;
    let armourGroup = null;

    if (type === 1) {
      ring = new THREE.Mesh(this.mediumRingGeo, this.mediumHaloMat);
      ring.rotation.set(Math.random() * 2, Math.random() * 2, 0);
      group.add(ring);
    } else if (type === 2) {
      armourGroup = new THREE.Group();
      const shell = new THREE.Mesh(this.crystalShellGeo, this.crystalArmourMat);
      const wire = new THREE.LineSegments(this.crystalWireGeo, this.crystalEdgeMat);
      armourGroup.add(shell, wire);

      for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        const shard = new THREE.Mesh(this.crystalShardGeo, this.crystalOrbitShardMat);
        shard.position.set(Math.cos(a) * 1.38, Math.sin(a * 2) * 0.35, Math.sin(a) * 1.38);
        shard.scale.set(0.8, 1.9, 0.8);
        shard.rotation.set(a, s, 0.5);
        armourGroup.add(shard);
      }
      group.add(armourGroup);
    }

    const initialScale = options.instant ? radius : 0.01;
    group.scale.setScalar(initialScale);
    this.scene.add(group);

    const b = {
      type,
      isBonus,
      group,
      ring,
      armourGroup,
      radius,
      basePos: new THREE.Vector3(x, y, z),
      vel: options.vel ? options.vel.clone() : new THREE.Vector3(),
      color: new THREE.Color(colorHex),
      bobPhase: Math.random() * Math.PI * 2,
      bobSpeed: 0.75 + Math.random() * 0.65,
      bobAmp: type === 2 ? 1.4 : type === 1 ? 1.8 : 1.3,
      spawnScale: options.instant ? 1 : 0.01,
      life: isBonus ? 28 : Infinity,
      bumpCooldown: 0,
      recoil: 0,
      alive: true
    };
    this.bubbles.push(b);
    return b;
  }

  spawnRibbon(world, center, dir, count, spacing, arcLift, instant = true) {
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1) - 0.5;
      const px = center.x + dir.x * t * spacing * count + side.x * Math.sin(t * Math.PI) * 14;
      const py = center.y + Math.cos(t * Math.PI) * arcLift;
      const pz = center.z + dir.z * t * spacing * count + side.z * Math.sin(t * Math.PI) * 14;
      if (world.isClearOfIslands(px, py, pz, 6)) {
        this.spawnBubble(0, px, py, pz, { instant });
      }
    }
  }

  replenish(world, birdPos) {
    let tinyCount = 0;
    let medCount = 0;
    let crysCount = 0;
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      if (!b.alive) continue;
      if (b.type === 0 && !b.isBonus) tinyCount++;
      else if (b.type === 1) medCount++;
      else if (b.type === 2) crysCount++;
    }

    if (tinyCount < 76) {
      const a = Math.random() * Math.PI * 2;
      const d = 140 + Math.random() * 240;
      const center = new THREE.Vector3(Math.cos(a) * d, 24 + Math.random() * 115, Math.sin(a) * d);
      if (center.distanceTo(birdPos) > 135) {
        const dir = new THREE.Vector3(Math.cos(a + 1.4), 0, Math.sin(a + 1.4)).normalize();
        this.spawnRibbon(world, center, dir, 6, 10.5, 6, false);
      }
    }

    if (medCount < (this.targetType === 1 ? 42 : 24)) {
      const a = Math.random() * Math.PI * 2;
      const d = 110 + Math.random() * 270;
      const px = Math.cos(a) * d;
      const py = 32 + Math.random() * 130;
      const pz = Math.sin(a) * d;
      if (Math.hypot(px - birdPos.x, pz - birdPos.z) > 130 && world.isClearOfIslands(px, py, pz, 12)) {
        this.spawnBubble(1, px, py, pz, { instant: false });
      }
    }

    if (crysCount < (this.targetType === 2 ? 18 : 10)) {
      const a = Math.random() * Math.PI * 2;
      const d = 120 + Math.random() * 260;
      const px = Math.cos(a) * d;
      const py = 65 + Math.random() * 100;
      const pz = Math.sin(a) * d;
      if (Math.hypot(px - birdPos.x, pz - birdPos.z) > 155 && world.isClearOfIslands(px, py, pz, 20)) {
        this.spawnBubble(2, px, py, pz, { instant: false });
      }
    }
  }

  update(dt, elapsed, isPlaying, birdPos, birdHitRadius, tier, callbacks, birdFwd = null) {
    this.sharedUniforms.uTime.value = elapsed;
    let targetAligned = false;

    const countBefore = this.bubbles.length;
    for (let i = countBefore - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (!b.alive) continue;

      if (b.spawnScale < 1) {
        b.spawnScale = Math.min(1, b.spawnScale + dt * 1.4);
      }
      let recoilScale = 1;
      if (b.recoil > 0.001) {
        b.recoil = Math.max(0, b.recoil - dt * 2.6);
        recoilScale = 1 + Math.sin(b.recoil * 22) * b.recoil * 0.14;
      }
      if (b.spawnScale < 1 || b.recoil > 0 || (b.isBonus && b.life < 2.2)) {
        const lifeScale = b.isBonus && b.life < 2.2 ? clamp(b.life / 2.2, 0.01, 1) : 1;
        b.group.scale.setScalar(b.radius * smoothstep(0, 1, b.spawnScale) * lifeScale * recoilScale);
      }

      if (b.vel.lengthSq() > 0.01) {
        b.basePos.addScaledVector(b.vel, dt);
        b.vel.multiplyScalar(Math.exp(-2.3 * dt));
      }
      if (b.isBonus) {
        b.life -= dt;
        if (b.life <= 0) {
          b.alive = false;
          this.scene.remove(b.group);
          continue;
        }
      }

      const bobY = Math.sin(elapsed * b.bobSpeed + b.bobPhase) * b.bobAmp;
      const bobX = Math.cos(elapsed * b.bobSpeed * 0.62 + b.bobPhase) * (b.bobAmp * 0.45);
      b.group.position.set(b.basePos.x + bobX, b.basePos.y + bobY, b.basePos.z);

      if (b.ring) {
        b.ring.rotation.x += dt * 0.75;
        b.ring.rotation.y += dt * 0.52;
      }
      if (b.armourGroup) {
        b.armourGroup.rotation.y += dt * 0.36;
        b.armourGroup.rotation.x += dt * 0.18;
      }

      if (b.bumpCooldown > 0) b.bumpCooldown -= dt;

      if (isPlaying) {
        const dx = b.group.position.x - birdPos.x;
        const dy = b.group.position.y - birdPos.y;
        const dz = b.group.position.z - birdPos.z;
        const dist = Math.hypot(dx, dy, dz);
        const canPop = b.type <= tier.maxPopTier;
        const isTarget = b.type === this.targetType;

        // Forward reticle lock & gentle slipstream draft focus specifically on this realm's Target Spheres
        if (isTarget && canPop && birdFwd && dist > 0.5) {
          const invD = 1 / dist;
          const forwardDot = (dx * birdFwd.x + dy * birdFwd.y + dz * birdFwd.z) * invD;
          if (forwardDot > 0.94 && dist < 95 + b.radius * 3) {
            targetAligned = true;
          }
          const slipRange = 19 + birdHitRadius * 2.2 + b.radius;
          if (forwardDot > 0.85 && dist < slipRange) {
            const pullStrength = (1 - dist / slipRange) * (b.type === 2 ? 14 : 22);
            b.basePos.x -= dx * invD * pullStrength * dt;
            b.basePos.y -= dy * invD * pullStrength * dt;
            b.basePos.z -= dz * invD * pullStrength * dt;
          }
        }

        const popRadius = canPop ? birdHitRadius + b.radius * 1.15 : birdHitRadius * 0.72 + b.radius * 0.92;
        if (dist < popRadius) {
          if (canPop) {
            callbacks.onPop(b, false);
          } else if (b.bumpCooldown <= 0) {
            b.bumpCooldown = 0.65;
            b.recoil = 1.0;
            callbacks.onDeflect(b);
          }
        }
      }
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      if (!this.bubbles[i].alive) this.bubbles.splice(i, 1);
    }
    return targetAligned;
  }
}

  G.BubbleManager = BubbleManager;
})(window.GaleGame = window.GaleGame || {});
