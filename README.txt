Frostgate gate asset test

This isolated checkout contains the standalone Frostgate race preview.
For the current three-lap race with six rigged turnouts, run
Play Frostgate Without Outlines.cmd. Press Enter or controller Start to race.
Press P to pause and F to toggle the free camera while paused.
Use Edit Frostgate Scenery.cmd to edit the infield and export a JSON layout.
The checked-in race layout lives in assets/terrain/frostgate-scenery.json.

For a fresh Windows checkout, install Node.js and put the Godot 4.7.2
Windows executables in runtime/ as Godot_v4.7.2-stable_win64.exe and
Godot_v4.7.2-stable_win64_console.exe. Open project.godot in that editor
once to import the assets before running a launcher.

Start it with Play Frostgate Preview.cmd. Press O to toggle outlines.
Play Imported Frostgate Gate.cmd runs the same course with the supplied
GLB fitted to the verge and a matte material override.
Play Repainted Frostgate Gate.cmd uses the same fitted GLB and applies
the replacement 2048px albedo and roughness maps in assets/. Run
python paint_gate_atlas.py to regenerate those maps from the supplied GLB.
Inspect Frostgate Gate.cmd loads the repainted gate with free flight and
no race. Hold the right mouse button to look, use WASD to fly and Q/E to
move vertically. The mouse wheel changes speed, Shift boosts, F reframes
the gate, O toggles outlines, and Esc exits.
Inspect Painted Model Gate.cmd uses the originally modeled gate with the
separate nine-material paint sheet at assets/gate-painted-materials.png.
The same free-camera controls apply.
Play Painted Model Gate.cmd runs that gate in a three-lap, six-turnout race.

Inspect Frostgate Driver.cmd opens a separate 3D stage for the driver rig.
Use the dropdown or 1–9 to select poses and clips, Space to pause, and
right-drag and the wheel to orbit and zoom. This scene has no race bridge.
The model, bone hierarchy and animation clips are in driver_model.gd.
The gate asset is in frostgate_gate.gd and gate_surface.gdshader. Its
build parameters are track half-width, beam clearance, independent
footing elevations and slopes, and optional sign text (empty for blank).
It receives its framing from the track and has no gameplay collision.

To capture the gate from the grid, run:
node bridge.mjs --node-only --field --frostgate --career-venue-capture
Add --gate-detail to capture a close-up instead.

Blood and Thunder — Godot Arcade proof

Launch Play Arcade Proof.cmd. It needs Node.js with a built-in WebSocket
client and the locally installed Google Chrome. Portable Godot is included.
The proof serves its embedded viewer and sends race state over loopback.
It does not need a connection to the internet. BNT_CHROME can override
the path to chrome.exe if Chrome is installed somewhere else.

Play Six Turnout Test.cmd starts the field test. The five rivals are
driven by Arcade AI. All six use the horse and basic chariot prototype
artwork with separate team colors. The player starts at the back.
Controls are the same as the solo proof.

Play Six Turnout - Node.cmd runs the same field test without Chrome.
It needs the installed Node.js and the included portable Godot. It keeps
the existing Arcade code in a Node compatibility adapter with an in-memory
DOM and no GPU renderer. Some Three.js scene and pose work is still built
and updated because the race code calls it. No browser profile is used.
The original six-turnout launcher remains available for comparison.

Enter or controller Start    Start the race
W / Up or right trigger      Drive
S / Down or left trigger     Brake
A / D, arrows or left stick  Steer
Esc                          Exit

Close and reopen the proof to run again. This is one horse turnout,
one lap, clear weather, and daytime on the real Arcade Short Oval.
Godot renders the burgundy-and-brass turnout and Imperial Circus track
from the JavaScript state. The presentation pass includes an articulated
trot-to-gallop blend, moving reins, spoked wheels, painted-style ground,
arena landmarks, low sun, shadows and dust. These are prototype assets.
The lower, centered camera follows the same interpolated pose as the
turnout. An 80 ms presentation buffer smooths uneven state arrivals.
Controls still go to the race companion as soon as they are sampled.

The companion uses a headless Chrome instance and a disposable profile.
It loads only the embedded Stage 2 race viewer. The management shell,
career store and saves are not loaded. The viewer was extracted from the
FnF PreAlpha v0.2 equivalent of blood-and-thunder-stage2-arcade-updated.html,
matching the 7ca39c18 working source revision. The proof applies its
configuration, input and telemetry hooks in memory. The stock browser
renderer remains active at low resolution, so this measures the prototype
bridge as built, not the cost of a renderer-free JavaScript engine.

From this folder, node bridge.mjs --verify runs an automated wall-contact
and full-lap check against the JavaScript authority.
node bridge.mjs --smoke checks the live Godot connection headlessly.
node bridge.mjs --lap-smoke drives a complete lap through Godot and checks
that a wall contact and finish are reported by the Arcade authority.
node bridge.mjs --visual-smoke runs the Godot renderer at a requested
1920×1080, saves gate-preview.png and art-preview.png, and prints timing
and straight-line motion data. proof-preview.png shows the previous
blockout for comparison.
node bridge.mjs --field-smoke runs the six-turnout 1080p benchmark on
the opening section and saves field-grid.png and field-preview.png.
It reports CPU frame intervals, pair-contact steps and input acknowledgements.
Input acknowledgement measures from sending a command to receiving the
Arcade tick that consumed it. It excludes rendering and display delay.

Add --node-only to --field-smoke to benchmark the Chrome-free version.
node bridge.mjs --parity uses Chrome as the reference. It captures one
generated grid, shares the post-generation RNG state, isolates Three.js
UUID randomness in the test only, and replays the same controls with a
manual clock. It checks contacts, RNG draw count, racer state and results.
Only intermediate continuous values allow a 1e-9 absolute tolerance.

Windows playtest packaging
The packaging folder contains the executable launcher source and the
PowerShell export script. It uses the Godot 4.7.2 Windows x64 release
template and Node v26.13.1. Run the script with -OutputDirectory pointing
to a new folder. Zip the entire output folder for delivery.

Disposable career handoff probe
Run node career-probe.mjs with the pinned BNT source checkout under
career-reference. It starts an M6 Intro Series in memory, routes one
actual Node Arcade race through the existing career host and worker,
checks rejection and duplicate handling, and reopens the official race
journal. The probe uses an in-memory backend instead of IndexedDB or
desktop save files. It is separate from the portable playtest.

Playable career fixture
Play Disposable Career.cmd opens the First Dustroad Cup in Godot.
It uses the same race controls and ships the result back to the pinned
career host. On completion the screen shows the official Race 1
standings, the player's turnout condition, and the scheduled next event.
Choose an offered Endowment when prompted, then select Prepare Race
to continue the Intro Series with its official points and turnout condition.
Close and reopen to
view the saved result or restart an unfinished event from the gate.
After the final standings, choose Settle Series to apply normal career
awards, payroll, and recovery. If eligible, choose and claim a single
Legacy Reward. The next launch opens the saved receipt.
From that receipt, choose an available local Series to see its entry fee
and race count. Enter Series registers your current turnout through the
career rules and opens the first race. Close and reopen to resume the
registered event without paying the entry fee again.
If your turnout is withdrawn because it cannot start, choose Finish
Rivals’ Races to resolve the remaining schedule and reach settlement.

Its only persistent file is Career Playtest Data/intro-series.json.
Automation uses the separate Career Playtest Test Data directory.
Play Rally Result Checkpoint.cmd opens a separate copy in Rally Checkpoint
Data for testing the Wolfcrest Masters handoff from Race 1 to Race 2.
The portable Arcade EXE and browser career saves are independent.

Venue production order
Build and playtest Frostgate Arena in the Redgrass Reach style first.
Play Frostgate Preview.cmd opens its three-lap, six-turnout Arcade preview with no
career save required. Press O to compare the scene with and without
comic outlines.
Reuse the venue workflow on a point-to-point rally. Before producing the
full track roster, audit layouts for exact duplicates and near matches,
including mirrored, rotated, and start-shifted versions. Compare how
distinct layouts drive using corner sequences, straights, width, grade,
banking, and passing opportunities. Resolve duplicates before scaling
venue artwork. Regional reuse of a layout is intentional.
