# Godot project in version control

This folder (`godot/` in the repository) is the source of the Godot build. The working copy that runs is `Claude Work\Godot Game` on Mack's PC. After changing it, run `Claude Work\sync-godot.ps1` to copy the source into the repository clone.

Not in the repository, so a fresh checkout cannot run by itself:

| Left out | What it is |
| --- | --- |
| `runtime/` | Godot 4.7.2 executables |
| `assets/` art (`*.glb`, `*.png`) | Models and textures, about 195 MB. The `.import` settings are committed. |
| `bnt/` | Bundled copy of the JavaScript race engine (the repository's `src/`) |
| `seam/web/management.html` | Built management page, about 45 MB |
| `replays/*.jsonl` | Recorded races used by the replay checks |
| `.godot/`, `.local-user/`, `review/` | Caches, local profiles and captures |
