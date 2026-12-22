(function (G) {
  const { mulberry32, clamp, smoothstep } = G;

  class BubbleManager {
    constructor(scene, auraTex) {
      this.scene = scene;
      this.auraTex = auraTex;
      this.bubbles = [];
      this.targetStyle = 'pearl';
      this.targetTotal = 12;
      this.targetRadius = 6.0;
      this.isWormhole = false;
      this.wormholeNextZ = -105;
      this.wormholeAngleSeed = 0;

      this.sharedUniforms = {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.56, 0.34, -0.75).normalize() },
        uFogColor: { value: new THREE.Color(0xe9b48a) },
        uFogDensity: { value: 0.00112 },
        uPlayerTier: { value: 0 }
      };

      // Shared reusable geometries for all 6 iconic target sphere types + misty background bubbles
      this.sphereGeo = new THREE.SphereGeometry(1, 26, 18);
      this.pearlRingGeo = new THREE.TorusGeometry(1.16, 0.032, 6, 36);
      this.mediumRingGeo = new THREE.TorusGeometry(1.32, 0.068, 8, 40);
      this.orbitalRingGeo1 = new THREE.TorusGeometry(1.38, 0.048, 8, 42);
      this.orbitalRingGeo2 = new THREE.TorusGeometry(1.56, 0.038, 8, 42);
      this.crystalShellGeo = new THREE.IcosahedronGeometry(1.08, 1);
      this.crystalWireGeo = new THREE.EdgesGeometry(this.crystalShellGeo);
      this.crystalShardGeo = new THREE.OctahedronGeometry(0.18, 0);
      this.emberSpikeGeo = new THREE.ConeGeometry(0.18, 0.72, 5);
      this.moonletGeo = new THREE.SphereGeometry(0.13, 10, 8);
      this.starRingGeo = new THREE.TorusGeometry(1.42, 0.042, 8, 44);

      this.targetRingMat = new THREE.MeshBasicMaterial({
        color: 0xfff2c6,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      this.targetRingMat2 = new THREE.MeshBasicMaterial({
        color: 0x9cf8ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      this.crystalArmourMat = new THREE.MeshPhysicalMaterial({
        color: 0xdaf6ff,
        emissive: 0x3b8fb2,
        emissiveIntensity: 0.48,
        roughness: 0.08,
        metalness: 0.2,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        flatShading: true,
        side: THREE.DoubleSide
      });

      this.crystalEdgeMat = new THREE.LineBasicMaterial({
        color: 0xfff4cf,
        transparent: true,
        opacity: 0.94,
        depthWrite: false
      });

      this.ornamentGemMat = new THREE.MeshStandardMaterial({
        color: 0xfff5d4,
        emissive: 0xffc864,
        emissiveIntensity: 0.92,
        roughness: 0.14,
        metalness: 0.35,
        flatShading: true
      });

      this.targetMats = [];
      this.targetGlowMats = [];
      this.ambientMats = [];
      this.ambientGlowMats = [];
      this.targetHex = [];
      this.ambientHex = [];
    }

    _createBubbleMaterial(tintHex, isTarget, seed) {
      return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        uniforms: {
          uTime: this.sharedUniforms.uTime,
          uSunDir: this.sharedUniforms.uSunDir,
          uFogColor: this.sharedUniforms.uFogColor,
          uFogDensity: this.sharedUniforms.uFogDensity,
          uTint: { value: new THREE.Color(tintHex) },
          uIsTarget: { value: isTarget ? 1.0 : 0.0 },
          uSeed: { value: seed }
        },
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uSeed;
          uniform float uIsTarget;
          varying vec3 vWorldNormal;
          varying vec3 vWorldPos;
          varying vec3 vLocalPos;
          varying float vFogDepth;

          void main() {
            vLocalPos = position;
            float wobbleAmp = uIsTarget > 0.5 ? 0.036 : 0.055;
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
          uniform vec3 uTint;
          uniform float uIsTarget;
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
            float fresnel = pow(max(0.0, 1.0 - ndotv), 2.25);

            float swirl = sin(vLocalPos.x * 3.1 + uTime * 0.9 + uSeed) * 0.55
                        + cos(vLocalPos.y * 3.5 - uTime * 0.7) * 0.55;
            float iridPhase = fresnel * 6.4 + swirl * 1.7 + uTime * 0.55 + uSeed;
            vec3 rainbow = 0.54 + 0.46 * cos(iridPhase + vec3(0.0, 2.094, 4.188));

            float pulse = 0.84 + 0.16 * sin(uTime * 3.8 + uSeed * 4.0);
            vec3 baseColor = mix(uTint, rainbow, 0.24 + fresnel * 0.34);

            // Target spheres gleam vibrantly; non-target background bubbles stay pale & misty
            float luma = dot(baseColor, vec3(0.299, 0.587, 0.114));
            vec3 mistyCol = mix(vec3(luma), baseColor, 0.28) * 0.62;
            vec3 activeCol = mix(mistyCol, baseColor * (1.1 + 0.2 * pulse), uIsTarget);

            vec3 R = reflect(-V, N);
            float specSun = pow(max(dot(R, L), 0.0), 38.0);
            float specSky = pow(max(dot(R, normalize(vec3(-0.3, 0.9, 0.25))), 0.0), 10.0);

            vec3 col = activeCol * (0.86 + fresnel * 0.78);
            col += vec3(1.0, 0.98, 0.92) * specSun * mix(0.4, 1.7, uIsTarget);
            col += vec3(0.78, 0.94, 1.0) * specSky * mix(0.15, 0.45, uIsTarget);
            col += mix(uTint, vec3(1.0, 0.98, 0.9), 0.38) * fresnel * mix(0.22, 1.3 * pulse, uIsTarget);

            float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
            col = mix(col, uFogColor, clamp(fogFactor * mix(0.76, 0.3, uIsTarget), 0.0, 0.85));

            float alpha = clamp(mix(0.32, 0.58, uIsTarget) + fresnel * 0.58 + specSun * 0.52, 0.0, 0.98);
            alpha *= mix(0.28, 1.0, uIsTarget);
            alpha *= (1.0 - fogFactor * mix(0.62, 0.28, uIsTarget));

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

      this.targetMats.forEach((m) => m.dispose());
      this.targetGlowMats.forEach((m) => m.dispose());
      this.ambientMats.forEach((m) => m.dispose());
      this.ambientGlowMats.forEach((m) => m.dispose());

      const obj = levelCfg.objective;
      this.targetStyle = obj.targetStyle || 'pearl';
      this.targetTotal = obj.count || 12;
      this.targetRadius = obj.targetRadius || 6.0;
      this.isWormhole = Boolean(levelCfg.isWormhole);
      this.wormholeNextZ = -105;

      this.sharedUniforms.uSunDir.value.copy(levelCfg.sunDir);
      this.sharedUniforms.uFogColor.value.setHex(levelCfg.fogColor);
      this.sharedUniforms.uFogDensity.value = levelCfg.fogDensity;

      // Tune ornament tints to match this realm's unique target bubble type
      const accentColor = new THREE.Color(levelCfg.accentHex);
      this.targetRingMat.color.copy(accentColor).lerp(new THREE.Color(0xffffff), 0.35);
      this.targetRingMat2.color.setHex(
        this.targetStyle === 'vortex'
          ? 0xffe84d
          : this.targetStyle === 'seaPearl'
            ? 0xffe484
            : this.targetStyle === 'orbital'
              ? 0x6ef6ff
              : this.targetStyle === 'starlight'
                ? 0xfff6d2
                : 0xffc670
      );
      if (this.targetStyle === 'vortex' || this.targetStyle === 'seaPearl') {
        this.ornamentGemMat.color.setHex(0xfff6d4);
        this.ornamentGemMat.emissive.setHex(this.targetStyle === 'seaPearl' ? 0xffa85c : 0xffc938);
        this.ornamentGemMat.emissiveIntensity = 1.18;
      } else {
        this.ornamentGemMat.color.copy(accentColor).lerp(new THREE.Color(0xffffff), 0.4);
        this.ornamentGemMat.emissive.copy(accentColor);
        this.ornamentGemMat.emissiveIntensity = this.targetStyle === 'ember' ? 1.25 : 0.85;
      }

      const pal = levelCfg.bubblePalettes;
      const targetPal =
        this.targetStyle === 'pearl'
          ? pal.pastel
          : this.targetStyle === 'ringed' || this.targetStyle === 'orbital'
            ? pal.medium
            : pal.crystal;
      const ambPal = pal.pastel;

      this.targetHex = targetPal;
      this.ambientHex = ambPal;

      const makeGlow = (hex, opacity) =>
        new THREE.SpriteMaterial({
          map: this.auraTex,
          color: hex,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });

      this.targetMats = targetPal.map((hex, i) => this._createBubbleMaterial(hex, true, i * 1.9 + 0.5));
      this.targetGlowMats = targetPal.map((hex) => makeGlow(hex, 0.88));
      this.ambientMats = ambPal.map((hex, i) => this._createBubbleMaterial(hex, false, i * 2.3 + 3.1));
      this.ambientGlowMats = ambPal.map((hex) => makeGlow(hex, 0.09));

      const rand = mulberry32(levelCfg.seed + 5150);
      this.wormholeAngleSeed = rand() * Math.PI * 2;

      // Endless forward-flowing Phantasm Wormhole: continuously stream Vortex Orbs ahead along -Z!
      if (this.isWormhole) {
        this.wormholeNextZ = -95;
        for (let i = 0; i < 14; i++) {
          this._spawnWormholeOrb(this.wormholeNextZ, world, true, i < 2);
          this.wormholeNextZ -= 82 + rand() * 22;
        }
        return;
      }

      // 1. Spawn EXACTLY `obj.count` unique Target Spheres in clear, scenic accessible lanes!
      const targetRadius = obj.targetRadius || 6.0;
      const pad = targetRadius + 10;
      let spawned = 0;

      // In Abyssal Deep, nestle 5 luminous Abyssal Pearls directly inside the fly-through Sea Cave!
      if (world.seaCave && world.seaCave.orbSpots && world.seaCave.orbSpots.length) {
        const caveSpots = world.seaCave.orbSpots;
        for (let i = 0; i < caveSpots.length && spawned < this.targetTotal; i++) {
          const sp = caveSpots[i];
          this.spawnBubble({
            isTarget: true,
            style: this.targetStyle,
            radius: targetRadius * 0.96,
            x: sp.x,
            y: sp.y,
            z: sp.z,
            instant: true
          });
          spawned++;
        }
      }

      // First place a welcoming arc of target spheres along the opening ring so you spot them right away
      const introCount = Math.min(world.seaCave ? 3 : 4, this.targetTotal - spawned);
      for (let i = 0; i < introCount; i++) {
        const a = 0.65 + (i / Math.max(1, introCount)) * Math.PI * 1.45;
        const r = 84 + (i % 2) * 20;
        let px = Math.cos(a) * r;
        let py = 46 + Math.sin(a * 2) * 14;
        let pz = Math.sin(a) * r;
        if (!world.isClearOfIslands(px, py, pz, pad)) {
          py += 34;
        }
        this.spawnBubble({
          isTarget: true,
          style: this.targetStyle,
          radius: targetRadius,
          x: px,
          y: py,
          z: pz,
          instant: true
        });
        spawned++;
      }

      // Place remaining target spheres evenly across scenic mid- and outer-valley skyways (guaranteed exact count!)
      const remainingToSpawn = this.targetTotal - spawned;
      for (let i = 0; i < remainingToSpawn; i++) {
        const sectorAngle = (i / Math.max(1, remainingToSpawn)) * Math.PI * 2 + rand() * 0.45;
        let placed = false;
        for (let attempt = 0; attempt < 24; attempt++) {
          const a = sectorAngle + (attempt * 0.27);
          const dist = 105 + rand() * 175;
          const px = Math.cos(a) * dist;
          const py = 32 + rand() * 98 + (attempt > 12 ? 32 : 0);
          const pz = Math.sin(a) * dist;
          if (world.isClearOfIslands(px, py, pz, pad) && this._isSpacedFromTargets(px, py, pz, 38)) {
            this.spawnBubble({
              isTarget: true,
              style: this.targetStyle,
              radius: targetRadius * (0.94 + rand() * 0.14),
              x: px,
              y: py,
              z: pz,
              instant: true
            });
            spawned++;
            placed = true;
            break;
          }
        }
        if (!placed) {
          // Guaranteed open-sky high placement so count is ALWAYS exact!
          const fallbackA = sectorAngle;
          const px = Math.cos(fallbackA) * 165;
          const py = 128 + (i % 3) * 16;
          const pz = Math.sin(fallbackA) * 165;
          this.spawnBubble({
            isTarget: true,
            style: this.targetStyle,
            radius: targetRadius,
            x: px,
            y: py,
            z: pz,
            instant: true
          });
          spawned++;
        }
      }

      // 2. Light scattering of dim pale atmospheric mist-bubbles (non-scoring backdrop contrast)
      for (let i = 0; i < 32; i++) {
        const a = rand() * Math.PI * 2;
        const d = 60 + rand() * 300;
        const px = Math.cos(a) * d;
        const py = 16 + rand() * 135;
        const pz = Math.sin(a) * d;
        if (world.isClearOfIslands(px, py, pz, 8)) {
          this.spawnBubble({
            isTarget: false,
            style: 'ambient',
            radius: 2.6 + rand() * 1.4,
            x: px,
            y: py,
            z: pz,
            instant: true
          });
        }
      }
    }

    _spawnWormholeOrb(zPos, world, instant = true, centeredIntro = false) {
      this.wormholeAngleSeed = (this.wormholeAngleSeed + 1.55 + Math.random() * 1.45) % (Math.PI * 2);
      let ang = this.wormholeAngleSeed;
      let r = centeredIntro ? 5 + Math.random() * 8 : 8 + Math.random() * 18.5;

      // Keep orbs cleanly on the fair open side of any nearby flying saucer hull & beam emitter
      if (world && world.ufoBeams && world.ufoBeams.length) {
        for (let i = 0; i < world.ufoBeams.length; i++) {
          const u = world.ufoBeams[i];
          if (Math.abs(u.baseZ - zPos) < 42) {
            ang = u.wallAng + Math.PI + (Math.random() - 0.5) * 1.15;
            r = 13 + Math.random() * 13;
            break;
          }
        }
      }

      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      this.spawnBubble({
        isTarget: true,
        style: 'vortex',
        radius: this.targetRadius * (0.94 + Math.random() * 0.14),
        x: px,
        y: py,
        z: zPos,
        instant
      });
    }

    maintainWormholeStream(world, birdPos) {
      if (!this.isWormhole || !birdPos) return;
      let aliveAhead = 0;
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        if (!b.alive) continue;
        if (b.basePos.z > birdPos.z + 34) {
          this.scene.remove(b.group);
          b.alive = false;
          continue;
        }
        if (b.isTarget) aliveAhead++;
      }

      // Always keep 14 fresh Vortex Orbs streaming endlessly ahead so missing orbs never softlocks!
      while (aliveAhead < 14) {
        this.wormholeNextZ = Math.min(this.wormholeNextZ - (82 + Math.random() * 22), birdPos.z - 155);
        this._spawnWormholeOrb(this.wormholeNextZ, world, false, false);
        aliveAhead++;
      }
    }

    _isSpacedFromTargets(x, y, z, minDist) {
      const minD2 = minDist * minDist;
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        if (!b.isTarget || !b.alive) continue;
        const dx = b.basePos.x - x;
        const dy = b.basePos.y - y;
        const dz = b.basePos.z - z;
        if (dx * dx + dy * dy + dz * dz < minD2) return false;
      }
      return true;
    }

    spawnBubble(opts) {
      const isTarget = Boolean(opts.isTarget);
      const style = opts.style || 'ambient';
      const radius = opts.radius || (isTarget ? 6.0 : 3.0);
      const x = opts.x;
      const y = opts.y;
      const z = opts.z;

      const group = new THREE.Group();
      group.position.set(x, y, z);

      const mats = isTarget ? this.targetMats : this.ambientMats;
      const glowMats = isTarget ? this.targetGlowMats : this.ambientGlowMats;
      const hexs = isTarget ? this.targetHex : this.ambientHex;
      const idx = Math.floor(Math.random() * mats.length);

      const sphere = new THREE.Mesh(this.sphereGeo, mats[idx]);
      group.add(sphere);

      // Radiant luminous beacon on target spheres; whisper-faint dot on ambient mist bubbles
      const beacon = new THREE.Sprite(glowMats[idx]);
      const beaconScale = isTarget ? 3.55 : 1.5;
      beacon.scale.set(beaconScale, beaconScale, 1);
      group.add(beacon);

      let ornamentA = null;
      let ornamentB = null;

      if (isTarget) {
        if (style === 'pearl') {
          // Level I · Sunlit Pearls: delicate sunlit golden halo ring
          ornamentA = new THREE.Mesh(this.pearlRingGeo, this.targetRingMat);
          ornamentA.rotation.set(Math.PI * 0.42, 0.3, 0);
          group.add(ornamentA);
        } else if (style === 'ringed') {
          // Level II · Ringed Orbs: bold glowing tilted prism halo ring
          ornamentA = new THREE.Mesh(this.mediumRingGeo, this.targetRingMat);
          ornamentA.rotation.set(0.7, 0.4, 0.25);
          group.add(ornamentA);
        } else if (style === 'crystal') {
          // Level III · Storm Crystals: faceted icosahedral armour + glowing edges + 6 orbiting shards
          ornamentA = new THREE.Group();
          const shell = new THREE.Mesh(this.crystalShellGeo, this.crystalArmourMat);
          const wire = new THREE.LineSegments(this.crystalWireGeo, this.crystalEdgeMat);
          ornamentA.add(shell, wire);
          for (let s = 0; s < 6; s++) {
            const a = (s / 6) * Math.PI * 2;
            const shard = new THREE.Mesh(this.crystalShardGeo, this.ornamentGemMat);
            shard.position.set(Math.cos(a) * 1.4, Math.sin(a * 2) * 0.34, Math.sin(a) * 1.4);
            shard.scale.set(0.85, 1.9, 0.85);
            shard.rotation.set(a, s, 0.5);
            ornamentA.add(shard);
          }
          group.add(ornamentA);
        } else if (style === 'orbital') {
          // Level IV · Orbital Moons: twin crossed planetary rings + 2 orbiting moonlets
          ornamentA = new THREE.Group();
          const r1 = new THREE.Mesh(this.orbitalRingGeo1, this.targetRingMat);
          r1.rotation.set(1.15, 0.2, 0);
          const m1 = new THREE.Mesh(this.moonletGeo, this.ornamentGemMat);
          m1.position.set(1.38, 0, 0);
          r1.add(m1);
          ornamentA.add(r1);

          ornamentB = new THREE.Group();
          const r2 = new THREE.Mesh(this.orbitalRingGeo2, this.targetRingMat2);
          r2.rotation.set(-0.85, 0.65, 0.4);
          const m2 = new THREE.Mesh(this.moonletGeo, this.ornamentGemMat);
          m2.position.set(0, 1.56, 0);
          r2.add(m2);
          ornamentB.add(r2);
          group.add(ornamentA, ornamentB);
        } else if (style === 'ember') {
          // Level V · Ember Cores: rotating fiery 6-point solar starburst crown
          ornamentA = new THREE.Group();
          const innerRing = new THREE.Mesh(this.pearlRingGeo, this.targetRingMat);
          ornamentA.add(innerRing);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const sp = new THREE.Mesh(this.emberSpikeGeo, this.ornamentGemMat);
            sp.position.set(Math.cos(a) * 1.32, Math.sin(a) * 1.32, 0);
            sp.rotation.z = a - Math.PI * 0.5;
            ornamentA.add(sp);
          }
          ornamentB = new THREE.Mesh(this.mediumRingGeo, this.targetRingMat2);
          ornamentB.rotation.set(Math.PI * 0.5, 0.3, 0);
          group.add(ornamentA, ornamentB);
        } else if (style === 'vortex') {
          // Level VI · Vortex Orbs: luminous golden core ringed by counter-spinning cosmic rift halos & 4 starlight diamonds
          ornamentA = new THREE.Group();
          const vRing1 = new THREE.Mesh(this.starRingGeo, this.targetRingMat2);
          for (let g = 0; g < 4; g++) {
            const a = (g / 4) * Math.PI * 2;
            const gem = new THREE.Mesh(this.crystalShardGeo, this.ornamentGemMat);
            gem.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0);
            gem.scale.set(0.95, 1.35, 0.95);
            gem.rotation.z = a;
            vRing1.add(gem);
          }
          ornamentA.add(vRing1);

          ornamentB = new THREE.Mesh(this.orbitalRingGeo2, this.targetRingMat);
          ornamentB.rotation.set(Math.PI * 0.45, 0.45, 0.2);
          group.add(ornamentA, ornamentB);
        } else if (style === 'seaPearl') {
          // Level VII · Abyssal Pearls: lustrous ocean-gold halo studded with 6 orbiting pearl droplets + seafoam ring
          ornamentA = new THREE.Group();
          const pRing1 = new THREE.Mesh(this.orbitalRingGeo1, this.targetRingMat2);
          for (let g = 0; g < 6; g++) {
            const a = (g / 6) * Math.PI * 2;
            const bead = new THREE.Mesh(this.moonletGeo, this.ornamentGemMat);
            bead.position.set(Math.cos(a) * 1.38, Math.sin(a) * 1.38, 0);
            bead.scale.setScalar(1.25);
            pRing1.add(bead);
          }
          ornamentA.add(pRing1);

          ornamentB = new THREE.Mesh(this.pearlRingGeo, this.targetRingMat);
          ornamentB.rotation.set(Math.PI * 0.48, 0.42, 0.15);
          group.add(ornamentA, ornamentB);
        } else if (style === 'starlight') {
          // Level VIII · Starlight Spheres: sacred double orthogonal halos + 8 orbiting star gems
          ornamentA = new THREE.Group();
          const sRing1 = new THREE.Mesh(this.starRingGeo, this.targetRingMat);
          for (let g = 0; g < 8; g++) {
            const a = (g / 8) * Math.PI * 2;
            const gem = new THREE.Mesh(this.crystalShardGeo, this.ornamentGemMat);
            gem.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0);
            gem.scale.setScalar(0.78);
            sRing1.add(gem);
          }
          ornamentA.add(sRing1);

          ornamentB = new THREE.Mesh(this.starRingGeo, this.targetRingMat2);
          ornamentB.rotation.set(Math.PI * 0.5, 0.4, 0);
          group.add(ornamentA, ornamentB);
        }
      }

      const initialScale = opts.instant ? radius : 0.01;
      group.scale.setScalar(initialScale);
      this.scene.add(group);

      const b = {
        isTarget,
        style,
        type: isTarget ? (style === 'crystal' || style === 'ember' || style === 'starlight' ? 2 : style === 'pearl' ? 0 : 1) : 0,
        group,
        ornamentA,
        ornamentB,
        radius,
        basePos: new THREE.Vector3(x, y, z),
        vel: opts.vel ? opts.vel.clone() : new THREE.Vector3(),
        color: new THREE.Color(hexs[idx]),
        bobPhase: Math.random() * Math.PI * 2,
        bobSpeed: 0.72 + Math.random() * 0.55,
        bobAmp: style === 'vortex' ? 0.85 : isTarget ? 1.45 : 1.15,
        spawnScale: opts.instant ? 1 : 0.01,
        alive: true
      };
      this.bubbles.push(b);
      return b;
    }

    replenish(world, birdPos) {
      // In the Phantasm Wormhole, Vortex Orbs stream endlessly ahead and no misty backdrop bubbles are needed
      if (this.isWormhole) {
        this.maintainWormholeStream(world, birdPos);
        return;
      }

      // NEVER respawn target spheres — clearing all of them completes the level!
      // Only keep a gentle light scattering of misty background bubbles
      let ambCount = 0;
      for (let i = 0; i < this.bubbles.length; i++) {
        if (this.bubbles[i].alive && !this.bubbles[i].isTarget) ambCount++;
      }
      if (ambCount < 24) {
        const a = Math.random() * Math.PI * 2;
        const d = 135 + Math.random() * 210;
        const px = Math.cos(a) * d;
        const py = 20 + Math.random() * 125;
        const pz = Math.sin(a) * d;
        if (Math.hypot(px - birdPos.x, pz - birdPos.z) > 130 && world.isClearOfIslands(px, py, pz, 8)) {
          this.spawnBubble({
            isTarget: false,
            style: 'ambient',
            radius: 2.6 + Math.random() * 1.4,
            x: px,
            y: py,
            z: pz,
            instant: false
          });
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
          b.group.scale.setScalar(b.radius * smoothstep(0, 1, b.spawnScale));
        }

        if (b.vel.lengthSq() > 0.01) {
          b.basePos.addScaledVector(b.vel, dt);
          b.vel.multiplyScalar(Math.exp(-2.3 * dt));
        }

        const bobY = Math.sin(elapsed * b.bobSpeed + b.bobPhase) * b.bobAmp;
        const bobX = Math.cos(elapsed * b.bobSpeed * 0.62 + b.bobPhase) * (b.bobAmp * 0.45);
        b.group.position.set(b.basePos.x + bobX, b.basePos.y + bobY, b.basePos.z);

        if (b.ornamentA) {
          b.ornamentA.rotation.y += dt * 0.65;
          b.ornamentA.rotation.z += dt * 0.32;
        }
        if (b.ornamentB) {
          b.ornamentB.rotation.x -= dt * 0.52;
          b.ornamentB.rotation.y -= dt * 0.42;
        }

        if (isPlaying) {
          const dx = b.group.position.x - birdPos.x;
          const dy = b.group.position.y - birdPos.y;
          const dz = b.group.position.z - birdPos.z;
          const dist = Math.hypot(dx, dy, dz);

          // Forward reticle lock & gentle slipstream draft focus strictly on this level's Target Spheres
          if (b.isTarget && birdFwd && dist > 0.5) {
            const invD = 1 / dist;
            const forwardDot = (dx * birdFwd.x + dy * birdFwd.y + dz * birdFwd.z) * invD;
            if (forwardDot > 0.94 && dist < 110 + b.radius * 3) {
              targetAligned = true;
            }
            const slipRange = 20 + birdHitRadius * 2.2 + b.radius;
            if (forwardDot > 0.85 && dist < slipRange) {
              const pullStrength = (1 - dist / slipRange) * 20;
              b.basePos.x -= dx * invD * pullStrength * dt;
              b.basePos.y -= dy * invD * pullStrength * dt;
              b.basePos.z -= dz * invD * pullStrength * dt;
            }
          }

          const popRadius = birdHitRadius + b.radius * (b.isTarget ? 1.18 : 0.92);
          if (dist < popRadius) {
            callbacks.onPop(b, false);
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
