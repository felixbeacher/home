(function (G) {
  /**
   * TRISTAN — LEVEL SKY SHOPS, BIRD SKINS & EQUIPPABLE CLOTHING CATALOG
   * Every realm hosts a Sky-Tailor Shop featuring new Bird Skins (species) and Clothes (Hats, Outfits, Eyewear).
   * Coins spent are exact 1:1 with coins earned!
   */

  const SHOP_THEMES = [
    { levelIndex: 0, shopName: 'Kaleidoscope Glass Outfitter', keeper: 'Pippin the Sky-Tailor', greeting: 'Welcome to Kaleidoscope Wonderland, Tristan! Fresh aviator gear and shining feathers for your first flight!' },
    { levelIndex: 1, shopName: 'Prism Plume Boutique', keeper: 'Pippin the Sky-Tailor', greeting: 'Rainbow dyes and exotic feathers straight from the Prism blooms!' },
    { levelIndex: 2, shopName: 'Bastion Storm-Tailor', keeper: 'Pippin the Sky-Tailor', greeting: 'Sturdy midnight cloaks, pirate tricornes, and sleek storm plumage!' },
    { levelIndex: 3, shopName: 'Orbital Star-Hangar', keeper: 'Pippin the Sky-Tailor', greeting: 'Cosmic visors, starlight flight jackets, and nebula feathers for high-G racers!' },
    { levelIndex: 4, shopName: 'Caldera Forge & Finery', keeper: 'Pippin the Sky-Tailor', greeting: 'Hammered flame armor, plumed helms, and Phoenix feathers forged in ember!' },
    { levelIndex: 5, shopName: 'Abyssal Maritime Goods', keeper: 'Pippin the Sky-Tailor', greeting: 'Admiral coats, captain hats, and gleaming ocean-albatross wings!' },
    { levelIndex: 6, shopName: 'Astral Sovereign Atelier', keeper: 'Pippin the Sky-Tailor', greeting: 'Royal regalia, the Celestial Mantle, and sovereign swan-eagle plumage!' }
  ];

  /**
   * 11 Distinct Equippable Bird Species / Skins
   * Each defines authentic anatomical colors across torso, hood, chest, wings, coverts, primaries, tail, beak, eyes & crest!
   */
  const BIRD_SKINS = [
    {
      id: 'bald-eagle',
      name: 'Bald Eagle',
      species: 'Haliaeetus leucocephalus',
      unlockLevel: 0,
      price: 0,
      swatch: ['#ffffff', '#2d1c12', '#f7bd24'],
      desc: 'Tristan’s iconic snow-white head & tail, dark espresso wings, and gleaming golden beak.',
      palette: {
        back: 0x281911, shoulder: 0x3f291b, chest: 0x24150e, hood: 0xfefcf8, rump: 0xfefcf8,
        wingTop: 0x281910, wingEdge: 0x4a301f, wingUnder: 0x322015,
        headTint: 0xffffff, covertTint: 0xf6eee4, primaryTint: 0xf4ece2, tailTint: 0xffffff,
        beak: 0xf7bd24, cere: 0xf4b620, eye: 0xf8ce28, sheen: 0xc8a47c,
        trail: 0xfff1d2, crestStyle: 'none', metallic: 0.05, emissive: 0x000000, emissiveInt: 0
      }
    },
    {
      id: 'golden-eagle',
      name: 'Golden Eagle',
      species: 'Aquila chrysaetos',
      unlockLevel: 0,
      price: 25,
      swatch: ['#d69e42', '#3d2412', '#e8a82e'],
      desc: 'Regal highland hunter with burnished golden-amber nape hackles and rich chestnut wings.',
      palette: {
        back: 0x352010, shoulder: 0x6b4520, chest: 0x2b190d, hood: 0xc9923a, rump: 0x5c3c1e,
        wingTop: 0x382212, wingEdge: 0x855a2b, wingUnder: 0x4a2f1a,
        headTint: 0xe6b55a, covertTint: 0xe0b984, primaryTint: 0xb89474, tailTint: 0x8f7458,
        beak: 0xdba02e, cere: 0xf2bf38, eye: 0xffb624, sheen: 0xffcb70,
        trail: 0xffd782, crestStyle: 'nape', metallic: 0.14, emissive: 0x241300, emissiveInt: 0.08
      }
    },
    {
      id: 'peregrine-falcon',
      name: 'Peregrine Falcon',
      species: 'Falco peregrinus',
      unlockLevel: 0,
      price: 40,
      swatch: ['#3f5973', '#eef2f5', '#202b38'],
      desc: 'Sleek blue-slate racer plumage with crisp ivory chest and razor-sharp dark hood.',
      palette: {
        back: 0x364d66, shoulder: 0x4b6987, chest: 0xedece6, hood: 0x243345, rump: 0x5a7896,
        wingTop: 0x2f445c, wingEdge: 0x6285a8, wingUnder: 0xd6dce0,
        headTint: 0x3a4d63, covertTint: 0x8aa9c7, primaryTint: 0x58718c, tailTint: 0x7b95b0,
        beak: 0x556475, cere: 0xf2c83d, eye: 0x1e2229, sheen: 0xaad4ff,
        trail: 0x9ee8ff, crestStyle: 'sleek', metallic: 0.12, emissive: 0x051220, emissiveInt: 0.06
      }
    },
    {
      id: 'scarlet-macaw',
      name: 'Scarlet Macaw',
      species: 'Ara macao',
      unlockLevel: 1,
      price: 55,
      swatch: ['#e63946', '#ffbe0b', '#1d70c4'],
      desc: 'Vibrant tropical plumage: blazing crimson body, sunlit gold wing coverts, and sapphire primaries!',
      palette: {
        back: 0xd92626, shoulder: 0xf5b81d, chest: 0xe03131, hood: 0xeb2f2f, rump: 0x1e96d6,
        wingTop: 0xe0a214, wingEdge: 0xffe047, wingUnder: 0xd9362b,
        headTint: 0xf03838, covertTint: 0xffd438, primaryTint: 0x2e82e8, tailTint: 0xe63535,
        beak: 0xf5ecd6, cere: 0xfff8eb, eye: 0xffe66d, sheen: 0xffb380,
        trail: 0xff8ef0, crestStyle: 'plume', metallic: 0.06, emissive: 0x260808, emissiveInt: 0.08
      }
    },
    {
      id: 'snowy-owl',
      name: 'Arctic Snowy Owl',
      species: 'Bubo scandiacus',
      unlockLevel: 1,
      price: 65,
      swatch: ['#f5f8ff', '#cfdbe8', '#ffd23f'],
      desc: 'Silent winter ghost with gleaming snow-white plumage, frost-silver wingtips, and amber eyes.',
      palette: {
        back: 0xe8eef5, shoulder: 0xf4f8fc, chest: 0xffffff, hood: 0xffffff, rump: 0xf0f5fa,
        wingTop: 0xdfe8f2, wingEdge: 0xffffff, wingUnder: 0xf7fbff,
        headTint: 0xffffff, covertTint: 0xffffff, primaryTint: 0xdce6f2, tailTint: 0xffffff,
        beak: 0x303640, cere: 0x424a57, eye: 0xffcf2e, sheen: 0xe3f4ff,
        trail: 0xdff6ff, crestStyle: 'owl', metallic: 0.04, emissive: 0x0b1624, emissiveInt: 0.08
      }
    },
    {
      id: 'storm-raven',
      name: 'Storm Raven',
      species: 'Corvus tempestis',
      unlockLevel: 2,
      price: 75,
      swatch: ['#1e2230', '#4f5c8a', '#9eb8d9'],
      desc: 'Glossy obsidian feathers with iridescent violet-blue storm sheen and silver-steel beak.',
      palette: {
        back: 0x12141c, shoulder: 0x20263b, chest: 0x10131a, hood: 0x171b29, rump: 0x181d2b,
        wingTop: 0x131724, wingEdge: 0x3b4870, wingUnder: 0x1a1e2b,
        headTint: 0x262c40, covertTint: 0x4d5a82, primaryTint: 0x353f5e, tailTint: 0x2b3247,
        beak: 0x4b5466, cere: 0x323947, eye: 0x8cc8ff, sheen: 0x7b98ff,
        trail: 0xa2bfff, crestStyle: 'sleek', metallic: 0.34, emissive: 0x0c1429, emissiveInt: 0.16
      }
    },
    {
      id: 'blue-jay',
      name: 'Skycrest Blue Jay',
      species: 'Cyanocitta cristata',
      unlockLevel: 2,
      price: 80,
      swatch: ['#2474d6', '#ffffff', '#1b2638'],
      desc: 'Dashing sapphire-blue crest and wings paired with crisp pearl-white breast feathers.',
      palette: {
        back: 0x1f64bf, shoulder: 0x3588eb, chest: 0xf4f7fc, hood: 0x2675d9, rump: 0x3d8ff0,
        wingTop: 0x1d5eb5, wingEdge: 0x75baff, wingUnder: 0xe6effa,
        headTint: 0x3b90f5, covertTint: 0x61b2ff, primaryTint: 0x2f7ce0, tailTint: 0x5aaaff,
        beak: 0x2b3340, cere: 0x232a36, eye: 0x1c212b, sheen: 0x99d6ff,
        trail: 0x78c8ff, crestStyle: 'jay', metallic: 0.10, emissive: 0x081b38, emissiveInt: 0.10
      }
    },
    {
      id: 'cosmic-starbird',
      name: 'Cosmic Starbird',
      species: 'Aquila nebula',
      unlockLevel: 3,
      price: 100,
      swatch: ['#232d7a', '#6ef5ff', '#d08aff'],
      desc: 'Deep midnight-nebula eagle dusted with glowing cyan starlight along its wingtips and tail.',
      palette: {
        back: 0x161d52, shoulder: 0x2d3a96, chest: 0x121842, hood: 0x3852b8, rump: 0x2b45a8,
        wingTop: 0x192363, wingEdge: 0x62ecff, wingUnder: 0x212c70,
        headTint: 0x6c8cff, covertTint: 0x8ef5ff, primaryTint: 0x597dff, tailTint: 0xa6f7ff,
        beak: 0x9ef8ff, cere: 0x72d4ff, eye: 0xffffff, sheen: 0x80f8ff,
        trail: 0x7ef7ff, crestStyle: 'plume', metallic: 0.28, emissive: 0x142c6e, emissiveInt: 0.34
      }
    },
    {
      id: 'solar-phoenix',
      name: 'Solar Phoenix',
      species: 'Ignis aquila',
      unlockLevel: 4,
      price: 120,
      swatch: ['#ff571a', '#ffd23f', '#8c1608'],
      desc: 'Blazing molten-gold and crimson-ember plumage with glowing incandescent crown plumes!',
      palette: {
        back: 0xa82008, shoulder: 0xe84d12, chest: 0xc42d0a, hood: 0xffa624, rump: 0xff8c1a,
        wingTop: 0xb82408, wingEdge: 0xffc838, wingUnder: 0xd9420e,
        headTint: 0xffc440, covertTint: 0xff9830, primaryTint: 0xff5a1a, tailTint: 0xffd54f,
        beak: 0xffe066, cere: 0xffb326, eye: 0xfff8b0, sheen: 0xffd266,
        trail: 0xff9e42, crestStyle: 'phoenix', metallic: 0.24, emissive: 0x661a04, emissiveInt: 0.42
      }
    },
    {
      id: 'royal-albatross',
      name: 'Royal Albatross',
      species: 'Diomedea regia',
      unlockLevel: 5,
      price: 135,
      swatch: ['#f5fcff', '#2c5a70', '#ffbfa8'],
      desc: 'Graceful ocean voyager with gleaming sea-foam alabaster body and slate-teal flight tips.',
      palette: {
        back: 0xf0f8fc, shoulder: 0xd6ebf5, chest: 0xffffff, hood: 0xffffff, rump: 0xf4fbff,
        wingTop: 0x2f5366, wingEdge: 0xa8dce8, wingUnder: 0xf5fbff,
        headTint: 0xffffff, covertTint: 0x9ac7d9, primaryTint: 0x3b6378, tailTint: 0xf5fcff,
        beak: 0xffbfa8, cere: 0xf5a48e, eye: 0x1a3847, sheen: 0xaef8ff,
        trail: 0x8efcf0, crestStyle: 'sleek', metallic: 0.08, emissive: 0x062430, emissiveInt: 0.14
      }
    },
    {
      id: 'celestial-swan',
      name: 'Celestial Sovereign',
      species: 'Aquila caelestis',
      unlockLevel: 6,
      price: 160,
      swatch: ['#fffdf5', '#ffe182', '#b8f5ff'],
      desc: 'Luminous ivory-pearl wings edged with burnished gold filigree and heavenly starlight.',
      palette: {
        back: 0xf7f2e4, shoulder: 0xfff5d6, chest: 0xffffff, hood: 0xffffff, rump: 0xfffaf0,
        wingTop: 0xf5ebd2, wingEdge: 0xffe084, wingUnder: 0xfffcf2,
        headTint: 0xffffff, covertTint: 0xffefc2, primaryTint: 0xfff8e6, tailTint: 0xffffff,
        beak: 0xffd859, cere: 0xffcc40, eye: 0xa8f4ff, sheen: 0xffe89e,
        trail: 0xfff4c2, crestStyle: 'phoenix', metallic: 0.30, emissive: 0x4d3a14, emissiveInt: 0.32
      }
    }
  ];

  /**
   * Equippable 3D Headgear (Hats, Helmets, Crowns)
   */
  const CLOTHING_HATS = [
    { id: 'none', name: 'No Hat', unlockLevel: 0, price: 0, swatch: ['#3b4252', '#525c70'], desc: 'Natural unencumbered crown feathers.' },
    { id: 'aviator-cap', name: 'Aviator Leather Cap', unlockLevel: 0, price: 20, swatch: ['#6e4124', '#c99352'], desc: 'Stitched saddle-leather flyer’s cap with cozy side flaps.' },
    { id: 'explorer-hat', name: 'Sky Explorer Fedora', unlockLevel: 1, price: 35, swatch: ['#8c5b32', '#f2c14e'], desc: 'Wide-brimmed adventurer’s hat cinched with a golden band.' },
    { id: 'pirate-hat', name: 'Sky-Pirate Tricorne', unlockLevel: 2, price: 50, swatch: ['#1e1c24', '#e0a938', '#d93644'], desc: 'Dashing dark-velvet tricorne topped with a crimson plume.' },
    { id: 'wizard-hat', name: 'Starlight Wizard Hat', unlockLevel: 3, price: 65, swatch: ['#242c78', '#ffd859'], desc: 'Pointed midnight-indigo sky-mage hat speckled with golden stars.' },
    { id: 'knight-helm', name: 'Gilded Knight Helm', unlockLevel: 4, price: 80, swatch: ['#b89248', '#d93829'], desc: 'Burnished bronze-gold eagle helm with a flowing scarlet crest.' },
    { id: 'captain-hat', name: 'Admiral’s Sea Cap', unlockLevel: 5, price: 90, swatch: ['#152c4a', '#ffd24d', '#ffffff'], desc: 'Crisp navy-and-white maritime captain’s hat with gold anchor badge.' },
    { id: 'sunwind-crown', name: 'Crown of the Sun-Wind', unlockLevel: 6, price: 120, swatch: ['#ffd64f', '#7cf5ff', '#fff7d6'], desc: 'Radiant seven-pointed golden royal crown — legend of the Seven Skies!' }
  ];

  /**
   * Equippable 3D Body Clothes (Scarves, Cloaks, Capes, Jackets, Armor)
   */
  const CLOTHING_OUTFITS = [
    { id: 'none', name: 'No Outfit', unlockLevel: 0, price: 0, swatch: ['#3b4252', '#525c70'], desc: 'Pure aerodynamic feathers.' },
    { id: 'red-scarf', name: 'Crimson Aviator Scarf', unlockLevel: 0, price: 15, swatch: ['#d92b3a', '#ff7a85'], desc: 'Classic flyer’s scarf with twin tails fluttering freely in the wind!' },
    { id: 'ranger-cloak', name: 'Emerald Ranger Cloak', unlockLevel: 1, price: 35, swatch: ['#1f6e4a', '#e8c05a'], desc: 'Forest-green sky-scout mantle fastened with a golden leaf clasp.' },
    { id: 'royal-cape', name: 'Royal Velvet Cape', unlockLevel: 2, price: 55, swatch: ['#6e1848', '#f5cb5c', '#f5f0e6'], desc: 'Noble plum-crimson cape trimmed with gold braid and snow-ermine collar.' },
    { id: 'flight-jacket', name: 'Starlight Flight Vest', unlockLevel: 3, price: 70, swatch: ['#22314f', '#80e8ff', '#d4d8e0'], desc: 'Fitted silver-ribbed sky-racer harness with glowing cyan trim.' },
    { id: 'flame-armor', name: 'Obsidian Flame Armor', unlockLevel: 4, price: 85, swatch: ['#241e21', '#ff7b24', '#ffd059'], desc: 'Forged volcanic chestplate and gilded shoulder pauldrons.' },
    { id: 'admiral-coat', name: 'Ocean Admiral Mantle', unlockLevel: 5, price: 95, swatch: ['#142c4f', '#ffd257', '#6be8e0'], desc: 'Tailored deep-sea navy cape with gleaming gold epaulettes.' },
    { id: 'celestial-mantle', name: 'Celestial Starlight Mantle', unlockLevel: 6, price: 130, swatch: ['#fffaf0', '#ffe07d', '#9ef5ff'], desc: 'Woven white-and-gold sovereign mantle shimmering with astral light.' }
  ];

  /**
   * Equippable 3D Eyewear / Brow Accessories
   */
  const CLOTHING_EYEWEAR = [
    { id: 'none', name: 'No Eyewear', unlockLevel: 0, price: 0, swatch: ['#3b4252', '#525c70'], desc: 'Clear unobstructed eagle gaze.' },
    { id: 'aviator-goggles', name: 'Brass Aviator Goggles', unlockLevel: 0, price: 20, swatch: ['#c48f3b', '#70e8ff'], desc: 'Polished brass goggles with reflective sky-blue lenses.' },
    { id: 'cool-shades', name: 'Sky-Racer Shades', unlockLevel: 1, price: 30, swatch: ['#1a1d26', '#f2b84b'], desc: 'Sleek tinted sunglasses for effortless high-altitude style.' },
    { id: 'golden-monocle', name: 'Golden Monocle', unlockLevel: 2, price: 45, swatch: ['#ffd059', '#d4f6ff'], desc: 'Distinguished brass monocle with fine golden rim.' },
    { id: 'star-visor', name: 'Starlight HUD Visor', unlockLevel: 3, price: 75, swatch: ['#4df2ff', '#274bdb'], desc: 'Translucent glowing cyan wrap-around orbital flight visor.' },
    { id: 'solar-circlet', name: 'Solar Laurel Circlet', unlockLevel: 4, price: 90, swatch: ['#ffd95c', '#ff822e'], desc: 'Floating burnished-gold brow circlet gleaming with ember light.' }
  ];

  function getSkinById(id) {
    return BIRD_SKINS.find((s) => s.id === id) || BIRD_SKINS[0];
  }

  function getShopThemeForLevel(levelIdx) {
    return SHOP_THEMES[Math.max(0, Math.min(SHOP_THEMES.length - 1, levelIdx))] || SHOP_THEMES[0];
  }

  function getFeaturedItemsForLevel(levelIdx) {
    return {
      skins: BIRD_SKINS.filter((i) => i.unlockLevel === levelIdx),
      hats: CLOTHING_HATS.filter((i) => i.unlockLevel === levelIdx && i.id !== 'none'),
      outfits: CLOTHING_OUTFITS.filter((i) => i.unlockLevel === levelIdx && i.id !== 'none'),
      eyewear: CLOTHING_EYEWEAR.filter((i) => i.unlockLevel === levelIdx && i.id !== 'none')
    };
  }

  G.SHOP_THEMES = SHOP_THEMES;
  G.BIRD_SKINS = BIRD_SKINS;
  G.CLOTHING_HATS = CLOTHING_HATS;
  G.CLOTHING_OUTFITS = CLOTHING_OUTFITS;
  G.CLOTHING_EYEWEAR = CLOTHING_EYEWEAR;
  G.getSkinById = getSkinById;
  G.getShopThemeForLevel = getShopThemeForLevel;
  G.getFeaturedItemsForLevel = getFeaturedItemsForLevel;
})(window.GaleGame = window.GaleGame || {});
