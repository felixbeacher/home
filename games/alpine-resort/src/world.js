import * as THREE from '../vendor/three.module.min.js';
import {
  createSnowTexture,
  createSnowBumpTexture,
  createSnowRoughnessTexture,
  createBarkTexture,
  createRockTexture,
  createTimberTexture,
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

    // 4 Independent Working Lifts going to DIFFERENT mountain places!
    this.liftUnits = { chair: [], east: [], button: [], gondola: [] };
    this.bullwheels = [];
    this.playerChair = null;
    this.playerButtonPole = null;
    this.playerGondola = null;

    this.auroraMeshes = [];
    this.cloudMeshes = [];
    this.smokeWisps = [];
    this.snowMistPlumes = [];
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
    this.liftUnits = { chair: [], east: [], button: [], gondola: [] };
    this.bullwheels = [];
    this.auroraMeshes = [];
    this.cloudMeshes = [];
    this.smokeWisps = [];
    this.snowMistPlumes = [];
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
    this.jumps = resort.jumps.map(j => ({
      ...j,
      zLip: j.zStart + j.length,
      zKnuckle: j.zStart + j.length + j.deckLength,
      zEnd: j.zStart + j.length + j.deckLength + j.landingLength
    }));
    this.halfpipes = resort.halfpipes.map(p => ({ ...p }));
    this.slalomGates = (resort.slalom?.gates || []).map(g => ({ ...g }));

    this._setupAtmosphere(resort);
    this._buildTerrainMesh(resort);
    this._buildFeatureDetails(resort);
    this._buildRails(resort);
    this._buildSlalomCourse(resort);
    this._buildPisteMarkersAndRocks(resort);

    // 4 Realistic Working Lifts going to DIFFERENT mountain locations & elevations!
    this._buildChairliftSystem(resort, 'chair', resort.lifts.chair, '#dc2626');
    this._buildChairliftSystem(resort, 'east', resort.lifts.east, '#2563eb');
    this._buildButtonLift(resort, resort.lifts.button);
    this._buildGondolaLift(resort, resort.lifts.gondola);

    this._buildPlayerLiftVisuals(resort);

    // Alpine Base Village (with Café & Shop!), Summit Chalet, Realistic Mountain Range, Clouds & Forest!
    this._buildArchesAndVillage(resort);
    this._buildRealisticMountainRange(resort);
    this._buildClouds(resort);
    this._buildTreesAndFences(resort);
    if (resort.theme.nightLights) this._buildStadiumLights(resort);
    if (resort.theme.aurora) this._buildAurora(resort);
    this._buildParticles(resort);
  }

  getPisteAtX(x) {
    if (!this.resort) return null;
    for (let i = 0; i < this.resort.pistes.length; i++) {
      const p = this.resort.pistes[i];
      if (x >= p.xMin && x <= p.xMax) return p;
    }
    return this.resort.pistes[2];
  }

  isOffPiste(x) {
    return x < -108 || x > 168;
  }

  // Organic Alpine Mountain Face Topography (curved mountain bowl + ridges + gullies + variable pitch!)
  baseSlopeY(x, z) {
    const r = this.resort;
    const grade = r.slopeGrade;
    const runLen = r.runLength;

    let y = 0;
    const slopeStart = 18;
    const slopeEnd = runLen - 68;

    if (z <= slopeStart) {
      y = 0;
    } else if (z >= slopeEnd) {
      y = -(slopeEnd - slopeStart - 10) * grade;
    } else {
      const d = z - slopeStart;
      const total = slopeEnd - slopeStart;
      let eff = d < 20 ? (d * d) / 40 : d - 10;
      if (z > slopeEnd - 30) {
        const rem = slopeEnd - z;
        const maxEff = total - 10;
        const endDrop = 30 - rem;
        eff = (slopeEnd - 30 - slopeStart - 10) + endDrop - (endDrop * endDrop) / 60;
        eff = Math.min(maxEff, eff);
      }
      // Subtle realistic steep upper pitch + mellow mid-mountain + steep lower chute!
      const pitchWave = Math.sin((d / total) * Math.PI * 2) * 3.8;
      y = -eff * grade + pitchWave;
    }

    // Natural alpine amphitheater bowl curvature (outer edges curve up like a real mountain valley!)
    const valleyBowl = Math.pow(Math.max(0, Math.abs(x) - 95) / 140, 2.0) * 14.0;
    const outerCliffRise = Math.max(0, Math.abs(x) - 210) * 0.9;

    // Smooth alpine rollers & natural ridges separating pistes
    const offMask = smoothstep(-104, -124, x) + smoothstep(166, 184, x);
    const groomedRoll = Math.sin(z * 0.017) * Math.cos(x * 0.022) * 0.65 + Math.cos(z * 0.009 + x * 0.012) * 0.85;
    const powderTerrain = (Math.sin(z * 0.042 + x * 0.055) * 1.4 + Math.cos(z * 0.026 - x * 0.048) * 1.1) * Math.min(1, offMask);
    const westRidge = Math.exp(-Math.pow((x + 110) / 8, 2)) * 2.2 * smoothstep(45, 95, z) * (1 - smoothstep(runLen - 115, runLen - 70, z));
    const eastRidge = Math.exp(-Math.pow((x - 100) / 6, 2)) * 1.4 * smoothstep(60, 110, z) * (1 - smoothstep(runLen - 115, runLen - 70, z));

    return y + valleyBowl + outerCliffRise + groomedRoll + powderTerrain + westRidge + eastRidge;
  }

  sampleSurface(x, z) {
    let y = this.baseSlopeY(x, z);
    let feature = this.isOffPiste(x) ? 'powder' : 'slope';
    let featureObj = null;
    let jumpProgress = 0;
    let pipeWallRatio = 0;

    // 1. Halfpipes
    for (let i = 0; i < this.halfpipes.length; i++) {
      const p = this.halfpipes[i];
      if (z >= p.zStart - 18 && z <= p.zEnd + 18) {
        const dx = x - p.cx;
        const adx = Math.abs(dx);
        const outerHalf = p.flatHalf + p.wallRadius;
        const deckOuter = outerHalf + 4.2;

        if (adx < deckOuter) {
          const zEnv = smoothstep(p.zStart - 18, p.zStart + 14, z) * (1 - smoothstep(p.zEnd - 14, p.zEnd + 18, z));
          let offset = 0;
          if (adx <= p.flatHalf) {
            offset = -p.wallRadius;
            pipeWallRatio = 0;
          } else if (adx <= outerHalf) {
            const t = (adx - p.flatHalf) / p.wallRadius;
            const tc = Math.min(0.96, t);
            offset = -p.wallRadius * Math.sqrt(Math.max(0.001, 1 - tc * tc));
            pipeWallRatio = Math.sign(dx) * t;
          } else {
            offset = 0.45 * (1 - smoothstep(0, 1, (adx - outerHalf) / 4.2));
          }
          y += offset * zEnv;
          if (adx <= outerHalf + 0.6 && z >= p.zStart && z <= p.zEnd) {
            feature = 'halfpipe';
            featureObj = p;
          }
        }
      }
    }

    // 2. Jumps / Kickers / Hips / Quarterpipes / Off-Piste Cliffs
    for (let i = 0; i < this.jumps.length; i++) {
      const j = this.jumps[i];
      if (z >= j.zStart - 4 && z <= j.zEnd + 4) {
        const dx = x - j.cx;
        const adx = Math.abs(dx);
        const halfW = j.width * 0.5;
        const skirt = 3.6;

        if (adx < halfW + skirt) {
          const latEnv = adx <= halfW ? 1.0 : 1.0 - smoothstep(halfW, halfW + skirt, adx);
          let h = 0;
          if (z < j.zStart) h = 0;
          else if (z <= j.zLip) {
            const u = (z - j.zStart) / j.length;
            const exp = j.type === 'quarterpipe' ? 1.85 : (j.type === 'cliff' ? 1.25 : 1.55);
            h = j.height * Math.pow(u, exp);
            if (adx <= halfW + 0.4) { feature = 'jump_takeoff'; featureObj = j; jumpProgress = u; }
          } else if (z <= j.zKnuckle) {
            const u = (z - j.zLip) / Math.max(0.1, j.deckLength);
            h = (j.type === 'quarterpipe' || j.type === 'cliff') ? j.height * (1 - smoothstep(0, 1, u)) : j.height * (0.97 - u * 0.08);
            if (adx <= halfW + 0.4) { feature = 'jump_deck'; featureObj = j; jumpProgress = u; }
          } else if (z <= j.zEnd) {
            const u = (z - j.zKnuckle) / j.landingLength;
            const startH = (j.type === 'quarterpipe' || j.type === 'cliff') ? 0 : j.height * 0.89;
            h = startH * 0.5 * (1 + Math.cos(Math.PI * u));
            if (adx <= halfW + 1.0) { feature = 'jump_landing'; featureObj = j; jumpProgress = u; }
          }
          if (j.type === 'hip' && z > j.zStart && z <= j.zLip) h *= (1 + 0.12 * (dx / halfW));
          y += h * latEnv;
        }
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

  // Generic exact trajectory for ANY of the 4 lifts (each connects its own unique bottom & top station!)
  getLiftPoint(liftKey, t, sideSign = 1) {
    const def = this.resort.lifts[liftKey] || this.resort.lifts.chair;
    const lx = def.botX + (def.topX - def.botX) * t;
    const lz = def.botZ + (def.topZ - def.botZ) * t;
    // Perpendicular offset for uphill (+1) vs downhill (-1) cable!
    const dx = def.topX - def.botX;
    const dz = def.topZ - def.botZ;
    const len = Math.max(1, Math.hypot(dx, dz));
    const px = -dz / len;
    const pz = dx / len;

    const lateralOffset = liftKey === 'gondola' ? 3.2 : (liftKey === 'button' ? 1.5 : 2.4);
    const x = lx + px * lateralOffset * sideSign;
    const z = lz + pz * lateralOffset * sideSign;

    if (liftKey === 'button') {
      const gy = this.sampleSurface(x, z).y;
      return { pos: new THREE.Vector3(x, gy, z), heading: Math.atan2(dx, dz) };
    }

    const gy = this.baseSlopeY(x, z);
    const maxClear = liftKey === 'gondola' ? 17.5 : 8.8;
    const baseClear = liftKey === 'gondola' ? 3.8 : 2.2;
    const clearance = baseClear + Math.sin(t * Math.PI) * maxClear;
    const sag = Math.abs(Math.sin(t * Math.PI * 10)) * 0.42;
    return { pos: new THREE.Vector3(x, gy + clearance - sag, z), heading: Math.atan2(dx, dz) };
  }

  getNearbyLiftZone(x, z) {
    if (!this.resort?.lifts) return null;
    for (const key of ['chair', 'button', 'gondola', 'east']) {
      const def = this.resort.lifts[key];
      if (Math.hypot(x - def.botX, z - def.botZ) < 17) return key;
    }
    return null;
  }

  isNearCafe(x, z) {
    if (!this.resort) return false;
    const bz = this.resort.runLength - 4;
    // Base Village Mountain Café OR Summit Chalet Café!
    return Math.hypot(x - 12, z - bz) < 28 || Math.hypot(x + 28, z - 8) < 20;
  }

  _setupAtmosphere(resort) {
    const th = resort.theme;
    this.scene.fog = new THREE.FogExp2(th.fogColor, th.fogDensity);

    const sunDir = new THREE.Vector3(...th.sunPos).normalize();
    const skyGeo = new THREE.SphereGeometry(2600, 40, 26);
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
    const widthX = 480;
    const minZ = -45;
    const maxZ = resort.runLength + 55;
    const lengthZ = maxZ - minZ;

    const segsX = 216;
    const segsZ = 336;

    const geo = new THREE.PlaneGeometry(widthX, lengthZ, segsX, segsZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const baseCol = new THREE.Color('#ffffff');
    const warmSunSnow = new THREE.Color('#fffcf5');
    const coolShadeSnow = new THREE.Color('#cfe4fa');
    const powderCol = new THREE.Color(resort.theme.powderTint || '#e4f2ff');
    const shadowDrift = new THREE.Color('#d0e3f7');
    const bluePisteCol = new THREE.Color('#f4f9ff');
    const pipeWallCol = new THREE.Color(resort.theme.pipeIce).lerp(baseCol, 0.72);
    const lipLineCol = new THREE.Color('#0284c7');
    const knuckleCol = new THREE.Color('#ef4444');
    const landingTint = new THREE.Color('#e2f1ff');
    const liftPadCol = new THREE.Color('#bbf7d0');
    const tmpCol = new THREE.Color();
    const sunDir = new THREE.Vector3(...resort.theme.sunPos).normalize();

    const samples = new Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i) + (minZ + lengthZ * 0.5);
      pos.setZ(i, wz);
      const s = this.sampleSurface(wx, wz);
      pos.setY(i, s.y);
      samples[i] = s;
    }

    // Compute true terrain normals first so vertex shading adds crisp sunlit-crest vs cool sky-blue alpine relief!
    geo.computeVertexNormals();
    const normAttr = geo.attributes.normal;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const s = samples[i];

      tmpCol.copy(baseCol);
      const driftNoise = valueNoise(wx * 0.045, wz * 0.045);
      const fineDrift = valueNoise(wx * 0.14 + 3.1, wz * 0.14 - 1.7);
      const nDotL = normAttr.getX(i) * sunDir.x + normAttr.getY(i) * sunDir.y + normAttr.getZ(i) * sunDir.z;
      const sunRelief = smoothstep(0.25, 0.85, nDotL);

      if (s.feature === 'powder') {
        // Rich untouched alpine snow drift shading in Off-Piste!
        tmpCol.copy(powderCol).lerp(warmSunSnow, driftNoise * 0.45 + fineDrift * 0.18);
        tmpCol.lerp(coolShadeSnow, (1 - sunRelief) * 0.28);
      } else if (wx >= -108 && wx <= -60) {
        tmpCol.copy(bluePisteCol).lerp(shadowDrift, (1 - driftNoise) * 0.16);
        tmpCol.lerp(coolShadeSnow, (1 - sunRelief) * 0.16);
      } else {
        tmpCol.copy(warmSunSnow).lerp(shadowDrift, (1 - driftNoise) * 0.12 + (1 - sunRelief) * 0.18);
      }

      if (s.feature === 'halfpipe') {
        const wallAbs = Math.abs(s.pipeWallRatio);
        tmpCol.lerp(pipeWallCol, 0.25 + wallAbs * 0.55);
        if (Math.abs(wallAbs - 0.35) < 0.045 || Math.abs(wallAbs - 0.78) < 0.045) {
          tmpCol.set(s.featureObj.stripeColor).lerp(baseCol, 0.32);
        }
      } else if (s.feature === 'jump_takeoff' && s.featureObj.type !== 'cliff') {
        if (s.jumpProgress > 0.87) tmpCol.copy(lipLineCol).lerp(baseCol, 0.2);
        else if (Math.abs(s.jumpProgress - 0.45) < 0.04) tmpCol.copy(lipLineCol).lerp(baseCol, 0.55);
      } else if (s.feature === 'jump_deck' && s.featureObj.type !== 'cliff') {
        if (s.jumpProgress > 0.85) tmpCol.copy(knuckleCol).lerp(baseCol, 0.35);
      } else if (s.feature === 'jump_landing' && s.featureObj.type !== 'cliff') {
        tmpCol.copy(landingTint);
        const dx = Math.abs(wx - s.featureObj.cx);
        if (Math.abs(dx - s.featureObj.width * 0.46) < 0.7) tmpCol.copy(lipLineCol).lerp(baseCol, 0.35);
      } else if (this.getNearbyLiftZone(wx, wz)) {
        tmpCol.copy(liftPadCol);
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // REALISTIC TACTILE SNOW MATERIAL with Bump Map + Sparkling Crystal Roughness Map!
    const snowMat = new THREE.MeshStandardMaterial({
      map: createSnowTexture(resort.theme.snowTint),
      bumpMap: createSnowBumpTexture(),
      bumpScale: 0.26,
      roughnessMap: createSnowRoughnessTexture(),
      roughness: 0.82,
      metalness: 0.06,
      vertexColors: true
    });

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

    this.jumps.forEach((j) => {
      if (j.type === 'cliff') {
        const cy = this.sampleSurface(j.cx, j.zLip + 1).y;
        const cliffRock = new THREE.Mesh(new THREE.DodecahedronGeometry(j.width * 0.42, 1), rockMat);
        cliffRock.scale.set(1.25, 0.62, 0.75);
        cliffRock.position.set(j.cx, cy - j.height * 0.48, j.zLip + 2.2);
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
        const fx = j.cx + side * (j.width * 0.5 + 1.1);
        const fz = j.zStart + 1.0;
        const fy = this.sampleSurface(fx, fz).y;
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(fx, fy + 1.5, fz);
        const banner = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 0.08), flagMat);
        banner.position.set(fx, fy + 2.7, fz);
        this.group.add(pole, banner);

        const lipX = j.cx + side * (j.width * 0.5 + 0.55);
        const lipY = this.sampleSurface(lipX, j.zLip).y;
        const stake = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.07, 1.8, 6),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25 })
        );
        stake.position.set(lipX, lipY + 0.85, j.zLip);
        this.group.add(stake);
      });
    });

    this.halfpipes.forEach((p) => {
      const copingMat = new THREE.MeshStandardMaterial({
        color: p.copingColor, roughness: 0.28, metalness: 0.42,
        emissive: p.copingColor, emissiveIntensity: resort.theme.nightLights ? 0.35 : 0.1
      });
      const outerHalf = p.flatHalf + p.wallRadius;
      [-1, 1].forEach((side) => {
        const pts = [];
        for (let z = p.zStart; z <= p.zEnd; z += 10) {
          const x = p.cx + side * outerHalf;
          pts.push(new THREE.Vector3(x, this.sampleSurface(x, z).y + 0.18, z));
        }
        this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.22, 8, false), copingMat));
      });
      this._addGantryArch(p.cx, p.zStart - 4, outerHalf * 2 + 2, 'SUPERPIPE', p.name.toUpperCase(), resort.theme.bannerBg, p.copingColor, false);
    });
  }

  _buildSlalomCourse(resort) {
    const sl = resort.slalom;
    if (!sl) return;

    const sy = this.sampleSurface(sl.cx, sl.zStart - 22).y;
    const startHut = new THREE.Group();
    startHut.position.set(sl.cx, sy, sl.zStart - 22);
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
    const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 5.0), wood);
    walls.position.y = 2.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), red);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 5.3;
    startHut.add(walls, roof);
    this.group.add(startHut);
    // Solid collider for Slalom Start House!
    this.addBoxCollider(sl.cx, sl.zStart - 22, 3.6, 2.5, 'Slalom Start Hut');

    this._addGantryArch(sl.cx, sl.zStart - 12, 16, 'SLALOM START', resort.pistes[3].name.toUpperCase(), '#7f1d1d', '#facc15', false);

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
      this._addGantryArch(sl.cx, lastGate.z + 36, 20, 'FINISH TIMING', 'FIS GIANT SLALOM', '#09090b', '#22c55e', false);
    }
  }

  _buildPisteMarkersAndRocks(resort) {
    const poleGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.8, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const discGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.06, 16);
    discGeo.rotateX(Math.PI / 2);

    const blueDisc = new THREE.MeshStandardMaterial({ map: createPisteMarkerTexture('1', '#2563eb') });
    const redDisc = new THREE.MeshStandardMaterial({ map: createPisteMarkerTexture('2', '#dc2626') });
    const offDisc = new THREE.MeshStandardMaterial({ map: createPisteMarkerTexture('!', '#facc15', '#0f172a') });

    for (let z = 65; z < resort.runLength - 70; z += 55) {
      [-106, -61].forEach((px) => {
        const py = this.sampleSurface(px, z).y;
        const p = new THREE.Mesh(poleGeo, poleMat); p.position.set(px, py + 1.4, z);
        const d = new THREE.Mesh(discGeo, blueDisc); d.position.set(px, py + 2.55, z);
        this.group.add(p, d);
      });
      [104, 166].forEach((px) => {
        const py = this.sampleSurface(px, z).y;
        const p = new THREE.Mesh(poleGeo, poleMat); p.position.set(px, py + 1.4, z);
        const d = new THREE.Mesh(discGeo, redDisc); d.position.set(px, py + 2.55, z);
        this.group.add(p, d);
      });
      [-113, 171].forEach((px) => {
        const py = this.sampleSurface(px, z).y;
        const p = new THREE.Mesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0xfacc15 })); p.position.set(px, py + 1.4, z);
        const d = new THREE.Mesh(discGeo, offDisc); d.position.set(px, py + 2.55, z);
        this.group.add(p, d);
      });
    }

    // REAL SOLID SNOW-CAPPED ALPINE GRANITE BOULDERS in Off-Piste Bowls (you collide with them if you hit them!)
    const rockTex = createRockTexture(2, 2);
    const rockMat = new THREE.MeshStandardMaterial({
      color: resort.theme.mountainColor,
      map: rockTex,
      bumpMap: rockTex,
      bumpScale: 0.35,
      roughness: 0.92,
      flatShading: true
    });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.80 });
    for (let i = 0; i < 32; i++) {
      const side = i < 22 ? -1 : 1;
      const rx = side < 0 ? (-120 - ((i * 31) % 80)) : (176 + ((i * 23) % 36));
      const rz = 85 + ((i * 79) % (resort.runLength - 180));
      // Don't block drop-in paths!
      if (Math.abs(rx + 158) < 10 && rz < 120) continue;
      const ry = this.sampleSurface(rx, rz).y;
      const rSize = 1.15 + (i % 4) * 0.65;
      const boulder = new THREE.Group();
      boulder.position.set(rx, ry + rSize * 0.18, rz);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rSize, 1), rockMat);
      rock.scale.set(1.22, 0.72, 1.0);
      rock.rotation.set(i * 0.5, i * 1.1, 0);
      rock.castShadow = true;
      rock.receiveShadow = true;
      // Soft pillow of fresh snow draped on the boulder crest!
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

  // REALISTIC AERODYNAMIC ALPINE GONDOLA (Diagonal from Village West Plaza to Off-Piste Ridge!)
  _buildGondolaLift(resort, def) {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: resort.theme.bannerAccent, roughness: 0.22, metalness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.06, metalness: 0.88, transparent: true, opacity: 0.72 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

    const dx = def.topX - def.botX;
    const dz = def.topZ - def.botZ;
    const heading = Math.atan2(dx, dz);
    const towerCount = 10;
    const upPts = [], downPts = [];

    for (let i = 0; i <= towerCount; i++) {
      const t = i / towerCount;
      const up = this.getLiftPoint('gondola', t, 1);
      const dn = this.getLiftPoint('gondola', t, -1);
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

    this._addGantryArch(def.botX + 2.5, def.botZ - 6, 12, 'GONDOLA [L]', `${def.name.toUpperCase()} → OFF-PISTE`, '#1e1b4b', '#38bdf8', false);

    // Circulating Sculpted CWA Alpine Gondola Cabins!
    for (let i = 0; i < 14; i++) {
      const cab = createRealisticGondolaCabin(bodyMat, glassMat, towerMat, darkMat);
      this.group.add(cab);
      this.liftUnits.gondola.push({ mesh: cab, phase: i / 14 });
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
    } else if (liftType === 'gondola' && this.playerGondola) {
      this.playerGondola.visible = true;
      this.playerGondola.position.set(pos.x, pos.y + 4.0, pos.z);
      this.playerGondola.rotation.y = heading;
    }
  }

  _addGantryArch(x, z, width, title, subtitle, bg, accent, redBull) {
    const gy = this.sampleSurface(x, z).y;
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    const h = 8.4;

    const pillarMat = new THREE.MeshStandardMaterial({ color: bg, roughness: 0.45, metalness: 0.3 });
    const legGeo = new THREE.BoxGeometry(0.9, h, 0.9);
    const lLeg = new THREE.Mesh(legGeo, pillarMat); lLeg.position.set(-width * 0.5, h * 0.5, 0);
    const rLeg = new THREE.Mesh(legGeo, pillarMat); rLeg.position.set(width * 0.5, h * 0.5, 0);
    g.add(lLeg, rLeg);

    // Solid colliders on arch pillars!
    this.addCylCollider(x - width * 0.5, z, 0.65, 'Arch Pillar');
    this.addCylCollider(x + width * 0.5, z, 0.65, 'Arch Pillar');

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

    const laneSigns = [
      { x: -165, title: 'OFF-PISTE', sub: 'POWDER & CLIFFS', col: '#facc15' },
      { x: -82, title: 'BLUE PISTE', sub: 'GROOMED CRUISER', col: '#2563eb' },
      { x: -34, title: 'JIB & RAILS', sub: 'FREESTYLE PARK', col: '#e11d48' },
      { x: 10, title: 'KICKER LINES', sub: 'S / M / L / XL PRO', col: '#22c55e' },
      { x: 64, title: 'SUPERPIPE', sub: '22FT HALFPIPE', col: '#38bdf8' },
      { x: 135, title: 'SLALOM RACE', sub: 'FIS TIMED GATES', col: '#ef4444' }
    ];
    const sPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    laneSigns.forEach((ls) => {
      const sy = this.sampleSurface(ls.x, 40).y;
      const g = new THREE.Group();
      g.position.set(ls.x, sy, 40);
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 6), sPoleMat); pL.position.set(-2.4, 1.8, 0);
      const pR = pL.clone(); pR.position.x = 2.4;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(5.4, 1.5, 0.16),
        new THREE.MeshStandardMaterial({ map: createSignTexture(ls.title, ls.sub, '#0f172a', ls.col) })
      );
      board.position.set(0, 3.3, 0);
      g.add(pL, pR, board);
      this.group.add(g);
    });

    const bz = resort.runLength + 16;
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

    // Base Village Chalets + Prominent ALPINE CAFÉ & SKI SHOP!
    buildChalet(12, bz, 38, 12, 18, 0, 'ALPINE CAFÉ & SHOP [P]', 'COCA-COLA • FONDUE • PRO SKIS', true);
    buildChalet(-88, bz + 8, 22, 9.5, 14, 0.14, null, null, true);
    buildChalet(-152, bz + 12, 18, 8.5, 13, 0.22, null, null, false);
    buildChalet(132, bz + 6, 24, 10, 14, -0.12, 'FIS RACE CLUBHOUSE', 'SLALOM & TIMING', true);
    buildChalet(74, bz + 14, 18, 8.5, 12, -0.06, null, null, false);

    // Summit Mountain Chalet Café near Top Drop-In!
    buildChalet(-28, -16, 16, 7.5, 11, 0.12, 'SUMMIT CAFÉ [P]', 'HOT MEALS & DRINKS', true);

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
    buildCafePatio(12, bz - 12.2, 4);
    buildCafePatio(-28, -7.8, 2);

    // Summit Panorama Piste Map Kiosk near Drop-In (clear of all drop-in lanes!)
    const kioskX = -14, kioskZ = 3;
    const kioskY = this.sampleSurface(kioskX, kioskZ).y;
    const kiosk = new THREE.Group();
    kiosk.position.set(kioskX, kioskY, kioskZ);
    kiosk.rotation.y = 0.24;
    const kpL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.0, 0.24), darkWood); kpL.position.set(-2.6, 2.0, 0);
    const kpR = kpL.clone(); kpR.position.x = 2.6;
    const kRoof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 1.8), snowRoof); kRoof.position.set(0, 4.15, 0); kRoof.rotation.x = 0.2;
    const kMap = new THREE.Mesh(
      new THREE.BoxGeometry(5.0, 2.4, 0.18),
      new THREE.MeshStandardMaterial({ map: createSignTexture(`${resort.name.toUpperCase()} MAP`, `${resort.elevation} • 5 PISTES • 4 LIFTS`, '#0c1b47', '#38bdf8') })
    );
    kMap.position.set(0, 2.55, 0);
    kiosk.add(kpL, kpR, kRoof, kMap);
    this.group.add(kiosk);
    this.addBoxCollider(kioskX, kioskZ, 2.8, 0.7, 'Trail Map Board');

    // Realistic Alpine Snowmaking Fan Cannons (TechnoAlpin-style yellow turbine barrels + drifting fine snow mist!)
    const cannonYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.35 });
    const cannonBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.4 });
    const cannonMetal = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
    const mistGeo = new THREE.SphereGeometry(0.75, 7, 6);
    const cannonSpots = [
      { x: -104, z: 125, aimY: 0.72 },
      { x: -104, z: Math.round(resort.runLength * 0.44), aimY: 0.65 },
      { x: -104, z: Math.round(resort.runLength * 0.74), aimY: 0.70 },
      { x: 103, z: 165, aimY: 0.75 },
      { x: 103, z: Math.round(resort.runLength * 0.56), aimY: 0.68 }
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

  // EPIC REALISTIC LAYERED ALPINE MOUNTAIN RANGES (High-detail jagged ridges, snow couloirs & cliff strata!)
  _buildRealisticMountainRange(resort) {
    const th = resort.theme;
    const endZ = resort.runLength;
    const endY = this.baseSlopeY(0, endZ);

    const rockCol = new THREE.Color(th.mountainColor);
    const darkRock = rockCol.clone().multiplyScalar(0.46);
    const snowCol = new THREE.Color(th.peakSnow);
    const glacierBlue = new THREE.Color('#b6e0ff');
    const forestCol = new THREE.Color(th.treeColor).lerp(rockCol, 0.32);

    const buildRangeStrip = (cx, cy, cz, width, depth, maxHeight, seedOffset, rotY = 0, spireBoost = 1.0) => {
      const segX = 96;
      const segZ = 42;
      const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const lz = pos.getZ(i);
        const nx = lx / (width * 0.5);
        const nz = lz / (depth * 0.5);

        const edgeEnv = Math.max(0, 1 - nx * nx * 0.68) * Math.max(0, 1 - nz * nz * 0.90);
        const ridge = ridgedFBM(lx * 0.0034 + seedOffset, lz * 0.0034 + seedOffset * 1.7, 6);
        const detail = ridgedFBM(lx * 0.012 + seedOffset * 3, lz * 0.012, 3) * 0.25;

        let signature = 0;
        if (spireBoost > 1.0) {
          const d1 = Math.hypot((lx - 80) * 0.0085, lz * 0.012);
          const d2 = Math.hypot((lx + 150) * 0.0078, (lz - 30) * 0.012);
          signature = (Math.exp(-d1 * d1 * 2.2) * 260 + Math.exp(-d2 * d2 * 2.0) * 220) * spireBoost;
        }

        const h = Math.pow(ridge + detail, 1.42) * maxHeight * edgeEnv + signature * Math.max(0, 1 - nz * nz);
        pos.setY(i, h - 85);
      }
      geo.computeVertexNormals();

      const norm = geo.attributes.normal;
      const cols = new Float32Array(pos.count * 3);
      const c = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const hy = pos.getY(i) + 85;
        const ny = norm.getY(i);
        const nxNorm = norm.getX(i);
        // Steep craggy cliffs expose layered dark granite/limestone; ledges & couloirs hold gleaming snow!
        const rockFactor = smoothstep(0.78, 0.44, ny);
        const highSnow = smoothstep(38, 200, hy);

        c.copy(forestCol).lerp(snowCol, highSnow);
        // Cool glacial tint on shaded facets
        if (nxNorm < -0.15 && hy > 120) c.lerp(glacierBlue, 0.22);
        const cliffTone = darkRock.clone().lerp(rockCol, Math.min(1, hy / 280));
        c.lerp(cliffTone, rockFactor * 0.90);

        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const rockTex = createRockTexture();
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: rockTex,
        bumpMap: rockTex,
        bumpScale: 3.2,
        roughness: 0.90,
        metalness: 0.04,
        flatShading: true
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, cy, cz);
      mesh.rotation.y = rotY;
      this.group.add(mesh);
    };

    const spireBoost = th.mountainStyle === 'tour_dai' ? 1.15 : 0;
    const heroHeight = th.mountainStyle === 'glacier_4000m' ? 740 : 580;

    buildRangeStrip(0, endY - 15, endZ + 520, 2600, 650, heroHeight, 1.3, 0, spireBoost);
    buildRangeStrip(40, endY + 25, endZ + 1020, 3500, 820, heroHeight * 1.28, 7.9, 0, 0);
    // Closer flanking valley crags & snow buttresses framing both mountain ridges!
    buildRangeStrip(-340, endY * 0.44 + 8, endZ * 0.5, 1300, 240, 250, 2.1, Math.PI * 0.5, 0);
    buildRangeStrip(340, endY * 0.44 + 8, endZ * 0.5, 1300, 240, 265, 4.3, -Math.PI * 0.5, 0);
    buildRangeStrip(-560, endY * 0.48, endZ * 0.5, 1850, 560, 510, 3.7, Math.PI * 0.5, 0);
    buildRangeStrip(560, endY * 0.48, endZ * 0.5, 1850, 560, 530, 5.4, -Math.PI * 0.5, 0);
    buildRangeStrip(0, 25, -490, 2400, 560, 450, 9.2, Math.PI, 0);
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

  // Realistic 7-Whorl Snow-Laden Alpine Spruce Forest (100% grounded inside terrain — ZERO floating trees!)
  _buildTreesAndFences(resort) {
    const density = resort.theme.treeDensity;
    const treePositions = [];
    const runLen = resort.runLength;

    const isClearOfFeatures = (x, z) => {
      // Strictly inside the sculpted terrain mesh bounds [-240..+240] x [-45..runLen+55] with safe margin!
      if (Math.abs(x) > 232 || z < -28 || z > runLen + 36) return false;
      // Keep base village plaza & summit drop-in clear
      if (z < 55 && Math.abs(x) < 185) return false;
      if (z > runLen - 55 && Math.abs(x) < 205) return false;
      // Keep main groomed Blue Piste, Terrain Park, Superpipe & Slalom Piste corridors clear
      if (x > -106 && x < 170) return false;
      // Keep Off-Piste central powder chute & cliff drops clear
      if (Math.abs(x + 158) < 15) return false;
      // Keep clear of Gondola & Lift cables/stations
      for (const k of ['chair', 'button', 'gondola', 'east']) {
        const l = resort.lifts[k];
        if (!l) continue;
        const t = Math.max(0, Math.min(1, ((z - l.botZ) * (l.topZ - l.botZ) + (x - l.botX) * (l.topX - l.botX)) / Math.max(1, (l.topZ - l.botZ) ** 2 + (l.topX - l.botX) ** 2)));
        const lx = l.botX + (l.topX - l.botX) * t;
        const lz = l.botZ + (l.topZ - l.botZ) * t;
        if (Math.hypot(x - lx, z - lz) < 10.5) return false;
      }
      // Keep clear of all jump & cliff footprints
      for (let j = 0; j < this.jumps.length; j++) {
        const jp = this.jumps[j];
        if (Math.abs(x - jp.cx) < jp.width * 0.65 + 4 && z > jp.zStart - 8 && z < jp.zEnd + 8) return false;
      }
      return true;
    };

    const totalCandidates = Math.floor(760 * density);
    for (let i = 0; i < totalCandidates; i++) {
      let x, z;
      const bucket = i % 6;
      if (bucket === 0 || bucket === 1) {
        // West Off-Piste Backcountry Spruce Glades (-116 to -212)
        x = -115 - ((i * 37 + (i >> 2) * 13) % 97);
        z = 65 + ((i * 97 + (i >> 1) * 17) % (runLen - 125));
      } else if (bucket === 2) {
        // East Off-Piste Tree Glades (+174 to +214)
        x = 174 + ((i * 29 + (i >> 2) * 11) % 40);
        z = 65 + ((i * 89 + (i >> 1) * 13) % (runLen - 125));
      } else if (bucket === 3) {
        // Scenic wooded ridge spur separating Blue Piste & West Off-Piste (-108..-114)
        x = -108 - ((i * 19) % 7);
        z = 70 + ((i * 71) % (runLen - 140));
      } else {
        // Dense alpine forest borders STRICTLY inside the terrain edges (±214 to ±232)!
        const side = i % 2 === 0 ? -1 : 1;
        x = side * (214 + ((i * 43 + (i >> 3) * 7) % 18));
        z = -20 + ((i * 83) % (runLen + 45));
      }

      if (!isClearOfFeatures(x, z)) continue;

      // Sample MINIMUM terrain height across the tree's root footprint so it NEVER floats on any slope!
      const yC = this.sampleSurface(x, z).y;
      const yMin = Math.min(
        yC,
        this.sampleSurface(x + 1.4, z).y,
        this.sampleSurface(x - 1.4, z).y,
        this.sampleSurface(x, z + 1.4).y,
        this.sampleSurface(x, z - 1.4).y
      );

      const s = 0.78 + ((i * 17) % 11) * 0.085;
      const leanX = (((i * 31) % 10) - 5) * 0.008;
      const leanZ = (((i * 23) % 10) - 5) * 0.008;
      treePositions.push({ x, y: yMin, z, s, rot: i * 1.37, leanX, leanZ });

      // Solid trunk collider for every skiable-zone tree!
      if (Math.abs(x) <= 216) {
        this.addCylCollider(x, z, 0.72 * s, 'Spruce Tree');
      }
    }

    const count = treePositions.length;
    if (count > 0) {
      // Tapered rough-bark trunk extending 2.4m BELOW ground origin (y = -2.4 .. +7.8) — 100% anchored!
      const trunkGeo = new THREE.CylinderGeometry(0.12, 0.44, 10.2, 8);
      trunkGeo.translate(0, 2.7, 0); // Bottom sits at y = -2.4, top at y = +7.8 inside canopy!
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
        // Slight organic horizontal stretch + height diversity per tree
        const sx = s * (0.92 + ((i * 13) % 5) * 0.045);
        const sy = s * (0.90 + ((i * 7) % 6) * 0.055);

        dummy.position.set(x, y, z);
        dummy.rotation.set(leanX, rot, leanZ);
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        canopies.setMatrixAt(i, dummy.matrix);

        // Subtle natural per-tree tone variation (lush dark vs sunlit frosty spruce)
        const v = 0.88 + ((i * 29) % 10) * 0.024;
        tint.setRGB(v, v, v);
        canopies.setColorAt(i, tint);
      });
      if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;

      this.group.add(trunks, canopies);
    }

    const fenceMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
    [-218, 218].forEach((fx) => {
      for (let z = 10; z < resort.runLength - 20; z += 44) {
        const y1 = this.baseSlopeY(fx, z);
        const y2 = this.baseSlopeY(fx, z + 42);
        const fence = new THREE.Mesh(new THREE.PlaneGeometry(42, 1.35), fenceMat);
        fence.position.set(fx, (y1 + y2) * 0.5 + 0.75, z + 21);
        fence.rotation.y = Math.PI / 2;
        fence.rotation.x = Math.atan2(y1 - y2, 42);
        this.group.add(fence);
      }
    });
  }

  _buildStadiumLights(resort) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    for (let z = 65; z < resort.runLength - 40; z += 135) {
      [-52, 86, 168].forEach((x) => {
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
      positions[i * 3 + 1] = Math.random() * 140 - 40;
      positions[i * 3 + 2] = Math.random() * resort.runLength;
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

    this.liftUnits.gondola.forEach((gc) => {
      const ph = (gc.phase + this.liftLoopTime * 0.85) % 1.0;
      const goingUp = ph < 0.5;
      const t = goingUp ? ph * 2.0 : 1 - (ph - 0.5) * 2.0;
      const res = this.getLiftPoint('gondola', t, goingUp ? 1 : -1);
      gc.mesh.position.set(res.pos.x, res.pos.y + 4.0, res.pos.z);
      gc.mesh.rotation.y = goingUp ? res.heading : res.heading + Math.PI;
      gc.mesh.rotation.z = Math.sin(this.liftLoopTime * 32 + gc.phase * 18) * 0.02;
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
        if (y < skierPos.y - 30) {
          x = skierPos.x + (Math.random() - 0.5) * 160;
          y = skierPos.y + 42 + Math.random() * 25;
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
