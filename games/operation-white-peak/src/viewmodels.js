import * as THREE from '../vendor/three.module.min.js';
import { createSnowCamoTexture } from './textures.js';

export class FirstPersonViewmodels {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    this.swayX = 0;
    this.swayY = 0;

    const camoTex = createSnowCamoTexture();
    this.mats = {
      camo: new THREE.MeshStandardMaterial({ map: camoTex, roughness: 0.84, metalness: 0.04 }),
      glove: new THREE.MeshStandardMaterial({ color: 0x1c222a, roughness: 0.76, metalness: 0.08 }),
      cuff: new THREE.MeshStandardMaterial({ color: 0x2c343d, roughness: 0.85 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xd0e2f0, roughness: 0.25, metalness: 0.9 }),
      gunMetal: new THREE.MeshStandardMaterial({ color: 0x212932, roughness: 0.35, metalness: 0.78 }),
      carbon: new THREE.MeshStandardMaterial({ color: 0x181e24, roughness: 0.42, metalness: 0.55 }),
      tan: new THREE.MeshStandardMaterial({ color: 0xa88a55, roughness: 0.68, metalness: 0.08 }),
      olive: new THREE.MeshStandardMaterial({ color: 0x455640, roughness: 0.74, metalness: 0.1 }),
      accent: new THREE.MeshStandardMaterial({ color: 0xc98a2b, roughness: 0.42, metalness: 0.4 }),
      lens: new THREE.MeshStandardMaterial({ color: 0x3ec8ff, roughness: 0.1, metalness: 0.92, emissive: 0x0a3044 }),
      flash: new THREE.MeshBasicMaterial({ color: 0xfff0b2, transparent: true, opacity: 0.92 })
    };

    this.axesGroup = this._buildDualIceAxes();
    this.sniperGroup = this._buildSniperRifle();
    this.skisGroup = this._buildFirstPersonSkis();
    this.skiPolesGroup = this._buildSkiPoles();

    this.root.add(this.axesGroup, this.sniperGroup, this.skisGroup, this.skiPolesGroup);
    this.setMode('none');
  }

  addLookImpulse(dx, dy) {
    this.swayX = Math.max(-0.08, Math.min(0.08, this.swayX - dx * 0.00018));
    this.swayY = Math.max(-0.06, Math.min(0.06, this.swayY + dy * 0.00014));
  }

  updateSway(dt) {
    const damp = Math.exp(-9.5 * dt);
    this.swayX *= damp;
    this.swayY *= damp;
  }

  _buildSingleIceAxe(side) {
    const arm = new THREE.Group();
    const s = side; // -1 = left, +1 = right

    // Articulated Arctic Parka Forearm + Wrist Cuff
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.46, 10), this.mats.camo);
    sleeve.rotation.x = Math.PI * 0.46;
    sleeve.position.set(s * 0.015, -0.055, 0.26);
    arm.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.056, 0.07, 10), this.mats.cuff);
    cuff.rotation.x = Math.PI * 0.46;
    cuff.position.set(0, -0.015, 0.065);
    arm.add(cuff);

    // Wrist Pivot (allows authentic crisp wrist snap right at glacial ice impact!)
    const wrist = new THREE.Group();
    arm.add(wrist);
    arm.userData.wrist = wrist;

    // Padded Winter Climbing Glove
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.084, 0.115), this.mats.glove);
    wrist.add(glove);

    // Curved Technical Alpine Ice Tool Assembly
    const axe = new THREE.Group();
    axe.position.set(0, 0.02, -0.02);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.16, 8), this.mats.tan);
    grip.position.set(0, 0.02, 0);
    const triggerRest = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.055), this.mats.carbon);
    triggerRest.position.set(0, 0.08, -0.028);
    axe.add(grip, triggerRest);

    // Two-segment curved aluminum ice tool shaft
    const shaftLower = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.25, 8), this.mats.gunMetal);
    shaftLower.position.set(0, 0.19, -0.032);
    shaftLower.rotation.x = -0.16;
    const shaftUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.23, 8), this.mats.gunMetal);
    shaftUpper.position.set(0, 0.39, -0.088);
    shaftUpper.rotation.x = -0.34;
    axe.add(shaftLower, shaftUpper);

    // Forged Chrome-Steel Head + Curved Serrated Pick pointing forward (-Z)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.044, 0.09), this.mats.steel);
    head.position.set(0, 0.49, -0.13);
    axe.add(head);

    const pick1 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.18), this.mats.steel);
    pick1.position.set(0, 0.47, -0.23);
    pick1.rotation.x = 0.26;
    axe.add(pick1);

    const pickTip = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.095, 4), this.mats.steel);
    pickTip.rotation.x = -Math.PI * 0.5 + 0.44;
    pickTip.position.set(0, 0.43, -0.33);
    axe.add(pickTip);

    // Rear hammer / adze blade
    const adze = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.072), this.mats.steel);
    adze.position.set(0, 0.495, -0.055);
    adze.rotation.x = -0.18;
    axe.add(adze);

    wrist.add(axe);
    arm.position.set(s * 0.34, -0.34, -0.52);
    arm.rotation.set(0.16, -s * 0.14, s * 0.12);
    return arm;
  }

  _buildDualIceAxes() {
    const g = new THREE.Group();
    this.leftAxe = this._buildSingleIceAxe(-1);
    this.rightAxe = this._buildSingleIceAxe(1);
    g.add(this.leftAxe, this.rightAxe);
    return g;
  }

  _buildSniperRifle() {
    const g = new THREE.Group();
    const rifle = new THREE.Group();
    g.add(rifle);
    this.sniperRig = rifle;

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.105, 0.46), this.mats.camo);
    stock.position.set(0, -0.015, 0.24);
    const cheekRest = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.04, 0.16), this.mats.glove);
    cheekRest.position.set(0, 0.045, 0.22);
    rifle.add(stock, cheekRest);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.092, 0.36), this.mats.olive);
    receiver.position.set(0, 0.0, -0.14);
    rifle.add(receiver);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.78, 12), this.mats.gunMetal);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.024, -0.66);
    rifle.add(barrel);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 12), this.mats.gunMetal);
    suppressor.rotation.x = Math.PI * 0.5;
    suppressor.position.set(0, 0.024, -1.12);
    rifle.add(suppressor);

    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.34, 14), this.mats.gunMetal);
    scopeTube.rotation.x = Math.PI * 0.5;
    scopeTube.position.set(0, 0.092, -0.14);
    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.025, 0.11, 14), this.mats.gunMetal);
    scopeBell.rotation.x = Math.PI * 0.5;
    scopeBell.position.set(0, 0.092, -0.34);
    const scopeEyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.08, 14), this.mats.gunMetal);
    scopeEyepiece.rotation.x = Math.PI * 0.5;
    scopeEyepiece.position.set(0, 0.092, 0.05);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 14), this.mats.lens);
    lens.position.set(0, 0.092, 0.091);
    rifle.add(scopeTube, scopeBell, scopeEyepiece, lens);

    this.sniperBolt = new THREE.Group();
    this.sniperBolt.position.set(0.036, 0.02, -0.02);
    const boltArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8), this.mats.steel);
    boltArm.rotation.z = -Math.PI * 0.38;
    boltArm.position.set(0.025, -0.01, 0);
    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), this.mats.gunMetal);
    boltKnob.position.set(0.052, -0.022, 0);
    this.sniperBolt.add(boltArm, boltKnob);
    rifle.add(this.sniperBolt);

    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 8), this.mats.gunMetal);
      leg.position.set(s * 0.075, -0.12, -0.56);
      leg.rotation.z = s * 0.38;
      rifle.add(leg);
    });

    const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.074, 0.115), this.mats.glove);
    leftHand.position.set(-0.02, -0.055, -0.36);
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.44, 10), this.mats.camo);
    leftArm.position.set(-0.18, -0.2, -0.14);
    leftArm.rotation.set(1.15, 0, -0.52);
    rifle.add(leftHand, leftArm);

    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.11), this.mats.glove);
    rightHand.position.set(0.025, -0.075, 0.08);
    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.36, 10), this.mats.camo);
    rightArm.position.set(0.11, -0.22, 0.26);
    rightArm.rotation.set(1.18, 0.18, 0.28);
    rifle.add(rightHand, rightArm);

    this.sniperFlash = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 7), this.mats.flash);
    this.sniperFlash.rotation.x = -Math.PI * 0.5;
    this.sniperFlash.position.set(0, 0.024, -1.42);
    this.sniperFlash.visible = false;
    rifle.add(this.sniperFlash);

    g.position.set(0.24, -0.24, -0.45);
    return g;
  }

  _buildFirstPersonSkis() {
    const g = new THREE.Group();
    [-0.22, 0.22].forEach(xOff => {
      const ski = new THREE.Group();
      // Wide Backcountry Freeride Powder Ski with steel edges
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.02, 1.72), this.mats.gunMetal);
      board.position.set(0, 0, -0.86);
      ski.add(board);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.022, 0.36), this.mats.olive);
      stripe.position.set(0, 0.002, -1.32);
      ski.add(stripe);

      // Wide rockered powder ski shovel tip!
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.02, 0.30), this.mats.accent);
      tip.position.set(0, 0.062, -1.82);
      tip.rotation.x = 0.44;
      ski.add(tip);

      ski.position.set(xOff, -1.16, -0.14);
      g.add(ski);
    });
    return g;
  }

  _buildSkiPoles() {
    const g = new THREE.Group();
    const makeSide = (s) => {
      const handGroup = new THREE.Group();
      // Arctic parka sleeve & winter ski glove
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, 0.44, 10), this.mats.camo);
      sleeve.rotation.x = Math.PI * 0.44;
      sleeve.position.set(s * 0.04, -0.06, 0.24);
      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.082, 0.11), this.mats.glove);
      handGroup.add(sleeve, glove);

      // Carbon freeride ski pole angled backward/downward dynamically
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.15, 8), this.mats.tan);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.007, 1.12, 8), this.mats.carbon);
      shaft.position.set(0, -0.58, 0);
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 10), this.mats.glove);
      basket.position.set(0, -1.04, 0);

      const pole = new THREE.Group();
      pole.add(grip, shaft, basket);
      pole.rotation.set(0.75, 0, s * 0.18);
      handGroup.add(pole);

      handGroup.position.set(s * 0.42, -0.34, -0.46);
      return handGroup;
    };

    this.leftSkiPole = makeSide(-1);
    this.rightSkiPole = makeSide(1);
    g.add(this.leftSkiPole, this.rightSkiPole);
    return g;
  }

  setMode(mode) {
    this.axesGroup.visible = mode === 'climb';
    this.sniperGroup.visible = mode === 'sniper';
    this.skisGroup.visible = mode === 'ski';
    this.skiPolesGroup.visible = mode === 'ski';
  }
}
