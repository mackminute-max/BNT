# Trackside Events v2: content schema

Written for whoever fills the event catalog (Codex briefs X2 and X3, or a Claude thread). The
engine is `src/career/m6/events.js`. Cards live in `src/career/m6/event-catalog/`. The
validator (`validateCatalog`) enforces every rule below that code can check, and
`tests/events-v2.test.js` fails if any card breaks one.

## 1. Where content goes

| File | What goes in it | Brief |
|---|---|---|
| `event-catalog/legacy.js` | The 28 original cards. Leave them alone, except to fix a bug. | none |
| `event-catalog/management.js` | Ordinary Series-close cards (about 25) | X2 |
| `event-catalog/consequences.js` | Cards that answer what happened in the Series (about 12) | X2 |
| `event-catalog/encounters.js` | Place- and nation-bound cards: Market, Recruitment, Den, regional (about 12) | X3 |
| `event-catalog/flavors.js` | Regional flavor lines for existing Endowments (about 10) | X2 |

Each file exports one frozen object keyed by card id. Ids are unique across all files.
Don't edit `events.js`, the UI, or the save format. If you need a new effect, trigger,
guard or race key, write it down as a request instead of adding it.

## 2. How the engine uses cards

- When a Series closes, one card takes the closure slot. It waits on the Home Stable page until
  the player answers it, or until the next Series closes and replaces it.
- **Priority:** first come consequence cards whose trigger is a real loss (tier 2), then other
  consequence cards (tier 1), then the ordinary deck. Within a tier, cards are picked by
  `weight`.
- **No repeats:** an ordinary card (or its `family`) is not drawn again within the last 20
  draws. If nothing fresh is eligible, the oldest draws come back first. Guards never relax.
  Consequence cards skip this rule, because the loss they answer is real.
- **Guards:** a card is drawn only if its `requires` are met, its `nations` include the
  current nation, its trigger fired, and at least one of its choices is open. A choice with
  `requires` is hidden until the player qualifies. A choice is never retargeted.
- **Settle once:** risk rolls are seeded by career, Series, card and choice, so reloading the game
  doesn't change them.

## 3. Card fields

```js
cardId: {
  title: 'The Broken Gate',          // at most 40 characters
  text: 'Something hit the paddock gate…', // the setup, at most 320 characters
  location: 'HS',                    // badge: HS Home Stable, MP Marketplace, RC Recruitment,
                                     //        GD Gambling Den, TS Town, RES After the Series
  requires: ['beast'],               // optional guards (section 5)
  nations: ['N4'],                   // optional: only drawn in these nations (N1..N8)
  when: 'driverDied',                // optional: makes it a consequence card (section 6)
  rival: true,                       // optional: true = a rival from this nation, most hated first;
                                     //   'culprit' = the stable that wrecked you (consequence cards only)
  weight: 1,                         // optional 1..5, default 1
  family: 'otherCardId',             // optional: shares the no-repeat slot with that card (regional variants)
  choices: [ /* 2 or 3 */ ],
}
```

Nations: N1 Northreach, N2 Frosthall, N3 Greenvale, N4 Ironhold, N5 Sundaran, N6 Karthen,
N7 Velmora, N8 Zarashi.

### Choice fields

```js
{
  label: 'Rebuild it properly (90 Gold)', // at most 70 characters; a cost must show as "(N Gold)"
  cost: 90,                               // optional Gold paid first, 1..500
  requires: ['staff:Security Specialist'],// optional: the choice is hidden unless met
  effects: [['beasts', -5]],              // optional, applied in order
  text: 'New oak, iron straps…',           // what happened (required unless there is a risk)
  risk: {chance: 60,                      // % it goes well, 5..95; shown as low, moderate or high risk
    win: [['beasts', -5]], winText: '…',
    lose: [['injure', 'beast', 'Minor']], loseText: '…'},
}
```

At least one choice per card must have no `requires`.

**Every choice must cost something** (Mack's direction: drama, not free declines). Each v2
choice needs a Gold cost, a risk, or at least one harmful effect: lost Gold, Reputation or
condition, an injury, facility damage, a grudge going up, or a bad status. "Decline and nothing
happens" fails validation. Legacy cards are exempt.

## 4. Effects

| Effect | Meaning | Limits |
|---|---|---|
| `['gold', n]` | Gold (never below 0) | -500..500 |
| `['rep', n]` | Reputation (through the Renown ledger) | -20..20 |
| `['favor', faction, n]` | Reputation with a faction (`authority`, `ring`, `house` = the current nation's House, or a House id) | -25..25 |
| `['beasts', n]` / `['drivers', n]` / `['chariots', n]` | Condition of every live beast, driver or chariot | -40..40 |
| `['injure', 'beast'\|'driver', level]` | Injures one, chosen by seed. Never heals: an injury never drops a level | Minor, Major, Critical |
| `['rivalForm', n]` | The card's rival gets better or worse | -4..4, rival cards only |
| `['rivalOut']` | The rival's driver sits out a Series | rival cards only |
| `['grudge', n]` | The rival's grudge (0 to 3) | -3..3, rival cards only |
| `['status', kind, amount, series]` | **New.** A lasting effect on the next 1 to 3 Series (see below) | amount -50..50, not 0 |
| `['status', 'race', key, ±1, series]` | **New.** A flag for the race layer (set pieces, incidents) | known keys only |
| `['item', 'gear', consumableId, n]` | **New.** Consumables into stock: `potion`, `salve`, `stimulant`, `repair` | 1..5 |
| `['item', 'fitting', fittingId]` | **New.** A live fitting into the store (worth nothing on resale) | `FIT-…` ids with `live` |
| `['offer', category, pct]` | **New.** A one-off discount on the next purchase: `beast`, `chariot`, `signing` (driver), `service`, `entry`, `market` | 5..50 % |
| `['facility', id\|'any', gold]` | **New.** Damage: a built facility shuts until the player pays to repair it | 10..400 |
| `['quest', faction, goalId\|null]` | **New.** The faction hands over a Goal (its first offer if null). Nothing happens if three are active | faction or `house` |

Status kinds:

| Kind | What it does at the next Series entry | Sign |
|---|---|---|
| `nerve` | Driver Nerve drops by `amount` | positive hurts |
| `endurance` | Both beasts' Endurance drops by `amount` | positive hurts |
| `wear` | The chariot's Wear meter drops by `amount` | positive hurts |
| `purse` | Series Gold rewards change by `amount` % | negative hurts |
| `acclaim` | Series Reputation rewards change by `amount` % | negative hurts |

Statuses show on the Home Stable panel ("Hanging over your stable") until they run out. At most 8
are kept.

**Race keys** go into `x.m6.events.flags[key]` (-1 or +1) for the Series being entered. The race
items read them. A key that is not yet live may still be used, but then the card text must not
promise a race effect the race doesn't have yet.

| Key | Read by | +1 | -1 |
|---|---|---|---|
| `setpiece.ironhold-collapse` | R2 (cave collapse) | the roof may come down (more likely) | tunnels shored (suppressed) |
| `incident.beast-spooked` | R1 (incidents) | a beast is spooked (bolt/stumble odds up) | settled |

New set pieces (Northreach avalanche, Sundaran bridge, Frosthall ice) get a key here when R2 adds
them. A consequence card can answer one with `when: 'setpiece:<name>'`, for example
`setpiece:ironhold-collapse`. R2 writes the key into `x.m6.setPieces` when it fires.

## 5. Guards (`requires`)

`driver`, `beast`, `chariot` (one is alive and available) · `rival` (the card has a bound rival) ·
`grudge` (that rival holds a grudge) · `injuredDriver`, `injuredBeast` · `quest` (room for
another Goal) · `staff:<Profession>`, for example `staff:Fixer` or `staff:Security Specialist`
(the stable employs one) · `facility:<id>` (built and not shut: `bunkhouse`, `barn`, `workshop`,
`yard`, `infirmary`, `hall`, `chamber`) · `gold:<n>` (the treasury holds at least n).

Use guards so a card never asks about something the player doesn't have. Don't offer to heal a
beast that is dead, and don't write a Fixer choice for a stable with no Fixer.

## 6. Consequence triggers (`when`)

| Trigger | Tier | Fires when, in the Series that just closed |
|---|---|---|
| `driverDied` | 2 | one of your drivers was killed (`{fallen}` = their name) |
| `beastDied` | 2 | one of your beasts was killed (`{fallen}` = its name, if no driver died) |
| `chariotDestroyed` | 2 | your chariot was destroyed |
| `driverInjured` | 2 | your driver came home Major or Critical |
| `withdrew` | 2 | your Turnout was withdrawn or forced out |
| `wreckedByRival` | 1 | a rival stable wrecked you (`rival: 'culprit'` binds it) |
| `won` / `firstWin` | 1 | you won the Series, or won one for the first time |
| `lastPlace` | 1 | you finished last in the standings |
| `setpiece:<name>` | 1 | that set piece happened in one of your races |

## 7. Text tokens and wording

Tokens: `{team}`, `{driver}`, `{rival}` (rival cards only) and `{fallen}` (consequence cards
only). Labels may use tokens too.

Player wording (the validator checks the first four):
- Turnout, never "Racing Unit".
- Honors Racing or clean racing, never "pure racing".
- Mastery, never "Legacy".
- Series, never "run".
- Endowments, never "boons". Strategy, never "Signs". Renown (lifetime, never spent) and
  Reputation (what you spend).
- No Tavern as a place to go (a tavern in a story is fine). No new map locations. Underground
  dealings happen at the Gambling Den.

Tone: blood and thunder. Choices should hurt, tempt or scare. The best cards leave a mark that
lasts (a status, a grudge, an injury, a shut barn) and come back later through consequences.

## 8. Endowment flavor lines

```js
{endowment: 'iron-nerves', nations: ['N1'], text: '…'}   // text at most 160 characters
```

`endowment` is the Endowment's id from `src/career/m4/catalog.js` (`RUN_REWARDS`), or an Active
Ability or Boon id. The line shows in italics under the Endowment's description when the
Series is in one of the listed nations. Leave out `nations` to show it everywhere. Flavor only:
no numbers and no promises.

## 9. Exemplars

- `consequences.js` → `emptySeat`: a driver death. A costly funeral, vengeance on the culprit
  (grudge +2), or moving on (Reputation down, Nerve hit).
- `management.js` → `brokenGate`: pay, gamble (injury plus a spooked beast in the next race), or a
  Security Specialist choice.
- `encounters.js` → `ironholdRumble`: Ironhold only. It reaches into the race through the
  cave-collapse set piece key, with a Fixer choice.

## 10. Checklist before handing back

1. `node --test tests/events-v2.test.js tests/phase-4-events.test.js` passes.
2. Each new card has 2 or 3 choices, and every choice costs something.
3. Guards cover every target the text mentions.
4. Wording follows section 7.
