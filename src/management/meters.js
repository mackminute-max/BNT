// Endurance, Nerve and Wear as the player sees them (Mack 2026-12-05): each is full at 100 and drains.
// The career keeps its internal fields (beast fatigue, driver strain, chariot wear; 0 = fresh).
import {meterOf} from '../arcade/meters.js';
export const METER_LABEL = Object.freeze({fatigue: 'Endurance', strain: 'Nerve', wear: 'Wear'});
export const meterValue = internal => Math.round(meterOf(internal));
export const meterText = internal => `${meterValue(internal)} / 100`;
