// Timberline Drive - Procedural 3D Forest World, Roads, River, Bridges, Ramps & Biomes
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const M = T.Math;

  const WORLD_HALF = 300;
  const WATER_Y = -0.35;

  // Four rich forest atmospheres (switchable instantaneously in real time!)
  const BIOMES = [
    {
      id: 'golden',
      name: 'Golden Pine',
      sunDir: M.v3Norm([0.55, 0.52, 0.65]),
      sunColor: [1.05, 0.90, 0.68],
      skyTop: [0.22, 0.52, 0.82],
      skyHorizon: [0.96, 0.78, 0.56],
      fogColor: [0.85, 0.76, 0.62],
      fogDensity: 0.0024,
      ambientSky: [0.44, 0.52, 0.62],
      ambientGround: [0.26, 0.24, 0.18],
      autumnMix: 0.0,
      nightMix: 0.0,
      headlightsAuto: false
    },
    {
      id: 'misty',
      name: 'Misty Redwood',
      sunDir: M.v3Norm([-0.42, 0.66, 0.62]),
      sunColor: [0.88, 0.95, 0.98],
      skyTop: [0.36, 0.58, 0.68],
      skyHorizon: [0.76, 0.86, 0.86],
      fogColor: [0.70, 0.80, 0.80],
      fogDensity: 0.0036,
      ambientSky: [0.46, 0.56, 0.60],
      ambientGround: [0.20, 0.26, 0.24],
      autumnMix: 0.0,
      nightMix: 0.0,
      headlightsAuto: false
    },
    {
      id: 'autumn',
      name: 'Autumn Maple',
      sunDir: M.v3Norm([0.68, 0.44, -0.58]),
      sunColor: [1.08, 0.82, 0.56],
      skyTop: [0.24, 0.42, 0.74],
      skyHorizon: [0.95, 0.68, 0.46],
      fogColor: [0.84, 0.68, 0.54],
      fogDensity: 0.0026,
      ambientSky: [0.48, 0.44, 0.54],
      ambientGround: [0.32, 0.20, 0.14],
      autumnMix: 1.0,
      nightMix: 0.0,
      headlightsAuto: false
    },
    {
      id: 'midnight',
      name: 'Midnight Woods',
      sunDir: M.v3Norm([-0.35, 0.72, -0.58]),
      sunColor: [0.32, 0.44, 0.68],
      skyTop: [0.03, 0.05, 0.12],
      skyHorizon: [0.09, 0.14, 0.24],
      fogColor: [0.07, 0.10, 0.17],
      fogDensity: 0.0038,
      ambientSky: [0.12, 0.17, 0.28],
      ambientGround: [0.06, 0.08, 0.10],
      autumnMix: 0.0,
      nightMix: 1.0,
      headlightsAuto: true
    }
  ];

  // Control points for the main closed forest loop road (~1.35 km)
  const MAIN_ROAD_CTRL = [
    [0, -10],
    [0, 58],
    [22, 128],
    [82, 178],
    [156, 170],
    [206, 114],
    [214, 34],
    [176, -34],
    [188, -112],
    [140, -176],
    [54, -184],
    [-34, -174],
    [-124, -152],
    [-186, -86],
    [-188, 12],
    [-146, 98],
    [-76, 108],
    [-26, 48],
    [-6, -42],
    [0, -78]
  ];

  // Secondary dirt rally shortcut across central forest & creek ford
  const DIRT_TRAIL_CTRL = [
    [-146, 98],
    [-88, 34],
    [-26, -12],
    [34, -46],
    [98, -42],
    [176, -34]
  ];

  function riverCenterX(z) {
    return 72 + Math.sin(z * 0.015) * 34 + Math.cos(z * 0.008) * 16;
  }

  function riverHalfWidth(z) {
    return 10.5 + Math.sin(z * 0.025 + 1.2) * 2.2;
  }

  class ForestWorld {
    constructor() {
      this.roadSegments = [];
      this.mainRoadPoints = [];
      this.dirtTrailPoints = [];
      this.bridges = [];
      this.ramps = [];
      this.logs = [];
      this.crates = [];
      this.colliders = []; // { x, z, r, type }
      this.checkpoints = [];
      this.campfirePos = [-17.5, 0, 12.5];

      this._buildRoadSplines();
      this._placeBridgesAndRamps();
      this._buildCheckpoints();
      this._buildStaticPropsAndMeshes();
    }

    _buildRoadSplines() {
      const mainSamples = 200;
      for (let i = 0; i < mainSamples; i++) {
        this.mainRoadPoints.push(M.sampleCatmullRom(MAIN_ROAD_CTRL, i / mainSamples, true));
      }
      for (let i = 0; i < mainSamples; i++) {
        const a = this.mainRoadPoints[i];
        const b = this.mainRoadPoints[(i + 1) % mainSamples];
        this.roadSegments.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], halfW: 7.4, kind: 'main' });
      }

      const dirtSamples = 64;
      for (let i = 0; i <= dirtSamples; i++) {
        this.dirtTrailPoints.push(M.sampleCatmullRom(DIRT_TRAIL_CTRL, i / dirtSamples, false));
      }
      for (let i = 0; i < dirtSamples; i++) {
        const a = this.dirtTrailPoints[i];
        const b = this.dirtTrailPoints[i + 1];
        this.roadSegments.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], halfW: 5.4, kind: 'dirt' });
      }
    }

    // Distance to nearest road centerline + road type
    queryRoad(x, z) {
      let bestDistSq = 1e9;
      let bestKind = 'none';
      let bestHalfW = 7.0;
      let bestCx = x, bestCz = z;
      let bestDirX = 0, bestDirZ = 1;

      const segs = this.roadSegments;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        // Quick bounding reject
        const minX = (s.ax < s.bx ? s.ax : s.bx) - 18;
        const maxX = (s.ax > s.bx ? s.ax : s.bx) + 18;
        if (x < minX || x > maxX) continue;
        const minZ = (s.az < s.bz ? s.az : s.bz) - 18;
        const maxZ = (s.az > s.bz ? s.az : s.bz) + 18;
        if (z < minZ || z > maxZ) continue;

        const r = M.distToSegmentSq(x, z, s.ax, s.az, s.bx, s.bz);
        if (r.distSq < bestDistSq) {
          bestDistSq = r.distSq;
          bestKind = s.kind;
          bestHalfW = s.halfW;
          bestCx = r.cx;
          bestCz = r.cz;
          const dx = s.bx - s.ax, dz = s.bz - s.az;
          const l = Math.hypot(dx, dz) || 1;
          bestDirX = dx / l;
          bestDirZ = dz / l;
        }
      }
      return {
        dist: Math.sqrt(bestDistSq),
        halfW: bestHalfW,
        kind: bestKind,
        cx: bestCx,
        cz: bestCz,
        dirX: bestDirX,
        dirZ: bestDirZ
      };
    }

    _placeBridgesAndRamps() {
      // Find crossings of main road over river to place arched wooden bridges
      const pts = this.mainRoadPoints;
      const foundCrossings = [];
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        const d0 = p0[0] - riverCenterX(p0[1]);
        const d1 = p1[0] - riverCenterX(p1[1]);
        if ((d0 <= 0 && d1 > 0) || (d0 >= 0 && d1 < 0)) {
          const t = Math.abs(d0) / (Math.abs(d0) + Math.abs(d1) + 1e-6);
          const cx = M.lerp(p0[0], p1[0], t);
          const cz = M.lerp(p0[1], p1[1], t);
          const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
          const yaw = Math.atan2(dx, dz);
          // Avoid duplicate close crossings
          if (!foundCrossings.some((c) => Math.hypot(c.x - cx, c.z - cz) < 35)) {
            foundCrossings.push({
              x: cx,
              z: cz,
              yaw,
              length: 28,
              width: 11.4,
              deckY: 1.55
            });
          }
        }
      }
      this.bridges = foundCrossings;

      // Hand-placed wooden stunt jump ramps along scenic spots & Stunt Yard!
      const rampDefs = [
        { x: 0, z: 36, yaw: 0, length: 11.5, width: 6.2, height: 2.35 },
        { x: -72, z: -64, yaw: 0.45, length: 13.0, width: 7.4, height: 3.1 },
        { x: -94, z: -84, yaw: -0.65, length: 12.0, width: 7.0, height: 2.8 },
        { x: 162, z: 96, yaw: 2.45, length: 11.5, width: 6.4, height: 2.4 },
        { x: -162, z: -22, yaw: 0.08, length: 12.0, width: 6.4, height: 2.5 },
        { x: 56, z: -182, yaw: -1.48, length: 12.0, width: 6.4, height: 2.6 }
      ];
      for (const rd of rampDefs) {
        const baseH = this.getRawTerrainHeight(rd.x, rd.z);
        this.ramps.push(Object.assign({ baseY: baseH }, rd));
      }
    }

    _buildCheckpoints() {
      // 12 Trail Rally checkpoints evenly distributed around main forest loop!
      const count = 12;
      const pts = this.mainRoadPoints;
      const n = pts.length;
      for (let i = 0; i < count; i++) {
        // Start checkpoint 0 ahead of start arch
        const idx = Math.floor(((i + 0.65) / count) * n) % n;
        const p = pts[idx];
        const pNext = pts[(idx + 2) % n];
        const yaw = Math.atan2(pNext[0] - p[0], pNext[1] - p[1]);
        const y = this.getGroundHeight(p[0], p[1]);
        this.checkpoints.push({
          index: i,
          x: p[0],
          y,
          z: p[1],
          yaw,
          radius: 10.5
        });
      }
    }

    // Raw natural heightfield (before bridges & ramps)
    getRawTerrainHeight(x, z) {
      // Base rolling hills (always safely above WATER_Y except inside the carved creek channel)
      const n1 = M.fbm2D(x * 0.0045 + 11.3, z * 0.0045 - 7.1, 3);
      const n2 = M.fbm2D(x * 0.014 - 4.2, z * 0.014 + 9.4, 2);
      let h = 1.65 + n1 * 17.5 + (n2 - 0.5) * 3.4;

      // Keep Basecamp clearing around (0, 0) smoothly flat & welcoming
      const dBase = Math.hypot(x, z);
      const baseFlat = 1 - M.smoothstep(22, 62, dBase);
      h = M.lerp(h, 1.35, baseFlat);

      // Keep Stunt Timber Yard clearing around (-82, -74) relatively gentle
      const dStunt = Math.hypot(x + 82, z + 74);
      const stuntFlat = 1 - M.smoothstep(24, 52, dStunt);
      h = M.lerp(h, 2.2, stuntFlat * 0.78);

      // Sculpt scenic valley for the forest creek / river
      const rx = riverCenterX(z);
      const rw = riverHalfWidth(z);
      const distRiv = Math.abs(x - rx);
      if (distRiv < rw * 2.5) {
        const carve = 1 - M.smoothstep(rw * 0.58, rw * 2.35, distRiv);
        // Shallow ford zone near z ~ -44 (where dirt shortcut crosses)
        const fordBlend = 1 - M.smoothstep(10, 26, Math.abs(z + 44));
        const bedDepth = M.lerp(-1.85, -0.68, fordBlend);
        h = M.lerp(h, bedDepth, carve);
      }

      // Scenic Mountain Rim around outer perimeter so the valley feels bounded naturally
      const edgeDist = Math.max(Math.abs(x), Math.abs(z));
      if (edgeDist > WORLD_HALF - 65) {
        const rimT = M.smoothstep(WORLD_HALF - 65, WORLD_HALF + 20, edgeDist);
        const rimNoise = 0.7 + 0.6 * M.noise2D(x * 0.03, z * 0.03);
        h += rimT * rimT * 46.0 * rimNoise;
      }

      return h;
    }

    // Complete drivable ground height (terrain + bridges + jump ramps)
    getSurfaceInfo(x, z) {
      let h = this.getRawTerrainHeight(x, z);
      let surface = 'grass';

      // Check road proximity
      const road = this.queryRoad(x, z);
      if (road.dist < road.halfW) {
        surface = road.kind === 'main' ? 'road' : 'dirt';
      } else if (road.dist < road.halfW + 3.2) {
        surface = 'dirt';
      }

      // Check wooden bridges (elevated arch over river)
      for (let i = 0; i < this.bridges.length; i++) {
        const br = this.bridges[i];
        const dx = x - br.x, dz = z - br.z;
        const c = Math.cos(-br.yaw), s = Math.sin(-br.yaw);
        const lx = dx * c + dz * s;
        const lz = -dx * s + dz * c;
        const halfL = br.length * 0.5 + 3.5;
        const halfW = br.width * 0.5;
        if (Math.abs(lx) < halfW && Math.abs(lz) < halfL) {
          const u = Math.abs(lz) / halfL; // 0 at center, 1 at ends
          const arch = Math.cos(u * M.PI * 0.5);
          const bridgeH = M.lerp(h, br.deckY + arch * 0.65, M.smoothstep(1.0, 0.62, u));
          if (bridgeH >= h - 0.15) {
            h = bridgeH;
            surface = 'bridge';
          }
        }
      }

      // Check wooden stunt jump ramps
      for (let i = 0; i < this.ramps.length; i++) {
        const rm = this.ramps[i];
        const dx = x - rm.x, dz = z - rm.z;
        const c = Math.cos(-rm.yaw), s = Math.sin(-rm.yaw);
        const lx = dx * c + dz * s;
        const lz = -dx * s + dz * c;
        const halfL = rm.length * 0.5;
        const halfW = rm.width * 0.5;
        if (Math.abs(lx) <= halfW && lz >= -halfL && lz <= halfL) {
          const t = (lz + halfL) / rm.length; // 0 at low entry, 1 at launch lip
          const rampH = rm.baseY + (t * t * 0.35 + t * 0.65) * rm.height;
          if (rampH > h) {
            h = rampH;
            surface = 'ramp';
          }
        }
      }

      // Check if underwater in river (strictly inside river channel & not on bridge/ramp)
      if (surface !== 'bridge' && surface !== 'ramp' && h < WATER_Y + 0.06 &&
          Math.abs(x - riverCenterX(z)) < riverHalfWidth(z) * 1.45) {
        surface = 'water';
      }

      return { height: h, surface, road };
    }

    getGroundHeight(x, z) {
      return this.getSurfaceInfo(x, z).height;
    }

    getSurfaceNormal(x, z) {
      const eps = 0.65;
      const hL = this.getGroundHeight(x - eps, z);
      const hR = this.getGroundHeight(x + eps, z);
      const hD = this.getGroundHeight(x, z - eps);
      const hU = this.getGroundHeight(x, z + eps);
      return M.v3Norm([hL - hR, 2 * eps, hD - hU]);
    }

    // =========================================================================
    // PROCEDURAL 3D MESH GENERATION FOR TERRAIN, WATER & FOREST SCENERY
    // =========================================================================
    _buildStaticPropsAndMeshes() {
      const terrainMB = new T.MeshBuilder();
      const waterMB = new T.MeshBuilder();
      const forestMB = new T.MeshBuilder();

      // 1. TERRAIN MESH (120 x 120 grid with road/grass/rock/sand vertex coloring)
      const grid = 120;
      const extent = WORLD_HALF + 25;
      const step = (extent * 2) / grid;
      const hGrid = new Float32Array((grid + 1) * (grid + 1));
      const cGrid = new Array((grid + 1) * (grid + 1));

      for (let gz = 0; gz <= grid; gz++) {
        const z = -extent + gz * step;
        for (let gx = 0; gx <= grid; gx++) {
          const x = -extent + gx * step;
          const idx = gz * (grid + 1) + gx;
          const h = this.getRawTerrainHeight(x, z);
          hGrid[idx] = h;

          // Vertex color based on road, river sand, elevation & subtle organic noise
          const road = this.queryRoad(x, z);
          const nVar = M.noise2D(x * 0.045, z * 0.045);
          const rx = riverCenterX(z);
          const distRiv = Math.abs(x - rx);
          const rw = riverHalfWidth(z);

          let col;
          if (h < WATER_Y + 0.35 && distRiv < rw * 1.65) {
            // Wet sandy/pebbly creek bank & bed
            col = M.rgbMix([0.46, 0.42, 0.33], [0.62, 0.56, 0.42], M.clamp((h + 1.5) / 2.0, 0, 1));
          } else if (road.dist < road.halfW * 0.88) {
            // Main forest road (warm packed earth / alpine tarmac-gravel) or dirt rally trail
            if (road.kind === 'main') {
              col = M.rgbMix([0.33, 0.32, 0.30], [0.40, 0.37, 0.33], nVar);
            } else {
              col = M.rgbMix([0.52, 0.38, 0.25], [0.60, 0.45, 0.30], nVar);
            }
          } else if (road.dist < road.halfW + 3.0) {
            // Dusty forest road shoulder blending into moss/grass
            const t = M.smoothstep(road.halfW * 0.88, road.halfW + 3.0, road.dist);
            const roadCol = road.kind === 'main' ? [0.44, 0.39, 0.31] : [0.54, 0.40, 0.27];
            const grassCol = [0.22 + nVar * 0.08, 0.40 + nVar * 0.11, 0.17 + nVar * 0.05];
            col = M.rgbMix(roadCol, grassCol, t);
          } else if (h > 14.5) {
            // Rocky highland alpine ridges
            const t = M.smoothstep(14.5, 28, h);
            const grassCol = [0.23, 0.38, 0.18];
            const rockCol = [0.46 + nVar * 0.08, 0.47 + nVar * 0.07, 0.48 + nVar * 0.07];
            col = M.rgbMix(grassCol, rockCol, t);
          } else {
            // Lush forest floor (mossy emerald + pine needle ochre pockets)
            const meadow = M.noise2D(x * 0.015 + 3.1, z * 0.015 - 2.4);
            const deepMoss = [0.17, 0.34, 0.15];
            const brightGrass = [0.30, 0.49, 0.20];
            const pineFloor = [0.34, 0.33, 0.18];
            col = M.rgbMix(deepMoss, brightGrass, nVar);
            if (meadow > 0.65) {
              col = M.rgbMix(col, pineFloor, (meadow - 0.65) * 1.4);
            }
          }
          // Subtle basecamp gravel plaza tint
          const dBase = Math.hypot(x, z);
          if (dBase < 16) {
            const bt = 1 - M.smoothstep(10, 16, dBase);
            col = M.rgbMix(col, [0.45, 0.41, 0.35], bt * 0.72);
          }
          cGrid[idx] = col;
        }
      }

      const terrainMat = [0.08, 0.0, 0.0];
      for (let gz = 0; gz < grid; gz++) {
        const z0 = -extent + gz * step;
        const z1 = z0 + step;
        for (let gx = 0; gx < grid; gx++) {
          const x0 = -extent + gx * step;
          const x1 = x0 + step;
          const i00 = gz * (grid + 1) + gx;
          const i10 = i00 + 1;
          const i01 = i00 + (grid + 1);
          const i11 = i01 + 1;

          const p00 = [x0, hGrid[i00], z0];
          const p10 = [x1, hGrid[i10], z0];
          const p01 = [x0, hGrid[i01], z1];
          const p11 = [x1, hGrid[i11], z1];

          const colA = M.rgbMix(M.rgbMix(cGrid[i00], cGrid[i01], 0.5), cGrid[i11], 0.33);
          const colB = M.rgbMix(M.rgbMix(cGrid[i00], cGrid[i11], 0.5), cGrid[i10], 0.33);

          // Outward upward CCW triangles: p00 -> p01 -> p11 and p00 -> p11 -> p10
          terrainMB.pushTri(p00, p01, p11, colA, terrainMat);
          terrainMB.pushTri(p00, p11, p10, colB, terrainMat);
        }
      }

      // 2. SHIMMERING RIVER WATER RIBBON (flag = 2.0 enables animated water shimmer in shader!)
      const waterSegs = 90;
      const waterCol = [0.16, 0.54, 0.64];
      const waterMat = [0.85, 0.04, 2.0];
      for (let i = 0; i < waterSegs; i++) {
        const z0 = -extent + (i / waterSegs) * (extent * 2);
        const z1 = -extent + ((i + 1) / waterSegs) * (extent * 2);
        const cx0 = riverCenterX(z0), w0 = riverHalfWidth(z0) * 1.45;
        const cx1 = riverCenterX(z1), w1 = riverHalfWidth(z1) * 1.45;

        const a = [cx0 - w0, WATER_Y, z0];
        const b = [cx0 + w0, WATER_Y, z0];
        const c = [cx1 + w1, WATER_Y, z1];
        const d = [cx1 - w1, WATER_Y, z1];
        // Upward CCW: a -> d -> c -> b
        waterMB.pushQuad(a, d, c, b, waterCol, waterMat);
      }

      // 3. TIMBER BRIDGES
      const woodDark = [0.40, 0.27, 0.16];
      const woodPlank = [0.54, 0.38, 0.23];
      for (const br of this.bridges) {
        this._addBridgeGeometry(forestMB, br, woodPlank, woodDark);
      }

      // 4. WOODEN STUNT JUMP RAMPS (with bright painted chevron launch stripe!)
      for (const rm of this.ramps) {
        this._addRampGeometry(forestMB, rm);
      }

      // 5. TIMBERLINE BASECAMP: Ranger Lodge, Campfire & Welcome Arch!
      this._addBasecampGeometry(forestMB);

      // 6. FALLEN FOREST LOGS (Crushable by Monster Truck / Lifted Builds!)
      const rng = M.createRNG(20261230);
      this._placeFallenLogs(forestMB, rng);

      // 7. SMASHABLE WOODEN CRATES (Dynamic physics objects!)
      this._placeSmashableCrates(rng);

      // 8. DENSE PROCEDURAL FOREST TREES, BOULDERS, BUSHES & WILDFLOWERS
      this._populateForestScenery(forestMB, rng);

      this.terrainVertices = terrainMB.toFloat32Array();
      this.waterVertices = waterMB.toFloat32Array();
      this.forestVertices = forestMB.toFloat32Array();
    }

    _addBridgeGeometry(mb, br, plankCol, postCol) {
      const c = Math.cos(br.yaw), s = Math.sin(br.yaw);
      const toWorld = (lx, y, lz) => [
        br.x + lx * c + lz * s,
        y,
        br.z - lx * s + lz * c
      ];
      const halfL = br.length * 0.5 + 3.0;
      const halfW = br.width * 0.5;
      const planks = 18;

      for (let i = 0; i < planks; i++) {
        const t0 = -1 + (i / planks) * 2;
        const t1 = -1 + ((i + 1) / planks) * 2;
        const tm = (t0 + t1) * 0.5;
        const z0 = t0 * halfL, z1 = t1 * halfL;
        const y0 = br.deckY + Math.cos(Math.abs(t0) * M.PI * 0.5) * 0.65;
        const y1 = br.deckY + Math.cos(Math.abs(t1) * M.PI * 0.5) * 0.65;
        const shade = (i % 2 === 0) ? plankCol : M.rgbScale(plankCol, 0.92);

        const p00 = toWorld(-halfW, y0, z0);
        const p10 = toWorld(halfW, y0, z0);
        const p11 = toWorld(halfW, y1, z1);
        const p01 = toWorld(-halfW, y1, z1);
        const b00 = toWorld(-halfW, y0 - 0.35, z0);
        const b10 = toWorld(halfW, y0 - 0.35, z0);
        const b11 = toWorld(halfW, y1 - 0.35, z1);
        const b01 = toWorld(-halfW, y1 - 0.35, z1);

        // Top deck
        mb.pushQuad(p00, p01, p11, p10, shade, [0.12, 0, 0]);
        // Sides
        mb.pushQuad(b00, b01, p01, p00, postCol, [0.1, 0, 0]);
        mb.pushQuad(b11, b10, p10, p11, postCol, [0.1, 0, 0]);

        // Timber railing posts & beams every 3 planks
        if (i % 3 === 0) {
          const ym = br.deckY + Math.cos(Math.abs(tm) * M.PI * 0.5) * 0.65;
          for (const side of [-1, 1]) {
            const px = side * (halfW - 0.22);
            const pz = tm * halfL;
            mb.addTube(toWorld(px, ym - 2.2, pz), toWorld(px, ym + 1.05, pz), 0.16, 0.15, 5, postCol, [0.1, 0, 0]);
          }
        }
      }
      // Side guardrails
      for (const side of [-1, 1]) {
        const px = side * (halfW - 0.22);
        const pStart = toWorld(px, br.deckY + 0.92, -halfL * 0.85);
        const pMid = toWorld(px, br.deckY + 1.56, 0);
        const pEnd = toWorld(px, br.deckY + 0.92, halfL * 0.85);
        mb.addTube(pStart, pMid, 0.11, 0.11, 5, plankCol, [0.12, 0, 0]);
        mb.addTube(pMid, pEnd, 0.11, 0.11, 5, plankCol, [0.12, 0, 0]);
      }
    }

    _addRampGeometry(mb, rm) {
      const c = Math.cos(rm.yaw), s = Math.sin(rm.yaw);
      const toW = (lx, y, lz) => [rm.x + lx * c + lz * s, y, rm.z - lx * s + lz * c];
      const hw = rm.width * 0.5;
      const hl = rm.length * 0.5;
      const y0 = rm.baseY - 0.18;
      const yTop = rm.baseY + rm.height;

      const wood = [0.62, 0.44, 0.24];
      const sideWood = [0.42, 0.29, 0.16];
      const stripe = [0.96, 0.68, 0.12];

      const segs = 5;
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const z0 = -hl + t0 * rm.length;
        const z1 = -hl + t1 * rm.length;
        const h0 = rm.baseY + (t0 * t0 * 0.35 + t0 * 0.65) * rm.height;
        const h1 = rm.baseY + (t1 * t1 * 0.35 + t1 * 0.65) * rm.height;
        const deckCol = i === segs - 1 ? stripe : wood;

        const a = toW(-hw, h0, z0), b = toW(hw, h0, z0);
        const cc = toW(hw, h1, z1), d = toW(-hw, h1, z1);
        mb.pushQuad(a, d, cc, b, deckCol, [0.18, i === segs - 1 ? 0.15 : 0, 0]);

        // Side timber walls
        const ba = toW(-hw, y0, z0), bd = toW(-hw, y0, z1);
        const bb = toW(hw, y0, z0), bc = toW(hw, y0, z1);
        mb.pushQuad(ba, bd, d, a, sideWood, [0.1, 0, 0]);
        mb.pushQuad(bc, bb, b, cc, sideWood, [0.1, 0, 0]);
      }
      // Back wall of ramp
      mb.pushQuad(toW(-hw, y0, hl), toW(hw, y0, hl), toW(hw, yTop, hl), toW(-hw, yTop, hl), sideWood, [0.1, 0, 0]);
    }

    _addBasecampGeometry(mb) {
      // 1. Timberline Welcome Arch over the north start road at (0, 20)
      const archY = this.getRawTerrainHeight(0, 20);
      const timber = [0.44, 0.28, 0.16];
      const signBoard = [0.22, 0.34, 0.22];
      const goldTrim = [0.95, 0.72, 0.24];
      mb.addCylinder(-8.6, archY + 3.4, 20, 0.48, 0.40, 7.2, 8, 'y', timber, [0.1, 0, 0]);
      mb.addCylinder(8.6, archY + 3.4, 20, 0.48, 0.40, 7.2, 8, 'y', timber, [0.1, 0, 0]);
      mb.addCylinder(0, archY + 6.7, 20, 0.42, 0.42, 18.8, 8, 'x', timber, [0.1, 0, 0]);
      mb.addBox(0, archY + 6.1, 20, 10.6, 1.35, 0.34, signBoard, [0.18, 0, 0]);
      mb.addBox(0, archY + 6.1, 20, 10.8, 0.16, 0.40, goldTrim, [0.5, 0.18, 0]);
      this.colliders.push({ x: -8.6, z: 20, r: 0.75, type: 'post' });
      this.colliders.push({ x: 8.6, z: 20, r: 0.75, type: 'post' });

      // 2. Cozy Wooden Ranger Lodge / Forest Garage Cabin at (-24, 4)
      const cx = -24, cz = 4;
      const cy = this.getRawTerrainHeight(cx, cz);
      const logWall = [0.52, 0.34, 0.20];
      const roofCol = [0.22, 0.30, 0.25];
      const warmWin = [1.0, 0.80, 0.38];
      const stone = [0.46, 0.47, 0.49];

      // Cabin main log walls
      mb.addBox(cx, cy + 2.1, cz, 9.2, 4.2, 12.2, logWall, [0.12, 0, 0]);
      // Pitched A-frame alpine roof
      mb.addFrustumBox(cx - 5.6, cx + 5.6, cz - 7.1, cz + 7.1, cy + 4.1,
        cx - 0.15, cx + 0.15, cz - 7.1, cz + 7.1, cy + 7.6, roofCol, [0.16, 0, 0]);
      // Stone chimney
      mb.addBox(cx - 2.6, cy + 5.8, cz - 2.8, 1.5, 4.8, 1.5, stone, [0.1, 0, 0]);
      // Front porch deck & posts facing the clearing (+X)
      mb.addBox(cx + 5.6, cy + 0.35, cz, 2.4, 0.55, 11.4, timber, [0.1, 0, 0]);
      for (const pz of [-4.8, -1.6, 1.6, 4.8]) {
        mb.addCylinder(cx + 6.4, cy + 2.2, cz + pz, 0.16, 0.16, 3.8, 6, 'y', timber, [0.1, 0, 0]);
      }
      // Glowing warm lodge windows (especially cozy at Midnight!)
      mb.addBox(cx + 4.65, cy + 2.4, cz - 2.8, 0.16, 1.5, 2.2, warmWin, [0.3, 0.95, 0]);
      mb.addBox(cx + 4.65, cy + 2.4, cz + 2.8, 0.16, 1.5, 2.2, warmWin, [0.3, 0.95, 0]);
      mb.addBox(cx, cy + 2.4, cz + 6.15, 2.4, 1.5, 0.16, warmWin, [0.3, 0.95, 0]);
      mb.addBox(cx + 4.65, cy + 1.5, cz, 0.18, 2.6, 1.5, [0.30, 0.18, 0.10], [0.15, 0, 0]);
      // Garage canopy overhang
      mb.addBox(cx + 5.6, cy + 4.1, cz, 2.8, 0.25, 12.6, roofCol, [0.15, 0, 0]);
      this.colliders.push({ x: cx, z: cz, r: 6.4, type: 'cabin' });

      // 3. Crackling Campfire Ring at (-14.5, 13.5)
      const fx = -14.5, fz = 13.5;
      const fy = this.getRawTerrainHeight(fx, fz);
      this.campfirePos = [fx, fy + 0.65, fz];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * M.TWO_PI;
        mb.addRock(fx + Math.cos(a) * 1.15, fy + 0.18, fz + Math.sin(a) * 1.15, 0.35, 0.24, 0.32, 900 + i, stone, [0.1, 0, 0]);
      }
      // Crossed firewood logs + glowing embers
      mb.addTube([fx - 0.65, fy + 0.12, fz - 0.3], [fx + 0.65, fy + 0.48, fz + 0.3], 0.12, 0.10, 6, timber, [0.1, 0, 0]);
      mb.addTube([fx + 0.65, fy + 0.12, fz - 0.35], [fx - 0.65, fy + 0.48, fz + 0.35], 0.12, 0.10, 6, timber, [0.1, 0, 0]);
      mb.addRock(fx, fy + 0.32, fz, 0.42, 0.48, 0.42, 777, [1.0, 0.48, 0.10], [0.2, 1.4, 0]);
      // Wooden sitting log bench beside campfire
      mb.addCylinder(fx + 2.8, fy + 0.35, fz + 1.4, 0.34, 0.32, 3.2, 7, 'z', timber, [0.1, 0, 0]);
    }

    _placeFallenLogs(mb, rng) {
      const bark = [0.38, 0.26, 0.16];
      const cutEnd = [0.68, 0.54, 0.36];
      const moss = [0.22, 0.44, 0.18];

      // Dedicated Monster Truck Log-Crawl Pit in Stunt Timber Yard + forest trails!
      const logSpots = [
        { x: -78, z: -48, yaw: 0.2, len: 7.5, r: 0.50 },
        { x: -80, z: -53, yaw: 0.15, len: 7.5, r: 0.54 },
        { x: -82, z: -58, yaw: 0.25, len: 7.8, r: 0.52 },
        { x: -84, z: -63, yaw: 0.18, len: 7.2, r: 0.48 },
        { x: -16, z: -18, yaw: 0.9, len: 6.2, r: 0.46 },
        { x: 26, z: -42, yaw: 1.4, len: 6.4, r: 0.48 }
      ];

      // Additional fallen logs scattered naturally in the off-road woods
      for (let i = 0; i < 18; i++) {
        const x = (rng() * 2 - 1) * 210;
        const z = (rng() * 2 - 1) * 210;
        if (Math.hypot(x, z) < 35) continue;
        const road = this.queryRoad(x, z);
        if (road.dist < road.halfW + 4.5) continue;
        const h = this.getRawTerrainHeight(x, z);
        if (h < WATER_Y + 0.5) continue;
        logSpots.push({ x, z, yaw: rng() * M.PI, len: 5.5 + rng() * 3.5, r: 0.42 + rng() * 0.14 });
      }

      for (const lg of logSpots) {
        const y = this.getRawTerrainHeight(lg.x, lg.z) + lg.r * 0.72;
        const dx = Math.sin(lg.yaw) * lg.len * 0.5;
        const dz = Math.cos(lg.yaw) * lg.len * 0.5;
        const p0 = [lg.x - dx, y, lg.z - dz];
        const p1 = [lg.x + dx, y, lg.z + dz];
        mb.addTube(p0, p1, lg.r, lg.r * 0.92, 8, bark, [0.1, 0, 0]);
        // Light wood end caps
        mb.addTube(p0, [p0[0] + dx * 0.04, y, p0[2] + dz * 0.04], lg.r * 0.86, lg.r * 0.86, 8, cutEnd, [0.1, 0, 0]);
        // Small moss tuft on log
        mb.addRock(lg.x, y + lg.r * 0.8, lg.z, 0.42, 0.20, 0.42, Math.floor((lg.x + 500) * 13), moss, [0.1, 0, 3.0]);
        this.logs.push({
          x: lg.x, y, z: lg.z,
          yaw: lg.yaw,
          len: lg.len,
          r: lg.r,
          lastCrushedAt: -10
        });
      }
    }

    _placeSmashableCrates(rng) {
      // Clusters of wooden crates near stunt yard, road shoulders & clearings
      const clusters = [
        { x: 14, z: 26, count: 4 },
        { x: -64, z: -72, count: 6 },
        { x: -98, z: -66, count: 5 },
        { x: 122, z: 162, count: 4 },
        { x: 185, z: -58, count: 4 },
        { x: -162, z: 42, count: 4 },
        { x: 16, z: -176, count: 5 }
      ];
      for (const cl of clusters) {
        for (let i = 0; i < cl.count; i++) {
          const cx = cl.x + (rng() - 0.5) * 6.5;
          const cz = cl.z + (rng() - 0.5) * 6.5;
          const cy = this.getGroundHeight(cx, cz) + 0.65;
          this.crates.push({
            homeX: cx, homeY: cy, homeZ: cz,
            x: cx, y: cy, z: cz,
            vx: 0, vy: 0, vz: 0,
            rx: 0, ry: rng() * M.PI, rz: 0,
            vrx: 0, vry: 0, vrz: 0,
            size: 1.25,
            smashed: false,
            respawnTimer: 0
          });
        }
      }
    }

    _populateForestScenery(mb, rng) {
      const trunkPine = [0.36, 0.24, 0.15];
      const trunkBirch = [0.84, 0.83, 0.78];
      const trunkRedwood = [0.46, 0.22, 0.14];

      // Foliage vertices use material flag = 3.0 -> enables live wind sway + Autumn/Misty biome color tint!
      const foliageMat = [0.14, 0.0, 3.0];

      // Helper to add a styled forest tree at (x, z)
      const addStyledTree = (x, z, speciesRoll, scale, seedId) => {
        const y = this.getRawTerrainHeight(x, z);
        if (y < WATER_Y + 0.45) return false;

        if (x < -40 && z > 20 && speciesRoll < 0.55) {
          // BIRCH MEADOW
          const h = 8.4 * scale;
          mb.addCylinder(x, y + h * 0.42, z, 0.28 * scale, 0.16 * scale, h * 0.85, 6, 'y', trunkBirch, [0.15, 0, 0]);
          const leafCol = [0.36 + rng() * 0.12, 0.58 + rng() * 0.10, 0.20 + rng() * 0.06];
          mb.addRock(x, y + h * 0.86, z, 2.3 * scale, 2.6 * scale, 2.3 * scale, seedId * 7 + 1, leafCol, foliageMat);
          mb.addRock(x + 0.9 * scale, y + h * 0.72, z - 0.6 * scale, 1.6 * scale, 1.7 * scale, 1.6 * scale, seedId * 7 + 2, M.rgbScale(leafCol, 0.92), foliageMat);
          this.colliders.push({ x, z, r: 0.42 * scale, type: 'tree' });
        } else if (x > 55 && speciesRoll < 0.34) {
          // REDWOOD RIDGE: towering giant redwood!
          const rs = scale * 1.45;
          const h = 15.8 * rs;
          mb.addCylinder(x, y + h * 0.28, z, 0.72 * rs, 0.36 * rs, h * 0.58, 7, 'y', trunkRedwood, [0.1, 0, 0]);
          const pineCol = [0.12 + rng() * 0.06, 0.34 + rng() * 0.09, 0.16 + rng() * 0.05];
          for (let tier = 0; tier < 4; tier++) {
            const ty = y + h * (0.40 + tier * 0.16);
            const rBot = (3.4 - tier * 0.68) * rs;
            const tH = (4.2 - tier * 0.45) * rs;
            mb.addCylinder(x, ty, z, rBot, 0.08, tH, 7, 'y', M.rgbScale(pineCol, 0.88 + tier * 0.08), foliageMat, true, false);
          }
          this.colliders.push({ x, z, r: 0.85 * rs, type: 'tree' });
        } else if (speciesRoll < 0.76) {
          // CLASSIC ALPINE PINE / SPRUCE (3 lush stacked conical tiers)
          const h = 10.6 * scale;
          mb.addCylinder(x, y + h * 0.24, z, 0.38 * scale, 0.20 * scale, h * 0.50, 6, 'y', trunkPine, [0.1, 0, 0]);
          const pineCol = [0.12 + rng() * 0.08, 0.36 + rng() * 0.12, 0.15 + rng() * 0.06];
          mb.addCylinder(x, y + h * 0.44, z, 2.9 * scale, 0.35 * scale, 4.0 * scale, 7, 'y', M.rgbScale(pineCol, 0.88), foliageMat, true, false);
          mb.addCylinder(x, y + h * 0.66, z, 2.25 * scale, 0.22 * scale, 3.5 * scale, 7, 'y', pineCol, foliageMat, true, false);
          mb.addCylinder(x, y + h * 0.88, z, 1.50 * scale, 0.06, 2.9 * scale, 7, 'y', M.rgbScale(pineCol, 1.12), foliageMat, true, false);
          this.colliders.push({ x, z, r: 0.50 * scale, type: 'tree' });
        } else {
          // BROADLEAF MAPLE / OAK
          const h = 8.0 * scale;
          mb.addCylinder(x, y + h * 0.32, z, 0.38 * scale, 0.24 * scale, h * 0.66, 6, 'y', trunkPine, [0.1, 0, 0]);
          const oakCol = [0.23 + rng() * 0.10, 0.48 + rng() * 0.10, 0.15 + rng() * 0.05];
          mb.addRock(x, y + h * 0.78, z, 2.75 * scale, 2.45 * scale, 2.75 * scale, seedId * 11 + 3, oakCol, foliageMat);
          mb.addRock(x - 1.1 * scale, y + h * 0.65, z + 0.9 * scale, 1.85 * scale, 1.65 * scale, 1.85 * scale, seedId * 11 + 4, M.rgbScale(oakCol, 0.90), foliageMat);
          this.colliders.push({ x, z, r: 0.52 * scale, type: 'tree' });
        }
        return true;
      };

      const canPlaceTree = (x, z, roadMargin) => {
        if (Math.abs(x) > WORLD_HALF - 8 || Math.abs(z) > WORLD_HALF - 8) return false;
        if (Math.hypot(x, z + 4) < 19) return false; // keep Garage showcase clearing open
        if (Math.hypot(x + 24, z - 4) < 10.5) return false; // keep Ranger cabin clear
        if (Math.hypot(x + 82, z + 74) < 25) return false; // keep Stunt Yard open
        if (Math.abs(x - riverCenterX(z)) < riverHalfWidth(z) + 2.8) return false;
        const road = this.queryRoad(x, z);
        if (road.dist < road.halfW + (roadMargin || 2.8)) return false;
        if (this.ramps.some((rm) => Math.hypot(x - rm.x, z - rm.z) < 12.5)) return false;
        if (this.bridges.some((br) => Math.hypot(x - br.x, z - br.z) < 18)) return false;
        return true;
      };

      let placedTrees = 0;

      // 1A. Lush scenic forest amphitheater framing Timberline Basecamp & mid-ground ridges!
      for (let i = 0; i < 240; i++) {
        const ang = rng() * M.TWO_PI;
        const rad = 20 + rng() * 88;
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad - 4;
        if (!canPlaceTree(x, z, 2.5)) continue;
        if (addStyledTree(x, z, rng(), 0.92 + rng() * 0.85, placedTrees + 1)) {
          placedTrees++;
        }
      }

      // 1B. Cathedral roadside pine & maple groves lining both sides of the forest loop road!
      const roadPts = this.mainRoadPoints;
      for (let i = 0; i < roadPts.length; i += 2) {
        const p = roadPts[i];
        const pNext = roadPts[(i + 1) % roadPts.length];
        const dx = pNext[0] - p[0], dz = pNext[1] - p[1];
        const l = Math.hypot(dx, dz) || 1;
        const sx = -dz / l, sz = dx / l;
        for (const side of [-1, 1]) {
          const offset = 10.6 + rng() * 14.0;
          const x = p[0] + sx * side * offset + (rng() - 0.5) * 4.0;
          const z = p[1] + sz * side * offset + (rng() - 0.5) * 4.0;
          if (!canPlaceTree(x, z, 2.8)) continue;
          if (addStyledTree(x, z, rng(), 0.88 + rng() * 0.82, placedTrees + 1)) {
            placedTrees++;
          }
        }
      }

      // 1C. Dense forest valley & mountain ridge fill (~1,420 total trees!)
      let attempts = 0;
      while (placedTrees < 1420 && attempts < 7500) {
        attempts++;
        const x = (rng() * 2 - 1) * (WORLD_HALF - 10);
        const z = (rng() * 2 - 1) * (WORLD_HALF - 10);
        if (!canPlaceTree(x, z, 3.2)) continue;
        if (addStyledTree(x, z, rng(), 0.84 + rng() * 0.78, placedTrees + 1)) {
          placedTrees++;
        }
      }

      // 2. MOSSY FOREST BOULDERS (~105 boulders, especially scenic along riverbanks & ridges)
      for (let i = 0; i < 105; i++) {
        const x = (rng() * 2 - 1) * (WORLD_HALF - 20);
        const z = (rng() * 2 - 1) * (WORLD_HALF - 20);
        if (Math.hypot(x, z) < 26) continue;
        const road = this.queryRoad(x, z);
        if (road.dist < road.halfW + 3.2) continue;
        const y = this.getRawTerrainHeight(x, z);
        const rx = 1.0 + rng() * 1.9;
        const ry = 0.75 + rng() * 1.3;
        const rz = 1.0 + rng() * 1.9;
        const rockCol = [0.42 + rng() * 0.10, 0.44 + rng() * 0.09, 0.43 + rng() * 0.08];
        mb.addRock(x, y + ry * 0.35, z, rx, ry, rz, 5000 + i, rockCol, [0.16, 0, 0]);
        if (rx > 1.35 || rz > 1.35) {
          this.colliders.push({ x, z, r: Math.max(rx, rz) * 0.78, type: 'rock' });
        }
      }

      // 3. FOREST SHRUBS, FERNS & WILDFLOWERS (non-colliding lush ground cover!)
      const flowerColors = [
        [0.98, 0.84, 0.24], // buttercup
        [0.95, 0.42, 0.48], // wild rose
        [0.74, 0.56, 0.98], // lupine
        [0.96, 0.96, 0.94]  // daisy
      ];
      for (let i = 0; i < 240; i++) {
        const x = (rng() * 2 - 1) * (WORLD_HALF - 25);
        const z = (rng() * 2 - 1) * (WORLD_HALF - 25);
        const road = this.queryRoad(x, z);
        if (road.dist < road.halfW + 1.2) continue;
        const y = this.getRawTerrainHeight(x, z);
        if (y < WATER_Y + 0.35) continue;
        const s = 0.65 + rng() * 0.95;
        const bushCol = [0.19 + rng() * 0.09, 0.43 + rng() * 0.12, 0.15 + rng() * 0.06];
        mb.addRock(x, y + 0.35 * s, z, 0.95 * s, 0.62 * s, 0.95 * s, 8000 + i, bushCol, foliageMat);
        // Occasional bright wildflower cluster right beside the bush
        if (rng() < 0.42) {
          const fc = flowerColors[Math.floor(rng() * flowerColors.length)];
          mb.addBox(x + 0.65 * s, y + 0.28, z + 0.3, 0.24, 0.24, 0.24, fc, [0.2, 0.12, 0]);
          mb.addBox(x + 0.95 * s, y + 0.24, z - 0.15, 0.20, 0.20, 0.20, fc, [0.2, 0.12, 0]);
        }
      }

      // 4. WOODEN ROADSIDE GUIDE POSTS along outer bends of the forest road!
      const pts = this.mainRoadPoints;
      const postWood = [0.56, 0.40, 0.25];
      const reflector = [1.0, 0.72, 0.16];
      for (let i = 0; i < pts.length; i += 5) {
        const p = pts[i];
        const pNext = pts[(i + 1) % pts.length];
        const dx = pNext[0] - p[0], dz = pNext[1] - p[1];
        const len = Math.hypot(dx, dz) || 1;
        const sideX = -dz / len, sideZ = dx / len;
        for (const sgn of [-1, 1]) {
          const px = p[0] + sideX * sgn * 8.6;
          const pz = p[1] + sideZ * sgn * 8.6;
          const py = this.getRawTerrainHeight(px, pz);
          if (py < WATER_Y + 0.4) continue;
          if (Math.hypot(px, pz) < 22) continue;
          mb.addBox(px, py + 0.55, pz, 0.18, 1.15, 0.18, postWood, [0.1, 0, 0]);
          mb.addBox(px, py + 0.96, pz, 0.21, 0.20, 0.21, reflector, [0.5, 0.85, 0]);
        }
      }
    }
  }

  T.WORLD_HALF = WORLD_HALF;
  T.WATER_Y = WATER_Y;
  T.BIOMES = BIOMES;
  T.ForestWorld = ForestWorld;
})(window.Timberline);
