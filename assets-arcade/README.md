# Arcade art

Art for the Arcade build only (`npm run build:arcade`). The Classic build never reads this folder.

Each file here replaces the file with the same name and folder under `assets/`:

| Put it in | Replaces | Example |
|---|---|---|
| `assets-arcade/art/` | portraits, beasts, chariots, stables (`assets/art/`) | `BNT_ART_Beast_StormElk_Base_01.webp` |
| `assets-arcade/ui/` | title splash and main menu backgrounds (`assets/ui/`) | `title-splash.jpg`, `menu-zarashi.jpg` |
| `assets-arcade/music/` | music (`assets/music/`) | same file names as `assets/music/` |

New art files that follow the normal naming rules can also be added here, and the Arcade build will pick them up.

Anything not replaced falls back to the Classic art, so the current artwork is the placeholder until arcade versions exist.

`assets-arcade/ui/theme.css` (optional) is added after the normal theme, so arcade menus can override colours and fonts.
