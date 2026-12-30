import * as THREE from '../vendor/three.module.min.js';
import {
  hash2,
  createSnowTextures,
  createMountainDetailTexture,
  createGlacierTextures,
  createRockTextures,
  createConcreteTexture,
  createCanvasTentTexture,
  createWoodTexture,
  createSnowflakeTexture,
  createAlpineSkyTexture
} from './textures.js';

export function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Continuous 2D smooth value noise for natural sculpted alpine topography
function vNoise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uySafe(uz);
}

function uySafe(v) { return v; }

// 5-octave Ridged Multifractal Noise -> dramatic, realistic Matterhorn / Himalayan arêtes & couloirs
function ridgedFBM(x, z) {
  let sum = 0;
  let amp = 0.54;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < 5; i++) {
    let n = 1.0 - Math.abs(vNoise2(x * freq, z * freq) * 2.0 - 1.0);
    n = n * n * weight;
    weight = Math.max(0.14, Math.min(1.0, n * 1.65));
    sum += n * amp;
    freq *= 2.06;
    amp *= 0.48;
  }
  return sum;
}

// Shared materials for realistic organic snow-laden alpine spruce trees
let _treeMats = null;
function getTreeMats() {
  if (_treeMats) return _treeMats;
  _treeMats = {
    trunk: new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.94 }),
    needleDark: new THREE.MeshStandardMaterial({ color: 0x132721, roughness: 0.9 }),
    needleMid: new THREE.MeshStandardMaterial({ color: 0x1c372d, roughness: 0.88 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xedf6fc, roughness: 0.78 })
  };
  return _treeMats;
}

// Realistic Asymmetrical Snow-Laden Alpine Spruce (organic uneven boughs, tilted trunk, drooping snow)
export function createPineTree(scale = 1, seed = 1) {
  const g = new THREE.Group();
  const mats = getTreeMats();
  const h1 = hash1(seed * 13.7);
  const h2 = hash1(seed * 29.3);
  const h3 = hash1(seed * 41.1);

  const trunkH = 3.2 + h1 * 1.2;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, trunkH, 7), mats.trunk);
  trunk.position.y = trunkH * 0.5;
  trunk.rotation.z = (h2 - 0.5) * 0.08;
  trunk.rotation.x = (h3 - 0.5) * 0.08;
  trunk.castShadow = true;
  g.add(trunk);

  const tiers = [
    { y: 2.5, r: 2.45, h: 2.6 },
    { y: 4.1, r: 2.05, h: 2.45 },
    { y: 5.55, r: 1.58, h: 2.25 },
    { y: 6.85, r: 1.12, h: 1.95 },
    { y: 7.95, r: 0.62, h: 1.55 }
  ];

  tiers.forEach((t, idx) => {
    const rSeed = hash1(seed * 19 + idx * 7.3);
    const ox = (rSeed - 0.5) * 0.24;
    const oz = (hash1(seed * 31 + idx * 5.1) - 0.5) * 0.24;
    const rotY = rSeed * Math.PI * 2;

    // Main irregular conifer bough cluster
    const bough = new THREE.Mesh(
      new THREE.ConeGeometry(t.r * (0.9 + rSeed * 0.2), t.h, 7),
      idx % 2 === 0 ? mats.needleDark : mats.needleMid
    );
    bough.position.set(ox, t.y, oz);
    bough.rotation.set((rSeed - 0.5) * 0.09, rotY, (hash1(idx + seed) - 0.5) * 0.09);
    bough.scale.set(1.0 + (rSeed - 0.5) * 0.22, 1, 1.0 - (rSeed - 0.5) * 0.18);
    bough.castShadow = true;
    bough.receiveShadow = true;
    g.add(bough);

    // Asymmetric heavy winter snow blanket sitting atop each bough tier
    const snowCap = new THREE.Mesh(
      new THREE.ConeGeometry(t.r * 0.85, t.h * 0.52, 7),
      mats.snow
    );
    snowCap.position.set(ox + 0.05, t.y + t.h * 0.28, oz - 0.04);
    snowCap.rotation.copy(bough.rotation);
    snowCap.scale.copy(bough.scale);
    snowCap.receiveShadow = true;
    g.add(snowCap);
  });

  g.scale.setScalar(scale);
  return g;
}

// ======================================================
// SHARED 3D PARTICLE & TRACER EFFECTS MANAGER
// ======================================================
export class WorldParticles {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.tracers = [];

    this.geoBox = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    this.geoShard = new THREE.OctahedronGeometry(0.11, 0);
    this.geoCloud = new THREE.IcosahedronGeometry(0.42, 1);
    this.mats = {
      snow: new THREE.MeshStandardMaterial({ color: 0xf0f8ff, roughness: 0.9 }),
      ice: new THREE.MeshPhysicalMaterial({ color: 0xb6eeff, roughness: 0.18, clearcoat: 0.8 }),
      spark: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
      fire: new THREE.MeshBasicMaterial({ color: 0xff7b29 }),
      hit: new THREE.MeshBasicMaterial({ color: 0x9c202c }),
      smoke: new THREE.MeshBasicMaterial({ color: 0x454e57, transparent: true, opacity: 0.55 }),
      powder: new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: 0.95, transparent: true, opacity: 0.65 }),
      flare: new THREE.MeshBasicMaterial({ color: 0x54cf7a, transparent: true, opacity: 0.45 })
    };
  }

  burst(pos, count, kind = 'snow', speed = 6, spread = 1, gravity = -16, scaleMult = 1) {
    const geo = kind === 'ice' ? this.geoShard : (kind === 'powder' || kind === 'flare' || kind === 'smoke' ? this.geoCloud : this.geoBox);
    const mat = this.mats[kind] || this.mats.snow;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      const s = (0.5 + Math.random() * 1.1) * scaleMult;
      m.scale.setScalar(s);
      m.position.copy(pos);
      m.position.x += (Math.random() - 0.5) * 0.45 * scaleMult;
      m.position.y += (Math.random() - 0.5) * 0.35 * scaleMult;
      m.position.z += (Math.random() - 0.5) * 0.45 * scaleMult;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * speed * spread,
        vy: (Math.random() * 0.72 + 0.28) * speed,
        vz: (Math.random() - 0.5) * speed * spread,
        gravity,
        life: 0.45 + Math.random() * 0.6,
        maxLife: 1.05,
        baseScale: s,
        grow: kind === 'powder' || kind === 'smoke' || kind === 'flare',
        spin: (Math.random() - 0.5) * 8
      });
    }
  }

  addTracer(start, end, color = 0xfff0c2, duration = 0.14) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, geo, mat, life: duration, maxLife: duration });
  }

  clear() {
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles.length = 0;
    for (const t of this.tracers) {
      this.scene.remove(t.line);
      t.geo.dispose();
      t.mat.dispose();
    }
    this.tracers.length = 0;
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.65 * dt;
      const frac = Math.max(0.05, p.life / p.maxLife);
      if (p.grow) {
        p.mesh.scale.setScalar((1.65 - frac * 0.85) * p.baseScale);
      } else {
        p.mesh.scale.setScalar(frac * p.baseScale);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.geo.dispose();
        tr.mat.dispose();
        this.tracers.splice(i, 1);
      } else {
        tr.mat.opacity = tr.life / tr.maxLife;
      }
    }
  }
}

// ======================================================
// 3D VOLUMETRIC ALPINE SNOWFALL & WIND-DRIVEN SPINDRIFT
// ======================================================
export class Snowfall3D {
  constructor(scene, count = 2400) {
    this.count = count;
    this.box = 82;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * this.box;
      pos[i * 3 + 1] = (Math.random() - 0.5) * this.box;
      pos[i * 3 + 2] = (Math.random() - 0.5) * this.box;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: createSnowflakeTexture(),
      color: 0xf4fbff,
      size: 0.28,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.time = 0;
  }

  update(dt, camPos, windX = 2.4, windZ = 1.4, densityBoost = 0) {
    this.time += dt;
    this.points.material.opacity = Math.min(0.96, 0.7 + densityBoost * 0.26);
    this.points.material.size = 0.27 + densityBoost * 0.2;
    const attr = this.points.geometry.attributes.position;
    const arr = attr.array;
    const half = this.box * 0.5;
    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;
      let x = arr[idx] + (windX + Math.sin(this.time * 1.1 + i) * 0.75) * dt;
      let y = arr[idx + 1] - (3.4 + (i % 5) * 0.5) * dt;
      let z = arr[idx + 2] + windZ * dt;

      while (x - camPos.x > half) x -= this.box;
      while (x - camPos.x < -half) x += this.box;
      while (y - camPos.y > half) y -= this.box;
      while (y - camPos.y < -half) y += this.box;
      while (z - camPos.z > half) z -= this.box;
      while (z - camPos.z < -half) z += this.box;

      arr[idx] = x;
      arr[idx + 1] = y;
      arr[idx + 2] = z;
    }
    attr.needsUpdate = true;
  }
}

// ======================================================
// REALISTIC RIDGED-MULTIFRACTAL 3D ALPINE MOUNTAIN RANGE
// ======================================================
function buildRealisticMountainAmphitheater(centerX, baseY, centerZ, innerR, outerR, maxPeakH, seedOffset, mtnMat, aerialTint = 0) {
  const segAng = 160;
  const segRad = 28;
  const geo = new THREE.BufferGeometry();
  const vertCount = (segAng + 1) * (segRad + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let ir = 0; ir <= segRad; ir++) {
    const tR = ir / segRad;
    const rad = innerR + (outerR - innerR) * tR;
    const env = Math.sin(tR * Math.PI) * (0.62 + 0.58 * Math.sin(tR * Math.PI * 0.85));

    for (let ia = 0; ia <= segAng; ia++) {
      const tA = ia / segAng;
      const ang = tA * Math.PI * 2;
      const wx = centerX + Math.cos(ang) * rad;
      const wz = centerZ + Math.sin(ang) * rad;

      const r1 = ridgedFBM(wx * 0.0038 + seedOffset, wz * 0.0038 + seedOffset * 0.7);
      const r2 = ridgedFBM(wx * 0.0105 + 19.3, wz * 0.0105 - 7.1);
      const ridgeProfile = Math.pow(Math.max(0, r1), 1.42) * 0.84 + r2 * 0.22;
      const wy = baseY + ridgeProfile * maxPeakH * env - (1 - env) * 20;

      const vi = ir * (segAng + 1) + ia;
      positions[vi * 3] = wx;
      positions[vi * 3 + 1] = wy;
      positions[vi * 3 + 2] = wz;
      uvs[vi * 2] = tA * 28;
      uvs[vi * 2 + 1] = tR * 9;
    }
  }

  for (let ir = 0; ir < segRad; ir++) {
    for (let ia = 0; ia < segAng; ia++) {
      const a = ir * (segAng + 1) + ia;
      const b = a + 1;
      const c = a + (segAng + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Slope + elevation + aerial perspective shading: dark vertical granite bands + sunlit alpine snowfields!
  const norms = geo.attributes.normal;
  const colors = new Float32Array(vertCount * 3);
  for (let i = 0; i < vertCount; i++) {
    const ny = Math.max(0, norms.getY(i));
    const nx = norms.getX(i);
    const py = positions[i * 3 + 1];
    const altBoost = Math.max(0, Math.min(1, (py - baseY) / (maxPeakH * 0.7)));

    const snowMask = Math.max(0, Math.min(1, (ny - 0.43 + altBoost * 0.14) / 0.26));
    // Sunlit warm-white aspect vs cool blue glacial shadow aspect
    const sunSide = Math.max(0, Math.min(1, (-nx * 0.5 + 0.5)));

    const rx = 0.18 + sunSide * 0.06, ry = 0.22 + sunSide * 0.05, rz = 0.29 + (1 - sunSide) * 0.06;
    const sx = 0.82 + altBoost * 0.14 + sunSide * 0.04;
    const sy = 0.88 + altBoost * 0.09 + sunSide * 0.02;
    const sz = 0.96 + altBoost * 0.03;

    let cr = rx + (sx - rx) * snowMask;
    let cg = ry + (sy - ry) * snowMask;
    let cb = rz + (sz - rz) * snowMask;

    if (aerialTint > 0) {
      cr = cr * (1 - aerialTint) + 0.72 * aerialTint;
      cg = cg * (1 - aerialTint) + 0.83 * aerialTint;
      cb = cb * (1 - aerialTint) + 0.94 * aerialTint;
    }

    colors[i * 3] = Math.min(1, cr);
    colors[i * 3 + 1] = Math.min(1, cg);
    colors[i * 3 + 2] = Math.min(1, cb);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mesh = new THREE.Mesh(geo, mtnMat);
  mesh.receiveShadow = true;
  return mesh;
}

// ======================================================
// MAIN 3D ALPINE WORLD BUILDER
// ======================================================
export class AlpineWorld {
  constructor(scene) {
    this.scene = scene;
    this.snowTex = createSnowTextures([28, 28]);
    this.snowSmallTex = createSnowTextures([10, 10]);
    this.mtnTex = createMountainDetailTexture([18, 18]);
    this.glacierTex = createGlacierTextures([5, 11]);
    this.rockTex = createRockTextures([2, 2]);
    this.concreteTex = createConcreteTexture([3, 2]);
    this.tentTex = createCanvasTentTexture();
    this.woodTex = createWoodTexture([2, 2]);

    this.snowMat = new THREE.MeshStandardMaterial({
      map: this.snowTex.map,
      bumpMap: this.snowTex.bumpMap,
      bumpScale: 0.48,
      roughnessMap: this.snowTex.roughnessMap,
      roughness: 0.82,
      metalness: 0.03
    });

    this.snowRidgeMat = new THREE.MeshStandardMaterial({
      map: this.snowSmallTex.map,
      bumpMap: this.snowSmallTex.bumpMap,
      bumpScale: 0.36,
      roughnessMap: this.snowSmallTex.roughnessMap,
      roughness: 0.79,
      metalness: 0.04
    });

    this.mountainMat = new THREE.MeshStandardMaterial({
      map: this.mtnTex.map,
      bumpMap: this.mtnTex.bumpMap,
      bumpScale: 1.2,
      roughness: 0.87,
      metalness: 0.03,
      vertexColors: true
    });

    this.glacierMat = new THREE.MeshPhysicalMaterial({
      map: this.glacierTex.map,
      bumpMap: this.glacierTex.bumpMap,
      bumpScale: 0.72,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18
    });

    this.rockMat = new THREE.MeshStandardMaterial({
      map: this.rockTex.map,
      roughness: 0.92,
      metalness: 0.04
    });

    this.concreteMat = new THREE.MeshStandardMaterial({
      map: this.concreteTex,
      roughness: 0.88,
      metalness: 0.05
    });

    this.tentMat = new THREE.MeshStandardMaterial({
      map: this.tentTex,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide
    });

    this.woodMat = new THREE.MeshStandardMaterial({
      map: this.woodTex,
      roughness: 0.89,
      metalness: 0.04
    });

    this._buildSkyDome();

    // Unified continuous Act I (Approach) + Act II (85m Climb) + Act III (Summit Ridge -> Walkable Camp Infiltration -> Watchtower/Ridge Overwatch)
    this.act123Group = new THREE.Group();
    // Dedicated 2,800m × 460m Open Backcountry Free-Ride Mountain + Colossal 3D Avalanche
    this.act4Group = new THREE.Group();
    this.scene.add(this.act123Group, this.act4Group);

    this.climbRocks = [];
    this.npcs = [];
    this.fuelBarrels = [];
    this.campColliders = []; // Solid building/truck/crate boxes for player & guard LOS
    this.terrainColliders = []; // Terrain meshes verified by THREE.Raycaster for clear sightlines!
    this.braziers = [];

    this.skiRamps = []; // Natural backcountry wind-sculpted snow cornices & cliff drops!
    this.skiRocks = [];
    this.skiTrees = [];
    this.avalanchePuffs = [];
    this.avalancheBoulders = [];

    this._buildAct123World();
    this._buildAct4SkiWorld();
  }

  _buildSkyDome() {
    const skyGeo = new THREE.SphereGeometry(2400, 36, 22);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createAlpineSkyTexture(),
      side: THREE.BackSide,
      fog: false
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);
  }

  setActiveRegion(actNum) {
    const isSki = actNum === 4;
    this.act123Group.visible = !isSki;
    this.act4Group.visible = isSki;
  }

  // ------------------------------------------------------
  // ACT I: MOUNTAIN APPROACH HEIGHTFIELD (z from +142 down to +2 at Glacier Wall)
  // ------------------------------------------------------
  getApproachCenterX(z) {
    if (z <= 22) return 0;
    const t = Math.min(1, (z - 22) / 25);
    return Math.sin((z - 22) * 0.045) * 9.5 * t;
  }

  getApproachHeight(x, z) {
    const cx = this.getApproachCenterX(z);
    const dx = Math.abs(x - cx);

    if (z > 54 && z < 82) {
      if (dx <= 2.35) {
        const sag = Math.sin(((z - 54) / 28) * Math.PI) * 0.45;
        return 3.35 - sag;
      }
      const edgeT = Math.sin(((z - 54) / 28) * Math.PI);
      return 3.2 - edgeT * 18.0 + Math.max(0, dx - 6) * 0.6;
    }

    const prog = Math.max(0, Math.min(1, (140 - z) / 136));
    const base = 1.5 + prog * 2.8;
    const drifts = Math.sin(x * 0.16 + z * 0.09) * 0.42 + Math.cos(z * 0.21) * 0.22;
    const wallRise = dx > 11 ? Math.pow(dx - 11, 1.45) * 0.45 : 0;
    return base + drifts + wallRise;
  }

  isOnApproachBridge(x, z) {
    const cx = this.getApproachCenterX(z);
    return z > 54 && z < 82 && Math.abs(x - cx) <= 2.4;
  }

  // Glacier wall surface Z offset at (x, y)
  getWallSurfaceZ(x, y) {
    const ridge = Math.sin(x * 0.26) * 0.8 + Math.cos(y * 0.22 + x * 0.13) * 0.55;
    const overhang = y > 76 ? (y - 76) * 0.1 : 0;
    const sideCurve = -Math.pow(Math.abs(x) / 24, 2.2) * 5.0;
    return ridge + overhang + sideCurve;
  }

  // ------------------------------------------------------
  // ACT III: SEAMLESS CONTINUOUS TERRAIN FROM SUMMIT RIDGE DOWN INTO OUTPOST K-7!
  //   z ∈ [-1, -18]:  North Summit Overwatch Ridge (y = 86.0 -> 83.4m)
  //   z ∈ [-18, -56]: Walkable Concave Snow Slope & Trail down into camp (y = 83.4 -> 66.0m)
  //   z ∈ [-56, -135]: Outpost K-7 Valley Bowl (y = 66.0m flat courtyard + outer snowdrifts)
  // ------------------------------------------------------
  getAct3TerrainHeight(x, z) {
    const drift = Math.sin(x * 0.18 + z * 0.12) * 0.15 + Math.cos(z * 0.24) * 0.1;

    if (z >= -18) {
      // Summit Ridge plateau (crest around z=-6, cleanly sloping brow from z=-10..-18 for ZERO prone occlusion!)
      const brow = z < -10 ? (z + 10) * 0.325 : 0;
      const sideRise = Math.abs(x) > 36 ? Math.pow(Math.abs(x) - 36, 1.35) * 0.35 : 0;
      return 86.0 + brow + drift * 0.8 + sideRise;
    }

    if (z > -56) {
      // Concave alpine snow descent: drops smoothly from 83.4m at z=-18 to 66.0m at z=-56!
      // Concave exponent (1.42) keeps sightlines from North Ridge 100% unobstructed while staying comfortably walkable!
      const t = (z + 18) / -38; // 0 at top brow, 1 at camp basin
      const base = 66.0 + 17.4 * Math.pow(1 - t, 1.42);
      // Subtle natural wind-carved trail indentation winding down west-center (x ≈ -11) into camp
      const trailX = -11 + Math.sin(t * Math.PI) * 5;
      const trailCut = Math.exp(-Math.pow((x - trailX) / 5.5, 2)) * 0.35 * Math.sin(t * Math.PI);
      const sideRise = Math.abs(x) > 40 ? Math.pow(Math.abs(x) - 40, 1.4) * 0.45 : 0;
      return base - trailCut + drift + sideRise;
    }

    // Outpost K-7 Camp Basin (flat compacted snow courtyard at y = 66.0, gentle snowdrifts around perimeter)
    const inYard = Math.abs(x) < 38 && z > -114 && z < -58;
    const outerRiseX = Math.abs(x) > 46 ? Math.pow(Math.abs(x) - 46, 1.45) * 0.42 : 0;
    const outerRiseZ = z < -120 ? Math.pow(-120 - z, 1.45) * 0.45 : 0;
    return 66.0 + (inYard ? 0.08 : drift * 1.4) + outerRiseX + outerRiseZ;
  }

  // Alias for Act 2 mantle compatibility
  getSummitHeight(x, z) {
    return this.getAct3TerrainHeight(x, z);
  }

  // Walkable surface solver for Act III including the Climbable 2-Flight Timber Watchtower!
  // Watchtower Deck: x ∈ [21.2, 26.8], z ∈ [-68.8, -63.2], y = 77.2m (11.2m above camp!)
  // Flight 1 (East stairs going North): x ∈ [26.8, 29.3], z ∈ [-69.0, -56.5], y = 66.0 -> 71.8m
  // Mid-Landing (NE corner):            x ∈ [26.6, 29.4], z ∈ [-71.4, -68.8], y = 71.8m
  // Flight 2 (North stairs going West): x ∈ [21.2, 26.8], z ∈ [-71.3, -68.8], y = 71.8 -> 77.2m
  getAct3WalkInfo(x, z, currentFootY = 66) {
    const terrainY = this.getAct3TerrainHeight(x, z);

    // 1. Watchtower Top Observation Deck
    if (x >= 21.1 && x <= 26.9 && z >= -68.9 && z <= -63.1 && currentFootY >= 74.6) {
      return { y: 77.2, onWood: true, onTower: true };
    }

    // 2. Flight 2 (North stairs rising West from mid-landing to top deck)
    if (x >= 21.1 && x <= 26.9 && z >= -71.4 && z <= -68.7) {
      const u = Math.max(0, Math.min(1, (26.8 - x) / 5.6));
      const sy = 71.8 + u * 5.4;
      if (currentFootY >= sy - 2.6 && currentFootY <= sy + 3.2) {
        return { y: sy, onWood: true, onTower: sy >= 74.5 };
      }
    }

    // 3. Mid-Landing (NE corner)
    if (x >= 26.6 && x <= 29.5 && z >= -71.5 && z <= -68.7) {
      if (currentFootY >= 69.2 && currentFootY <= 74.6) {
        return { y: 71.8, onWood: true, onTower: false };
      }
    }

    // 4. Flight 1 (East stairs rising North from snow ground at z=-56.5 up to mid-landing at z=-69.0)
    if (x >= 26.7 && x <= 29.5 && z >= -69.1 && z <= -56.2) {
      const u = Math.max(0, Math.min(1, (-56.5 - z) / 12.5));
      const sy = 66.05 + u * 5.75;
      if (currentFootY >= sy - 2.6 && currentFootY <= sy + 2.8) {
        return { y: sy, onWood: true, onTower: false };
      }
    }

    return { y: terrainY, onWood: false, onTower: false };
  }

  // ------------------------------------------------------
  // BUILD ACTS I, II & III CONTINUOUS ALPINE MOUNTAIN WORLD
  // ------------------------------------------------------
  _buildAct123World() {
    const g = this.act123Group;

    // 1. MULTI-LAYERED 360° REALISTIC RIDGED-NOISE ALPINE MASSIFS & DISTANT HIMALAYAN HORIZON
    g.add(buildRealisticMountainAmphitheater(0, 14, -55, 195, 590, 295, 3.7, this.mountainMat, 0.04));
    g.add(buildRealisticMountainAmphitheater(0, -8, -55, 540, 1340, 520, 17.4, this.mountainMat, 0.24));

    // Layered valley cloud banks drifting deep in the alpine gorges
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xe6f2fc, transparent: true, opacity: 0.22, depthWrite: false });
    for (let i = 0; i < 30; i++) {
      const ang = (i / 30) * Math.PI * 2;
      const r = 175 + hash1(i * 17) * 320;
      const puff = new THREE.Mesh(new THREE.CircleGeometry(52 + hash1(i * 9) * 65, 16), cloudMat);
      puff.rotation.x = -Math.PI * 0.5;
      puff.position.set(Math.cos(ang) * r, 16 + hash1(i * 5) * 18, -50 + Math.sin(ang) * r);
      g.add(puff);
    }

    // 2. ACT I: SCULPTED 3D SNOWY MOUNTAIN APPROACH TRAIL (z = +1 to +151)
    const appGeo = new THREE.PlaneGeometry(92, 150, 58, 92);
    appGeo.rotateX(-Math.PI * 0.5);
    const aPos = appGeo.attributes.position;
    const aCol = new Float32Array(aPos.count * 3);
    for (let i = 0; i < aPos.count; i++) {
      const lx = aPos.getX(i);
      const lz = aPos.getZ(i) + 76;
      const cx = this.getApproachCenterX(lz);
      const wx = lx + cx * 0.5;
      const dx = Math.abs(wx - cx);
      let wy;
      if (lz > 54 && lz < 82) {
        const edgeT = Math.sin(((lz - 54) / 28) * Math.PI);
        wy = 3.1 - edgeT * 19.0 + (dx > 10 ? Math.pow(dx - 10, 1.45) * 0.45 : 0);
      } else {
        wy = this.getApproachHeight(wx, lz);
      }
      aPos.setXYZ(i, wx, wy, lz);

      const inCrevasse = wy < 0.5 ? Math.min(1, (0.5 - wy) / 14) : 0;
      aCol[i * 3]     = 0.95 - inCrevasse * 0.62;
      aCol[i * 3 + 1] = 0.98 - inCrevasse * 0.25;
      aCol[i * 3 + 2] = 1.00 - inCrevasse * 0.04;
    }
    appGeo.setAttribute('color', new THREE.BufferAttribute(aCol, 3));
    appGeo.computeVertexNormals();

    const approachMat = new THREE.MeshStandardMaterial({
      map: this.snowTex.map,
      bumpMap: this.snowTex.bumpMap,
      bumpScale: 0.48,
      roughnessMap: this.snowTex.roughnessMap,
      roughness: 0.81,
      metalness: 0.03,
      vertexColors: true
    });
    const approachMesh = new THREE.Mesh(appGeo, approachMat);
    approachMesh.receiveShadow = true;
    g.add(approachMesh);

    // 3D Weathered Timber & Hemp Rope Suspension Bridge across Crevasse (z = 54..82)
    this._buildCrevasseBridge(g);

    // Weathered expedition bamboo poles with faded canvas pennants + natural alpine boulders & spruce groves
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x8a7558, roughness: 0.88 });
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xc98a2b, roughness: 0.85, side: THREE.DoubleSide });
    for (let z = 128; z >= 18; z -= 20) {
      if (z > 52 && z < 84) continue;
      const cx = this.getApproachCenterX(z);
      const side = (z % 40 === 0) ? -4.4 : 4.4;
      const fx = cx + side;
      const fy = this.getApproachHeight(fx, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.2, 6), poleMat);
      pole.position.set(fx, fy + 1.05, z);
      pole.rotation.z = (hash1(z) - 0.5) * 0.14;
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.34), flagMat);
      flag.position.set(fx + (side > 0 ? 0.34 : -0.34), fy + 1.88, z);
      g.add(pole, flag);
    }

    for (let z = 138; z >= 14; z -= 11) {
      if (z > 54 && z < 82) continue;
      const cx = this.getApproachCenterX(z);
      [-1, 1].forEach(side => {
        const tx = cx + side * (10 + hash1(z * 3 + side) * 16);
        const ty = this.getApproachHeight(tx, z);
        g.add(this._placed(createPineTree(1.0 + hash1(z * 7 + side) * 0.95, z * 3 + side), tx, ty - 0.35, z));
      });
    }

    // Realistic Army Climbing Anchor Piton + Small Green Chemical Flare Stick on Snow at Wall Base
    this.climbStartBeacon = new THREE.Group();
    const flareStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8),
      new THREE.MeshStandardMaterial({ color: 0x38d86b, emissive: 0x22a84e, emissiveIntensity: 1.6, roughness: 0.4 })
    );
    flareStick.position.set(0, 0.18, 0);
    flareStick.rotation.z = 0.25;
    const ropeCoil = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.055, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xb6955c, roughness: 0.9 })
    );
    ropeCoil.rotation.x = Math.PI * 0.5;
    ropeCoil.position.set(0.55, 0.06, 0.2);
    const flareLight = new THREE.PointLight(0x52eb84, 1.8, 9);
    flareLight.position.set(0, 0.55, 0);
    this.climbStartBeacon.add(flareStick, ropeCoil, flareLight);
    this.climbStartBeacon.position.set(0, this.getApproachHeight(0, 6.8), 6.8);
    g.add(this.climbStartBeacon);

    // 3. ACT II: MASSIVE 85-METER SCULPTED 3D GLACIAL ICE WALL (y = -4 to +87, z ≈ 0)
    const wallGeo = new THREE.PlaneGeometry(58, 92, 52, 88);
    const wPos = wallGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const vx = wPos.getX(i);
      const vy = wPos.getY(i) + 42;
      wPos.setZ(i, this.getWallSurfaceZ(vx, vy));
    }
    wallGeo.computeVertexNormals();
    const wallMesh = new THREE.Mesh(wallGeo, this.glacierMat);
    wallMesh.position.set(0, 42, 0);
    wallMesh.receiveShadow = true;
    wallMesh.castShadow = true;
    g.add(wallMesh);

    // Flanking granite buttresses anchoring the ice wall into the surrounding mountain massif
    [-34, 34].forEach(sx => {
      const shGeo = new THREE.DodecahedronGeometry(26, 2);
      shGeo.scale(0.88, 2.35, 1.15);
      const sh = new THREE.Mesh(shGeo, this.rockMat);
      sh.position.set(sx, 40, -10);
      g.add(sh);
    });

    // 11 Protruding 3D Granite Crags embedded along the glacier face
    const rockCoords = [
      [-3.5, 14], [4.0, 20], [-1.0, 27], [5.2, 33], [-4.8, 39],
      [2.2, 46], [-3.8, 52], [4.6, 59], [-1.5, 65], [3.5, 72], [-4.0, 78]
    ];
    rockCoords.forEach(([rx, ry]) => {
      const rad = 1.45 + hash1(rx * 7 + ry) * 0.55;
      const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), this.rockMat);
      mesh.scale.set(1.25, 0.85, 0.72);
      mesh.position.set(rx, ry, this.getWallSurfaceZ(rx, ry) + 0.7);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      this.climbRocks.push({ x: rx, y: ry, r: rad * 1.1, mesh });
    });

    // Natural Snow Cornice Ledges sticking out horizontally along the wall
    [28, 56].forEach((ly, i) => {
      const lx = i === 0 ? 5.2 : -5.2;
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.3, 2.8), this.snowRidgeMat);
      ledge.position.set(lx, ly, this.getWallSurfaceZ(lx, ly) + 1.0);
      ledge.receiveShadow = true;
      g.add(ledge);
    });

    // 4. ACT III: CONTINUOUS WALKABLE TERRAIN (SUMMIT RIDGE -> SNOWY SLOPE -> OUTPOST K-7 BASIN!)
    // Covers x ∈ [-75, +75], z ∈ [+1, -145] seamlessly with zero gaps!
    const act3W = 150;
    const act3L = 148;
    const act3Geo = new THREE.PlaneGeometry(act3W, act3L, 84, 88);
    act3Geo.rotateX(-Math.PI * 0.5);
    const tPos = act3Geo.attributes.position;
    const tCol = new Float32Array(tPos.count * 3);
    for (let i = 0; i < tPos.count; i++) {
      const wx = tPos.getX(i);
      const wz = tPos.getZ(i) - 73; // world z from +1 to -147
      const wy = this.getAct3TerrainHeight(wx, wz);
      tPos.setXYZ(i, wx, wy, wz);

      // Subtle darker compacted snow along the descending trail & courtyard, crisp white powder on ridges
      const trailT = Math.max(0, Math.min(1, (wz + 18) / -38));
      const trailX = -11 + Math.sin(trailT * Math.PI) * 5;
      const onTrail = wz < -16 && wz > -58 ? Math.exp(-Math.pow((wx - trailX) / 4.2, 2)) : 0;
      const inYard = Math.abs(wx) < 38 && wz > -114 && wz < -58 ? 1 : 0;
      const shade = 0.96 - onTrail * 0.08 - inYard * 0.05;
      tCol[i * 3]     = shade * 0.94;
      tCol[i * 3 + 1] = shade * 0.97;
      tCol[i * 3 + 2] = shade * 1.00;
    }
    act3Geo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
    act3Geo.computeVertexNormals();

    const act3TerrainMat = new THREE.MeshStandardMaterial({
      map: this.snowTex.map,
      bumpMap: this.snowTex.bumpMap,
      bumpScale: 0.44,
      roughnessMap: this.snowTex.roughnessMap,
      roughness: 0.8,
      metalness: 0.03,
      vertexColors: true
    });
    const act3TerrainMesh = new THREE.Mesh(act3Geo, act3TerrainMat);
    act3TerrainMesh.receiveShadow = true;
    g.add(act3TerrainMesh);
    this.terrainColliders.push(act3TerrainMesh);

    // Subtle trail rocks & alpine evergreens flanking the Summit Ridge and Descending Path
    // (Leaving center sightline from Summit Ridge to Camp Courtyard 100% WIDE OPEN!)
    const ridgeTrees = [
      [-26, -12, 1.1], [-22, -24, 1.2], [-30, -36, 1.35], [-26, -48, 1.15],
      [22, -10, 1.05], [27, -25, 1.25], [34, -40, 1.3], [36, -54, 1.2],
      [-40, -68, 1.4], [-42, -88, 1.5], [-38, -110, 1.35],
      [44, -74, 1.35], [46, -98, 1.45], [38, -118, 1.4],
      [-18, -122, 1.4], [4, -124, 1.5], [24, -122, 1.35]
    ];
    ridgeTrees.forEach(([tx, tz, sc], idx) => {
      const ty = this.getAct3TerrainHeight(tx, tz);
      g.add(this._placed(createPineTree(sc, idx + 101), tx, ty - 0.35, tz));
    });

    // Natural weathered granite boulders framing the ridge flanks & descending trail
    const trailRocks = [
      [-18, -15, 1.8], [16, -15, 2.0], [-19, -32, 2.1], [15, -34, 1.7],
      [-22, -48, 2.2], [-2, -46, 1.4], [14, -49, 1.9]
    ];
    trailRocks.forEach(([rx, rz, rad], idx) => {
      const ry = this.getAct3TerrainHeight(rx, rz);
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), this.rockMat);
      rk.scale.set(1.25, 0.72, 1.05);
      rk.position.set(rx, ry + rad * 0.25, rz);
      rk.rotation.y = idx * 1.1;
      rk.castShadow = true;
      rk.receiveShadow = true;
      g.add(rk);
    });

    // Planted Alpine Skis on the North Summit Ridge (ready visually near your extraction line)
    const plantedSkis = new THREE.Group();
    [-0.18, 0.18].forEach((ox, i) => {
      const ski = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 2.0, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.48 })
      );
      ski.position.set(ox, 0.95, 0);
      ski.rotation.z = i === 0 ? 0.07 : -0.05;
      plantedSkis.add(ski);
    });
    plantedSkis.position.set(-5.2, this.getAct3TerrainHeight(-5.2, -6.5), -6.5);
    plantedSkis.rotation.y = 0.45;
    g.add(plantedSkis);

    // 5. OUTPOST K-7 ENEMY CAMP AT (0, 66.0, -86) — FULLY INFILTRABLE!
    this._buildOutpostK7(g, 0, 66.0, -86);

    // 6. HIGH OVERHANGING SNOW CORNICE WALL (Fractures visibly when your sniper shot triggers the Avalanche!)
    this.act3AvalancheFX = new THREE.Group();
    this.act3AvalancheFX.visible = false;
    const avCloudMat = new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: 0.92, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 18; i++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(4.5 + hash1(i * 11) * 6, 2), avCloudMat);
      puff.position.set((i - 8.5) * 10, 92 + hash1(i * 7) * 12, -135 - hash1(i * 5) * 18);
      this.act3AvalancheFX.add(puff);
    }
    g.add(this.act3AvalancheFX);
  }

  _buildCrevasseBridge(parent) {
    const bridge = new THREE.Group();
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb69560, roughness: 0.9 });

    for (let z = 54.4; z <= 81.6; z += 0.9) {
      const cx = this.getApproachCenterX(z);
      const t = (z - 54) / 28;
      const y = 3.35 - Math.sin(t * Math.PI) * 0.45;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.68), this.woodMat);
      plank.position.set(cx, y - 0.05, z);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridge.add(plank);
    }

    [-2.15, 2.15].forEach(side => {
      const pts = [];
      for (let z = 54; z <= 82; z += 4) {
        const cx = this.getApproachCenterX(z);
        const t = (z - 54) / 28;
        const y = 3.35 - Math.sin(t * Math.PI) * 0.45;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.35, 6), this.woodMat);
        post.position.set(cx + side, y + 0.65, z);
        bridge.add(post);
        pts.push(new THREE.Vector3(cx + side, y + 1.25, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.045, 6, false), ropeMat);
      bridge.add(rope);
    });

    parent.add(bridge);
  }

  // Realistic pickupable M24 Arctic Sniper Rifle resting on timber weapon rack inside Armory Tent (NO arcade yellow beam!)
  _buildGroundSniperPickup() {
    const g = new THREE.Group();
    const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1e2730, roughness: 0.3, metalness: 0.85 });
    const olive = new THREE.MeshStandardMaterial({ color: 0x455640, roughness: 0.72 });
    const camo = new THREE.MeshStandardMaterial({ color: 0xdce6ee, roughness: 0.76 });

    const rifle = new THREE.Group();
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.52), camo);
    stock.position.set(0, 0.06, 0.28);
    const recv = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.42), olive);
    recv.position.set(0, 0.07, -0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.96, 10), gunMetal);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.095, -0.74);
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.25, 10), gunMetal);
    suppressor.rotation.x = Math.PI * 0.5;
    suppressor.position.set(0, 0.095, -1.25);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.38, 12), gunMetal);
    scope.rotation.x = Math.PI * 0.5;
    scope.position.set(0, 0.18, -0.15);
    rifle.add(stock, recv, barrel, suppressor, scope);
    rifle.rotation.y = Math.PI * 0.5;
    g.add(rifle);

    // Subtle realistic optical steel glint on the scope lens (gentle, authentic, non-arcade)
    this.pickupGlint = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe8b0, transparent: true, opacity: 0.75 })
    );
    this.pickupGlint.position.set(-0.15, 0.2, 0);
    g.add(this.pickupGlint);

    return g;
  }

  _addCampCollider(minX, maxX, minY, maxY, minZ, maxZ, blocksLOS = true) {
    this.campColliders.push({ minX, maxX, minY, maxY, minZ, maxZ, blocksLOS });
  }

  _buildOutpostK7(parent, bx, by, bz) {
    // Camp courtyard spans roughly x ∈ [-38, +38], z ∈ [-112, -60] centered at (0, 66, -86)
    const base = new THREE.Group();
    base.position.set(bx, by, bz);
    parent.add(base);

    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1d2630, roughness: 0.55, metalness: 0.5 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x455360, roughness: 0.9 });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x8e8674, roughness: 0.96 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x3b4938, roughness: 0.88 });
    this.baseWinMat = new THREE.MeshBasicMaterial({ color: 0xffcf82 });
    this.baseBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b4a });

    // 1. Perimeter Fence Posts + Wire (Open infiltration gaps on North-West x∈[-22,-6] & North-East x∈[14,22])
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x384552, roughness: 0.7 });
    for (let fx = -38; fx <= 38; fx += 6) {
      [-26, 26].forEach(fz => {
        // Leave clear natural gaps on the North side (fz=+26 -> world z=-60) so player sneaks in smoothly!
        if (fz === 26 && ((fx >= -24 && fx <= -4) || (fx >= 12 && fx <= 30))) return;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.7, 6), this.woodMat);
        post.position.set(fx, 1.35, fz);
        base.add(post);
      });
    }
    // Side fence posts (x = -38 and x = +38)
    for (let fz = -24; fz <= 24; fz += 6) {
      [-38, 38].forEach(fx => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.7, 6), this.woodMat);
        post.position.set(fx, 1.35, fz);
        base.add(post);
      });
    }

    // 2. OPEN-FLAP MILITARY ARMORY TENT (World pos: x=-20, y=66, z=-74 -> local x=-20, z=+12!)
    // Easily reachable by sneaking down the West snow slope right into the NW camp perimeter!
    const tentX = -20, tentZ = 12; // world (-20, 66, -74)
    const tent = new THREE.Group();
    tent.position.set(tentX, 0, tentZ);

    // Timber floor decking inside tent
    const tFloor = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.18, 6.2), this.woodMat);
    tFloor.position.set(0, 0.09, 0);
    tFloor.receiveShadow = true;
    tent.add(tFloor);

    // Back wall (West x=-3.7) & South wall (z=-3.0) & North wall with open side entrance
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 6.1), this.tentMat);
    backWall.position.set(-3.7, 1.25, 0);
    backWall.castShadow = true;
    tent.add(backWall);

    const southWall = new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.5, 0.16), this.tentMat);
    southWall.position.set(0, 1.25, -3.0);
    southWall.castShadow = true;
    tent.add(southWall);

    // North wall leaves a wide 3.2m open doorway facing the snow trail (+Z)!
    const northWallL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 0.16), this.tentMat);
    northWallL.position.set(-2.65, 1.25, 3.0);
    const northWallR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 0.16), this.tentMat);
    northWallR.position.set(2.65, 1.25, 3.0);
    tent.add(northWallL, northWallR);

    // East wall also has an open doorway facing courtyard (+X)
    const eastWallS = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 1.8), this.tentMat);
    eastWallS.position.set(3.7, 1.25, -2.1);
    const eastWallN = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 1.8), this.tentMat);
    eastWallN.position.set(3.7, 1.25, 2.1);
    tent.add(eastWallS, eastWallN);

    // Pitched A-frame canvas roof with natural snow buildup
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.16, 4.1), this.tentMat);
    roofL.position.set(0, 3.35, -1.65);
    roofL.rotation.x = 0.44;
    roofL.castShadow = true;
    const roofR = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.16, 4.1), this.tentMat);
    roofR.position.set(0, 3.35, 1.65);
    roofR.rotation.x = -0.44;
    roofR.castShadow = true;
    const ridgeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 8.0, 6), this.woodMat);
    ridgeBeam.rotation.z = Math.PI * 0.5;
    ridgeBeam.position.set(0, 4.2, 0);
    tent.add(roofL, roofR, ridgeBeam);

    // Warm glowing military field worklamp hanging inside Armory Tent (draws player eye naturally!)
    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd584 })
    );
    lampBulb.position.set(0, 3.65, 0);
    const tentLight = new THREE.PointLight(0xffbe68, 3.2, 18);
    tentLight.position.set(0, 3.4, 0);
    tent.add(lampBulb, tentLight);

    // Wooden Armory Workbench & Confiscated Weapon Crates inside tent
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 1.1), this.woodMat);
    table.position.set(-1.1, 0.55, -1.4);
    table.castShadow = true;
    table.receiveShadow = true;
    tent.add(table);

    const ammoCrate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 0.9), crateMat);
    ammoCrate.position.set(1.6, 0.45, -1.8);
    const outerCrate1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1.1), crateMat);
    outerCrate1.position.set(-4.7, 0.45, 1.8);
    const outerCrate2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 1.1), crateMat);
    outerCrate2.position.set(-4.6, 1.25, 1.8);
    outerCrate2.rotation.y = 0.28;
    tent.add(ammoCrate, outerCrate1, outerCrate2);

    base.add(tent);

    // Solid colliders for Armory Tent back & south walls (leaving North & East doorways completely open!)
    const wtX = bx + tentX, wtZ = bz + tentZ;
    this._addCampCollider(wtX - 4.0, wtX - 3.4, by, by + 3.5, wtZ - 3.2, wtZ + 3.2, true);
    this._addCampCollider(wtX - 3.9, wtX + 3.9, by, by + 3.5, wtZ - 3.3, wtZ - 2.7, true);

    // PLACE PICKUPABLE 3D M24 ARCTIC SNIPER RIFLE ON THE WORKBENCH INSIDE THE ARMORY TENT!
    this.pickupSniper = this._buildGroundSniperPickup();
    this.pickupSniper.position.set(wtX - 1.1, by + 1.08, wtZ - 1.4);
    parent.add(this.pickupSniper);

    // 3. WALKABLE TIMBER WATCHTOWER AT WORLD (24, 66, -66) -> local (24, 0, +20)!
    // 2-Flight Frosted Timber Staircase climbing smoothly up to y = 77.2m (11.2m high!)
    this._buildWalkableWatchtower(parent, 24, by, -66);

    // 4. MAIN COMMAND BUNKER (South-West of courtyard -> world (-10, 66, -104), local (-10, 0, -18))
    const bunker1 = new THREE.Mesh(new THREE.BoxGeometry(20, 6.8, 12), this.concreteMat);
    bunker1.position.set(-10, 3.4, -18);
    bunker1.castShadow = true;
    bunker1.receiveShadow = true;
    base.add(bunker1);
    const roof1 = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.9, 13.2), this.snowRidgeMat);
    roof1.position.set(-10, 7.1, -18);
    base.add(roof1);
    for (let i = 0; i < 4; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 0.25), this.baseWinMat);
      win.position.set(-17 + i * 4.6, 4.1, -11.95);
      base.add(win);
    }
    const b1Door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 0.3), darkSteel);
    b1Door.position.set(-10, 1.6, -11.95);
    base.add(b1Door);
    this._addCampCollider(bx - 20.2, bx + 0.2, by, by + 7.5, bz - 24.2, bz - 11.8, true);

    // 5. EW COMMS JAMMER & RADAR BUNKER (South-East -> world (14, 66, -105), local (14, 0, -19))
    const bunker2 = new THREE.Mesh(new THREE.BoxGeometry(16, 6.4, 11), this.concreteMat);
    bunker2.position.set(14, 3.2, -19);
    bunker2.castShadow = true;
    bunker2.receiveShadow = true;
    base.add(bunker2);
    const roof2 = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.85, 12.2), this.snowRidgeMat);
    roof2.position.set(14, 6.7, -19);
    base.add(roof2);
    const cyanWinMat = new THREE.MeshBasicMaterial({ color: 0x6cd8f5 });
    for (let i = 0; i < 3; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.25), cyanWinMat);
      win.position.set(9.2 + i * 4.8, 3.9, -13.45);
      base.add(win);
    }
    this._addCampCollider(bx + 5.8, bx + 22.2, by, by + 7.2, bz - 24.7, bz - 13.3, true);

    // Spinning 3D EW Comms Jammer Dish (what cut off your team's radio!)
    this.radarDish = new THREE.Group();
    this.radarDish.position.set(15, 7.2, -19);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 4.8, 8), darkSteel);
    mast.position.y = 2.4;
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(3.0, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshStandardMaterial({ color: 0xd0dfe8, roughness: 0.4, metalness: 0.45, side: THREE.DoubleSide })
    );
    dish.position.set(0, 5.1, 0.35);
    dish.rotation.x = Math.PI * 0.38;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), this.baseBeaconMat);
    beacon.position.y = 7.4;
    this.radarDish.add(mast, dish, beacon);
    base.add(this.radarDish);

    // 6. EVACUATION HELIPAD & PARKED ENEMY CHOPPER (East Flank -> local (30, 0, -6) -> world (30, 66, -92))
    const heliPad = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.0, 0.35, 24), padMat);
    heliPad.position.set(30, 0.2, -6);
    base.add(heliPad);
    const heliRing = new THREE.Mesh(
      new THREE.RingGeometry(6.4, 7.1, 28),
      new THREE.MeshBasicMaterial({ color: 0xd8a83e, side: THREE.DoubleSide })
    );
    heliRing.rotation.x = -Math.PI * 0.5;
    heliRing.position.set(30, 0.4, -6);
    base.add(heliRing);

    this.enemyChopper = this._buildHelicopter(0x1f2831, 0x4b93b5);
    this.enemyChopper.position.set(31, 2.15, -6);
    this.enemyChopper.rotation.y = -0.65;
    base.add(this.enemyChopper);

    // 7. PARKED ARMORED WINTER SNOWCAT TRUCK + STEALTH COVER CRATES & SANDBAGS + BRAZIERS
    const truck = new THREE.Group();
    const tBody = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.2, 6.0), new THREE.MeshStandardMaterial({ color: 0x354236, roughness: 0.85 }));
    tBody.position.y = 1.55;
    tBody.castShadow = true;
    const tCab = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.75, 2.3), darkSteel);
    tCab.position.set(0, 1.45, 4.0);
    tCab.castShadow = true;
    const tSnow = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.25, 5.8), this.snowRidgeMat);
    tSnow.position.y = 2.75;
    truck.add(tBody, tCab, tSnow);
    truck.position.set(-25, 0.15, -4); // world (-25, 66, -90)
    truck.rotation.y = 0.22;
    base.add(truck);
    this._addCampCollider(bx - 27.2, bx - 22.8, by, by + 3.0, bz - 8.2, bz + 1.5, true);

    // Stealth Cover Sandbags & Supply Stacks around Camp
    const coverDefs = [
      [-10, 14, 5.5, 1.25, 1.2],   // Near NW camp approach
      [-9, 3, 4.8, 1.35, 1.3],     // Between Armory Tent and Courtyard (great stealth cover!)
      [6, 12, 5.2, 1.25, 1.2],     // Central-North cover approaching Watchtower
      [14, 4, 4.2, 1.25, 1.2],     // East courtyard cover
      [-17, -4, 3.6, 1.35, 1.8]    // Crate stack near Command Bunker
    ];
    coverDefs.forEach(([cx, cz, cw, ch, cd]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), sandbagMat);
      m.position.set(cx, ch * 0.5, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      base.add(m);
      this._addCampCollider(bx + cx - cw * 0.5, bx + cx + cw * 0.5, by, by + ch, bz + cz - cd * 0.5, bz + cz + cd * 0.5, true);
    });

    // Flickering Warm Fire Braziers (adds grounded cold-weather realism & lighting!)
    [[-12, 8], [10, 8], [-4, -10], [19, -2]].forEach(([fx, fz]) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 1.05, 10), darkSteel);
      barrel.position.set(fx, 0.52, fz);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.72, 6),
        new THREE.MeshBasicMaterial({ color: 0xff8c2b })
      );
      flame.position.set(fx, 1.25, fz);
      const light = new THREE.PointLight(0xff9438, 2.2, 14);
      light.position.set(fx, 1.6, fz);
      base.add(barrel, flame, light);
      this.braziers.push({ flame, light, phase: Math.random() * 6 });
    });

    // 3 Explodable Fuel Barrels
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xa8242e, roughness: 0.48, metalness: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd8a83e, roughness: 0.5 });
    [[-4, 0.9, -4], [16, 0.9, -8], [-20, 0.9, 1]].forEach(([fx, fy, fz]) => {
      const bg = new THREE.Group();
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.55, 12), barrelMat);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.22, 12), stripeMat);
      bg.add(cyl, band);
      bg.position.set(bx + fx, by + fy, bz + fz);
      parent.add(bg);
      this.fuelBarrels.push({ group: bg, pos: bg.position, intact: true });
    });

    // 8. 7 REALISTIC ARTICULATED 3D PERSONNEL IN OUTPOST K-7 (Natural human scale, ZERO arcade icons!)
    // Main Target (Enemy Spy Commander "Viper") inspects the central courtyard, command HQ & helipad!
    const npcDefs = [
      {
        id: 'spy', isSpy: true, name: 'ENEMY SPY COMMANDER "VIPER"',
        waypoints: [
          new THREE.Vector3(bx - 3, by + 0.12, bz - 5),
          new THREE.Vector3(bx + 6, by + 0.12, bz - 2),
          new THREE.Vector3(bx + 18, by + 0.12, bz - 7),
          new THREE.Vector3(bx + 4, by + 0.12, bz - 10)
        ],
        speed: 1.85
      },
      // Perimeter & Camp Guards — patrol smoothly with fair stealth lanes into the Armory Tent & Watchtower!
      {
        id: 'g1', isSpy: false, name: 'ARMORY SENTRY',
        waypoints: [new THREE.Vector3(bx - 12, by + 0.12, bz + 16), new THREE.Vector3(bx - 10, by + 0.12, bz + 5)],
        speed: 1.6
      },
      {
        id: 'g2', isSpy: false, name: 'COURTYARD PATROL',
        waypoints: [new THREE.Vector3(bx - 4, by + 0.12, bz + 8), new THREE.Vector3(bx + 10, by + 0.12, bz + 6)],
        speed: 1.7
      },
      {
        id: 'g3', isSpy: false, name: 'BUNKER GUARD',
        waypoints: [new THREE.Vector3(bx - 16, by + 0.12, bz - 9), new THREE.Vector3(bx - 4, by + 0.12, bz - 10)],
        speed: 1.55
      },
      {
        id: 'g4', isSpy: false, name: 'RADAR SENTRY',
        waypoints: [new THREE.Vector3(bx + 6, by + 0.12, bz - 11), new THREE.Vector3(bx + 18, by + 0.12, bz - 11)],
        speed: 1.6
      },
      {
        id: 'g5', isSpy: false, name: 'HELIPAD GUARD',
        waypoints: [new THREE.Vector3(bx + 21, by + 0.12, bz - 1), new THREE.Vector3(bx + 24, by + 0.12, bz - 12)],
        speed: 1.65
      },
      {
        id: 'g6', isSpy: false, name: 'TRUCK SENTRY',
        waypoints: [new THREE.Vector3(bx - 24, by + 0.12, bz + 4), new THREE.Vector3(bx - 28, by + 0.12, bz - 12)],
        speed: 1.55
      }
    ];

    npcDefs.forEach(def => {
      const char = this._buildRealisticCharacter(def.isSpy);
      char.group.position.copy(def.waypoints[0]);
      parent.add(char.group);
      this.npcs.push({
        ...def,
        ...char,
        wpIdx: 0,
        pauseTimer: def.isSpy ? 3.2 : 1.4,
        walkPhase: Math.random() * 6,
        alive: true,
        fleeing: false,
        alerted: false,
        fireTimer: 1.5 + Math.random(),
        fallAngle: 0,
        fleeTarget: new THREE.Vector3(bx + 30, by + 0.12, bz - 6)
      });
    });
  }

  // Walkable Frosted Timber Watchtower with 2-Flight Switchback Stairs up to 11.2m Height!
  _buildWalkableWatchtower(parent, tx, by, tz) {
    const tower = new THREE.Group();
    const deckY = 11.2; // Relative to by (66.0 -> 77.2m world!)
    const darkIron = new THREE.MeshStandardMaterial({ color: 0x242e38, roughness: 0.65, metalness: 0.5 });

    // 4 Heavy Timber Corner Legs
    [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]].forEach(([ox, oz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, deckY + 3.2, 0.36), this.woodMat);
      leg.position.set(tx + ox, by + (deckY + 3.2) * 0.5, tz + oz);
      leg.castShadow = true;
      tower.add(leg);
    });

    // Diagonal Structural Cross-Bracing for authentic military watchtower look
    [2.8, 7.6].forEach(hy => {
      [-2.5, 2.5].forEach(oz => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 0.22), this.woodMat);
        beam.position.set(tx, by + hy, tz + oz);
        tower.add(beam);
      });
      [-2.5, 2.5].forEach(ox => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 5.2), this.woodMat);
        beam.position.set(tx + ox, by + hy, tz);
        tower.add(beam);
      });
    });

    // Top Observation Deck Floor (x ∈ [21.2, 26.8], z ∈ [-68.8, -63.2], y = 77.2m)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.28, 5.8), this.woodMat);
    deck.position.set(tx, by + deckY - 0.12, tz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    tower.add(deck);

    // Waist-High Parapet Railings around Watchtower Deck (leaving wide open stair arrival on SW corner & low sniper rest facing West/South camp!)
    const railH = 0.86;
    const westRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 5.6), this.woodMat);
    westRail.position.set(tx - 2.75, by + deckY + 0.36, tz);
    const northRail = new THREE.Mesh(new THREE.BoxGeometry(5.6, railH, 0.18), this.woodMat);
    northRail.position.set(tx, by + deckY + railH * 0.5, tz + 2.75);
    const eastRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, railH, 5.6), this.woodMat);
    eastRail.position.set(tx + 2.75, by + deckY + railH * 0.5, tz);
    // Partial South rail on East half so top of Flight 2 stairs (x ∈ [21.2, 23.8]) enters completely unobstructed!
    const southPartialRail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.72, 0.18), this.woodMat);
    southPartialRail.position.set(tx + 1.35, by + deckY + 0.36, tz - 2.75);
    tower.add(westRail, northRail, eastRail, southPartialRail);

    // Overhanging Snow-Draped Watchtower Roof (at y = 77.2 + 3.2 = 80.4m — plenty of headroom!)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 6.8), this.woodMat);
    roof.position.set(tx, by + deckY + 3.2, tz);
    roof.castShadow = true;
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.42, 6.9), this.snowRidgeMat);
    roofSnow.position.set(tx, by + deckY + 3.55, tz);
    tower.add(roof, roofSnow);

    // Subtle warm lantern inside the watchtower (helps players spot it as a vantage point naturally!)
    const tLamp = new THREE.PointLight(0xffcf88, 1.8, 16);
    tLamp.position.set(tx, by + deckY + 2.5, tz);
    tower.add(tLamp);

    // FLIGHT 1: East Timber Stairs rising North from (28.0, 66.0, -56.5) to Mid-Landing (28.0, 71.8, -69.0)
    const steps1 = 22;
    for (let i = 0; i < steps1; i++) {
      const u = i / (steps1 - 1);
      const sz = -56.6 - u * 12.2;
      const sy = by + 0.12 + u * 5.68;
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.62), this.woodMat);
      step.position.set(28.0, sy, sz);
      step.castShadow = true;
      step.receiveShadow = true;
      tower.add(step);
    }
    // Outer handrail along Flight 1
    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 13.8), darkIron);
    rail1.position.set(29.15, by + 3.85, -62.7);
    rail1.rotation.x = 0.43;
    tower.add(rail1);

    // MID-LANDING PLATFORM at (28.0, 71.8, -70.1)
    const midLanding = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 2.6), this.woodMat);
    midLanding.position.set(28.0, by + 5.7, -70.1);
    midLanding.receiveShadow = true;
    tower.add(midLanding);
    const midPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.8, 0.28), this.woodMat);
    midPost.position.set(29.2, by + 3.4, -71.2);
    tower.add(midPost);

    // FLIGHT 2: North Timber Stairs rising West from (26.8, 71.8, -70.0) up to Top Deck (21.4, 77.2, -70.0)
    const steps2 = 16;
    for (let i = 0; i < steps2; i++) {
      const u = i / (steps2 - 1);
      const sx = 26.6 - u * 5.2;
      const sy = by + 5.8 + u * 5.35;
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 2.2), this.woodMat);
      step.position.set(sx, sy, -70.0);
      step.castShadow = true;
      step.receiveShadow = true;
      tower.add(step);
    }
    const rail2 = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.12, 0.12), darkIron);
    rail2.position.set(24.0, by + 9.45, -71.15);
    rail2.rotation.z = -0.76;
    tower.add(rail2);

    parent.add(tower);
  }

  // REALISTIC ARTICULATED 3D HUMAN CHARACTER (Natural 1.85m proportions, elbows, knees, winter greatcoat/parka — ZERO arcade beacons!)
  _buildRealisticCharacter(isSpy) {
    const group = new THREE.Group();
    const root = new THREE.Group();
    // Authentic human stature (~1.86m guard, ~1.94m imposing Spy Commander in tall fur ushanka)
    const scale = isSpy ? 1.08 : 1.02;
    root.scale.setScalar(scale);
    group.add(root);

    const bootMat = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.85 });
    const pantMat = new THREE.MeshStandardMaterial({ color: isSpy ? 0x1d2026 : 0x262e36, roughness: 0.88 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdcb494, roughness: 0.78 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.75 });
    const furMat = new THREE.MeshStandardMaterial({ color: 0x1d191b, roughness: 0.96 });

    const coatMat = isSpy
      ? new THREE.MeshStandardMaterial({ color: 0x731926, roughness: 0.78 }) // Deep realistic wool crimson-burgundy officer greatcoat
      : new THREE.MeshStandardMaterial({ color: 0x2c3944, roughness: 0.88 }); // Heavy charcoal-slate winter sentry parka

    // Articulated Left & Right Legs (Hip Pivot -> Thigh -> Knee Pivot -> Shin & Boot)
    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.125, 0.92, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.44, 8), pantMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.44;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.42, 8), pantMat);
      shin.position.y = -0.21;
      shin.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.24), bootMat);
      boot.position.set(0, -0.43, 0.045);
      knee.add(shin, boot);
      hip.add(knee);
      return { hip, knee };
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    root.add(leftLeg.hip, rightLeg.hip);

    // Tapered Pelvis & Torso / Winter Coat
    const torso = new THREE.Group();
    torso.position.set(0, 0.94, 0);
    root.add(torso);

    if (isSpy) {
      // Tailored heavy long winter officer greatcoat with dark fur collar & leather belt
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.30, 0.62, 10), coatMat);
      skirt.position.y = -0.14;
      skirt.castShadow = true;
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.56, 10), coatMat);
      chest.position.y = 0.32;
      chest.scale.set(1.12, 1, 0.72);
      chest.castShadow = true;
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.21, 0.07, 10), bootMat);
      belt.position.y = 0.08;
      belt.scale.set(1.08, 1, 0.76);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.14, 10), furMat);
      collar.position.y = 0.61;
      torso.add(skirt, chest, belt, collar);
    } else {
      const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.66, 10), coatMat);
      jacket.position.y = 0.28;
      jacket.scale.set(1.15, 1, 0.74);
      jacket.castShadow = true;
      const vest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.28), bootMat);
      vest.position.y = 0.34;
      torso.add(jacket, vest);
    }

    // Articulated Left & Right Arms (Shoulder Pivot -> Upper Arm -> Elbow Pivot -> Forearm & Glove)
    const buildArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.27, 0.54, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.31, 8), coatMat);
      upper.position.y = -0.15;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.31;
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.045, 0.28, 8), coatMat);
      forearm.position.y = -0.14;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.08), gloveMat);
      hand.position.y = -0.30;
      elbow.add(forearm, hand);
      shoulder.add(elbow);
      return { shoulder, elbow };
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    torso.add(leftArm.shoulder, rightArm.shoulder);

    if (isSpy) {
      // Classified Brushed-Steel Intel Briefcase carried in Right Hand!
      const briefcase = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.34, 0.46),
        new THREE.MeshStandardMaterial({ color: 0xd4dfe8, roughness: 0.25, metalness: 0.85 })
      );
      briefcase.position.set(0.05, -0.44, 0.04);
      briefcase.castShadow = true;
      rightArm.elbow.add(briefcase);
    } else {
      // Compact Patrol Assault Carbine slung/held across chest by guard
      const gunMat = new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.45, metalness: 0.65 });
      const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.78), gunMat);
      rifle.position.set(-0.08, -0.22, 0.24);
      rifle.rotation.set(0.12, -0.42, 0);
      rightArm.elbow.add(rifle);
      rightArm.shoulder.rotation.x = -0.42;
      rightArm.elbow.rotation.x = -0.58;
      leftArm.shoulder.rotation.x = -0.38;
      leftArm.elbow.rotation.x = -0.62;
    }

    // Articulated Head & Winter Headgear
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.66, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.1, 8), skinMat);
    neck.position.y = 0.04;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 10, 10), skinMat);
    head.position.y = 0.16;
    head.scale.set(0.92, 1.08, 0.96);
    headGroup.add(neck, head);

    if (isSpy) {
      // Tall Black Astrakhan Fur Ushanka with winter earflaps — unmistakable realistic silhouette!
      const ushanka = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.15, 0.19, 10), furMat);
      ushanka.position.y = 0.27;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.06), furMat);
      brim.position.set(0, 0.24, 0.13);
      headGroup.add(ushanka, brim);
    } else {
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.138, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        new THREE.MeshStandardMaterial({ color: 0x3b464f, roughness: 0.68 })
      );
      helmet.position.y = 0.18;
      headGroup.add(helmet);
    }
    torso.add(headGroup);

    return {
      group,
      root,
      torso,
      headGroup,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm
    };
  }

  _buildHelicopter(hullColor = 0x455840, glassColor = 0x62b4d6) {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.64, metalness: 0.22 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c2228, roughness: 0.55, metalness: 0.48 });
    const glassMat = new THREE.MeshStandardMaterial({ color: glassColor, roughness: 0.16, metalness: 0.72 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 7.6), hullMat);
    body.castShadow = true;
    g.add(body);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.7, 2.2), glassMat);
    nose.position.set(0, -0.1, -4.4);
    g.add(nose);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.9, 7.4), hullMat);
    tail.position.set(0, 0.35, 7.2);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 1.5), hullMat);
    fin.position.set(0, 1.5, 10.6);
    g.add(tail, fin);

    [-1.4, 1.4].forEach(sx => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 6.2, 8), darkMat);
      skid.rotation.x = Math.PI * 0.5;
      skid.position.set(sx, -1.8, -0.3);
      g.add(skid);
    });

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 1.8, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.7, 10), darkMat);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.08, 0.4), darkMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 13.5), darkMat);
    b1.position.y = 0.35; b2.position.y = 0.35;
    mainRotor.add(hub, b1, b2);
    g.add(mainRotor);
    g.userData.mainRotor = mainRotor;

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.35, 2.05, 10.8);
    tailRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.24), darkMat));
    g.add(tailRotor);
    g.userData.tailRotor = tailRotor;

    return g;
  }

  // ------------------------------------------------------
  // ACT IV: WIDE-OPEN FREE-RIDE BACKCOUNTRY ALPINE MOUNTAIN (440m WIDE × 2,800m LONG!)
  //   NO NARROW PISTE · NO SLALOM POLES · NO ORANGE JUMP GATES!
  //   PURE OPEN-MOUNTAIN POWDER BOWLS, NATURAL SNOW CORNICES & COLOSSAL 3D AVALANCHE!
  // ------------------------------------------------------
  getSkiValleyCenterX(z) {
    if (z < -2620) return 0;
    const fade = Math.max(0, Math.min(1, (-z - 2620) / -260));
    return (Math.sin(z * 0.0022) * 48 + Math.sin(z * 0.0052) * 18) * fade;
  }

  getSkiHeight(x, z) {
    const distDown = Math.max(0, -z);
    const flatStart = 2640;
    const flatSpan = 160;
    let baseH;
    if (distDown <= flatStart) {
      baseH = (flatStart - distDown) * 0.25 + flatSpan * 0.125;
    } else if (distDown < flatStart + flatSpan) {
      const rem = flatStart + flatSpan - distDown;
      baseH = 0.25 * (rem * rem) / (2 * flatSpan);
    } else {
      baseH = 0;
    }

    const cx = this.getSkiValleyCenterX(z);
    const dx = x - cx;
    // Huge 420m wide open-mountain bowl! Only rises sharply way out at the outer alpine cliff ridges (|dx| > 195m)!
    const halfOpen = 195;
    let bowl = 0;
    if (Math.abs(dx) > halfOpen) {
      const over = Math.abs(dx) - halfOpen;
      bowl = Math.pow(over, 1.55) * 0.28;
    }

    // Natural rolling backcountry alpine ridges, powder pillows & gullies
    const undFade = Math.max(0, Math.min(1, (2620 - distDown) / 180));
    const rolls = (
      Math.sin(z * 0.017 + x * 0.011) * 4.2 +
      Math.cos(x * 0.032 - z * 0.012) * 3.1 +
      Math.sin(x * 0.075 + z * 0.029) * 1.15
    ) * undFade;

    // Natural Wind-Sculpted Snow Cornices & Backcountry Cliff Drops!
    let corniceH = 0;
    for (let i = 0; i < this.skiRamps.length; i++) {
      const r = this.skiRamps[i];
      if (Math.abs(x - r.x) < r.halfW && z <= r.zStart && z >= r.zLip - 4) {
        const edgeFade = 1 - Math.pow(Math.abs(x - r.x) / r.halfW, 3);
        if (z >= r.zLip) {
          const u = (r.zStart - z) / (r.zStart - r.zLip);
          corniceH = Math.max(corniceH, r.height * u * u * edgeFade);
        } else {
          const u = (r.zLip - z) / 4;
          corniceH = Math.max(corniceH, r.height * (1 - u * u) * edgeFade);
        }
      }
    }

    return baseH + bowl + rolls + corniceH;
  }

  _buildAct4SkiWorld() {
    const g = this.act4Group;
    this.skiLength = 2780;

    // 32 Natural Wind-Sculpted Snow Cornices & Cliff Drops distributed freely across the 360m-wide face!
    for (let d = 120; d <= 2580; d += 82) {
      const zLip = -d;
      const cx = this.getSkiValleyCenterX(zLip);
      const laneRoll = (hash1(d * 3.7) - 0.5) * 280; // Spread freely from left bowl to center to right bowl!
      const big = d % 410 < 82 || d > 2460;
      const rx = cx + (d < 220 ? (hash1(d) - 0.5) * 45 : laneRoll); // Keep first drop near launch line!
      this.skiRamps.push({
        x: rx,
        zStart: zLip + (big ? 30 : 22),
        zLip,
        halfW: big ? 18 : 13,
        height: big ? 7.2 : 4.8,
        big
      });
    }

    // Massive 540m Wide × 3,120m Long Sculpted Backcountry Snow Mountain Mesh!
    const segX = 112;
    const segZ = 340;
    const width = 540;
    const length = 3120;
    const geo = new THREE.PlaneGeometry(width, length, segX, segZ);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i) - 1460; // z from +100 down to -3020
      const cx = this.getSkiValleyCenterX(lz);
      const wx = lx + cx * 0.8;
      const wy = this.getSkiHeight(wx, lz);
      pos.setXYZ(i, wx, wy, lz);
    }
    geo.computeVertexNormals();

    // Realistic slope-based vertex shading across the open backcountry face (sunlit powder + glacial shadow tints!)
    const norms = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const ny = Math.max(0, norms.getY(i));
      const nx = norms.getX(i);
      const sun = Math.max(0, Math.min(1, -nx * 0.45 + 0.62));
      const rocky = ny < 0.72 ? Math.min(1, (0.72 - ny) / 0.25) : 0;
      const sr = 0.88 + sun * 0.12;
      const sg = 0.93 + sun * 0.07;
      const sb = 0.98 + sun * 0.02;
      colors[i * 3]     = sr * (1 - rocky * 0.55) + 0.26 * rocky * 0.55;
      colors[i * 3 + 1] = sg * (1 - rocky * 0.55) + 0.30 * rocky * 0.55;
      colors[i * 3 + 2] = sb * (1 - rocky * 0.55) + 0.36 * rocky * 0.55;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const skiSnowMat = new THREE.MeshStandardMaterial({
      map: this.snowTex.map,
      bumpMap: this.snowTex.bumpMap,
      bumpScale: 0.46,
      roughnessMap: this.snowTex.roughnessMap,
      roughness: 0.78,
      metalness: 0.04,
      vertexColors: true
    });
    const terrainMesh = new THREE.Mesh(geo, skiSnowMat);
    terrainMesh.receiveShadow = true;
    g.add(terrainMesh);

    // Towering Realistic Ridged Granite Alpine Peaks flanking far beyond the 420m open bowl!
    [-1, 1].forEach(side => {
      const mGeo = new THREE.PlaneGeometry(420, 3200, 36, 92);
      mGeo.rotateX(-Math.PI * 0.5);
      const mp = mGeo.attributes.position;
      const mc = new Float32Array(mp.count * 3);
      for (let i = 0; i < mp.count; i++) {
        const lx = mp.getX(i);
        const lz = mp.getZ(i) - 1480;
        const cx = this.getSkiValleyCenterX(lz);
        const tOut = side > 0 ? (lx + 210) / 420 : (210 - lx) / 420;
        const wx = cx + side * (225 + tOut * 420);
        const valleyY = Math.max(0, (2680 + lz) * 0.25);
        const ridge = ridgedFBM(wx * 0.0046 + 9.2, lz * 0.0046 - 4.1);
        const env = Math.sin(tOut * Math.PI) * 1.18;
        const wy = valleyY - 14 + Math.pow(ridge, 1.32) * 320 * env;
        mp.setXYZ(i, wx, wy, lz);
      }
      mGeo.computeVertexNormals();
      const mn = mGeo.attributes.normal;
      for (let i = 0; i < mp.count; i++) {
        const ny = Math.max(0, mn.getY(i));
        const snowMask = Math.max(0, Math.min(1, (ny - 0.44) / 0.27));
        mc[i * 3]     = 0.20 + (0.93 - 0.20) * snowMask;
        mc[i * 3 + 1] = 0.25 + (0.96 - 0.25) * snowMask;
        mc[i * 3 + 2] = 0.33 + (1.00 - 0.33) * snowMask;
      }
      mGeo.setAttribute('color', new THREE.BufferAttribute(mc, 3));
      g.add(new THREE.Mesh(mGeo, this.mountainMat));
    });

    // Dramatic Distant Mountain Range closing the horizon behind the Valley Extraction LZ!
    g.add(buildRealisticMountainAmphitheater(0, -24, -2840, 310, 860, 380, 29.1, this.mountainMat, 0.16));

    // Exposed Dark Granite Rock Lips tucked underneath each Natural Snow Cornice (organic visual cue for big air!)
    this.skiRamps.forEach((r, idx) => {
      const lipY = this.getSkiHeight(r.x, r.zLip);
      const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(r.halfW * 0.42, 1), this.rockMat);
      crag.scale.set(2.2, 0.48, 0.45);
      crag.position.set(r.x, lipY - r.height * 0.52, r.zLip - 2.6);
      crag.rotation.y = (hash1(idx * 5) - 0.5) * 0.3;
      g.add(crag);
    });

    // Natural Alpine Boulders scattered organically across the wide backcountry mountainside
    for (let d = 160; d < 2580; d += 34) {
      const z = -d + (hash1(d) - 0.5) * 24;
      const cx = this.getSkiValleyCenterX(z);
      const rx = cx + (hash1(d * 3.1) - 0.5) * 350;
      const nearCornice = this.skiRamps.some(r => Math.abs(rx - r.x) < r.halfW + 7 && z <= r.zStart + 12 && z >= r.zLip - 42);
      if (nearCornice) continue;
      const ry = this.getSkiHeight(rx, z);
      const rad = 1.8 + hash1(d * 7.7) * 2.1;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), this.rockMat);
      rock.scale.set(1.25, 0.72, 1.1);
      rock.position.set(rx, ry + rad * 0.28, z);
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);
      this.skiRocks.push({ x: rx, y: ry + rad * 0.28, z, r: rad * 0.92 });
    }

    // Organic Natural Backcountry Spruce Glades (clustered across the full 420m wide mountain with sweeping open meadows!)
    for (let d = 60; d < 2680; d += 26) {
      const zBase = -d;
      const cx = this.getSkiValleyCenterX(zBase);
      // 3-4 trees per elevation band, clustered into natural islands/flanks (keeping central launch lane clear!)
      for (let k = 0; k < 4; k++) {
        const seed = d * 13 + k * 29;
        const spread = (hash1(seed) - 0.5) * 400;
        const tx = cx + spread;
        const tz = zBase + (hash1(seed + 3) - 0.5) * 18;
        if (d < 160 && Math.abs(tx - cx) < 26) continue; // Clear launch apron
        const nearCornice = this.skiRamps.some(r => Math.abs(tx - r.x) < r.halfW + 8 && tz <= r.zStart + 10 && tz >= r.zLip - 40);
        if (nearCornice) continue;
        const ty = this.getSkiHeight(tx, tz);
        const sc = 1.15 + hash1(seed + 7) * 1.45;
        g.add(this._placed(createPineTree(sc, seed), tx, ty - 0.4, tz));
        this.skiTrees.push({ x: tx, y: ty, z: tz, r: 1.05 * sc });
      }
    }

    // =====================================================================
    // COLOSSAL ROARING 3D AVALANCHE WALL (Billowing Cloud Wave + Tumbling Ice Boulders!)
    // =====================================================================
    this.avalancheGroup = new THREE.Group();
    const avBrightMat = new THREE.MeshStandardMaterial({ color: 0xf6fbff, roughness: 0.92 });
    const avShadowMat = new THREE.MeshStandardMaterial({ color: 0xc2d8ea, roughness: 0.95 });
    const avMistMat = new THREE.MeshStandardMaterial({ color: 0xebf5fd, roughness: 0.98, transparent: true, opacity: 0.56 });

    // 56 Multi-Scale Billowing Volumetric Cloud Lobes spanning 340m wide × 36m tall!
    for (let i = 0; i < 56; i++) {
      const frac = (i / 55) * 2 - 1; // -1 .. +1 across full mountain width
      const layer = i % 3; // 0 = turbulent ground leading surge, 1 = towering mid wave, 2 = lofty swirling spindrift crest
      const rad = layer === 0 ? (9 + hash1(i * 11) * 7) : (layer === 1 ? (13 + hash1(i * 17) * 9) : (16 + hash1(i * 23) * 10));
      const mat = layer === 2 ? avMistMat : (i % 2 === 0 ? avBrightMat : avShadowMat);
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 2), mat);
      const localX = frac * 170 + (hash1(i * 5) - 0.5) * 12;
      const localZ = layer === 0 ? -4 - hash1(i * 7) * 6 : (layer === 1 ? 6 + hash1(i * 13) * 10 : 14 + hash1(i * 19) * 16);
      const baseOffY = layer === 0 ? rad * 0.45 : (layer === 1 ? rad * 0.85 : rad * 1.25);
      puff.scale.set(1.35, 0.92, 1.15);
      this.avalancheGroup.add(puff);
      this.avalanchePuffs.push({
        mesh: puff,
        localX,
        localZ,
        baseOffY,
        phase: hash1(i * 31) * Math.PI * 2,
        speed: 1.6 + hash1(i * 37) * 1.8
      });
    }

    // 24 Tumbling Fractured Snow & Glacial Ice Slabs rolling wildly along the leading toe!
    const iceSlabMat = new THREE.MeshStandardMaterial({ color: 0xd9eefc, roughness: 0.45 });
    for (let i = 0; i < 24; i++) {
      const bRad = 1.1 + hash1(i * 43) * 2.1;
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(bRad, 0), i % 3 === 0 ? this.rockMat : iceSlabMat);
      this.avalancheGroup.add(boulder);
      this.avalancheBoulders.push({
        mesh: boulder,
        localX: ((i / 23) * 2 - 1) * 130 + (hash1(i * 19) - 0.5) * 10,
        localZ: -9 - hash1(i * 29) * 8,
        phase: hash1(i * 17) * Math.PI * 2,
        spinX: 3.5 + hash1(i * 7) * 4.5,
        spinZ: (hash1(i * 11) - 0.5) * 5
      });
    }
    g.add(this.avalancheGroup);

    // US ARMY EXTRACTION VALLEY LZ & HOVERING 3D HELICOPTER (z = -2815)
    const lzZ = -this.skiLength - 35;
    const lzY = this.getSkiHeight(0, lzZ);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 17, 0.4, 32),
      new THREE.MeshStandardMaterial({ color: 0x2c3b32, roughness: 0.88 })
    );
    pad.position.set(0, lzY + 0.12, lzZ);
    g.add(pad);

    const lzRing = new THREE.Mesh(
      new THREE.RingGeometry(12.5, 13.8, 36),
      new THREE.MeshBasicMaterial({ color: 0x4cd67a, side: THREE.DoubleSide })
    );
    lzRing.rotation.x = -Math.PI * 0.5;
    lzRing.position.set(0, lzY + 0.36, lzZ);
    g.add(lzRing);

    // Realistic Green Smoke Flare Plume rising organically from Extraction LZ!
    this.lzSmokePlume = [];
    const smokeMat = new THREE.MeshStandardMaterial({ color: 0x52cc78, roughness: 0.96, transparent: true, opacity: 0.42 });
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8 + i * 0.55, 1), smokeMat);
      sp.position.set(-12 + i * 0.9, lzY + 1 + i * 5.2, lzZ + 8);
      g.add(sp);
      this.lzSmokePlume.push({ mesh: sp, baseIdx: i, baseY: lzY, baseZ: lzZ });
    }

    this.armyChopper = this._buildHelicopter(0x465b41, 0x6ab9dc);
    this.armyChopper.position.set(0, lzY + 4.2, lzZ - 6);
    this.armyChopper.rotation.y = 0.42;
    g.add(this.armyChopper);
  }

  // Update the Colossal 3D Avalanche Wall following (centerX, avZ) down the open mountain!
  updateAvalanche(avZ, focusX, dt, time) {
    if (!this.avalancheGroup) return;
    for (let i = 0; i < this.avalanchePuffs.length; i++) {
      const p = this.avalanchePuffs[i];
      const wx = focusX + p.localX;
      const wz = avZ + p.localZ;
      const gy = this.getSkiHeight(wx, wz);
      const billow = Math.sin(time * p.speed + p.phase);
      p.mesh.position.set(wx, gy + p.baseOffY + billow * 2.6, wz + Math.cos(time * p.speed + p.phase) * 2.2);
      p.mesh.rotation.x -= dt * p.speed * 1.1;
      p.mesh.rotation.y += dt * 0.4;
      const sc = 1.0 + billow * 0.12;
      p.mesh.scale.set(1.35 * sc, 0.94 * sc, 1.18 * sc);
    }
    for (let i = 0; i < this.avalancheBoulders.length; i++) {
      const b = this.avalancheBoulders[i];
      const wx = focusX + b.localX;
      const wz = avZ + b.localZ + Math.sin(time * 2.2 + b.phase) * 3.5;
      const gy = this.getSkiHeight(wx, wz);
      const bounce = Math.abs(Math.sin(time * 4.5 + b.phase)) * 3.8;
      b.mesh.position.set(wx, gy + 1.1 + bounce, wz);
      b.mesh.rotation.x -= dt * b.spinX;
      b.mesh.rotation.z += dt * b.spinZ;
    }
  }

  _placed(obj, x, y, z) {
    obj.position.set(x, y, z);
    return obj;
  }

  updateAmbient(dt, time, alerted = false) {
    if (this.radarDish) this.radarDish.rotation.y += dt * 0.9;
    if (this.baseBeaconMat) {
      this.baseBeaconMat.color.setHex(Math.sin(time * 5.2) > 0 ? 0xff3042 : 0x450b12);
    }
    if (this.baseWinMat) {
      this.baseWinMat.color.setHex(alerted ? (Math.sin(time * 10) > 0 ? 0xff4555 : 0x70151f) : 0xffcf82);
    }
    if (this.enemyChopper && this.enemyChopper.userData.mainRotor) {
      const spd = alerted ? 18 : 1.1;
      this.enemyChopper.userData.mainRotor.rotation.y += dt * spd;
      this.enemyChopper.userData.tailRotor.rotation.x += dt * spd * 1.4;
    }
    if (this.pickupGlint && this.pickupSniper && this.pickupSniper.visible) {
      this.pickupGlint.material.opacity = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3.6));
    }
    for (const br of this.braziers) {
      const f = 0.85 + Math.sin(time * 13 + br.phase) * 0.18 + Math.cos(time * 21 + br.phase) * 0.1;
      br.flame.scale.set(f, 0.85 + f * 0.25, f);
      br.light.intensity = 1.8 + f * 0.9;
    }
    if (this.armyChopper && this.armyChopper.userData.mainRotor) {
      this.armyChopper.userData.mainRotor.rotation.y += dt * 22;
      this.armyChopper.userData.tailRotor.rotation.x += dt * 28;
      this.armyChopper.position.y = this.getSkiHeight(0, -this.skiLength - 35) + 4.2 + Math.sin(time * 3.5) * 0.4;
    }
    if (this.lzSmokePlume) {
      for (const s of this.lzSmokePlume) {
        const cycle = ((time * 0.22 + s.baseIdx / this.lzSmokePlume.length) % 1);
        s.mesh.position.set(
          -12 + cycle * 22 + Math.sin(time * 1.4 + s.baseIdx) * 1.6,
          s.baseY + 0.8 + cycle * 82,
          s.baseZ + 8 + Math.cos(time * 1.1 + s.baseIdx) * 1.4
        );
        const sc = 0.5 + cycle * 2.2;
        s.mesh.scale.setScalar(sc);
      }
    }
  }
}
