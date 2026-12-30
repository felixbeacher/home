import * as THREE from '../vendor/three.module.min.js';
import {
  SKI_BRANDS,
  SNOWBOARD_BRANDS,
  HELMET_OPTIONS,
  GOGGLE_LENSES,
  GOGGLE_FRAMES,
  TOP_STYLES,
  TOP_COLORS,
  PANTS_STYLES,
  PANTS_COLORS,
  POLE_OPTIONS
} from './catalog.js';
import {
  createSkiTexture,
  createSnowboardTexture,
  createHelmetTexture,
  createJacketTexture,
  createPantsTexture,
  createFabricBumpTexture,
  createFaceTexture
} from './textures.js';

// Sculpted REALISTIC alpine twin-tip ski (2.02m long, prominent curved front shovel tip, never buried!)
function createRealisticSkiGeometry() {
  const length = 2.02;
  const maxW = 0.145;
  const thickness = 0.026;
  const segsZ = 36;

  const geo = new THREE.BoxGeometry(maxW, thickness, length, 4, 1, segsZ);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const zn = z / (length * 0.5); // -1 = tail, 0 = boot, +1 = FRONT SHOVEL TIP

    // Flip top-face V so ski brand tip crests & forward chevrons point toward +Z (front shovel tip)!
    if (y > 0) uv.setY(i, 1 - uv.getY(i));

    let widthScale = 0.78;
    if (zn >= 0) {
      if (zn < 0.70) widthScale = 0.76 + 0.30 * Math.pow(zn / 0.70, 1.45);
      else {
        const tipT = (zn - 0.70) / 0.30;
        widthScale = 1.06 * Math.pow(Math.max(0.05, 1 - tipT * tipT), 0.56);
      }
    } else {
      const az = -zn;
      if (az < 0.78) widthScale = 0.76 + 0.22 * Math.pow(az / 0.78, 1.45);
      else {
        const tailT = (az - 0.78) / 0.22;
        widthScale = 0.98 * Math.pow(Math.max(0.08, 1 - tailT * tailT), 0.54);
      }
    }
    pos.setX(i, x * widthScale);

    let profileY = Math.cos(zn * Math.PI * 0.55) * 0.012;
    if (zn > 0.54) profileY += Math.pow((zn - 0.54) / 0.46, 2.15) * 0.24;
    else if (zn < -0.66) profileY += Math.pow((-zn - 0.66) / 0.34, 2.05) * 0.12;

    const thickScale = 1.0 - 0.45 * Math.pow(Math.abs(zn), 2.0);
    pos.setY(i, y * thickScale + profileY);
  }
  geo.computeVertexNormals();
  return geo;
}

function createRealisticSnowboardGeometry() {
  const length = 1.68;
  const maxW = 0.32;
  const thickness = 0.025;
  const segsZ = 34;

  const geo = new THREE.BoxGeometry(maxW, thickness, length, 6, 1, segsZ);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const az = Math.abs(z) / (length * 0.5);

    let widthScale = 0.84;
    if (az < 0.70) widthScale = 0.84 + 0.16 * Math.pow(az / 0.70, 1.8);
    else {
      const nt = (az - 0.70) / 0.30;
      widthScale = Math.pow(Math.max(0.05, 1 - nt * nt), 0.46);
    }
    pos.setX(i, x * widthScale);

    let profY = Math.cos(az * Math.PI * 0.55) * 0.012;
    if (az > 0.64) profY += Math.pow((az - 0.64) / 0.36, 2.1) * 0.16;
    pos.setY(i, y * (1 - 0.35 * az * az) + profY);
  }
  geo.computeVertexNormals();
  return geo;
}

// Anatomical Sculpted Technical Ski Jacket Torso (natural chest/back curvature, raglan shoulder yoke & draped hem!)
function createTailoredTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.01, -0.13),
    new THREE.Vector2(0.248, -0.11),  // Draped alpine jacket hem cleanly covering hip/pelvis seam!
    new THREE.Vector2(0.236, 0.04),   // Lower hip drape
    new THREE.Vector2(0.205, 0.21),   // Natural athletic waist
    new THREE.Vector2(0.228, 0.37),   // Ribcage
    new THREE.Vector2(0.258, 0.50),   // Broad athletic chest & lats
    new THREE.Vector2(0.252, 0.57),   // Natural deltoid/shoulder curve
    new THREE.Vector2(0.192, 0.628),  // Trapezius slope
    new THREE.Vector2(0.106, 0.66),   // Storm collar base
    new THREE.Vector2(0.01, 0.67)
  ];
  // Start lathe at phi = Math.PI so u = 0.5 sits cleanly on the FRONT (+Z) chest and u = 0/1 on the BACK (-Z)!
  const geo = new THREE.LatheGeometry(pts, 28, Math.PI, Math.PI * 2);
  geo.scale(1.10, 1.0, 0.67);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    // Natural human upper-chest contour, shoulder-blade fullness & lower-back lumbar curve
    if (z > 0 && y > 0.28 && y < 0.57) {
      z += Math.sin(((y - 0.28) / 0.29) * Math.PI) * 0.025 * Math.max(0, 1 - Math.abs(x) * 2.8);
    } else if (z < 0 && y > 0.12 && y < 0.34) {
      z += Math.sin(((y - 0.12) / 0.22) * Math.PI) * 0.020; // Athletic inward lumbar curve
    } else if (z < 0 && y > 0.36 && y < 0.58) {
      z -= Math.sin(((y - 0.36) / 0.22) * Math.PI) * 0.018; // Natural upper-back / shoulder blade curve
    }
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Cloth Sleeve / Trouser Leg with natural fabric creases & contoured knee/elbow drape
function createSculptedClothLimb(rTop, rMid, rBot, len, scaleX = 1.0, scaleZ = 1.0) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, 16, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = (y / len) + 0.5; // 0 bottom .. 1 top
    const midBell = Math.sin(u * Math.PI);
    const baseR = rBot + (rTop - rBot) * u;
    const targetR = baseR + (rMid - baseR) * midBell;
    const radScale = baseR > 0.001 ? targetR / baseR : 1.0;
    // Subtle organic cloth fold ripples near bends
    const ang = Math.atan2(z, x);
    const crease = 1.0 + Math.sin(u * Math.PI * 3.0 + ang * 2.0) * 0.025;
    pos.setX(i, x * radScale * scaleX * crease);
    pos.setZ(i, z * radScale * scaleZ * crease);
  }
  geo.computeVertexNormals();
  return geo;
}

// Anatomical Sculpted Human Head (real jawline taper, chin, cheekbones, brow ridge & cranium — u=0.5 centered on +Z front!)
function createSculptedHumanHead() {
  const geo = new THREE.SphereGeometry(0.125, 28, 22);
  // Rotate so u = 0.5 faces +Z (front face) and u = 0/1 sits on -Z (back of head)!
  geo.rotateY(-Math.PI * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Cranium depth & natural human head height/width ratio
    x *= 0.87;
    y *= 1.09;
    z *= 0.99;

    // Taper lower jaw & chin gracefully into an authentic human face silhouette
    if (y < 0.0) {
      const lowT = Math.min(1, -y / 0.136);
      x *= 1.0 - lowT * 0.34;
      if (z > 0) z += Math.sin(lowT * Math.PI) * 0.016 * Math.max(0, 1 - Math.abs(x) * 8); // Subtle defined chin
      else z *= 1.0 - lowT * 0.22; // Natural back-of-neck taper under occiput
    }
    // Subtle human cheekbones & brow ridge contour on front (+Z)
    if (z > 0.04) {
      if (y > -0.02 && y < 0.035 && Math.abs(x) > 0.03 && Math.abs(x) < 0.09) {
        z += 0.008;
      }
      if (y > 0.03 && y < 0.065) {
        z += 0.007 * Math.max(0, 1 - Math.abs(x) * 9);
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Ergonomic Alpine Ski Glove (rounded palm, curved fingers & thumb — NOT a blocky cube!)
function createSculptedGlove(matGlove, matCuff) {
  const g = new THREE.Group();
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.050, 0.065, 12), matCuff);
  cuff.position.y = -0.01;
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), matGlove);
  palm.scale.set(0.88, 1.15, 0.72);
  palm.position.set(0, -0.065, 0.005);
  const fingers = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.075, 10), matGlove);
  fingers.scale.set(0.95, 1.0, 0.72);
  fingers.position.set(0, -0.105, 0.022);
  fingers.rotation.x = -0.55; // Naturally curled gripping the ski pole!
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.055, 8), matGlove);
  thumb.position.set(0.04, -0.075, 0.03);
  thumb.rotation.set(-0.4, 0, -0.55);
  g.add(cuff, palm, fingers, thumb);
  return g;
}

// Sculpted Ergonomic 4-Buckle Hard-Shell Alpine Ski Boot (sleek curved shell, rounded toe, canted cuff & 4 buckles!)
function createSculptedSkiBoot(matBoot, matAccent, matMetal) {
  const b = new THREE.Group();

  // Molded rubber boot sole
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.024, 0.285), matBoot);
  sole.position.set(0, 0.032, 0.015);
  b.add(sole);

  // Curved lower anatomical boot shell + rounded toe box
  const toeBox = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), matBoot);
  toeBox.scale.set(0.95, 0.72, 1.45);
  toeBox.position.set(0, 0.068, 0.095);
  const instep = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.058, 0.14, 12), matBoot);
  instep.rotation.x = Math.PI * 0.42;
  instep.position.set(0, 0.078, 0.015);
  const heelCup = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), matBoot);
  heelCup.scale.set(0.96, 1.05, 1.0);
  heelCup.position.set(0, 0.085, -0.065);
  b.add(toeBox, instep, heelCup);

  // Forward-leaning sculpted upper cuff + rear spoiler!
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.21, 14), matBoot);
  cuff.position.set(0, 0.175, -0.025);
  cuff.rotation.x = 0.16;
  const spoiler = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.062, 0.10, 12, 1, false, Math.PI * 0.65, Math.PI * 0.7), matAccent);
  spoiler.position.set(0, 0.24, -0.05);
  spoiler.rotation.x = 0.16;
  // Power Velcro booster strap at top of cuff
  const powerStrap = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.016, 8, 16), matAccent);
  powerStrap.rotation.x = Math.PI / 2 + 0.16;
  powerStrap.position.set(0, 0.245, -0.012);
  b.add(cuff, spoiler, powerStrap);

  // 4 Micro-Adjustable Brushed-Metal Ski Boot Buckles!
  [
    { y: 0.085, z: 0.088 },
    { y: 0.105, z: 0.032 },
    { y: 0.165, z: 0.032 },
    { y: 0.210, z: 0.042 }
  ].forEach((bk) => {
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.016, 0.026), matMetal);
    clasp.position.set(0, bk.y, bk.z);
    b.add(clasp);
  });

  return b;
}

// Sculpted Contoured Alpine Backcountry Pack (beveled rounded shell + shoulder straps hugging torso!)
function createSculptedBackpack(matPack, matAccent, matMetal) {
  const bp = new THREE.Group();
  const mainBody = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), matPack);
  mainBody.scale.set(0.88, 1.38, 0.44);
  mainBody.position.set(0, 0.34, -0.185);
  mainBody.castShadow = true;

  const topPocket = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), matAccent);
  topPocket.scale.set(0.95, 0.58, 0.48);
  topPocket.position.set(0, 0.49, -0.205);

  const zipAccent = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.02), matMetal);
  zipAccent.position.set(0, 0.44, -0.25);

  // Curved shoulder straps looping over front of jacket shoulders!
  [-0.145, 0.145].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.018, 8, 18, Math.PI * 1.1), matPack);
    strap.rotation.y = Math.PI / 2;
    strap.rotation.z = -0.15;
    strap.position.set(sx, 0.43, -0.02);
    bp.add(strap);
  });

  bp.add(mainBody, topPocket, zipAccent);
  return bp;
}

// Exact 2-Link Analytical Knee Inverse Kinematics so shins ALWAYS connect seamlessly into ski boot cuffs!
function solveTwoLinkIK(hipY, hipZ, ankleY, ankleZ, L1, L2) {
  const dy = hipY - ankleY; // Vertical drop from hip down to ankle
  const dz = ankleZ - hipZ; // Forward offset from hip to ankle
  const dist = Math.min(L1 + L2 - 0.006, Math.max(Math.abs(L1 - L2) + 0.01, Math.hypot(dy, dz)));

  // Law of cosines for knee bend angle (always bends forward -> knee projects +Z!)
  const cosKnee = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2)));
  const kneeInterior = Math.acos(cosKnee);
  const kneeBend = Math.PI - kneeInterior; // Positive = shin bends backward relative to thigh!

  const cosAlpha = Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)));
  const alpha = Math.acos(cosAlpha);
  const baseAngle = Math.atan2(dz, dy); // Angle of hip->ankle line from straight down (-Y)

  // Thigh swings forward (+Z -> negative rotation.x in Three.js!)
  const hipRotX = -(baseAngle + alpha);
  const kneeRotX = kneeBend;
  return { hipRotX, kneeRotX };
}

export class SkierRig {
  constructor(initialConfig) {
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.y = 0.94;
    this.root.add(this.bodyPivot);

    this.model = new THREE.Group();
    this.model.position.y = -0.94;
    this.bodyPivot.add(this.model);

    const shadowGeo = new THREE.CircleGeometry(0.75, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    this.dropShadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ color: 0x0a1930, transparent: true, opacity: 0.28, depthWrite: false })
    );
    this.dropShadow.position.y = 0.03;
    this.root.add(this.dropShadow);

    this.skiGeo = createRealisticSkiGeometry();
    this.boardGeo = createRealisticSnowboardGeometry();
    this.config = { ...initialConfig };
    this.idlePhase = 0;
    this.walkPhase = 0;
    this.fallAnimTime = 0;
    this.prevSteer = 0;
    this.unweightPulse = 0;
    this.isIndoors = false;

    this._buildRig();
    this.applyConfig(this.config);
  }

  _buildRig() {
    const fabricBump = createFabricBumpTexture();

    this.matSkiTop = new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0.28 });
    this.matSkiBase = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.18 });
    this.matSkiSide = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.2, metalness: 0.78 });
    this.matBoardTop = new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0.28 });

    this.matBoot = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.32, metalness: 0.26 });
    this.matBootAccent = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.28, metalness: 0.52 });
    this.matPants = new THREE.MeshStandardMaterial({ bumpMap: fabricBump, bumpScale: 0.035, roughness: 0.84, metalness: 0.03 });
    this.matKneePad = new THREE.MeshStandardMaterial({ color: 0x1e293b, bumpMap: fabricBump, bumpScale: 0.04, roughness: 0.88 });
    this.matJacket = new THREE.MeshStandardMaterial({ bumpMap: fabricBump, bumpScale: 0.032, roughness: 0.68, metalness: 0.04 });
    this.matJacketAccent = new THREE.MeshStandardMaterial({ bumpMap: fabricBump, bumpScale: 0.032, roughness: 0.68, metalness: 0.04 });
    this.matGlove = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.66, metalness: 0.08 });
    this.matSkin = new THREE.MeshStandardMaterial({ color: 0xefc09b, roughness: 0.62 });
    this.matFace = new THREE.MeshStandardMaterial({ map: createFaceTexture(), roughness: 0.60, metalness: 0.02 });
    this.matHair = new THREE.MeshStandardMaterial({ color: 0x473020, roughness: 0.85 });
    this.matGaiter = new THREE.MeshStandardMaterial({ color: 0x141923, bumpMap: fabricBump, bumpScale: 0.05, roughness: 0.92 });
    this.matHelmet = new THREE.MeshStandardMaterial({ roughness: 0.20, metalness: 0.36 });
    this.matGoggleFrame = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.12 });
    this.matGoggleLens = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.05, metalness: 0.95 });
    this.matPole = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.24, metalness: 0.74 });

    // ==================== GROUND-ANCHORED SKIS & SCULPTED 4-BUCKLE BOOTS ====================
    this.skisGroundGroup = new THREE.Group();
    this.skisGroundGroup.position.set(0, 0.052, 0.11);
    this.model.add(this.skisGroundGroup);

    const skiMats = [this.matSkiSide, this.matSkiSide, this.matSkiTop, this.matSkiBase, this.matSkiSide, this.matSkiSide];
    const buildGroundSki = (side) => {
      const skiUnit = new THREE.Group();
      skiUnit.position.set(side * 0.165, 0, 0);

      const mesh = new THREE.Mesh(this.skiGeo, skiMats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      skiUnit.add(mesh);

      // Detailed Look Pivot / Marker Alpine Ski Binding
      const toe = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.048, 0.115), this.matBoot);
      toe.position.set(0, 0.032, 0.175);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.036, 0.06), this.matBootAccent);
      wingL.position.set(-0.048, 0.032, 0.145);
      const wingR = wingL.clone(); wingR.position.x = 0.048;
      const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.085, 12), this.matBootAccent);
      heel.position.set(0, 0.046, -0.185);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.02, 0.09), this.matBoot);
      lever.position.set(0, 0.065, -0.245);
      lever.rotation.x = -0.35;
      const brkL = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.011, 0.12), this.matSkiSide);
      brkL.position.set(-0.064, 0.04, -0.10);
      const brkR = brkL.clone(); brkR.position.x = 0.064;
      skiUnit.add(toe, wingL, wingR, heel, lever, brkL, brkR);

      // Sculpted 4-Buckle Alpine Boot snapped cleanly into binding!
      const boot = createSculptedSkiBoot(this.matBoot, this.matBootAccent, this.matSkiSide);
      skiUnit.add(boot);

      this.skisGroundGroup.add(skiUnit);
      return skiUnit;
    };

    this.groundSkiL = buildGroundSki(-1);
    this.groundSkiR = buildGroundSki(1);

    // SNOWBOARD ASSEMBLY
    this.snowboardGroup = new THREE.Group();
    this.snowboardGroup.position.set(0, 0.048, 0);
    this.model.add(this.snowboardGroup);

    const sbMats = [this.matSkiSide, this.matSkiSide, this.matBoardTop, this.matSkiBase, this.matSkiSide, this.matSkiSide];
    this.boardMesh = new THREE.Mesh(this.boardGeo, sbMats);
    this.boardMesh.castShadow = true;
    this.boardMesh.receiveShadow = true;
    this.snowboardGroup.add(this.boardMesh);

    [-0.27, 0.27].forEach((zOff, idx) => {
      const bind = new THREE.Group();
      bind.position.set(0, 0.026, zOff);
      bind.rotation.y = idx === 0 ? -0.22 : 0.22;
      const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.024, 0.135), this.matBoot);
      const highback = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.22, 10, 1, false, Math.PI * 0.65, Math.PI * 0.7), this.matBootAccent);
      highback.position.set(-0.06, 0.12, 0);
      highback.rotation.y = -Math.PI / 2;
      const sbBoot = createSculptedSkiBoot(this.matBoot, this.matBootAccent, this.matSkiSide);
      sbBoot.rotation.y = Math.PI / 2;
      sbBoot.scale.set(0.92, 0.88, 0.92);
      bind.add(basePlate, highback, sbBoot);
      this.snowboardGroup.add(bind);
    });
    this.snowboardGroup.visible = false;

    // ==================== LIFELIKE SCULPTED PRO FREESTYLE RIDER ====================
    this.stanceGroup = new THREE.Group();
    this.model.add(this.stanceGroup);

    this.hips = new THREE.Group();
    this.hips.position.y = 0.95;
    this.stanceGroup.add(this.hips);

    const pelvisGeo = new THREE.CylinderGeometry(0.192, 0.218, 0.22, 18);
    pelvisGeo.scale(1.12, 1.0, 0.72);
    const pelvisMesh = new THREE.Mesh(pelvisGeo, this.matPants);
    pelvisMesh.position.y = -0.02;
    pelvisMesh.castShadow = true;
    this.hips.add(pelvisMesh);

    // TORSO (Anatomical Sculpted Gore-Tex Ski Jacket!)
    this.torso = new THREE.Group();
    this.torso.position.y = 0.06;
    this.hips.add(this.torso);

    this.torsoMesh = new THREE.Mesh(createTailoredTorsoGeometry(), this.matJacket);
    this.torsoMesh.castShadow = true;
    this.torso.add(this.torsoMesh);

    // Subtle contoured front waterproof zipper seam & chest pocket trims
    const zipSeam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6), this.matGaiter);
    zipSeam.scale.set(1.2, 1.0, 0.45);
    zipSeam.position.set(0, 0.30, 0.165);
    this.torso.add(zipSeam);

    // High fleece-lined storm collar + soft folded back hood
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.132, 0.115, 16), this.matJacketAccent);
    collar.position.set(0, 0.645, 0.008);
    this.torso.add(collar);

    this.hoodMesh = new THREE.Mesh(new THREE.SphereGeometry(0.162, 18, 14), this.matJacketAccent);
    this.hoodMesh.scale.set(1.24, 0.62, 0.84);
    this.hoodMesh.position.set(0, 0.585, -0.15);
    this.torso.add(this.hoodMesh);

    // Sculpted Contoured Alpine Backpack with real shoulder straps!
    this.backpack = createSculptedBackpack(this.matGaiter, this.matJacketAccent, this.matSkiSide);
    this.torso.add(this.backpack);

    // Bib straps
    this.bibStraps = new THREE.Group();
    const strapGeo = new THREE.BoxGeometry(0.048, 0.44, 0.32);
    const sL = new THREE.Mesh(strapGeo, this.matPants); sL.position.set(-0.13, 0.34, 0);
    const sR = new THREE.Mesh(strapGeo, this.matPants); sR.position.set(0.13, 0.34, 0);
    this.bibStraps.add(sL, sR);
    this.torso.add(this.bibStraps);

    // REAL HUMAN HEAD, SCULPTED FACE, HAIR, HELMET & SPHERICAL MIRROR GOGGLES (true adult human proportion!)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.675, 0.015);
    this.headGroup.scale.setScalar(0.92);
    this.torso.add(this.headGroup);

    // Anatomical human neck (skin-toned upper neck + snug fleece collar warmer at base!)
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.125, 16), this.matSkin);
    neckMesh.position.y = 0.032;
    this.headGroup.add(neckMesh);

    const neckWarmer = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.104, 0.072, 18), this.matGaiter);
    neckWarmer.position.set(0, 0.005, 0.004);
    this.headGroup.add(neckWarmer);

    // Sculpted anatomical human head with realistic face texture (eyes, brows, cheeks, lips, jawline!)
    const faceMesh = new THREE.Mesh(createSculptedHumanHead(), this.matFace);
    faceMesh.position.y = 0.145;
    faceMesh.castShadow = true;
    this.headGroup.add(faceMesh);

    // Sculpted 3D nose bridge + nostrils & natural human ears!
    const noseMesh = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.044, 8), this.matSkin);
    noseMesh.rotation.x = Math.PI * 0.42;
    noseMesh.position.set(0, 0.132, 0.128);
    this.headGroup.add(noseMesh);

    // Natural hair locks peeking neatly from under the back & sides of the helmet/beanie!
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.45), this.matHair);
    hairBack.scale.set(0.96, 1.0, 1.04);
    hairBack.position.set(0, 0.140, -0.024);
    this.headGroup.add(hairBack);

    // Contoured Pro Freestyle Ski Helmet
    const helmetGeo = new THREE.SphereGeometry(0.162, 30, 22, 0, Math.PI * 2, 0, Math.PI * 0.65);
    helmetGeo.rotateY(Math.PI * 0.5);
    this.helmetMesh = new THREE.Mesh(helmetGeo, this.matHelmet);
    this.helmetMesh.scale.set(0.97, 1.02, 1.07);
    this.helmetMesh.position.set(0, 0.168, -0.012);
    this.helmetMesh.castShadow = true;
    this.headGroup.add(this.helmetMesh);

    this.helmetBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.165, 0.022, 20, 1, false, -0.78, 1.56), this.matHelmet);
    this.helmetBrim.position.set(0, 0.218, 0.022);
    this.headGroup.add(this.helmetBrim);

    // Contoured fleece-lined helmet earpads & rear goggle clip
    const earGeo = new THREE.SphereGeometry(0.052, 12, 10);
    earGeo.scale(0.36, 1.02, 0.86);
    this.earL = new THREE.Mesh(earGeo, this.matGaiter); this.earL.position.set(-0.146, 0.126, -0.010);
    this.earR = new THREE.Mesh(earGeo, this.matGaiter); this.earR.position.set(0.146, 0.126, -0.010);
    const backClip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.058, 0.022), this.matGaiter);
    backClip.position.set(0, 0.154, -0.174);
    this.headGroup.add(this.earL, this.earR, backClip);

    this.beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.144, 0.035, 10, 24), this.matHelmet);
    this.beanieCuff.rotation.x = Math.PI / 2;
    this.beanieCuff.position.set(0, 0.172, -0.01);
    this.headGroup.add(this.beanieCuff);

    const strapBand = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.014, 8, 28), this.matGaiter);
    strapBand.rotation.x = Math.PI / 2;
    strapBand.scale.set(0.98, 1.06, 1);
    strapBand.position.set(0, 0.164, -0.01);
    this.headGroup.add(strapBand);

    // Sleek Spherical Mirror Goggles (rested cleanly over eyes, pushed up onto forehead when walking inside Restaurant!)
    this.gogglesGroup = new THREE.Group();
    this.gogglesGroup.position.set(0, 0.162, 0.024);
    this.headGroup.add(this.gogglesGroup);
    this.gogglesGroup.add(
      new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.082, 20, 1, true, -0.78, 1.56), this.matGaiter),
      new THREE.Mesh(new THREE.CylinderGeometry(0.139, 0.139, 0.078, 22, 1, true, -0.76, 1.52), this.matGoggleFrame),
      new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.068, 24, 1, true, -0.70, 1.40), this.matGoggleLens)
    );

    // SCULPTED RAGLAN SLEEVES + ERGONOMIC SKI GLOVES + SHORT PARK POLES
    const buildArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.242, 0.545, 0);
      this.torso.add(shoulder);

      const shoulderDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), this.matJacket);
      shoulderDeltoid.scale.set(1.02, 0.96, 0.94);
      shoulder.add(shoulderDeltoid);

      const upperArm = new THREE.Mesh(createSculptedClothLimb(0.084, 0.076, 0.068, 0.285), this.matJacket);
      upperArm.position.y = -0.14;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.28;
      shoulder.add(elbow);

      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.067, 12, 10), this.matJacket);
      elbow.add(elbowJoint);

      const foreArm = new THREE.Mesh(createSculptedClothLimb(0.067, 0.064, 0.056, 0.265), this.matJacket);
      foreArm.position.y = -0.132;
      foreArm.castShadow = true;
      elbow.add(foreArm);

      // Sculpted ergonomic ski glove!
      const glove = createSculptedGlove(this.matGlove, this.matGaiter);
      glove.position.y = -0.265;
      if (side < 0) glove.scale.x = -1; // Mirror thumb for left/right hand!
      elbow.add(glove);

      const poleGroup = new THREE.Group();
      poleGroup.position.set(0, -0.34, 0.025);
      // Pole shafts angle sleekly downward, backward & slightly outward outside the skier's boots!
      poleGroup.rotation.x = 1.68;
      poleGroup.rotation.z = side * 0.14;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.13, 8), this.matGlove);
      grip.position.y = -0.02;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0065, 1.02, 8), this.matPole);
      shaft.position.y = -0.48;
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.012, 12), this.matBootAccent);
      basket.position.y = -0.92;
      poleGroup.add(grip, shaft, basket);
      elbow.add(poleGroup);

      return { shoulder, elbow, poleGroup };
    };

    this.armL = buildArm(-1);
    this.armR = buildArm(1);

    // SCULPTED DRAPED SKI PANTS LEGS (Connected via Exact 3D 2-Link IK directly into the Ski Boot Cuffs!)
    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.rotation.order = 'ZXY'; // Pitch leg in sagittal plane first, then lean laterally to lock ankle into boot!
      hip.position.set(side * 0.155, -0.06, 0);
      this.hips.add(hip);

      const hipFill = new THREE.Mesh(new THREE.SphereGeometry(0.114, 14, 12), this.matPants);
      hip.add(hipFill);

      const thigh = new THREE.Mesh(createSculptedClothLimb(0.116, 0.112, 0.100, 0.43, 1.0, 1.06), this.matPants);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.42;
      hip.add(knee);

      const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 10), this.matPants);
      knee.add(kneeJoint);

      // Soft curved reinforced cordura knee panel
      const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), this.matKneePad);
      kneePad.scale.set(0.95, 1.15, 0.42);
      kneePad.position.set(0, -0.01, 0.078);
      knee.add(kneePad);

      // Tapered draped lower trouser leg flaring cleanly over ski boot cuff!
      const shin = new THREE.Mesh(createSculptedClothLimb(0.098, 0.104, 0.116, 0.42, 1.02, 1.08), this.matPants);
      shin.position.y = -0.205;
      shin.castShadow = true;
      knee.add(shin);

      // Attached alpine walking boot (shown when skis/board are racked outside the Restaurant!)
      const walkBoot = createSculptedSkiBoot(this.matBoot, this.matBootAccent, this.matSkiSide);
      walkBoot.position.set(0, -0.52, 0.02);
      walkBoot.visible = false;
      knee.add(walkBoot);

      return { hip, knee, thigh, shin, walkBoot };
    };

    this.legL = buildLeg(-1);
    this.legR = buildLeg(1);
  }

  isSnowboard() {
    return this.config.rideType === 'snowboard';
  }

  applyConfig(cfg) {
    this.config = { ...this.config, ...cfg };
    const isSB = this.isSnowboard();

    const skiBrand = SKI_BRANDS.find(b => b.id === this.config.skiBrand) || SKI_BRANDS[0];
    const sbBrand = SNOWBOARD_BRANDS.find(b => b.id === this.config.snowboardBrand) || SNOWBOARD_BRANDS[0];

    this.matSkiTop.map = createSkiTexture(skiBrand);
    this.matSkiTop.needsUpdate = true;

    this.matBoardTop.map = createSnowboardTexture(sbBrand);
    this.matBoardTop.needsUpdate = true;

    this.matBootAccent.color.set(isSB ? sbBrand.palette[1] : skiBrand.palette[1]);

    this.skisGroundGroup.visible = !isSB && !this.isIndoors;
    this.snowboardGroup.visible = isSB && !this.isIndoors;

    const helmetOpt = HELMET_OPTIONS.find(h => h.id === this.config.helmet) || HELMET_OPTIONS[0];
    this.matHelmet.map = createHelmetTexture(helmetOpt);
    this.matHelmet.color.set('#ffffff');
    this.matHelmet.roughness = helmetOpt.type === 'beanie' ? 0.92 : (helmetOpt.style.startsWith('redbull') ? 0.16 : 0.30);
    this.matHelmet.metalness = helmetOpt.type === 'beanie' ? 0.0 : (helmetOpt.style.startsWith('redbull') ? 0.48 : 0.18);
    this.matHelmet.needsUpdate = true;

    const isBeanie = helmetOpt.type === 'beanie';
    this.earL.visible = !isBeanie;
    this.earR.visible = !isBeanie;
    this.helmetBrim.visible = !isBeanie;
    this.beanieCuff.visible = isBeanie;

    const lens = GOGGLE_LENSES.find(l => l.id === this.config.goggleLens) || GOGGLE_LENSES[0];
    const frame = GOGGLE_FRAMES.find(f => f.id === this.config.goggleFrame) || GOGGLE_FRAMES[0];
    this.matGoggleFrame.color.set(frame.color);
    this.matGoggleLens.color.set(lens.color);
    this.matGoggleLens.emissive.set(lens.emissive);
    this.matGoggleLens.emissiveIntensity = 0.25;
    this.matGoggleLens.metalness = lens.metalness;
    this.matGoggleLens.roughness = lens.roughness;

    const topCol = TOP_COLORS.find(c => c.id === this.config.topColor) || TOP_COLORS[0];
    const topStyle = this.config.topStyle || 'hoodie';
    this.matJacket.map = createJacketTexture(topStyle, topCol.primary, topCol.accent);
    this.matJacket.color.set('#ffffff');
    this.matJacket.needsUpdate = true;
    this.matJacketAccent.color.set(topCol.primary);

    const isHoodie = topStyle === 'hoodie' || topStyle === 'jersey';
    const isPuffer = topStyle === 'puffer';
    this.hoodMesh.visible = isHoodie || topStyle === 'retro_anorak';
    this.torsoMesh.scale.set(isPuffer ? 1.12 : 1.0, isHoodie ? 1.04 : 1.0, isPuffer ? 1.15 : 1.0);
    this.backpack.visible = topStyle === 'shell' || topStyle === 'redbull_pro';

    const pantsCol = PANTS_COLORS.find(c => c.id === this.config.pantsColor) || PANTS_COLORS[0];
    const pantsStyle = this.config.pantsStyle || 'baggy';
    this.matPants.map = createPantsTexture(pantsStyle, pantsCol.color, pantsCol.accent);
    this.matPants.color.set('#ffffff');
    this.matPants.needsUpdate = true;

    const bagginess = pantsStyle === 'baggy' ? 1.16 : (pantsStyle === 'cargo' ? 1.08 : 1.0);
    this.legL.thigh.scale.set(bagginess, 1, bagginess);
    this.legR.thigh.scale.set(bagginess, 1, bagginess);
    this.legL.shin.scale.set(bagginess * 1.04, 1, bagginess * 1.04);
    this.legR.shin.scale.set(bagginess * 1.04, 1, bagginess * 1.04);
    this.bibStraps.visible = pantsStyle === 'bibs';

    const poleOpt = POLE_OPTIONS.find(p => p.id === this.config.poles) || POLE_OPTIONS[0];
    this.matPole.color.set(poleOpt.color);
    this.armL.poleGroup.visible = !isSB && !this.isIndoors && poleOpt.enabled;
    this.armR.poleGroup.visible = !isSB && !this.isIndoors && poleOpt.enabled;
  }

  getEquipmentPhysics() {
    if (this.isSnowboard()) {
      const b = SNOWBOARD_BRANDS.find(x => x.id === this.config.snowboardBrand) || SNOWBOARD_BRANDS[0];
      return b.physics;
    }
    const s = SKI_BRANDS.find(x => x.id === this.config.skiBrand) || SKI_BRANDS[0];
    return s.physics;
  }

  getSkiPhysics() { return this.getEquipmentPhysics(); }

  setIndoorsMode(indoors) {
    if (this.isIndoors === indoors) return;
    this.isIndoors = indoors;
    const isSB = this.isSnowboard();
    const poleOpt = POLE_OPTIONS.find(p => p.id === this.config.poles) || POLE_OPTIONS[0];
    this.skisGroundGroup.visible = !indoors && !isSB;
    this.snowboardGroup.visible = !indoors && isSB;
    this.armL.poleGroup.visible = !indoors && !isSB && poleOpt.enabled;
    this.armR.poleGroup.visible = !indoors && !isSB && poleOpt.enabled;
    this.legL.walkBoot.visible = indoors;
    this.legR.walkBoot.visible = indoors;
    // Push goggles cleanly up onto helmet forehead when inside the cozy restaurant so you see the full human face!
    this.gogglesGroup.position.set(0, indoors ? 0.215 : 0.162, indoors ? 0.042 : 0.024);
    this.gogglesGroup.rotation.x = indoors ? -0.45 : 0;
  }

  updatePose(state, dt) {
    this.idlePhase += dt * 2.2;
    const lerp = (cur, tgt, rate = 12) => cur + (tgt - cur) * Math.min(1, dt * rate);
    const isSB = this.isSnowboard();
    const sbSign = this.config.boardStance === 'goofy' ? -1 : 1;

    this.setIndoorsMode(!!state.indoors);

    // Track carve edge-change unweighting pulse & dynamic fall animation clock
    const curSteer = state.steer || 0;
    const steerDelta = Math.abs(curSteer - this.prevSteer);
    this.prevSteer = curSteer;
    if (steerDelta > 0.04 && state.grounded && !state.indoors) {
      this.unweightPulse = Math.min(1, this.unweightPulse + steerDelta * 1.4);
    } else {
      this.unweightPulse = Math.max(0, this.unweightPulse - dt * 4.5);
    }
    if (state.fallPhase === 'tumble') this.fallAnimTime += dt;
    else this.fallAnimTime = 0;

    let stanceYaw = (isSB && !state.indoors) ? sbSign * (Math.PI * 0.44) : 0;
    let stancePitch = 0;
    let stanceRoll = 0;

    let hipX = 0;
    let hipY = 0.96;
    let hipZ = 0;
    let torsoPitch = 0.24;
    let torsoYaw = 0;
    let torsoRoll = 0;
    let headYaw = (isSB && !state.indoors) ? -sbSign * 1.15 : 0;
    let headPitch = -0.18;
    let polePitchL = 1.68;
    let polePitchR = 1.68;

    let hipLX = -0.18, hipRX = -0.18;
    let kneeLX = 0.36, kneeRX = 0.36;
    let hipLZ = (isSB && !state.indoors) ? -0.22 : 0, hipRZ = (isSB && !state.indoors) ? 0.22 : 0;
    let hipSocketLY = -0.06, hipSocketRY = -0.06;
    let useGroundedIK = false;

    let skisY = 0.052;
    let skisPitch = 0;
    let skisCrossYaw = 0;
    let skisEdgeRoll = 0;
    let skiLeadLZ = 0, skiLeadRZ = 0;

    let armLX = -0.32, armRX = -0.32;
    // Outward arm abduction in Three.js: armL (-X) needs NEGATIVE rotZ; armR (+X) needs POSITIVE rotZ!
    let armLZ = (isSB && !state.indoors) ? -0.82 : -0.28, armRZ = (isSB && !state.indoors) ? 0.82 : 0.28;
    let elbowLX = -0.55, elbowRX = -0.55;

    if (state.indoors) {
      // NATURAL HUMAN WALKING GAIT INSIDE THE ALPINE RESTAURANT!
      const walkSpd = state.walkSpeed || 0;
      const isMoving = walkSpd > 0.25;
      if (isMoving) this.walkPhase += dt * (2.6 + walkSpd * 1.35);
      const sw = isMoving ? Math.sin(this.walkPhase) : 0;
      const liftL = isMoving ? Math.max(0, Math.cos(this.walkPhase)) : 0;
      const liftR = isMoving ? Math.max(0, -Math.cos(this.walkPhase)) : 0;

      stanceYaw = 0;
      hipY = 0.99 + Math.abs(sw) * 0.025 + Math.sin(this.idlePhase * 0.9) * 0.006;
      torsoPitch = isMoving ? 0.07 : 0.02;
      torsoYaw = -sw * 0.12;
      torsoRoll = sw * 0.035;
      headYaw = Math.sin(this.idlePhase * 0.5) * 0.08;
      headPitch = -0.04;

      hipLX = -sw * 0.48 - liftL * 0.16;
      hipRX = sw * 0.48 - liftR * 0.16;
      kneeLX = 0.08 + liftL * 0.58 + Math.max(0, sw) * 0.12;
      kneeRX = 0.08 + liftR * 0.58 + Math.max(0, -sw) * 0.12;
      hipLZ = 0; hipRZ = 0;

      // Natural counter-swinging human arms while walking!
      armLX = sw * 0.42;
      armRX = -sw * 0.42;
      armLZ = -0.10; armRZ = 0.10;
      elbowLX = -0.18 - Math.max(0, -sw) * 0.24;
      elbowRX = -0.18 - Math.max(0, sw) * 0.24;
    } else if (state.onChairLift) {
      stanceYaw = isSB ? sbSign * 0.25 : 0;
      headYaw = Math.sin(this.idlePhase * 0.35) * 0.24;
      hipY = 0.72;
      torsoPitch = -0.08;
      hipLX = -1.48; hipRX = -1.48;
      kneeLX = 1.48; kneeRX = 1.48;
      skisY = -0.12;
      skisPitch = 0.18;
      armLX = -0.55; armRX = -0.55;
      armLZ = -0.12; armRZ = 0.12;
      elbowLX = -0.65; elbowRX = -0.65;
    } else if (state.onButtonLift) {
      useGroundedIK = !isSB;
      hipY = 0.94;
      hipZ = -0.03;
      torsoPitch = -0.05;
      armLX = -0.75; armRX = -0.75;
      armLZ = -0.06; armRZ = 0.06;
      elbowLX = -0.65; elbowRX = -0.65;
    } else if (state.fallPhase === 'tumble') {
      // REALISTIC DYNAMIC RAGDOLL-INSPIRED TUMBLE (flailing limbs bracing for snow impact, asymmetric splayed skis & chin tuck!)
      const ft = this.fallAnimTime * 9.5;
      const flail = Math.sin(ft);
      const flail2 = Math.cos(ft * 0.8);
      hipY = 0.56 + Math.abs(flail2) * 0.12;
      torsoPitch = 0.55 + flail * 0.28;
      torsoRoll = flail2 * 0.35;
      headPitch = 0.38; // Tuck chin naturally to protect face!
      hipLX = -0.95 + flail * 0.55;
      hipRX = 0.25 - flail * 0.65;
      kneeLX = 1.25 + flail2 * 0.45;
      kneeRX = 0.75 - flail2 * 0.45;
      armLX = -1.65 + flail * 0.65;
      armRX = -0.55 - flail * 0.85;
      armLZ = -1.05 - Math.abs(flail2) * 0.42;
      armRZ = 1.05 + Math.abs(flail) * 0.42;
      elbowLX = -0.55 - Math.abs(flail) * 0.5;
      elbowRX = -0.45 - Math.abs(flail2) * 0.5;
      skisY = 0.22;
      skisPitch = flail * 0.28;
      skisCrossYaw = 0.42 + flail2 * 0.22;
    } else if (state.fallPhase === 'lying') {
      // NATURAL SPRAWLED RECOVERY POSE ON THE SNOW (resting on side/hip, one arm braced, breathing & looking down slope!)
      const breath = Math.sin(this.idlePhase * 1.9);
      stancePitch = -1.24;
      stanceRoll = 0.48;
      hipY = 0.32;
      torsoPitch = 0.26 + breath * 0.035;
      torsoRoll = -0.18;
      headYaw = 0.42 + Math.sin(this.idlePhase * 0.6) * 0.10;
      headPitch = -0.35; // Head lifted off snow looking downhill!
      hipLX = -0.72; hipRX = -0.32;
      kneeLX = 1.15; kneeRX = 0.62;
      armLX = -0.85; armRX = -0.22;
      armLZ = -0.78; armRZ = 0.52;
      elbowLX = -0.68; elbowRX = -0.95; // Bracing forearm on the snow!
      skisY = 0.06;
      skisPitch = -0.14;
      skisCrossYaw = 0.26;
    } else if (state.fallPhase === 'getting_up') {
      // 3-STAGE REALISTIC HUMAN STAND-UP ANIMATION (Align Skis -> Plant & Push Off -> Stand & Shake Off Snow!)
      const p = state.getUpProgress || 0;
      if (p < 0.34) {
        // Stage 1: Roll onto hips, swing skis parallel across snow, plant both hands/poles beside hips!
        const k = p / 0.34;
        const e = k * k * (3 - 2 * k);
        stancePitch = -1.24 * (1 - e) - 0.18 * e;
        stanceRoll = 0.48 * (1 - e) + 0.12 * e;
        hipY = 0.32 + 0.18 * e;
        torsoPitch = 0.26 + 0.88 * e;
        headPitch = -0.35 - 0.20 * e;
        hipLX = -0.72 - 0.72 * e; hipRX = -0.32 - 1.12 * e;
        kneeLX = 1.15 + 0.85 * e; kneeRX = 0.62 + 1.38 * e;
        armLX = -0.85 - 0.35 * e; armRX = -0.22 - 0.98 * e;
        armLZ = -0.78 + 0.46 * e; armRZ = 0.52 - 0.20 * e;
        elbowLX = -0.68 - 0.35 * e; elbowRX = -0.95 - 0.08 * e;
        skisY = 0.06 * (1 - e) + 0.052 * e;
        skisPitch = -0.14 * (1 - e);
        skisCrossYaw = 0.26 * (1 - e);
      } else if (p < 0.74) {
        // Stage 2: Powerful arm push-off while driving torso & knees forward over the ski boots!
        const k = (p - 0.34) / 0.40;
        const e = k * k * (3 - 2 * k);
        stancePitch = -0.18 * (1 - e) + 0.10 * e;
        stanceRoll = 0.12 * (1 - e);
        hipY = 0.50 + 0.32 * e;
        hipZ = -0.12 * (1 - e) - 0.05 * e;
        torsoPitch = 1.14 * (1 - e) + 0.44 * e;
        headPitch = -0.55 * (1 - e) - 0.32 * e;
        hipLX = -1.44 * (1 - e) - 0.58 * e; hipRX = -1.44 * (1 - e) - 0.58 * e;
        kneeLX = 2.00 * (1 - e) + 1.05 * e; kneeRX = 2.00 * (1 - e) + 1.05 * e;
        armLX = -1.20 * (1 - e) - 0.52 * e; armRX = -1.20 * (1 - e) - 0.52 * e;
        armLZ = -0.32 - 0.10 * Math.sin(e * Math.PI); armRZ = 0.32 + 0.10 * Math.sin(e * Math.PI);
        elbowLX = -1.03 * (1 - e) - 0.65 * e; elbowRX = -1.03 * (1 - e) - 0.65 * e;
      } else {
        // Stage 3: Smooth athletic extension & quick hand/pole snow brush-off into ready downhill stance!
        const k = (p - 0.74) / 0.26;
        const e = k * k * (3 - 2 * k);
        const shake = Math.sin(k * Math.PI * 2) * 0.14 * (1 - k);
        useGroundedIK = !isSB;
        stancePitch = 0.10 * (1 - e);
        hipY = 0.82 + 0.11 * e;
        hipZ = -0.05;
        torsoPitch = 0.44 * (1 - e) + 0.26 * e;
        headPitch = -torsoPitch * 0.78;
        hipLX = -0.58 * (1 - e) - 0.22 * e; hipRX = -0.58 * (1 - e) - 0.22 * e;
        kneeLX = 1.05 * (1 - e) + 0.44 * e; kneeRX = 1.05 * (1 - e) + 0.44 * e;
        armLX = -0.52 * (1 - e) - 0.40 * e + shake;
        armRX = -0.52 * (1 - e) - 0.40 * e - shake;
        armLZ = -0.32 - Math.abs(shake) * 0.8; armRZ = 0.32 + Math.abs(shake) * 0.8;
        elbowLX = -0.65 - 0.13 * e; elbowRX = -0.65 - 0.13 * e;
      }
    } else if (state.grinding) {
      useGroundedIK = !isSB;
      const bal = state.railBalance || 0;
      hipY = 0.84;
      hipZ = -0.05;
      torsoPitch = 0.22 + (state.railPress === 'nose' ? 0.3 : state.railPress === 'tail' ? -0.32 : 0);
      torsoRoll = -bal * 0.42;
      torsoYaw = (state.railStanceYaw || 0) * 0.32;
      armLX = -0.1; armRX = -0.1;
      armLZ = -1.18 - bal * 0.32;
      armRZ = 1.18 - bal * 0.32;
      if (state.railPress === 'nose') skisPitch = -0.24;
      else if (state.railPress === 'tail') skisPitch = 0.24;
    } else if (!state.grounded) {
      const grab = state.activeGrab;
      const kin = state.activeKinematic;
      const prog = state.trickProgress || 0;
      const level = state.trickLevel || 0;

      hipY = 0.92;
      skisY = 0.20;
      torsoPitch = 0.22;
      hipLX = -0.55; hipRX = -0.55;
      kneeLX = 0.95; kneeRX = 0.95;
      armLZ = -0.68; armRZ = 0.68;

      if (grab === 'mute') {
        skisY = 0.38; skisCrossYaw = 0.38;
        torsoPitch = 0.62; torsoYaw = -0.38;
        hipLX = -1.2; hipRX = -0.9; kneeLX = 1.65; kneeRX = 1.4;
        armRX = -1.25; armRZ = -0.42; armLZ = -1.10;
      } else if (grab === 'tail') {
        skisY = 0.34; skisPitch = -0.32;
        torsoPitch = 0.12; torsoYaw = 0.42;
        hipLX = 0.2; hipRX = -0.35; kneeLX = 1.7; kneeRX = 1.45;
        armRX = 0.85; armRZ = 0.24; armLZ = -1.15;
      } else if (grab === 'japan') {
        skisY = 0.40; skisEdgeRoll = 0.48;
        torsoPitch = isSB ? -0.15 : 0.45; torsoRoll = 0.34;
        hipLX = isSB ? 0.32 : -1.0; hipRX = isSB ? 0.32 : -1.1;
        kneeLX = 1.85; kneeRX = 1.85;
        armLX = -1.08; armLZ = 0.24; armRZ = 1.32;
      } else if (grab === 'blunt') {
        skisY = 0.32; skisPitch = 0.35;
        torsoPitch = 0.52;
        hipLX = -1.3; hipRX = -0.35; kneeLX = 0.45; kneeRX = 1.5;
        armLX = -1.3; armLZ = -0.15; armRZ = 1.15;
      } else if (grab === 'octo') {
        skisY = 0.38; skisCrossYaw = 0.65;
        torsoPitch = 0.56;
        hipLX = -1.05; hipRX = -1.05; kneeLX = 1.5; kneeRX = 1.5;
        armLX = -1.1; armRX = -1.1; armLZ = 0.18; armRZ = -0.18;
      } else if (kin === 'frontflip') {
        if (level === 1 && prog > 0.2 && prog < 0.72) {
          skisY = 0.06; torsoPitch = -0.12;
          hipLX = 0.32; hipRX = 0.32; kneeLX = 0.15; kneeRX = 0.15;
          armLX = -2.5; armRX = -2.5; armLZ = -0.22; armRZ = 0.22;
        } else if (prog < 0.72) {
          skisY = 0.38; torsoPitch = 0.92;
          hipLX = -1.42; hipRX = -1.42; kneeLX = 1.95; kneeRX = 1.95;
          armLX = -1.2; armRX = -1.2; armLZ = -0.14; armRZ = 0.14;
        } else {
          skisY = 0.08; torsoPitch = 0.18;
          hipLX = -0.25; hipRX = -0.25; kneeLX = 0.45; kneeRX = 0.45;
          armLZ = -0.82; armRZ = 0.82;
        }
      } else if (kin === 'backflip' || kin === 'rodeo') {
        skisY = 0.12; torsoPitch = -0.32;
        hipLX = 0.22; hipRX = 0.22; kneeLX = 0.52; kneeRX = 0.52;
        armLX = -0.55; armRX = -0.55; armLZ = -1.18; armRZ = 1.18;
      } else if (kin === 'cork' || kin === 'dubcork' || kin === 'misty' || kin === 'bio') {
        skisY = 0.32; skisCrossYaw = 0.18;
        torsoPitch = kin === 'misty' || kin === 'bio' ? 0.58 : 0.32;
        torsoYaw = kin === 'misty' ? 0.35 : -0.32;
        hipLX = -0.98; hipRX = -0.92; kneeLX = 1.52; kneeRX = 1.45;
        armLX = -0.82; armRX = -0.55; armLZ = -0.40; armRZ = 0.46;
      } else if (kin === 'lincoln') {
        skisY = 0.18; torsoPitch = 0.08;
        hipLX = -0.38; hipRX = -0.38; kneeLX = 0.72; kneeRX = 0.72;
        armLZ = -1.38; armRZ = 1.38;
      } else if (kin === 'spin') {
        skisY = 0.20; torsoPitch = 0.20;
        hipLX = -0.45; hipRX = -0.45; kneeLX = 0.78; kneeRX = 0.78;
        armLZ = -0.58; armRZ = 0.58;
      }
    } else {
      // GROUNDED SKIING / SNOWBOARDING — Fluid Pro Carve Mechanics, Parallel Ski Lead, Pole-Plant & Toe/Heel Edge Snowboard Style!
      useGroundedIK = !isSB;
      const crouch = state.crouchCharge || 0;
      const landSquat = state.landingCompression || 0;
      const steer = state.steer || 0;
      const tuck = state.tucking ? 0.68 : 0;
      const cAmt = Math.min(1.05, Math.max(crouch, tuck) + landSquat * 0.58);
      const spd = state.speed || 14;
      const chatter = Math.sin(this.idlePhase * (3.6 + Math.min(4, spd * 0.12))) * 0.011 + Math.sin(this.idlePhase * 1.1) * 0.006;

      if (isSB) {
        // AUTHENTIC SNOWBOARDING: Distinct Toe-Side vs Heel-Side Carve Mechanics + Tail-Load Ollie!
        // toeSide > 0 when carving onto toes; toeSide < 0 when squatting onto heels!
        const edgeSign = -steer * sbSign;
        const isToe = Math.max(0, edgeSign);
        const isHeel = Math.max(0, -edgeSign);

        hipX = steer * 0.09;
        hipY = 0.90 - cAmt * 0.25 - isHeel * 0.11 - isToe * 0.05 + this.unweightPulse * 0.04 + chatter;
        hipZ = -0.04 - isHeel * 0.08 + isToe * 0.06;
        torsoPitch = 0.16 + cAmt * 0.45 + isHeel * 0.24 - isToe * 0.10;
        torsoRoll = steer * 0.26;
        torsoYaw = -sbSign * 0.24 + steer * 0.28;
        headYaw = -sbSign * 1.08 + steer * 0.24;
        headPitch = -torsoPitch * 0.72;
        skisEdgeRoll = -steer * 0.46;
        if (crouch > 0.05) skisPitch = -crouch * 0.16; // Crisp snowboard ollie tail-load!

        hipLX = -0.26 - cAmt * 0.56 - isHeel * 0.26 - isToe * 0.14;
        hipRX = -0.26 - cAmt * 0.56 - isHeel * 0.26 - isToe * 0.14;
        kneeLX = 0.52 + cAmt * 1.04 + isToe * 0.34 + isHeel * 0.28;
        kneeRX = 0.52 + cAmt * 1.04 + isToe * 0.34 + isHeel * 0.28;
        // Stylistic lead arm pointing down the fall line, trailing arm counter-balancing!
        armLX = -0.24 - isHeel * 0.18 + isToe * 0.14;
        armRX = -0.24 - isToe * 0.18 + isHeel * 0.14;
        armLZ = -0.86 + cAmt * 0.20 - Math.abs(steer) * 0.16;
        armRZ = 0.86 - cAmt * 0.20 + Math.abs(steer) * 0.16;
        elbowLX = -0.34 - isHeel * 0.25;
        elbowRX = -0.34 - isToe * 0.25;
      } else {
        // AUTHENTIC ALPINE SKIING: Parallel Ski Lead Stagger, Turn Unweighting, Hip-In Angulation, Active Pole-Plant & Anticipatory Gaze!
        hipX = steer * 0.155;
        hipY = 0.92 - cAmt * 0.24 - Math.abs(steer) * 0.068 + this.unweightPulse * 0.042 + chatter;
        hipZ = -0.045 - cAmt * 0.095;
        hipSocketLY = -0.06 + steer * 0.032;
        hipSocketRY = -0.06 - steer * 0.032;

        // Real parallel ski lead stagger: inside ski advances slightly forward during every carve!
        skiLeadLZ = -steer * 0.085;
        skiLeadRZ = steer * 0.085;

        torsoPitch = 0.26 + cAmt * 0.64;
        torsoRoll = steer * 0.18;
        torsoYaw = steer * 0.24;
        headYaw = steer * 0.22; // Anticipatory downhill gaze looking INTO each carve turn!
        headPitch = -torsoPitch * 0.78;
        skisEdgeRoll = -steer * 0.44;

        if (state.tucking && crouch < 0.2) {
          armLX = -0.92; armRX = -0.92;
          armLZ = -0.14; armRZ = 0.14;
          elbowLX = -1.28; elbowRX = -1.28;
          polePitchL = 2.65; polePitchR = 2.65;
        } else {
          // Active pole-plant anticipation on the inside hand during carves + subtle poling push at low speeds!
          const slowPole = spd < 6.5 ? Math.sin(this.idlePhase * 3.0) * 0.24 : 0;
          const plantR = Math.max(0, steer);  // Turning left (+X) -> inside hand is armR (+X)
          const plantL = Math.max(0, -steer); // Turning right (-X) -> inside hand is armL (-X)
          armLX = -0.40 - cAmt * 0.34 - plantL * 0.24 + slowPole;
          armRX = -0.40 - cAmt * 0.34 - plantR * 0.24 + slowPole;
          armLZ = -0.32 - Math.abs(steer) * 0.18;
          armRZ = 0.32 + Math.abs(steer) * 0.18;
          elbowLX = -0.78 - cAmt * 0.38 - plantL * 0.16;
          elbowRX = -0.78 - cAmt * 0.38 - plantR * 0.16;
          polePitchL = 1.68 + cAmt * 0.42 - plantL * 0.36;
          polePitchR = 1.68 + cAmt * 0.42 - plantR * 0.36;
        }
      }

      if (state.isSwitch) {
        headYaw = isSB ? sbSign * 1.15 : 0.85;
        torsoYaw = 0.28;
      }

      if (state.buttering) {
        hipY = 0.80; torsoPitch = 0.64; headPitch = -0.46;
        skisPitch = -0.30;
        armLZ = -0.95; armRZ = 0.95;
      }
    }

    // Solve exact 3D per-leg 2-link analytical Knee IK when grounded on Skis (tracks live parallel ski lead stagger -> 0.000m ankle error!)
    if (useGroundedIK) {
      const cuffH = 0.165;
      const baseCuffZ = this.skisGroundGroup.position.z - 0.025;
      const solveLegIK = (side, sockY, leadZ) => {
        const ax = side * 0.165 - Math.sin(skisEdgeRoll) * cuffH;
        const ay = skisY + Math.cos(skisEdgeRoll) * cuffH;
        const az = baseCuffZ + leadZ;
        const hx = hipX + side * 0.155;
        const hy = hipY + sockY;
        const hz = hipZ;

        const dx = ax - hx;
        const dy = Math.max(0.18, hy - ay);
        const dz = az - hz;
        const dyPlane = Math.hypot(dy, dx);
        const ik = solveTwoLinkIK(dyPlane, 0, 0, dz, 0.42, 0.41);
        return { hipX: ik.hipRotX, kneeX: ik.kneeRotX, hipZ: Math.atan2(dx, dy) };
      };

      const ikL = solveLegIK(-1, hipSocketLY, skiLeadLZ);
      const ikR = solveLegIK(1, hipSocketRY, skiLeadRZ);
      hipLX = ikL.hipX; kneeLX = ikL.kneeX; hipLZ = ikL.hipZ;
      hipRX = ikR.hipX; kneeRX = ikR.kneeX; hipRZ = ikR.hipZ;
    }

    this.stanceGroup.rotation.y = lerp(this.stanceGroup.rotation.y, stanceYaw, 14);
    this.stanceGroup.rotation.x = lerp(this.stanceGroup.rotation.x, stancePitch, 10);
    this.stanceGroup.rotation.z = lerp(this.stanceGroup.rotation.z, stanceRoll, 10);

    this.skisGroundGroup.position.y = lerp(this.skisGroundGroup.position.y, skisY, 15);
    this.skisGroundGroup.rotation.x = lerp(this.skisGroundGroup.rotation.x, skisPitch, 14);
    this.skisGroundGroup.rotation.z = lerp(this.skisGroundGroup.rotation.z, 0, 14);
    this.groundSkiL.position.z = lerp(this.groundSkiL.position.z, skiLeadLZ, 14);
    this.groundSkiR.position.z = lerp(this.groundSkiR.position.z, skiLeadRZ, 14);
    this.groundSkiL.rotation.y = lerp(this.groundSkiL.rotation.y, skisCrossYaw, 14);
    this.groundSkiR.rotation.y = lerp(this.groundSkiR.rotation.y, -skisCrossYaw, 14);
    this.groundSkiL.rotation.z = lerp(this.groundSkiL.rotation.z, skisEdgeRoll, 14);
    this.groundSkiR.rotation.z = lerp(this.groundSkiR.rotation.z, skisEdgeRoll, 14);

    this.snowboardGroup.position.y = lerp(this.snowboardGroup.position.y, skisY, 15);
    this.snowboardGroup.rotation.x = lerp(this.snowboardGroup.rotation.x, skisPitch, 14);
    this.snowboardGroup.rotation.z = lerp(this.snowboardGroup.rotation.z, skisEdgeRoll, 14);

    this.hips.position.x = lerp(this.hips.position.x, hipX, 12);
    this.hips.position.y = lerp(this.hips.position.y, hipY, 15);
    this.hips.position.z = lerp(this.hips.position.z, hipZ, 15);
    this.legL.hip.position.y = lerp(this.legL.hip.position.y, hipSocketLY, 14);
    this.legR.hip.position.y = lerp(this.legR.hip.position.y, hipSocketRY, 14);
    this.torso.rotation.x = lerp(this.torso.rotation.x, torsoPitch, 14);
    this.torso.rotation.y = lerp(this.torso.rotation.y, torsoYaw, 14);
    this.torso.rotation.z = lerp(this.torso.rotation.z, torsoRoll, 14);
    this.headGroup.rotation.y = lerp(this.headGroup.rotation.y, headYaw, 11);
    this.headGroup.rotation.x = lerp(this.headGroup.rotation.x, headPitch, 11);

    this.legL.hip.rotation.x = lerp(this.legL.hip.rotation.x, hipLX, 16);
    this.legR.hip.rotation.x = lerp(this.legR.hip.rotation.x, hipRX, 16);
    this.legL.hip.rotation.z = lerp(this.legL.hip.rotation.z, hipLZ, 15);
    this.legR.hip.rotation.z = lerp(this.legR.hip.rotation.z, hipRZ, 15);
    this.legL.knee.rotation.x = lerp(this.legL.knee.rotation.x, kneeLX, 16);
    this.legR.knee.rotation.x = lerp(this.legR.knee.rotation.x, kneeRX, 16);

    this.armL.shoulder.rotation.x = lerp(this.armL.shoulder.rotation.x, armLX, 14);
    this.armR.shoulder.rotation.x = lerp(this.armR.shoulder.rotation.x, armRX, 14);
    this.armL.shoulder.rotation.z = lerp(this.armL.shoulder.rotation.z, armLZ, 14);
    this.armR.shoulder.rotation.z = lerp(this.armR.shoulder.rotation.z, armRZ, 14);
    this.armL.elbow.rotation.x = lerp(this.armL.elbow.rotation.x, elbowLX, 14);
    this.armR.elbow.rotation.x = lerp(this.armR.elbow.rotation.x, elbowRX, 14);
    this.armL.poleGroup.rotation.x = lerp(this.armL.poleGroup.rotation.x, polePitchL, 12);
    this.armR.poleGroup.rotation.x = lerp(this.armR.poleGroup.rotation.x, polePitchR, 12);
  }
}
