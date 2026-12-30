// Timberline Drive - Vehicle Presets, Customization Options & Stat Calculator
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const STORAGE_KEY = 'timberline_drive_save_v1';

  const VEHICLES = [
    {
      id: 'monster',
      name: 'Titan Crusher',
      category: 'Monster Truck',
      tagline: 'Towering suspension & giant lugs — crushes logs and hills effortlessly.',
      defaults: {
        primaryColor: '#e03131',
        accentColor: '#f59f00',
        finish: 'gloss',
        livery: 'flames',
        tint: 'smoke',
        rimStyle: 'beadlock',
        rimColor: '#e2e8f0',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'none',
        roofGear: 'rollbar',
        bumper: 'bullbar',
        exhaust: 'stacks',
        underglow: '#ffaa00',
        engineTier: 1,
        suspensionTune: 0.8,
        driftBias: 0.35
      },
      geom: {
        wheelRadius: 0.90,
        wheelWidth: 0.62,
        trackHalf: 1.56,
        wheelbaseHalf: 1.72,
        bodyLift: 0.92,
        bodyWidth: 2.08,
        bodyLength: 4.55,
        roofHeight: 1.55
      },
      baseStats: {
        topSpeed: 46,
        accel: 26,
        roadGrip: 0.72,
        offroadGrip: 1.00,
        mass: 2.4,
        suspensionTravel: 0.62,
        clearanceBonus: 0.95,
        jumpBoost: 1.02
      }
    },
    {
      id: 'sports',
      name: 'Apex GT',
      category: 'Sports Car',
      tagline: 'Razor-sharp wedge coupe built for blistering forest switchbacks.',
      defaults: {
        primaryColor: '#1971c2',
        accentColor: '#f8f9fa',
        finish: 'pearl',
        livery: 'stripes',
        tint: 'limo',
        rimStyle: 'mesh',
        rimColor: '#eab308',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'gt',
        roofGear: 'scoop',
        bumper: 'splitter',
        exhaust: 'quad',
        underglow: '#00e5ff',
        engineTier: 2,
        suspensionTune: 0.2,
        driftBias: 0.45
      },
      geom: {
        wheelRadius: 0.42,
        wheelWidth: 0.34,
        trackHalf: 1.08,
        wheelbaseHalf: 1.48,
        bodyLift: 0.08,
        bodyWidth: 2.06,
        bodyLength: 4.45,
        roofHeight: 1.04
      },
      baseStats: {
        topSpeed: 68,
        accel: 38,
        roadGrip: 1.00,
        offroadGrip: 0.56,
        mass: 1.25,
        suspensionTravel: 0.22,
        clearanceBonus: 0.0,
        jumpBoost: 1.15
      }
    },
    {
      id: 'rally',
      name: 'Stratos RS',
      category: 'Rally Car',
      tagline: 'Group-B forest gravel legend made for sideways hairpins.',
      defaults: {
        primaryColor: '#f59f00',
        accentColor: '#1c7ed6',
        finish: 'gloss',
        livery: 'rally',
        tint: 'smoke',
        rimStyle: 'mesh',
        rimColor: '#f8fafc',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'rally',
        roofGear: 'lightbar',
        bumper: 'bullbar',
        exhaust: 'quad',
        underglow: 'none',
        engineTier: 2,
        suspensionTune: 0.52,
        driftBias: 0.65
      },
      geom: {
        wheelRadius: 0.45,
        wheelWidth: 0.32,
        trackHalf: 1.06,
        wheelbaseHalf: 1.38,
        bodyLift: 0.18,
        bodyWidth: 1.98,
        bodyLength: 4.15,
        roofHeight: 1.22
      },
      baseStats: {
        topSpeed: 59,
        accel: 35,
        roadGrip: 0.90,
        offroadGrip: 0.94,
        mass: 1.18,
        suspensionTravel: 0.36,
        clearanceBonus: 0.25,
        jumpBoost: 1.12
      }
    },
    {
      id: 'suv',
      name: 'Timberlander 4x4',
      category: 'Off-Road SUV',
      tagline: 'Expedition-ready forest 4x4 that climbs ridges and splashes creeks.',
      defaults: {
        primaryColor: '#2b8a3e',
        accentColor: '#e9ecef',
        finish: 'matte',
        livery: 'twotone',
        tint: 'smoke',
        rimStyle: 'steelie',
        rimColor: '#1e293b',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'none',
        roofGear: 'rack',
        bumper: 'winch',
        exhaust: 'stock',
        underglow: 'none',
        engineTier: 1,
        suspensionTune: 0.72,
        driftBias: 0.25
      },
      geom: {
        wheelRadius: 0.55,
        wheelWidth: 0.36,
        trackHalf: 1.12,
        wheelbaseHalf: 1.54,
        bodyLift: 0.34,
        bodyWidth: 2.02,
        bodyLength: 4.50,
        roofHeight: 1.62
      },
      baseStats: {
        topSpeed: 49,
        accel: 25,
        roadGrip: 0.80,
        offroadGrip: 0.98,
        mass: 1.85,
        suspensionTravel: 0.45,
        clearanceBonus: 0.58,
        jumpBoost: 0.95
      }
    },
    {
      id: 'buggy',
      name: 'Bark Runner',
      category: 'Baja Buggy',
      tagline: 'Featherweight tubular cage & long-travel shocks built for huge jumps.',
      defaults: {
        primaryColor: '#0ca678',
        accentColor: '#ff6b6b',
        finish: 'gloss',
        livery: 'none',
        tint: 'amber',
        rimStyle: 'beadlock',
        rimColor: '#f59f00',
        wheelScale: 1.0,
        liftOffset: 0.0,
        stanceWidth: 1.0,
        spoiler: 'rally',
        roofGear: 'lightbar',
        bumper: 'bullbar',
        exhaust: 'sidepipes',
        underglow: '#00ff88',
        engineTier: 1,
        suspensionTune: 0.78,
        driftBias: 0.55
      },
      geom: {
        wheelRadius: 0.52,
        wheelWidth: 0.34,
        trackHalf: 1.24,
        wheelbaseHalf: 1.48,
        bodyLift: 0.30,
        bodyWidth: 1.72,
        bodyLength: 3.95,
        roofHeight: 1.32
      },
      baseStats: {
        topSpeed: 56,
        accel: 34,
        roadGrip: 0.82,
        offroadGrip: 0.95,
        mass: 0.92,
        suspensionTravel: 0.54,
        clearanceBonus: 0.45,
        jumpBoost: 1.28
      }
    },
    {
      id: 'muscle',
      name: 'Ironwood V8',
      category: 'Muscle Pickup',
      tagline: 'Supercharged American timber hauler built for smoky drifts.',
      defaults: {
        primaryColor: '#d9480f',
        accentColor: '#212529',
        finish: 'gloss',
        livery: 'stripes',
        tint: 'limo',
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
        suspensionTune: 0.40,
        driftBias: 0.72
      },
      geom: {
        wheelRadius: 0.49,
        wheelWidth: 0.39,
        trackHalf: 1.14,
        wheelbaseHalf: 1.62,
        bodyLift: 0.18,
        bodyWidth: 2.08,
        bodyLength: 4.72,
        roofHeight: 1.34
      },
      baseStats: {
        topSpeed: 62,
        accel: 36,
        roadGrip: 0.84,
        offroadGrip: 0.78,
        mass: 1.65,
        suspensionTravel: 0.32,
        clearanceBonus: 0.25,
        jumpBoost: 1.05
      }
    }
  ];

  const PALETTES = {
    primary: [
      { name: 'Crimson', hex: '#e03131' },
      { name: 'Forest', hex: '#2b8a3e' },
      { name: 'Cobalt', hex: '#1971c2' },
      { name: 'Sunburst', hex: '#f59f00' },
      { name: 'Tangerine', hex: '#d9480f' },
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

  // Compute live geometry & driving physics stats from current customization config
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
    const effLift = Math.max(0.04, g.bodyLift + liftOffset + (wheelScale - 1) * g.wheelRadius * 0.55);

    // Performance modifiers from customization choices!
    const aeroBonus = (cfg.spoiler === 'gt' || cfg.spoiler === 'rally') ? 0.06 : (cfg.spoiler === 'monster' ? 0.04 : 0);
    const blowerBonus = cfg.exhaust === 'blower' ? 0.07 : 0;
    const liftSpeedPenalty = Math.max(0, liftOffset) * 0.09 + Math.max(0, wheelScale - 1.1) * 0.08;

    const topSpeed = b.topSpeed * (1 + engineTier * 0.09 + blowerBonus - liftSpeedPenalty);
    const accel = b.accel * (1 + engineTier * 0.12 + blowerBonus);
    const roadGrip = T.Math.clamp(b.roadGrip + aeroBonus - liftOffset * 0.12 + (stanceWidth - 1) * 0.15, 0.45, 1.12);
    const offroadGrip = T.Math.clamp(b.offroadGrip + (wheelScale - 1) * 0.25 + Math.max(0, liftOffset) * 0.18, 0.48, 1.15);
    const clearance = Math.max(0.15, effWheelRadius * 0.65 + effLift * 0.65 + b.clearanceBonus * 0.35);
    const canCrushLogs = clearance >= 0.88 || cfg.vehicleId === 'monster';
    const suspensionTravel = b.suspensionTravel * (0.7 + suspTune * 0.6) + Math.max(0, liftOffset) * 0.25;

    // Normalized 0..100 display bars for Garage UI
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
      bodyWidth: g.bodyWidth,
      bodyLength: g.bodyLength,
      roofHeight: g.roofHeight,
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
      hasLightbar: cfg.roofGear === 'lightbar' || cfg.roofGear === 'rollbar',
      uiStats
    };
  }

  function randomizeConfig(currentVehicleId) {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const v = currentVehicleId
      ? getVehicleById(currentVehicleId)
      : pick(VEHICLES);
    const isOffroad = v.id === 'monster' || v.id === 'suv' || v.id === 'buggy';
    return {
      vehicleId: v.id,
      primaryColor: pick(PALETTES.primary).hex,
      accentColor: pick(PALETTES.accent).hex,
      finish: pick(OPTIONS.finish).id,
      livery: pick(OPTIONS.livery).id,
      tint: pick(OPTIONS.tint).id,
      rimStyle: pick(OPTIONS.rimStyle).id,
      rimColor: pick(PALETTES.rims).hex,
      wheelScale: Number((isOffroad ? 0.95 + Math.random() * 0.35 : 0.9 + Math.random() * 0.28).toFixed(2)),
      liftOffset: Number((isOffroad ? Math.random() * 0.45 : -0.10 + Math.random() * 0.32).toFixed(2)),
      stanceWidth: Number((0.94 + Math.random() * 0.26).toFixed(2)),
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
    } catch (e) {
      // localStorage may be blocked in sandboxed frames
    }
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
    } catch (e) {
      // ignore if restricted
    }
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
