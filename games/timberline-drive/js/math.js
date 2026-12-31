// Timberline Drive - Math, Matrix, Noise & Spline Utilities
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const PI = Math.PI;
  const TWO_PI = Math.PI * 2;
  const DEG2RAD = Math.PI / 180;

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function damp(a, b, lambda, dt) {
    return lerp(a, b, 1 - Math.exp(-lambda * dt));
  }

  function angleWrap(a) {
    while (a > PI) a -= TWO_PI;
    while (a < -PI) a += TWO_PI;
    return a;
  }

  function dampAngle(a, b, lambda, dt) {
    const diff = angleWrap(b - a);
    return a + diff * (1 - Math.exp(-lambda * dt));
  }

  // Deterministic PRNG (Mulberry32)
  function createRNG(seed) {
    let s = seed >>> 0;
    return function () {
      s += 0x6D2B79F5;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Deterministic 2D hash & smooth value noise
  function hash2(ix, iz) {
    let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function noise2D(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz);
    const b = hash2(ix + 1, iz);
    const c = hash2(ix, iz + 1);
    const d = hash2(ix + 1, iz + 1);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
  }

  function fbm2D(x, z, octaves) {
    let val = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += amp * noise2D(x * freq, z * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return val / norm;
  }

  // =========================================================================
  // TRUE PROCEDURAL NOISE SUITE (2D Simplex, Rotated FBM, Ridged Multifractal,
  // Domain-Warped FBM & Cellular Worley Noise — fast & zero-allocation!)
  // =========================================================================
  const _F2 = 0.5 * (Math.sqrt(3.0) - 1.0);
  const _G2 = (3.0 - Math.sqrt(3.0)) / 6.0;
  const _GRAD2_X = new Float32Array([1, -1, 1, -1, 1, -1, 0, 0, 0.7071, -0.7071, 0.7071, -0.7071]);
  const _GRAD2_Y = new Float32Array([0, 0, 1, 1, -1, -1, 1, -1, 0.7071, 0.7071, -0.7071, -0.7071]);
  const _PERM = new Uint8Array(512);
  const _PERM12 = new Uint8Array(512);
  (function initSimplexTables() {
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    const rng = createRNG(13372026);
    for (let i = 255; i > 0; i--) {
      const j = (rng() * (i + 1)) | 0;
      const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) {
      _PERM[i] = p[i & 255];
      _PERM12[i] = _PERM[i] % 12;
    }
  })();

  // Isotropic 2D Simplex gradient noise in [-1, 1]
  function simplex2D(xin, yin) {
    let n0 = 0, n1 = 0, n2 = 0;
    const s = (xin + yin) * _F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * _G2;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);

    let i1, j1;
    if (x0 > y0) { i1 = 1; j1 = 0; }
    else { i1 = 0; j1 = 1; }

    const x1 = x0 - i1 + _G2;
    const y1 = y0 - j1 + _G2;
    const x2 = x0 - 1.0 + 2.0 * _G2;
    const y2 = y0 - 1.0 + 2.0 * _G2;

    const ii = i & 255;
    const jj = j & 255;

    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) {
      t0 *= t0;
      const gi0 = _PERM12[ii + _PERM[jj]];
      n0 = t0 * t0 * (_GRAD2_X[gi0] * x0 + _GRAD2_Y[gi0] * y0);
    }

    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) {
      t1 *= t1;
      const gi1 = _PERM12[ii + i1 + _PERM[jj + j1]];
      n1 = t1 * t1 * (_GRAD2_X[gi1] * x1 + _GRAD2_Y[gi1] * y1);
    }

    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) {
      t2 *= t2;
      const gi2 = _PERM12[ii + 1 + _PERM[jj + 1]];
      n2 = t2 * t2 * (_GRAD2_X[gi2] * x2 + _GRAD2_Y[gi2] * y2);
    }

    return clamp(68.5 * (n0 + n1 + n2), -1.0, 1.0);
  }

  // Octave-rotated Simplex FBM in [0, 1] (eliminates axis-aligned artifacts!)
  function fbmSimplex2D(x, z, octaves, lacunarity, gain) {
    const oct = octaves || 4;
    const lac = lacunarity || 2.02;
    const g = gain || 0.5;
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let px = x, pz = z;
    for (let i = 0; i < oct; i++) {
      sum += amp * (simplex2D(px, pz) * 0.5 + 0.5);
      norm += amp;
      // Rotate domain by (0.8, 0.6) each octave for isotropic natural formations
      const nx = (0.8 * px - 0.6 * pz) * lac + 17.3;
      const nz = (0.6 * px + 0.8 * pz) * lac - 11.7;
      px = nx; pz = nz;
      amp *= g;
    }
    return clamp(sum / norm, 0, 1);
  }

  // Musgrave Ridged Multifractal Noise in [0, 1] (sharp alpine ridges & eroded peaks!)
  function ridgedFbm2D(x, z, octaves, lacunarity, gain) {
    const oct = octaves || 4;
    const lac = lacunarity || 2.08;
    const g = gain || 0.5;
    let sum = 0;
    let amp = 0.5;
    let weight = 1.0;
    let norm = 0;
    let px = x, pz = z;
    for (let i = 0; i < oct; i++) {
      let sig = 1.0 - Math.abs(simplex2D(px, pz));
      sig = sig * sig * weight;
      weight = clamp(sig * 1.85, 0.0, 1.0);
      sum += sig * amp;
      norm += amp;
      const nx = (0.8 * px - 0.6 * pz) * lac + 23.1;
      const nz = (0.6 * px + 0.8 * pz) * lac + 9.4;
      px = nx; pz = nz;
      amp *= g;
    }
    return clamp(sum / norm, 0, 1);
  }

  // Domain-Warped Simplex FBM in [0, 1] (sweeping natural valley folds & forest biome clusters!)
  function warpedFbm2D(x, z, octaves, warpAmp) {
    const wa = warpAmp !== undefined ? warpAmp : 0.65;
    const wx = simplex2D(x * 0.75 + 5.2, z * 0.75 + 1.3);
    const wz = simplex2D(x * 0.75 - 3.7, z * 0.75 + 8.9);
    return fbmSimplex2D(x + wx * wa, z + wz * wa, octaves || 4, 2.02, 0.5);
  }

  // Cellular / Worley 2D distance (F1 in [0, 1]) for stone cells, cracks & rocky clumping
  function worley2D(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    let minD2 = 8.0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx, cz = iz + dz;
        const rx = cx + hash2(cx, cz);
        const rz = cz + hash2(cx + 193, cz - 71);
        const ddx = x - rx, ddz = z - rz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < minD2) minD2 = d2;
      }
    }
    return clamp(Math.sqrt(minD2), 0, 1);
  }

  // Color helpers
  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3
      ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
      : h, 16);
    return [
      ((n >> 16) & 255) / 255,
      ((n >> 8) & 255) / 255,
      (n & 255) / 255
    ];
  }

  function rgbScale(c, s) {
    return [clamp(c[0] * s, 0, 1), clamp(c[1] * s, 0, 1), clamp(c[2] * s, 0, 1)];
  }

  function rgbMix(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  // Vec3 utilities
  function v3(x, y, z) { return [x || 0, y || 0, z || 0]; }
  function v3Add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function v3Sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function v3Scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function v3Dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function v3Cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }
  function v3Len(a) { return Math.hypot(a[0], a[1], a[2]); }
  function v3Norm(a) {
    const l = Math.hypot(a[0], a[1], a[2]);
    return l > 1e-6 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
  }

  // Column-major 4x4 Matrix operations (Float32Array)
  function mat4Create() {
    const m = new Float32Array(16);
    m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1;
    return m;
  }

  function mat4Identity(m) {
    m[0] = 1; m[1] = 0; m[2] = 0; m[3] = 0;
    m[4] = 0; m[5] = 1; m[6] = 0; m[7] = 0;
    m[8] = 0; m[9] = 0; m[10] = 1; m[11] = 0;
    m[12] = 0; m[13] = 0; m[14] = 0; m[15] = 1;
    return m;
  }

  function mat4Multiply(out, a, b) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

    for (let i = 0; i < 4; i++) {
      const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
      out[i * 4]     = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
    return out;
  }

  function mat4Perspective(out, fovyRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovyRad * 0.5);
    const nf = 1.0 / (near - far);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = (2 * far * near) * nf;
    return out;
  }

  function mat4LookAt(out, eye, center, up) {
    let fx = center[0] - eye[0];
    let fy = center[1] - eye[1];
    let fz = center[2] - eye[2];
    let fl = Math.hypot(fx, fy, fz);
    if (fl < 1e-6) { fz = 1; fl = 1; }
    fx /= fl; fy /= fl; fz /= fl;

    let sx = fy * up[2] - fz * up[1];
    let sy = fz * up[0] - fx * up[2];
    let sz = fx * up[1] - fy * up[0];
    let sl = Math.hypot(sx, sy, sz);
    if (sl < 1e-6) { sx = 1; sl = 1; }
    sx /= sl; sy /= sl; sz /= sl;

    const ux = sy * fz - sz * fy;
    const uy = sz * fx - sx * fz;
    const uz = sx * fy - sy * fx;

    out[0] = sx; out[1] = ux; out[2] = -fx; out[3] = 0;
    out[4] = sy; out[5] = uy; out[6] = -fy; out[7] = 0;
    out[8] = sz; out[9] = uz; out[10] = -fz; out[11] = 0;
    out[12] = -(sx * eye[0] + sy * eye[1] + sz * eye[2]);
    out[13] = -(ux * eye[0] + uy * eye[1] + uz * eye[2]);
    out[14] = (fx * eye[0] + fy * eye[1] + fz * eye[2]);
    out[15] = 1;
    return out;
  }

  // Build world transform from orthonormal right-handed basis (left=+X, up=+Y, forward=+Z)
  function mat4FromBasis(out, left, up, forward, pos, sx, sy, sz) {
    const x = sx !== undefined ? sx : 1;
    const y = sy !== undefined ? sy : x;
    const z = sz !== undefined ? sz : x;
    out[0] = left[0] * x;    out[1] = left[1] * x;    out[2] = left[2] * x;    out[3] = 0;
    out[4] = up[0] * y;      out[5] = up[1] * y;      out[6] = up[2] * y;      out[7] = 0;
    out[8] = forward[0] * z; out[9] = forward[1] * z; out[10] = forward[2] * z; out[11] = 0;
    out[12] = pos[0];        out[13] = pos[1];        out[14] = pos[2];        out[15] = 1;
    return out;
  }

  function mat4Translation(out, x, y, z) {
    mat4Identity(out);
    out[12] = x; out[13] = y; out[14] = z;
    return out;
  }

  // Rotation Y (yaw) * Rotation X (pitch) * Rotation Z (roll) + translation + scale
  function mat4TRS(out, tx, ty, tz, rx, ry, rz, sx, sy, sz) {
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);

    // R = Ry * Rx * Rz
    const m00 = cy * cz + syr * sxr * szr;
    const m01 = cx * szr;
    const m02 = -syr * cz + cy * sxr * szr;

    const m10 = -cy * szr + syr * sxr * cz;
    const m11 = cx * cz;
    const m12 = syr * szr + cy * sxr * cz;

    const m20 = syr * cx;
    const m21 = -sxr;
    const m22 = cy * cx;

    const x = sx !== undefined ? sx : 1;
    const y = sy !== undefined ? sy : x;
    const z = sz !== undefined ? sz : x;

    out[0] = m00 * x; out[1] = m01 * x; out[2] = m02 * x; out[3] = 0;
    out[4] = m10 * y; out[5] = m11 * y; out[6] = m12 * y; out[7] = 0;
    out[8] = m20 * z; out[9] = m21 * z; out[10] = m22 * z; out[11] = 0;
    out[12] = tx;     out[13] = ty;     out[14] = tz;     out[15] = 1;
    return out;
  }

  // Extract upper-left 3x3 normal matrix N = (M^-1)^T
  // Columns of N are cross(c1,c2)/det, cross(c2,c0)/det, cross(c0,c1)/det
  function mat3FromMat4(out, m) {
    const c0x = m[0], c0y = m[1], c0z = m[2];
    const c1x = m[4], c1y = m[5], c1z = m[6];
    const c2x = m[8], c2y = m[9], c2z = m[10];

    const n0x = c1y * c2z - c1z * c2y;
    const n0y = c1z * c2x - c1x * c2z;
    const n0z = c1x * c2y - c1y * c2x;

    let det = c0x * n0x + c0y * n0y + c0z * n0z;
    if (Math.abs(det) < 1e-8) {
      out[0] = 1; out[1] = 0; out[2] = 0;
      out[3] = 0; out[4] = 1; out[5] = 0;
      out[6] = 0; out[7] = 0; out[8] = 1;
      return out;
    }
    const invDet = 1.0 / det;

    out[0] = n0x * invDet;
    out[1] = n0y * invDet;
    out[2] = n0z * invDet;

    out[3] = (c2y * c0z - c2z * c0y) * invDet;
    out[4] = (c2z * c0x - c2x * c0z) * invDet;
    out[5] = (c2x * c0y - c2y * c0x) * invDet;

    out[6] = (c0y * c1z - c0z * c1y) * invDet;
    out[7] = (c0z * c1x - c0x * c1z) * invDet;
    out[8] = (c0x * c1y - c0y * c1x) * invDet;
    return out;
  }

  // Catmull-Rom spline sampling (closed or open)
  function sampleCatmullRom(points, t, closed) {
    const n = points.length;
    const segCount = closed ? n : n - 1;
    const scaled = ((t % 1) + 1) % 1 * segCount;
    const i1 = Math.floor(scaled) % n;
    const u = scaled - Math.floor(scaled);
    const idx = (k) => closed ? ((k % n) + n) % n : clamp(k, 0, n - 1);

    const p0 = points[idx(i1 - 1)];
    const p1 = points[idx(i1)];
    const p2 = points[idx(i1 + 1)];
    const p3 = points[idx(i1 + 2)];

    const u2 = u * u;
    const u3 = u2 * u;

    const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * u +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3);
    const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * u +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3);
    return [x, z];
  }

  // Distance from point (px, pz) to segment (ax, az)-(bx, bz)
  function distToSegmentSq(px, pz, ax, az, bx, bz) {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1e-8) {
      const dx = px - ax, dz = pz - az;
      return { distSq: dx * dx + dz * dz, t: 0, cx: ax, cz: az };
    }
    const t = clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const dx = px - cx;
    const dz = pz - cz;
    return { distSq: dx * dx + dz * dz, t, cx, cz };
  }

  T.Math = {
    PI, TWO_PI, DEG2RAD,
    clamp, lerp, smoothstep, damp, angleWrap, dampAngle,
    createRNG, hash2, noise2D, fbm2D,
    simplex2D, fbmSimplex2D, ridgedFbm2D, warpedFbm2D, worley2D,
    hexToRgb, rgbScale, rgbMix,
    v3, v3Add, v3Sub, v3Scale, v3Dot, v3Cross, v3Len, v3Norm,
    mat4Create, mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
    mat4FromBasis, mat4Translation, mat4TRS, mat3FromMat4,
    sampleCatmullRom, distToSegmentSq
  };
})(window.Timberline);
