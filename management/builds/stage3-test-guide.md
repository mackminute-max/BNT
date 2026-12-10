# Stage 3 test guide: Staff and Specialists

Build: `blood-and-thunder-stage3.html` (full game). **Start a new career**: Stage 2 careers keep the old 3-role staff.

## Try, in order
1. **Recruit**: Town > Recruitment Hall > Staff. Each candidate shows profession, quality and their fixed **Abilities** (passive or directed work) before signing. Sign one.
2. **Roster**: Home Stable > Headquarters > Facilities > **Staff Roster** (bottom of the left list). Left: everyone with post and Work Capacity (WC). Right: WC this Cycle, post, passive abilities (Working, or Off with the reason), directed work with a live preview of cost and result.
3. **Posts**: Facility staff (Mechanic in Workshop, Beast Handler in Barn, and so on) need a post. Build the building first, then press "Post to ..." on the roster or "Post Here" in that building's detail (Facilities tab). "Take Off Post" reverses it.
4. **Directed work**: pick a target (and rating or improvement where asked), read the preview, press Do This. Gold and WC drop; WC refills each Cycle. Projects ("Begin Project") ask for confirmation, run several Cycles, switch the person's passives off, and can be cancelled (no refund).
5. **Series lock**: during a Series everything is read-only.
6. **Race Preparation**: after entering a Series, the page lists "Staff effects (fixed for this Series)" when any passive or preparation applies.

## Notes
- Check script: `node scripts/browser/staff-check.cjs` (after `npm run build:arcade`).
- Numbers are provisional (see plans/stage3-staff-rules.md).
