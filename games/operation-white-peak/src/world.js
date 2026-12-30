import * as THREE from '../vendor/three.module.min.js';
import {
  hash2,
  createSnowTextures,
  createMountainDetailTexture,
  createGlacierTextures,
  createRockTextures,
  createConcreteTexture,
  createSnowflakeTexture,
  createAlpineSkyTexture
} from './textures.js';

export function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Continuous 2D smooth value noise for true sculpted alpine ridges!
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
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

// 4-octave Ridged Multifractal Noise -> crisp, realistic Matterhorn / Himalayan mountain ridges!
function ridgedFBM(x, z) {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < 4; i++) {
    let n = 1.0 - Math.abs(vNoise2(x * freq, z * freq) * 2.0 - 1.0);
    n = n * n * weight;
    weight = Math.max(0.15, Math.min(1.0, n * 1.6));
    sum += n * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

// ======================================================
// SHARED 3D PARTICLE & TRACER EFFECTS MANAGER
// ======================================================
export class WorldParticles {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.tracers = [];

    this.geoBox = new THREE.BoxGeometry(0.13, 0.13, 0.13);
    this.geoShard = new THREE.OctahedronGeometry(0.12, 0);
    this.mats = {
      snow: new THREE.MeshBasicMaterial({ color: 0xf2faff }),
      ice: new THREE.MeshBasicMaterial({ color: 0x9cecff }),
      spark: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
      fire: new THREE.MeshBasicMaterial({ color: 0xff7b29 }),
      hit: new THREE.MeshBasicMaterial({ color: 0xff4f5e }),
      smoke: new THREE.MeshBasicMaterial({ color: 0x424a52, transparent: true, opacity: 0.7 })
    };
  }

  burst(pos, count, kind = 'snow', speed = 6, spread = 1, gravity = -16, scaleMult = 1) {
    const geo = kind === 'ice' ? this.geoShard : this.geoBox;
    const mat = this.mats[kind] || this.mats.snow;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      const s = (0.55 + Math.random() * 1.15) * scaleMult;
      m.scale.setScalar(s);
      m.position.copy(pos);
      m.position.x += (Math.random() - 0.5) * 0.45 * scaleMult;
      m.position.y += (Math.random() - 0.5) * 0.45 * scaleMult;
      m.position.z += (Math.random() - 0.5) * 0.45 * scaleMult;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * speed * spread,
        vy: (Math.random() * 0.75 + 0.25) * speed,
        vz: (Math.random() - 0.5) * speed * spread,
        gravity,
        life: 0.42 + Math.random() * 0.52,
        maxLife: 0.94,
        baseScale: s,
        spin: (Math.random() - 0.5) * 10
      });
    }
  }

  addTracer(start, end, color = 0xfff099, duration = 0.16) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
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
      p.mesh.rotation.y += p.spin * 0.7 * dt;
      const t = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(t * p.baseScale);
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
// 3D VOLUMETRIC SNOWFALL AROUND CAMERA
// ======================================================
export class Snowfall3D {
  constructor(scene, count = 2200) {
    this.count = count;
    this.box = 76;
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
      size: 0.3,
      transparent: true,
      opacity: 0.76,
      depthWrite: false
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.time = 0;
  }

  update(dt, camPos, windX = 2.2, windZ = 1.2) {
    this.time += dt;
    const attr = this.points.geometry.attributes.position;
    const arr = attr.array;
    const half = this.box * 0.5;
    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;
      let x = arr[idx] + (windX + Math.sin(this.time + i) * 0.65) * dt;
      let y = arr[idx + 1] - (3.6 + (i % 5) * 0.55) * dt;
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

// Helper: 3D Snow-Laden Alpine Spruce Tree
export function createPineTree(scale = 1) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x153029, roughness: 0.88 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xeef8ff, roughness: 0.7 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 2.3, 6), trunkMat);
  trunk.position.y = 1.15;
  g.add(trunk);

  const tiers = [
    { y: 3.1, r: 2.2, h: 3.3 },
    { y: 5.0, r: 1.72, h: 2.95 },
    { y: 6.75, r: 1.2, h: 2.55 },
    { y: 8.1, r: 0.65, h: 1.8 }
  ];
  tiers.forEach(t => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 7), leafMat);
    cone.position.y = t.y;
    cone.castShadow = true;
    g.add(cone);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.84, t.h * 0.56, 7), snowMat);
    cap.position.y = t.y + t.h * 0.25;
    g.add(cap);
  });

  g.scale.setScalar(scale);
  return g;
}

// ======================================================
// REALISTIC RIDGED-MULTIFRACTAL 3D ALPINE MOUNTAIN RING
// (Replaces toy cones with dramatic snow-draped granite Alps!)
// ======================================================
function buildRealisticMountainAmphitheater(centerX, baseY, centerZ, innerR, outerR, maxPeakH, seedOffset, mtnMat) {
  const segAng = 140;
  const segRad = 26;
  const geo = new THREE.BufferGeometry();
  const vertCount = (segAng + 1) * (segRad + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let ir = 0; ir <= segRad; ir++) {
    const tR = ir / segRad; // 0 = inner base, 1 = outer skirt
    const rad = innerR + (outerR - innerR) * tR;
    // Envelope rises steeply to razor ridges around tR=0.45..0.72, tapers down at inner/outer edges
    const env = Math.sin(tR * Math.PI) * (0.65 + 0.55 * Math.sin(tR * Math.PI * 0.85));

    for (let ia = 0; ia <= segAng; ia++) {
      const tA = ia / segAng;
      const ang = tA * Math.PI * 2;
      const wx = centerX + Math.cos(ang) * rad;
      const wz = centerZ + Math.sin(ang) * rad;

      // Multi-scale ridged noise sculpted into jagged arêtes & cirque peaks
      const r1 = ridgedFBM(wx * 0.0042 + seedOffset, wz * 0.0042 + seedOffset * 0.7);
      const r2 = ridgedFBM(wx * 0.011 + 19.3, wz * 0.011 - 7.1);
      const ridgeProfile = Math.pow(Math.max(0, r1), 1.35) * 0.82 + r2 * 0.22;
      const wy = baseY + ridgeProfile * maxPeakH * env - (1 - env) * 18;

      const vi = ir * (segAng + 1) + ia;
      positions[vi * 3] = wx;
      positions[vi * 3 + 1] = wy;
      positions[vi * 3 + 2] = wz;
      uvs[vi * 2] = tA * 24;
      uvs[vi * 2 + 1] = tR * 8;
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

  // Realistic Slope-Driven Vertex Coloring:
  // Sheer vertical cliffs -> dark alpine granite slate; Medium slopes -> glacial blue snow; Gentle ridges -> sunlit white powder!
  const norms = geo.attributes.normal;
  const colors = new Float32Array(vertCount * 3);
  for (let i = 0; i < vertCount; i++) {
    const ny = Math.max(0, norms.getY(i));
    const py = positions[i * 3 + 1];
    const altBoost = Math.max(0, Math.min(1, (py - baseY) / (maxPeakH * 0.72)));

    // Snow clings to gentler slopes & high summits; steep rock bands stay exposed dark granite!
    const snowMask = Math.max(0, Math.min(1, (ny - 0.44 + altBoost * 0.14) / 0.28));
    // Granite color (cool dark alpine slate)
    const rx = 0.22, ry = 0.27, rz = 0.34;
    // Snow color (warm-white high sunlit snow / glacial ice blue shadows)
    const sx = 0.84 + altBoost * 0.15;
    const sy = 0.90 + altBoost * 0.09;
    const sz = 0.97 + altBoost * 0.03;

    colors[i * 3]     = rx + (sx - rx) * snowMask;
    colors[i * 3 + 1] = ry + (sy - ry) * snowMask;
    colors[i * 3 + 2] = rz + (sz - rz) * snowMask;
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
    this.snowSmallTex = createSnowTextures([8, 8]);
    this.mtnTex = createMountainDetailTexture([16, 16]);
    this.glacierTex = createGlacierTextures([5, 11]);
    this.rockTex = createRockTextures([2, 2]);
    this.concreteTex = createConcreteTexture([3, 2]);

    this.snowMat = new THREE.MeshStandardMaterial({
      map: this.snowTex.map,
      bumpMap: this.snowTex.bumpMap,
      bumpScale: 0.48,
      roughnessMap: this.snowTex.roughnessMap,
      roughness: 0.82,
      metalness: 0.04
    });

    this.snowRidgeMat = new THREE.MeshStandardMaterial({
      map: this.snowSmallTex.map,
      bumpMap: this.snowSmallTex.bumpMap,
      bumpScale: 0.34,
      roughnessMap: this.snowSmallTex.roughnessMap,
      roughness: 0.78,
      metalness: 0.05
    });

    this.mountainMat = new THREE.MeshStandardMaterial({
      map: this.mtnTex.map,
      bumpMap: this.mtnTex.bumpMap,
      bumpScale: 1.15,
      roughness: 0.86,
      metalness: 0.04,
      vertexColors: true
    });

    this.glacierMat = new THREE.MeshPhysicalMaterial({
      map: this.glacierTex.map,
      bumpMap: this.glacierTex.bumpMap,
      bumpScale: 0.7,
      roughness: 0.24,
      metalness: 0.05,
      clearcoat: 0.68,
      clearcoatRoughness: 0.2
    });

    this.rockMat = new THREE.MeshStandardMaterial({
      map: this.rockTex.map,
      roughness: 0.92,
      metalness: 0.05
    });

    this.concreteMat = new THREE.MeshStandardMaterial({
      map: this.concreteTex,
      roughness: 0.88,
      metalness: 0.06
    });

    this._buildSkyDome();

    // Unified continuous Act 1 (Approach) + Act 2 (85m Climb) + Act 3 (Summit Ridge & Outpost K-7)
    this.act123Group = new THREE.Group();
    // Dedicated 2,800m Act 4 Ski Escape Valley
    this.act4Group = new THREE.Group();
    this.scene.add(this.act123Group, this.act4Group);

    this.climbRocks = [];
    this.npcs = [];
    this.fuelBarrels = [];
    this.terrainColliders = []; // Used to verify 100% clear sightlines to Spy Viper!
    this.skiRamps = [];
    this.skiRocks = [];

    this._buildAct123World();
    this._buildAct4SkiWorld();
  }

  _buildSkyDome() {
    const skyGeo = new THREE.SphereGeometry(2200, 32, 20);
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
    // Crevasse chasm between z = +54 and z = +82 (spanned by wooden rope bridge at y = 3.2!)
    const cx = this.getApproachCenterX(z);
    const dx = Math.abs(x - cx);

    if (z > 54 && z < 82) {
      // On the suspension bridge deck?
      if (dx <= 2.35) {
        const sag = Math.sin(((z - 54) / 28) * Math.PI) * 0.45;
        return 3.35 - sag;
      }
      // Deep glacial crevasse on either side of bridge!
      const edgeT = Math.sin(((z - 54) / 28) * Math.PI);
      return 3.2 - edgeT * 18.0 + Math.max(0, dx - 6) * 0.6;
    }

    // Gentle uphill snow trail rising from y = 1.6 at z=138 to y = 4.2 at z=4
    const prog = Math.max(0, Math.min(1, (140 - z) / 136));
    let base = 1.5 + prog * 2.8;
    // Soft realistic wind-blown snow drifts
    const drifts = Math.sin(x * 0.16 + z * 0.09) * 0.42 + Math.cos(z * 0.21) * 0.22;
    // Rising rocky snow walls flanking left & right edges of the alpine pass!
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

  // Summit Snow Plateau surface height (y = 86.2m at crest z=-6, smoothly sloping downhill toward valley overlook so prone sightlines NEVER clip!)
  getSummitHeight(x, z) {
    const drift = Math.sin(x * 0.22) * 0.16 + Math.cos(z * 0.3) * 0.12;
    const browSlope = z < -6.5 ? (z + 6.5) * 0.36 : 0; // Slopes cleanly downward (-20 deg) toward Outpost K-7!
    return 86.2 + drift + browSlope;
  }

  // ------------------------------------------------------
  // BUILD ACTS I, II & III CONTINUOUS ALPINE MOUNTAIN WORLD
  // ------------------------------------------------------
  _buildAct123World() {
    const g = this.act123Group;

    // 1. REALISTIC 360° RIDGED-NOISE ALPINE MOUNTAIN RANGE SURROUNDING THE ENTIRE HORIZON!
    // Inner dramatic massif ring (r = 210m .. 620m, peaks soaring 260m high!)
    g.add(buildRealisticMountainAmphitheater(0, 12, -40, 210, 620, 280, 3.7, this.mountainMat));
    // Distant towering Himalayan backdrop ring (r = 580m .. 1350m, peaks soaring 460m high!)
    g.add(buildRealisticMountainAmphitheater(0, -10, -40, 560, 1320, 480, 17.4, this.mountainMat));

    // Soft sunlit valley cloud layer drifting far below
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xeef7ff, transparent: true, opacity: 0.24, depthWrite: false });
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const r = 180 + hash1(i * 17) * 260;
      const puff = new THREE.Mesh(new THREE.CircleGeometry(48 + hash1(i * 9) * 55, 16), cloudMat);
      puff.rotation.x = -Math.PI * 0.5;
      puff.position.set(Math.cos(ang) * r, 14 + hash1(i * 5) * 12, -40 + Math.sin(ang) * r);
      g.add(puff);
    }

    // 2. ACT I: SCULPTED 3D SNOWY MOUNTAIN APPROACH TRAIL (z = +2 to +148)
    const appW = 90;
    const appL = 150;
    const appGeo = new THREE.PlaneGeometry(appW, appL, 56, 92);
    appGeo.rotateX(-Math.PI * 0.5);
    const aPos = appGeo.attributes.position;
    const aCol = new Float32Array(aPos.count * 3);
    for (let i = 0; i < aPos.count; i++) {
      const lx = aPos.getX(i);
      const lz = aPos.getZ(i) + 76; // z from +1 to +151
      const cx = this.getApproachCenterX(lz);
      const wx = lx + cx * 0.5;
      const dx = Math.abs(wx - cx);
      // Terrain underneath the bridge dips into the deep blue glacial crevasse!
      let wy;
      if (lz > 54 && lz < 82) {
        const edgeT = Math.sin(((lz - 54) / 28) * Math.PI);
        wy = 3.1 - edgeT * 19.0 + (dx > 10 ? Math.pow(dx - 10, 1.45) * 0.45 : 0);
      } else {
        wy = this.getApproachHeight(wx, lz);
      }
      aPos.setXYZ(i, wx, wy, lz);

      // Tint deep crevasse turquoise glacial blue, ridge trail bright sunlit powder snow!
      const inCrevasse = wy < 0.5 ? Math.min(1, (0.5 - wy) / 14) : 0;
      aCol[i * 3]     = 0.96 - inCrevasse * 0.62;
      aCol[i * 3 + 1] = 0.98 - inCrevasse * 0.25;
      aCol[i * 3 + 2] = 1.00 - inCrevasse * 0.04;
    }
    appGeo.setAttribute('color', new THREE.BufferAttribute(aCol, 3));
    appGeo.computeVertexNormals();

    const approachMat = new THREE.MeshStandardMaterial({
      map: this.snowTex.map,
      bumpMap: this.snowTex.bumpMap,
      bumpScale: 0.46,
      roughnessMap: this.snowTex.roughnessMap,
      roughness: 0.8,
      metalness: 0.04,
      vertexColors: true
    });
    const approachMesh = new THREE.Mesh(appGeo, approachMat);
    approachMesh.receiveShadow = true;
    g.add(approachMesh);

    // 3D Wooden & Rope Suspension Bridge across the Glacial Crevasse (z = 54 to 82)
    this._buildCrevasseBridge(g);

    // Army Recon Trail Marker Flags & Snow-Draped Pines + Alpine Boulders along Approach Trail
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.5 });
    const flagMat = new THREE.MeshBasicMaterial({ color: 0xf5b942, side: THREE.DoubleSide });
    for (let z = 128; z >= 18; z -= 18) {
      if (z > 52 && z < 84) continue;
      const cx = this.getApproachCenterX(z);
      const side = (z % 36 === 0) ? -4.2 : 4.2;
      const fx = cx + side;
      const fy = this.getApproachHeight(fx, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 6), poleMat);
      pole.position.set(fx, fy + 1.1, z);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.45), flagMat);
      flag.position.set(fx + (side > 0 ? 0.42 : -0.42), fy + 1.95, z);
      g.add(pole, flag);
    }

    for (let z = 138; z >= 14; z -= 12) {
      if (z > 54 && z < 82) continue;
      const cx = this.getApproachCenterX(z);
      [-1, 1].forEach(side => {
        const tx = cx + side * (10 + hash1(z * 3 + side) * 14);
        const ty = this.getApproachHeight(tx, z);
        g.add(this._placed(createPineTree(1.0 + hash1(z * 7 + side) * 0.9), tx, ty - 0.3, z));
      });
    }

    // Glowing Green Climbing Anchor Flare at Base of Glacier Wall (0, 4.3, 6.2)!
    this.climbStartBeacon = new THREE.Group();
    const cRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.38, 32),
      new THREE.MeshBasicMaterial({ color: 0x57f287, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    cRing.rotation.x = -Math.PI * 0.5;
    const cBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.65, 9.5, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x57f287, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    cBeam.position.y = 4.75;
    this.climbStartBeacon.add(cRing, cBeam);
    this.climbStartBeacon.position.set(0, this.getApproachHeight(0, 6.5) + 0.15, 6.5);
    g.add(this.climbStartBeacon);

    // 3. ACT II: MASSIVE 85-METER SCULPTED 3D GLACIAL ICE WALL (y = -4 to +87, z ≈ 0)
    const wallW = 52;
    const wallH = 92;
    const wallGeo = new THREE.PlaneGeometry(wallW, wallH, 48, 86);
    const wPos = wallGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const vx = wPos.getX(i);
      const vy = wPos.getY(i) + 42; // world y from -4 to +88
      wPos.setZ(i, this.getWallSurfaceZ(vx, vy));
    }
    wallGeo.computeVertexNormals();
    const wallMesh = new THREE.Mesh(wallGeo, this.glacierMat);
    wallMesh.position.set(0, 42, 0);
    wallMesh.receiveShadow = true;
    wallMesh.castShadow = true;
    g.add(wallMesh);

    // Sculpted flanking alpine cliff shoulders connecting Glacier Wall seamlessly to side mountains
    [-31, 31].forEach(sx => {
      const shGeo = new THREE.DodecahedronGeometry(24, 2);
      shGeo.scale(0.85, 2.35, 1.1);
      const sh = new THREE.Mesh(shGeo, this.rockMat);
      sh.position.set(sx, 40, -10);
      g.add(sh);
    });

    // 11 Protruding 3D Granite Boulders embedded along the 85m ice wall (weave around with lateral axe swings!)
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

    // Snow Rest Cornice Ledges sticking out horizontally along the glacier wall
    [28, 56].forEach((ly, i) => {
      const lx = i === 0 ? 5.2 : -5.2;
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.3, 2.8), this.snowRidgeMat);
      ledge.position.set(lx, ly, this.getWallSurfaceZ(lx, ly) + 1.0);
      ledge.receiveShadow = true;
      g.add(ledge);
    });

    // 4. ACT III: EXPANSIVE SUNLIT SUMMIT SNOW PLATEAU (slopes cleanly downhill toward valley -> ZERO prone occlusion!)
    const sumW = 54;
    const sumL = 22;
    const sumGeo = new THREE.PlaneGeometry(sumW, sumL, 42, 22);
    sumGeo.rotateX(-Math.PI * 0.5);
    const sPos = sumGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const sx = sPos.getX(i);
      const wz = sPos.getZ(i) - 10; // world z from +1 to -21
      let sy = this.getSummitHeight(sx, wz);
      if (wz < -19.2) sy -= (Math.abs(wz + 19.2)) * 0.75;
      sPos.setY(i, sy - 86.0);
    }
    sumGeo.computeVertexNormals();
    const summitMesh = new THREE.Mesh(sumGeo, this.snowRidgeMat);
    summitMesh.position.set(0, 86.0, -10.0);
    summitMesh.receiveShadow = true;
    g.add(summitMesh);
    this.terrainColliders.push(summitMesh);

    // Sheer Back Cliff Face plunging steeply from Summit lip (y=80, z=-21) down to Outpost Basin (y=56, z=-37)!
    const dropGeo = new THREE.PlaneGeometry(76, 30, 20, 12);
    const dPos = dropGeo.attributes.position;
    for (let i = 0; i < dPos.count; i++) {
      dPos.setZ(i, Math.sin(dPos.getX(i) * 0.25) * 1.2);
    }
    dropGeo.computeVertexNormals();
    const dropMesh = new THREE.Mesh(dropGeo, this.rockMat);
    dropMesh.position.set(0, 67.5, -29);
    dropMesh.rotation.y = Math.PI;
    dropMesh.rotation.x = 0.52;
    g.add(dropMesh);
    this.terrainColliders.push(dropMesh);

    // Snow Cover Pine Shrubs along Summit Plateau flanks (leaving center overlook 100% WIDE OPEN!)
    g.add(this._placed(createPineTree(0.95), -14, this.getSummitHeight(-14, -14) - 0.3, -14));
    g.add(this._placed(createPineTree(1.05), 14.5, this.getSummitHeight(14.5, -13) - 0.3, -13));
    g.add(this._placed(createPineTree(1.15), -19, this.getSummitHeight(-19, -6) - 0.3, -6));
    g.add(this._placed(createPineTree(1.1), 18.5, this.getSummitHeight(18.5, -5) - 0.3, -5));

    // Pickupable 3D M24 Arctic Sniper Rifle on Summit Snow Patch (x=0, z=-11.5)!
    this.pickupSniper = this._buildGroundSniperPickup();
    this.pickupSniper.position.set(0, this.getSummitHeight(0, -11.5) + 0.25, -11.5);
    g.add(this.pickupSniper);

    // Planted Escape Skis ready right beside your sniper nest!
    const plantedSkis = new THREE.Group();
    [-0.18, 0.18].forEach((ox, i) => {
      const ski = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 2.0, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x1e2e3e, roughness: 0.45 })
      );
      ski.position.set(ox, 0.95, 0);
      ski.rotation.z = i === 0 ? 0.07 : -0.05;
      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.35, 0.035),
        new THREE.MeshStandardMaterial({ color: 0xf5b942, roughness: 0.35 })
      );
      tip.position.set(ox + (i === 0 ? -0.05 : 0.04), 1.8, 0);
      plantedSkis.add(ski, tip);
    });
    plantedSkis.position.set(-4.2, this.getSummitHeight(-4.2, -10.5), -10.5);
    plantedSkis.rotation.y = 0.45;
    g.add(plantedSkis);

    // 5. SUNLIT SNOW BASIN & HIGH-DETAIL 3D OUTPOST K-7 (~92m across gorge at y = 56m, z = -112m!)
    const basinMesh = new THREE.Mesh(new THREE.PlaneGeometry(520, 420), this.snowMat);
    basinMesh.rotation.x = -Math.PI * 0.5;
    basinMesh.position.set(0, 56.0, -210);
    basinMesh.receiveShadow = true;
    g.add(basinMesh);

    // Snow-laden pine groves framing Outpost K-7 cleanly (never blocking sightlines!)
    for (let i = 0; i < 46; i++) {
      const tx = (hash1(i * 13) - 0.5) * 180;
      const tz = -72 - hash1(i * 29) * 120;
      if (Math.abs(tx) < 48 && tz > -142 && tz < -82) continue;
      g.add(this._placed(createPineTree(1.25 + hash1(i * 7) * 1.0), tx, 56.0, tz));
    }

    this._buildOutpostK7(g, 0, 56.0, -112);
  }

  _buildCrevasseBridge(parent) {
    const bridge = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.9 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc29e65, roughness: 0.85 });

    // Wooden planks from z=54 to z=82
    for (let z = 54.4; z <= 81.6; z += 0.9) {
      const cx = this.getApproachCenterX(z);
      const t = (z - 54) / 28;
      const y = 3.35 - Math.sin(t * Math.PI) * 0.45;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.68), woodMat);
      plank.position.set(cx, y - 0.05, z);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridge.add(plank);
    }

    // Timber posts + rope handrails on both sides
    [-2.15, 2.15].forEach(side => {
      const pts = [];
      for (let z = 54; z <= 82; z += 4) {
        const cx = this.getApproachCenterX(z);
        const t = (z - 54) / 28;
        const y = 3.35 - Math.sin(t * Math.PI) * 0.45;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.35, 6), woodMat);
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

  _buildGroundSniperPickup() {
    const g = new THREE.Group();

    // Olive tactical mat on snow
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.05, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x3e4e3a, roughness: 0.9 })
    );
    mat.position.set(0, -0.22, 0.65);
    mat.receiveShadow = true;
    g.add(mat);

    const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1e2730, roughness: 0.32, metalness: 0.8 });
    const olive = new THREE.MeshStandardMaterial({ color: 0x4d6048, roughness: 0.7 });
    const camo = new THREE.MeshStandardMaterial({ color: 0xe0ecf4, roughness: 0.75 });

    const rifle = new THREE.Group();
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.62), camo);
    stock.position.set(0, 0.18, 0.34);
    const recv = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.45), olive);
    recv.position.set(0, 0.19, -0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.08, 10), gunMetal);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.22, -0.82);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.44, 12), gunMetal);
    scope.rotation.x = Math.PI * 0.5;
    scope.position.set(0, 0.32, -0.16);
    rifle.add(stock, recv, barrel, scope);

    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 8), gunMetal);
      leg.position.set(s * 0.11, 0.02, -0.72);
      leg.rotation.z = s * 0.35;
      rifle.add(leg);
    });
    g.add(rifle);

    // Pulsing Gold Objective Ring & Subtle Beacon Beam
    this.pickupBeaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.0, 32),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    this.pickupBeaconRing.rotation.x = -Math.PI * 0.5;
    this.pickupBeaconRing.position.set(0, -0.16, -0.15);
    g.add(this.pickupBeaconRing);

    this.pickupBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.52, 4.5, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    this.pickupBeam.position.set(0, 2.2, -0.15);
    g.add(this.pickupBeam);

    return g;
  }

  _buildOutpostK7(parent, bx, by, bz) {
    const base = new THREE.Group();
    base.position.set(bx, by, bz);
    parent.add(base);

    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1e2833, roughness: 0.5, metalness: 0.55 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x455566, roughness: 0.88 });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x9e9581, roughness: 0.95 });
    this.baseWinMat = new THREE.MeshBasicMaterial({ color: 0xffd17a });
    this.baseBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff4052 });

    // Bright compacted snow courtyard (high contrast behind dark guards & crimson spy!)
    const yard = new THREE.Mesh(new THREE.BoxGeometry(76, 0.35, 42), new THREE.MeshStandardMaterial({ color: 0xdcebf5, roughness: 0.85 }));
    yard.position.set(0, 0.14, 0);
    yard.receiveShadow = true;
    base.add(yard);

    // Perimeter fence posts + barbed top wire
    for (let fx = -36; fx <= 36; fx += 8) {
      [-20, 20].forEach(fz => {
        if (fz === 20 && Math.abs(fx) < 9) return; // Front gate opening
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6), darkSteel);
        post.position.set(fx, 1.6, fz);
        base.add(post);
      });
    }

    // Main Command Bunker (Back-Left — detailed concrete panels, snow roof, warm glowing windows, doorway)
    const bunker1 = new THREE.Mesh(new THREE.BoxGeometry(20, 7.2, 12), this.concreteMat);
    bunker1.position.set(-14, 3.6, -12);
    bunker1.castShadow = true;
    bunker1.receiveShadow = true;
    base.add(bunker1);
    const roof1 = new THREE.Mesh(new THREE.BoxGeometry(21.4, 1.1, 13.4), this.snowRidgeMat);
    roof1.position.set(-14, 7.6, -12);
    base.add(roof1);
    for (let i = 0; i < 4; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 0.3), this.baseWinMat);
      win.position.set(-21 + i * 4.6, 4.3, -5.95);
      base.add(win);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.4, 0.35), darkSteel);
    door.position.set(-14, 1.7, -5.95);
    base.add(door);

    // Comms & Radar Bunker (Back-Right)
    const bunker2 = new THREE.Mesh(new THREE.BoxGeometry(17, 6.8, 11), this.concreteMat);
    bunker2.position.set(10, 3.4, -12.5);
    bunker2.castShadow = true;
    base.add(bunker2);
    const roof2 = new THREE.Mesh(new THREE.BoxGeometry(18.4, 1.0, 12.4), this.snowRidgeMat);
    roof2.position.set(10, 7.2, -12.5);
    base.add(roof2);
    const cyanWinMat = new THREE.MeshBasicMaterial({ color: 0x7ce6ff });
    for (let i = 0; i < 3; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.5, 0.3), cyanWinMat);
      win.position.set(5 + i * 5.0, 4.1, -6.95);
      base.add(win);
    }

    // Rotating 3D Parabolic Radar Dish atop Comms Bunker
    this.radarDish = new THREE.Group();
    this.radarDish.position.set(12, 7.8, -12.5);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 4.5, 8), darkSteel);
    mast.position.y = 2.25;
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshStandardMaterial({ color: 0xdcebf5, roughness: 0.38, metalness: 0.42, side: THREE.DoubleSide })
    );
    dish.position.set(0, 5.0, 0.4);
    dish.rotation.x = Math.PI * 0.38;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 8), this.baseBeaconMat);
    beacon.position.y = 7.2;
    this.radarDish.add(mast, dish, beacon);
    base.add(this.radarDish);

    // Watchtower + Volumetric 3D Searchlight Cone (Left Flank)
    const towerTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.0, 5.2), this.concreteMat);
    towerTop.position.set(-31, 11.0, 2);
    base.add(towerTop);
    const towerRoof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 6.2), this.snowRidgeMat);
    towerRoof.position.set(-31, 13.4, 2);
    base.add(towerRoof);
    [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([lx, lz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 9.6, 6), darkSteel);
      post.position.set(-31 + lx, 4.8, 2 + lz);
      base.add(post);
    });

    this.searchlightPivot = new THREE.Group();
    this.searchlightPivot.position.set(-29, 10.6, 3.5);
    const coneGeo = new THREE.ConeGeometry(7.2, 36, 18, 1, true);
    coneGeo.translate(0, -18, 0);
    coneGeo.rotateX(-Math.PI * 0.5);
    this.searchlightMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false
    });
    this.searchlightPivot.add(new THREE.Mesh(coneGeo, this.searchlightMat));
    base.add(this.searchlightPivot);

    // Snow Helipad + Parked Enemy Evacuation Helicopter (Right Flank, x = +27)
    const heliPad = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.8, 0.4, 24), padMat);
    heliPad.position.set(27, 0.25, 6);
    base.add(heliPad);
    const heliRing = new THREE.Mesh(
      new THREE.RingGeometry(6.8, 7.7, 28),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, side: THREE.DoubleSide })
    );
    heliRing.rotation.x = -Math.PI * 0.5;
    heliRing.position.set(27, 0.48, 6);
    base.add(heliRing);

    this.enemyChopper = this._buildHelicopter(0x1f2a35, 0x4ca4cf);
    this.enemyChopper.position.set(28, 2.2, 6);
    this.enemyChopper.rotation.y = -0.6;
    base.add(this.enemyChopper);

    // Parked Armored Winter Truck & Sandbag Barricades
    const truck = new THREE.Group();
    const tBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 6.2), new THREE.MeshStandardMaterial({ color: 0x3b483b, roughness: 0.85 }));
    tBody.position.y = 1.6;
    const tCab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.8, 2.4), darkSteel);
    tCab.position.set(0, 1.5, 4.2);
    truck.add(tBody, tCab);
    truck.position.set(-22, 0.3, 12);
    truck.rotation.y = 0.55;
    base.add(truck);

    const sb = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.1, 1.2), sandbagMat);
    sb.position.set(-10, 0.65, 15);
    base.add(sb);

    // 3 EXPLODABLE RED FUEL BARRELS (Snipe them for massive 3D fireball explosions!)
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xd92b3a, roughness: 0.42, metalness: 0.35 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    [[-3, 1.0, -3], [16, 1.0, -3], [-19, 1.0, 4]].forEach(([fx, fy, fz]) => {
      const bg = new THREE.Group();
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.85, 12), barrelMat);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.25, 12), stripeMat);
      bg.add(cyl, band);
      bg.position.set(bx + fx, by + fy, bz + fz);
      parent.add(bg);
      this.fuelBarrels.push({ group: bg, pos: bg.position, intact: true });
    });

    // 7 ANIMATED 3D PERSONNEL IN BRIGHT OPEN COURTYARD (100% VISIBLE!)
    const npcDefs = [
      {
        // THE ENEMY SPY ("VIPER") — front-and-center in open courtyard!
        id: 'spy', isSpy: true, name: 'ENEMY SPY "VIPER"',
        waypoints: [
          new THREE.Vector3(bx - 4, by + 0.3, bz + 3),
          new THREE.Vector3(bx + 8, by + 0.3, bz + 1),
          new THREE.Vector3(bx + 14, by + 0.3, bz + 9),
          new THREE.Vector3(bx - 6, by + 0.3, bz + 10)
        ],
        speed: 2.8
      },
      { id: 'g1', isSpy: false, name: 'BASE GUARD', waypoints: [new THREE.Vector3(bx - 21, by + 0.3, bz + 4), new THREE.Vector3(bx - 12, by + 0.3, bz + 6)], speed: 2.3 },
      { id: 'g2', isSpy: false, name: 'RADAR GUARD', waypoints: [new THREE.Vector3(bx + 2, by + 0.3, bz - 3), new THREE.Vector3(bx + 15, by + 0.3, bz - 3)], speed: 2.4 },
      { id: 'g3', isSpy: false, name: 'HELIPAD GUARD', waypoints: [new THREE.Vector3(bx + 17, by + 0.3, bz + 8), new THREE.Vector3(bx + 25, by + 0.3, bz + 13)], speed: 2.2 },
      { id: 'g4', isSpy: false, name: 'GATE SENTRY', waypoints: [new THREE.Vector3(bx - 12, by + 0.3, bz + 16), new THREE.Vector3(bx + 5, by + 0.3, bz + 16)], speed: 2.3 },
      { id: 'g5', isSpy: false, name: 'COMMS OFFICER', waypoints: [new THREE.Vector3(bx + 8, by + 0.3, bz + 11), new THREE.Vector3(bx + 18, by + 0.3, bz + 11)], speed: 2.1 },
      { id: 'g6', isSpy: false, name: 'TRUCK SENTRY', waypoints: [new THREE.Vector3(bx - 25, by + 0.3, bz + 8), new THREE.Vector3(bx - 16, by + 0.3, bz + 14)], speed: 2.2 }
    ];

    npcDefs.forEach(def => {
      const char = this._buildBaseCharacter(def.isSpy);
      char.group.position.copy(def.waypoints[0]);
      parent.add(char.group);
      this.npcs.push({
        ...def,
        ...char,
        wpIdx: 0,
        pauseTimer: def.isSpy ? 2.6 : 1.0,
        walkPhase: Math.random() * 6,
        alive: true,
        fleeing: false,
        scanned: false,
        fallAngle: 0,
        fleeTarget: new THREE.Vector3(bx + 27, by + 0.3, bz + 6)
      });
    });
  }

  _buildBaseCharacter(isSpy) {
    const group = new THREE.Group();
    // Hero-scale characters so Enemy Spy "Viper" is 100% unmistakable & crisp both naked-eye and scoped at 92m!
    const scale = isSpy ? 1.85 : 1.65;
    const root = new THREE.Group();
    root.scale.setScalar(scale);
    group.add(root);

    const legMat = new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: 0.85 });
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 0.26), legMat);
    leftLeg.position.set(-0.17, 0.45, 0);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 0.26), legMat);
    rightLeg.position.set(0.17, 0.45, 0);
    root.add(leftLeg, rightLeg);

    let signalRing = null;
    let markerDiamond = null;

    if (isSpy) {
      // ENEMY SPY "VIPER": Vivid crimson trenchcoat, black fur ushanka, gleaming silver intel briefcase!
      const coatMat = new THREE.MeshStandardMaterial({
        color: 0xc91e38,
        emissive: 0x3b0710,
        roughness: 0.65
      });
      const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.48, 1.2, 12), coatMat);
      coat.position.set(0, 1.04, 0);
      coat.castShadow = true;
      root.add(coat);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12), legMat);
      collar.position.set(0, 1.62, 0);
      root.add(collar);

      // Gleaming Silver Intel Briefcase!
      const briefcase = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.46, 0.64),
        new THREE.MeshStandardMaterial({ color: 0xf0f8ff, emissive: 0x243b4a, roughness: 0.2, metalness: 0.85 })
      );
      briefcase.position.set(0.52, 0.82, 0.08);
      root.add(briefcase);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), new THREE.MeshStandardMaterial({ color: 0xeac4a4, roughness: 0.8 }));
      head.position.set(0, 1.88, 0);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x1e181b, roughness: 0.9 }));
      hat.position.set(0, 2.12, 0);
      root.add(head, hat);

      // Glowing cyan encrypted radio signal ring pulsing around Viper!
      signalRing = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.06, 28),
        new THREE.MeshBasicMaterial({ color: 0x6ce3ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      signalRing.position.set(0, 1.55, 0);
      root.add(signalRing);

      // Crisp crimson target indicator diamond floating overhead (always subtle, brightens when confirmed!)
      markerDiamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshBasicMaterial({ color: 0xff4254 })
      );
      markerDiamond.position.set(0, 3.05, 0);
      markerDiamond.visible = true;
      root.add(markerDiamond);
    } else {
      const coatMat = new THREE.MeshStandardMaterial({ color: 0x263340, roughness: 0.85 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.82, 0.36), coatMat);
      torso.position.set(0, 1.26, 0);
      torso.castShadow = true;
      root.add(torso);

      const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 1.15), legMat);
      rifle.position.set(0.3, 1.2, 0.24);
      rifle.rotation.x = 0.25;
      root.add(rifle);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), new THREE.MeshStandardMaterial({ color: 0xe2bc9c, roughness: 0.8 }));
      head.position.set(0, 1.84, 0);
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), new THREE.MeshStandardMaterial({ color: 0x4b5964, roughness: 0.6 }));
      helmet.position.set(0, 1.88, 0);
      root.add(head, helmet);
    }

    return { group, root, leftLeg, rightLeg, signalRing, markerDiamond };
  }

  _buildHelicopter(hullColor = 0x485e43, glassColor = 0x6ac4e8) {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.62, metalness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e252c, roughness: 0.55, metalness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({ color: glassColor, roughness: 0.15, metalness: 0.75 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.5, 7.6), hullMat);
    body.castShadow = true;
    g.add(body);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 2.2), glassMat);
    nose.position.set(0, -0.1, -4.4);
    g.add(nose);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 7.4), hullMat);
    tail.position.set(0, 0.35, 7.2);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.6, 1.6), hullMat);
    fin.position.set(0, 1.5, 10.6);
    g.add(tail, fin);

    [-1.4, 1.4].forEach(sx => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 6.2, 8), darkMat);
      skid.rotation.x = Math.PI * 0.5;
      skid.position.set(sx, -1.85, -0.3);
      g.add(skid);
    });

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 1.85, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.7, 10), darkMat);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.08, 0.42), darkMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 13.5), darkMat);
    b1.position.y = 0.35; b2.position.y = 0.35;
    mainRotor.add(hub, b1, b2);
    g.add(mainRotor);
    g.userData.mainRotor = mainRotor;

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.35, 2.1, 10.8);
    tailRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.6, 0.25), darkMat));
    g.add(tailRotor);
    g.userData.tailRotor = tailRotor;

    return g;
  }

  // ------------------------------------------------------
  // ACT IV: EPIC 2,800m 3D DOWNHILL ALPINE SKI MOUNTAIN
  // ------------------------------------------------------
  getSkiCourseCenterX(z) {
    if (z < -2620) return 0;
    const fade = Math.max(0, Math.min(1, (-z - 2620) / -240));
    return (Math.sin(z * 0.0036) * 38 + Math.sin(z * 0.0085) * 14) * fade;
  }

  getSkiHeight(x, z) {
    const distDown = Math.max(0, -z);
    const flatStart = 2660;
    const flatSpan = 130;
    let baseH;
    if (distDown <= flatStart) {
      baseH = (flatStart - distDown) * 0.24 + flatSpan * 0.12;
    } else if (distDown < flatStart + flatSpan) {
      const rem = flatStart + flatSpan - distDown;
      baseH = 0.24 * (rem * rem) / (2 * flatSpan);
    } else {
      baseH = 0;
    }

    const cx = this.getSkiCourseCenterX(z);
    const dx = x - cx;
    const halfWidth = 35;
    let bowl = 0;
    if (Math.abs(dx) > halfWidth) {
      const over = Math.abs(dx) - halfWidth;
      bowl = Math.pow(over, 1.55) * 0.24;
    }

    const undFade = Math.max(0, Math.min(1, (2650 - distDown) / 160));
    const rolls = (Math.sin(z * 0.022) * 2.8 + Math.cos(x * 0.055 + z * 0.014) * 1.2) * undFade;

    let rampH = 0;
    for (let i = 0; i < this.skiRamps.length; i++) {
      const r = this.skiRamps[i];
      if (Math.abs(x - r.x) < r.halfW && z <= r.zStart && z >= r.zLip - 3) {
        const edgeFade = 1 - Math.pow(Math.abs(x - r.x) / r.halfW, 4);
        if (z >= r.zLip) {
          const u = (r.zStart - z) / (r.zStart - r.zLip);
          rampH = Math.max(rampH, r.height * u * u * edgeFade);
        } else {
          const u = (r.zLip - z) / 3;
          rampH = Math.max(rampH, r.height * (1 - u * u) * edgeFade);
        }
      }
    }

    return baseH + bowl + rolls + rampH;
  }

  _buildAct4SkiWorld() {
    const g = this.act4Group;
    this.skiLength = 2780;

    // 16 Flagged 3D Snow Kicker Ramps down the epic 2,800m run!
    for (let d = 140; d <= 2620; d += 165) {
      const zLip = -d;
      const cx = this.getSkiCourseCenterX(zLip);
      const big = d > 2480 || d % 660 === 0;
      const offsetX = big ? 0 : ((Math.floor(d / 165) % 2 === 0 ? -1 : 1) * 8);
      this.skiRamps.push({
        x: cx + offsetX,
        zStart: zLip + (big ? 28 : 22),
        zLip,
        halfW: big ? 12 : 8.8,
        height: big ? 6.8 : 4.7,
        big
      });
    }

    // High-Res 3,050m Long 3D Snow Valley Mesh!
    const segX = 76;
    const segZ = 380;
    const width = 220;
    const length = 3060;
    const geo = new THREE.PlaneGeometry(width, length, segX, segZ);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i) - 1440; // z from +90 down to -2970
      const cx = this.getSkiCourseCenterX(lz);
      const wx = lx + cx * 0.65;
      const wy = this.getSkiHeight(wx, lz);
      pos.setXYZ(i, wx, wy, lz);

      const distEdge = Math.abs(wx - cx);
      const pisteFactor = Math.max(0, 1 - distEdge / 44);
      colors[i * 3]     = 0.85 + pisteFactor * 0.15;
      colors[i * 3 + 1] = 0.91 + pisteFactor * 0.09;
      colors[i * 3 + 2] = 0.98 + pisteFactor * 0.02;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const skiSnowMat = new THREE.MeshStandardMaterial({
      map: this.snowTex.map,
      bumpMap: this.snowTex.bumpMap,
      bumpScale: 0.45,
      roughnessMap: this.snowTex.roughnessMap,
      roughness: 0.78,
      metalness: 0.05,
      vertexColors: true
    });
    const terrainMesh = new THREE.Mesh(geo, skiSnowMat);
    terrainMesh.receiveShadow = true;
    g.add(terrainMesh);

    // REALISTIC RIDGED-NOISE ALPINE MOUNTAIN WALLS FLANKING THE ENTIRE 2,800m SKI VALLEY!
    [-1, 1].forEach(side => {
      const mGeo = new THREE.PlaneGeometry(340, 3100, 34, 96);
      mGeo.rotateX(-Math.PI * 0.5);
      const mp = mGeo.attributes.position;
      const mc = new Float32Array(mp.count * 3);
      for (let i = 0; i < mp.count; i++) {
        const lx = mp.getX(i); // -170 .. +170
        const lz = mp.getZ(i) - 1450;
        const cx = this.getSkiCourseCenterX(lz);
        // tOut = 0 along valley rim (~95m out), 1 at outer back edge (~435m out)
        const tOut = side > 0 ? (lx + 170) / 340 : (170 - lx) / 340;
        const wx = cx + side * (92 + tOut * 340);
        const valleyY = Math.max(0, (2680 + lz) * 0.24);
        const ridge = ridgedFBM(wx * 0.0055 + 9.2, lz * 0.0055 - 4.1);
        const env = Math.sin(tOut * Math.PI) * 1.15;
        const wy = valleyY - 12 + Math.pow(ridge, 1.3) * 265 * env;
        mp.setXYZ(i, wx, wy, lz);
      }
      mGeo.computeVertexNormals();
      const mn = mGeo.attributes.normal;
      for (let i = 0; i < mp.count; i++) {
        const ny = Math.max(0, mn.getY(i));
        const snowMask = Math.max(0, Math.min(1, (ny - 0.45) / 0.28));
        mc[i * 3]     = 0.24 + (0.94 - 0.24) * snowMask;
        mc[i * 3 + 1] = 0.29 + (0.97 - 0.29) * snowMask;
        mc[i * 3 + 2] = 0.36 + (1.00 - 0.36) * snowMask;
      }
      mGeo.setAttribute('color', new THREE.BufferAttribute(mc, 3));
      const mMesh = new THREE.Mesh(mGeo, this.mountainMat);
      g.add(mMesh);
    });

    // Distant realistic mountain range closing the horizon past the Extraction LZ!
    g.add(buildRealisticMountainAmphitheater(0, -18, -2800, 260, 720, 320, 29.1, this.mountainMat));

    // Jump Ramp Flags & Crossbars
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.5 });
    const flagMat = new THREE.MeshBasicMaterial({ color: 0xff5a3c, side: THREE.DoubleSide });
    const bigFlagMat = new THREE.MeshBasicMaterial({ color: 0xf5b942, side: THREE.DoubleSide });
    const archMat = new THREE.MeshStandardMaterial({ color: 0x162536, roughness: 0.5 });

    this.skiRamps.forEach(r => {
      [-r.halfW + 0.5, r.halfW - 0.5].forEach(ox => {
        const fx = r.x + ox;
        const fy = this.getSkiHeight(fx, r.zLip);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.6, 6), poleMat);
        pole.position.set(fx, fy + 2.2, r.zLip);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), r.big ? bigFlagMat : flagMat);
        flag.position.set(fx + (ox < 0 ? -0.85 : 0.85), fy + 3.9, r.zLip);
        g.add(pole, flag);
      });
      const topY = this.getSkiHeight(r.x, r.zLip) + 4.4;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(r.halfW * 2 - 0.6, 0.36, 0.36), r.big ? bigFlagMat : archMat);
      bar.position.set(r.x, topY, r.zLip);
      g.add(bar);
    });

    // Red/Blue Slalom Boundary Markers
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff4b5c });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x52d4ff });
    for (let d = 40; d < 2680; d += 65) {
      const z = -d;
      const cx = this.getSkiCourseCenterX(z);
      [-29, 29].forEach((side, idx) => {
        const px = cx + side;
        const py = this.getSkiHeight(px, z);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 6), idx === 0 ? redMat : blueMat);
        p.position.set(px, py + 1.1, z);
        g.add(p);
      });
    }

    // Alpine Boulders (kept cleanly out of jump takeoffs & landings)
    for (let d = 195; d < 2600; d += 64) {
      const z = -d + (hash1(d) - 0.5) * 20;
      const nearRamp = this.skiRamps.some(r => z <= r.zStart + 10 && z >= r.zLip - 44);
      if (nearRamp) continue;
      const cx = this.getSkiCourseCenterX(z);
      const rx = cx + (hash1(d * 3.1) - 0.5) * 46;
      const ry = this.getSkiHeight(rx, z);
      const rad = 1.6 + hash1(d * 7.7) * 1.3;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), this.rockMat);
      rock.scale.set(1.2, 0.78, 1.1);
      rock.position.set(rx, ry + rad * 0.35, z);
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);
      this.skiRocks.push({ x: rx, y: ry + rad * 0.35, z, r: rad * 1.05 });
    }

    // Snow-Laden Spruce Pine Forest along both flanks
    for (let d = -20; d < 2760; d += 22) {
      const z = -d;
      const cx = this.getSkiCourseCenterX(z);
      [-1, 1].forEach(side => {
        for (let k = 0; k < 2; k++) {
          const offset = (35 + k * 15 + hash1(d * 11 + k * 7 + side) * 18) * side;
          const tx = cx + offset;
          const ty = this.getSkiHeight(tx, z);
          const sc = 1.2 + hash1(d * 5 + k * 13) * 1.25;
          g.add(this._placed(createPineTree(sc), tx, ty - 0.4, z));
        }
      });
    }

    // US ARMY EXTRACTION ZONE & HOVERING 3D HELICOPTER (z = -2815)
    const lzZ = -this.skiLength - 35;
    const lzY = this.getSkiHeight(0, lzZ);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16.5, 0.45, 32),
      new THREE.MeshStandardMaterial({ color: 0x2a3b30, roughness: 0.85 })
    );
    pad.position.set(0, lzY + 0.15, lzZ);
    g.add(pad);

    const lzRing = new THREE.Mesh(
      new THREE.RingGeometry(12.5, 14.2, 36),
      new THREE.MeshBasicMaterial({ color: 0x57f287, side: THREE.DoubleSide })
    );
    lzRing.rotation.x = -Math.PI * 0.5;
    lzRing.position.set(0, lzY + 0.42, lzZ);
    g.add(lzRing);

    const flareBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 3.4, 95, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x57f287, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );
    flareBeam.position.set(-11, lzY + 47, lzZ + 8);
    g.add(flareBeam);

    this.armyChopper = this._buildHelicopter(0x4b6345, 0x70cbf0);
    this.armyChopper.position.set(0, lzY + 4.4, lzZ - 6);
    this.armyChopper.rotation.y = 0.42;
    g.add(this.armyChopper);
  }

  _placed(obj, x, y, z) {
    obj.position.set(x, y, z);
    return obj;
  }

  updateAmbient(dt, time, alerted = false) {
    if (this.radarDish) this.radarDish.rotation.y += dt * 0.85;
    if (this.searchlightPivot) {
      this.searchlightPivot.rotation.y = Math.sin(time * (alerted ? 2.4 : 0.6)) * 0.65;
      this.searchlightPivot.rotation.x = alerted ? -0.34 : 0.14;
      this.searchlightMat.color.setHex(alerted ? 0xff4c5b : 0xffe49e);
      this.searchlightMat.opacity = alerted ? 0.24 : 0.15;
    }
    if (this.baseWinMat) {
      this.baseWinMat.color.setHex(alerted ? (Math.sin(time * 12) > 0 ? 0xff4050 : 0x801822) : 0xffd17a);
    }
    if (this.enemyChopper && this.enemyChopper.userData.mainRotor) {
      const spd = alerted ? 18 : 1.4;
      this.enemyChopper.userData.mainRotor.rotation.y += dt * spd;
      this.enemyChopper.userData.tailRotor.rotation.x += dt * spd * 1.4;
    }
    if (this.pickupBeaconRing && this.pickupSniper.visible) {
      this.pickupBeaconRing.scale.setScalar(1 + Math.sin(time * 4.5) * 0.14);
    }
    if (this.climbStartBeacon && this.climbStartBeacon.visible) {
      this.climbStartBeacon.rotation.y += dt * 1.2;
    }
    if (this.armyChopper && this.armyChopper.userData.mainRotor) {
      this.armyChopper.userData.mainRotor.rotation.y += dt * 22;
      this.armyChopper.userData.tailRotor.rotation.x += dt * 28;
      this.armyChopper.position.y = this.getSkiHeight(0, -this.skiLength - 35) + 4.4 + Math.sin(time * 3.8) * 0.45;
    }
  }
}
