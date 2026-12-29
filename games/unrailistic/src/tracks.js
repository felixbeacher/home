import * as THREE from '../vendor/three.module.min.js';

// Persistent 3D Carved Snow Tracks Ribbon (Twin parallel ski tracks OR single carved snowboard trench!)

const MAX_SEGS = 1300; // ~650m+ of continuous snow tracks behind the rider!

export class SnowTracks {
  constructor(scene) {
    this.scene = scene;
    this.maxQuads = MAX_SEGS * 2; // Up to 2 parallel ribbons (left & right ski)
    this.vertCount = this.maxQuads * 6; // 2 tris per quad

    this.positions = new Float32Array(this.vertCount * 3);
    this.colors = new Float32Array(this.vertCount * 3);

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);

    this.quadIndex = 0;
    this.lastPos = null;
    this.lastRight = new THREE.Vector3();
    this.lastMode = 'ski';
    this.dirty = false;
  }

  clear() {
    this.positions.fill(0);
    this.colors.fill(0);
    this.quadIndex = 0;
    this.lastPos = null;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }

  breakTrack() {
    this.lastPos = null;
  }

  // Record a grounded snow track step
  record(pos, heading, isSnowboard, carveIntensity, isPowder, world) {
    const rightX = -Math.cos(heading);
    const rightZ = Math.sin(heading);

    if (!this.lastPos || this.lastMode !== (isSnowboard ? 'sb' : 'ski')) {
      this.lastPos = pos.clone();
      this.lastRight.set(rightX, 0, rightZ);
      this.lastMode = isSnowboard ? 'sb' : 'ski';
      return;
    }

    const dx = pos.x - this.lastPos.x;
    const dz = pos.z - this.lastPos.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < 0.42 * 0.42) return; // Sample every ~0.45m for silky-smooth curves!
    if (distSq > 9.0 * 9.0) {
      // Teleported / huge jump -> start fresh track
      this.lastPos.copy(pos);
      this.lastRight.set(rightX, 0, rightZ);
      return;
    }

    // Recessed alpine snow shadow tint (deeper cooler blue in powder or hard carves!)
    const depth = Math.min(1, 0.42 + carveIntensity * 0.35 + (isPowder ? 0.35 : 0));
    const rCol = 0.62 - depth * 0.24;
    const gCol = 0.76 - depth * 0.20;
    const bCol = 0.92 - depth * 0.12;

    if (isSnowboard) {
      // Single wide carved snowboard trench!
      const halfW = 0.14 + carveIntensity * 0.08 + (isPowder ? 0.07 : 0);
      this._pushRibbonQuad(
        this.lastPos, this.lastRight, 0,
        pos, { x: rightX, z: rightZ }, 0,
        halfW, rCol, gCol, bCol, world
      );
    } else {
      // Twin crisp parallel ski tracks!
      const halfW = 0.068 + carveIntensity * 0.032 + (isPowder ? 0.038 : 0);
      const spacing = 0.165;
      this._pushRibbonQuad(
        this.lastPos, this.lastRight, -spacing,
        pos, { x: rightX, z: rightZ }, -spacing,
        halfW, rCol, gCol, bCol, world
      );
      this._pushRibbonQuad(
        this.lastPos, this.lastRight, spacing,
        pos, { x: rightX, z: rightZ }, spacing,
        halfW, rCol, gCol, bCol, world
      );
    }

    this.lastPos.copy(pos);
    this.lastRight.set(rightX, 0, rightZ);
    this.dirty = true;
  }

  _pushRibbonQuad(p0, r0, off0, p1, r1, off1, halfW, cr, cg, cb, world) {
    const baseIdx = this.quadIndex * 18; // 6 verts * 3 floats
    this.quadIndex = (this.quadIndex + 1) % this.maxQuads;

    const ax = p0.x + r0.x * (off0 - halfW);
    const az = p0.z + r0.z * (off0 - halfW);
    const ay = world.sampleSurface(ax, az).y + 0.045;

    const bx = p0.x + r0.x * (off0 + halfW);
    const bz = p0.z + r0.z * (off0 + halfW);
    const by = world.sampleSurface(bx, bz).y + 0.045;

    const cx = p1.x + r1.x * (off1 - halfW);
    const cz = p1.z + r1.z * (off1 - halfW);
    const cy = world.sampleSurface(cx, cz).y + 0.045;

    const dx = p1.x + r1.x * (off1 + halfW);
    const dz = p1.z + r1.z * (off1 + halfW);
    const dy = world.sampleSurface(dx, dz).y + 0.045;

    const p = this.positions;
    const c = this.colors;

    // Tri 1: A, B, C
    p[baseIdx + 0] = ax; p[baseIdx + 1] = ay; p[baseIdx + 2] = az;
    p[baseIdx + 3] = bx; p[baseIdx + 4] = by; p[baseIdx + 5] = bz;
    p[baseIdx + 6] = cx; p[baseIdx + 7] = cy; p[baseIdx + 8] = cz;
    // Tri 2: B, D, C
    p[baseIdx + 9] = bx; p[baseIdx + 10] = by; p[baseIdx + 11] = bz;
    p[baseIdx + 12] = dx; p[baseIdx + 13] = dy; p[baseIdx + 14] = dz;
    p[baseIdx + 15] = cx; p[baseIdx + 16] = cy; p[baseIdx + 17] = cz;

    for (let k = 0; k < 6; k++) {
      c[baseIdx + k * 3 + 0] = cr;
      c[baseIdx + k * 3 + 1] = cg;
      c[baseIdx + k * 3 + 2] = cb;
    }
  }

  flush() {
    if (!this.dirty) return;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.dirty = false;
  }
}
