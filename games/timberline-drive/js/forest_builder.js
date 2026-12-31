// Timberline Drive - Photorealistic Multi-Layer PBR Terrain, Botanical 3D Trees, Understory & Structures
import * as THREE from '../vendor/three.module.min.js';

const T = (window.Timberline = window.Timberline || {});
const M = T.Math;

// Helper to merge multiple BufferGeometries cleanly into one (preserves position, normal, uv)
function mergeGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new Uint32Array(totalIdx);

  let vOff = 0, iOff = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    const vc = p.count;
    pos.set(p.array, vOff * 3);
    norm.set(n.array, vOff * 3);
    if (u) uv.set(u.array, vOff * 2);
    if (g.index) {
      const ia = g.index.array;
      for (let i = 0; i < ia.length; i++) idx[iOff++] = ia[i] + vOff;
    } else {
      for (let i = 0; i < vc; i++) idx[iOff++] = i + vOff;
    }
    vOff += vc;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// =========================================================================
// 1. SMOOTH HIGH-RES MULTI-LAYER SPLAT PBR TERRAIN + ALPINE MOUNTAIN RING
// =========================================================================
export function buildTerrainMesh(world, tex) {
  const segs = 270;
  const extent = T.WORLD_HALF + 45;
  const step = (extent * 2) / segs;
  const side = segs + 1;
  const vertCount = side * side;

  const pos = new Float32Array(vertCount * 3);
  const norm = new Float32Array(vertCount * 3);
  const uv = new Float32Array(vertCount * 2);
  const splat = new Float32Array(vertCount * 4); // x=mainRoad, y=dirtTrail, z=riverPebble, w=roadEdgeRatio
  const heights = new Float32Array(vertCount);

  for (let gz = 0; gz <= segs; gz++) {
    const z = -extent + gz * step;
    for (let gx = 0; gx <= segs; gx++) {
      const x = -extent + gx * step;
      const i = gz * side + gx;
      const h = world.getRawTerrainHeight(x, z);
      heights[i] = h;

      pos[i * 3] = x;
      pos[i * 3 + 1] = h;
      pos[i * 3 + 2] = z;
      uv[i * 2] = x * 0.08;
      uv[i * 2 + 1] = z * 0.08;

      const road = world.queryRoad(x, z);
      let mainW = 0, dirtW = 0, edgeRatio = 1.0;
      if (road.dist < road.halfW + 4.2) {
        const core = 1 - M.smoothstep(road.halfW - 1.2, road.halfW + 3.0, road.dist);
        edgeRatio = M.clamp(road.dist / Math.max(1.0, road.halfW), 0, 1);
        if (road.kind === 'main') mainW = core;
        else dirtW = core;
      }
      // Basecamp gravel clearing around (0, 0)
      const dBase = Math.hypot(x, z - 2);
      if (dBase < 22.0) {
        const bCore = 1 - M.smoothstep(12.0, 22.0, dBase);
        dirtW = Math.max(dirtW, bCore * 0.85);
      }

      // Riverbank pebble & wet sand splat (single source of truth from world.js!)
      const rx = T.riverCenterX(z);
      const rw = T.riverHalfWidth(z);
      const distRiv = Math.abs(x - rx);
      let rivW = 0;
      if (distRiv < rw * 1.9 && h < T.WATER_Y + 1.35) {
        rivW = (1 - M.smoothstep(rw * 0.9, rw * 1.9, distRiv)) * (1 - M.smoothstep(T.WATER_Y + 0.1, T.WATER_Y + 1.35, h));
      }

      splat[i * 4] = mainW;
      splat[i * 4 + 1] = dirtW;
      splat[i * 4 + 2] = rivW;
      splat[i * 4 + 3] = edgeRatio;
    }
  }

  // Smooth analytical central-difference normals (eliminates faceted low-poly triangles!)
  for (let gz = 0; gz <= segs; gz++) {
    const gm = Math.max(0, gz - 1), gp = Math.min(segs, gz + 1);
    for (let gx = 0; gx <= segs; gx++) {
      const xm = Math.max(0, gx - 1), xp = Math.min(segs, gx + 1);
      const hL = heights[gz * side + xm];
      const hR = heights[gz * side + xp];
      const hD = heights[gm * side + gx];
      const hU = heights[gp * side + gx];
      const dx = (xp - xm) * step;
      const dz = (gp - gm) * step;
      const nx = -(hR - hL) / dx;
      const ny = 1.0;
      const nz = -(hU - hD) / dz;
      const l = Math.hypot(nx, ny, nz) || 1;
      const i = gz * side + gx;
      norm[i * 3] = nx / l;
      norm[i * 3 + 1] = ny / l;
      norm[i * 3 + 2] = nz / l;
    }
  }

  const indices = new Uint32Array(segs * segs * 6);
  let ptr = 0;
  for (let gz = 0; gz < segs; gz++) {
    for (let gx = 0; gx < segs; gx++) {
      const i00 = gz * side + gx;
      const i10 = i00 + 1;
      const i01 = i00 + side;
      const i11 = i01 + 1;
      indices[ptr++] = i00; indices[ptr++] = i01; indices[ptr++] = i11;
      indices[ptr++] = i00; indices[ptr++] = i11; indices[ptr++] = i10;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aSplat', new THREE.BufferAttribute(splat, 4));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  const terrainUniforms = {
    uRoadMap: { value: tex.gravelRoad.map },
    uRockMap: { value: tex.graniteRock.map },
    uPebbleMap: { value: tex.riverPebbles.map },
    uWaterY: { value: T.WATER_Y },
    uAutumnMix: { value: 0.0 }
  };

  const mat = new THREE.MeshStandardMaterial({
    map: tex.forestFloor.map,
    bumpMap: tex.forestFloor.bump,
    bumpScale: 0.24,
    roughness: 0.92,
    metalness: 0.02
  });
  mat.customProgramCacheKey = () => 'timberline-splat-terrain-v1';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, terrainUniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `
        #include <common>
        attribute vec4 aSplat;
        varying vec4 vSplat;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
      `)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vSplat = aSplat;
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        varying vec4 vSplat;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        uniform sampler2D uRoadMap;
        uniform sampler2D uRockMap;
        uniform sampler2D uPebbleMap;
        uniform float uWaterY;
        uniform float uAutumnMix;
      `)
      .replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 uvClose = vWorldPos.xz * 0.14;
        vec2 uvMacro = vWorldPos.xz * 0.026;

        // Break up tiling with dual-scale organic macro forest variation
        float macro = sin(vWorldPos.x * 0.043 + cos(vWorldPos.z * 0.037)) * 0.5 + 0.5;
        float fineN = sin(vWorldPos.x * 0.31 + vWorldPos.z * 0.27) * cos(vWorldPos.x * 0.19 - vWorldPos.z * 0.35);

        vec3 floorCol = mix(
          texture2D(map, uvClose).rgb,
          texture2D(map, uvMacro).rgb * vec3(0.95, 1.04, 0.90),
          0.34
        );
        // Subtle lush moss & pine-needle patchiness
        floorCol *= mix(vec3(0.84, 0.92, 0.80), vec3(1.12, 1.08, 0.94), macro);

        // Fallen autumn maple leaf carpet in Autumn biome!
        if (uAutumnMix > 0.01) {
          float leafPatch = smoothstep(0.30, 0.78, macro + fineN * 0.22);
          vec3 autLeaves = mix(vec3(0.32, 0.08, 0.018), vec3(0.48, 0.20, 0.025), macro);
          floorCol = mix(floorCol, autLeaves, leafPatch * uAutumnMix * 0.68);
        }

        // Packed forest road & dirt trail with subtle dark tire ruts & feathered noise borders
        vec3 roadTex = mix(texture2D(uRoadMap, uvClose * 1.15).rgb, texture2D(uRoadMap, uvMacro * 1.4).rgb, 0.28);
        float mainMask = smoothstep(0.14, 0.72, vSplat.x + fineN * 0.14);
        float dirtMask = smoothstep(0.14, 0.72, vSplat.y + fineN * 0.16);

        // Subtle twin wheel-track darkening on main forest road
        float rut = exp(-pow((vSplat.w - 0.36) * 6.5, 2.0));
        vec3 mainRoadCol = roadTex * vec3(0.70, 0.68, 0.65) * (1.0 - rut * 0.26);
        vec3 dirtRoadCol = roadTex * vec3(0.96, 0.70, 0.44);

        vec3 col = mix(floorCol, dirtRoadCol, dirtMask);
        col = mix(col, mainRoadCol, mainMask);

        // Steep cliff slopes & high alpine ridges -> fractured granite rock!
        float slope = 1.0 - clamp(vWorldNormal.y, 0.0, 1.0);
        float rockMask = clamp(
          smoothstep(0.18, 0.42, slope + fineN * 0.05) +
          smoothstep(18.0, 32.0, vWorldPos.y) * 0.82,
          0.0, 1.0
        ) * (1.0 - mainMask * 0.85);
        vec3 rockCol = mix(texture2D(uRockMap, uvClose * 0.85).rgb, texture2D(uRockMap, uvMacro * 0.9).rgb, 0.38);
        col = mix(col, rockCol, rockMask);

        // Riverbank rounded stones & dark wet shoreline near water!
        float rivMask = clamp(vSplat.z, 0.0, 1.0);
        vec3 pebCol = texture2D(uPebbleMap, uvClose * 1.35).rgb;
        float wet = 1.0 - smoothstep(uWaterY - 0.1, uWaterY + 0.65, vWorldPos.y);
        pebCol *= mix(1.0, 0.56, wet);
        col = mix(col, pebCol, rivMask);

        diffuseColor.rgb = col;
      `)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        float wetShore = (1.0 - smoothstep(uWaterY - 0.1, uWaterY + 0.55, vWorldPos.y)) * clamp(vSplat.z, 0.0, 1.0);
        roughnessFactor = mix(roughnessFactor, 0.22, wetShore);
      `);
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return { mesh, uniforms: terrainUniforms };
}

// Distant Majestic Snow-Dusted Alpine Mountain Peak Ring encircling the expanded valley!
export function buildMountainRing(tex) {
  const segsR = 112;
  const rings = 5;
  const r0 = T.WORLD_HALF + 32;
  const radii = [r0, r0 + 75, r0 + 165, r0 + 255, r0 + 325];
  const vertCount = (segsR + 1) * rings;
  const pos = new Float32Array(vertCount * 3);
  const col = new Float32Array(vertCount * 3);
  const uv = new Float32Array(vertCount * 2);

  for (let r = 0; r < rings; r++) {
    const rad = radii[r];
    for (let i = 0; i <= segsR; i++) {
      const a = (i / segsR) * M.TWO_PI;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      const n1 = M.fbm2D(Math.cos(a) * 2.4 + 4.1, Math.sin(a) * 2.4 - 2.3, 4);
      const n2 = M.fbm2D(Math.cos(a) * 6.5 - 1.7, Math.sin(a) * 6.5 + 3.9, 3);
      let y = 16;
      if (r === 0) y = 12 + n1 * 28;
      else if (r === 1) y = 42 + n1 * 72 + n2 * 22;
      else if (r === 2) y = 78 + n1 * 120 + n2 * 36;
      else if (r === 3) y = 52 + n1 * 84 + n2 * 22;
      else y = -20;

      const idx = r * (segsR + 1) + i;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = y;
      pos[idx * 3 + 2] = z;
      uv[idx * 2] = (i / segsR) * 26;
      uv[idx * 2 + 1] = r * 2.0;

      // Alpine linear color gradient: pine-dark foothills -> rugged slate granite -> sunlit alpine snow caps!
      const snow = M.smoothstep(105, 148, y + (n2 - 0.5) * 26);
      const treeline = M.smoothstep(32, 68, y);
      let cr = M.lerp(0.038, 0.13, treeline);
      let cg = M.lerp(0.088, 0.15, treeline);
      let cb = M.lerp(0.044, 0.18, treeline);
      cr = M.lerp(cr, 0.78, snow);
      cg = M.lerp(cg, 0.82, snow);
      cb = M.lerp(cb, 0.90, snow);
      col[idx * 3] = cr; col[idx * 3 + 1] = cg; col[idx * 3 + 2] = cb;
    }
  }

  const indices = [];
  for (let r = 0; r < rings - 1; r++) {
    for (let i = 0; i < segsR; i++) {
      const a = r * (segsR + 1) + i;
      const b = a + 1;
      const c = a + (segsR + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: tex.graniteRock.map,
    roughness: 0.95,
    metalness: 0.02
  });
  const mesh = new THREE.Mesh(geo, mat);
  return mesh;
}

// =========================================================================
// 2. BOTANICAL MULTI-SPECIES 3D TREE GEOMETRY BUILDERS
// (Sculpted Tapered Bark Trunks + 3D Limbs + Arched Alpha-Cutout Bough Fronds & Leaf Clusters)
// =========================================================================
function createArchedCardGeo(width, length, droop, curl) {
  // 2x3 curved botanical frond mesh so boughs arch & cup naturally in 3D instead of looking like flat planes!
  const geo = new THREE.PlaneGeometry(width, length, 2, 3);
  // Shift pivot to stem base (y = 0 -> y = length along +Z outward)
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) + length * 0.5; // 0 at base .. length at tip
    const t = y / length;
    const xNorm = Math.abs(x) / (width * 0.5);
    const archY = Math.sin(t * Math.PI * 0.75) * (length * 0.12) - t * t * droop - xNorm * xNorm * curl;
    p.setXYZ(i, x, archY, y);
  }
  // Flip UV V so stem bottom (v=0) is at base (t=0) and tip (v=1) is at outer end!
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, uv.getY(i));
  }
  geo.computeVertexNormals();
  return geo;
}

// Assign soft outward spherical canopy normals so alpha-cutout foliage catches golden sunlight volumetrically!
function applyCanopyNormals(geo, centerY, upBias) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) - centerY + upBias;
    const z = p.getZ(i);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
  }
  n.needsUpdate = true;
}

function createTubeBranchGeo(p0, p1, r0, r1, segs) {
  const v0 = new THREE.Vector3(...p0), v1 = new THREE.Vector3(...p1);
  const dir = new THREE.Vector3().subVectors(v1, v0);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, segs || 7, 1, false);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.compose(v0.clone().addScaledVector(dir, len * 0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

function buildConiferSpeciesGeo(isRedwood) {
  const rng = M.createRNG(isRedwood ? 2202 : 2201);
  const h = isRedwood ? 21.5 : 13.8;
  const rBot = isRedwood ? 1.05 : 0.44;
  const rTop = isRedwood ? 0.14 : 0.06;

  const trunkParts = [];
  // Main segmented gently curving tapered trunk
  const tSegs = 4;
  let prevP = [0, 0, 0];
  for (let i = 1; i <= tSegs; i++) {
    const t = i / tSegs;
    const nextP = [
      (rng() - 0.5) * 0.25 * t,
      t * h * 0.94,
      (rng() - 0.5) * 0.25 * t
    ];
    const r0 = M.lerp(rBot, rTop, (i - 1) / tSegs) * (i === 1 ? 1.18 : 1.0);
    const r1 = M.lerp(rBot, rTop, t);
    trunkParts.push(createTubeBranchGeo(prevP, nextP, r0, r1, isRedwood ? 9 : 7));
    prevP = nextP;
  }

  // Sweeping spiral whorls of arched 3D pine-needle boughs!
  const foliageParts = [];
  const tiers = isRedwood ? 9 : 8;
  const startFrac = isRedwood ? 0.30 : 0.22;

  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1);
    const y = h * (startFrac + t * (0.94 - startFrac));
    const count = Math.max(3, Math.round(M.lerp(isRedwood ? 6 : 6, 3, t)));
    const boughLen = M.lerp(isRedwood ? 5.2 : 3.9, 1.15, Math.pow(t, 0.85));
    const boughW = boughLen * 0.88;
    const droop = M.lerp(isRedwood ? 0.95 : 0.72, 0.10, t);

    for (let k = 0; k < count; k++) {
      const ang = (k / count) * M.TWO_PI + tier * 1.17 + (rng() - 0.5) * 0.32;
      const card = createArchedCardGeo(boughW, boughLen, droop, boughW * 0.14);
      const m = new THREE.Matrix4();
      const pitch = M.lerp(0.28, -0.35, t) + (rng() - 0.5) * 0.16;
      const roll = (rng() - 0.5) * 0.36;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, ang, roll, 'YXZ'));
      const rOff = M.lerp(rBot * 0.45, 0.05, t);
      m.compose(
        new THREE.Vector3(Math.sin(ang) * rOff, y + (rng() - 0.5) * 0.4, Math.cos(ang) * rOff),
        q,
        new THREE.Vector3(0.9 + rng() * 0.22, 1, 0.9 + rng() * 0.22)
      );
      card.applyMatrix4(m);
      foliageParts.push(card);

      // Visible 3D wooden primary limb under lower heavy boughs
      if (tier < 3 && k % 2 === 0) {
        const limbEnd = [Math.sin(ang) * boughLen * 0.62, y - droop * 0.45, Math.cos(ang) * boughLen * 0.62];
        trunkParts.push(createTubeBranchGeo([0, y + 0.15, 0], limbEnd, 0.12, 0.035, 5));
      }
    }
  }
  // Crisp vertical leader crown tip (2 crossed spire cards)
  for (let s = 0; s < 2; s++) {
    const tip = new THREE.PlaneGeometry(1.5, 2.8);
    tip.rotateY(s * Math.PI * 0.5);
    tip.translate(0, h * 0.95, 0);
    foliageParts.push(tip);
  }

  const trunkGeo = mergeGeometries(trunkParts);
  const foliageGeo = mergeGeometries(foliageParts);
  applyCanopyNormals(foliageGeo, h * 0.55, 2.2);
  return { trunkGeo, foliageGeo };
}

function buildBroadleafSpeciesGeo(isBirch) {
  const rng = M.createRNG(isBirch ? 3302 : 3301);
  const h = isBirch ? 11.2 : 10.6;
  const rBot = isBirch ? 0.24 : 0.46;

  const trunkParts = [];
  const splitY = h * (isBirch ? 0.42 : 0.36);
  // Lower main trunk
  trunkParts.push(createTubeBranchGeo([0, 0, 0], [0.08, splitY, -0.05], rBot * 1.15, rBot * 0.72, 8));

  const foliageParts = [];
  const limbCount = isBirch ? 5 : 6;
  const crownCenters = [];

  for (let i = 0; i < limbCount; i++) {
    const ang = (i / limbCount) * M.TWO_PI + (rng() - 0.5) * 0.45;
    const reach = (isBirch ? 2.1 : 3.2) * (0.75 + rng() * 0.45);
    const tipY = h * (0.68 + rng() * 0.28);
    const midP = [Math.cos(ang) * reach * 0.45, M.lerp(splitY, tipY, 0.52), Math.sin(ang) * reach * 0.45];
    const endP = [Math.cos(ang) * reach, tipY, Math.sin(ang) * reach];
    trunkParts.push(createTubeBranchGeo([0.08, splitY, -0.05], midP, rBot * 0.55, rBot * 0.32, 6));
    trunkParts.push(createTubeBranchGeo(midP, endP, rBot * 0.32, rBot * 0.12, 5));
    crownCenters.push(endP);
    crownCenters.push([midP[0] * 1.25, midP[1] + 0.9, midP[2] * 1.25]);
  }
  // Upper crown apex limb
  trunkParts.push(createTubeBranchGeo([0.08, splitY, -0.05], [0, h * 0.84, 0], rBot * 0.52, rBot * 0.14, 6));
  crownCenters.push([0, h * 0.88, 0]);

  // Volumetric 3-way crossed botanical leaf-cluster cards at every branch tip!
  for (const cp of crownCenters) {
    const cSize = (isBirch ? 3.3 : 4.2) * (0.82 + rng() * 0.36);
    for (let k = 0; k < 3; k++) {
      const card = new THREE.PlaneGeometry(cSize, cSize, 2, 2);
      // Slight gentle bowl curvature so leaf cluster looks lushly 3D
      const pa = card.attributes.position;
      for (let vi = 0; vi < pa.count; vi++) {
        const px = pa.getX(vi), py = pa.getY(vi);
        pa.setZ(vi, -(px * px + py * py) * 0.06);
      }
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        (rng() - 0.5) * 0.85,
        k * 1.047 + rng() * 0.45,
        (rng() - 0.5) * 0.75
      ));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...cp), q, new THREE.Vector3(1, 1, 1));
      card.applyMatrix4(m);
      foliageParts.push(card);
    }
  }

  const trunkGeo = mergeGeometries(trunkParts);
  const foliageGeo = mergeGeometries(foliageParts);
  applyCanopyNormals(foliageGeo, h * 0.66, 1.4);
  return { trunkGeo, foliageGeo };
}

// Create alpha-cutout wind-swaying foliage material + matching dappled-shadow depth material!
function createFoliageMaterial(mapTex, windUniforms, swayAmp) {
  const mat = new THREE.MeshStandardMaterial({
    map: mapTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.0
  });
  mat.customProgramCacheKey = () => 'timberline-foliage-wind-' + swayAmp;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 wOrig = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          wOrig = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        float hFact = clamp(position.y * 0.14, 0.0, 1.8);
        float ph = wOrig.x * 0.19 + wOrig.z * 0.23 + position.y * 0.35;
        transformed.x += sin(uTime * 1.65 + ph) * ${swayAmp.toFixed(3)} * hFact;
        transformed.z += cos(uTime * 1.32 + ph * 1.2) * ${(swayAmp * 0.75).toFixed(3)} * hFact;
      `);
  };

  // Custom depth material so sunlight projects true dappled pine-needle & leaf shadows from all angles!
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: mapTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide
  });
  return { mat, depthMat };
}

export function buildForestTrees(world, tex, windUniforms) {
  const speciesDefs = [
    { key: 'pine',    geo: buildConiferSpeciesGeo(false), bark: tex.barkPine,    leaf: tex.pineBough,    sway: 0.14 },
    { key: 'redwood', geo: buildConiferSpeciesGeo(true),  bark: tex.barkRedwood, leaf: tex.redwoodBough, sway: 0.11 },
    { key: 'maple',   geo: buildBroadleafSpeciesGeo(false), bark: tex.barkPine,  leaf: tex.mapleCluster, sway: 0.20 },
    { key: 'birch',   geo: buildBroadleafSpeciesGeo(true),  bark: tex.barkBirch, leaf: tex.birchCluster, sway: 0.24 }
  ];

  const byType = { pine: [], redwood: [], maple: [], birch: [] };
  for (const ti of world.treeInstances) {
    if (byType[ti.type]) byType[ti.type].push(ti);
  }

  const group = new THREE.Group();
  const speciesMeshes = {};
  const dummy = new THREE.Object3D();
  const white = new THREE.Color(1, 1, 1);

  for (const sp of speciesDefs) {
    const list = byType[sp.key];
    if (!list || list.length === 0) continue;

    const trunkMat = new THREE.MeshStandardMaterial({
      map: sp.bark.map,
      bumpMap: sp.bark.bump,
      bumpScale: 0.18,
      roughness: 0.94,
      metalness: 0.0
    });
    const { mat: leafMat, depthMat } = createFoliageMaterial(sp.leaf, windUniforms, sp.sway);

    const trunkInst = new THREE.InstancedMesh(sp.geo.trunkGeo, trunkMat, list.length);
    const leafInst = new THREE.InstancedMesh(sp.geo.foliageGeo, leafMat, list.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;
    trunkInst.frustumCulled = false;
    leafInst.castShadow = true;
    leafInst.receiveShadow = true;
    leafInst.frustumCulled = false;
    leafInst.customDepthMaterial = depthMat;

    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.yaw, 0);
      // Natural organic width/height variation
      const wVar = 0.88 + ((t.tint * 3.7) % 1) * 0.28;
      dummy.scale.set(t.scale * wVar, t.scale, t.scale * wVar);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      leafInst.setMatrixAt(i, dummy.matrix);
      leafInst.setColorAt(i, white);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceColor.needsUpdate = true;

    group.add(trunkInst);
    group.add(leafInst);
    speciesMeshes[sp.key] = { list, leafInst };
  }

  function applyBiomeFoliageColors(biome) {
    const col = new THREE.Color();
    const isAutumn = biome.autumnMix > 0.5;
    const isMisty = biome.id === 'misty';
    const isNight = biome.nightMix > 0.5;

    for (const [key, entry] of Object.entries(speciesMeshes)) {
      const { list, leafInst } = entry;
      for (let i = 0; i < list.length; i++) {
        const tint = list[i].tint;
        const v = 0.80 + tint * 0.36;
        if (key === 'maple') {
          if (isAutumn) {
            if (tint < 0.34) col.setRGB(0.84, 0.09, 0.03);      // Fiery crimson maple
            else if (tint < 0.68) col.setRGB(0.95, 0.42, 0.03); // Vibrant burnt orange
            else col.setRGB(0.98, 0.62, 0.05);                  // Luminous maple gold
          } else if (isMisty) {
            col.setRGB(0.18 * v, 0.46 * v, 0.22 * v);
          } else if (isNight) {
            col.setRGB(0.14 * v, 0.30 * v, 0.26 * v);
          } else {
            col.setRGB(0.26 * v, 0.54 * v, 0.14 * v);           // Rich sunlit deciduous maple green
          }
        } else if (key === 'birch') {
          if (isAutumn) {
            col.setRGB(0.98, 0.72, 0.06);                       // Shimmering golden birch
          } else if (isMisty) {
            col.setRGB(0.24 * v, 0.56 * v, 0.26 * v);
          } else if (isNight) {
            col.setRGB(0.18 * v, 0.36 * v, 0.30 * v);
          } else {
            col.setRGB(0.38 * v, 0.66 * v, 0.18 * v);           // Fresh bright spring-birch canopy
          }
        } else {
          // Evergreen conifers (Douglas Fir / Pine & Giant Redwood)
          if (isAutumn) {
            col.setRGB(v * 0.94, v * 0.96, v * 0.82);
          } else if (isMisty) {
            col.setRGB(v * 0.82, v * 1.05, v * 1.02);
          } else if (isNight) {
            col.setRGB(0.72, 0.84, 1.0);
          } else {
            col.setRGB(v * 0.96, v * 1.04, v * 0.92);
          }
        }
        leafInst.setColorAt(i, col);
      }
      leafInst.instanceColor.needsUpdate = true;
    }
  }

  return { group, applyBiomeFoliageColors };
}

// =========================================================================
// 3. LUSH FOREST UNDERSTORY (Swaying 3D Woodland Ferns, Grass Tufts & Mossy Granite Boulders!)
// =========================================================================
export function buildUnderstory(world, tex, windUniforms) {
  const group = new THREE.Group();
  const rng = M.createRNG(6060);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // --- A. 3D ARCHING WOODLAND FERN CLUSTERS (~1,450 plants!) ---
  const fernParts = [];
  const frondCount = 6;
  for (let i = 0; i < frondCount; i++) {
    const ang = (i / frondCount) * M.TWO_PI + (i % 2) * 0.18;
    const f = createArchedCardGeo(0.75, 1.38, 0.54, 0.10);
    // Negative X pitch arches fronds UPWARD out of the forest floor, while droop curls tips gracefully down!
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.56 - (i % 2) * 0.22, ang, 0, 'YXZ'));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(0, 0.04, 0), q, new THREE.Vector3(1, 1, 1));
    f.applyMatrix4(m);
    fernParts.push(f);
  }
  const fernGeo = mergeGeometries(fernParts);
  const { mat: fernMat } = createFoliageMaterial(tex.fernFrond, windUniforms, 0.16);

  const fernSpots = [];
  // Cluster ~2,400 ferns generously around tree bases across both long race corridors!
  for (let i = 0; i < world.treeInstances.length; i++) {
    const tr = world.treeInstances[i];
    if (Math.hypot(tr.x, tr.z) > T.WORLD_HALF - 35) continue;
    const nAround = (i < 1100) ? 2 : 1;
    for (let k = 0; k < nAround; k++) {
      const a = rng() * M.TWO_PI;
      const d = 1.6 + rng() * 5.8;
      const fx = tr.x + Math.cos(a) * d;
      const fz = tr.z + Math.sin(a) * d;
      const road = world.queryRoad(fx, fz);
      if (road.dist < road.halfW + 1.5) continue;
      const fy = world.getRawTerrainHeight(fx, fz);
      if (fy < T.WATER_Y + 0.25) continue;
      fernSpots.push({ x: fx, y: fy - 0.04, z: fz, s: 0.75 + rng() * 0.80, yaw: rng() * M.TWO_PI, tint: rng() });
      if (fernSpots.length >= 2400) break;
    }
    if (fernSpots.length >= 2400) break;
  }

  const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernSpots.length);
  fernInst.receiveShadow = true;
  fernInst.frustumCulled = false;
  for (let i = 0; i < fernSpots.length; i++) {
    const f = fernSpots[i];
    dummy.position.set(f.x, f.y, f.z);
    dummy.rotation.set(0, f.yaw, 0);
    dummy.scale.setScalar(f.s);
    dummy.updateMatrix();
    fernInst.setMatrixAt(i, dummy.matrix);
    const v = 0.78 + f.tint * 0.36;
    col.setRGB(v * 0.94, v * 1.04, v * 0.88);
    fernInst.setColorAt(i, col);
  }
  fernInst.instanceMatrix.needsUpdate = true;
  fernInst.instanceColor.needsUpdate = true;
  group.add(fernInst);

  // --- B. WILD MEADOW GRASS & ROADSIDE WILDFLOWER TUFTS (~1,350 tufts!) ---
  const grassParts = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(1.35, 0.95);
    g.translate(0, 0.45, 0);
    g.rotateY((k / 3) * Math.PI);
    grassParts.push(g);
  }
  const grassGeo = mergeGeometries(grassParts);
  const { mat: grassMat } = createFoliageMaterial(tex.grassTuft, windUniforms, 0.22);

  const grassSpots = [];
  // Edge both sides of the Grand Circuit & Backcountry Dirt Rally organically!
  const edgeGrassAlong = (pts, offMin) => {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const pn = pts[(i + 1) % pts.length];
      const dx = pn[0] - p[0], dz = pn[1] - p[1];
      const l = Math.hypot(dx, dz) || 1;
      const sx = -dz / l, sz = dx / l;
      for (const side of [-1, 1]) {
        const off = offMin + rng() * 7.5;
        const gx = p[0] + sx * side * off + (rng() - 0.5) * 3.5;
        const gz = p[1] + sz * side * off + (rng() - 0.5) * 3.5;
        const road = world.queryRoad(gx, gz);
        if (road.dist < road.halfW + 0.8) continue;
        const gy = world.getRawTerrainHeight(gx, gz);
        if (gy < T.WATER_Y + 0.30) continue;
        grassSpots.push({ x: gx, y: gy - 0.04, z: gz, s: 0.74 + rng() * 0.78, yaw: rng() * M.TWO_PI, tint: rng() });
      }
    }
  };
  edgeGrassAlong(world.mainRoadPoints, 9.2);
  edgeGrassAlong(world.dirtTrailPoints, 8.2);
  // Fill meadows & clearings across the expanded valley
  let tries = 0;
  while (grassSpots.length < 2400 && tries < 5000) {
    tries++;
    const gx = (rng() * 2 - 1) * (T.WORLD_HALF - 45);
    const gz = (rng() * 2 - 1) * (T.WORLD_HALF - 45);
    if (Math.hypot(gx, gz - 2) < 18) continue;
    const road = world.queryRoad(gx, gz);
    if (road.dist < road.halfW + 1.2) continue;
    const gy = world.getRawTerrainHeight(gx, gz);
    if (gy < T.WATER_Y + 0.25) continue;
    grassSpots.push({ x: gx, y: gy - 0.04, z: gz, s: 0.75 + rng() * 0.85, yaw: rng() * M.TWO_PI, tint: rng() });
  }

  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassSpots.length);
  grassInst.receiveShadow = true;
  grassInst.frustumCulled = false;
  for (let i = 0; i < grassSpots.length; i++) {
    const g = grassSpots[i];
    dummy.position.set(g.x, g.y, g.z);
    dummy.rotation.set(0, g.yaw, 0);
    dummy.scale.setScalar(g.s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    const v = 0.80 + g.tint * 0.34;
    col.setRGB(v, v * 1.04, v * 0.88);
    grassInst.setColorAt(i, col);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  // --- C. MOSS-CAPPED SCULPTED GRANITE BOULDERS (~120 detailed PBR boulders!) ---
  const rockGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const rp = rockGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i);
    const n = M.fbm2D(x * 1.6 + z * 0.9 + 5.2, y * 1.7 - z * 1.1 + 3.4, 3);
    const sc = 0.74 + n * 0.48;
    rp.setXYZ(i, x * sc, y * sc * 0.78, z * sc);
  }
  rockGeo.computeVertexNormals();

  // Granite + Automatic Procedural Green Moss on Top Surfaces!
  const rockMat = new THREE.MeshStandardMaterial({
    map: tex.graniteRock.map,
    bumpMap: tex.graniteRock.bump,
    bumpScale: 0.22,
    roughness: 0.88,
    metalness: 0.04
  });
  rockMat.customProgramCacheKey = () => 'timberline-moss-rock-v1';
  rockMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRockWorldNormal;`)
      .replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        mat3 rm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          rm = mat3(modelMatrix) * mat3(instanceMatrix);
        #endif
        vRockWorldNormal = normalize(rm * objectNormal);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRockWorldNormal;`)
      .replace('#include <map_fragment>', `
        #include <map_fragment>
        float moss = smoothstep(0.50, 0.85, vRockWorldNormal.y);
        float rockLum = dot(diffuseColor.rgb, vec3(0.333));
        vec3 mossCol = vec3(0.052, 0.140, 0.030) * (0.65 + 2.2 * rockLum);
        diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, moss * 0.82);
      `);
  };

  const boulders = world.boulderList || [];
  if (boulders.length > 0) {
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, boulders.length);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    rockInst.frustumCulled = false;
    for (let i = 0; i < boulders.length; i++) {
      const b = boulders[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.rxRot, b.yaw, b.rzRot);
      dummy.scale.set(b.rx, b.ry, b.rz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    group.add(rockInst);
  }

  function applyBiomeUnderstoryColors(biome) {
    const isAutumn = biome.autumnMix > 0.5;
    const isMisty = biome.id === 'misty';
    const isNight = biome.nightMix > 0.5;
    for (let i = 0; i < fernSpots.length; i++) {
      const v = 0.78 + fernSpots[i].tint * 0.36;
      if (isAutumn) col.setRGB(v * 1.18, v * 0.84, v * 0.45);
      else if (isMisty) col.setRGB(v * 0.80, v * 1.06, v * 0.96);
      else if (isNight) col.setRGB(0.68, 0.82, 0.96);
      else col.setRGB(v * 0.94, v * 1.04, v * 0.88);
      fernInst.setColorAt(i, col);
    }
    fernInst.instanceColor.needsUpdate = true;
    for (let i = 0; i < grassSpots.length; i++) {
      const v = 0.80 + grassSpots[i].tint * 0.34;
      if (isAutumn) col.setRGB(v * 1.24, v * 0.88, v * 0.44);
      else if (isMisty) col.setRGB(v * 0.84, v * 1.06, v * 0.96);
      else if (isNight) col.setRGB(0.70, 0.82, 0.95);
      else col.setRGB(v, v * 1.04, v * 0.88);
      grassInst.setColorAt(i, col);
    }
    grassInst.instanceColor.needsUpdate = true;
  }

  return { group, applyBiomeUnderstoryColors };
}

// =========================================================================
// 4. DETAILED TEXTURED WORLD STRUCTURES (Bridges, Ramps, Ranger Lodge, Arch, Logs, Water)
// =========================================================================
export function buildWorldStructures(world, tex) {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.woodPlank.map,
    bumpMap: tex.woodPlank.bump,
    bumpScale: 0.18,
    roughness: 0.86,
    metalness: 0.04
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: tex.barkPine.map,
    bumpMap: tex.barkPine.bump,
    bumpScale: 0.22,
    roughness: 0.92,
    color: 0xbda892
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: tex.roofShingle.map,
    bumpMap: tex.roofShingle.bump,
    bumpScale: 0.22,
    roughness: 0.84
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.graniteRock.map,
    bumpMap: tex.graniteRock.bump,
    bumpScale: 0.20,
    roughness: 0.90
  });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: 0xffd275,
    emissive: 0xffa62b,
    emissiveIntensity: 1.45,
    roughness: 0.18
  });
  const chevronMat = new THREE.MeshStandardMaterial({
    color: 0xf59f00,
    emissive: 0x6b3a00,
    emissiveIntensity: 0.35,
    roughness: 0.55
  });
  const cutEndMat = new THREE.MeshStandardMaterial({ color: 0xb89462, roughness: 0.88 });

  // 1. WEATHERED TIMBER BRIDGES over Redwood Creek
  for (const br of world.bridges) {
    const bg = new THREE.Group();
    bg.position.set(br.x, 0, br.z);
    bg.rotation.y = br.yaw;

    const halfL = br.length * 0.5 + 4.0;
    const halfW = br.width * 0.5;
    const planks = 26;
    const plankLen = (halfL * 2) / planks;

    for (let i = 0; i < planks; i++) {
      const t = -1 + ((i + 0.5) / planks) * 2;
      const pz = t * halfL;
      const py = br.deckY + Math.cos(Math.abs(t) * M.PI * 0.5) * 0.78;
      const slope = -Math.sin(t * M.PI * 0.5) * (M.PI * 0.5 * 0.78 / halfL);

      const plank = new THREE.Mesh(new THREE.BoxGeometry(br.width, 0.28, plankLen * 0.94), woodMat);
      plank.position.set(0, py - 0.14, pz);
      plank.rotation.x = -Math.atan(slope);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bg.add(plank);

      if (i % 3 === 0) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 5.2, 8), darkWoodMat);
          post.position.set(side * (halfW - 0.24), py - 1.5, pz);
          post.castShadow = true;
          bg.add(post);
        }
      }
    }
    // Side handrails
    for (const side of [-1, 1]) {
      const px = side * (halfW - 0.24);
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, halfL * 0.92), woodMat);
      r1.position.set(px, br.deckY + 1.28, -halfL * 0.44);
      r1.rotation.x = -0.045;
      r1.castShadow = true;
      bg.add(r1);
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, halfL * 0.92), woodMat);
      r2.position.set(px, br.deckY + 1.28, halfL * 0.44);
      r2.rotation.x = 0.045;
      r2.castShadow = true;
      bg.add(r2);
    }
    group.add(bg);
  }

  // 2. WEATHERED TIMBER STUNT JUMP RAMPS
  for (const rm of world.ramps) {
    const rg = new THREE.Group();
    rg.position.set(rm.x, rm.baseY, rm.z);
    rg.rotation.y = rm.yaw;
    const hl = rm.length * 0.5;
    const segs = 6;
    const segL = rm.length / segs;

    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const h0 = (t0 * t0 * 0.35 + t0 * 0.65) * rm.height;
      const h1 = (t1 * t1 * 0.35 + t1 * 0.65) * rm.height;
      const hm = (h0 + h1) * 0.5;
      const ang = Math.atan2(h1 - h0, segL);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(rm.width, 0.24, Math.hypot(segL, h1 - h0)), i === segs - 1 ? chevronMat : woodMat);
      deck.position.set(0, hm - 0.12, -hl + (i + 0.5) * segL);
      deck.rotation.x = -ang;
      deck.castShadow = true;
      deck.receiveShadow = true;
      rg.add(deck);

      // Timber support crib under ramp
      if (hm > 0.35) {
        const crib = new THREE.Mesh(new THREE.BoxGeometry(rm.width * 0.92, hm, segL * 0.85), darkWoodMat);
        crib.position.set(0, hm * 0.5 - 0.2, -hl + (i + 0.5) * segL);
        crib.castShadow = true;
        rg.add(crib);
      }
    }
    group.add(rg);
  }

  // 3. TIMBERLINE RACEWAY START/FINISH GANTRY, RANGER LODGE & CAMPFIRE!
  const archY = world.getRawTerrainHeight(0, 22);
  const archG = new THREE.Group();
  archG.position.set(0, archY, 22);
  for (const sx of [-10.8, 10.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 8.6, 10), darkWoodMat);
    col.position.set(sx, 4.1, 0);
    col.castShadow = true;
    archG.add(col);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 23.6, 10), darkWoodMat);
  beam.rotation.z = Math.PI * 0.5;
  beam.position.set(0, 8.0, 0);
  beam.castShadow = true;
  archG.add(beam);

  // Crisp checkered racing START / FINISH overhead banner texture!
  const banC = document.createElement('canvas');
  banC.width = 512; banC.height = 128;
  const bCtx = banC.getContext('2d');
  bCtx.fillStyle = '#0f1b14';
  bCtx.fillRect(0, 0, 512, 128);
  // Checkered border strips top & bottom
  const sq = 16;
  for (let x = 0; x < 512; x += sq) {
    for (const row of [0, 112]) {
      bCtx.fillStyle = (((x / sq) + (row ? 1 : 0)) % 2 === 0) ? '#f8fafc' : '#111827';
      bCtx.fillRect(x, row, sq, sq);
    }
  }
  bCtx.fillStyle = '#22c55e';
  bCtx.fillRect(0, 16, 512, 6);
  bCtx.fillRect(0, 106, 512, 6);
  bCtx.fillStyle = '#ffffff';
  bCtx.font = '900 40px system-ui, sans-serif';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.fillText('TIMBERLINE RACEWAY', 256, 54);
  bCtx.fillStyle = '#fbbf24';
  bCtx.font = '800 22px system-ui, sans-serif';
  bCtx.fillText('START  /  FINISH', 256, 88);
  const banTex = new THREE.CanvasTexture(banC);
  banTex.colorSpace = THREE.SRGBColorSpace;
  const banMat = new THREE.MeshStandardMaterial({ map: banTex, roughness: 0.45, emissive: 0x102818, emissiveIntensity: 0.45 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(16.4, 2.2, 0.42), [darkWoodMat, darkWoodMat, darkWoodMat, darkWoodMat, banMat, banMat]);
  sign.position.set(0, 6.75, 0);
  sign.castShadow = true;
  archG.add(sign);

  // Painted checkered start/finish strip flush across the road beneath the gantry!
  const lineC = document.createElement('canvas');
  lineC.width = 256; lineC.height = 64;
  const lCtx = lineC.getContext('2d');
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 16; c++) {
      lCtx.fillStyle = ((r + c) % 2 === 0) ? '#f8fafc' : '#18181b';
      lCtx.fillRect(c * 16, r * 32, 16, 32);
    }
  }
  const lineTex = new THREE.CanvasTexture(lineC);
  lineTex.colorSpace = THREE.SRGBColorSpace;
  const finishStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(16.8, 2.2),
    new THREE.MeshStandardMaterial({ map: lineTex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  finishStrip.rotation.x = -Math.PI * 0.5;
  finishStrip.position.set(0, 0.08, 0);
  finishStrip.receiveShadow = true;
  archG.add(finishStrip);
  group.add(archG);

  // Cozy Notched-Log Ranger Lodge at (-26, 4)
  const cx = -26, cz = 4;
  const cy = world.getRawTerrainHeight(cx, cz);
  const lodge = new THREE.Group();
  lodge.position.set(cx, cy, cz);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(9.2, 4.4, 12.2), woodMat);
  walls.position.set(0, 2.2, 0);
  walls.castShadow = true; walls.receiveShadow = true;
  lodge.add(walls);

  // Corner protruding notched log ends!
  for (let row = 0; row < 7; row++) {
    const ly = 0.45 + row * 0.58;
    for (const sx of [-4.6, 4.6]) {
      const logEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 13.0, 8), darkWoodMat);
      logEnd.rotation.x = Math.PI * 0.5;
      logEnd.position.set(sx, ly, 0);
      lodge.add(logEnd);
    }
  }
  // Steep alpine cedar-shingled gable roof
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.32, 14.2), roofMat);
  roofL.position.set(-2.6, 6.0, 0); roofL.rotation.z = 0.62; roofL.castShadow = true;
  lodge.add(roofL);
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.32, 14.2), roofMat);
  roofR.position.set(2.6, 6.0, 0); roofR.rotation.z = -0.62; roofR.castShadow = true;
  lodge.add(roofR);
  // Gable end triangles
  const gableGeo = new THREE.ConeGeometry(4.65, 3.3, 4);
  gableGeo.rotateY(Math.PI * 0.25);
  gableGeo.scale(1.42, 1, 1.85);
  const gable = new THREE.Mesh(gableGeo, woodMat);
  gable.position.set(0, 5.9, 0);
  lodge.add(gable);
  // Stone chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 1.6), stoneMat);
  chim.position.set(-2.6, 6.2, -2.8); chim.castShadow = true;
  lodge.add(chim);
  // Timber Porch & Pillars
  const porch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 11.6), woodMat);
  porch.position.set(5.7, 0.28, 0); porch.receiveShadow = true;
  lodge.add(porch);
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.26, 13.0), roofMat);
  porchRoof.position.set(5.9, 4.15, 0); porchRoof.rotation.z = -0.18; porchRoof.castShadow = true;
  lodge.add(porchRoof);
  for (const pz of [-4.8, -1.6, 1.6, 4.8]) {
    const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.9, 8), darkWoodMat);
    pp.position.set(6.5, 2.2, pz); pp.castShadow = true;
    lodge.add(pp);
  }
  // Glowing multi-pane warm lodge windows & heavy timber door
  for (const wz of [-2.8, 2.8]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 2.2), warmWinMat);
    win.position.set(4.62, 2.4, wz);
    lodge.add(win);
  }
  const winN = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.14), warmWinMat);
  winN.position.set(0, 2.4, 6.12);
  lodge.add(winN);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 1.45), darkWoodMat);
  door.position.set(4.62, 1.5, 0);
  lodge.add(door);
  group.add(lodge);

  // Stone-ringed crackling campfire at Basecamp
  const fx = world.campfirePos[0], fz = world.campfirePos[2];
  const fy = world.getRawTerrainHeight(fx, fz);
  const fireG = new THREE.Group();
  fireG.position.set(fx, fy, fz);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * M.TWO_PI;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), stoneMat);
    st.position.set(Math.cos(a) * 1.15, 0.16, Math.sin(a) * 1.15);
    st.scale.set(1.1, 0.72, 1.0);
    fireG.add(st);
  }
  const ember = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.45, 1),
    new THREE.MeshStandardMaterial({ color: 0xff6600, emissive: 0xff4500, emissiveIntensity: 2.2 })
  );
  ember.position.set(0, 0.28, 0);
  fireG.add(ember);
  const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 3.2, 10), darkWoodMat);
  bench.rotation.x = Math.PI * 0.5;
  bench.position.set(2.9, 0.32, 1.2);
  bench.castShadow = true;
  fireG.add(bench);
  group.add(fireG);

  // 4. DETAILED BARK-TEXTURED FALLEN LOGS (Monster Truck Crushables!)
  for (const lg of world.logs) {
    const logG = new THREE.Group();
    logG.position.set(lg.x, lg.y, lg.z);
    logG.rotation.y = lg.yaw;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(lg.r * 0.92, lg.r, lg.len, 12), [darkWoodMat, cutEndMat, cutEndMat]);
    trunk.rotation.x = Math.PI * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    logG.add(trunk);
    group.add(logG);
  }

  // 5. ROADSIDE TIMBER REFLECTOR POSTS along the 4.5 km Grand Circuit!
  const postMat = darkWoodMat;
  const reflMat = new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xf59f00, emissiveIntensity: 1.2 });
  const pts = world.mainRoadPoints;
  const postPositions = [];
  for (let i = 0; i < pts.length; i += 8) {
    const p = pts[i], pn = pts[(i + 1) % pts.length];
    const dx = pn[0] - p[0], dz = pn[1] - p[1];
    const l = Math.hypot(dx, dz) || 1;
    const sx = -dz / l, sz = dx / l;
    for (const sgn of [-1, 1]) {
      const px = p[0] + sx * sgn * 10.2;
      const pz = p[1] + sz * sgn * 10.2;
      const py = world.getRawTerrainHeight(px, pz);
      if (py < T.WATER_Y + 0.45 || Math.hypot(px, pz - 4) < 26) continue;
      postPositions.push([px, py, pz]);
    }
  }
  const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), postMat, postPositions.length);
  const reflInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), reflMat, postPositions.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postPositions.length; i++) {
    const [px, py, pz] = postPositions[i];
    dummy.position.set(px, py + 0.55, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(px, py + 0.94, pz);
    dummy.updateMatrix();
    reflInst.setMatrixAt(i, dummy.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  reflInst.instanceMatrix.needsUpdate = true;
  postInst.frustumCulled = false;
  reflInst.frustumCulled = false;
  postInst.castShadow = true;
  group.add(postInst);
  group.add(reflInst);

  // 6. REALISTIC ANIMATED FLOWING REDWOOD CREEK WATER (single source of truth from world.js!)
  const waterSegs = 220;
  const extent = T.WORLD_HALF + 40;
  const wPos = [], wUv = [], wIdx = [];
  for (let i = 0; i <= waterSegs; i++) {
    const t = i / waterSegs;
    const z = -extent + t * (extent * 2);
    const rcx = T.riverCenterX(z);
    const rw = T.riverHalfWidth(z) * 1.62;
    wPos.push(rcx - rw, T.WATER_Y, z, rcx + rw, T.WATER_Y, z);
    wUv.push(0, t * 88, 2.5, t * 88);
    if (i < waterSegs) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      wIdx.push(a, c, d, a, d, b);
    }
  }
  const wGeo = new THREE.BufferGeometry();
  wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
  wGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
  wGeo.setIndex(wIdx);
  wGeo.computeVertexNormals();

  const wNorm = tex.waterNormal;
  wNorm.repeat.set(1, 1);
  const wMat = new THREE.MeshPhysicalMaterial({
    color: 0x166475,
    normalMap: wNorm,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.84,
    envMapIntensity: 1.5
  });
  const waterMesh = new THREE.Mesh(wGeo, wMat);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  return { group, waterMesh, waterNormalTex: wNorm };
}
