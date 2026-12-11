// The 28 original Trackside Events (Phase 4), kept as they were. Events v2 added a location badge
// and eligibility guards (`requires`) so a card is never drawn without a target. `legacy: true`
// exempts them from the v2 rule that every choice must cost something.
// Card format: docs/events-content-schema.md.
export const LEGACY_CARDS = Object.freeze({
  fixer: {legacy: true, location: 'GD', requires: ['rival'], title: 'The Fixer', rival: true, text: 'A man in a good coat finds you behind the stands. For a price, {rival} will have a very bad week before your next meeting.', choices: [
    {label: 'Pay him (150 Gold)', cost: 150, risk: {chance: 70, win: [['rivalOut'], ['grudge', 1]], winText: 'Word comes that {driver} slipped on a stable stair. They will sit out the next Series.', lose: [['favor', 'authority', -20], ['rep', -5]], loseText: 'The man was an Authority informer. Your name is on a list now.'}},
    {label: 'Send him away', effects: [['favor', 'authority', 3]], text: 'He shrugs and walks off toward the {team} stables.'},
    {label: 'Report him to the stewards', effects: [['favor', 'authority', 6], ['favor', 'ring', -6]], text: 'The stewards thank you. The Ring will not.'}]},
  quack: {legacy: true, location: 'HS', requires: ['driver'], title: 'The Quack Healer', text: 'A traveling healer swears his green tonic will put fire back in your drivers.', choices: [
    {label: 'Buy the tonic (60 Gold)', cost: 60, risk: {chance: 50, win: [['drivers', 20]], winText: 'Astonishingly, it works. Your drivers feel ten years younger.', lose: [['injure', 'driver', 'Minor']], loseText: 'One of your drivers spends the night groaning. It was mostly turpentine.'}},
    {label: 'Run him off', text: 'He curses your stable in three languages and leaves.'}]},
  wild: {legacy: true, location: 'HS', requires: ['beast'], title: 'Beast Gone Wild', text: 'One of your beasts has smashed its stall and is loose in the yard, kicking anything that moves.', choices: [
    {label: 'Calm it yourself', risk: {chance: 60, win: [['rep', 2]], winText: 'You talk it down. The stable hands are impressed.', lose: [['injure', 'driver', 'Minor']], loseText: 'It calms down eventually, after flattening one of your drivers.'}},
    {label: 'Pay a handler (80 Gold)', cost: 80, text: 'The handler has it back in its stall in minutes.'},
    {label: 'Let it run itself out', effects: [['beasts', -15], ['rep', 2]], text: 'It runs through the market and the town talks of nothing else. Your beasts are rattled.'}]},
  sponsorBlood: {legacy: true, location: 'HS', requires: ['rival'], title: 'A Sponsor Wants Blood', rival: true, text: 'A wealthy sponsor will pay handsomely if you make an example of {team}. Publicly. Loudly.', choices: [
    {label: 'Take the money', effects: [['gold', 250], ['favor', 'authority', -8], ['grudge', 1]], text: 'The Gold is real. So is the look {driver} gives you at the next weigh-in.'},
    {label: 'Decline', effects: [['favor', 'authority', 2]], text: 'The sponsor finds someone less fussy.'}]},
  brawl: {legacy: true, location: 'TS', requires: [], title: 'Brawl in the Stands', text: 'Fans wearing your colours started a brawl. The constables want someone to pay for the benches.', choices: [
    {label: 'Pay the damages (100 Gold)', cost: 100, effects: [['favor', 'authority', 3]], text: 'The benches are mended and the stewards are pleased.'},
    {label: 'Claim them proudly', effects: [['rep', 4], ['favor', 'authority', -6]], text: 'The crowd loves you. The stewards do not.'}]},
  taunt: {legacy: true, location: 'TS', requires: ['rival'], title: 'A Rival’s Taunt', rival: true, text: '{driver} of {team} tells a tavern full of people that your stable races like old men on donkeys.', choices: [
    {label: 'Answer in kind', effects: [['grudge', 1], ['rep', 3]], text: 'Your reply is quoted all over town. {team} is not laughing.'},
    {label: 'Ignore it', text: 'You let your racing do the talking.'},
    {label: 'Buy them a drink', effects: [['grudge', -1], ['rep', -2]], text: 'Some call it gracious. Some call it soft.'}]},
  tip: {legacy: true, location: 'GD', requires: [], title: 'The Gambler’s Tip', text: 'A sweaty man swears he knows how tomorrow’s card will finish. Fifty Gold for the name.', choices: [
    {label: 'Pay for the tip (50 Gold)', cost: 50, risk: {chance: 40, win: [['gold', 200], ['favor', 'ring', 2]], winText: 'The tip comes in. You collect 200 Gold.', lose: [], loseText: 'The tip finishes last. So does your fifty Gold.'}},
    {label: 'Keep your purse shut', text: 'He tries the next stable down.'}]},
  oldChampion: {legacy: true, location: 'TS', requires: ['driver'], title: 'The Old Champion', text: 'A retired champion offers to spend a week with your drivers, for a fee and a bottle.', choices: [
    {label: 'Hire her (120 Gold)', cost: 120, effects: [['drivers', 15], ['rep', 3]], text: 'Your drivers come back sharper and full of stories.'},
    {label: 'No thank you', text: 'She tips her hat and heads for the next stable.'}]},
  feed: {legacy: true, location: 'MP', requires: ['beast'], title: 'Cheap Feed', text: 'A merchant has oats at half price. He won’t say where they came from.', choices: [
    {label: 'Buy it (40 Gold)', cost: 40, risk: {chance: 70, win: [['beasts', 15]], winText: 'The beasts love it. Coats shine.', lose: [['beasts', -10]], loseText: 'The oats were mouldy. Your beasts are off their food.'}},
    {label: 'Stick with your usual supplier', text: 'Safe and dull.'}]},
  wheelwright: {legacy: true, location: 'MP', requires: ['chariot'], title: 'The Wheelwright’s Offer', text: 'A master wheelwright has a quiet week and offers to go over your chariots at a discount.', choices: [
    {label: 'Hire him (100 Gold)', cost: 100, effects: [['chariots', 25]], text: 'Every chariot comes back tighter and truer.'},
    {label: 'Not now', text: 'He shrugs. His loss.'}]},
  storm: {legacy: true, location: 'HS', requires: ['beast'], title: 'Storm Damage', text: 'A storm tears half the roof off your barn in the night.', choices: [
    {label: 'Repair it properly (120 Gold)', cost: 120, text: 'The barn is better than before.'},
    {label: 'Patch it with tarps', effects: [['beasts', -12]], text: 'The tarps leak. Your beasts spend a cold, wet week.'}]},
  journalist: {legacy: true, location: 'TS', requires: ['rival'], title: 'The Journalist', rival: true, text: 'A writer from the racing sheets wants an interview about your season.', choices: [
    {label: 'Boast', effects: [['rep', 5], ['grudge', 1]], rival: true, text: 'Great copy. {team} pins it to their stable door.'},
    {label: 'Stay modest', effects: [['rep', 2]], text: 'A fair piece. Nobody is offended.'}]},
  dive: {legacy: true, location: 'GD', requires: [], title: 'The Bookie’s Offer', text: 'The Ring wants a quiet favor: an envelope of Gold, and you agree to have an off night sometime soon.', choices: [
    {label: 'Take the envelope', effects: [['gold', 200], ['favor', 'ring', 8], ['favor', 'authority', -10]], text: 'Nobody can prove a thing. Yet.'},
    {label: 'Refuse', effects: [['favor', 'ring', -3], ['favor', 'authority', 2]], text: 'The bookie’s smile does not reach his eyes.'}]},
  memorial: {legacy: true, location: 'TS', requires: [], title: 'A Memorial Ride', text: 'The local stables ride a slow lap for the drivers lost this year. They ask you to lead it.', choices: [
    {label: 'Lead the ride (50 Gold)', cost: 50, effects: [['rep', 4], ['favor', 'house', 5]], text: 'A solemn, proud afternoon. People remember who showed up.'},
    {label: 'Send flowers instead', effects: [['rep', 1]], text: 'Polite, if a little distant.'}]},
  thieves: {legacy: true, location: 'HS', requires: ['driver'], title: 'Stolen Tack', text: 'Thieves broke into the tack room. They are still in the lane outside with your best harness.', choices: [
    {label: 'Chase them', risk: {chance: 50, win: [['rep', 2]], winText: 'You catch them in the market square, to a round of applause.', lose: [['injure', 'driver', 'Minor']], loseText: 'They get away, and one of your drivers twists an ankle in the chase.'}},
    {label: 'Hire guards (70 Gold)', cost: 70, text: 'The guards recover most of it, and the tack room has a lock now.'},
    {label: 'Let it go', effects: [['gold', -60]], text: 'You buy new harness. Expensive lesson.'}]},
  hillHealer: {legacy: true, location: 'TS', requires: ['driver','beast'], title: 'The Hill Healer', text: 'A real healer, with a real reputation, is passing through town.', choices: [
    {label: 'Hire her (100 Gold)', cost: 100, effects: [['beasts', 15], ['drivers', 15]], text: 'Aches fade, cuts close. Worth every coin.'},
    {label: 'You can’t spare it', text: 'She moves on.'}]},
  egg: {legacy: true, location: 'MP', requires: [], title: 'The Strange Egg', text: 'A trader sells a huge speckled egg he swears is from a thunderbird.', choices: [
    {label: 'Buy it (80 Gold)', cost: 80, risk: {chance: 30, win: [['gold', 300]], winText: 'A collector pays 300 Gold for it before you’ve even unpacked it.', lose: [], loseText: 'It was a painted rock. A very nice painted rock.'}},
    {label: 'Laugh at him', text: 'He sells it to the stable next door.'}]},
  inspection: {legacy: true, location: 'HS', requires: ['chariot'], title: 'Stewards’ Inspection', text: 'The stewards arrive unannounced to inspect your chariots and books.', choices: [
    {label: 'Cooperate', risk: {chance: 50, win: [['favor', 'authority', 5]], winText: 'Everything in order. The stewards leave impressed.', lose: [['gold', -80], ['favor', 'authority', 2]], loseText: 'They find a cracked axle you missed. An 80 Gold fine.'}},
    {label: 'Slip them something (60 Gold)', cost: 60, risk: {chance: 70, win: [], winText: 'The inspection is very short.', lose: [['favor', 'authority', -15]], loseText: 'One of them was honest. The Authority is not amused.'}}]},
  charity: {legacy: true, location: 'TS', requires: [], title: 'The Charity Race', text: 'The town holds a race for the orphans of fallen drivers. They ask for a donation.', choices: [
    {label: 'Donate (100 Gold)', cost: 100, effects: [['rep', 6], ['favor', 'house', 6]], text: 'Your name is read out to cheers.'},
    {label: 'Decline', text: 'You have your own mouths to feed.'}]},
  fever: {legacy: true, location: 'HS', requires: ['beast'], title: 'Beast Fever', text: 'A fever is going round the stables. Two of your beasts are coughing.', choices: [
    {label: 'Quarantine and treat (90 Gold)', cost: 90, text: 'It burns out before it spreads.'},
    {label: 'Keep working them', effects: [['beasts', -20]], risk: {chance: 75, win: [], winText: 'They pull through, barely.', lose: [['injure', 'beast', 'Major']], loseText: 'One of them is seriously ill.'}}]},
  defector: {legacy: true, location: 'HS', requires: ['rival'], title: 'The Defector', rival: true, text: 'A mechanic from {team} wants to switch sides, and he’ll bring their secrets with him.', choices: [
    {label: 'Pay for the secrets (120 Gold)', cost: 120, effects: [['rivalForm', -2], ['grudge', 1]], text: 'You learn exactly where their chariots are weak. {team} finds out who told you.'},
    {label: 'Send him back', effects: [['favor', 'authority', 2]], text: 'Loyalty is worth something.'}]},
  drunk: {legacy: true, location: 'TS', requires: ['driver'], title: 'A Driver’s Night Out', text: 'One of your drivers started a fight in a tavern and broke a table over a constable.', choices: [
    {label: 'Pay the fine (70 Gold)', cost: 70, text: 'Quietly settled.'},
    {label: 'Defend your driver', effects: [['rep', 2], ['favor', 'authority', -5], ['drivers', -10]], text: 'The crowd cheers your loyalty. Your driver nurses a black eye.'}]},
  banquet: {legacy: true, location: 'TS', requires: [], title: 'The Patron’s Banquet', text: 'A rich patron invites you to a banquet. Fine wine, finer company, and a seating plan full of traps.', choices: [
    {label: 'Attend', risk: {chance: 60, win: [['rep', 4], ['gold', 100]], winText: 'You charm the room and leave with a purse.', lose: [['rep', -2]], loseText: 'You insult the host’s cousin. Loudly.'}},
    {label: 'Plead a sore throat', text: 'You eat bread at home. It’s fine.'}]},
  curse: {legacy: true, location: 'HS', requires: ['beast'], title: 'The Track Curse', text: 'An old priest says your stable has been cursed by a rival. A blessing costs forty Gold.', choices: [
    {label: 'Pay for the blessing (40 Gold)', cost: 40, effects: [['rep', 1]], text: 'He sings over your chariots. You feel nothing, but the stable hands sleep better.'},
    {label: 'Curses aren’t real', risk: {chance: 80, win: [], winText: 'Nothing happens. Probably.', lose: [['beasts', -10]], loseText: 'The beasts go skittish for a week. Coincidence, surely.'}}]},
  pit: {legacy: true, location: 'GD', requires: ['beast'], title: 'The Fight Pit', text: 'There’s an illegal beast fight under the old granary tonight. The purse is big.', choices: [
    {label: 'Enter a beast', risk: {chance: 50, win: [['gold', 250], ['favor', 'ring', 3]], winText: 'Your beast wins. 250 Gold.', lose: [['injure', 'beast', 'Major'], ['favor', 'authority', -5]], loseText: 'Your beast is badly hurt, and the stewards hear about it.'}},
    {label: 'Stay away', text: 'Probably for the best.'}]},
  package: {legacy: true, location: 'GD', requires: [], title: 'A Package for the Ring', text: 'The Ring needs a package carried across the border with your next shipment. Don’t open it.', choices: [
    {label: 'Carry it', risk: {chance: 75, win: [['gold', 100], ['favor', 'ring', 10]], winText: 'It arrives. The Ring pays and remembers.', lose: [['favor', 'authority', -15], ['favor', 'ring', 4]], loseText: 'Border guards open it. You talk your way out, barely.'}},
    {label: 'Refuse', effects: [['favor', 'ring', -4]], text: 'They find another mule.'}]},
  truce: {legacy: true, location: 'HS', requires: ['rival','grudge'], title: 'An Olive Branch', rival: true, grudge: true, text: '{driver} of {team} sends a note: the feud is bad for business. A truce?', choices: [
    {label: 'Accept the truce', effects: [['grudge', -1], ['rep', -1]], text: 'You shake hands. For now.'},
    {label: 'Tear up the note', effects: [['grudge', 1], ['rep', 2]], text: 'The feud goes on. The crowd is delighted.'}]},
  nightRun: {legacy: true, location: 'HS', requires: ['driver'], title: 'Night Training', text: 'Your drivers want to train on the track at night, by torchlight, to learn its moods.', choices: [
    {label: 'Allow it', effects: [['drivers', -10], ['rep', 2]], text: 'They come back tired but full of tales. The town talks.'},
    {label: 'Forbid it', text: 'Sleep is training too.'}]},
});
