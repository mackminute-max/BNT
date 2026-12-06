# Stage 2 test guide: Facilities

Build: `blood-and-thunder-stage2.html` (full game). **Start a new career**: old saves fail to load with "start a new career" (the Facilities data changed).

## Where
Home Stable > Headquarters > **Facilities** tab (right edge). Left page lists the buildings with level and status plus total upkeep; right page is the selected building.

## Try, in order
1. **Overview**: Barn, Workshop, Bunk House, Training Grounds, Recruitment Hall and Infirmary show "Level 0 of N" (Bunk House/Barn/Workshop/Hall 5, Training Grounds 4, Infirmary 3). Headquarters and Rock of Legend have no improvements.
2. **Build the Barn**: select Barn, read "Build it" (effect, price, upkeep change, Gold after), press Build. Gold drops, the list shows Level 1 of 5, upkeep each Series rises.
3. **Bunk House**: shows driver beds and Specialist rooms used/total. Build it, then check the rooms grow (1, 3, 5, 7, 9, 12).
4. **Improvements** (lower on each right page): each shows price, upkeep and why it can't be bought yet (needs a level, needs Gold, needs a Master Builder, "arrives in a later update"). Buy one (for example Driver Quarters after Bunk House level 1); it shows Installed and capacity rises.
5. **Staff posts**: Barn, Workshop, Training Grounds and Infirmary show "0 of N filled" with the professions that will fit. Staff arrive in the next stage.
6. **Series lock**: during a Series every Build/Improve stamp is greyed with "Improve between Series".
7. **Upkeep and suspension**: finish a Series with too little Gold. The facility you couldn't pay is "Suspended" (red box): no care or discounts, places kept. Between Series, press **Recommission** and pay the one missed bill. An HQ Day to Day notice also points to it.
8. After a Series, "After <Series>: upkeep paid X of Y Gold" appears on the left page.

## Notes
- Numbers are in Dev Tools > Economy "Facilities: ...".
- Alchemy Laboratory and Enchanting Chamber are hidden until Consumables and Fittings.
- Check script: `node scripts/browser/facilities-check.cjs` (after `npm run build:arcade`).
