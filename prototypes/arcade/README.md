# Arcade race prototype (step 1)

Standalone test of live, controller-driven races for a possible Arcade build of Blood and Thunder.
Low-poly flat-shaded 3D made entirely in code with Three.js (no sprites), rendered at a low resolution for a retro look.

- One oval circus track, the player's turnout (chariot, driver, two beasts in stable colours) against 3 AI rivals.
- Gamepad (standard mapping) and keyboard. Chase and driver cameras.
- Handling: bends push beasts wide if taken too fast (Horses faster, Storm Elk grip better), slipstream behind rivals, bumping, wall scrapes.
- Not wired to the career yet. `window.lastArcadeResult` shows the placings shape a career hook would return.

Build: `npm i --no-save three@0.170.0 && node prototypes/arcade/build.mjs out.html`
