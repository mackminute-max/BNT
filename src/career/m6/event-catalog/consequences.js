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
  namesOnTheWall: {
    title: 'Names on the Wall', location: 'RES', when: 'driverDied', rival: 'culprit',
    requires: ['facility:hall', 'driver'],
    text: "The hall is full. The surviving drivers have written {fallen} on the wall where the next Series entries usually go. They are waiting to see what you put underneath.",
    choices: [
      {label: 'Pay for a public funeral (145 Gold)', cost: 145,
        effects: [['status', 'nerve', 5, 1], ['rep', 5]],
        text: "The crew carries the bier. After the burial, they come back together to write their names below the one on the wall."},
      {label: 'Name {team} in the funeral address', requires: ['rival'],
        effects: [['grudge', 2], ['status', 'nerve', 9, 2], ['rep', 2]],
        text: "The mourners repeat the name until it reaches the gates. A wreath comes back from {team} with the ribbon cut."},
      {label: 'Post the next entries over the name',
        effects: [['rep', -5], ['status', 'nerve', 17, 2]],
        text: "The hall empties before the ink dries. The paper has been pulled down by morning."},
    ],
  },
  emptyHalter: {
    title: 'The Empty Halter', location: 'RES', when: 'beastDied',
    text: "The beast that fell is under a tarp. The rendering cart waits at the gate. The handlers have laid the empty halter beside the body.",
    choices: [
      {label: 'Buy a burial plot and a cart (100 Gold)', cost: 100, effects: [['rep', 3]],
        text: "The handlers lower the body themselves. They hang the halter on the gate when they get back."},
      {label: 'Sign the rendering slip', effects: [['gold', 65], ['offer', 'beast', 15], ['status', 'endurance', 12, 2]],
        text: "The buyer makes an introduction to a breeder. Your handlers work short shifts for weeks, and the next beasts come to the line undertrained."},
    ],
  },
  brokenChariotSalvage: {
    title: 'The Broken Chariot', location: 'RES', when: 'chariotDestroyed',
    text: "The wreck comes home on a sledge. The frame is gone. A salvage buyer puts his thumb on the axle and offers cash if you leave your colors on the broken boards.",
    choices: [
      {label: 'Pay a smith to strip the useful iron (55 Gold)', cost: 55,
        effects: [['item', 'gear', 'repair', 2], ['offer', 'chariot', 20]],
        text: "The smith turns what can be saved into repair stock and credits the remaining iron against a replacement."},
      {label: 'Sell the wreck with its colors showing', effects: [['gold', 90], ['status', 'acclaim', -18, 2]],
        text: "The frame goes on display by the main road. From the front, the name of your stable is still legible."},
    ],
  },
  surgeonsVerdict: {
    title: "The Surgeon's Verdict", location: 'RES', when: 'driverInjured', requires: ['injuredDriver'],
    text: "The surgeon sets the injured driver's medical bill beside the entry ledger. The driver asks you to open the ledger first.",
    choices: [
      {label: 'Pay for a watch at the bedside (110 Gold)', cost: 110,
        effects: [['item', 'gear', 'salve', 2], ['status', 'nerve', -9, 2]],
        text: "The surgeon leaves dressings and a watch schedule. The crew takes the shifts in pairs."},
      {label: 'Pay for recovery out of future purses', effects: [['status', 'purse', -23, 2], ['offer', 'service', 25]],
        text: "The surgeon agrees to a lower rate. The collector writes down the next two Series before leaving the bedside."},
      {label: 'Tell the driver to train through it', effects: [['drivers', -12], ['status', 'nerve', 14, 2]],
        text: "The driver insists on joining the drills. Everyone else has to watch them try."},
    ],
  },
  withdrawnColors: {
    title: 'The Withdrawn Colors', location: 'RES', when: 'withdrew',
    text: "Your colors have been taken down early. The crowd saw the Turnout leave. Now a steward wants a statement to read over the empty place on the line.",
    choices: [
      {label: 'Buy back the stand tickets (90 Gold)', cost: 90, effects: [['status', 'nerve', -7, 1]],
        text: "The steward reads your statement over the sound of coins being counted back into people's hands."},
      {label: 'Let the steward read the bare withdrawal', effects: [['status', 'acclaim', -20, 2], ['status', 'purse', -10, 1]],
        text: "There is one line in the statement. There are five different stories by the time it reaches the market."},
    ],
  },
  wreckWitness: {
    title: 'A Witness to the Wreck', location: 'RES', when: 'wreckedByRival', rival: 'culprit', requires: ['rival'],
    text: "A marshal saw {team} wreck your Turnout. The marshal will put a name to the account if you come to the hearing and put yours beside it.",
    choices: [
      {label: 'Take the stand against {team}', effects: [['grudge', 2]], risk: {chance: 65,
        win: [['rivalOut'], ['rep', 4]], winText: "The tribunal benches {driver}. The rival crew waits outside to see who comes out with you.",
        lose: [['status', 'acclaim', -18, 2]], loseText: "The panel calls the evidence insufficient. {team} has the verdict read at every gate."}},
      {label: 'Tear up the summons and walk away', effects: [['rivalForm', 2], ['status', 'purse', -14, 1]],
        text: "{team} calls your silence an admission. A backer takes their money to the stable with the louder account."},
    ],
  },
  disappointedBacker: {
    title: 'The Disappointed Backer', location: 'RES', when: 'lastPlace',
    text: "A backer has brought the original pledge to the stables. They lay it on a barrel and ask which of you is going to tell the crew that the money is gone.",
    choices: [
      {label: 'Buy back the pledge now (105 Gold)', cost: 105, effects: [['status', 'nerve', -7, 1]],
        text: "The backer leaves with the Gold. You take the torn pledge to the crew and tell them what it cost."},
      {label: 'Sign over a share of the next purses', effects: [['gold', 70], ['status', 'purse', -25, 3]],
        text: "The backer advances just enough to quiet the yard. Their clerk copies the Series calendar before leaving."},
    ],
  },
  publicRematch: {
    title: 'The Public Rematch', location: 'RES', when: 'wreckedByRival', rival: 'culprit', requires: ['rival'],
    text: "A bill with the wreck drawn on it is pasted over the official standings. Below it, {team} asks whether you have the nerve to meet them again.",
    choices: [
      {label: 'Sign the challenge in public', effects: [['grudge', 2], ['status', 'purse', 16, 1], ['status', 'nerve', 10, 2]],
        text: "Backers raise their pledges as you sign. Copies go to {team} before the ink on yours has dried."},
      {label: 'Pull down the bill in front of the crowd', effects: [['rep', -4], ['status', 'acclaim', -16, 2]],
        text: "The crowd lets you tear it down. Someone reads the challenge aloud from memory."},
    ],
  },
  firstWinBread: {
    title: 'The First Win', location: 'RES', when: 'firstWin', weight: 5,
    text: "The stable has never had a winning purse to divide before. The crew stands around it while a merchant waits to buy the sole right to print your first victory.",
    choices: [
      {label: 'Split the purse in front of the crew (120 Gold)', cost: 120, effects: [['status', 'nerve', -12, 2], ['rep', 4]],
        text: "The crew counts out each share, including those for the people who never stood on the line."},
      {label: 'Sell the victory to the merchant', effects: [['gold', 115], ['status', 'nerve', 13, 2], ['status', 'acclaim', -14, 2]],
        text: "The handbills show the merchant in the place where the crew expected to see themselves."},
    ],
  },
  lastThroughGate: {
    title: 'Last Through the Gate', location: 'RES', when: 'lastPlace',
    text: "The announcer reads the winning names twice. The crew has to walk home with yours still written at the bottom of the board.",
    choices: [
      {label: 'Pay the training ground to open before dawn (65 Gold)', cost: 65,
        effects: [['status', 'nerve', -10, 2]],
        text: "The crew starts before the crowd is out of bed. At dawn, for once, the noise of the drills is all they hear."},
      {label: 'Hang the standings at the stable gate', effects: [['status', 'nerve', 11, 2], ['rep', 3]],
        text: "People respect you for leaving the board up. The crew has to pass it twice a day."},
    ],
  },
  ironholdDust: {
    title: 'Under Ironhold', location: 'RES', when: 'setpiece:ironhold-collapse', nations: ['N4'],
    text: "Dust from the collapse still coats the returning crews. Ironhold's pit foreman asks for timber before anyone goes below to inspect the broken gallery.",
    choices: [
      {label: 'Fund the shoring crew (120 Gold)', cost: 120,
        effects: [['status', 'race', 'setpiece.ironhold-collapse', -1, 1], ['status', 'nerve', -8, 1]],
        text: "The foreman marks the bad gallery and stacks new timbers at the mouth. Your crew watches the first shift go in."},
      {label: 'Put the account before the public', effects: [['status', 'purse', -17, 2], ['rep', 4]],
        text: "You post the crews' account at the gate. The backers whose names are on the old inspection take their money down."},
    ],
  },
  victoryLien: {
    title: 'The Price of the Procession', location: 'RES', when: 'won',
    text: "The winning purse is still sealed when the town asks for a victory procession on credit. The treasurer will fund it today if your next purses cover the bill.",
    choices: [
      {label: 'Put the procession on the stable account', effects: [['status', 'purse', -17, 2], ['status', 'acclaim', 18, 2]],
        text: "The town keeps the lamps burning to see you pass. The treasurer sends the bill to the gate before sunrise."},
      {label: 'Take the purse home under guard (55 Gold)', cost: 55, effects: [['status', 'acclaim', -12, 1]],
        text: "The guards carry the purse between shuttered stalls. The decorators had already strung your colors across the street."},
    ],
  },
});
