import * as THREE from '../vendor/three.module.min.js';

// 56 Lively AI Skiers & Snowboarders across BOTH flanks of the full 700m mountain!

const JACKET_PALETTE = [0xdc2626, 0x0284c7, 0x16a34a, 0xea580c, 0x7c3aed, 0xfacc15, 0x1e293b, 0xec4899, 0x0f766e, 0xf8fafc, 0x0c234b, 0x84cc16];
const PANTS_PALETTE = [0x18181b, 0x334155, 0xa89172, 0x1e3a8a, 0x3f6212, 0x7f1d1d, 0x475569];
const HELMET_PALETTE = [0x111827, 0xf8fafc, 0xdc2626, 0x0c234b, 0xa3e635, 0xf97316];
const LENS_PALETTE = [0xfbbf24, 0x38bdf8, 0xf43f5e, 0x34d399, 0xf97316];
const SKIN_PALETTE = [0xe8bea0, 0xdfa888, 0xd19474, 0xf0cbb0, 0xb87a58];

function buildNPCRiderMesh(seed, isSnowboard) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  const jacketMat = new THREE.MeshStandardMaterial({ color: JACKET_PALETTE[seed % JACKET_PALETTE.length], roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: PANTS_PALETTE[(seed * 3) % PANTS_PALETTE.length], roughness: 0.8 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: HELMET_PALETTE[(seed * 5) % HELMET_PALETTE.length], roughness: 0.25, metalness: 0.3 });
  const lensMat = new THREE.MeshStandardMaterial({ color: LENS_PALETTE[(seed * 7) % LENS_PALETTE.length], roughness: 0.08, metalness: 0.92 });
  const skinMat = new THREE.MeshStandardMaterial({ color: SKIN_PALETTE[(seed * 11) % SKIN_PALETTE.length], roughness: 0.62 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });
  const gearMat = new THREE.MeshStandardMaterial({ color: JACKET_PALETTE[(seed * 2 + 1) % JACKET_PALETTE.length], roughness: 0.22, metalness: 0.25 });

  // Tailored ski jacket torso (tapered, zero sausage!)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.56, 10), jacketMat);
  torso.scale.set(1.1, 1, 0.68);
  torso.position.y = 1.22;
  torso.castShadow = true;
  body.add(torso);

  // Human face/jawline + Helmet Shell + Mirror Goggles!
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 10), skinMat);
  face.scale.set(0.92, 1.08, 0.98);
  face.position.set(0, 1.61, 0.01);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), helmetMat);
  helmet.position.set(0, 1.64, -0.01);
  body.add(face, helmet);

  const gog = new THREE.Mesh(new THREE.CylinderGeometry(0.140, 0.140, 0.072, 12, 1, true, -0.75, 1.5), lensMat);
  gog.position.set(0, 1.635, 0.025);
  body.add(gog);

  // Tapered sleeves & optional poles
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.54, 8), jacketMat);
    arm.position.set(side * 0.27, 1.20, 0.06);
    arm.rotation.z = side * (isSnowboard ? 0.65 : 0.26);
    arm.rotation.x = -0.35;
    body.add(arm);

    if (!isSnowboard) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.95, 5), darkMat);
      pole.position.set(side * 0.35, 0.84, -0.08);
      pole.rotation.x = 0.55;
      body.add(pole);
    }
  });

  // Tapered ski pants legs
  [-1, 1].forEach((side) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.78, 8), pantsMat);
    leg.position.set(side * (isSnowboard ? 0.20 : 0.15), 0.52, 0);
    leg.rotation.x = -0.14;
    leg.castShadow = true;
    body.add(leg);
  });

  if (isSnowboard) {
    body.rotation.y = (seed % 2 === 0 ? 1 : -1) * Math.PI * 0.44;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.028, 1.60), gearMat);
    board.position.y = 0.048;
    board.castShadow = true;
    g.add(board);
  } else {
    [-0.155, 0.155].forEach((sx) => {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.025, 1.90), gearMat);
      ski.position.set(sx, 0.048, 0.08);
      ski.castShadow = true;
      g.add(ski);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.28), gearMat);
      tip.position.set(sx, 0.13, 1.12);
      tip.rotation.x = -0.52;
      g.add(tip);
    });
  }

  return g;
}

export class NPCManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.agents = [];
  }

  clear() {
    while (this.group.children.length > 0) {
      const ch = this.group.children[0];
      this.group.remove(ch);
      ch.traverse?.((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    this.agents = [];
  }

  populate(resort, world) {
    this.clear();
    const R = resort.mountainRadius || 760;
    const findP = (id) => resort.pistes.find(p => p.id === id);

    // 64 Lively AI Skiers & Snowboarders across ALL 4 SIDES (North, South, East, West) + Summit & Base Villages!
    const specs = [
      // NORTH FACE (+Z, dir = 0): Park Kickers, Superpipe & North Blue
      ...Array.from({ length: 10 }, (_, i) => ({
        role: 'park', face: 'north', fx: 0, fz: 1, lx: 1, lz: 0,
        baseLat: i % 3 === 0 ? -6 : (i % 3 === 1 ? 26 : 78),
        ampLat: i % 3 === 2 ? 7.0 : 2.2,
        freq: i % 3 === 2 ? 0.055 : 0.016,
        speed: 19 + (i % 4) * 2.1,
        dist: 80 + i * 58,
        isSnowboard: i % 3 === 1
      })),
      ...Array.from({ length: 7 }, (_, i) => ({
        role: 'curved', face: 'north', fx: 0, fz: 1, lx: 1, lz: 0,
        pisteRef: findP('north_blue'),
        baseLat: -114, ampLat: 10 + (i % 3) * 3, freq: 0.028,
        speed: 13.5 + (i % 4) * 2.2, dist: 75 + i * 85,
        isSnowboard: i % 2 === 1
      })),
      // SOUTH FACE (-Z, dir = PI): Sunny Blue, South Red & FIS Slalom Racers!
      ...Array.from({ length: 8 }, (_, i) => ({
        role: 'curved', face: 'south', fx: 0, fz: -1, lx: 1, lz: 0,
        pisteRef: findP('south_blue'),
        baseLat: 82, ampLat: 11 + (i % 3) * 3, freq: 0.026,
        speed: 14 + (i % 4) * 2.3, dist: 80 + i * 74,
        isSnowboard: i % 2 === 0
      })),
      ...Array.from({ length: 7 }, (_, i) => ({
        role: 'curved', face: 'south', fx: 0, fz: -1, lx: 1, lz: 0,
        pisteRef: findP('south_red'),
        baseLat: -84, ampLat: 10 + (i % 3) * 3, freq: 0.028,
        speed: 16 + (i % 4) * 2.1, dist: 90 + i * 84,
        isSnowboard: i % 3 === 0
      })),
      ...Array.from({ length: 6 }, (_, i) => ({
        role: 'slalom', face: 'south', fx: 0, fz: -1, lx: 1, lz: 0,
        baseLat: 0, ampLat: 11.8, freq: 0.04,
        speed: 17.5 + (i % 4) * 2.0, dist: 110 + i * 85,
        isSnowboard: i % 4 === 3
      })),
      // EAST FACE (+X, dir = +PI/2): Glacier Red & Steep Freeride Chute!
      ...Array.from({ length: 8 }, (_, i) => ({
        role: 'curved', face: 'east', fx: 1, fz: 0, lx: 0, lz: 1,
        pisteRef: findP('east_red'),
        baseLat: -56, ampLat: 11 + (i % 3) * 3, freq: 0.027,
        speed: 15.5 + (i % 4) * 2.2, dist: 85 + i * 74,
        isSnowboard: i % 2 === 1
      })),
      ...Array.from({ length: 4 }, (_, i) => ({
        role: 'powder', face: 'east', fx: 1, fz: 0, lx: 0, lz: 1,
        baseLat: 62, ampLat: 16, freq: 0.024,
        speed: 14.5 + (i % 3) * 2.2, dist: 105 + i * 140,
        isSnowboard: i % 2 === 0
      })),
      // WEST FACE (-X, dir = -PI/2): Off-Piste Powder Bowl & Forest Red!
      ...Array.from({ length: 6 }, (_, i) => ({
        role: 'powder', face: 'west', fx: -1, fz: 0, lx: 0, lz: 1,
        baseLat: -54, ampLat: 18, freq: 0.024,
        speed: 13.8 + (i % 4) * 2.1, dist: 95 + i * 98,
        isSnowboard: i % 2 === 0
      })),
      ...Array.from({ length: 5 }, (_, i) => ({
        role: 'curved', face: 'west', fx: -1, fz: 0, lx: 0, lz: 1,
        pisteRef: findP('west_red'),
        baseLat: 60, ampLat: 10, freq: 0.028,
        speed: 15.2 + (i % 3) * 2.2, dist: 90 + i * 115,
        isSnowboard: i % 2 === 1
      })),
      // 3 Summit & Base Village Cruisers
      ...Array.from({ length: 3 }, (_, i) => ({
        role: 'village', face: 'summit', fx: 0, fz: 1, lx: 1, lz: 0,
        baseX: i === 0 ? 4 : (i === 1 ? -16 : 16),
        z: i === 0 ? 18 : (i === 1 ? R - 20 : -(R - 20)),
        ampX: 14, speed: 3.2, isSnowboard: i % 2 === 0
      }))
    ];

    specs.forEach((sp, idx) => {
      const mesh = buildNPCRiderMesh(idx + 1, sp.isSnowboard);
      this.group.add(mesh);
      const initX = sp.role === 'village' ? sp.baseX : (sp.fx * sp.dist + sp.lx * sp.baseLat);
      const initZ = sp.role === 'village' ? sp.z : (sp.fz * sp.dist + sp.lz * sp.baseLat);
      this.agents.push({
        ...sp,
        mesh,
        phase: idx * 1.4,
        x: initX,
        z: initZ,
        lat: sp.baseLat || 0,
        y: 0,
        vy: 0,
        airborne: false,
        spinYaw: 0
      });
    });

    this.update(0.016, world, null);
  }

  update(dt, world, playerPos) {
    if (!world.resort) return;
    const R = world.resort.mountainRadius || 760;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];

      if (a.role === 'village') {
        a.phase += dt * 0.45;
        const nextX = a.baseX + Math.sin(a.phase) * a.ampX;
        const vx = (nextX - a.x) / Math.max(0.001, dt);
        a.x = nextX;
        a.y = world.sampleSurface(a.x, a.z).y;
        a.mesh.position.set(a.x, a.y, a.z);
        a.mesh.rotation.set(0, Math.atan2(vx, 1.5), 0);
        continue;
      }

      const prevX = a.x;
      const prevZ = a.z;
      a.dist += a.speed * dt;
      if (a.dist > R - 52) {
        a.dist = 64 + (i % 6) * 14;
        a.airborne = false;
        a.vy = 0;
        a.spinYaw = 0;
      }

      let targetLat = a.baseLat;
      if (a.role === 'slalom') {
        const gFloat = (a.dist - 125) / 38;
        targetLat = Math.cos(gFloat * Math.PI) * 11.5;
      } else if (a.role === 'curved' && a.pisteRef) {
        const curveCenter = world.getCurvedPisteOffset(a.pisteRef, a.dist);
        targetLat = curveCenter + Math.sin(a.dist * (a.freq || 0.028) + a.phase) * a.ampLat;
      } else {
        targetLat = a.baseLat + Math.sin(a.dist * (a.freq || 0.03) + a.phase) * a.ampLat;
      }

      a.lat += (targetLat - a.lat) * Math.min(1, dt * 4.2);
      a.x = a.fx * a.dist + a.lx * a.lat;
      a.z = a.fz * a.dist + a.lz * a.lat;

      const vx = (a.x - prevX) / Math.max(0.001, dt);
      const vz = (a.z - prevZ) / Math.max(0.001, dt);
      const heading = Math.atan2(vx, vz);

      const s = world.sampleSurfaceWithNormal(a.x, a.z);

      if (!a.airborne && s.feature === 'jump_takeoff' && s.featureObj) {
        const j = s.featureObj;
        const prevAlong = (prevX - j.cx) * j.fx + (prevZ - j.cz) * j.fz;
        const curAlong = (a.x - j.cx) * j.fx + (a.z - j.cz) * j.fz;
        if (prevAlong <= j.length && curAlong >= j.length - 0.8) {
          a.airborne = true;
          a.vy = 13.0 + (i % 3) * 1.8;
          a.y = s.y + 0.25;
          a.spinYaw = 0;
        }
      }

      if (a.airborne) {
        a.vy -= 24.5 * dt;
        a.y += a.vy * dt;
        a.spinYaw += dt * 4.8;
        if (a.y <= s.y) {
          a.y = s.y;
          a.airborne = false;
          a.vy = 0;
          a.spinYaw = 0;
          world.emitSpray(new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(0, 1.6, 0), 4, 0xf0f9ff);
        }
      } else {
        a.y = s.y;
        const latSpeed = Math.abs(vx * a.lx + vz * a.lz);
        if (playerPos && Math.hypot(a.x - playerPos.x, a.z - playerPos.z) < 95 && latSpeed > 4.2 && Math.random() < 0.14) {
          world.emitSpray(new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(-vx * 0.18, 1.2, -vz * 0.18), 1, 0xf0f9ff);
        }
      }

      a.mesh.position.set(a.x, a.y, a.z);
      const fwdSlope = s.dydx * Math.sin(heading) + s.dydz * Math.cos(heading);
      const slopePitch = a.airborne ? 0 : -Math.atan2(fwdSlope, 1);
      const latVel = vx * Math.cos(heading) - vz * Math.sin(heading);
      const carveRoll = a.airborne ? 0 : Math.max(-0.42, Math.min(0.42, -latVel * 0.045));
      a.mesh.rotation.set(slopePitch, heading + a.spinYaw, carveRoll, 'YXZ');
    }
  }
}
