// Every Trackside Event card, merged. Ids must be unique across files (the validator checks).
import {LEGACY_CARDS} from './legacy.js';
import {MANAGEMENT_CARDS} from './management.js';
import {CONSEQUENCE_CARDS} from './consequences.js';
import {ENCOUNTER_CARDS} from './encounters.js';
export {ENDOWMENT_FLAVORS} from './flavors.js';
export const CARD_SOURCES = Object.freeze({legacy: LEGACY_CARDS, management: MANAGEMENT_CARDS, consequences: CONSEQUENCE_CARDS, encounters: ENCOUNTER_CARDS});
export const ALL_CARDS = Object.freeze(Object.assign({}, ...Object.values(CARD_SOURCES)));
