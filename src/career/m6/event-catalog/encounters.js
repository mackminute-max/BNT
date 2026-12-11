// Location encounters: cards tied to a place in town (Market, Recruitment, Gambling Den) or to a
// nation. Codex brief X3 adds about 12 here. Format: docs/events-content-schema.md.
export const ENCOUNTER_CARDS = Object.freeze({
  ironholdRumble: {title: 'The Mountain Groans', nations: ['N4'], location: 'TS',
    text: 'The tunnel wardens say the cavern track is talking again: dust from the ceiling, cracks in the old supports. They can shore it before the next Series, for a price.',
    choices: [
      {label: 'Pay the wardens to shore the tunnels (120 Gold)', cost: 120, effects: [['status', 'race', 'setpiece.ironhold-collapse', -1, 1], ['favor', 'house', 3]],
        text: 'Fresh timber goes up under the worst of it. The cavern should hold, this time.'},
      {label: 'Let the mountain decide', effects: [['status', 'race', 'setpiece.ironhold-collapse', 1, 1], ['status', 'acclaim', 15, 1]],
        text: 'Word gets out that the roof may come down. The stands sell out.'},
      {label: 'Have your Fixer sell the warning to the Ring', requires: ['staff:Fixer'], effects: [['gold', 90], ['favor', 'ring', 3], ['favor', 'authority', -4], ['status', 'race', 'setpiece.ironhold-collapse', 1, 1]],
        text: 'The bookmakers shorten the odds on wrecks. Nobody shores anything.'},
    ]},
});
