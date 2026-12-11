// Every module that registers Dev Tools tunables (item 46). Importing this makes the whole registry
// available to the Dev Tools pages. New tunable tables: register with src/config/tuning.js and add
// the module here.
import '../config/difficulty.js';
import '../arcade/race-rules.js';
import '../arcade/meters.js';
import '../arcade/beast-fight.js';
import '../arcade/abilities.js';
import '../arcade/handling.js';
import '../arcade/strategies.js';
import '../arcade/incidents.js';
import '../arcade/setpieces.js';
import '../arcade/opportunities.js';
import '../arcade/consumables.js';
import '../arcade/tracks.js';
import '../arcade/sfx-triggers.js';
import '../sim/endowments.js';
import '../career/gear.js';
import '../career/economy/catalog.js';
import '../career/m6/stable-care.js';
import '../career/m6/markets.js';
import '../career/m6/rewards.js';
import '../career/renown/ledger.js';
import '../career/renown/career.js';
import '../career/renown/levels.js';
import '../career/renown/upgrades.js';
import '../career/m6/parlor.js';
import '../career/m6/bookmaker.js';
import '../career/m6/arcade-odds.js';
export * from '../config/tuning.js';
