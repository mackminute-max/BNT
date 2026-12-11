// WBNT Renown Level broadcasts (Career Progression & Tutorial handoff v1.1, Mack 2026-12-11). One per level that
// opens a system, trimmed from the handoff's candidate scripts to what the live game does, and worded with
// "Renown Level" and no level numbers (the levels are tunable in Dev Tools > Progression). Each plays once per
// career on the first management screen outside a Series after the level is reached (wbnt.js). Where the
// system has its own page, the level broadcast replaces that page's first-visit broadcast (REPLACES).
// Level 15 (Sponsorships) waits for a sponsorship system, so it has no broadcast yet.
const S = (title, key, lines) => ({title, key, program: 'Race Day. Every Day.', segment: 'Career Milestone', art: 'Explaining', time: '1:00', lines});
export const LEVEL_SCRIPTS = Object.freeze({
  'WBNT-CAREER-01': S('Goals', 'goals', [
    ['ROOKS', ['There is more to a racing career than the next finish line. You now have access to **Long Term Goals** and **Short Term Goals**, in Headquarters under Goals.']],
    ['MAGS', ['Read what each Goal actually asks of you, and what it pays. A Short Term Goal gives your next outing some direction; a Long Term Goal gives you something to build towards.']],
    ['ROOKS', ['You can hold one of each. A Long Term Goal is achieved once per career, and it carries a Mastery Point for later.']],
    ['MAGS', ['A Goal is a direction, not a reason to enter a race your Turnout cannot handle.']],
  ]),
  'WBNT-CAREER-02': S('5-Race Series', 'series5', [
    ['ROOKS', ['Five races! The **5-Race Series** now takes the place of the three-race Series on the Racing Grounds board.']],
    ['MAGS', ['Five starts also mean five chances to discover what you forgot to prepare. Check your driver, both beasts and the chariot before you enter.']],
    ['ROOKS', ['Your **Endowments** between races matter more over a longer Series. A quick advantage is useful, but so is keeping your Turnout fit to finish.']],
    ['MAGS', ['And remember, a Series is sealed once you enter. Purchases and equipment changes wait until it is over.']],
  ]),
  'WBNT-CAREER-03': S('Renown Goals', 'renownGoals', [
    ['MAGS', ['Time to look at **Renown Goals**. The racing associations of Vaern now offer you work, in Headquarters under Renown.']],
    ['ROOKS', ['Your **Renown** is everything you have earned, and it sets your **Renown Level**. Your **Reputation** is what you have to spend.']],
    ['MAGS', ['Spending Reputation never lowers your Renown or your level, so there is no need to hoard it.']],
    ['ROOKS', ['Read the requirements on each Goal before you take it. You can hold three at a time.']],
  ]),
  'WBNT-CAREER-04': S('Bunk House and Specialists', 'stableStaff', [
    ['ROOKS', ['A successful Stable is more than the Turnout crossing the line. You can now build up the **Bunk House** and hire **Stable-Based Specialists**: the people who work in your Barn, Workshop, Training Yard and Infirmary.']],
    ['MAGS', ['Every Specialist needs a room in the Bunk House, and a stable-based one needs the building they work in before their services start.']],
    ['ROOKS', ['Two professionals with the same title can offer quite different services. Read each candidate’s capabilities in the Recruitment Hall.']],
    ['MAGS', ['Contracts carry a signing cost and wages. Hire for the work you need, not the impressive title, and leave enough Gold for payday.']],
  ]),
  'WBNT-CAREER-05': S('Barn Upgrades', 'barn', [
    ['MAGS', ['The **Barn** can now be built up. Those beasts do the pulling, and they deserve more attention than the paint on your chariot.']],
    ['ROOKS', ['Each level adds stalls and improves the recovery your beasts get after every Series. Compare the price, the upkeep and the benefits listed in Headquarters under Facilities.']],
    ['MAGS', ['Natural recovery is not a cure for every injury. Check each beast’s Condition and injuries, and arrange treatment when it is needed.']],
    ['ROOKS', ['A bigger Barn can be a sound investment. Just make sure you can afford the upkeep.']],
  ]),
  'WBNT-CAREER-06': S('Workshop Upgrades', 'workshop', [
    ['ROOKS', ['The **Workshop** can now be developed, with better maintenance and cheaper repairs for your chariots.']],
    ['MAGS', ['Start with the chariot’s Condition, Integrity and Wear, then compare the upgrade’s cost, upkeep and benefits.']],
    ['ROOKS', ['A stock chariot is already a complete racing machine. Fittings are optional, and additional hardware uses the chariot’s Hardware Capacity.']],
    ['MAGS', ['Look at the drawbacks as well as the benefits, and check the competition’s rules before fitting combat equipment.']],
  ]),
  'WBNT-CAREER-07': S('Training Yard', 'training', [
    ['MAGS', ['The **Training Yard** is open. Time to work on your racing rather than simply hoping the next race goes better.']],
    ['ROOKS', ['Your Drivers and Beasts can now train their attributes. Review each one, the attribute it improves and the price.']],
    ['MAGS', ['Training has limits. Check the improvement offered before you spend any Gold or Reputation.']],
    ['ROOKS', ['The Yard itself can be built up too, so the Turnout that raced improves after each Series.']],
  ]),
  'WBNT-CAREER-08': S('Field-Based Specialists', 'fieldStaff', [
    ['ROOKS', ['Your Stable can now employ **Field-Based Specialists**. Their work reaches beyond the walls of the Stable.']],
    ['MAGS', ['A Scout or a Strategist can help you learn about the rivals you face; Recruiters, Logistics Specialists, Business Managers and Publicists work on people and money. Read the actual capabilities before signing.']],
    ['ROOKS', ['Field-based staff need no workplace, but they still need a Bunk House room, a contract and wages.']],
    ['MAGS', ['If you have one spare room, decide whether another Workshop hand or someone gathering information is more useful to you.']],
  ]),
  'WBNT-CAREER-09': S('7-Race Series', 'series7', [
    ['ROOKS', ['Seven races now await those ready for a longer **Series**, beside the five-race Series on the board.']],
    ['MAGS', ['At this length, look beyond your fastest opening race. Check the condition of the whole Turnout and the supplies you carry.']],
    ['ROOKS', ['Each official race uses one unit of your equipped race supply, whether you use it or not. You cannot return to the Marketplace between races.']],
    ['MAGS', ['Seven races give you more time to make good decisions. They also give a bad decision more time to catch up with you.']],
  ]),
  'WBNT-CAREER-10': S('Mastery and the 9-Race Series', 'mastery', [
    ['ROOKS', ['A milestone in your racing career! **Mastery** and the **9-Race Series** are open, and with them your first Mastery Point. The national Championship is now open to you too, once you have earned its Renown.']],
    ['MAGS', ['From now on, each Renown Level pays one **Mastery Point**. Points you earned from Goals before today are waiting for you.']],
    ['ROOKS', ['Mastery offers six branches: Patron, Beastmaster, Engineer, Trainer, Strategist and Tactician. Check the cost and requirements before you invest; you do not have to spend a point the moment it arrives.']],
    ['MAGS', ['Ordinary races no longer pay Mastery Points. Long Term Goals still do, and winning a nine-race Series lets you choose one as your completion bonus.']],
  ]),
});
// First-visit broadcasts the level broadcasts replace (Mack 2026-12-11): their page is the system the level opens.
export const REPLACES = Object.freeze({'WBNT-HQ-003': 'WBNT-CAREER-01', 'WBNT-TRAININGYARD-001': 'WBNT-CAREER-07', 'WBNT-HQ-004': 'WBNT-CAREER-10'});
