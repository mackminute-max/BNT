// Gambling Den spectator races on the arcade engine (plan B1). The race is the event's arcade race on its own
// seed with every turnout on the AI (arcade-odds.js); the viewer plays that same race, step for step, so what you
// watch is the result that settles. The official rows are computed here, outside the save transaction, and
// handed to settlement as a one-time capability (the same trust pattern the sim race used).
import {fingerprint} from '../cycles/contracts.js';
import {denOfficialRows} from './arcade-odds.js';
const capabilities=new WeakSet();
export function denCompletion(state){const a=state?.m6?.gambling?.den?.active;if(state.championshipFoundation.activeId||!a)throw Error('No spectator race to settle');if(fingerprint(a.event.setup)!==a.event.setupHash)throw Error('Spectator setup identity changed');const cap=Object.freeze({source:fingerprint(state),eventId:a.eventId,rows:denOfficialRows(a.event)});capabilities.add(cap);return cap;}
export function requireDenCompletion(cap,state){if(!capabilities.has(cap)||cap.source!==fingerprint(state)||cap.eventId!==state.m6.gambling.den.active?.eventId)throw Error('Trusted spectator race result required');return structuredClone(cap.rows);}
