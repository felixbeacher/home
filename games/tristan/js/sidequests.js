(function (G) {
  const { mulberry32, clamp, lerp, smoothstep, damp } = G;

  /**
   * 14 Unique Named NPC Birds across the 7 Realms (1 Race Rival + 1 Side-Quest Ally per Realm)
   */
  const REALM_NPCS = [
    // REALM I — Sunlit Sanctuary
    [
      {
        id: 'race-sunlit',
        charId: 'zephyr',
        name: 'Zephyr',
        species: 'Peregrine Falcon',
        skinId: 'peregrine-falcon',
        role: 'race',
        accentHex: '#7ee6ff',
        accentScarfHex: 0x2ec4f5,
        anchorAngle: 0.45,
        anchorDist: 108,
        anchorY: 62,
        raceTitle: 'Mirrored Mandala Sprint',
        gateCount: 6,
        rivalSpeed: 42,
        rewardCoins: 40,
        repeatCoins: 15,
        greeting: 'Hey there, Tristan! Fresh wings inside Kaleidoscope Wonderland, eh? Think an eagle can outfly a Peregrine Falcon through the spinning glass mandalas?',
        chatLore: 'Before Vaelor broke the Crown, flocks from all seven skies used to race right through these kaleidoscope arches every spring. Let’s bring that spirit back!',
        challengePrompt: 'Beat me through 6 Sky Gates around Kaleidoscope Wonderland and I’ll hand over 40 exact gold coins!',
        winQuote: 'Whoa!! Look at those wings go! You earned every single one of those 40 coins, Tristan!',
        loseQuote: 'Ha! Peregrine speed still reigns — try saving your Boost for the straightaways and rematch me!'
      },
      {
        id: 'quest-sunlit',
        charId: 'barnaby',
        name: 'Barnaby',
        species: 'Meadow Owl',
        skinId: 'golden-eagle',
        role: 'quest',
        accentHex: '#ffe08a',
        accentScarfHex: 0xd98a2b,
        anchorAngle: -1.35,
        anchorDist: 112,
        anchorY: 56,
        questTitle: 'Inspire the Fledglings',
        questType: 'barrelRoll',
        questGoal: 2,
        rewardCoins: 30,
        greeting: 'Hoo-hoo, young Tristan! The valley fledglings have been nervous ever since Vaelor’s dark shadow crossed the ridge.',
        chatLore: 'Elder Aurelia says the Dawn Shard chose you because your heart stays fearless in the wind.',
        questPrompt: 'Show the valley you’re unafraid! Perform 2 Barrel Rolls (press Q or E) in the sky and I’ll gift you 30 coins for Pippin’s shop!',
        completeQuote: 'Splendid aerial rolls, Tristan! The whole valley cheered — here are your 30 gold coins!'
      }
    ],
    // REALM II — Prism Dreamscape
    [
      {
        id: 'race-prism',
        charId: 'pip',
        name: 'Pip',
        species: 'Scarlet Macaw',
        skinId: 'scarlet-macaw',
        role: 'race',
        accentHex: '#ff8ef0',
        accentScarfHex: 0xffd23f,
        anchorAngle: 0.85,
        anchorDist: 116,
        anchorY: 66,
        raceTitle: 'Rainbow Blossom Circuit',
        gateCount: 7,
        rivalSpeed: 48,
        rewardCoins: 50,
        repeatCoins: 15,
        greeting: 'Squawk! An eagle in Prism Dreamscape! Your feathers would look amazing in rainbow light — care to race?',
        chatLore: 'I saw Vaelor drop the Prism Shard here. Strangest thing — he looked back at it like he missed something precious.',
        challengePrompt: 'Weave through 7 glowing Prism Gates faster than me and win 50 shiny coins!',
        winQuote: 'Breathtaking flying, Tristan! Faster than a sunbeam — 50 coins straight to your pouch!',
        loseQuote: 'Ooh, almost caught my tail feathers! Hit those gates to refill your Boost and let’s go again!'
      },
      {
        id: 'quest-prism',
        charId: 'lumi',
        name: 'Lumi',
        species: 'Prism Hummingbird',
        skinId: 'blue-jay',
        role: 'quest',
        accentHex: '#68ffe8',
        accentScarfHex: 0xff5fd2,
        anchorAngle: -2.05,
        anchorDist: 118,
        anchorY: 60,
        questTitle: 'Pollen & Gold',
        questType: 'collectCoins',
        questGoal: 8,
        rewardCoins: 35,
        greeting: 'Hi Tristan! The giant blossoms scattered shimmering sky coins all across the rainbow currents!',
        chatLore: 'Every blossom hums a tiny note of the old Sky-Song. Once you restore the Shard, the whole dreamscape will bloom!',
        questPrompt: 'Gather 8 Golden Sky Coins floating through the Dreamscape and I’ll add a 35-coin bonus!',
        completeQuote: 'Sparkling work, Tristan! You collected them with such grace — enjoy your 35 bonus coins!'
      }
    ],
    // REALM III — Ashen Bastion
    [
      {
        id: 'race-ashen',
        charId: 'corvus',
        name: 'Corvus',
        species: 'Storm Raven',
        skinId: 'storm-raven',
        role: 'race',
        accentHex: '#b4c9e8',
        accentScarfHex: 0x628ec4,
        anchorAngle: 0.25,
        anchorDist: 122,
        anchorY: 64,
        raceTitle: 'Thunder Spire Run',
        gateCount: 7,
        rivalSpeed: 54,
        rewardCoins: 60,
        repeatCoins: 20,
        greeting: 'So you’re the eagle hunting Vaelor’s shards. Bold choice coming into Ashen Bastion.',
        chatLore: 'Vaelor used to guard these towers before the silence fell. Now his lightning splits the clouds whenever he returns.',
        challengePrompt: 'Prove your wings can cut through thunder: beat me across 7 Storm Gates for 60 coins.',
        winQuote: 'Respect, Tristan. Not even the storm ravens can catch you. Here are your 60 coins — you’ll need Pippin’s finest gear ahead.',
        loseQuote: 'The crosswinds bit hard, didn’t they? Bank tightly and save your Boost for the climb — ready for a rematch?'
      },
      {
        id: 'quest-ashen',
        charId: 'morrow',
        name: 'Morrow',
        species: 'Lantern Heron',
        skinId: 'royal-albatross',
        role: 'quest',
        accentHex: '#c5d8ea',
        accentScarfHex: 0xffe082,
        anchorAngle: -1.75,
        anchorDist: 120,
        anchorY: 58,
        questTitle: 'Cut the Storm Gale',
        questType: 'useBoost',
        questGoal: 3,
        rewardCoins: 45,
        greeting: 'Easy, young eagle. The gale here pushes back hard against timid flyers.',
        chatLore: 'Headwinds are not enemies — lean into them with a burst of speed and they lift you higher than calm air ever could.',
        questPrompt: 'Ignite your Sky Boost (Shift, Right-Click, or the Boost button) 3 distinct times to scatter the mist — 45 coins await!',
        completeQuote: 'Like a streak of dawn through dark clouds! Take these 45 coins with my gratitude.'
      }
    ],
    // REALM IV — Saturnine Drift
    [
      {
        id: 'race-saturn',
        charId: 'nova',
        name: 'Nova',
        species: 'Star-Swift',
        skinId: 'cosmic-starbird',
        role: 'race',
        accentHex: '#84f6ff',
        accentScarfHex: 0x8ef8ff,
        anchorAngle: 1.15,
        anchorDist: 126,
        anchorY: 66,
        raceTitle: 'Saturn Ring Velocity Trial',
        gateCount: 8,
        rivalSpeed: 59,
        rewardCoins: 70,
        repeatCoins: 20,
        greeting: 'Greetings, sky-traveler! Low gravity out here makes every wingbeat feel like a comet!',
        chatLore: 'Vaelor flew right past the gas giant’s rings hours ago. Even from afar, I heard him calling out for an old friend who never answered.',
        challengePrompt: 'Dare to race a Star-Swift through 8 Orbital Gates? First across the line takes 70 coins!',
        winQuote: 'Supersonic!! You left stardust in my wake, Tristan! 70 gleaming coins — well earned!',
        loseQuote: 'Cosmic currents are sneaky! Chain your Boost right after each gate ring and challenge me again!'
      },
      {
        id: 'quest-saturn',
        charId: 'orion',
        name: 'Orion',
        species: 'Snowy Stargazer',
        skinId: 'snowy-owl',
        role: 'quest',
        accentHex: '#d6f4ff',
        accentScarfHex: 0x5aaaff,
        anchorAngle: -2.4,
        anchorDist: 124,
        anchorY: 60,
        questTitle: 'Comet Coin Sweep',
        questType: 'collectCoins',
        questGoal: 10,
        rewardCoins: 50,
        greeting: 'Peace to your wings, Tristan. Passing comets knocked golden sky coins adrift among the asteroids.',
        chatLore: 'Look closely at the constellations — all seven realms are bound by a single invisible current of wind.',
        questPrompt: 'Collect 10 Golden Sky Coins drifting in orbit and I’ll reward you with 50 extra coins!',
        completeQuote: 'Graceful as a crescent moon! Here are your 50 bonus coins, Tristan.'
      }
    ],
    // REALM V — Crimson Caldera
    [
      {
        id: 'race-caldera',
        charId: 'ignis',
        name: 'Ignis',
        species: 'Flame Hawk',
        skinId: 'solar-phoenix',
        role: 'race',
        accentHex: '#ff9c54',
        accentScarfHex: 0xffd23f,
        anchorAngle: 0.55,
        anchorDist: 124,
        anchorY: 68,
        raceTitle: 'Obsidian Ember Derby',
        gateCount: 8,
        rivalSpeed: 64,
        rewardCoins: 80,
        repeatCoins: 25,
        greeting: 'Ha! A Bald Eagle soaring above liquid fire! I like your courage, Tristan!',
        chatLore: 'The Caldera flock stayed hidden since the Crown shattered — beat me in a race and we’ll rally behind your wings!',
        challengePrompt: 'Eight fiery gates over the obsidian spires! Outfly me and claim 80 coins plus the Caldera flock’s loyalty!',
        winQuote: 'BLAZING WINGS!! You beat the fastest hawk in the Caldera! Take your 80 coins — our flock flies with you!',
        loseQuote: 'Too hot to handle? Use the magma updrafts and Boost straight through the gates — let’s rematch!'
      },
      {
        id: 'quest-caldera',
        charId: 'ember',
        name: 'Ember',
        species: 'Phoenix Finch',
        skinId: 'scarlet-macaw',
        role: 'quest',
        accentHex: '#ffc45e',
        accentScarfHex: 0xff5a18,
        anchorAngle: -1.65,
        anchorDist: 120,
        anchorY: 62,
        questTitle: 'Sparks in the Wind',
        questType: 'barrelRoll',
        questGoal: 3,
        rewardCoins: 60,
        greeting: 'Chirp! Watch out for rising cinders, Tristan — they make the prettiest golden spirals when you spin!',
        chatLore: 'Ignis pretends to be tough, but he’s been waiting years for a leader like you to reunite the skies.',
        questPrompt: 'Pull off 3 Barrel Rolls (Q or E) above the caldera to fan the ember lanterns for 60 coins!',
        completeQuote: 'Dazzling spirals of firelight! Here are 60 gleaming coins for your journey!'
      }
    ],
    // REALM VI — Abyssal Deep
    [
      {
        id: 'race-abyssal',
        charId: 'marina',
        name: 'Marina',
        species: 'Royal Albatross',
        skinId: 'royal-albatross',
        role: 'race',
        accentHex: '#6ff7e8',
        accentScarfHex: 0x38e8d8,
        anchorAngle: 0.95,
        anchorDist: 124,
        anchorY: 60,
        raceTitle: 'Current of the Whales',
        gateCount: 8,
        rivalSpeed: 68,
        rewardCoins: 90,
        repeatCoins: 25,
        greeting: 'Welcome beneath the waves, Tristan! The Tide Shard’s magic lets every bird glide effortlessly through these sunlit waters.',
        chatLore: 'Even down in the deep, the whales remember the melody of the Sun-Wind Crown. Only one more shard awaits after this!',
        challengePrompt: 'Race me past the coral arches and migrating whales across 8 Abyssal Gates for 90 coins!',
        winQuote: 'Magnificent!! Smooth as an ocean current! Here are your 90 coins — the sea flocks stand ready for the finale!',
        loseQuote: 'The undersea currents carry me swiftly — ride your Boost out of every ring and try again!'
      },
      {
        id: 'quest-abyssal',
        charId: 'coral',
        name: 'Coral',
        species: 'Reef Kingfisher',
        skinId: 'blue-jay',
        role: 'quest',
        accentHex: '#5ef2ff',
        accentScarfHex: 0xffa64d,
        anchorAngle: -1.9,
        anchorDist: 118,
        anchorY: 54,
        questTitle: 'Sunken Sky Gold',
        questType: 'collectCoins',
        questGoal: 10,
        rewardCoins: 70,
        greeting: 'Hello Tristan! Sunken sky coins drift right along the whale paths down here!',
        chatLore: 'Pippin opened a waterproof boutique right on the reef ridge — don’t forget to check out the Admiral Coat!',
        questPrompt: 'Collect 10 Golden Sky Coins in the Abyssal Deep and I’ll reward you with 70 extra coins!',
        completeQuote: 'Brilliant diving, Tristan! Seventy bonus coins, counted fair and square!'
      }
    ],
    // REALM VII — Astral Infinite
    [
      {
        id: 'race-astral',
        charId: 'seraphina',
        name: 'Seraphina',
        species: 'Astral Swan',
        skinId: 'celestial-swan',
        role: 'race',
        accentHex: '#fff2b2',
        accentScarfHex: 0xffe484,
        anchorAngle: 0.72,
        anchorDist: 128,
        anchorY: 66,
        raceTitle: 'Grand Sovereign Circuit',
        gateCount: 9,
        rivalSpeed: 73,
        rewardCoins: 120,
        repeatCoins: 35,
        greeting: 'At last you have reached Astral Infinite, Tristan! Every bird across the Seven Skies speaks your name.',
        chatLore: 'Before we face Vaelor and reforge the Crown of the Sun-Wind, honor me with the grandest sky race of all!',
        challengePrompt: 'Nine Starlight Gates beneath the Twin Suns — triumph over me for 120 royal coins!',
        winQuote: 'Truly worthy of the Crown of the Sun-Wind!! 120 sovereign coins are yours, Champion Tristan!',
        loseQuote: 'A close flight beneath the twin suns! Unleash full Boost between gates and fly with me once more!'
      },
      {
        id: 'quest-astral',
        charId: 'aurelia',
        name: 'Elder Aurelia',
        species: 'Golden Owl',
        skinId: 'golden-eagle',
        role: 'quest',
        accentHex: '#f5d28c',
        accentScarfHex: 0xfff0b2,
        anchorAngle: -1.45,
        anchorDist: 118,
        anchorY: 64,
        questTitle: 'Signal the Seven Flocks',
        questType: 'barrelRoll',
        questGoal: 3,
        rewardCoins: 100,
        greeting: 'Look how far your wings have carried you, Tristan. The final Starlight Spheres await across these endless skies.',
        chatLore: 'Vaelor waits beyond the last sphere. Remember: he broke the Crown from loneliness — show him the skies are united again.',
        questPrompt: 'Perform 3 triumphant Barrel Rolls (Q or E) beneath the Twin Suns to signal all seven flocks — 100 coins await!',
        completeQuote: 'Every horizon answers your call, Tristan! Take these 100 coins and claim the final Sky Shard!'
      }
    ]
  ];

  class SideQuestManager {
    constructor(THREE, scene, auraTex) {
      this.THREE = THREE;
      this.scene = scene;
      this.auraTex = auraTex;

      this.coins = [];
      this.npcs = [];
      this.shopGroup = null;
      this.shopNpc = null;
      this.shopPos = new THREE.Vector3(-60, 56, -42);

      // Active Race state
      this.race = null; // { npcDef, npcObj, gates: [], currentGate, rivalT, rivalPos, rivalTotalDist, spline, elapsed, countdown, finished, playerWon }

      // Shared geometries & materials for blazing 60fps performance
      this.coinGeo = new THREE.CylinderGeometry(1.45, 1.45, 0.28, 18);
      this.coinGeo.rotateX(Math.PI * 0.5);
      this.coinRimGeo = new THREE.TorusGeometry(1.36, 0.14, 8, 20);
      this.coinMat = new THREE.MeshPhysicalMaterial({
        color: 0xffd645,
        emissive: 0xb87600,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.86,
        clearcoat: 0.6
      });
      this.coinStarMat = new THREE.MeshBasicMaterial({ color: 0xfff8cf });
      this.coinGlowMat = new THREE.SpriteMaterial({
        map: auraTex,
        color: 0xffe27a,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      this.gateTorusGeo = new THREE.TorusGeometry(10.5, 0.62, 12, 42);
      this.gateInnerGeo = new THREE.TorusGeometry(9.2, 0.22, 8, 36);
    }

    _clearPointOfColliders(pos, world, pad = 26) {
      const p = pos.clone();
      const cols = (world && world.islandColliders) || [];
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          const dx = p.x - c.x;
          const dy = p.y - c.y;
          const dz = p.z - c.z;
          const rx = c.rx + pad;
          const ry = c.ry + pad * 0.7;
          const rz = c.rz + pad;
          const d2 = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) + (dz * dz) / (rz * rz);
          if (d2 < 1.0) {
            const len = Math.max(0.1, Math.hypot(dx, dz));
            p.x = c.x + (dx / len) * (rx + 8);
            p.z = c.z + (dz / len) * (rz + 8);
            p.y = clamp(Math.max(p.y, c.y + ry * 0.55), 24, 130);
          }
        }
      }
      return p;
    }

    clearAll() {
      this.cancelRace();

      for (let i = 0; i < this.coins.length; i++) {
        this.scene.remove(this.coins[i].group);
      }
      this.coins.length = 0;

      for (let i = 0; i < this.npcs.length; i++) {
        const n = this.npcs[i];
        if (n.bird) n.bird.dispose();
        if (n.beaconGroup) this.scene.remove(n.beaconGroup);
      }
      this.npcs.length = 0;

      if (this.shopGroup) {
        this.scene.remove(this.shopGroup);
        this.shopGroup = null;
      }
      if (this.shopNpc) {
        this.shopNpc.dispose();
        this.shopNpc = null;
      }
    }

    resetForLevel(levelCfg, world) {
      this.clearAll();
      const THREE = this.THREE;
      const rng = mulberry32((levelCfg.seed || 1001) + 99173);

      // 1. Build 3D Floating Sky Shop Pavilion in open scenic sky near start!
      this._buildSkyShop(levelCfg, world);

      // 2. Spawn 36 Spinning 3D Golden Sky Coins in graceful aerial arcs (1 coin = +1 exact coin!)
      const arcCount = 6;
      const coinsPerArc = 6;
      for (let a = 0; a < arcCount; a++) {
        const baseAngle = (a / arcCount) * Math.PI * 2 + 0.35 + rng() * 0.22;
        const baseRad = 88 + (a % 3) * 52 + rng() * 24;
        const baseY = 38 + (a % 3) * 20 + rng() * 14;
        const arcSpan = 0.52;

        for (let k = 0; k < coinsPerArc; k++) {
          const frac = k / (coinsPerArc - 1);
          const ang = baseAngle + (frac - 0.5) * arcSpan;
          const r = baseRad + Math.sin(frac * Math.PI) * 18;
          const y = baseY + Math.sin(frac * Math.PI) * 16;
          const pos = this._clearPointOfColliders(
            new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r),
            world,
            18
          );

          const group = new THREE.Group();
          group.position.copy(pos);

          const disc = new THREE.Mesh(this.coinGeo, this.coinMat);
          const rim = new THREE.Mesh(this.coinRimGeo, this.coinMat);
          const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), this.coinStarMat);
          star.scale.set(1, 1, 0.38);
          const glow = new THREE.Sprite(this.coinGlowMat);
          glow.scale.set(5.2, 5.2, 1);

          group.add(disc, rim, star, glow);
          this.scene.add(group);
          this.coins.push({
            group,
            basePos: pos.clone(),
            alive: true,
            phase: a * 1.1 + k * 0.45
          });
        }
      }

      // 3. Spawn this Realm's 2 Talking 3D NPC Birds (1 Race Rival + 1 Side-Quest Bird!)
      const defs = REALM_NPCS[levelCfg.index] || REALM_NPCS[0];
      defs.forEach((def, idx) => {
        const rawPos = new THREE.Vector3(
          Math.cos(def.anchorAngle) * def.anchorDist,
          def.anchorY,
          Math.sin(def.anchorAngle) * def.anchorDist
        );
        const homePos = this._clearPointOfColliders(rawPos, world, 28);
        const skinDef = G.getSkinById ? G.getSkinById(def.skinId) : null;
        const npcBird = G.createNpcBird(THREE, this.scene, skinDef, {
          scale: def.role === 'race' ? 1.38 : 1.32,
          accentScarfHex: def.accentScarfHex
        });
        npcBird.root.position.copy(homePos);

        // Luminous Sky Beacon Ring + Vertical Star-Pillar so the bird is easy & joyful to spot!
        const beaconGroup = new THREE.Group();
        beaconGroup.position.copy(homePos);
        const ringCol = new THREE.Color(def.accentHex);

        const ringMat = new THREE.MeshBasicMaterial({
          color: ringCol,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.24, 8, 36), ringMat);
        ring.rotation.x = Math.PI * 0.5;
        beaconGroup.add(ring);

        const beamMat = new THREE.MeshBasicMaterial({
          color: ringCol,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 5.2, 76, 14, 1, true), beamMat);
        beam.position.y = 18;
        beaconGroup.add(beam);

        this.scene.add(beaconGroup);

        this.npcs.push({
          def,
          bird: npcBird,
          beaconGroup,
          beaconRing: ring,
          homePos,
          pos: homePos.clone(),
          orbitAngle: idx * Math.PI,
          inRace: false
        });
      });
    }

    _buildSkyShop(levelCfg, world) {
      const THREE = this.THREE;
      const accent = new THREE.Color(levelCfg.accentHex || '#ffe094');
      const pos = this._clearPointOfColliders(new THREE.Vector3(-42, 54, -76), world, 30);
      this.shopPos.copy(pos);

      const g = new THREE.Group();
      g.position.copy(pos);

      const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.72, metalness: 0.08 });
      const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xffd64f, emissive: 0x996200, emissiveIntensity: 0.35, roughness: 0.24, metalness: 0.8 });
      const awningMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.52, side: THREE.DoubleSide });
      const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff5e0, roughness: 0.58, side: THREE.DoubleSide });
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe48c, transparent: true, opacity: 0.78 });

      // Floating carved timber perch deck
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 6.2, 1.4, 10), woodMat);
      deck.position.y = -3.4;
      g.add(deck);

      // Stone underside crystal buoy keeping the shop aloft
      const buoy = new THREE.Mesh(new THREE.ConeGeometry(5.6, 7.2, 8), new THREE.MeshStandardMaterial({ color: 0x4b4252, roughness: 0.8 }));
      buoy.rotation.x = Math.PI;
      buoy.position.y = -7.6;
      g.add(buoy);

      // 4 carved corner posts + warm glowing lanterns
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const px = Math.cos(a) * 5.4;
        const pz = Math.sin(a) * 5.4;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 8.2, 8), woodMat);
        post.position.set(px, 1.2, pz);
        g.add(post);

        const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), glowMat);
        lantern.position.set(px, 4.4, pz);
        g.add(lantern);
      }

      // Striped pagoda awning roof
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.6, 8), awningMat);
      canopy.position.y = 6.9;
      g.add(canopy);
      const trimRing = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.26, 8, 24), creamMat);
      trimRing.rotation.x = Math.PI * 0.5;
      trimRing.position.y = 5.2;
      g.add(trimRing);

      // Giant floating rotating Gold Coin Shop Sign above the canopy!
      const signCoin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.45, 20), goldMat);
      signCoin.rotation.x = Math.PI * 0.5;
      signCoin.position.y = 12.2;
      g.add(signCoin);
      g.userData.signCoin = signCoin;

      // Soft welcoming beacon ring around the Sky Shop
      const shopRing = new THREE.Mesh(
        new THREE.TorusGeometry(12.2, 0.26, 8, 42),
        new THREE.MeshBasicMaterial({
          color: 0xffdf78,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      shopRing.rotation.x = Math.PI * 0.5;
      shopRing.position.y = -2.0;
      g.add(shopRing);

      this.scene.add(g);
      this.shopGroup = g;

      // Pippin the Sky-Tailor perched joyfully right above the shop deck!
      const pippinSkin = G.getSkinById ? G.getSkinById('golden-eagle') : null;
      this.shopNpc = G.createNpcBird(THREE, this.scene, pippinSkin, {
        scale: 1.15,
        accentScarfHex: 0xd92638
      });
      this.shopNpc.root.position.set(pos.x, pos.y + 0.5, pos.z);
    }

    /**
     * Launch a live 3D Bird Race against the given NPC rival!
     */
    startRace(npcEntry, world, playerStartOut) {
      this.cancelRace();
      const THREE = this.THREE;
      const def = npcEntry.def;
      const count = def.gateCount || 6;

      // Build an exhilarating, smooth, obstacle-free 3D checkpoint circuit around the realm!
      const waypoints = [];
      const startAng = def.anchorAngle;
      for (let i = 0; i < count; i++) {
        const frac = i / count;
        const ang = startAng + frac * Math.PI * 1.82;
        const rad = 118 + Math.sin(frac * Math.PI * 3) * 44;
        const y = 46 + Math.sin(frac * Math.PI * 2 + 0.6) * 26 + (i % 2) * 8;
        const pt = this._clearPointOfColliders(
          new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad),
          world,
          28
        );
        waypoints.push(pt);
      }

      // Compute starting position just behind Gate 0 facing directly through Gate 0!
      const g0 = waypoints[0];
      const g1 = waypoints[1];
      const approxDir = g1.clone().sub(g0).normalize();
      const startPos = this._clearPointOfColliders(
        g0.clone().addScaledVector(approxDir, -34),
        world,
        18
      );
      const startDir = g0.clone().sub(startPos).normalize();
      const startSide = new THREE.Vector3(-startDir.z, 0, startDir.x).normalize();

      // Build spline from start -> all gates for the Rival Bird!
      const splinePts = [startPos.clone().addScaledVector(startSide, 7.5), ...waypoints];
      const spline = new THREE.CatmullRomCurve3(splinePts, false, 'catmullrom', 0.45);
      const totalDist = spline.getLength();

      // Build 3D Glowing Race Checkpoint Gates!
      const gates = [];
      const activeMat = new THREE.MeshBasicMaterial({
        color: 0xffde59,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const nextMat = new THREE.MeshBasicMaterial({
        color: 0x62f2ff,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const finishMat = new THREE.MeshBasicMaterial({
        color: 0xff70e0,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      for (let i = 0; i < waypoints.length; i++) {
        const wp = waypoints[i];
        const prev = i === 0 ? startPos : waypoints[i - 1];
        const next = i < waypoints.length - 1 ? waypoints[i + 1] : wp.clone().add(wp.clone().sub(prev));
        const tangent = next.clone().sub(prev).normalize();

        const isFinal = i === waypoints.length - 1;
        const gateGroup = new THREE.Group();
        gateGroup.position.copy(wp);
        gateGroup.lookAt(wp.clone().add(tangent));

        const outerMesh = new THREE.Mesh(this.gateTorusGeo, (isFinal ? finishMat : activeMat).clone());
        const innerMesh = new THREE.Mesh(this.gateInnerGeo, nextMat.clone());
        gateGroup.add(outerMesh, innerMesh);

        // 4 orbiting diamond chevrons around active ring
        const chevrons = new THREE.Group();
        const chevMat = new THREE.MeshBasicMaterial({ color: isFinal ? 0xffe680 : 0xffffff });
        for (let c = 0; c < 4; c++) {
          const a = (c / 4) * Math.PI * 2;
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), chevMat);
          gem.position.set(Math.cos(a) * 11.8, Math.sin(a) * 11.8, 0);
          chevrons.add(gem);
        }
        gateGroup.add(chevrons);

        gateGroup.visible = i <= 1;
        this.scene.add(gateGroup);
        gates.push({
          index: i,
          pos: wp.clone(),
          group: gateGroup,
          outerMesh,
          innerMesh,
          chevrons,
          isFinal,
          passed: false
        });
      }

      npcEntry.inRace = true;
      if (npcEntry.beaconGroup) npcEntry.beaconGroup.visible = false;

      // Place rival beside Tristan at start line!
      const rivalStart = startPos.clone().addScaledVector(startSide, 7.5);
      npcEntry.bird.root.position.copy(rivalStart);
      npcEntry.bird.root.lookAt(g0);

      if (playerStartOut) {
        playerStartOut.pos.copy(startPos).addScaledVector(startSide, -4.0);
        playerStartOut.yaw = Math.atan2(-startDir.x, -startDir.z);
        playerStartOut.pitch = clamp(Math.asin(clamp(startDir.y, -0.5, 0.5)), -0.35, 0.35);
      }

      this.race = {
        npcEntry,
        def,
        gates,
        currentGate: 0,
        spline,
        totalDist,
        rivalDist: 0,
        rivalPos: rivalStart.clone(),
        rivalFinished: false,
        rivalFinishTime: 0,
        countdown: 3.15,
        lastBeepStep: 4,
        elapsed: 0,
        finished: false,
        playerWon: false
      };

      this._syncRaceGateVisibility();
      return this.race;
    }

    _syncRaceGateVisibility() {
      if (!this.race) return;
      const cur = this.race.currentGate;
      for (let i = 0; i < this.race.gates.length; i++) {
        const g = this.race.gates[i];
        if (i < cur) {
          g.group.visible = false;
        } else if (i === cur) {
          g.group.visible = true;
          g.group.scale.setScalar(1.0);
          g.outerMesh.material.opacity = 0.94;
          g.innerMesh.material.opacity = 0.65;
          g.chevrons.visible = true;
        } else if (i === cur + 1) {
          g.group.visible = true;
          g.group.scale.setScalar(0.84);
          g.outerMesh.material.opacity = 0.32;
          g.innerMesh.material.opacity = 0.16;
          g.chevrons.visible = false;
        } else {
          g.group.visible = false;
        }
      }
    }

    cancelRace() {
      if (!this.race) return;
      for (let i = 0; i < this.race.gates.length; i++) {
        this.scene.remove(this.race.gates[i].group);
      }
      if (this.race.npcEntry) {
        this.race.npcEntry.inRace = false;
        if (this.race.npcEntry.beaconGroup) this.race.npcEntry.beaconGroup.visible = true;
      }
      this.race = null;
    }

    getNearestInteractable(playerPos, maxDist = 42) {
      let best = null;
      let bestDist = maxDist;

      // Check Sky Shop Perch
      if (this.shopGroup) {
        const sd = playerPos.distanceTo(this.shopPos);
        if (sd < bestDist + 8) {
          bestDist = sd;
          best = { type: 'shop', dist: sd, pos: this.shopPos };
        }
      }

      // Check NPC Birds (only when not currently racing!)
      if (!this.race) {
        for (let i = 0; i < this.npcs.length; i++) {
          const n = this.npcs[i];
          const d = playerPos.distanceTo(n.pos);
          if (d < bestDist) {
            bestDist = d;
            best = { type: 'npc', npc: n, dist: d, pos: n.pos };
          }
        }
      }
      return best;
    }

    getActiveRaceGatePos() {
      if (!this.race || this.race.finished) return null;
      const g = this.race.gates[this.race.currentGate];
      return g ? g.pos : null;
    }

    replenishCoinsForQuest(minAlive = 14) {
      let aliveCount = 0;
      for (let i = 0; i < this.coins.length; i++) {
        if (this.coins[i].alive) aliveCount++;
      }
      if (aliveCount >= minAlive) return;
      for (let i = 0; i < this.coins.length && aliveCount < minAlive; i++) {
        const c = this.coins[i];
        if (!c.alive) {
          c.alive = true;
          c.group.position.copy(c.basePos);
          this.scene.add(c.group);
          aliveCount++;
        }
      }
    }

    update(dt, elapsed, isPlaying, playerPos, playerScale, speedMult, callbacks = {}) {
      // 1. Animate Sky Shop sign & Pippin the Sky-Tailor
      if (this.shopGroup) {
        this.shopGroup.position.y = this.shopPos.y + Math.sin(elapsed * 1.4) * 0.9;
        if (this.shopGroup.userData.signCoin) {
          this.shopGroup.userData.signCoin.rotation.z = elapsed * 1.9;
        }
      }
      if (this.shopNpc) {
        this.shopNpc.root.position.set(
          this.shopPos.x,
          this.shopPos.y + 0.6 + Math.sin(elapsed * 1.4) * 0.9,
          this.shopPos.z
        );
        this.shopNpc.root.rotation.y = Math.sin(elapsed * 0.8) * 0.65;
        this.shopNpc.updateFlap(elapsed, 0.2, 3.2, 0);
      }

      // 2. Spin & Collect 3D Golden Sky Coins (1 physical coin = +1 exact coin!)
      const collectR = 5.4 * Math.sqrt(playerScale);
      const magnetR = 13.5 * Math.sqrt(playerScale);
      for (let i = 0; i < this.coins.length; i++) {
        const c = this.coins[i];
        if (!c.alive) continue;
        c.group.rotation.y = elapsed * 2.6 + c.phase;
        c.group.position.y = c.basePos.y + Math.sin(elapsed * 2.2 + c.phase) * 0.85;

        if (isPlaying) {
          const dist = c.group.position.distanceTo(playerPos);
          if (dist < collectR) {
            c.alive = false;
            this.scene.remove(c.group);
            if (callbacks.onCollectCoin) callbacks.onCollectCoin(1, c.group.position.clone());
          } else if (dist < magnetR) {
            c.group.position.lerp(playerPos, clamp(dt * 7.5, 0, 1));
            c.basePos.copy(c.group.position);
          }
        }
      }

      // 3. Animate NPC Birds hovering/circling gracefully at their Sky Beacons
      for (let i = 0; i < this.npcs.length; i++) {
        const n = this.npcs[i];
        if (n.inRace) continue;
        n.orbitAngle += dt * 0.68;
        const r = 7.5;
        const nx = n.homePos.x + Math.cos(n.orbitAngle) * r;
        const ny = n.homePos.y + Math.sin(elapsed * 1.8 + i) * 1.8;
        const nz = n.homePos.z + Math.sin(n.orbitAngle) * r;
        const dx = nx - n.pos.x;
        const dz = nz - n.pos.z;
        n.pos.set(nx, ny, nz);
        n.bird.root.position.copy(n.pos);
        if (dx * dx + dz * dz > 0.0001) {
          const yaw = Math.atan2(-dx, -dz);
          n.bird.root.rotation.set(0.05, yaw, 0.24, 'YXZ');
        }
        n.bird.updateFlap(elapsed, i * 1.7, 5.2, 0);
        if (n.beaconRing) {
          n.beaconRing.rotation.z = elapsed * 0.8;
          n.beaconRing.scale.setScalar(0.95 + Math.sin(elapsed * 2.6 + i) * 0.06);
        }
      }

      // 4. Update Active 3D Bird Race!
      if (this.race && !this.race.finished) {
        const r = this.race;

        // Spin gate chevrons
        for (let i = 0; i < r.gates.length; i++) {
          const g = r.gates[i];
          if (g.group.visible && g.chevrons) {
            g.chevrons.rotation.z += dt * 1.8;
          }
        }

        if (r.countdown > 0) {
          r.countdown = Math.max(0, r.countdown - dt);
          const step = Math.ceil(r.countdown);
          if (step < r.lastBeepStep) {
            r.lastBeepStep = step;
            if (callbacks.onRaceCountdown) callbacks.onRaceCountdown(step);
          }
          // Rival hovers eagerly at start line flapping wings!
          r.npcEntry.bird.updateFlap(elapsed, 0, 7.2, 0.2);
          return;
        }

        if (!isPlaying) return;
        r.elapsed += dt;

        // Move Rival Bird smoothly along the race spline with subtle exciting rubber-banding!
        const playerProgress = clamp(
          (r.currentGate + 0.5) / r.gates.length,
          0,
          1
        );
        const rivalProgress = clamp(r.rivalDist / Math.max(1, r.totalDist), 0, 1);
        const gapAdjust = clamp((playerProgress - rivalProgress) * 14, -6, 9);
        const effRivalSpd = (r.def.rivalSpeed + gapAdjust) * clamp(speedMult || 1.0, 0.75, 1.65);

        if (!r.rivalFinished) {
          r.rivalDist += effRivalSpd * dt;
          if (r.rivalDist >= r.totalDist) {
            r.rivalDist = r.totalDist;
            r.rivalFinished = true;
            r.rivalFinishTime = r.elapsed;
          }
        }

        const u = clamp(r.rivalDist / Math.max(1, r.totalDist), 0, 0.999);
        const nextU = clamp(u + 0.015, 0, 1);
        const rPos = r.spline.getPointAt(u);
        const rAhead = r.spline.getPointAt(nextU);
        const rDir = rAhead.clone().sub(rPos);
        if (rDir.lengthSq() > 0.0001) {
          rDir.normalize();
          const rYaw = Math.atan2(-rDir.x, -rDir.z);
          const rPitch = Math.asin(clamp(rDir.y, -0.7, 0.7));
          r.npcEntry.bird.root.rotation.set(rPitch, rYaw, Math.sin(elapsed * 2.5) * 0.22, 'YXZ');
        }
        r.rivalPos.copy(rPos);
        r.npcEntry.pos.copy(rPos);
        r.npcEntry.bird.root.position.copy(rPos);
        r.npcEntry.bird.updateFlap(elapsed, 0, 7.6, 0.55);

        // Check if Tristan flew through the current active Race Gate!
        const curGate = r.gates[r.currentGate];
        if (curGate && playerPos.distanceTo(curGate.pos) < 13.5 + playerScale * 2.6) {
          curGate.passed = true;
          r.currentGate++;
          this._syncRaceGateVisibility();

          if (callbacks.onRaceGate) callbacks.onRaceGate(r.currentGate, r.gates.length, curGate.pos);

          if (r.currentGate >= r.gates.length) {
            r.finished = true;
            r.playerWon = !r.rivalFinished;
            if (callbacks.onRaceFinish) callbacks.onRaceFinish(r);
          }
        }

        // If rival finished and player hasn't crossed within 12 seconds after rival, finish cleanly too
        if (r.rivalFinished && !r.finished && r.elapsed - r.rivalFinishTime > 14.0) {
          r.finished = true;
          r.playerWon = false;
          if (callbacks.onRaceFinish) callbacks.onRaceFinish(r);
        }
      }
    }
  }

  G.REALM_NPCS = REALM_NPCS;
  G.SideQuestManager = SideQuestManager;
})(window.GaleGame = window.GaleGame || {});
