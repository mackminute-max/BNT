import {tuneGroup} from '../config/tuning.js';
// Every place the race plays a recorded sound, with its default clips and settings (Mack 2026-12-04).
// The audio tuning tool edits these and exports the changes. clips: names from sfx-data.js (or a
// candidate from the tuning tool). vol: level, rate: pitch, jit: random pitch spread, gap: shortest time
// between plays (s), off: start offset into the clip (s).
export const GROUPS = [['hooves', 'Hooves'], ['impacts', 'Chariot hits and wood'], ['weapons', 'Weapons'], ['abilities', 'Abilities and pickups'], ['beasts', 'Beasts and voices'], ['crowd', 'Crowd and horns'], ['weather', 'Weather'], ['beds', 'Loops that follow the race'], ['menus', 'Menu sounds']];
const T = (group, id, label, where, clips, vol, o = {}) => ({ group, id, label, where, clips, vol, rate: o.rate ?? 1, jit: o.jit ?? 0.1, gap: o.gap ?? 0.03, off: o.off ?? 0, loop: o.loop || false });
const n = (p, k) => Array.from({ length: k }, (_, i) => p + '_' + i);
export const TRIGGERS = [
  T('hooves', 'hoof_dirt', 'Hoofbeat: dirt and sand', 'Every beast stride beat near the camera on dirt or sand (quieter for rivals)', n('hoof_dirt', 6), 0.36, { jit: 0.14, gap: 0.015 }),
  T('hooves', 'hoof_hard', 'Hoofbeat: gravel and stone', 'Every beast stride beat on gravel or stone', n('hoof_hard', 6), 0.85, { jit: 0.12, gap: 0.015 }),
  T('hooves', 'hoof_mud', 'Hoofbeat: mud', 'Every beast stride beat in mud or heavy rain', n('hoof_mud', 4), 0.85, { jit: 0.12, gap: 0.015 }),
  T('impacts', 'ram', 'Chariot ram / big hit', 'Ramming, collisions, weapon hits, debris hits, lightning thump (the main impact)', n('ram_wood', 3), 0.9, { jit: 0.16, gap: 0.04 }),
  T('impacts', 'ram_layer', 'Heavy hit: low layer', 'Added under the biggest hits', ['hit_thud'], 0.4, { gap: 0.12 }),
  T('impacts', 'clang', 'Metal clang', 'Chariot clash, lance clash, wall bump with a weapon, hammer', n('clang', 3), 0.7, { jit: 0.12, gap: 0.05 }),
  T('impacts', 'scrape', 'Wall scrape', 'Your chariot scraping a wall or debris', n('scrape', 4), 0.55, { gap: 0.25 }),
  T('impacts', 'skid', 'Slide / skid', 'Your chariot sliding sideways in a bend (replaced the tyre-skid clip)', ['scrape_1', 'scrape_2', 'g_wheels_tire_skid_gravel'], 0.2, { rate: 0.9, gap: 0.45 }),
  T('impacts', 'brace', 'Brace for a pass', 'You cut across a rival who braces', n('cloth', 2), 0.6, { gap: 0.3 }),
  T('impacts', 'wood_break', 'Chariot wreck', 'A chariot breaks apart near the camera', ['wood_break'], 0.85, { gap: 0.2 }),
  T('weapons', 'whip', 'Whip crack', 'You whip (full) and the repeat crack while whipping (quieter)', ['whip_0', 'g_whip_hip_whip_snap_crack_05_ddu'], 0.34, { rate: 0.89, jit: 0.06, gap: 0.25 }),
  T('weapons', 'swing', 'Weapon swing', 'You swing a flail, mace, axe or spear, or fire a hand weapon', ['swing_0', 'swing_1'], 0.52, { gap: 0.2 }),
  T('weapons', 'hit_metal', 'Hit: metal', 'Lance hit', ['hit_metal'], 0.7, { gap: 0.08 }),
  T('weapons', 'hit_gore', 'Hit: gore', 'Weapon hit (half of them)', ['hit_gore'], 0.7, { gap: 0.08 }),
  T('weapons', 'hit_spear', 'Hit: spear on wood', 'Weapon hit (the other half)', ['a150_combat_mel_impact_02'], 0.65, { gap: 0.08 }),
  T('weapons', 'arrow', 'Crossbow bolt', 'You fire the crossbow', ['arrow'], 0.8, { gap: 0.1 }),
  T('abilities', 'pow_thunder', 'Ability: Thunder Burst', 'The Pow when this ability fires', ['a150_magic_spel_lightning_spell_impact_1'], 0.8, { rate: 0.93, jit: 0.1, gap: 0.2 }),
  T('abilities', 'pow_secondwind', 'Ability: Second Wind', 'The Pow when this ability fires', ['g_weather_nt_loop_weather_wind_whipp'], 0.55, { rate: 0.97, jit: 0.1, gap: 0.2 }),
  T('abilities', 'pow_brace', 'Ability: Brace for Impact', 'The Pow when this ability fires', ['a150_magic_spel_healing_spell_impact_14'], 0.64, { rate: 1.21, jit: 0.05, gap: 0.2 }),
  T('abilities', 'pow_perfectline', 'Ability: Perfect Line', 'The Pow when this ability fires', ['sp_magic_wind_spell'], 0.57, { rate: 0.64, jit: 0.1, gap: 0.2 }),
  T('abilities', 'pow_savage', 'Ability: Savage Assault', 'The Pow when this ability fires', ['g_beasts_mn_designed_orc_male_attac'], 0.66, { rate: 1.13, jit: 0.05, gap: 0.2 }),
  T('abilities', 'pow_focus', 'Ability: Absolute Focus', 'The Pow when this ability fires', ['a150_magic_spel_retro_charge_electric_off_stereoup_03'], 0.19, { rate: 0.79, jit: 0.1, gap: 0.2 }),
  T('abilities', 'pow_breath', 'Ability: Catch Your Breath', 'The Pow when this ability fires', ['sp_magic_wind_spell'], 0.67, { rate: 0.65, jit: 0.1, gap: 0.2 }),
  T('abilities', 'pow_steady', 'Ability: Steady the Team', 'The Pow when this ability fires', ['a150_magic_spel_emp_01'], 0.32, { rate: 0.8, jit: 0.1, gap: 0.2 }),
  T('abilities', 'pow_shout', 'Ability shout', 'Sometimes added to the Pow (40%)', ['shout_orc'], 0.55, { gap: 1 }),
  T('abilities', 'pickup', 'Item picked up / used', 'You use an item', ['coins'], 0.39, { rate: 0.87, gap: 0.1 }),
  T('beasts', 'snort', 'Beast snort', 'Beasts snort when you whip (half of them) and at the start', n('snort', 2), 0.6, { gap: 0.8 }),
  T('beasts', 'huff', 'Beast huff (bison)', 'Replaces a snort one time in four', ['huff_0'], 0.6, { gap: 0.8 }),
  T('beasts', 'howl', 'Wolf howl', 'Distant, now and then at dusk and night', ['howl_0'], 0.22, { gap: 5 }),
  T('beasts', 'shout_win', 'Victory cry', 'You win a race', ['shout_win'], 0.7, { gap: 2 }),
  T('crowd', 'cheer', 'Crowd cheer', 'Overtakes, big moments, the finish near the stands', ['cheer_a_0', 'cheer_a_1', 'cheer_b_0', 'cheer_b_1', 'cheer_c_0', 'cheer_c_1'], 0.8, { jit: 0.06, gap: 0.5 }),
  T('crowd', 'cheer_ooh', 'Crowd "ooh"', 'Crashes and near misses (the cheer, pitched down)', ['cheer_a_0', 'cheer_a_1', 'cheer_b_0', 'cheer_b_1', 'cheer_c_0', 'cheer_c_1'], 0.55, { rate: 0.82, jit: 0.06, gap: 0.5 }),
  T('crowd', 'horn_start', 'Horn: start', 'THUNDER! at the start of the race', ['horn_start'], 0.85, { jit: 0.02, gap: 1 }),
  T('crowd', 'horn_lap', 'Horn: final lap', 'FINAL LAP', ['horn_lap'], 0.85, { jit: 0.02, gap: 1 }),
  T('crowd', 'horn_win', 'Horn: finish', 'You win, or the race ends', ['horn_win'], 0.85, { jit: 0.02, gap: 1 }),
  T('weather', 'thunder', 'Thunder', 'Lightning flashes in a storm', ['thunder_0', 'thunder_1'], 0.9, { jit: 0.05, gap: 2 }),
  T('beds', 'bed_wheel_roll', 'Wheels: dirt and sand', 'Loop under your chariot; louder and higher as you speed up (vol = level, rate = pitch multiplier)', ['wheel_roll'], 1, { loop: true, jit: 0 }),
  T('beds', 'bed_wheel_gravel', 'Wheels: gravel and stone', 'Same, on gravel and stone', ['wheel_gravel'], 1, { loop: true, jit: 0 }),
  T('beds', 'bed_wheel_wood', 'Wheels: mud', 'Same, in mud (heavy creak)', ['wheel_wood'], 1, { loop: true, jit: 0 }),
  T('beds', 'bed_crowd', 'Crowd murmur: open air', 'Loop that swells beside the stands', ['crowd_loop'], 1, { loop: true, jit: 0 }),
  T('beds', 'bed_hall', 'Crowd murmur: caverns', 'Loop used in cavern halls', ['crowd_hall'], 1, { loop: true, jit: 0 }),
  T('beds', 'bed_wind', 'Wind', 'Loop in windy weather', ['wind_loop'], 1, { loop: true, jit: 0 }),
  T('beds', 'bed_fire', 'Fire crackle', 'Loop in caverns and at dusk and night', ['fire_loop'], 1, { loop: true, jit: 0 }),
  T('beds', 'synth_crowd', 'Old generated crowd hiss', 'The synthesised crowd noise that swells near the stands (the recorded crowd loops replace it; default off)', [], 0, { loop: 'synth' }),
  T('beds', 'synth_rumble', 'Old generated ground rumble', 'Low rumble that follows your speed', [], 1, { loop: 'synth' }),
  T('beds', 'synth_rain', 'Generated rain hiss', 'Rain in wet weather (there is no recorded rain yet)', [], 1, { loop: 'synth' }),
  T('beds', 'synth_wind', 'Generated wind', 'Wind in gusty weather (the recorded wind loop plays on top)', [], 1, { loop: 'synth' }),
  T('menus', 'ui_click', 'Menu: click', 'Switching the highlighted ability', ['ui_click_0', 'ui_click_1', 'ui_click_2'], 0.6, { jit: 0.02 }),
  T('menus', 'ui_ok', 'Menu: confirm / chime', 'A boon alert, lap time, gaining a place', ['ui_ok'], 0.6, { jit: 0.02 }),
];
export const SFX_MASTER = tuneGroup('audio', 'master', 'Sound effects', {level: 0.55}, [['level', 'Master sound-effects level', 0, 1.5, 0.01]]);
// Dev Tools (item 46, Audio page): every sound's volume, pitch, pitch spread and gap, one group per menu group
for (const [g, title] of GROUPS) {
  const list = TRIGGERS.filter((t) => t.group === g);
  if (list.length) tuneGroup('audio', g, title, Object.fromEntries(list.map((t) => [t.id, t])), list.flatMap((t) => [
    [t.id + '.vol', t.label + ': volume', 0, 2, 0.01], [t.id + '.rate', t.label + ': pitch', 0.25, 3, 0.01],
    [t.id + '.jit', t.label + ': pitch variation', 0, 0.6, 0.01], [t.id + '.gap', t.label + ': shortest gap (s)', 0, 1, 0.005],
  ]));
}
export const BY_ID = Object.fromEntries(TRIGGERS.map((t) => [t.id, t]));

