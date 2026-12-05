// Help pass (Mack 2026-11-28): the words behind the small "?" tips and the page
// guides. Player-forward language; numbers come from the live rules where they
// are stable (weather, surfaces, contracts, services, engineering, den games).
import {STAT_HELP, SYSTEM_HELP} from '../../management/help-tips.js';
import {STRATEGIES} from '../../sim/strategies.js';
import {SPECIALS} from '../../career/m6/specials.js';
import {STYLE_HINT} from '../../career/m6/scouting.js';
import {weatherPresets} from '../../sim/environment.js';
import {terrainProfiles} from '../../track/course.js';
import {TERMS as CONTRACTS} from '../../career/economy/catalog.js';

// "beastHandling" -> "Beast [Hh]andling": capitalised, later words in either case.
const label = k => k.replace(/([a-z])([A-Z])/g, '$1 $2').split(' ').map((w, i) => i ? `[${w[0].toUpperCase()}${w[0].toLowerCase()}]${w.slice(1)}` : w[0].toUpperCase() + w.slice(1)).join(' ');
const pct = n => Math.round(Math.abs(1 - n) * 100) + '%';
function weatherText(name, lead) {
  const w = weatherPresets[name];
  if (!w || name === 'Clear') return lead;
  const bits = [];
  if (w.grip < 1) bits.push(`${pct(w.grip)} less grip`);
  if (w.visibility < 1) bits.push(`${pct(w.visibility)} less visibility`);
  if (w.fatigue > 1) bits.push(`beasts tire ${pct(w.fatigue)} faster`);
  if (w.recovery < 1) bits.push(`${pct(w.recovery)} slower recovery`);
  if (w.rolling > 1) bits.push(`${pct(w.rolling)} more drag`);
  return `${lead} Effects: ${bits.join(', ')}.`;
}
function surfaceText(id, lead) {
  const t = terrainProfiles[id];
  if (!t) return lead;
  const grip = t.grip === 1 ? 'normal grip' : t.grip > 1 ? `${pct(t.grip)} more grip` : `${pct(t.grip)} less grip`;
  const drag = t.rollingResistance === 1 ? 'normal drag' : t.rollingResistance < 1 ? `${pct(t.rollingResistance)} less drag` : `${pct(t.rollingResistance)} more drag`;
  const risk = t.hazardModifier === 1 ? 'normal crash risk' : t.hazardModifier < 1 ? `${pct(t.hazardModifier)} lower crash risk` : `${pct(t.hazardModifier)} higher crash risk`;
  return `${lead} ${grip}, ${drag}, ${risk}.`;
}
const contract = id => { const c = CONTRACTS[id]; return `${c.duration} Series, wage ×${c.multiplier}${c.surcharge ? `, +${c.surcharge} Gold to sign` : ''}, release fee ${c.termination}× the wage`; };
const strategy = name => { const d = STRATEGIES[name]; return d ? `Strategy. ${d.job} Gain: ${d.gain}. Cost: ${d.cost}.` : ''; };
const special = id => SPECIALS[id]?.blurb ?? '';

// Mechanical terms, matched as whole words in page text. [key, pattern, text].
// The first visible match on a page gets the tip; later ones stay clean.
export const TERMS = [
  // Money and progress
  ['rep-spend', /\b(Reputation )?to spend\b/i, SYSTEM_HELP.wallet],
  ['gold', /\bGold\b/, 'Gold is your money. It buys stock, pays wages, entry fees, upkeep and services. Earn it from race purses and Series prizes.'],
  ['reputation', /\bReputation\b/, SYSTEM_HELP.reputation],
  ['lp', /\bLegacy Points?\b|\bLP\b/, 'Legacy Points (LP) come from finishing Series. Spend them on permanent Legacy Boons on the Home Stable Legacy tab.'],
  ['grade', /\bMarket (grade|quality)\b/i, 'Market quality sets how good the Market and hiring stock is: Affordable, then Ordinary at 100 lifetime Reputation, Specialized at 350, Rare at 900 and Exceptional at 2,000. Spending Reputation never lowers it.'],
  ['endowment', /\bEndowments?\b/, SYSTEM_HELP.endowments + ' Three kinds: a Boon (a lasting boost for the Series), an Active Ability (a one-use power in each race) and Supplies (Gold, healing or a reward).'],
  ['treatment', /\bTreatments?\b/, SYSTEM_HELP.treatment + ' If an injured member of your turnout would not be allowed to start the next race, you must treat them or be disqualified.'],
  ['pact', /\bBlood Pact\b/, 'A Blood Pact Boon is stronger than usual, but sealing it costs 12 condition from your driver and both beasts.'],
  ['rarity', /\b(Common|Rare|Epic)\b(?= Boon| card|\s*·)/, 'Rarity: Rare Boons are 30% stronger than Common, Epic 60% stronger. Picking a Boon you own raises its level instead.'],
  ['capstone', /\bCapstones?\b/, 'Own 3 Boons of one style (Bruiser, Speedster, Stayer or Schemer) in a Series and you unlock that style\'s Capstone, a bonus that lasts all Series.'],
  ['core-boon', /\bCore Boons?\b/, 'Core Boons are permanent Legacy upgrades. Once bought they always apply, with no limit.'],
  ['major-boon', /\bMajor Boons?\b/, 'Major Boons are bigger permanent Legacy upgrades. You can own many, but only one is equipped at a time, and your choice locks when you register for a Series.'],
  ['boon', /\bBoons?\b/, 'A Boon is a boost. In a Series, Boons are Endowments that last until the Series ends. In Legacy, Core and Major Boons are permanent.'],
  ['ability', /\bActive Abilit(y|ies)\b/, SYSTEM_HELP.abilities + ' You can hold up to 3, each usable once per race. Picking one again upgrades it to II or III, which lasts longer.'],
  ['strategy', /\bStrateg(y|ies)\b/, SYSTEM_HELP.strategies + ' You get a limited number of changes per race.'],
  ['supplies', /\bSupplies\b/, 'A Supplies Endowment gives something straight away: Gold, healing or a reward, instead of a boost.'],
  ['purse', /\b[Pp]urses?\b/, 'The purse is the prize Gold paid out for finishing positions in a race or Series.'],
  ['entry-fee', /\b[Ee]ntry fees?\b/, 'The Gold you pay to register for a Series or event. Bigger Series cost more and pay more.'],
  ['settlement', /\b[Ss]ettlement\b/, 'Settlement is the final payout when a Series ends: your Gold, Reputation and Legacy Points are credited then.'],
  ['standings', /\bStandings\b/, 'The Series table: points from each race decide the overall winner.'],
  ['withdraw', /\bWithdraw(al)?\b/, 'Withdrawing ends your Series early. You keep what you earned so far, but you lose the rest of the Series and its completion bonus.'],
  ['upkeep', /\b[Uu]pkeep\b/, 'Gold paid at the end of each Series to run your buildings. If you can\'t pay in full, the buildings give no care that time.'],
  ['wage', /\b[Ww]ages?\b/, SYSTEM_HELP.wages + ' Unpaid wages become arrears.'],
  ['arrears', /\b[Aa]rrears\b/, 'Wages you owe but have not paid. Pay them on the Finances page; staff with unpaid wages may refuse to race.'],
  ['contract', /\b[Cc]ontracts?\b/, `Drivers and specialists work on contracts. Short: ${contract('short')}. Standard: ${contract('standard')}. Long: ${contract('long')}.`],
  ['specialist', /\b[Ss]pecialists?( staff)?\b/, SYSTEM_HELP.specialists + ' A Physician cuts treatment costs, a Beast Handler beast care, a Mechanic chariot repair.'],
  // Ratings and condition
  ...Object.entries({...STAT_HELP.driver, ...STAT_HELP.beast, ...STAT_HELP.chariot}).filter(([k]) => k !== 'combat').map(([k, t]) => [`stat-${k}`, new RegExp(`\\b${label(k)}\\b`), t]),
  ['combat', /\bCombat\b/, 'Combat races let turnouts strike each other: hits damage chariots and can injure or kill. As a driver rating, Combat is weapon skill: harder hits that land more often.'],
  ['pure', /\b(Pure|Honors)\b/, 'Honors races have no fighting: speed, handling and stamina decide them. Wrecks can still happen.'],
  ...Object.entries(STAT_HELP.condition).map(([k, t]) => [`cond-${k}`, new RegExp(`\\b${k[0].toUpperCase()}${k.slice(1)}\\b`), t]),
  ['injury', /\b(Healthy|[Ii]njur(y|ies|ed))\b/, 'Injuries go Minor, Major, Critical. Each step weakens the driver or beast more, and a Critical injury keeps them out of races. Treat injury lowers it one step.'],
  ['destroyed', /\bDestroyed\b/, 'A destroyed chariot is gone for good. Chariot status: Functional (80+ integrity), Light (60+), Moderate (30+), Critical (above 0), Destroyed (0).'],
  ['affinity', /\b(affinity|compatib(le|ility))\b/i, SYSTEM_HELP.affinity],
  ['style', /\b(Bruiser|Speedster|Stayer|Schemer)\b/, 'Style shows what a driver, beast or chariot is built for. ' + Object.entries(STYLE_HINT).map(([k, v]) => `${k}: ${v.replace(/^Built /, 'built ')}`).join(' ')],
  ['quirk', /\bQuirk\b/, 'A quirk is a habit from temperament or a weak rating. It is shown so you know what to expect; it is not a hidden bonus.'],
  // Race types and courses
  ['oval', /\b(Short|Standard|Grand) Oval\b|\bOvals?\b/, 'Ovals are loops of two straights and two turns. Short Ovals turn often, Grand Ovals have long straights where top speed matters.'],
  ['circuit', /\bCircuits?\b/, 'Circuits are irregular closed courses with many corners and mixed surfaces. Handling, agility and cornering matter more.'],
  ['rally', /\bRall(y|ies)\b|\bPoint to Point\b/, 'Rallies run point to point over long mixed terrain instead of laps. Stamina and Endurance matter most.'],
  ['laps', /\blaps?\b/, 'Laps around a closed course. Longer races test Stamina and drain Endurance faster.'],
  ['buyin', /\bBig Buy-Ins?\b/, special('buyin')],
  ['drag', /\bDrag Races?\b/, special('drag')],
  ['takedown', /\bTurnout Takedowns?\b/, special('pinks')],
  ['joust', /\bJoust(ing)?\b/, special('joust')],
  ['invitational', /\bInvitationals?\b/, special('invitational') + ' A faction invites you once you have earned 50 Reputation with it.'],
  ['prestige', /\bPrestige\b/, 'Prestige Championships are each nation\'s top Series. Win your home nation\'s to open the other nations; win all seven to open the last one.'],
  // Weather and surfaces
  ['w-heavy', /\bHeavy Rain\/Mud\b/, weatherText('Heavy Rain/Mud', 'Heavy rain and mud.')],
  ['w-rain', /\bRain\b/, weatherText('Rain', 'Rain.')],
  ['w-dust', /\bDust\/Wind\b/, weatherText('Dust/Wind', 'Dust and wind.')],
  ['w-heat', /\bExtreme Heat\b/, weatherText('Extreme Heat', 'Extreme heat.')],
  ['w-clear', /\bClear\b(?! (the|your|a)\b)/, 'Clear weather: no weather penalties.'],
  ['weather', /\b[Ww]eather\b/, 'Weather changes grip, visibility and how fast beasts tire. Rain and mud are slippery; heat wears beasts out; dust hides rivals.'],
  ['s-dirt', /\bDirt\b/, surfaceText('dirt', 'Dirt surface:')],
  ['s-stone', /\bStone\b(?! of| Hide)/, surfaceText('stone', 'Stone surface:')],
  ['s-gravel', /\bGravel\b/, surfaceText('gravel', 'Gravel surface:')],
  ['s-sand', /\bSand\b/, surfaceText('sand', 'Sand surface:')],
  ['s-mud', /\bMud\b(?!\/)/, surfaceText('mud', 'Mud surface:')],
  ['homeland', /\bHomeland\b/, 'Your homeland is the nation your stable starts in: its Series, Market stock and racing house come first. Win its Prestige Championship to open the other nations.'],
  // World
  ['faction', /\bFactions?\b/, SYSTEM_HELP.factions + ' Your standing with a faction caps how much Reputation you can spend on its unlocks.'],
  ['quest', /\bQuests?\b/, SYSTEM_HELP.quests],
  ['rival', /\bRivals?\b/, 'Rivals are stables you keep meeting. Results and hits between you build a grudge, and rivals earn Endowments and abilities too.'],
  ['standing', /\b[Ss]tanding\b(?! table)/, 'Standing with a faction is the Reputation you earned its way. Spending never lowers it.'],
  ['banner', /\b[Bb]anners?\b/, 'A faction banner you unlocked can fly over your stable. It shows your allegiance.'],
  ['regional', /\bRegional Market\b/, SYSTEM_HELP.regional],
  // Den
  ['odds', /\bOdds\b|\bodds\b(?! of)/, 'Odds are the payout for each 1 Gold staked: at 3.50, a 10 Gold bet returns 35 Gold if it wins.'],
  ['exotic', /\b(Exacta|Quinella|Trifecta|Head-to-head)\b/, 'Exacta: your two picks finish 1st and 2nd in order. Quinella: 1st and 2nd in either order. Trifecta: your three picks finish 1st, 2nd, 3rd in order. Head-to-head: your first pick beats your second.'],
  ['slip', /\b(bet |betting )?slip\b/i, 'Your betting slip holds up to 3 bets on one race.'],
  // Facilities and capacity
  ['capacity', /\b(stalls?|beds?|bays?)\b/, 'Room at your stable: beast stalls, driver beds and chariot bays. You can only own as many as you have room for. Build facilities to add room.'],
  // Generic words last, so longer names (Turnout Takedown, Series names) win.
  ['turnout', /\b[Tt]urnouts?\b/, SYSTEM_HELP.turnout + ' Both beasts must be the same species.'],
  ['series', /\bSeries\b/, SYSTEM_HELP.series],
];
for (const name of Object.keys(STRATEGIES)) TERMS.push([`strat-${name}`, new RegExp(`\\b${name}\\b`), strategy(name)]);

// Controls, matched against a button's (or a field's label) text. [key, pattern, text].
export const ACTIONS = [
  ['go-race', /^Go Race$/i, 'Opens the Racing page, where you enter a Series or run your next race.'],
  ['resume', /^Resume race$/i, 'Opens the race screen for your next race in this Series.'],
  ['lp-buy', /^\d+ LP$/, 'Buys this Legacy Boon with Legacy Points. A Core Boon applies at once; a Major Boon must also be equipped.'],
  ['equip', /^Equip$/, 'Makes this your one active Major Boon. You can switch until you register for a Series.'],
  ['unequip', /^Unequip$/, 'Takes off your Major Boon, leaving the slot empty.'],
  ['activate', /^Activate$/, 'Puts this driver, beast or chariot into your turnout, replacing the one in that slot. Not possible during a Series.'],
  ['deactivate', /^Deactivate$/, 'Takes this out of your turnout. Your turnout can\'t race until the slot is filled again.'],
  ['rename', /^(Rename|Save name)$/, 'Gives this driver, beast, staff member or chariot a new name. Up to 40 characters.'],
  ['build', /^(Build|Upgrade to level \d)/, 'Pays Gold to build this facility, or raise it a level. Each level also adds Gold upkeep at the end of each Series. Only between Series.'],
  ['unlock', /^(Unlock|Unlock tier [IV]+)$/, 'Spends Reputation to unlock this with the faction. You can spend up to your standing with them.'],
  ['buy', /^Buy$/, 'Spends Reputation (to spend) on this upgrade. Upgrades are permanent.'],
  ['engineer', /^Improve chariot$/, 'Spends Gold to raise the chosen chariot rating. Each point costs 75 Gold below 60, 125 up to 75, 200 up to 90, and 350 above.'],
  ['eng-attr', /^Engineering attribute/i, 'Which chariot rating to improve. Hover the "?" on each rating to see what it does.'],
  ['eng-points', /^Points$/, 'How many points to add at once, 1 to 5.'],
  ['detach', /^Detach equipment$/, 'Takes the equipment off this chariot. It goes back to storage, where you can sell it.'],
  ['purchase', /^Purchase$/, 'Buys the selected offer with Gold. You need free room for it (a stall, bed or bay).'],
  ['offer', /\d+ G$/, 'Click an offer to see its full profile and scout report.'],
  ['sell', /^Sell asset$/, 'Sells this for Gold. Beasts and chariots fetch about half their value (less if hurt or worn); equipment 40% of what you paid. Take it out of your turnout first.'],
  ['treat', /^Treat injury$/, 'Lowers the injury one step (Critical to Major to Minor to Healthy). A driver costs 100 Gold, a beast 80. An Infirmary or a Physician makes it cheaper.'],
  ['d-recover', /^Driver recovery$/, 'Removes 25 fatigue from this driver for 40 Gold.'],
  ['b-care', /^Beast care$/, 'Removes 25 fatigue from this beast for 30 Gold. A Beast Handler makes it cheaper.'],
  ['repair', /^Repair chariot$/, 'Restores the integrity you entered. A chariot at 0 integrity is destroyed. A Workshop or Mechanic makes repairs cheaper.'],
  ['integrity', /^Integrity to restore/i, 'How many integrity points to restore, up to 100 in total.'],
  ['refurb', /^Refurbish wear$/, 'Restores 25 Wear for 100 Gold. Low Wear slowly saps the chariot\'s ratings.'],
  ['open-bet', /^Open the betting$/, 'Shows the next spectator race and the bookmaker\'s odds so you can build a bet slip.'],
  ['watch', /^Watch without betting$/, 'Watches the spectator race for free.'],
  ['add-slip', /^Add to slip$/, 'Adds this bet to your slip (up to 3 bets per race).'],
  ['place', /^(Place bets & watch|Bet now)$/, 'Places your bets. Your stake is taken now; winnings are paid when the race ends.'],
  ['odds', /^(Get|Refresh) bookmaker odds$/, 'Asks the bookmaker for prices on your Series race. Odds are fixed once you bet.'],
  ['back', /^Back my turnout to win$/, 'Bets that your own turnout wins this race.'],
  ['lay', /^Bet against my turnout/, 'Bets that your own turnout does NOT win. It pays, but if the Racing Authority finds out you lose standing with them.'],
  ['skip', /^Skip to result$/, 'Skips the rest of the race and shows the result.'],
  ['stake', /^Stake/i, 'How much Gold to bet. The most you can stake is shown in the label.'],
  ['bones', /^Roll the bones$/, 'Starts a game of Bones: you and the house each roll three bones. Triples beat pairs beat totals; ties go to the house. Even money, 3 to 2 on a winning triple. Once per Series.'],
  ['reroll', /^(Re-?roll|Stand on this roll)/i, 'Re-roll the bones you have not held, once, or keep your roll as it is.'],
  ['pit', /^Enter the Pit$/, 'Starts a Beast Pit hand: get closer to 21 than the Pit Master without going over. Once per Series.'],
  ['hit', /^Hit$/, 'Draws another beast card. Go over 21 and you lose.'],
  ['stand', /^Stand$/, 'Keeps your total. The Pit Master then draws to 17.'],
  ['leave-den', /^Leave Den$/, 'Leaves the Gambling Den.'],
  ['end-contract', /^End contract$/, 'Lets this person go now. You pay a release fee: 1, 2 or 3 times their wage for a short, standard or long contract.'],
  ['hire', /^Hire$/, 'Signs this person on the contract length you chose. You pay the signing price now and their wage every Series. Needs a free bed or room.'],
  ['term', /^Contract duration/i, `Short: ${contract('short')}. Standard: ${contract('standard')}. Long: ${contract('long')}.`],
  ['train-rep', /^\+1 for \d+ Rep$/, 'Raises this rating by 1, paid with Reputation to spend. Higher ratings cost more.'],
  ['train-gold', /^\+1 for \d+ Gold$/, 'Raises this rating by 1, paid with Gold (3 times the Reputation price).'],
  ['page', /^(Previous|Next)$/, 'Moves between pages.'],
  ['open-faction', /^Open .+ →$/, 'Opens this faction: its standing, unlocks and quests.'],
  ['all-factions', /^← All factions$/, 'Back to the list of factions.'],
  ['take-quest', /^Take quest$/, 'Adds this quest to your active quests (3 at most, one per faction).'],
  ['drop-quest', /^Drop quest/, 'Abandons this quest. It costs 3 Reputation with that faction.'],
  ['fly', /^(Fly|Lower) banner$/, 'Flies or lowers this faction\'s banner over your stable.'],
  ['nation', /^(Race in this nation|Current nation)/, 'Moves your stable\'s racing to this nation, so its Series appear on the Racing page. Only between Series.'],
  ['map', /^← Back to the map$/, 'Back to the Racing Nations map.'],
  ['register', /^Register$/, 'Pays the entry fee and enters this Series with your current turnout. The turnout is then locked until the Series ends.'],
  ['select', /^Select$/, 'Shows this Series\' details: races, tracks, field size, fee and prizes.'],
  ['specials', /^Post special events$/, 'Shows the one-off special events: Big Buy-In, Drag Race, and the rotating duels.'],
  ['collect', /^Collect Reward$/, 'Collects the reward you earned from this race.'],
  ['final', /^Review and confirm final settlement$/, 'Ends the Series and pays out your Gold, Reputation and Legacy Points.'],
  ['withdraw', /^Withdraw/, 'Leaves this Series now. You keep what you have earned but forfeit the rest of the Series and its completion bonus.'],
  ['choose', /^Choose/, 'Takes this Endowment. You get one per race, and it lasts until the Series ends.'],
  ['pact', /^Seal the Pact in blood$/, 'Takes this Blood Pact: a stronger Boon that costs 12 condition from your driver and both beasts.'],
  ['pay-treat', /^Pay \d+ Gold$/, 'Pays for this Treatment instead of an Endowment, healing the injury before the next race.'],
  ['look', /^Look at my options first$/, 'Closes this reminder so you can see the other cards. If treatment is required, they stay locked.'],
  ['next', /^Next$/, 'Goes to the next step.'],
  ['back', /^Back$/, 'Goes back a step. Nothing is lost.'],
  ['random', /^Randomize branding$/, 'Picks random colours and an emblem. You can still change them.'],
  ['edit', /^Edit /, 'Goes back to change this choice.'],
  ['create', /^(Begin|Create|Retry creating)/i, 'Creates your career with these choices. The starting package can\'t be changed afterwards.'],
  ['continue', /^Continue$/, 'Loads your most recent career.'],
  ['new', /^New Career$/, 'Starts a new stable. Your other careers stay saved.'],
  ['load', /^Load Career$/, 'Picks one of your saved careers to play.'],
  ['options', /^Options$/, 'Sound, display, saves and help.'],
  ['start-race', /^Start Race$/i, 'Starts the race. Pick a Strategy before or during it.'],
  ['pause', /^Pause$/i, 'Pauses the race. Press again to continue.'],
  ['latest', /^Latest commentary$/i, 'Jumps the radio to the newest message.'],
  ['music', /^♪ Music (on|off)$/, 'Turns the race music on or off.'],
];

// Page guides. tabs: notes per sub-tab, shown with the current tab first.
export const PAGES = {
  stable: {title: 'Your Stable', intro: 'Your home ground. Every building is a page of your ledger.', steps: [
    'Click or select a building to open it: Headquarters, Barn, Workshop, Bunk House or the Rock of Legend.',
    'The arrows at the bottom travel to the Town, the World and the Training Grounds.',
    'The wheel at the top right opens options and saves. Your Gold, Renown and Cycle show at the top left.',
  ]},
  town: {title: 'The Town', intro: 'Everything outside your gates: trade, hire, repair, race and gamble.', steps: [
    'Marketplace: buy and sell beasts, chariots, weapons and supplies. Recruitment Hall: hire drivers and staff.',
    'Service District: treatment and repairs. Racing Grounds: enter Series and run race day. Gambling Den: bet on races.',
    'Town Square has notices and news. Use the arrows to return to the Stable or travel to the World.',
  ]},
  vaern: {title: 'The World', intro: 'The nations of Vaern and the rivals and series beyond your home region.', steps: [
    'Pick a nation on the map to read its profile. The gold house is your home; the blue target is where you are now.',
    'Continental Racing shows the larger events. Rival Stables lists the rivals you have met.',
    'Travel is reviewed on a parchment before it happens.',
  ]},
  training: {title: 'Training Grounds', intro: 'Where your turnout gets better and gets a free practice outing.', steps: [
    'Training Yard: drills for your driver and beasts. Practice Track: a free practice race with nothing at stake.',
    'The arrow at the bottom returns to the Stable.',
  ]},
  recruitment: {title: 'Recruitment Hall', intro: 'Hire drivers and Staff for your Stable.', steps: [
    'Browse shows who is seeking work. Open a name to read their details and the contract terms.',
    'Signing costs a fee and then a salary each Cycle. Positions show how many places you have free.',
    'People you pass on may sign with a rival team, and new candidates arrive after every Series you race.',
  ]},
  square: {title: 'Town Square', intro: 'News, notices and the faces of the town.', steps: [
    'The Noticeboard lists real opportunities: special events, Invitationals and regional stock.',
    'News reports your own Series, rival results and recent signings.',
  ]},
  continental: {title: 'Continental Racing', intro: 'The large events that span the nations.', steps: [
    'Prestige Events lists the Invitationals and the signature specials, with what each needs.',
    'Qualify through Renown earned in each region.',
  ]},
  rivals: {title: 'Rival Stables', intro: 'The stables you have met on the track.', steps: [
    'Only rivals you have raced against are listed, with your head-to-head record.',
    'A grudge shows what stands between you and that stable.',
  ]},
  yard: {title: 'Training Yard', intro: 'Train a driver or beast.', steps: [
    'Pick a driver or beast, then choose an attribute to raise by one point.',
    'Training costs Gold or Reputation, shown before you confirm.',
  ]},
  overview: {title: 'Home Stable', intro: 'Your stable at a glance: money, Reputation, your record and what to do next.', steps: [
    'Gold is your money. Reputation to spend pays for upgrades, training and faction unlocks.',
    'The status line under your stable says whether your turnout is ready to race, or what is missing.',
    'Press Go Race to open the Racing page and enter a Series.',
    'After each Series, visit the Legacy tab to spend Legacy Points on permanent Boons.',
  ], tabs: {
    'Overview': 'Your Gold, Reputation, Series record and stable room (how many drivers, staff, beasts and chariots you own against the room you have).',
    'Legacy': 'Spend Legacy Points (LP) on Boons that last the whole career. Core Boons always apply once bought. Major Boons are bigger, but only one is equipped at a time, and the choice locks when you register for a Series.',
    'Career Highlights': 'Your best results and milestones.',
    'Active Quests': 'Your faction quests (up to 3) and progress on each. Take new ones in Racing Associations > Factions.',
  }},
  roster: {title: 'Barn and Bunk House', intro: 'Everything you own lives here. This is where you build your turnout: the driver, two beasts and chariot that race.', steps: [
    'Open a tab: Drivers, Draft Team (beasts) or Chariots.',
    'Click a name in the list to see its full card: ratings, condition, injuries and scout report.',
    'Press Activate to put it in your turnout, or Deactivate to take it out. A turnout needs one driver, two beasts of the same species and one chariot.',
    'Use Rename on a card to give it a new name.',
    'The turnout is locked during a Series.',
  ], tabs: {
    'Turnout': 'Who races now, and whether the turnout is ready.',
    'Owned Roster': 'Everything you own in one list.',
    'Drivers': 'Your drivers. Driving, Beast Handling, Combat, Awareness and Grit decide how they race. Nerve drains with hits and injuries weaken them.',
    'Draft Team': 'Your beasts. The pair runs at the pace of the slower beast, so match them. Both must be the same species.',
    'Chariots': 'Your chariots and the equipment fitted to them. Integrity is how intact a chariot is; at 0 it is destroyed.',
  }},
  workshop: {title: 'Workshops', intro: 'Build and upgrade the buildings at your stable, and improve chariots for Gold.', steps: [
    'Facilities: press Build to add a building or raise its level. Each level costs Gold now and Gold upkeep after every Series.',
    'Workshop: pick a chariot rating and how many points, then press Improve chariot.',
    'Upgrades: spend Reputation on permanent building discounts.',
  ], tabs: {
    'Facilities': 'Five buildings with three levels each. Barn: beasts rest and heal, and more stalls. Bunk House: drivers rest, more beds. Workshop: cheaper repairs, chariots overhauled. Training Yard: the turnout that raced gains ratings. Infirmary: better odds of surviving deadly wrecks, cheaper treatment. They work between Series; unpaid upkeep means no care that time.',
    'Workshop': 'Engineering: improve a chariot rating with Gold, 1 to 5 points at a time. A point costs 75 Gold below 60, 125 up to 75, 200 up to 90 and 350 above. Detach equipment to sell it.',
    'Upgrades': 'Builders\' Guild upgrades, bought with Reputation: cheaper buildings and upkeep.',
  }},
  markets: {title: 'Market', intro: 'Buy beasts, chariots and equipment, and sell what you don\'t need. Stock renews after each Series.', steps: [
    'Pick a tab: Beasts, Chariots or Equipment.',
    'Click an offer to see its ratings, scout report (style, strengths, quirk) and price.',
    'Press Purchase to buy it with Gold. You need a free stall or bay.',
    'Stock quality follows your Market grade, which rises with lifetime Reputation and Trader\'s Eye upgrades.',
  ], tabs: {
    'Beasts': 'Draft beasts for your team. Remember: both beasts in a turnout must be the same species.',
    'Chariots': 'Chariots by nation and maker. Speed builds roll faster; combat builds are tougher.',
    'Equipment': 'Fittings such as reins, traces and wheels that fit to a chariot.',
    'Regional Market': SYSTEM_HELP.regional,
    'Sell': 'Sell a beast, chariot or equipment you own. Beasts and chariots fetch about half their value (less if hurt or worn); equipment 40% of what you paid. Drivers can\'t be sold: end their contract on the Staff page.',
    'Upgrades': 'Connections upgrades, bought with Reputation: better prices and better stock.',
  }},
  services: {title: 'Services', intro: 'Heal drivers and beasts and repair chariots for Gold. Services are open between Series only.', steps: [
    'Pick a tab for drivers, beasts or chariots.',
    'Each card shows condition, fatigue, injuries or integrity. Press the service you need; its Gold price is on the button or card.',
    'Facilities (Infirmary, Workshop) and specialists (Physician, Beast Handler, Mechanic) make services cheaper.',
  ], tabs: {
    'Recovery & Services': 'Care and repairs for everything you own.',
    'Work Review': 'Work in progress. Services finish as soon as you confirm them.',
    'Driver Care': 'Treat injury lowers an injury one step for 100 Gold. Driver recovery removes 25 fatigue for 40 Gold. Training is on the Staff page.',
    'Beast Care': 'Treat injury lowers an injury one step for 80 Gold. Beast care removes 25 fatigue for 30 Gold.',
    'Chariot Repair': 'Repair chariot restores the integrity you enter. Refurbish wear restores 25 Wear for 100 Gold.',
  }},
  gambling: {title: 'Gambling Den', intro: 'Bet Gold on races and play two games of chance. Winnings go straight to your treasury.', steps: [
    'Race Book: open the betting, add up to 3 bets to your slip, then place them and watch the race.',
    'Bones and Beast Pit can each be played once per Series.',
    'Only bet what you can lose: Gold is also your wages and entry fees.',
  ], tabs: {
    'Race Book': 'Bet on a spectator race. Win: your pick finishes first. Place: first or second. Show: top three. Exotic bets (Exacta, Quinella, Trifecta, Head-to-head) pay more and are harder to hit. Odds are the return per 1 Gold staked.',
    'Bones': 'You and the house roll three bones. Triples beat pairs beat totals. Re-roll any of yours once; the house re-rolls anything not in a pair. Ties go to the house. Even money; a winning triple pays 3 to 2.',
    'Beast Pit': 'Blackjack with beasts. Get closer to 21 than the Pit Master without going over. Beasts are worth 2 to 10, Thunder cards 1 or 11. Your own beasts in the deck rouse the crowd: +1. Five cards without busting is a Full Pack and pays 2 to 1. The Pit Master draws to 17.',
  }},
  facilities: {title: 'Staff', intro: 'Your people: drivers and specialists, their contracts, hiring and training.', steps: [
    'Your Staff: check contracts and wages, and end a contract if needed.',
    'Hire: click a candidate, choose a contract length and press Hire.',
    'Training: raise ratings between Series with Reputation or Gold.',
  ], tabs: {
    'Your Staff': 'Contracts, Series left and wages. Wages are paid every Series. End contract costs a release fee of 1, 2 or 3 wages (short, standard, long).',
    'Hire Drivers': `Short: ${contract('short')}. Standard: ${contract('standard')}. Long: ${contract('long')}. You need a free driver bed.`,
    'Hire Specialists': 'Specialists make services cheaper: a Physician for treatment, a Beast Handler for beast care, a Mechanic for repairs. Each needs a specialist room.',
    'Training': 'Raise one rating of a driver or beast by 1 point. Pay with Reputation to spend, or with Gold at 3 times the price. Higher ratings cost more.',
    'Upgrades': 'Staff Network upgrades, bought with Reputation.',
  }},
  finances: {title: 'Finances', intro: 'Where your Gold comes from and where it goes.', steps: [
    'Overview shows your treasury and whether the stable can keep operating.',
    'Obligations lists wages, upkeep and anything unpaid.',
  ], tabs: {
    'Overview': 'Treasury and stable health. If you can\'t field a turnout or pay your way, emergency help is offered here.',
    'Obligations': 'Wages due each Series, building upkeep and arrears (unpaid wages).',
    'Transactions': 'Your recent income and spending.',
  }},
  records: {title: 'Hall of Records', intro: 'Your career history.', steps: ['Career records lists every Series and race; use Previous and Next to page through.', 'The Memorial remembers drivers and beasts lost in races and chariots destroyed.'], tabs: {
    'Career records': 'Every Series and race result.',
    'Memorial': 'Those lost in races. Deaths and destroyed chariots are permanent.',
  }},
  world: {title: 'Racing Associations', intro: 'The world beyond your stable: nations, rivals, factions and quests.', steps: [
    'Racing Nations: each nation hosts its own Series. Win your home Prestige Championship to open the other nations; win all seven to open the last.',
    'Factions: open a faction to see your standing, its unlocks and its quests.',
    'Earn standing with a faction by racing its favourite tracks and formats and finishing its quests. Spend Reputation on its unlocks up to your standing.',
  ], tabs: {
    'Racing Nations': 'Pick the nation your stable races in. Its Series appear on the Racing page.',
    'Rivals': 'Rival stables you meet often, and your grudges with them.',
    'Active Quests': 'Your quests (up to 3, one per faction) and their progress.',
    'Factions': 'Each nation\'s racing house, plus the Racing Authority and the Bookmakers\' Ring. Unlocks include discounts, unique stock, a banner, a signature Endowment and an Invitational at 50 standing.',
  }},
  championships: {title: 'Racing', intro: 'Enter Series and special events, run your races and choose Endowments between them.', steps: [
    'Available Series: press Select on a Series to see its races, tracks, field, entry fee and prizes.',
    'Press Register to pay the entry fee. Your turnout is then locked for the Series.',
    'Active Series: check the standings and next race, then press Go Race.',
    'After each race, choose one Endowment (or pay for Treatment if someone is hurt).',
    'After the last race, confirm final settlement to collect your Gold, Reputation and Legacy Points.',
  ], tabs: {
    'Active Series': 'Your current Series: standings, the next race, and your Endowment choice between races. Withdraw leaves the Series early.',
    'Available Series': 'Series you can enter in this nation, plus special events (Big Buy-In, Drag Race, Turnout Takedown, Jousting and faction Invitationals). Some need a minimum Reputation.',
    'Last Event': 'Results of your most recent race.',
  }},
  saves: {title: 'Save and Load', intro: 'Your career saves itself after each race and between Series. A race in progress is not saved.', steps: ['Make a backup to keep a copy of your career.', 'Restore a backup to go back to it. Restoring replaces the current career.'], tabs: {}},
  practice: {title: 'Practice Track', intro: 'A free practice race with your turnout. Nothing is at stake and nothing is saved.', steps: ['Start the race and try Strategies and abilities.'], tabs: {}},
  race: {title: 'Race', intro: 'Your turnout races on its own skill: you don\'t steer. You coach with Strategies and your Active Abilities.', steps: [
    'Press Start Race.',
    'Watch the track, the standings and the tactical map.',
    'Pick a Strategy card to change how your driver races. Each has a gain and a cost, and you get a limited number of changes per race.',
    'Use each Active Ability once per race, at the moment it helps most.',
    'Race Radio: tune WBNT for colour and highlights, or Play-by-play for every move.',
    'Pause & Return to Racing leaves the race. An unfinished race is not saved and starts over.',
  ], tabs: {}},
  creation: {title: 'New Career', intro: 'Create your stable step by step. You can go back to any step before you confirm.', steps: [
    'Homeland: pick the nation you start in. Its Series, Market stock and racing house are your first home.',
    'Owner: name yourself and choose your portrait (ancestry and sex are looks only).',
    'Stable: name your stable and choose its colours and emblem, or press Randomize branding.',
    'Package: pick a starting package. Each gives different drivers, beasts, chariot, equipment and Gold.',
    'Review: check everything and confirm. The package can\'t be changed afterwards.',
  ], tabs: {}},
  title: {title: 'Main Menu', intro: 'Welcome to Blood and Thunder.', steps: ['Continue loads your latest career.', 'New Career starts a new stable.', 'Load Career picks a saved career.', 'Options holds sound, display, saves and help.'], tabs: {}},
};

// Race screen labels (the race view allows tips in its panel headings).
export const RACE_TERMS = [
  ['r-strategy', /^STRATEGY$|^Strategy$/, 'Strategies change how your driver races. Each card shows its gain (▲) and cost (▼). Pick one at any time; you have a limited number of changes per race. No Strategy is free.'],
  ['r-changes', /\bchanges? left\b/i, 'How many more times you can change Strategy in this race.'],
  ['r-standings', /^Standings$/, 'Live race order. Your stable is marked with ◆.'],
  ['r-map', /^Tactical map$/, 'The whole course from above, with every turnout\'s position.'],
  ['r-radio', /^Race Radio$/, 'Race commentary. Tune WBNT for colour and highlights, or Play-by-play for every move.'],
  ['r-controls', /^Race Controls$/, 'Start or pause the race, and set how closely the camera follows your turnout.'],
  ['r-zoom', /^Follow zoom$/, 'How close the camera follows your turnout.'],
  ['r-profile', /^Driver & Team Profile$/, 'Your driver\'s condition and Nerve, your beasts\' Endurance, and the Endowments you carry in this Series.'],
  ['r-endurance', /\bTEAM ENDURANCE\b|\b[Tt]eam endurance\b/, 'How much Endurance your beasts have left. It drains as they tire; Conserve Strength and Ride the Slipstream save it.'],
  ['r-ability', /^ACTIVE ABILITY$|^Active Ability$/, 'Your one-use powers for this race. Earn them as Endowments between races.'],
];
