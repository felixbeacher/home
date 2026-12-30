import * as THREE from '../vendor/three.module.min.js';
import {
  createSnowTexture,
  createSnowNormalTexture,
  createSnowBumpTexture,
  createSnowRoughnessTexture,
  createBarkTexture,
  createRockTexture,
  createTimberTexture,
  createWoodFloorTexture,
  createFaceTexture,
  createSignTexture,
  createPisteMarkerTexture,
  createSlalomFlagTexture
} from './textures.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function ridgedFBM(x, y, octaves = 5) {
  let sum = 0;
  let amp = 0.56;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(valueNoise(x * freq, y * freq) * 2.0 - 1.0);
    n = n * n * weight;
    weight = Math.max(0.15, Math.min(1.0, n * 1.65));
    sum += n * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

// Sculpted 7-Whorl Realistic Snow-Laden Alpine Spruce Canopy (drooping asymmetrical boughs + baked AO & snow pillows!)
function createRealisticSpruceCanopy(treeHex) {
  const baseGreen = new THREE.Color(treeHex);
  const deepShadowGreen = baseGreen.clone().multiplyScalar(0.38);
  const brightNeedle = baseGreen.clone().lerp(new THREE.Color('#3b6e4c'), 0.32);
  const snowWhite = new THREE.Color('#f4f9ff');
  const snowShadow = new THREE.Color('#cfe2f5');

  const tiers = [
    { yBase: 2.0,  h: 2.7, r: 3.15, boughs: 7, twist: 0.0,  droop: 0.72, snowAmt: 0.52 },
    { yBase: 3.6,  h: 2.6, r: 2.75, boughs: 7, twist: 0.45, droop: 0.65, snowAmt: 0.58 },
    { yBase: 5.1,  h: 2.5, r: 2.32, boughs: 6, twist: 0.95, droop: 0.55, snowAmt: 0.65 },
    { yBase: 6.5,  h: 2.3, r: 1.88, boughs: 6, twist: 1.50, droop: 0.45, snowAmt: 0.72 },
    { yBase: 7.8,  h: 2.1, r: 1.44, boughs: 5, twist: 2.10, droop: 0.34, snowAmt: 0.80 },
    { yBase: 9.0,  h: 1.8, r: 1.00, boughs: 5, twist: 2.70, droop: 0.24, snowAmt: 0.88 },
    { yBase: 10.1, h: 1.6, r: 0.58, boughs: 4, twist: 3.20, droop: 0.14, snowAmt: 0.96 }
  ];

  const posArr = [];
  const colArr = [];
  const tmpCol = new THREE.Color();

  tiers.forEach((tier, tIdx) => {
    const radialSegs = tier.boughs * 4;
    const heightSegs = 4;
    const cone = new THREE.ConeGeometry(tier.r, tier.h, radialSegs, heightSegs, false);
    const nonIdx = cone.toNonIndexed();
    const p = nonIdx.attributes.position;

    for (let i = 0; i < p.count; i++) {
      let vx = p.getX(i);
      let vy = p.getY(i); // -h/2 .. +h/2
      let vz = p.getZ(i);

      const uH = (vy + tier.h * 0.5) / tier.h; // 0 = outer lower rim, 1 = upper inner peak
      const rad = Math.hypot(vx, vz);
      const ang = Math.atan2(vz, vx);

      if (rad > 0.001) {
        // Organic irregular pine bough lobes (deep notches between branches + snow-weighted downward droop!)
        const lobe = Math.sin(ang * tier.boughs + tier.twist);
        const subLobe = Math.sin(ang * (tier.boughs * 2) - tier.twist * 1.4) * 0.12;
        const asym = 1.0 + Math.sin(ang * 2.0 + tIdx * 1.9) * 0.10;
        const boughFactor = (0.76 + 0.30 * (0.5 + 0.5 * lobe) + subLobe) * asym;

        // Slight inward flare on upper cone, sweeping wider boughs at rim
        const flare = 1.0 + (1.0 - uH) * 0.12;
        vx *= boughFactor * flare;
        vz *= boughFactor * flare;

        // Snow-weighted realistic branch droop! Outer branch tips sag downward gracefully
        const rimFactor = 1.0 - uH;
        const droopAmt = rimFactor * rimFactor * tier.droop * (0.65 + 0.45 * (0.5 + 0.5 * lobe));
        // Jagged organic needle tips around the skirt
        const tipJitter = Math.sin(ang * 19 + tIdx * 4.3) * 0.09 * rimFactor;
        vy -= droopAmt + tipJitter;
      }

      const finalY = vy + tier.yBase + tier.h * 0.5;
      posArr.push(vx, finalY, vz);
    }

    // Recompute normals on sculpted organic boughs to paint realistic snow-on-top & shadow-underneath!
    const tmpGeo = new THREE.BufferGeometry();
    const slice = new Float32Array(posArr.slice(posArr.length - p.count * 3));
    tmpGeo.setAttribute('position', new THREE.BufferAttribute(slice, 3));
    tmpGeo.computeVertexNormals();
    const nAttr = tmpGeo.attributes.normal;

    for (let i = 0; i < p.count; i++) {
      const ny = nAttr.getY(i);
      const vyLocal = p.getY(i);
      const uH = (vyLocal + tier.h * 0.5) / tier.h;

      if (ny < -0.15) {
        // Underside of snow-laden boughs: deep shadowed evergreen!
        tmpCol.copy(deepShadowGreen);
      } else {
        // Upward-facing boughs collect thick powdery alpine snow pillows!
        const snowWeight = smoothstep(0.32, 0.72, ny + uH * 0.25) * tier.snowAmt;
        tmpCol.copy(baseGreen).lerp(brightNeedle, Math.max(0, ny) * 0.5);
        const snowTone = snowShadow.clone().lerp(snowWhite, smoothstep(0.35, 0.85, ny));
        tmpCol.lerp(snowTone, snowWeight);
      }
      colArr.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }

    cone.dispose();
    nonIdx.dispose();
    tmpGeo.dispose();
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
  merged.computeVertexNormals();
  return merged;
}

// Sculpted REALISTIC CWA/Doppelmayr Alpine Gondola Cabin (curved fiberglass body + wraparound glass + ski racks!)
function createRealisticGondolaCabin(bodyMat, glassMat, metalMat, darkMat) {
  const cab = new THREE.Group();

  // Curved steel J-hanger arm + spring detachable cable grip at top (y = 0)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.65), metalMat);
  grip.position.y = 0;
  const armVert = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.75, 8), metalMat);
  armVert.position.y = -0.88;
  const armBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.16), metalMat);
  armBar.position.y = -1.72;
  cab.add(grip, armVert, armBar);

  // Curved rounded fiberglass roof dome (squashed hemisphere + roof rack rim)
  const roofDome = new THREE.Mesh(new THREE.SphereGeometry(1.42, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), bodyMat);
  roofDome.scale.set(0.86, 0.42, 1.06);
  roofDome.position.y = -2.26;
  cab.add(roofDome);

  // Curved panoramic tinted wrap-around glass cabin body (8-sided beveled oval!)
  const glassBody = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, 1.32, 14), glassMat);
  glassBody.scale.set(0.95, 1.0, 1.15);
  glassBody.position.y = -2.86;
  cab.add(glassBody);

  // Corner window mullions (dark aluminum structural pillars)
  for (let a = 0; a < 6; a++) {
    const ang = (a / 6) * Math.PI * 2 + 0.3;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.36, 6), darkMat);
    pil.position.set(Math.cos(ang) * 1.12, -2.86, Math.sin(ang) * 1.35);
    cab.add(pil);
  }

  // Visible interior wooden benches inside glass!
  [-0.55, 0.55].forEach((bz) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.38), darkMat);
    bench.position.set(0, -3.32, bz);
    cab.add(bench);
  });

  // Rounded lower painted fiberglass hull & bottom bumper!
  const lowerHull = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.06, 0.86, 14), bodyMat);
  lowerHull.scale.set(0.95, 1.0, 1.15);
  lowerHull.position.y = -3.92;
  lowerHull.castShadow = true;
  const bottomCap = new THREE.Mesh(new THREE.SphereGeometry(1.06, 14, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), darkMat);
  bottomCap.scale.set(0.95, 0.35, 1.15);
  bottomCap.position.y = -4.25;
  cab.add(lowerHull, bottomCap);

  // External ski & snowboard quiver racks mounted on the side doors!
  [-1.16, 1.16].forEach((sx) => {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.95), metalMat);
    rack.position.set(sx, -3.72, 0);
    cab.add(rack);
  });

  return cab;
}

// Sculpted REALISTIC Detachable Quad Chairlift (curved J-arm, 4 individual bucket seats, footrest bar!)
function createRealisticChairliftUnit(metalMat, seatMat, cushionMat, barMat, addPassengers = false, seed = 0) {
  const chair = new THREE.Group();

  // Detachable cable grip + curved steel J-hanger!
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.48), metalMat);
  const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 2.25, 8), metalMat);
  upperArm.position.set(0, -1.12, -0.14);
  upperArm.rotation.x = 0.12;
  const rearFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.12, 0.12), metalMat);
  rearFrame.position.set(0, -2.25, -0.28);
  chair.add(grip, upperArm, rearFrame);

  // 4 Individual contoured seats with backrests & side armrests!
  const seatXs = [-0.84, -0.28, 0.28, 0.84];
  seatXs.forEach((sx) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.11, 0.58), seatMat);
    pad.position.set(sx, -2.54, 0.04);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.10), cushionMat);
    back.position.set(sx, -2.18, -0.25);
    back.rotation.x = -0.10;
    chair.add(pad, back);
  });

  // Side armrests & yellow safety bar with footrest pegs!
  [-1.16, 1.16].forEach((ax) => {
    const sideRail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.65, 6), metalMat);
    sideRail.rotation.x = Math.PI / 2;
    sideRail.position.set(ax, -2.22, 0.04);
    chair.add(sideRail);
  });

  const safetyBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.34, 8), barMat);
  safetyBar.rotation.z = Math.PI / 2;
  safetyBar.position.set(0, -2.10, 0.36);
  const footStem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.85, 6), barMat);
  footStem.position.set(0, -2.55, 0.36);
  const footBar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.14), metalMat);
  footBar.position.set(0, -2.96, 0.36);
  chair.add(safetyBar, footStem, footBar);

  // Optional seated AI passengers!
  const paxGroup = new THREE.Group();
  if (addPassengers) {
    const cols = [0xdc2626, 0x0284c7, 0x16a34a, 0xf97316, 0x7c3aed, 0xeab308];
    [-0.56, 0.56].forEach((px, idx) => {
      const pMat = new THREE.MeshStandardMaterial({ color: cols[(seed + idx) % cols.length], roughness: 0.65 });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.44, 8), pMat);
      torso.position.set(px, -2.18, 0.0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 8), seatMat);
      head.position.set(px, -1.82, 0.02);
      const skis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.026, 1.55), barMat);
      skis.position.set(px, -3.12, 0.32);
      paxGroup.add(torso, head, skis);
    });
  }
  chair.add(paxGroup);

  return { chair, paxGroup };
}

export class ParkWorld {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.resort = null;
    this.rails = [];
    this.jumps = [];
    this.halfpipes = [];
    this.slalomGates = [];
    this.colliders = []; // REAL SOLID OBJECT COLLIDERS (trees, rocks, towers, buildings, pillars!)

    // 5 Independent Working Lifts serving ALL 4 sides of the 360° mountain back to the Summit Peak!
    this.liftUnits = { chair: [], east: [], button: [], gondola: [], westgondola: [] };
    this.bullwheels = [];
    this.playerChair = null;
    this.playerButtonPole = null;
    this.playerGondola = null;

    this.auroraMeshes = [];
    this.cloudMeshes = [];
    this.smokeWisps = [];
    this.snowMistPlumes = [];
    this.restaurants = [];
    this.fireplaceFlames = [];
    this.chefNpcs = [];
    this.liftLoopTime = 0;

    this.snowParticles = null;
    this.sprayPool = [];
    this.sprayIndex = 0;
  }

  clear() {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
      child.traverse?.((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    this.rails = [];
    this.jumps = [];
    this.halfpipes = [];
    this.slalomGates = [];
    this.colliders = [];
    this.liftUnits = { chair: [], east: [], button: [], gondola: [], westgondola: [] };
    this.bullwheels = [];
    this.auroraMeshes = [];
    this.cloudMeshes = [];
    this.smokeWisps = [];
    this.snowMistPlumes = [];
    this.restaurants = [];
    this.fireplaceFlames = [];
    this.chefNpcs = [];
    this.sprayPool = [];
    this.playerChair = null;
    this.playerButtonPole = null;
    this.playerGondola = null;
  }

  addCylCollider(x, z, r, label = 'Obstacle') {
    this.colliders.push({ type: 'cyl', x, z, r, label });
  }

  addBoxCollider(cx, cz, halfW, halfD, label = 'Building') {
    this.colliders.push({
      type: 'box',
      minX: cx - halfW,
      maxX: cx + halfW,
      minZ: cz - halfD,
      maxZ: cz + halfD,
      cx,
      cz,
      label
    });
  }

  // Real solid object collision detection & resolution! Returns { hit, hardImpact, label }
  resolveCollisions(pos, vel) {
    const riderR = 0.52;
    let hit = false;
    let hardImpact = false;
    let hitLabel = '';
    const speed = Math.hypot(vel.x, vel.z);

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (c.type === 'cyl') {
        const dz = pos.z - c.z;
        const sumR = c.r + riderR;
        if (Math.abs(dz) > sumR) continue;
        const dx = pos.x - c.x;
        if (Math.abs(dx) > sumR) continue;
        const dSq = dx * dx + dz * dz;
        if (dSq < sumR * sumR && dSq > 0.00001) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          pos.x = c.x + nx * (sumR + 0.06);
          pos.z = c.z + nz * (sumR + 0.06);

          const vn = vel.x * nx + vel.z * nz;
          if (vn < 0) {
            if (-vn > 11.5) hardImpact = true;
            vel.x -= nx * vn * 1.45;
            vel.z -= nz * vn * 1.45;
            vel.multiplyScalar(0.55);
          }
          hit = true;
          hitLabel = c.label;
        }
      } else if (c.type === 'box') {
        if (pos.x + riderR < c.minX || pos.x - riderR > c.maxX || pos.z + riderR < c.minZ || pos.z - riderR > c.maxZ) continue;
        const nearestX = Math.max(c.minX, Math.min(c.maxX, pos.x));
        const nearestZ = Math.max(c.minZ, Math.min(c.maxZ, pos.z));
        let dx = pos.x - nearestX;
        let dz = pos.z - nearestZ;
        let dSq = dx * dx + dz * dz;
        if (dSq < riderR * riderR) {
          let nx = 0, nz = -1;
          if (dSq > 0.00001) {
            const d = Math.sqrt(dSq);
            nx = dx / d;
            nz = dz / d;
            pos.x = nearestX + nx * (riderR + 0.06);
            pos.z = nearestZ + nz * (riderR + 0.06);
          } else {
            // Inside box -> push out nearest edge
            const dl = Math.abs(pos.x - c.minX);
            const dr = Math.abs(c.maxX - pos.x);
            const df = Math.abs(pos.z - c.minZ);
            const db = Math.abs(c.maxZ - pos.z);
            const m = Math.min(dl, dr, df, db);
            if (m === dl) { pos.x = c.minX - riderR - 0.06; nx = -1; nz = 0; }
            else if (m === dr) { pos.x = c.maxX + riderR + 0.06; nx = 1; nz = 0; }
            else if (m === df) { pos.z = c.minZ - riderR - 0.06; nx = 0; nz = -1; }
            else { pos.z = c.maxZ + riderR + 0.06; nx = 0; nz = 1; }
          }
          const vn = vel.x * nx + vel.z * nz;
          if (vn < 0) {
            if (-vn > 12.5 && speed > 13.0) hardImpact = true;
            vel.x -= nx * vn * 1.3;
            vel.z -= nz * vn * 1.3;
            vel.multiplyScalar(0.5);
          }
          hit = true;
          hitLabel = c.label;
        }
      }
    }
    return { hit, hardImpact, label: hitLabel };
  }

  build(resort) {
    this.clear();
    this.resort = resort;
    this.jumps = resort.jumps.map((j) => {
      const dirAngle = j.dirAngle || 0;
      const fx = Math.sin(dirAngle);
      const fz = Math.cos(dirAngle);
      const lx = Math.cos(dirAngle);
      const lz = -Math.sin(dirAngle);
      const cx = j.cx;
      const cz = j.cz !== undefined ? j.cz : j.zStart;
      const totalLen = j.length + j.deckLength + j.landingLength;
      return {
        ...j,
        dirAngle,
        fx,
        fz,
        lx,
        lz,
        cx,
        cz,
        totalLen,
        boundR: totalLen + j.width + 12,
        zLip: j.zStart + j.length,
        zKnuckle: j.zStart + j.length + j.deckLength,
        zEnd: j.zStart + totalLen
      };
    });
    this.halfpipes = resort.halfpipes.map(p => ({ ...p }));
    this.slalomGates = (resort.slalom?.gates || []).map(g => ({ ...g }));

    this._setupAtmosphere(resort);
    this._buildTerrainMesh(resort);
    this._buildFeatureDetails(resort);
    this._buildRails(resort);
    this._buildSlalomCourse(resort);
    this._buildPisteMarkersAndRocks(resort);

    // 5 Realistic Working Lifts serving ALL 4 sides of the mountain back to the 360° Summit Peak!
    this._buildChairliftSystem(resort, 'chair', resort.lifts.chair, '#dc2626');
    this._buildChairliftSystem(resort, 'east', resort.lifts.east, '#f97316');
    this._buildButtonLift(resort, resort.lifts.button);
    this._buildGondolaLift(resort, 'gondola', resort.lifts.gondola, '#2563eb');
    if (resort.lifts.westgondola) {
      this._buildGondolaLift(resort, 'westgondola', resort.lifts.westgondola, resort.theme.bannerAccent);
    }

    this._buildPlayerLiftVisuals(resort);

    // 360° Summit Hub + 4 Base Villages + 3 Walkable Restaurants + Seamless 360° Alpine Panorama + Grounded Spruce Forest!
    this._buildArchesAndVillage(resort);
    this._buildRealisticMountainRange(resort);
    this._buildClouds(resort);
    this._buildTreesAndFences(resort);
    if (resort.theme.nightLights) this._buildStadiumLights(resort);
    if (resort.theme.aurora) this._buildAurora(resort);
    this._buildParticles(resort);
  }

  getMountainFace(x, z) {
    const r = Math.hypot(x, z);
    if (r < 58) return 'summit';
    if (Math.abs(z) >= Math.abs(x)) return z >= 0 ? 'north' : 'south';
    return x >= 0 ? 'east' : 'west';
  }

  getCurvedPisteOffset(piste, distAlong) {
    if (!piste || piste.curveBase === undefined) return 0;
    const R = this.resort ? (this.resort.mountainRadius || 760) : 760;
    // Fan smoothly outward from the upper summit ridge into the wide mid-mountain valley (just like real alpine pistes!)
    const fan = smoothstep(42, 200, distAlong);
    const base = piste.curveBase * (0.28 + 0.72 * fan);
    const env = smoothstep(65, 145, distAlong) * (1 - smoothstep(R - 115, R - 35, distAlong));
    return base + Math.sin(distAlong * piste.curveFreq + piste.curvePhase) * piste.curveAmp * env;
  }

  // Backward-compatible alias
  getCurvedPisteCenterX(piste, z) {
    return this.getCurvedPisteOffset(piste, Math.abs(z));
  }

  getPisteAt(x, z = 0) {
    if (!this.resort) return null;
    const r = Math.hypot(x, z);
    const findP = (id) => this.resort.pistes.find(p => p.id === id) || this.resort.pistes[0];
    if (r < 58) return findP('summit');

    const face = this.getMountainFace(x, z);
    if (face === 'north') {
      const pBlue = findP('north_blue');
      if (Math.abs(x - this.getCurvedPisteOffset(pBlue, z)) <= (pBlue.halfW || 26) + 6) return pBlue;
      return findP('north_park');
    }
    if (face === 'south') {
      const d = -z;
      if (Math.abs(x) <= 34) return findP('south_slalom');
      const pSBlue = findP('south_blue');
      if (Math.abs(x - this.getCurvedPisteOffset(pSBlue, d)) <= (pSBlue.halfW || 28) + 8) return pSBlue;
      const pSRed = findP('south_red');
      if (Math.abs(x - this.getCurvedPisteOffset(pSRed, d)) <= (pSRed.halfW || 26) + 8) return pSRed;
      return x >= 0 ? pSBlue : pSRed;
    }
    if (face === 'east') {
      const pERed = findP('east_red');
      if (Math.abs(z - this.getCurvedPisteOffset(pERed, x)) <= (pERed.halfW || 28) + 6) return pERed;
      return findP('east_bowl');
    }
    // West Face
    const pWRed = findP('west_red');
    if (Math.abs(z - this.getCurvedPisteOffset(pWRed, -x)) <= (pWRed.halfW || 26) + 6) return pWRed;
    return findP('west_pow');
  }

  getPisteAtX(x, z = 0) {
    return this.getPisteAt(x, z);
  }

  isOnGroomedPiste(x, z = 0) {
    if (!this.resort) return true;
    const R = this.resort.mountainRadius || 760;
    const r = Math.hypot(x, z);
    // 360° Summit Peak Plateau, Base Village Ring, and Scenic Mid-Mountain 360° Panorama Traverse!
    if (r < 64) return true;
    if (r > R - 68 && r < R + 54) return true;
    if (Math.abs(r - 385) < 16) return true;

    const findP = (id) => this.resort.pistes.find(p => p.id === id);

    // NORTH FACE (+Z): Snowpark, Superpipe, Rails + North Blue Cruiser
    if (z > 42 && Math.abs(x) < z + 55) {
      if (x >= -78 && x <= 122 && z < R - 20) return true;
      const nb = findP('north_blue');
      if (nb && Math.abs(x - this.getCurvedPisteOffset(nb, z)) <= (nb.halfW || 26)) return true;
    }
    // SOUTH FACE (-Z): FIS Giant Slalom + South Sunny Blue + South Carving Red
    if (z < -42 && Math.abs(x) < -z + 55) {
      const d = -z;
      if (Math.abs(x) <= 36 && d < R - 20) return true;
      const sb = findP('south_blue');
      if (sb && Math.abs(x - this.getCurvedPisteOffset(sb, d)) <= (sb.halfW || 28)) return true;
      const sr = findP('south_red');
      if (sr && Math.abs(x - this.getCurvedPisteOffset(sr, d)) <= (sr.halfW || 26)) return true;
    }
    // EAST FACE (+X): Winding East Glacier Panorama Red Piste
    if (x > 42 && Math.abs(z) < x + 55) {
      const er = findP('east_red');
      if (er && Math.abs(z - this.getCurvedPisteOffset(er, x)) <= (er.halfW || 28)) return true;
    }
    // WEST FACE (-X): Winding West Spruce Forest Red Piste
    if (x < -42 && Math.abs(z) < -x + 55) {
      const wr = findP('west_red');
      if (wr && Math.abs(z - this.getCurvedPisteOffset(wr, -x)) <= (wr.halfW || 26)) return true;
    }
    return false;
  }

  isOffPiste(x, z = 0) {
    return !this.isOnGroomedPiste(x, z);
  }

  // TRUE 360° 4-SIDE ALPINE MOUNTAIN PEAK TOPOGRAPHY!
  // Summit Peak at (0, 0, y=0) slopes downward in ALL 360° directions into North, South, East & West Valleys!
  baseSlopeY(x, z) {
    const r = this.resort;
    const grade = r.slopeGrade;
    const R_run = r.mountainRadius || 760;

    const dist = Math.hypot(x, z);
    const crownR = 46;
    const baseR = R_run - 36; // 724m

    let y = 0;
    if (dist <= crownR) {
      // Gentle crowned 360° Summit Peak plateau!
      y = -(dist * dist) / (crownR * 10.0);
    } else if (dist >= baseR) {
      // Level 360° Alpine Base Valley floor around the whole base of the mountain!
      const drop = (baseR - crownR - 14) * grade + (crownR * crownR) / (crownR * 10.0);
      const outerRise = Math.pow(Math.max(0, dist - (R_run + 48)) / 75, 1.8) * 18.0;
      y = -drop + outerRise;
    } else {
      const d = dist - crownR;
      const total = baseR - crownR;
      let eff = d < 28 ? (d * d) / 56 : d - 14;
      if (dist > baseR - 36) {
        const rem = baseR - dist;
        const maxEff = total - 14;
        const endDrop = 36 - rem;
        eff = (baseR - 36 - crownR - 14) + endDrop - (endDrop * endDrop) / 72;
        eff = Math.min(maxEff, eff);
      }
      const pitchWave = Math.sin((d / total) * Math.PI * 2) * 3.6;
      const crownDrop = (crownR * crownR) / (crownR * 10.0);
      y = -crownDrop - eff * grade + pitchWave;
    }

    // 4 Dramatic Alpine Ridge Spurs (NE, SE, SW, NW at ±45°, ±135°) separating the 4 Mountain Faces!
    const ang = Math.atan2(x, z);
    const ridgeSpur = Math.pow(Math.abs(Math.sin(2 * ang)), 2.2);
    const midMask = smoothstep(105, 205, dist) * (1 - smoothstep(R_run - 125, R_run - 45, dist));
    // Carve the scenic 360° Mid-Mountain Panorama Traverse smoothly around the ridge shoulders at r = 385!
    const travDip = 1 - 0.72 * Math.exp(-Math.pow((dist - 385) / 22, 2));
    const ridgeH = ridgeSpur * midMask * travDip * 36.0;

    // Natural alpine snow rollers & deep off-piste powder pillows (silky smooth on groomed pistes!)
    const groomed = this.isOnGroomedPiste(x, z);
    const offBlend = groomed ? 0.14 : 1.0;
    const groomedRoll = (Math.sin(x * 0.015) * Math.cos(z * 0.015) * 0.70 + Math.cos(dist * 0.011) * 0.75) * midMask;
    const powderPillows = (Math.sin(z * 0.036 + x * 0.042) * 1.45 + Math.cos(z * 0.024 - x * 0.038) * 1.15) * offBlend * midMask;

    // Keep ALL 3 Walkable Alpine Restaurant pads 100% flat & level!
    const flatSummit = 1 - smoothstep(10, 22, Math.hypot(x - 28, z + 24));
    const flatNorthBase = 1 - smoothstep(15, 28, Math.hypot(x - 0, z - (R_run + 28)));
    const flatSouthBase = 1 - smoothstep(15, 28, Math.hypot(x - 0, z + (R_run + 28)));
    const padFlatten = Math.max(flatSummit, flatNorthBase, flatSouthBase);

    return y + (ridgeH + groomedRoll + powderPillows) * (1 - padFlatten);
  }

  sampleSurface(x, z) {
    let y = this.baseSlopeY(x, z);
    let feature = this.isOffPiste(x, z) ? 'powder' : 'slope';
    let featureObj = null;
    let jumpProgress = 0;
    let pipeWallRatio = 0;

    // 1. North Face Olympic Halfpipe — EXACT C1-smooth quarter-circle cross-section meeting deck at 0.0m!
    for (let i = 0; i < this.halfpipes.length; i++) {
      const p = this.halfpipes[i];
      if (z >= p.zStart - 18 && z <= p.zEnd + 18) {
        const dx = x - p.cx;
        const adx = Math.abs(dx);
        const outerHalf = p.flatHalf + p.wallRadius;

        if (adx < outerHalf + 1.5) {
          const zEnv = smoothstep(p.zStart - 18, p.zStart + 14, z) * (1 - smoothstep(p.zEnd - 14, p.zEnd + 18, z));
          let offset = 0;
          if (adx <= p.flatHalf) {
            offset = -p.wallRadius;
            pipeWallRatio = 0;
          } else if (adx < outerHalf) {
            const t = (adx - p.flatHalf) / p.wallRadius;
            offset = -p.wallRadius * Math.sqrt(Math.max(0, 1 - t * t));
            pipeWallRatio = Math.sign(dx) * t;
          } else {
            offset = 0;
            pipeWallRatio = Math.sign(dx);
          }
          y += offset * zEnv;
          if (adx <= outerHalf + 0.35 && z >= p.zStart && z <= p.zEnd) {
            feature = 'halfpipe';
            featureObj = p;
          }
        }
      }
    }

    // 2. 360° Oriented Jumps, Kickers, Hips, Quarterpipes & Cliffs across ALL 4 Mountain Faces!
    for (let i = 0; i < this.jumps.length; i++) {
      const j = this.jumps[i];
      const rx = x - j.cx;
      const rz = z - j.cz;
      if (rx * rx + rz * rz > j.boundR * j.boundR) continue;

      const along = rx * j.fx + rz * j.fz;
      if (along < -4 || along > j.totalLen + 4) continue;

      const across = rx * j.lx + rz * j.lz;
      const adx = Math.abs(across);
      const halfW = j.width * 0.5;
      const skirt = 3.6;

      if (adx < halfW + skirt) {
        const latEnv = adx <= halfW ? 1.0 : 1.0 - smoothstep(halfW, halfW + skirt, adx);
        let h = 0;
        if (along < 0) h = 0;
        else if (along <= j.length) {
          const u = along / j.length;
          const exp = j.type === 'quarterpipe' ? 1.85 : (j.type === 'cliff' ? 1.25 : 1.55);
          h = j.height * Math.pow(u, exp);
          if (adx <= halfW + 0.4) { feature = 'jump_takeoff'; featureObj = j; jumpProgress = u; }
        } else if (along <= j.length + j.deckLength) {
          const u = (along - j.length) / Math.max(0.1, j.deckLength);
          h = (j.type === 'quarterpipe' || j.type === 'cliff') ? j.height * (1 - smoothstep(0, 1, u)) : j.height * (0.97 - u * 0.08);
          if (adx <= halfW + 0.4) { feature = 'jump_deck'; featureObj = j; jumpProgress = u; }
        } else if (along <= j.totalLen) {
          const u = (along - j.length - j.deckLength) / j.landingLength;
          const startH = (j.type === 'quarterpipe' || j.type === 'cliff') ? 0 : j.height * 0.89;
          h = startH * 0.5 * (1 + Math.cos(Math.PI * u));
          if (adx <= halfW + 1.0) { feature = 'jump_landing'; featureObj = j; jumpProgress = u; }
        }
        if (j.type === 'hip' && along > 0 && along <= j.length) h *= (1 + 0.12 * (across / halfW));
        y += h * latEnv;
      }
    }

    return { y, feature, featureObj, jumpProgress, pipeWallRatio };
  }

  sampleSurfaceWithNormal(x, z) {
    const eps = 0.35;
    const c = this.sampleSurface(x, z);
    const rx = this.sampleSurface(x + eps, z).y;
    const lx = this.sampleSurface(x - eps, z).y;
    const fz = this.sampleSurface(x, z + eps).y;
    const bz = this.sampleSurface(x, z - eps).y;

    const dydx = (rx - lx) / (2 * eps);
    const dydz = (fz - bz) / (2 * eps);
    const inv = 1 / Math.hypot(-dydx, 1, -dydz);
    return { ...c, nx: -dydx * inv, ny: inv, nz: -dydz * inv, dydx, dydz };
  }

  // Exact trajectory for ANY of the 5 working lifts across all 4 mountain faces!
  getLiftPoint(liftKey, t, sideSign = 1) {
    const def = this.resort.lifts[liftKey] || this.resort.lifts.chair;
    const lx = def.botX + (def.topX - def.botX) * t;
    const lz = def.botZ + (def.topZ - def.botZ) * t;
    const dx = def.topX - def.botX;
    const dz = def.topZ - def.botZ;
    const len = Math.max(1, Math.hypot(dx, dz));
    const px = -dz / len;
    const pz = dx / len;

    const isGondola = def.kind === 'gondola' || liftKey === 'gondola' || liftKey === 'westgondola';
    const isButton = def.kind === 'button' || liftKey === 'button';
    const lateralOffset = isGondola ? 3.2 : (isButton ? 1.5 : 2.4);
    const x = lx + px * lateralOffset * sideSign;
    const z = lz + pz * lateralOffset * sideSign;

    if (isButton) {
      const gy = this.sampleSurface(x, z).y;
      return { pos: new THREE.Vector3(x, gy, z), heading: Math.atan2(dx, dz) };
    }

    const gy = this.baseSlopeY(x, z);
    const maxClear = isGondola ? 18.5 : 9.4;
    const baseClear = isGondola ? 4.0 : 2.4;
    const clearance = baseClear + Math.sin(t * Math.PI) * maxClear;
    const sag = Math.abs(Math.sin(t * Math.PI * 10)) * 0.42;
    return { pos: new THREE.Vector3(x, gy + clearance - sag, z), heading: Math.atan2(dx, dz) };
  }

  getNearbyLiftZone(x, z) {
    if (!this.resort?.lifts) return null;
    for (const key of ['chair', 'button', 'gondola', 'westgondola', 'east']) {
      const def = this.resort.lifts[key];
      if (def && Math.hypot(x - def.botX, z - def.botZ) < 19) return key;
    }
    return null;
  }

  isNearCafe(x, z) {
    const st = this.getRestaurantState(x, z);
    return !!(st.inside || st.nearDoor || st.nearCounter);
  }

  getRestaurantState(x, z) {
    for (let i = 0; i < this.restaurants.length; i++) {
      const r = this.restaurants[i];
      const inX = Math.abs(x - r.cx) <= r.halfW - 0.55;
      const inZ = z >= r.cz - r.halfD + 0.25 && z <= r.cz + r.halfD - 0.55;
      if (inX && inZ) {
        const nearCounter = Math.hypot(x - r.counterX, z - r.counterZ) < 6.2;
        return { inside: true, nearDoor: false, nearCounter, restaurant: r };
      }
      const distDoor = Math.hypot(x - r.doorX, z - r.doorZ);
      if (distDoor < 11.5) {
        return { inside: false, nearDoor: true, nearCounter: false, restaurant: r };
      }
    }
    return { inside: false, nearDoor: false, nearCounter: false, restaurant: null };
  }

  _setupAtmosphere(resort) {
    const th = resort.theme;
    this.scene.fog = new THREE.FogExp2(th.fogColor, th.fogDensity);

    const sunDir = new THREE.Vector3(...th.sunPos).normalize();
    const skyGeo = new THREE.SphereGeometry(3400, 40, 26);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(th.skyTop) },
        horizonColor: { value: new THREE.Color(th.skyHorizon) },
        groundColor: { value: new THREE.Color(th.fogColor) },
        sunDir: { value: sunDir },
        sunColor: { value: new THREE.Color(th.sunColor) }
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 groundColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.50))
            : mix(horizonColor, groundColor, clamp(-h * 4.0, 0.0, 1.0));
          float sunDot = max(0.0, dot(vDir, sunDir));
          col += sunColor * pow(sunDot, 16.0) * 0.34;
          col += sunColor * pow(sunDot, 360.0) * 1.15;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.group.add(new THREE.Mesh(skyGeo, skyMat));

    // Three-point alpine lighting (Hemisphere Sky/Snow + Crisp Sun Key + Cool Glacial Bounce Fill!)
    const hemi = new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.nightLights ? 0.9 : 1.05);
    this.group.add(hemi);

    const sun = new THREE.DirectionalLight(th.sunColor, th.sunIntensity);
    sun.position.set(th.sunPos[0], th.sunPos[1], th.sunPos[2]);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 1100;
    const d = 175;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.group.add(sun);
    this.sunLight = sun;

    // Cool glacial blue secondary bounce light from opposite sky azimuth so snow contours pop in 3D!
    const fillLight = new THREE.DirectionalLight(0x9bd0ff, th.nightLights ? 0.25 : 0.42);
    fillLight.position.set(-th.sunPos[0] * 0.8, 120, -th.sunPos[2] * 0.6);
    this.group.add(fillLight);
  }

  _buildTerrainMesh(resort) {
    // Full 360° 4-Side Alpine Mountain Peak centered at Summit (0, 0), spanning [-920..+920] in BOTH X and Z!
    const size = 1840;
    const segs = 288;

    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const snowTypes = new Float32Array(pos.count);     // 0.0 = deep powder, 1.0 = groomed corduroy, 2.0 = steep granite ridge crag
    const groomDirs = new Float32Array(pos.count * 2); // unit radial downhill vector for corduroy alignment on all 4 faces!

    const pureSnow = new THREE.Color('#ffffff');
    const warmSunSnow = new THREE.Color('#fffef9');
    const coolAlpineShade = new THREE.Color('#c8e2fc');
    const powderTint = new THREE.Color(resort.theme.powderTint || '#eef7ff');
    const groomedSnow = new THREE.Color('#fdfeff');
    const rockCol = new THREE.Color(resort.theme.mountainColor || '#586675');
    const pipeWallCol = new THREE.Color(resort.theme.pipeIce).lerp(pureSnow, 0.78);
    const lipLineCol = new THREE.Color('#0284c7');
    const knuckleCol = new THREE.Color('#ef4444');
    const landingTint = new THREE.Color('#eef7ff');
    const liftPadCol = new THREE.Color('#d1fae5');
    const tmpCol = new THREE.Color();
    const sunDir = new THREE.Vector3(...resort.theme.sunPos).normalize();

    const samples = new Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const s = this.sampleSurface(wx, wz);
      pos.setY(i, s.y);
      samples[i] = s;
    }

    // Compute exact terrain vertex normals for snow-vs-rock slope blending & alpine sun relief!
    geo.computeVertexNormals();
    const normAttr = geo.attributes.normal;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const s = samples[i];
      const dist = Math.hypot(wx, wz);

      // Outward downhill grooming direction (runs straight down North, South, East & West valleys!)
      const invD = dist > 1 ? 1 / dist : 0;
      groomDirs[i * 2] = dist > 1 ? wx * invD : 0;
      groomDirs[i * 2 + 1] = dist > 1 ? wz * invD : 1;

      const ny = normAttr.getY(i);
      const nDotL = normAttr.getX(i) * sunDir.x + ny * sunDir.y + normAttr.getZ(i) * sunDir.z;
      const sunRelief = smoothstep(0.22, 0.88, nDotL);
      const driftNoise = valueNoise(wx * 0.032, wz * 0.032);

      // Steep diagonal ridge walls between the 4 faces show dramatic dark alpine granite ledges poking through snow!
      const isSteepRidgeRock = s.feature === 'powder' && dist > 110 && dist < 740 && ny < 0.86;
      const rockBlend = isSteepRidgeRock ? smoothstep(0.86, 0.72, ny) : 0;

      if (rockBlend > 0.02) {
        snowTypes[i] = 1.0 + rockBlend; // >1.0 signals exposed granite rock strata in shader
        tmpCol.copy(powderTint).lerp(rockCol, rockBlend * 0.88);
      } else if (s.feature === 'powder') {
        snowTypes[i] = 0.0;
        // Billowing luminous powdery alpine snow with cool glacier-blue wind hollows!
        tmpCol.copy(powderTint).lerp(warmSunSnow, 0.42 + driftNoise * 0.42);
        tmpCol.lerp(coolAlpineShade, (1 - sunRelief) * 0.22);
      } else {
        snowTypes[i] = 1.0;
        // Crisp groomed alpine snowcat pistes (clean bright ivory-white snowpack!)
        tmpCol.copy(groomedSnow).lerp(warmSunSnow, 0.45 + driftNoise * 0.24);
        tmpCol.lerp(coolAlpineShade, (1 - sunRelief) * 0.14);
      }

      if (s.feature === 'halfpipe') {
        const wallAbs = Math.abs(s.pipeWallRatio);
        tmpCol.lerp(pipeWallCol, 0.22 + wallAbs * 0.42);
        snowTypes[i] = 0.65;
      } else if (s.feature === 'jump_takeoff' && s.featureObj.type !== 'cliff') {
        if (s.jumpProgress > 0.86) tmpCol.copy(lipLineCol).lerp(pureSnow, 0.22);
      } else if (s.feature === 'jump_deck' && s.featureObj.type !== 'cliff') {
        if (s.jumpProgress > 0.84) tmpCol.copy(knuckleCol).lerp(pureSnow, 0.30);
      } else if (s.feature === 'jump_landing' && s.featureObj.type !== 'cliff') {
        tmpCol.copy(landingTint);
      } else if (this.getNearbyLiftZone(wx, wz)) {
        tmpCol.copy(liftPadCol);
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSnowType', new THREE.BufferAttribute(snowTypes, 1));
    geo.setAttribute('aGroomDir', new THREE.BufferAttribute(groomDirs, 2));

    // PHOTOREALISTIC MULTI-SCALE ALPINE SNOW SHADER:
    // World-space groomed corduroy + powder wind-drifts/sastrugi normal perturbation +
    // true LINEAR-HDR alpine glacier-blue subsurface scatter + velvety Fresnel + round ice-crystal sparkles!
    const snowMat = new THREE.MeshStandardMaterial({
      map: createSnowTexture(resort.theme.snowTint || '#fbfdff'),
      normalMap: createSnowNormalTexture(),
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: createSnowRoughnessTexture(),
      roughness: 0.72,
      metalness: 0.02,
      vertexColors: true
    });
    const isNight = !!resort.theme.nightLights;
    snowMat.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDir = { value: sunDir };
      shader.uniforms.uSparkleStrength = { value: isNight ? 0.32 : 0.95 };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute float aSnowType;
          attribute vec2 aGroomDir;
          varying vec3 vSnowWorldPos;
          varying vec3 vSnowWorldNormal;
          varying float vSnowType;
          varying vec2 vGroomDir;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vSnowWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vSnowWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
          vSnowType = aSnowType;
          vGroomDir = aGroomDir;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uSunDir;
          uniform float uSparkleStrength;
          varying vec3 vSnowWorldPos;
          varying vec3 vSnowWorldNormal;
          varying float vSnowType;
          varying vec2 vGroomDir;

          float snowHash2(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
          }
          float snowNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(snowHash2(i), snowHash2(i + vec2(1.0, 0.0)), u.x),
              mix(snowHash2(i + vec2(0.0, 1.0)), snowHash2(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          {
            float camDist = length(cameraPosition - vSnowWorldPos);
            float detailFade = 1.0 - smoothstep(18.0, 120.0, camDist);
            float nearFade = 1.0 - smoothstep(6.0, 44.0, camDist);

            // Smooth world-space snow wind-drifts & sastrugi ripples (ZERO texture tiling!)
            vec2 wp = vSnowWorldPos.xz;
            float nMacro = snowNoise(wp * 0.24) - snowNoise((wp + vec2(0.35, 0.0)) * 0.24);
            float nMacroZ = snowNoise(wp * 0.24) - snowNoise((wp + vec2(0.0, 0.35)) * 0.24);
            float nMicro = snowNoise(wp * 1.85) - snowNoise((wp + vec2(0.09, 0.0)) * 1.85);
            float nMicroZ = snowNoise(wp * 1.85) - snowNoise((wp + vec2(0.0, 0.09)) * 1.85);

            // Groomed piste snowcat corduroy ridges running parallel along each mountain face!
            float groomMask = clamp(vSnowType, 0.0, 1.0) * (1.0 - smoothstep(1.05, 1.35, vSnowType));
            vec2 gDir = normalize(vGroomDir + vec2(0.0001));
            vec2 gPerp = vec2(-gDir.y, gDir.x);
            float acrossCoord = dot(wp, gPerp);
            float cordSlope = cos(acrossCoord * 36.0) * 0.14 * groomMask * nearFade;

            // Powder wind-pillow bumps off-piste
            float powMask = (1.0 - groomMask) * (1.0 - smoothstep(1.05, 1.35, vSnowType));
            vec2 driftGrad = (vec2(nMacro, nMacroZ) * (0.48 + 0.55 * powMask) + vec2(nMicro, nMicroZ) * (0.30 + 0.22 * powMask)) * detailFade;
            vec3 worldPerturb = vec3(driftGrad.x + gPerp.x * cordSlope, 0.0, driftGrad.y + gPerp.y * cordSlope);
            vec3 viewPerturb = (viewMatrix * vec4(worldPerturb, 0.0)).xyz;
            normal = normalize(normal + viewPerturb);
          }`
        )
        .replace(
          '#include <tonemapping_fragment>',
          `{
            vec3 sViewDir = normalize(cameraPosition - vSnowWorldPos);
            float sDist = length(cameraPosition - vSnowWorldPos);
            vec3 sWN = normalize(vSnowWorldNormal);
            float sNdotL = max(0.0, dot(sWN, uSunDir));
            float isRock = smoothstep(1.05, 1.45, vSnowType);
            float snowOnly = 1.0 - isRock;

            // 1. Physical Alpine Glacier-Blue Subsurface Scatter in shadowed snow (computed in LINEAR HDR space!)
            float shadowScatter = pow(1.0 - sNdotL, 1.35);
            gl_FragColor.rgb += vec3(0.045, 0.095, 0.185) * shadowScatter * snowOnly * (1.0 - smoothstep(420.0, 1250.0, sDist));

            // 2. Warm direct sunlight snow radiance boost on sunlit crests
            gl_FragColor.rgb += vec3(0.065, 0.060, 0.048) * pow(sNdotL, 2.0) * snowOnly;

            // 3. Soft velvety forward-scattered grazing Fresnel rim on fresh snow hills
            float sFres = pow(1.0 - max(0.0, dot(sWN, sViewDir)), 3.4);
            gl_FragColor.rgb += vec3(0.09, 0.12, 0.16) * sFres * snowOnly * (0.35 + 0.65 * sNdotL);

            // 4. Crisp round sub-centimeter sunlit ice-crystal diamond sparkles (NOT blocky squares!)
            if (sDist < 46.0 && snowOnly > 0.25) {
              vec2 gCell = floor(vSnowWorldPos.xz * 13.0);
              vec2 gFrac = fract(vSnowWorldPos.xz * 13.0);
              vec2 center = vec2(0.2 + 0.6 * snowHash2(gCell + 3.1), 0.2 + 0.6 * snowHash2(gCell + 17.7));
              float rad = length(gFrac - center);
              float dotMask = smoothstep(0.22, 0.04, rad);
              vec3 facetN = normalize(vec3((snowHash2(gCell + 41.3) - 0.5) * 1.15, 1.0, (snowHash2(gCell + 73.9) - 0.5) * 1.15));
              vec3 halfV = normalize(uSunDir + sViewDir);
              float specGlint = pow(max(0.0, dot(facetN, halfV)), 72.0);
              float rarity = step(0.76, snowHash2(gCell + 11.4));
              float sparkle = dotMask * rarity * specGlint * (1.0 - sDist / 46.0) * snowOnly;
              gl_FragColor.rgb += vec3(1.45, 1.48, 1.55) * sparkle * uSparkleStrength * (0.30 + 0.70 * sNdotL);
            }
          }
          #include <tonemapping_fragment>`
        );
    };

    this.terrainSnowMat = snowMat;
    const mesh = new THREE.Mesh(geo, snowMat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _buildFeatureDetails(resort) {
    const sizeColors = { S: '#22c55e', M: '#3b82f6', L: '#ef4444', XL: '#f59e0b', QP: '#a855f7', PRO: '#e11d48' };
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    const rockTex = createRockTexture(2, 2);
    const rockMat = new THREE.MeshStandardMaterial({
      color: resort.theme.mountainColor,
      map: rockTex,
      bumpMap: rockTex,
      bumpScale: 0.42,
      roughness: 0.92,
      flatShading: true
    });
    const kickerSnowMat = this.terrainSnowMat || new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.02
    });

    const pureSnow = new THREE.Color('#fbfdff');
    const lipBlue = new THREE.Color('#0284c7').lerp(pureSnow, 0.20);
    const knuckleRed = new THREE.Color('#ef4444').lerp(pureSnow, 0.25);
    const landIce = new THREE.Color('#e8f4ff');
    const cTmp = new THREE.Color();

    this.jumps.forEach((j) => {
      // 1. High-resolution silky-smooth sculpted snow ramp cap for EVERY jump on ALL 4 sides of the mountain!
      if (j.type !== 'cliff') {
        const segAcross = 14;
        const segAlong = 26;
        const halfW = j.width * 0.5;
        const spanW = halfW + 3.4;
        const positions = [];
        const colors = [];
        const uvs = [];
        const sTypes = [];
        const gDirs = [];
        const indices = [];

        for (let ia = 0; ia <= segAlong; ia++) {
          const along = -1.5 + (ia / segAlong) * (j.totalLen + 3.0);
          for (let ix = 0; ix <= segAcross; ix++) {
            const uLat = (ix / segAcross) * 2 - 1;
            const across = uLat * spanW;
            const wx = j.cx + j.fx * along + j.lx * across;
            const wz = j.cz + j.fz * along + j.lz * across;
            const s = this.sampleSurface(wx, wz);
            // Sit +0.08m above coarse terrain across ramp core, feather cleanly below at outer edges!
            const edgeFade = (1 - smoothstep(halfW, spanW, Math.abs(across))) *
              smoothstep(-1.5, 1.5, along) * (1 - smoothstep(j.totalLen - 1.5, j.totalLen + 1.5, along));
            positions.push(wx, s.y + edgeFade * 0.14 - 0.05, wz);
            uvs.push((wx + 920) / 1840, (wz + 920) / 1840);
            sTypes.push(j.size === 'POW' ? 0.0 : 1.0);
            gDirs.push(j.fx, j.fz);

            cTmp.copy(pureSnow);
            if (Math.abs(across) <= halfW + 0.3) {
              if (along > j.length - 1.4 && along <= j.length + 0.6) cTmp.copy(lipBlue);
              else if (along > j.length + j.deckLength - 1.8 && along <= j.length + j.deckLength + 0.8) cTmp.copy(knuckleRed);
              else if (along > j.length + j.deckLength) {
                cTmp.copy(landIce);
                if (Math.abs(Math.abs(across) - halfW * 0.92) < 0.85) cTmp.copy(lipBlue);
              }
            }
            colors.push(cTmp.r, cTmp.g, cTmp.b);
          }
        }
        const stride = segAcross + 1;
        for (let ia = 0; ia < segAlong; ia++) {
          for (let ix = 0; ix < segAcross; ix++) {
            const a = ia * stride + ix;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            indices.push(a, c, b, b, c, d);
          }
        }
        const jGeo = new THREE.BufferGeometry();
        jGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        jGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        jGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        jGeo.setAttribute('aSnowType', new THREE.Float32BufferAttribute(sTypes, 1));
        jGeo.setAttribute('aGroomDir', new THREE.Float32BufferAttribute(gDirs, 2));
        jGeo.setIndex(indices);
        jGeo.computeVertexNormals();
        const jMesh = new THREE.Mesh(jGeo, kickerSnowMat);
        jMesh.receiveShadow = true;
        jMesh.castShadow = true;
        this.group.add(jMesh);
      }

      if (j.type === 'cliff') {
        const rockX = j.cx + j.fx * (j.length + 2.2);
        const rockZ = j.cz + j.fz * (j.length + 2.2);
        const cy = this.sampleSurface(rockX, rockZ).y;
        const cliffRock = new THREE.Mesh(new THREE.DodecahedronGeometry(j.width * 0.42, 1), rockMat);
        cliffRock.scale.set(1.25, 0.62, 0.75);
        cliffRock.rotation.y = j.dirAngle;
        cliffRock.position.set(rockX, cy - j.height * 0.45, rockZ);
        cliffRock.castShadow = true;
        this.group.add(cliffRock);
        return;
      }
      if (j.size === 'POW') return;

      const col = sizeColors[j.size] || '#38bdf8';
      const flagMat = new THREE.MeshStandardMaterial({
        map: createSignTexture(j.size, j.name.split(' ')[0].toUpperCase(), '#0f172a', col),
        roughness: 0.4
      });

      [-1, 1].forEach((side) => {
        const sx = j.cx + j.fx * 1.0 + j.lx * side * (j.width * 0.5 + 1.1);
        const sz = j.cz + j.fz * 1.0 + j.lz * side * (j.width * 0.5 + 1.1);
        const sy = this.sampleSurface(sx, sz).y;
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(sx, sy + 1.5, sz);
        const banner = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 0.08), flagMat);
        banner.position.set(sx, sy + 2.7, sz);
        banner.rotation.y = j.dirAngle;
        this.group.add(pole, banner);

        const lipX = j.cx + j.fx * j.length + j.lx * side * (j.width * 0.5 + 0.55);
        const lipZ = j.cz + j.fz * j.length + j.lz * side * (j.width * 0.5 + 0.55);
        const lipY = this.sampleSurface(lipX, lipZ).y;
        const stake = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.07, 1.8, 6),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25 })
        );
        stake.position.set(lipX, lipY + 0.85, lipZ);
        this.group.add(stake);
      });
    });

    this.halfpipes.forEach((p) => {
      const outerHalf = p.flatHalf + p.wallRadius;
      // 1. Dedicated high-resolution silky-smooth sculpted Halfpipe snow liner matching exact quarter-circle wall geometry!
      const crossPts = 44;
      const lenSegs = 110;
      const pipePos = [];
      const pipeCol = [];
      const pipeIdx = [];
      const baseSnowC = new THREE.Color('#fbfdff');
      const wallIceC = new THREE.Color(resort.theme.pipeIce).lerp(baseSnowC, 0.76);
      const stripeC = new THREE.Color(p.stripeColor).lerp(baseSnowC, 0.25);
      const cTmp = new THREE.Color();

      for (let iz = 0; iz <= lenSegs; iz++) {
        const uz = iz / lenSegs;
        const z = p.zStart + uz * (p.zEnd - p.zStart);
        const zEnv = smoothstep(p.zStart - 18, p.zStart + 14, z) * (1 - smoothstep(p.zEnd - 14, p.zEnd + 18, z));
        for (let ix = 0; ix <= crossPts; ix++) {
          const ux = (ix / crossPts) * 2 - 1; // -1..+1 across [-outerHalf-1.2 .. +outerHalf+1.2]
          const dx = ux * (outerHalf + 1.2);
          const adx = Math.abs(dx);
          const wx = p.cx + dx;
          let off = 0;
          let wallAbs = 0;
          if (adx <= p.flatHalf) {
            off = -p.wallRadius;
            wallAbs = 0;
          } else if (adx < outerHalf) {
            const t = (adx - p.flatHalf) / p.wallRadius;
            off = -p.wallRadius * Math.sqrt(Math.max(0, 1 - t * t));
            wallAbs = t;
          } else {
            off = 0;
            wallAbs = 1;
          }
          // Sit cleanly +0.07m over coarse terrain grid inside pipe and feather to -0.02m on outer deck so ZERO gaps or Z-fighting!
          const deckFade = adx > outerHalf ? 1 - smoothstep(outerHalf, outerHalf + 1.2, adx) : 1.0;
          const wy = this.baseSlopeY(wx, z) + off * zEnv + (0.09 * deckFade - 0.02);
          pipePos.push(wx, wy, z);

          cTmp.copy(baseSnowC).lerp(wallIceC, wallAbs * 0.55);
          if (adx < outerHalf && (Math.abs(wallAbs - 0.36) < 0.045 || Math.abs(wallAbs - 0.82) < 0.045)) {
            cTmp.copy(stripeC);
          }
          pipeCol.push(cTmp.r, cTmp.g, cTmp.b);
        }
      }

      const stride = crossPts + 1;
      for (let iz = 0; iz < lenSegs; iz++) {
        for (let ix = 0; ix < crossPts; ix++) {
          const a = iz * stride + ix;
          const b = a + 1;
          const c = a + stride;
          const d = c + 1;
          pipeIdx.push(a, c, b, b, c, d);
        }
      }
      const pipeGeo = new THREE.BufferGeometry();
      pipeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pipePos, 3));
      pipeGeo.setAttribute('color', new THREE.Float32BufferAttribute(pipeCol, 3));
      pipeGeo.setIndex(pipeIdx);
      pipeGeo.computeVertexNormals();
      const pipeMesh = new THREE.Mesh(
        pipeGeo,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.03 })
      );
      pipeMesh.receiveShadow = true;
      this.group.add(pipeMesh);

      // 2. Exact FLUSH Red/Colored Coping Line embedded directly on the top snow lip edge (ZERO floating above wall!)
      const copingMat = new THREE.MeshStandardMaterial({
        color: p.copingColor, roughness: 0.28, metalness: 0.35,
        emissive: p.copingColor, emissiveIntensity: resort.theme.nightLights ? 0.32 : 0.08
      });
      [-1, 1].forEach((side) => {
        const pts = [];
        for (let z = p.zStart + 4; z <= p.zEnd - 4; z += 8) {
          const x = p.cx + side * outerHalf;
          // Exact lip surface height of the high-res halfpipe deck (+0.07m liner height, embedded flush so pipe rests ON the wall edge!)
          const lipY = this.baseSlopeY(x, z) + 0.02;
          pts.push(new THREE.Vector3(x, lipY, z));
        }
        this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, 0.16, 8, false), copingMat));
      });
      this._addGantryArch(p.cx, p.zStart - 4, outerHalf * 2 + 2, 'SUPERPIPE', p.name.toUpperCase(), resort.theme.bannerBg, p.copingColor, false);
    });
  }

  _buildSlalomCourse(resort) {
    const sl = resort.slalom;
    if (!sl) return;
    const fz = sl.fz !== undefined ? sl.fz : -1;
    const rotY = sl.dirAngle || Math.PI;
    const slPiste = resort.pistes.find(p => p.id === 'south_slalom') || resort.pistes[3];

    const startHutZ = sl.zStart - fz * 18;
    const sy = this.sampleSurface(sl.cx, startHutZ).y;
    const startHut = new THREE.Group();
    startHut.position.set(sl.cx, sy, startHutZ);
    startHut.rotation.y = rotY;
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
    const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 5.0), wood);
    walls.position.y = 2.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), red);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 5.3;
    startHut.add(walls, roof);
    this.group.add(startHut);
    this.addBoxCollider(sl.cx, startHutZ, 3.6, 2.5, 'Slalom Start Hut');

    this._addGantryArch(sl.cx, sl.zStart - fz * 6, 16, 'SOUTH SLALOM START', (slPiste?.name || 'FIS GIANT SLALOM').toUpperCase(), '#7f1d1d', '#facc15', false, rotY);

    const poleGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.7, 6);
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });

    this.slalomGates.forEach((g) => {
      const mat = g.color === '#ef4444' ? redMat : blueMat;
      const flagMat = new THREE.MeshStandardMaterial({
        map: createSlalomFlagTexture(g.color, g.index), side: THREE.DoubleSide, roughness: 0.5
      });

      const innerX = g.x - (g.x > sl.cx ? g.width * 0.48 : -g.width * 0.48);
      const outerX = g.x + (g.x > sl.cx ? g.width * 0.48 : -g.width * 0.48);

      [innerX, outerX].forEach((px, idx) => {
        const py = this.sampleSurface(px, g.z).y;
        const p1 = new THREE.Mesh(poleGeo, mat);
        p1.position.set(px, py + 1.35, g.z);
        this.group.add(p1);
        if (idx === 0) {
          const p2 = new THREE.Mesh(poleGeo, mat);
          p2.position.set(px + (g.x > sl.cx ? -0.95 : 0.95), py + 1.35, g.z);
          const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.72), flagMat);
          banner.position.set(px + (g.x > sl.cx ? -0.475 : 0.475), py + 2.15, g.z);
          this.group.add(p2, banner);
        }
      });
    });

    const lastGate = this.slalomGates[this.slalomGates.length - 1];
    if (lastGate) {
      this._addGantryArch(sl.cx, lastGate.z + fz * 32, 20, 'FINISH TIMING', 'SOUTH FACE FIS GIANT SLALOM', '#09090b', '#22c55e', false, rotY);
    }
  }

  _buildPisteMarkersAndRocks(resort) {
    const poleGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.8, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const discGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.06, 16);
    discGeo.rotateX(Math.PI / 2);

    const blueDisc = new THREE.MeshStandardMaterial({ map: createPisteMarkerTexture('1', '#2563eb') });
    const southBlueDisc = new THREE.MeshStandardMaterial({ map: createPisteMarkerTexture('S1', '#2563eb') });
    const southRedDisc = new THREE.MeshStandardMaterial({ map: createPisteMarkerTexture('S2', '#dc2626') });
    const eastRedDisc = new THREE.MeshStandardMaterial({ map: createPisteMarkerTexture('E1', '#dc2626') });
    const westRedDisc = new THREE.MeshStandardMaterial({ map: createPisteMarkerTexture('W1', '#dc2626') });
    const offDisc = new THREE.MeshStandardMaterial({ map: createPisteMarkerTexture('!', '#facc15', '#0f172a') });
    const yellowPole = new THREE.MeshStandardMaterial({ color: 0xfacc15 });

    const findP = (id) => resort.pistes.find(p => p.id === id);
    const pNBlue = findP('north_blue');
    const pSBlue = findP('south_blue');
    const pSRed = findP('south_red');
    const pERed = findP('east_red');
    const pWRed = findP('west_red');

    const placeMarker = (px, pz, pMat, dMat, rotY = 0) => {
      const py = this.sampleSurface(px, pz).y;
      const p = new THREE.Mesh(poleGeo, pMat); p.position.set(px, py + 1.4, pz);
      const d = new THREE.Mesh(discGeo, dMat); d.position.set(px, py + 2.55, pz); d.rotation.y = rotY;
      this.group.add(p, d);
    };

    for (let dist = 85; dist < 685; dist += 64) {
      // North Blue Piste markers (+Z)
      if (pNBlue) {
        const cx = this.getCurvedPisteOffset(pNBlue, dist);
        [-pNBlue.halfW, pNBlue.halfW].forEach(ox => placeMarker(cx + ox, dist, poleMat, blueDisc, 0));
      }
      // South Sunny Blue & South Red Piste markers (-Z)
      if (pSBlue) {
        const cx = this.getCurvedPisteOffset(pSBlue, dist);
        [-pSBlue.halfW, pSBlue.halfW].forEach(ox => placeMarker(cx + ox, -dist, poleMat, southBlueDisc, Math.PI));
      }
      if (pSRed) {
        const cx = this.getCurvedPisteOffset(pSRed, dist);
        [-pSRed.halfW, pSRed.halfW].forEach(ox => placeMarker(cx + ox, -dist, poleMat, southRedDisc, Math.PI));
      }
      // East Glacier Red Piste markers (+X)
      if (pERed) {
        const cz = this.getCurvedPisteOffset(pERed, dist);
        [-pERed.halfW, pERed.halfW].forEach(oz => placeMarker(dist, cz + oz, poleMat, eastRedDisc, Math.PI * 0.5));
      }
      // West Spruce Red Piste markers (-X) + West Powder Bowl entrance posts!
      if (pWRed) {
        const cz = this.getCurvedPisteOffset(pWRed, dist);
        [-pWRed.halfW, pWRed.halfW].forEach(oz => placeMarker(-dist, cz + oz, poleMat, westRedDisc, -Math.PI * 0.5));
      }
      placeMarker(-dist, -12, yellowPole, offDisc, -Math.PI * 0.5);
      placeMarker(dist, 12, yellowPole, offDisc, Math.PI * 0.5);
    }

    // REAL SOLID SNOW-CAPPED ALPINE GRANITE BOULDERS across West Powder Bowl, East Steep Chutes & Diagonal Ridges!
    const rockTex = createRockTexture(2, 2);
    const rockMat = new THREE.MeshStandardMaterial({
      color: resort.theme.mountainColor,
      map: rockTex,
      bumpMap: rockTex,
      bumpScale: 0.35,
      roughness: 0.92,
      flatShading: true
    });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf8fcff, roughness: 0.78 });
    for (let i = 0; i < 64; i++) {
      let rx, rz;
      if (i < 24) {
        // West Off-Piste Powder Bowl
        rx = -110 - ((i * 29) % 540);
        rz = -16 - ((i * 41) % 120);
      } else if (i < 44) {
        // East Glacier Steep Chute
        rx = 110 + ((i * 31) % 540);
        rz = 18 + ((i * 37) % 120);
      } else {
        // Diagonal Alpine Ridges separating the 4 faces
        const quad = i % 4;
        const ang = (quad * Math.PI * 0.5) + Math.PI * 0.25 + (((i * 17) % 20) - 10) * 0.015;
        const rr = 140 + ((i * 53) % 520);
        rx = Math.sin(ang) * rr;
        rz = Math.cos(ang) * rr;
      }
      if (this.isOnGroomedPiste(rx, rz)) continue;
      const ry = this.sampleSurface(rx, rz).y;
      const rSize = 1.3 + (i % 4) * 0.8;
      const boulder = new THREE.Group();
      boulder.position.set(rx, ry + rSize * 0.16, rz);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rSize, 1), rockMat);
      rock.scale.set(1.22, 0.72, 1.0);
      rock.rotation.set(i * 0.5, i * 1.1, 0);
      rock.castShadow = true;
      rock.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(rSize * 0.82, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.48), snowCapMat);
      cap.scale.set(1.12, 0.42, 0.92);
      cap.position.y = rSize * 0.42;
      cap.receiveShadow = true;
      boulder.add(rock, cap);
      this.group.add(boulder);
      this.addCylCollider(rx, rz, rSize * 0.98, 'Boulder');
    }
  }

  _buildRails(resort) {
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
    resort.rails.forEach((rDef) => {
      const pts = [];
      const steps = Math.max(16, Math.ceil(rDef.length / 2.2));
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const z = rDef.zStart + u * rDef.length;
        let x = rDef.cx;
        let extraY = rDef.height;

        if (rDef.style === 'rainbow') extraY += Math.sin(u * Math.PI) * (rDef.archHeight || 2.4);
        else if (rDef.style === 'kink') {
          if (u < 0.25) extraY += 0.45 * (1 - u / 0.25) * 0.2 + 0.6;
          else if (u < 0.52) extraY += 0.6 - ((u - 0.25) / 0.27) * 0.5;
          else if (u < 0.74) extraY += 0.1 + ((u - 0.52) / 0.22) * 0.25;
          else extraY += 0.35 - ((u - 0.74) / 0.26) * 0.35;
        } else if (rDef.style === 'cannon') extraY += Math.pow(u, 1.35) * (rDef.launchLift || 3.2);
        else if (rDef.style === 'unrailistic_s') { x += Math.sin(u * Math.PI * 2) * 3.0; extraY += 0.35 + Math.sin(u * Math.PI * 3) * 0.45; }
        else if (rDef.style === 'unrailistic_mega') { x += Math.sin(u * Math.PI * 3) * 2.4; extraY += 0.25 + Math.sin(u * Math.PI * 4) * 0.35; }

        pts.push(new THREE.Vector3(x, this.sampleSurface(x, z).y + extraY, z));
      }

      const segLengths = [0];
      let totalLength = 0;
      for (let i = 1; i < pts.length; i++) {
        totalLength += pts[i].distanceTo(pts[i - 1]);
        segLengths.push(totalLength);
      }

      this.rails.push({ ...rDef, points: pts, segLengths, totalLength, minZ: rDef.zStart - 2, maxZ: rDef.zStart + rDef.length + 2 });

      const curve = new THREE.CatmullRomCurve3(pts);
      const railMat = new THREE.MeshStandardMaterial({
        color: rDef.color, roughness: 0.24, metalness: rDef.style === 'box' ? 0.18 : 0.78,
        emissive: rDef.color, emissiveIntensity: resort.theme.nightLights ? 0.22 : 0.06
      });

      if (rDef.style === 'box') {
        const topGeo = new THREE.BoxGeometry(rDef.width, 0.16, rDef.length, 1, 1, steps);
        const pos = topGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const u = (pos.getZ(i) + rDef.length * 0.5) / rDef.length;
          const p = curve.getPoint(Math.max(0, Math.min(1, u)));
          pos.setX(i, pos.getX(i) + p.x);
          pos.setY(i, pos.getY(i) + p.y - 0.08);
          pos.setZ(i, p.z);
        }
        topGeo.computeVertexNormals();
        const boxMesh = new THREE.Mesh(topGeo, railMat);
        boxMesh.castShadow = true; boxMesh.receiveShadow = true;
        this.group.add(boxMesh);
      } else {
        const radius = Math.max(0.11, rDef.width * 0.36);
        const railMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, steps * 2, radius, 10, false), railMat);
        railMesh.castShadow = true;
        this.group.add(railMesh);
      }

      const legCount = Math.max(3, Math.floor(rDef.length / 6));
      for (let k = 0; k <= legCount; k++) {
        const p = curve.getPoint(k / legCount);
        const groundY = this.sampleSurface(p.x, p.z).y;
        const legH = Math.max(0.3, p.y - groundY + 0.35);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, legH, 6), legMat);
        leg.position.set(p.x, groundY + legH * 0.5 - 0.2, p.z);
        this.group.add(leg);
      }

      const p0 = pts[0];
      const entryGround = this.sampleSurface(p0.x, p0.z - 2.5).y;
      const rampH = Math.max(0.4, p0.y - entryGround);
      const entryWedge = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(1.8, rDef.width + 1.0), rampH, 3.8),
        new THREE.MeshStandardMaterial({ color: 0xeff6ff, roughness: 0.85 })
      );
      entryWedge.position.set(p0.x, entryGround + rampH * 0.35, p0.z - 2.0);
      entryWedge.rotation.x = -Math.atan2(rampH * 0.7, 3.8);
      this.group.add(entryWedge);

      if (rDef.arch) {
        const midPt = curve.getPoint(0.45);
        this._addGantryArch(midPt.x, midPt.z, 11, 'PRO RAIL LINE', rDef.name.toUpperCase(), '#0c1b47', '#e11d48', true);
      }
    });
  }

  // REALISTIC DETACHABLE QUAD CHAIRLIFT BUILDER (used for Main Summit Chair AND East Slalom Chair!)
  _buildChairliftSystem(resort, key, def, accentHex) {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.72 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.85 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.32, metalness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.45 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.82 });
    const barMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.55 });

    const dx = def.topX - def.botX;
    const dz = def.topZ - def.botZ;
    const heading = Math.atan2(dx, dz);
    const towerCount = 12;
    const upPts = [], downPts = [];

    for (let i = 0; i <= towerCount; i++) {
      const t = i / towerCount;
      const up = this.getLiftPoint(key, t, 1);
      const dn = this.getLiftPoint(key, t, -1);
      upPts.push(new THREE.Vector3(up.pos.x, up.pos.y + 2.4, up.pos.z));
      downPts.push(new THREE.Vector3(dn.pos.x, dn.pos.y + 2.4, dn.pos.z));

      if (i > 0 && i < towerCount) {
        const cx = (up.pos.x + dn.pos.x) * 0.5;
        const cz = (up.pos.z + dn.pos.z) * 0.5;
        const gy = this.baseSlopeY(cx, cz);
        const topY = (up.pos.y + dn.pos.y) * 0.5 + 2.5 - gy;

        const tower = new THREE.Group();
        tower.position.set(cx, gy, cz);
        tower.rotation.y = heading;

        // Concrete footing block
        const footing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.4, 1.7), concreteMat);
        footing.position.y = 0.6;
        // Tapered steel pylon + maintenance ladder + cross-arm truss + multi-wheel sheave trains!
        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, topY + 0.8, 10), towerMat);
        pylon.position.y = (topY + 0.8) * 0.5;
        pylon.castShadow = true;
        const crossArm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 0.48), towerMat);
        crossArm.position.y = topY + 0.5;
        const catwalk = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.12, 1.0), darkMat);
        catwalk.position.y = topY - 0.1;

        [-2.4, 2.4].forEach((ox) => {
          const sheaveBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 2.8), accentMat);
          sheaveBeam.position.set(ox, topY + 0.18, 0);
          tower.add(sheaveBeam);
          // Visible individual rubber-lined pulley wheels!
          for (let w = -1.0; w <= 1.0; w += 0.66) {
            const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10), darkMat);
            wh.rotation.z = Math.PI / 2;
            wh.position.set(ox, topY - 0.05, w);
            tower.add(wh);
          }
        });

        tower.add(footing, pylon, crossArm, catwalk);
        this.group.add(tower);
        this.addCylCollider(cx, cz, 1.0, 'Lift Tower');
      }
    }

    [upPts, downPts].forEach((pts) => {
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.078, 6, false), cableMat));
    });

    // Bottom & Top Lift Terminal Stations (with SOLID colliders!)
    [
      { x: def.botX, z: def.botZ, label: `${key === 'east' ? 'RACE LIFT' : 'CHAIRLIFT'} [L]`, isBot: true },
      { x: def.topX, z: def.topZ, label: 'SUMMIT EXIT', isBot: false }
    ].forEach((s) => {
      const gy = this.baseSlopeY(s.x, s.z);
      const st = new THREE.Group();
      st.position.set(s.x, gy, s.z);
      st.rotation.y = heading;

      // Modern curved Doppelmayr fiberglass station canopy!
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.5, 11.5), darkMat);
      canopy.position.y = 5.4;
      canopy.castShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.42, 11.7), accentMat);
      trim.position.y = 4.55;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.92, 5.2, 12), towerMat);
      pillar.position.y = 2.6;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.1, 4.4), woodMat);
      cabin.position.set(-5.1, 1.55, 0);

      const wheel = new THREE.Group();
      wheel.position.set(0, 4.2, s.isBot ? -1.8 : 1.8);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.16, 10, 28), accentMat);
      rim.rotation.x = Math.PI / 2;
      wheel.add(rim);
      for (let k = 0; k < 6; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.12, 0.12), darkMat);
        sp.rotation.y = (k / 6) * Math.PI;
        wheel.add(sp);
      }
      this.bullwheels.push(wheel);

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(8.2, 1.6, 0.2),
        new THREE.MeshStandardMaterial({
          map: createSignTexture(s.label, def.name.toUpperCase(), '#0f172a', s.isBot ? '#22c55e' : '#38bdf8')
        })
      );
      sign.position.set(0, 6.9, s.isBot ? 5.6 : -5.6);

      st.add(canopy, trim, pillar, cabin, wheel, sign);
      this.group.add(st);
      this.addCylCollider(s.x, s.z, 1.6, 'Lift Station');
      this.addBoxCollider(s.x - 5.0, s.z, 1.9, 2.3, 'Lift Operator Cabin');
    });

    // Circulating Realistic Quad Chairs!
    const chairCount = 20;
    for (let i = 0; i < chairCount; i++) {
      const built = createRealisticChairliftUnit(towerMat, darkMat, accentMat, barMat, i % 2 === 0, i);
      this.group.add(built.chair);
      this.liftUnits[key].push({ mesh: built.chair, paxGroup: built.paxGroup, phase: i / chairCount });
    }
  }

  // REALISTIC MID-MOUNTAIN POMA BUTTON / PLATTER LIFT!
  _buildButtonLift(resort, def) {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.7 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.8 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.35 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });

    const dx = def.topX - def.botX;
    const dz = def.topZ - def.botZ;
    const heading = Math.atan2(dx, dz);
    const towerCount = 12;
    const upPts = [], downPts = [];

    for (let i = 0; i <= towerCount; i++) {
      const t = i / towerCount;
      const up = this.getLiftPoint('button', t, 1);
      const dn = this.getLiftPoint('button', t, -1);
      upPts.push(new THREE.Vector3(up.pos.x, up.pos.y + 5.2, up.pos.z));
      downPts.push(new THREE.Vector3(dn.pos.x, dn.pos.y + 5.2, dn.pos.z));

      if (i > 0 && i < towerCount) {
        const cx = (up.pos.x + dn.pos.x) * 0.5;
        const cz = (up.pos.z + dn.pos.z) * 0.5;
        const gy = this.sampleSurface(cx, cz).y;

        const tw = new THREE.Group();
        tw.position.set(cx, gy, cz);
        tw.rotation.y = heading;

        // Realistic angled steel Poma lift pylon with cross-bar & sheave pulleys!
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, 5.8, 8), towerMat);
        mast.position.y = 2.9;
        mast.castShadow = true;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 0.28), yellowMat);
        arm.position.y = 5.3;
        [-1.5, 1.5].forEach((ox) => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.10, 10), rubberMat);
          wh.rotation.z = Math.PI / 2;
          wh.position.set(ox, 5.15, 0);
          tw.add(wh);
        });
        tw.add(mast, arm);
        this.group.add(tw);
        this.addCylCollider(cx, cz, 0.7, 'Button Lift Tower');
      }
    }

    [upPts, downPts].forEach((pts) => {
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 54, 0.052, 6, false), cableMat));
    });

    [
      { x: def.botX, z: def.botZ, label: 'PARK BUTTON LIFT [L]' },
      { x: def.topX, z: def.topZ, label: 'PARK TOP EXIT' }
    ].forEach((s) => {
      const gy = this.sampleSurface(s.x, s.z).y;
      const st = new THREE.Group();
      st.position.set(s.x, gy, s.z);
      st.rotation.y = heading;
      const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 5.6, 10), blueMat);
      frame.position.y = 2.8;
      const wheel = new THREE.Group();
      wheel.position.set(0, 5.3, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 22), yellowMat);
      rim.rotation.x = Math.PI / 2;
      wheel.add(rim);
      this.bullwheels.push(wheel);
      st.add(frame, wheel);
      this.group.add(st);
      this.addCylCollider(s.x, s.z, 1.0, 'Button Lift Station');
    });

    this._addGantryArch(def.botX + 1.2, def.botZ - 5, 9.0, 'BUTTON LIFT [L]', 'FAST MID-MOUNTAIN PARK LAP', '#1e3a8a', '#facc15', false);

    // Realistic Poma spring-drum recoil boxes + telescoping tow bar + circular rubber platter!
    for (let i = 0; i < 20; i++) {
      const pGroup = new THREE.Group();
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10), blueMat);
      drum.rotation.z = Math.PI / 2;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.3, 6), towerMat);
      rod.position.y = -2.15;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 14), yellowMat);
      disc.position.y = -4.3;
      const discPad = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 14), rubberMat);
      discPad.position.y = -4.28;
      pGroup.add(drum, rod, disc, discPad);
      this.group.add(pGroup);
      this.liftUnits.button.push({ mesh: pGroup, phase: i / 20 });
    }
  }

  // REALISTIC AERODYNAMIC ALPINE GONDOLA (Used for BOTH South Summit Gondola & West Freeride Gondola!)
  _buildGondolaLift(resort, key, def, accentHex = null) {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: accentHex || resort.theme.bannerAccent, roughness: 0.22, metalness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.06, metalness: 0.88, transparent: true, opacity: 0.72 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

    const dx = def.topX - def.botX;
    const dz = def.topZ - def.botZ;
    const heading = Math.atan2(dx, dz);
    const towerCount = 10;
    const upPts = [], downPts = [];

    for (let i = 0; i <= towerCount; i++) {
      const t = i / towerCount;
      const up = this.getLiftPoint(key, t, 1);
      const dn = this.getLiftPoint(key, t, -1);
      upPts.push(new THREE.Vector3(up.pos.x, up.pos.y + 4.0, up.pos.z));
      downPts.push(new THREE.Vector3(dn.pos.x, dn.pos.y + 4.0, dn.pos.z));

      if (i > 0 && i < towerCount) {
        const cx = (up.pos.x + dn.pos.x) * 0.5;
        const cz = (up.pos.z + dn.pos.z) * 0.5;
        const gy = this.baseSlopeY(cx, cz);
        const h = (up.pos.y + dn.pos.y) * 0.5 + 4.1 - gy;

        const tw = new THREE.Group();
        tw.position.set(cx, gy, cz);
        tw.rotation.y = heading;

        const footing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 2.4), concreteMat);
        footing.position.y = 0.8;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.82, h + 1.2, 10), towerMat);
        mast.position.y = (h + 1.2) * 0.5;
        mast.castShadow = true;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.55, 0.65), towerMat);
        arm.position.y = h + 0.4;
        [-3.2, 3.2].forEach((ox) => {
          const sh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 3.2), bodyMat);
          sh.position.set(ox, h + 0.1, 0);
          tw.add(sh);
        });
        tw.add(footing, mast, arm);
        this.group.add(tw);
        this.addCylCollider(cx, cz, 1.35, 'Gondola Tower');
      }
    }

    [upPts, downPts].forEach((pts) => {
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.095, 6, false), cableMat));
    });

    // Bottom & Summit Gondola Terminals!
    [
      { x: def.botX, z: def.botZ, label: 'GONDOLA TO 360° SUMMIT [L]' },
      { x: def.topX, z: def.topZ, label: '360° SUMMIT GONDOLA' }
    ].forEach((st) => {
      const gy = this.baseSlopeY(st.x, st.z);
      const g = new THREE.Group();
      g.position.set(st.x, gy, st.z);
      g.rotation.y = heading;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.6, 12.2), darkMat);
      roof.position.y = 6.2;
      const band = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.5, 12.4), bodyMat);
      band.position.y = 5.25;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 1.0, 6.0, 12), towerMat);
      pil.position.y = 3.0;
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(8.8, 1.6, 0.2),
        new THREE.MeshStandardMaterial({ map: createSignTexture(st.label, def.name.toUpperCase(), '#0f172a', '#38bdf8') })
      );
      sign.position.set(0, 7.8, 5.8);
      g.add(roof, band, pil, sign);
      this.group.add(g);
      this.addCylCollider(st.x, st.z, 1.8, 'Gondola Station');
    });

    // Circulating Sculpted CWA Alpine Gondola Cabins!
    for (let i = 0; i < 14; i++) {
      const cab = createRealisticGondolaCabin(bodyMat, glassMat, towerMat, darkMat);
      this.group.add(cab);
      this.liftUnits[key].push({ mesh: cab, phase: i / 14 });
    }
  }

  _buildPlayerLiftVisuals(resort) {
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.72 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32 });
    const barMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.55 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: resort.theme.bannerAccent, roughness: 0.22, metalness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.06, metalness: 0.88, transparent: true, opacity: 0.55 });

    // Dedicated Realistic Player Chairlift Seat!
    const builtChair = createRealisticChairliftUnit(metalMat, seatMat, redMat, barMat, false, 0);
    builtChair.chair.position.set(0, 0, 0);
    // Offset inner chair so y = 0 matches skier's seated hip height cleanly!
    builtChair.chair.children.forEach(c => { c.position.y += 3.05; });
    this.playerChair = builtChair.chair;
    this.playerChair.visible = false;
    this.group.add(this.playerChair);

    // Dedicated Player Button Lift Pole!
    this.playerButtonPole = new THREE.Group();
    const pRod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 4.5, 8), metalMat);
    pRod.position.set(0, 3.05, 0.2);
    pRod.rotation.x = 0.14;
    const pDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.09, 14), barMat);
    pDisc.position.set(0, 0.84, -0.08);
    this.playerButtonPole.add(pRod, pDisc);
    this.playerButtonPole.visible = false;
    this.group.add(this.playerButtonPole);

    // Dedicated Realistic Player Gondola Cabin!
    this.playerGondola = createRealisticGondolaCabin(bodyMat, glassMat, metalMat, seatMat);
    this.playerGondola.visible = false;
    this.group.add(this.playerGondola);
  }

  setPlayerLiftVisual(liftType, pos, heading = Math.PI) {
    if (this.playerChair) this.playerChair.visible = false;
    if (this.playerButtonPole) this.playerButtonPole.visible = false;
    if (this.playerGondola) this.playerGondola.visible = false;
    if (!liftType || !pos) return;

    if ((liftType === 'chair' || liftType === 'east') && this.playerChair) {
      this.playerChair.visible = true;
      this.playerChair.position.copy(pos);
      this.playerChair.rotation.y = heading;
    } else if (liftType === 'button' && this.playerButtonPole) {
      this.playerButtonPole.visible = true;
      this.playerButtonPole.position.copy(pos);
      this.playerButtonPole.rotation.y = heading;
    } else if ((liftType === 'gondola' || liftType === 'westgondola') && this.playerGondola) {
      this.playerGondola.visible = true;
      this.playerGondola.position.set(pos.x, pos.y + 4.0, pos.z);
      this.playerGondola.rotation.y = heading;
    }
  }

  _addGantryArch(x, z, width, title, subtitle, bg, accent, redBull, rotY = 0) {
    const gy = this.sampleSurface(x, z).y;
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = rotY;
    const h = 8.4;

    const pillarMat = new THREE.MeshStandardMaterial({ color: bg, roughness: 0.45, metalness: 0.3 });
    const legGeo = new THREE.BoxGeometry(0.9, h, 0.9);
    const lLeg = new THREE.Mesh(legGeo, pillarMat); lLeg.position.set(-width * 0.5, h * 0.5, 0);
    const rLeg = new THREE.Mesh(legGeo, pillarMat); rLeg.position.set(width * 0.5, h * 0.5, 0);
    g.add(lLeg, rLeg);

    // Solid colliders on arch pillars rotated cleanly into world space!
    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    this.addCylCollider(x - cosR * width * 0.5, z + sinR * width * 0.5, 0.65, 'Arch Pillar');
    this.addCylCollider(x + cosR * width * 0.5, z - sinR * width * 0.5, 0.65, 'Arch Pillar');

    const bannerMat = new THREE.MeshStandardMaterial({
      map: createSignTexture(title, subtitle, bg, accent, '#ffffff', redBull),
      roughness: 0.35,
      emissive: redBull ? '#2a0814' : '#000000'
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 2.5, 0.7), bannerMat);
    beam.position.set(0, h, 0);
    g.add(beam);
    this.group.add(g);
  }

  _buildArchesAndVillage(resort) {
    resort.arches.forEach((a) => {
      this._addGantryArch(a.x, a.z, a.width, a.title, a.subtitle, resort.theme.bannerBg, resort.theme.bannerAccent, a.redBull);
    });

    // 4-WAY ALPINE SUMMIT COMPASS SIGNPOST right at the 360° Summit Peak!
    const spX = -11, spZ = -10;
    const spY = this.sampleSurface(spX, spZ).y;
    const compassPost = new THREE.Group();
    compassPost.position.set(spX, spY, spZ);
    const sPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.4 });
    const mainPost = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 6.2, 10), sPoleMat);
    mainPost.position.y = 3.1;
    compassPost.add(mainPost);

    const arms = [
      { title: 'NORTH FACE → PARK', sub: 'KICKERS • RAILS • PIPE', col: '#e11d48', y: 5.5, rot: 0, dx: 0, dz: 1.45 },
      { title: 'SOUTH FACE → SUNNY', sub: 'BLUE • RED • SLALOM', col: '#2563eb', y: 4.55, rot: Math.PI, dx: 0, dz: -1.45 },
      { title: 'EAST FACE → GLACIER', sub: 'RED RIDGE • CLIFFS', col: '#f97316', y: 3.6, rot: Math.PI * 0.5, dx: 1.45, dz: 0 },
      { title: 'WEST FACE → POWDER', sub: 'OFF-PISTE • GLADES', col: '#facc15', y: 2.65, rot: -Math.PI * 0.5, dx: -1.45, dz: 0 }
    ];
    arms.forEach((a) => {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(3.3, 0.82, 0.14),
        new THREE.MeshStandardMaterial({ map: createSignTexture(a.title, a.sub, '#0f172a', a.col) })
      );
      sign.position.set(a.dx, a.y, a.dz);
      sign.rotation.y = a.rot + Math.PI * 0.5;
      compassPost.add(sign);
    });
    this.group.add(compassPost);
    this.addCylCollider(spX, spZ, 0.55, 'Summit Signpost');

    // 4 Directional Mountain Face Welcome Gates around the 360° Summit Edge!
    const faceGates = [
      { x: 0, z: 58, rot: 0, title: '⬆️ NORTH FACE', sub: 'SNOWPARK • BIG AIR • SUPERPIPE', col: '#e11d48' },
      { x: 0, z: -58, rot: Math.PI, title: '⬇️ SOUTH FACE', sub: 'SUNNY BLUE • RED • FIS SLALOM', col: '#2563eb' },
      { x: 58, z: 0, rot: Math.PI * 0.5, title: '➡️ EAST FACE', sub: 'GLACIER RED RIDGE • CLIFFS', col: '#f97316' },
      { x: -58, z: 0, rot: -Math.PI * 0.5, title: '⬅️ WEST FACE', sub: 'OFF-PISTE POWDER • GLADES', col: '#facc15' }
    ];
    faceGates.forEach((fg) => {
      this._addGantryArch(fg.x, fg.z, 22, fg.title, fg.sub, '#0c1b47', fg.col, false, fg.rot);
    });

    const R = resort.mountainRadius || 760;
    const bz = R + 28;
    const timberTex = createTimberTexture();
    const rockTex = createRockTexture(3, 2);
    const timber = new THREE.MeshStandardMaterial({ map: timberTex, bumpMap: timberTex, bumpScale: 0.16, roughness: 0.84 });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x3b2313, roughness: 0.88 });
    const stone = new THREE.MeshStandardMaterial({ color: 0x94a3b8, map: rockTex, bumpMap: rockTex, bumpScale: 0.22, roughness: 0.92 });
    const snowRoof = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
    const warmWin = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.95 });
    const redAwning = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.58 });
    const smokeGeo = new THREE.SphereGeometry(0.65, 8, 6);

    const buildChalet = (cx, cz, w, h, d, rotY = 0, signTitle = null, signSub = null, hasChimney = true) => {
      const cy = this.baseSlopeY(cx, cz);
      const ch = new THREE.Group();
      ch.position.set(cx, cy, cz);
      ch.rotation.y = rotY;

      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.46, d), stone);
      base.position.y = h * 0.23;
      base.castShadow = true; base.receiveShadow = true;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, h * 0.56, d * 0.95), timber);
      upper.position.y = h * 0.73;
      upper.castShadow = true; upper.receiveShadow = true;

      // Alpine timber balcony deck + wooden railing balusters!
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.35, d * 0.22), darkWood);
      balcony.position.set(0, h * 0.48, -d * 0.53);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.14, 0.14), darkWood);
      railTop.position.set(0, h * 0.58, -d * 0.62);
      ch.add(base, upper, balcony, railTop);

      // Dark wood overhanging roof eaves under thick alpine snow cap!
      const eaves = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.80, h * 0.68, 4), darkWood);
      eaves.rotation.y = Math.PI / 4;
      eaves.scale.set(1.14, 1, (d / w) * 1.14);
      eaves.position.y = h + h * 0.28;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.68, 4), snowRoof);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.12, 1, (d / w) * 1.12);
      roof.position.y = h + h * 0.34;
      roof.castShadow = true; roof.receiveShadow = true;
      ch.add(eaves, roof);

      // Framed glowing chalet windows!
      const cols = Math.max(2, Math.floor(w / 6));
      for (let i = 0; i < cols; i++) {
        const wx = -w * 0.34 + (i / Math.max(1, cols - 1)) * w * 0.68;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.35, 0.16), darkWood);
        frame.position.set(wx, h * 0.74, -d * 0.485);
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.95, 0.22), warmWin);
        win.position.set(wx, h * 0.74, -d * 0.49);
        ch.add(frame, win);
      }

      // Stone fireplace chimney + animated curling alpine woodsmoke!
      if (hasChimney) {
        const chimX = w * 0.24;
        const chimY = h + h * 0.48;
        const chim = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 1.5), stone);
        chim.position.set(chimX, chimY, 0.5);
        const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.25, 1.85), snowRoof);
        chimCap.position.set(chimX, chimY + 1.65, 0.5);
        ch.add(chim, chimCap);
        for (let s = 0; s < 4; s++) {
          const wisp = new THREE.Mesh(
            smokeGeo,
            new THREE.MeshLambertMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.32, depthWrite: false })
          );
          const worldBaseX = cx + Math.cos(rotY) * chimX + Math.sin(rotY) * 0.5;
          const worldBaseZ = cz - Math.sin(rotY) * chimX + Math.cos(rotY) * 0.5;
          wisp.position.set(worldBaseX, cy + chimY + 2.0 + s * 1.9, worldBaseZ);
          this.group.add(wisp);
          this.smokeWisps.push({ mesh: wisp, bx: worldBaseX, by: cy + chimY + 2.0, bz: worldBaseZ, phase: s * 0.25 + (cx % 1) });
        }
      }

      if (signTitle) {
        const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.3, 3.4), redAwning);
        awning.position.set(0, 3.8, -d * 0.58);
        awning.rotation.x = 0.25;
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(w * 0.85, 16), 2.4, 0.25),
          new THREE.MeshStandardMaterial({ map: createSignTexture(signTitle, signSub, '#7f1d1d', '#facc15') })
        );
        board.position.set(0, 5.2, -d * 0.54);
        ch.add(awning, board);
      }

      this.group.add(ch);
      // SOLID BUILDING COLLIDER so you cannot walk/ski through chalets!
      this.addBoxCollider(cx, cz, w * 0.5, d * 0.5, signTitle || 'Alpine Chalet');
    };

    // TRUE WALKABLE ALPINE RESTAURANT & CAFÉ (Open doors -> walk inside -> warm fireplace & Chef at Ordering Counter!)
    const floorMat = new THREE.MeshStandardMaterial({ map: createWoodFloorTexture(), roughness: 0.62, metalness: 0.06 });
    const innerTimber = new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.80, side: THREE.DoubleSide });
    const glassWinMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.32 });
    const counterTopMat = new THREE.MeshStandardMaterial({ color: 0x4a2c15, roughness: 0.38, metalness: 0.12 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.25, metalness: 0.82 });
    const warmLampMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const chefFaceMat = new THREE.MeshStandardMaterial({ map: createFaceTexture(), roughness: 0.65 });
    const cokeRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25, metalness: 0.4 });
    const rbBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.25, metalness: 0.5 });

    const buildEnterableRestaurant = (id, name, cx, cz, w, h, d, signTitle, signSub, doorFaceSign = -1) => {
      // doorFaceSign = -1 means doorway opens on -Z side (Base Restaurant faces uphill slopes); +1 opens on +Z side (Summit Café faces downhill!)
      const cy = this.baseSlopeY(cx, cz);
      const halfW = w * 0.5;
      const halfD = d * 0.5;
      const doorHalfW = 2.8;
      const wallT = 0.65;
      const ch = new THREE.Group();
      ch.position.set(cx, cy, cz);

      // Warm polished alpine hardwood floor (raised +0.16m cleanly above snow!)
      const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.32, d - 0.2), floorMat);
      floor.position.y = 0.04;
      floor.receiveShadow = true;
      ch.add(floor);

      // Front entrance wall split cleanly around the 5.6m WIDE OPEN DOUBLE DOORS!
      const sidePanelW = Math.max(2, halfW - doorHalfW);
      const frontZ = doorFaceSign * halfD;
      [-1, 1].forEach((sx) => {
        const px = sx * (doorHalfW + sidePanelW * 0.5);
        // Stone wainscot base + timber upper + transparent panoramic chalet window!
        const lowW = new THREE.Mesh(new THREE.BoxGeometry(sidePanelW, 1.45, wallT), stone);
        lowW.position.set(px, 0.72, frontZ);
        lowW.castShadow = true;
        const topW = new THREE.Mesh(new THREE.BoxGeometry(sidePanelW, h - 3.6, wallT), timber);
        topW.position.set(px, 3.6 + (h - 3.6) * 0.5, frontZ);
        const winGlass = new THREE.Mesh(new THREE.BoxGeometry(sidePanelW - 1.0, 2.15, 0.14), glassWinMat);
        winGlass.position.set(px, 2.52, frontZ);
        const pillarOut = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, wallT + 0.1), darkWood);
        pillarOut.position.set(sx * (halfW - 0.3), 2.52, frontZ);
        const pillarDoor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, wallT + 0.12), darkWood);
        pillarDoor.position.set(sx * (doorHalfW + 0.18), 1.8, frontZ);
        ch.add(lowW, topW, winGlass, pillarOut, pillarDoor);

        // Open propped double timber doors welcoming skiers inside!
        const openDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.25, 1.65), darkWood);
        openDoor.position.set(sx * (doorHalfW - 0.12), 1.68, frontZ - doorFaceSign * 0.85);
        openDoor.rotation.y = sx * doorFaceSign * 0.28;
        ch.add(openDoor);

        // Solid collider ONLY on left/right front wall panels (leaving doorway 100% open!)
        this.addBoxCollider(cx + px, cz + frontZ, sidePanelW * 0.5, wallT * 0.6, `${name} Wall`);
      });

      // Header beam above open doorway
      const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(doorHalfW * 2 + 0.6, h - 3.5, wallT), timber);
      doorHeader.position.set(0, 3.5 + (h - 3.5) * 0.5, frontZ);
      ch.add(doorHeader);

      // Back wall & East/West side walls
      const backZ = -doorFaceSign * halfD;
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), innerTimber);
      backWall.position.set(0, h * 0.5, backZ);
      backWall.castShadow = true;
      ch.add(backWall);
      this.addBoxCollider(cx, cz + backZ, halfW, wallT * 0.6, `${name} Back Wall`);

      [-1, 1].forEach((sx) => {
        const sLow = new THREE.Mesh(new THREE.BoxGeometry(wallT, 1.5, d), stone);
        sLow.position.set(sx * halfW, 0.75, 0);
        const sTop = new THREE.Mesh(new THREE.BoxGeometry(wallT, h - 3.7, d), innerTimber);
        sTop.position.set(sx * halfW, 3.7 + (h - 3.7) * 0.5, 0);
        const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, d - 3.0), glassWinMat);
        sWin.position.set(sx * halfW, 2.6, 0);
        ch.add(sLow, sTop, sWin);
        this.addBoxCollider(cx + sx * halfW, cz, wallT * 0.6, halfD, `${name} Wall`);
      });

      // Exposed heavy alpine timber ceiling beams + glowing brass chandeliers + real warm interior PointLight!
      for (let rz = -halfD + 3; rz <= halfD - 3; rz += 4.5) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.42, 0.42), darkWood);
        beam.position.set(0, h - 0.4, rz);
        ch.add(beam);
      }
      [-w * 0.22, w * 0.22].forEach((lx) => {
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6), brassMat);
        chain.position.set(lx, h - 1.6, 0);
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 20), brassMat);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.set(lx, h - 2.9, 0);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), warmLampMat);
        bulb.position.set(lx, h - 2.85, 0);
        ch.add(chain, hoop, bulb);
      });
      const warmLight = new THREE.PointLight(0xffbe76, 3.2, Math.max(w, d) * 1.45, 1.4);
      warmLight.position.set(0, h - 2.4, 0);
      ch.add(warmLight);

      // Pitched snow-covered overhanging alpine chalet roof + stone chimney with curling woodsmoke!
      const eaves = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.80, h * 0.68, 4), darkWood);
      eaves.rotation.y = Math.PI / 4;
      eaves.scale.set(1.14, 1, (d / w) * 1.14);
      eaves.position.y = h + h * 0.28;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.68, 4), snowRoof);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.12, 1, (d / w) * 1.12);
      roof.position.y = h + h * 0.34;
      roof.castShadow = true; roof.receiveShadow = true;
      ch.add(eaves, roof);

      // Exterior Welcome Awning & Signboard right above the open restaurant entrance!
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.28, 3.2), redAwning);
      awning.position.set(0, 4.05, frontZ + doorFaceSign * 1.5);
      awning.rotation.x = -doorFaceSign * 0.24;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(w * 0.82, 17), 2.35, 0.25),
        new THREE.MeshStandardMaterial({ map: createSignTexture(signTitle, signSub, '#7f1d1d', '#facc15') })
      );
      board.position.set(0, 5.55, frontZ + doorFaceSign * 0.48);
      ch.add(awning, board);

      // ---- COZY INTERIOR: ORDERING COUNTER, FRIENDLY CHEF, DRINKS COOLER & MENU BOARD! ----
      const barLocalZ = backZ + doorFaceSign * 3.8;
      const barW = Math.min(w * 0.56, 13.5);
      const counterBase = new THREE.Mesh(new THREE.BoxGeometry(barW, 1.15, 1.35), timber);
      counterBase.position.set(0, 0.72, barLocalZ);
      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(barW + 0.35, 0.14, 1.65), counterTopMat);
      counterTop.position.set(0, 1.34, barLocalZ);
      ch.add(counterBase, counterTop);
      this.addBoxCollider(cx, cz + barLocalZ, barW * 0.5, 0.85, 'Ordering Counter');

      // Glowing overhead Menu Board right above the ordering counter!
      const menuBoard = new THREE.Mesh(
        new THREE.BoxGeometry(barW * 0.92, 2.0, 0.16),
        new THREE.MeshStandardMaterial({
          map: createSignTexture('ORDER COUNTER [E / P]', 'COCA-COLA • RED BULL • FONDUE • RACLETTE • HOT CHOC', '#1e1b4b', '#facc15'),
          emissive: 0x2a1a05, emissiveIntensity: 0.35
        })
      );
      menuBoard.position.set(0, 4.15, backZ + doorFaceSign * 0.55);
      ch.add(menuBoard);

      // Glass Drinks Chiller Fridge (stocked with red Coca-Cola & blue Red Bull cans!) + Espresso Machine + Fondue Pot!
      const fridge = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.7, 1.0), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.5 }));
      fridge.position.set(-barW * 0.36, 1.5, backZ + doorFaceSign * 1.1);
      ch.add(fridge);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
          const can = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 8), r === 1 ? rbBlueMat : cokeRedMat);
          can.position.set(-barW * 0.36 - 0.65 + c * 0.32, 0.85 + r * 0.65, backZ + doorFaceSign * 1.55);
          ch.add(can);
        }
      }
      const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.62), brassMat);
      espresso.position.set(barW * 0.28, 1.76, barLocalZ);
      const fonduePot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.36, 12), cokeRedMat);
      fonduePot.position.set(-1.6, 1.58, barLocalZ);
      ch.add(espresso, fonduePot);

      // Friendly Alpine Chef / Barista NPC standing behind the counter!
      const chef = new THREE.Group();
      chef.position.set(0.6, 0.2, barLocalZ - doorFaceSign * 1.15);
      chef.rotation.y = doorFaceSign < 0 ? Math.PI : 0; // Face customers walking in the door!
      const chefBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.78, 12), whiteMat);
      chefBody.position.y = 1.12;
      const chefApron = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.68, 0.08), cokeRedMat);
      chefApron.position.set(0, 0.92, 0.21);
      const chefHeadGeo = new THREE.SphereGeometry(0.145, 14, 12);
      chefHeadGeo.rotateY(-Math.PI * 0.5);
      const chefHead = new THREE.Mesh(chefHeadGeo, chefFaceMat);
      chefHead.position.y = 1.66;
      const chefHatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 12), whiteMat);
      chefHatBand.position.y = 1.82;
      const chefToque = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), whiteMat);
      chefToque.position.y = 1.96;
      const chefWaveArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.48, 8), whiteMat);
      chefWaveArm.position.set(0.30, 1.38, 0.06);
      chefWaveArm.rotation.z = 0.65;
      chef.add(chefBody, chefApron, chefHead, chefHatBand, chefToque, chefWaveArm);
      ch.add(chef);
      this.chefNpcs.push({ group: chef, arm: chefWaveArm, phase: cx * 0.1 });

      // Glowing golden floor ring in front of counter marking the Ordering Spot!
      const orderRing = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.48, 28),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
      );
      orderRing.rotation.x = -Math.PI / 2;
      orderRing.position.set(0, 0.24, barLocalZ + doorFaceSign * 2.1);
      ch.add(orderRing);

      // ---- CRACKLING STONE FIREPLACE on West Interior Wall! ----
      const fpX = -halfW + 1.25;
      const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.8, 3.4), stone);
      hearth.position.set(fpX, 1.9, 0.6);
      const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 1.85), new THREE.MeshBasicMaterial({ color: 0x1c0d04 }));
      firebox.position.set(fpX + 0.56, 0.9, 0.6);
      ch.add(hearth, firebox);
      const flameCols = [0xff6b00, 0xfacc15, 0xef4444];
      for (let f = 0; f < 3; f++) {
        const fl = new THREE.Mesh(
          new THREE.ConeGeometry(0.28 + f * 0.05, 0.85 + f * 0.18, 7),
          new THREE.MeshBasicMaterial({ color: flameCols[f], transparent: true, opacity: 0.92 })
        );
        fl.position.set(fpX + 0.62, 0.72, 0.2 + f * 0.38);
        ch.add(fl);
        this.fireplaceFlames.push({ mesh: fl, baseY: 0.72, phase: f * 2.1 + cx });
      }

      // ---- COZY INDOOR DINING TABLES & SEATED CHALET GUESTS ----
      const tableSpots = w > 24
        ? [{ x: -halfW + 6.0, z: frontZ - doorFaceSign * 4.2 }, { x: halfW - 5.5, z: frontZ - doorFaceSign * 4.2 }, { x: halfW - 5.5, z: backZ + doorFaceSign * 5.2 }]
        : [{ x: halfW - 4.2, z: frontZ - doorFaceSign * 3.8 }];
      const guestCols = [0x0284c7, 0xdc2626, 0x16a34a, 0x7c3aed];
      tableSpots.forEach((ts, ti) => {
        const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.3), counterTopMat); tbl.position.set(ts.x, 0.96, ts.z);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.85, 0.9), darkWood); leg.position.set(ts.x, 0.48, ts.z);
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 8), whiteMat); mug.position.set(ts.x - 0.5, 1.10, ts.z + 0.2);
        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8), warmLampMat); lantern.position.set(ts.x, 1.13, ts.z);
        // Seated alpine guest enjoying hot chocolate!
        const gMat = new THREE.MeshStandardMaterial({ color: guestCols[ti % guestCols.length], roughness: 0.7 });
        const gTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.52, 10), gMat); gTorso.position.set(ts.x + 0.2, 1.04, ts.z - 0.95);
        const gHeadGeo = new THREE.SphereGeometry(0.135, 10, 8);
        gHeadGeo.rotateY(-Math.PI * 0.5);
        const gHead = new THREE.Mesh(gHeadGeo, chefFaceMat); gHead.position.set(ts.x + 0.2, 1.44, ts.z - 0.95);
        ch.add(tbl, leg, mug, lantern, gTorso, gHead);
        this.addBoxCollider(cx + ts.x, cz + ts.z, 1.45, 0.95, 'Dining Table');
      });

      // Chimney smoke wisps above roof!
      const chimX = -halfW + 1.8;
      const chimY = h + h * 0.46;
      const chim = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 1.6), stone);
      chim.position.set(chimX, chimY, 0.6);
      ch.add(chim);
      for (let s = 0; s < 4; s++) {
        const wisp = new THREE.Mesh(smokeGeo, new THREE.MeshLambertMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.30, depthWrite: false }));
        wisp.position.set(cx + chimX, cy + chimY + 2.0 + s * 1.9, cz + 0.6);
        this.group.add(wisp);
        this.smokeWisps.push({ mesh: wisp, bx: cx + chimX, by: cy + chimY + 2.0, bz: cz + 0.6, phase: s * 0.25 });
      }

      // Doorway Ski Rack (shows player's parked skis when they walk inside!)
      const rackX = doorHalfW + 1.8;
      const rackZ = frontZ + doorFaceSign * 1.3;
      const rackBar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.10, 0.12), darkWood); rackBar.position.set(rackX, 1.25, rackZ);
      const rackL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 0.12), darkWood); rackL.position.set(rackX - 0.9, 0.65, rackZ);
      const rackR = rackL.clone(); rackR.position.x = rackX + 0.9;
      const rackSkisGroup = new THREE.Group();
      [-0.22, 0.22].forEach((ox) => {
        const parkedSki = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.88, 0.03), cokeRedMat);
        parkedSki.position.set(rackX + ox, 0.96, rackZ + doorFaceSign * 0.12);
        parkedSki.rotation.x = doorFaceSign * 0.14;
        rackSkisGroup.add(parkedSki);
      });
      rackSkisGroup.visible = false;
      ch.add(rackBar, rackL, rackR, rackSkisGroup);

      this.group.add(ch);

      // Register walkable restaurant metadata for physics & UI!
      this.restaurants.push({
        id,
        name,
        cx,
        cz,
        halfW,
        halfD,
        height: h,
        floorY: cy + 0.20,
        doorFaceSign,
        doorX: cx,
        doorZ: cz + frontZ,
        doorHalfW,
        enterX: cx,
        enterZ: cz + frontZ - doorFaceSign * 2.4,
        exitX: cx,
        exitZ: cz + frontZ + doorFaceSign * 4.2,
        counterX: cx,
        counterZ: cz + barLocalZ + doorFaceSign * 2.1,
        rackSkisGroup
      });
    };

    // 1. NORTH BASE VILLAGE: Walkable Alpine Mountain Restaurant + Chalets!
    buildEnterableRestaurant('base_restaurant', 'North Alpine Restaurant', 0, bz, 34, 10.5, 20, 'NORTH ALPINE RESTAURANT [E / P]', 'WALK INSIDE TO ORDER • COCA-COLA • FONDUE', -1);
    buildChalet(-108, bz + 8, 22, 9.5, 14, 0.14, null, null, true);
    buildChalet(88, bz + 10, 22, 9.2, 14, -0.12, 'PARK BASE LODGE', 'SKIS & TUNING', true);

    // 2. SOUTH BASE VILLAGE: Walkable Sun-Terrace Restaurant + FIS Race Clubhouse!
    buildEnterableRestaurant('south_restaurant', 'South Sun-Terrace Restaurant', 0, -bz, 30, 10.0, 18, 'SOUTH SUN RESTAURANT [E / P]', 'WALK INSIDE • HOT MEALS & DRINKS', 1);
    buildChalet(-94, -bz - 6, 22, 9.6, 14, Math.PI - 0.14, 'FIS RACE CLUBHOUSE', 'SOUTH SLALOM TIMING', true);
    buildChalet(108, -bz - 6, 20, 9.0, 13, Math.PI + 0.14, null, null, true);

    // 3. EAST & WEST BASE STATION LODGES!
    buildChalet(bz + 4, 24, 22, 9.5, 14, -Math.PI * 0.5, 'EAST GLACIER LODGE', 'PANORAMA EXPRESS', true);
    buildChalet(-bz - 4, -24, 22, 9.5, 14, Math.PI * 0.5, 'WEST FREERIDE CHALET', 'POWDER GONDOLA', true);

    // 4. SUMMIT 360° WALKABLE PANORAMA RESTAURANT right at the Summit Peak!
    buildEnterableRestaurant('summit_cafe', 'Summit 360° Restaurant', 28, -24, 20, 8.4, 14, 'SUMMIT 360° CAFÉ [E / P]', 'WALK INSIDE • PANORAMA VIEWS', 1);

    // Outdoor Alpine Café Terrace (wooden sun deck, colorful ski umbrellas, picnic tables & ski racks!)
    const buildCafePatio = (px, pz, count = 4) => {
      const py = this.baseSlopeY(px, pz);
      const patio = new THREE.Group();
      patio.position.set(px, py, pz);
      const deckW = count * 5.2 + 2.0;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.35, 5.2), darkWood);
      deck.position.y = 0.14;
      deck.receiveShadow = true;
      patio.add(deck);

      const umbrellaCols = [0xdc2626, 0x0284c7, 0xf59e0b, 0x16a34a];
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 });
      for (let i = 0; i < count; i++) {
        const tx = -deckW * 0.5 + 3.6 + i * 5.2;
        // Rustic timber picnic table & benches
        const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.15), timber); tbl.position.set(tx, 0.92, 0);
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.42), timber); b1.position.set(tx, 0.55, -0.95);
        const b2 = b1.clone(); b2.position.z = 0.95;
        const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.1, 8), poleMat); uPole.position.set(tx, 1.65, 0);
        const uTop = new THREE.Mesh(
          new THREE.ConeGeometry(2.1, 0.78, 8),
          new THREE.MeshStandardMaterial({ color: umbrellaCols[i % umbrellaCols.length], roughness: 0.55 })
        );
        uTop.position.set(tx, 3.15, 0);
        uTop.castShadow = true;
        patio.add(tbl, b1, b2, uPole, uTop);
      }

      // Wooden ski rack beside the terrace with parked colorful skis!
      const rackX = deckW * 0.5 + 1.6;
      const rBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.14), darkWood); rBar.position.set(rackX, 1.25, 0);
      const rL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), darkWood); rL.position.set(rackX - 1.2, 0.68, 0);
      const rR = rL.clone(); rR.position.x = rackX + 1.2;
      patio.add(rBar, rL, rR);
      const skiCols = [0xe11d48, 0x38bdf8, 0x84cc16, 0xfacc15, 0xf97316];
      for (let s = 0; s < 5; s++) {
        const sk = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 1.85, 0.04),
          new THREE.MeshStandardMaterial({ color: skiCols[s], roughness: 0.3 })
        );
        sk.position.set(rackX - 0.9 + s * 0.45, 0.95, 0.08);
        sk.rotation.x = -0.18;
        patio.add(sk);
      }
      this.group.add(patio);
    };
    // Outdoor Café Terraces neatly beside North & South open Restaurant doorways!
    buildCafePatio(28, bz - 11.5, 3);
    buildCafePatio(-28, bz - 11.5, 2);
    buildCafePatio(26, -bz + 11.5, 3);
    buildCafePatio(-26, -bz + 11.5, 2);

    // Summit 360° Trail Map Kiosk near Summit Hub!
    const kioskX = -22, kioskZ = 6;
    const kioskY = this.sampleSurface(kioskX, kioskZ).y;
    const kiosk = new THREE.Group();
    kiosk.position.set(kioskX, kioskY, kioskZ);
    kiosk.rotation.y = 0.45;
    const kpL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.0, 0.24), darkWood); kpL.position.set(-2.6, 2.0, 0);
    const kpR = kpL.clone(); kpR.position.x = 2.6;
    const kRoof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 1.8), snowRoof); kRoof.position.set(0, 4.15, 0); kRoof.rotation.x = 0.2;
    const kMap = new THREE.Mesh(
      new THREE.BoxGeometry(5.0, 2.4, 0.18),
      new THREE.MeshStandardMaterial({ map: createSignTexture(`${resort.name.toUpperCase()} 360°`, `${resort.elevation} • 4 FACES • 5 LIFTS`, '#0c1b47', '#38bdf8') })
    );
    kMap.position.set(0, 2.55, 0);
    kiosk.add(kpL, kpR, kRoof, kMap);
    this.group.add(kiosk);
    this.addBoxCollider(kioskX, kioskZ, 2.8, 0.7, 'Trail Map Board');

    // Realistic Alpine Snowmaking Fan Cannons on North & South slopes!
    const cannonYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.35 });
    const cannonBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.4 });
    const cannonMetal = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
    const mistGeo = new THREE.SphereGeometry(0.75, 7, 6);
    const cannonSpots = [
      { x: -86, z: 160, aimY: 0.72 },
      { x: -86, z: 420, aimY: 0.65 },
      { x: 118, z: 240, aimY: -0.75 },
      { x: 46, z: -220, aimY: Math.PI + 0.65 },
      { x: -46, z: -420, aimY: Math.PI - 0.65 }
    ];
    cannonSpots.forEach((cs, idx) => {
      const cy = this.sampleSurface(cs.x, cs.z).y;
      const gun = new THREE.Group();
      gun.position.set(cs.x, cy, cs.z);
      gun.rotation.y = cs.aimY;

      // Tripod steel base + control box + angled turbine fan drum + water nozzle ring!
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.48, 1.85, 8), cannonMetal);
      pedestal.position.y = 0.92;
      const ctrlBox = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.82, 0.55), cannonBlue);
      ctrlBox.position.set(-0.32, 1.15, -0.2);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 1.95, 14), cannonYellow);
      barrel.rotation.x = Math.PI * 0.36;
      barrel.position.set(0, 2.35, 0.25);
      barrel.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.06, 8, 18), cannonMetal);
      ring.rotation.x = -Math.PI * 0.14;
      ring.position.set(0, 2.75, 1.12);
      gun.add(pedestal, ctrlBox, barrel, ring);
      this.group.add(gun);
      this.addCylCollider(cs.x, cs.z, 0.85, 'Snow Cannon');

      // Animated soft billowing snow-mist puffs spraying from nozzle!
      const dirX = Math.sin(cs.aimY);
      const dirZ = Math.cos(cs.aimY);
      for (let p = 0; p < 4; p++) {
        const mist = new THREE.Mesh(
          mistGeo,
          new THREE.MeshLambertMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.38, depthWrite: false })
        );
        this.group.add(mist);
        this.snowMistPlumes.push({
          mesh: mist,
          ox: cs.x + dirX * 1.2,
          oy: cy + 2.8,
          oz: cs.z + dirZ * 1.2,
          dx: dirX,
          dz: dirZ,
          phase: (p / 4 + idx * 0.19) % 1.0
        });
      }
    });
  }

  // GLITCH-FREE SEAMLESS 360° ALPINE PANORAMA AMPHITHEATER surrounding ALL 4 SIDES of the 360° Mountain Peak!
  _buildRealisticMountainRange(resort) {
    const th = resort.theme;
    const R = resort.mountainRadius || 760;
    const baseValleyY = this.baseSlopeY(0, R);

    const rockCol = new THREE.Color(th.mountainColor);
    const darkRock = rockCol.clone().multiplyScalar(0.52);
    const snowCol = new THREE.Color(th.peakSnow);
    const glacierBlue = new THREE.Color('#c8e4ff');
    const forestCol = new THREE.Color(th.treeColor).lerp(rockCol, 0.35);

    const spireBoost = th.mountainStyle === 'tour_dai' ? 1.18 : 0;
    const heroHeight = th.mountainStyle === 'glacier_4000m' ? 780 : 620;

    // Single continuous circular panorama amphitheater centered at (0, 0) — ZERO seams, ZERO Z-fighting in any direction!
    const angSegs = 192;
    const radSegs = 26;
    const innerR = 950;
    const outerR = 2780;

    const positions = [];
    const colors = [];
    const indices = [];

    for (let ir = 0; ir <= radSegs; ir++) {
      const ur = ir / radSegs;
      const rad = innerR + (outerR - innerR) * Math.pow(ur, 1.16);
      const ridgeEnv = Math.sin(ur * Math.PI) * smoothstep(0.0, 0.24, ur);

      for (let ia = 0; ia <= angSegs; ia++) {
        const theta = (ia / angSegs) * Math.PI * 2;
        const wx = Math.cos(theta) * rad;
        const wz = Math.sin(theta) * rad;

        const baseY = baseValleyY - 88 * (1 - ur * 0.32);

        const n1 = ridgedFBM(wx * 0.00125 + 2.3, wz * 0.00125 + 4.1, 6);
        const n2 = ridgedFBM(wx * 0.0036 + 8.7, wz * 0.0036 - 3.2, 4) * 0.28;

        let signature = 0;
        if (spireBoost > 1.0) {
          const d1 = Math.hypot((wx - 360) * 0.0020, (wz - 1480) * 0.0020);
          const d2 = Math.hypot((wx + 420) * 0.0018, (wz + 1480) * 0.0018);
          signature = (Math.exp(-d1 * d1 * 2.4) * 280 + Math.exp(-d2 * d2 * 2.2) * 260) * spireBoost;
        }

        const peakH = Math.pow(n1 + n2, 1.46) * heroHeight * ridgeEnv + signature * ridgeEnv;
        positions.push(wx, baseY + peakH, wz);
      }
    }

    const rowStride = angSegs + 1;
    for (let ir = 0; ir < radSegs; ir++) {
      for (let ia = 0; ia < angSegs; ia++) {
        const a = ir * rowStride + ia;
        const b = a + 1;
        const c = a + rowStride;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const posAttr = geo.attributes.position;
    const normAttr = geo.attributes.normal;
    const sunDir = new THREE.Vector3(...th.sunPos).normalize();
    const colTmp = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const hy = posAttr.getY(i) - baseValleyY + 90;
      const ny = normAttr.getY(i);
      const nDotSun = normAttr.getX(i) * sunDir.x + ny * sunDir.y + normAttr.getZ(i) * sunDir.z;

      const rockFactor = smoothstep(0.76, 0.42, ny);
      const snowLine = smoothstep(35, 210, hy);

      colTmp.copy(forestCol).lerp(snowCol, snowLine);
      if (nDotSun < 0.25 && hy > 95) {
        colTmp.lerp(glacierBlue, smoothstep(0.25, -0.35, nDotSun) * 0.34);
      }
      const cliffTone = darkRock.clone().lerp(rockCol, Math.max(0, Math.min(1, hy / 340)));
      colTmp.lerp(cliffTone, rockFactor * 0.86);

      colors.push(colTmp.r, colTmp.g, colTmp.b);
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02
    });
    const ringMesh = new THREE.Mesh(geo, mat);
    this.group.add(ringMesh);
  }

  _buildClouds(resort) {
    if (resort.theme.nightLights && !resort.theme.aurora) return;
    // Softly sunlit volumetric alpine cloud shader (warm sunlit tops + cool sky-blue shadowed undersides!)
    const puffGeo = new THREE.SphereGeometry(1, 14, 10);
    const pPos = puffGeo.attributes.position;
    const pCols = new Float32Array(pPos.count * 3);
    const topC = new THREE.Color(resort.theme.aurora ? '#8fa3c9' : '#ffffff');
    const botC = new THREE.Color(resort.theme.aurora ? '#3b4a6b' : '#b7d4f2');
    const tc = new THREE.Color();
    for (let i = 0; i < pPos.count; i++) {
      const ny = pPos.getY(i);
      const t = smoothstep(-0.75, 0.72, ny);
      tc.copy(botC).lerp(topC, t);
      pCols[i * 3] = tc.r;
      pCols[i * 3 + 1] = tc.g;
      pCols[i * 3 + 2] = tc.b;
    }
    puffGeo.setAttribute('color', new THREE.BufferAttribute(pCols, 3));

    const cloudMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: resort.theme.aurora ? 0x1e293b : 0x475569,
      emissiveIntensity: resort.theme.aurora ? 0.25 : 0.36,
      transparent: true,
      opacity: resort.theme.aurora ? 0.28 : 0.72,
      depthWrite: false
    });
    for (let i = 0; i < 20; i++) {
      const cl = new THREE.Group();
      const puffs = 4 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        m.scale.set(28 + (p * 11) % 24, 10 + (p * 4) % 8, 20 + (p * 7) % 14);
        m.position.set((p - puffs * 0.5) * 24, (p % 2) * 5, (p % 3 - 1) * 11);
        cl.add(m);
      }
      cl.position.set((i - 10) * 165 + ((i * 67) % 90), 255 + (i % 4) * 52, 180 + ((i * 193) % 1250));
      this.group.add(cl);
      this.cloudMeshes.push(cl);
    }
  }

  // Realistic 360° 7-Whorl Snow-Laden Alpine Spruce Forest across all 4 mountain ridges, glades & valley perimeter (ZERO floating trees!)
  _buildTreesAndFences(resort) {
    const density = resort.theme.treeDensity;
    const treePositions = [];
    const R = resort.mountainRadius || 760;

    const isClearOfFeatures = (x, z) => {
      // Strictly inside the 1840m x 1840m terrain mesh bounds [-900..+900] with safe margin!
      if (Math.abs(x) > 892 || Math.abs(z) > 892) return false;
      const r = Math.hypot(x, z);
      // Keep 360° Summit Peak Hub & Base Village Plazas clear!
      if (r < 76) return false;
      if (r > R - 68 && r < R + 60) return false;
      // Keep ALL groomed pistes across ALL 4 faces & 360° traverses 100% clear!
      if (this.isOnGroomedPiste(x, z)) return false;
      // Keep extra margin around all 5 Lifts!
      for (const k of ['chair', 'button', 'gondola', 'westgondola', 'east']) {
        const l = resort.lifts[k];
        if (!l) continue;
        const t = Math.max(0, Math.min(1, ((z - l.botZ) * (l.topZ - l.botZ) + (x - l.botX) * (l.topX - l.botX)) / Math.max(1, (l.topZ - l.botZ) ** 2 + (l.topX - l.botX) ** 2)));
        const lx = l.botX + (l.topX - l.botX) * t;
        const lz = l.botZ + (l.topZ - l.botZ) * t;
        if (Math.hypot(x - lx, z - lz) < 13.5) return false;
      }
      // Keep clear of all monumental jump & cliff footprints on all 4 sides!
      for (let j = 0; j < this.jumps.length; j++) {
        const jp = this.jumps[j];
        const rx = x - jp.cx, rz = z - jp.cz;
        if (rx * rx + rz * rz > jp.boundR * jp.boundR) continue;
        const along = rx * jp.fx + rz * jp.fz;
        const across = Math.abs(rx * jp.lx + rz * jp.lz);
        if (along > -12 && along < jp.totalLen + 12 && across < jp.width * 0.65 + 7) return false;
      }
      // Keep clear of all 3 walkable restaurants!
      for (let i = 0; i < this.restaurants.length; i++) {
        const rs = this.restaurants[i];
        if (Math.abs(x - rs.cx) < rs.halfW + 10 && Math.abs(z - rs.cz) < rs.halfD + 12) return false;
      }
      return true;
    };

    const totalCandidates = Math.floor(1650 * density);
    for (let i = 0; i < totalCandidates; i++) {
      let x, z;
      const bucket = i % 6;
      if (bucket === 0 || bucket === 1) {
        // Dense Evergreen Spruce Forests cloaking the 4 Diagonal Alpine Ridges (NE, SE, SW, NW) separating the 4 faces!
        const quad = i % 4;
        const baseAng = quad * Math.PI * 0.5 + Math.PI * 0.25;
        const angJitter = (hash2(i * 1.37, quad + 0.7) - 0.5) * 0.42;
        const rad = 115 + hash2(i * 2.13, 3.1) * (R - 200);
        x = Math.sin(baseAng + angJitter) * rad;
        z = Math.cos(baseAng + angJitter) * rad;
      } else if (bucket === 2) {
        // West Face Off-Piste Tree Glades (fun skiable spruce spacing!)
        x = -125 - hash2(i * 1.73, 5.2) * (R - 210);
        z = -18 - hash2(i * 2.91, 8.4) * 145;
      } else if (bucket === 3) {
        // East Face Glade flanks & South/North wooded shoulders
        const pick = i % 3;
        if (pick === 0) {
          x = 125 + hash2(i * 3.11, 2.7) * (R - 210);
          z = 22 + hash2(i * 1.97, 6.1) * 145;
        } else if (pick === 1) {
          x = (i % 2 === 0 ? 1 : -1) * (135 + hash2(i * 2.41, 4.9) * 85);
          z = -110 - hash2(i * 1.63, 7.3) * (R - 210);
        } else {
          x = (i % 2 === 0 ? 1 : -1) * (145 + hash2(i * 2.83, 1.9) * 75);
          z = 110 + hash2(i * 1.49, 9.1) * (R - 210);
        }
      } else {
        // Lush 360° Alpine Forest Perimeter Ring outside Base Loop (r ∈ [820..886])!
        const theta = (i / totalCandidates) * Math.PI * 2 * 13.0 + hash2(i, 11.7) * 0.5;
        const rad = R + 62 + hash2(i * 3.3, 1.4) * 62;
        x = Math.sin(theta) * rad;
        z = Math.cos(theta) * rad;
      }

      if (!isClearOfFeatures(x, z)) continue;

      // Sample MINIMUM terrain height across root footprint so ZERO trees EVER float on any 360° slope!
      const yC = this.sampleSurface(x, z).y;
      const yMin = Math.min(
        yC,
        this.sampleSurface(x + 1.5, z).y,
        this.sampleSurface(x - 1.5, z).y,
        this.sampleSurface(x, z + 1.5).y,
        this.sampleSurface(x, z - 1.5).y
      );

      const s = 0.80 + ((i * 17) % 11) * 0.085;
      const leanX = (((i * 31) % 10) - 5) * 0.008;
      const leanZ = (((i * 23) % 10) - 5) * 0.008;
      treePositions.push({ x, y: yMin, z, s, rot: i * 1.37, leanX, leanZ });

      if (Math.hypot(x, z) <= R + 45) {
        this.addCylCollider(x, z, 0.72 * s, 'Spruce Tree');
      }
    }

    const count = treePositions.length;
    if (count > 0) {
      // Tapered rough-bark trunk extending 2.4m BELOW ground origin (y = -2.4 .. +7.8) — 100% anchored!
      const trunkGeo = new THREE.CylinderGeometry(0.12, 0.44, 10.2, 8);
      trunkGeo.translate(0, 2.7, 0);
      const trunkMat = new THREE.MeshStandardMaterial({
        map: createBarkTexture(),
        roughness: 0.94,
        metalness: 0.02
      });

      const canopyGeo = createRealisticSpruceCanopy(resort.theme.treeColor);
      const canopyMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.03,
        flatShading: true
      });

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
      const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
      trunks.castShadow = true;
      canopies.castShadow = true;
      canopies.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      treePositions.forEach((tp, i) => {
        const { x, y, z, s, rot, leanX, leanZ } = tp;
        const sx = s * (0.92 + ((i * 13) % 5) * 0.045);
        const sy = s * (0.90 + ((i * 7) % 6) * 0.055);

        dummy.position.set(x, y, z);
        dummy.rotation.set(leanX, rot, leanZ);
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        canopies.setMatrixAt(i, dummy.matrix);

        const v = 0.88 + ((i * 29) % 10) * 0.024;
        tint.setRGB(v, v, v);
        canopies.setColorAt(i, tint);
      });
      if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;

      this.group.add(trunks, canopies);
    }

    // Circular 360° Orange Resort Boundary Net around outer mountain base perimeter (r = R + 58)
    const fenceMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.52, side: THREE.DoubleSide });
    const fRad = R + 58;
    const fSegs = 72;
    for (let i = 0; i < fSegs; i++) {
      const a1 = (i / fSegs) * Math.PI * 2;
      const a2 = ((i + 1) / fSegs) * Math.PI * 2;
      const x1 = Math.sin(a1) * fRad, z1 = Math.cos(a1) * fRad;
      const x2 = Math.sin(a2) * fRad, z2 = Math.cos(a2) * fRad;
      const y1 = this.baseSlopeY(x1, z1), y2 = this.baseSlopeY(x2, z2);
      const segLen = Math.hypot(x2 - x1, z2 - z1);
      const fence = new THREE.Mesh(new THREE.PlaneGeometry(segLen, 1.35), fenceMat);
      fence.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5 + 0.72, (z1 + z2) * 0.5);
      fence.rotation.y = Math.atan2(x2 - x1, z2 - z1) + Math.PI * 0.5;
      this.group.add(fence);
    }
  }

  _buildStadiumLights(resort) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const R = resort.mountainRadius || 760;
    for (let z = 110; z < R - 80; z += 145) {
      [-76, 124].forEach((x) => {
        const y = this.baseSlopeY(x, z);
        const tower = new THREE.Group();
        tower.position.set(x, y, z);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 22, 6), poleMat); pole.position.y = 11;
        const head = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, 0.7), bulbMat); head.position.y = 22; head.lookAt(0, y, z);
        tower.add(pole, head);
        this.group.add(tower);
        this.addCylCollider(x, z, 0.65, 'Light Tower');
      });
    }
    for (let z = -110; z > -(R - 80); z -= 155) {
      [-42, 42].forEach((x) => {
        const y = this.baseSlopeY(x, z);
        const tower = new THREE.Group();
        tower.position.set(x, y, z);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 22, 6), poleMat); pole.position.y = 11;
        const head = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, 0.7), bulbMat); head.position.y = 22; head.lookAt(0, y, z);
        tower.add(pole, head);
        this.group.add(tower);
        this.addCylCollider(x, z, 0.65, 'Light Tower');
      });
    }
  }

  _buildAurora(resort) {
    const cols = [0x34d399, 0x38bdf8, 0xa78bfa];
    cols.forEach((col, idx) => {
      const geo = new THREE.PlaneGeometry(1100, 120, 36, 4);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 0.009 + idx) * 85);
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(idx * 90 - 90, 240 + idx * 28, resort.runLength + 340);
      mesh.rotation.x = 0.22;
      this.group.add(mesh);
      this.auroraMeshes.push(mesh);
    });
  }

  _buildParticles(resort) {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 320;
      positions[i * 3 + 1] = Math.random() * 100 - 30;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 320;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.42, transparent: true, opacity: 0.75, depthWrite: false });
    this.snowParticles = new THREE.Points(geo, mat);
    this.group.add(this.snowParticles);

    const pGeo = new THREE.SphereGeometry(0.16, 6, 5);
    for (let i = 0; i < 140; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
      m.visible = false;
      this.group.add(m);
      this.sprayPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 0.55 });
    }
  }

  emitSpray(pos, velBase, count = 6, color = 0xf0f9ff, scaleMult = 1.0) {
    for (let i = 0; i < count; i++) {
      const p = this.sprayPool[this.sprayIndex];
      this.sprayIndex = (this.sprayIndex + 1) % this.sprayPool.length;
      p.mesh.position.copy(pos);
      p.mesh.position.x += (Math.random() - 0.5) * 0.7;
      p.mesh.position.y += 0.14 + Math.random() * 0.32;
      p.mesh.material.color.setHex(color);
      p.mesh.material.opacity = 0.88;
      p.mesh.scale.setScalar((0.65 + Math.random() * 1.1) * scaleMult);
      p.mesh.visible = true;
      p.vel.set(velBase.x + (Math.random() - 0.5) * 4.8, 1.8 + Math.random() * 4.0, velBase.z + (Math.random() - 0.5) * 3.6);
      p.life = 0;
      p.maxLife = 0.36 + Math.random() * 0.38;
    }
  }

  update(dt, skierPos) {
    if (!this.resort) return;

    this.liftLoopTime += dt * 0.022;
    this.bullwheels.forEach(w => { w.rotation.y += dt * 1.15; });

    // Animate ALL 4 independent lifts!
    ['chair', 'east'].forEach((key) => {
      this.liftUnits[key].forEach((c) => {
        const ph = (c.phase + this.liftLoopTime) % 1.0;
        const goingUp = ph < 0.5;
        const t = goingUp ? ph * 2.0 : 1 - (ph - 0.5) * 2.0;
        const res = this.getLiftPoint(key, t, goingUp ? 1 : -1);
        c.mesh.position.set(res.pos.x, res.pos.y + 2.4, res.pos.z);
        c.mesh.rotation.y = goingUp ? res.heading : res.heading + Math.PI;
        c.mesh.rotation.z = Math.sin(this.liftLoopTime * 45 + c.phase * 25) * 0.025;
        if (c.paxGroup) c.paxGroup.visible = goingUp;
      });
    });

    this.liftUnits.button.forEach((bp) => {
      const ph = (bp.phase + this.liftLoopTime * 1.18) % 1.0;
      const goingUp = ph < 0.5;
      const t = goingUp ? ph * 2.0 : 1 - (ph - 0.5) * 2.0;
      const res = this.getLiftPoint('button', t, goingUp ? 1 : -1);
      bp.mesh.position.set(res.pos.x, res.pos.y + 5.2, res.pos.z);
      bp.mesh.rotation.y = res.heading;
    });

    ['gondola', 'westgondola'].forEach((gKey) => {
      (this.liftUnits[gKey] || []).forEach((gc) => {
        const ph = (gc.phase + this.liftLoopTime * 0.85) % 1.0;
        const goingUp = ph < 0.5;
        const t = goingUp ? ph * 2.0 : 1 - (ph - 0.5) * 2.0;
        const res = this.getLiftPoint(gKey, t, goingUp ? 1 : -1);
        gc.mesh.position.set(res.pos.x, res.pos.y + 4.0, res.pos.z);
        gc.mesh.rotation.y = goingUp ? res.heading : res.heading + Math.PI;
        gc.mesh.rotation.z = Math.sin(this.liftLoopTime * 32 + gc.phase * 18) * 0.02;
      });
    });

    this.cloudMeshes.forEach((cl, i) => {
      cl.position.x += dt * (2.2 + (i % 3) * 0.8);
      if (cl.position.x > 1400) cl.position.x = -1400;
    });

    // Gently curling alpine chalet chimney smoke wisps!
    for (let i = 0; i < this.smokeWisps.length; i++) {
      const w = this.smokeWisps[i];
      w.phase = (w.phase + dt * 0.18) % 1.0;
      const p = w.phase;
      w.mesh.position.set(w.bx + p * 3.8 + Math.sin(p * 6 + i) * 0.5, w.by + p * 9.5, w.bz + p * 1.4);
      w.mesh.scale.setScalar(0.65 + p * 2.4);
      w.mesh.material.opacity = Math.sin(p * Math.PI) * 0.34;
    }

    // Active snowmaking fan cannon snow-mist plumes!
    for (let i = 0; i < this.snowMistPlumes.length; i++) {
      const sp = this.snowMistPlumes[i];
      sp.phase = (sp.phase + dt * 0.52) % 1.0;
      const p = sp.phase;
      sp.mesh.position.set(
        sp.ox + sp.dx * (p * 11.5),
        sp.oy + Math.sin(p * Math.PI * 0.72) * 3.6 - p * p * 1.2,
        sp.oz + sp.dz * (p * 11.5)
      );
      sp.mesh.scale.setScalar(0.45 + p * 2.8);
      sp.mesh.material.opacity = Math.sin(p * Math.PI) * 0.40;
    }

    // Cozy animated stone fireplace flames & welcoming Chef inside the Alpine Restaurants!
    for (let i = 0; i < this.fireplaceFlames.length; i++) {
      const fl = this.fireplaceFlames[i];
      const fPulse = Math.sin(this.liftLoopTime * 190 + fl.phase) * 0.16 + Math.cos(this.liftLoopTime * 310 + fl.phase * 1.7) * 0.10;
      fl.mesh.scale.set(1.0 + fPulse * 0.4, 1.0 + fPulse, 1.0 + fPulse * 0.4);
      fl.mesh.position.y = fl.baseY + fPulse * 0.12;
    }
    for (let i = 0; i < this.chefNpcs.length; i++) {
      const ch = this.chefNpcs[i];
      ch.arm.rotation.z = 0.55 + Math.sin(this.liftLoopTime * 95 + ch.phase) * 0.25;
    }

    this.auroraMeshes.forEach((m, i) => {
      m.material.opacity = 0.16 + Math.sin(this.liftLoopTime * 18 + i * 1.5) * 0.07;
      m.position.x = (i * 90 - 90) + Math.sin(this.liftLoopTime * 9 + i) * 32;
    });

    if (this.snowParticles && skierPos) {
      const pos = this.snowParticles.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 5.2;
        let x = pos.getX(i) + Math.sin(i + this.liftLoopTime * 20) * dt * 1.4;
        let z = pos.getZ(i);
        if (y < skierPos.y - 28 || Math.abs(x - skierPos.x) > 120 || Math.abs(z - skierPos.z) > 120) {
          x = skierPos.x + (Math.random() - 0.5) * 180;
          y = skierPos.y + 38 + Math.random() * 28;
          z = skierPos.z + (Math.random() - 0.5) * 180;
        }
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
    }

    for (let i = 0; i < this.sprayPool.length; i++) {
      const p = this.sprayPool[i];
      if (!p.mesh.visible) continue;
      p.life += dt;
      if (p.life >= p.maxLife) { p.mesh.visible = false; continue; }
      p.vel.y -= 10.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.multiplyScalar(1 + dt * 0.8);
      p.mesh.material.opacity = (1 - p.life / p.maxLife) * 0.82;
    }
  }
}
