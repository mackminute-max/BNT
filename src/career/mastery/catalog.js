// Mastery talent catalog (Mastery Design Bible v1.0, development handoff v2.0). Drafted 2026-12-03 from Appendix A
// as the Bible delegates the inventory, costs and prerequisites to development. Every number here is a first guess
// to be tuned; all names and effects are adaptable (MAST-029).
//
// Tiers: 1 foundational, 2 specialization, 3 Keystone (advanced), shared (Shared Mid-Tier Mastery), capstone.
// Costs are in Mastery Points (MP, the renamed Legacy Points). Earning is unchanged (about 2 MP for a Series win,
// 1 for a podium), so the economy this is scaled against is roughly 50 MP by the final-championship push and a few
// hundred over a long profile:
//    tier 1: 1 MP per rank, tier 2: 2 MP per rank, Keystone 5, Shared 8, Capstone 14.
// `effect` lists [key, value] pairs. Race-engine keys end in `.pct` (relative percentage, MAST-030/032); `career.*`
// keys are management-side. `grant` marks a one-time direct reward (paid once per profile, MAST-009).
// `group` is an exclusive choice group: at most one talent of a group may be owned at a time.
export const BRANCHES = Object.freeze(['patron', 'beastmaster', 'engineer', 'trainer', 'strategist', 'tactician']);
export const BRANCH_NAMES = Object.freeze({patron: 'Patron', beastmaster: 'Beastmaster', engineer: 'Engineer', trainer: 'Trainer', strategist: 'Strategist', tactician: 'Tactician'});
export const COSTS = Object.freeze({1: 1, 2: 2, 3: 5, shared: 8, capstone: 14});
export const TIER2_NEEDS = 4;        // MP invested in the branch before its tier 2 talents unlock
export const KEYSTONE_NEEDS = 10;    // before its Keystones unlock (and a Shared Mastery must be owned)
export const CAPSTONE_NEEDS = 20;    // before its Capstone unlocks (plus a Shared Mastery and one branch Keystone)

const T = (id, branch, tier, name, text, effect, o = {}) => ({id, branch, tier, name, text, effect, ranks: 1, ...o});
export const TALENTS = Object.freeze([
  // ---- Patron: wealth, commerce, influence ----
  T('established-stable', 'patron', 1, 'Established Stable', 'A one-time 300 Gold starting purse for your first career.', [['career.grant.gold', 300]], {grant: 'gold-300'}),
  T('shrewd-negotiator', 'patron', 1, 'Shrewd Negotiator', 'Pay less for beasts, chariots and equipment.', [['career.discount.purchase', 0.02]], {ranks: 3}),
  T('frugal-management', 'patron', 1, 'Frugal Management', 'Lower operating expenses.', [['career.upkeep.pct', -0.04]], {ranks: 3, group: 'patron-income'}),
  T('purse-collector', 'patron', 1, 'Purse Collector', 'Larger Series Gold prizes.', [['career.prize.pct', 0.03]], {ranks: 3, group: 'patron-income'}),
  T('lucrative-contracts', 'patron', 2, 'Lucrative Contracts', 'More Gold from each placement.', [['career.placement.pct', 0.05]], {ranks: 2}),
  T('preferred-customer', 'patron', 2, 'Preferred Customer', 'Slightly better market grade for services and stock.', [['career.market.grade', 1]], {}),
  T('financial-reserve', 'patron', 2, 'Financial Reserve', 'A cash cushion: Series entry fees cost 15% less.', [['career.entry.pct', -0.15]], {}),
  T('wealthy-benefactor', 'patron', 2, 'Wealthy Benefactor', 'A one-time 500 Gold gift.', [['career.grant.gold', 500]], {grant: 'gold-500', group: 'patron-style'}),
  T('commercial-network', 'patron', 2, 'Commercial Network', 'Ongoing: 3% off every purchase.', [['career.discount.purchase', 0.03]], {group: 'patron-style'}),
  T('influential-patron', 'patron', 3, 'Influential Patron', '+20% championship Gold prizes, capped at 2,000 bonus Gold per championship.', [['career.prize.patron', 0.2]], {}),
  T('renowned-patron', 'patron', 3, 'Renowned Patron', '+25% of the base Series Reputation award, rounded down.', [['career.reputation.pct', 0.25]], {}),
  T('merchant-prince', 'patron', 'capstone', 'Merchant Prince', 'Exceptional commerce: 10% off every purchase and +10% on all Gold prizes.', [['career.discount.purchase', 0.1], ['career.prize.pct', 0.1]], {}),
  // ---- Beastmaster: beasts ----
  T('keen-eye', 'beastmaster', 1, 'Keen Eye', 'A judge of stock: beasts cost 5% less at market.', [['career.discount.beast', 0.05]], {}),
  T('conditioning-regimen', 'beastmaster', 1, 'Conditioning Regimen', 'Beasts tire more slowly.', [['race.beast.stamina.pct', 0.02]], {ranks: 3}),
  T('restorative-care', 'beastmaster', 1, 'Restorative Care', 'Both beasts regain 8 condition between races in a Series (per rank).', [['career.recovery.beast.pct', 0.08]], {ranks: 3}),
  T('beast-whisperer', 'beastmaster', 1, 'Beast Whisperer', 'Better handling response.', [['race.beast.handling.pct', 0.02]], {ranks: 3}),
  T('sprinter-conditioning', 'beastmaster', 2, 'Sprinter’s Conditioning', 'Faster off the line and out of corners.', [['race.beast.accel.pct', 0.06]], {group: 'beast-conditioning'}),
  T('marathon-conditioning', 'beastmaster', 2, 'Marathon Conditioning', 'Beasts hold their pace deep into long races.', [['race.beast.stamina.pct', 0.08]], {group: 'beast-conditioning'}),
  T('hardened-stock', 'beastmaster', 2, 'Hardened Stock', 'Beasts take less damage from hits and wrecks.', [['race.beast.damageTaken.pct', -0.06]], {ranks: 2}),
  T('matched-pair', 'beastmaster', 2, 'Matched Pair', 'Compatible pairs pull together: better steering.', [['race.beast.pairing.pct', 0.05]], {}),
  T('beastmasters-legacy', 'beastmaster', 3, 'Exceptional Stock', '+5 Discipline and +5 Stamina for both registered beasts.', [['career.stat.beasts.discipline', 5], ['career.stat.beasts.endurance', 5]], {}),
  T('tireless-team', 'beastmaster', 3, 'Tireless Team', 'Beasts keep full speed longer before tiring.', [['race.beast.fatigueOnset.pct', 0.1]], {}),
  T('lord-of-beasts', 'beastmaster', 'capstone', 'Lord of Beasts', 'Exceptional beasts: +6% beast top speed and +10% beast stamina.', [['race.beast.topSpeed.pct', 0.06], ['race.beast.stamina.pct', 0.1]], {}),
  // ---- Engineer: chariots and equipment ----
  T('workshop-efficiency', 'engineer', 1, 'Workshop Efficiency', 'Repairs and builds cost less.', [['career.repair.pct', -0.05]], {ranks: 3, group: 'engineer-craft'}),
  T('quality-materials', 'engineer', 1, 'Quality Materials', 'Chariots are a little tougher.', [['race.chariot.durability.pct', 0.03]], {ranks: 3}),
  T('precision-assembly', 'engineer', 1, 'Precision Assembly', 'Chariots handle a little better.', [['race.chariot.handling.pct', 0.02]], {ranks: 3}),
  T('master-craftsmanship', 'engineer', 2, 'Master Craftsmanship', 'Equipment you fit works better.', [['race.equipment.effect.pct', 0.06]], {group: 'engineer-craft'}),
  T('lightweight-design', 'engineer', 2, 'Lightweight Design', 'Lighter chariots: faster, but easier to wreck.', [['race.chariot.accel.pct', 0.06], ['race.chariot.durability.pct', -0.04]], {group: 'engineer-build'}),
  T('reinforced-construction', 'engineer', 2, 'Reinforced Construction', 'Heavier chariots that shrug off hits, a touch slower.', [['race.chariot.durability.pct', 0.1], ['race.chariot.accel.pct', -0.03]], {group: 'engineer-build'}),
  T('field-repairs', 'engineer', 2, 'Field Repairs', 'Your chariot regains 8 condition and integrity between races in a Series, free.', [['career.recovery.chariot', 8]], {}),
  T('preventive-maintenance', 'engineer', 2, 'Preventive Maintenance', 'Chariots wear 15% more slowly in races.', [['race.chariot.durability.pct', 0.15]], {}),
  T('master-engineers', 'engineer', 3, 'Master Engineers', '+5 Stability and +5 Maneuverability for every registered chariot.', [['career.stat.chariot.stability', 5], ['career.stat.chariot.maneuverability', 5]], {}),
  T('battle-proven', 'engineer', 3, 'Iron Constitution', 'Your driver and beasts are half as likely to die in a wreck.', [['career.deathRisk.pct', -0.5]], {}),
  T('master-artificer', 'engineer', 'capstone', 'Master Artificer', 'Exceptional machines: +8% chariot durability, +4% chariot top speed.', [['race.chariot.durability.pct', 0.08], ['race.chariot.topSpeed.pct', 0.04]], {}),
  // ---- Trainer: drivers and staff ----
  T('talent-scout', 'trainer', 1, 'Talent Scout', 'An eye for talent: drivers sign for 5% less.', [['career.discount.recruit', 0.05]], {}),
  T('accelerated-training', 'trainer', 1, 'Accelerated Training', 'Training costs less.', [['career.training.pct', -0.05]], {ranks: 3, group: 'trainer-method'}),
  T('mental-conditioning', 'trainer', 1, 'Mental Conditioning', 'Drivers hold their Nerve: it drains more slowly.', [['race.driver.strain.pct', -0.05]], {ranks: 3}),
  T('competitive-discipline', 'trainer', 1, 'Competitive Discipline', 'More consistent driving.', [['race.driver.consistency.pct', 0.03]], {ranks: 3}),
  T('sustainable-training', 'trainer', 2, 'Sustainable Training', 'Your driver regains 10 condition between races in a Series.', [['career.recovery.driver.pct', 0.1]], {group: 'trainer-method'}),
  T('veteran-recruiters', 'trainer', 2, 'Veteran Recruiters', 'One extra driver of your highest market grade at each qualifying market renewal.', [['career.market.extraDriver', 1]], {group: 'trainer-hiring'}),
  T('promising-prospects', 'trainer', 2, 'Promising Prospects', 'Cheaper recruits with room to grow.', [['career.discount.recruit', 0.1]], {group: 'trainer-hiring'}),
  T('medical-connections', 'trainer', 2, 'Medical Connections', 'Treatment costs less.', [['career.treatment.pct', -0.15]], {}),
  T('team-cohesion', 'trainer', 2, 'Team Cohesion', 'Driver and beasts work as one.', [['race.team.cohesion.pct', 0.04]], {}),
  T('elite-coaching', 'trainer', 3, 'Elite Coaching', '+5 Awareness and +5 Grit for every registered driver.', [['career.stat.driver.awareness', 5], ['career.stat.driver.nerve', 5]], {}),
  T('professional-organization', 'trainer', 3, 'Professional Organization', 'Wages cost 10% less: Cycle salaries are cut and Series wages are rebated after each race.', [['career.wages.pct', -0.1]], {}),
  T('maker-of-champions', 'trainer', 'capstone', 'Maker of Champions', 'Exceptional personnel: +5% driver consistency and training costs 10% less.', [['race.driver.consistency.pct', 0.05], ['career.training.progress.pct', 0.1]], {}),
  // ---- Strategist: preparation and Endowments ----
  T('prepared-competitor', 'strategist', 1, 'Prepared Competitor', 'Start each Series with a small prepared bonus to speed.', [['race.team.start.pct', 0.02]], {ranks: 3, group: 'strategist-timing'}),
  T('know-your-rivals', 'strategist', 1, 'Know Your Rivals', 'Scout notes on every rival in your Series, as if you had hired a Scout.', [['career.scout.rivals', 1]], {}),
  T('course-familiarity', 'strategist', 1, 'Course Familiarity', 'You learn every line: +3% cornering grip in races.', [['race.chariot.handling.pct', 0.03]], {}),
  T('reward-insight', 'strategist', 1, 'Reward Insight', 'See the Boon card of your next Endowment offer before the race.', [['career.endowment.preview', 1]], {}),
  T('late-momentum', 'strategist', 2, 'Late Momentum', 'Gain speed in the final lap.', [['race.team.lateLap.pct', 0.03]], {group: 'strategist-timing'}),
  T('expanded-selection', 'strategist', 2, 'Expanded Selection', 'One extra Endowment offered each time.', [['career.endowment.choices', 1]], {group: 'strategist-selection'}),
  T('second-thoughts', 'strategist', 2, 'Second Thoughts', 'Reroll an Endowment offer once per Series.', [['career.endowment.rerolls', 1]], {group: 'strategist-selection'}),
  T('adaptive-planning', 'strategist', 2, 'Calculated Risk', 'Blood Pact Boons cost half the condition.', [['career.pact.cost.pct', -0.5]], {}),
  T('build-specialist', 'strategist', 2, 'Build Specialist', 'Endowments that match your style are offered more often.', [['career.endowment.styleWeight', 0.25]], {}),
  T('reward-architect', 'strategist', 3, 'Reward Architect', '15% of Boon cards are drawn one rarity step higher.', [['career.endowment.rarity', 0.15]], {}),
  T('master-planner', 'strategist', 3, 'Master Planner', 'Start each Series holding a free Boon.', [['career.endowment.free', 1]], {}),
  T('grand-strategist', 'strategist', 'capstone', 'Grand Strategist', 'Exceptional adaptation: one extra Endowment choice, one free reroll, +4% speed after a Strategy change.', [['career.endowment.choices', 1], ['career.endowment.rerolls', 1], ['race.team.strategy.pct', 0.04]], {}),
  // ---- Tactician: race execution ----
  T('clear-signals', 'tactician', 1, 'Clear Signals', 'Strategies take effect more strongly.', [['race.strategy.effect.pct', 0.04]], {ranks: 3}),
  T('quick-response', 'tactician', 1, 'Quick Response', 'Strategy and Ability changes land faster.', [['race.response.pct', 0.05]], {ranks: 3}),
  T('master-strategist', 'tactician', 1, 'Master Strategist', '+2 Strategy uses per race for your driver.', [['race.strategy.uses', 2]], {}),
  T('ability-expertise', 'tactician', 2, 'Ability Expertise', 'Active Abilities work better.', [['race.ability.effect.pct', 0.08]], {group: 'tactician-focus'}),
  T('signal-mastery', 'tactician', 2, 'Signal Mastery', 'Strategies work better and cool down sooner.', [['race.strategy.effect.pct', 0.08]], {group: 'tactician-focus'}),
  T('offensive-doctrine', 'tactician', 2, 'Offensive Doctrine', 'Hits land harder; you take a bit more.', [['race.damageDealt.pct', 0.06], ['race.damageTaken.pct', 0.02]], {group: 'tactician-stance'}),
  T('defensive-doctrine', 'tactician', 2, 'Defensive Doctrine', 'Take less damage from hits.', [['race.damageTaken.pct', -0.06]], {group: 'tactician-stance'}),
  T('clean-racer', 'tactician', 2, 'Clean Racer', 'Honors Racing only: better cornering and drafting.', [['race.honors.handling.pct', 0.04]], {group: 'tactician-discipline'}),
  T('combat-specialist', 'tactician', 2, 'Combat Specialist', 'Combat Racing only: weapon and ram damage.', [['race.combat.damageDealt.pct', 0.06]], {group: 'tactician-discipline'}),
  // Item 52 (Mack 2026-12-05): the first Active Ability slot is free; Tactician opens the second near the bottom
  // of the tree and the third after the Shared Mastery band.
  T('second-ability', 'tactician', 2, 'Second Active Ability', 'Carry a second Active Ability in each Series: Endowments can fill ability slot 2.', [['career.ability.slots', 1]], {}),
  T('third-ability', 'tactician', 3, 'Third Active Ability', 'Carry a third Active Ability in each Series: Endowments can fill ability slot 3.', [['career.ability.slots', 1]], {}),
  T('perfect-timing', 'tactician', 3, 'Perfect Timing', 'Ability cooldowns are shorter.', [['race.ability.cooldown.pct', -0.12]], {}),
  T('tactical-supremacy', 'tactician', 3, 'Tactical Supremacy', 'Strategy and Ability bonuses stack further.', [['race.tactics.bonus.pct', 0.08]], {}),
  T('master-of-the-arena', 'tactician', 'capstone', 'Master of the Arena', 'Exceptional execution: +8% Strategy and Ability effect, 10% shorter cooldowns.', [['race.strategy.effect.pct', 0.08], ['race.ability.effect.pct', 0.08], ['race.ability.cooldown.pct', -0.1]], {}),
  // ---- Shared Mid-Tier Masteries: exactly one is required before any advanced talent ----
  T('fortune-favors', 'shared', 'shared', 'Fortune Favors the Bold', 'Risk and reward: +10% purse Gold for every race you win.', [['career.prize.wins.pct', 0.1]], {group: 'shared'}),
  T('the-long-game', 'shared', 'shared', 'The Long Game', 'Sustained development: driver, beasts and chariot regain 5 condition between races, and training costs 5% less.', [['career.recovery.pct', 0.05], ['career.training.progress.pct', 0.05]], {group: 'shared'}),
  T('excellence-above-all', 'shared', 'shared', 'Excellence Above All', 'Your best driver, beasts and chariot perform 3% better.', [['race.team.best.pct', 0.03]], {group: 'shared'}),
  T('against-all-odds', 'shared', 'shared', 'Against All Odds', 'Resilience: damage you take is reduced 5%, more when behind.', [['race.damageTaken.pct', -0.05]], {group: 'shared'}),
  T('master-of-opportunity', 'shared', 'shared', 'Master of Opportunity', 'One extra Endowment card in every offer and 3% off market purchases.', [['career.discount.purchase', 0.03], ['career.endowment.choices', 1]], {group: 'shared'}),
  T('racing-dynasty', 'shared', 'shared', 'Racing Dynasty', '+5 Driving for the driver and +5 Speed for both beasts in every registered team.', [['career.stat.driver.driving', 5], ['career.stat.beasts.speed', 5]], {group: 'shared'}),
]);

export const TALENT_BY_ID = Object.freeze(Object.fromEntries(TALENTS.map(t => [t.id, t])));
export const isShared = t => t.tier === 'shared';
export const isCapstone = t => t.tier === 'capstone';
export const isKeystone = t => t.tier === 3;
export const isAdvanced = t => t.tier === 3 || t.tier === 'capstone';
export const rankCost = t => COSTS[t.tier];
export const fullCost = t => rankCost(t) * t.ranks;
export const talentsOf = branch => TALENTS.filter(t => t.branch === branch);
