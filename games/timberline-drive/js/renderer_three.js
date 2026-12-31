// Timberline Drive - Three.js r168 Real 3D PBR Models & Photorealistic Forest Renderer
// Loads real CC0 GLB vehicles (split into spinning/steering wheels + live-paintable clearcoat chassis)
// and renders multi-layer PBR splat terrain, botanical multi-species 3D trees, swaying understory & flowing creek.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { createEnvironmentTextures } from './env_textures.js';
import {
  buildTerrainMesh,
  buildMountainRing,
  buildForestTrees,
  buildUnderstory,
  buildWorldStructures
} from './forest_builder.js';
import { RealWorldModels } from './real_world_models.js';

const T = (window.Timberline = window.Timberline || {});
const M = T.Math;

// =========================================================================
// PROCEDURAL SKY DOME SHADER (Golden Hour / Misty / Autumn / Starry Midnight)
// =========================================================================
const SKY_VS = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FS = `
  varying vec3 vDir;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform float uNightMix;
  uniform float uTime;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    // Quintic smoothstep for silky cloud contours!
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  // 5-Octave Octave-Rotated FBM for volumetric billowing clouds & cirrus wisps!
  float cloudFbm(vec2 p) {
    float v = 0.0;
    float a = 0.50;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    v += a * vnoise(p); p = rot * p * 2.04 + vec2(17.3, -11.7); a *= 0.50;
    v += a * vnoise(p); p = rot * p * 2.06 + vec2(-9.1, 21.4);  a *= 0.50;
    v += a * vnoise(p); p = rot * p * 2.03 + vec2(13.7, 7.9);   a *= 0.50;
    v += a * vnoise(p); p = rot * p * 2.05 + vec2(-15.2, -8.3); a *= 0.50;
    v += a * vnoise(p);
    return v / 0.96875;
  }

  void main() {
    vec3 dir = normalize(vDir);
    vec3 sunD = normalize(uSunDir);
    float elev = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uSkyHorizon, uSkyTop, pow(elev, 0.55));

    // Atmospheric Mie forward-scattering halo + crisp solar/lunar disc
    float sunDot = max(dot(dir, sunD), 0.0);
    col += uSunColor * pow(sunDot, 6.0) * (0.40 - 0.22 * uNightMix);
    col += uSunColor * pow(sunDot, 36.0) * (0.55 - 0.30 * uNightMix);
    float disc = smoothstep(0.9968, 0.9990, sunDot);
    col = mix(col, uSunColor * 1.65 + vec3(0.25), disc);

    // Midnight Woods: subtle procedural Milky Way FBM band + multi-brightness twinkling starfield!
    if (uNightMix > 0.05 && dir.y > 0.04) {
      float mwN = cloudFbm(dir.xz * 2.4 + vec2(3.1, -1.7));
      float mwBand = smoothstep(0.45, 0.85, mwN) * smoothstep(0.06, 0.45, dir.y) * (1.0 - abs(dir.x - dir.z * 0.6));
      col += vec3(0.07, 0.10, 0.18) * max(0.0, mwBand) * uNightMix;

      vec2 sp = floor((dir.xz / (dir.y + 0.35)) * 135.0);
      float r = hash21(sp);
      if (r > 0.985) {
        float tw = 0.62 + 0.38 * sin(uTime * 3.2 + r * 110.0);
        vec3 starTint = mix(vec3(0.82, 0.90, 1.0), vec3(1.0, 0.92, 0.78), fract(r * 47.3));
        col += starTint * uNightMix * tw * smoothstep(0.04, 0.22, dir.y);
      }
    }

    // Domain-Warped Volumetric Cumulus Clouds + High-Altitude Cirrus Streaks with Sun Silver-Lining!
    if (dir.y > 0.025) {
      vec2 baseP = dir.xz / (dir.y + 0.22);
      vec2 drift = vec2(uTime * 0.0085, uTime * 0.0032);
      vec2 cp = baseP * 1.15 + drift;

      // Subtle domain warp for organic curling cumulus edges
      vec2 cWarp = vec2(vnoise(cp * 1.3 + vec2(4.2, -2.1)), vnoise(cp * 1.3 + vec2(-3.8, 6.4))) - 0.5;
      float density = cloudFbm(cp + cWarp * 0.42);
      // Sample offset toward the sun for directional self-shadowing & sunlit golden cloud rims!
      float sunOcc = cloudFbm(cp + cWarp * 0.42 + sunD.xz * 0.14);
      float lit = clamp(0.55 + (density - sunOcc) * 3.6 + pow(sunDot, 5.0) * 0.38, 0.0, 1.0);

      float horizonFade = smoothstep(0.025, 0.24, dir.y);
      float cm = smoothstep(0.49, 0.77, density) * horizonFade;

      // High-altitude wispy cirrus streaks drifting slightly faster above cumulus layer
      vec2 cirP = baseP * vec2(0.75, 2.15) + drift * 1.65 + vec2(5.2, -3.4);
      float cir = smoothstep(0.58, 0.84, cloudFbm(cirP)) * horizonFade * 0.34;

      vec3 dayBase = mix(uSkyTop * 0.72 + vec3(0.18), uSkyHorizon * 0.92, 0.55);
      vec3 dayLit  = mix(vec3(1.0, 0.98, 0.95), uSunColor * 1.18, 0.48);
      vec3 cloudDay = mix(dayBase, dayLit, lit);
      // Silver lining edge glow when clouds pass near sun!
      cloudDay += uSunColor * pow(sunDot, 10.0) * (1.0 - cm * 0.55) * 0.55;

      vec3 cloudNight = mix(vec3(0.07, 0.10, 0.17), vec3(0.19, 0.25, 0.38), lit);
      vec3 cCol = mix(cloudDay, cloudNight, uNightMix);

      col = mix(col, mix(uSkyHorizon, vec3(1.0), 0.72) * (1.0 - 0.72 * uNightMix), cir * (1.0 - cm * 0.7));
      col = mix(col, cCol, cm * (0.78 - 0.32 * uNightMix));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Helper: RGB (0..255) -> HSV (h in 0..360, s in 0..1, v in 0..1)
function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const diff = mx - mn;
  let h = 0;
  if (diff > 1e-5) {
    if (mx === r) h = 60 * (((g - b) / diff) % 6);
    else if (mx === g) h = 60 * ((b - r) / diff + 2);
    else h = 60 * ((r - g) / diff + 4);
    if (h < 0) h += 360;
  }
  const s = mx > 1e-5 ? diff / mx : 0;
  return [h, s, mx];
}

// Precompute body paint mask + original pixel cache for fast real-time car repainting!
function extractPaintData(origTexture, paintKey) {
  const img = origTexture && origTexture.image;
  if (!img) return null;
  const sz = 512;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = sz; srcCanvas.height = sz;
  const sctx = srcCanvas.getContext('2d');
  sctx.drawImage(img, 0, 0, sz, sz);
  const origPixels = sctx.getImageData(0, 0, sz, sz).data;

  // Working output canvas + crisp paint-mask DataTexture for shader liveries!
  const outCanvas = document.createElement('canvas');
  outCanvas.width = sz; outCanvas.height = sz;
  const octx = outCanvas.getContext('2d');
  const outImgData = octx.createImageData(sz, sz);

  const maskBytes = new Uint8Array(sz * sz * 4);
  const maskFloat = new Float32Array(sz * sz);

  const hc = paintKey.hueCenter;
  const hs = paintKey.hueSpread;
  const minS = paintKey.minSat;
  const minV = paintKey.minVal;
  const maxV = paintKey.maxVal;

  for (let i = 0; i < sz * sz; i++) {
    const p = i * 4;
    const r = origPixels[p], g = origPixels[p + 1], b = origPixels[p + 2];
    const [h, s, v] = rgbToHsv(r, g, b);

    let dh = Math.abs(h - hc);
    if (dh > 180) dh = 360 - dh;

    let w = 0;
    if (dh < hs && s > minS * 0.72 && v > minV && v < maxV) {
      const hw = 1 - M.smoothstep(hs * 0.55, hs, dh);
      const sw = M.smoothstep(minS * 0.72, minS * 1.45, s);
      const vw = M.smoothstep(minV, minV + 0.12, v);
      w = hw * sw * vw;
    }
    maskFloat[i] = w;
    const mb = Math.round(w * 255);
    maskBytes[p] = mb;
    maskBytes[p + 1] = mb;
    maskBytes[p + 2] = mb;
    maskBytes[p + 3] = 255;
  }

  const paintTex = new THREE.CanvasTexture(outCanvas);
  paintTex.flipY = false;
  paintTex.colorSpace = THREE.SRGBColorSpace;
  paintTex.wrapS = origTexture.wrapS;
  paintTex.wrapT = origTexture.wrapT;
  paintTex.anisotropy = 4;

  const maskTex = new THREE.DataTexture(maskBytes, sz, sz, THREE.RGBAFormat);
  maskTex.flipY = false;
  maskTex.wrapS = origTexture.wrapS;
  maskTex.wrapT = origTexture.wrapT;
  maskTex.needsUpdate = true;

  return { sz, origPixels, outCanvas, octx, outImgData, maskFloat, paintTex, maskTex };
}

function repaintCarCanvas(paintData, primaryHex) {
  if (!paintData) return;
  const { sz, origPixels, octx, outImgData, maskFloat, paintTex } = paintData;
  const target = M.hexToRgb(primaryHex || '#e03131');
  const out = outImgData.data;

  // Target luminance normalized so dark obsidian or bright pearl white both keep natural crease shading!
  for (let i = 0; i < sz * sz; i++) {
    const p = i * 4;
    const r0 = origPixels[p], g0 = origPixels[p + 1], b0 = origPixels[p + 2];
    const w = maskFloat[i];
    if (w < 0.01) {
      out[p] = r0;
      out[p + 1] = g0;
      out[p + 2] = b0;
      out[p + 3] = 255;
    } else {
      // Preserve baked AO / crease shading from original GLB texture
      const origLum = (0.299 * r0 + 0.587 * g0 + 0.114 * b0) / 255;
      const shade = M.clamp(origLum * 1.62 + 0.08, 0.18, 1.32);
      const nr = M.clamp(target[0] * shade, 0, 1) * 255;
      const ng = M.clamp(target[1] * shade, 0, 1) * 255;
      const nb = M.clamp(target[2] * shade, 0, 1) * 255;
      out[p]     = r0 + (nr - r0) * w;
      out[p + 1] = g0 + (ng - g0) * w;
      out[p + 2] = b0 + (nb - b0) * w;
      out[p + 3] = 255;
    }
  }
  octx.putImageData(outImgData, 0, 0);
  paintTex.needsUpdate = true;
}

// =========================================================================
// MAIN THREE.JS PBR REAL-MODELS RENDERER
// =========================================================================
class ThreeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.loader = new GLTFLoader();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xd9c29e, 0.0036);

    this.camera = new THREE.PerspectiveCamera(54, 1, 0.25, 1450);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envCache = {};
    this.lastBiomeId = null;

    // Sky Dome
    this.skyUniforms = {
      uSunDir: { value: new THREE.Vector3(0.55, 0.52, 0.65) },
      uSunColor: { value: new THREE.Color(1.0, 0.9, 0.7) },
      uSkyTop: { value: new THREE.Color(0.22, 0.52, 0.82) },
      uSkyHorizon: { value: new THREE.Color(0.96, 0.78, 0.56) },
      uNightMix: { value: 0.0 },
      uTime: { value: 0.0 }
    };
    const skyGeo = new THREE.SphereGeometry(1150, 32, 18);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VS,
      fragmentShader: SKY_FS,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    // Sun Directional Light (with real-time soft shadows!) + Hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x88b4d8, 0x3b442b, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 165;
    const sc = 46;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Dynamic Car Headlight Pool, Neon Underglow, and Basecamp Campfire Lights
    this.headlight = new THREE.PointLight(0xfff4d4, 0, 38, 1.4);
    this.scene.add(this.headlight);

    this.underglowLight = new THREE.PointLight(0xffaa00, 0, 9.5, 1.6);
    this.scene.add(this.underglowLight);

    this.campfireLight = new THREE.PointLight(0xff7722, 8, 22, 1.5);
    this.scene.add(this.campfireLight);

    // Player Dirt Bike Root Hierarchy (carRoot -> bikeLeanGroup -> chassis + front/rear spinning wheels!)
    this.carRoot = new THREE.Group();
    this.bikeLeanGroup = new THREE.Group();
    this.carChassisGroup = new THREE.Group();
    this.carAccessoriesGroup = new THREE.Group();
    this.carRiderGroup = new THREE.Group();
    this.carLiftGroup = new THREE.Group();
    this.carRoot.add(this.bikeLeanGroup);
    this.bikeLeanGroup.add(this.carChassisGroup);
    this.carChassisGroup.add(this.carAccessoriesGroup);
    this.carChassisGroup.add(this.carRiderGroup);
    this.bikeLeanGroup.add(this.carLiftGroup);
    this.scene.add(this.carRoot);

    this.carWheelPivots = [];
    this.carWheelSpinners = [];
    this.carWheelBasePos = [];
    this.carWheelRimCaps = [];

    // Asset caches (lazy-loaded once per vehicle & real 3D riders/helmets)
    this.vehicleCache = {};
    this.riderCache = {};
    this.riderLoading = {};
    this.helmetCache = {};
    this.helmetLoading = {};
    this._riderTokenSeq = 0;
    this.activeVehicleId = null;
    this.loadingVehicleId = null;
    this.lastRepaintKey = '';
    this.lastAccKey = '';

    // Real 3D GLB AI Rival Racers cache & live scene nodes
    this.aiTemplates = {};
    this.aiLoading = {};
    this.aiMeshes = {};
    this.aiGroup = new THREE.Group();
    this.scene.add(this.aiGroup);

    // Realistic Forest, Terrain, Real World GLB Props & Animated Wind/Water handles
    this.windUniforms = { uTime: { value: 0.0 } };
    this.terrainUniforms = null;
    this.forestTrees = null;
    this.realWorldModels = null;
    this.understory = null;
    this.waterNormalTex = null;
    this.envTextures = null;

    this._dummy = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
    this._tmpMat4 = new THREE.Matrix4();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpEuler = new THREE.Euler();

    // Dynamic world meshes
    this.crateMeshes = [];
    this.checkpointMesh = null;
    this.nextCheckpointMesh = null;
    this.waterMesh = null;

    // Preload real 3D CC0 posed riders & swappable helmets immediately!
    this._preloadRiderAssets();

    // 3D Particles & Atmospheric Motes (InstancedMesh for blazing performance!)
    this._initParticles();
    this._initSkidmarks();
    this._initSharedWorldMeshes();

    this.resize();
  }

  _buildEnvMap(biome) {
    if (this.envCache[biome.id]) return this.envCache[biome.id];
    const envScene = new THREE.Scene();
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          top: { value: new THREE.Color(...biome.skyTop) },
          hor: { value: new THREE.Color(...biome.skyHorizon) },
          gnd: { value: new THREE.Color(...biome.ambientGround) },
          sunD: { value: new THREE.Vector3(...biome.sunDir).normalize() },
          sunC: { value: new THREE.Color(...biome.sunColor) }
        },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          varying vec3 vP;
          uniform vec3 top, hor, gnd, sunD, sunC;
          void main(){
            vec3 c = vP.y >= 0.0 ? mix(hor, top, pow(vP.y, 0.5)) : mix(hor * 0.7, gnd, clamp(-vP.y * 2.0, 0.0, 1.0));
            c += sunC * pow(max(dot(vP, sunD), 0.0), 16.0) * 1.4;
            gl_FragColor = vec4(c, 1.0);
          }
        `
      })
    );
    envScene.add(sky);
    const rt = this.pmrem.fromScene(envScene, 0.03);
    sky.geometry.dispose();
    sky.material.dispose();
    this.envCache[biome.id] = rt.texture;
    return rt.texture;
  }

  _initSharedWorldMeshes() {
    // 1. Bright Glowing Active Race Checkpoint Gate (wide enough for 2-wide overtaking!)
    const g = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x2c353d, metalness: 0.5, roughness: 0.4 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x22f59d, emissive: 0x16d983, emissiveIntensity: 1.75, roughness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc82e, emissive: 0xd99b00, emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.25 });

    const pGeo = new THREE.CylinderGeometry(0.32, 0.38, 8.6, 12);
    const gGeo = new THREE.CylinderGeometry(0.42, 0.42, 3.8, 12);
    for (const sx of [-8.4, 8.4]) {
      const p = new THREE.Mesh(pGeo, postMat);
      p.position.set(sx, 4.3, 0);
      p.castShadow = true;
      g.add(p);
      const gl = new THREE.Mesh(gGeo, glowMat);
      gl.position.set(sx, 4.8, 0);
      g.add(gl);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.72, 0.44), glowMat);
    bar.position.set(0, 8.2, 0);
    g.add(bar);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.42, 0.54), goldMat);
    crown.position.set(0, 8.8, 0);
    g.add(crown);
    g.visible = false;
    this.checkpointMesh = g;
    this.scene.add(g);

    // 2. Translucent Upcoming Next-Gate Guide Beacon (lets racers read fast upcoming corners!)
    const ng = new THREE.Group();
    const nextMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42 });
    for (const sx of [-8.4, 8.4]) {
      const np = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 7.6, 8), nextMat);
      np.position.set(sx, 3.8, 0);
      ng.add(np);
    }
    const nbar = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.42, 0.32), nextMat);
    nbar.position.set(0, 7.4, 0);
    ng.add(nbar);
    ng.visible = false;
    this.nextCheckpointMesh = ng;
    this.scene.add(ng);
  }

  _initParticles() {
    this.maxParticles = 240;
    this.particles = [];
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        size: 0.25, grow: 0.4,
        life: 0, maxLife: 1,
        gravity: 0,
        color: [0.8, 0.75, 0.65],
        emissive: 0
      });
    }
    this.particleCursor = 0;

    // Ambient forest motes (fireflies at night / autumn leaves / sun dust)
    this.motes = [];
    for (let i = 0; i < 70; i++) {
      this.motes.push({
        ox: (Math.random() - 0.5) * 64,
        oy: 0.7 + Math.random() * 8.5,
        oz: (Math.random() - 0.5) * 64,
        phase: Math.random() * M.TWO_PI,
        speed: 0.6 + Math.random() * 1.2
      });
    }

    const totalSlots = this.maxParticles + this.motes.length;
    const geo = new THREE.DodecahedronGeometry(0.5, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInst = new THREE.InstancedMesh(geo, mat, totalSlots);
    this.particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleInst.frustumCulled = false;
    const initCol = new THREE.Color(1, 1, 1);
    for (let i = 0; i < totalSlots; i++) this.particleInst.setColorAt(i, initCol);
    this.particleInst.instanceColor.needsUpdate = true;
    this.particleInst.count = 0;
    this.scene.add(this.particleInst);
  }

  _initSkidmarks() {
    this.maxSkids = 220;
    this.skids = [];
    this.skidDirty = false;
    const pos = new Float32Array(this.maxSkids * 6 * 3);
    const col = new Float32Array(this.maxSkids * 6 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setDrawRange(0, 0);
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    this.skidMesh = new THREE.Mesh(geo, mat);
    this.skidMesh.frustumCulled = false;
    this.scene.add(this.skidMesh);
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // =========================================================================
  // WORLD SETUP (MULTI-LAYER PBR TERRAIN, BOTANICAL 3D FOREST, UNDERSTORY & CREEK)
  // =========================================================================
  setWorld(world) {
    this.world = world;
    this.envTextures = createEnvironmentTextures();

    // 1. Smooth Multi-Layer Splat PBR Terrain (moss & needles, gravel road w/ ruts, granite cliffs, wet pebbles)
    const terrain = buildTerrainMesh(world, this.envTextures);
    this.terrainUniforms = terrain.uniforms;
    this.scene.add(terrain.mesh);

    // 2. Panoramic Snow-Dusted Alpine Mountain Ring
    this.scene.add(buildMountainRing(this.envTextures));

    // 3. Instant Lightweight Forest Trees (seamlessly swapped out the instant real 3D CC0 tree GLBs finish loading!)
    this.forestTrees = buildForestTrees(world, this.envTextures, this.windUniforms);
    this.scene.add(this.forestTrees.group);

    // 4. Lush Understory (Swaying 3D Arching Sword-Ferns & Meadow Grass/Wildflowers)
    this.understory = buildUnderstory(world, this.envTextures, this.windUniforms);
    this.scene.add(this.understory.group);

    // 5. Timber Bridges, Stunt Ramps, Checkered Start/Finish Gantry, Posts & Flowing Redwood Creek
    const structures = buildWorldStructures(world, this.envTextures);
    this.waterMesh = structures.waterMesh;
    this.waterNormalTex = structures.waterNormalTex;
    this.scene.add(structures.group);

    // 6. Real CC0 3D World Models: Log Cabin, Campfire, Tents, Picnic Tables, Boulders, Logs, Stumps, Crates, Flags, Hay Bales & 5 Real 3D Tree Species!
    this.crateMeshes = [];
    this.realWorldModels = new RealWorldModels(this.scene, world, this.windUniforms, {
      onCratesReady: (realCrateMeshes) => {
        this.crateMeshes = realCrateMeshes;
      },
      onTreesReady: () => {
        // Seamlessly remove fallback procedural trees once all 5 real sculpted CC0 3D tree species are live!
        if (this.forestTrees && this.forestTrees.group) {
          this.scene.remove(this.forestTrees.group);
          this.forestTrees.group.traverse((o) => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) o.material.dispose();
          });
          this.forestTrees = null;
        }
        // Apply current biome grading to real 3D trees immediately!
        if (this._lastBiomeObj && this.realWorldModels) {
          this.realWorldModels.applyBiome(this._lastBiomeObj);
        }
      }
    });

    // Ensure initial biome tints apply cleanly on first frame
    this.lastBiomeId = null;
  }

  // =========================================================================
  // REAL 3D GLB VEHICLE LOADING, LIVE PAINTING, LIVERIES & MODULAR ACCESSORIES
  // =========================================================================
  setVehicleConfig(cfg, stats, onLoadingChange) {
    this.currentCfg = cfg;
    this.currentStats = stats;
    const vid = cfg.vehicleId;

    if (this.vehicleCache[vid]) {
      this._activateVehicle(vid, cfg, stats);
      if (onLoadingChange) onLoadingChange(false);
      return;
    }

    if (this.loadingVehicleId === vid) return;
    this.loadingVehicleId = vid;
    if (onLoadingChange) onLoadingChange(true, stats.vehicle.name);

    this.loader.load(stats.vehicle.modelFile, (gltf) => {
      const entry = this._prepareVehicleEntry(gltf, stats.vehicle);
      this.vehicleCache[vid] = entry;
      if (this.loadingVehicleId === vid) {
        this.loadingVehicleId = null;
        this._activateVehicle(vid, this.currentCfg, this.currentStats);
        if (onLoadingChange) onLoadingChange(false);
      }
    }, undefined, (err) => {
      console.error('Failed loading GLB model:', stats.vehicle.modelFile, err);
      this.loadingVehicleId = null;
      if (onLoadingChange) onLoadingChange(false);
    });
  }

  _prepareVehicleEntry(gltf, vehDef) {
    const root = gltf.scene;
    const chassisNode = root.getObjectByName('chassis') || root.children[0];
    const wheelNodes = {
      f: root.getObjectByName('wheel_f'),
      r: root.getObjectByName('wheel_r')
    };

    // Extract original material maps from chassis mesh
    let origMat = null;
    root.traverse((o) => {
      if (o.isMesh && !origMat) origMat = o.material;
    });

    const paintData = extractPaintData(origMat ? origMat.map : null, vehDef.paintKey);

    // Livery shader uniforms updated live whenever user tweaks accent / livery!
    const liveryUniforms = {
      uPaintMaskTex: { value: paintData ? paintData.maskTex : null },
      uAccentCol: { value: new THREE.Color('#f59f00') },
      uLiveryMode: { value: 0.0 },
      uTwoToneY: { value: vehDef.anchors.twoToneY }
    };

    // Physical clearcoat car paint material for chassis!
    const bodyMat = new THREE.MeshPhysicalMaterial({
      map: paintData ? paintData.paintTex : (origMat ? origMat.map : null),
      normalMap: origMat ? origMat.normalMap : null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: origMat ? origMat.roughnessMap : null,
      metalnessMap: origMat ? origMat.metalnessMap : null,
      metalness: 0.45,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 0.0,
      iridescenceIOR: 1.45,
      envMapIntensity: 1.25
    });

    if (paintData) {
      bodyMat.customProgramCacheKey = () => 'timberline-car-paint-v1';
      bodyMat.onBeforeCompile = (shader) => {
        shader.uniforms.uPaintMaskTex = liveryUniforms.uPaintMaskTex;
        shader.uniforms.uAccentCol = liveryUniforms.uAccentCol;
        shader.uniforms.uLiveryMode = liveryUniforms.uLiveryMode;
        shader.uniforms.uTwoToneY = liveryUniforms.uTwoToneY;

        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vCarLocalPos;`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCarLocalPos = position;`);

        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `
            #include <common>
            varying vec3 vCarLocalPos;
            uniform sampler2D uPaintMaskTex;
            uniform vec3 uAccentCol;
            uniform float uLiveryMode;
            uniform float uTwoToneY;
          `)
          .replace('#include <map_fragment>', `
            #include <map_fragment>
            if (uLiveryMode > 0.5) {
              float pMask = texture2D(uPaintMaskTex, vMapUv).r;
              if (pMask > 0.22) {
                float liv = 0.0;
                vec3 livCol = uAccentCol;
                if (uLiveryMode < 1.5) {
                  // Twin Racing Stripes
                  float ax = abs(vCarLocalPos.x);
                  liv = (ax > 0.08 && ax < 0.34) ? 1.0 : 0.0;
                } else if (uLiveryMode < 2.5) {
                  // Rally Side Slashes
                  float diag = vCarLocalPos.z * 0.52 + (vCarLocalPos.y - uTwoToneY) * 1.15;
                  if (abs(vCarLocalPos.x) > 0.58 && diag > -0.22 && diag < 0.45) liv = 1.0;
                } else if (uLiveryMode < 3.5) {
                  // Two-Tone Lower Body Cladding
                  if (vCarLocalPos.y < uTwoToneY) liv = 1.0;
                } else if (uLiveryMode < 4.5) {
                  // Woodland Forest Camo
                  float c1 = sin(vCarLocalPos.x * 4.4 + sin(vCarLocalPos.z * 3.1)) * cos(vCarLocalPos.y * 4.6 + vCarLocalPos.z * 2.5);
                  float c2 = cos(vCarLocalPos.z * 5.2 - vCarLocalPos.x * 3.7 + sin(vCarLocalPos.y * 3.9));
                  if (c1 > 0.22) { liv = 0.88; livCol = mix(uAccentCol, vec3(0.14, 0.22, 0.12), 0.35); }
                  else if (c2 > 0.32) { liv = 0.72; livCol = diffuseColor.rgb * 0.42; }
                } else {
                  // Blaze Racing Flames from front hood & fenders
                  float wave = sin(vCarLocalPos.x * 7.2) * 0.36 + sin(vCarLocalPos.y * 8.5) * 0.22;
                  float edge = 0.65 + wave;
                  if (vCarLocalPos.z > edge) {
                    float tip = smoothstep(edge, edge + 0.65, vCarLocalPos.z);
                    liv = 0.94;
                    livCol = mix(uAccentCol, vec3(1.0, 0.88, 0.15), tip * 0.62);
                  }
                }
                if (liv > 0.01) {
                  float lum = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 1.55 + 0.15, 0.25, 1.25);
                  diffuseColor.rgb = mix(diffuseColor.rgb, livCol * lum, liv * pMask);
                }
              }
            }
          `);
      };
    }

    // Separate material for wheels (preserves realistic dark tire rubber + baked treads!)
    const wheelMat = new THREE.MeshStandardMaterial({
      map: origMat ? origMat.map : null,
      normalMap: origMat ? origMat.normalMap : null,
      roughnessMap: origMat ? origMat.roughnessMap : null,
      metalnessMap: origMat ? origMat.metalnessMap : null,
      roughness: 0.72,
      metalness: 0.22,
      envMapIntensity: 0.95
    });

    chassisNode.traverse((o) => {
      if (o.isMesh) {
        o.material = bodyMat;
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    const wheelList = [];
    for (const k of ['f', 'r']) {
      const wn = wheelNodes[k];
      if (!wn) continue;
      wn.traverse((o) => {
        if (o.isMesh) {
          o.material = wheelMat;
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      wheelList.push({
        key: k,
        front: k === 'f',
        side: 0,
        mesh: wn,
        basePos: wn.position.clone()
      });
    }

    return {
      vehDef,
      chassisNode,
      wheelList,
      paintData,
      bodyMat,
      liveryUniforms
    };
  }

  _activateVehicle(vid, cfg, stats) {
    const entry = this.vehicleCache[vid];
    if (!entry) return;

    // Swap scene nodes if switching vehicle class
    if (this.activeVehicleId !== vid) {
      // Keep carAccessoriesGroup & carRiderGroup inside carChassisGroup
      this.carChassisGroup.children.slice().forEach((c) => {
        if (c !== this.carAccessoriesGroup && c !== this.carRiderGroup) this.carChassisGroup.remove(c);
      });
      for (const p of this.carWheelPivots) this.bikeLeanGroup.remove(p);
      this.carWheelPivots = [];
      this.carWheelSpinners = [];
      this.carWheelBasePos = [];
      this.carWheelRimCaps = [];

      // Attach new real CC0 Dirt Bike chassis
      this.carChassisGroup.add(entry.chassisNode);

      // Attach front & rear real GLB spinning & steering knobby wheel nodes inside bikeLeanGroup!
      for (const w of entry.wheelList) {
        const pivot = new THREE.Group();
        const spinner = new THREE.Group();
        w.mesh.position.set(0, 0, 0);
        spinner.add(w.mesh);

        // Custom anodized/excel rim ring container (updates with Rim Style & Rim Color!)
        const rimCapGroup = new THREE.Group();
        spinner.add(rimCapGroup);

        pivot.add(spinner);
        pivot.position.copy(w.basePos);
        this.bikeLeanGroup.add(pivot);

        this.carWheelPivots.push(pivot);
        this.carWheelSpinners.push(spinner);
        this.carWheelBasePos.push({
          x: w.basePos.x, y: w.basePos.y, z: w.basePos.z,
          front: w.front, side: 0
        });
        this.carWheelRimCaps.push(rimCapGroup);
      }

      this.activeVehicleId = vid;
      this.lastRepaintKey = '';
      this.lastAccKey = '';
    }

    // 1. Live Repaint Real GLB Body Texture + Livery + PBR Paint Finish!
    const repaintKey = vid + '|' + cfg.primaryColor;
    if (this.lastRepaintKey !== repaintKey) {
      repaintCarCanvas(entry.paintData, cfg.primaryColor);
      this.lastRepaintKey = repaintKey;
    }

    const liveryMap = { none: 0, stripes: 1, rally: 2, twotone: 3, camo: 4, flames: 5 };
    entry.liveryUniforms.uAccentCol.value.set(cfg.accentColor || '#f59f00');
    entry.liveryUniforms.uLiveryMode.value = liveryMap[cfg.livery] || 0;

    // Paint Finish PBR tuning!
    const bm = entry.bodyMat;
    if (cfg.finish === 'matte') {
      bm.metalness = 0.08; bm.roughness = 0.78; bm.clearcoat = 0.0; bm.iridescence = 0.0; bm.envMapIntensity = 0.7;
    } else if (cfg.finish === 'pearl') {
      bm.metalness = 0.36; bm.roughness = 0.22; bm.clearcoat = 0.95; bm.clearcoatRoughness = 0.08; bm.iridescence = 1.0; bm.envMapIntensity = 1.45;
    } else if (cfg.finish === 'chrome') {
      bm.metalness = 0.95; bm.roughness = 0.07; bm.clearcoat = 1.0; bm.clearcoatRoughness = 0.02; bm.iridescence = 0.15; bm.envMapIntensity = 2.0;
    } else {
      // Gloss Metallic
      bm.metalness = 0.50; bm.roughness = 0.20; bm.clearcoat = 1.0; bm.clearcoatRoughness = 0.05; bm.iridescence = 0.0; bm.envMapIntensity = 1.35;
    }
    bm.needsUpdate = true;

    // 2. Apply Dirt Bike Tire Size & Fork/Shock Ride Height!
    const wScale = stats.wheelScale || 1.0;
    const liftOff = stats.liftOffset || 0.0;
    const baseWheelR = entry.vehDef.geom.wheelRadius;
    const radiusDelta = (wScale - 1.0) * baseWheelR;
    this.chassisLiftY = Math.max(-0.10, liftOff + radiusDelta * 0.85);
    this.carChassisGroup.position.y = this.chassisLiftY;

    for (let i = 0; i < this.carWheelPivots.length; i++) {
      const bp = this.carWheelBasePos[i];
      const pivot = this.carWheelPivots[i];
      const spinner = this.carWheelSpinners[i];
      spinner.scale.set(wScale, wScale, wScale);
      pivot.position.set(
        bp.x,
        bp.y * wScale, // Tire bottom stays planted cleanly at y = 0!
        bp.z
      );
    }

    // 3. Rebuild Real 3D Posed Rider, Swappable Real 3D Helmet & Clean Rim Rings!
    const accKey = [
      vid, cfg.riderSuit || 'mx_pro', cfg.helmetStyle || 'team_mx',
      cfg.headlightMode || 'stock', cfg.underglow || 'none',
      cfg.accentColor, cfg.primaryColor, cfg.rimStyle, cfg.rimColor,
      liftOff.toFixed(2), wScale.toFixed(2)
    ].join('|');

    if (this.lastAccKey !== accKey) {
      this._rebuildAccessories(cfg, stats, entry.vehDef);
      this.lastAccKey = accKey;
    }
  }

  _clearGroup(grp) {
    while (grp.children.length > 0) {
      const c = grp.children[0];
      grp.remove(c);
      c.traverse((o) => {
        if (o.geometry && !o.geometry._shared) o.geometry.dispose();
        if (o.material && !o.material._shared) {
          if (o.material.map && o.material.map._owned) o.material.map.dispose();
          o.material.dispose();
        }
      });
    }
  }

  // =========================================================================
  // REAL CC0 3D POSED MOTOCROSS & RALLY RIDERS + SWAPPABLE REAL 3D HELMETS
  // =========================================================================
  _preloadRiderAssets() {
    this._ensureRiderTemplate('mx_pro', () => {});
    this._ensureRiderTemplate('rally_pro', () => {});
    this._ensureHelmetTemplate('white_mx', () => {});
    this._ensureHelmetTemplate('black_stealth', () => {});
  }

  _ensureRiderTemplate(suitId, onReady) {
    const key = suitId === 'rally_pro' ? 'rally_pro' : 'mx_pro';
    if (this.riderCache[key]) {
      onReady(this.riderCache[key]);
      return;
    }
    if (!this.riderLoading[key]) {
      this.riderLoading[key] = [onReady];
      const file = key === 'rally_pro' ? 'assets/models/rally_rider.glb' : 'assets/models/mx_rider.glb';
      const paintKey = key === 'rally_pro'
        ? { hueCenter: 215, hueSpread: 44, minSat: 0.24, minVal: 0.16, maxVal: 0.98 }
        : { hueCenter: 135, hueSpread: 46, minSat: 0.24, minVal: 0.16, maxVal: 0.98 };
      this.loader.load(file, (gltf) => {
        const root = gltf.scene;
        let origMat = null;
        root.traverse((o) => {
          if (o.isMesh) {
            if (o.geometry) o.geometry._shared = true;
            if (!origMat) origMat = o.material;
          }
        });
        const tpl = {
          key,
          bodyNode: root.getObjectByName('body') || root.children[0],
          helmetNode: root.getObjectByName('helmet') || null,
          origMat,
          paintKey
        };
        this.riderCache[key] = tpl;
        const cbs = this.riderLoading[key] || [];
        delete this.riderLoading[key];
        cbs.forEach((fn) => fn(tpl));
      }, undefined, (err) => {
        console.warn('Real rider GLB load failed:', file, err);
        delete this.riderLoading[key];
      });
    } else {
      this.riderLoading[key].push(onReady);
    }
  }

  _ensureHelmetTemplate(styleKey, onReady) {
    const key = styleKey === 'black_stealth' ? 'black_stealth' : 'white_mx';
    if (this.helmetCache[key]) {
      onReady(this.helmetCache[key]);
      return;
    }
    if (!this.helmetLoading[key]) {
      this.helmetLoading[key] = [onReady];
      const file = key === 'black_stealth' ? 'assets/models/helmet_black.glb' : 'assets/models/helmet_mx_white.glb';
      this.loader.load(file, (gltf) => {
        const root = gltf.scene;
        let origMat = null;
        root.traverse((o) => {
          if (o.isMesh) {
            if (o.geometry) o.geometry._shared = true;
            if (!origMat) origMat = o.material;
          }
        });
        const tpl = { key, root, origMat };
        this.helmetCache[key] = tpl;
        const cbs = this.helmetLoading[key] || [];
        delete this.helmetLoading[key];
        cbs.forEach((fn) => fn(tpl));
      }, undefined, (err) => {
        console.warn('Real helmet GLB load failed:', file, err);
        delete this.helmetLoading[key];
      });
    } else {
      this.helmetLoading[key].push(onReady);
    }
  }

  _attachRealRider(parent, a, suitId, primaryHex, helmetStyle) {
    const token = ++this._riderTokenSeq;
    parent.userData._riderToken = token;

    this._ensureRiderTemplate(suitId, (tpl) => {
      if (parent.userData._riderToken !== token) return;

      const buildWithHelmet = (extHelmetTpl) => {
        if (parent.userData._riderToken !== token) return;
        this._clearGroup(parent);

        const riderRoot = new THREE.Group();
        riderRoot.position.set(0, a.seatY, a.seatZ);

        // Live team-colored jersey/pants repaint on real sculpted rider PBR texture!
        const paintData = extractPaintData(tpl.origMat ? tpl.origMat.map : null, tpl.paintKey);
        if (paintData) {
          repaintCarCanvas(paintData, primaryHex || '#f97316');
          paintData.paintTex._owned = true;
        }
        const riderMat = new THREE.MeshStandardMaterial({
          map: paintData ? paintData.paintTex : (tpl.origMat ? tpl.origMat.map : null),
          normalMap: tpl.origMat ? tpl.origMat.normalMap : null,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: tpl.origMat ? tpl.origMat.roughnessMap : null,
          metalnessMap: tpl.origMat ? tpl.origMat.metalnessMap : null,
          roughness: 0.68,
          metalness: 0.14
        });

        const bodyClone = tpl.bodyNode.clone(true);
        bodyClone.traverse((o) => {
          if (o.isMesh) {
            o.material = riderMat;
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        riderRoot.add(bodyClone);

        // Native sculpted helmet OR swapped real CC0 3D helmet at exact head pivot!
        const helmPos = tpl.helmetNode ? tpl.helmetNode.position : new THREE.Vector3(0, 0.76, 0.34);
        if (!extHelmetTpl && tpl.helmetNode) {
          const hClone = tpl.helmetNode.clone(true);
          const hMat = new THREE.MeshPhysicalMaterial({
            map: riderMat.map,
            normalMap: riderMat.normalMap,
            roughnessMap: riderMat.roughnessMap,
            roughness: 0.22,
            metalness: 0.20,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06
          });
          hClone.traverse((o) => {
            if (o.isMesh) {
              o.material = hMat;
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          riderRoot.add(hClone);
        } else if (extHelmetTpl) {
          const hClone = extHelmetTpl.root.clone(true);
          hClone.position.copy(helmPos);
          const isGold = helmetStyle === 'gold_carbon';
          const hMat = new THREE.MeshPhysicalMaterial({
            map: extHelmetTpl.origMat ? extHelmetTpl.origMat.map : null,
            normalMap: extHelmetTpl.origMat ? extHelmetTpl.origMat.normalMap : null,
            roughnessMap: extHelmetTpl.origMat ? extHelmetTpl.origMat.roughnessMap : null,
            color: isGold ? new THREE.Color(0xffc838) : new THREE.Color(0xffffff),
            metalness: isGold ? 0.90 : (helmetStyle === 'black_stealth' ? 0.35 : 0.14),
            roughness: isGold ? 0.14 : (helmetStyle === 'black_stealth' ? 0.18 : 0.20),
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            iridescence: isGold ? 0.55 : 0.0,
            envMapIntensity: isGold ? 1.85 : 1.3
          });
          hClone.traverse((o) => {
            if (o.isMesh) {
              o.material = hMat;
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          riderRoot.add(hClone);
        }

        parent.add(riderRoot);
      };

      const wantSwap = helmetStyle === 'white_mx' || helmetStyle === 'black_stealth' || helmetStyle === 'gold_carbon';
      if (wantSwap) {
        this._ensureHelmetTemplate(helmetStyle === 'black_stealth' ? 'black_stealth' : 'white_mx', buildWithHelmet);
      } else {
        buildWithHelmet(null);
      }
    });
  }

  _rebuildAccessories(cfg, stats, vehDef) {
    this._clearGroup(this.carAccessoriesGroup);
    this._clearGroup(this.carLiftGroup);

    const a = vehDef.anchors;

    // --- A. REAL SCULPTED CC0 3D POSED MOTOCROSS / RALLY RIDER + SWAPPABLE REAL 3D HELMET! ---
    this._attachRealRider(
      this.carRiderGroup,
      a,
      cfg.riderSuit || 'mx_pro',
      cfg.primaryColor,
      cfg.helmetStyle || 'team_mx'
    );

    // --- B. OPTIONAL SLEEK ANODIZED RIM RINGS (Leave stock factory GLB spoke rims 100% pure on 'stock'!) ---
    const rimStyle = cfg.rimStyle || 'stock';
    const baseR = vehDef.geom.wheelRadius;
    for (let i = 0; i < this.carWheelRimCaps.length; i++) {
      const capGrp = this.carWheelRimCaps[i];
      this._clearGroup(capGrp);
      if (rimStyle === 'stock') continue;

      const rimMat = new THREE.MeshStandardMaterial({
        color: cfg.rimColor || '#eab308',
        metalness: rimStyle === 'neon_tape' ? 0.15 : 0.88,
        roughness: rimStyle === 'neon_tape' ? 0.28 : 0.18,
        emissive: rimStyle === 'neon_tape' ? (cfg.rimColor || '#22c55e') : 0x000000,
        emissiveIntensity: rimStyle === 'neon_tape' ? 0.72 : 0.0
      });
      const hubMat = new THREE.MeshStandardMaterial({
        color: cfg.accentColor || '#f59f00',
        metalness: 0.85,
        roughness: 0.22
      });

      const rr = baseR * 0.69;
      for (const side of [-1, 1]) {
        const ox = side * 0.066;
        const tubeR = rimStyle === 'neon_tape' ? baseR * 0.022 : baseR * 0.032;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, tubeR, 10, 28), rimMat);
        ring.rotation.y = Math.PI * 0.5;
        ring.position.x = ox;
        capGrp.add(ring);

        if (rimStyle === 'gold_excel') {
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.18, rr * 0.18, 0.032, 14), hubMat);
          hub.rotation.z = Math.PI * 0.5;
          hub.position.x = ox + side * 0.008;
          capGrp.add(hub);
        }
      }
    }
  }

  // Legacy method stub for compatibility with main.js
  setCarMeshes() {}

  preloadOpponentModels(vehDefs) {
    if (!vehDefs) return;
    for (const vd of vehDefs) {
      if (vd) this._ensureAITemplate(vd, () => {});
    }
  }

  // =========================================================================
  // REAL 3D GLB AI OPPONENT RACE VEHICLES (Repainted Clones + Spinning Wheels + Badges!)
  // =========================================================================
  _ensureAITemplate(vehDef, onReady) {
    const vid = vehDef.id;
    if (this.aiTemplates[vid]) {
      onReady(this.aiTemplates[vid]);
      return;
    }
    if (!this.aiLoading[vid]) {
      this.aiLoading[vid] = [onReady];
      this.loader.load(vehDef.modelFile, (gltf) => {
        const root = gltf.scene;
        const chassisNode = root.getObjectByName('chassis') || root.children[0];
        const wheelNodes = {
          f: root.getObjectByName('wheel_f'),
          r: root.getObjectByName('wheel_r')
        };
        let origMat = null;
        root.traverse((o) => { if (o.isMesh && !origMat) origMat = o.material; });
        const wheelMat = new THREE.MeshStandardMaterial({
          map: origMat ? origMat.map : null,
          normalMap: origMat ? origMat.normalMap : null,
          roughnessMap: origMat ? origMat.roughnessMap : null,
          metalnessMap: origMat ? origMat.metalnessMap : null,
          roughness: 0.72,
          metalness: 0.22
        });
        const tpl = { vehDef, chassisNode, wheelNodes, origMat, wheelMat };
        this.aiTemplates[vid] = tpl;
        const cbs = this.aiLoading[vid] || [];
        delete this.aiLoading[vid];
        cbs.forEach((fn) => fn(tpl));
      }, undefined, (err) => {
        console.warn('AI GLB load failed:', vehDef.modelFile, err);
        delete this.aiLoading[vid];
      });
    } else {
      this.aiLoading[vid].push(onReady);
    }
  }

  _makeRivalBadge(name, colorHex, rank) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 72;
    const ctx = c.getContext('2d');
    const draw = (rNum) => {
      ctx.clearRect(0, 0, 256, 72);
      ctx.fillStyle = 'rgba(10, 18, 14, 0.82)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(14, 10, 228, 52, 26);
      else ctx.rect(14, 10, 228, 52);
      ctx.fill();
      ctx.strokeStyle = colorHex || '#38bdf8';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = colorHex || '#38bdf8';
      ctx.beginPath(); ctx.arc(44, 36, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b1410';
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('P' + rNum, 44, 37);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(name, 68, 37);
    };
    draw(rank || 1);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(3.2, 0.9, 1);
    return { sprite: sp, tex, draw, lastRank: rank || 1 };
  }

  _createAIRacerSlot(ai) {
    const root = new THREE.Group();
    const leanGroup = new THREE.Group();
    const chassisGroup = new THREE.Group();
    leanGroup.add(chassisGroup);
    root.add(leanGroup);
    const badge = this._makeRivalBadge(ai.name, ai.color, ai.rank);
    badge.sprite.position.set(0, (ai.vehDef.geom.roofHeight || 1.7) + 1.15, 0);
    root.add(badge.sprite);
    this.aiGroup.add(root);

    const slot = {
      id: ai.id,
      key: ai.vehicleId + '|' + ai.color,
      root,
      leanGroup,
      chassisGroup,
      wheelPivots: [],
      wheelSpinners: [],
      wheelFront: [],
      badge,
      loaded: false
    };
    this.aiMeshes[ai.id] = slot;

    this._ensureAITemplate(ai.vehDef, (tpl) => {
      if (this.aiMeshes[ai.id] !== slot) return;
      const paintData = extractPaintData(tpl.origMat ? tpl.origMat.map : null, tpl.vehDef.paintKey);
      if (paintData) repaintCarCanvas(paintData, ai.color);

      const bodyMat = new THREE.MeshPhysicalMaterial({
        map: paintData ? paintData.paintTex : (tpl.origMat ? tpl.origMat.map : null),
        normalMap: tpl.origMat ? tpl.origMat.normalMap : null,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: tpl.origMat ? tpl.origMat.roughnessMap : null,
        metalnessMap: tpl.origMat ? tpl.origMat.metalnessMap : null,
        metalness: 0.48,
        roughness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.25
      });

      const chassisClone = tpl.chassisNode.clone(true);
      chassisClone.traverse((o) => {
        if (o.isMesh) {
          o.material = bodyMat;
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      chassisGroup.add(chassisClone);

      // Real sculpted CC0 3D Posed Motocross / Rally Rider seated on each rival dirt bike!
      const a = tpl.vehDef.anchors;
      const aiRiderGroup = new THREE.Group();
      chassisGroup.add(aiRiderGroup);
      const isRallyBike = ai.vehicleId === 'scrambler750' || ai.vehicleId === 'rally650';
      const aiHelmet = ai.id === 'ai_1' ? 'white_mx' : (ai.id === 'ai_3' ? 'black_stealth' : (ai.id === 'ai_4' ? 'gold_carbon' : 'team_mx'));
      this._attachRealRider(aiRiderGroup, a, isRallyBike ? 'rally_pro' : 'mx_pro', ai.color, aiHelmet);

      // Clone front & rear spinning & steering knobby dirt bike wheels inside leanGroup!
      for (const k of ['f', 'r']) {
        const wn = tpl.wheelNodes[k];
        if (!wn) continue;
        const wClone = wn.clone(true);
        const basePos = wn.position.clone();
        wClone.position.set(0, 0, 0);
        wClone.traverse((o) => {
          if (o.isMesh) {
            o.material = tpl.wheelMat;
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        const pivot = new THREE.Group();
        const spinner = new THREE.Group();
        spinner.add(wClone);
        pivot.add(spinner);
        pivot.position.copy(basePos);
        leanGroup.add(pivot);
        slot.wheelPivots.push(pivot);
        slot.wheelSpinners.push(spinner);
        slot.wheelFront.push(k === 'f');
      }
      slot.loaded = true;
    });

    return slot;
  }

  _syncAIRacers(aiRacers, showRacers) {
    if (!showRacers || !aiRacers || aiRacers.length === 0) {
      this.aiGroup.visible = false;
      return;
    }
    this.aiGroup.visible = true;
    const seen = new Set();

    for (let i = 0; i < aiRacers.length; i++) {
      const ai = aiRacers[i];
      seen.add(ai.id);
      const wantKey = ai.vehicleId + '|' + ai.color;
      let slot = this.aiMeshes[ai.id];
      if (!slot || slot.key !== wantKey) {
        if (slot) {
          this.aiGroup.remove(slot.root);
          delete this.aiMeshes[ai.id];
        }
        slot = this._createAIRacerSlot(ai);
      }
      slot.root.visible = true;

      this._tmpMat4.set(
        ai.left[0], ai.up[0], ai.forward[0], 0,
        ai.left[1], ai.up[1], ai.forward[1], 0,
        ai.left[2], ai.up[2], ai.forward[2], 0,
        0, 0, 0, 1
      );
      slot.root.position.set(ai.pos[0], ai.pos[1], ai.pos[2]);
      slot.root.quaternion.setFromRotationMatrix(this._tmpMat4);
      // Whole dirt bike + wheels + rider leans naturally INTO turns!
      slot.leanGroup.rotation.z = -(ai.bodyRoll || 0);
      slot.chassisGroup.rotation.set(ai.bodyPitch || 0, 0, 0);

      for (let w = 0; w < slot.wheelPivots.length; w++) {
        slot.wheelPivots[w].rotation.y = slot.wheelFront[w] ? ai.steerAngle : 0;
        slot.wheelSpinners[w].rotation.x = ai.wheelSpin;
      }

      if (slot.badge && slot.badge.lastRank !== ai.rank) {
        slot.badge.lastRank = ai.rank;
        slot.badge.draw(ai.rank);
        slot.badge.tex.needsUpdate = true;
      }
    }

    // Hide any stale slots not in current race
    for (const [id, slot] of Object.entries(this.aiMeshes)) {
      if (!seen.has(id)) slot.root.visible = false;
    }
  }

  // =========================================================================
  // PARTICLES & SKIDMARKS API (COMPATIBLE WITH physics.js)
  // =========================================================================
  spawnParticle(x, y, z, vx, vy, vz, size, grow, maxLife, gravity, color, emissive) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.size = size; p.grow = grow;
    p.life = 0; p.maxLife = maxLife;
    p.gravity = gravity;
    p.color = color;
    p.emissive = emissive || 0;
  }

  addSkidmark(x0, y0, z0, x1, y1, z1, width, surface) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.08 || len > 5.0) return;
    const sx = (-dz / len) * width * 0.5;
    const sz = (dx / len) * width * 0.5;
    const col = surface === 'road' ? [0.09, 0.09, 0.09] : [0.24, 0.16, 0.10];
    const quad = [
      [x0 - sx, y0 + 0.06, z0 - sz],
      [x0 + sx, y0 + 0.06, z0 + sz],
      [x1 + sx, y1 + 0.06, z1 + sz],
      [x1 - sx, y1 + 0.06, z1 - sz]
    ];
    if (this.skids.length >= this.maxSkids) this.skids.shift();
    this.skids.push({ quad, col });
    this.skidDirty = true;
  }

  clearSkidmarks() {
    this.skids.length = 0;
    this.skidDirty = true;
  }

  updateParticles(dt, carPos, biome, campfirePos) {
    if (Math.random() < dt * 18) {
      this.spawnParticle(
        campfirePos[0] + (Math.random() - 0.5) * 0.55,
        campfirePos[1] + 0.1,
        campfirePos[2] + (Math.random() - 0.5) * 0.55,
        (Math.random() - 0.5) * 0.5,
        1.5 + Math.random() * 1.5,
        (Math.random() - 0.5) * 0.5,
        0.18, -0.08, 0.85 + Math.random() * 0.6, -0.2,
        Math.random() < 0.62 ? [1.0, 0.58, 0.14] : [0.42, 0.40, 0.38],
        1.2
      );
    }

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) { p.active = false; continue; }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 1 - Math.min(0.9, dt * 1.4);
      p.vz *= 1 - Math.min(0.9, dt * 1.4);
    }
  }

  _syncParticlesAndSkids(carPos, biome, time) {
    let count = 0;
    const dummy = this._dummy;
    const col = this._tmpColor;

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const t = p.life / p.maxLife;
      const s = Math.max(0.04, (p.size + p.grow * t) * (1 - t * 0.6));
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(t * 2, t * 3, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      this.particleInst.setMatrixAt(count, dummy.matrix);
      col.setRGB(p.color[0], p.color[1], p.color[2]);
      this.particleInst.setColorAt(count, col);
      count++;
    }

    // World-anchored ambient forest motes (fireflies at midnight / drifting autumn leaves / sunlit dust)
    const isNight = biome.nightMix > 0.5;
    const isAutumn = biome.autumnMix > 0.5;
    const span = 64.0, half = 32.0;
    for (let i = 0; i < this.motes.length; i++) {
      if (!isNight && !isAutumn && i >= 26) break;
      const mt = this.motes[i];
      const rawX = mt.ox + time * (isAutumn ? 1.8 : 0.35) * mt.speed;
      const rawZ = mt.oz + Math.sin(time * 0.8 + mt.phase) * 2.2;
      const mx = carPos[0] + ((((rawX - carPos[0] + half) % span) + span) % span) - half;
      const mz = carPos[2] + ((((rawZ - carPos[2] + half) % span) + span) % span) - half;
      const my = carPos[1] + (isAutumn
        ? ((mt.oy - time * 1.15 * mt.speed) % 9 + 9) % 9
        : mt.oy + Math.sin(time * 1.5 + mt.phase) * 0.7);

      dummy.position.set(mx, my, mz);
      dummy.rotation.set(time + mt.phase, time * 0.7, 0);
      if (isNight) {
        const g = 0.6 + 0.4 * Math.sin(time * 4.5 + mt.phase);
        dummy.scale.setScalar(0.16 * g);
        col.setRGB(0.82, 1.0, 0.36);
      } else if (isAutumn) {
        dummy.scale.set(0.22, 0.06, 0.16);
        if (i % 2 === 0) col.setRGB(0.95, 0.34, 0.12);
        else col.setRGB(0.98, 0.72, 0.15);
      } else {
        dummy.scale.setScalar(0.10);
        col.setRGB(1.0, 0.96, 0.78);
      }
      dummy.updateMatrix();
      this.particleInst.setMatrixAt(count, dummy.matrix);
      this.particleInst.setColorAt(count, col);
      count++;
    }
    this.particleInst.count = count;
    this.particleInst.instanceMatrix.needsUpdate = true;
    if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;

    // Skidmarks
    if (this.skidDirty) {
      const pAttr = this.skidMesh.geometry.attributes.position;
      const cAttr = this.skidMesh.geometry.attributes.color;
      let idx = 0;
      for (let i = 0; i < this.skids.length; i++) {
        const { quad, col: sc } = this.skids[i];
        const verts = [quad[0], quad[3], quad[2], quad[0], quad[2], quad[1]];
        for (let v = 0; v < 6; v++) {
          pAttr.setXYZ(idx, verts[v][0], verts[v][1], verts[v][2]);
          cAttr.setXYZ(idx, sc[0], sc[1], sc[2]);
          idx++;
        }
      }
      pAttr.needsUpdate = true;
      cAttr.needsUpdate = true;
      this.skidMesh.geometry.setDrawRange(0, idx);
      this.skidDirty = false;
    }
  }

  // =========================================================================
  // MAIN FRAME RENDER
  // =========================================================================
  render(sceneState) {
    const {
      camPos, camTarget, fovDeg, biome, time,
      carState, cfg, stats, world,
      headlightsOn, activeCheckpointIdx, raceActive
    } = sceneState;

    // Camera
    this.camera.fov = fovDeg || 54;
    this.camera.position.set(camPos[0], camPos[1], camPos[2]);
    this.camera.lookAt(camTarget[0], camTarget[1], camTarget[2]);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // Keep sky dome centered on camera
    this.skyMesh.position.copy(this.camera.position);

    // Biome Atmosphere, Fog, Sun & PMREM Environment Map Reflections!
    if (this.lastBiomeId !== biome.id) {
      this.lastBiomeId = biome.id;
      this._lastBiomeObj = biome;
      this.scene.environment = this._buildEnvMap(biome);
      this.scene.fog.color.setRGB(...biome.fogColor);
      this.scene.fog.density = biome.fogDensity * 1.12;
      this.hemiLight.color.setRGB(...biome.ambientSky);
      this.hemiLight.groundColor.setRGB(...biome.ambientGround);
      this.hemiLight.intensity = biome.nightMix > 0.5 ? 0.55 : 1.05;
      this.sunLight.color.setRGB(...biome.sunColor);
      this.sunLight.intensity = biome.nightMix > 0.5 ? 0.85 : 2.65;
      this.skyUniforms.uSunDir.value.set(...biome.sunDir);
      this.skyUniforms.uSunColor.value.set(...biome.sunColor);
      this.skyUniforms.uSkyTop.value.set(...biome.skyTop);
      this.skyUniforms.uSkyHorizon.value.set(...biome.skyHorizon);
      this.skyUniforms.uNightMix.value = biome.nightMix;
      if (this.terrainUniforms) this.terrainUniforms.uAutumnMix.value = biome.autumnMix;
      if (this.forestTrees) this.forestTrees.applyBiomeFoliageColors(biome);
      if (this.realWorldModels) this.realWorldModels.applyBiome(biome);
      if (this.understory) this.understory.applyBiomeUnderstoryColors(biome);
    }
    const animTime = time % 628.3185;
    this.skyUniforms.uTime.value = animTime;
    this.windUniforms.uTime.value = animTime;
    if (this.realWorldModels) this.realWorldModels.updateVisibility(camPos);

    // Move shadow-casting directional sun frustum smoothly with the player's car!
    const sx = biome.sunDir[0] * 55, sy = biome.sunDir[1] * 55, sz = biome.sunDir[2] * 55;
    this.sunLight.position.set(carState.pos[0] + sx, carState.pos[1] + sy, carState.pos[2] + sz);
    this.sunLight.target.position.set(carState.pos[0], carState.pos[1], carState.pos[2]);
    this.sunLight.target.updateMatrixWorld();

    // Dynamic Dirt Bike Headlight, Neon Underglow & Campfire Lights
    if (headlightsOn) {
      const reach = stats.hasLightbar ? 11.5 : 8.5;
      this.headlight.color.setHex(stats.headlightColor || 0xfff4d4);
      this.headlight.position.set(
        carState.pos[0] + carState.forward[0] * reach,
        carState.pos[1] + 2.4,
        carState.pos[2] + carState.forward[2] * reach
      );
      this.headlight.intensity = stats.hasLightbar ? 42 : 26;
      this.headlight.distance = stats.hasLightbar ? 46 : 32;
    } else {
      this.headlight.intensity = 0;
    }

    if (cfg.underglow && cfg.underglow !== 'none') {
      this.underglowLight.color.set(cfg.underglow);
      this.underglowLight.position.set(carState.pos[0], carState.pos[1] + 0.65, carState.pos[2]);
      this.underglowLight.intensity = biome.nightMix > 0.5 ? 16 : 8;
    } else {
      this.underglowLight.intensity = 0;
    }

    const flicker = 0.88 + 0.16 * Math.sin(time * 13.0) + 0.08 * Math.cos(time * 23.0);
    this.campfireLight.position.set(world.campfirePos[0], world.campfirePos[1] + 1.2, world.campfirePos[2]);
    this.campfireLight.intensity = (biome.nightMix > 0.5 ? 24 : 9) * flicker;

    // Update Player Car 3D Transform from Physics Orthonormal Basis (left=+X, up=+Y, forward=+Z)
    this._tmpMat4.set(
      carState.left[0], carState.up[0], carState.forward[0], 0,
      carState.left[1], carState.up[1], carState.forward[1], 0,
      carState.left[2], carState.up[2], carState.forward[2], 0,
      0, 0, 0, 1
    );
    this.carRoot.position.set(carState.pos[0], carState.pos[1], carState.pos[2]);
    this.carRoot.quaternion.setFromRotationMatrix(this._tmpMat4);

    // Whole Dirt Bike + Knobby Tires + Rider leans INTO forest turns around tire contact line!
    this.bikeLeanGroup.rotation.z = -carState.bodyRoll;
    // Dynamic suspension bounce & motocross wheelie / fork dive pitch!
    this.carChassisGroup.position.y = (this.chassisLiftY || 0) + carState.suspOffset;
    this.carChassisGroup.rotation.set(carState.bodyPitch, 0, 0);

    // Spin & Steer Front & Rear Real 3D GLB Knobby Dirt Bike Wheels!
    for (let i = 0; i < this.carWheelPivots.length; i++) {
      const bp = this.carWheelBasePos[i];
      const pivot = this.carWheelPivots[i];
      const spinner = this.carWheelSpinners[i];
      const wScale = stats.wheelScale || 1.0;
      const bounce = (carState.wheelCompress[bp.front ? 0 : 2] || 0) * 0.45;
      pivot.position.y = bp.y * wScale + bounce;
      pivot.rotation.y = bp.front ? carState.steerAngle : 0;
      spinner.rotation.x = carState.wheelSpin;
    }

    // Update Smashable Wooden Crates
    for (let i = 0; i < world.crates.length; i++) {
      const cr = world.crates[i];
      const m = this.crateMeshes[i];
      if (!m) continue;
      m.position.set(cr.x, cr.y, cr.z);
      m.rotation.set(cr.rx, cr.ry, cr.rz);
    }

    // Update Active & Upcoming Next Race Checkpoint Gates
    if (this.checkpointMesh) {
      if (raceActive && world.checkpoints.length > 0) {
        const n = world.checkpoints.length;
        const cp = world.checkpoints[activeCheckpointIdx % n];
        this.checkpointMesh.visible = true;
        this.checkpointMesh.position.set(cp.x, cp.y, cp.z);
        this.checkpointMesh.rotation.set(0, cp.yaw, 0);
        if (this.nextCheckpointMesh) {
          const cpNext = world.checkpoints[(activeCheckpointIdx + 1) % n];
          this.nextCheckpointMesh.visible = true;
          this.nextCheckpointMesh.position.set(cpNext.x, cpNext.y, cpNext.z);
          this.nextCheckpointMesh.rotation.set(0, cpNext.yaw, 0);
        }
      } else {
        this.checkpointMesh.visible = false;
        if (this.nextCheckpointMesh) this.nextCheckpointMesh.visible = false;
      }
    }

    // Sync Real 3D GLB AI Rival Race Vehicles!
    this._syncAIRacers(sceneState.aiRacers, raceActive);

    // Flowing animated ripples along Redwood Creek
    if (this.waterNormalTex) {
      this.waterNormalTex.offset.y = (time * 0.14) % 1.0;
      this.waterNormalTex.offset.x = Math.sin(time * 0.25) * 0.04;
    }

    // Update Particles + Skidmarks
    this._syncParticlesAndSkids(carState.pos, biome, time);

    this.renderer.render(this.scene, this.camera);
  }
}

T.Renderer = ThreeRenderer;
window.dispatchEvent(new Event('timberline-renderer-ready'));
