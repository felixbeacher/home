// 6 Real-Life Full Alpine Ski Resorts (Multi-Piste, Off-Piste Powder, Slalom, Terrain Park, Superpipe, 3 Lifts!)

function generateSlalomGates(cx, zStart, count, spacing, ampX) {
  const gates = [];
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = zStart + i * spacing;
    const x = cx + side * ampX;
    gates.push({
      index: i + 1,
      x,
      z,
      width: 11.5,
      color: side > 0 ? '#ef4444' : '#2563eb'
    });
  }
  return gates;
}

function generateOffPisteFeatures(cx, zStart, seed = 1) {
  // Monumental natural wind lips, rocky cliff drops & snow pillows in Off-Piste Powder Bowls!
  return [
    { name: 'Powder Wind Lip', size: 'POW', cx: cx + 18, zStart: zStart + 40, width: 18, length: 16, height: 5.4, deckLength: 10, landingLength: 34, type: 'kicker' },
    { name: 'Freeride Cliff Drop', size: 'CLIFF', cx: cx - 14, zStart: zStart + 215, width: 22, length: 18, height: 8.8, deckLength: 10, landingLength: 44, type: 'cliff' },
    { name: 'Pillow Line Mega Hip', size: 'POW', cx: cx + 20, zStart: zStart + 425, width: 20, length: 20, height: 6.8, deckLength: 14, landingLength: 40, type: 'hip' },
    { name: 'Backcountry Natural Sender', size: 'CLIFF', cx: cx - 8, zStart: zStart + 630, width: 22, length: 22, height: 9.6, deckLength: 12, landingLength: 48, type: 'cliff' }
  ];
}

function generateBluePisteHits(cx) {
  // Big fun groomed rollers & side-hits along the Winding Blue & Red Pistes!
  return [
    { name: 'Piste Side-Hit 1', size: 'S', cx: cx - 10, zStart: 160, width: 14, length: 15, height: 3.8, deckLength: 10, landingLength: 26, type: 'kicker' },
    { name: 'Alpine Roller Table', size: 'M', cx: cx + 10, zStart: 420, width: 16, length: 20, height: 5.5, deckLength: 15, landingLength: 34, type: 'kicker' },
    { name: 'Lower Side-Hit', size: 'M', cx: cx - 8, zStart: 675, width: 15, length: 17, height: 4.6, deckLength: 12, landingLength: 28, type: 'kicker' }
  ];
}

function generateEastPanoramaHits(cx) {
  // Scenic big mountain rollers, natural hips & ridge booters on the Far-East Panorama Piste!
  return [
    { name: 'Panorama Ridge Roll', size: 'M', cx: cx - 12, zStart: 145, width: 16, length: 19, height: 5.4, deckLength: 14, landingLength: 32, type: 'kicker' },
    { name: 'East Bowl Natural Hip', size: 'L', cx: cx + 14, zStart: 375, width: 20, length: 24, height: 8.2, deckLength: 20, landingLength: 42, type: 'hip' },
    { name: 'Glacier Ridge Booter', size: 'XL', cx: cx - 6, zStart: 610, width: 21, length: 28, height: 10.6, deckLength: 28, landingLength: 50, type: 'kicker' }
  ];
}

export const RESORTS = [
  {
    id: 'leysin',
    name: 'Leysin — LeysinPark',
    country: 'Switzerland',
    elevation: '2,048 m',
    badge: 'YOUTH OLYMPICS VENUE',
    liftName: 'LeysinPark Express Quad',
    buttonLiftName: 'LeysinPark Button Lift',
    gondolaName: 'Berneuse Ridge Gondola',
    eastLiftName: 'Kuklos Race Quad',
    lifts: {
      chair:   { name: 'LeysinPark Express Quad',  botX: -56, botZ: 925, topX: -40,  topZ: -12, dropX: -12,  dropZ: 6 },
      button:  { name: 'LeysinPark Button Lift',   botX: 96,  botZ: 790, topX: 86,   topZ: 95,  dropX: 64,   dropZ: 108 },
      gondola: { name: 'Berneuse Ridge Gondola',   botX: -115,botZ: 930, topX: -202, topZ: 28,  dropX: -165, dropZ: 44 },
      east:    { name: 'Kuklos Race Quad',         botX: 178, botZ: 895, topX: 162,  topZ: 55,  dropX: 135,  dropZ: 70 }
    },
    tagline: 'Full Swiss Vaud Alps resort beneath the jagged spires of Tour d’Aï — 4 pistes, 3 lifts & Olympic Superpipe.',
    realInspiration: 'Real Leysin pistes & LeysinPark: Chaux-de-Mont Blue, Tour d’Aï Off-Piste, Kuklos Slalom, 22ft Superpipe & Poma Button Lift.',
    difficulty: 'All Levels → Pro',
    slopeGrade: 0.205,
    runLength: 960,
    liftX: -55,
    buttonLiftX: 95,
    gondolaX: -198,
    pistes: [
      { id: 'offpiste', name: 'Tour d’Aï Off-Piste', color: '#facc15', badge: 'OFF-PISTE', xMin: -215, xMax: -112, dropX: -158 },
      { id: 'blue', name: '1 • Chaux-de-Mont', color: '#2563eb', badge: 'BLUE PISTE', xMin: -108, xMax: -60, dropX: -82 },
      { id: 'park', name: 'LeysinPark & Superpipe', color: '#e11d48', badge: 'SNOWPARK', xMin: -52, xMax: 88, dropX: 8 },
      { id: 'slalom', name: '2 • Kuklos FIS Slalom', color: '#dc2626', badge: 'SLALOM RACE', xMin: 102, xMax: 168, dropX: 135 },
      { id: 'eastpow', name: 'Mayen Tree Glades', color: '#facc15', badge: 'OFF-PISTE', xMin: 170, xMax: 220, dropX: 192 }
    ],
    slalom: { cx: 135, zStart: 85, gates: generateSlalomGates(135, 115, 16, 44, 12.5) },
    theme: {
      skyTop: '#144994',
      skyHorizon: '#cfe6ff',
      fogColor: '#d4e6f8',
      fogDensity: 0.00068,
      sunColor: '#fff9eb',
      sunIntensity: 1.95,
      sunPos: [190, 230, 140],
      hemiSky: '#b7dbff',
      hemiGround: '#6b85a8',
      snowTint: '#f5faff',
      powderTint: '#ebf5ff',
      pipeIce: '#38bdf8',
      bannerBg: '#0c234b',
      bannerAccent: '#ef4444',
      mountainStyle: 'tour_dai',
      mountainColor: '#566270',
      peakSnow: '#f5f8fc',
      treeColor: '#1b4332',
      treeDensity: 1.0,
      nightLights: false,
      aurora: false
    },
    halfpipes: [
      {
        name: 'Leysin Olympic Superpipe',
        cx: 66,
        zStart: 140,
        zEnd: 720,
        flatHalf: 4.3,
        wallRadius: 6.3,
        copingColor: '#ef4444',
        stripeColor: '#0284c7'
      }
    ],
    jumps: [
      // Progression Line (Center-Left: X = -6)
      { name: 'Small Warm-Up', size: 'S', cx: -6, zStart: 90, width: 10, length: 11, height: 2.4, deckLength: 9, landingLength: 20, type: 'kicker' },
      { name: 'Leysin Medium Table', size: 'M', cx: -6, zStart: 220, width: 12, length: 15, height: 3.8, deckLength: 15, landingLength: 26, type: 'kicker' },
      { name: 'Tour d’Aï Hip', size: 'M', cx: -4, zStart: 380, width: 15, length: 16, height: 4.2, deckLength: 13, landingLength: 28, type: 'hip' },
      { name: 'Large Park Tabletop', size: 'L', cx: -6, zStart: 550, width: 14, length: 19, height: 5.3, deckLength: 22, landingLength: 33, type: 'kicker' },
      { name: 'Finish Quarterpipe', size: 'QP', cx: -4, zStart: 765, width: 18, length: 14, height: 6.2, deckLength: 6, landingLength: 22, type: 'quarterpipe' },

      // Pro Olympic Line (Center-Right: X = 26)
      { name: 'Pro Speed-Check Medium', size: 'M', cx: 26, zStart: 110, width: 12, length: 15, height: 3.9, deckLength: 16, landingLength: 26, type: 'kicker' },
      { name: 'Leysin Pro Kicker 1', size: 'L', cx: 26, zStart: 270, width: 14, length: 20, height: 5.5, deckLength: 23, landingLength: 35, type: 'kicker' },
      { name: 'Leysin XL Olympic Booter', size: 'XL', cx: 26, zStart: 470, width: 16, length: 24, height: 7.0, deckLength: 30, landingLength: 43, type: 'kicker' },
      { name: 'Vaud Step-Up Sender', size: 'L', cx: 26, zStart: 695, width: 15, length: 20, height: 5.8, deckLength: 22, landingLength: 36, type: 'kicker' },

      // Blue Piste Side-Hits & Off-Piste Cliff Drops!
      ...generateBluePisteHits(-82),
      ...generateOffPisteFeatures(-158, 120, 1)
    ],
    rails: [
      { name: 'Warm-Up Wide Box', size: 'S', style: 'box', width: 1.5, color: '#38bdf8', cx: -38, zStart: 75, length: 24, height: 0.65 },
      { name: 'Leysin Down Rail', size: 'M', style: 'down', width: 0.35, color: '#ef4444', cx: -32, zStart: 165, length: 32, height: 1.05 },
      { name: 'Swiss Rainbow Arch', size: 'M', style: 'rainbow', width: 0.38, color: '#facc15', cx: -40, zStart: 265, length: 28, height: 1.0, archHeight: 2.3 },
      { name: 'Double-Kink D-F-D', size: 'L', style: 'kink', width: 0.35, color: '#f97316', cx: -32, zStart: 375, length: 46, height: 1.15 },
      { name: 'Cannon Launch Tube', size: 'L', style: 'cannon', width: 0.44, color: '#22c55e', cx: -39, zStart: 505, length: 25, height: 1.0, launchLift: 3.2 },
      { name: 'Unrailistic S-Transfer', size: 'PRO', style: 'unrailistic_s', width: 0.38, color: '#e11d48', cx: -34, zStart: 615, length: 58, height: 1.25, arch: true },
      { name: 'Base Plaza Flat Bar', size: 'S', style: 'flat', width: 0.42, color: '#a855f7', cx: -38, zStart: 760, length: 26, height: 0.85 }
    ],
    arches: [
      { z: 22, x: 10, width: 58, title: 'LEYSINPARK', subtitle: 'SWITZERLAND • 2,048M', redBull: false },
      { z: 605, x: -34, width: 18, title: 'RED BULL JIB LINE', subtitle: 'LEYSIN PRO ZONE', redBull: true }
    ]
  },

  {
    id: 'saasfee',
    name: 'Saas-Fee — Stomping Grounds',
    country: 'Switzerland',
    elevation: '3,500 m',
    badge: 'GLACIER PRO TRAINING',
    liftName: 'Morenia Express Chair',
    buttonLiftName: 'Mittelallalin Glacier T-Bar',
    gondolaName: 'Alpin Express Gondola',
    tagline: '3,500 m glacier resort beneath 4,000 m Valais giants — glacial off-piste, huge pro booters & glacier button lift.',
    realInspiration: 'Real Saas-Fee pistes: Morenia Blue, Allalin Glacier Off-Piste, Feechatz Slalom, Stomping Grounds XXL Kickers & Glacier Superpipe.',
    difficulty: 'Advanced → Pro',
    slopeGrade: 0.22,
    runLength: 980,
    liftX: -55,
    buttonLiftX: 95,
    gondolaX: -198,
    pistes: [
      { id: 'offpiste', name: 'Allalin Glacier Off-Piste', color: '#facc15', badge: 'GLACIER POW', xMin: -215, xMax: -112, dropX: -158 },
      { id: 'blue', name: '4 • Morenia Glacier', color: '#2563eb', badge: 'BLUE PISTE', xMin: -108, xMax: -60, dropX: -82 },
      { id: 'park', name: 'Stomping Grounds Park', color: '#06b6d4', badge: 'PRO PARK', xMin: -52, xMax: 88, dropX: 12 },
      { id: 'slalom', name: '6 • Feechatz FIS Race', color: '#dc2626', badge: 'SLALOM RACE', xMin: 102, xMax: 168, dropX: 135 },
      { id: 'eastpow', name: 'Dom Crevasse Bowl', color: '#facc15', badge: 'OFF-PISTE', xMin: 170, xMax: 220, dropX: 192 }
    ],
    slalom: { cx: 135, zStart: 85, gates: generateSlalomGates(135, 115, 16, 45, 13.0) },
    theme: {
      skyTop: '#072a66',
      skyHorizon: '#a4dcff',
      fogColor: '#c3e5fd',
      fogDensity: 0.00058,
      sunColor: '#ffffff',
      sunIntensity: 2.1,
      sunPos: [-150, 260, 150],
      hemiSky: '#a8dcff',
      hemiGround: '#5991b8',
      snowTint: '#effaff',
      powderTint: '#dff5ff',
      pipeIce: '#06b6d4',
      bannerBg: '#083344',
      bannerAccent: '#38bdf8',
      mountainStyle: 'glacier_4000m',
      mountainColor: '#485d75',
      peakSnow: '#f8fdff',
      treeColor: '#1e3a5f',
      treeDensity: 0.16,
      nightLights: false,
      aurora: false
    },
    halfpipes: [
      {
        name: 'Mittelallalin Glacier Superpipe',
        cx: 66,
        zStart: 130,
        zEnd: 740,
        flatHalf: 4.4,
        wallRadius: 6.6,
        copingColor: '#06b6d4',
        stripeColor: '#0284c7'
      }
    ],
    jumps: [
      { name: 'Glacier Small Pop', size: 'S', cx: -8, zStart: 90, width: 11, length: 12, height: 2.5, deckLength: 10, landingLength: 20, type: 'kicker' },
      { name: 'Morenia Medium', size: 'M', cx: -8, zStart: 230, width: 13, length: 16, height: 3.9, deckLength: 16, landingLength: 26, type: 'kicker' },
      { name: 'Allalin Large Booter', size: 'L', cx: -8, zStart: 405, width: 14, length: 20, height: 5.5, deckLength: 24, landingLength: 35, type: 'kicker' },
      { name: 'Glacier Hip Transfer', size: 'L', cx: -6, zStart: 615, width: 16, length: 19, height: 5.3, deckLength: 18, landingLength: 34, type: 'hip' },

      { name: 'Stomping Grounds Large', size: 'L', cx: 26, zStart: 105, width: 14, length: 20, height: 5.4, deckLength: 24, landingLength: 35, type: 'kicker' },
      { name: 'Glacier Mega Booter XL', size: 'XL', cx: 26, zStart: 315, width: 17, length: 25, height: 7.3, deckLength: 32, landingLength: 45, type: 'kicker' },
      { name: '3500m Colossal XXL Send', size: 'XL', cx: 26, zStart: 560, width: 18, length: 27, height: 7.9, deckLength: 36, landingLength: 48, type: 'kicker' },
      { name: 'Glacier Quarterpipe', size: 'QP', cx: 24, zStart: 795, width: 20, length: 15, height: 6.5, deckLength: 6, landingLength: 22, type: 'quarterpipe' },

      ...generateBluePisteHits(-82),
      ...generateOffPisteFeatures(-158, 115, 2)
    ],
    rails: [
      { name: 'Glacier Wide Box', size: 'S', style: 'box', width: 1.6, color: '#06b6d4', cx: -39, zStart: 80, length: 24, height: 0.65 },
      { name: 'Blue-Ice Down Rail', size: 'M', style: 'down', width: 0.36, color: '#38bdf8', cx: -33, zStart: 180, length: 34, height: 1.1 },
      { name: 'Battleship Kink Box', size: 'L', style: 'kink', width: 0.9, color: '#0ea5e9', cx: -40, zStart: 295, length: 44, height: 1.05 },
      { name: 'Glacier Rainbow', size: 'M', style: 'rainbow', width: 0.38, color: '#facc15', cx: -33, zStart: 425, length: 30, height: 1.0, archHeight: 2.5 },
      { name: 'Crevasse Cannon Rail', size: 'L', style: 'cannon', width: 0.45, color: '#f43f5e', cx: -39, zStart: 550, length: 26, height: 1.1, launchLift: 3.4 },
      { name: 'Valais Pro Long Rail', size: 'PRO', style: 'down', width: 0.35, color: '#f8fafc', cx: -34, zStart: 680, length: 62, height: 1.2 }
    ],
    arches: [
      { z: 22, x: 10, width: 62, title: 'SAAS-FEE GLACIER', subtitle: 'STOMPING GROUNDS • 3,500M', redBull: false },
      { z: 305, x: 26, width: 24, title: 'GLACIER PRO LINE', subtitle: '70FT+ MEGA KICKERS', redBull: true }
    ]
  },

  {
    id: 'are',
    name: 'Åre — Red Bull Unrailistic',
    country: 'Sweden',
    elevation: '1,420 m',
    badge: 'JESPER TJÄDER HOME PARK',
    liftName: 'Åre World Cup Chair',
    buttonLiftName: 'Bräcke Button Lift',
    gondolaName: 'Åre Kabinbanan Gondola',
    tagline: 'Jesper Tjäder’s Swedish home resort — Unrailistic 155m World-Record Rail, VM-Backen Slalom & Åreskutan powder.',
    realInspiration: 'Real Åre pistes: Störtloppet Blue, Åreskutan Off-Piste, VM-Backen World Cup Slalom & Red Bull Unrailistic under Arctic aurora.',
    difficulty: 'Creative / Rail Heaven',
    slopeGrade: 0.20,
    runLength: 980,
    liftX: -55,
    buttonLiftX: 95,
    gondolaX: -198,
    pistes: [
      { id: 'offpiste', name: 'Åreskutan Backcountry', color: '#facc15', badge: 'ARCTIC POW', xMin: -215, xMax: -112, dropX: -158 },
      { id: 'blue', name: '53 • Störtloppet', color: '#2563eb', badge: 'BLUE PISTE', xMin: -108, xMax: -60, dropX: -82 },
      { id: 'park', name: 'Red Bull Unrailistic', color: '#e11d48', badge: 'UNRAILISTIC', xMin: -52, xMax: 88, dropX: -14 },
      { id: 'slalom', name: '51 • VM-Backen Slalom', color: '#dc2626', badge: 'WORLD CUP', xMin: 102, xMax: 168, dropX: 135 },
      { id: 'eastpow', name: 'Nordic Spruce Glades', color: '#facc15', badge: 'OFF-PISTE', xMin: 170, xMax: 220, dropX: 192 }
    ],
    slalom: { cx: 135, zStart: 85, gates: generateSlalomGates(135, 115, 16, 45, 12.8) },
    theme: {
      skyTop: '#0b1033',
      skyHorizon: '#e07a5f',
      fogColor: '#4c3b6b',
      fogDensity: 0.00078,
      sunColor: '#ffb36b',
      sunIntensity: 1.6,
      sunPos: [-190, 105, 240],
      hemiSky: '#8c9eff',
      hemiGround: '#3d335c',
      snowTint: '#eef2ff',
      powderTint: '#e3e8ff',
      pipeIce: '#a3e635',
      bannerBg: '#0c1b47',
      bannerAccent: '#e11d48',
      mountainStyle: 'nordic_ridges',
      mountainColor: '#363b54',
      peakSnow: '#dce4ff',
      treeColor: '#16382b',
      treeDensity: 1.2,
      nightLights: true,
      aurora: true
    },
    halfpipes: [
      {
        name: 'Åre Nordic Superpipe',
        cx: 66,
        zStart: 155,
        zEnd: 700,
        flatHalf: 4.1,
        wallRadius: 5.9,
        copingColor: '#facc15',
        stripeColor: '#e11d48'
      }
    ],
    jumps: [
      { name: 'Nordic Warm-Up Small', size: 'S', cx: 26, zStart: 90, width: 10, length: 11, height: 2.4, deckLength: 9, landingLength: 20, type: 'kicker' },
      { name: 'Jämtland Medium', size: 'M', cx: 26, zStart: 225, width: 12, length: 15, height: 3.8, deckLength: 16, landingLength: 26, type: 'kicker' },
      { name: 'Unrailistic Mega Hip', size: 'L', cx: 28, zStart: 390, width: 16, length: 18, height: 5.1, deckLength: 16, landingLength: 32, type: 'hip' },
      { name: 'Åre XL Pro Kicker', size: 'XL', cx: 26, zStart: 565, width: 16, length: 24, height: 6.9, deckLength: 30, landingLength: 42, type: 'kicker' },
      { name: 'Red Bull Quarterpipe', size: 'QP', cx: 24, zStart: 780, width: 19, length: 14, height: 6.4, deckLength: 6, landingLength: 20, type: 'quarterpipe' },

      { name: 'Gap-to-Park Medium', size: 'M', cx: 2, zStart: 140, width: 11, length: 14, height: 3.5, deckLength: 14, landingLength: 24, type: 'kicker' },
      { name: 'Butter Roller Large', size: 'L', cx: 2, zStart: 690, width: 13, length: 19, height: 5.1, deckLength: 22, landingLength: 32, type: 'kicker' },

      ...generateBluePisteHits(-82),
      ...generateOffPisteFeatures(-158, 120, 3)
    ],
    rails: [
      { name: 'JT 155m WORLD-RECORD RAIL', size: 'PRO', style: 'unrailistic_mega', width: 0.42, color: '#e11d48', cx: -14, zStart: 255, length: 155, height: 1.2, arch: true },
      { name: 'Warm-Up Butter Box', size: 'S', style: 'box', width: 1.6, color: '#facc15', cx: -39, zStart: 75, length: 24, height: 0.65 },
      { name: 'Red Bull Double-Rainbow', size: 'L', style: 'rainbow', width: 0.4, color: '#e11d48', cx: -35, zStart: 160, length: 34, height: 1.05, archHeight: 2.9, arch: true },
      { name: 'Unrailistic Sky-Cannon', size: 'PRO', style: 'cannon', width: 0.46, color: '#38bdf8', cx: -40, zStart: 275, length: 28, height: 1.15, launchLift: 4.0 },
      { name: 'Triple-Kink Stairset', size: 'L', style: 'kink', width: 0.38, color: '#a3e635', cx: -38, zStart: 395, length: 48, height: 1.2 },
      { name: 'Unrailistic S-Snake', size: 'PRO', style: 'unrailistic_s', width: 0.42, color: '#facc15', cx: -36, zStart: 515, length: 70, height: 1.25, arch: true },
      { name: 'Final Transfer Cannon', size: 'L', style: 'cannon', width: 0.45, color: '#e11d48', cx: -28, zStart: 695, length: 26, height: 1.1, launchLift: 3.4 },
      { name: 'Lodge Flat Tube', size: 'S', style: 'flat', width: 0.45, color: '#ffffff', cx: -40, zStart: 790, length: 26, height: 0.85 }
    ],
    arches: [
      { z: 22, x: 4, width: 64, title: 'RED BULL UNRAILISTIC', subtitle: 'ÅRE, SWEDEN • JESPER TJÄDER EDITION', redBull: true },
      { z: 250, x: -14, width: 20, title: '155M WORLD RECORD RAIL', subtitle: 'HOLD BALANCE TO BREAK RECORD', redBull: true }
    ]
  },

  {
    id: 'laax',
    name: 'LAAX — Snowpark P60',
    country: 'Switzerland',
    elevation: '2,252 m',
    badge: 'WORLD’S LONGEST SUPERPIPE',
    liftName: 'LAAX P60 Express Quad',
    buttonLiftName: 'Ils Plauns Button Lift',
    gondolaName: 'Arena Express Gondola',
    tagline: 'Graubünden alpine paradise — 200m+ permanent Superpipe, La Siala powder, P60 flow & Flims GS race piste.',
    realInspiration: 'Real LAAX pistes: Crap Sogn Gion Blue, La Siala Off-Piste, Flims Slalom, P60 Snowpark & World’s Longest Permanent Superpipe.',
    difficulty: 'Intermediate → Pro',
    slopeGrade: 0.21,
    runLength: 1000,
    liftX: -55,
    buttonLiftX: 95,
    gondolaX: -198,
    pistes: [
      { id: 'offpiste', name: 'La Siala Off-Piste', color: '#facc15', badge: 'FREERIDE', xMin: -215, xMax: -112, dropX: -158 },
      { id: 'blue', name: '66 • Crap Sogn Gion', color: '#2563eb', badge: 'BLUE PISTE', xMin: -108, xMax: -60, dropX: -82 },
      { id: 'park', name: 'Snowpark P60 & Pipe', color: '#0ea5e9', badge: 'SNOWPARK', xMin: -52, xMax: 88, dropX: 10 },
      { id: 'slalom', name: '42 • Flims FIS Slalom', color: '#dc2626', badge: 'SLALOM RACE', xMin: 102, xMax: 168, dropX: 135 },
      { id: 'eastpow', name: 'Vorab Powder Chutes', color: '#facc15', badge: 'OFF-PISTE', xMin: 170, xMax: 220, dropX: 192 }
    ],
    slalom: { cx: 135, zStart: 85, gates: generateSlalomGates(135, 115, 17, 45, 13.0) },
    theme: {
      skyTop: '#1d4ed8',
      skyHorizon: '#fcd9b6',
      fogColor: '#e9ded5',
      fogDensity: 0.00064,
      sunColor: '#ffe8c2',
      sunIntensity: 1.95,
      sunPos: [210, 175, 120],
      hemiSky: '#cfe4ff',
      hemiGround: '#827c8f',
      snowTint: '#fffaf4',
      powderTint: '#f4f6ff',
      pipeIce: '#0ea5e9',
      bannerBg: '#111827',
      bannerAccent: '#f8fafc',
      mountainStyle: 'graubunden',
      mountainColor: '#57534e',
      peakSnow: '#fafaf9',
      treeColor: '#1e3f20',
      treeDensity: 0.85,
      nightLights: false,
      aurora: false
    },
    halfpipes: [
      {
        name: 'LAAX World-Record Mega Superpipe',
        cx: 64,
        zStart: 90,
        zEnd: 820,
        flatHalf: 4.5,
        wallRadius: 6.8,
        copingColor: '#111827',
        stripeColor: '#38bdf8'
      }
    ],
    jumps: [
      { name: 'P60 Small Roll-In', size: 'S', cx: -8, zStart: 90, width: 10, length: 11, height: 2.4, deckLength: 9, landingLength: 20, type: 'kicker' },
      { name: 'P60 Medium Flow', size: 'M', cx: -8, zStart: 225, width: 12, length: 15, height: 3.8, deckLength: 15, landingLength: 26, type: 'kicker' },
      { name: 'Crap Sogn Gion Hip', size: 'M', cx: -6, zStart: 385, width: 15, length: 16, height: 4.3, deckLength: 14, landingLength: 28, type: 'hip' },
      { name: 'P60 Large Transition', size: 'L', cx: -8, zStart: 560, width: 14, length: 19, height: 5.3, deckLength: 22, landingLength: 32, type: 'kicker' },
      { name: 'P60 Finish Quarterpipe', size: 'QP', cx: -6, zStart: 780, width: 19, length: 14, height: 6.2, deckLength: 6, landingLength: 20, type: 'quarterpipe' },

      { name: 'LAAX Open Kicker 1 (L)', size: 'L', cx: 24, zStart: 130, width: 14, length: 20, height: 5.4, deckLength: 24, landingLength: 34, type: 'kicker' },
      { name: 'LAAX Open Kicker 2 (XL)', size: 'XL', cx: 24, zStart: 350, width: 16, length: 24, height: 6.9, deckLength: 30, landingLength: 42, type: 'kicker' },
      { name: 'LAAX Open Kicker 3 (XXL)', size: 'XL', cx: 24, zStart: 605, width: 17, length: 26, height: 7.5, deckLength: 34, landingLength: 46, type: 'kicker' },

      ...generateBluePisteHits(-82),
      ...generateOffPisteFeatures(-158, 120, 4)
    ],
    rails: [
      { name: 'P60 Flat Box', size: 'S', style: 'box', width: 1.5, color: '#f8fafc', cx: -39, zStart: 85, length: 24, height: 0.65 },
      { name: 'LAAX Down Tube', size: 'M', style: 'down', width: 0.38, color: '#0ea5e9', cx: -33, zStart: 185, length: 34, height: 1.1 },
      { name: 'Flims Flat-Down-Flat', size: 'L', style: 'kink', width: 0.36, color: '#f43f5e', cx: -40, zStart: 305, length: 48, height: 1.15 },
      { name: 'P60 Rainbow Bar', size: 'M', style: 'rainbow', width: 0.38, color: '#facc15', cx: -33, zStart: 440, length: 30, height: 1.0, archHeight: 2.4 },
      { name: 'LAAX Open Cannon', size: 'L', style: 'cannon', width: 0.44, color: '#22c55e', cx: -40, zStart: 580, length: 26, height: 1.1, launchLift: 3.3 },
      { name: 'Galaaxy Long Rail', size: 'PRO', style: 'unrailistic_s', width: 0.38, color: '#f8fafc', cx: -34, zStart: 705, length: 62, height: 1.2 }
    ],
    arches: [
      { z: 22, x: 10, width: 64, title: 'SNOWPARK LAAX', subtitle: 'P60 & 200M SUPERPIPE • SWITZERLAND', redBull: false },
      { z: 85, x: 64, width: 24, title: 'SUPERPIPE', subtitle: 'WORLD’S LONGEST HALFPIPE', redBull: false }
    ]
  },

  {
    id: 'aspen',
    name: 'Aspen Buttermilk — X Games',
    country: 'USA (Colorado)',
    elevation: '3,018 m',
    badge: 'NIGHT X GAMES ARENA',
    liftName: 'Buttermilk Summit Express',
    buttonLiftName: 'Panda Peak Poma Lift',
    gondolaName: 'Silver Queen Gondola',
    tagline: 'Stadium-lit Winter X Games mountain — Big Air Mega-Ramp, Tiehack Slalom, West Buttermilk powder & night pipe.',
    realInspiration: 'Real Aspen Buttermilk pistes: Panda Peak Blue, Tiehack Race Course, West Buttermilk Powder, X Games Big Air & Night Superpipe.',
    difficulty: 'Pro Competition',
    slopeGrade: 0.215,
    runLength: 980,
    liftX: -55,
    buttonLiftX: 95,
    gondolaX: -198,
    pistes: [
      { id: 'offpiste', name: 'West Buttermilk Trees', color: '#facc15', badge: 'POWDER', xMin: -215, xMax: -112, dropX: -158 },
      { id: 'blue', name: '12 • Panda Peak', color: '#2563eb', badge: 'BLUE PISTE', xMin: -108, xMax: -60, dropX: -82 },
      { id: 'park', name: 'X Games Slopestyle & Pipe', color: '#f97316', badge: 'X GAMES', xMin: -52, xMax: 88, dropX: 12 },
      { id: 'slalom', name: '18 • Tiehack NASTAR', color: '#dc2626', badge: 'SLALOM RACE', xMin: 102, xMax: 168, dropX: 135 },
      { id: 'eastpow', name: 'Tiehack Steep Glades', color: '#facc15', badge: 'OFF-PISTE', xMin: 170, xMax: 220, dropX: 192 }
    ],
    slalom: { cx: 135, zStart: 85, gates: generateSlalomGates(135, 115, 16, 45, 13.0) },
    theme: {
      skyTop: '#060919',
      skyHorizon: '#1e3a6d',
      fogColor: '#172544',
      fogDensity: 0.0008,
      sunColor: '#c7ddff',
      sunIntensity: 1.45,
      sunPos: [100, 190, 260],
      hemiSky: '#6aa4ff',
      hemiGround: '#1e293b',
      snowTint: '#eaf2ff',
      powderTint: '#dce8ff',
      pipeIce: '#f97316',
      bannerBg: '#09090b',
      bannerAccent: '#f97316',
      mountainStyle: 'rockies',
      mountainColor: '#253147',
      peakSnow: '#cbd5e1',
      treeColor: '#0f2922',
      treeDensity: 0.9,
      nightLights: true,
      aurora: false
    },
    halfpipes: [
      {
        name: 'X Games Night Superpipe',
        cx: 66,
        zStart: 130,
        zEnd: 740,
        flatHalf: 4.3,
        wallRadius: 6.5,
        copingColor: '#f97316',
        stripeColor: '#38bdf8'
      }
    ],
    jumps: [
      { name: 'Slopestyle Warm-Up', size: 'S', cx: -34, zStart: 460, width: 10, length: 11, height: 2.4, deckLength: 9, landingLength: 20, type: 'kicker' },
      { name: 'Slopestyle Jump 1 (M)', size: 'M', cx: -6, zStart: 320, width: 13, length: 16, height: 4.0, deckLength: 16, landingLength: 26, type: 'kicker' },
      { name: 'Slopestyle Jump 2 (L)', size: 'L', cx: -6, zStart: 505, width: 14, length: 20, height: 5.5, deckLength: 24, landingLength: 35, type: 'kicker' },
      { name: 'Slopestyle Jump 3 (XL)', size: 'XL', cx: -6, zStart: 715, width: 16, length: 24, height: 7.0, deckLength: 30, landingLength: 42, type: 'kicker' },

      { name: 'Big Air Speed Check', size: 'M', cx: 26, zStart: 110, width: 13, length: 15, height: 3.7, deckLength: 15, landingLength: 25, type: 'kicker' },
      { name: 'X GAMES BIG AIR MEGA', size: 'XL', cx: 26, zStart: 320, width: 18, length: 28, height: 8.3, deckLength: 38, landingLength: 52, type: 'kicker' },
      { name: 'Aspen Super Hip', size: 'L', cx: 28, zStart: 585, width: 16, length: 19, height: 5.4, deckLength: 18, landingLength: 34, type: 'hip' },
      { name: 'Stadium Quarterpipe', size: 'QP', cx: 26, zStart: 785, width: 20, length: 15, height: 6.5, deckLength: 6, landingLength: 22, type: 'quarterpipe' },

      ...generateBluePisteHits(-82),
      ...generateOffPisteFeatures(-158, 120, 5)
    ],
    rails: [
      { name: 'Plaza Wide Box', size: 'S', style: 'box', width: 1.5, color: '#f97316', cx: -16, zStart: 75, length: 26, height: 0.7 },
      { name: 'Slopestyle Down-Flat-Down', size: 'L', style: 'kink', width: 0.36, color: '#38bdf8', cx: -4, zStart: 90, length: 46, height: 1.15 },
      { name: 'X Games Cannon Tube', size: 'L', style: 'cannon', width: 0.45, color: '#facc15', cx: -14, zStart: 185, length: 26, height: 1.1, launchLift: 3.5 },
      { name: 'Buttermilk Down Rail', size: 'M', style: 'down', width: 0.36, color: '#ef4444', cx: -39, zStart: 85, length: 34, height: 1.1 },
      { name: 'Aspen Rainbow Arch', size: 'M', style: 'rainbow', width: 0.38, color: '#f97316', cx: -37, zStart: 200, length: 30, height: 1.0, archHeight: 2.5 },
      { name: 'Night Lights Double-Kink', size: 'L', style: 'kink', width: 0.36, color: '#a855f7', cx: -39, zStart: 315, length: 46, height: 1.15 },
      { name: 'Red Bull Plaza S-Rail', size: 'PRO', style: 'unrailistic_s', width: 0.4, color: '#e11d48', cx: -37, zStart: 595, length: 64, height: 1.2, arch: true },
      { name: 'Finish Corral Flat Rail', size: 'S', style: 'flat', width: 0.42, color: '#38bdf8', cx: -39, zStart: 775, length: 26, height: 0.85 }
    ],
    arches: [
      { z: 22, x: 10, width: 64, title: 'ASPEN BUTTERMILK', subtitle: 'WINTER X GAMES NIGHT ARENA', redBull: false },
      { z: 305, x: 26, width: 26, title: 'X GAMES BIG AIR', subtitle: 'MASSIVE 80FT MEGA-RAMP', redBull: true }
    ]
  },

  {
    id: 'mammoth',
    name: 'Mammoth — Unbound Main Park',
    country: 'USA (California)',
    elevation: '3,369 m',
    badge: 'CALIFORNIA SUN & PRO LINE',
    liftName: 'Unbound Express Chair 6',
    buttonLiftName: 'Discovery Poma Button Lift',
    gondolaName: 'Panorama Summit Gondola',
    tagline: 'Bluebird Sierra Nevada volcano resort — Broadway Blue, Cornice Bowl Off-Piste, Stump Alley Slalom & Unbound Park.',
    realInspiration: 'Real Mammoth Mountain pistes: Broadway Blue, Cornice Bowl Powder, Stump Alley Race Course, 4-Pack Pro Line & 22ft Superpipe.',
    difficulty: 'All Levels → Pro',
    slopeGrade: 0.205,
    runLength: 980,
    liftX: -55,
    buttonLiftX: 95,
    gondolaX: -198,
    pistes: [
      { id: 'offpiste', name: 'Cornice Bowl Off-Piste', color: '#facc15', badge: 'SIERRA POW', xMin: -215, xMax: -112, dropX: -158 },
      { id: 'blue', name: '1 • Broadway Boulevard', color: '#2563eb', badge: 'BLUE PISTE', xMin: -108, xMax: -60, dropX: -82 },
      { id: 'park', name: 'Unbound Main Park', color: '#f59e0b', badge: 'UNBOUND', xMin: -52, xMax: 88, dropX: 8 },
      { id: 'slalom', name: '3 • Stump Alley GS', color: '#dc2626', badge: 'SLALOM RACE', xMin: 102, xMax: 168, dropX: 135 },
      { id: 'eastpow', name: 'Hemlocks Tree Bowl', color: '#facc15', badge: 'OFF-PISTE', xMin: 170, xMax: 220, dropX: 192 }
    ],
    slalom: { cx: 135, zStart: 85, gates: generateSlalomGates(135, 115, 16, 45, 13.0) },
    theme: {
      skyTop: '#0369a1',
      skyHorizon: '#bae6fd',
      fogColor: '#d7eefc',
      fogDensity: 0.0006,
      sunColor: '#fff6d6',
      sunIntensity: 2.05,
      sunPos: [190, 240, 90],
      hemiSky: '#a8dfff',
      hemiGround: '#87766a',
      snowTint: '#f7fbff',
      powderTint: '#edf6ff',
      pipeIce: '#14b8a6',
      bannerBg: '#1c1917',
      bannerAccent: '#f59e0b',
      mountainStyle: 'sierra_volcanic',
      mountainColor: '#785042',
      peakSnow: '#f5f5f4',
      treeColor: '#1e4620',
      treeDensity: 1.05,
      nightLights: false,
      aurora: false
    },
    halfpipes: [
      {
        name: 'Mammoth Unbound 22ft Superpipe',
        cx: 66,
        zStart: 130,
        zEnd: 740,
        flatHalf: 4.3,
        wallRadius: 6.4,
        copingColor: '#f59e0b',
        stripeColor: '#14b8a6'
      }
    ],
    jumps: [
      { name: 'Unbound Jump 1 (S)', size: 'S', cx: -6, zStart: 90, width: 10, length: 11, height: 2.4, deckLength: 9, landingLength: 20, type: 'kicker' },
      { name: 'Unbound Jump 2 (M)', size: 'M', cx: -6, zStart: 225, width: 12, length: 15, height: 3.8, deckLength: 16, landingLength: 26, type: 'kicker' },
      { name: 'Unbound Jump 3 (L)', size: 'L', cx: -6, zStart: 390, width: 14, length: 19, height: 5.3, deckLength: 22, landingLength: 33, type: 'kicker' },
      { name: 'Unbound Jump 4 (XL)', size: 'XL', cx: -6, zStart: 585, width: 16, length: 24, height: 6.9, deckLength: 30, landingLength: 42, type: 'kicker' },

      { name: 'Main Park Medium', size: 'M', cx: 26, zStart: 105, width: 12, length: 15, height: 3.8, deckLength: 16, landingLength: 26, type: 'kicker' },
      { name: 'Sierra Pro Kicker (L)', size: 'L', cx: 26, zStart: 275, width: 14, length: 20, height: 5.5, deckLength: 24, landingLength: 35, type: 'kicker' },
      { name: 'Mammoth Crest XL', size: 'XL', cx: 26, zStart: 485, width: 17, length: 25, height: 7.2, deckLength: 32, landingLength: 44, type: 'kicker' },
      { name: 'Volcano Quarterpipe', size: 'QP', cx: 12, zStart: 780, width: 22, length: 15, height: 6.6, deckLength: 6, landingLength: 22, type: 'quarterpipe' },

      ...generateBluePisteHits(-82),
      ...generateOffPisteFeatures(-158, 120, 6)
    ],
    rails: [
      { name: 'South Park Box', size: 'S', style: 'box', width: 1.6, color: '#f59e0b', cx: -39, zStart: 75, length: 24, height: 0.65 },
      { name: 'Unbound Down Rail', size: 'M', style: 'down', width: 0.36, color: '#14b8a6', cx: -33, zStart: 170, length: 34, height: 1.1 },
      { name: 'Cali Rainbow Rail', size: 'M', style: 'rainbow', width: 0.38, color: '#ec4899', cx: -40, zStart: 280, length: 30, height: 1.0, archHeight: 2.5 },
      { name: 'Sierra Triple-Kink', size: 'L', style: 'kink', width: 0.36, color: '#f97316', cx: -33, zStart: 400, length: 48, height: 1.15 },
      { name: 'Forest Cannon Tube', size: 'L', style: 'cannon', width: 0.45, color: '#22c55e', cx: -39, zStart: 535, length: 26, height: 1.1, launchLift: 3.5 },
      { name: 'Unbound Pro S-Rail', size: 'PRO', style: 'unrailistic_s', width: 0.38, color: '#f59e0b', cx: -34, zStart: 650, length: 62, height: 1.2, arch: true },
      { name: 'Main Lodge Flat Bar', size: 'S', style: 'flat', width: 0.42, color: '#38bdf8', cx: -39, zStart: 790, length: 26, height: 0.85 }
    ],
    arches: [
      { z: 22, x: 10, width: 62, title: 'MAMMOTH UNBOUND', subtitle: 'MAIN PARK • CALIFORNIA', redBull: false },
      { z: 575, x: -6, width: 22, title: 'PRO 4-PACK FINALE', subtitle: 'XL BOOTER', redBull: true }
    ]
  }
];

export function getResortById(id) {
  const r = RESORTS.find(x => x.id === id) || RESORTS[0];
  if (!r._fullMountainReady) {
    r._fullMountainReady = true;
    const rl = r.runLength;

    // 1. Monumental Olympic / X Games scale kickers, hips & quarterpipes across the whole mountain!
    r.jumps = r.jumps.map((j) => {
      // Off-piste & side-hits already generated at monumental scale; scale park kickers up dramatically!
      if (j.size === 'POW' || j.size === 'CLIFF' || j.name.includes('Side-Hit') || j.name.includes('Alpine Roller')) {
        // Shift West Off-Piste bowl hits further out into the expanded West Freeride Bowl (-265)
        if (j.cx < -130) return { ...j, cx: j.cx - 105 };
        if (j.cx < -65 && j.cx > -105) return { ...j, cx: j.cx - 22 };
        return j;
      }
      const hMult = j.size === 'XL' ? 1.72 : (j.size === 'QP' ? 1.68 : (j.size === 'L' ? 1.68 : 1.62));
      const lMult = j.size === 'XL' ? 1.38 : 1.32;
      const wMult = 1.26;
      return {
        ...j,
        width: +(j.width * wMult).toFixed(1),
        length: +(j.length * lMult).toFixed(1),
        height: +(j.height * hMult).toFixed(1),
        deckLength: +(j.deckLength * lMult).toFixed(1),
        landingLength: +(j.landingLength * 1.36).toFixed(1)
      };
    });

    // Add winding West Red Piste rollers, Far-East Panorama Piste booters & Far-East Powder Cliffs!
    r.jumps.push(
      ...generateEastPanoramaHits(232),
      { name: 'West Red Carving Roller', size: 'M', cx: -175, zStart: 255, width: 17, length: 20, height: 5.8, deckLength: 14, landingLength: 32, type: 'kicker' },
      { name: 'West Ridge Natural Hip', size: 'L', cx: -182, zStart: 535, width: 20, length: 24, height: 8.4, deckLength: 20, landingLength: 42, type: 'hip' },
      { name: 'East Glades Cliff Drop', size: 'CLIFF', cx: 302, zStart: 220, width: 20, length: 18, height: 8.6, deckLength: 10, landingLength: 44, type: 'cliff' },
      { name: 'East Backcountry Sender', size: 'CLIFF', cx: 294, zStart: 560, width: 22, length: 20, height: 9.4, deckLength: 12, landingLength: 46, type: 'cliff' }
    );

    // 2. Full 360°-mountain winding pistes spanning BOTH flanks of the 700m-wide mountain (X ∈ [-345, +345])!
    const pWestPow = r.pistes[0];
    const pBlue = r.pistes[1];
    const pPark = r.pistes[2];
    const pSlalom = r.pistes[3];
    const pEastPow = r.pistes[4];
    r.pistes = [
      { id: 'offpiste',  name: pWestPow.name,          color: '#facc15', badge: pWestPow.badge, xMin: -348, xMax: -215, dropX: -268, groomed: false },
      { id: 'westred',   name: '3 • West Ridge Red',   color: '#ef4444', badge: 'RED PISTE',    xMin: -215, xMax: -142, dropX: -178, groomed: true, curveBase: -176, curveAmp: 24, curveFreq: 0.0082, curvePhase: 0.3, halfW: 25 },
      { id: 'blue',      name: pBlue.name,             color: '#2563eb', badge: 'BLUE PISTE',   xMin: -142, xMax: -64,  dropX: -102, groomed: true, curveBase: -102, curveAmp: 18, curveFreq: 0.0072, curvePhase: 1.4, halfW: 26 },
      { id: 'park',      name: pPark.name,             color: pPark.color, badge: pPark.badge,  xMin: -64,  xMax: 98,   dropX: 8,    groomed: true },
      { id: 'slalom',    name: pSlalom.name,           color: '#dc2626', badge: pSlalom.badge,  xMin: 98,   xMax: 188,  dropX: 135,  groomed: true },
      { id: 'eastred',   name: '5 • Panorama Alpine',  color: '#ef4444', badge: 'RED PISTE',    xMin: 188,  xMax: 274,  dropX: 232,  groomed: true, curveBase: 232, curveAmp: 24, curveFreq: 0.0078, curvePhase: -0.7, halfW: 26 },
      { id: 'eastpow',   name: pEastPow.name,          color: '#facc15', badge: 'OFF-PISTE',    xMin: 274,  xMax: 348,  dropX: 302,  groomed: false }
    ];

    // 3. 4 Full-Mountain Lifts serving BOTH the far-west & far-east flanks + central summit & park!
    r.lifts = {
      chair:   { name: r.liftName,       botX: -58,  botZ: rl - 32,  topX: -42,  topZ: -12, dropX: -10,  dropZ: 6 },
      button:  { name: r.buttonLiftName, botX: 98,   botZ: rl - 165, topX: 88,   topZ: 95,  dropX: 64,   dropZ: 108 },
      gondola: { name: r.gondolaName,    botX: -124, botZ: rl - 28,  topX: -272, topZ: 24,  dropX: -255, dropZ: 42 },
      east:    { name: r.eastLiftName || `${r.name.split(' ')[0]} Panorama Quad`, botX: 192, botZ: rl - 60, topX: 252, topZ: 34, dropX: 232, dropZ: 52 }
    };
  }
  return r;
}
