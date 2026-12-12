# Blood and Thunder: browser (JS) build for side-by-side testing

Built 12 December 2026 from the same code as the Godot Pre-Balance Build (branch integration/pre-balance, commit 498ad47).

**To start:** double-click `blood-and-thunder-jsrace.html`. It opens in your web browser (Chrome or Edge work best). It is a large file, so give it a few seconds to load.

## What is the same

- **All management screens.** The Godot build shows these same HTML screens inside its window, so every page matches: the New Career flow (tiles three across, no Package step), Renown levels and their unlocks, Race supplies in the Market, Race Day conditions, the post-race Turnout breakdown, withdraw handling, events, Den betting.
- **The race rules.** The Godot game runs this same JavaScript race engine in the background and only draws it. Speeds, damage, incidents, supplies, circumstances and AI are identical. Any difference you feel is in the drawing, camera, sound or controls, not the rules.

## What is different (look here when you compare)

| Area | Browser build | Godot build |
|------|---------------|-------------|
| Look | The older tuned Three.js look: its lighting, time of day, crowd, trackside dressing per venue, slipstream wind streaks, dust and slide spray | Bold art, new venue kits and terrain |
| Horse | The older code-built horse | New horse rig (horse B) |
| Start / finish | Chequered stripe on the road only | Gate or chequered flag poles |
| Incidents and cave collapse | Sound, screen shake, radio and simple placeholder shapes on the road | Full incident visuals and the cave collapse set piece |
| Weather and crowds (circumstances) | Effects apply; shown mostly through the Race Day ledger and radio | Extra visuals (cold morning, gusts, packed grandstand) |
| Gambling Den race | Arcade viewer with the WBNT trackside cameras | Godot Den broadcast |
| Saves | Kept in the browser, separate from the Godot saves | %APPDATA%\BloodAndThunder\saves |
| Window | Browser tab; P changes picture size | Desktop window that scales |
| Demos | None | Demos folder |

## Controls in a race

| Action | Keyboard | Controller |
|--------|----------|------------|
| Drive / rein in | W / S (or arrows) | RT / LT |
| Steer | A / D | Left stick |
| Whip | Space or Shift | A |
| Ram left / right | Q / E | LB / RB |
| Weapon left / right | Z / X | X / B |
| Ability / next ability | F / G | Y / D-pad left |
| Use item | H | D-pad right |
| Camera | C | View |
| Pause | Esc | Menu |

Note: the weapon-right key is **X** here, and **C** in the Godot build.

## Checked before delivery

- A new career, then a full three-race Series raced in the browser: all three races finished, results and rewards were collected, Renown Level went from 0 to 2, no errors.
- The New Career flow and the Renown level check both passed.

## Not checked

- Nobody has played it by hand with a controller or sound.
