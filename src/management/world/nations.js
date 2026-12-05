// National reference content for the World ledgers (Game Flow Bible v1.0, GF-005.01.01 to .08, approved content),
// and the Sundaran professional leagues (GF-005.02.04). Written canon only: nothing here is a playable record.
// Provisional competition and venue names stay in the national profiles; playable identities come from the career.
export const NATION_ORDER = Object.freeze(['N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8']);
export const SHORT = Object.freeze({N1: 'Northreach', N2: 'Frosthall', N3: 'Greenvale', N4: 'Ironhold', N5: 'Sundaran', N6: 'Karthen', N7: 'Velmora', N8: 'Zarashi'});
// Capital positions on the World map (percent of the map), for the Home and current-location markers.
export const MAP_POINT = Object.freeze({N1: [22.5, 32], N2: [42.5, 29.5], N3: [72.5, 28.5], N4: [18.5, 51], N5: [45.5, 55], N6: [64.5, 51.5], N7: [22.5, 81], N8: [58.5, 79]});
// Trophy glyphs from the approved trophy concepts (GF-005.02.02) until trophy art exists.
export const TROPHY = Object.freeze({N1: '&#9873;', N2: '&#9813;', N3: '&#127795;', N4: '&#9819;', N6: '&#9800;', N7: '&#10086;', N8: '&#9728;'});
export const CREST_COLOR = Object.freeze({N1: '#5b3a7a', N2: '#2f5d9a', N3: '#3f7a2a', N4: '#5a4a3a', N5: '#a61924', N6: '#b0471c', N7: '#2c4f6e', N8: '#c08a1c'});

export const NATIONS = Object.freeze({
  N1: {
    subtitle: 'A rugged confederation of six autonomous territories',
    ancestries: 'Humans, Orcs and Goliaths', government: 'High Moot; six autonomous territories', leader: 'First Marshal', centre: 'High Moot', language: 'Common Northreach',
    culture: 'A rugged confederation united by defense, territorial loyalty and competitive racing. Endurance, bravery, improvisation and physical competition: ovals, circuits, woodland and mountain rallies.',
    stock: ['Storm Elk (Hroven)', 'Massive highland elk with shaggy coats, broad antlers and sure-footed legs; racing antler spans are kept manageable.'],
    authority: 'Northreach Racing Council', championship: 'Six Banners Championship',
    atlas: [['Stonepeak Holds', 'Mountain endurance'], ['Hearthvale', 'Oval'], ['Ironmarch', 'Combat circuit'], ['Eastford Compact', 'Fast circuit'], ['Redgrass Reach', 'Rally'], ['Greywood Territory', 'Woodland circuit']],
  },
  N2: {
    subtitle: 'A prosperous shared kingdom of valleys and fortified towns', motto: 'Two Crowns. One Kingdom.',
    ancestries: 'Humans and Hill Dwarves', government: 'Twin Crown monarchy: the Crown of Vale and the Crown of Hearth', leader: 'The Two Crowns', centre: 'Highhall', language: 'Hallish',
    culture: 'A prosperous shared kingdom of agricultural valleys and fortified towns. Royal patronage, precise driving, dependable construction and professional preparation.',
    stock: ['Crown Boar (Brond)', 'Compact, muscular boar with a broad chest and powerful neck, prized in matched pairs for stability.'],
    authority: 'Twin Crown Racing Authority', championship: 'Twin Crown Classic',
    atlas: [['Highhall', 'Royal capital'], ['Keldhaven', 'Harbor oval'], ['Bronzegate', 'Technical circuits'], ['Wintermere', 'Seasonal festivals'], ['Frostspire', 'Endurance rally']],
  },
  N3: {
    subtitle: 'Fertile countryside, ancient woodland and independent civic communities',
    ancestries: 'Humans, Halflings and Forest Elves', government: 'Commonwealth Assembly', leader: 'First Speaker', centre: 'Willowbridge', language: 'Valean',
    culture: 'Fertile countryside, ancient woodland and independent civic communities. Festivals, river-city sport, skilled handling and adaptable driving. The fae are felt in its atmosphere and stories.',
    stock: ['Meadowstrider (Vellin)', 'A graceful, long-legged deer-like herbivore with a light draft frame, bred for agility and coordinated movement.'],
    authority: 'Commonwealth Turf Club', championship: 'Commonwealth Cup',
    atlas: [['Willowbridge', 'Urban circuit'], ['Goldmeadow', 'Festival oval'], ['Bramblewick', 'Festival races'], ['Alderbrook', 'Forest circuit'], ['Thornmere', 'Woodland rally']],
  },
  N4: {
    subtitle: 'A guild-dominated mountain civilization',
    ancestries: 'Mountain Dwarves, Gnomes and Humans', government: 'Grand Guild Council', leader: 'High Guildmaster', centre: 'Kharadun', language: 'Khardic',
    culture: 'A guild-dominated mountain civilization of engineering and metalworking. Independent Stables, supplier prestige and expertly prepared Turnouts.',
    stock: ['Racing Ram', 'Muscular draft rams with substantial horns, raised in specialized breeding lines.'],
    authority: 'Ironhold Racing Guild', championship: 'Iron Crown Championship',
    atlas: [['Kharadun', 'Iron Crown arena'], ['Brassgate', 'Technical circuit'], ['Deepforge', 'Combat circuit'], ['Stonepass', 'Endurance'], ['Coppervale', 'Oval and ram breeding']],
  },
  N5: {
    subtitle: 'The maritime racing capital of Erf', openStable: true,
    ancestries: 'Cosmopolitan, including Tortles and Sea Elves', government: 'League Assembly of autonomous cities', leader: 'First Consul', centre: 'Sundara', language: 'Sundari',
    culture: 'The maritime racing capital of Erf: international competitors, patrons, specialist suppliers and a professional hierarchy.',
    stock: ['Open Stable', 'No signature species. Imported stock keeps its origin and species; conditioning yards and bloodline exchanges serve every breed.'],
    authority: 'Sundaran Racing Commission', championship: 'Professional leagues: Grand League, Championship League, Challenge League',
    atlas: [['Sundara', 'Grand Hippodrome, Crownstone Arena'], ['Valcera', 'Harbor Circuit, Merchant’s Run'], ['Maravento', 'Sunspire Circuit, Festival Grounds'], ['Castriel', 'Technical Circuit, Proving Grounds'], ['Port Meridian', 'Crossroads, Coastal Run']],
    cups: 'Open Cup, Grand Hippodrome Trophy, Meridian International Cup, Founders’ Cup (provisional)',
  },
  N6: {
    subtitle: 'Five Great Hordes of pastoral and permanent communities',
    ancestries: 'Orcs and Goblins', government: 'Grand Moot; Horde Councils and Khans', leader: 'High Khan', centre: 'Karthagar', language: 'Karthenic',
    culture: 'Pastoral and permanent communities. Fierce inter-Horde racing, endurance, individual achievement, and famed handlers and Beasts.',
    stock: ['Grun’Jho and Dire Wolf', 'Grun’Jho: bear-like strength, bison bulk, curved horns, heavy mane and cloven hooves. Dire Wolf: a natural oversized canine of Goblin tradition.'],
    authority: 'Grand Racing Moot', championship: 'Grand Moot Championship (title unresolved)',
    atlas: [['Karthagar', 'Great Horn Arena oval'], ['Redmesa', 'Redstone Circuit'], ['Goruk', 'Thundergrass Run rally'], ['Blackford', 'Blackford Ring oval'], ['Dustbreak', 'Broken Road Rally']],
  },
  N7: {
    subtitle: 'A republic of civic service and disciplined preparation',
    ancestries: 'Dragonkin majority, Elven minority', government: 'Balanced Dual Authority: Republican Senate, Military Council, Consular Office', leader: 'Consular Office', centre: 'Valcoria', language: 'Velmoran',
    culture: 'Civic service, disciplined preparation, tactical judgment and professional racing; civilian teams are central.',
    stock: ['Velmoran Drake', 'A domesticated wingless draconic quadruped with scaled hide, strong limbs and a balancing tail.'],
    authority: 'Velmoran Racing Commission', championship: 'Republic Championship (provisional)',
    atlas: [['Valcoria', 'Republic Grand Arena'], ['Dravakar', 'Ironpass Circuit'], ['Selvarin', 'Selvaris Road Course'], ['Korvath', 'Frontier March Rally'], ['Aurelith', 'Aurelith Proving Grounds']],
  },
  N8: {
    subtitle: 'An ancient oasis civilization of stewardship and continuity',
    ancestries: 'High Elves', government: 'Hereditary monarchy: the Eternal Court and the Council of Continuance', leader: 'Zarathen', centre: 'Zarathiel Crown Oasis', language: 'Zarashi Elven',
    culture: 'An ancient oasis civilization of stewardship, scholarship and continuity: ceremonial courses, precision and desert endurance.',
    stock: ['Sunhorn (Saelor)', 'Muscular antelope-like draft stock with long legs, straight or gently swept horns and facial markings.'],
    authority: 'Royal Racing Authority of Zarashi', championship: 'Crown of Sands (Zaraveth)',
    atlas: [['Zarathiel', 'Crown Oasis Hippodrome'], ['Aeltharis', 'Sunstone Circuit'], ['Silaren', 'Singing Sands Trial'], ['Vaelisar', 'Vaelisar Canyon Circuit'], ['Thalorien', 'Thalorien March Run']],
  },
});

// Sundaran Racing Commission tiers (GF-005.02.04). Reference only: league play is not part of the game yet.
export const LEAGUES = Object.freeze([
  {id: 'grand', name: 'Grand League', chevrons: 3, trim: 'Gold', scope: 'Sundaran and selected Vaern rounds', text: 'The world elite. Opening and closing rounds in Sundaran, with international rounds elsewhere in Vaern.'},
  {id: 'championship', name: 'Championship League', chevrons: 2, trim: 'Silver', scope: 'Sundaran only', text: 'Established professionals racing a domestic Sundaran calendar.'},
  {id: 'challenge', name: 'Challenge League', chevrons: 1, trim: 'Bronze', scope: 'Sundaran only', text: 'Developing professionals and newcomers. The entry tier of the professional pyramid.'},
]);
export const LEAGUE_CONDITIONS = [
  'The Sundaran Racing Commission oversees three tiers under one sporting framework.',
  'Overseas competitors are welcome; there are no overseas league venues.',
  'Advancement is competitive: promotion and relegation, with no franchise protection or commercial licensing barriers.',
  'Standalone cups belong to Prestige Events and do not decide league advancement.',
  'International rounds do not count as a host nation’s Championship and do not open access to that nation.',
];
