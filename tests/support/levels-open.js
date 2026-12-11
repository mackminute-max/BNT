// Tests written before Renown Levels (2026-12-11) drive careers that have earned little or no Renown. Importing
// this FIRST (before any game module) opens every level-gated system through the Dev Tools tune, so those tests
// keep checking what they were written for. tests/renown-levels.test.js checks the gates themselves.
const keys = ['goals', 'series5', 'renownGoals', 'bunkhouse', 'stableStaff', 'barn', 'workshop', 'yard', 'training', 'fieldStaff', 'series7', 'series9', 'mastery', 'sponsorships'];
globalThis.__BNT_TUNE__ = {...(globalThis.__BNT_TUNE__ ?? {}), ...Object.fromEntries(keys.map(k => ['progression.unlocks.' + k, 0]))};
