(function (G) {
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function damp(current, target, lambda, dt) {
    return lerp(current, target, 1 - Math.exp(-lambda * dt));
  }

  function angleDelta(from, to) {
    let d = (to - from + Math.PI) % (Math.PI * 2);
    if (d < 0) d += Math.PI * 2;
    return d - Math.PI;
  }

  function createTiers(THREE) {
    return [
      {
        index: 0,
        name: 'Fledgling',
        nextName: 'Soarer',
        minGrowth: 0,
        maxGrowth: 110,
        minScale: 1.0,
        maxScale: 1.38,
        cruiseSpeed: 32,
        boostBonus: 26,
        maxSpeed: 72,
        turnSpeed: 2.25,
        pitchSpeed: 1.68,
        maxPopTier: 0,
        gustRadius: 0,
        glowIntensity: 0.35,
        glowColor: new THREE.Color(0xffe19c),
        trailColor: new THREE.Color(0xfff1d2),
        subtitle: 'Agile Sky Glider'
      },
      {
        index: 1,
        name: 'Soarer',
        nextName: 'Gale Wing',
        minGrowth: 110,
        maxGrowth: 360,
        minScale: 1.38,
        maxScale: 2.02,
        cruiseSpeed: 41,
        boostBonus: 34,
        maxSpeed: 92,
        turnSpeed: 2.1,
        pitchSpeed: 1.58,
        maxPopTier: 1,
        gustRadius: 17,
        glowIntensity: 0.95,
        glowColor: new THREE.Color(0xffd272),
        trailColor: new THREE.Color(0xffe4a0),
        subtitle: 'Wind Gusts & Medium Spheres Unlocked'
      },
      {
        index: 2,
        name: 'Gale Wing',
        nextName: 'Sky Titan',
        minGrowth: 360,
        maxGrowth: 880,
        minScale: 2.02,
        maxScale: 2.86,
        cruiseSpeed: 51,
        boostBonus: 42,
        maxSpeed: 116,
        turnSpeed: 1.96,
        pitchSpeed: 1.48,
        maxPopTier: 2,
        gustRadius: 25,
        glowIntensity: 1.65,
        glowColor: new THREE.Color(0xffe9a6),
        trailColor: new THREE.Color(0xc2f6f0),
        subtitle: 'Shatter Armoured Crystal Spheres'
      },
      {
        index: 3,
        name: 'Sky Titan',
        nextName: 'Ascendant',
        minGrowth: 880,
        maxGrowth: 2000,
        minScale: 2.86,
        maxScale: 3.95,
        cruiseSpeed: 62,
        boostBonus: 52,
        maxSpeed: 144,
        turnSpeed: 1.84,
        pitchSpeed: 1.4,
        maxPopTier: 2,
        gustRadius: 36,
        glowIntensity: 2.55,
        glowColor: new THREE.Color(0xfff8de),
        trailColor: new THREE.Color(0xfff5cf),
        subtitle: 'Sovereign Wingspan & Peak Radiance'
      }
    ];
  }

  const WISDOM_RANKS = [
    { minEP: 0,  name: 'Seeker' },
    { minEP: 2,  name: 'Listener' },
    { minEP: 4,  name: 'Contemplative' },
    { minEP: 6,  name: 'Illuminant' },
    { minEP: 8,  name: 'Sage' },
    { minEP: 10, name: 'Luminary' },
    { minEP: 12, name: 'Radiant' },
    { minEP: 14, name: 'Transcendent' },
    { minEP: 16, name: 'Awakened' }
  ];

  function getWisdomRank(ep) {
    let rank = WISDOM_RANKS[0];
    for (let i = WISDOM_RANKS.length - 1; i >= 0; i--) {
      if (ep >= WISDOM_RANKS[i].minEP) {
        rank = WISDOM_RANKS[i];
        break;
      }
    }
    return rank.name;
  }

  G.mulberry32 = mulberry32;
  G.clamp = clamp;
  G.lerp = lerp;
  G.smoothstep = smoothstep;
  G.damp = damp;
  G.angleDelta = angleDelta;
  G.createTiers = createTiers;
  G.WISDOM_RANKS = WISDOM_RANKS;
  G.getWisdomRank = getWisdomRank;
})(window.GaleGame = window.GaleGame || {});
