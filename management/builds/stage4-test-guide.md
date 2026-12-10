# Stage 4 test guide: Chariot Fittings

Build: `blood-and-thunder-stage4.html` (full game). **Start a new career**: Stage 3 careers load but have no fittings, and show the older chariot equipment.

## Try, in order
1. **Buy**: Town > Marketplace > **Gear**. The list shows race supplies and **Chariot fittings** (3 Budget, 3 Standard and sometimes a Premium per market renewal). Select one: slot, tier, effects, hardware capacity and mount. Buying applies at once. The **Sell** bookmark lists fittings you own and what they sell for (asks to confirm).
2. **Fit and swap**: Home Stable > Workshop > **Fittings** tab. Left page: the chariot (pick which one at the top), its model (Speed 4 / Basic 6 / Combat 8 hardware capacity), the 10 component slots and the hardware. Right page: your store. **Compare** a part to see **Stock, Current and With this part** side by side, then **Fit**, or **Swap** if it replaces a part in the same slot or mount group. Reasons it cannot go on show in red (capacity, a conflicting mount, a Series running). Remove, and **Return to Stock** for the exact stock chariot. Fitting and removing are free.
3. **Barn Assembly**: Barn > Turnouts > Assembly > Chariot fittings position shows the same store and Compare/Fit/Swap for the Turnout's chariot.
4. **Specialists**: Chariot Engineer, Weaponsmith (Workshop), Enchanter and Mage (the new Enchanting Chamber, which needs Workshop level 3) are recruitable. Their directed work forms now offer fitting and enchantment pickers (make a fitting, enhance, remove, move or reforge an enchantment).
5. **Racing Grounds**: an all-Honors Series refuses a chariot that carries combat-only fittings; the Enter Series button shows why. (Open question for Mack: should any Series with an Honors race refuse them? Currently only all-Honors Series.)
6. **Race Preparation**: lists the fittings and, under "Staff and fitting effects (fixed for this Series)", the resolved values the race will use (signed, after staff effects and caps).

## Notes
- Starting legacy equipment (two name-only pieces) still appears under Gear; it has no measured effect.
- Check script: `node scripts/browser/fittings-check.cjs [races]` (after `mkdir -p dist && npm run build:arcade`). It runs the screens and a paired race on Hard, stock vs fitted (Honors for pace, Combat to prove the new combat hooks run). The race test page reads fittings from `localStorage['bnt-arcade-test-fit']`.
- Numbers are provisional (see plans/stage4-fittings-rules.md); the full balance audit is a separate pass.
