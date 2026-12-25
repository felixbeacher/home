(function (G) {
  /**
   * TRISTAN — COMPLETE 7-CHAPTER STORYLINE, CHARACTER PORTRAITS & CUTSCENE SCRIPTS
   * Hero: Tristan the Bald Eagle
   * Quest: Recover the Seven Sky Shards to reforge the Crown of the Sun-Wind
   */

  const CHARACTERS = {
    tristan: {
      id: 'tristan',
      name: 'Tristan',
      title: 'The Young Bald Eagle',
      accent: '#ffe08a',
      bgA: '#1d2d44',
      bgB: '#486b8a'
    },
    aurelia: {
      id: 'aurelia',
      name: 'Elder Aurelia',
      title: 'Keeper of the Sky-Song',
      accent: '#f5d28c',
      bgA: '#2b2238',
      bgB: '#63496c'
    },
    vaelor: {
      id: 'vaelor',
      name: 'Vaelor',
      title: 'The Storm Condor',
      accent: '#9bd4ff',
      bgA: '#131624',
      bgB: '#35405c'
    },
    zephyr: {
      id: 'zephyr',
      name: 'Zephyr',
      title: 'Peregrine Racer',
      accent: '#7ee6ff',
      bgA: '#162f42',
      bgB: '#2d6a87'
    },
    pip: {
      id: 'pip',
      name: 'Pip',
      title: 'Prism Macaw',
      accent: '#ff8ef0',
      bgA: '#3a1852',
      bgB: '#8c2b7e'
    },
    corvus: {
      id: 'corvus',
      name: 'Corvus',
      title: 'Bastion Raven',
      accent: '#b4c9e8',
      bgA: '#191e2b',
      bgB: '#3c4861'
    },
    nova: {
      id: 'nova',
      name: 'Nova',
      title: 'Star-Swift',
      accent: '#84f6ff',
      bgA: '#0e193d',
      bgB: '#28458a'
    },
    ignis: {
      id: 'ignis',
      name: 'Ignis',
      title: 'Caldera Flame Hawk',
      accent: '#ff9c54',
      bgA: '#3b140c',
      bgB: '#8f3416'
    },
    marina: {
      id: 'marina',
      name: 'Marina',
      title: 'Royal Albatross',
      accent: '#6ff7e8',
      bgA: '#0b2d3b',
      bgB: '#186d78'
    },
    seraphina: {
      id: 'seraphina',
      name: 'Seraphina',
      title: 'Astral Swan',
      accent: '#fff2b2',
      bgA: '#2c2540',
      bgB: '#7a6394'
    },
    pippin: {
      id: 'pippin',
      name: 'Pippin',
      title: 'The Sky-Tailor',
      accent: '#ffd878',
      bgA: '#2d2318',
      bgB: '#6e5232'
    },
    barnaby: {
      id: 'barnaby',
      name: 'Barnaby',
      title: 'Meadow Owl',
      accent: '#e5c896',
      bgA: '#24301f',
      bgB: '#4f6940'
    },
    lumi: {
      id: 'lumi',
      name: 'Lumi',
      title: 'Prism Hummingbird',
      accent: '#68ffe8',
      bgA: '#241a4a',
      bgB: '#1c7c7b'
    },
    morrow: {
      id: 'morrow',
      name: 'Morrow',
      title: 'Lantern Heron',
      accent: '#c5d8ea',
      bgA: '#1c2430',
      bgB: '#44576b'
    },
    orion: {
      id: 'orion',
      name: 'Orion',
      title: 'Snowy Stargazer',
      accent: '#d6f4ff',
      bgA: '#121b38',
      bgB: '#364d85'
    },
    ember: {
      id: 'ember',
      name: 'Ember',
      title: 'Phoenix Finch',
      accent: '#ffc45e',
      bgA: '#3d170b',
      bgB: '#9e4518'
    },
    coral: {
      id: 'coral',
      name: 'Coral',
      title: 'Reef Kingfisher',
      accent: '#5ef2ff',
      bgA: '#0a2a3d',
      bgB: '#146f8c'
    }
  };

  /**
   * Crisp custom illustrated SVG avian portraits for every character in Tristan!
   */
  function getCharacterPortraitSVG(charId) {
    const c = CHARACTERS[charId] || CHARACTERS.tristan;
    const gid = `port-${c.id}-${Math.floor(Math.random() * 1e5)}`;

    const palettes = {
      tristan:   { head: '#ffffff', wing: '#3a2416', beak: '#f7bc24', eye: '#ffd43b', crest: '#fff5d8', mask: null },
      aurelia:   { head: '#e6c58a', wing: '#7a5832', beak: '#d99e38', eye: '#ffdf6e', crest: '#f5d89a', mask: '#5c3f20' },
      vaelor:    { head: '#2b3248', wing: '#151824', beak: '#7a8da8', eye: '#6ee2ff', crest: '#4d6082', mask: '#0f121d' },
      zephyr:    { head: '#48607a', wing: '#293c52', beak: '#f2b830', eye: '#1a1a1a', crest: '#6f90b0', mask: '#1c2838' },
      pip:       { head: '#e63946', wing: '#1d70c4', beak: '#ffe169', eye: '#fff3b0', crest: '#ffbe0b', mask: '#fff8e8' },
      corvus:    { head: '#232838', wing: '#141824', beak: '#586478', eye: '#a6c8ff', crest: '#3d4663', mask: null },
      nova:      { head: '#243c7a', wing: '#162554', beak: '#9ef8ff', eye: '#ffffff', crest: '#70e8ff', mask: '#3864b8' },
      ignis:     { head: '#d9481a', wing: '#6e1d0b', beak: '#ffd147', eye: '#fff08a', crest: '#ff9e2c', mask: '#8c2208' },
      marina:    { head: '#f5fbff', wing: '#38586e', beak: '#f5a998', eye: '#2b4759', crest: '#d4f5ff', mask: null },
      seraphina: { head: '#fffef8', wing: '#e8d7b7', beak: '#f7c85c', eye: '#9ef2ff', crest: '#fff3b0', mask: null },
      pippin:    { head: '#c48f5a', wing: '#634124', beak: '#f0b63a', eye: '#ffe066', crest: '#ffd470', mask: '#f5e4c8' },
      barnaby:   { head: '#b8956a', wing: '#5e452b', beak: '#e0a534', eye: '#ffcf40', crest: '#d9be98', mask: '#f0e2cc' },
      lumi:      { head: '#20b59c', wing: '#6b32a8', beak: '#283645', eye: '#fff2a6', crest: '#ff66d9', mask: null },
      morrow:    { head: '#aebed1', wing: '#4a5a6e', beak: '#e6b85c', eye: '#ffe47a', crest: '#293545', mask: '#2f3d4f' },
      orion:     { head: '#f4f8ff', wing: '#b8c8de', beak: '#323c4d', eye: '#ffd84d', crest: '#ffffff', mask: '#dce8f7' },
      ember:     { head: '#ff7029', wing: '#94210c', beak: '#ffe066', eye: '#fff6b8', crest: '#ffbe3b', mask: null },
      coral:     { head: '#1c96c4', wing: '#0f4f78', beak: '#f27830', eye: '#fff2b0', crest: '#4de8ff', mask: '#f28c38' }
    };
    const p = palettes[c.id] || palettes.tristan;
    const isVaelor = c.id === 'vaelor';
    const isMerchant = c.id === 'pippin';
    const isOwl = c.id === 'aurelia' || c.id === 'barnaby' || c.id === 'orion' || c.id === 'pippin';

    return `<svg viewBox="0 0 96 96" aria-hidden="true">
      <defs>
        <radialGradient id="${gid}-bg" cx="50%" cy="38%" r="65%">
          <stop offset="0%" stop-color="${c.bgB}"/>
          <stop offset="100%" stop-color="${c.bgA}"/>
        </radialGradient>
      </defs>
      <circle cx="48" cy="48" r="46" fill="url(#${gid}-bg)" stroke="${c.accent}" stroke-width="2" stroke-opacity="0.72"/>
      <!-- Shoulders / Wings -->
      <path d="M12 86 C18 62, 32 54, 48 54 C64 54, 78 62, 84 86 Z" fill="${p.wing}"/>
      <path d="M22 86 C27 68, 36 60, 48 60 C60 60, 69 68, 74 86 Z" fill="${p.head}" opacity="${c.id === 'tristan' ? '0.16' : '0.25'}"/>
      <!-- Crest / Crown plumes -->
      <path d="M36 27 Q44 12 56 18 Q50 22 48 27 Z" fill="${p.crest}"/>
      ${isVaelor ? `<path d="M28 32 Q36 14 48 20 Q58 12 66 30" fill="none" stroke="#7dd4ff" stroke-width="2" opacity="0.7"/>` : ''}
      <!-- Head & Neck -->
      <path d="M30 58 C27 42, 30 24, 47 22 C62 21, 68 33, 66 47 C65 56, 58 63, 47 64 C37 64, 32 62, 30 58 Z" fill="${p.head}"/>
      ${p.mask ? `<path d="${isOwl ? 'M33 40 C33 31, 44 30, 48 37 C52 30, 63 31, 63 40 C63 49, 53 52, 48 48 C43 52, 33 49, 33 40 Z' : 'M38 35 C46 31, 58 33, 64 42 C56 46, 46 45, 38 41 Z'}" fill="${p.mask}" opacity="0.75"/>` : ''}
      ${isMerchant ? `<path d="M32 28 L48 14 L64 28 Z" fill="#8f2d38" stroke="#ffd878" stroke-width="1.8"/><circle cx="48" cy="14" r="3" fill="#ffe48c"/>` : ''}
      <!-- Fierce / Expressive Eye -->
      <circle cx="${isOwl ? 41 : 53}" cy="39" r="${isOwl ? 5.2 : 4.6}" fill="${p.eye}"/>
      <circle cx="${isOwl ? 41.5 : 54}" cy="39" r="2.4" fill="#090b10"/>
      <circle cx="${isOwl ? 40 : 52.5}" cy="37.6" r="1.2" fill="#ffffff"/>
      ${isOwl ? `<circle cx="55" cy="39" r="5.2" fill="${p.eye}"/><circle cx="54.5" cy="39" r="2.4" fill="#090b10"/><circle cx="53.2" cy="37.6" r="1.2" fill="#ffffff"/>` : ''}
      <!-- Brow Ridge -->
      <path d="${isOwl ? 'M34 33 L46 36 M62 33 L50 36' : 'M46 33 Q54 31 62 36'}" fill="none" stroke="${p.wing}" stroke-width="2.2" stroke-linecap="round" opacity="0.78"/>
      <!-- Hooked Raptor / Songbird Beak -->
      ${isOwl
        ? `<path d="M44 43 L52 43 L48 53 Z" fill="${p.beak}"/>`
        : `<path d="M62 38 C72 37, 79 42, 77 52 C74 47, 68 47, 61 48 Z" fill="${p.beak}"/><path d="M61 48 C66 49, 71 49, 73 46" fill="none" stroke="#5e3a0a" stroke-width="1.2" opacity="0.5"/>`
      }
      <!-- Subtle specular ring -->
      <circle cx="48" cy="48" r="42" fill="none" stroke="#ffffff" stroke-opacity="0.14" stroke-width="1"/>
    </svg>`;
  }

  /**
   * Opening Story Prologue shown on the welcome screen
   */
  const PROLOGUE = {
    eyebrow: 'A SKY-FLIGHT ADVENTURE',
    title: 'TRISTAN',
    subtitle: 'Chronicle of the Seven Sky Shards',
    text: 'When the fallen Storm Condor Vaelor shattered the Crown of the Sun-Wind, the Seven Skies fell silent and the bird clans drifted apart. Spread your wings as Tristan the Eagle — gather the lost Sky Shards, race rival birds, earn coins for sky-tailored gear, and unite the flocks before the last light fades.'
  };

  /**
   * 7 After-Level Animated Story Cutscenes (Chapters I–VII)
   * Played immediately upon clearing a realm's target orbs!
   */
  const CHAPTER_CUTSCENES = [
    // After Realm I: Sunlit Sanctuary
    {
      realmIndex: 0,
      chapterLabel: 'CHAPTER I · THE AWAKENING WING',
      shardName: 'Dawn Shard Restored',
      coinBonus: 35,
      cameraStyle: 'heroOrbit',
      beats: [
        {
          speaker: 'aurelia',
          text: 'Well flown, Tristan! The Dawn Shard sings again in your feathers — the first of seven pieces of the shattered Crown of the Sun-Wind.'
        },
        {
          speaker: 'tristan',
          text: 'I felt the whole kaleidoscope sky shimmer and sing when the last gem burst! Who broke the Crown, Elder Aurelia?'
        },
        {
          speaker: 'aurelia',
          text: 'Vaelor — once our proudest Storm Condor. Look toward the rainbow rift! His shadow has already fled into the Prism Dreamscape. Follow him, Tristan, and make allies along the way.'
        }
      ]
    },
    // After Realm II: Prism Dreamscape
    {
      realmIndex: 1,
      chapterLabel: 'CHAPTER II · ECHOES IN THE RAINBOW',
      shardName: 'Prism Shard Restored',
      coinBonus: 45,
      cameraStyle: 'dramaticSweep',
      beats: [
        {
          speaker: 'pip',
          text: 'Whoa, Tristan! Look inside the Prism Shard — the rainbow light trapped an old sky-memory!'
        },
        {
          speaker: 'aurelia',
          text: 'That is Vaelor as he used to be… soaring side by side with the golden flocks before the long silence came. Something broke his heart long before he broke the Crown.'
        },
        {
          speaker: 'tristan',
          text: 'Thunder is rolling past the horizon. Whatever Vaelor is hiding in Ashen Bastion, I am flying straight into the storm to find out.'
        }
      ]
    },
    // After Realm III: Ashen Bastion
    {
      realmIndex: 2,
      chapterLabel: 'CHAPTER III · FACE OF THE TEMPEST',
      shardName: 'Tempest Shard Restored',
      coinBonus: 55,
      cameraStyle: 'confrontation',
      beats: [
        {
          speaker: 'vaelor',
          text: 'So… a lone young eagle dares chase my lightning! Why mend a Crown for flocks who stopped flying together long ago?'
        },
        {
          speaker: 'tristan',
          text: 'They didn’t forget, Vaelor! Zephyr, Pip, Corvus — every bird I meet still longs for open skies. Hand back the remaining shards!'
        },
        {
          speaker: 'vaelor',
          text: 'Brave words for small wings. Follow me beyond the atmosphere to Saturnine Drift — let us see if your resolve survives the cold silence of the stars.'
        }
      ]
    },
    // After Realm IV: Saturnine Drift
    {
      realmIndex: 3,
      chapterLabel: 'CHAPTER IV · ACROSS THE SILENT RINGS',
      shardName: 'Orbit Shard Restored',
      coinBonus: 65,
      cameraStyle: 'heroOrbit',
      beats: [
        {
          speaker: 'nova',
          text: 'Incredible flying, Tristan! With the Orbit Shard awakened, the star-lanes between the realms are opening again!'
        },
        {
          speaker: 'tristan',
          text: 'Up here, so far from home, I finally understand why Vaelor grew bitter. Flying alone in the dark would chill any wing.'
        },
        {
          speaker: 'aurelia',
          text: 'Hold onto that compassion, Tristan. The fifth shard burns within the volcanic spires of Crimson Caldera — and Vaelor’s storm grows fiercer.'
        }
      ]
    },
    // After Realm V: Crimson Caldera
    {
      realmIndex: 4,
      chapterLabel: 'CHAPTER V · FORGED IN EMBER',
      shardName: 'Ember Shard Restored',
      coinBonus: 75,
      cameraStyle: 'dramaticSweep',
      beats: [
        {
          speaker: 'ignis',
          text: 'By the volcanic winds, you actually cooled the caldera sky! The Ember Shard glows brighter than any flame!'
        },
        {
          speaker: 'tristan',
          text: 'Five shards united… only two remain. Can you feel that pulse in the air, Ignis?'
        },
        {
          speaker: 'ignis',
          text: 'Every bird you raced and helped is answering your call! Spread word to the Abyssal Deep — when you reach the final sky, you will not fly alone!'
        }
      ]
    },
    // After Realm VI: Abyssal Deep
    {
      realmIndex: 5,
      chapterLabel: 'CHAPTER VI · SONG BENEATH THE WAVES',
      shardName: 'Tide Shard Restored',
      coinBonus: 85,
      cameraStyle: 'heroOrbit',
      beats: [
        {
          speaker: 'marina',
          text: 'Listen, Tristan… even the great whales are singing! The Tide Shard has awakened the sixth chord of the Crown.'
        },
        {
          speaker: 'aurelia',
          text: 'Above the clouds, the golden gate to Astral Infinite stands wide. Vaelor awaits beside the final Starlight Shard.'
        },
        {
          speaker: 'tristan',
          text: 'My wings are ready. One last flight — to heal the Seven Skies and bring Vaelor home.'
        }
      ]
    },
    // After Realm VII: Astral Infinite — GRAND STORY FINALE!
    {
      realmIndex: 6,
      chapterLabel: 'FINALE · THE CROWN OF THE SUN-WIND',
      shardName: 'All Seven Shards Reunited',
      coinBonus: 150,
      isFinale: true,
      cameraStyle: 'finaleAscent',
      beats: [
        {
          speaker: 'vaelor',
          text: 'You truly crossed all seven realms, Tristan… and you still stand before me with open wings. One eagle cannot hold the whole sky together!'
        },
        {
          speaker: 'tristan',
          text: 'Look behind me, Vaelor. I never came alone.'
        },
        {
          speaker: 'zephyr',
          text: 'Kaleidoscope Wonderland answers! And Pip, Corvus, Nova, Ignis, Marina, and Seraphina are right on our wingtips! The Seven Flocks fly as one again!'
        },
        {
          speaker: 'vaelor',
          text: '…I had forgotten how bright the sky looks when we share the wind. Forgive an old condor, Tristan. Take my last gust — reforge the Crown!'
        },
        {
          speaker: 'aurelia',
          text: 'Behold! The Crown of the Sun-Wind blazes whole once more! Across sunlit valleys, storms, stars, and seas, your name will soar forever — Tristan, Champion of the Seven Skies!'
        }
      ]
    }
  ];

  G.STORY_CHARACTERS = CHARACTERS;
  G.STORY_PROLOGUE = PROLOGUE;
  G.CHAPTER_CUTSCENES = CHAPTER_CUTSCENES;
  G.getCharacterPortraitSVG = getCharacterPortraitSVG;
})(window.GaleGame = window.GaleGame || {});
