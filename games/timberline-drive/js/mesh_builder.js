// Timberline Drive - Procedural Low-Poly 3D Geometry & Customizable Vehicle Builder
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const M = T.Math;

  // Dynamic interleaved mesh accumulator: [px,py,pz, nx,ny,nz, r,g,b, spec,emissive,flag] = 12 floats/vert
  class MeshBuilder {
    constructor() {
      this.data = [];
    }

    pushTri(p0, p1, p2, col, mat, customNormal) {
      let nx, ny, nz;
      if (customNormal) {
        nx = customNormal[0]; ny = customNormal[1]; nz = customNormal[2];
      } else {
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
        const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        nx = uy * vz - uz * vy;
        ny = uz * vx - ux * vz;
        nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz);
        if (len < 1e-8) return;
        nx /= len; ny /= len; nz /= len;
      }
      const r = col[0], g = col[1], b = col[2];
      const sp = mat ? mat[0] : 0.2;
      const em = mat ? mat[1] : 0.0;
      const fl = mat ? mat[2] : 0.0;
      const d = this.data;
      d.push(
        p0[0], p0[1], p0[2], nx, ny, nz, r, g, b, sp, em, fl,
        p1[0], p1[1], p1[2], nx, ny, nz, r, g, b, sp, em, fl,
        p2[0], p2[1], p2[2], nx, ny, nz, r, g, b, sp, em, fl
      );
    }

    // Quad wound CCW looking from outside (a -> b -> c, a -> c -> d)
    pushQuad(a, b, c, d, col, mat) {
      this.pushTri(a, b, c, col, mat);
      this.pushTri(a, c, d, col, mat);
    }

    // Sculpted 8-vertex hexahedron / tapered prism
    // bottom face at y0: x in [bx0,bx1], z in [bz0,bz1]
    // top face at y1: x in [tx0,tx1], z in [tz0,tz1]
    addFrustumBox(bx0, bx1, bz0, bz1, y0, tx0, tx1, tz0, tz1, y1, col, mat) {
      const b00 = [bx0, y0, bz0];
      const b10 = [bx1, y0, bz0];
      const b11 = [bx1, y0, bz1];
      const b01 = [bx0, y0, bz1];

      const t00 = [tx0, y1, tz0];
      const t10 = [tx1, y1, tz0];
      const t11 = [tx1, y1, tz1];
      const t01 = [tx0, y1, tz1];

      // Outward CCW faces (verified right-handed: +X left, +Y up, +Z front)
      // Top (+Y): t00 -> t01 -> t11 -> t10
      this.pushQuad(t00, t01, t11, t10, col, mat);
      // Bottom (-Y): b00 -> b10 -> b11 -> b01
      this.pushQuad(b00, b10, b11, b01, col, mat);
      // Front (+Z): b01 -> b11 -> t11 -> t01
      this.pushQuad(b01, b11, t11, t01, col, mat);
      // Back (-Z): b10 -> b00 -> t00 -> t10
      this.pushQuad(b10, b00, t00, t10, col, mat);
      // Left (+X): b11 -> b10 -> t10 -> t11
      this.pushQuad(b11, b10, t10, t11, col, mat);
      // Right (-X): b00 -> b01 -> t01 -> t00
      this.pushQuad(b00, b01, t01, t00, col, mat);
    }

    // Centered axis-aligned box
    addBox(cx, cy, cz, sx, sy, sz, col, mat) {
      const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
      this.addFrustumBox(
        cx - hx, cx + hx, cz - hz, cz + hz, cy - hy,
        cx - hx, cx + hx, cz - hz, cz + hz, cy + hy,
        col, mat
      );
    }

    // Tapered box helper (center bottom at y0, height h)
    addTaperBox(cx, y0, cz, sx, h, sz, topScaleX, topScaleZ, topShiftZ, col, mat) {
      const hx = sx * 0.5, hz = sz * 0.5;
      const thx = hx * (topScaleX !== undefined ? topScaleX : 1);
      const thz = hz * (topScaleZ !== undefined ? topScaleZ : 1);
      const szOff = topShiftZ || 0;
      this.addFrustumBox(
        cx - hx, cx + hx, cz - hz, cz + hz, y0,
        cx - thx, cx + thx, cz + szOff - thz, cz + szOff + thz, y0 + h,
        col, mat
      );
    }

    // Cylinder / Cone along axis 'x', 'y', or 'z'
    addCylinder(cx, cy, cz, r0, r1, len, segs, axis, col, mat, cap0, cap1) {
      const half = len * 0.5;
      const c0 = cap0 !== undefined ? cap0 : true;
      const c1 = cap1 !== undefined ? cap1 : true;
      const ring0 = [];
      const ring1 = [];

      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * M.TWO_PI;
        const ca = Math.cos(a), sa = Math.sin(a);
        if (axis === 'y') {
          ring0.push([cx + ca * r0, cy - half, cz + sa * r0]);
          ring1.push([cx + ca * r1, cy + half, cz + sa * r1]);
        } else if (axis === 'x') {
          ring0.push([cx - half, cy + ca * r0, cz + sa * r0]);
          ring1.push([cx + half, cy + ca * r1, cz + sa * r1]);
        } else {
          ring0.push([cx + ca * r0, cy + sa * r0, cz - half]);
          ring1.push([cx + ca * r1, cy + sa * r1, cz + half]);
        }
      }

      const center0 = axis === 'y' ? [cx, cy - half, cz]
        : axis === 'x' ? [cx - half, cy, cz] : [cx, cy, cz - half];
      const center1 = axis === 'y' ? [cx, cy + half, cz]
        : axis === 'x' ? [cx + half, cy, cz] : [cx, cy, cz + half];

      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        // Outward winding depends on axis orientation
        if (axis === 'y') {
          // ring goes +X -> +Z, outward normal points radially out
          this.pushQuad(ring0[j], ring0[i], ring1[i], ring1[j], col, mat);
          if (c0 && r0 > 1e-4) this.pushTri(center0, ring0[i], ring0[j], col, mat);
          if (c1 && r1 > 1e-4) this.pushTri(center1, ring1[j], ring1[i], col, mat);
        } else if (axis === 'x') {
          this.pushQuad(ring0[i], ring0[j], ring1[j], ring1[i], col, mat);
          if (c0 && r0 > 1e-4) this.pushTri(center0, ring0[j], ring0[i], col, mat);
          if (c1 && r1 > 1e-4) this.pushTri(center1, ring1[i], ring1[j], col, mat);
        } else {
          this.pushQuad(ring0[i], ring0[j], ring1[j], ring1[i], col, mat);
          if (c0 && r0 > 1e-4) this.pushTri(center0, ring0[j], ring0[i], col, mat);
          if (c1 && r1 > 1e-4) this.pushTri(center1, ring1[i], ring1[j], col, mat);
        }
      }
    }

    // 3D cylindrical tube connecting two arbitrary points p0 -> p1
    addTube(p0, p1, r0, r1, segs, col, mat) {
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
      const len = Math.hypot(dx, dy, dz);
      if (len < 1e-5) return;
      const dir = [dx / len, dy / len, dz / len];
      const ref = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const u = M.v3Norm(M.v3Cross(ref, dir));
      const v = M.v3Cross(dir, u);

      const ring0 = [];
      const ring1 = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * M.TWO_PI;
        const ca = Math.cos(a), sa = Math.sin(a);
        const ox = u[0] * ca + v[0] * sa;
        const oy = u[1] * ca + v[1] * sa;
        const oz = u[2] * ca + v[2] * sa;
        ring0.push([p0[0] + ox * r0, p0[1] + oy * r0, p0[2] + oz * r0]);
        ring1.push([p1[0] + ox * r1, p1[1] + oy * r1, p1[2] + oz * r1]);
      }
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        this.pushQuad(ring0[i], ring0[j], ring1[j], ring1[i], col, mat);
      }
      if (r0 > 1e-4) {
        for (let i = 0; i < segs; i++) {
          this.pushTri(p0, ring0[(i + 1) % segs], ring0[i], col, mat);
        }
      }
      if (r1 > 1e-4) {
        for (let i = 0; i < segs; i++) {
          this.pushTri(p1, ring1[i], ring1[(i + 1) % segs], col, mat);
        }
      }
    }

    // Low-poly rock / boulder / bush icosahedron-like faceted blob
    addRock(cx, cy, cz, rx, ry, rz, seed, col, mat) {
      const rng = M.createRNG(seed);
      const lat = 4, lon = 6;
      const rings = [];
      for (let i = 0; i <= lat; i++) {
        const phi = (i / lat) * M.PI;
        const ring = [];
        for (let j = 0; j < lon; j++) {
          const theta = (j / lon) * M.TWO_PI;
          const jitter = (i === 0 || i === lat) ? 0.92 : (0.76 + rng() * 0.42);
          const x = cx + Math.sin(phi) * Math.cos(theta) * rx * jitter;
          const y = cy + Math.cos(phi) * ry * jitter;
          const z = cz + Math.sin(phi) * Math.sin(theta) * rz * jitter;
          ring.push([x, y, z]);
        }
        rings.push(ring);
      }
      // Make poles coherent
      const topPole = [cx, cy + ry * 0.92, cz];
      const botPole = [cx, cy - ry * 0.85, cz];
      for (let j = 0; j < lon; j++) {
        const jn = (j + 1) % lon;
        this.pushTri(topPole, rings[1][jn], rings[1][j], col, mat);
        for (let i = 1; i < lat - 1; i++) {
          this.pushQuad(rings[i][j], rings[i][jn], rings[i + 1][jn], rings[i + 1][j], col, mat);
        }
        this.pushTri(botPole, rings[lat - 1][j], rings[lat - 1][jn], col, mat);
      }
    }

    toFloat32Array() {
      return new Float32Array(this.data);
    }

    vertexCount() {
      return this.data.length / 12;
    }
  }

  // =========================================================================
  // PROCEDURAL 3D WHEEL BUILDER
  // =========================================================================
  function buildWheelGeometry(stats, cfg) {
    const mb = new MeshBuilder();
    const r = stats.wheelRadius;
    const w = stats.wheelWidth;
    const rimR = r * (cfg.vehicleId === 'monster' ? 0.50 : 0.62);
    const tireCol = [0.13, 0.14, 0.15];
    const treadCol = [0.09, 0.10, 0.11];
    const rimCol = M.hexToRgb(cfg.rimColor || '#d8dee9');
    const accentCol = M.hexToRgb(cfg.accentColor || '#f59f00');
    const darkMetal = [0.18, 0.20, 0.23];
    const segs = 16;

    // Tire outer rubber cylinder + beveled sidewall shoulders
    mb.addCylinder(0, 0, 0, r * 0.97, r * 0.97, w * 0.86, segs, 'x', tireCol, [0.12, 0, 0], true, true);
    mb.addCylinder(w * 0.44, 0, 0, r * 0.94, r * 0.84, w * 0.14, segs, 'x', tireCol, [0.15, 0, 0], false, true);
    mb.addCylinder(-w * 0.44, 0, 0, r * 0.84, r * 0.94, w * 0.14, segs, 'x', tireCol, [0.15, 0, 0], true, false);

    // Chunky 3D tire tread blocks (extra aggressive on monster/SUV/buggy/large tires)
    const lugCount = r > 0.65 ? 14 : 12;
    const lugH = r > 0.62 ? r * 0.085 : r * 0.04;
    const lugThick = (M.TWO_PI * r / lugCount) * 0.46;
    for (let i = 0; i < lugCount; i++) {
      const a = (i / lugCount) * M.TWO_PI;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rr = r * 0.96 + lugH * 0.45;
      const cy = ca * rr;
      const cz = sa * rr;
      // Tangent bar aligned around the tire
      const p0 = [-w * 0.43, cy - sa * lugThick * 0.25, cz + ca * lugThick * 0.25];
      const p1 = [w * 0.43, cy + sa * lugThick * 0.25, cz - ca * lugThick * 0.25];
      mb.addTube(p0, p1, lugH * 0.72, lugH * 0.72, 4, treadCol, [0.08, 0, 0]);
    }

    // Rim inner dish (both sides so left & right wheels both show crisp rim faces!)
    const rimMat = [0.75, 0, 0];
    mb.addCylinder(0, 0, 0, rimR, rimR, w * 0.98, 12, 'x', darkMetal, [0.35, 0, 0], true, true);
    // Outer rim lip rings
    mb.addCylinder(w * 0.49, 0, 0, rimR * 1.02, rimR * 1.02, w * 0.08, 14, 'x', rimCol, rimMat, true, true);
    mb.addCylinder(-w * 0.49, 0, 0, rimR * 1.02, rimR * 1.02, w * 0.08, 14, 'x', rimCol, rimMat, true, true);
    // Recessed dark center drum
    mb.addCylinder(w * 0.48, 0, 0, rimR * 0.84, rimR * 0.84, w * 0.09, 12, 'x', darkMetal, [0.25, 0, 0], true, true);
    mb.addCylinder(-w * 0.48, 0, 0, rimR * 0.84, rimR * 0.84, w * 0.09, 12, 'x', darkMetal, [0.25, 0, 0], true, true);

    const style = cfg.rimStyle || 'sport5';
    const spokeX = w * 0.525;

    for (const side of [1, -1]) {
      const sx = side * spokeX;
      // Hub center cap
      mb.addCylinder(sx, 0, 0, rimR * 0.24, rimR * 0.24, w * 0.08, 8, 'x', accentCol, [0.7, 0, 0], true, true);

      if (style === 'sport5') {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * M.TWO_PI;
          const p0 = [sx, Math.cos(a) * rimR * 0.18, Math.sin(a) * rimR * 0.18];
          const p1 = [sx, Math.cos(a) * rimR * 0.90, Math.sin(a) * rimR * 0.90];
          mb.addTube(p0, p1, rimR * 0.11, rimR * 0.085, 5, rimCol, rimMat);
        }
      } else if (style === 'mesh') {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * M.TWO_PI;
          const p0 = [sx, Math.cos(a) * rimR * 0.18, Math.sin(a) * rimR * 0.18];
          const p1 = [sx, Math.cos(a + 0.18) * rimR * 0.90, Math.sin(a + 0.18) * rimR * 0.90];
          mb.addTube(p0, p1, rimR * 0.068, rimR * 0.062, 4, rimCol, rimMat);
        }
      } else if (style === 'beadlock') {
        // Thick 6-spoke + outer beadlock ring bolts in accent color
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * M.TWO_PI;
          const p0 = [sx, Math.cos(a) * rimR * 0.20, Math.sin(a) * rimR * 0.20];
          const p1 = [sx, Math.cos(a) * rimR * 0.85, Math.sin(a) * rimR * 0.85];
          mb.addTube(p0, p1, rimR * 0.12, rimR * 0.11, 5, rimCol, rimMat);
        }
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * M.TWO_PI;
          mb.addBox(sx + side * 0.02, Math.cos(a) * rimR * 0.94, Math.sin(a) * rimR * 0.94, 0.04, rimR * 0.09, rimR * 0.09, accentCol, [0.8, 0, 0]);
        }
      } else {
        // Heavy solid steelie disc with lug nuts
        mb.addCylinder(sx - side * 0.01, 0, 0, rimR * 0.86, rimR * 0.86, w * 0.05, 12, 'x', rimCol, [0.45, 0, 0], true, true);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * M.TWO_PI;
          mb.addBox(sx + side * 0.025, Math.cos(a) * rimR * 0.42, Math.sin(a) * rimR * 0.42, 0.04, rimR * 0.10, rimR * 0.10, darkMetal, [0.6, 0, 0]);
        }
      }
    }

    return mb.toFloat32Array();
  }

  // =========================================================================
  // PROCEDURAL 3D VEHICLE CHASSIS + CUSTOM ACCESSORIES BUILDER
  // =========================================================================
  function buildCarGeometry(cfg, stats) {
    const mb = new MeshBuilder();

    const paint = M.hexToRgb(cfg.primaryColor || '#e03131');
    const accent = M.hexToRgb(cfg.accentColor || '#f59f00');
    const dark = [0.14, 0.15, 0.17];
    const chassisMetal = [0.22, 0.24, 0.27];
    const chrome = [0.84, 0.87, 0.90];
    const woodCrate = [0.58, 0.39, 0.21];

    const tintMap = {
      clear: [0.58, 0.74, 0.86],
      smoke: [0.20, 0.26, 0.32],
      limo:  [0.08, 0.10, 0.13],
      amber: [0.66, 0.44, 0.16]
    };
    const glassCol = tintMap[cfg.tint || 'smoke'] || tintMap.smoke;

    // Material flags: flag=1 tells fragment shader to apply Finish (Gloss/Matte/Pearl/Chrome) & Livery!
    const paintMat = [0.65, 0.0, 1.0];
    const accentMat = [0.55, 0.0, 0.0];
    const glassMat = [0.95, 0.05, 0.0];
    const metalMat = [0.45, 0.0, 0.0];
    const chromeMat = [0.98, 0.0, 0.0];
    const headLightMat = [0.5, 1.15, 0.0];
    const tailLightMat = [0.4, 0.95, 0.0];
    const headLightCol = [1.0, 0.97, 0.84];
    const tailLightCol = [1.0, 0.14, 0.10];

    const wheelR = stats.wheelRadius;
    const trackH = stats.trackHalf;
    const wbH = stats.wheelbaseHalf;
    // Base bottom height of vehicle body above ground
    const baseY = wheelR * 0.62 + stats.bodyLift;

    // Anchor descriptors populated by each vehicle class for clean accessory attachment!
    const anchors = {
      bodyW: stats.bodyWidth,
      frontZ: 2.2,
      frontY: baseY + 0.35,
      rearZ: -2.2,
      rearY: baseY + 0.45,
      hoodTopY: baseY + 0.75,
      hoodZ: 1.25,
      roofY: baseY + 1.45,
      roofZ: -0.1,
      roofLen: 1.4,
      roofW: 1.45,
      spoilerY: baseY + 0.85,
      spoilerZ: -2.05,
      spoilerW: 1.85,
      exhaustY: baseY + 0.20,
      exhaustZ: -2.25
    };

    // --- UNDERBODY AXLES, DRIVESHAFTS & SUSPENSION STRUTS ---
    // Visible ladder frame + coilover shocks that stretch automatically with Lift Kit!
    const axleY = wheelR;
    mb.addBox(0, baseY - 0.06, 0, stats.bodyWidth * 0.46, 0.16, wbH * 2.15, chassisMetal, metalMat);
    // Front & rear axles
    mb.addCylinder(0, axleY, wbH, 0.075, 0.075, trackH * 1.92, 8, 'x', chassisMetal, metalMat);
    mb.addCylinder(0, axleY, -wbH, 0.075, 0.075, trackH * 1.92, 8, 'x', chassisMetal, metalMat);
    // Differential pumpkins
    mb.addBox(0, axleY, wbH, 0.28, 0.24, 0.26, dark, metalMat);
    mb.addBox(0, axleY, -wbH, 0.28, 0.24, 0.26, dark, metalMat);
    // Driveshaft connecting differentials to transfer case
    mb.addTube([0, axleY + 0.04, wbH], [0, baseY - 0.08, 0], 0.045, 0.045, 6, chrome, chromeMat);
    mb.addTube([0, axleY + 0.04, -wbH], [0, baseY - 0.08, 0], 0.045, 0.045, 6, chrome, chromeMat);

    // 4 Angled Coilover Shocks + colored springs connecting axles to lifted body!
    for (const sx of [1, -1]) {
      for (const sz of [1, -1]) {
        const axP = [sx * (trackH * 0.72), axleY + 0.06, sz * wbH];
        const chP = [sx * (stats.bodyWidth * 0.36), baseY + 0.08, sz * (wbH * 0.88)];
        mb.addTube(axP, chP, 0.045, 0.045, 6, chrome, chromeMat);
        // Colored coilover spring sleeve in middle of shock
        const mid0 = M.v3Add(M.v3Scale(axP, 0.68), M.v3Scale(chP, 0.32));
        const mid1 = M.v3Add(M.v3Scale(axP, 0.22), M.v3Scale(chP, 0.78));
        mb.addTube(mid0, mid1, 0.085, 0.085, 6, accent, accentMat);
        // Heavy suspension trailing arm links (super cool on lifted trucks!)
        mb.addTube([sx * trackH * 0.58, axleY - 0.04, sz * wbH], [sx * stats.bodyWidth * 0.28, baseY - 0.12, sz * wbH * 0.32], 0.04, 0.04, 5, dark, metalMat);
      }
    }

    // Helper: sculpted cab with exact flush front/rear windshields, side windows & real body A/C pillars!
    const addCabWithGlass = (y0, cz, cw, ch, clen, topSX, topSZ, topShiftZ) => {
      mb.addTaperBox(0, y0, cz, cw, ch, clen, topSX, topSZ, topShiftZ, paint, paintMat);
      const t0 = 0.12, t1 = 0.86;
      const gy0 = y0 + ch * t0, gy1 = y0 + ch * t1;
      const w0 = M.lerp(cw, cw * topSX, t0), w1 = M.lerp(cw, cw * topSX, t1);
      const l0 = M.lerp(clen, clen * topSZ, t0), l1 = M.lerp(clen, clen * topSZ, t1);
      const z0 = cz + topShiftZ * t0, z1 = cz + topShiftZ * t1;
      // Front & rear windshields (leaves body-colored A/C corner pillars!)
      mb.addFrustumBox(
        -w0 * 0.41, w0 * 0.41, z0 - l0 * 0.5 - 0.048, z0 + l0 * 0.5 + 0.048, gy0,
        -w1 * 0.41, w1 * 0.41, z1 - l1 * 0.5 - 0.048, z1 + l1 * 0.5 + 0.048, gy1,
        glassCol, glassMat
      );
      // Left & right side windows
      mb.addFrustumBox(
        -w0 * 0.5 - 0.048, w0 * 0.5 + 0.048, z0 - l0 * 0.39, z0 + l0 * 0.39, gy0,
        -w1 * 0.5 - 0.048, w1 * 0.5 + 0.048, z1 - l1 * 0.39, z1 + l1 * 0.39, gy1,
        glassCol, glassMat
      );
    };

    // --- VEHICLE-SPECIFIC 3D CHASSIS SCULPTING ---
    const vid = cfg.vehicleId;

    if (vid === 'monster') {
      // TITAN CRUSHER: Massive lifted classic pickup body
      const w = 2.08;
      // Lower body tub
      mb.addTaperBox(0, baseY, 0.05, w, 0.68, 4.45, 0.96, 0.97, -0.02, paint, paintMat);
      // Raised hood cowl
      mb.addTaperBox(0, baseY + 0.66, 1.32, w * 0.92, 0.14, 1.58, 0.86, 0.90, -0.04, paint, paintMat);
      // Pickup Cab with crisp windshield, rear glass, side windows & pillars
      addCabWithGlass(baseY + 0.66, 0.02, w * 0.90, 0.78, 1.48, 0.84, 0.76, -0.10);
      // Recessed dark pickup cargo bed floor
      mb.addBox(0, baseY + 0.60, -1.42, w * 0.76, 0.14, 1.42, dark, [0.15, 0, 0]);
      // Pickup bed side walls
      mb.addBox(w * 0.44, baseY + 0.72, -1.42, 0.16, 0.24, 1.50, paint, paintMat);
      mb.addBox(-w * 0.44, baseY + 0.72, -1.42, 0.16, 0.24, 1.50, paint, paintMat);
      mb.addBox(0, baseY + 0.72, -2.12, w * 0.94, 0.24, 0.14, paint, paintMat);
      // Heavy wide fender arches
      for (const sx of [1, -1]) {
        mb.addBox(sx * (w * 0.51), baseY + 0.28, 1.55, 0.18, 0.30, 1.12, dark, metalMat);
        mb.addBox(sx * (w * 0.51), baseY + 0.28, -1.45, 0.18, 0.30, 1.12, dark, metalMat);
      }
      // Chrome truck grille & square quad headlights
      mb.addBox(0, baseY + 0.36, 2.27, w * 0.82, 0.34, 0.08, chrome, chromeMat);
      mb.addBox(0, baseY + 0.36, 2.30, w * 0.56, 0.24, 0.05, dark, metalMat);
      mb.addBox(0.72, baseY + 0.40, 2.29, 0.34, 0.18, 0.08, headLightCol, headLightMat);
      mb.addBox(-0.72, baseY + 0.40, 2.29, 0.34, 0.18, 0.08, headLightCol, headLightMat);
      // Rear taillights
      mb.addBox(0.84, baseY + 0.46, -2.20, 0.22, 0.32, 0.08, tailLightCol, tailLightMat);
      mb.addBox(-0.84, baseY + 0.46, -2.20, 0.22, 0.32, 0.08, tailLightCol, tailLightMat);
      // Side running boards
      mb.addBox(w * 0.52, baseY - 0.12, 0.0, 0.16, 0.07, 1.75, chrome, chromeMat);
      mb.addBox(-w * 0.52, baseY - 0.12, 0.0, 0.16, 0.07, 1.75, chrome, chromeMat);

      anchors.bodyW = w;
      anchors.frontZ = 2.32; anchors.frontY = baseY + 0.20;
      anchors.rearZ = -2.22; anchors.rearY = baseY + 0.25;
      anchors.hoodTopY = baseY + 0.80; anchors.hoodZ = 1.32;
      anchors.roofY = baseY + 1.44; anchors.roofZ = -0.06; anchors.roofLen = 1.15; anchors.roofW = 1.52;
      anchors.spoilerY = baseY + 0.84; anchors.spoilerZ = -2.10; anchors.spoilerW = 1.92;
      anchors.exhaustY = baseY + 0.16; anchors.exhaustZ = -2.22;

    } else if (vid === 'sports') {
      // APEX GT: Sleek low-slung aerodynamic supercar wedge
      const w = 2.08;
      // Low sculpted wedge body
      mb.addTaperBox(0, baseY + 0.02, 0.0, w, 0.48, 4.42, 0.94, 0.94, -0.06, paint, paintMat);
      // Sloped aero front nose
      mb.addFrustumBox(-w * 0.48, w * 0.48, 1.25, 2.26, baseY + 0.04,
        -w * 0.44, w * 0.44, 1.20, 2.18, baseY + 0.42, paint, paintMat);
      // Muscular rear haunches
      mb.addTaperBox(0, baseY + 0.44, -1.25, w * 0.98, 0.20, 1.65, 0.88, 0.88, 0.05, paint, paintMat);
      // Teardrop canopy cabin (heavily raked windshield + fastback rear!)
      addCabWithGlass(baseY + 0.48, -0.16, w * 0.80, 0.50, 2.04, 0.75, 0.38, -0.04);
      // Side intake air scoops
      for (const sx of [1, -1]) {
        mb.addBox(sx * (w * 0.49), baseY + 0.28, -0.52, 0.10, 0.24, 0.62, dark, [0.15, 0, 0]);
        // Side aero mirrors
        mb.addBox(sx * (w * 0.48), baseY + 0.60, 0.50, 0.18, 0.10, 0.14, accent, accentMat);
      }
      // Aggressive LED slash headlights
      mb.addBox(0.68, baseY + 0.32, 2.22, 0.42, 0.10, 0.12, headLightCol, headLightMat);
      mb.addBox(-0.68, baseY + 0.32, 2.22, 0.42, 0.10, 0.12, headLightCol, headLightMat);
      // Front radiator grille
      mb.addBox(0, baseY + 0.16, 2.26, 1.18, 0.16, 0.06, dark, metalMat);
      // Full-width cyber taillight bar + rear diffuser
      mb.addBox(0, baseY + 0.42, -2.20, w * 0.86, 0.11, 0.07, tailLightCol, tailLightMat);
      mb.addBox(0, baseY + 0.12, -2.20, w * 0.78, 0.18, 0.12, dark, metalMat);
      // Engine louvers on fastback deck
      for (let i = 0; i < 3; i++) {
        mb.addBox(0, baseY + 0.65, -1.05 - i * 0.22, 0.78, 0.04, 0.12, dark, metalMat);
      }

      anchors.bodyW = w;
      anchors.frontZ = 2.28; anchors.frontY = baseY + 0.10;
      anchors.rearZ = -2.22; anchors.rearY = baseY + 0.16;
      anchors.hoodTopY = baseY + 0.46; anchors.hoodZ = 1.40;
      anchors.roofY = baseY + 0.98; anchors.roofZ = -0.20; anchors.roofLen = 0.74; anchors.roofW = 1.16;
      anchors.spoilerY = baseY + 0.62; anchors.spoilerZ = -2.02; anchors.spoilerW = 1.98;
      anchors.exhaustY = baseY + 0.14; anchors.exhaustZ = -2.24;

    } else if (vid === 'rally') {
      // STRATOS RS: Widebody Group-B Rally Legend
      const w = 1.98;
      // Boxy widebody lower shell
      mb.addTaperBox(0, baseY, 0.0, w, 0.56, 4.10, 0.96, 0.96, -0.02, paint, paintMat);
      // Flared box wheel arches!
      for (const sx of [1, -1]) {
        mb.addBox(sx * (w * 0.50), baseY + 0.22, 1.38, 0.16, 0.34, 0.95, paint, paintMat);
        mb.addBox(sx * (w * 0.50), baseY + 0.22, -1.38, 0.16, 0.34, 0.95, paint, paintMat);
        // Classic rally mudflaps in accent color!
        mb.addBox(sx * (w * 0.45), baseY - 0.12, -1.86, 0.34, 0.28, 0.04, accent, accentMat);
        mb.addBox(sx * (w * 0.45), baseY - 0.12, 0.90, 0.30, 0.24, 0.04, accent, accentMat);
      }
      // Greenhouse hatchback cabin
      addCabWithGlass(baseY + 0.54, -0.26, w * 0.86, 0.62, 2.02, 0.82, 0.76, -0.14);
      // Hood power vent
      mb.addBox(0, baseY + 0.57, 1.25, 0.68, 0.07, 0.48, dark, metalMat);
      // Quad Rally Fog Lamp Pod on nose!
      mb.addBox(0, baseY + 0.34, 2.07, 1.56, 0.22, 0.08, dark, metalMat);
      for (const lx of [-0.64, -0.22, 0.22, 0.64]) {
        mb.addCylinder(lx, baseY + 0.36, 2.11, 0.12, 0.12, 0.08, 10, 'z', headLightCol, headLightMat);
      }
      // Taillights
      mb.addBox(0.68, baseY + 0.36, -2.06, 0.42, 0.18, 0.07, tailLightCol, tailLightMat);
      mb.addBox(-0.68, baseY + 0.36, -2.06, 0.42, 0.18, 0.07, tailLightCol, tailLightMat);

      anchors.bodyW = w;
      anchors.frontZ = 2.10; anchors.frontY = baseY + 0.14;
      anchors.rearZ = -2.08; anchors.rearY = baseY + 0.18;
      anchors.hoodTopY = baseY + 0.58; anchors.hoodZ = 1.28;
      anchors.roofY = baseY + 1.16; anchors.roofZ = -0.38; anchors.roofLen = 1.48; anchors.roofW = 1.38;
      anchors.spoilerY = baseY + 1.14; anchors.spoilerZ = -1.68; anchors.spoilerW = 1.76;
      anchors.exhaustY = baseY + 0.14; anchors.exhaustZ = -2.08;

    } else if (vid === 'suv') {
      // TIMBERLANDER 4x4: Iconic boxy expedition off-roader (Defender / Wrangler spirit)
      const w = 2.00;
      // Boxy rugged lower body
      mb.addTaperBox(0, baseY, 0.0, w, 0.66, 4.38, 0.98, 0.98, 0.0, paint, paintMat);
      // Tall upright expedition cabin all the way to the rear
      addCabWithGlass(baseY + 0.64, -0.42, w * 0.92, 0.86, 2.75, 0.92, 0.94, -0.05);
      // Black rugged wheel arch flares & rock sliders
      for (const sx of [1, -1]) {
        mb.addBox(sx * (w * 0.51), baseY + 0.24, 1.50, 0.16, 0.28, 1.05, dark, metalMat);
        mb.addBox(sx * (w * 0.51), baseY + 0.24, -1.50, 0.16, 0.28, 1.05, dark, metalMat);
        mb.addBox(sx * (w * 0.50), baseY - 0.04, 0.0, 0.14, 0.09, 1.85, dark, metalMat);
      }
      // Classic slatted 4x4 grille + round retro headlights
      mb.addBox(0, baseY + 0.36, 2.20, w * 0.78, 0.34, 0.07, dark, metalMat);
      for (let i = -2; i <= 2; i++) {
        mb.addBox(i * 0.18, baseY + 0.36, 2.24, 0.06, 0.26, 0.04, chrome, chromeMat);
      }
      mb.addCylinder(0.72, baseY + 0.38, 2.22, 0.15, 0.15, 0.08, 10, 'z', headLightCol, headLightMat);
      mb.addCylinder(-0.72, baseY + 0.38, 2.22, 0.15, 0.15, 0.08, 10, 'z', headLightCol, headLightMat);
      // External spare tire mounted on rear tailgate!
      mb.addCylinder(0, baseY + 0.66, -2.32, 0.44, 0.44, 0.28, 12, 'z', [0.13, 0.14, 0.15], [0.15, 0, 0]);
      mb.addCylinder(0, baseY + 0.66, -2.42, 0.24, 0.24, 0.10, 10, 'z', M.hexToRgb(cfg.rimColor || '#cbd5e1'), [0.6, 0, 0]);
      // Rear vertical taillights
      mb.addBox(0.84, baseY + 0.46, -2.20, 0.16, 0.34, 0.08, tailLightCol, tailLightMat);
      mb.addBox(-0.84, baseY + 0.46, -2.20, 0.16, 0.34, 0.08, tailLightCol, tailLightMat);

      anchors.bodyW = w;
      anchors.frontZ = 2.24; anchors.frontY = baseY + 0.16;
      anchors.rearZ = -2.22; anchors.rearY = baseY + 0.18;
      anchors.hoodTopY = baseY + 0.68; anchors.hoodZ = 1.48;
      anchors.roofY = baseY + 1.50; anchors.roofZ = -0.46; anchors.roofLen = 2.45; anchors.roofW = 1.66;
      anchors.spoilerY = baseY + 1.48; anchors.spoilerZ = -1.78; anchors.spoilerW = 1.72;
      anchors.exhaustY = baseY + 0.12; anchors.exhaustZ = -2.22;

    } else if (vid === 'buggy') {
      // BARK RUNNER: Exposed tubular Baja Buggy with open cockpit & rear engine
      const w = 1.74;
      // Sleek stripped belly pan & nose cone
      mb.addTaperBox(0, baseY, 0.0, w * 0.90, 0.38, 3.60, 0.88, 0.92, 0.05, paint, paintMat);
      // Tapered Baja front hood
      mb.addFrustumBox(-w * 0.42, w * 0.42, 0.55, 1.92, baseY + 0.32,
        -w * 0.28, w * 0.28, 0.55, 1.85, baseY + 0.60, paint, paintMat);
      // Side armored body pods
      for (const sx of [1, -1]) {
        mb.addBox(sx * (w * 0.46), baseY + 0.24, -0.05, 0.20, 0.30, 1.75, paint, paintMat);
      }
      // Open cockpit bucket seats & steering wheel
      for (const sx of [-0.32, 0.32]) {
        mb.addBox(sx, baseY + 0.58, -0.28, 0.44, 0.58, 0.14, dark, [0.2, 0, 0]);
        mb.addBox(sx, baseY + 0.34, -0.08, 0.44, 0.12, 0.48, accent, accentMat);
      }
      // Exposed rear engine block + twin chrome headers
      mb.addBox(0, baseY + 0.46, -1.36, 0.86, 0.52, 0.88, chassisMetal, metalMat);
      mb.addBox(0, baseY + 0.74, -1.36, 0.62, 0.12, 0.62, accent, accentMat);
      // Full 3D Tubular Roll Cage!
      const cageCol = accent;
      const cageR = 0.052;
      for (const sx of [1, -1]) {
        const xBase = sx * 0.68;
        const xTop = sx * 0.52;
        const pFront = [xBase, baseY + 0.48, 0.62];
        const pTopF = [xTop, baseY + 1.24, 0.14];
        const pTopR = [xTop, baseY + 1.22, -0.82];
        const pRear = [xBase, baseY + 0.52, -1.78];
        const pMid = [xBase, baseY + 0.36, -0.78];
        mb.addTube(pFront, pTopF, cageR, cageR, 6, cageCol, accentMat);
        mb.addTube(pTopF, pTopR, cageR, cageR, 6, cageCol, accentMat);
        mb.addTube(pTopR, pRear, cageR, cageR, 6, cageCol, accentMat);
        mb.addTube(pTopR, pMid, cageR, cageR, 6, cageCol, accentMat);
        // Side bash bar
        mb.addTube(pFront, pMid, cageR * 0.85, cageR * 0.85, 6, cageCol, accentMat);
      }
      // Crossbars
      mb.addTube([0.52, baseY + 1.24, 0.14], [-0.52, baseY + 1.24, 0.14], cageR, cageR, 6, cageCol, accentMat);
      mb.addTube([0.52, baseY + 1.22, -0.82], [-0.52, baseY + 1.22, -0.82], cageR, cageR, 6, cageCol, accentMat);
      mb.addTube([0.68, baseY + 0.52, -1.78], [-0.68, baseY + 0.52, -1.78], cageR, cageR, 6, cageCol, accentMat);
      // Small roof panel + visor windshield
      mb.addBox(0, baseY + 1.26, -0.34, 1.06, 0.05, 0.96, paint, paintMat);
      mb.addFrustumBox(-0.56, 0.56, 0.54, 0.62, baseY + 0.56,
        -0.46, 0.46, 0.16, 0.24, baseY + 1.18, glassCol, glassMat);
      // Twin Baja front rally lights & rear tail strip
      mb.addCylinder(0.38, baseY + 0.46, 1.92, 0.13, 0.13, 0.10, 10, 'z', headLightCol, headLightMat);
      mb.addCylinder(-0.38, baseY + 0.46, 1.92, 0.13, 0.13, 0.10, 10, 'z', headLightCol, headLightMat);
      mb.addBox(0, baseY + 0.56, -1.82, 1.02, 0.11, 0.07, tailLightCol, tailLightMat);

      anchors.bodyW = w;
      anchors.frontZ = 1.94; anchors.frontY = baseY + 0.20;
      anchors.rearZ = -1.85; anchors.rearY = baseY + 0.28;
      anchors.hoodTopY = baseY + 0.60; anchors.hoodZ = 1.22;
      anchors.roofY = baseY + 1.28; anchors.roofZ = -0.34; anchors.roofLen = 0.92; anchors.roofW = 1.04;
      anchors.spoilerY = baseY + 1.24; anchors.spoilerZ = -1.55; anchors.spoilerW = 1.56;
      anchors.exhaustY = baseY + 0.34; anchors.exhaustZ = -1.84;

    } else {
      // IRONWOOD V8: Aggressive Wide Muscle Pickup
      const w = 2.08;
      // Wide low muscle truck lower shell
      mb.addTaperBox(0, baseY, 0.0, w, 0.62, 4.66, 0.97, 0.98, 0.0, paint, paintMat);
      // Sculpted aggressive hood bulge
      mb.addTaperBox(0, baseY + 0.60, 1.42, 0.96, 0.12, 1.52, 0.80, 0.88, -0.04, paint, paintMat);
      // Sleek chopped single-cab
      addCabWithGlass(baseY + 0.60, 0.12, w * 0.88, 0.68, 1.45, 0.84, 0.74, -0.10);
      // Tonneau-covered or recessed muscular truck bed
      mb.addBox(0, baseY + 0.58, -1.46, w * 0.82, 0.09, 1.62, dark, [0.22, 0, 0]);
      mb.addBox(w * 0.44, baseY + 0.64, -1.46, 0.18, 0.16, 1.66, paint, paintMat);
      mb.addBox(-w * 0.44, baseY + 0.64, -1.46, 0.18, 0.16, 1.66, paint, paintMat);
      mb.addBox(0, baseY + 0.64, -2.26, w * 0.94, 0.16, 0.14, paint, paintMat);
      // Wide muscle wheel flares
      for (const sx of [1, -1]) {
        mb.addBox(sx * (w * 0.50), baseY + 0.22, 1.58, 0.14, 0.28, 1.04, paint, paintMat);
        mb.addBox(sx * (w * 0.50), baseY + 0.22, -1.52, 0.14, 0.28, 1.04, paint, paintMat);
      }
      // Mean wide muscle grille + quad rectangular lamps
      mb.addBox(0, baseY + 0.34, 2.34, w * 0.86, 0.28, 0.07, dark, metalMat);
      mb.addBox(0, baseY + 0.34, 2.37, w * 0.82, 0.05, 0.04, chrome, chromeMat);
      mb.addBox(0.72, baseY + 0.35, 2.36, 0.34, 0.16, 0.07, headLightCol, headLightMat);
      mb.addBox(-0.72, baseY + 0.35, 2.36, 0.34, 0.16, 0.07, headLightCol, headLightMat);
      // Rear tail lamps + chrome bumper strip
      mb.addBox(0.84, baseY + 0.38, -2.34, 0.22, 0.32, 0.08, tailLightCol, tailLightMat);
      mb.addBox(-0.84, baseY + 0.38, -2.34, 0.22, 0.32, 0.08, tailLightCol, tailLightMat);

      anchors.bodyW = w;
      anchors.frontZ = 2.36; anchors.frontY = baseY + 0.14;
      anchors.rearZ = -2.35; anchors.rearY = baseY + 0.18;
      anchors.hoodTopY = baseY + 0.72; anchors.hoodZ = 1.44;
      anchors.roofY = baseY + 1.28; anchors.roofZ = 0.02; anchors.roofLen = 1.08; anchors.roofW = 1.48;
      anchors.spoilerY = baseY + 0.72; anchors.spoilerZ = -2.22; anchors.spoilerW = 1.94;
      anchors.exhaustY = baseY + 0.14; anchors.exhaustZ = -2.36;
    }

    // =========================================================================
    // CUSTOM MODULAR 3D ACCESSORIES
    // =========================================================================

    // 1. SPOILERS / WINGS
    const sp = cfg.spoiler || 'none';
    if (sp === 'lip') {
      mb.addBox(0, anchors.spoilerY + 0.07, anchors.spoilerZ, anchors.spoilerW * 0.94, 0.10, 0.22, accent, accentMat);
    } else if (sp === 'gt') {
      const sy = anchors.spoilerY + 0.42;
      mb.addBox(0, sy, anchors.spoilerZ - 0.06, anchors.spoilerW * 1.06, 0.07, 0.34, dark, [0.55, 0, 0]);
      // Endplates in accent color
      mb.addBox(anchors.spoilerW * 0.54, sy, anchors.spoilerZ - 0.06, 0.06, 0.26, 0.44, accent, accentMat);
      mb.addBox(-anchors.spoilerW * 0.54, sy, anchors.spoilerZ - 0.06, 0.06, 0.26, 0.44, accent, accentMat);
      // Twin upright struts
      mb.addBox(0.46, anchors.spoilerY + 0.20, anchors.spoilerZ - 0.02, 0.06, 0.42, 0.18, dark, metalMat);
      mb.addBox(-0.46, anchors.spoilerY + 0.20, anchors.spoilerZ - 0.02, 0.06, 0.42, 0.18, dark, metalMat);
    } else if (sp === 'rally') {
      const sy = anchors.spoilerY + 0.30;
      mb.addBox(0, sy, anchors.spoilerZ, anchors.spoilerW * 0.96, 0.09, 0.32, paint, paintMat);
      mb.addBox(anchors.spoilerW * 0.47, anchors.spoilerY + 0.14, anchors.spoilerZ, 0.10, 0.34, 0.34, paint, paintMat);
      mb.addBox(-anchors.spoilerW * 0.47, anchors.spoilerY + 0.14, anchors.spoilerZ, 0.10, 0.34, 0.34, paint, paintMat);
      mb.addBox(0, anchors.spoilerY + 0.16, anchors.spoilerZ, 0.08, 0.28, 0.26, accent, accentMat);
    } else if (sp === 'monster') {
      const sy = anchors.spoilerY + 0.54;
      mb.addBox(0, sy, anchors.spoilerZ - 0.08, anchors.spoilerW * 1.14, 0.08, 0.34, accent, accentMat);
      mb.addBox(0, sy - 0.20, anchors.spoilerZ - 0.04, anchors.spoilerW * 1.06, 0.07, 0.26, dark, metalMat);
      mb.addBox(anchors.spoilerW * 0.57, sy - 0.08, anchors.spoilerZ - 0.06, 0.07, 0.42, 0.46, accent, accentMat);
      mb.addBox(-anchors.spoilerW * 0.57, sy - 0.08, anchors.spoilerZ - 0.06, 0.07, 0.42, 0.46, accent, accentMat);
      mb.addTube([0.52, anchors.spoilerY, anchors.spoilerZ], [0.52, sy, anchors.spoilerZ - 0.08], 0.045, 0.045, 6, chrome, chromeMat);
      mb.addTube([-0.52, anchors.spoilerY, anchors.spoilerZ], [-0.52, sy, anchors.spoilerZ - 0.08], 0.045, 0.045, 6, chrome, chromeMat);
    }

    // 2. ROOF GEAR
    const rg = cfg.roofGear || 'none';
    const ry = anchors.roofY;
    const rz = anchors.roofZ;
    const rw = anchors.roofW;
    if (rg === 'lightbar') {
      const lz = rz + anchors.roofLen * 0.36;
      mb.addBox(0, ry + 0.10, lz, rw * 0.86, 0.12, 0.14, dark, metalMat);
      // Glowing LED strip
      mb.addBox(0, ry + 0.10, lz + 0.06, rw * 0.78, 0.08, 0.06, [0.95, 0.98, 1.0], [0.6, 1.35, 0]);
      // Side brackets
      mb.addBox(rw * 0.44, ry + 0.04, lz, 0.07, 0.14, 0.12, accent, accentMat);
      mb.addBox(-rw * 0.44, ry + 0.04, lz, 0.07, 0.14, 0.12, accent, accentMat);
    } else if (rg === 'rack') {
      const rLen = Math.max(0.85, anchors.roofLen * 0.95);
      const hx = rw * 0.46, hz = rLen * 0.48;
      // Perimeter tubular basket
      const c1 = [hx, ry + 0.14, rz + hz], c2 = [-hx, ry + 0.14, rz + hz];
      const c3 = [-hx, ry + 0.14, rz - hz], c4 = [hx, ry + 0.14, rz - hz];
      mb.addTube(c1, c2, 0.035, 0.035, 5, dark, metalMat);
      mb.addTube(c2, c3, 0.035, 0.035, 5, dark, metalMat);
      mb.addTube(c3, c4, 0.035, 0.035, 5, dark, metalMat);
      mb.addTube(c4, c1, 0.035, 0.035, 5, dark, metalMat);
      // Roof rack legs
      for (const c of [c1, c2, c3, c4]) {
        mb.addTube([c[0], ry - 0.02, c[2]], c, 0.03, 0.03, 5, dark, metalMat);
      }
      // Expedition cargo: Wooden supply crate + red fuel jerrycan + rolled camp mat!
      mb.addBox(hx * 0.34, ry + 0.18, rz - 0.08, 0.48, 0.24, 0.46, woodCrate, [0.15, 0, 0]);
      mb.addBox(-hx * 0.42, ry + 0.17, rz + 0.04, 0.26, 0.22, 0.38, [0.85, 0.16, 0.14], [0.4, 0, 0]);
      mb.addCylinder(-hx * 0.34, ry + 0.14, rz - hz * 0.55, 0.10, 0.10, 0.58, 8, 'x', accent, [0.2, 0, 0]);
    } else if (rg === 'rollbar') {
      const bz = (vid === 'monster' || vid === 'muscle') ? -0.95 : rz - 0.12;
      const by = (vid === 'monster' || vid === 'muscle') ? baseY + 0.72 : ry - 0.02;
      const topH = (vid === 'monster' || vid === 'muscle') ? ry + 0.18 : ry + 0.36;
      const bw = rw * 0.48;
      // Heavy chrome/accent arch rollbar
      mb.addTube([bw, by, bz], [bw * 0.85, topH, bz], 0.065, 0.065, 6, chrome, chromeMat);
      mb.addTube([-bw, by, bz], [-bw * 0.85, topH, bz], 0.065, 0.065, 6, chrome, chromeMat);
      mb.addTube([bw * 0.85, topH, bz], [-bw * 0.85, topH, bz], 0.065, 0.065, 6, chrome, chromeMat);
      // Rear kicker tubes
      mb.addTube([bw * 0.85, topH, bz], [bw, by, bz - 0.72], 0.055, 0.055, 6, chrome, chromeMat);
      mb.addTube([-bw * 0.85, topH, bz], [-bw, by, bz - 0.72], 0.055, 0.055, 6, chrome, chromeMat);
      // 4 glowing off-road rally flood lamps atop rollbar!
      for (const lx of [-0.46, -0.16, 0.16, 0.46]) {
        mb.addCylinder(lx, topH + 0.12, bz + 0.04, 0.12, 0.10, 0.12, 8, 'z', dark, metalMat);
        mb.addCylinder(lx, topH + 0.12, bz + 0.10, 0.10, 0.10, 0.04, 8, 'z', [1.0, 0.96, 0.78], [0.5, 1.35, 0]);
      }
    } else if (rg === 'scoop') {
      mb.addTaperBox(0, ry - 0.01, rz + 0.05, 0.56, 0.18, 0.78, 0.72, 0.76, -0.14, accent, accentMat);
      mb.addBox(0, ry + 0.08, rz + 0.42, 0.44, 0.12, 0.05, dark, metalMat);
    } else if (rg === 'antlers') {
      // Fun playful giant forest stag antlers mounted on roof!
      const antCol = [0.84, 0.76, 0.62];
      const az = rz + anchors.roofLen * 0.25;
      for (const sx of [1, -1]) {
        const p0 = [sx * 0.24, ry, az];
        const p1 = [sx * 0.58, ry + 0.34, az - 0.05];
        const p2 = [sx * 0.98, ry + 0.58, az - 0.18];
        const p3 = [sx * 1.12, ry + 0.88, az - 0.10];
        mb.addTube(p0, p1, 0.055, 0.045, 6, antCol, [0.2, 0, 0]);
        mb.addTube(p1, p2, 0.045, 0.036, 6, antCol, [0.2, 0, 0]);
        mb.addTube(p2, p3, 0.035, 0.018, 5, antCol, [0.2, 0, 0]);
        // Antler tines
        mb.addTube(p1, [sx * 0.62, ry + 0.64, az + 0.18], 0.032, 0.014, 5, antCol, [0.2, 0, 0]);
        mb.addTube(p2, [sx * 0.88, ry + 0.92, az + 0.04], 0.030, 0.014, 5, antCol, [0.2, 0, 0]);
      }
    }

    // 3. FRONT BUMPER / BULLBAR
    const bmp = cfg.bumper || 'stock';
    const fz = anchors.frontZ;
    const fy = anchors.frontY;
    const bw = anchors.bodyW;
    if (bmp === 'stock') {
      mb.addBox(0, fy, fz + 0.04, bw * 0.96, 0.20, 0.16, dark, metalMat);
      mb.addBox(0, anchors.rearY, anchors.rearZ - 0.04, bw * 0.94, 0.18, 0.16, dark, metalMat);
    } else if (bmp === 'bullbar') {
      mb.addBox(0, fy, fz + 0.08, bw * 1.02, 0.22, 0.18, dark, metalMat);
      // Chrome / steel tubular brush guard hoop
      const bx = bw * 0.44;
      mb.addTube([bx, fy + 0.04, fz + 0.16], [bx * 0.82, fy + 0.56, fz + 0.24], 0.055, 0.055, 6, chrome, chromeMat);
      mb.addTube([-bx, fy + 0.04, fz + 0.16], [-bx * 0.82, fy + 0.56, fz + 0.24], 0.055, 0.055, 6, chrome, chromeMat);
      mb.addTube([bx * 0.82, fy + 0.56, fz + 0.24], [-bx * 0.82, fy + 0.56, fz + 0.24], 0.055, 0.055, 6, chrome, chromeMat);
      mb.addTube([bx * 0.90, fy + 0.30, fz + 0.20], [-bx * 0.90, fy + 0.30, fz + 0.20], 0.045, 0.045, 6, chrome, chromeMat);
    } else if (bmp === 'splitter') {
      // Sleek wide carbon racing splitter hugging the front aero nose
      mb.addBox(0, fy - 0.06, fz + 0.08, bw * 1.04, 0.06, 0.30, dark, [0.5, 0, 0]);
      mb.addBox(0, fy - 0.05, fz + 0.22, bw * 1.04, 0.04, 0.05, accent, accentMat);
      // Support rods
      mb.addTube([0.38, fy - 0.04, fz + 0.18], [0.38, fy + 0.12, fz - 0.02], 0.018, 0.018, 4, chrome, chromeMat);
      mb.addTube([-0.38, fy - 0.04, fz + 0.18], [-0.38, fy + 0.12, fz - 0.02], 0.018, 0.018, 4, chrome, chromeMat);
    } else if (bmp === 'winch') {
      mb.addBox(0, fy, fz + 0.12, bw * 1.04, 0.24, 0.26, dark, metalMat);
      // Winch drum + steel cable + red tow hooks
      mb.addCylinder(0, fy + 0.14, fz + 0.16, 0.12, 0.12, 0.46, 10, 'x', chrome, chromeMat);
      mb.addBox(0.56, fy + 0.02, fz + 0.26, 0.12, 0.12, 0.14, [0.92, 0.16, 0.14], [0.5, 0, 0]);
      mb.addBox(-0.56, fy + 0.02, fz + 0.26, 0.12, 0.12, 0.14, [0.92, 0.16, 0.14], [0.5, 0, 0]);
      mb.addTube([0.44, fy + 0.10, fz + 0.22], [0.32, fy + 0.44, fz + 0.26], 0.045, 0.045, 6, dark, metalMat);
      mb.addTube([-0.44, fy + 0.10, fz + 0.22], [-0.32, fy + 0.44, fz + 0.26], 0.045, 0.045, 6, dark, metalMat);
      mb.addTube([0.32, fy + 0.44, fz + 0.26], [-0.32, fy + 0.44, fz + 0.26], 0.045, 0.045, 6, dark, metalMat);
    } else if (bmp === 'spiked') {
      // Heavy angular timber wedge ram bar!
      mb.addFrustumBox(-bw * 0.56, bw * 0.56, fz + 0.02, fz + 0.34, fy - 0.12,
        -bw * 0.48, bw * 0.48, fz + 0.02, fz + 0.24, fy + 0.36, dark, metalMat);
      for (let i = -2; i <= 2; i++) {
        mb.addTube([i * 0.38, fy + 0.08, fz + 0.28], [i * 0.38, fy + 0.14, fz + 0.58], 0.075, 0.015, 5, accent, accentMat);
      }
    }

    // 4. HOOD / EXHAUST UPGRADES
    const exh = cfg.exhaust || 'stock';
    if (exh === 'stock') {
      mb.addCylinder(0.48, anchors.exhaustY, anchors.exhaustZ - 0.06, 0.065, 0.065, 0.22, 8, 'z', chrome, chromeMat);
      mb.addCylinder(-0.48, anchors.exhaustY, anchors.exhaustZ - 0.06, 0.065, 0.065, 0.22, 8, 'z', chrome, chromeMat);
    } else if (exh === 'blower') {
      // Giant Chrome V8 Supercharger Blower poking out of the hood!
      const by = anchors.hoodTopY;
      const bz = anchors.hoodZ;
      mb.addBox(0, by + 0.14, bz, 0.54, 0.28, 0.66, chrome, chromeMat);
      mb.addTaperBox(0, by + 0.28, bz + 0.04, 0.60, 0.20, 0.72, 0.92, 0.92, 0.04, chrome, chromeMat);
      // Triple red butterfly air intake valves on front of blower!
      for (const bx of [-0.17, 0, 0.17]) {
        mb.addCylinder(bx, by + 0.38, bz + 0.42, 0.075, 0.075, 0.05, 8, 'z', [0.95, 0.15, 0.12], [0.6, 0.1, 0]);
      }
      // Twin rear tips too
      mb.addCylinder(0.55, anchors.exhaustY, anchors.exhaustZ - 0.08, 0.08, 0.08, 0.26, 8, 'z', chrome, chromeMat);
      mb.addCylinder(-0.55, anchors.exhaustY, anchors.exhaustZ - 0.08, 0.08, 0.08, 0.26, 8, 'z', chrome, chromeMat);
    } else if (exh === 'sidepipes') {
      // Twin chrome side-exit exhaust headers along both sills!
      for (const sx of [1, -1]) {
        mb.addCylinder(sx * (bw * 0.54), baseY + 0.04, -0.10, 0.075, 0.075, 1.90, 8, 'z', chrome, chromeMat);
        mb.addTube([sx * (bw * 0.54), baseY + 0.04, -1.04], [sx * (bw * 0.62), baseY + 0.06, -1.20], 0.075, 0.085, 6, chrome, chromeMat);
      }
    } else if (exh === 'stacks') {
      // Towering Twin Vertical Diesel / Monster Chrome Stacks behind cab!
      const sz = (vid === 'monster' || vid === 'muscle') ? -0.82 : anchors.rearZ + 0.12;
      const sy0 = baseY + 0.35;
      const sy1 = anchors.roofY + 0.55;
      for (const sx of [1, -1]) {
        const x = sx * (anchors.roofW * 0.52);
        mb.addTube([x, sy0, sz], [x, sy1, sz], 0.09, 0.09, 8, chrome, chromeMat);
        // Angled slash tips
        mb.addTube([x, sy1, sz], [x + sx * 0.10, sy1 + 0.18, sz - 0.12], 0.09, 0.095, 8, dark, metalMat);
      }
    } else if (exh === 'quad') {
      for (const ox of [-0.62, -0.44, 0.44, 0.62]) {
        mb.addCylinder(ox, anchors.exhaustY, anchors.exhaustZ - 0.08, 0.065, 0.065, 0.28, 8, 'z', chrome, chromeMat);
      }
    }

    // 5. UNDERGLOW NEON TUBES (emissive bars under sills + real point light handled in renderer!)
    if (cfg.underglow && cfg.underglow !== 'none') {
      const neonCol = M.hexToRgb(cfg.underglow);
      const neonMat = [0.2, 1.4, 0.0];
      mb.addBox(bw * 0.42, baseY - 0.09, 0.0, 0.07, 0.05, wbH * 1.65, neonCol, neonMat);
      mb.addBox(-bw * 0.42, baseY - 0.09, 0.0, 0.07, 0.05, wbH * 1.65, neonCol, neonMat);
      mb.addBox(0, baseY - 0.09, fz - 0.12, bw * 0.72, 0.05, 0.07, neonCol, neonMat);
      mb.addBox(0, baseY - 0.09, anchors.rearZ + 0.12, bw * 0.72, 0.05, 0.07, neonCol, neonMat);
    }

    // 6. LICENSE PLATE RECTANGLE on rear
    mb.addBox(0, anchors.rearY + 0.18, anchors.rearZ - 0.02, 0.56, 0.16, 0.04, [0.95, 0.94, 0.88], [0.4, 0.12, 0]);

    return {
      vertices: mb.toFloat32Array(),
      anchors
    };
  }

  T.MeshBuilder = MeshBuilder;
  T.CarBuilder = {
    buildCarGeometry,
    buildWheelGeometry
  };
})(window.Timberline);
