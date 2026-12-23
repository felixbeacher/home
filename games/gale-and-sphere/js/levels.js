(function (G) {
  G.createLevels = function (THREE) {
    return [
  {
    id: 'sunlit-sanctuary',
    index: 0,
    numeral: 'I',
    name: 'Sunlit Sanctuary',
    themeTag: 'Golden Valley',
    description: 'A serene golden-hour sky valley of emerald floating islands, ancient sandstone arches, and gentle sunlit currents.',
    accentHex: '#ffe094',
    accentGlow: 'rgba(255, 210, 128, 0.55)',
    seed: 20261221,
    objective: {
      targetStyle: 'pearl',
      targetLabel: 'Sunlit Pearls',
      targetShort: 'Sunlit Pearls',
      targetIcon: '●',
      targetRadius: 4.8,
      count: 12,
      minTier: 0,
      summary: 'Clear all 12 Sunlit Pearls'
    },
    evolution: {
      stage: 0,
      formName: 'Bald Eagle',
      visualSummary: 'Snow-white head & tail, dark espresso wings & golden beak'
    },
    mechanics: {
      type: 'thermals',
      dragScale: 1.0,
      gravityScale: 1.0,
      label: 'Warm Thermals'
    },
    conundrums: [
      {
        title: 'Riddle of the Breeze',
        question: 'Every sphere vanishes when touched. What stays with you?',
        choices: [
          {
            label: 'The joy of flight and stronger wings.',
            insight: 'Way of the Gale',
            reflection: 'The journey shapes the wing, not what you hold.',
            ep: 2,
            deepest: true
          },
          {
            label: 'The memory of each sunlit sky.',
            insight: 'Remembrance',
            reflection: 'Memory warms the path; open wings greet the next.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Only the score.',
            insight: 'Pursuit',
            reflection: 'Numbers fade; the feeling of flight endures.',
            ep: 0,
            deepest: false
          }
        ]
      },
      {
        title: 'Riddle of the Valley',
        question: 'Two birds cross the same valley: one races, one glides. Who sees more sky?',
        choices: [
          {
            label: 'The one who glides with open eyes.',
            insight: 'Unhurried Gaze',
            reflection: 'Presence turns an ordinary breeze into wonder.',
            ep: 2,
            deepest: true
          },
          {
            label: 'The one who flies highest.',
            insight: 'Vantage',
            reflection: 'Height gives view; stillness gives sight.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Whichever reaches the end first.',
            insight: 'Urgency',
            reflection: 'Rushing past beauty leaves the sky unseen.',
            ep: 0,
            deepest: false
          }
        ]
      }
    ],
    skyType: 'golden',
    sunDir: new THREE.Vector3(0.56, 0.34, -0.75).normalize(),
    fogColor: 0xe9b48a,
    fogDensity: 0.00112,
    exposure: 1.08,
    lights: {
      hemiSky: 0x9ad3f5,
      hemiGround: 0xe89962,
      hemiInt: 0.86,
      sunColor: 0xfff0cc,
      sunInt: 2.35,
      rimColor: 0x7ac7ea,
      rimInt: 0.58,
      bounceColor: 0xff9e5e,
      bounceInt: 0.42
    },
    seaType: 'cloudSea',
    seaColors: [0xd6967f, 0xfdd4ab],
    mountains: {
      enabled: true,
      inner: [0xc78974, 0xf2b588],
      outer: [0x9b7986, 0xdfb298]
    },
    islandShape: 'floating',
    islandPalette: {
      tops: [0x62a866, 0x97b455, 0x459472],
      topSun: 0xc2d46e,
      cliffA: 0xc58d67,
      cliffB: 0x9b6652,
      cliffC: 0x69484b,
      hasPools: true,
      poolColor: 0x5be3d8,
      poolEmissive: 0x1a7f86,
      wfColorA: [0.55, 0.92, 0.92],
      wfColorB: [1.0, 0.98, 0.94]
    },
    floraType: 'trees',
    floraColors: [0x2e7d6d, 0x4b9365, 0x6eae65, 0xe0a548, 0xeb8d78],
    hasBalloons: true,
    buddhaStyle: {
      islandIdx: 5,
      body: 0xd9b57e,
      robe: 0xc28f52,
      hair: 0x463932,
      pedestal: 0xc8a982,
      halo: 0xffe084,
      emissive: 0x996b20,
      metalness: 0.24,
      roughness: 0.54
    },
    archStyle: 'sandstone',
    archColors: { main: 0xe2cba7, trim: 0xc49f77, rune: 0xffc660 },
    windRingColors: { a: [0.68, 0.96, 0.95], b: [1.0, 0.92, 0.68], wisp: 0xd9fff8 },
    cloudStyle: {
      enabled: true,
      count: 44,
      shadowCol: [0.75, 0.58, 0.62],
      midCol: [0.96, 0.81, 0.72],
      litCol: [1.0, 0.96, 0.89],
      rimCol: [1.0, 0.86, 0.62],
      opacity: 0.88,
      speedMult: 1.0
    },
    weatherType: 'pollen',
    weatherColor: [1.0, 0.94, 0.76],
    bubblePalettes: {
      // High-contrast jewel turquoise, sapphire, rose-magenta & vivid mint pop unmistakably against golden skies!
      pastel: [0x22e8ff, 0x3b9eff, 0xff4596, 0x26f2a6, 0xb86bff],
      medium: [0x00e5ff, 0xff3d8b, 0x2cff9c, 0x7a6bff],
      crystal: [0x14f0ff, 0xff4da6, 0xffe247],
      bonus: [0x42f5ff, 0xff62b2, 0x52ffbb, 0xffe866]
    },
    audio: {
      // Serene C-major Zen pentatonic — silk koto & airy bamboo flute
      musicStyle: 'sanctuary',
      scaleFreqs: [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0],
      zenNotes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
      padFreqs: [130.81, 196.0],
      windBaseFreq: 320,
      lightning: false
    }
  },

  {
    id: 'prism-dreamscape',
    index: 1,
    numeral: 'II',
    name: 'Prism Dreamscape',
    themeTag: 'Psychedelic',
    description: 'A surreal kaleidoscopic realm of swirling aurora skies, giant floating blossoms, bioluminescent fungi, twin spinning prism portals, and liquid-rainbow currents.',
    accentHex: '#ff8ef0',
    accentGlow: 'rgba(255, 118, 240, 0.6)',
    seed: 7741993,
    objective: {
      targetStyle: 'ringed',
      targetLabel: 'Ringed Orbs',
      targetShort: 'Ringed Orbs',
      targetIcon: '◎',
      targetRadius: 6.4,
      count: 12,
      minTier: 1,
      summary: 'Clear all 12 Ringed Orbs'
    },
    evolution: {
      stage: 1,
      formName: 'Prism-Crested Mystic',
      visualSummary: 'Iridescent crest plumes'
    },
    mechanics: {
      type: 'chromaticEcho',
      dragScale: 0.92,
      gravityScale: 0.9,
      label: 'Chromatic Echoes'
    },
    conundrums: [
      {
        title: 'Riddle of the Rainbow',
        question: 'When every color around you shifts, what keeps you steady?',
        choices: [
          {
            label: 'A calm center within.',
            insight: 'The Still Eye',
            reflection: 'Stillness inside lets you enjoy a changing world.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Following the brightest hue.',
            insight: 'Wonder',
            reflection: 'Curiosity delights; calm guides it home.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Closing my eyes and rushing on.',
            insight: 'Haste',
            reflection: 'Slowing down reveals the beauty in the sky.',
            ep: 0,
            deepest: false
          }
        ]
      },
      {
        title: 'Riddle of the Prism',
        question: 'One white sunbeam splits into seven colors. Which color is the truest?',
        choices: [
          {
            label: 'All of them together — each belongs to the light.',
            insight: 'Wholeness',
            reflection: 'Difference is simply one light dancing in many ways.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Whichever shines brightest to me.',
            insight: 'Perspective',
            reflection: 'Every eye favors a hue, yet all come from one sun.',
            ep: 1,
            deepest: false
          },
          {
            label: 'None — color is only a trick.',
            insight: 'Skepticism',
            reflection: 'Even play and shimmer carry real joy.',
            ep: 0,
            deepest: false
          }
        ]
      }
    ],
    skyType: 'psychedelic',
    sunDir: new THREE.Vector3(-0.48, 0.46, -0.74).normalize(),
    fogColor: 0x622f86,
    fogDensity: 0.00105,
    exposure: 1.15,
    lights: {
      hemiSky: 0x7df9ff,
      hemiGround: 0xff5fd2,
      hemiInt: 1.05,
      sunColor: 0xffe599,
      sunInt: 2.15,
      rimColor: 0x45ffdf,
      rimInt: 1.15,
      bounceColor: 0xff49c6,
      bounceInt: 0.85
    },
    seaType: 'prismSea',
    seaColors: [0x3d1766, 0x00e5d4],
    mountains: {
      enabled: true,
      inner: [0x4c1d7a, 0xff58c9],
      outer: [0x241354, 0x3ef2ff]
    },
    islandShape: 'floating',
    islandPalette: {
      tops: [0x3bf0c5, 0xe856ff, 0x66a3ff],
      topSun: 0xfff07c,
      cliffA: 0x7b33a8,
      cliffB: 0x451c78,
      cliffC: 0x220c47,
      hasPools: true,
      poolColor: 0xff62ec,
      poolEmissive: 0xb822d6,
      wfColorA: [1.0, 0.38, 0.92],
      wfColorB: [0.35, 1.0, 0.95]
    },
    floraType: 'mushrooms',
    floraColors: [0xff4fd8, 0x39ffe8, 0xffd23f, 0xa86bff, 0x5cff85],
    buddhaStyle: {
      islandIdx: 2,
      body: 0xd0b0ff,
      robe: 0x5ce8e2,
      hair: 0x3e1e6e,
      pedestal: 0x7b4ab5,
      halo: 0xff8af4,
      emissive: 0x7c2fa8,
      metalness: 0.34,
      roughness: 0.32
    },
    hasGiantFlowers: true,
    disableWindRings: true,
    archStyle: 'prism',
    archPlacements: [
      // Only two iconic counter-spinning prism ring portals in Prism Dreamscape
      [0, 14, 0, 0.35, 23, 16, false],
      [-4, 64, -98, 0.08, 25, 16, true]
    ],
    archColors: { main: 0x603299, trim: 0x36e6f5, rune: 0xff5ce1 },
    windRingColors: { a: [1.0, 0.35, 0.88], b: [0.35, 1.0, 0.92], wisp: 0xffb3f6 },
    cloudStyle: {
      enabled: true,
      count: 42,
      shadowCol: [0.42, 0.16, 0.62],
      midCol: [0.95, 0.42, 0.82],
      litCol: [0.65, 1.0, 0.98],
      rimCol: [1.0, 0.85, 0.35],
      opacity: 0.82,
      speedMult: 1.35
    },
    weatherType: 'prismSparks',
    weatherColor: [0.85, 1.0, 0.95],
    bubblePalettes: {
      // Bright sunlit gold, crisp lime-emerald & luminous tangerine stand out sharply against violet-magenta skies!
      pastel: [0xffe638, 0x5eff72, 0xff9438, 0xfff8b5, 0x38ffcf],
      medium: [0xffdf24, 0x4dff68, 0xff7b2e, 0xffffc2],
      crystal: [0xffe94d, 0x54ff9e, 0xffffff],
      bonus: [0xfff05c, 0x78ff8c, 0xffa64d, 0xffffff]
    },
    audio: {
      // Floating D-Lydian / bright pentatonic — sparkling glass celesta & stereo dream echoes
      musicStyle: 'prism',
      scaleFreqs: [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98, 1760.0, 1975.53],
      zenNotes: [293.66, 329.63, 369.99, 415.30, 440.0, 493.88, 587.33, 659.25, 739.99],
      padFreqs: [146.83, 220.0],
      windBaseFreq: 370,
      lightning: false
    }
  },

  {
    id: 'ashen-bastion',
    index: 2,
    numeral: 'III',
    name: 'Ashen Bastion',
    themeTag: 'Bleak',
    description: 'A brooding storm-swept expanse of fractured basalt monoliths, cracking lightning and rolling thunder, drifting ghosts, haunted crypts, and circling ravens.',
    accentHex: '#b8d4e8',
    accentGlow: 'rgba(170, 208, 232, 0.52)',
    seed: 901142,
    objective: {
      targetStyle: 'crystal',
      targetLabel: 'Storm Crystals',
      targetShort: 'Storm Crystals',
      targetIcon: '◈',
      targetRadius: 9.8,
      count: 10,
      minTier: 2,
      summary: 'Clear all 10 Storm Crystals'
    },
    evolution: {
      stage: 2,
      formName: 'Storm Sovereign',
      visualSummary: 'Silver plumes & flowing tail ribbons'
    },
    mechanics: {
      type: 'stormWinds',
      dragScale: 1.05,
      gravityScale: 1.0,
      label: 'Storm Gusts'
    },
    conundrums: [
      {
        title: 'Riddle of the Headwind',
        question: 'A strong wind pushes back against your wings. How do you meet it?',
        choices: [
          {
            label: 'Angle my wings and use it to climb.',
            insight: 'Tempered Flight',
            reflection: 'Resistance is the secret ally of every ascent.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Wait patiently for clear skies.',
            insight: 'Patience',
            reflection: 'Patience rests the wing; courage lifts it.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Fight hard against every gust.',
            insight: 'Grit',
            reflection: 'Yielding slightly turns struggle into grace.',
            ep: 0,
            deepest: false
          }
        ]
      },
      {
        title: 'Riddle of the Grey Sky',
        question: 'When thick clouds hide the sun, where did the sun go?',
        choices: [
          {
            label: 'Nowhere — it still shines calmly above the clouds.',
            insight: 'Unbroken Light',
            reflection: 'Storms pass; clear radiance never truly leaves.',
            ep: 2,
            deepest: true
          },
          {
            label: 'It is resting until tomorrow.',
            insight: 'Rhythm',
            reflection: 'Seasons turn, and light always returns.',
            ep: 1,
            deepest: false
          },
          {
            label: 'It is gone for good.',
            insight: 'Shadow',
            reflection: 'Climb above the mist and dawn still waits.',
            ep: 0,
            deepest: false
          }
        ]
      }
    ],
    skyType: 'bleak',
    sunDir: new THREE.Vector3(0.32, 0.42, -0.85).normalize(),
    fogColor: 0x4e5863,
    fogDensity: 0.00155,
    exposure: 0.98,
    lights: {
      hemiSky: 0x8fa1b2,
      hemiGround: 0x262b30,
      hemiInt: 0.76,
      sunColor: 0xd6e4ee,
      sunInt: 1.55,
      rimColor: 0x9ac1db,
      rimInt: 0.72,
      bounceColor: 0x3b444f,
      bounceInt: 0.35
    },
    seaType: 'stormSea',
    seaColors: [0x1c2128, 0x4a5562],
    mountains: {
      enabled: true,
      inner: [0x262c33, 0x4a545e],
      outer: [0x1b2026, 0x3a434d]
    },
    islandShape: 'jagged',
    islandPalette: {
      tops: [0x4d5459, 0x5c615f, 0x3e464b],
      topSun: 0x778287,
      cliffA: 0x393f46,
      cliffB: 0x262b31,
      cliffC: 0x161a1e,
      hasPools: false,
      poolColor: 0x6f8fa0,
      poolEmissive: 0x1c2c38,
      wfColorA: [0.55, 0.64, 0.7],
      wfColorB: [0.85, 0.9, 0.94]
    },
    floraType: 'deadTrees',
    floraColors: [0x25282c, 0x2f3338, 0x1d2024],
    hasSpookyScenery: true,
    buddhaStyle: {
      islandIdx: 4,
      body: 0x727d87,
      robe: 0x505a64,
      hair: 0x2d343b,
      pedestal: 0x454d54,
      halo: 0xb6dcf2,
      emissive: 0x355c78,
      metalness: 0.14,
      roughness: 0.78
    },
    archStyle: 'gothic',
    archColors: { main: 0x424850, trim: 0x292e34, rune: 0x9dd8f2 },
    windRingColors: { a: [0.72, 0.86, 0.96], b: [0.95, 0.96, 1.0], wisp: 0xcbe4f5 },
    cloudStyle: {
      enabled: true,
      count: 52,
      shadowCol: [0.16, 0.19, 0.23],
      midCol: [0.33, 0.37, 0.42],
      litCol: [0.62, 0.68, 0.73],
      rimCol: [0.82, 0.9, 0.98],
      opacity: 0.9,
      speedMult: 1.55
    },
    weatherType: 'ashRain',
    weatherColor: [0.82, 0.88, 0.93],
    bubblePalettes: {
      // Warm lantern-gold, glowing amber & bright electric cyan pierce the grey storm fog unmistakably!
      pastel: [0xffcf3d, 0xff8e3d, 0x42e8ff, 0xff6e96, 0xffe885],
      medium: [0xffbe24, 0x2ee4ff, 0xff7847, 0xffeb7a],
      crystal: [0xffd84a, 0x42f2ff, 0xff925c],
      bonus: [0xffe066, 0x62f0ff, 0xff9f5c, 0xfff0a3]
    },
    audio: {
      // Contemplative A-minor — solitary bowed cello & distant iron temple bell
      musicStyle: 'ashen',
      scaleFreqs: [440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98],
      zenNotes: [220.0, 246.94, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
      padFreqs: [110.0, 164.81],
      windBaseFreq: 250,
      lightning: true
    }
  },

  {
    id: 'saturnine-drift',
    index: 3,
    numeral: 'IV',
    name: 'Saturnine Drift',
    themeTag: 'Interplanetary',
    description: 'Deep orbital space beneath a colossal ringed gas giant — soar across drifting asteroids, streaking icy comets, crystal warp-gates, and swirling cosmic nebulae.',
    accentHex: '#7ef6ff',
    accentGlow: 'rgba(116, 240, 255, 0.62)',
    seed: 4209911,
    objective: {
      targetStyle: 'orbital',
      targetLabel: 'Orbital Moons',
      targetShort: 'Orbital Moons',
      targetIcon: '❂',
      targetRadius: 7.4,
      count: 12,
      minTier: 1,
      summary: 'Clear all 12 Orbital Moons'
    },
    evolution: {
      stage: 3,
      formName: 'Astral Voyager',
      visualSummary: 'Sapphire plumage & luminous plumes'
    },
    mechanics: {
      type: 'lowGravity',
      dragScale: 0.42,
      gravityScale: 0.35,
      label: 'Low-G Orbital Glide'
    },
    conundrums: [
      {
        title: 'Riddle of the Stars',
        question: 'Beneath a vast ringed world, why does one small bird still matter?',
        choices: [
          {
            label: 'Because small eyes can still marvel at the whole sky.',
            insight: 'Eye of the Cosmos',
            reflection: 'Through wonder, the quiet universe beholds itself.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Because every star begins as dust.',
            insight: 'Starlight',
            reflection: 'Even a single spark brightens endless night.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Only giants truly matter.',
            insight: 'Scale',
            reflection: 'No planet can feel the wind or choose its flight.',
            ep: 0,
            deepest: false
          }
        ]
      },
      {
        title: 'Riddle of the Orbit',
        question: 'In weightless space, nothing pulls you down. What gives your flight direction?',
        choices: [
          {
            label: 'A quiet purpose chosen from within.',
            insight: 'Inner Compass',
            reflection: 'Freedom shines brightest when guided by clarity.',
            ep: 2,
            deepest: true
          },
          {
            label: 'The pull of the nearest bright world.',
            insight: 'Gravity',
            reflection: 'Orbits steady us until we chart our own course.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Drifting wherever inertia carries me.',
            insight: 'Drift',
            reflection: 'Drifting is peaceful; choosing adds grace.',
            ep: 0,
            deepest: false
          }
        ]
      }
    ],
    skyType: 'interplanetary',
    sunDir: new THREE.Vector3(0.68, 0.36, -0.63).normalize(),
    fogColor: 0x0b1226,
    fogDensity: 0.00058,
    exposure: 1.16,
    lights: {
      hemiSky: 0x62a8ff,
      hemiGround: 0x4c285e,
      hemiInt: 0.65,
      sunColor: 0xfff7e6,
      sunInt: 2.75,
      rimColor: 0x4defff,
      rimInt: 1.05,
      bounceColor: 0xb05cff,
      bounceInt: 0.55
    },
    seaType: 'nebulaVoid',
    seaColors: [0x090d1f, 0x26487a],
    mountains: {
      enabled: false
    },
    celestial: {
      enabled: true,
      planetPos: [-460, 190, -680],
      planetRadius: 215,
      ringInner: 275,
      ringOuter: 445,
      moonPos: [480, 230, 390],
      moonRadius: 72
    },
    islandShape: 'asteroid',
    islandPalette: {
      tops: [0x6e597a, 0x566482, 0x875e56],
      topSun: 0x9e83a8,
      cliffA: 0x4f4763,
      cliffB: 0x353147,
      cliffC: 0x1f1c2e,
      hasPools: false
    },
    floraType: 'crystals',
    floraColors: [0x4cf4ff, 0x8a7dff, 0xff7ae0, 0x6effc9],
    hasComets: true,
    buddhaStyle: {
      islandIdx: 5,
      body: 0x8ad6f5,
      robe: 0x4b5ca8,
      hair: 0x1f2854,
      pedestal: 0x3d3a62,
      halo: 0x7ef6ff,
      emissive: 0x217a9c,
      metalness: 0.42,
      roughness: 0.24
    },
    archStyle: 'warpGate',
    archColors: { main: 0x374766, trim: 0x7ceeff, rune: 0x56f7ff },
    windRingColors: { a: [0.35, 0.95, 1.0], b: [0.78, 0.58, 1.0], wisp: 0x99f8ff },
    cloudStyle: {
      enabled: true,
      count: 26,
      shadowCol: [0.11, 0.14, 0.34],
      midCol: [0.28, 0.42, 0.72],
      litCol: [0.65, 0.88, 1.0],
      rimCol: [0.85, 0.55, 1.0],
      opacity: 0.44,
      speedMult: 0.55
    },
    weatherType: 'starDust',
    weatherColor: [0.8, 0.96, 1.0],
    bubblePalettes: {
      // Blazing solar-gold, vibrant neon coral & electric emerald gleam like stars against deep space!
      pastel: [0xffdf47, 0xff598e, 0x3dffb8, 0xffa042, 0xff78f2],
      medium: [0xffd633, 0xff4d88, 0x2effae, 0xffb347],
      crystal: [0xffe454, 0xff62a6, 0x52ffd0],
      bonus: [0xffee75, 0xff7da8, 0x6bffcc, 0xffc46b]
    },
    audio: {
      // Spacious cosmic F-major9 — ethereal FM pulsar arpeggios & floating nebula synth chords
      musicStyle: 'saturnine',
      scaleFreqs: [349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99, 880.0, 1046.5, 1174.66],
      zenNotes: [174.61, 196.0, 220.0, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0],
      padFreqs: [87.31, 130.81],
      windBaseFreq: 400,
      lightning: false
    }
  },

  {
    id: 'crimson-caldera',
    index: 4,
    numeral: 'V',
    name: 'Crimson Caldera',
    themeTag: 'Volcanic Dusk',
    description: 'Smoldering obsidian spires suspended above a glowing magma sea, laced with ember waterfalls, scorched bronze arches, and rising sparks.',
    accentHex: '#ff965a',
    accentGlow: 'rgba(255, 130, 68, 0.62)',
    seed: 661088,
    objective: {
      targetStyle: 'ember',
      targetLabel: 'Ember Cores',
      targetShort: 'Ember Cores',
      targetIcon: '✦',
      targetRadius: 8.8,
      count: 10,
      minTier: 2,
      summary: 'Clear all 10 Ember Cores'
    },
    evolution: {
      stage: 4,
      formName: 'Solar Phoenix',
      visualSummary: 'Molten gold plumes & flame streamers'
    },
    mechanics: {
      type: 'magmaThermals',
      dragScale: 0.98,
      gravityScale: 0.95,
      label: 'Magma Updrafts'
    },
    conundrums: [
      {
        title: 'Riddle of the Flame',
        question: 'Warm air rises from the caldera. What must you release to climb?',
        choices: [
          {
            label: 'Heaviness and fear — trust the updraft.',
            insight: 'Phoenix Mind',
            reflection: 'Letting go makes you weightless in the light.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Rushing instead of gliding.',
            insight: 'Ease',
            reflection: 'Ease lifts what hurried wings cannot.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Nothing — never change.',
            insight: 'Habit',
            reflection: 'Opening your feathers invites a brighter form.',
            ep: 0,
            deepest: false
          }
        ]
      },
      {
        title: 'Riddle of the Ember',
        question: 'Fire can burn stone or warm the sky. What decides its nature?',
        choices: [
          {
            label: 'How calmly and wisely we meet its heat.',
            insight: 'Tempered Flame',
            reflection: 'Steadiness turns fierce energy into gentle lift.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Keeping safely far away from it.',
            insight: 'Caution',
            reflection: 'Caution protects; understanding transforms.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Fire only destroys.',
            insight: 'Ash',
            reflection: 'Even ash makes room for fresh growth.',
            ep: 0,
            deepest: false
          }
        ]
      }
    ],
    skyType: 'volcanic',
    sunDir: new THREE.Vector3(-0.55, 0.24, -0.8).normalize(),
    fogColor: 0x6e3026,
    fogDensity: 0.00125,
    exposure: 1.08,
    lights: {
      hemiSky: 0xd67754,
      hemiGround: 0xff4c1a,
      hemiInt: 0.82,
      sunColor: 0xffb36b,
      sunInt: 2.15,
      rimColor: 0xff6230,
      rimInt: 0.92,
      bounceColor: 0xff4f14,
      bounceInt: 1.05
    },
    seaType: 'lavaSea',
    seaColors: [0x240b0a, 0xff5a1a],
    mountains: {
      enabled: true,
      inner: [0x2b1214, 0x993524],
      outer: [0x1b0b0e, 0x5c201e]
    },
    islandShape: 'jagged',
    islandPalette: {
      tops: [0x3d2828, 0x4f3028, 0x332022],
      topSun: 0x854632,
      cliffA: 0x362022,
      cliffB: 0x241417,
      cliffC: 0x170b0d,
      hasPools: true,
      poolColor: 0xff7724,
      poolEmissive: 0xff3b08,
      wfColorA: [1.0, 0.35, 0.08],
      wfColorB: [1.0, 0.85, 0.35]
    },
    floraType: 'spires',
    floraColors: [0x2e1a1c, 0x4a2420, 0xff621f, 0xff9a38],
    buddhaStyle: {
      islandIdx: 2,
      body: 0x8d573c,
      robe: 0x5c3024,
      hair: 0x281718,
      pedestal: 0x3b2220,
      halo: 0xff9e4a,
      emissive: 0xb84612,
      metalness: 0.48,
      roughness: 0.44
    },
    archStyle: 'obsidian',
    archColors: { main: 0x382524, trim: 0x8c4e32, rune: 0xff7b29 },
    windRingColors: { a: [1.0, 0.56, 0.22], b: [1.0, 0.88, 0.45], wisp: 0xffbd75 },
    cloudStyle: {
      enabled: true,
      count: 42,
      shadowCol: [0.22, 0.11, 0.14],
      midCol: [0.56, 0.25, 0.21],
      litCol: [0.98, 0.56, 0.32],
      rimCol: [1.0, 0.78, 0.35],
      opacity: 0.86,
      speedMult: 1.25
    },
    weatherType: 'embers',
    weatherColor: [1.0, 0.62, 0.24],
    bubblePalettes: {
      // Cool glacial cyan, crisp turquoise & bright diamond-blue cut clearly across the volcanic crimson sky!
      pastel: [0x2ef2ff, 0x2effc4, 0x70a8ff, 0xa892ff, 0x9efaff],
      medium: [0x14eeff, 0x26ffba, 0x5c9eff, 0xc29eff],
      crystal: [0x3ef7ff, 0x62ffd4, 0xd4f6ff],
      bonus: [0x66f7ff, 0x70ffd8, 0x9cc4ff, 0xffffff]
    },
    audio: {
      // Warm volcanic E-Phrygian / Japanese In-sen — meditative frame drum, bronze gong & ember lute
      musicStyle: 'caldera',
      scaleFreqs: [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77, 1174.66],
      zenNotes: [164.81, 174.61, 220.0, 246.94, 293.66, 329.63, 349.23, 440.0],
      padFreqs: [82.41, 123.47],
      windBaseFreq: 290,
      lightning: false
    }
  },

  {
    id: 'phantasm-wormhole',
    index: 5,
    numeral: 'VI',
    name: 'Phantasm Wormhole',
    themeTag: 'Cosmic Rift',
    description: 'Plunge forward through a phantasmagorical spacetime wormhole of swirling neon nebulae, surreal crystalline portals, and flying saucers casting sweeping beams.',
    accentHex: '#5efcff',
    accentGlow: 'rgba(94, 252, 255, 0.68)',
    seed: 8824619,
    isWormhole: true,
    objective: {
      targetStyle: 'vortex',
      targetLabel: 'Vortex Orbs',
      targetShort: 'Vortex Orbs',
      targetIcon: '✺',
      targetRadius: 6.4,
      count: 10,
      minTier: 2,
      summary: 'Collect 10 Vortex Orbs · Avoid Saucer Beams'
    },
    evolution: {
      stage: 5,
      formName: 'Rift Weaver',
      visualSummary: 'Neon cosmic plumes & violet streamers'
    },
    mechanics: {
      type: 'wormhole',
      dragScale: 0.85,
      gravityScale: 0.45,
      label: 'Forward Wormhole Tunnel'
    },
    conundrums: [
      {
        title: 'Riddle of the Wormhole',
        question: 'In a tunnel that only flows forward, an orb slips past your wings. What should you do?',
        choices: [
          {
            label: 'Let it go and meet the next light ahead with clear eyes.',
            insight: 'Forward Presence',
            reflection: 'What is behind has already passed; clarity always lives in the next moment.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Keep flying faster until another orb appears.',
            insight: 'Momentum',
            reflection: 'Moving on helps; calm steadiness lets you catch what arrives.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Struggle to turn backward against the current.',
            insight: 'Regret',
            reflection: 'Fighting yesterday only blinds you to the bright sky ahead.',
            ep: 0,
            deepest: false
          }
        ]
      },
      {
        title: 'Riddle of the Beam',
        question: 'Bright saucer beams cut across your path in the vortex. Where is safety found?',
        choices: [
          {
            label: 'In the calm open space between the beams.',
            insight: 'The Open Way',
            reflection: 'Look where you wish to glide, not at what you fear to strike.',
            ep: 2,
            deepest: true
          },
          {
            label: 'In watching every saucer carefully from afar.',
            insight: 'Vigilance',
            reflection: 'Awareness warns you; serenity steers you cleanly through.',
            ep: 1,
            deepest: false
          },
          {
            label: 'In flying straight into the beam to test its strength.',
            insight: 'Recklessness',
            reflection: 'Graceful wings step aside where force only bruises.',
            ep: 0,
            deepest: false
          }
        ]
      }
    ],
    skyType: 'interplanetary',
    sunDir: new THREE.Vector3(0.25, 0.55, -0.8).normalize(),
    fogColor: 0x15082e,
    fogDensity: 0.00145,
    exposure: 1.18,
    lights: {
      hemiSky: 0x8af4ff,
      hemiGround: 0xff4fd8,
      hemiInt: 1.12,
      sunColor: 0xfff4d6,
      sunInt: 2.2,
      rimColor: 0x5effea,
      rimInt: 1.25,
      bounceColor: 0xc254ff,
      bounceInt: 0.92
    },
    seaType: 'nebulaVoid',
    seaColors: [0x110526, 0x3b1b78],
    mountains: { enabled: false },
    islandShape: 'asteroid',
    islandPalette: {
      tops: [0x42247a],
      topSun: 0x9966ff,
      cliffA: 0x2b1454,
      cliffB: 0x1a0c38,
      cliffC: 0x0e0620,
      hasPools: false
    },
    floraType: 'crystals',
    floraColors: [0x5efcff, 0xff5ce1, 0xffe84d, 0x6effb5],
    buddhaStyle: {
      islandIdx: 0,
      body: 0xd8f8ff,
      robe: 0x8a52e8,
      hair: 0x261452,
      pedestal: 0x452a8a,
      halo: 0x62fcff,
      emissive: 0x4892d6,
      metalness: 0.42,
      roughness: 0.24
    },
    archStyle: 'warpGate',
    archColors: { main: 0x3b1f78, trim: 0x5efcff, rune: 0xff62e8 },
    windRingColors: { a: [0.35, 0.98, 1.0], b: [1.0, 0.38, 0.92], wisp: 0xc4fbff },
    cloudStyle: { enabled: false, count: 0, shadowCol: [0, 0, 0], midCol: [0, 0, 0], litCol: [0, 0, 0], rimCol: [0, 0, 0], opacity: 0, speedMult: 1 },
    weatherType: 'starDust',
    weatherColor: [0.75, 0.98, 1.0],
    bubblePalettes: {
      // Blazing sunlit gold & warm amber Vortex Orbs stand out sharply from both the neon-violet wormhole & green/crimson UFO beams!
      pastel: [0xffe84d, 0xffbe2e, 0xfff6b8],
      medium: [0xffe438, 0xffb224, 0xfff4a8],
      crystal: [0xffe84d, 0xffc436, 0xfff9cc],
      bonus: [0xffee66, 0xffcc4d, 0xffffff]
    },
    audio: {
      // Hypnotic cosmic Bb-Lydian wormhole synth pulses & crystal singing bowls
      musicStyle: 'wormhole',
      scaleFreqs: [466.16, 523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 932.33, 1046.5, 1174.66],
      zenNotes: [233.08, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 466.16, 523.25],
      padFreqs: [116.54, 174.61],
      windBaseFreq: 430,
      lightning: false
    }
  },

  {
    id: 'abyssal-deep',
    index: 6,
    numeral: 'VII',
    name: 'Abyssal Deep',
    themeTag: 'Undersea',
    description: 'Glide beneath sunlit ocean waves beside migrating whales, bioluminescent deep-sea fish, singing mermaids, swirling whirlpools, and a glowing sea cave.',
    accentHex: '#5ef5e8',
    accentGlow: 'rgba(94, 245, 232, 0.64)',
    seed: 7134289,
    isUndersea: true,
    hasWhales: true,
    hasDeepSeaFish: true,
    hasMermaids: true,
    hasSeaCave: true,
    hasWhirlpools: true,
    disableWindRings: true,
    objective: {
      targetStyle: 'seaPearl',
      targetLabel: 'Abyssal Pearls',
      targetShort: 'Abyssal Pearls',
      targetIcon: '◉',
      targetRadius: 6.8,
      count: 12,
      minTier: 2,
      summary: 'Clear all 12 Abyssal Pearls (check the Sea Cave!)'
    },
    evolution: {
      stage: 6,
      formName: 'Tide Weaver',
      visualSummary: 'Bioluminescent pelagic plumes & pearl ribbons'
    },
    mechanics: {
      type: 'underseaCurrents',
      dragScale: 0.92,
      gravityScale: 0.36,
      label: 'Oceanic Buoyancy & Whirlpools'
    },
    conundrums: [
      {
        title: 'Riddle of the Sea Cave',
        question: 'Even in the darkest sea cave, glowing pearls wait quietly to be found. What does the deep teach you?',
        choices: [
          {
            label: 'Light shines brightest when we enter the unknown without fear.',
            insight: 'Luminous Depth',
            reflection: 'What hides in deep shadow often holds the clearest stillness.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Treasures always hide farthest from the sunlit surface.',
            insight: 'Deep Seeker',
            reflection: 'Venturing below the surface brings rare wonder.',
            ep: 1,
            deepest: false
          },
          {
            label: 'It is safer to stay on the surface and never look inside.',
            insight: 'Surface',
            reflection: 'The calmest pearls rest below the waves.',
            ep: 0,
            deepest: false
          }
        ]
      },
      {
        title: 'Riddle of the Whirlpool',
        question: 'When a spinning whirlpool tugs at your wings, how does a wise swimmer find freedom?',
        choices: [
          {
            label: 'Ride the curve of its current until it launches you gently outward.',
            insight: 'Yielding Current',
            reflection: 'Moving with the water turns fierce force into effortless grace.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Notice the spinning water early and steer calmly around its edge.',
            insight: 'Clear Waters',
            reflection: 'Mindful eyes read every current before it pulls.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Fight straight against the center until exhausted.',
            insight: 'Struggle',
            reflection: 'Water yields to softness, never to rigid force.',
            ep: 0,
            deepest: false
          }
        ]
      }
    ],
    skyType: 'undersea',
    sunDir: new THREE.Vector3(0.28, 0.88, -0.38).normalize(),
    fogColor: 0x093c54,
    fogDensity: 0.00148,
    exposure: 1.12,
    lights: {
      hemiSky: 0x7ef2f5,
      hemiGround: 0x0a2442,
      hemiInt: 1.15,
      sunColor: 0xc2fff8,
      sunInt: 2.15,
      rimColor: 0x44f0ff,
      rimInt: 1.08,
      bounceColor: 0x168099,
      bounceInt: 0.72
    },
    seaType: 'underseaFloor',
    seaColors: [0x062038, 0x1c7b8c],
    mountains: {
      enabled: true,
      inner: [0x0b3a54, 0x1e6b7c],
      outer: [0x062138, 0x11495e]
    },
    celestial: { enabled: false },
    islandShape: 'floating',
    islandPalette: {
      tops: [0x1c7d7a, 0x268576, 0x236a85],
      topSun: 0x62d9c6,
      cliffA: 0x1b5263,
      cliffB: 0x10354a,
      cliffC: 0x071d30,
      hasPools: false
    },
    floraType: 'coral',
    floraColors: [0xff6b9d, 0xff9a52, 0x42f5d8, 0xc27aff, 0xffe46b],
    buddhaStyle: {
      islandIdx: 2,
      body: 0x79b8a8,
      robe: 0x2b6e6c,
      hair: 0x12383b,
      pedestal: 0x23525e,
      halo: 0x6efce8,
      emissive: 0x229994,
      metalness: 0.42,
      roughness: 0.36
    },
    archStyle: 'ruin',
    archColors: { main: 0x245b69, trim: 0x52b8a8, rune: 0x5effe8 },
    windRingColors: { a: [0.38, 0.96, 0.92], b: [1.0, 0.88, 0.56], wisp: 0xbefcf8 },
    cloudStyle: { enabled: false, count: 0, shadowCol: [0, 0, 0], midCol: [0, 0, 0], litCol: [0, 0, 0], rimCol: [0, 0, 0], opacity: 0, speedMult: 1 },
    weatherType: 'underseaBubbles',
    weatherColor: [0.78, 0.98, 1.0],
    bubblePalettes: {
      // Glowing warm coral-gold, radiant pearl-amber & sunlit rose stand out vividly in the deep ocean teal!
      pastel: [0xffe066, 0xff8c66, 0xfff5c4, 0xff7ad4],
      medium: [0xffd84d, 0xff8052, 0xfff2a8, 0xff6ec7],
      crystal: [0xffe46b, 0xff9d5c, 0xfff7cc],
      bonus: [0xffea80, 0xffa870, 0xffffff, 0xff94dc]
    },
    audio: {
      // Serene D-major/Lydian aquatic sanctuary — liquid glass-harp, bubbling marimba & distant whale song
      musicStyle: 'undersea',
      scaleFreqs: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 1174.66],
      zenNotes: [146.83, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 587.33],
      padFreqs: [73.42, 110.0],
      windBaseFreq: 195,
      lightning: false
    }
  },

  {
    id: 'astral-infinite',
    index: 7,
    numeral: 'VIII',
    name: 'Astral Infinite',
    themeTag: 'Celestial Finale',
    description: 'Beyond time and gravity — soaring angels, sweeping rainbows, giant confections, alabaster sanctuaries, twin golden suns, and an endless sovereign sky.',
    accentHex: '#fff3c4',
    accentGlow: 'rgba(255, 240, 185, 0.72)',
    seed: 9998887,
    objective: {
      targetStyle: 'starlight',
      targetLabel: 'Starlight Spheres',
      targetShort: 'Starlight Spheres',
      targetIcon: '✧',
      targetRadius: 10.2,
      count: 12,
      minTier: 2,
      summary: 'Clear all 12 Starlight Spheres'
    },
    evolution: {
      stage: 7,
      formName: 'Celestial Seraph',
      visualSummary: 'Radiant celestial plumage & spirit-wings'
    },
    mechanics: {
      type: 'resonance',
      dragScale: 0.72,
      gravityScale: 0.65,
      label: 'Harmonic Resonance'
    },
    conundrums: [
      {
        title: 'The Final Riddle',
        question: 'At the summit of eight realms, what is true wisdom?',
        choices: [
          {
            label: 'Staying humble, curious, and at home in every sky.',
            insight: 'Open Sky',
            reflection: 'Wing, wind, and sky move as one quiet breath.',
            ep: 2,
            deepest: true
          },
          {
            label: 'Returning to the first valley to remember where I began.',
            insight: 'Gentle Return',
            reflection: 'Remembering your beginning is good; staying open is deeper still.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Knowing there is nothing left to learn.',
            insight: 'Beginner’s Mind',
            reflection: 'The sky is always wider than our wings.',
            ep: 0,
            deepest: false
          }
        ]
      },
      {
        title: 'Riddle of Silence',
        question: 'Between every chime and every wingbeat lies silence. What lives there?',
        choices: [
          {
            label: 'The peace that lets every note be heard.',
            insight: 'Clear Silence',
            reflection: 'Without stillness, music would have nowhere to shine.',
            ep: 2,
            deepest: true
          },
          {
            label: 'A brief pause before the next sound.',
            insight: 'Breath',
            reflection: 'Every breath rests before lifting the wing again.',
            ep: 1,
            deepest: false
          },
          {
            label: 'Nothing at all.',
            insight: 'Emptiness',
            reflection: 'Open space is what lets a bird fly free.',
            ep: 0,
            deepest: false
          }
        ]
      }
    ],
    skyType: 'astral',
    sunDir: new THREE.Vector3(0.45, 0.44, -0.77).normalize(),
    fogColor: 0xd9d2f2,
    fogDensity: 0.00072,
    exposure: 1.12,
    lights: {
      hemiSky: 0xfff8e8,
      hemiGround: 0x99b8ff,
      hemiInt: 1.05,
      sunColor: 0xfff9e2,
      sunInt: 2.35,
      rimColor: 0xa6f4ff,
      rimInt: 0.95,
      bounceColor: 0xffd782,
      bounceInt: 0.65
    },
    seaType: 'mirrorSea',
    seaColors: [0x7e8fd6, 0xfff0d4],
    mountains: {
      enabled: true,
      inner: [0x999fd6, 0xfff0d9],
      outer: [0x6e78ba, 0xd8f0ff]
    },
    celestial: {
      enabled: true,
      planetPos: [440, 240, -680],
      planetRadius: 155,
      ringInner: 205,
      ringOuter: 330,
      moonPos: [-450, 210, -520],
      moonRadius: 56
    },
    islandShape: 'floating',
    islandPalette: {
      tops: [0xeae6f5, 0xd8f2ee, 0xf7ecd2],
      topSun: 0xffffff,
      cliffA: 0xd4c9b8,
      cliffB: 0xa3a2bf,
      cliffC: 0x6e7399,
      hasPools: true,
      poolColor: 0x9cf7ff,
      poolEmissive: 0x65d2ff,
      wfColorA: [0.85, 0.97, 1.0],
      wfColorB: [1.0, 0.96, 0.8]
    },
    floraType: 'celestial',
    floraColors: [0xffe08a, 0x8ef7f0, 0xd4c2ff, 0xfff5d4],
    hasAngels: true,
    hasRainbows: true,
    hasGiantCandy: true,
    disableWindRings: true,
    buddhaStyle: {
      islandIdx: 4,
      body: 0xfff7e6,
      robe: 0xf4dca0,
      hair: 0xd9b86c,
      pedestal: 0xf5efe6,
      halo: 0xffe594,
      emissive: 0xc29836,
      metalness: 0.36,
      roughness: 0.26
    },
    archStyle: 'marble',
    archColors: { main: 0xf5f0e8, trim: 0xebca78, rune: 0x8cf6ff },
    windRingColors: { a: [1.0, 0.95, 0.72], b: [0.68, 0.98, 1.0], wisp: 0xffffff },
    cloudStyle: {
      enabled: true,
      count: 38,
      shadowCol: [0.76, 0.78, 0.92],
      midCol: [0.95, 0.94, 0.99],
      litCol: [1.0, 0.99, 0.95],
      rimCol: [1.0, 0.92, 0.68],
      opacity: 0.78,
      speedMult: 0.9
    },
    weatherType: 'astralMotes',
    weatherColor: [1.0, 0.98, 0.86],
    bubblePalettes: {
      // Rich jewel sapphire, deep magenta-ruby, vibrant emerald & warm amber contrast brightly against the pale celestial sky!
      pastel: [0x2b6eff, 0xe8389c, 0x10c994, 0xf29f18, 0x8a47ff],
      medium: [0x1f5cff, 0xf02b8a, 0x0bc289, 0xff9414],
      crystal: [0x2e7bff, 0xff3da0, 0xffb824],
      bonus: [0x4d8cff, 0xff5cb2, 0x26e0a8, 0xffbe3b]
    },
    audio: {
      // Radiant G-major9 celestial finale — angelic choir swells, golden harp cascades & starlight bells
      musicStyle: 'astral',
      scaleFreqs: [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51],
      zenNotes: [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33],
      padFreqs: [196.0, 293.66],
      windBaseFreq: 350,
      lightning: false
    }
  }
];
  };
})(window.GaleGame = window.GaleGame || {});
