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
      this.treeInstances = []; // Botanical 3D trees: { type: 'pine'|'redwood'|'maple'|'birch', x, y, z, scale, yaw, tint }
      this.boulderList = [];   // Moss-capped granite boulders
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
    // WORLD PROP PLACEMENT & COLLIDER GENERATION (Rendered via Three.js PBR forest_builder.js)
    // =========================================================================
    _buildStaticPropsAndMeshes() {
      // Basecamp Welcome Arch & Ranger Lodge colliders + Campfire position
      this.colliders.push({ x: -8.6, z: 20, r: 0.75, type: 'post' });
      this.colliders.push({ x: 8.6, z: 20, r: 0.75, type: 'post' });
      this.colliders.push({ x: -24, z: 4, r: 6.4, type: 'cabin' });
      const fx = -14.5, fz = 13.5;
      this.campfirePos = [fx, this.getRawTerrainHeight(fx, fz) + 0.65, fz];

      const rng = M.createRNG(20261230);
      this._placeFallenLogs(rng);
      this._placeSmashableCrates(rng);
      this._populateForestScenery(rng);
    }

    _placeFallenLogs(rng) {
      const logSpots = [
        { x: -78, z: -48, yaw: 0.2, len: 7.5, r: 0.50 },
        { x: -80, z: -53, yaw: 0.15, len: 7.5, r: 0.54 },
        { x: -82, z: -58, yaw: 0.25, len: 7.8, r: 0.52 },
        { x: -84, z: -63, yaw: 0.18, len: 7.2, r: 0.48 },
        { x: -16, z: -18, yaw: 0.9, len: 6.2, r: 0.46 },
        { x: 26, z: -42, yaw: 1.4, len: 6.4, r: 0.48 }
      ];

      for (let i = 0; i < 20; i++) {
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

    _populateForestScenery(rng) {
      // Multi-species Pacific Northwest / Alpine forest distribution (Pine, Giant Redwood, Maple/Oak, Silver Birch)
      const addStyledTree = (x, z, speciesRoll, scale, seedId) => {
        const y = this.getRawTerrainHeight(x, z);
        if (y < WATER_Y + 0.45) return false;

        let type = 'pine';
        let colR = 0.50 * scale;
        let finalScale = scale;
        if (x > 42 && speciesRoll < 0.36) {
          type = 'redwood';
          finalScale = scale * 1.06;
          colR = 0.85 * finalScale;
        } else if (x < -30 && z > 10 && speciesRoll < 0.58) {
          type = 'birch';
          finalScale = scale * 0.96;
          colR = 0.35 * finalScale;
        } else if (speciesRoll < 0.62) {
          type = 'pine';
          finalScale = scale * 1.05;
          colR = 0.48 * finalScale;
        } else if (speciesRoll < 0.84) {
          type = 'maple';
          finalScale = scale * 1.02;
          colR = 0.52 * finalScale;
        } else {
          type = 'birch';
          finalScale = scale * 0.94;
          colR = 0.35 * finalScale;
        }

        this.treeInstances.push({
          type,
          x,
          y: y - 0.22,
          z,
          scale: finalScale,
          yaw: rng() * M.TWO_PI,
          tint: (seedId * 0.6180339) % 1.0
        });
        this.colliders.push({ x, z, r: colR, type: 'tree' });
        return true;
      };

      const canPlaceTree = (x, z, roadMargin) => {
        if (Math.abs(x) > WORLD_HALF - 8 || Math.abs(z) > WORLD_HALF - 8) return false;
        if (Math.hypot(x, z + 4) < 18.5) return false; // keep Garage showcase clearing open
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

      // 1A. Lush scenic multi-species forest amphitheater framing Timberline Basecamp!
      for (let i = 0; i < 290; i++) {
        const ang = rng() * M.TWO_PI;
        const rad = 19 + rng() * 92;
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad - 4;
        if (!canPlaceTree(x, z, 2.4)) continue;
        if (addStyledTree(x, z, rng(), 0.85 + rng() * 0.65, placedTrees + 1)) {
          placedTrees++;
        }
      }

      // 1B. Cathedral roadside pine, birch & maple groves hugging both sides of the main forest road!
      const roadPts = this.mainRoadPoints;
      for (let i = 0; i < roadPts.length; i += 2) {
        const p = roadPts[i];
        const pNext = roadPts[(i + 1) % roadPts.length];
        const dx = pNext[0] - p[0], dz = pNext[1] - p[1];
        const l = Math.hypot(dx, dz) || 1;
        const sx = -dz / l, sz = dx / l;
        for (const side of [-1, 1]) {
          const offset = 10.2 + rng() * 14.5;
          const x = p[0] + sx * side * offset + (rng() - 0.5) * 4.0;
          const z = p[1] + sz * side * offset + (rng() - 0.5) * 4.0;
          if (!canPlaceTree(x, z, 2.6)) continue;
          if (addStyledTree(x, z, rng(), 0.82 + rng() * 0.68, placedTrees + 1)) {
            placedTrees++;
          }
        }
      }

      // 1C. Dense forest valley & alpine hillside fill (~1,080 trees!)
      let attempts = 0;
      while (placedTrees < 1080 && attempts < 6800) {
        attempts++;
        const x = (rng() * 2 - 1) * (WORLD_HALF - 10);
        const z = (rng() * 2 - 1) * (WORLD_HALF - 10);
        if (!canPlaceTree(x, z, 3.0)) continue;
        if (addStyledTree(x, z, rng(), 0.78 + rng() * 0.72, placedTrees + 1)) {
          placedTrees++;
        }
      }

      // 2. MOSS-CAPPED GRANITE BOULDERS (~135 sculpted boulders, including scenic riverbank rocks!)
      for (let i = 0; i < 135; i++) {
        let x, z;
        if (i < 40) {
          // Place boulders naturally along Redwood Creek banks!
          z = (rng() * 2 - 1) * (WORLD_HALF - 30);
          const side = rng() < 0.5 ? -1 : 1;
          x = riverCenterX(z) + side * (riverHalfWidth(z) * (0.92 + rng() * 0.55));
        } else {
          x = (rng() * 2 - 1) * (WORLD_HALF - 18);
          z = (rng() * 2 - 1) * (WORLD_HALF - 18);
        }
        if (Math.hypot(x, z + 2) < 22) continue;
        const road = this.queryRoad(x, z);
        if (road.dist < road.halfW + 3.0) continue;
        if (this.bridges.some((br) => Math.hypot(x - br.x, z - br.z) < 16)) continue;
        const y = this.getRawTerrainHeight(x, z);
        const rx = 0.95 + rng() * 2.1;
        const ry = 0.75 + rng() * 1.45;
        const rz = 0.95 + rng() * 2.1;
        this.boulderList.push({
          x, y: y + ry * 0.22, z,
          rx, ry, rz,
          rxRot: (rng() - 0.5) * 0.35,
          yaw: rng() * M.TWO_PI,
          rzRot: (rng() - 0.5) * 0.35
        });
        if (rx > 1.35 || rz > 1.35) {
          this.colliders.push({ x, z, r: Math.max(rx, rz) * 0.75, type: 'rock' });
        }
      }
    }
  }

  T.WORLD_HALF = WORLD_HALF;
  T.WATER_Y = WATER_Y;
  T.BIOMES = BIOMES;
  T.ForestWorld = ForestWorld;
})(window.Timberline);
