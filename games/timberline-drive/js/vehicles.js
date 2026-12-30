// Timberline Drive - Real 3D GLB Vehicle Catalog, Paint Chroma Keys, Anchors & Stat Calculator
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const STORAGE_KEY = 'timberline_drive_real_v2';

  const VEHICLES = [
    {
      id: 'monster',
      name: 'Titan Monster Truck',
      category: 'Monster Truck',
      tagline: 'Towering lift-kit chassis & massive deep-lugged tires — crushes fallen logs effortlessly.',
      modelFile: 'assets/models/monster_truck.glb',
      paintKey: { hueCenter: 218, hueSpread: 44, minSat: 0.20, minVal: 0.14, maxVal: 0.96 },
      defaults: {
        primaryColor: '#e03131',
        accentColor: '#f59f00',
        finish: 'gloss',
        livery: 'flames',
        rimStyle: 'beadlock',
        rimColor: '#e2e8f0',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'none',
        roofGear: 'lightbar',
        bumper: 'bullbar',
        exhaust: 'stock',
        underglow: '#ffaa00',
        engineTier: 1,
        suspensionTune: 0.80,
        driftBias: 0.35
      },
      geom: {
        wheelRadius: 0.80,
        wheelWidth: 0.78,
        trackHalf: 1.18,
        wheelbaseHalf: 1.73,
        bodyLift: 0.90,
        bodyWidth: 2.10,
        bodyLength: 4.85,
        roofHeight: 3.24
      },
      anchors: {
        bodyW: 1.84,
        frontZ: 2.40, frontY: 1.72,
        rearZ: -2.36, rearY: 1.72,
        hoodTopY: 2.38, hoodZ: 1.38,
        roofY: 3.16, roofZ: -0.10, roofW: 1.48, roofLen: 1.15,
        spoilerY: 2.26, spoilerZ: -2.26, spoilerW: 1.82,
        exhaustY: 1.65, exhaustZ: -2.35,
        underY: 1.45,
        twoToneY: 1.92
      },
      baseStats: {
        topSpeed: 48,
        accel: 28,
        roadGrip: 0.74,
        offroadGrip: 1.00,
        mass: 2.4,
        suspensionTravel: 0.62,
        clearanceBonus: 0.98,
        jumpBoost: 1.05
      }
    },
    {
      id: 'sports',
      name: 'Apex Widebody GT',
      category: 'Widebody Supercar',
      tagline: 'Sculpted low-slung GT3 supercar engineered for blistering forest switchbacks.',
      modelFile: 'assets/models/supercar.glb',
      paintKey: { hueCenter: 90, hueSpread: 48, minSat: 0.22, minVal: 0.16, maxVal: 0.97 },
      defaults: {
        primaryColor: '#dc2626',
        accentColor: '#f8f9fa',
        finish: 'gloss',
        livery: 'stripes',
        rimStyle: 'mesh',
        rimColor: '#eab308',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'none',
        roofGear: 'none',
        bumper: 'stock',
        exhaust: 'quad',
        underglow: '#00e5ff',
        engineTier: 2,
        suspensionTune: 0.20,
        driftBias: 0.45
      },
      geom: {
        wheelRadius: 0.35,
        wheelWidth: 0.42,
        trackHalf: 0.96,
        wheelbaseHalf: 1.39,
        bodyLift: 0.10,
        bodyWidth: 2.28,
        bodyLength: 4.58,
        roofHeight: 1.36
      },
      anchors: {
        bodyW: 2.08,
        frontZ: 2.26, frontY: 0.32,
        rearZ: -2.26, rearY: 0.40,
        hoodTopY: 0.88, hoodZ: 1.25,
        roofY: 1.26, roofZ: -0.22, roofW: 1.24, roofLen: 0.88,
        spoilerY: 1.06, spoilerZ: -2.02, spoilerW: 1.98,
        exhaustY: 0.36, exhaustZ: -2.26,
        underY: 0.18,
        twoToneY: 0.56
      },
      baseStats: {
        topSpeed: 70,
        accel: 40,
        roadGrip: 1.00,
        offroadGrip: 0.58,
        mass: 1.25,
        suspensionTravel: 0.22,
        clearanceBonus: 0.0,
        jumpBoost: 1.15
      }
    },
    {
      id: 'rally',
      name: 'Stratos WRC Hatch',
      category: 'Rally Car',
      tagline: 'Widebody forest stage legend with quad rally fog lamps built for gravel hairpins.',
      modelFile: 'assets/models/rally_car.glb',
      paintKey: { hueCenter: 206, hueSpread: 44, minSat: 0.18, minVal: 0.15, maxVal: 0.97 },
      defaults: {
        primaryColor: '#1971c2',
        accentColor: '#f59f00',
        finish: 'gloss',
        livery: 'rally',
        rimStyle: 'mesh',
        rimColor: '#f8fafc',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'rally',
        roofGear: 'scoop',
        bumper: 'stock',
        exhaust: 'quad',
        underglow: 'none',
        engineTier: 2,
        suspensionTune: 0.50,
        driftBias: 0.65
      },
      geom: {
        wheelRadius: 0.40,
        wheelWidth: 0.38,
        trackHalf: 0.81,
        wheelbaseHalf: 1.28,
        bodyLift: 0.20,
        bodyWidth: 2.08,
        bodyLength: 4.22,
        roofHeight: 1.72
      },
      anchors: {
        bodyW: 1.92,
        frontZ: 2.08, frontY: 0.44,
        rearZ: -2.08, rearY: 0.48,
        hoodTopY: 1.12, hoodZ: 1.22,
        roofY: 1.66, roofZ: -0.42, roofW: 1.36, roofLen: 1.45,
        spoilerY: 1.64, spoilerZ: -1.78, spoilerW: 1.68,
        exhaustY: 0.34, exhaustZ: -2.08,
        underY: 0.28,
        twoToneY: 0.78
      },
      baseStats: {
        topSpeed: 60,
        accel: 36,
        roadGrip: 0.92,
        offroadGrip: 0.95,
        mass: 1.18,
        suspensionTravel: 0.36,
        clearanceBonus: 0.26,
        jumpBoost: 1.12
      }
    },
    {
      id: 'suv',
      name: 'Trailblazer 4x4',
      category: 'Off-Road 4x4',
      tagline: 'Open-roll-cage expedition Jeep with mud terrain tires, winch bumper & rear spare.',
      modelFile: 'assets/models/offroad_4x4.glb',
      paintKey: { hueCenter: 100, hueSpread: 44, minSat: 0.14, minVal: 0.12, maxVal: 0.92 },
      defaults: {
        primaryColor: '#2b8a3e',
        accentColor: '#f59f00',
        finish: 'matte',
        livery: 'none',
        rimStyle: 'beadlock',
        rimColor: '#1e293b',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'none',
        roofGear: 'lightbar',
        bumper: 'stock',
        exhaust: 'stock',
        underglow: 'none',
        engineTier: 1,
        suspensionTune: 0.72,
        driftBias: 0.28
      },
      geom: {
        wheelRadius: 0.52,
        wheelWidth: 0.46,
        trackHalf: 0.85,
        wheelbaseHalf: 1.28,
        bodyLift: 0.38,
        bodyWidth: 2.12,
        bodyLength: 4.35,
        roofHeight: 2.35
      },
      anchors: {
        bodyW: 1.84,
        frontZ: 2.15, frontY: 0.86,
        rearZ: -2.12, rearY: 0.84,
        hoodTopY: 1.54, hoodZ: 1.26,
        roofY: 2.28, roofZ: -0.22, roofW: 1.44, roofLen: 1.55,
        spoilerY: 2.22, spoilerZ: -1.45, spoilerW: 1.56,
        exhaustY: 0.66, exhaustZ: -2.05,
        underY: 0.58,
        twoToneY: 1.15
      },
      baseStats: {
        topSpeed: 50,
        accel: 26,
        roadGrip: 0.80,
        offroadGrip: 0.98,
        mass: 1.82,
        suspensionTravel: 0.46,
        clearanceBonus: 0.62,
        jumpBoost: 0.96
      }
    },
    {
      id: 'expedition',
      name: 'Timberlander SUV',
      category: 'Expedition SUV',
      tagline: 'Heavy-duty lifted 4x4 overlander ready for mountain ridges & deep creek fords.',
      modelFile: 'assets/models/lifted_suv.glb',
      paintKey: { hueCenter: 204, hueSpread: 40, minSat: 0.19, minVal: 0.28, maxVal: 0.95 },
      defaults: {
        primaryColor: '#0ca678',
        accentColor: '#e9ecef',
        finish: 'gloss',
        livery: 'twotone',
        rimStyle: 'steelie',
        rimColor: '#cbd5e1',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'none',
        roofGear: 'rack',
        bumper: 'stock',
        exhaust: 'stock',
        underglow: 'none',
        engineTier: 1,
        suspensionTune: 0.70,
        driftBias: 0.25
      },
      geom: {
        wheelRadius: 0.52,
        wheelWidth: 0.46,
        trackHalf: 0.90,
        wheelbaseHalf: 1.41,
        bodyLift: 0.36,
        bodyWidth: 2.14,
        bodyLength: 4.65,
        roofHeight: 2.24
      },
      anchors: {
        bodyW: 1.94,
        frontZ: 2.30, frontY: 0.84,
        rearZ: -2.30, rearY: 0.86,
        hoodTopY: 1.56, hoodZ: 1.44,
        roofY: 2.18, roofZ: -0.45, roofW: 1.56, roofLen: 2.15,
        spoilerY: 2.16, spoilerZ: -2.02, spoilerW: 1.66,
        exhaustY: 0.64, exhaustZ: -2.28,
        underY: 0.56,
        twoToneY: 1.12
      },
      baseStats: {
        topSpeed: 52,
        accel: 27,
        roadGrip: 0.82,
        offroadGrip: 0.98,
        mass: 1.95,
        suspensionTravel: 0.46,
        clearanceBonus: 0.60,
        jumpBoost: 0.95
      }
    },
    {
      id: 'buggy',
      name: 'Dune Runner Baja',
      category: 'Baja Buggy',
      tagline: 'Exposed tubular roll-cage, chrome V8 headers & featherweight jump dynamics.',
      modelFile: 'assets/models/dune_buggy.glb',
      paintKey: { hueCenter: 22, hueSpread: 34, minSat: 0.26, minVal: 0.18, maxVal: 0.98 },
      defaults: {
        primaryColor: '#f97316',
        accentColor: '#00e5ff',
        finish: 'gloss',
        livery: 'none',
        rimStyle: 'beadlock',
        rimColor: '#f59f00',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'none',
        roofGear: 'lightbar',
        bumper: 'stock',
        exhaust: 'stock',
        underglow: '#00ff88',
        engineTier: 1,
        suspensionTune: 0.78,
        driftBias: 0.55
      },
      geom: {
        wheelRadius: 0.46,
        wheelWidth: 0.54,
        trackHalf: 0.97,
        wheelbaseHalf: 1.49,
        bodyLift: 0.30,
        bodyWidth: 2.35,
        bodyLength: 4.05,
        roofHeight: 1.85
      },
      anchors: {
        bodyW: 1.62,
        frontZ: 2.00, frontY: 0.70,
        rearZ: -1.98, rearY: 0.85,
        hoodTopY: 1.25, hoodZ: 1.15,
        roofY: 1.80, roofZ: -0.45, roofW: 1.18, roofLen: 1.05,
        spoilerY: 1.76, spoilerZ: -1.42, spoilerW: 1.54,
        exhaustY: 0.76, exhaustZ: -1.95,
        underY: 0.44,
        twoToneY: 0.92
      },
      baseStats: {
        topSpeed: 58,
        accel: 35,
        roadGrip: 0.84,
        offroadGrip: 0.96,
        mass: 0.92,
        suspensionTravel: 0.54,
        clearanceBonus: 0.48,
        jumpBoost: 1.30
      }
    },
    {
      id: 'muscle',
      name: 'Outlaw Muscle 4x4',
      category: 'Off-Road Muscle',
      tagline: 'Classic Detroit muscle body on oversized mud tires for thunderous forest drifts.',
      modelFile: 'assets/models/muscle_car.glb',
      paintKey: { hueCenter: 14, hueSpread: 34, minSat: 0.20, minVal: 0.16, maxVal: 0.96 },
      defaults: {
        primaryColor: '#d9480f',
        accentColor: '#1e242b',
        finish: 'pearl',
        livery: 'none',
        rimStyle: 'sport5',
        rimColor: '#cbd5e1',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'lip',
        roofGear: 'none',
        bumper: 'stock',
        exhaust: 'blower',
        underglow: '#ff3b30',
        engineTier: 2,
        suspensionTune: 0.45,
        driftBias: 0.70
      },
      geom: {
        wheelRadius: 0.62,
        wheelWidth: 0.58,
        trackHalf: 1.12,
        wheelbaseHalf: 1.38,
        bodyLift: 0.42,
        bodyWidth: 2.38,
        bodyLength: 4.72,
        roofHeight: 2.67
      },
      anchors: {
        bodyW: 2.10,
        frontZ: 2.32, frontY: 1.15,
        rearZ: -2.32, rearY: 1.25,
        hoodTopY: 1.98, hoodZ: 1.28,
        roofY: 2.62, roofZ: -0.45, roofW: 1.54, roofLen: 1.20,
        spoilerY: 1.98, spoilerZ: -2.20, spoilerW: 1.96,
        exhaustY: 0.98, exhaustZ: -2.30,
        underY: 0.85,
        twoToneY: 1.50
      },
      baseStats: {
        topSpeed: 63,
        accel: 37,
        roadGrip: 0.84,
        offroadGrip: 0.88,
        mass: 1.65,
        suspensionTravel: 0.42,
        clearanceBonus: 0.56,
        jumpBoost: 1.08
      }
    }
  ];

  const PALETTES = {
    primary: [
      { name: 'Crimson', hex: '#e03131' },
      { name: 'Forest', hex: '#2b8a3e' },
      { name: 'Cobalt', hex: '#1971c2' },
      { name: 'Sunburst', hex: '#f59f00' },
      { name: 'Tangerine', hex: '#f97316' },
      { name: 'Emerald', hex: '#0ca678' },
      { name: 'Obsidian', hex: '#1e242b' },
      { name: 'Pearl White', hex: '#f1f5f9' },
      { name: 'Amethyst', hex: '#7048e8' },
      { name: 'Olive', hex: '#5c6b3c' },
      { name: 'Cyber Teal', hex: '#00b4d8' },
      { name: 'Hot Berry', hex: '#d6336c' },
      { name: 'Copper', hex: '#b45309' },
      { name: 'Sand', hex: '#c2a878' }
    ],
    accent: [
      { name: 'Snow', hex: '#f8f9fa' },
      { name: 'Carbon', hex: '#1e242b' },
      { name: 'Gold', hex: '#f59f00' },
      { name: 'Crimson', hex: '#e03131' },
      { name: 'Electric', hex: '#00e5ff' },
      { name: 'Lime', hex: '#82c91e' },
      { name: 'Cobalt', hex: '#1c7ed6' },
      { name: 'Coral', hex: '#ff6b6b' },
      { name: 'Silver', hex: '#adb5bd' },
      { name: 'Bronze', hex: '#9c6644' }
    ],
    rims: [
      { name: 'Alloy', hex: '#d8dee9' },
      { name: 'Stealth', hex: '#1e293b' },
      { name: 'Rally Gold', hex: '#eab308' },
      { name: 'Bronze', hex: '#a16207' },
      { name: 'Pure White', hex: '#f8fafc' },
      { name: 'Crimson', hex: '#dc2626' },
      { name: 'Neon Lime', hex: '#84cc16' },
      { name: 'Cyan', hex: '#06b6d4' }
    ],
    underglow: [
      { id: 'none', name: 'Off', hex: null },
      { id: '#00ff88', name: 'Emerald', hex: '#00ff88' },
      { id: '#00e5ff', name: 'Cyan', hex: '#00e5ff' },
      { id: '#ffaa00', name: 'Amber', hex: '#ffaa00' },
      { id: '#ff2a85', name: 'Magenta', hex: '#ff2a85' },
      { id: '#ff3b30', name: 'Crimson', hex: '#ff3b30' },
      { id: '#a855f7', name: 'Ultraviolet', hex: '#a855f7' }
    ]
  };

  const OPTIONS = {
    finish: [
      { id: 'gloss', label: 'Gloss Metallic' },
      { id: 'matte', label: 'Matte Stealth' },
      { id: 'pearl', label: 'Satin Pearl' },
      { id: 'chrome', label: 'Mirror Chrome' }
    ],
    livery: [
      { id: 'none', label: 'Solid Clean' },
      { id: 'stripes', label: 'Twin Stripes' },
      { id: 'rally', label: 'Rally Side' },
      { id: 'twotone', label: 'Two-Tone' },
      { id: 'camo', label: 'Forest Camo' },
      { id: 'flames', label: 'Blaze Flames' }
    ],
    tint: [
      { id: 'clear', label: 'Clear Glass' },
      { id: 'smoke', label: 'Smoked' },
      { id: 'limo', label: 'Limo Dark' },
      { id: 'amber', label: 'Amber Visor' }
    ],
    rimStyle: [
      { id: 'sport5', label: '5-Spoke Sport' },
      { id: 'beadlock', label: 'Off-Road Beadlock' },
      { id: 'mesh', label: 'Rally Multi-Spoke' },
      { id: 'steelie', label: 'Heavy Steelie' }
    ],
    spoiler: [
      { id: 'none', label: 'None' },
      { id: 'lip', label: 'Street Lip' },
      { id: 'gt', label: 'GT Carbon Wing' },
      { id: 'rally', label: 'Rally Box Wing' },
      { id: 'monster', label: 'Dual-Deck Wing' }
    ],
    roofGear: [
      { id: 'none', label: 'Clean Roof' },
      { id: 'lightbar', label: 'LED Lightbar' },
      { id: 'rack', label: 'Camp Roof Rack' },
      { id: 'rollbar', label: 'Roll Bar + Lamps' },
      { id: 'scoop', label: 'Air Intake Scoop' },
      { id: 'antlers', label: 'Forest Antlers' }
    ],
    bumper: [
      { id: 'stock', label: 'Stock Bumper' },
      { id: 'bullbar', label: 'Heavy Bullbar' },
      { id: 'splitter', label: 'Race Splitter' },
      { id: 'winch', label: 'Expedition Winch' },
      { id: 'spiked', label: 'Timber Ram Bar' }
    ],
    exhaust: [
      { id: 'stock', label: 'Standard' },
      { id: 'blower', label: 'Hood Supercharger' },
      { id: 'sidepipes', label: 'Side Pipes' },
      { id: 'stacks', label: 'Monster Stacks' },
      { id: 'quad', label: 'Quad Sport Tips' }
    ],
    engineTier: [
      { id: 0, label: 'Stock' },
      { id: 1, label: 'Street Tune' },
      { id: 2, label: 'Twin Turbo' },
      { id: 3, label: 'V10 Supercharged' }
    ]
  };

  function getVehicleById(id) {
    return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
  }

  function createDefaultConfig(vehicleId) {
    const v = getVehicleById(vehicleId || 'monster');
    return Object.assign({
      vehicleId: v.id,
      plateText: 'TIMBER-1'
    }, v.defaults);
  }

  function computeEffectiveStats(cfg) {
    const v = getVehicleById(cfg.vehicleId);
    const b = v.baseStats;
    const g = v.geom;

    const wheelScale = T.Math.clamp(cfg.wheelScale || 1.0, 0.78, 1.45);
    const liftOffset = T.Math.clamp(cfg.liftOffset || 0.0, -0.22, 0.75);
    const stanceWidth = T.Math.clamp(cfg.stanceWidth || 1.0, 0.88, 1.28);
    const engineTier = T.Math.clamp(cfg.engineTier || 0, 0, 3);
    const suspTune = T.Math.clamp(cfg.suspensionTune !== undefined ? cfg.suspensionTune : 0.5, 0, 1);
    const driftBias = T.Math.clamp(cfg.driftBias !== undefined ? cfg.driftBias : 0.45, 0, 1);

    const effWheelRadius = g.wheelRadius * wheelScale;
    const effWheelWidth = g.wheelWidth * (0.8 + 0.25 * wheelScale) * (0.85 + 0.2 * stanceWidth);
    const effTrackHalf = g.trackHalf * stanceWidth;
    const effLift = Math.max(0.04, g.bodyLift + liftOffset + (wheelScale - 1) * g.wheelRadius * 0.65);

    const aeroBonus = (cfg.spoiler === 'gt' || cfg.spoiler === 'rally') ? 0.06 : (cfg.spoiler === 'monster' ? 0.04 : 0);
    const blowerBonus = cfg.exhaust === 'blower' ? 0.07 : 0;
    const liftSpeedPenalty = Math.max(0, liftOffset) * 0.09 + Math.max(0, wheelScale - 1.1) * 0.08;

    const topSpeed = b.topSpeed * (1 + engineTier * 0.09 + blowerBonus - liftSpeedPenalty);
    const accel = b.accel * (1 + engineTier * 0.12 + blowerBonus);
    const roadGrip = T.Math.clamp(b.roadGrip + aeroBonus - liftOffset * 0.12 + (stanceWidth - 1) * 0.15, 0.45, 1.12);
    const offroadGrip = T.Math.clamp(b.offroadGrip + (wheelScale - 1) * 0.25 + Math.max(0, liftOffset) * 0.18, 0.48, 1.15);
    const clearance = Math.max(0.15, effWheelRadius * 0.65 + effLift * 0.65 + b.clearanceBonus * 0.35);
    const canCrushLogs = clearance >= 0.88 || cfg.vehicleId === 'monster' || cfg.vehicleId === 'muscle';
    const suspensionTravel = b.suspensionTravel * (0.7 + suspTune * 0.6) + Math.max(0, liftOffset) * 0.25;

    const uiStats = {
      speed: Math.round(T.Math.clamp((topSpeed - 22) / 62 * 100, 26, 100)),
      accel: Math.round(T.Math.clamp((accel - 10) / 42 * 100, 28, 100)),
      offroad: Math.round(T.Math.clamp((offroadGrip * 0.62 + Math.min(1.25, clearance) * 0.34) * 95, 22, 100)),
      handling: Math.round(T.Math.clamp((roadGrip * 0.68 + (1 - Math.max(0, liftOffset)) * 0.22 + (1 - driftBias * 0.18) * 0.14) * 92, 24, 100))
    };

    return {
      vehicle: v,
      wheelRadius: effWheelRadius,
      wheelWidth: effWheelWidth,
      trackHalf: effTrackHalf,
      wheelbaseHalf: g.wheelbaseHalf,
      bodyLift: effLift,
      liftOffset,
      wheelScale,
      stanceWidth,
      bodyWidth: g.bodyWidth,
      bodyLength: g.bodyLength,
      roofHeight: g.roofHeight,
      anchors: v.anchors,
      topSpeed,
      accel,
      roadGrip,
      offroadGrip,
      mass: b.mass,
      clearance,
      canCrushLogs,
      suspensionTravel,
      suspStiffness: T.Math.lerp(24, 11, suspTune),
      suspDamping: T.Math.lerp(5.8, 3.2, suspTune),
      driftBias,
      jumpBoost: b.jumpBoost,
      hasLightbar: cfg.roofGear === 'lightbar' || cfg.roofGear === 'rollbar' || cfg.vehicleId === 'expedition',
      uiStats
    };
  }

  function randomizeConfig(currentVehicleId) {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const v = currentVehicleId ? getVehicleById(currentVehicleId) : pick(VEHICLES);
    const isOffroad = ['monster', 'suv', 'expedition', 'buggy', 'muscle'].includes(v.id);
    return {
      vehicleId: v.id,
      primaryColor: pick(PALETTES.primary).hex,
      accentColor: pick(PALETTES.accent).hex,
      finish: pick(OPTIONS.finish).id,
      livery: pick(OPTIONS.livery).id,
      rimStyle: pick(OPTIONS.rimStyle).id,
      rimColor: pick(PALETTES.rims).hex,
      wheelScale: Number((isOffroad ? 0.94 + Math.random() * 0.34 : 0.92 + Math.random() * 0.24).toFixed(2)),
      liftOffset: Number((isOffroad ? Math.random() * 0.42 : -0.08 + Math.random() * 0.28).toFixed(2)),
      stanceWidth: Number((0.94 + Math.random() * 0.24).toFixed(2)),
      spoiler: pick(OPTIONS.spoiler).id,
      roofGear: pick(OPTIONS.roofGear).id,
      bumper: pick(OPTIONS.bumper).id,
      exhaust: pick(OPTIONS.exhaust).id,
      underglow: pick(PALETTES.underglow).id,
      engineTier: Math.floor(Math.random() * 4),
      suspensionTune: Number(Math.random().toFixed(2)),
      driftBias: Number((0.2 + Math.random() * 0.7).toFixed(2)),
      plateText: pick(['PINE-V8', 'DRIFT-99', 'MUD-KING', 'APEX-GT', 'WOODS', 'CRUSHER', 'RALLY-X'])
    };
  }

  function loadSaveData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          active: parsed.active || createDefaultConfig('monster'),
          slots: parsed.slots || [null, null, null],
          bestLap: parsed.bestLap || null,
          highScore: parsed.highScore || 0
        };
      }
    } catch (e) {}
    return {
      active: createDefaultConfig('monster'),
      slots: [null, null, null],
      bestLap: null,
      highScore: 0
    };
  }

  function persistSaveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  T.Vehicles = {
    VEHICLES,
    PALETTES,
    OPTIONS,
    getVehicleById,
    createDefaultConfig,
    computeEffectiveStats,
    randomizeConfig,
    loadSaveData,
    persistSaveData
  };
})(window.Timberline);
