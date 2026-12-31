// Timberline Drive - Real 3D CC0 Dirt Bike Catalog, Paint Chroma Keys, Anchors & Stat Calculator
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const STORAGE_KEY = 'timberline_dirtbike_v1';

  const VEHICLES = [
    {
      id: 'enduro450',
      name: 'Apex 450 Enduro',
      category: '450cc Enduro',
      tagline: 'Factory woods weapon with barkbuster handguards, plush forks & fierce mid-range pull.',
      modelFile: 'assets/models/enduro_450.glb',
      paintKey: { hueCenter: 14, hueSpread: 34, minSat: 0.28, minVal: 0.20, maxVal: 0.98 },
      defaults: {
        primaryColor: '#f97316',
        accentColor: '#111827',
        finish: 'gloss',
        livery: 'rally',
        rimStyle: 'anodized',
        rimColor: '#f97316',
        wheelScale: 1.0,
        liftOffset: 0.0,
        riderSuit: 'mx_pro',
        helmetStyle: 'team_mx',
        headlightMode: 'enduro_led',
        underglow: 'none',
        engineTier: 1,
        suspensionTune: 0.65,
        driftBias: 0.45
      },
      geom: {
        wheelRadius: 0.41,
        wheelWidth: 0.16,
        trackHalf: 0.0,
        wheelbaseHalf: 0.80,
        bodyWidth: 0.95,
        bodyLength: 2.43,
        roofHeight: 1.72
      },
      anchors: {
        seatY: 1.27, seatZ: -0.34,
        pegY: 0.54, pegZ: -0.10, pegX: 0.27,
        barY: 1.65, barZ: 0.30, barW: 0.44,
        frontY: 1.40, frontZ: 0.62,
        tailY: 1.20, tailZ: -0.96,
        underY: 0.42,
        twoToneY: 0.98
      },
      baseStats: {
        topSpeed: 58,
        accel: 37,
        roadGrip: 0.90,
        offroadGrip: 0.99,
        mass: 0.95,
        suspensionTravel: 0.44,
        clearanceBonus: 0.72,
        jumpBoost: 1.14
      }
    },
    {
      id: 'mx450',
      name: 'Factory YZ450 MX',
      category: '450cc Motocross',
      tagline: 'Championship motocross racer built for explosive launches, tight berms & huge forest air.',
      modelFile: 'assets/models/mx_blue_450.glb',
      paintKey: { hueCenter: 210, hueSpread: 36, minSat: 0.24, minVal: 0.20, maxVal: 0.98 },
      defaults: {
        primaryColor: '#2563eb',
        accentColor: '#f8fafc',
        finish: 'gloss',
        livery: 'stripes',
        rimStyle: 'gold_excel',
        rimColor: '#eab308',
        wheelScale: 1.0,
        liftOffset: 0.0,
        riderSuit: 'mx_pro',
        helmetStyle: 'white_mx',
        headlightMode: 'stock',
        underglow: 'none',
        engineTier: 2,
        suspensionTune: 0.35,
        driftBias: 0.50
      },
      geom: {
        wheelRadius: 0.40,
        wheelWidth: 0.16,
        trackHalf: 0.0,
        wheelbaseHalf: 0.80,
        bodyWidth: 0.92,
        bodyLength: 2.43,
        roofHeight: 1.70
      },
      anchors: {
        seatY: 1.30, seatZ: -0.34,
        pegY: 0.54, pegZ: -0.10, pegX: 0.27,
        barY: 1.64, barZ: 0.22, barW: 0.41,
        frontY: 1.38, frontZ: 0.58,
        tailY: 1.18, tailZ: -0.96,
        underY: 0.40,
        twoToneY: 0.96
      },
      baseStats: {
        topSpeed: 64,
        accel: 42,
        roadGrip: 0.96,
        offroadGrip: 0.95,
        mass: 0.88,
        suspensionTravel: 0.40,
        clearanceBonus: 0.65,
        jumpBoost: 1.22
      }
    },
    {
      id: 'mx250',
      name: 'Venom KX250 2-Stroke',
      category: '250cc 2-Stroke MX',
      tagline: 'Featherweight high-revving forest whip machine — unmatched agility through tight hairpins.',
      modelFile: 'assets/models/mx_green_250.glb',
      paintKey: { hueCenter: 96, hueSpread: 38, minSat: 0.26, minVal: 0.20, maxVal: 0.98 },
      defaults: {
        primaryColor: '#22c55e',
        accentColor: '#111827',
        finish: 'gloss',
        livery: 'flames',
        rimStyle: 'neon_tape',
        rimColor: '#22c55e',
        wheelScale: 1.0,
        liftOffset: 0.0,
        riderSuit: 'mx_pro',
        helmetStyle: 'black_stealth',
        headlightMode: 'enduro_led',
        underglow: '#22ff66',
        engineTier: 2,
        suspensionTune: 0.42,
        driftBias: 0.62
      },
      geom: {
        wheelRadius: 0.39,
        wheelWidth: 0.15,
        trackHalf: 0.0,
        wheelbaseHalf: 0.83,
        bodyWidth: 0.94,
        bodyLength: 2.43,
        roofHeight: 1.76
      },
      anchors: {
        seatY: 1.32, seatZ: -0.34,
        pegY: 0.56, pegZ: -0.10, pegX: 0.27,
        barY: 1.70, barZ: 0.24, barW: 0.40,
        frontY: 1.42, frontZ: 0.60,
        tailY: 1.22, tailZ: -0.96,
        underY: 0.42,
        twoToneY: 0.98
      },
      baseStats: {
        topSpeed: 61,
        accel: 44,
        roadGrip: 0.94,
        offroadGrip: 0.97,
        mass: 0.80,
        suspensionTravel: 0.42,
        clearanceBonus: 0.68,
        jumpBoost: 1.26
      }
    },
    {
      id: 'scrambler750',
      name: 'Timber Scrambler 750',
      category: '750cc Twin Scrambler',
      tagline: 'Thumping twin-cylinder torque, high-mount pipes & buttery flat-track gravel drifts.',
      modelFile: 'assets/models/scrambler_750.glb',
      paintKey: { hueCenter: 88, hueSpread: 38, minSat: 0.14, minVal: 0.16, maxVal: 0.72 },
      defaults: {
        primaryColor: '#4d7c0f',
        accentColor: '#f59f00',
        finish: 'matte',
        livery: 'twotone',
        rimStyle: 'stock',
        rimColor: '#cbd5e1',
        wheelScale: 1.0,
        liftOffset: 0.0,
        riderSuit: 'rally_pro',
        helmetStyle: 'black_stealth',
        headlightMode: 'rally_amber',
        underglow: 'none',
        engineTier: 1,
        suspensionTune: 0.58,
        driftBias: 0.68
      },
      geom: {
        wheelRadius: 0.40,
        wheelWidth: 0.17,
        trackHalf: 0.0,
        wheelbaseHalf: 0.80,
        bodyWidth: 0.94,
        bodyLength: 2.44,
        roofHeight: 1.50
      },
      anchors: {
        seatY: 1.07, seatZ: -0.34,
        pegY: 0.44, pegZ: -0.08, pegX: 0.26,
        barY: 1.45, barZ: 0.29, barW: 0.39,
        frontY: 1.24, frontZ: 0.62,
        tailY: 1.06, tailZ: -0.92,
        underY: 0.36,
        twoToneY: 0.88
      },
      baseStats: {
        topSpeed: 62,
        accel: 39,
        roadGrip: 0.93,
        offroadGrip: 0.92,
        mass: 1.08,
        suspensionTravel: 0.36,
        clearanceBonus: 0.54,
        jumpBoost: 1.08
      }
    },
    {
      id: 'rally650',
      name: 'Alpine Rally Raid 650',
      category: '650cc Dakar Rally',
      tagline: 'Long-distance Dakar endurance dirt bike with blazing top speed across open forest straights.',
      modelFile: 'assets/models/rally_raid_650.glb',
      paintKey: { hueCenter: 210, hueSpread: 40, minSat: 0.14, minVal: 0.20, maxVal: 0.56 },
      defaults: {
        primaryColor: '#dc2626',
        accentColor: '#facc15',
        finish: 'gloss',
        livery: 'rally',
        rimStyle: 'gold_excel',
        rimColor: '#eab308',
        wheelScale: 1.0,
        liftOffset: 0.0,
        riderSuit: 'rally_pro',
        helmetStyle: 'gold_carbon',
        headlightMode: 'rally_amber',
        underglow: 'none',
        engineTier: 2,
        suspensionTune: 0.62,
        driftBias: 0.38
      },
      geom: {
        wheelRadius: 0.37,
        wheelWidth: 0.17,
        trackHalf: 0.0,
        wheelbaseHalf: 0.78,
        bodyWidth: 1.02,
        bodyLength: 2.43,
        roofHeight: 1.84
      },
      anchors: {
        seatY: 1.15, seatZ: -0.30,
        pegY: 0.46, pegZ: -0.06, pegX: 0.28,
        barY: 1.61, barZ: 0.38, barW: 0.44,
        frontY: 1.48, frontZ: 0.62,
        tailY: 1.16, tailZ: -0.94,
        underY: 0.38,
        twoToneY: 0.94
      },
      baseStats: {
        topSpeed: 68,
        accel: 38,
        roadGrip: 0.95,
        offroadGrip: 0.96,
        mass: 1.14,
        suspensionTravel: 0.44,
        clearanceBonus: 0.66,
        jumpBoost: 1.10
      }
    }
  ];

  const PALETTES = {
    primary: [
      { name: 'KTM Orange', hex: '#f97316' },
      { name: 'Factory Blue', hex: '#2563eb' },
      { name: 'Venom Lime', hex: '#22c55e' },
      { name: 'Honda Red', hex: '#dc2626' },
      { name: 'Suzuki Yellow', hex: '#eab308' },
      { name: 'Husky White', hex: '#f1f5f9' },
      { name: 'Forest Olive', hex: '#4d7c0f' },
      { name: 'Stealth Carbon', hex: '#1e293b' },
      { name: 'Alpine Cyan', hex: '#06b6d4' },
      { name: 'Electric Violet', hex: '#9333ea' },
      { name: 'Magenta MX', hex: '#ec4899' },
      { name: 'Timber Bronze', hex: '#b45309' }
    ],
    accent: [
      { name: 'Pure White', hex: '#f8fafc' },
      { name: 'Obsidian Black', hex: '#111827' },
      { name: 'Trophy Gold', hex: '#f59f00' },
      { name: 'Neon Lime', hex: '#84cc16' },
      { name: 'Racing Red', hex: '#ef4444' },
      { name: 'Cyan Glow', hex: '#38bdf8' },
      { name: 'KTM Orange', hex: '#f97316' },
      { name: 'Hot Magenta', hex: '#f43f5e' }
    ],
    rims: [
      { name: 'Factory Black', hex: '#1e293b' },
      { name: 'Excel Gold', hex: '#eab308' },
      { name: 'Factory Blue', hex: '#2563eb' },
      { name: 'KTM Orange', hex: '#f97316' },
      { name: 'Venom Green', hex: '#22c55e' },
      { name: 'Racing Red', hex: '#dc2626' },
      { name: 'Brushed Alloy', hex: '#e2e8f0' }
    ],
    underglow: [
      { name: 'Off', id: 'none', hex: null },
      { name: 'Amber', id: '#ffaa00', hex: '#ffaa00' },
      { name: 'Cyan', id: '#00e5ff', hex: '#00e5ff' },
      { name: 'Venom', id: '#22ff66', hex: '#22ff66' },
      { name: 'Crimson', id: '#ff2a55', hex: '#ff2a55' },
      { name: 'Violet', id: '#b44cff', hex: '#b44cff' }
    ]
  };

  const OPTIONS = {
    finish: [
      { id: 'gloss', label: 'Factory Gloss' },
      { id: 'matte', label: 'Matte Stealth' },
      { id: 'pearl', label: 'Pearl Metallic' },
      { id: 'chrome', label: 'Chrome Wrap' }
    ],
    livery: [
      { id: 'none', label: 'Clean Factory' },
      { id: 'stripes', label: 'MX Stripes' },
      { id: 'rally', label: 'Team Slashes' },
      { id: 'twotone', label: 'Two-Tone Shroud' },
      { id: 'camo', label: 'Woods Camo' },
      { id: 'flames', label: 'Blaze Flames' }
    ],
    rimStyle: [
      { id: 'stock', label: 'Factory Spokes' },
      { id: 'anodized', label: 'Anodized Ring' },
      { id: 'gold_excel', label: 'Pro Excel Rim' },
      { id: 'neon_tape', label: 'Racing Rim Tape' }
    ],
    riderSuit: [
      { id: 'mx_pro', label: 'Pro Motocross Kit' },
      { id: 'rally_pro', label: 'Full-Face Rally Suit' }
    ],
    helmetStyle: [
      { id: 'team_mx', label: 'Team Factory Helmet' },
      { id: 'white_mx', label: 'White Pro MX' },
      { id: 'black_stealth', label: 'Stealth Full-Face' },
      { id: 'gold_carbon', label: 'Gold Chrome Pro' }
    ],
    headlightMode: [
      { id: 'stock', label: 'Trail Lamp' },
      { id: 'enduro_led', label: 'Enduro High-Beam' },
      { id: 'rally_amber', label: 'Dakar Fog Amber' }
    ],
    engineTier: [
      { id: 0, label: 'Stock Engine' },
      { id: 1, label: 'Stage 1 ECU & Pipe' },
      { id: 2, label: 'Stage 2 Big-Bore' },
      { id: 3, label: 'Factory Works Spec' }
    ]
  };

  function getVehicleById(id) {
    return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
  }

  function createDefaultConfig(vehicleId) {
    const v = getVehicleById(vehicleId);
    return Object.assign({
      vehicleId: v.id,
      plateText: 'MX-47'
    }, v.defaults);
  }

  function computeEffectiveStats(cfg) {
    const v = getVehicleById(cfg.vehicleId);
    const b = v.baseStats;
    const tier = cfg.engineTier || 0;
    const wScale = cfg.wheelScale || 1.0;
    const lift = cfg.liftOffset || 0.0;
    const suspTune = cfg.suspensionTune !== undefined ? cfg.suspensionTune : 0.5;
    const driftBias = cfg.driftBias !== undefined ? cfg.driftBias : 0.45;

    const topSpeed = b.topSpeed * (1 + tier * 0.085) * (1 - Math.max(0, wScale - 1.05) * 0.05);
    const accel = b.accel * (1 + tier * 0.11);
    const offroadGrip = Math.min(1.16, b.offroadGrip + (wScale - 1.0) * 0.14 + Math.max(0, lift) * 0.14);
    const roadGrip = Math.max(0.70, b.roadGrip - Math.max(0, lift) * 0.08);
    const clearance = b.clearanceBonus + Math.max(0, lift) * 0.75 + (wScale - 1.0) * 0.35;

    const uiSpeed = Math.round(Math.min(100, (topSpeed / 84) * 100));
    const uiAccel = Math.round(Math.min(100, (accel / 58) * 100));
    const uiOffroad = Math.round(Math.min(100, offroadGrip * 88));
    const uiHandling = Math.round(Math.min(100, (roadGrip * 76 + (1 - Math.abs(driftBias - 0.45)) * 22)));

    return {
      vehicle: v,
      topSpeed,
      accel,
      roadGrip,
      offroadGrip,
      mass: b.mass,
      wheelRadius: v.geom.wheelRadius * wScale,
      wheelWidth: v.geom.wheelWidth,
      wheelScale: wScale,
      liftOffset: lift,
      trackHalf: 0.0,
      wheelbaseHalf: v.geom.wheelbaseHalf,
      bodyWidth: v.geom.bodyWidth,
      bodyLength: v.geom.bodyLength,
      roofHeight: v.geom.roofHeight,
      anchors: v.anchors,
      suspensionTravel: v.baseStats.suspensionTravel * (0.75 + suspTune * 0.65),
      suspStiffness: 60 - suspTune * 26,
      suspDamping: 10.5 - suspTune * 3.0,
      driftBias,
      clearance,
      canCrushLogs: true, // Dirt bikes hop & clear fallen forest logs with MX suspension!
      jumpBoost: b.jumpBoost * (1 + tier * 0.03),
      hasLightbar: cfg.headlightMode === 'enduro_led' || cfg.headlightMode === 'rally_amber',
      headlightColor: cfg.headlightMode === 'rally_amber' ? 0xffcf5c : 0xfff6e0,
      uiStats: {
        speed: uiSpeed,
        accel: uiAccel,
        offroad: uiOffroad,
        handling: uiHandling
      }
    };
  }

  function randomizeConfig(currentVehicleId) {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const veh = currentVehicleId ? getVehicleById(currentVehicleId) : pick(VEHICLES);
    const num = String(1 + Math.floor(Math.random() * 98));
    return {
      vehicleId: veh.id,
      plateText: 'MX-' + num,
      primaryColor: pick(PALETTES.primary).hex,
      accentColor: pick(PALETTES.accent).hex,
      finish: pick(OPTIONS.finish).id,
      livery: pick(OPTIONS.livery).id,
      rimStyle: pick(OPTIONS.rimStyle).id,
      rimColor: pick(PALETTES.rims).hex,
      wheelScale: +(0.92 + Math.random() * 0.22).toFixed(2),
      liftOffset: +(-0.04 + Math.random() * 0.20).toFixed(2),
      riderSuit: pick(OPTIONS.riderSuit).id,
      helmetStyle: pick(OPTIONS.helmetStyle).id,
      headlightMode: pick(OPTIONS.headlightMode).id,
      underglow: Math.random() < 0.35 ? pick(PALETTES.underglow).id : 'none',
      engineTier: Math.floor(Math.random() * 4),
      suspensionTune: +(0.25 + Math.random() * 0.60).toFixed(2),
      driftBias: +(0.25 + Math.random() * 0.55).toFixed(2)
    };
  }

  function loadSaveData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.active) {
          // Ensure saved vehicleId is valid dirt bike & backfill real-model gear defaults
          if (!VEHICLES.some((v) => v.id === parsed.active.vehicleId)) {
            parsed.active = createDefaultConfig('enduro450');
          } else {
            const def = createDefaultConfig(parsed.active.vehicleId);
            if (!OPTIONS.riderSuit.some((o) => o.id === parsed.active.riderSuit)) parsed.active.riderSuit = def.riderSuit;
            if (!OPTIONS.helmetStyle.some((o) => o.id === parsed.active.helmetStyle)) parsed.active.helmetStyle = def.helmetStyle;
            if (!OPTIONS.headlightMode.some((o) => o.id === parsed.active.headlightMode)) parsed.active.headlightMode = def.headlightMode;
            if (!OPTIONS.rimStyle.some((o) => o.id === parsed.active.rimStyle)) parsed.active.rimStyle = def.rimStyle;
          }
          parsed.bestTracks = parsed.bestTracks || {};
          return parsed;
        }
      }
    } catch (e) {}
    return {
      active: createDefaultConfig('enduro450'),
      slots: [null, null, null],
      bestTracks: {}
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
