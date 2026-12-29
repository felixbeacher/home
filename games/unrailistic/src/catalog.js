// Ski Brands, Snowboard Brands (with Specialties & Prices), Mountain Café Shop, Career Missions, Tricks & Competitions

export const SKI_BRANDS = [
  {
    id: 'atomic',
    brand: 'Atomic',
    model: 'Bent 110 Backcountry',
    country: 'Austria',
    specialty: 'Off-Piste Powder',
    specialtyColor: '#facc15',
    price: 0, // Starter unlocked!
    tagline: 'Wide HRZN-Tech shovel tips built to float effortlessly through deep off-piste powder & cliff drops',
    palette: ['#0f172a', '#e11d48', '#38bdf8', '#f8fafc'],
    pattern: 'atomic_cosmic',
    stats: { powder: 97, park: 86, carve: 82, pop: 90 },
    physics: { popMult: 1.03, spinMult: 1.02, butterMult: 1.08, railForgiveness: 1.03, carveGrip: 1.02, powderFloat: 1.38, topSpeedMult: 1.02 }
  },
  {
    id: 'head',
    brand: 'Head',
    model: 'Oblivion 84 — JT Pro',
    country: 'Austria / Sweden',
    specialty: 'Park & Rail',
    specialtyColor: '#e11d48',
    price: 500,
    tagline: 'Jesper Tjäder signature park weapon — unmatched rail balance, buttery tips & fast cork spin swing',
    palette: ['#09090b', '#a3e635', '#f8fafc', '#22c55e'],
    pattern: 'head_oblivion',
    stats: { powder: 74, park: 99, carve: 85, pop: 95 },
    physics: { popMult: 1.06, spinMult: 1.09, butterMult: 1.12, railForgiveness: 1.24, carveGrip: 1.04, powderFloat: 0.96, topSpeedMult: 1.02 }
  },
  {
    id: 'rossignol',
    brand: 'Rossignol',
    model: 'Hero Master / Blackops',
    country: 'France',
    specialty: 'Race & Slalom',
    specialtyColor: '#3b82f6',
    price: 600,
    tagline: 'World Cup French race construction — razor carving grip & blistering speed through Slalom gates',
    palette: ['#0c1938', '#ef4444', '#ffffff', '#2563eb'],
    pattern: 'rossi_racing',
    stats: { powder: 72, park: 82, carve: 99, pop: 92 },
    physics: { popMult: 1.04, spinMult: 1.00, butterMult: 0.95, railForgiveness: 1.00, carveGrip: 1.28, powderFloat: 0.92, topSpeedMult: 1.12 }
  },
  {
    id: 'faction',
    brand: 'Faction',
    model: 'Studio 1 / Mana 3',
    country: 'Switzerland',
    specialty: 'Big Air & Pipe',
    specialtyColor: '#38bdf8',
    price: 850,
    tagline: 'Verbier Olympic twin-tip engineered for huge Superpipe amplitude & stomping XXL Big Air kickers',
    palette: ['#18181b', '#ec4899', '#14b8a6', '#fef3c7'],
    pattern: 'faction_stripes',
    stats: { powder: 88, park: 95, carve: 90, pop: 99 },
    physics: { popMult: 1.13, spinMult: 1.06, butterMult: 1.02, railForgiveness: 1.06, carveGrip: 1.09, powderFloat: 1.16, topSpeedMult: 1.06 }
  },
  {
    id: 'armada',
    brand: 'Armada',
    model: 'ARV 116 JJ / BDog',
    country: 'USA',
    specialty: 'Off-Piste Powder',
    specialtyColor: '#facc15',
    price: 750,
    tagline: 'Legendary surfy freeride powder ski with ultra-soft butter tips for backcountry pillows & trees',
    palette: ['#1c1917', '#f59e0b', '#8b5cf6', '#f43f5e'],
    pattern: 'armada_graffiti',
    stats: { powder: 99, park: 92, carve: 80, pop: 91 },
    physics: { popMult: 1.04, spinMult: 1.04, butterMult: 1.16, railForgiveness: 1.10, carveGrip: 1.00, powderFloat: 1.46, topSpeedMult: 1.03 }
  },
  {
    id: 'line',
    brand: 'LINE',
    model: 'Honey Badger / Chronic',
    country: 'USA',
    specialty: 'Park & Rail',
    specialtyColor: '#e11d48',
    price: 550,
    tagline: 'Street-jib rail machine with ultra-low swing weight for lightning-fast 720s & pretzel outs',
    palette: ['#111827', '#facc15', '#ffffff', '#f97316'],
    pattern: 'line_claws',
    stats: { powder: 72, park: 98, carve: 81, pop: 91 },
    physics: { popMult: 1.03, spinMult: 1.11, butterMult: 1.12, railForgiveness: 1.22, carveGrip: 1.00, powderFloat: 0.94, topSpeedMult: 1.00 }
  },
  {
    id: 'k2',
    brand: 'K2',
    model: 'Poacher X Games Pro',
    country: 'USA',
    specialty: 'Big Air & Pipe',
    specialtyColor: '#38bdf8',
    price: 900,
    tagline: 'Competition slopestyle & Big Air podium ski with explosive carbon boost off XL booters',
    palette: ['#18181b', '#ff5722', '#e5e7eb', '#fbbf24'],
    pattern: 'k2_checker',
    stats: { powder: 82, park: 94, carve: 89, pop: 98 },
    physics: { popMult: 1.12, spinMult: 1.06, butterMult: 1.02, railForgiveness: 1.08, carveGrip: 1.08, powderFloat: 1.06, topSpeedMult: 1.07 }
  },
  {
    id: 'volkl',
    brand: 'Völkl',
    model: 'Revolt 104 Built Together',
    country: 'Germany',
    specialty: 'All-Mountain',
    specialtyColor: '#22c55e',
    price: 700,
    tagline: 'Precision German wood-core all-mountain twin that rips groomers, powder bowls & park alike',
    palette: ['#0f172a', '#06b6d4', '#f43f5e', '#fde047'],
    pattern: 'volkl_splatter',
    stats: { powder: 90, park: 92, carve: 92, pop: 94 },
    physics: { popMult: 1.07, spinMult: 1.05, butterMult: 1.05, railForgiveness: 1.08, carveGrip: 1.12, powderFloat: 1.22, topSpeedMult: 1.06 }
  },
  {
    id: 'salomon',
    brand: 'Salomon',
    model: 'QST Blank / S-Race',
    country: 'France',
    specialty: 'Race & Slalom',
    specialtyColor: '#3b82f6',
    price: 950,
    tagline: 'Razor-sharp icy Superpipe & Slalom edge hold with high-speed carbon dampness',
    palette: ['#020617', '#0ea5e9', '#fb7185', '#f8fafc'],
    pattern: 'salomon_tech',
    stats: { powder: 85, park: 88, carve: 98, pop: 95 },
    physics: { popMult: 1.08, spinMult: 1.04, butterMult: 1.01, railForgiveness: 1.05, carveGrip: 1.26, powderFloat: 1.12, topSpeedMult: 1.13 }
  },
  {
    id: 'on3p',
    brand: 'ON3P',
    model: 'Jeffrey 108 Bamboo',
    country: 'USA (Portland)',
    specialty: 'Park & Rail',
    specialtyColor: '#e11d48',
    price: 1100,
    tagline: 'Handcrafted bomber bamboo-core ski — thickest edges on earth for mega-rails & deep landings',
    palette: ['#134e4a', '#fb923c', '#fef3c7', '#0f766e'],
    pattern: 'on3p_topo',
    stats: { powder: 91, park: 99, carve: 86, pop: 95 },
    physics: { popMult: 1.08, spinMult: 1.05, butterMult: 1.10, railForgiveness: 1.28, carveGrip: 1.06, powderFloat: 1.24, topSpeedMult: 1.04 }
  },
  {
    id: 'vishnu',
    brand: 'Vishnu',
    model: 'Wide — Backcountry Steeze',
    country: 'USA',
    specialty: 'Off-Piste Powder',
    specialtyColor: '#facc15',
    price: 1200,
    tagline: 'Ultra-wide playful backcountry & park hybrid that floats like a surfboard in deep powder',
    palette: ['#f8fafc', '#7c3aed', '#f59e0b', '#0f172a'],
    pattern: 'vishnu_minimal',
    stats: { powder: 98, park: 96, carve: 82, pop: 93 },
    physics: { popMult: 1.06, spinMult: 1.07, butterMult: 1.18, railForgiveness: 1.16, carveGrip: 1.02, powderFloat: 1.48, topSpeedMult: 1.05 }
  },
  {
    id: 'jskis',
    brand: 'J Skis',
    model: 'The Vacation / Allplay',
    country: 'USA (Vermont)',
    specialty: 'All-Mountain',
    specialtyColor: '#22c55e',
    price: 1350,
    tagline: 'Limited-edition synthwave master quiver ski — excels equally in powder, slalom, rails & big air',
    palette: ['#1e1b4b', '#ec4899', '#38bdf8', '#facc15'],
    pattern: 'jskis_synth',
    stats: { powder: 94, park: 96, carve: 94, pop: 97 },
    physics: { popMult: 1.11, spinMult: 1.08, butterMult: 1.11, railForgiveness: 1.16, carveGrip: 1.16, powderFloat: 1.32, topSpeedMult: 1.09 }
  }
];

export const SNOWBOARD_BRANDS = [
  {
    id: 'burton',
    brand: 'Burton',
    model: 'Custom Camber X',
    country: 'USA (Vermont)',
    specialty: 'Big Air & Pipe',
    specialtyColor: '#38bdf8',
    price: 0, // Starter unlocked!
    tagline: 'Gold-standard Olympic Superpipe & all-mountain freestyle snowboard with explosive snap',
    palette: ['#0f172a', '#ef4444', '#f8fafc', '#38bdf8'],
    pattern: 'burton_custom',
    stats: { powder: 88, park: 94, carve: 95, pop: 96 },
    physics: { popMult: 1.08, spinMult: 1.04, butterMult: 1.02, railForgiveness: 1.06, carveGrip: 1.14, powderFloat: 1.18, topSpeedMult: 1.05 }
  },
  {
    id: 'capita',
    brand: 'CAPiTA',
    model: 'Defenders of Awesome',
    country: 'Austria (Mothership)',
    specialty: 'Park & Rail',
    specialtyColor: '#e11d48',
    price: 550,
    tagline: 'True-twin freestyle park destroyer built in Austria for crisp spins & silky rail slides',
    palette: ['#18181b', '#ec4899', '#facc15', '#38bdf8'],
    pattern: 'capita_doa',
    stats: { powder: 82, park: 98, carve: 88, pop: 96 },
    physics: { popMult: 1.08, spinMult: 1.09, butterMult: 1.10, railForgiveness: 1.20, carveGrip: 1.06, powderFloat: 1.06, topSpeedMult: 1.03 }
  },
  {
    id: 'libtech',
    brand: 'Lib Tech',
    model: 'T.Rice Orca Powder',
    country: 'USA (Mervin)',
    specialty: 'Off-Piste Powder',
    specialtyColor: '#facc15',
    price: 800,
    tagline: 'Volume-shifted powder surfer with Magne-Traction edges — destroys deep off-piste bowls & drops',
    palette: ['#082f49', '#22d3ee', '#f97316', '#f8fafc'],
    pattern: 'libtech_orca',
    stats: { powder: 100, park: 86, carve: 94, pop: 93 },
    physics: { popMult: 1.06, spinMult: 1.03, butterMult: 1.06, railForgiveness: 1.08, carveGrip: 1.18, powderFloat: 1.50, topSpeedMult: 1.07 }
  },
  {
    id: 'jones',
    brand: 'Jones',
    model: 'Flagship / Mountain Twin',
    country: 'USA / Alps',
    specialty: 'Off-Piste Powder',
    specialtyColor: '#facc15',
    price: 900,
    tagline: 'Jeremy Jones big-mountain freeride weapon engineered for steep alpine chutes & deep powder',
    palette: ['#1c1917', '#14b8a6', '#f5f5f4', '#d97706'],
    pattern: 'jones_peaks',
    stats: { powder: 98, park: 85, carve: 96, pop: 94 },
    physics: { popMult: 1.06, spinMult: 1.03, butterMult: 1.00, railForgiveness: 1.04, carveGrip: 1.22, powderFloat: 1.46, topSpeedMult: 1.11 }
  },
  {
    id: 'nitro',
    brand: 'Nitro',
    model: 'Team Pro Marcus Kleveland',
    country: 'Germany / Norway',
    specialty: 'Big Air & Pipe',
    specialtyColor: '#38bdf8',
    price: 1050,
    tagline: 'Marcus Kleveland pro twin for colossal Big Air booters, knuckle hucks & dub corks',
    palette: ['#09090b', '#a3e635', '#ffffff', '#6366f1'],
    pattern: 'nitro_pro',
    stats: { powder: 85, park: 99, carve: 90, pop: 99 },
    physics: { popMult: 1.14, spinMult: 1.10, butterMult: 1.14, railForgiveness: 1.18, carveGrip: 1.08, powderFloat: 1.12, topSpeedMult: 1.06 }
  },
  {
    id: 'bataleon',
    brand: 'Bataleon',
    model: 'Evil Twin 3BT',
    country: 'Netherlands',
    specialty: 'Park & Rail',
    specialtyColor: '#e11d48',
    price: 750,
    tagline: '3D Triple Base Technology for zero-catch rail jibs, presses & buttery landings',
    palette: ['#1e1b4b', '#f43f5e', '#fde047', '#ffffff'],
    pattern: 'bataleon_3bt',
    stats: { powder: 84, park: 99, carve: 84, pop: 92 },
    physics: { popMult: 1.05, spinMult: 1.08, butterMult: 1.18, railForgiveness: 1.26, carveGrip: 1.02, powderFloat: 1.10, topSpeedMult: 1.02 }
  },
  {
    id: 'ride',
    brand: 'RIDE',
    model: 'Warpig All-Mountain',
    country: 'USA (Seattle)',
    specialty: 'All-Mountain',
    specialtyColor: '#22c55e',
    price: 850,
    tagline: 'Wide agile slasher that carves groomers, slashes powder pillows & hits every park jump',
    palette: ['#18181b', '#f97316', '#facc15', '#ffffff'],
    pattern: 'ride_warpig',
    stats: { powder: 95, park: 93, carve: 93, pop: 93 },
    physics: { popMult: 1.07, spinMult: 1.06, butterMult: 1.08, railForgiveness: 1.12, carveGrip: 1.14, powderFloat: 1.36, topSpeedMult: 1.07 }
  },
  {
    id: 'salomon_sb',
    brand: 'Salomon',
    model: 'Huck Knife Pro',
    country: 'France',
    specialty: 'Big Air & Pipe',
    specialtyColor: '#38bdf8',
    price: 1250,
    tagline: 'Pure pro competition twin built for maximum pop, lightning spins & X Games podiums',
    palette: ['#020617', '#38bdf8', '#f43f5e', '#f8fafc'],
    pattern: 'salomon_huck',
    stats: { powder: 88, park: 98, carve: 94, pop: 100 },
    physics: { popMult: 1.15, spinMult: 1.10, butterMult: 1.08, railForgiveness: 1.16, carveGrip: 1.14, powderFloat: 1.18, topSpeedMult: 1.09 }
  }
];

// ALPINE MOUNTAIN CAFÉ & SHOP (Drinks, Hot Meals & Snacks that give real temporary gameplay boosts!)
export const SHOP_ITEMS = [
  // Cold Drinks & Energy
  {
    id: 'cocacola',
    category: 'drinks',
    name: 'Coca-Cola Classic',
    icon: '🥤',
    price: 60,
    duration: 90,
    color: '#dc2626',
    desc: 'Ice-cold alpine refresher — boosts carving speed & crisp lip pop!',
    boostText: '+14% Speed & +10% Pop (90s)',
    buffs: { speedMult: 1.14, popMult: 1.10 }
  },
  {
    id: 'redbull',
    category: 'drinks',
    name: 'Red Bull Energy',
    icon: '⚡',
    price: 120,
    duration: 100,
    color: '#2563eb',
    desc: 'Gives you wings! Explosive jump amplitude & faster Cork / Dub Cork spins!',
    boostText: '+20% Pop & +18% Spin Speed (100s)',
    buffs: { popMult: 1.20, spinMult: 1.18 }
  },
  {
    id: 'fanta',
    category: 'drinks',
    name: 'Fanta Alpine Orange',
    icon: '🍊',
    price: 55,
    duration: 90,
    color: '#f97316',
    desc: 'Zesty orange fizz — steadies rail balance for long Unrailistic grinds!',
    boostText: '+28% Rail Balance Stability (90s)',
    buffs: { railMult: 1.28 }
  },
  {
    id: 'sprite',
    category: 'drinks',
    name: 'Sprite Glacier Lemon-Lime',
    icon: '🍋',
    price: 55,
    duration: 90,
    color: '#22c55e',
    desc: 'Crisp glacier citrus — sharpens carving edge grip for Slalom racing!',
    boostText: '+22% Edge Grip & +10% Speed (90s)',
    buffs: { carveMult: 1.22, speedMult: 1.10 }
  },
  {
    id: 'rivella',
    category: 'drinks',
    name: 'Swiss Rivella Red',
    icon: '🇨🇭',
    price: 70,
    duration: 100,
    color: '#e11d48',
    desc: 'Switzerland’s iconic ski-lodge drink — enhances Off-Piste powder float & agility!',
    boostText: '+35% Off-Piste Powder Float (100s)',
    buffs: { powderMult: 1.35, carveMult: 1.10 }
  },
  {
    id: 'monster',
    category: 'drinks',
    name: 'Ultra Nitro Energy',
    icon: '🔋',
    price: 110,
    duration: 95,
    color: '#84cc16',
    desc: 'High-octane freestyle fuel — boosts every trick & combo score by 25%!',
    boostText: '+25% Trick Score & +12% Pop (95s)',
    buffs: { scoreMult: 1.25, popMult: 1.12 }
  },
  {
    id: 'hotchoc',
    category: 'drinks',
    name: 'Swiss Hot Chocolate',
    icon: '☕',
    price: 80,
    duration: 120,
    color: '#92400e',
    desc: 'Rich melted Swiss cocoa & whipped cream — warms muscles for smooth stomps!',
    boostText: '+12% All Stats & Stomp Forgiveness (120s)',
    buffs: { popMult: 1.10, speedMult: 1.08, spinMult: 1.10, stompBoost: 0.16 }
  },
  {
    id: 'cider',
    category: 'drinks',
    name: 'Spiced Alpine Apple Cider',
    icon: '🍎',
    price: 75,
    duration: 100,
    color: '#d97706',
    desc: 'Steaming cinnamon chalet cider — massive style bonus on grabs & rails!',
    boostText: '+30% Grab & Rail Score Bonus (100s)',
    buffs: { scoreMult: 1.28, railMult: 1.15 }
  },

  // Hot Meals & Snacks
  {
    id: 'fondue',
    category: 'meals',
    name: 'Swiss Cheese Fondue',
    icon: '🫕',
    price: 185,
    duration: 180,
    color: '#eab308',
    desc: 'Gruyère & Vacherin chalet feast! Massive long-lasting all-mountain boost!',
    boostText: '+16% Speed, +16% Pop, +25% Score (3 min)',
    buffs: { speedMult: 1.16, popMult: 1.16, scoreMult: 1.25, powderMult: 1.20 }
  },
  {
    id: 'raclette',
    category: 'meals',
    name: 'Valais Alpine Raclette',
    icon: '🧀',
    price: 155,
    duration: 150,
    color: '#f59e0b',
    desc: 'Melted alpine wheel cheese over baby potatoes — iron legs & forgiving stomps!',
    boostText: '+20% Stomp Forgiveness & +15% Grip (150s)',
    buffs: { stompBoost: 0.22, carveMult: 1.18, popMult: 1.10 }
  },
  {
    id: 'tartiflette',
    category: 'meals',
    name: 'Tartiflette Savoyarde',
    icon: '🥘',
    price: 165,
    duration: 150,
    color: '#ea580c',
    desc: 'Savoyard freeride powerhouse — fly through deep Off-Piste powder bowls!',
    boostText: '+45% Powder Float & +14% Speed (150s)',
    buffs: { powderMult: 1.45, speedMult: 1.14 }
  },
  {
    id: 'burger',
    category: 'meals',
    name: 'Summit Lodge Burger & Fries',
    icon: '🍔',
    price: 135,
    duration: 130,
    color: '#b45309',
    desc: 'Hearty mountain classic — boosts top tuck speed & Big Air amplitude!',
    boostText: '+18% Top Speed & +15% Big Air Pop (130s)',
    buffs: { speedMult: 1.18, popMult: 1.15 }
  },
  {
    id: 'pretzel',
    category: 'meals',
    name: 'Warm Salted Alpine Pretzel',
    icon: '🥨',
    price: 70,
    duration: 120,
    color: '#c2410c',
    desc: 'Fresh-baked Bavarian lodge snack — huge boost to Rail Balance & Pretzel Outs!',
    boostText: '+35% Rail Stability & +15% Score (120s)',
    buffs: { railMult: 1.35, scoreMult: 1.15 }
  },
  {
    id: 'toblerone',
    category: 'meals',
    name: 'Swiss Peak Chocolate Bar',
    icon: '🍫',
    price: 65,
    duration: 95,
    color: '#78350f',
    desc: 'Pocket chairlift snack — instant sugar rush for snappy spins & pops!',
    boostText: '+16% Spin Speed & +12% Pop (95s)',
    buffs: { spinMult: 1.16, popMult: 1.12 }
  }
];

export const HELMET_OPTIONS = [
  { id: 'redbull_classic', name: 'Red Bull Pro (Navy & Silver)', type: 'helmet', style: 'redbull_classic', color: '#0c234b', accent: '#d1d5db', badge: 'PRO ATHLETE' },
  { id: 'redbull_stealth', name: 'Red Bull Stealth (Obsidian & Chrome)', type: 'helmet', style: 'redbull_stealth', color: '#111827', accent: '#94a3b8', badge: 'UNRAILISTIC' },
  { id: 'redbull_ice', name: 'Red Bull Alpine (White & Ice)', type: 'helmet', style: 'redbull_ice', color: '#f1f5f9', accent: '#0284c7', badge: 'GLACIER' },
  { id: 'matte_black', name: 'Matte Stealth Black', type: 'helmet', style: 'solid', color: '#18181b', accent: '#3f3f46' },
  { id: 'glacier_white', name: 'Glacier White', type: 'helmet', style: 'solid', color: '#f8fafc', accent: '#cbd5e1' },
  { id: 'swiss_red', name: 'Swiss Alpine Red', type: 'helmet', style: 'stripe', color: '#dc2626', accent: '#ffffff' },
  { id: 'neon_volt', name: 'Electric Volt Lime', type: 'helmet', style: 'stripe', color: '#a3e635', accent: '#18181b' },
  { id: 'carbon_pro', name: 'Forged Carbon Fiber', type: 'helmet', style: 'carbon', color: '#1e293b', accent: '#38bdf8' },
  { id: 'pastel_pink', name: 'Powder Rose Pink', type: 'helmet', style: 'solid', color: '#f472b6', accent: '#fdf2f8' },
  { id: 'olive_matte', name: 'Forest Olive Matte', type: 'helmet', style: 'solid', color: '#3f6212', accent: '#bef264' },
  { id: 'beanie_black', name: 'Park Cuff Beanie (Black)', type: 'beanie', style: 'beanie', color: '#18181b', accent: '#e5e7eb' },
  { id: 'beanie_orange', name: 'Park Cuff Beanie (Blaze Orange)', type: 'beanie', style: 'beanie', color: '#ea580c', accent: '#fef3c7' },
  { id: 'beanie_cream', name: 'Park Cuff Beanie (Cream)', type: 'beanie', style: 'beanie', color: '#f5f0e1', accent: '#0f172a' }
];

export const GOGGLE_LENSES = [
  { id: 'gold_iridium', name: 'Gold Iridium Mirror', color: '#fbbf24', emissive: '#92400e', metalness: 0.92, roughness: 0.08 },
  { id: 'fire_chrome', name: 'Crimson Fire Chrome', color: '#f97316', emissive: '#991b1b', metalness: 0.9, roughness: 0.1 },
  { id: 'ice_blue', name: 'Ice Blue Mirror', color: '#38bdf8', emissive: '#075985', metalness: 0.92, roughness: 0.08 },
  { id: 'rose_chrome', name: 'Rose Pink Chrome', color: '#f472b6', emissive: '#831843', metalness: 0.88, roughness: 0.1 },
  { id: 'emerald_jade', name: 'Emerald Jade Mirror', color: '#34d399', emissive: '#065f46', metalness: 0.9, roughness: 0.1 },
  { id: 'stealth_black', name: 'Stealth Smoked Black', color: '#111827', emissive: '#020617', metalness: 0.85, roughness: 0.08 },
  { id: 'storm_yellow', name: 'Low-Light Storm Yellow', color: '#fde047', emissive: '#854d0e', metalness: 0.55, roughness: 0.15 }
];

export const GOGGLE_FRAMES = [
  { id: 'white', name: 'Glacier White', color: '#f8fafc' },
  { id: 'black', name: 'Matte Black', color: '#111827' },
  { id: 'red', name: 'Red Bull Red', color: '#dc2626' },
  { id: 'navy', name: 'Deep Navy', color: '#1e3a8a' },
  { id: 'neon', name: 'Volt Lime', color: '#a3e635' },
  { id: 'orange', name: 'Signal Orange', color: '#f97316' },
  { id: 'purple', name: 'Electric Violet', color: '#7c3aed' }
];

export const TOP_STYLES = [
  { id: 'hoodie', name: 'Tall Park Hoodie' },
  { id: 'redbull_pro', name: 'Red Bull Pro Team Jacket' },
  { id: 'shell', name: 'Alpine Technical Shell' },
  { id: 'puffer', name: 'Oversized Down Puffer' },
  { id: 'retro_anorak', name: '90s Retro Colorblock Anorak' },
  { id: 'jersey', name: 'Baggy Park Jersey + Hoodie' }
];

export const TOP_COLORS = [
  { id: 'navy', name: 'Midnight Navy', primary: '#172554', accent: '#e11d48' },
  { id: 'black', name: 'Jet Black', primary: '#18181b', accent: '#facc15' },
  { id: 'white', name: 'Snow Whiteout', primary: '#f1f5f9', accent: '#0ea5e9' },
  { id: 'crimson', name: 'Alpine Crimson', primary: '#dc2626', accent: '#f8fafc' },
  { id: 'glacier', name: 'Glacier Cyan', primary: '#0284c7', accent: '#fde047' },
  { id: 'forest', name: 'Nordic Pine', primary: '#166534', accent: '#fb923c' },
  { id: 'orange', name: 'Blaze Orange', primary: '#ea580c', accent: '#18181b' },
  { id: 'volt', name: 'Electric Volt', primary: '#84cc16', accent: '#0f172a' },
  { id: 'purple', name: 'Royal Violet', primary: '#6d28d9', accent: '#38bdf8' },
  { id: 'sand', name: 'Desert Khaki', primary: '#b49b78', accent: '#1c1917' },
  { id: 'rose', name: 'Dusty Rose', primary: '#e11d48', accent: '#fbcfe8' },
  { id: 'gold', name: 'Mustard Gold', primary: '#d97706', accent: '#1e1b4b' }
];

export const PANTS_STYLES = [
  { id: 'baggy', name: 'Baggy Park Pants' },
  { id: 'bibs', name: 'Pro Alpine Bibs' },
  { id: 'cargo', name: 'Freestyle Cargo Pants' },
  { id: 'stripe', name: 'Retro Side-Stripe Pants' },
  { id: 'camo', name: 'Alpine Snow Camo' }
];

export const PANTS_COLORS = [
  { id: 'khaki', name: 'Baggy Khaki', color: '#a89172', accent: '#292524' },
  { id: 'black', name: 'Stealth Black', color: '#18181b', accent: '#f8fafc' },
  { id: 'charcoal', name: 'Slate Charcoal', color: '#334155', accent: '#38bdf8' },
  { id: 'olive', name: 'Olive Drab', color: '#3f6212', accent: '#fef08a' },
  { id: 'navy', name: 'Deep Navy', color: '#1e3a8a', accent: '#f43f5e' },
  { id: 'bone', name: 'Bone Cream', color: '#e7e5e4', accent: '#0f172a' },
  { id: 'glacier', name: 'Glacier Blue', color: '#0369a1', accent: '#e0f2fe' },
  { id: 'burgundy', name: 'Deep Burgundy', color: '#881337', accent: '#fda4af' },
  { id: 'orange', name: 'Burnt Copper', color: '#c2410c', accent: '#18181b' },
  { id: 'purple', name: '90s Grape', color: '#581c87', accent: '#34d399' }
];

export const POLE_OPTIONS = [
  { id: 'short_black', name: 'Short Park Poles (Black)', enabled: true, color: '#18181b', accent: '#e11d48' },
  { id: 'short_neon', name: 'Short Park Poles (Volt)', enabled: true, color: '#a3e635', accent: '#18181b' },
  { id: 'short_white', name: 'Short Park Poles (White)', enabled: true, color: '#f8fafc', accent: '#0284c7' },
  { id: 'none', name: 'No Poles (Pure Park Steeze)', enabled: false, color: '#18181b', accent: '#ffffff' }
];

export const RIDER_PRESETS = [
  {
    id: 'jesper',
    name: 'Jesper "Unrailistic" (Skis)',
    desc: 'Red Bull helmet, Pro Team jacket, baggy khaki pants & Atomic/Head skis',
    config: {
      rideType: 'ski',
      boardStance: 'regular',
      skiBrand: 'atomic',
      snowboardBrand: 'burton',
      helmet: 'redbull_classic',
      goggleLens: 'gold_iridium',
      goggleFrame: 'white',
      topStyle: 'redbull_pro',
      topColor: 'navy',
      pantsStyle: 'baggy',
      pantsColor: 'khaki',
      poles: 'short_black'
    }
  },
  {
    id: 'marcus_sb',
    name: 'X Games Snowboarder (Board)',
    desc: 'Red Bull Stealth helmet, oversized black hoodie, olive cargo pants & Burton Custom snowboard',
    config: {
      rideType: 'snowboard',
      boardStance: 'regular',
      skiBrand: 'atomic',
      snowboardBrand: 'burton',
      helmet: 'redbull_stealth',
      goggleLens: 'emerald_jade',
      goggleFrame: 'neon',
      topStyle: 'hoodie',
      topColor: 'black',
      pantsStyle: 'cargo',
      pantsColor: 'olive',
      poles: 'none'
    }
  },
  {
    id: 'leysin_swiss',
    name: 'LeysinPark Pro (Skis)',
    desc: 'Glacier white helmet, ice mirror goggles, Swiss crimson shell & black cargo pants',
    config: {
      rideType: 'ski',
      boardStance: 'regular',
      skiBrand: 'atomic',
      snowboardBrand: 'burton',
      helmet: 'glacier_white',
      goggleLens: 'ice_blue',
      goggleFrame: 'navy',
      topStyle: 'shell',
      topColor: 'crimson',
      pantsStyle: 'cargo',
      pantsColor: 'black',
      poles: 'short_white'
    }
  },
  {
    id: 'retro_hotdog',
    name: '90s Retro Hotdogger (Skis)',
    desc: 'Blaze beanie, rose chrome goggles, 90s colorblock anorak & purple side-stripe pants',
    config: {
      rideType: 'ski',
      boardStance: 'regular',
      skiBrand: 'atomic',
      snowboardBrand: 'burton',
      helmet: 'beanie_orange',
      goggleLens: 'rose_chrome',
      goggleFrame: 'purple',
      topStyle: 'retro_anorak',
      topColor: 'purple',
      pantsStyle: 'stripe',
      pantsColor: 'purple',
      poles: 'short_neon'
    }
  }
];

export const DEFAULT_RIDER_CONFIG = { ...RIDER_PRESETS[0].config };

// Named Tricks with TRUE FLUID REAL-WORLD KINEMATICS!
export const TRICK_CATALOG = [
  {
    key: '1',
    id: 'spin360',
    kinematic: 'spin',
    name: '360',
    sbName: 'FS 360',
    upgradeName: '720',
    tripleName: '1080',
    shortLabel: '360°',
    category: 'Spin',
    points: 460,
    minAirTime: 0.65,
    landsSwitch: false,
    desc: 'Clean upright vertical 360° flat spin — tap again mid-air for 720° or 1080°!'
  },
  {
    key: '2',
    id: 'backflip',
    kinematic: 'backflip',
    name: 'Backflip',
    sbName: 'Wildcat Backflip',
    upgradeName: 'Double Backflip',
    shortLabel: 'BACKFLIP',
    category: 'Flip',
    points: 720,
    minAirTime: 0.88,
    landsSwitch: false,
    desc: 'Classic laid-out arched backward somersault — tap again on big air for Double Backflip!'
  },
  {
    key: '3',
    id: 'frontflip',
    kinematic: 'frontflip',
    name: 'Frontflip',
    sbName: 'Tamedog Frontflip',
    upgradeName: 'Superman Frontflip',
    tripleName: 'Double Frontflip',
    shortLabel: 'FRONTFLIP',
    category: 'Flip',
    points: 760,
    minAirTime: 0.86,
    landsSwitch: false,
    desc: 'Tight tucked forward nose-over-tail flip — tap again for Superman Frontflip!'
  },
  {
    key: '4',
    id: 'cork720',
    kinematic: 'cork',
    name: 'Cork 720',
    sbName: 'BS Cork 720',
    upgradeName: 'Cork 900',
    shortLabel: 'CORK 7',
    category: 'Off-Axis',
    points: 1180,
    minAirTime: 1.05,
    landsSwitch: false,
    desc: 'Textbook fluid Cork 720: drops lead shoulder into smooth horizontal-inverted barrel & whips cleanly around to 720°!'
  },
  {
    key: '5',
    id: 'misty540',
    kinematic: 'misty',
    name: 'Misty 540',
    sbName: 'Misty 540',
    upgradeName: 'Misty 720',
    shortLabel: 'MISTY 5',
    category: 'Off-Axis',
    points: 1020,
    minAirTime: 0.96,
    landsSwitch: true,
    desc: 'Forward-diving front-shoulder off-axis flip twisting 540° smoothly into Switch!'
  },
  {
    key: '6',
    id: 'rodeo720',
    kinematic: 'rodeo',
    name: 'Rodeo 720',
    sbName: 'BS Rodeo 720',
    upgradeName: 'Rodeo 900',
    shortLabel: 'RODEO 7',
    category: 'Off-Axis',
    points: 1240,
    minAirTime: 1.08,
    landsSwitch: false,
    desc: 'Arched full backflip combined with a smooth 720° helicopter twist!'
  },
  {
    key: '7',
    id: 'dubcork1080',
    kinematic: 'dubcork',
    name: 'Dub Cork 1080',
    sbName: 'BS Double Cork 1080',
    upgradeName: 'Triple Cork 1440',
    shortLabel: 'DUB CORK',
    category: 'Pro',
    points: 1920,
    minAirTime: 1.45,
    landsSwitch: false,
    desc: 'Two rhythmic off-axis cork inversions (at 270° & 810°) across 1080° — hit Large or XL booters!'
  },
  {
    key: '8',
    id: 'lincoln',
    kinematic: 'lincoln',
    name: 'Lincoln Loop',
    sbName: 'Barrel Roll',
    upgradeName: 'Double Lincoln',
    shortLabel: 'LINCOLN',
    category: 'Flip',
    points: 920,
    minAirTime: 0.90,
    landsSwitch: false,
    desc: 'Pure sideways cartwheel barrel roll facing straight downhill the entire flip!'
  },
  {
    key: '9',
    id: 'bio900',
    kinematic: 'bio',
    name: 'Bio 900',
    sbName: 'Underflip 900',
    upgradeName: 'Dub Bio 1260',
    shortLabel: 'BIO 900',
    category: 'Off-Axis',
    points: 1480,
    minAirTime: 1.25,
    landsSwitch: true,
    desc: 'Forward nose-dipping off-axis corkscrew across 900° landing cleanly in Switch!'
  }
];

export const GRAB_CATALOG = [
  { key: 'J', id: 'mute', name: 'Mute Grab', sbName: 'Indy Grab', bonus: 320, pose: 'mute' },
  { key: 'K', id: 'tail', name: 'Tail Grab', sbName: 'Tail Grab', bonus: 360, pose: 'tail' },
  { key: 'I', id: 'japan', name: 'Japan Grab', sbName: 'Method Grab', bonus: 440, pose: 'japan' },
  { key: 'U', id: 'blunt', name: 'Blunt Grab', sbName: 'Melon Grab', bonus: 400, pose: 'blunt' },
  { key: 'O', id: 'octo', name: 'Screaming Seaman', sbName: 'Stalefish Grab', bonus: 520, pose: 'octo' }
];

export const COMPETITIONS = [
  {
    id: 'freeride',
    name: 'Free Ride Resort',
    icon: '🏔️',
    badge: 'OPEN MOUNTAIN',
    prize: { gold: 0, silver: 0, bronze: 0 },
    desc: 'Explore every winding piste, off-piste powder bowl, terrain park, superpipe, slalom run, and all 4 lifts freely.',
    laneX: 0
  },
  {
    id: 'slalom',
    name: 'Alpine Giant Slalom',
    icon: '🏁',
    badge: 'TIMED RACE • UP TO 🪙 900',
    prize: { gold: 900, silver: 550, bronze: 320 },
    desc: 'Carve cleanly through 16 alternating Red & Blue FIS gates against the clock! Race skis excel here.',
    laneX: 145,
    medals: { gold: 35.0, silver: 40.0, bronze: 46.5 },
    rivals: [
      { name: 'Marco Odermatt', country: 'SUI', time: 34.4 },
      { name: 'Mikaela Shiffrin', country: 'USA', time: 34.9 },
      { name: 'Henrik Kristoffersen', country: 'NOR', time: 35.8 },
      { name: 'Clément Noël', country: 'FRA', time: 37.2 }
    ]
  },
  {
    id: 'slopestyle',
    name: 'FIS / X Games Slopestyle',
    icon: '🏆',
    badge: '3-JUDGE CONTEST • UP TO 🪙 1,100',
    prize: { gold: 1100, silver: 650, bronze: 380 },
    desc: '3 judges score 0–100 on trick variety, off-axis Corks/Mistys/Rodeos, grabs, rail tech & clean stomps!',
    laneX: -6,
    rivals: [
      { name: 'Alex Hall', country: 'USA', score: 92.2 },
      { name: 'Jesper Tjäder', country: 'SWE', score: 91.0 },
      { name: 'Andri Ragettli', country: 'SUI', score: 88.8 },
      { name: 'Marcus Kleveland', country: 'NOR', score: 87.9 }
    ]
  },
  {
    id: 'superpipe',
    name: 'Olympic Superpipe Jam',
    icon: '🥣',
    badge: 'HALFPIPE • UP TO 🪙 1,050',
    prize: { gold: 1050, silver: 600, bronze: 350 },
    desc: 'Drop straight into the 22ft Superpipe! Judges score wall amplitude, consecutive hits & flip/cork variety.',
    laneX: 64,
    rivals: [
      { name: 'Eileen Gu', country: 'CHN', score: 92.8 },
      { name: 'Nico Porteous', country: 'NZL', score: 91.4 },
      { name: 'Scotty James', country: 'AUS', score: 90.2 },
      { name: 'David Wise', country: 'USA', score: 88.6 }
    ]
  },
  {
    id: 'bigair',
    name: 'Pro Big Air Showdown',
    icon: '🚀',
    badge: 'XL BOOTER • UP TO 🪙 1,200',
    prize: { gold: 1200, silver: 700, bronze: 420 },
    desc: 'Hit the resort’s XL Pro / Big Air mega-kicker and stomp your biggest Cork 720, Dub Cork 1080 or Double Flip!',
    laneX: 26,
    rivals: [
      { name: 'Birk Ruud', country: 'NOR', score: 93.0 },
      { name: 'Jesper Tjäder', country: 'SWE', score: 90.8 },
      { name: 'Matěj Švancer', country: 'AUT', score: 89.6 },
      { name: 'Mark McMorris', country: 'CAN', score: 88.2 }
    ]
  },
  {
    id: 'freeride_tour',
    name: 'Freeride World Tour (Off-Piste)',
    icon: '❄️',
    badge: 'BACKCOUNTRY • UP TO 🪙 1,150',
    prize: { gold: 1150, silver: 680, bronze: 400 },
    desc: 'Drop into the steep Off-Piste Powder Bowl! Hit natural cliff drops & deep powder lines — wide Powder skis shine here!',
    laneX: -168,
    rivals: [
      { name: 'Markus Eder', country: 'ITA', score: 92.4 },
      { name: 'Maxime Chabloz', country: 'SUI', score: 90.6 },
      { name: 'Travis Rice', country: 'USA', score: 91.5 },
      { name: 'Kristofer Turdell', country: 'SWE', score: 88.4 }
    ]
  }
];

export const CAREER_RANKS = [
  { rank: 1, title: 'Alpine Rookie', xp: 0, cashBonus: 1.0 },
  { rank: 2, title: 'Local Piste Ripper', xp: 400, cashBonus: 1.1 },
  { rank: 3, title: 'Snowpark Regular', xp: 1100, cashBonus: 1.2 },
  { rank: 4, title: 'Freeride Challenger', xp: 2200, cashBonus: 1.3 },
  { rank: 5, title: 'Pro Team Sponsored', xp: 3800, cashBonus: 1.45 },
  { rank: 6, title: 'Red Bull Athlete', xp: 6000, cashBonus: 1.65 },
  { rank: 7, title: 'Olympic & X Games Legend', xp: 9000, cashBonus: 2.0 }
];

export const CAREER_MISSIONS = [
  {
    id: 'm_first_360',
    resort: 'leysin',
    title: 'Leysin Warm-Up',
    desc: 'Stomp a clean 360° or Backflip in LeysinPark.',
    rewardCash: 350,
    rewardXp: 250,
    check: (ev) => ev.type === 'trick' && (ev.name.includes('360') || ev.name.includes('Backflip'))
  },
  {
    id: 'm_cork7',
    resort: 'leysin',
    title: 'Textbook Cork 720',
    desc: 'Stomp a clean Cork 720 off any Medium, Large or XL kicker.',
    rewardCash: 550,
    rewardXp: 400,
    check: (ev) => ev.type === 'trick' && ev.name.includes('Cork 720')
  },
  {
    id: 'm_frontflip',
    resort: 'any',
    title: 'Forward Send',
    desc: 'Stomp a Frontflip or Misty 540.',
    rewardCash: 450,
    rewardXp: 350,
    check: (ev) => ev.type === 'trick' && (ev.name.includes('Frontflip') || ev.name.includes('Misty'))
  },
  {
    id: 'm_cafe_boost',
    resort: 'any',
    title: 'Chalet Fuel Stop',
    desc: 'Buy any drink or hot meal at the Alpine Café & Shop.',
    rewardCash: 250,
    rewardXp: 200,
    check: (ev) => ev.type === 'shop_buy'
  },
  {
    id: 'm_buy_skis',
    resort: 'any',
    title: 'Pro Quiver Upgrade',
    desc: 'Purchase a new pair of specialized Skis or Snowboard.',
    rewardCash: 400,
    rewardXp: 450,
    check: (ev) => ev.type === 'gear_buy'
  },
  {
    id: 'm_slalom_podium',
    resort: 'any',
    title: 'FIS Slalom Podium',
    desc: 'Finish in the Top 3 of an Alpine Giant Slalom race.',
    rewardCash: 750,
    rewardXp: 650,
    check: (ev) => ev.type === 'comp' && ev.compId === 'slalom' && ev.rank <= 3
  },
  {
    id: 'm_offpiste_cliff',
    resort: 'any',
    title: 'Backcountry Cliff Drop',
    desc: 'Stomp an Off-Piste powder cliff drop with 4m+ air.',
    rewardCash: 600,
    rewardXp: 500,
    check: (ev) => ev.type === 'powder_drop'
  },
  {
    id: 'm_are_world_record',
    resort: 'are',
    title: 'Jesper’s 155m Rail Legend',
    desc: 'Hold balance on Åre’s 155m World-Record Unrailistic Rail!',
    rewardCash: 1200,
    rewardXp: 900,
    check: (ev) => ev.type === 'world_record_rail'
  },
  {
    id: 'm_dub_cork',
    resort: 'saasfee',
    title: 'Glacier Dub Cork 1080',
    desc: 'Stomp a Dub Cork 1080 off a Large/XL kicker or Glacier Booter!',
    rewardCash: 950,
    rewardXp: 850,
    check: (ev) => ev.type === 'trick' && ev.name.includes('Dub Cork')
  },
  {
    id: 'm_pipe_gold',
    resort: 'laax',
    title: 'Superpipe Champion',
    desc: 'Win Gold (#1) in an Olympic Superpipe Jam competition.',
    rewardCash: 1400,
    rewardXp: 1100,
    check: (ev) => ev.type === 'comp' && ev.compId === 'superpipe' && ev.rank === 1
  },
  {
    id: 'm_xgames_gold',
    resort: 'aspen',
    title: 'X Games Gold Medalist',
    desc: 'Win Gold (#1) in Slopestyle or Big Air Showdown.',
    rewardCash: 1800,
    rewardXp: 1400,
    check: (ev) => ev.type === 'comp' && (ev.compId === 'slopestyle' || ev.compId === 'bigair') && ev.rank === 1
  }
];
