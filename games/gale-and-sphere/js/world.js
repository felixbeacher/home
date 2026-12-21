(function (G) {
  const { mulberry32, clamp, smoothstep, damp } = G;

  function mergeLocalGeometries(geos) {
    const nonIdx = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    let totalVerts = 0;
    let hasColor = true;
    for (let i = 0; i < nonIdx.length; i++) {
      totalVerts += nonIdx[i].attributes.position.count;
      if (!nonIdx[i].attributes.color) hasColor = false;
    }
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const col = hasColor ? new Float32Array(totalVerts * 3) : null;

    let offset = 0;
    for (let i = 0; i < nonIdx.length; i++) {
      const g = nonIdx[i];
      if (!g.attributes.normal) g.computeVertexNormals();
      const count = g.attributes.position.count;
      pos.set(g.attributes.position.array, offset * 3);
      norm.set(g.attributes.normal.array, offset * 3);
      if (g.attributes.uv) {
        uv.set(g.attributes.uv.array, offset * 2);
      }
      if (col && g.attributes.color) {
        col.set(g.attributes.color.array, offset * 3);
      }
      offset += count;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }

  function createBarkTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c4334';
    ctx.fillRect(0, 0, 128, 256);
    for (let x = 0; x < 128; x += 4) {
      const shade = 68 + ((x * 29) % 34);
      ctx.fillStyle = `rgb(${shade + 18}, ${shade}, ${shade - 14})`;
      ctx.fillRect(x, 0, 3, 256);
    }
    ctx.strokeStyle = 'rgba(28, 18, 12, 0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 42; i++) {
      const sx = (i * 19) % 128;
      const sy = (i * 37) % 256;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + ((i % 3) - 1) * 4, sy + 24, sx + ((i % 2) ? 2 : -2), sy + 52);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createLeafCanopyTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#cfcfcf';
    ctx.fillRect(0, 0, 256, 256);
    const rand = mulberry32(8421);
    for (let i = 0; i < 460; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const rx = 5 + rand() * 9;
      const ry = 3 + rand() * 5;
      const rot = rand() * Math.PI;
      const v = Math.floor(170 + rand() * 82);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = `rgba(${v}, ${Math.min(255, v + 8)}, ${Math.max(120, v - 14)}, 0.55)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

function createSkyShaderMaterial(levelCfg) {
  const modeMap = {
    golden: 0,
    psychedelic: 1,
    bleak: 2,
    interplanetary: 3,
    volcanic: 4,
    astral: 5
  };
  const modeId = modeMap[levelCfg.skyType] ?? 0;

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: levelCfg.sunDir.clone() },
      uMode: { value: modeId },
      uLightning: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uMode;
      uniform float uLightning;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sun = normalize(uSunDir);
        float y = dir.y;
        float sunDot = max(dot(dir, sun), 0.0);
        vec3 col = vec3(0.0);

        if (uMode < 0.5) {
          // 0: GOLDEN-HOUR VALLEY
          vec3 belowCol   = vec3(0.83, 0.56, 0.44);
          vec3 horizonCol = vec3(0.96, 0.73, 0.54);
          vec3 peachCol   = vec3(0.95, 0.68, 0.55);
          vec3 midSkyCol  = vec3(0.45, 0.67, 0.78);
          vec3 zenithCol  = vec3(0.14, 0.34, 0.56);

          if (y < 0.0) {
            col = mix(horizonCol, belowCol, 1.0 - smoothstep(-0.35, 0.0, y));
          } else {
            col = mix(horizonCol, peachCol, smoothstep(0.0, 0.14, y));
            col = mix(col, midSkyCol, smoothstep(0.10, 0.42, y));
            col = mix(col, zenithCol, smoothstep(0.36, 0.92, y));
          }

          col += vec3(1.0, 0.76, 0.46) * pow(sunDot, 2.8) * 0.36 * smoothstep(-0.18, 0.15, y);
          col += vec3(1.0, 0.87, 0.64) * (pow(sunDot, 18.0) * 0.52 + smoothstep(0.985, 0.999, sunDot) * 0.42);
          col = mix(col, vec3(1.0, 0.98, 0.91), smoothstep(0.9984, 0.99945, sunDot));

          if (y > 0.03) {
            vec2 uv = dir.xz / (y + 0.18) * 1.45 + vec2(uTime * 0.0085, uTime * 0.004);
            float n = fbm(uv * vec2(1.0, 1.5));
            float wisps = smoothstep(0.54, 0.82, n) * smoothstep(0.03, 0.22, y) * (1.0 - smoothstep(0.45, 0.95, y));
            vec3 wispCol = mix(vec3(1.0, 0.88, 0.75), vec3(1.0, 0.96, 0.86), pow(sunDot, 2.0));
            col = mix(col, wispCol, wisps * 0.32);
          }
          col = mix(col, vec3(0.94, 0.74, 0.57), exp(-abs(y) * 9.5) * 0.42);

        } else if (uMode < 1.5) {
          // 1: PSYCHEDELIC PRISM DREAMSCAPE
          float az = atan(dir.z, dir.x);
          float swirl = fbm(vec2(az * 2.2 + uTime * 0.09, y * 4.0 - uTime * 0.07));
          float bands = sin(az * 5.0 + y * 10.0 + swirl * 6.5 - uTime * 0.85) * 0.5 + 0.5;
          float wave2 = cos(az * 3.0 - y * 8.0 + uTime * 0.55 + swirl * 4.2) * 0.5 + 0.5;

          vec3 deepViolet = vec3(0.16, 0.06, 0.34);
          vec3 magenta    = vec3(0.92, 0.24, 0.76);
          vec3 aqua       = vec3(0.14, 0.94, 0.90);
          vec3 gold       = vec3(1.0, 0.86, 0.36);

          col = mix(deepViolet, magenta, smoothstep(0.0, 0.72, bands));
          col = mix(col, aqua, smoothstep(0.28, 0.92, wave2) * 0.72);
          col = mix(col, gold, smoothstep(0.68, 0.98, swirl * bands) * 0.55);

          // Kaleidoscopic aurora ribbons overhead
          float aurora = smoothstep(0.42, 0.88, sin(az * 9.0 + swirl * 9.0 + uTime * 0.9) * 0.5 + 0.5);
          aurora *= smoothstep(0.05, 0.38, y) * (1.0 - smoothstep(0.6, 0.98, y));
          vec3 rainbow = 0.55 + 0.45 * cos(az * 2.0 + uTime * 0.6 + vec3(0.0, 2.094, 4.188));
          col += rainbow * aurora * 0.48;

          // Radiant prism sun with concentric psychedelic rings
          float prismRings = sin(acos(clamp(sunDot, 0.0, 1.0)) * 34.0 - uTime * 2.6) * 0.5 + 0.5;
          col += mix(aqua, gold, prismRings) * pow(sunDot, 6.0) * 0.65;
          col = mix(col, vec3(1.0, 0.98, 0.92), smoothstep(0.997, 0.9994, sunDot));
          col = mix(col, vec3(0.42, 0.21, 0.56), exp(-abs(y) * 6.5) * 0.48);

        } else if (uMode < 2.5) {
          // 2: BLEAK ASHEN STORM SKY
          vec3 lowFog   = vec3(0.30, 0.34, 0.39);
          vec3 midSlate = vec3(0.22, 0.26, 0.31);
          vec3 stormTop = vec3(0.11, 0.14, 0.18);

          col = mix(lowFog, midSlate, smoothstep(-0.15, 0.28, y));
          col = mix(col, stormTop, smoothstep(0.25, 0.92, y));

          // Brooding drifting overcast storm cloud ceiling
          vec2 uv = dir.xz / (abs(y) + 0.26) * 1.9 + vec2(uTime * 0.024, uTime * 0.011);
          float storm = fbm(uv);
          col = mix(col, vec3(0.46, 0.51, 0.56), smoothstep(0.35, 0.82, storm) * 0.38);

          // Dim pale silver sun struggling behind thick cloud veil
          col += vec3(0.76, 0.84, 0.90) * pow(sunDot, 10.0) * 0.34;
          col += vec3(0.92, 0.96, 1.0) * smoothstep(0.995, 0.9995, sunDot) * 0.45;

          // Distant sheet lightning glow illuminating storm clouds!
          float flashMask = smoothstep(0.35, 0.82, storm) * smoothstep(-0.05, 0.45, y);
          col += vec3(0.72, 0.86, 1.0) * uLightning * (0.25 + flashMask * 0.95);
          col = mix(col, lowFog, exp(-abs(y) * 7.5) * 0.55);

        } else if (uMode < 3.5) {
          // 3: INTERPLANETARY COSMIC STARFIELD & NEBULA
          vec3 spaceDeep = vec3(0.02, 0.03, 0.08);
          vec3 spaceMid  = vec3(0.05, 0.08, 0.18);
          col = mix(spaceMid, spaceDeep, smoothstep(-0.3, 0.7, abs(y)));

          // Sweeping galactic nebula band across the cosmos
          float tilt = dir.y * 0.76 + dir.x * 0.55 - dir.z * 0.32;
          float bandMask = exp(-abs(tilt) * 4.2);
          float az = atan(dir.z, dir.x);
          float neb1 = fbm(vec2(az * 2.6 + dir.y * 2.0, tilt * 4.5 + 1.3));
          float neb2 = fbm(vec2(az * 4.8 - 2.1, tilt * 6.5 - dir.x * 2.0));

          vec3 nebCyan   = vec3(0.16, 0.62, 0.88);
          vec3 nebViolet = vec3(0.54, 0.22, 0.78);
          vec3 nebAmber  = vec3(0.94, 0.54, 0.36);

          col += nebViolet * bandMask * smoothstep(0.28, 0.82, neb1) * 0.58;
          col += nebCyan   * bandMask * smoothstep(0.38, 0.88, neb2) * 0.54;
          col += nebAmber  * bandMask * smoothstep(0.55, 0.92, neb1 * neb2 * 1.6) * 0.42;

          // Multi-layer crisp twinkling procedural starfield!
          vec3 starGrid1 = floor(dir * 260.0);
          float s1 = hash31(starGrid1);
          if (s1 > 0.992) {
            float twinkle = 0.68 + 0.32 * sin(uTime * 3.5 + s1 * 120.0);
            vec3 starCol = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.92, 0.74), fract(s1 * 73.1));
            col += starCol * smoothstep(0.992, 0.9995, s1) * 1.45 * twinkle;
          }
          vec3 starGrid2 = floor(dir * 130.0 + 17.3);
          float s2 = hash31(starGrid2);
          if (s2 > 0.9955) {
            col += vec3(0.95, 0.98, 1.0) * smoothstep(0.9955, 0.9998, s2) * 1.8;
          }

          // Blazing distant white-gold star / sun with crisp corona
          col += vec3(0.55, 0.82, 1.0) * pow(sunDot, 8.0) * 0.38;
          col += vec3(1.0, 0.92, 0.74) * pow(sunDot, 46.0) * 0.85;
          col = mix(col, vec3(1.0, 0.99, 0.95), smoothstep(0.9986, 0.9996, sunDot));

        } else if (uMode < 4.5) {
          // 4: VOLCANIC CRIMSON CALDERA TWILIGHT
          vec3 lavaGlow  = vec3(0.88, 0.30, 0.14);
          vec3 crimson   = vec3(0.58, 0.18, 0.16);
          vec3 ashPurple = vec3(0.24, 0.11, 0.17);
          vec3 zenith    = vec3(0.09, 0.05, 0.10);

          if (y < 0.0) {
            col = mix(lavaGlow, vec3(0.32, 0.08, 0.06), 1.0 - smoothstep(-0.35, 0.0, y));
          } else {
            col = mix(lavaGlow, crimson, smoothstep(0.0, 0.18, y));
            col = mix(col, ashPurple, smoothstep(0.14, 0.48, y));
            col = mix(col, zenith, smoothstep(0.45, 0.92, y));
          }

          vec2 uv = dir.xz / (abs(y) + 0.24) * 1.6 + vec2(uTime * 0.014, -uTime * 0.008);
          float smoke = fbm(uv);
          col = mix(col, vec3(0.95, 0.42, 0.18), smoothstep(0.46, 0.84, smoke) * (1.0 - smoothstep(0.1, 0.65, abs(y))) * 0.42);
          col += vec3(1.0, 0.62, 0.24) * pow(sunDot, 5.0) * 0.55;
          col = mix(col, vec3(1.0, 0.92, 0.72), smoothstep(0.9975, 0.9994, sunDot));
          col = mix(col, vec3(0.48, 0.20, 0.15), exp(-abs(y) * 8.0) * 0.45);

        } else {
          // 5: ASTRAL INFINITE CELESTIAL FINALE
          vec3 pearlHor  = vec3(0.96, 0.91, 0.98);
          vec3 lavender  = vec3(0.70, 0.74, 0.94);
          vec3 aquaSky   = vec3(0.44, 0.76, 0.92);
          vec3 deepIndig = vec3(0.18, 0.24, 0.52);

          col = mix(pearlHor, lavender, smoothstep(0.0, 0.22, abs(y)));
          col = mix(col, aquaSky, smoothstep(0.18, 0.52, max(0.0, y)));
          col = mix(col, deepIndig, smoothstep(0.48, 0.95, max(0.0, y)));

          float az = atan(dir.z, dir.x);
          float ribbon = smoothstep(0.45, 0.9, sin(az * 4.0 + y * 9.0 + uTime * 0.45) * 0.5 + 0.5);
          ribbon *= smoothstep(0.05, 0.35, y) * (1.0 - smoothstep(0.55, 0.92, y));
          col += mix(vec3(1.0, 0.92, 0.64), vec3(0.62, 0.96, 1.0), sin(az * 2.0 + uTime * 0.3) * 0.5 + 0.5) * ribbon * 0.32;

          // Twin celestial suns!
          vec3 sun2 = normalize(vec3(-sun.x * 0.8, sun.y * 1.15, sun.z));
          float sun2Dot = max(dot(dir, sun2), 0.0);
          col += vec3(1.0, 0.92, 0.68) * (pow(sunDot, 8.0) * 0.48 + smoothstep(0.998, 0.9995, sunDot));
          col += vec3(0.72, 0.96, 1.0) * (pow(sun2Dot, 12.0) * 0.42 + smoothstep(0.9984, 0.9996, sun2Dot) * 0.9);
          col = mix(col, vec3(0.88, 0.85, 0.96), exp(-abs(y) * 8.5) * 0.42);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

class LevelWorld {
  constructor(scene) {
    this.scene = scene;
    this.root = null;
    this.levelCfg = null;

    this.islandSpecs = [];
    this.islandColliders = [];
    this.floatingRocks = [];
    this.waterfalls = [];
    this.ancientArches = [];
    this.windRings = [];
    this.clouds = [];
    this.rotatingProps = [];
    this.thermals = [];

    this.skyMat = null;
    this.seaUniforms = null;
    this.cloudUniforms = null;
    this.windRibbonUniforms = null;
    this.weatherUniforms = null;
    this.thermalUniforms = null;

    // Bleak lightning & living storm wind state
    this.lightningIntensity = 0;
    this.nextLightningIn = 5;
    this.stormGustStrength = 0;
    this.stormGustDir = new THREE.Vector3(1, 0, 0.35).normalize();
    this._cloudSortTick = 0;
  }

  dispose() {
    if (!this.root) return;
    this.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.scene.remove(this.root);
    this.root = null;
    this.islandSpecs = [];
    this.islandColliders = [];
    this.floatingRocks = [];
    this.waterfalls = [];
    this.ancientArches = [];
    this.windRings = [];
    this.clouds = [];
    this.rotatingProps = [];
    this.thermals = [];
    this.skyMat = null;
    this.seaUniforms = null;
    this.cloudUniforms = null;
    this.windRibbonUniforms = null;
    this.weatherUniforms = null;
    this.thermalUniforms = null;
    this.stormGustStrength = 0;
  }

  loadLevel(levelCfg, lights, renderer) {
    this.dispose();
    this.levelCfg = levelCfg;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Update Renderer, Fog & Lighting to match this realm
    renderer.toneMappingExposure = levelCfg.exposure;
    this.scene.fog = new THREE.FogExp2(levelCfg.fogColor, levelCfg.fogDensity);

    lights.hemi.color.setHex(levelCfg.lights.hemiSky);
    lights.hemi.groundColor.setHex(levelCfg.lights.hemiGround);
    lights.hemi.intensity = levelCfg.lights.hemiInt;

    lights.sun.color.setHex(levelCfg.lights.sunColor);
    lights.sun.intensity = levelCfg.lights.sunInt;

    lights.rim.color.setHex(levelCfg.lights.rimColor);
    lights.rim.intensity = levelCfg.lights.rimInt;
    lights.rim.position.set(-levelCfg.sunDir.x * 260, 120, -levelCfg.sunDir.z * 260);

    lights.bounce.color.setHex(levelCfg.lights.bounceColor);
    lights.bounce.intensity = levelCfg.lights.bounceInt;

    const rand = mulberry32(levelCfg.seed);

    // 1. Custom Sky Dome
    this.skyMat = createSkyShaderMaterial(levelCfg);
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2200, 48, 32), this.skyMat);
    this.root.add(skyDome);

    // 2. Horizon Sea / Lava / Nebula Abyss
    this._buildHorizonSea(levelCfg);

    // 3. Distant Mountains OR Celestial Ringed Planets & Moons
    if (levelCfg.mountains && levelCfg.mountains.enabled) {
      this._buildMountainRing(840, -18, 178, 110, levelCfg.mountains.inner[0], levelCfg.mountains.inner[1], 1.3 + levelCfg.index, levelCfg.sunDir);
      this._buildMountainRing(1260, 15, 295, 130, levelCfg.mountains.outer[0], levelCfg.mountains.outer[1], 4.7 + levelCfg.index * 1.4, levelCfg.sunDir);
    }
    if (levelCfg.celestial && levelCfg.celestial.enabled) {
      this._buildCelestialBodies(levelCfg);
    }

    // 4. Procedural Islands / Asteroids + Flora + Waterfalls
    const floraPlacements = [];
    this._buildAllIslands(levelCfg, rand, floraPlacements);
    this._buildFloraInstances(levelCfg, floraPlacements);

    // 5. Themed Ancient Arches / Crystal Gates / Sci-Fi Warp Gates
    this._buildAllArches(levelCfg);

    // 6. Clouds / Nebula Wisps
    if (levelCfg.cloudStyle && levelCfg.cloudStyle.enabled) {
      this._buildClouds(levelCfg, rand);
    }

    // 7. Ambient Wind/Ion Current Ribbons & Swirling Wind-Ring Boost Gates
    this._buildWindRibbons(levelCfg, rand);
    this._buildWindRings(levelCfg);

    // 8. Realm-Specific Weather Particle Field & Thermal Updraft Columns
    this._buildWeatherParticles(levelCfg, rand);
    if (levelCfg.mechanics && (levelCfg.mechanics.type === 'thermals' || levelCfg.mechanics.type === 'magmaThermals')) {
      this._buildThermalColumns(levelCfg);
    }

    this.lightningIntensity = 0;
    this.nextLightningIn = 3.5 + Math.random() * 5;
  }

  _buildHorizonSea(cfg) {
    const cA = new THREE.Color(cfg.seaColors[0]);
    const cB = new THREE.Color(cfg.seaColors[1]);
    const isLava = cfg.seaType === 'lavaSea';
    const isPrism = cfg.seaType === 'prismSea';
    const isVoid = cfg.seaType === 'nebulaVoid';

    this.seaUniforms = {
      uTime: { value: 0 },
      uColA: { value: cA },
      uColB: { value: cB },
      uFogColor: { value: new THREE.Color(cfg.fogColor) },
      uFogDensity: { value: cfg.fogDensity * 0.92 },
      uStyle: { value: isLava ? 1 : isPrism ? 2 : isVoid ? 3 : 0 }
    };

    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(3600, 3600, 64, 64),
      new THREE.ShaderMaterial({
        transparent: isVoid,
        uniforms: this.seaUniforms,
        vertexShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vWorldXZ;
          varying float vWave;
          varying float vFogDepth;
          void main() {
            vec3 p = position;
            float w = sin(p.x * 0.009 + uTime * 0.42) * 8.0 + cos(p.y * 0.011 - uTime * 0.34) * 7.0;
            p.z += w;
            vWave = w;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWorldXZ = wp.xz;
            vec4 mv = viewMatrix * wp;
            vFogDepth = -mv.z;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColA;
          uniform vec3 uColB;
          uniform vec3 uFogColor;
          uniform float uFogDensity;
          uniform float uStyle;
          varying vec2 vWorldXZ;
          varying float vWave;
          varying float vFogDepth;
          void main() {
            float t = clamp(vWave * 0.042 + 0.5, 0.0, 1.0);
            vec3 base = mix(uColA, uColB, t);

            if (uStyle > 0.5 && uStyle < 1.5) {
              // Molten glowing lava veins in volcanic caldera!
              float vein = sin(vWorldXZ.x * 0.025 + sin(vWorldXZ.y * 0.02 + uTime * 0.4) * 2.5);
              float glow = smoothstep(0.68, 0.98, abs(vein));
              base = mix(uColA, uColB, glow * 0.92 + t * 0.25);
              base += vec3(1.0, 0.82, 0.35) * smoothstep(0.88, 1.0, abs(vein)) * 0.65;
            } else if (uStyle > 1.5 && uStyle < 2.5) {
              // Iridescent rippling prism sea
              float rip = sin(length(vWorldXZ) * 0.02 - uTime * 1.1) * 0.5 + 0.5;
              vec3 irid = 0.5 + 0.5 * cos(rip * 5.2 + uTime * 0.4 + vec3(0.0, 2.094, 4.188));
              base = mix(base, irid, 0.48);
            }

            float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
            vec3 col = mix(base, uFogColor, clamp(fogFactor, 0.0, 1.0));
            float alpha = uStyle > 2.5 ? (0.35 * (1.0 - clamp(fogFactor, 0.0, 1.0))) : 1.0;
            gl_FragColor = vec4(col, alpha);
          }
        `
      })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -114;
    this.root.add(sea);
  }

  _buildMountainRing(radius, baseHeight, peakScale, segments, colorBase, colorPeak, seedOffset, sunDir) {
    const geo = new THREE.BufferGeometry();
    const positions = [];
    const colors = [];
    const indices = [];
    const cBase = new THREE.Color(colorBase);
    const cPeak = new THREE.Color(colorPeak);
    const cTmp = new THREE.Color();

    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const ridge = Math.max(
        0.08,
        0.5 +
          Math.sin(theta * 5 + seedOffset) * 0.45 +
          Math.sin(theta * 11 - seedOffset * 1.7) * 0.28 +
          Math.cos(theta * 21 + seedOffset * 0.6) * 0.16 +
          Math.abs(Math.sin(theta * 8.5 + seedOffset * 2.1)) * 0.38
      );
      const topY = baseHeight + ridge * peakScale;
      const rJitter = radius + Math.sin(theta * 13 + seedOffset) * 45;
      const x = Math.cos(theta) * rJitter;
      const z = Math.sin(theta) * rJitter;

      positions.push(x, -165, z);
      colors.push(cBase.r, cBase.g, cBase.b);

      positions.push(x, topY, z);
      const sunFacing = clamp(Math.cos(theta - Math.atan2(sunDir.z, sunDir.x)) * 0.5 + 0.5, 0, 1);
      cTmp.copy(cBase).lerp(cPeak, clamp(ridge * 0.72 + sunFacing * 0.28, 0, 1));
      colors.push(cTmp.r, cTmp.g, cTmp.b);
    }

    for (let i = 0; i < segments; i++) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true })
    );
    this.root.add(mesh);
  }

  _buildCelestialBodies(cfg) {
    const cel = cfg.celestial;
    const isAstral = cfg.skyType === 'astral';

    // Colossal Ringed Gas Giant Planet looming in the cosmic sky!
    const planetGroup = new THREE.Group();
    planetGroup.position.set(cel.planetPos[0], cel.planetPos[1], cel.planetPos[2]);

    const planetMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: cfg.sunDir.clone() },
        uAstral: { value: isAstral ? 1.0 : 0.0 }
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        void main() {
          vLocalPos = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform float uAstral;
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          float lat = vLocalPos.y;
          float band1 = sin(lat * 18.0 + sin(vLocalPos.x * 5.0) * 0.45) * 0.5 + 0.5;
          float band2 = cos(lat * 32.0 - vLocalPos.z * 2.5) * 0.5 + 0.5;

          vec3 colA = uAstral > 0.5 ? vec3(0.95, 0.88, 0.72) : vec3(0.22, 0.34, 0.62);
          vec3 colB = uAstral > 0.5 ? vec3(0.72, 0.88, 0.98) : vec3(0.78, 0.56, 0.46);
          vec3 colC = uAstral > 0.5 ? vec3(0.98, 0.96, 0.92) : vec3(0.32, 0.72, 0.82);

          vec3 albedo = mix(colA, colB, band1);
          albedo = mix(albedo, colC, band2 * 0.45);

          float diff = smoothstep(-0.18, 0.85, dot(N, L));
          float fresnel = pow(max(0.0, 1.0 - abs(dot(N, V))), 2.6);
          vec3 rimCol = uAstral > 0.5 ? vec3(1.0, 0.95, 0.78) : vec3(0.38, 0.88, 1.0);

          vec3 col = albedo * (0.14 + diff * 0.95) + rimCol * fresnel * (0.28 + diff * 0.65);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const planet = new THREE.Mesh(new THREE.SphereGeometry(cel.planetRadius, 40, 32), planetMat);
    planetGroup.add(planet);

    // Translucent multi-band planetary ring system
    const ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uInner: { value: cel.ringInner },
        uOuter: { value: cel.ringOuter },
        uAstral: { value: isAstral ? 1.0 : 0.0 }
      },
      vertexShader: /* glsl */ `
        varying float vDist;
        void main() {
          vDist = length(position.xy);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uInner;
        uniform float uOuter;
        uniform float uAstral;
        varying float vDist;
        void main() {
          float t = clamp((vDist - uInner) / (uOuter - uInner), 0.0, 1.0);
          float stripes = 0.55 + 0.45 * sin(t * 48.0) * cos(t * 17.0);
          float cassiniGap = 1.0 - smoothstep(0.56, 0.60, t) * (1.0 - smoothstep(0.64, 0.68, t)) * 0.85;
          float edgeFade = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.88, 1.0, t));
          vec3 colA = uAstral > 0.5 ? vec3(1.0, 0.94, 0.72) : vec3(0.55, 0.86, 0.98);
          vec3 colB = uAstral > 0.5 ? vec3(0.85, 0.92, 1.0) : vec3(0.95, 0.76, 0.62);
          vec3 col = mix(colA, colB, t);
          gl_FragColor = vec4(col, edgeFade * cassiniGap * (0.25 + stripes * 0.48));
        }
      `
    });

    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(cel.ringInner, cel.ringOuter, 96), ringMat);
    ringMesh.rotation.set(Math.PI * 0.42, 0.25, -0.35);
    planetGroup.add(ringMesh);
    this.root.add(planetGroup);
    this.rotatingProps.push({ obj: planet, speedY: 0.016 });

    // Distant Cratered Crescent Moon
    const moonGeo = new THREE.IcosahedronGeometry(cel.moonRadius, 3);
    const mpos = moonGeo.attributes.position;
    for (let i = 0; i < mpos.count; i++) {
      const vx = mpos.getX(i), vy = mpos.getY(i), vz = mpos.getZ(i);
      const n = 1 + Math.sin(vx * 0.09) * Math.cos(vy * 0.11) * Math.sin(vz * 0.08) * 0.045;
      mpos.setXYZ(i, vx * n, vy * n, vz * n);
    }
    moonGeo.computeVertexNormals();
    const moon = new THREE.Mesh(
      moonGeo,
      new THREE.MeshStandardMaterial({
        color: isAstral ? 0xf5edff : 0xb8c5d9,
        roughness: 0.88,
        metalness: 0.05,
        flatShading: true,
        fog: false
      })
    );
    moon.position.set(cel.moonPos[0], cel.moonPos[1], cel.moonPos[2]);
    this.root.add(moon);
    this.rotatingProps.push({ obj: moon, speedY: -0.025 });
  }

  _buildAllIslands(cfg, rand, floraPlacements) {
    // Distinct island layout gently varied by level seed while keeping central orbit clear & scenic!
    const baseSpecs = [
      { x: 0, y: 10, z: 0, r: 44, d: 46 },
      { x: 132, y: 34, z: -64, r: 30, d: 38 },
      { x: -128, y: 48, z: -78, r: 34, d: 42 },
      { x: -152, y: 18, z: 86, r: 28, d: 34 },
      { x: 122, y: 62, z: 112, r: 32, d: 44 },
      { x: 12, y: 78, z: -176, r: 36, d: 48 },
      { x: -16, y: 24, z: 168, r: 29, d: 35 },
      { x: 188, y: 12, z: 18, r: 24, d: 30 },
      { x: -195, y: 72, z: -4, r: 26, d: 36 },
      { x: 268, y: 92, z: -165, r: 40, d: 56 },
      { x: -274, y: 112, z: -182, r: 42, d: 60 },
      { x: -292, y: 42, z: 168, r: 36, d: 48 },
      { x: 264, y: 48, z: 215, r: 38, d: 52 },
      { x: 45, y: 136, z: -315, r: 44, d: 64 },
      { x: -62, y: 98, z: 305, r: 38, d: 50 },
      { x: 348, y: 64, z: 42, r: 34, d: 46 },
      { x: -358, y: 84, z: 32, r: 36, d: 54 },
      { x: 82, y: -12, z: -96, r: 20, d: 28 },
      { x: -86, y: -8, z: 96, r: 22, d: 28 },
      { x: 182, y: 128, z: -22, r: 24, d: 42 },
      { x: -175, y: 132, z: 124, r: 26, d: 44 },
      { x: 145, y: 148, z: 196, r: 25, d: 46 },
      { x: -158, y: 144, z: -206, r: 28, d: 48 },
      { x: 318, y: 15, z: -248, r: 28, d: 38 },
      { x: -310, y: 24, z: 268, r: 30, d: 40 },
      { x: 22, y: 158, z: 94, r: 22, d: 40 }
    ];

    const rotAngle = cfg.index * 0.72;
    const cosR = Math.cos(rotAngle);
    const sinR = Math.sin(rotAngle);

    this.islandSpecs = baseSpecs.map((s, idx) => {
      if (idx === 0) return { ...s };
      const rx = s.x * cosR - s.z * sinR;
      const rz = s.x * sinR + s.z * cosR;
      const yOff = (rand() - 0.5) * 16;
      return { x: rx, y: s.y + yOff, z: rz, r: s.r, d: s.d };
    });

    this.islandSpecs.forEach((spec, idx) => {
      this._buildSingleIsland(spec.x, spec.y, spec.z, spec.r, spec.d, idx, cfg, rand, floraPlacements);
    });
  }

  _buildSingleIsland(cx, cy, cz, radius, depth, idx, cfg, rand, floraPlacements) {
    const group = new THREE.Group();
    group.position.set(cx, cy, cz);

    const pal = cfg.islandPalette;
    const topBase = new THREE.Color(pal.tops[idx % pal.tops.length]);
    const topSun = new THREE.Color(pal.topSun);
    const cliffA = new THREE.Color(pal.cliffA);
    const cliffB = new THREE.Color(pal.cliffB);
    const cliffC = new THREE.Color(pal.cliffC);
    const cTmp = new THREE.Color();

    let flatGeo;
    if (cfg.islandShape === 'asteroid') {
      // Sculpted craggy cosmic asteroid for Interplanetary realm!
      const geo = new THREE.IcosahedronGeometry(radius * 0.78, 2);
      const pos = geo.attributes.position;
      const colors = [];
      const p1 = rand() * 6.28, p2 = rand() * 6.28;

      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const dir = new THREE.Vector3(vx, vy, vz).normalize();
        const crater =
          1.0 +
          0.24 * Math.sin(dir.x * 4.5 + p1) * Math.cos(dir.z * 4.2 - p2) +
          0.14 * Math.cos(dir.y * 6.0 + p1) -
          0.18 * Math.pow(Math.max(0, Math.sin(dir.x * 7.0 + dir.y * 5.0 + p2)), 4.0);
        // Slightly flatten upper landing face for crystals & warp gates
        const yScale = dir.y > 0.2 ? 0.62 : 0.85;
        vx *= crater;
        vy *= crater * yScale;
        vz *= crater;
        pos.setXYZ(i, vx, vy, vz);

        if (dir.y > 0.3) {
          cTmp.copy(topBase).lerp(topSun, clamp(dir.y * 0.7, 0, 1));
        } else if (dir.y > -0.25) {
          cTmp.copy(cliffA).lerp(cliffB, 0.5);
        } else {
          cTmp.copy(cliffB).lerp(cliffC, 0.7);
        }
        colors.push(cTmp.r, cTmp.g, cTmp.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      flatGeo = geo.toNonIndexed();
      flatGeo.computeVertexNormals();
      geo.dispose();
    } else {
      // Floating Island or Jagged Basalt Crag
      const isJagged = cfg.islandShape === 'jagged';
      const radialSegs = isJagged ? 11 + Math.floor(rand() * 4) : 14 + Math.floor(rand() * 5);
      const geo = new THREE.CylinderGeometry(radius, 0.8, depth, radialSegs, 6, false);
      const pos = geo.attributes.position;
      const colors = [];
      const p1 = rand() * Math.PI * 2;
      const p2 = rand() * Math.PI * 2;

      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const normY = (vy + depth * 0.5) / depth;
        const r = Math.hypot(vx, vz);
        const angle = Math.atan2(vz, vx);

        const lobe =
          1.0 +
          (isJagged ? 0.28 : 0.19) * Math.sin(angle * 3 + p1) +
          (isJagged ? 0.18 : 0.11) * Math.cos(angle * 5 - p2) +
          0.08 * Math.sin(angle * 7 + p1 * 1.4);

        let profile;
        if (normY > 0.84) profile = 1.0 - (normY - 0.84) * 0.35;
        else if (normY > 0.62) profile = 0.84 + ((normY - 0.62) / 0.22) * 0.2;
        else profile = Math.pow(normY / 0.62, isJagged ? 1.55 : 1.32) * 0.84;

        const scaleR = (r / Math.max(0.001, radius)) * profile * lobe;
        if (r > 0.001) {
          const factor = (scaleR * radius) / r;
          vx *= factor;
          vz *= factor;
        }

        if (normY > 0.97) {
          const centerDist = Math.hypot(vx, vz) / radius;
          const mound = (1 - smoothstep(0.15, 0.95, centerDist)) * (radius * (isJagged ? 0.18 : 0.14));
          vy = depth * 0.5 + mound + Math.sin(vx * 0.18 + p1) * (isJagged ? 1.4 : 0.85);
        } else if (normY < 0.78) {
          vy += (Math.sin(angle * 4 + normY * 9) * (isJagged ? 2.4 : 1.4) + Math.cos(angle * 7 - normY * 6) * 0.9) * (1 - normY);
        }

        pos.setXYZ(i, vx, vy, vz);

        if (normY > 0.86) {
          const sunMix = clamp(0.45 + (vx * cfg.sunDir.x + vz * cfg.sunDir.z) / (radius * 1.6), 0, 1);
          cTmp.copy(topBase).lerp(topSun, sunMix * 0.65);
        } else if (normY > 0.64) {
          cTmp.copy(cliffA).lerp(cliffB, (0.86 - normY) / 0.22);
        } else {
          cTmp.copy(cliffB).lerp(cliffC, clamp(1 - normY / 0.64, 0, 1));
        }
        colors.push(cTmp.r, cTmp.g, cTmp.b);
      }

      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      flatGeo = geo.toNonIndexed();
      flatGeo.computeVertexNormals();
      geo.dispose();
    }

    const islandMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: cfg.skyType === 'psychedelic' ? 0.68 : 0.86,
      metalness: cfg.islandShape === 'asteroid' ? 0.16 : 0.04,
      flatShading: true
    });

    const mesh = new THREE.Mesh(flatGeo, islandMat);
    mesh.position.y = cfg.islandShape === 'asteroid' ? -radius * 0.35 : -depth * 0.5;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Optional Glowing Sky-Pools & Animated Waterfalls / Lava-falls / Prism-falls
    if (pal.hasPools && radius >= 28 && rand() < 0.55) {
      const poolRadius = radius * 0.34;
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(poolRadius, 12),
        new THREE.MeshStandardMaterial({
          color: pal.poolColor,
          emissive: pal.poolEmissive,
          emissiveIntensity: cfg.skyType === 'volcanic' ? 1.25 : 0.55,
          roughness: 0.14,
          metalness: 0.18
        })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(radius * 0.12, radius * 0.11, -radius * 0.06);
      group.add(pool);

      const wfAngle = rand() * Math.PI * 2;
      const wfHeight = depth * 1.55 + 24;
      const wfUniforms = {
        uTime: { value: 0 },
        uOffset: { value: rand() * 10 },
        uColA: { value: new THREE.Vector3(...pal.wfColorA) },
        uColB: { value: new THREE.Vector3(...pal.wfColorB) }
      };
      const wfMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: wfUniforms,
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uOffset;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            p.z += sin(uv.y * 10.0 + uTime * 3.5 + uOffset) * 0.65 * (1.0 - uv.y);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOffset;
          uniform vec3 uColA;
          uniform vec3 uColB;
          varying vec2 vUv;
          void main() {
            float streak = sin(vUv.x * 18.0 + sin(vUv.y * 8.0 + uTime * 3.2 + uOffset)) * 0.5 + 0.5;
            float flow = sin(vUv.y * 22.0 + uTime * 7.5 + uOffset) * 0.5 + 0.5;
            float edgeFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
            float bottomFade = smoothstep(0.0, 0.36, vUv.y);
            float topFade = 1.0 - smoothstep(0.9, 1.0, vUv.y);
            vec3 col = mix(uColA, uColB, flow * 0.55 + streak * 0.35);
            float alpha = edgeFade * bottomFade * topFade * (0.52 + flow * 0.3);
            gl_FragColor = vec4(col, alpha);
          }
        `
      });
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.16, wfHeight, 2, 12), wfMat);
      wf.position.set(Math.cos(wfAngle) * radius * 0.88, -wfHeight * 0.5 + 1.5, Math.sin(wfAngle) * radius * 0.88);
      wf.rotation.y = -wfAngle + Math.PI * 0.5;
      group.add(wf);
      this.waterfalls.push(wfUniforms);
    }

    // Orbiting satellite rock chunks / asteroid fragments
    const rockCount = 2 + Math.floor(rand() * 3);
    for (let rIdx = 0; rIdx < rockCount; rIdx++) {
      const ra = rand() * Math.PI * 2;
      const rDist = radius * (0.55 + rand() * 0.55);
      const rSize = 1.8 + rand() * (radius * 0.12);
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rSize, 0),
        new THREE.MeshStandardMaterial({
          color: rIdx % 2 === 0 ? pal.cliffA : pal.cliffB,
          roughness: 0.9,
          flatShading: true
        })
      );
      const baseRy = -depth * (0.42 + rand() * 0.62);
      rock.position.set(Math.cos(ra) * rDist, baseRy, Math.sin(ra) * rDist);
      rock.scale.set(1.1, 0.7 + rand() * 0.85, 1.0);
      rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      group.add(rock);
      this.floatingRocks.push({
        mesh: rock,
        baseY: baseRy,
        phase: rand() * Math.PI * 2,
        amp: 0.8 + rand() * 1.4,
        speed: 0.5 + rand() * 0.5
      });
    }

    // Queue realm-specific flora / crystals / dead trees / obelisks on the island top!
    const propCount = Math.floor(radius * (cfg.floraType === 'deadTrees' ? 0.25 : 0.4));
    for (let t = 0; t < propCount; t++) {
      const ta = rand() * Math.PI * 2;
      const td = Math.sqrt(rand()) * radius * 0.72;
      const tx = Math.cos(ta) * td;
      const tz = Math.sin(ta) * td;
      if (pal.hasPools && radius >= 28 && Math.hypot(tx - radius * 0.12, tz + radius * 0.06) < radius * 0.42) continue;
      const moundY =
        cfg.islandShape === 'asteroid'
          ? radius * 0.12 * (1 - td / radius)
          : (1 - smoothstep(0.15, 0.95, td / radius)) * (radius * 0.13);

      floraPlacements.push({
        x: cx + tx,
        y: cy + moundY - 0.35,
        z: cz + tz,
        scale: 0.8 + rand() * 1.2,
        rotY: rand() * Math.PI * 2,
        tilt: (rand() - 0.5) * 0.24,
        variant: rand(),
        colorIdx: Math.floor(rand() * cfg.floraColors.length)
      });
    }

    this.root.add(group);
    this.islandColliders.push({
      x: cx,
      y: cfg.islandShape === 'asteroid' ? cy - radius * 0.35 : cy - depth * 0.36,
      z: cz,
      rx: radius * (cfg.islandShape === 'asteroid' ? 0.88 : 0.98),
      ry: cfg.islandShape === 'asteroid' ? radius * 0.7 : depth * 0.52 + 2.5,
      rz: radius * (cfg.islandShape === 'asteroid' ? 0.88 : 0.98)
    });
  }

  _buildFloraInstances(cfg, placements) {
    if (placements.length === 0) return;
    const dummy = new THREE.Object3D();
    const cols = cfg.floraColors.map((h) => new THREE.Color(h));

    if (cfg.floraType === 'trees') {
      // Sunlit Sanctuary: Realistic Layered Pine/Cedar Conifers + Branching Broadleaf Canopy Trees
      const cyp = placements.filter((p) => p.variant < 0.52);
      const can = placements.filter((p) => p.variant >= 0.52);

      const barkTex = createBarkTexture();
      const leafTex = createLeafCanopyTexture();

      const barkMat = new THREE.MeshStandardMaterial({
        color: 0x7b5c49,
        map: barkTex,
        roughness: 0.92,
        metalness: 0.02
      });

      const foliageMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: leafTex,
        bumpMap: leafTex,
        bumpScale: 0.14,
        roughness: 0.84,
        metalness: 0.02
      });

      // Helper: color vertices darker at bottom/interior and sunlit warm on upper outer crown
      const paintFoliageAO = (geo, yMin, yMax) => {
        const p = geo.attributes.position;
        const cArr = new Float32Array(p.count * 3);
        const span = Math.max(0.01, yMax - yMin);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i);
          const y = p.getY(i);
          const z = p.getZ(i);
          const hT = clamp((y - yMin) / span, 0, 1);
          const rT = clamp(Math.hypot(x, z) / 3.4, 0, 1);
          const shade = 0.56 + hT * 0.44 + rT * 0.12;
          cArr[i * 3] = Math.min(1.12, shade * (0.98 + hT * 0.08));
          cArr[i * 3 + 1] = Math.min(1.12, shade * (1.0 + hT * 0.05));
          cArr[i * 3 + 2] = Math.min(1.06, shade * 0.92);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
        return geo;
      };

      // A) Realistic Pine / Cedar Conifer: flared tapered trunk + 5 overlapping scalloped drooping frond tiers
      const pineTrunkParts = [];
      const ptBase = new THREE.CylinderGeometry(0.2, 0.56, 5.2, 8, 5);
      ptBase.translate(0, 2.5, 0);
      const ptPos = ptBase.attributes.position;
      for (let i = 0; i < ptPos.count; i++) {
        const y = ptPos.getY(i);
        const rootFlare = y < 0.9 ? 1.0 + (0.9 - y) * 0.45 : 1.0;
        ptPos.setX(i, ptPos.getX(i) * rootFlare + Math.sin(y * 0.65) * 0.12);
        ptPos.setZ(i, ptPos.getZ(i) * rootFlare + Math.cos(y * 0.52) * 0.09);
      }
      ptBase.computeVertexNormals();
      pineTrunkParts.push(ptBase);
      const pineTrunkGeo = mergeLocalGeometries(pineTrunkParts);

      const pineCanopyParts = [];
      const tierSpecs = [
        { y: 2.8, r: 2.55, h: 2.35, lobes: 7 },
        { y: 4.3, r: 2.25, h: 2.25, lobes: 7 },
        { y: 5.7, r: 1.85, h: 2.1,  lobes: 6 },
        { y: 7.0, r: 1.4,  h: 1.9,  lobes: 6 },
        { y: 8.2, r: 0.88, h: 1.75, lobes: 5 }
      ];
      tierSpecs.forEach((ts, tIdx) => {
        const cone = new THREE.ConeGeometry(ts.r, ts.h, 14, 3);
        const cp = cone.attributes.position;
        for (let i = 0; i < cp.count; i++) {
          const x = cp.getX(i);
          const y = cp.getY(i);
          const z = cp.getZ(i);
          const ang = Math.atan2(z, x);
          const rad = Math.hypot(x, z);
          const fracDown = clamp(0.5 - y / ts.h, 0, 1);
          const scallop = 1.0 + Math.sin(ang * ts.lobes + tIdx * 1.4) * 0.2 * fracDown;
          const droop = -Math.pow(fracDown, 1.5) * 0.48 * (rad / Math.max(0.1, ts.r));
          cp.setXYZ(i, x * scallop, y + droop + ts.y, z * scallop);
        }
        cone.computeVertexNormals();
        paintFoliageAO(cone, 1.6, 9.4);
        pineCanopyParts.push(cone);
      });
      const cypGeo = mergeLocalGeometries(pineCanopyParts);

      // B) Realistic Broadleaf Oak / Blossom Tree: flared trunk + 4 forked primary boughs + 8 organic leaf clusters
      const oakTrunkParts = [];
      const otMain = new THREE.CylinderGeometry(0.32, 0.68, 4.2, 8, 5);
      otMain.translate(0, 2.0, 0);
      const otPos = otMain.attributes.position;
      for (let i = 0; i < otPos.count; i++) {
        const y = otPos.getY(i);
        const flare = y < 1.0 ? 1.0 + (1.0 - y) * 0.55 : 1.0;
        otPos.setX(i, otPos.getX(i) * flare + Math.sin(y * 0.7) * 0.18);
        otPos.setZ(i, otPos.getZ(i) * flare + Math.cos(y * 0.6) * 0.14);
      }
      otMain.computeVertexNormals();
      oakTrunkParts.push(otMain);

      const boughAngles = [0.2, 1.75, 3.35, 4.9];
      boughAngles.forEach((ba, bi) => {
        const bough = new THREE.CylinderGeometry(0.11, 0.25, 2.7, 6, 2);
        bough.translate(0, 1.35, 0);
        bough.rotateZ(0.58 + (bi % 2) * 0.14);
        bough.rotateY(ba);
        bough.translate(0, 3.25 + (bi % 2) * 0.35, 0);
        oakTrunkParts.push(bough);
      });
      const oakTrunkGeo = mergeLocalGeometries(oakTrunkParts);

      const oakCanopyParts = [];
      const clusterSpecs = [
        [0.0,   6.4,  0.0,  2.15, 1.48, 2.05],
        [1.75,  5.35, 0.55, 1.72, 1.24, 1.68],
        [-1.65, 5.5,  0.75, 1.68, 1.28, 1.62],
        [0.45,  5.45,-1.7,  1.65, 1.22, 1.65],
        [-0.85, 5.15,-1.45, 1.5,  1.15, 1.55],
        [1.15,  6.25,-0.9,  1.45, 1.12, 1.48],
        [-1.1,  6.3, -0.45, 1.48, 1.18, 1.42],
        [0.2,   5.0,  1.75, 1.58, 1.15, 1.52]
      ];
      clusterSpecs.forEach(([cx, cy, cz, sx, sy, sz], ci) => {
        const puff = new THREE.IcosahedronGeometry(1, 2);
        const pp = puff.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          const x = pp.getX(i);
          const y = pp.getY(i);
          const z = pp.getZ(i);
          const bump = 1.0 + 0.18 * Math.sin(x * 4.2 + ci) * Math.cos(z * 4.0 - ci * 0.7) + 0.1 * Math.sin(y * 5.0 + x * 3.0);
          // Slightly flatter leafy underside
          const yMod = y < 0 ? y * 0.76 : y;
          pp.setXYZ(i, x * sx * bump + cx, yMod * sy * bump + cy, z * sz * bump + cz);
        }
        puff.computeVertexNormals();
        paintFoliageAO(puff, 3.8, 7.9);
        oakCanopyParts.push(puff);
      });
      const canGeo = mergeLocalGeometries(oakCanopyParts);

      const cypTrunkInst = new THREE.InstancedMesh(pineTrunkGeo, barkMat, Math.max(1, cyp.length));
      const cypInst = new THREE.InstancedMesh(cypGeo, foliageMat, Math.max(1, cyp.length));
      const oakTrunkInst = new THREE.InstancedMesh(oakTrunkGeo, barkMat, Math.max(1, can.length));
      const canInst = new THREE.InstancedMesh(canGeo, foliageMat, Math.max(1, can.length));
      cypTrunkInst.castShadow = true;
      cypInst.castShadow = true;
      oakTrunkInst.castShadow = true;
      canInst.castShadow = true;

      let ci = 0, ki = 0;
      placements.forEach((p) => {
        dummy.position.set(p.x, p.y - 0.15, p.z);
        dummy.rotation.set(p.tilt * 0.35, p.rotY, p.tilt * 0.25);
        dummy.scale.set(p.scale, p.scale * (0.9 + (p.variant % 0.25)), p.scale);
        dummy.updateMatrix();
        const col = cols[p.colorIdx % cols.length];
        if (p.variant < 0.52) {
          cypTrunkInst.setMatrixAt(ci, dummy.matrix);
          cypInst.setMatrixAt(ci, dummy.matrix);
          cypInst.setColorAt(ci, col);
          ci++;
        } else {
          oakTrunkInst.setMatrixAt(ki, dummy.matrix);
          canInst.setMatrixAt(ki, dummy.matrix);
          canInst.setColorAt(ki, col);
          ki++;
        }
      });
      cypTrunkInst.instanceMatrix.needsUpdate = true;
      cypInst.instanceMatrix.needsUpdate = true;
      if (cypInst.instanceColor) cypInst.instanceColor.needsUpdate = true;
      oakTrunkInst.instanceMatrix.needsUpdate = true;
      canInst.instanceMatrix.needsUpdate = true;
      if (canInst.instanceColor) canInst.instanceColor.needsUpdate = true;
      if (cyp.length) this.root.add(cypTrunkInst, cypInst);
      if (can.length) this.root.add(oakTrunkInst, canInst);

    } else if (cfg.floraType === 'mushrooms') {
      // Psychedelic Prism Dreamscape: Giant Bioluminescent Neon Mushrooms!
      const stemGeo = new THREE.CylinderGeometry(0.45, 0.78, 5.4, 7);
      stemGeo.translate(0, 2.7, 0);
      const stemInst = new THREE.InstancedMesh(
        stemGeo,
        new THREE.MeshStandardMaterial({ color: 0xe6d4ff, emissive: 0x3b1b6b, emissiveIntensity: 0.45, roughness: 0.5, flatShading: true }),
        placements.length
      );

      const capGeo = new THREE.ConeGeometry(3.4, 2.4, 9);
      capGeo.translate(0, 5.9, 0);
      const capInst = new THREE.InstancedMesh(
        capGeo,
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x552266, emissiveIntensity: 0.55, roughness: 0.32, flatShading: true }),
        placements.length
      );
      capInst.castShadow = true;

      placements.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.tilt, p.rotY, p.tilt * 0.7);
        dummy.scale.setScalar(p.scale * 1.15);
        dummy.updateMatrix();
        stemInst.setMatrixAt(i, dummy.matrix);
        capInst.setMatrixAt(i, dummy.matrix);
        capInst.setColorAt(i, cols[p.colorIdx % cols.length]);
      });
      stemInst.instanceMatrix.needsUpdate = true;
      capInst.instanceMatrix.needsUpdate = true;
      if (capInst.instanceColor) capInst.instanceColor.needsUpdate = true;
      this.root.add(stemInst, capInst);

    } else if (cfg.floraType === 'deadTrees') {
      // Bleak Ashen Bastion: Realistic Twisted Gnarled Deadwood Trees with Multi-Forked Branches
      const barkTex = createBarkTexture();
      const parts = [];
      const trunk = new THREE.CylinderGeometry(0.16, 0.58, 6.4, 7, 6);
      trunk.translate(0, 3.1, 0);
      const tp = trunk.attributes.position;
      for (let i = 0; i < tp.count; i++) {
        const y = tp.getY(i);
        const flare = y < 1.1 ? 1.0 + (1.1 - y) * 0.6 : 1.0;
        tp.setX(i, tp.getX(i) * flare + Math.sin(y * 0.9) * 0.34);
        tp.setZ(i, tp.getZ(i) * flare + Math.cos(y * 0.75) * 0.24);
      }
      trunk.computeVertexNormals();
      parts.push(trunk);

      const branchSpecs = [
        { rTop: 0.05, rBot: 0.22, len: 3.4, rz: 0.72, ry: 0.4,  y: 3.6 },
        { rTop: 0.04, rBot: 0.19, len: 3.1, rz: 0.85, ry: 2.35, y: 4.2 },
        { rTop: 0.03, rBot: 0.16, len: 2.8, rz: 0.66, ry: 4.2,  y: 4.8 },
        { rTop: 0.025,rBot: 0.12, len: 2.2, rz: 0.52, ry: 1.25, y: 5.5 },
        { rTop: 0.02, rBot: 0.1,  len: 1.9, rz: 0.95, ry: 5.3,  y: 5.2 }
      ];
      branchSpecs.forEach((bs) => {
        const br = new THREE.CylinderGeometry(bs.rTop, bs.rBot, bs.len, 5, 2);
        br.translate(0, bs.len * 0.5, 0);
        br.rotateZ(bs.rz);
        br.rotateY(bs.ry);
        br.translate(Math.sin(bs.y * 0.9) * 0.3, bs.y, Math.cos(bs.y * 0.75) * 0.2);
        parts.push(br);
      });
      const gnarledGeo = mergeLocalGeometries(parts);

      const darkWood = new THREE.MeshStandardMaterial({ color: 0xffffff, map: barkTex, roughness: 0.94 });
      const treeInst = new THREE.InstancedMesh(gnarledGeo, darkWood, placements.length);
      treeInst.castShadow = true;

      placements.forEach((p, i) => {
        dummy.position.set(p.x, p.y - 0.15, p.z);
        dummy.rotation.set(p.tilt, p.rotY, p.tilt * 0.9);
        dummy.scale.setScalar(p.scale * 1.15);
        dummy.updateMatrix();
        treeInst.setMatrixAt(i, dummy.matrix);
        treeInst.setColorAt(i, cols[p.colorIdx % cols.length]);
      });
      treeInst.instanceMatrix.needsUpdate = true;
      if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
      this.root.add(treeInst);

    } else if (cfg.floraType === 'crystals' || cfg.floraType === 'spires' || cfg.floraType === 'celestial') {
      // Interplanetary Glowing Crystals / Volcanic Obsidian Spires / Celestial Golden Obelisks
      const isCrys = cfg.floraType === 'crystals';
      const isCel = cfg.floraType === 'celestial';
      const spireGeo = isCel
        ? new THREE.CylinderGeometry(0.35, 0.85, 8.8, 4)
        : new THREE.ConeGeometry(isCrys ? 1.25 : 1.45, isCrys ? 8.2 : 9.4, isCrys ? 5 : 4);
      spireGeo.translate(0, 4.1, 0);

      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: isCrys ? 0x226688 : isCel ? 0x5c4718 : 0x551806,
        emissiveIntensity: isCrys ? 0.72 : isCel ? 0.45 : 0.35,
        roughness: isCrys ? 0.16 : 0.42,
        metalness: isCrys || isCel ? 0.35 : 0.12,
        flatShading: true
      });
      const inst = new THREE.InstancedMesh(spireGeo, mat, placements.length);
      inst.castShadow = true;

      placements.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(isCel ? 0 : p.tilt * 1.5, p.rotY, isCel ? 0 : p.tilt * 1.5);
        dummy.scale.set(p.scale, p.scale * (0.85 + p.variant * 0.8), p.scale);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        inst.setColorAt(i, cols[p.colorIdx % cols.length]);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this.root.add(inst);
    }
  }

  _buildAllArches(cfg) {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: cfg.archColors.main,
      roughness: cfg.archStyle === 'warpGate' ? 0.32 : 0.82,
      metalness: cfg.archStyle === 'warpGate' || cfg.archStyle === 'marble' ? 0.35 : 0.08,
      flatShading: true
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: cfg.archColors.trim,
      roughness: cfg.archStyle === 'prism' || cfg.archStyle === 'warpGate' ? 0.25 : 0.84,
      metalness: cfg.archStyle === 'warpGate' ? 0.45 : 0.12,
      flatShading: true
    });

    const archPlacements = [
      // Central Sanctuary Hero Arch + Floating Sky Portals
      [0, 14, 0, 0.35, 22, 16, false],
      [76, 48, 22, 1.38, 24, 15, true],
      [-84, 54, -18, 1.48, 24, 15, true],
      [6, 56, 94, 0.05, 25, 16, true],
      [-4, 64, -98, 0.08, 25, 16, true],
      [195, 76, -98, -0.52, 26, 16, true],
      [-202, 82, 92, 0.58, 26, 16, true],
      [98, 112, -238, -0.35, 28, 18, true],
      [-112, 108, 226, 0.42, 28, 18, true],
      [165, 58, 155, -0.78, 25, 15, true],
      [-168, 66, -152, 0.72, 25, 15, true],
      [252, 96, -24, 1.45, 26, 16, true],
      [-255, 92, 26, -1.45, 26, 16, true]
    ];

    const rotAngle = cfg.index * 0.72;
    const cosR = Math.cos(rotAngle);
    const sinR = Math.sin(rotAngle);

    archPlacements.forEach(([ox, y, oz, origRotY, spanRadius, pillarHeight, isFloating]) => {
      const x = isFloating ? ox * cosR - oz * sinR : ox;
      const z = isFloating ? ox * sinR + oz * cosR : oz;
      const rotY = isFloating ? origRotY - rotAngle : origRotY;
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.rotation.y = rotY;

      const runeMat = new THREE.MeshStandardMaterial({
        color: cfg.archColors.rune,
        emissive: cfg.archColors.rune,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.15
      });

      let portalCenterY;

      if (cfg.archStyle === 'warpGate' || cfg.archStyle === 'prism') {
        // Interplanetary Sci-Fi Octagonal Warp Gate / Psychedelic Spinning Crystal Portal!
        const gateR = spanRadius * 1.05;
        portalCenterY = pillarHeight + gateR * 0.2;
        const gateGroup = new THREE.Group();
        gateGroup.position.y = portalCenterY;

        const segs = cfg.archStyle === 'warpGate' ? 8 : 6;
        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(gateR, 1.85, 6, segs), stoneMat);
        const innerRune = new THREE.Mesh(new THREE.TorusGeometry(gateR * 0.86, 0.55, 6, segs * 2), runeMat);
        gateGroup.add(outerRing, innerRune);

        // 4 floating pylon fins around perimeter
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
          const pylon = new THREE.Mesh(new THREE.OctahedronGeometry(3.4, 0), trimMat);
          pylon.scale.set(0.65, 1.9, 0.65);
          pylon.position.set(Math.cos(a) * (gateR + 3.8), Math.sin(a) * (gateR + 3.8), 0);
          pylon.rotation.z = a - Math.PI * 0.5;
          gateGroup.add(pylon);
        }
        group.add(gateGroup);
        this.rotatingProps.push({ obj: gateGroup, speedZ: cfg.archStyle === 'prism' ? 0.22 : 0.12 });
      } else {
        // Architectural Stone / Gothic / Obsidian / Marble Archway
        const thickness = clamp(spanRadius * 0.15, 2.2, 4.2);
        const isGothic = cfg.archStyle === 'gothic';
        portalCenterY = pillarHeight + spanRadius * 0.25;

        [-1, 1].forEach((side) => {
          const px = side * spanRadius;
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(thickness * 0.78, thickness * 1.06, pillarHeight, 6),
            stoneMat
          );
          pillar.position.set(px, pillarHeight * 0.5, 0);
          pillar.castShadow = true;
          group.add(pillar);

          const base = new THREE.Mesh(
            new THREE.CylinderGeometry(thickness * 1.32, thickness * 1.48, thickness * 1.1, 6),
            trimMat
          );
          base.position.set(px, thickness * 0.5, 0);
          group.add(base);

          if (isFloating) {
            const root = new THREE.Mesh(new THREE.ConeGeometry(thickness * 1.38, thickness * 3.1, 6), trimMat);
            root.rotation.x = Math.PI;
            root.position.set(px, -thickness * 1.5, 0);
            group.add(root);
          }
        });

        const segments = 11;
        for (let i = 0; i < segments; i++) {
          const t = (i + 0.5) / segments;
          const angle = t * Math.PI;
          const ax = Math.cos(angle) * spanRadius;
          const archHeightMult = isGothic ? 1.18 + Math.sin(angle) * 0.22 : 0.92;
          const ay = pillarHeight + Math.sin(angle) * spanRadius * archHeightMult;
          const isKeystone = i === Math.floor(segments / 2);

          const block = new THREE.Mesh(
            new THREE.BoxGeometry((Math.PI * spanRadius) / segments * 1.08, thickness * (isKeystone ? 2.2 : 1.55), thickness * 1.55),
            isKeystone ? trimMat : stoneMat
          );
          block.position.set(ax, ay, 0);
          block.rotation.z = angle - Math.PI * 0.5;
          block.castShadow = true;
          group.add(block);
        }

        const runeArc = new THREE.Mesh(
          new THREE.TorusGeometry(spanRadius * 0.89, thickness * 0.14, 6, 22, Math.PI),
          runeMat
        );
        runeArc.position.set(0, pillarHeight, 0);
        if (isGothic) runeArc.scale.set(1, 1.28, 1);
        group.add(runeArc);
      }

      this.root.add(group);
      const portalCenter = new THREE.Vector3(0, portalCenterY, 0)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY)
        .add(new THREE.Vector3(x, y, z));
      const portalNormal = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);

      this.ancientArches.push({
        group,
        runeMat,
        center: portalCenter,
        normal: portalNormal,
        radius: spanRadius * 0.96,
        cooldown: 0,
        glowBoost: 0
      });
    });
  }

  _buildClouds(cfg, rand) {
    const cs = cfg.cloudStyle;
    this.cloudUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: cfg.sunDir.clone() },
      uFogColor: { value: new THREE.Color(cfg.fogColor) },
      uFogDensity: { value: cfg.fogDensity * 0.85 },
      uShadowCol: { value: new THREE.Vector3(...cs.shadowCol) },
      uMidCol: { value: new THREE.Vector3(...cs.midCol) },
      uLitCol: { value: new THREE.Vector3(...cs.litCol) },
      uRimCol: { value: new THREE.Vector3(...cs.rimCol) },
      uOpacity: { value: cs.opacity }
    };

    const cloudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.cloudUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying float vFogDepth;
        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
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
        uniform vec3 uShadowCol;
        uniform vec3 uMidCol;
        uniform vec3 uLitCol;
        uniform vec3 uRimCol;
        uniform float uOpacity;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying float vFogDepth;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        float vnoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          vec3 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), u.x),
              mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), u.x),
              u.y
            ),
            mix(
              mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), u.x),
              mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), u.x),
              u.y
            ),
            u.z
          );
        }

        float cloudFbm(vec3 p) {
          float v = 0.0;
          float a = 0.54;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.06 + vec3(13.1, 7.4, 5.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          // Procedural volumetric 3D FBM cloud billowing & wispy silhouette erosion
          vec3 np = vWorldPos * 0.032 + vec3(uTime * 0.045, uTime * 0.014, -uTime * 0.02);
          float billow = cloudFbm(np);
          float detail = cloudFbm(np * 2.3 + vec3(0.0, 4.1, 0.0));
          float nDotV = abs(dot(N, V));

          // Soft convective cloud density: dense heart, feathery wispy edges (zero hard sphere edges!)
          float softSilhouette = smoothstep(0.08, 0.72, nDotV + (billow - 0.5) * 0.62 + (detail - 0.5) * 0.24);
          if (softSilhouette < 0.02) discard;

          // Realistic cumulus lighting: cool shaded flat underside -> sunlit warm cauliflower domes
          float heightGrad = clamp((vLocalPos.y + 0.55) * 0.75 + (billow - 0.5) * 0.35, 0.0, 1.0);
          float wrapSun = clamp(dot(N, L) * 0.52 + 0.52 + (billow - 0.45) * 0.38, 0.0, 1.0);
          vec3 col = mix(uShadowCol, uMidCol, smoothstep(0.08, 0.78, heightGrad));
          col = mix(col, uLitCol, smoothstep(0.32, 0.92, wrapSun * (0.58 + 0.42 * heightGrad)));

          // Authentic Henyey-Greenstein forward scattering silver-lining around sun-facing cloud rims
          float sunForward = pow(clamp(dot(-V, L), 0.0, 1.0), 6.0);
          float rim = pow(max(0.0, 1.0 - nDotV), 1.8) * (0.55 + 0.45 * billow);
          col += uRimCol * (sunForward * (0.42 + rim * 0.55) + rim * 0.14);

          float nearFade = smoothstep(14.0, 52.0, vFogDepth);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          float alpha = softSilhouette * (0.72 + billow * 0.28) * uOpacity * nearFade * (1.0 - fogFactor * 0.56);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
        }
      `
    });

    // Sculpted flat-bottomed billowing cumulus lobe geometry (not raw smooth spheres!)
    const puffGeo = new THREE.SphereGeometry(1, 22, 14);
    const pp = puffGeo.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      let x = pp.getX(i);
      let y = pp.getY(i);
      let z = pp.getZ(i);
      // Real cumulus clouds have flat condensation bases & billowing cauliflower domes
      if (y < 0) y *= 0.42;
      const dome = 1.0 + 0.16 * Math.sin(x * 3.4 + z * 2.8) * Math.cos(y * 3.1) + 0.08 * Math.sin(z * 5.2 - x * 4.1);
      pp.setXYZ(i, x * dome, y * dome, z * dome);
    }
    puffGeo.computeVertexNormals();

    for (let i = 0; i < cs.count; i++) {
      const group = new THREE.Group();
      const layer = i < cs.count * 0.35 ? 'low' : i < cs.count * 0.72 ? 'mid' : 'high';
      const angle = rand() * Math.PI * 2;
      const dist = 135 + rand() * 540;
      const y = layer === 'low' ? -54 + rand() * 44 : layer === 'mid' ? 44 + rand() * 110 : 175 + rand() * 95;
      group.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);

      // Build layered realistic cumulus bank: flat wide base + central cauliflower towers + soft flanking wisps
      const puffCount = 9 + Math.floor(rand() * 5);
      const baseScale = layer === 'high' ? 19 + rand() * 18 : 13 + rand() * 14;
      for (let p = 0; p < puffCount; p++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        const t = p / (puffCount - 1) - 0.5; // -0.5 .. +0.5
        const isTower = p < 3;
        const spreadX = isTower ? (rand() - 0.5) * baseScale * 1.15 : t * baseScale * 3.8 + (rand() - 0.5) * baseScale * 0.6;
        const spreadZ = (rand() - 0.5) * baseScale * (isTower ? 0.95 : 1.7);
        const liftY = isTower
          ? baseScale * (0.34 + rand() * 0.42)
          : (0.45 - Math.abs(t)) * baseScale * 0.45 + (rand() - 0.5) * baseScale * 0.14;
        const sMult = isTower ? 0.92 + rand() * 0.45 : 0.62 + (0.5 - Math.abs(t)) * 0.65 + rand() * 0.28;

        puff.position.set(spreadX, liftY, spreadZ);
        puff.rotation.y = rand() * Math.PI * 2;
        puff.scale.set(
          baseScale * sMult * (1.05 + rand() * 0.35),
          baseScale * sMult * (isTower ? 0.78 + rand() * 0.25 : 0.44 + rand() * 0.22),
          baseScale * sMult * (0.95 + rand() * 0.35)
        );
        group.add(puff);
      }
      group.rotation.y = rand() * Math.PI * 2;
      this.root.add(group);
      this.clouds.push({ group, speed: (1.5 + rand() * 2.6) * cs.speedMult });
    }
  }

  _buildWindRibbons(cfg, rand) {
    this.windRibbonUniforms = {
      uTime: { value: 0 },
      uColA: { value: new THREE.Vector3(...cfg.windRingColors.a) },
      uColB: { value: new THREE.Vector3(...cfg.windRingColors.b) }
    };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.windRibbonUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute float aSeed;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          vUv = uv;
          vSeed = aSeed;
          vec3 p = position;
          p.y += sin(uv.x * 7.5 - uTime * 2.4 + aSeed * 12.0) * 1.9;
          p.z += cos(uv.x * 5.2 - uTime * 1.8 + aSeed * 9.0) * 1.4;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColA;
        uniform vec3 uColB;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          float phase = fract(vUv.x - uTime * 0.22 + vSeed);
          float pulse = smoothstep(0.0, 0.22, phase) * (1.0 - smoothstep(0.28, 0.75, phase));
          float ends = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
          float across = sin(vUv.y * 3.14159);
          vec3 col = mix(uColA, uColB, vUv.x);
          gl_FragColor = vec4(col, pulse * ends * across * 0.34);
        }
      `
    });

    for (let i = 0; i < 28; i++) {
      const geo = new THREE.PlaneGeometry(55 + rand() * 65, 1.35 + rand() * 0.9, 24, 1);
      geo.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(rand()), 1));
      const mesh = new THREE.Mesh(geo, mat);
      const a = rand() * Math.PI * 2;
      const d = 45 + rand() * 340;
      mesh.position.set(Math.cos(a) * d, 12 + rand() * 145, Math.sin(a) * d);
      mesh.rotation.y = rand() * Math.PI * 2;
      mesh.rotation.x = (rand() - 0.5) * 0.35;
      this.root.add(mesh);
    }
  }

  _buildWindRings(cfg) {
    const specs = [
      [58, 36, -68, 0.65, 0.08],
      [-62, 44, -84, -0.58, 0.1],
      [-92, 34, 48, 0.95, -0.05],
      [88, 42, 72, -0.82, 0.06],
      [0, 52, -135, 0.0, 0.14],
      [28, 32, 128, 0.22, -0.04],
      [158, 58, -14, 1.52, 0.12],
      [-158, 66, -32, -1.42, 0.1],
      [182, 82, 152, -0.78, 0.15],
      [-196, 86, -138, 0.72, 0.15],
      [126, 98, -162, 0.48, 0.18],
      [-136, 78, 162, -0.62, 0.12],
      [252, 68, -68, 1.24, 0.05],
      [-262, 74, 44, -1.28, 0.08],
      [12, 118, -242, 0.05, 0.16],
      [-22, 92, 232, -0.1, 0.12],
      [84, 134, 42, 1.15, 0.08],
      [-86, 130, -48, -1.1, 0.08]
    ];

    const wispGeo = new THREE.ConeGeometry(0.65, 3.2, 4);
    const wispMat = new THREE.MeshBasicMaterial({
      color: cfg.windRingColors.wisp,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const rotAngle = cfg.index * 0.72;
    const cosR = Math.cos(rotAngle);
    const sinR = Math.sin(rotAngle);

    specs.forEach(([ox, y, oz, origRotY, pitchX]) => {
      const x = ox * cosR - oz * sinR;
      const z = ox * sinR + oz * cosR;
      const rotY = origRotY - rotAngle;
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.rotation.set(pitchX, rotY, 0, 'YXZ');

      const ringRadius = 14.5;
      const uniforms = {
        uTime: { value: 0 },
        uBoostGlow: { value: 0 },
        uColA: { value: new THREE.Vector3(...cfg.windRingColors.a) },
        uColB: { value: new THREE.Vector3(...cfg.windRingColors.b) }
      };
      const swirlMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uBoostGlow;
          uniform vec3 uColA;
          uniform vec3 uColB;
          varying vec2 vUv;
          void main() {
            float swirl1 = sin(vUv.x * 25.1327 - uTime * 5.2 + vUv.y * 6.2831) * 0.5 + 0.5;
            float swirl2 = sin(vUv.x * 12.566 + uTime * 3.4 - vUv.y * 12.566) * 0.5 + 0.5;
            float band = smoothstep(0.18, 0.9, swirl1 * 0.7 + swirl2 * 0.45);
            vec3 col = mix(uColA, uColB, swirl2) + vec3(0.45) * uBoostGlow;
            gl_FragColor = vec4(col, 0.28 + band * 0.52 + uBoostGlow * 0.35);
          }
        `
      });

      const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, 0.68, 8, 40), swirlMat);
      const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(ringRadius * 0.84, 0.34, 6, 34), swirlMat);
      innerTorus.position.z = 1.6;

      const wisps = new THREE.Group();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const w = new THREE.Mesh(wispGeo, wispMat);
        w.position.set(Math.cos(a) * (ringRadius + 1.4), Math.sin(a) * (ringRadius + 1.4), 0);
        w.rotation.z = a;
        wisps.add(w);
      }

      group.add(outerTorus, innerTorus, wisps);
      this.root.add(group);
      this.windRings.push({
        group,
        wisps,
        uniforms,
        position: new THREE.Vector3(x, y, z),
        radius: ringRadius,
        cooldown: 0
      });
    });
  }

  _buildWeatherParticles(cfg, rand) {
    const isRain = cfg.weatherType === 'ashRain';
    const isEmber = cfg.weatherType === 'embers';
    const isPrism = cfg.weatherType === 'prismSparks';
    const count = isRain ? 720 : 480;
    const box = 260;

    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * box;
      positions[i * 3 + 1] = (rand() - 0.5) * box * 0.7;
      positions[i * 3 + 2] = (rand() - 0.5) * box;
      seeds[i] = rand() * 6.2831;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    this.weatherUniforms = {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Vector3(...cfg.weatherColor) },
      uMode: { value: isRain ? 1 : isEmber ? 2 : isPrism ? 3 : 0 }
    };

    const points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: this.weatherUniforms,
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uCenter;
          uniform float uMode;
          attribute float aSeed;
          varying float vAlpha;
          varying float vSeed;
          void main() {
            vSeed = aSeed;
            vec3 offset = position;
            if (uMode > 0.5 && uMode < 1.5) {
              // Bleak falling silver rain & drifting ash!
              offset.y -= uTime * 36.0;
              offset.x += uTime * 11.0;
            } else if (uMode > 1.5 && uMode < 2.5) {
              // Volcanic rising glowing embers!
              offset.y += uTime * 16.0;
              offset.x += sin(uTime * 1.4 + aSeed) * 8.0;
            } else {
              // Gentle floating pollen / prism sparks / starlight dust
              offset.x += sin(uTime * 0.4 + aSeed) * 6.5;
              offset.y += cos(uTime * 0.32 + aSeed * 1.4) * 4.5;
            }
            vec3 box = vec3(260.0, 180.0, 260.0);
            vec3 rel = mod(offset - uCenter + box * 0.5, box) - box * 0.5;
            vec3 wp = uCenter + rel;
            float distFade = 1.0 - smoothstep(75.0, 128.0, length(rel));
            vAlpha = distFade * (0.45 + 0.55 * sin(uTime * 2.4 + aSeed * 3.0));
            vec4 mv = modelViewMatrix * vec4(wp, 1.0);
            gl_PointSize = clamp((uMode > 0.5 && uMode < 1.5 ? 210.0 : 250.0) / max(10.0, -mv.z), 2.0, 7.5);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uMode;
          varying float vAlpha;
          varying float vSeed;
          void main() {
            vec2 p = gl_PointCoord - vec2(0.5);
            float soft;
            if (uMode > 0.5 && uMode < 1.5) {
              // Slanted raindrop streak
              float streak = length(vec2(p.x * 3.4 - p.y * 0.9, p.y));
              soft = 1.0 - smoothstep(0.1, 0.52, streak);
            } else {
              soft = 1.0 - smoothstep(0.08, 0.5, length(p));
            }
            vec3 col = uColor;
            if (uMode > 2.5) {
              // Multicolor iridescent psychedelic sparks!
              col = 0.55 + 0.45 * cos(vSeed * 3.0 + vec3(0.0, 2.094, 4.188));
            }
            gl_FragColor = vec4(col, soft * vAlpha * 0.65);
          }
        `
      })
    );
    points.frustumCulled = false;
    this.root.add(points);
  }

  _buildThermalColumns(cfg) {
    const isMagma = cfg.mechanics.type === 'magmaThermals';
    this.thermalUniforms = {
      uTime: { value: 0 },
      uColA: { value: new THREE.Vector3(...(isMagma ? [1.0, 0.44, 0.14] : [1.0, 0.94, 0.72])) },
      uColB: { value: new THREE.Vector3(...(isMagma ? [1.0, 0.86, 0.36] : [0.68, 0.96, 0.95])) }
    };

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.thermalUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColA;
        uniform vec3 uColB;
        varying vec2 vUv;
        void main() {
          float spiral1 = sin(vUv.x * 18.8495 - vUv.y * 16.0 - uTime * 3.8) * 0.5 + 0.5;
          float spiral2 = sin(vUv.x * 12.566 + vUv.y * 10.0 - uTime * 2.6) * 0.5 + 0.5;
          float ribbons = smoothstep(0.58, 0.94, spiral1 * 0.65 + spiral2 * 0.45);
          float vFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
          vec3 col = mix(uColA, uColB, vUv.y);
          gl_FragColor = vec4(col, ribbons * vFade * 0.34);
        }
      `
    });

    const rotAngle = cfg.index * 0.72;
    const cosR = Math.cos(rotAngle);
    const sinR = Math.sin(rotAngle);
    const spots = [
      [54, -40, 140, 22, 46],
      [-58, -40, 145, 22, -52],
      [148, -35, 155, 24, 34],
      [-148, -35, 155, 24, -44],
      [22, -40, 165, 24, -145],
      [-28, -40, 155, 24, 145],
      [235, -30, 175, 26, -110],
      [-235, -30, 175, 26, 118]
    ];

    const colGeo = new THREE.CylinderGeometry(1.0, 0.72, 1.0, 18, 1, true);
    spots.forEach(([ox, yMin, yMax, radius, oz]) => {
      const x = ox * cosR - oz * sinR;
      const z = ox * sinR + oz * cosR;
      const h = yMax - yMin;
      const mesh = new THREE.Mesh(colGeo, mat);
      mesh.position.set(x, yMin + h * 0.5, z);
      mesh.scale.set(radius, h, radius);
      this.root.add(mesh);
      this.thermals.push({ x, z, yMin, yMax, radius, lift: isMagma ? 46 : 34 });
    });
  }

  isClearOfIslands(x, y, z, pad) {
    for (let i = 0; i < this.islandColliders.length; i++) {
      const c = this.islandColliders[i];
      const dx = (x - c.x) / (c.rx + pad);
      const dy = (y - c.y) / (c.ry + pad);
      const dz = (z - c.z) / (c.rz + pad);
      if (dx * dx + dy * dy + dz * dz < 1.0) return false;
    }
    return true;
  }

  update(dt, elapsed, birdPos, sunLight, sound, camera) {
    if (!this.levelCfg) return;
    if (this.skyMat) this.skyMat.uniforms.uTime.value = elapsed;
    if (this.seaUniforms) this.seaUniforms.uTime.value = elapsed;
    if (this.cloudUniforms) this.cloudUniforms.uTime.value = elapsed;
    if (this.windRibbonUniforms) this.windRibbonUniforms.uTime.value = elapsed;
    if (this.thermalUniforms) this.thermalUniforms.uTime.value = elapsed;
    if (this.weatherUniforms) {
      this.weatherUniforms.uTime.value = elapsed;
      this.weatherUniforms.uCenter.value.copy(birdPos);
    }

    for (let i = 0; i < this.waterfalls.length; i++) {
      this.waterfalls[i].uTime.value = elapsed;
    }

    for (let i = 0; i < this.floatingRocks.length; i++) {
      const fr = this.floatingRocks[i];
      fr.mesh.position.y = fr.baseY + Math.sin(elapsed * fr.speed + fr.phase) * fr.amp;
      fr.mesh.rotation.y += dt * 0.08;
    }

    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 720) c.group.position.x = -720;
    }

    // Back-to-front cloud draw-order sorting every few frames for smooth cloud fly-throughs
    this._cloudSortTick++;
    if (camera && this.clouds.length > 0 && this._cloudSortTick % 6 === 0) {
      const cp = camera.position;
      for (let i = 0; i < this.clouds.length; i++) {
        this.clouds[i]._distSq = this.clouds[i].group.position.distanceToSquared(cp);
      }
      this.clouds.sort((a, b) => b._distSq - a._distSq);
      for (let i = 0; i < this.clouds.length; i++) {
        const ord = 10 + i;
        const ch = this.clouds[i].group.children;
        for (let k = 0; k < ch.length; k++) ch[k].renderOrder = ord;
      }
    }

    for (let i = 0; i < this.rotatingProps.length; i++) {
      const rp = this.rotatingProps[i];
      if (rp.speedY) rp.obj.rotation.y += rp.speedY * dt;
      if (rp.speedZ) rp.obj.rotation.z += rp.speedZ * dt;
    }

    // Bleak Storm Level: Living Crosswind Gusts & Periodic Distant Lightning!
    if (this.levelCfg.mechanics && this.levelCfg.mechanics.type === 'stormWinds') {
      const wave = Math.sin(elapsed * 0.42) * 0.5 + 0.5;
      this.stormGustStrength = smoothstep(0.35, 0.95, wave);
      const windAngle = Math.sin(elapsed * 0.11) * 1.1;
      this.stormGustDir.set(Math.cos(windAngle), 0, Math.sin(windAngle)).normalize();
    } else {
      this.stormGustStrength = 0;
    }

    if (this.levelCfg.audio && this.levelCfg.audio.lightning && this.skyMat) {
      this.nextLightningIn -= dt;
      if (this.nextLightningIn <= 0) {
        this.lightningIntensity = 1.0;
        this.nextLightningIn = 5.5 + Math.random() * 8.5;
        if (sound) sound.playDistantThunder();
      }
      this.lightningIntensity = damp(this.lightningIntensity, 0, 5.5, dt);
      const flicker = this.lightningIntensity * (0.7 + 0.3 * Math.sin(elapsed * 55));
      this.skyMat.uniforms.uLightning.value = flicker;
      sunLight.intensity = this.levelCfg.lights.sunInt + flicker * 2.1;
    }
  }
}

  G.LevelWorld = LevelWorld;
})(window.GaleGame = window.GaleGame || {});
