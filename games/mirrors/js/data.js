(function () {
  'use strict';

  const TIME_CODES = [
    {
      id: 'past',
      label: 'Past',
      short: 'Faded',
      description: 'Looks faded, muted, and distant.'
    },
    {
      id: 'now',
      label: 'Present',
      short: 'Vivid & Loud',
      description: 'Vivid colors, lively motion, and fuller sound.'
    },
    {
      id: 'future',
      label: 'Future',
      short: 'Flickers Gently',
      description: 'Shimmers and flickers gently like a mirage.'
    },
    {
      id: 'dream',
      label: 'Dream',
      short: 'Impossible',
      description: 'Borrows any style above, but something inside is impossible.'
    }
  ];

  const LIVES = {
    mozart: {
      id: 'mozart',
      index: 0,
      label: 'Life I',
      shortName: 'Mozart',
      fullName: 'Wolfgang Amadeus Mozart',
      eraSummary: 'Vienna, 1791',
      epilogue:
        'A composer of incandescent operas and symphonies, alive with music beside Constanze in Vienna, 1791.',
      palette: {
        primary: 0x9f74ff,
        secondary: 0x3ed6c9,
        accent: 0xffcf70,
        voidA: [0.16, 0.08, 0.32],
        voidB: [0.06, 0.25, 0.34],
        voidC: [0.58, 0.22, 0.44]
      },
      stages: {
        1: {
          id: 1,
          key: 'who',
          title: 'Stage I · Who',
          shortTitle: 'Who',
          objective: 'Gather at least 7 of 9 impressions to discover what you do and who you love now.',
          minToAnswer: 7,
          questionTitle: 'Who am I?',
          questionSubtitle: 'Deduce from your Present impressions (beware faded past loves, friends, and impossible dreams).',
          rewardLabel: 'Your Name Returns',
          rewardValue: 'Wolfgang Amadeus Mozart',
          rewardText:
            'The wet ink of your symphonies and the warmth of Constanze’s hand restore your name across the glass: Wolfgang Amadeus Mozart.',
          fields: [
            {
              key: 'occupation',
              label: 'What do I do?',
              options: ['Composer', 'Clockmaker', 'Portrait Painter', 'Stage Actor', 'Astronomer'],
              answer: 'Composer'
            },
            {
              key: 'love',
              label: 'Who do I love now?',
              options: [
                'Constanze',
                'Aloysia',
                'Joseph Haydn',
                'Emanuel Schikaneder',
                'Countess Aurelia'
              ],
              answer: 'Constanze'
            }
          ],
          impressions: [
            {
              id: 'm1_1',
              title: 'Midnight Fortepiano',
              category: 'now',
              style: 'now',
              diorama: 'mozart_fortepiano',
              text: 'Wet ink glistens on a freshly written symphony score across the fortepiano. Beside the candlesticks sits a golden wedding band and a ribboned note: "To my heart — Constanze."',
              impossibility: null
            },
            {
              id: 'm1_2',
              title: 'Duet by Candlelight',
              category: 'now',
              style: 'now',
              diorama: 'mozart_candle_desk',
              text: 'Between writing lively melodies for the orchestra, a feathered quill rests beside two warm teacups and an open miniature locket engraved "CONSTANZE" among fresh crimson roses.',
              impossibility: null
            },
            {
              id: 'm1_3',
              title: 'The Singing Hearth',
              category: 'now',
              style: 'now',
              diorama: 'mozart_hearth',
              text: 'Violin and cello lean beside an open opera score by a crackling tiled stove. Two intertwined wedding rings rest on a velvet folio inscribed "For My Wife, Constanze."',
              impossibility: null
            },
            {
              id: 'm1_4',
              title: 'The Unanswered Aria',
              category: 'past',
              style: 'past',
              diorama: 'mozart_aloysia',
              text: 'Beside a dusty vanity mirror and a wilted pale rose lies a tied parchment aria marked "For Aloysia." My young heart once ached for her before she wed another.',
              impossibility: null
            },
            {
              id: 'm1_5',
              title: 'Quartet at Dusk',
              category: 'past',
              style: 'past',
              diorama: 'mozart_haydn',
              text: 'Four antique violins ring a shared wooden stand bearing a calling card: "Joseph Haydn." Hours slip by trading witty melodies with my dear older friend and fellow craftsman.',
              impossibility: null
            },
            {
              id: 'm1_6',
              title: 'The Curtain Call',
              category: 'future',
              style: 'future',
              diorama: 'mozart_schikaneder',
              text: 'Beneath glowing stage lanterns, painted masks and a plumed hat wait beside a playbill for my boisterous theatre friend and stage actor, Emanuel Schikaneder.',
              impossibility: null
            },
            {
              id: 'm1_7',
              title: 'The Marble Laurels',
              category: 'future',
              style: 'future',
              diorama: 'mozart_bust',
              text: 'A laurel-crowned marble bust and golden lyre stand in a hushed gallery plaque-marked "MASTER OF SYMPHONIES," awaiting concert halls of listeners yet unborn.',
              impossibility: null
            },
            {
              id: 'm1_8',
              title: 'The Clockmaker’s Countess',
              category: 'dream',
              style: 'now',
              diorama: 'mozart_dream_clockmaker',
              text: 'In this bright, noisy workshop I assemble golden pendulums as a master clockmaker for Countess Aurelia, whose portrait gleams beside the tall timepiece.',
              impossibility: 'Workbench and grandfather clock float upside-down, water droplets rise upward, and the clock has 15 hours spinning backwards.'
            },
            {
              id: 'm1_9',
              title: 'The Attic Atelier',
              category: 'dream',
              style: 'past',
              diorama: 'mozart_dream_atelier',
              text: 'In a quiet attic studio filled with paint palettes and a brass telescope, I paint celestial portraits and chart distant silver worlds as an astronomer.',
              impossibility: 'A glowing fish swims through mid-air around the easel while the painter’s chair floats sideways and brushes orbit a hovering moon.'
            }
          ]
        },
        2: {
          id: 2,
          key: 'whenwhere',
          title: 'Stage II · When & Where',
          shortTitle: 'When & Where',
          objective: 'Gather at least 7 of 9 impressions to uncover your city and year from landmarks and dated objects.',
          minToAnswer: 7,
          questionTitle: 'When and where am I now?',
          questionSubtitle: 'Read the landmarks and dated objects carefully — separate vivid Present from faded Past, flickering Future, and impossible Dreams.',
          rewardLabel: 'Your Place & Hour Restored',
          rewardValue: 'Vienna, 1791',
          rewardText:
            'Beneath St. Stephen’s diamond-tiled spire in the autumn of 1791, the walls of Vienna ring with your music. Only one passage remains.',
          fields: [
            {
              key: 'city',
              label: 'What city am I in now?',
              options: ['Vienna', 'Salzburg', 'Prague', 'Venice', 'Paris'],
              answer: 'Vienna'
            },
            {
              key: 'year',
              label: 'What year is it now?',
              options: ['1779', '1787', '1791', '1795', '1891'],
              answer: '1791'
            }
          ],
          impressions: [
            {
              id: 'm2_1',
              title: 'Spire of the Tiled Roof',
              category: 'now',
              style: 'now',
              diorama: 'mozart_vienna_spire',
              text: 'A towering Gothic stone spire rises above its famous diamond-tiled roof. Below the glowing cobblestones stands an iron street marker and a crisp wall calendar.',
              impossibility: null
            },
            {
              id: 'm2_2',
              title: 'The Golden Flute Playbill',
              category: 'now',
              style: 'now',
              diorama: 'mozart_vienna_playbill',
              text: 'Outside a warm lantern-lit opera booth, a gilded flute rests on crimson velvet beside freshly minted silver coins and a bold premiere poster.',
              impossibility: null
            },
            {
              id: 'm2_3',
              title: 'Danube Postmark',
              category: 'now',
              style: 'now',
              diorama: 'mozart_vienna_postmark',
              text: 'An arched stone bridge crosses the blue river beyond the study window. On the desk, a red wax-sealed letter and open household ledger gleam with fresh ink.',
              impossibility: null
            },
            {
              id: 'm2_4',
              title: 'Fortress on the Cliff',
              category: 'past',
              style: 'past',
              diorama: 'mozart_salzburg',
              text: 'A white cliff-top fortress overlooks alpine roofs. At its foot sits a worn leather travel trunk bearing a faded luggage pass and a stopped pocket watch.',
              impossibility: null
            },
            {
              id: 'm2_5',
              title: 'Bridge of Statues',
              category: 'past',
              style: 'past',
              diorama: 'mozart_prague',
              text: 'Dark silhouette statues line a misty Gothic stone bridge over quiet water. A folded velvet cloak rests beside a creased opera ticket stub.',
              impossibility: null
            },
            {
              id: 'm2_6',
              title: 'The Centenary Statue',
              category: 'future',
              style: 'future',
              diorama: 'mozart_vienna_1891',
              text: 'Wreaths gather around a grand park monument lit by strange tall streetlamps. A bronze tablet at the base commemorates a full hundred years.',
              impossibility: null
            },
            {
              id: 'm2_7',
              title: 'The Spinning Brass Horn',
              category: 'future',
              style: 'future',
              diorama: 'mozart_gramophone',
              text: 'In a shimmering crystal balcony, music pours from a gleaming brass horn spinning a black disc without a single musician in sight.',
              impossibility: null
            },
            {
              id: 'm2_8',
              title: 'Canals of the Festival',
              category: 'dream',
              style: 'now',
              diorama: 'mozart_dream_venice',
              text: 'Bright festival lanterns illuminate Venetian marble arches, a gilded carnival mask, and a proud banner proclaiming Venice, 1791.',
              impossibility: 'The blue canal arches upside-down overhead with an inverted gondola floating in mid-air above detached stone pillars.'
            },
            {
              id: 'm2_9',
              title: 'Winter Boulevard',
              category: 'dream',
              style: 'future',
              diorama: 'mozart_dream_paris',
              text: 'A grand stone triumphal arch rises over a Parisian boulevard beside a tall signpost and streetlamp marked Paris, 1795.',
              impossibility: 'Snowflakes drift straight upward into an upside-down floating streetlamp while a 15-hour clock hovers sideways turning backwards.'
            }
          ]
        },
        3: {
          id: 3,
          key: 'enlightenment',
          title: 'Stage III · Enlightenment',
          shortTitle: 'Enlightenment',
          objective: 'No mushrooms remain. The two black holes grow while you look at them — keep your gaze ahead and fly through the distant golden ring.',
          minToAnswer: 0,
          impressions: []
        }
      }
    },

    ada: {
      id: 'ada',
      index: 1,
      label: 'Life II',
      shortName: 'Ada Lovelace',
      fullName: 'Ada Lovelace',
      eraSummary: 'London, 1843',
      epilogue:
        'A visionary mathematician weaving the first algorithms for the Analytical Engine beside William in London, 1843.',
      palette: {
        primary: 0x4ca8ff,
        secondary: 0xe87cc6,
        accent: 0xffd775,
        voidA: [0.08, 0.14, 0.34],
        voidB: [0.28, 0.1, 0.36],
        voidC: [0.1, 0.36, 0.42]
      },
      stages: {
        1: {
          id: 1,
          key: 'who',
          title: 'Stage I · Who',
          shortTitle: 'Who',
          objective: 'Gather at least 7 of 9 impressions to discover what you do and who you love now.',
          minToAnswer: 7,
          questionTitle: 'Who am I?',
          questionSubtitle: 'Deduce from your Present impressions (beware faded past loves, friends, and impossible dreams).',
          rewardLabel: 'Your Name Returns',
          rewardValue: 'Ada Lovelace',
          rewardText:
            'Your woven algorithms of brass and symbol, and William’s steady devotion, restore your name across the glass: Ada Lovelace.',
          fields: [
            {
              key: 'occupation',
              label: 'What do I do?',
              options: ['Mathematician', 'Botanist', 'Harpist', 'Clockmaker', 'Steamship Captain'],
              answer: 'Mathematician'
            },
            {
              key: 'love',
              label: 'Who do I love now?',
              options: [
                'William',
                'Julian',
                'Charles Babbage',
                'Mary Somerville',
                'Viscount Orion'
              ],
              answer: 'William'
            }
          ],
          impressions: [
            {
              id: 'a1_1',
              title: 'The Brass Engine & Signet',
              category: 'now',
              style: 'now',
              diorama: 'ada_engine',
              text: 'Tall columns of interlocking brass gears and strung punched cards gleam beside algebraic tables. Next to the inkwell sits a gold ring and a warm letter: "My Dearest — William."',
              impossibility: null
            },
            {
              id: 'a1_2',
              title: 'Equations by the Hearth',
              category: 'now',
              style: 'now',
              diorama: 'ada_slate',
              text: 'Fresh chalk equations and stepped algorithmic loops cover the study slate beside brass calipers, steaming teacups, blooming gardenias, and a framed miniature engraved "WILLIAM."',
              impossibility: null
            },
            {
              id: 'a1_3',
              title: 'The Algorithm Folio',
              category: 'now',
              style: 'now',
              diorama: 'ada_folio',
              text: 'Numbered calculation sheets marked "NOTE G — ALGORITHM" crowd the mahogany drafting desk beside a wedding band resting on an open diary: "Evening walk with my husband William."',
              impossibility: null
            },
            {
              id: 'a1_4',
              title: 'Locked Drawer of Youth',
              category: 'past',
              style: 'past',
              diorama: 'ada_julian',
              text: 'A dusty cedar writing box stands half-open beside a quiet wooden harp and dried violets, hiding a faded youthful love note signed "Julian." That reckless season ended long ago.',
              impossibility: null
            },
            {
              id: 'a1_5',
              title: 'Astronomy Tea with Mary',
              category: 'past',
              style: 'past',
              diorama: 'ada_mary',
              text: 'Two porcelain cups rest beside a tarnished celestial globe, pressed ferns, and a calling card: "Mentor & Friend: Mary Somerville," who kindled my love of geometry.',
              impossibility: null
            },
            {
              id: 'a1_6',
              title: 'The Inventor’s Blueprints',
              category: 'future',
              style: 'future',
              diorama: 'ada_babbage',
              text: 'A cluttered workshop bench of brass cogwheel towers, top hat, and rolled blueprints bears a gleaming plate: "Collaborator & Friend: Charles Babbage." A lifelong alliance of minds, never a romance.',
              impossibility: null
            },
            {
              id: 'a1_7',
              title: 'Looms of Pure Light',
              category: 'future',
              style: 'future',
              diorama: 'ada_future_light',
              text: 'Punched cards dissolve into streams of shimmering binary light above a library plaque: "FIRST PROGRAMMER" — machines of the coming century weaving music and art from pure mathematics.',
              impossibility: null
            },
            {
              id: 'a1_8',
              title: 'The Glass Conservatory',
              category: 'dream',
              style: 'now',
              diorama: 'ada_dream_botanist',
              text: 'In a vivid sunlit conservatory I catalogue glowing orchids as a royal botanist, pausing beside a gilt ballroom card inscribed "Viscount Orion."',
              impossibility: 'An ornate chandelier sits upside-down on the floor, marble columns twist sideways in mid-air, and teacups orbit above a floating archway.'
            },
            {
              id: 'a1_9',
              title: 'Helm of the Brass Vessel',
              category: 'dream',
              style: 'future',
              diorama: 'ada_dream_ship',
              text: 'My hand turns a brass ship’s wheel beside a clockwork compass and iron steamship model, charting wide horizons as a steamship captain.',
              impossibility: 'The iron steamship sails upside-down through floating violet clouds while anchor chains rise straight up and glowing fish swim through the air.'
            }
          ]
        },
        2: {
          id: 2,
          key: 'whenwhere',
          title: 'Stage II · When & Where',
          shortTitle: 'When & Where',
          objective: 'Gather at least 7 of 9 impressions to uncover your city and year from landmarks and dated objects.',
          minToAnswer: 7,
          questionTitle: 'When and where am I now?',
          questionSubtitle: 'Inspect the landmarks and dated prints — separate vivid Present from faded Past, flickering Future, and impossible Dreams.',
          rewardLabel: 'Your Place & Hour Restored',
          rewardValue: 'London, 1843',
          rewardText:
            'Beneath St. Paul’s white dome and the warm gas lamps of London, 1843, your published notes shine bright. One final flight awaits.',
          fields: [
            {
              key: 'city',
              label: 'What city am I in now?',
              options: ['London', 'Nottingham', 'Edinburgh', 'Paris', 'Cambridge'],
              answer: 'London'
            },
            {
              key: 'year',
              label: 'What year is it now?',
              options: ['1828', '1835', '1843', '1860', '1943'],
              answer: '1843'
            }
          ],
          impressions: [
            {
              id: 'a2_1',
              title: 'Dome Above the Thames',
              category: 'now',
              style: 'now',
              diorama: 'ada_london_dome',
              text: 'A grand white stone cathedral dome rises above an arched river bridge and a glowing black-iron gas streetlamp. Beside the curb lies a crisp evening broadsheet.',
              impossibility: null
            },
            {
              id: 'a2_2',
              title: 'Scientific Memoirs Press',
              category: 'now',
              style: 'now',
              diorama: 'ada_london_memoirs',
              text: 'A freshly printed leather-bound scientific journal lies open beneath a brass magnifying glass and stacked gleaming silver shillings.',
              impossibility: null
            },
            {
              id: 'a2_3',
              title: 'Square of Iron Railings',
              category: 'now',
              style: 'now',
              diorama: 'ada_london_townhouse',
              text: 'Black wrought-iron railings frame a red-brick townhouse stoop and gleaming carriage wheel beside a polished brass nameplate and open crimson pocket almanac.',
              impossibility: null
            },
            {
              id: 'a2_4',
              title: 'The Winged Sketchbook',
              category: 'past',
              style: 'past',
              diorama: 'ada_nottingham',
              text: 'An ivy-draped stone abbey arch and old oak shade a child’s wooden desk covered in feathered flying-machine drawings and a dusty dated sketchbook.',
              impossibility: null
            },
            {
              id: 'a2_5',
              title: 'Castle on Dark Rock',
              category: 'past',
              style: 'past',
              diorama: 'ada_edinburgh',
              text: 'Cool northern mist wraps a stone fortress atop craggy granite rock. A folded tartan travel shawl rests over a leather valise with an old coach ticket.',
              impossibility: null
            },
            {
              id: 'a2_6',
              title: 'The Centenary Relays',
              category: 'future',
              style: 'future',
              diorama: 'ada_london_1943',
              text: 'A towering steel-and-glass cabinet hums with warm glowing vacuum tubes above a brushed bronze plaque celebrating a century since your mathematical notes.',
              impossibility: null
            },
            {
              id: 'a2_7',
              title: 'The Oscilloscope Courtyard',
              category: 'future',
              style: 'future',
              diorama: 'ada_cambridge_1943',
              text: 'Beneath a Gothic university stone arch, a glowing glass waveform traces clean green sine curves beside an engraved college stone marker.',
              impossibility: null
            },
            {
              id: 'a2_8',
              title: 'The Gilded Salon',
              category: 'dream',
              style: 'now',
              diorama: 'ada_dream_paris',
              text: 'Sunlit French arches frame ornate salon mirrors and a crisp embossed gilt invitation reading Paris, 1843.',
              impossibility: 'A brass steam locomotive orbits upside-down around an inverted chandelier while stone cafe tables float sideways in mid-air.'
            },
            {
              id: 'a2_9',
              title: 'The Winter Glasshouse',
              category: 'dream',
              style: 'past',
              diorama: 'ada_dream_glasshouse',
              text: 'Quiet winter light filters across the iron dome of a London greenhouse beside an antique pendulum clock and a weathered brass plaque marked 1860.',
              impossibility: 'Snowflakes drift straight upward through the glass roof, potted ferns grow upside-down from hovering stones, and the 15-hour clock spins backwards.'
            }
          ]
        },
        3: {
          id: 3,
          key: 'enlightenment',
          title: 'Stage III · Enlightenment',
          shortTitle: 'Enlightenment',
          objective: 'No mushrooms remain. The two black holes grow while you look at them — keep your gaze ahead and fly through the distant golden ring.',
          minToAnswer: 0,
          impressions: []
        }
      }
    }
  };

  const LIFE_ORDER = ['mozart', 'ada'];

  function getLife(lifeId) {
    return LIVES[lifeId] || LIVES.mozart;
  }

  function getStage(lifeId, stageNum) {
    const life = getLife(lifeId);
    return life.stages[stageNum] || life.stages[1];
  }

  function getNextLifeId(lifeId) {
    const idx = LIFE_ORDER.indexOf(lifeId);
    return LIFE_ORDER[(idx + 1) % LIFE_ORDER.length];
  }

  const api = {
    TIME_CODES,
    LIVES,
    LIFE_ORDER,
    getLife,
    getStage,
    getNextLifeId
  };

  if (typeof window !== 'undefined') {
    window.MirrorsData = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
