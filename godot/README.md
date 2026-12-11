# Blood and Thunder

Run the Windows launchers from this project. They use the bundled Godot 4.7.2 runtime and import the project on first use. The full game checks `node\node.exe` before PATH. Quick Race uses Node.js on PATH. The management screens use the Microsoft Edge WebView2 Evergreen Runtime. Music starts muted, and the in-game switch saves your choice.

| Launcher | Use |
| --- | --- |
| `Play Blood and Thunder.cmd` | Open management. From a career, go to Town → Racing Grounds → Competitions, enter a Series, and choose **To the Starting Line**. After the result saves, return to the stable to see the Race Wrap-Up. |
| `Quick Race.cmd` | Run a standalone race with a protocol track and venue. Defaults to Short Oval with Frosthall Wild. |
| `View Tracks.cmd` | Browse the catalog and venue kits. Add `--chase` for the chase view and `--asset-labels` to see placeholder IDs. Use **Edit venue overrides** for hand placement. |
| `Inspect Driver Actions.cmd` | Inspect the fitted drivers, poses, gear and both handedness settings. Run one of the three launchers first on a clean checkout so Godot imports the art. |

```powershell
& '.\Play Blood and Thunder.cmd'
& '.\Quick Race.cmd' --track=st-crossed-bridges --venue=N4-curban
& '.\Quick Race.cmd' --track=hill-rally --venue=N8-wild --tod=dawn
& '.\Quick Race.cmd' --track=arena-twin --venue=N6-rural
& '.\Quick Race.cmd' --track=short-oval --venue=N5-purban --surface=stone
& '.\Quick Race.cmd' --frostgate-preview
& '.\View Tracks.cmd' --track=grand-oval --venue=N1-wild --chase
```

Press **Enter** or controller **Start** to begin and continue. **W/S** or **RT/LT** drives and brakes. **A/D** or the left stick steers. **Space/A** whips. **Q/E** or **LB/RB** rams. **Z/C** or **X/B** uses weapons. **F/Y** uses the selected ability, **Tab/D-pad left** cycles abilities, and **X/D-pad right** uses the item. **P/View** pauses.

## Project layout

| Path | Contents |
| --- | --- |
| `main.tscn`, `main.gd`, `arena_art.gd` | Race presentation, HUD, chase camera, Turnouts and Frostgate preview. |
| `shell.tscn`, `shell.gd`, `addons/godot_wry/`, `seam/` | Management WebView, local host, result delivery and return to management. |
| `race/` and `replays/` | Godot protocol client, loopback transport and checks. The v1 contract is in `bnt/docs/godot-race-protocol.md`. |
| `bnt/` | Bundled JavaScript race authority and test inputs. |
| `track/`, `venue/`, `data/` | Snapshot adapter, ribbon and arena geometry, venue dressing, catalog and editor. |
| `horse_rig.gd`, `quadruped_*.gd`, `race_driver.gd`, `driver_*.gd`, `driver_fits/` | Horse gait rig, driver rigs, protocol-driven poses and original supplied fit assets. |
| `%APPDATA%\BloodAndThunder\` | Desktop saves, result ledgers and logs. Autoplay uses separate test directories. Set `BNT_SAVE_DIR` to change the save and result location. |

The bundled executable pair stays in the local `runtime/` folder, which is ignored for a future repository checkout. Restore that pair from the supplied Windows runtime before launching a checkout. See [LARGE_ASSETS.md](LARGE_ASSETS.md) for sizes.

## Headless checks

Run from this project directory in PowerShell.

```powershell
$env:APPDATA = Join-Path $PWD '.local-user'
$env:LOCALAPPDATA = $env:APPDATA
$godot = '.\runtime\Godot_v4.7.2-stable_win64_console.exe'
& $godot --headless --audio-driver Dummy --import
& $godot --headless --audio-driver Dummy --script res://race/replay_check.gd
& $godot --headless --audio-driver Dummy --script res://track/track_check.gd
& $godot --headless --audio-driver Dummy --script res://venue/venue_check.gd
& $godot --headless --audio-driver Dummy --script res://venue/venue_check.gd -- --chase-budget
& $godot --headless --audio-driver Dummy --script res://horse_check.gd
& '.\Check Driver Actions.ps1' -Replay
& $godot --headless --audio-driver Dummy -- --two-races-check
& $godot --headless --audio-driver Dummy res://shell.tscn -- --crash-check
node seam/protocol-check.mjs
node seam/check-lifecycle.mjs
node seam/check-save-stand-in.mjs
& $godot --headless --audio-driver Dummy --script res://race/live_scene_check.gd -- --track=st-crossed-bridges --venue=N4-curban
```
