// Timberline Drive - Expanded 1.24km Procedural 3D Forest World, Long Race Circuits, Creek, Bridges & Biomes
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const M = T.Math;

  const WORLD_HALF = 620;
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
      fogDensity: 0.0017,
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
      fogDensity: 0.0025,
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
      fogDensity: 0.0018,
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
      fogDensity: 0.0027,
      ambientSky: [0.12, 0.17, 0.28],
      ambientGround: [0.06, 0.08, 0.10],
      autumnMix: 0.0,
      nightMix: 1.0,
      headlightsAuto: true
    }
  ];

  // Selectable Long Race Events (exposed to UI & RaceManager)
  const RACE_TRACKS = [
    {
      id: 'grand_gp',
      name: 'Timberline Grand Prix',
      shortName: 'Grand Prix',
      surface: 'Forest Road',
      laps: 2,
      kmLabel: '9.0 km',
      lapKm: '4.5 km',
      checkpointCount: 28,
      roadKey: 'main',
      tagline: '2-Lap full valley championship — twin timber bridges, redwood sweepers & alpine hairpins.'
    },
    {
      id: 'dirt_rally',
      name: 'Backcountry Dirt Rally',
      shortName: 'Dirt Rally',
      surface: 'Gravel & Fords',
      laps: 2,
      kmLabel: '5.7 km',
      lapKm: '2.85 km',
      checkpointCount: 20,
      roadKey: 'dirt',
      tagline: '2-Lap off-road rally loop — two Redwood Creek splash fords, mossy boulders & fast dirt drifts.'
    },
    {
      id: 'grand_sprint',
      name: 'Canyon Endurance Sprint',
      shortName: 'Canyon Sprint',
      surface: 'Forest Road',
      laps: 1,
      kmLabel: '4.5 km',
      lapKm: '4.5 km',
      checkpointCount: 28,
      roadKey: 'main',
      tagline: '1-Lap flat-out blitz around the entire 4.5 km Timberline Grand Circuit.'
    }
  ];

  // 1. TIMBERLINE GRAND CIRCUIT (~4.49 km per lap! Dead-straight Start/Finish launch at x=0, z=-90..+120)
  const MAIN_ROAD_CTRL = [
    [0, -115],
    [0, -35],
    [0, 40],
    [0, 130],
    [28, 255],
    [105, 378],
    [235, 452],
    [385, 438],
    [488, 342],
    [508, 198],
    [435, 82],
    [498, -58],
    [478, -208],
    [396, -342],
    [272, -448],
    [115, -478],
    [-46, -452],
    [-168, -365],
    [-258, -438],
    [-398, -412],
    [-488, -295],
    [-498, -138],
    [-416, -24],
    [-478, 118],
    [-448, 268],
    [-346, 378],
    [-212, 398],
    [-125, 286],
    [-135, 138],
    [-118, -25],
    [-95, -168],
    [-48, -222],
    [-4, -182]
  ];

  // 2. BACKCOUNTRY DIRT RALLY LOOP (~2.85 km closed off-road rally circuit sharing Basecamp launch straight!)
  const DIRT_TRAIL_CTRL = [
    [0, -115],
    [0, -35],
    [0, 40],
    [0, 120],
    [72, 212],
    [184, 248],
    [308, 224],
    [378, 128],
    [332, -8],
    [370, -135],
    [282, -238],
    [155, -245],
    [35, -305],
    [-105, -302],
    [-238, -245],
    [-342, -138],
    [-325, 12],
    [-265, 152],
    [-178, 232],
    [-108, 125],
    [-86, -38],
    [-72, -158],
    [-36, -198],
    [-4, -168]
  ];

  function riverCenterX(z) {
    return 150 + Math.sin(z * 0.0085) * 65 + Math.cos(z * 0.0048) * 32 + M.simplex2D(z * 0.0032, 4.7) * 18;
  }

  function riverHalfWidth(z) {
    return 13.5 + Math.sin(z * 0.018 + 1.2) * 2.4 + M.simplex2D(z * 0.011, -8.3) * 2.2;
  }

  class ForestWorld {
    constructor() {
      this.roadSegments = [];
      this.mainRoadPoints = [];
      this.dirtTrailPoints = [];
      this.bridges = [];
      this.fords = [];
      this.ramps = [];
      this.logs = [];
      this.crates = [];
      this.colliders = [];
      this.treeInstances = [];
      this.boulderList = [];
      this.tracks = {};
      this.activeTrackId = 'grand_gp';
      this.checkpoints = [];
      this.campfirePos = [-16.5, 0, 11.5];

      // Fast 2D spatial grid for O(1) road queries across the 1.24 km valley!
      this._gridCell = 32;
      this._gridMin = -680;
      this._gridDim = Math.ceil((680 * 2) / this._gridCell);
      this._roadGrid = new Array(this._gridDim * this._gridDim);

      this._buildRoadSplines();
      this._placeBridgesFordsAndRamps();
      this._buildRaceTracks();
      this._buildStaticPropsAndMeshes();
    }

    _insertRoadSegToGrid(seg) {
      const margin = 20;
      const cs = this._gridCell;
      const gMin = this._gridMin;
      const dim = this._gridDim;
      const x0 = Math.max(0, Math.floor((Math.min(seg.ax, seg.bx) - margin - gMin) / cs));
      const x1 = Math.min(dim - 1, Math.floor((Math.max(seg.ax, seg.bx) + margin - gMin) / cs));
      const z0 = Math.max(0, Math.floor((Math.min(seg.az, seg.bz) - margin - gMin) / cs));
      const z1 = Math.min(dim - 1, Math.floor((Math.max(seg.az, seg.bz) + margin - gMin) / cs));
      for (let gz = z0; gz <= z1; gz++) {
        const row = gz * dim;
        for (let gx = x0; gx <= x1; gx++) {
          const idx = row + gx;
          if (!this._roadGrid[idx]) this._roadGrid[idx] = [seg];
          else this._roadGrid[idx].push(seg);
        }
      }
    }

    _buildRoadSplines() {
      const mainSamples = 460;
      for (let i = 0; i < mainSamples; i++) {
        this.mainRoadPoints.push(M.sampleCatmullRom(MAIN_ROAD_CTRL, i / mainSamples, true));
      }
      for (let i = 0; i < mainSamples; i++) {
        const a = this.mainRoadPoints[i];
        const b = this.mainRoadPoints[(i + 1) % mainSamples];
        const seg = { ax: a[0], az: a[1], bx: b[0], bz: b[1], halfW: 8.4, kind: 'main' };
        this.roadSegments.push(seg);
        this._insertRoadSegToGrid(seg);
      }

      const dirtSamples = 360;
      for (let i = 0; i < dirtSamples; i++) {
        this.dirtTrailPoints.push(M.sampleCatmullRom(DIRT_TRAIL_CTRL, i / dirtSamples, true));
      }
      for (let i = 0; i < dirtSamples; i++) {
        const a = this.dirtTrailPoints[i];
        const b = this.dirtTrailPoints[(i + 1) % dirtSamples];
        // Skip duplicating main-road straightaway segments on shared launch corridor
        const midX = (a[0] + b[0]) * 0.5, midZ = (a[1] + b[1]) * 0.5;
        if (Math.abs(midX) < 4.5 && midZ > -105 && midZ < 115) continue;
        const seg = { ax: a[0], az: a[1], bx: b[0], bz: b[1], halfW: 7.2, kind: 'dirt' };
        this.roadSegments.push(seg);
        this._insertRoadSegToGrid(seg);
      }
    }

    // Ultra-fast grid-accelerated distance to nearest road centerline + road type
    queryRoad(x, z) {
      const gx = Math.floor((x - this._gridMin) / this._gridCell);
      const gz = Math.floor((z - this._gridMin) / this._gridCell);
      let segs = null;
      if (gx >= 0 && gx < this._gridDim && gz >= 0 && gz < this._gridDim) {
        segs = this._roadGrid[gz * this._gridDim + gx];
      }
      if (!segs || segs.length === 0) {
        return { dist: 999, halfW: 7.5, kind: 'none', cx: x, cz: z, dirX: 0, dirZ: 1 };
      }

      let bestDistSq = 1e9;
      let bestKind = 'none';
      let bestHalfW = 7.5;
      let bestCx = x, bestCz = z;
      let bestDirX = 0, bestDirZ = 1;

      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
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

    _placeBridgesFordsAndRamps() {
      // 1. Find crossings of Grand Circuit over Redwood Creek -> arched timber bridges!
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
          if (!foundCrossings.some((c) => Math.hypot(c.x - cx, c.z - cz) < 55)) {
            foundCrossings.push({
              x: cx,
              z: cz,
              yaw,
              length: 36,
              width: 13.4,
              deckY: 1.75
            });
          }
        }
      }
      this.bridges = foundCrossings;

      // 2. Find crossings of Dirt Rally loop over Redwood Creek -> shallow rocky splash fords!
      const dPts = this.dirtTrailPoints;
      const foundFords = [];
      for (let i = 0; i < dPts.length; i++) {
        const p0 = dPts[i];
        const p1 = dPts[(i + 1) % dPts.length];
        const d0 = p0[0] - riverCenterX(p0[1]);
        const d1 = p1[0] - riverCenterX(p1[1]);
        if ((d0 <= 0 && d1 > 0) || (d0 >= 0 && d1 < 0)) {
          const t = Math.abs(d0) / (Math.abs(d0) + Math.abs(d1) + 1e-6);
          const cx = M.lerp(p0[0], p1[0], t);
          const cz = M.lerp(p0[1], p1[1], t);
          if (!foundFords.some((f) => Math.hypot(f.x - cx, f.z - cz) < 55)) {
            foundFords.push({ x: cx, z: cz });
          }
        }
      }
      this.fords = foundFords;

      // 3. Hand-placed scenic timber stunt jump ramps across straightaways, Dirt Rally & Stunt Yard!
      const rampDefs = [
        { x: 0, z: 76, yaw: 0, length: 12.0, width: 6.4, height: 2.35 },
        { x: 355, z: 444, yaw: 1.72, length: 12.5, width: 6.8, height: 2.6 },
        { x: 486, z: -135, yaw: 3.06, length: 12.5, width: 6.8, height: 2.5 },
        { x: -12, z: -458, yaw: -1.35, length: 12.5, width: 6.6, height: 2.5 },
        { x: -492, z: -210, yaw: -0.08, length: 12.5, width: 6.6, height: 2.6 },
        { x: -460, z: 195, yaw: 0.22, length: 12.0, width: 6.4, height: 2.4 },
        { x: -128, z: 68, yaw: 3.04, length: 12.0, width: 6.4, height: 2.35 },
        { x: -165, z: -280, yaw: -1.12, length: 12.5, width: 6.8, height: 2.6 },
        { x: 300, z: 222, yaw: 1.72, length: 12.0, width: 6.4, height: 2.3 },
        // Stunt Timber Yard playground ramps near (-185, -105)
        { x: -182, z: -96, yaw: 0.42, length: 13.5, width: 7.4, height: 3.15 },
        { x: -206, z: -116, yaw: -0.68, length: 12.5, width: 7.0, height: 2.85 }
      ];
      for (const rd of rampDefs) {
        const baseH = this.getRawTerrainHeight(rd.x, rd.z);
        this.ramps.push(Object.assign({ baseY: baseH }, rd));
      }
    }

    _buildRaceTracks() {
      // Build arc-length parameterized race track objects aligned so s = 0 starts at Start/Finish Arch (0, 22)!
      const buildTrackObj = (def) => {
        const rawPts = def.roadKey === 'dirt' ? this.dirtTrailPoints : this.mainRoadPoints;
        const n = rawPts.length;

        // Rotate point array so index 0 is closest to the Start/Finish Arch at (0, 22)
        let startIdx = 0, bestD = 1e9;
        for (let i = 0; i < n; i++) {
          const d = Math.hypot(rawPts[i][0] - 0, rawPts[i][1] - 22);
          if (d < bestD) { bestD = d; startIdx = i; }
        }
        const pts = [];
        for (let i = 0; i < n; i++) {
          pts.push(rawPts[(startIdx + i) % n]);
        }

        const cumDist = new Float32Array(n + 1);
        const tangents = new Array(n);
        const curvatures = new Float32Array(n);
        let acc = 0;
        cumDist[0] = 0;
        for (let i = 0; i < n; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % n];
          const dx = b[0] - a[0], dz = b[1] - a[1];
          const segL = Math.hypot(dx, dz) || 1e-4;
          acc += segL;
          cumDist[i + 1] = acc;
          tangents[i] = [dx / segL, dz / segL];
        }
        // Compute local turning curvature for AI corner anticipation
        for (let i = 0; i < n; i++) {
          const tPrev = tangents[(i - 2 + n) % n];
          const tNext = tangents[(i + 2) % n];
          const dot = M.clamp(tPrev[0] * tNext[0] + tPrev[1] * tNext[1], -1, 1);
          curvatures[i] = Math.acos(dot); // radians of bend over ~4 segments
        }

        const totalLength = acc;
        // Evenly spaced checkpoints by exact arc-length!
        // Gate 0 is first gate down the straight (~160m ahead), final gate is Start/Finish Arch (s = totalLength ~ 0)!
        const checkpoints = [];
        const cpCount = def.checkpointCount;
        for (let i = 0; i < cpCount; i++) {
          const sDist = ((i + 1) / cpCount) * totalLength;
          const sp = this._sampleRawTrack(pts, tangents, cumDist, curvatures, totalLength, sDist);
          const y = this.getGroundHeight(sp.x, sp.z);
          checkpoints.push({
            index: i,
            dist: sDist,
            x: sp.x,
            y,
            z: sp.z,
            yaw: sp.yaw,
            dirX: sp.dirX,
            dirZ: sp.dirZ,
            radius: 17.0,
            isFinish: i === cpCount - 1
          });
        }

        return Object.assign({}, def, {
          points: pts,
          tangents,
          cumDist,
          curvatures,
          totalLength,
          checkpoints
        });
      };

      for (const def of RACE_TRACKS) {
        this.tracks[def.id] = buildTrackObj(def);
      }
      this.setActiveTrack('grand_gp');
    }

    setActiveTrack(trackId) {
      if (this.tracks[trackId]) {
        this.activeTrackId = trackId;
        this.checkpoints = this.tracks[trackId].checkpoints;
      }
      return this.tracks[this.activeTrackId];
    }

    getActiveTrack() {
      return this.tracks[this.activeTrackId];
    }

    _sampleRawTrack(pts, tangents, cumDist, curvatures, totalLength, dist) {
      const n = pts.length;
      const d = ((dist % totalLength) + totalLength) % totalLength;
      // Binary search in cumDist[0..n]
      let lo = 0, hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (cumDist[mid] <= d) lo = mid;
        else hi = mid - 1;
      }
      const d0 = cumDist[lo];
      const d1 = cumDist[lo + 1];
      const f = (d - d0) / Math.max(1e-4, d1 - d0);
      const a = pts[lo];
      const b = pts[(lo + 1) % n];
      const x = a[0] + (b[0] - a[0]) * f;
      const z = a[1] + (b[1] - a[1]) * f;
      const tA = tangents[lo];
      const tB = tangents[(lo + 1) % n];
      let dx = tA[0] + (tB[0] - tA[0]) * f;
      let dz = tA[1] + (tB[1] - tA[1]) * f;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      return {
        x,
        z,
        dirX: dx,
        dirZ: dz,
        yaw: Math.atan2(dx, dz),
        curvature: curvatures[lo]
      };
    }

    sampleTrackAtDist(track, dist) {
      return this._sampleRawTrack(
        track.points, track.tangents, track.cumDist, track.curvatures, track.totalLength, dist
      );
    }

    // Project (x, z) onto track centerline -> returns exact arc-length dist & signed lateral offset
    projectOnTrack(track, x, z) {
      const pts = track.points;
      const n = pts.length;
      let bestIdx = 0, bestD2 = 1e12, bestT = 0, bestCx = x, bestCz = z;
      for (let i = 0; i < n; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % n];
        const r = M.distToSegmentSq(x, z, a[0], a[1], b[0], b[1]);
        if (r.distSq < bestD2) {
          bestD2 = r.distSq;
          bestIdx = i;
          bestT = r.t;
          bestCx = r.cx;
          bestCz = r.cz;
        }
      }
      const d0 = track.cumDist[bestIdx];
      const d1 = track.cumDist[bestIdx + 1];
      const dist = d0 + (d1 - d0) * bestT;
      const tang = track.tangents[bestIdx];
      // Left vector (in XZ plane where +X is left when facing +Z): left = (dirZ, -dirX)
      const lx = tang[1], lz = -tang[0];
      const lateral = (x - bestCx) * lx + (z - bestCz) * lz;
      return {
        dist,
        lateral,
        cx: bestCx,
        cz: bestCz,
        dirX: tang[0],
        dirZ: tang[1],
        yaw: Math.atan2(tang[0], tang[1]),
        distSq: bestD2
      };
    }

    // Raw natural heightfield (Domain-Warped Simplex Valley, Ridged Foothills & Procedural Motocross Trail Relief!)
    getRawTerrainHeight(x, z, preRoad) {
      // 1. Sweeping Pacific Northwest valley topology via domain-warped Simplex FBM
      const valley = M.warpedFbm2D(x * 0.0023 + 4.2, z * 0.0023 - 2.9, 4, 0.58);
      // 2. Sculpted alpine ridges & rocky spurs via Musgrave ridged multifractal noise
      const ridges = M.ridgedFbm2D(x * 0.0048 - 1.7, z * 0.0048 + 6.3, 3, 2.08, 0.52);
      const ridgeBlend = M.smoothstep(0.38, 0.84, valley);
      // 3. Organic mid-frequency rolling forest hills & micro-relief
      const roll = M.simplex2D(x * 0.014 + 2.1, z * 0.014 - 5.4) * 1.45
                 + M.simplex2D(x * 0.035 - 7.3, z * 0.035 + 3.1) * 0.42;

      const road = preRoad || this.queryRoad(x, z);
      const onTrack = 1 - M.smoothstep(road.halfW - 1.0, road.halfW + 7.5, road.dist);

      let h = 1.45 + valley * 22.5 + ridges * 7.8 * ridgeBlend + roll * (1.0 - onTrack * 0.72);

      // Keep Basecamp Start/Finish straightaway & showcase clearing smoothly flat & welcoming!
      const dBase = Math.hypot(x * 1.15, (z - 15) * 0.45);
      const baseFlat = 1 - M.smoothstep(34, 86, dBase);
      h = M.lerp(h, 1.35, baseFlat);

      // Keep Stunt Timber Yard clearing around (-195, -108) relatively gentle
      const dStunt = Math.hypot(x + 195, z + 108);
      const stuntFlat = 1 - M.smoothstep(28, 60, dStunt);
      h = M.lerp(h, 2.5, stuntFlat * 0.78);

      // 4. Procedural Motocross Trail Relief (natural outer dirt berms, gravel chatter & rhythm whoops!)
      const rx = riverCenterX(z);
      const rw = riverHalfWidth(z);
      const distRiv = Math.abs(x - rx);
      const awayFromWater = M.smoothstep(rw * 1.8, rw * 3.0, distRiv);
      const trailReliefFade = (1.0 - baseFlat) * awayFromWater;
      if (trailReliefFade > 0.02 && road.dist < road.halfW + 3.8) {
        const edgeNorm = road.dist / Math.max(1.0, road.halfW);
        // Smooth raised dirt berm along the outer shoulder of the track (catches bikes leaning wide!)
        const berm = Math.exp(-Math.pow((edgeNorm - 1.04) * 3.6, 2.0));
        if (road.kind === 'dirt') {
          // Smooth flowing motocross rhythm rollers driven by low-frequency Simplex noise (no choppy buzz!)
          const whoopMask = M.smoothstep(0.54, 0.80, M.fbmSimplex2D(x * 0.010 + 3.4, z * 0.010 - 6.1, 2));
          const along = x * road.dirX + z * road.dirZ;
          const warp = M.simplex2D(x * 0.018, z * 0.018) * 1.6;
          const whoops = Math.sin(along * 0.24 + warp) * 0.11 * whoopMask;
          const ruts = M.simplex2D(x * 0.036 - 4.1, z * 0.036 + 2.7) * 0.055;
          const core = 1 - M.smoothstep(0.75, 1.15, edgeNorm);
          h += ((whoops + ruts) * core + berm * 0.34) * trailReliefFade;
        } else if (road.kind === 'main') {
          // Smooth flowing forest road surface + outer dirt berm
          const core = 1 - M.smoothstep(0.72, 1.10, edgeNorm);
          const chatter = M.simplex2D(x * 0.032 + 9.1, z * 0.032 - 3.3) * 0.03;
          h += (chatter * core + berm * 0.26) * trailReliefFade;
        }
      }

      // 5. Sculpt scenic valley for Redwood Creek with organic bank undulation
      if (distRiv < rw * 2.6) {
        const bankJitter = M.simplex2D(x * 0.045, z * 0.045) * 2.2;
        const carve = 1 - M.smoothstep(rw * 0.56, rw * 2.38, Math.max(0, distRiv + bankJitter));
        // Shallow rocky splash fords wherever the Backcountry Dirt Rally crosses the creek!
        let fordBlend = 0;
        for (let i = 0; i < this.fords.length; i++) {
          const f = this.fords[i];
          const fb = 1 - M.smoothstep(14, 34, Math.hypot(x - f.x, z - f.z));
          if (fb > fordBlend) fordBlend = fb;
        }
        const bedDepth = M.lerp(-1.95, -0.62, fordBlend);
        h = M.lerp(h, bedDepth, carve);
      }

      // 6. Dramatic Ridged Multifractal Mountain Rim encircling the expanded 1.24 km valley!
      const edgeDist = Math.max(Math.abs(x), Math.abs(z));
      if (edgeDist > WORLD_HALF - 90) {
        const rimT = M.smoothstep(WORLD_HALF - 90, WORLD_HALF + 32, edgeDist);
        const rimRidge = M.ridgedFbm2D(x * 0.0082 + 12.4, z * 0.0082 - 8.7, 4, 2.08, 0.54);
        const rimWarp = M.warpedFbm2D(x * 0.0045 - 3.2, z * 0.0045 + 5.1, 3, 0.5);
        h += rimT * rimT * (44.0 + 46.0 * rimRidge + 18.0 * rimWarp);
      }

      return h;
    }

    // Complete drivable ground height (terrain + bridges + jump ramps)
    getSurfaceInfo(x, z) {
      const road = this.queryRoad(x, z);
      let h = this.getRawTerrainHeight(x, z, road);
      let surface = 'grass';

      if (road.dist < road.halfW) {
        surface = road.kind === 'main' ? 'road' : 'dirt';
      } else if (road.dist < road.halfW + 3.4) {
        surface = 'dirt';
      }

      // Elevated arched timber bridges over Redwood Creek
      for (let i = 0; i < this.bridges.length; i++) {
        const br = this.bridges[i];
        const dx = x - br.x, dz = z - br.z;
        const c = Math.cos(-br.yaw), s = Math.sin(-br.yaw);
        const lx = dx * c + dz * s;
        const lz = -dx * s + dz * c;
        const halfL = br.length * 0.5 + 4.0;
        const halfW = br.width * 0.5;
        if (Math.abs(lx) < halfW && Math.abs(lz) < halfL) {
          const u = Math.abs(lz) / halfL;
          const arch = Math.cos(u * M.PI * 0.5);
          const bridgeH = M.lerp(h, br.deckY + arch * 0.78, M.smoothstep(1.0, 0.58, u));
          if (bridgeH >= h - 0.15) {
            h = bridgeH;
            surface = 'bridge';
          }
        }
      }

      // Timber stunt jump ramps
      for (let i = 0; i < this.ramps.length; i++) {
        const rm = this.ramps[i];
        const dx = x - rm.x, dz = z - rm.z;
        const c = Math.cos(-rm.yaw), s = Math.sin(-rm.yaw);
        const lx = dx * c + dz * s;
        const lz = -dx * s + dz * c;
        const halfL = rm.length * 0.5;
        const halfW = rm.width * 0.5;
        if (Math.abs(lx) <= halfW && lz >= -halfL && lz <= halfL) {
          const t = (lz + halfL) / rm.length;
          const rampH = rm.baseY + (t * t * 0.35 + t * 0.65) * rm.height;
          if (rampH > h) {
            h = rampH;
            surface = 'ramp';
          }
        }
      }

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
      const eps = 0.75;
      const hL = this.getGroundHeight(x - eps, z);
      const hR = this.getGroundHeight(x + eps, z);
      const hD = this.getGroundHeight(x, z - eps);
      const hU = this.getGroundHeight(x, z + eps);
      return M.v3Norm([hL - hR, 2 * eps, hD - hU]);
    }

    // =========================================================================
    // WORLD PROP PLACEMENT & COLLIDER GENERATION
    // =========================================================================
    _buildStaticPropsAndMeshes() {
      // Basecamp Start/Finish Arch pillars & Ranger Lodge colliders + Campfire position
      this.colliders.push({ x: -10.8, z: 22, r: 0.85, type: 'post' });
      this.colliders.push({ x: 10.8, z: 22, r: 0.85, type: 'post' });
      this.colliders.push({ x: -26, z: 4, r: 6.4, type: 'cabin' });
      const fx = -16.5, fz = 11.5;
      this.campfirePos = [fx, this.getRawTerrainHeight(fx, fz) + 0.65, fz];

      const rng = M.createRNG(20261231);
      this._placeFallenLogs(rng);
      this._placeSmashableCrates(rng);
      this._populateForestScenery(rng);
    }

    _placeFallenLogs(rng) {
      const logSpots = [
        { x: -182, z: -74, yaw: 0.2, len: 7.6, r: 0.50 },
        { x: -184, z: -80, yaw: 0.15, len: 7.6, r: 0.54 },
        { x: -186, z: -86, yaw: 0.25, len: 7.8, r: 0.52 },
        { x: -188, z: -92, yaw: 0.18, len: 7.2, r: 0.48 },
        { x: -22, z: -34, yaw: 0.9, len: 6.2, r: 0.46 },
        { x: 36, z: -62, yaw: 1.4, len: 6.4, r: 0.48 }
      ];

      for (let i = 0; i < 32; i++) {
        const x = (rng() * 2 - 1) * (WORLD_HALF - 90);
        const z = (rng() * 2 - 1) * (WORLD_HALF - 90);
        if (Math.hypot(x, z) < 42) continue;
        const road = this.queryRoad(x, z);
        if (road.dist < road.halfW + 5.5) continue;
        const h = this.getRawTerrainHeight(x, z);
        if (h < WATER_Y + 0.55) continue;
        logSpots.push({ x, z, yaw: rng() * M.PI, len: 5.5 + rng() * 3.8, r: 0.42 + rng() * 0.14 });
      }

      for (const lg of logSpots) {
        const y = this.getRawTerrainHeight(lg.x, lg.z) + lg.r * 0.72;
        this.logs.push({
          x: lg.x, y, z: lg.z,
          yaw: lg.yaw, len: lg.len, r: lg.r,
          lastCrushedAt: -10
        });
      }
    }

    _placeSmashableCrates(rng) {
      const clusters = [
        { x: 16, z: 36, count: 4 },
        { x: -175, z: -104, count: 6 },
        { x: -212, z: -124, count: 5 },
        { x: 255, z: 446, count: 4 },
        { x: 472, z: 160, count: 4 },
        { x: 320, z: -380, count: 4 },
        { x: -340, z: -390, count: 4 },
        { x: -455, z: 45, count: 4 },
        { x: 335, z: 75, count: 4 },
        { x: -225, z: 195, count: 4 }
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
      const addStyledTree = (x, z, speciesRoll, scale, seedId) => {
        const y = this.getRawTerrainHeight(x, z);
        if (y < WATER_Y + 0.48) return false;

        // Noise-driven ecological clustering: coherent Pacific NW groves instead of uniform scatter!
        const groveN = M.warpedFbm2D(x * 0.0052 + 7.1, z * 0.0052 - 4.3, 3, 0.65);
        const moistN = M.fbmSimplex2D(x * 0.0044 - 9.2, z * 0.0044 + 3.8, 3);
        const distRiv = Math.abs(x - riverCenterX(z));
        const nearRiver = distRiv < 95 ? 1.0 - distRiv / 95 : 0.0;
        const wetness = M.clamp(moistN * 0.72 + nearRiver * 0.55 - M.smoothstep(14, 30, y) * 0.35, 0, 1);

        let type = 'pine';
        let colR = 0.50 * scale;
        // Old-growth trees grow taller in denser grove cores!
        const ecoScale = scale * (0.86 + groveN * 0.34);
        let finalScale = ecoScale;

        if (wetness > 0.45 && speciesRoll < 0.60) {
          type = 'redwood';
          finalScale = ecoScale * 1.12;
          colR = 0.85 * finalScale;
        } else if (y > 18.0 && speciesRoll < 0.78) {
          type = 'pine';
          finalScale = ecoScale * 1.06;
          colR = 0.48 * finalScale;
        } else if (groveN > 0.57 && speciesRoll < 0.62) {
          type = 'maple';
          finalScale = ecoScale * 1.04;
          colR = 0.52 * finalScale;
        } else if (wetness > 0.44 && groveN < 0.46 && speciesRoll < 0.58) {
          type = 'birch';
          finalScale = ecoScale * 0.98;
          colR = 0.36 * finalScale;
        } else if (speciesRoll < 0.58) {
          type = 'pine';
          finalScale = ecoScale * 1.08;
          colR = 0.48 * finalScale;
        } else if (speciesRoll < 0.82) {
          type = 'maple';
          finalScale = ecoScale * 1.04;
          colR = 0.52 * finalScale;
        } else {
          type = 'birch';
          finalScale = ecoScale * 0.96;
          colR = 0.36 * finalScale;
        }

        this.treeInstances.push({
          type, x, y: y - 0.24, z,
          scale: finalScale,
          yaw: rng() * M.TWO_PI,
          tint: (seedId * 0.6180339) % 1.0
        });
        this.colliders.push({ x, z, r: colR, type: 'tree' });
        return true;
      };

      const canPlaceTree = (x, z, roadMargin) => {
        if (Math.abs(x) > WORLD_HALF - 18 || Math.abs(z) > WORLD_HALF - 18) return false;
        if (Math.hypot(x, z - 4) < 22) return false;
        if (Math.hypot(x + 26, z - 4) < 12) return false;
        if (Math.hypot(x + 195, z + 108) < 28) return false;
        if (Math.abs(x - riverCenterX(z)) < riverHalfWidth(z) + 3.4) return false;
        const road = this.queryRoad(x, z);
        if (road.dist < road.halfW + (roadMargin || 3.4)) return false;
        if (this.ramps.some((rm) => Math.hypot(x - rm.x, z - rm.z) < 13.5)) return false;
        if (this.bridges.some((br) => Math.hypot(x - br.x, z - br.z) < 22)) return false;
        return true;
      };

      let placedTrees = 0;

      // 1A. Lush scenic amphitheater around Basecamp Start/Finish
      for (let i = 0; i < 240; i++) {
        const ang = rng() * M.TWO_PI;
        const rad = 23 + rng() * 115;
        const x = Math.cos(ang) * rad;
        const z = Math.sin(ang) * rad + 4;
        if (!canPlaceTree(x, z, 3.2)) continue;
        if (addStyledTree(x, z, rng(), 0.85 + rng() * 0.65, placedTrees + 1)) placedTrees++;
      }

      // 1B. Cathedral roadside groves lining BOTH the 4.5 km Grand Circuit & 2.85 km Dirt Rally!
      const placeAlongRoad = (pts, stride, minOff, spreadOff) => {
        for (let i = 0; i < pts.length; i += stride) {
          const p = pts[i];
          const pNext = pts[(i + 1) % pts.length];
          const dx = pNext[0] - p[0], dz = pNext[1] - p[1];
          const l = Math.hypot(dx, dz) || 1;
          const sx = -dz / l, sz = dx / l;
          for (const side of [-1, 1]) {
            const offset = minOff + rng() * spreadOff;
            const x = p[0] + sx * side * offset + (rng() - 0.5) * 5.0;
            const z = p[1] + sz * side * offset + (rng() - 0.5) * 5.0;
            if (!canPlaceTree(x, z, 3.4)) continue;
            if (addStyledTree(x, z, rng(), 0.84 + rng() * 0.72, placedTrees + 1)) placedTrees++;
          }
        }
      };
      placeAlongRoad(this.mainRoadPoints, 1, 12.2, 24.0);
      placeAlongRoad(this.dirtTrailPoints, 2, 11.2, 22.0);

      // 1C. Broad valley & alpine hillside forest fill with noise-carved sunlit meadows (~2,200 total trees!)
      let attempts = 0;
      while (placedTrees < 2200 && attempts < 11000) {
        attempts++;
        const x = (rng() * 2 - 1) * (WORLD_HALF - 22);
        const z = (rng() * 2 - 1) * (WORLD_HALF - 22);
        if (!canPlaceTree(x, z, 3.8)) continue;
        // Natural meadow clearings where warped noise dips low!
        const canopyMask = M.warpedFbm2D(x * 0.0068 - 2.3, z * 0.0068 + 8.4, 2, 0.55);
        if (canopyMask < 0.29 && rng() < 0.82) continue;
        if (addStyledTree(x, z, rng(), 0.80 + rng() * 0.78, placedTrees + 1)) placedTrees++;
      }

      // 2. MOSS-CAPPED GRANITE BOULDERS (~240 boulders along riverbanks, canyons & tracks)
      for (let i = 0; i < 240; i++) {
        let x, z;
        if (i < 75) {
          z = (rng() * 2 - 1) * (WORLD_HALF - 55);
          const side = rng() < 0.5 ? -1 : 1;
          x = riverCenterX(z) + side * (riverHalfWidth(z) * (0.95 + rng() * 0.65));
        } else {
          x = (rng() * 2 - 1) * (WORLD_HALF - 36);
          z = (rng() * 2 - 1) * (WORLD_HALF - 36);
        }
        if (Math.hypot(x, z - 4) < 26) continue;
        const road = this.queryRoad(x, z);
        if (road.dist < road.halfW + 3.8) continue;
        if (this.bridges.some((br) => Math.hypot(x - br.x, z - br.z) < 22)) continue;
        const y = this.getRawTerrainHeight(x, z);
        const rx = 1.0 + rng() * 2.4;
        const ry = 0.8 + rng() * 1.65;
        const rz = 1.0 + rng() * 2.4;
        this.boulderList.push({
          x, y: y + ry * 0.22, z,
          rx, ry, rz,
          rxRot: (rng() - 0.5) * 0.35,
          yaw: rng() * M.TWO_PI,
          rzRot: (rng() - 0.5) * 0.35
        });
        if (rx > 1.4 || rz > 1.4) {
          this.colliders.push({ x, z, r: Math.max(rx, rz) * 0.76, type: 'rock' });
        }
      }
    }
  }

  T.WORLD_HALF = WORLD_HALF;
  T.WATER_Y = WATER_Y;
  T.riverCenterX = riverCenterX;
  T.riverHalfWidth = riverHalfWidth;
  T.BIOMES = BIOMES;
  T.RACE_TRACKS = RACE_TRACKS;
  T.ForestWorld = ForestWorld;
})(window.Timberline);
