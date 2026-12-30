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
    const runLen = resort.runLength;

    const pWestRed = resort.pistes.find(p => p.id === 'westred');
    const pBlue = resort.pistes.find(p => p.id === 'blue');
    const pEastRed = resort.pistes.find(p => p.id === 'eastred');

    const specs = [
      // 8 Winding West Ridge Red Piste Carvers
      ...Array.from({ length: 8 }, (_, i) => ({
        role: 'curved',
        pisteRef: pWestRed,
        baseX: -176,
        ampX: 11 + (i % 3) * 3.5,
        freq: 0.026 + (i % 3) * 0.008,
        speed: 15.5 + (i % 4) * 2.2,
        z: 45 + i * (runLen / 8.8),
        isSnowboard: i % 2 === 0
      })),
      // 9 Winding Blue Piste Cruisers
      ...Array.from({ length: 9 }, (_, i) => ({
        role: 'curved',
        pisteRef: pBlue,
        baseX: -102,
        ampX: 10 + (i % 4) * 3.0,
        freq: 0.028 + (i % 3) * 0.008,
        speed: 13.5 + (i % 5) * 2.1,
        z: 35 + i * (runLen / 9.8),
        isSnowboard: i % 2 === 1
      })),
      // 8 Winding Far-East Panorama Red Piste Skiers & Boarders!
      ...Array.from({ length: 8 }, (_, i) => ({
        role: 'curved',
        pisteRef: pEastRed,
        baseX: 232,
        ampX: 11 + (i % 3) * 3.5,
        freq: 0.027 + (i % 3) * 0.007,
        speed: 15.0 + (i % 4) * 2.4,
        z: 50 + i * (runLen / 8.8),
        isSnowboard: i % 3 === 1
      })),
      // 7 Slalom Gate Racers!
      ...Array.from({ length: 7 }, (_, i) => ({
        role: 'slalom',
        baseX: resort.slalom.cx,
        ampX: 11.5,
        speed: 17.5 + (i % 4) * 2.2,
        z: 95 + i * 115,
        isSnowboard: i % 4 === 3
      })),
      // 10 Terrain Park & Superpipe Skiers/Boarders!
      ...Array.from({ length: 10 }, (_, i) => ({
        role: 'park',
        baseX: i % 3 === 0 ? -6 : (i % 3 === 1 ? 26 : 66),
        ampX: i % 3 === 2 ? 7.5 : 2.2,
        freq: i % 3 === 2 ? 0.055 : 0.015,
        speed: 19.5 + (i % 4) * 2.1,
        z: 55 + i * 88,
        isSnowboard: i % 3 === 1
      })),
      // 8 Off-Piste Freeride Powder Skiers across BOTH Far-West Bowl & Far-East Glades!
      ...Array.from({ length: 8 }, (_, i) => ({
        role: 'powder',
        baseX: i < 4 ? -268 : 302,
        ampX: 18,
        freq: 0.024 + (i % 3) * 0.007,
        speed: 13.5 + (i % 4) * 2.2,
        z: 60 + i * 105,
        isSnowboard: i % 2 === 0
      })),
      // 6 Base Village & Restaurant Plaza Cruisers
      ...Array.from({ length: 6 }, (_, i) => ({
        role: 'village',
        baseX: -145 + i * 68,
        ampX: 14,
        freq: 0.04,
        speed: 3.5 + (i % 3) * 1.2,
        z: runLen - 26 + (i % 3) * 8,
        isSnowboard: i % 2 === 0
      }))
    ];

    specs.forEach((sp, idx) => {
      const mesh = buildNPCRiderMesh(idx + 1, sp.isSnowboard);
      this.group.add(mesh);
      this.agents.push({
        ...sp,
        mesh,
        phase: idx * 1.4,
        x: sp.baseX,
        y: 0,
        vy: 0,
        airborne: false,
        spinYaw: 0,
        prevZ: sp.z
      });
    });

    this.update(0.016, world, null);
  }

  update(dt, world, playerPos) {
    if (!world.resort) return;
    const runLen = world.resort.runLength;
    const slalomGates = world.resort.slalom?.gates || [];

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];

      if (a.role === 'village') {
        // Gentle strolling / gliding around the Base Village & Café Plaza!
        a.phase += dt * 0.45;
        const nextX = a.baseX + Math.sin(a.phase) * a.ampX;
        const vx = (nextX - a.x) / Math.max(0.001, dt);
        a.x = nextX;
        a.y = world.sampleSurface(a.x, a.z).y;
        a.mesh.position.set(a.x, a.y, a.z);
        a.mesh.rotation.set(0, Math.atan2(vx, 1.5), 0);
        continue;
      }

      a.prevZ = a.z;
      a.z += a.speed * dt;
      if (a.z > runLen - 45) {
        a.z = 24 + (i % 6) * 14;
        a.airborne = false;
        a.vy = 0;
        a.spinYaw = 0;
      }

      let targetX = a.baseX;
      if (a.role === 'slalom' && slalomGates.length > 0) {
        const gFloat = (a.z - 115) / 45;
        targetX = a.baseX + Math.cos(gFloat * Math.PI) * 11.2;
      } else if (a.role === 'curved' && a.pisteRef) {
        const curveCenter = world.getCurvedPisteCenterX(a.pisteRef, a.z);
        targetX = curveCenter + Math.sin(a.z * (a.freq || 0.028) + a.phase) * a.ampX;
      } else {
        targetX = a.baseX + Math.sin(a.z * (a.freq || 0.03) + a.phase) * a.ampX;
      }

      if (playerPos) {
        const dzP = a.z - playerPos.z;
        const dxP = a.x - playerPos.x;
        if (Math.abs(dzP) < 12 && Math.abs(dxP) < 4.5) {
          targetX += (dxP >= 0 ? 1 : -1) * 4.5;
        }
      }

      const prevX = a.x;
      a.x += (targetX - a.x) * Math.min(1, dt * 4.2);
      const vx = (a.x - prevX) / Math.max(0.001, dt);
      const heading = Math.atan2(vx, a.speed);

      const s = world.sampleSurfaceWithNormal(a.x, a.z);

      if (!a.airborne && s.feature === 'jump_takeoff' && s.featureObj && a.prevZ <= s.featureObj.zLip && a.z >= s.featureObj.zLip - 0.8) {
        a.airborne = true;
        a.vy = 11.4 + (i % 3) * 1.5;
        a.y = s.y + 0.25;
        a.spinYaw = 0;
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
          world.emitSpray(new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(0, 1.6, 1), 4, 0xf0f9ff);
        }
      } else {
        a.y = s.y;
        if (playerPos && Math.abs(a.z - playerPos.z) < 95 && Math.abs(vx) > 4.2 && Math.random() < 0.14) {
          world.emitSpray(new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(-vx * 0.25, 1.2, 0), 1, 0xf0f9ff);
        }
      }

      a.mesh.position.set(a.x, a.y, a.z);
      const slopePitch = a.airborne ? 0 : -Math.atan2(s.dydz, 1);
      const carveRoll = a.airborne ? 0 : Math.max(-0.42, Math.min(0.42, -vx * 0.045));
      a.mesh.rotation.set(slopePitch, heading + a.spinYaw, carveRoll, 'YXZ');
    }
  }
}
