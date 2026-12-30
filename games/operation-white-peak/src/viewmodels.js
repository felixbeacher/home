import * as THREE from '../vendor/three.module.min.js';
import { createSnowCamoTexture } from './textures.js';

export class FirstPersonViewmodels {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    const camoTex = createSnowCamoTexture();
    this.mats = {
      camo: new THREE.MeshStandardMaterial({ map: camoTex, roughness: 0.82, metalness: 0.05 }),
      glove: new THREE.MeshStandardMaterial({ color: 0x202730, roughness: 0.72, metalness: 0.1 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xcfe4f5, roughness: 0.28, metalness: 0.88 }),
      gunMetal: new THREE.MeshStandardMaterial({ color: 0x242d37, roughness: 0.36, metalness: 0.75 }),
      tan: new THREE.MeshStandardMaterial({ color: 0xb6955c, roughness: 0.65, metalness: 0.1 }),
      olive: new THREE.MeshStandardMaterial({ color: 0x4b5e47, roughness: 0.72, metalness: 0.12 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xf5b942, roughness: 0.35, metalness: 0.65 }),
      lens: new THREE.MeshStandardMaterial({ color: 0x3ec8ff, roughness: 0.12, metalness: 0.9, emissive: 0x0a344a }),
      flash: new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.95 })
    };

    this.axesGroup = this._buildDualIceAxes();
    this.sniperGroup = this._buildSniperRifle();
    this.pistolGroup = this._buildPistol();
    this.skisGroup = this._buildFirstPersonSkis();

    this.root.add(this.axesGroup, this.sniperGroup, this.pistolGroup, this.skisGroup);
    this.setMode('none');
  }

  _buildSingleIceAxe(side) {
    const arm = new THREE.Group();
    const s = side; // -1 = left, +1 = right

    // Snow-camo parka forearm
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.42, 10), this.mats.camo);
    sleeve.rotation.x = Math.PI * 0.46;
    sleeve.position.set(0, -0.05, 0.24);
    arm.add(sleeve);

    // Tactical winter glove gripping axe handle
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.085, 0.12), this.mats.glove);
    glove.position.set(0, 0, 0);
    arm.add(glove);

    // Ice Axe / Ice Tool assembly
    const axe = new THREE.Group();
    axe.position.set(0, 0.02, -0.02);

    // Rubber coyote grip
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.16, 8), this.mats.tan);
    grip.position.set(0, 0.02, 0);
    axe.add(grip);

    // Curved matte aluminum shaft extending upward
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.44, 8), this.mats.gunMetal);
    shaft.position.set(0, 0.26, -0.04);
    shaft.rotation.x = -0.18;
    axe.add(shaft);

    // Forged steel axe head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.045, 0.09), this.mats.steel);
    head.position.set(0, 0.47, -0.08);
    axe.add(head);

    // Curved serrated steel pick pointing forward into glacier ice (-Z)!
    const pick1 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.17), this.mats.steel);
    pick1.position.set(0, 0.455, -0.18);
    pick1.rotation.x = 0.28;
    axe.add(pick1);

    const pickTip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.09, 4), this.mats.steel);
    pickTip.rotation.x = -Math.PI * 0.5 + 0.42;
    pickTip.position.set(0, 0.415, -0.28);
    axe.add(pickTip);

    // Rear adze blade
    const adze = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.075), this.mats.steel);
    adze.position.set(0, 0.475, -0.01);
    adze.rotation.x = -0.18;
    axe.add(adze);

    arm.add(axe);
    arm.position.set(s * 0.34, -0.34, -0.52);
    arm.rotation.set(0.18, -s * 0.14, s * 0.12);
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

    // Rifle body group (for smooth recoil & pickup raise)
    const rifle = new THREE.Group();
    g.add(rifle);
    this.sniperRig = rifle;

    // Arctic winter-camo precision chassis & stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.105, 0.46), this.mats.camo);
    stock.position.set(0, -0.015, 0.24);
    rifle.add(stock);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.092, 0.36), this.mats.olive);
    receiver.position.set(0, 0.0, -0.14);
    rifle.add(receiver);

    // Long fluted sniper barrel + suppressor
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.78, 12), this.mats.gunMetal);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.024, -0.66);
    rifle.add(barrel);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 12), this.mats.gunMetal);
    suppressor.rotation.x = Math.PI * 0.5;
    suppressor.position.set(0, 0.024, -1.12);
    rifle.add(suppressor);

    // High-power Sniper Scope mounted on Picatinny rail
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.34, 14), this.mats.gunMetal);
    scopeTube.rotation.x = Math.PI * 0.5;
    scopeTube.position.set(0, 0.092, -0.14);
    rifle.add(scopeTube);

    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.025, 0.11, 14), this.mats.gunMetal);
    scopeBell.rotation.x = Math.PI * 0.5;
    scopeBell.position.set(0, 0.092, -0.34);
    rifle.add(scopeBell);

    const scopeEyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.08, 14), this.mats.gunMetal);
    scopeEyepiece.rotation.x = Math.PI * 0.5;
    scopeEyepiece.position.set(0, 0.092, 0.05);
    rifle.add(scopeEyepiece);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 14), this.mats.lens);
    lens.position.set(0, 0.092, 0.091);
    rifle.add(lens);

    // Bolt handle (animates on shot cycle)
    this.sniperBolt = new THREE.Group();
    this.sniperBolt.position.set(0.036, 0.02, -0.02);
    const boltArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8), this.mats.steel);
    boltArm.rotation.z = -Math.PI * 0.38;
    boltArm.position.set(0.025, -0.01, 0);
    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), this.mats.gunMetal);
    boltKnob.position.set(0.052, -0.022, 0);
    this.sniperBolt.add(boltArm, boltKnob);
    rifle.add(this.sniperBolt);

    // Deployed Bipod Legs
    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.28, 8), this.mats.gunMetal);
      leg.position.set(s * 0.075, -0.12, -0.56);
      leg.rotation.z = s * 0.38;
      rifle.add(leg);
    });

    // Left & right gloved sniper hands supporting rifle
    const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.12), this.mats.glove);
    leftHand.position.set(-0.02, -0.055, -0.36);
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 10), this.mats.camo);
    leftArm.position.set(-0.18, -0.2, -0.15);
    leftArm.rotation.set(1.15, 0, -0.52);
    rifle.add(leftHand, leftArm);

    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.11), this.mats.glove);
    rightHand.position.set(0.025, -0.075, 0.08);
    rifle.add(rightHand);

    // 3D Muzzle Flash cone
    this.sniperFlash = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 7), this.mats.flash);
    this.sniperFlash.rotation.x = -Math.PI * 0.5;
    this.sniperFlash.position.set(0, 0.024, -1.42);
    this.sniperFlash.visible = false;
    rifle.add(this.sniperFlash);

    g.position.set(0.24, -0.24, -0.45);
    return g;
  }

  _buildPistol() {
    const g = new THREE.Group();
    const rig = new THREE.Group();
    g.add(rig);
    this.pistolRig = rig;

    // Coyote-tan Army M17 Polymer Frame & Grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.145, 0.065), this.mats.tan);
    grip.position.set(0, -0.068, 0.03);
    grip.rotation.x = 0.22;
    rig.add(grip);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, 0.24), this.mats.tan);
    frame.position.set(0, 0.002, -0.065);
    rig.add(frame);

    // Reciprocating Matte Steel Slide
    this.pistolSlide = new THREE.Group();
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.042, 0.245), this.mats.gunMetal);
    slide.position.set(0, 0.034, -0.065);
    this.pistolSlide.add(slide);

    // Glowing tritium 3-dot iron sights!
    const sightMat = new THREE.MeshBasicMaterial({ color: 0x62ff9a });
    const rearL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.008), sightMat);
    rearL.position.set(-0.012, 0.058, 0.048);
    const rearR = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.008), sightMat);
    rearR.position.set(0.012, 0.058, 0.048);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.008), sightMat);
    front.position.set(0, 0.06, -0.175);
    this.pistolSlide.add(rearL, rearR, front);
    rig.add(this.pistolSlide);

    // Barrel muzzle
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8), this.mats.steel);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.032, -0.195);
    rig.add(barrel);

    // Gloved Right Hand & Snow-Camo Forearm
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.092, 0.115), this.mats.glove);
    hand.position.set(0, -0.065, 0.05);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.44, 10), this.mats.camo);
    arm.position.set(0.06, -0.19, 0.26);
    arm.rotation.set(1.12, 0.18, 0);
    rig.add(hand, arm);

    // Muzzle Flash Star + PointLight
    this.pistolFlash = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), this.mats.flash);
    this.pistolFlash.scale.set(1.1, 1.1, 2.2);
    this.pistolFlash.position.set(0, 0.035, -0.27);
    this.pistolFlash.visible = false;
    rig.add(this.pistolFlash);

    this.pistolLight = new THREE.PointLight(0xffd275, 0, 6);
    this.pistolLight.position.set(0, 0.05, -0.35);
    rig.add(this.pistolLight);

    g.position.set(0.24, -0.22, -0.44);
    return g;
  }

  _buildFirstPersonSkis() {
    const g = new THREE.Group();
    [-0.22, 0.22].forEach(xOff => {
      const ski = new THREE.Group();
      // Main arctic tactical ski plank
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 1.65), this.mats.gunMetal);
      board.position.set(0, 0, -0.82);
      ski.add(board);

      // Gold Army racing stripes on ski deck
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.32), this.mats.gold);
      stripe.position.set(0, 0.002, -1.36);
      ski.add(stripe);

      // Curved upturned alpine ski tip!
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.02, 0.28), this.mats.gold);
      tip.position.set(0, 0.058, -1.75);
      tip.rotation.x = 0.44;
      ski.add(tip);

      ski.position.set(xOff, -1.18, -0.15);
      g.add(ski);
    });
    return g;
  }

  setMode(mode) {
    this.axesGroup.visible = mode === 'climb';
    this.sniperGroup.visible = mode === 'sniper';
    this.pistolGroup.visible = mode === 'ski';
    this.skisGroup.visible = mode === 'ski';
  }
}
