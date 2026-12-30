import * as THREE from '../vendor/three.module.min.js';
import {
  createSnowTextures,
  createGlacierTextures,
  createRockTextures,
  createSnowflakeTexture,
  createAlpineSkyTexture
} from './textures.js';

export function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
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
    this.mats = {
      snow: new THREE.MeshBasicMaterial({ color: 0xf0f9ff }),
      ice: new THREE.MeshBasicMaterial({ color: 0x9cecff }),
      spark: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
      hit: new THREE.MeshBasicMaterial({ color: 0xff4f5e }),
      smoke: new THREE.MeshBasicMaterial({ color: 0x57f287, transparent: true, opacity: 0.45 })
    };
  }

  burst(pos, count, kind = 'snow', speed = 6, spread = 1, gravity = -16) {
    const geo = kind === 'ice' ? this.geoShard : this.geoBox;
    const mat = this.mats[kind] || this.mats.snow;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      const s = 0.5 + Math.random() * 1.15;
      m.scale.setScalar(s);
      m.position.copy(pos);
      m.position.x += (Math.random() - 0.5) * 0.35;
      m.position.y += (Math.random() - 0.5) * 0.35;
      m.position.z += (Math.random() - 0.5) * 0.35;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * speed * spread,
        vy: (Math.random() * 0.7 + 0.25) * speed,
        vz: (Math.random() - 0.5) * speed * spread,
        gravity,
        life: 0.4 + Math.random() * 0.45,
        maxLife: 0.85,
        spin: (Math.random() - 0.5) * 10
      });
    }
  }

  addTracer(start, end, color = 0xfff099, duration = 0.14) {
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
      p.mesh.scale.setScalar(t);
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
// 3D ALPINE SNOWFALL AROUND CAMERA
// ======================================================
export class Snowfall3D {
  constructor(scene, count = 2200) {
    this.count = count;
    this.box = 70;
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
      size: 0.32,
      transparent: true,
      opacity: 0.78,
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
      let x = arr[idx] + (windX + Math.sin(this.time + i) * 0.6) * dt;
      let y = arr[idx + 1] - (3.8 + (i % 5) * 0.55) * dt;
      let z = arr[idx + 2] + windZ * dt;

      // Wrap relative to camera position so snowfall surrounds you infinitely!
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

// Helper: 3D Snow-Laden Alpine Conifer Tree
export function createPineTree(scale = 1) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16322b, roughness: 0.88 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xedf7ff, roughness: 0.72 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6), trunkMat);
  trunk.position.y = 1.1;
  g.add(trunk);

  const tiers = [
    { y: 3.1, r: 2.1, h: 3.2 },
    { y: 5.0, r: 1.65, h: 2.9 },
    { y: 6.7, r: 1.15, h: 2.5 }
  ];
  tiers.forEach(t => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 7), leafMat);
    cone.position.y = t.y;
    cone.castShadow = true;
    g.add(cone);

    // Bright sunlit snow cap layered atop each bough tier
    const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.84, t.h * 0.56, 7), snowMat);
    cap.position.y = t.y + t.h * 0.24;
    g.add(cap);
  });

  g.scale.setScalar(scale);
  return g;
}

// ======================================================
// MAIN 3D WORLD BUILDER (SKY, ACT 1+2 MOUNTAIN & BASE, ACT 3 SKI VALLEY)
// ======================================================
export class AlpineWorld {
  constructor(scene) {
    this.scene = scene;
    this.snowTex = createSnowTextures([26, 26]);
    this.snowSmallTex = createSnowTextures([6, 6]);
    this.glacierTex = createGlacierTextures([4, 7]);
    this.rockTex = createRockTextures([2, 2]);

    this.snowMat = new THREE.MeshStandardMaterial({
      map: this.snowTex.map,
      bumpMap: this.snowTex.bumpMap,
      bumpScale: 0.45,
      roughnessMap: this.snowTex.roughnessMap,
      roughness: 0.84,
      metalness: 0.04
    });

    this.snowRidgeMat = new THREE.MeshStandardMaterial({
      map: this.snowSmallTex.map,
      bumpMap: this.snowSmallTex.bumpMap,
      bumpScale: 0.28,
      roughnessMap: this.snowSmallTex.roughnessMap,
      roughness: 0.8,
      metalness: 0.04
    });

    this.glacierMat = new THREE.MeshPhysicalMaterial({
      map: this.glacierTex.map,
      bumpMap: this.glacierTex.bumpMap,
      bumpScale: 0.65,
      roughness: 0.26,
      metalness: 0.05,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22
    });

    this.rockMat = new THREE.MeshStandardMaterial({
      map: this.rockTex.map,
      roughness: 0.92,
      metalness: 0.05
    });

    this._buildSkyDome();
    this.act12Group = new THREE.Group();
    this.act3Group = new THREE.Group();
    this.scene.add(this.act12Group, this.act3Group);

    this.climbRocks = [];
    this.npcs = [];
    this.skiRamps = [];
    this.skiRocks = [];

    this._buildAct12MountainAndBase();
    this._buildAct3SkiMountain();
  }

  _buildSkyDome() {
    const skyGeo = new THREE.SphereGeometry(1600, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createAlpineSkyTexture(),
      side: THREE.BackSide,
      fog: false
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);
  }

  setActiveRegion(actNum) {
    const isSki = actNum === 3;
    this.act12Group.visible = !isSki;
    this.act3Group.visible = isSki;
  }

  // ------------------------------------------------------
  // ACT 1 & ACT 2: 3D GLACIER WALL + SUMMIT SNOW PATCH + 3D OUTPOST K-7
  // ------------------------------------------------------
  _buildAct12MountainAndBase() {
    const g = this.act12Group;

    // 1. Towering Sculpted 3D Glacial Ice Climbing Wall (x in [-22, 22], y in [-6, 56], surface z ≈ 0)
    const wallW = 44;
    const wallH = 64;
    const wallGeo = new THREE.PlaneGeometry(wallW, wallH, 44, 64);
    const pos = wallGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i) + 25; // world y from -7 to +57
      // Sculpt organic glacial ridges, ledges & slight overhang near top!
      const ridge = Math.sin(vx * 0.28) * 0.75 + Math.cos(vy * 0.24 + vx * 0.14) * 0.55;
      const fine = Math.sin(vx * 1.1 + vy * 0.9) * 0.18;
      const overhang = vy > 48 ? (vy - 48) * 0.12 : 0;
      const sideCurve = -Math.pow(Math.abs(vx) / 22, 2.2) * 4.5;
      pos.setZ(i, ridge + fine + overhang + sideCurve);
    }
    wallGeo.computeVertexNormals();
    const wallMesh = new THREE.Mesh(wallGeo, this.glacierMat);
    wallMesh.position.set(0, 25, 0);
    wallMesh.receiveShadow = true;
    wallMesh.castShadow = true;
    g.add(wallMesh);

    // Side rock buttresses framing the glacier wall
    [-25, 25].forEach(sx => {
      const crag = new THREE.Mesh(new THREE.ConeGeometry(16, 78, 7), this.rockMat);
      crag.position.set(sx, 26, -8);
      crag.rotation.y = sx > 0 ? 0.8 : -0.6;
      g.add(crag);
    });

    // Protruding 3D Granite Rock Boulders on the climb face (weave left/right with A/D!)
    const rockCoords = [
      [-3.5, 13], [4.2, 18], [-1.2, 25], [5.4, 30], [-5.2, 34], [2.4, 41], [-3.8, 47]
    ];
    rockCoords.forEach(([rx, ry]) => {
      const rad = 1.45 + hash1(rx * 7 + ry) * 0.55;
      const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), this.rockMat);
      mesh.scale.set(1.25, 0.85, 0.72);
      mesh.position.set(rx, ry, 0.85);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      this.climbRocks.push({ x: rx, y: ry, r: rad * 1.15, mesh });
    });

    // Snow Rest Cornice Ledges sticking out horizontally along the glacier
    [20, 38].forEach((ly, i) => {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.1, 2.6), this.snowRidgeMat);
      ledge.position.set(i === 0 ? 4.8 : -4.8, ly, 1.1);
      ledge.receiveShadow = true;
      g.add(ledge);
    });

    // 2. SUMMIT SNOW PATCH OVERLOOK (y = 56, z from +1.5 back to -15.5)
    const summitGeo = new THREE.PlaneGeometry(46, 22, 36, 24);
    summitGeo.rotateX(-Math.PI * 0.5);
    const sPos = summitGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const sx = sPos.getX(i);
      const sz = sPos.getZ(i);
      // Soft wind-blown snow drifts across the mountaintop patch
      const drift = Math.sin(sx * 0.25) * 0.28 + Math.cos(sz * 0.35) * 0.22;
      const edgeLip = sz < -8.5 ? -(Math.abs(sz + 8.5) * 0.42) : 0;
      sPos.setY(i, drift + edgeLip);
    }
    summitGeo.computeVertexNormals();
    const summitMesh = new THREE.Mesh(summitGeo, this.snowRidgeMat);
    summitMesh.position.set(0, 56.1, -7.2);
    summitMesh.receiveShadow = true;
    g.add(summitMesh);

    // Underside snowy mountain body connecting summit down toward the enemy valley
    const slopeGeo = new THREE.PlaneGeometry(90, 125, 24, 24);
    slopeGeo.rotateX(-Math.PI * 0.5);
    const slopeMesh = new THREE.Mesh(slopeGeo, this.snowMat);
    slopeMesh.position.set(0, 27, -65);
    slopeMesh.rotation.x = 0.49;
    slopeMesh.receiveShadow = true;
    g.add(slopeMesh);

    // Decorative summit snow-covered pine shrubs & rocks framing your sniper nest
    g.add(this._placed(createPineTree(0.95), -8.5, 55.6, -11.5));
    g.add(this._placed(createPineTree(0.8), 9.2, 55.6, -10.8));
    g.add(this._placed(createPineTree(1.15), -14, 55.2, -5.5));
    g.add(this._placed(createPineTree(1.1), 13.5, 55.2, -4.5));

    // 3. PICKUPABLE 3D M24 ARCTIC SNIPER RIFLE ON THE SUMMIT SNOW PATCH!
    this.pickupSniper = this._buildGroundSniperPickup();
    this.pickupSniper.position.set(0, 56.45, -8.5);
    g.add(this.pickupSniper);

    // Escape Skis planted upright in the snow right behind your sniper nest!
    const plantedSkis = new THREE.Group();
    [-0.18, 0.18].forEach((ox, i) => {
      const ski = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 1.95, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x1e2e3e, roughness: 0.45 })
      );
      ski.position.set(ox, 0.9, 0);
      ski.rotation.z = i === 0 ? 0.07 : -0.05;
      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.34, 0.035),
        new THREE.MeshStandardMaterial({ color: 0xf5b942, roughness: 0.35 })
      );
      tip.position.set(ox + (i === 0 ? -0.05 : 0.04), 1.72, 0);
      plantedSkis.add(ski, tip);
    });
    plantedSkis.position.set(-2.8, 55.9, -6.5);
    plantedSkis.rotation.y = 0.4;
    g.add(plantedSkis);

    // 4. VAST SNOWY ALPINE VALLEY & RING OF JAGGED 3D PEAKS
    const valleyFloor = new THREE.Mesh(new THREE.PlaneGeometry(750, 750), this.snowMat);
    valleyFloor.rotation.x = -Math.PI * 0.5;
    valleyFloor.position.set(0, 0, -180);
    valleyFloor.receiveShadow = true;
    g.add(valleyFloor);

    // Dramatic ring of snow-capped 3D mountain peaks surrounding the valley
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2;
      const rad = 290 + hash1(i * 11) * 140;
      const h = 115 + hash1(i * 23) * 155;
      const r = 68 + hash1(i * 31) * 55;
      const peak = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), this.rockMat);
      body.position.y = h * 0.5;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.66, h * 0.64, 7), this.snowMat);
      cap.position.y = h * 0.68;
      peak.add(body, cap);
      peak.position.set(Math.cos(ang) * rad, -4, -150 + Math.sin(ang) * rad);
      peak.rotation.y = hash1(i * 5) * Math.PI;
      g.add(peak);
    }

    // Pine trees ringing the base floor
    for (let i = 0; i < 42; i++) {
      const tx = (hash1(i * 13) - 0.5) * 195;
      const tz = -125 - hash1(i * 29) * 115;
      if (Math.abs(tx) < 52 && tz > -205 && tz < -145) continue; // Keep base compound clear
      g.add(this._placed(createPineTree(1.2 + hash1(i * 7) * 1.1), tx, 0, tz));
    }

    // 5. 3D ENEMY BASE — OUTPOST K-7 (centered around x=0, y=0, z=-172)
    this._buildOutpostK7(g, 0, 0, -172);
  }

  _buildGroundSniperPickup() {
    const g = new THREE.Group();

    // Olive snow shooting mat
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.04, 2.3),
      new THREE.MeshStandardMaterial({ color: 0x3f4e3c, roughness: 0.9 })
    );
    mat.position.set(0, -0.22, 0.65);
    mat.receiveShadow = true;
    g.add(mat);

    // 3D Sniper Rifle resting on its bipod facing Outpost K-7 (-Z)!
    const gunMetal = new THREE.MeshStandardMaterial({ color: 0x1f2832, roughness: 0.35, metalness: 0.78 });
    const olive = new THREE.MeshStandardMaterial({ color: 0x4c5f48, roughness: 0.7 });
    const camo = new THREE.MeshStandardMaterial({ color: 0xdbe7ef, roughness: 0.75 });

    const rifle = new THREE.Group();
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.62), camo);
    stock.position.set(0, 0.16, 0.34);
    const recv = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.45), olive);
    recv.position.set(0, 0.17, -0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.05, 10), gunMetal);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.2, -0.82);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.44, 12), gunMetal);
    scope.rotation.x = Math.PI * 0.5;
    scope.position.set(0, 0.3, -0.16);
    rifle.add(stock, recv, barrel, scope);

    // Bipod legs standing on the snow
    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.38, 8), gunMetal);
      leg.position.set(s * 0.11, 0.02, -0.72);
      leg.rotation.z = s * 0.35;
      rifle.add(leg);
    });
    g.add(rifle);

    // Glowing Army Objective Beacon Ring pulsing around the rifle!
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    this.pickupBeaconRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.92, 32), ringMat);
    this.pickupBeaconRing.rotation.x = -Math.PI * 0.5;
    this.pickupBeaconRing.position.set(0, -0.16, -0.15);
    g.add(this.pickupBeaconRing);

    const beamMat = new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
    this.pickupBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.45, 3.8, 12, 1, true), beamMat);
    this.pickupBeam.position.set(0, 1.8, -0.15);
    g.add(this.pickupBeam);

    return g;
  }

  _buildOutpostK7(parent, bx, by, bz) {
    const base = new THREE.Group();
    base.position.set(bx, by, bz);
    parent.add(base);

    const concrete = new THREE.MeshStandardMaterial({ color: 0x384654, roughness: 0.88 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1e2833, roughness: 0.55, metalness: 0.5 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x4b5b6b, roughness: 0.9 });
    this.baseWinMat = new THREE.MeshBasicMaterial({ color: 0xffd17a });
    this.baseBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff4052 });

    // Packed snow courtyard pad
    const yard = new THREE.Mesh(new THREE.BoxGeometry(88, 0.3, 46), new THREE.MeshStandardMaterial({ color: 0xc2d8e8, roughness: 0.85 }));
    yard.position.set(0, 0.12, 0);
    yard.receiveShadow = true;
    base.add(yard);

    // Main Command Bunker (left-center)
    const bunker1 = new THREE.Mesh(new THREE.BoxGeometry(22, 7.5, 13), concrete);
    bunker1.position.set(-16, 3.8, -10);
    bunker1.castShadow = true;
    bunker1.receiveShadow = true;
    base.add(bunker1);
    const roof1 = new THREE.Mesh(new THREE.BoxGeometry(23, 0.9, 14), this.snowRidgeMat);
    roof1.position.set(-16, 7.9, -10);
    base.add(roof1);
    for (let i = 0; i < 4; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 0.3), this.baseWinMat);
      win.position.set(-23.5 + i * 5, 4.4, -3.45);
      base.add(win);
    }

    // Comms & Radar Bunker (right-center)
    const bunker2 = new THREE.Mesh(new THREE.BoxGeometry(19, 7, 12), concrete);
    bunker2.position.set(10, 3.5, -11);
    bunker2.castShadow = true;
    base.add(bunker2);
    const roof2 = new THREE.Mesh(new THREE.BoxGeometry(20, 0.9, 13), this.snowRidgeMat);
    roof2.position.set(10, 7.4, -11);
    base.add(roof2);
    const cyanWinMat = new THREE.MeshBasicMaterial({ color: 0x7ce6ff });
    for (let i = 0; i < 3; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 0.3), cyanWinMat);
      win.position.set(4.5 + i * 5.5, 4.2, -4.95);
      base.add(win);
    }

    // Rotating 3D Radar Dish atop Comms Bunker!
    this.radarDish = new THREE.Group();
    this.radarDish.position.set(13, 8.2, -11);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 4.5, 8), darkSteel);
    mast.position.y = 2.25;
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      new THREE.MeshStandardMaterial({ color: 0xd9e8f2, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide })
    );
    dish.position.set(0, 5.2, 0.4);
    dish.rotation.x = Math.PI * 0.38;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), this.baseBeaconMat);
    beacon.position.y = 7.4;
    this.radarDish.add(mast, dish, beacon);
    base.add(this.radarDish);

    // Watchtower + Volumetric Sweeping 3D Searchlight Cone (far left)
    const towerTop = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.2, 5.5), concrete);
    towerTop.position.set(-36, 11.5, -2);
    base.add(towerTop);
    const towerRoof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.8, 6.4), this.snowRidgeMat);
    towerRoof.position.set(-36, 14, -2);
    base.add(towerRoof);
    [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]].forEach(([lx, lz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 10, 6), darkSteel);
      post.position.set(-36 + lx, 5, -2 + lz);
      base.add(post);
    });

    this.searchlightPivot = new THREE.Group();
    this.searchlightPivot.position.set(-34, 11.2, 0);
    const coneGeo = new THREE.ConeGeometry(8.5, 44, 18, 1, true);
    coneGeo.translate(0, -22, 0);
    coneGeo.rotateX(-Math.PI * 0.5);
    this.searchlightMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const coneMesh = new THREE.Mesh(coneGeo, this.searchlightMat);
    this.searchlightPivot.add(coneMesh);
    base.add(this.searchlightPivot);

    // Snow Helipad + Parked Enemy Evacuation Helicopter (far right, x = +33)
    const heliPad = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 11, 0.4, 24), padMat);
    heliPad.position.set(33, 0.25, 4);
    base.add(heliPad);
    const heliRing = new THREE.Mesh(
      new THREE.RingGeometry(7.8, 8.8, 28),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, side: THREE.DoubleSide })
    );
    heliRing.rotation.x = -Math.PI * 0.5;
    heliRing.position.set(33, 0.48, 4);
    base.add(heliRing);

    this.enemyChopper = this._buildHelicopter(0x1f2a35, 0x4ca4cf);
    this.enemyChopper.position.set(34, 2.2, 4);
    this.enemyChopper.rotation.y = -0.65;
    base.add(this.enemyChopper);

    // Olive Military Crates in Courtyard
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x495a46, roughness: 0.85 });
    [[-2, 1.1, -2], [1, 0.9, -1.5], [20, 1.1, -5]].forEach(([cx, cy, cz]) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(2.4, cy * 2, 2.2), crateMat);
      c.position.set(cx, cy, cz);
      c.castShadow = true;
      base.add(c);
    });

    // 7 Animated 3D Base Personnel (1 Enemy Spy "Viper" + 6 Guards!)
    const npcDefs = [
      {
        id: 'spy', isSpy: true, name: 'ENEMY SPY "VIPER"',
        waypoints: [
          new THREE.Vector3(bx - 10, by, bz + 3),
          new THREE.Vector3(bx + 7, by, bz + 1),
          new THREE.Vector3(bx + 20, by, bz + 8),
          new THREE.Vector3(bx - 3, by, bz + 11)
        ],
        speed: 3.1
      },
      { id: 'g1', isSpy: false, name: 'BASE GUARD', waypoints: [new THREE.Vector3(bx - 28, by, bz + 6), new THREE.Vector3(bx - 14, by, bz + 8)], speed: 2.5 },
      { id: 'g2', isSpy: false, name: 'PATROL GUARD', waypoints: [new THREE.Vector3(bx - 4, by, bz - 2), new THREE.Vector3(bx + 16, by, bz - 1)], speed: 2.6 },
      { id: 'g3', isSpy: false, name: 'HELIPAD GUARD', waypoints: [new THREE.Vector3(bx + 22, by, bz + 10), new THREE.Vector3(bx + 32, by, bz + 15)], speed: 2.3 },
      { id: 'g4', isSpy: false, name: 'GATE SENTRY', waypoints: [new THREE.Vector3(bx - 16, by, bz + 16), new THREE.Vector3(bx + 4, by, bz + 16)], speed: 2.4 },
      { id: 'g5', isSpy: false, name: 'RADAR TECH', waypoints: [new THREE.Vector3(bx + 11, by, bz + 12), new THREE.Vector3(bx + 21, by, bz + 11)], speed: 2.2 },
      { id: 'g6', isSpy: false, name: 'PERIMETER SENTRY', waypoints: [new THREE.Vector3(bx - 30, by, bz - 4), new THREE.Vector3(bx - 25, by, bz + 14)], speed: 2.4 }
    ];

    npcDefs.forEach(def => {
      const char = this._buildBaseCharacter(def.isSpy);
      char.group.position.copy(def.waypoints[0]);
      parent.add(char.group);
      this.npcs.push({
        ...def,
        ...char,
        wpIdx: 0,
        pauseTimer: def.isSpy ? 2.4 : 1.0,
        walkPhase: Math.random() * 6,
        alive: true,
        fleeing: false,
        scanned: false,
        fallAngle: 0,
        fleeTarget: new THREE.Vector3(bx + 33, by, bz + 4)
      });
    });
  }

  _buildBaseCharacter(isSpy) {
    const group = new THREE.Group();
    const scale = 1.45; // Crisp readable silhouette at 165m through 4x/8x sniper scope!
    const root = new THREE.Group();
    root.scale.setScalar(scale);
    group.add(root);

    const legMat = new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.85 });
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 0.24), legMat);
    leftLeg.position.set(-0.16, 0.44, 0);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 0.24), legMat);
    rightLeg.position.set(0.16, 0.44, 0);
    root.add(leftLeg, rightLeg);

    let signalRing = null;
    let markerDiamond = null;

    if (isSpy) {
      // ENEMY SPY "VIPER": Distinct long dark-crimson trenchcoat, fur ushanka, glowing silver intel briefcase!
      const coatMat = new THREE.MeshStandardMaterial({ color: 0x991b2e, roughness: 0.72 });
      const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 1.15, 10), coatMat);
      coat.position.set(0, 1.02, 0);
      coat.castShadow = true;
      root.add(coat);

      // Dark fur collar & scarf
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10), legMat);
      collar.position.set(0, 1.56, 0);
      root.add(collar);

      // Gleaming Silver Intel Briefcase carried in right hand!
      const briefcase = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.42, 0.56),
        new THREE.MeshStandardMaterial({ color: 0xe6f4ff, roughness: 0.25, metalness: 0.82 })
      );
      briefcase.position.set(0.46, 0.78, 0.08);
      root.add(briefcase);

      // Head + Tall Fur Ushanka Hat
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), new THREE.MeshStandardMaterial({ color: 0xe6c1a2, roughness: 0.8 }));
      head.position.set(0, 1.82, 0);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.27, 0.26, 10), new THREE.MeshStandardMaterial({ color: 0x261d20, roughness: 0.9 }));
      hat.position.set(0, 2.04, 0);
      root.add(head, hat);

      // Subtle cyan radio transmission pulse ring
      signalRing = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.92, 24),
        new THREE.MeshBasicMaterial({ color: 0x6ce3ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
      );
      signalRing.position.set(0, 1.5, 0);
      root.add(signalRing);

      // Floating crimson target lock diamond (shown once identified!)
      markerDiamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshBasicMaterial({ color: 0xff4757, wireframe: true })
      );
      markerDiamond.position.set(0, 2.95, 0);
      markerDiamond.visible = false;
      root.add(markerDiamond);
    } else {
      // ENEMY BASE GUARD: Dark charcoal winter gear + steel helmet + patrol rifle
      const coatMat = new THREE.MeshStandardMaterial({ color: 0x2a3642, roughness: 0.85 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.34), coatMat);
      torso.position.set(0, 1.24, 0);
      torso.castShadow = true;
      root.add(torso);

      const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 1.1), legMat);
      rifle.position.set(0.28, 1.18, 0.22);
      rifle.rotation.x = 0.25;
      root.add(rifle);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), new THREE.MeshStandardMaterial({ color: 0xe2bc9c, roughness: 0.8 }));
      head.position.set(0, 1.82, 0);
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), new THREE.MeshStandardMaterial({ color: 0x4b5964, roughness: 0.6 }));
      helmet.position.set(0, 1.86, 0);
      root.add(head, helmet);
    }

    return { group, root, leftLeg, rightLeg, signalRing, markerDiamond };
  }

  _buildHelicopter(hullColor = 0x485e43, glassColor = 0x6ac4e8) {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.62, metalness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e252c, roughness: 0.55, metalness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({ color: glassColor, roughness: 0.15, metalness: 0.75 });

    // Fuselage
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.5, 7.6), hullMat);
    body.castShadow = true;
    g.add(body);

    // Nose cockpit
    const nose = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 2.2), glassMat);
    nose.position.set(0, -0.1, -4.4);
    g.add(nose);

    // Tail boom & vertical fin
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 7.4), hullMat);
    tail.position.set(0, 0.35, 7.2);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.6, 1.6), hullMat);
    fin.position.set(0, 1.5, 10.6);
    g.add(tail, fin);

    // Skids
    [-1.4, 1.4].forEach(sx => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 6.2, 8), darkMat);
      skid.rotation.x = Math.PI * 0.5;
      skid.position.set(sx, -1.85, -0.3);
      g.add(skid);
    });

    // Main spinning rotor
    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 1.85, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.7, 10), darkMat);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.08, 0.42), darkMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 13.5), darkMat);
    b1.position.y = 0.35;
    b2.position.y = 0.35;
    mainRotor.add(hub, b1, b2);
    g.add(mainRotor);
    g.userData.mainRotor = mainRotor;

    // Tail spinning rotor
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.35, 2.1, 10.8);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.6, 0.25), darkMat);
    tailRotor.add(tb);
    g.add(tailRotor);
    g.userData.tailRotor = tailRotor;

    return g;
  }

  // ------------------------------------------------------
  // ACT 3: MASSIVE 1,650m 3D ALPINE DOWNHILL SKI MOUNTAIN
  // ------------------------------------------------------
  getSkiCourseCenterX(z) {
    // Sweeping natural S-curves down the mountain valley
    if (z < -1500) return 0;
    const fade = Math.max(0, Math.min(1, (-z - 1500) / -220));
    return (Math.sin(z * 0.0042) * 32 + Math.sin(z * 0.0095) * 12) * fade;
  }

  getSkiHeight(x, z) {
    // Downhill along -Z from z = 0 (altitude ~420m) down to z = -1650 (flat LZ altitude 0m)
    const distDown = Math.max(0, -z);
    const flatStart = 1520;
    const flatSpan = 120;
    let baseH;
    if (distDown <= flatStart) {
      baseH = (flatStart - distDown) * 0.25 + flatSpan * 0.125;
    } else if (distDown < flatStart + flatSpan) {
      const rem = flatStart + flatSpan - distDown;
      baseH = 0.25 * (rem * rem) / (2 * flatSpan);
    } else {
      baseH = 0;
    }

    // Half-pipe valley walls on left & right of piste center (keeps skier inside scenic snowy canyon!)
    const cx = this.getSkiCourseCenterX(z);
    const dx = x - cx;
    const halfWidth = 34;
    let bowl = 0;
    if (Math.abs(dx) > halfWidth) {
      const over = Math.abs(dx) - halfWidth;
      bowl = Math.pow(over, 1.55) * 0.22;
    }

    // Gentle rolling natural alpine terrain undulations (flattened at Extraction LZ)
    const undFade = Math.max(0, Math.min(1, (1520 - distDown) / 140));
    const rolls = (Math.sin(z * 0.025) * 2.6 + Math.cos(x * 0.06 + z * 0.015) * 1.1) * undFade;

    // 3D Snow Kicker Jump Ramps!
    let rampH = 0;
    for (let i = 0; i < this.skiRamps.length; i++) {
      const r = this.skiRamps[i];
      if (Math.abs(x - r.x) < r.halfW && z <= r.zStart && z >= r.zLip - 3) {
        const edgeFade = 1 - Math.pow(Math.abs(x - r.x) / r.halfW, 4);
        if (z >= r.zLip) {
          const u = (r.zStart - z) / (r.zStart - r.zLip); // 0 -> 1 up kicker curve
          rampH = Math.max(rampH, r.height * u * u * edgeFade);
        } else {
          const u = (r.zLip - z) / 3;
          rampH = Math.max(rampH, r.height * (1 - u * u) * edgeFade);
        }
      }
    }

    return baseH + bowl + rolls + rampH;
  }

  getSkiNormal(x, z) {
    const e = 0.8;
    const hL = this.getSkiHeight(x - e, z);
    const hR = this.getSkiHeight(x + e, z);
    const hF = this.getSkiHeight(x, z - e);
    const hB = this.getSkiHeight(x, z + e);
    return new THREE.Vector3(hL - hR, 2 * e, hF - hB).normalize();
  }

  _buildAct3SkiMountain() {
    const g = this.act3Group;
    this.skiLength = 1620;

    // 1. Place 10 Huge Flagged 3D Snow Kicker Ramps down the valley!
    for (let d = 130; d <= 1460; d += 145) {
      const zLip = -d;
      const cx = this.getSkiCourseCenterX(zLip);
      const offsetX = d > 1380 ? 0 : ((Math.floor(d / 145) % 2 === 0 ? -1 : 1) * 7.5);
      const big = d > 1380;
      this.skiRamps.push({
        x: cx + offsetX,
        zStart: zLip + (big ? 28 : 22),
        zLip,
        halfW: big ? 11.5 : 8.5,
        height: big ? 6.8 : 4.6,
        big
      });
    }

    // 2. High-Resolution Continuous 3D Snow Terrain Mesh (190m wide x 1,850m long!)
    const segX = 76;
    const segZ = 280;
    const width = 200;
    const length = 1860;
    const geo = new THREE.PlaneGeometry(width, length, segX, segZ);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i) - 860; // z from +70 to -1790
      const cx = this.getSkiCourseCenterX(lz);
      const wx = lx + cx * 0.65;
      const wy = this.getSkiHeight(wx, lz);
      pos.setXYZ(i, wx, wy, lz);

      // Subtle snow vertex shading: brighter powdery piste center, crisp glacial blue edges
      const distEdge = Math.abs(wx - cx);
      const pisteFactor = Math.max(0, 1 - distEdge / 42);
      colors[i * 3]     = 0.86 + pisteFactor * 0.14;
      colors[i * 3 + 1] = 0.92 + pisteFactor * 0.08;
      colors[i * 3 + 2] = 0.98 + pisteFactor * 0.02;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const skiSnowMat = new THREE.MeshStandardMaterial({
      map: this.snowTex.map,
      bumpMap: this.snowTex.bumpMap,
      bumpScale: 0.42,
      roughnessMap: this.snowTex.roughnessMap,
      roughness: 0.78,
      metalness: 0.05,
      vertexColors: true
    });
    const terrainMesh = new THREE.Mesh(geo, skiSnowMat);
    terrainMesh.receiveShadow = true;
    g.add(terrainMesh);

    // 3. Visual Jump Ramp Banners & Orange/Gold Flags!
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
        g.add(pole);

        const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), r.big ? bigFlagMat : flagMat);
        flag.position.set(fx + (ox < 0 ? -0.85 : 0.85), fy + 3.9, r.zLip);
        g.add(flag);
      });

      // Glowing jump crossbar beacon so you ALWAYS spot huge jumps from 100m away!
      const topY = this.getSkiHeight(r.x, r.zLip) + 4.4;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(r.halfW * 2 - 0.6, 0.36, 0.36), r.big ? bigFlagMat : archMat);
      bar.position.set(r.x, topY, r.zLip);
      g.add(bar);
    });

    // 4. Red & Blue Alpine Slalom Boundary Poles lining the piste
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff4b5c });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x52d4ff });
    for (let d = 40; d < 1540; d += 55) {
      const z = -d;
      const cx = this.getSkiCourseCenterX(z);
      [-28, 28].forEach((side, idx) => {
        const px = cx + side;
        const py = this.getSkiHeight(px, z);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 6), idx === 0 ? redMat : blueMat);
        p.position.set(px, py + 1.1, z);
        g.add(p);
      });
    }

    // 5. Jagged Rocks on Slope (never blocking ramp lips or landing zones!)
    for (let d = 180; d < 1450; d += 58) {
      const z = -d + (hash1(d) - 0.5) * 20;
      const nearRamp = this.skiRamps.some(r => z <= r.zStart + 10 && z >= r.zLip - 42);
      if (nearRamp) continue;
      const cx = this.getSkiCourseCenterX(z);
      const rx = cx + (hash1(d * 3.1) - 0.5) * 44;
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

    // 6. Lush 3D Snow-Laden Pine Forests flanking both sides of the entire downhill mountain!
    for (let d = -20; d < 1660; d += 18) {
      const z = -d;
      const cx = this.getSkiCourseCenterX(z);
      [-1, 1].forEach(side => {
        for (let k = 0; k < 2; k++) {
          const offset = (34 + k * 14 + hash1(d * 11 + k * 7 + side) * 18) * side;
          const tx = cx + offset;
          const ty = this.getSkiHeight(tx, z);
          const sc = 1.2 + hash1(d * 5 + k * 13) * 1.2;
          g.add(this._placed(createPineTree(sc), tx, ty - 0.4, z));
        }
      });
    }

    // Dramatic Distant Snow Peaks flanking the ski valley
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -i * 125;
      const x = side * (175 + hash1(i * 19) * 90);
      const h = 140 + hash1(i * 23) * 130;
      const r = 75 + hash1(i * 17) * 45;
      const y = Math.max(0, (1600 + z) * 0.22) - 20;
      const peak = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), this.rockMat);
      body.position.y = h * 0.5;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.65, h * 0.65, 7), this.snowMat);
      cap.position.y = h * 0.68;
      peak.add(body, cap);
      peak.position.set(x, y, z);
      g.add(peak);
    }

    // 7. US ARMY EXTRACTION ZONE & HOVERING 3D HELICOPTER (at z = -1650!)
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

    // Tall Green Flare Beacon Pillar so you see Extraction from 500m uphill!
    const flareMat = new THREE.MeshBasicMaterial({ color: 0x57f287, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
    const flareBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 3.2, 75, 12, 1, true), flareMat);
    flareBeam.position.set(-11, lzY + 37, lzZ + 8);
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
    // Rotate Outpost K-7 radar & searchlight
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
      const s = 1 + Math.sin(time * 4.5) * 0.14;
      this.pickupBeaconRing.scale.setScalar(s);
    }
    if (this.armyChopper && this.armyChopper.userData.mainRotor) {
      this.armyChopper.userData.mainRotor.rotation.y += dt * 22;
      this.armyChopper.userData.tailRotor.rotation.x += dt * 28;
      this.armyChopper.position.y = this.getSkiHeight(0, -this.skiLength - 35) + 4.4 + Math.sin(time * 3.8) * 0.45;
    }
  }
}
