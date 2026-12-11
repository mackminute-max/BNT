// Consequence cards: drawn only when something real happened in the Series that just closed
// (a death, a wreck, a win). They take the closure slot ahead of ordinary cards.
// Codex brief X2 adds about 12 here. Format: docs/events-content-schema.md.
export const CONSEQUENCE_CARDS = Object.freeze({
  emptySeat: {title: 'The Empty Seat', when: 'driverDied', rival: 'culprit', location: 'RES',
    text: '{fallen} did not come home. The crew sits in silence around the cold forge, and every one of them is looking at you.',
    choices: [
      {label: 'Bury them with full honours (150 Gold)', cost: 150, effects: [['status', 'nerve', 8, 1], ['rep', 3], ['favor', 'house', 4]],
        text: 'Half the town walks behind the bier. Your crew grieves, but they grieve together.'},
      {label: 'Swear vengeance on {team}', requires: ['rival'], effects: [['grudge', 2], ['status', 'nerve', 4, 1], ['rep', 2]],
        text: 'Your drivers paint {fallen}’s name on every chariot. {team} hears about it before nightfall.'},
      {label: 'A quiet burial, then back to work', effects: [['rep', -4], ['status', 'nerve', 15, 1]],
        text: 'The crew notices how quickly you moved on. Nobody says it out loud.'},
    ]},
});
