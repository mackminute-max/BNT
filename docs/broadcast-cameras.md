# WBNT broadcast cameras: hand-off for Godot (Codex)

Mack (2026-12-11): the Gambling Den spectator race must look like a TV broadcast, not a follow cam. Static trackside cameras that hand off to follow shots and aerial coverage, with the WBNT logo in the corner.

Update (Mack, 2026-12-11, later): **no follow cameras.** Coverage is set camera positions around the track that the director cuts between, plus the aerial view; the aerial is the only camera that moves with the field. The browser version is built and is the reference. Build the same director in Godot.

Reference code: `src/arcade/broadcast-cam.js` (the whole director, about 280 lines, no THREE and no DOM), the view glue in `src/arcade/race.js` (`broadcastCamera`, search `BC`), the graphics in `src/arcade/broadcast-ui.js`, tests in `tests/arcade-broadcast.test.js`. Port it line for line; the numbers live in the `BROADCAST` table at the top.

## Rules that must hold
- The director only **reads** the race. It never touches race state, and has its own seeded stream (`mulberry32(seed ^ 0xB0ADCA57)`) and its own clock (the sum of frame dt, not race time). Results must be identical with or without it.
- Same seed and same frames in, same shots out. No use of the race RNG, no wall-clock, no Godot randf().
- It runs only for spectator races (Gambling Den). Player races keep their chase cameras. The camera key in a spectator race switches between Broadcast and an aerial view over the backed turnout.

## Inputs each frame
`update(dt, view)` with `view = {state, racers, raceTime, raceLength, featuredId}`; racers carry `id, s, d, v, wx, wy, wz, dx, dz, wrecked, finished`. `featuredId` is the turnout the viewer backed (small interest bonus). `raceLength = laps * lap length`.
`note(type, data)` is called for race events as they happen (protocol 1.2/1.3 event names): `wreck`, `incident.wheelOff`, `incident.start` (bolt), `hazard.hit`, `ramHit`, `blow`, `hurt`, `setpiece.warn`, `setpiece.fall`, `finish`.
Track data comes from the track snapshot (centre line points with x,y,z, tangent, normal; width; length; lap; start; closed). The director needs: point at s (position, tangent, normal), clearance (distance from a point to the nearest road, for placing cameras clear of other stretches), and the ground height at a point (terrain, so cameras never sit under a hill). Stands: list of `{a, z, side}` (stand runs in s, and which side of the road).

## Camera set per track (`buildStations`)
- Closed and open tracks: one trackside camera about every 130 m of centre line (step jittered 0.75 to 1.25), each 4 to 7 m beyond the road edge, 2.2 to 4.8 m above ground (x0.7 in caverns). On a bend (turn over the 56 m chord above 0.28 on the cross product) the camera stands on the **outside** of the bend; on straights sides alternate. Skip the position if the nearest road other than this one is closer than half width + 3.5, then try the other side; skip a side when a grandstand covers it (side matches and s in [a-8, z+8]).
- One finish-gantry camera on the line, 6 m beyond the edge, 2.6 m up, on the first side that is clear.
- Arenas: 8 stand cameras on an ellipse just outside the bounds, 11 m up. No finish camera. Joust and Practice have no finish shot.

## Shots
`grid` (countdown): slow orbit around the field, radius 17 + n/2, 9 m up. `static`: locked at a station, pans to the subject (look point 6 m ahead of it), telephoto: `fov = 2 atan(13 / distance)` clamped 14 to 60 degrees. `aerial` (blimp; "crane" in caverns, 8 m up): 52 m up, 22 m behind and swaying 16 m side to side around the pack centre (subject and up to 3 neighbours within 60 m). `incident`: static if a station is 22 to 80 m from the event (95 for set pieces), else a fixed camera high over the site (30 m up, 18 m back on each axis) that turns to the subject. `finish`: gantry camera on the leader from 190 m out, held until 3.5 s after the winner crosses. `results`: orbit of the finish line.
A shot has `rate.pos` and `rate.look` (easing per second, Infinity = locked). A **cut** snaps position, aim and fov; otherwise ease with `1 - exp(-dt * rate)`.

## Cut rules
1. Countdown: grid. Results state: results orbit.
2. Leader within 190 m of the line, once per race: finish.
3. An event not yet shown with interest at least 5 cuts away (after the current shot is 1.2 s old, and only if it outranks the current shot): wreck 9, wheel off 7, bolt 6, hazard hit 5, set piece warn/fall 11 (held through the fall plus about 4 s; a rockfall is the Ironhold cave collapse set piece). Rams and blows (2.5) and hard hurts (3) only raise the battle score.
4. Otherwise pick a subject: score = rank (1st 3, 2nd 1.5, 3rd 1, else 0.3) + backed turnout bonus 1.3 + battle bonus (a neighbour within 11 m along and 9 m across) + 25% of any live event weight + a little noise. Pick the kind by weight: normal static 0.7, aerial 0.3; in a battle static 0.6, aerial 0.4. After a static shot static x0.5; after an aerial static x1.5; never the same kind three times running (x0.15). When no station suits a static shot, use the aerial.
5. A static shot picks among the best three stations that are 70 to 250 m ahead of the subject (corner stations +30; nearest to 150 m ahead preferred; avoid the last four used). It ends when the subject is 38 m past the camera, or after 11 s. Aerial lasts 10 s, incident 5.5 s. A shot also ends when its subject wrecks or finishes (after 0.5 s).

## Graphics
WBNT mark (`assets/ui/shell/wbnt-logo.webp`, 240x160) in the top-left, about 132 px wide at 1280 wide, with a red LIVE tag under it. A small camera tag bottom-left ("THE GRID", "TRACKSIDE 4", "BLIMP", "WRECK!", "ROCKFALL!", "FINISH LINE") that shows for 2.6 s after each cut. Hide the player's own HUD (place box, pace, damage, powers); keep the standings board, lap, time, radio and alerts.

## Check
Run the same fixtures as `tests/arcade-broadcast.test.js` (oval seed 303, 2015 wreck race, arena-ring seed 808) in Godot and compare the shot list (kind, cut frame) with the JS director's within a few frames; with the ported stream it should match exactly. Start with `node scripts/browser/arcade-broadcast-check.cjs oval 32` for screenshots of the browser look.
