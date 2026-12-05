# Blood and Thunder — WBNT Racing Commentary Catalog

Revision 0.3 | Candidate for owner review | Original dialogue | 2026-12-05

WBNT — The Voice of the Track. Race Day. Every Day.

## Authority and editorial direction

Based on the v1.0 consolidated package: `BNT_WBNT_Character_and_Dialogue_Guide_v1.1.md` (including individual and joint writing prompts), `BNT_WBNT_Tutorial_Script_Catalog_v1.23.md` (especially Day to Day, Race Preparation, Live Racing, Race Results and Series Results), and `Blood_and_Thunder_Game_Flow_and_Interface_Bible_v1.0.md`, GF-006.02–04. The new catalog supplements, not replaces, the tutorials.

Rooks is a polished Sundaran human career broadcaster, knowledgeable, theatrical and optimistic. Mags Varga is a Frosthall Hill Dwarf, retired international charioteer, Sundaran Open Cup competitor and Founders’ Cup winner. She is direct, sophisticated about tactics, good-humored and authoritative. Both love racing. Neither is a caricature or habitual foil. No new named historical competitors, achievements, dialect, modern Earth references or fabricated race outcomes.

## Reading and selection conventions

Each numbered group identifies a situation, not a new gameplay event or an implementation contract. Each Rooks or Mags line is an independent alternative unless marked Exchange. Exchanges are ordered and intended for an uninterrupted broadcast window, generally outside active racing. Use live lines individually in the compact commentary strip. Do not let flavor displace critical warnings, action feedback or sporting events. No mandatory commentary frequency, queue, audio implementation or new mechanic is specified.

Tokens are editorial placeholders, not runtime field names: `{driver}`, `{entrant}`, `{other}`, `{venue}`, `{series}`, `{rank}` (spoken ordinal), `{leader}`, `{lap}`, `{laps}`, `{checkpoint}`, `{points}`, `{gap}` (formatted with units), `{completed}`, `{scheduled}`, `{nation}`, `{ability}`, `{surface}`, `{new_rank}`. Resolve only from actual disclosed information. Omit a line if a required token or condition is unavailable. Entrant means the particular Turnout's published competitive identity, not necessarily a unique Stable. Do not infer cause, intent, injury, rules violation, final order, or future result from a visual impression. All event-specific groups are conditional on supported observable information. Generic lines do not claim new features.

Start calls follow the actual control-active transition; readiness is not a start. Countdown calls are optional only where an authoritative countdown exists. No false-start rules, mandatory gate, horn or flag mechanism implied. Race finish and Series standings use official classification, not stale live rank. Practice excludes competition-specific honors, points and rewards unless actually supported. Silence is appropriate when no suitable line exists. All text below is Candidate.


## Revision 0.2 expansion notes

This revision adds alternative result calls, conditional performance observations, standings discussion, campaign retrospective, career milestones, national racing color and general exchanges. It preserves all previous IDs and dialogue; no additional station identification or sign-off lines are introduced. National color is based on the Racing Culture & Traditions sections of the Vaern Eight Nations Canon v1.0; the existing character guide v1.1 and tutorial catalog v1.23 remain the voice references. No proposed venue, new historical achievement or specific new racing rule is established here.

Use close/large margins only when the official information supports the description. Comparisons with previous positions, first achievements, repeat titles, points differences, settlement outcomes and promotion/relegation require actual disclosed data; these are editorial conditions, not requests to implement tracking. Use rank wording that resolves grammatically (e.g. third), and gap wording with its correct units. A fatality line requires explicit confirmation and must not be paired with banter. Regional culture lines describe traditions, not the attributes of every individual or guaranteed equipment performance. Longer exchanges are intended primarily for post-race, post-Series or other quiet broadcast windows. Do not interrupt critical information to deliver flavor. General color and event-specific analysis are alternatives, not mandatory sequences.

## Revision 0.3 — National Championship coverage

C15 and C16 are dedicated to the seven ordinary national Championships described in GF-005.02 and the actual results flow in GF-006.03–04. They supplement C10–C13 rather than replacing those general-purpose pools. Do not use national title calls for ordinary Series, Invitationals, standalone cups, or Sundaran Championship League rounds merely because their names include “Championship.” An individual Championship race win is not a national title. C15 uses official round results and ongoing standings where specified; C16 uses the official final outcome, with a separate pending-result group. Prefer the specific national pool for matching events; ordinary commentary remains available when applicable. Do not stack redundant calls. No new mandatory UI, audio, triggers, scoring, qualification, or retained history. Use existing tokens only; in C16.07 `{leader}` means the confirmed final champion, not a provisional leader. `{series}` is the actual published competition name. Titles, first/repeat status, geographic unlocks, recurrence and settlement must be confirmed before use. No automatic travel or professional league entry. No new station identification.

## WBNT-C01 — Pre-Race introductions


### C01.01 — Opening broadcast — known venue and Series

**WBNT-C01-01-01**

**ROOKS:**\
Welcome to {venue}, and to another contest in the {series}!

**WBNT-C01-01-02**

**ROOKS:**\
The competitors are assembled at {venue}. A new chapter in this Series awaits.

**WBNT-C01-01-03**

**MAGS:**\
Good to be back at the races. Let's see what these Turnouts can do.

**WBNT-C01-01-04**

**MAGS:**\
Everyone looks respectable before the start. The course tends to sort that out.


### C01.02 — General anticipation — pre-start

**WBNT-C01-02-01**

**ROOKS:**\
The promise of a fine race is before us. The result, happily, remains to be decided.

**WBNT-C01-02-02**

**ROOKS:**\
A fresh contest, an eager field, and every position still to be earned.

**WBNT-C01-02-03**

**MAGS:**\
You can learn plenty about a Turnout in the paddock. You learn rather more on the course.

**WBNT-C01-02-04**

**MAGS:**\
Preparation's done. Now comes the part you can't do with a ledger.


### C01.03 — Course format — confirmed oval / circuit / rally respectively

**WBNT-C01-03-01** · oval

**ROOKS:**\
An oval contest today. Familiar geometry, but no shortage of decisions.

**WBNT-C01-03-02** · oval

**MAGS:**\
Same corners every lap. Doesn't mean you get to take them the same way.

**WBNT-C01-03-03** · circuit

**ROOKS:**\
An irregular circuit awaits the field at {venue}.

**WBNT-C01-03-04** · circuit

**MAGS:**\
Different bends ask different questions of a Driver.

**WBNT-C01-03-05** · rally

**ROOKS:**\
From the starting point to the finish, the rally offers a road of its own.

**WBNT-C01-03-06** · rally

**MAGS:**\
No coming round for another look at that bend. Make the first one count.


### C01.04 — Pre-race exchange — no specific outcome

**WBNT-C01-04-01**

**ROOKS:**\
There is something rather splendid about a field of Turnouts awaiting the start.

**MAGS:**\
Aye. They're all still in one piece.

**ROOKS:**\
A distinction we shall endeavor to appreciate.

**WBNT-C01-04-02**

**MAGS:**\
You can tell when a Driver's done the preparation properly.

**ROOKS:**\
And when the preparation meets the opposition?

**MAGS:**\
That's why we're here.


## WBNT-C02 — Starting procedures and race starts


### C02.01 — Waiting for actual start — not yet control-active

**WBNT-C02-01-01**

**ROOKS:**\
The field is readying itself for the start.

**WBNT-C02-01-02**

**ROOKS:**\
All attention now turns to the starting line.

**WBNT-C02-01-03**

**MAGS:**\
Steady now. The race hasn't begun.

**WBNT-C02-01-04**

**MAGS:**\
Plenty of time for heroics once they're actually racing.


### C02.02 — Supported countdown — only at corresponding displayed value

**WBNT-C02-02-01** · actual 3

**ROOKS:**\
Three!

**WBNT-C02-02-02** · actual 2

**ROOKS:**\
Two!

**WBNT-C02-02-03** · actual 1

**ROOKS:**\
One!


### C02.03 — Actual racing start — use one alternative at transition

**WBNT-C02-03-01**

**ROOKS:**\
And they're away!

**WBNT-C02-03-02**

**ROOKS:**\
The race is underway!

**WBNT-C02-03-03**

**ROOKS:**\
They're off, and the contest begins!

**WBNT-C02-03-04**

**ROOKS:**\
Away they go at {venue}!

**WBNT-C02-03-05**

**MAGS:**\
Here we go!

**WBNT-C02-03-06**

**MAGS:**\
That's the start. Now we're racing!


### C02.04 — Early race — confirmed field movement

**WBNT-C02-04-01**

**ROOKS:**\
The opening exchanges are underway.

**WBNT-C02-04-02**

**ROOKS:**\
The field is beginning to find its order.

**WBNT-C02-04-03**

**MAGS:**\
A good start helps. It isn't a good finish.

**WBNT-C02-04-04**

**MAGS:**\
The first few moments can make for a very crowded course.


### C02.05 — Strong or weak launch — confirmed comparative opening performance

**WBNT-C02-05-01** · strong

**ROOKS:**\
A fine opening from {driver}!

**WBNT-C02-05-02** · strong, clean confirmed

**MAGS:**\
Clean work from {driver} off the start.

**WBNT-C02-05-03** · weak

**ROOKS:**\
{entrant} has lost ground in the opening exchanges.

**WBNT-C02-05-04** · weak

**MAGS:**\
Not the start they'd have wanted. Still a race to run.


## WBNT-C03 — Position changes and overtaking


### C03.01 — Confirmed pass

**WBNT-C03-01-01**

**ROOKS:**\
{entrant} goes past {other}!

**WBNT-C03-01-02**

**ROOKS:**\
A position gained by {driver}!

**WBNT-C03-01-03**

**ROOKS:**\
{entrant} moves into {rank}!

**WBNT-C03-01-04**

**MAGS:**\
Nicely done. That's a place earned.

**WBNT-C03-01-05**

**MAGS:**\
A good pass from {driver}.


### C03.02 — Lead change — confirmed live lead

**WBNT-C03-02-01**

**ROOKS:**\
A new leader! It's {entrant}!

**WBNT-C03-02-02**

**ROOKS:**\
{driver} takes command of the field!

**WBNT-C03-02-03**

**ROOKS:**\
{other} yields the lead to {entrant}!

**WBNT-C03-02-04**

**MAGS:**\
That's the front of the race. Keeping it is another matter.

**WBNT-C03-02-05**

**MAGS:**\
Well earned. Now let's see how they defend it.


### C03.03 — Close contest — actual proximity

**WBNT-C03-03-01**

**ROOKS:**\
Very little between {entrant} and {other}!

**WBNT-C03-03-02**

**ROOKS:**\
A closely fought contest for {rank}.

**WBNT-C03-03-03**

**MAGS:**\
Not much room between those two.

**WBNT-C03-03-04**

**MAGS:**\
There's a difference between being alongside and being past.


### C03.04 — Position lost or recovered

**WBNT-C03-04-01** · loss

**ROOKS:**\
{entrant} slips to {rank}.

**WBNT-C03-04-02** · loss

**MAGS:**\
A place lost. No need to give away another.

**WBNT-C03-04-03** · recovery

**ROOKS:**\
{entrant} is making ground again.

**WBNT-C03-04-04** · recovery

**MAGS:**\
Good recovery from {driver}.


### C03.05 — Gap widening or shrinking — actual comparable gap trend

**WBNT-C03-05-01** · widening

**ROOKS:**\
{leader} is extending the advantage.

**WBNT-C03-05-02** · widening

**MAGS:**\
That's useful breathing room.

**WBNT-C03-05-03** · shrinking

**ROOKS:**\
The gap to {leader} is coming down!

**WBNT-C03-05-04** · shrinking

**MAGS:**\
They're not getting away quite so easily now.


## WBNT-C04 — Driving, cornering and tactics


### C04.01 — Observed clean corner

**WBNT-C04-01-01**

**ROOKS:**\
Beautifully negotiated by {driver}.

**WBNT-C04-01-02**

**ROOKS:**\
A neat passage through that bend.

**WBNT-C04-01-03**

**MAGS:**\
Good line. No wasted fuss.

**WBNT-C04-01-04**

**MAGS:**\
That's how you carry a Turnout through a corner.


### C04.02 — Observed wide line or poor exit

**WBNT-C04-02-01**

**ROOKS:**\
{entrant} runs wide there!

**WBNT-C04-02-02**

**MAGS:**\
A lot of course used for not much return.

**WBNT-C04-02-03**

**MAGS:**\
That exit could have been tidier.


### C04.03 — Observed clean defensive driving

**WBNT-C04-03-01**

**ROOKS:**\
{entrant} holds the position!

**WBNT-C04-03-02**

**MAGS:**\
Good judgment. Held the place without making a mess of it.

**WBNT-C04-03-03**

**MAGS:**\
That's competent defensive driving.


### C04.04 — Observed acceleration / slowing — no unconfirmed cause

**WBNT-C04-04-01** · acceleration

**ROOKS:**\
{entrant} is gathering speed.

**WBNT-C04-04-02** · acceleration

**MAGS:**\
That's a Turnout getting into its stride.

**WBNT-C04-04-03** · slowing

**ROOKS:**\
{entrant} is losing pace.

**WBNT-C04-04-04** · slowing

**MAGS:**\
They're not carrying the speed they had earlier.


### C04.05 — General tactical color — no specific event asserted

**WBNT-C04-05-01**

**MAGS:**\
There's more to a fast corner than getting into it quickly. You've got to get out of it.

**WBNT-C04-05-02**

**MAGS:**\
The shortest line isn't much use if someone else is already on it.

**WBNT-C04-05-03**

**ROOKS:**\
The art of racing is often measured in the smallest of decisions.

**WBNT-C04-05-04**

**MAGS:**\
A Driver has to think about the whole Turnout. Not just where the front pair of hooves are going.


## WBNT-C05 — Combat, contact and incidents


### C05.01 — Confirmed contact — no blame or injury inferred

**WBNT-C05-01-01**

**ROOKS:**\
Contact between {entrant} and {other}!

**WBNT-C05-01-02**

**ROOKS:**\
The Turnouts come together!

**WBNT-C05-01-03**

**MAGS:**\
That's a hard bit of company to keep.

**WBNT-C05-01-04**

**MAGS:**\
Not much room for error when the wheels are that close.


### C05.02 — Confirmed offensive action — only actual combat event

**WBNT-C05-02-01**

**ROOKS:**\
{driver} makes an attack on {other}!

**WBNT-C05-02-02** · deliberate action confirmed

**MAGS:**\
That's a deliberate contest now.

**WBNT-C05-02-03**

**ROOKS:**\
A fierce exchange between those two Turnouts!

**WBNT-C05-02-04**

**MAGS:**\
Attacking's one thing. Driving while you do it is another.


### C05.03 — Confirmed successful defense / evasion

**WBNT-C05-03-01**

**ROOKS:**\
{entrant} avoids the attack!

**WBNT-C05-03-02**

**MAGS:**\
Good reaction. Kept out of trouble there.

**WBNT-C05-03-03** · successful defense

**ROOKS:**\
{driver} withstands that challenge!

**WBNT-C05-03-04** · successful defense

**MAGS:**\
Well handled.


### C05.04 — Loss of control and recovery — distinct actual events

**WBNT-C05-04-01** · loss of control

**ROOKS:**\
{entrant} is in difficulty!

**WBNT-C05-04-02** · loss of control

**MAGS:**\
That Turnout's not going where it ought to.

**WBNT-C05-04-03** · recovered

**ROOKS:**\
{driver} brings the Turnout back under control!

**WBNT-C05-04-04** · recovered

**MAGS:**\
Good hands. That could have gone rather worse.


### C05.05 — Confirmed collision or crash — no joking about harm

**WBNT-C05-05-01**

**ROOKS:**\
A collision on the course involving {entrant}.

**WBNT-C05-05-02** · crash

**ROOKS:**\
{entrant} has crashed.

**WBNT-C05-05-03** · serious incident confirmed

**MAGS:**\
That's a serious incident.

**WBNT-C05-05-04**

**MAGS:**\
We'll need to see what condition that Turnout is in.


### C05.06 — Confirmed stopped obstacle / avoidance

**WBNT-C05-06-01** · actual obstacle

**ROOKS:**\
A stopped Turnout remains on the course.

**WBNT-C05-06-02** · actual obstruction

**MAGS:**\
That leaves less room for the field.

**WBNT-C05-06-03** · avoidance

**ROOKS:**\
{driver} gets clear of the obstruction.

**WBNT-C05-06-04** · avoidance

**MAGS:**\
Nicely judged.


### C05.07 — Confirmed terminal removal from race

**WBNT-C05-07-01**

**ROOKS:**\
{entrant} is out of the race.

**WBNT-C05-07-02**

**MAGS:**\
A disappointing end. I hope the crew and Beasts are all right.


## WBNT-C06 — Turnout condition and performance


### C06.01 — Confirmed beast fatigue or declining condition

**WBNT-C06-01-01** · fatigue

**ROOKS:**\
The Beasts of {entrant} are showing signs of fatigue.

**WBNT-C06-01-02** · fatigue

**MAGS:**\
They're having to work for their pace now.

**WBNT-C06-01-03** · fatigue

**MAGS:**\
A tired Beast doesn't become a fresh one because you ask it nicely.

**WBNT-C06-01-04** · known condition deterioration

**ROOKS:**\
A condition concern for {entrant}.


### C06.02 — Confirmed Chariot damage — generic or specific only as disclosed

**WBNT-C06-02-01**

**ROOKS:**\
Damage to the Chariot of {entrant}.

**WBNT-C06-02-02**

**MAGS:**\
That Chariot has taken a knock.

**WBNT-C06-02-03**

**MAGS:**\
Every part of a Chariot has a job. Damage tends to make that quite apparent.


### C06.03 — Confirmed driver strain / injury — separate states

**WBNT-C06-03-01** · strain

**ROOKS:**\
{driver} is showing signs of strain.

**WBNT-C06-03-02** · strain

**MAGS:**\
This is hard work, and it's beginning to show.

**WBNT-C06-03-03** · injury confirmed

**ROOKS:**\
An injury has been reported for {driver}.

**WBNT-C06-03-04** · injury confirmed, severity unknown

**MAGS:**\
Let's hope it's nothing lasting.


### C06.04 — Confirmed ability activation / visible effect

**WBNT-C06-04-01**

**ROOKS:**\
{driver} makes use of {ability}.

**WBNT-C06-04-02**

**MAGS:**\
There's {ability} in action.

**WBNT-C06-04-03** · beneficial effect confirmed

**ROOKS:**\
An effective use of {ability} by {driver}.

**WBNT-C06-04-04** · beneficial timing established

**MAGS:**\
Good timing on that one.


### C06.05 — General preparation color

**WBNT-C06-05-01**

**MAGS:**\
Two fine Beasts and a poor Chariot still make a poor Turnout.

**WBNT-C06-05-02**

**MAGS:**\
A harness doesn't get much applause, but it does a fair bit of the work.

**WBNT-C06-05-03**

**ROOKS:**\
Behind every fine performance lies the labor of a racing establishment.

**WBNT-C06-05-04**

**MAGS:**\
The folk who do the repairs deserve a share of the cheering.


## WBNT-C07 — Course conditions and race progress


### C07.01 — Confirmed lap milestone — oval/circuit only

**WBNT-C07-01-01**

**ROOKS:**\
Lap {lap} of {laps} now underway.

**WBNT-C07-01-02** · leader crossed lap boundary

**ROOKS:**\
The field moves into another lap.

**WBNT-C07-01-03** · completed lap

**MAGS:**\
Another lap behind them.


### C07.02 — Actual checkpoint — rally only if supported

**WBNT-C07-02-01**

**ROOKS:**\
{entrant} reaches checkpoint {checkpoint}.

**WBNT-C07-02-02**

**MAGS:**\
That's another marker behind {driver}.


### C07.03 — Confirmed wet or dry course

**WBNT-C07-03-01** · wet

**ROOKS:**\
A wet course for today's competition.

**WBNT-C07-03-02** · wet

**MAGS:**\
Wet ground asks for a little more care.

**WBNT-C07-03-03** · dry

**ROOKS:**\
Dry conditions across the course.

**WBNT-C07-03-04** · dry

**MAGS:**\
A dry surface can still have its awkward patches.


### C07.04 — Disclosed surface or terrain transition

**WBNT-C07-04-01**

**ROOKS:**\
{entrant} reaches the {surface} section.

**WBNT-C07-04-02**

**MAGS:**\
Different ground under the wheels now.

**WBNT-C07-04-03**

**MAGS:**\
You don't judge every surface by the same standard.


### C07.05 — Mid-race progress — actual approximately halfway

**WBNT-C07-05-01** · approaching midpoint

**ROOKS:**\
We're approaching the midpoint of the contest.

**WBNT-C07-05-02** · halfway reached

**ROOKS:**\
Half the distance behind them.

**WBNT-C07-05-03** · mid-race

**MAGS:**\
Still a fair way to go.


## WBNT-C08 — General in-race color commentary


### C08.01 — Skill and discipline — quiet broadcast window

**WBNT-C08-01-01**

**ROOKS:**\
There's an elegance to a Turnout working in harmony.

**WBNT-C08-01-02**

**MAGS:**\
A good Driver can make difficult work look remarkably ordinary.

**WBNT-C08-01-03**

**MAGS:**\
Speed gets the cheers. Judgment gets you to the finish.

**WBNT-C08-01-04**

**ROOKS:**\
The finest competitors make the distinction between courage and recklessness appear effortless.


### C08.02 — Racing culture — generic, no event-specific claims

**WBNT-C08-02-01**

**ROOKS:**\
From the smallest regional course to the great arenas of Sundara, the fascination of racing endures.

**WBNT-C08-02-02**

**MAGS:**\
I've raced in front of all sorts of crowds. They know good driving when they see it.

**WBNT-C08-02-03**

**MAGS:**\
Frosthall folk appreciate a good race. They appreciate a well-built Chariot too.

**WBNT-C08-02-04**

**ROOKS:**\
Every Stable carries its own hopes onto the course.


### C08.03 — Humor — no serious incident in progress

**WBNT-C08-03-01**

**MAGS:**\
The quickest way to find a weak bit of a Chariot is usually the most expensive.

**WBNT-C08-03-02**

**ROOKS:**\
A rather unforgiving sport for those fond of immaculate equipment.

**WBNT-C08-03-03**

**MAGS:**\
I've never known a wheel to be impressed by a famous Driver.

**WBNT-C08-03-04**

**MAGS:**\
An impressive banner doesn't make the Beasts run any faster.


### C08.04 — Broadcast exchange — safe longer window

**WBNT-C08-04-01**

**ROOKS:**\
The noble pursuit of sporting glory.

**MAGS:**\
And the rather less noble pursuit of a spare axle.

**ROOKS:**\
Both essential to the profession, I concede.

**WBNT-C08-04-02**

**MAGS:**\
Some of the finest racing you'll see is halfway down the field.

**ROOKS:**\
Quite right. A contest for fifth can be every bit as compelling as a contest for first.

**WBNT-C08-04-03**

**ROOKS:**\
What distinguishes a fine Driver, Mags?

**MAGS:**\
Knowing what the Turnout can do, and knowing when not to ask it for more.


## WBNT-C09 — Closing stages and race finishes


### C09.01 — Actual final lap or final stretch — distinct conditions

**WBNT-C09-01-01** · lap format

**ROOKS:**\
The final lap is underway!

**WBNT-C09-01-02** · lap format

**MAGS:**\
One lap left to settle it.

**WBNT-C09-01-03** · actual final stretch

**ROOKS:**\
The finish lies ahead of the field!

**WBNT-C09-01-04** · actual final stretch

**MAGS:**\
Almost there. Still got to finish.


### C09.02 — Close battle for lead near finish

**WBNT-C09-02-01**

**ROOKS:**\
They're contesting the lead right to the finish!

**WBNT-C09-02-02**

**ROOKS:**\
{entrant} and {other}, with precious little between them!

**WBNT-C09-02-03**

**MAGS:**\
Neither has much room to spare.


### C09.03 — Confirmed line crossing — not necessarily official winner

**WBNT-C09-03-01**

**ROOKS:**\
{entrant} crosses the finish line!

**WBNT-C09-03-02**

**ROOKS:**\
{driver} completes the course!

**WBNT-C09-03-03**

**MAGS:**\
That's the distance done.


### C09.04 — Confirmed winner only after authoritative outcome

**WBNT-C09-04-01**

**ROOKS:**\
Victory for {entrant}!

**WBNT-C09-04-02**

**ROOKS:**\
{driver} takes the honors at {venue}!

**WBNT-C09-04-03**

**MAGS:**\
A race won. Well done, {driver}.

**WBNT-C09-04-04**

**MAGS:**\
That's a result worth celebrating.


### C09.05 — Finish pending / race concluded

**WBNT-C09-05-01** · pending

**ROOKS:**\
The race has concluded. We await the official order.

**WBNT-C09-05-02** · pending

**MAGS:**\
Let's see what the official result says.

**WBNT-C09-05-03** · concluded

**ROOKS:**\
The contest is complete.


## WBNT-C10 — Post-Race results and wrap-ups


### C10.01 — Player victory — official

**WBNT-C10-01-01**

**ROOKS:**\
A splendid result for {entrant}, taking victory at {venue}. The honors are theirs today.

**WBNT-C10-01-02**

**MAGS:**\
First place. That's what they came for, and that's what they've earned.

**WBNT-C10-01-03**

**ROOKS:**\
A victory to savor for {entrant}!

**MAGS:**\
Enjoy it. Then have a look at what condition the Turnout's in.


### C10.02 — Player podium but not winner — official

**WBNT-C10-02-01**

**ROOKS:**\
{entrant} finishes {rank}, securing a place on the podium.

**WBNT-C10-02-02**

**MAGS:**\
A good result. You don't have to win every race to put together a good Series.

**WBNT-C10-02-03**

**ROOKS:**\
A podium finish for {driver}.

**MAGS:**\
Worth having. Those places don't give themselves away.


### C10.03 — Other classified finish

**WBNT-C10-03-01**

**ROOKS:**\
{entrant} completes the race in {rank} place.

**WBNT-C10-03-02**

**MAGS:**\
That's the result on the board. The useful question is what they can take from it.

**WBNT-C10-03-03**

**MAGS:**\
Not every race ends with a trophy. A completed race still gives you something to work with.


### C10.04 — Incomplete, disqualified or eliminated — distinct official conditions

**WBNT-C10-04-01** · incomplete

**ROOKS:**\
{entrant} was unable to complete the race.

**WBNT-C10-04-02** · incomplete

**MAGS:**\
A difficult outing. Time to assess the Turnout.

**WBNT-C10-04-03** · disqualified

**ROOKS:**\
The official classification records a disqualification for {entrant}.

**WBNT-C10-04-04** · disqualified

**MAGS:**\
The official decision is what counts.

**WBNT-C10-04-05** · eliminated

**ROOKS:**\
{entrant} has been eliminated from the race.

**WBNT-C10-04-06** · eliminated

**MAGS:**\
That's a hard result to take.


### C10.05 — Confirmed winner and runner-up / gap

**WBNT-C10-05-01** · official

**ROOKS:**\
{leader} takes first place, with {other} finishing second.

**WBNT-C10-05-02** · actual margin

**ROOKS:**\
The official margin of victory is {gap}.

**WBNT-C10-05-03** · close official finish

**MAGS:**\
A narrow finish makes every little decision look important.

**WBNT-C10-05-04** · wide official margin

**MAGS:**\
A convincing result on the board.


### C10.06 — Actual condition consequences / rewards

**WBNT-C10-06-01** · damage

**ROOKS:**\
The sporting result is settled, but {entrant} has damage to consider.

**WBNT-C10-06-02** · damage or injury

**MAGS:**\
Check what needs attention before the next race.

**WBNT-C10-06-03** · awarded

**ROOKS:**\
An applicable Race Reward has been awarded to {entrant}.

**WBNT-C10-06-04** · reward

**MAGS:**\
A useful reward is one that helps the Stable do its job.


### C10.07 — Post-race general exchange

**WBNT-C10-07-01**

**ROOKS:**\
The finishing order tells the tale of the contest.

**MAGS:**\
Some of it. The condition of the Turnout tells you a fair bit more.

**WBNT-C10-07-02**

**MAGS:**\
I've had races where the result was better than the driving, and the other way round.

**ROOKS:**\
A useful distinction when assessing a performance.




### C10.08 — Winner recognition — official race victory

**WBNT-C10-08-01**

**ROOKS:**\
A splendid result for {entrant}, whose name now heads the official order.

**WBNT-C10-08-02**

**MAGS:**\
That's the position everybody came here for. Enjoy it.

**WBNT-C10-08-03**

**ROOKS:**\
The race belongs to {entrant}. Congratulations to the entire racing establishment.

**WBNT-C10-08-04**

**MAGS:**\
Take a moment to appreciate that. There's plenty of work in getting a Turnout to first place.

**WBNT-C10-08-05**

**ROOKS:**\
First place is confirmed for {entrant}. A distinction worth celebrating.

**MAGS:**\
Absolutely. That's a good day's racing.


### C10.09 — Runner-up — official second place

**WBNT-C10-09-01**

**ROOKS:**\
Second place for {entrant}, just one position short of the highest honor.

**WBNT-C10-09-02**

**MAGS:**\
Second is a result most of the field would gladly have taken.

**WBNT-C10-09-03**

**MAGS:**\
It's possible to drive a very good race and still meet someone quicker.

**WBNT-C10-09-04**

**ROOKS:**\
The runner-up deserves recognition in their own right.

**WBNT-C10-09-05**

**MAGS:**\
Don't judge the whole performance by the one competitor who finished ahead.


### C10.10 — Third place — official third place

**WBNT-C10-10-01**

**ROOKS:**\
{entrant} secures third, and with it a place among the leading finishers.

**WBNT-C10-10-02**

**MAGS:**\
Third place is good company to be in.

**WBNT-C10-10-03**

**ROOKS:**\
We have our third-place finisher in {entrant}.

**WBNT-C10-10-04**

**MAGS:**\
A result worth building on, particularly if there's more racing to come.


### C10.11 — Lower classified finish — official non-podium result

**WBNT-C10-11-01**

**ROOKS:**\
The official order places {entrant} in {rank}. There will be plenty to consider in the assessment of that performance.

**WBNT-C10-11-02**

**MAGS:**\
A disappointing placing doesn't make every decision in the race a bad one.

**WBNT-C10-11-03**

**MAGS:**\
Work out what was missing before you start replacing perfectly good equipment.

**WBNT-C10-11-04**

**ROOKS:**\
A modest result in the standings need not be the limit of this establishment's ambitions.

**WBNT-C10-11-05**

**MAGS:**\
Sometimes the best thing you can do after a poor result is make an accurate assessment of it.


### C10.12 — Improved finishing position — confirmed gain from starting position

**WBNT-C10-12-01**

**ROOKS:**\
{entrant} has finished ahead of their starting position.

**WBNT-C10-12-02**

**MAGS:**\
Moving through a field takes judgment. You've got to find a way past without giving the place straight back.

**WBNT-C10-12-03**

**ROOKS:**\
A useful advance in the order for {entrant}.

**WBNT-C10-12-04**

**MAGS:**\
Starting further back doesn't oblige you to stay there.

**ROOKS:**\
The official result is a pleasing illustration of that principle.


### C10.13 — Lost positions — confirmed decline from starting position

**WBNT-C10-13-01**

**ROOKS:**\
{entrant} finishes further down the order than they began.

**WBNT-C10-13-02**

**MAGS:**\
Look at where the places were lost, if you can. The finishing position alone won't tell you.

**WBNT-C10-13-03**

**MAGS:**\
A good starting position is an opportunity, not a guarantee.

**WBNT-C10-13-04**

**ROOKS:**\
The promise of the starting order has not been reflected in the final classification for {entrant}.


### C10.14 — Close finish — confirmed narrow margin between named finishers

**WBNT-C10-14-01**

**ROOKS:**\
So little between {entrant} and {other} at the finish!

**WBNT-C10-14-02**

**MAGS:**\
That's the sort of margin that keeps you thinking about a race long after it's over.

**WBNT-C10-14-03**

**ROOKS:**\
The distinction in the official order is clear, even if the margin was remarkably small.

**WBNT-C10-14-04**

**MAGS:**\
A close result is a reminder that you don't need a spectacular mistake to lose a place.

**WBNT-C10-14-05**

**ROOKS:**\
A contest of fine margins.

**MAGS:**\
And two competitors entitled to be proud of making it that close.


### C10.15 — Decisive victory — confirmed large winning margin

**WBNT-C10-15-01**

**ROOKS:**\
A substantial advantage for {entrant} in the final result.

**WBNT-C10-15-02**

**MAGS:**\
That's a commanding finish. No need to dress it up.

**WBNT-C10-15-03**

**ROOKS:**\
The winning margin leaves little doubt about the outcome of this particular contest.

**WBNT-C10-15-04**

**MAGS:**\
A big winning margin is impressive. It doesn't settle the next race in advance.


### C10.16 — Official incomplete finish — no cause inferred

**WBNT-C10-16-01**

**ROOKS:**\
Unfortunately, {entrant} does not appear among the finishers.

**WBNT-C10-16-02**

**MAGS:**\
Nobody enters a race hoping to end it like that.

**WBNT-C10-16-03**

**ROOKS:**\
A difficult conclusion to the contest for {entrant}.

**WBNT-C10-16-04**

**MAGS:**\
Find out what condition everybody's in first. The sporting questions can come afterwards.


### C10.17 — Driver injury — confirmed nonfatal injury; sober delivery

**WBNT-C10-17-01**

**ROOKS:**\
We have confirmation of an injury to {driver}. Our thoughts are with the Driver.

**WBNT-C10-17-02**

**MAGS:**\
Give the injury the attention it deserves. The next race can wait.

**WBNT-C10-17-03**

**ROOKS:**\
The result is of secondary importance to the condition of the injured competitor.

**WBNT-C10-17-04**

**MAGS:**\
A Driver is more important than the place they were racing for.


### C10.18 — Beast injury — confirmed nonfatal injury; sober delivery

**WBNT-C10-18-01**

**MAGS:**\
An injured Beast needs proper attention, not another demand on its strength.

**WBNT-C10-18-02**

**ROOKS:**\
The condition report confirms an injury within the draft team of {entrant}.

**WBNT-C10-18-03**

**MAGS:**\
Assess the animal individually. Its partner's condition doesn't tell you how it's doing.

**WBNT-C10-18-04**

**ROOKS:**\
We hope the affected Beast receives the care it requires.


### C10.19 — Confirmed fatality — restrained; never use humorous alternatives

**WBNT-C10-19-01**

**ROOKS:**\
We are deeply saddened by the confirmed loss sustained by {entrant}.

**WBNT-C10-19-02**

**MAGS:**\
That's a terrible loss for a racing Stable. Our thoughts are with everyone affected.

**WBNT-C10-19-03**

**ROOKS:**\
There are occasions when the sporting result must take second place. This is one of them.


### C10.20 — Chariot damage — confirmed damage, no severity assumed

**WBNT-C10-20-01**

**MAGS:**\
A Chariot can finish a race and still need serious attention. Read the condition report.

**WBNT-C10-20-02**

**ROOKS:**\
There is work awaiting the Workshop of {entrant} following this contest.

**WBNT-C10-20-03**

**MAGS:**\
Don't assume the part that looks worst is the only part that needs checking.

**WBNT-C10-20-04**

**ROOKS:**\
The racing is concluded; the assessment of the equipment is not.

**WBNT-C10-20-05**

**MAGS:**\
A wheel doesn't become sound simply because it made it across the line.


### C10.21 — Fatigue — confirmed fatigue in draft team

**WBNT-C10-21-01**

**MAGS:**\
Look at both Beasts. They don't necessarily finish with the same amount of strength left.

**WBNT-C10-21-02**

**ROOKS:**\
The draft team's condition deserves particular attention following this performance.

**WBNT-C10-21-03**

**MAGS:**\
Rest is part of preparation. It isn't the opposite of training.

**WBNT-C10-21-04**

**MAGS:**\
A tired animal isn't a bad animal. Know the difference.


### C10.22 — Sound condition — confirmed no injury or damage; fatigue assessed separately

**WBNT-C10-22-01**

**ROOKS:**\
A welcome condition report for {entrant}, with no injury or damage recorded.

**WBNT-C10-22-02**

**MAGS:**\
That's one less set of problems to carry into preparations.

**WBNT-C10-22-03**

**MAGS:**\
Sound equipment and healthy animals are worth appreciating. Still check how tired they are.


### C10.23 — Award review — confirmed award, no entitlement inferred

**WBNT-C10-23-01**

**ROOKS:**\
The result has brought a reward to {entrant}, in addition to their place in the official order.

**WBNT-C10-23-02**

**MAGS:**\
Good news for the Stable. Make sure you know what you've been awarded.

**WBNT-C10-23-03**

**MAGS:**\
Spending the proceeds and celebrating the result are two different decisions.

**WBNT-C10-23-04**

**ROOKS:**\
A pleasing addition to the sporting returns of this contest.


### C10.24 — Post-race technical discussion — general, no claimed telemetry

**WBNT-C10-24-01**

**MAGS:**\
The quickest approach to a bend isn't always the quickest way through it.

**ROOKS:**\
Particularly when the next section offers an opportunity to recover the advantage.

**WBNT-C10-24-02**

**ROOKS:**\
How much do you learn from watching the opposition, Mags?

**MAGS:**\
Plenty. But copying a line without knowing why it works is a good way to get it wrong.

**WBNT-C10-24-03**

**MAGS:**\
A good Turnout lets the Driver concentrate on the racing.

**ROOKS:**\
And the work that makes that possible is seldom visible from the grandstand.

**WBNT-C10-24-04**

**ROOKS:**\
It is tempting to evaluate an entire performance by its most memorable moment.

**MAGS:**\
I'd rather judge all the ordinary decisions that got them there.

**WBNT-C10-24-05**

**MAGS:**\
If you want to improve, pick a problem you can actually solve. Don't try to fix the entire sport before supper.


### C10.25 — Post-race sporting perspective — neutral conclusion

**WBNT-C10-25-01**

**ROOKS:**\
A race concluded, a result established, and another opportunity to reflect on the craft of competition.

**WBNT-C10-25-02**

**MAGS:**\
Give the other competitors some credit. They're not there to make your afternoon easy.

**WBNT-C10-25-03**

**ROOKS:**\
There is considerable satisfaction in watching a field of different Turnouts contest the same course.

**WBNT-C10-25-04**

**MAGS:**\
The best part of racing is finding out whether your ideas work against somebody else's.

**WBNT-C10-25-05**

**MAGS:**\
Good result or bad, the animals still need looking after.

**ROOKS:**\
A responsibility that outlasts the applause.

**WBNT-C10-25-06**

**ROOKS:**\
Our attention now turns from the course to the official record.


## WBNT-C11 — Intermediate Series standings


### C11.01 — Official leader, player rank and points — ongoing Series only

**WBNT-C11-01-01**

**ROOKS:**\
After {completed} of {scheduled} races, {leader} leads the Series.

**WBNT-C11-01-02**

**ROOKS:**\
{entrant} occupies {rank} place in the current Series standings.

**WBNT-C11-01-03** · actual scoring supported

**ROOKS:**\
{entrant} stands on {points} points.

**WBNT-C11-01-04**

**MAGS:**\
Today's race is over. The Series isn't.


### C11.02 — Rank movement — confirmed previous and updated comparable ranks

**WBNT-C11-02-01** · improved

**ROOKS:**\
{entrant} advances to {new_rank} in the Series.

**WBNT-C11-02-02** · improved

**MAGS:**\
Good progress in the standings.

**WBNT-C11-02-03** · declined

**ROOKS:**\
{entrant} drops to {new_rank} in the Series.

**WBNT-C11-02-04** · declined, ongoing

**MAGS:**\
Ground to make up, but there are races remaining.


### C11.03 — Tie or small gap — official data

**WBNT-C11-03-01** · points tie, not necessarily rank tie

**ROOKS:**\
{entrant} and {other} are level on {points} points.

**WBNT-C11-03-02** · official rank tie

**ROOKS:**\
The official standings show {entrant} and {other} tied for {rank}.

**WBNT-C11-03-03** · small confirmed gap

**MAGS:**\
Not much separates them on the board.


### C11.04 — Final scheduled race ahead — actually next

**WBNT-C11-04-01**

**ROOKS:**\
One scheduled race remains in the {series}.

**WBNT-C11-04-02**

**MAGS:**\
One more result to put on the board.


### C11.05 — General standings exchange

**WBNT-C11-05-01**

**ROOKS:**\
The race winner and the Series leader are not necessarily one and the same.

**MAGS:**\
That's the difference between a good afternoon and a good campaign.




### C11.06 — New Series leader — confirmed change at comparable standings update

**WBNT-C11-06-01**

**ROOKS:**\
A change at the head of the Series! {leader} now occupies first place.

**WBNT-C11-06-02**

**MAGS:**\
They've put themselves in a good position. Keeping it is the next job.

**WBNT-C11-06-03**

**ROOKS:**\
The latest standings establish a new leader in {leader}.

**WBNT-C11-06-04**

**MAGS:**\
That's the sort of change everybody near the top will be taking seriously.


### C11.07 — Retained lead — confirmed same leader across updates

**WBNT-C11-07-01**

**ROOKS:**\
{leader} remains at the summit of the Series standings.

**WBNT-C11-07-02**

**MAGS:**\
Staying ahead over several races is a different challenge from getting there once.

**WBNT-C11-07-03**

**ROOKS:**\
The leading position remains with {leader} following the latest result.

**WBNT-C11-07-04**

**MAGS:**\
Don't mistake an advantage in the standings for permission to stop concentrating.


### C11.08 — Second in Series — ongoing official second place

**WBNT-C11-08-01**

**ROOKS:**\
{entrant} occupies the runner-up position in the current standings.

**WBNT-C11-08-02**

**MAGS:**\
That's a good place to challenge from, provided you keep producing results.

**WBNT-C11-08-03**

**ROOKS:**\
First place is occupied by another, but {entrant} is next in the order.

**WBNT-C11-08-04**

**MAGS:**\
Second in the Series is worth defending as well as improving.


### C11.09 — Middle or lower standings — ongoing; rank known

**WBNT-C11-09-01**

**ROOKS:**\
{entrant} is currently placed {rank} in the Series.

**WBNT-C11-09-02**

**MAGS:**\
Look at the competitors immediately ahead. That's a useful place to start your assessment.

**WBNT-C11-09-03**

**MAGS:**\
You don't have to solve every problem in the standings in a single corner.

**WBNT-C11-09-04**

**ROOKS:**\
The present order is a measure of results to date, rather than a verdict on the entire campaign.


### C11.10 — Unchanged rank — confirmed comparable standings

**WBNT-C11-10-01**

**ROOKS:**\
The latest results leave {entrant} in the same Series position.

**WBNT-C11-10-02**

**MAGS:**\
Holding your place isn't necessarily standing still. It depends what the opposition did.

**WBNT-C11-10-03**

**ROOKS:**\
No change in rank for {entrant}, who remains {rank}.

**WBNT-C11-10-04**

**MAGS:**\
Check the actual differences between competitors as well as the order of their names.


### C11.11 — Race winner differs from Series leader — both confirmed

**WBNT-C11-11-01**

**ROOKS:**\
A race victory for {entrant}, while {leader} retains the lead in the wider competition.

**WBNT-C11-11-02**

**MAGS:**\
Two different achievements. Both deserve their own recognition.

**WBNT-C11-11-03**

**ROOKS:**\
Today's winner and the current leader occupy different places in the sporting story.

**WBNT-C11-11-04**

**MAGS:**\
One race can be outstanding without settling the Series.


### C11.12 — Points gap to leader — actual positive points deficit; gap includes units

**WBNT-C11-12-01**

**ROOKS:**\
{entrant} trails the Series leader by {gap}.

**WBNT-C11-12-02**

**MAGS:**\
That's the difference on the board. Don't confuse it with the distance between two Chariots.

**WBNT-C11-12-03**

**ROOKS:**\
A deficit of {gap} separates {entrant} from the leading position.

**WBNT-C11-12-04**

**MAGS:**\
Whether that can be recovered depends on the racing still to come and the competition's rules.


### C11.13 — Points advantage — actual positive lead; gap includes units

**WBNT-C11-13-01**

**ROOKS:**\
{leader} holds an advantage of {gap} at the head of the standings.

**WBNT-C11-13-02**

**MAGS:**\
An advantage worth having, not one worth gambling away carelessly.

**WBNT-C11-13-03**

**ROOKS:**\
The current margin in the Series is {gap} in favor of {leader}.

**WBNT-C11-13-04**

**MAGS:**\
A comfortable-looking table doesn't make the course any wider.


### C11.14 — Equal points — no inferred tie-break result

**WBNT-C11-14-01**

**ROOKS:**\
Equal points for {entrant} and {other}; their official positions should be read separately.

**WBNT-C11-14-02**

**MAGS:**\
A points total and a place in the standings aren't always the same thing.

**WBNT-C11-14-03**

**ROOKS:**\
Neither of these competitors has a points advantage over the other at present.


### C11.15 — Early Series — at least one race completed; substantial schedule remaining

**WBNT-C11-15-01**

**ROOKS:**\
The first part of the competition is beginning to establish its sporting character.

**WBNT-C11-15-02**

**MAGS:**\
Early results matter. Just don't ask them to tell you everything about the rest of the Series.

**WBNT-C11-15-03**

**ROOKS:**\
There is considerable racing still to be undertaken in this competition.

**WBNT-C11-15-04**

**MAGS:**\
Plenty of time for good preparation to make a difference.


### C11.16 — Several races remaining — confirmed ongoing schedule

**WBNT-C11-16-01**

**ROOKS:**\
With {completed} races completed out of {scheduled}, the current standings provide a useful measure of progress.

**WBNT-C11-16-02**

**MAGS:**\
There are still opportunities to improve the campaign, and still obligations to meet.

**WBNT-C11-16-03**

**ROOKS:**\
The Series has advanced, but the classification is not yet final.

**WBNT-C11-16-04**

**MAGS:**\
Keep an eye on the condition of the Turnout as well as the table.


### C11.17 — Final race preview — final scheduled race actually next

**WBNT-C11-17-01**

**ROOKS:**\
The next contest is the last scheduled opportunity to add to the sporting record of this Series.

**WBNT-C11-17-02**

**MAGS:**\
Prepare for the race you're about to run, not the result you'd like to see afterwards.

**WBNT-C11-17-03**

**ROOKS:**\
One race remains before the scheduled competition reaches its conclusion.

**WBNT-C11-17-04**

**MAGS:**\
The arithmetic may be interesting, but somebody still has to drive the Chariot.


### C11.18 — Standings strategy — general; ongoing Series only

**WBNT-C11-18-01**

**MAGS:**\
Sometimes a place worth keeping matters more than a place worth chasing. It depends on the whole campaign.

**WBNT-C11-18-02**

**ROOKS:**\
A Series rewards the ability to consider the sporting picture beyond the immediate contest.

**WBNT-C11-18-03**

**MAGS:**\
Don't let a bad result convince you the next race has to be a desperate one.

**WBNT-C11-18-04**

**ROOKS:**\
What a fascinating difference there is between the pursuit of a race victory and the management of a campaign.

**WBNT-C11-18-05**

**MAGS:**\
Preparation between races is part of competing in a Series, whether the spectators see it or not.

**WBNT-C11-18-06**

**ROOKS:**\
The standings tell us where the advantage lies.

**MAGS:**\
They don't tell us which Turnout will be in the best condition next time.


## WBNT-C12 — Post-Series results and standings


### C12.01 — Official Series winner

**WBNT-C12-01-01**

**ROOKS:**\
The {series} has its winner: {entrant}!

**WBNT-C12-01-02**

**ROOKS:**\
At the conclusion of the competition, {entrant} stands first in the official classification.

**WBNT-C12-01-03**

**MAGS:**\
That's a Series won, not merely a race. A fine achievement.

**WBNT-C12-01-04**

**ROOKS:**\
The honors of the {series} belong to {entrant}!

**MAGS:**\
Well earned. It takes a whole Stable to get a result like that.


### C12.02 — Official podium / other completion

**WBNT-C12-02-01**

**ROOKS:**\
{entrant} concludes the {series} in {rank} place.

**WBNT-C12-02-02** · podium

**MAGS:**\
A podium across a Series is worth something.

**WBNT-C12-02-03** · completed

**MAGS:**\
They've completed the competition. Now they know where they stand.


### C12.03 — Involuntary elimination — official Series outcome

**WBNT-C12-03-01**

**ROOKS:**\
The campaign of {entrant} has ended in elimination from the Series.

**WBNT-C12-03-02**

**MAGS:**\
A hard way for a campaign to end. The Stable will have some decisions to make.


### C12.04 — Voluntary withdrawal — official Series outcome

**WBNT-C12-04-01**

**ROOKS:**\
{entrant} has withdrawn from the {series}.

**WBNT-C12-04-02**

**MAGS:**\
That's a decision with consequences beyond the finishing order.


### C12.05 — Pending / official standings details

**WBNT-C12-05-01** · pending

**ROOKS:**\
The final classification remains pending.

**WBNT-C12-05-02** · pending

**MAGS:**\
We'll leave the verdict to the official results.

**WBNT-C12-05-03** · official points

**ROOKS:**\
{leader} concludes the Series on {points} points.

**WBNT-C12-05-04** · official tie

**ROOKS:**\
The final standings record {entrant} and {other} tied for {rank}.


### C12.06 — Settlement and continuing Stable — disclosed state only

**WBNT-C12-06-01** · review outstanding

**ROOKS:**\
The sporting contest is complete. The settlement remains to be reviewed.

**WBNT-C12-06-02** · prior receipts relevant

**MAGS:**\
A prize already paid isn't a second prize.

**WBNT-C12-06-03**

**MAGS:**\
The next campaign begins with the Stable you've actually got left.

**WBNT-C12-06-04**

**ROOKS:**\
Another Series enters the sporting record.

**MAGS:**\
And another set of accounts for the owner to go through.

**ROOKS:**\
The less celebrated side of a distinguished profession.




### C12.07 — Series champion — confirmed overall first place

**WBNT-C12-07-01**

**ROOKS:**\
A campaign brought to its finest possible sporting conclusion: {entrant} wins the {series}!

**WBNT-C12-07-02**

**MAGS:**\
That's a result the Driver, handlers and Workshop can all take pride in.

**WBNT-C12-07-03**

**ROOKS:**\
The final order is established, and the name of {entrant} stands above the rest.

**WBNT-C12-07-04**

**MAGS:**\
Winning a Series is a fine reason to celebrate. Make sure the whole Stable gets to enjoy it.

**WBNT-C12-07-05**

**ROOKS:**\
The competition has found its champion in {entrant}. A splendid accomplishment.

**WBNT-C12-07-06**

**MAGS:**\
There's a particular satisfaction in seeing a campaign come together like that.

**ROOKS:**\
The official result is a worthy moment of recognition.


### C12.08 — Series runner-up — confirmed second place

**WBNT-C12-08-01**

**ROOKS:**\
{entrant} concludes the competition in second place, a distinguished final result.

**WBNT-C12-08-02**

**MAGS:**\
Second across a Series is no small achievement. That's a lot of opposition behind you.

**WBNT-C12-08-03**

**ROOKS:**\
The runner-up in the {series} is {entrant}.

**WBNT-C12-08-04**

**MAGS:**\
There'll be things they want to improve, no doubt. There are also things worth keeping exactly as they are.


### C12.09 — Series third — confirmed third place

**WBNT-C12-09-01**

**ROOKS:**\
Third place in the final classification goes to {entrant}.

**WBNT-C12-09-02**

**MAGS:**\
A place among the leading establishments. That's worth taking home.

**WBNT-C12-09-03**

**ROOKS:**\
A fitting moment to recognize the third-place finish of {entrant}.

**WBNT-C12-09-04**

**MAGS:**\
Getting a Turnout through a campaign and onto the podium is good work.


### C12.10 — Completed campaign outside podium — official completion

**WBNT-C12-10-01**

**ROOKS:**\
{entrant} completes the Series in {rank}, bringing this chapter of competition to a close.

**WBNT-C12-10-02**

**MAGS:**\
Not the trophy they might have wanted, but a campaign they can examine and learn from.

**WBNT-C12-10-03**

**ROOKS:**\
The final classification records a completed campaign for {entrant}.

**WBNT-C12-10-04**

**MAGS:**\
The important thing now is to distinguish a weakness in the Turnout from a weakness in the way it was used.

**WBNT-C12-10-05**

**MAGS:**\
Finishing below the leaders is disappointing. It isn't a reason to forget everything that went well.


### C12.11 — Narrow overall victory — official small final margin

**WBNT-C12-11-01**

**ROOKS:**\
A Series decided by the narrowest of sporting distinctions, with {entrant} confirmed as winner.

**WBNT-C12-11-02**

**MAGS:**\
When the final margin is that small, every result along the way deserves a second look.

**WBNT-C12-11-03**

**ROOKS:**\
An exceptionally close conclusion to this competition.

**WBNT-C12-11-04**

**MAGS:**\
The losing contender can have raced brilliantly. The winner still deserves the victory.


### C12.12 — Clear overall victory — official large final margin

**WBNT-C12-12-01**

**ROOKS:**\
A commanding final advantage for {entrant} in the Series classification.

**WBNT-C12-12-02**

**MAGS:**\
That's a convincing campaign. The standings speak for themselves.

**WBNT-C12-12-03**

**ROOKS:**\
The final margin establishes the scale of the winner's sporting achievement.

**WBNT-C12-12-04**

**MAGS:**\
Celebrate it, study it, then remember the opposition will be studying it too.


### C12.13 — Final race winner differs from Series winner — confirmed

**WBNT-C12-13-01**

**ROOKS:**\
{entrant} wins the concluding race, while the Series honors go to {leader}.

**WBNT-C12-13-02**

**MAGS:**\
That's a good illustration of why we have a Series rather than just one big race.

**WBNT-C12-13-03**

**ROOKS:**\
Two celebrations are in order: the final race victory and the overall sporting title.

**WBNT-C12-13-04**

**MAGS:**\
Both results count. Neither needs to be diminished to explain the other.


### C12.14 — Final points breakdown — actual official data

**WBNT-C12-14-01**

**ROOKS:**\
The final return for {entrant} is {points} points, placing them {rank} overall.

**WBNT-C12-14-02**

**ROOKS:**\
{leader} heads the confirmed standings with {points} points.

**WBNT-C12-14-03**

**MAGS:**\
That's the total earned under this competition's scoring rules. The place beside it is the sporting verdict.

**WBNT-C12-14-04**

**ROOKS:**\
The final points table is now available for comparison across the field.


### C12.15 — Final shared points — equal totals only

**WBNT-C12-15-01**

**ROOKS:**\
{entrant} and {other} conclude the Series with equal points: {points} apiece.

**WBNT-C12-15-02**

**MAGS:**\
Check the official classification before calling that a shared place.

**WBNT-C12-15-03**

**ROOKS:**\
Equal totals, with the final positions established by the official order.


### C12.16 — Involuntary Series elimination — confirmed, no assumed cause

**WBNT-C12-16-01**

**ROOKS:**\
The competition has ended prematurely for {entrant}.

**WBNT-C12-16-02**

**MAGS:**\
That's a difficult outcome for everyone working in a Stable.

**WBNT-C12-16-03**

**ROOKS:**\
We acknowledge the end of the campaign of {entrant}, following its official elimination.

**WBNT-C12-16-04**

**MAGS:**\
Review what remains available before making decisions about another competition.


### C12.17 — Voluntary withdrawal — confirmed, no moral judgment

**WBNT-C12-17-01**

**ROOKS:**\
The withdrawal of {entrant} has brought their participation to a conclusion.

**WBNT-C12-17-02**

**MAGS:**\
Sometimes the decision is about what the Stable can manage, not what the Driver wants to do.

**WBNT-C12-17-03**

**ROOKS:**\
The official competition record confirms the withdrawal of {entrant}.

**WBNT-C12-17-04**

**MAGS:**\
Ending participation doesn't automatically end the obligations that came with it.


### C12.18 — Confirmed reward and obligations — actual settlement only

**WBNT-C12-18-01**

**ROOKS:**\
The sporting awards are recorded. The settlement identifies what has been received and what remains outstanding.

**WBNT-C12-18-02**

**MAGS:**\
Read the totals carefully. A receipt and an expected payment are not interchangeable.

**WBNT-C12-18-03**

**MAGS:**\
Pay attention to the commitments that survive the competition. They're part of the cost of racing.

**WBNT-C12-18-04**

**ROOKS:**\
An owner's success must be considered in financial as well as sporting terms.

**WBNT-C12-18-05**

**MAGS:**\
I'd rather start the next campaign with a sound account than a beautifully worded excuse.


### C12.19 — Actual positive financial result — verified net result, no inferred cash balance

**WBNT-C12-19-01**

**ROOKS:**\
The settlement records a positive financial return from this campaign.

**WBNT-C12-19-02**

**MAGS:**\
Good. That gives the owner something useful to work with, once the other commitments are considered.

**WBNT-C12-19-03**

**ROOKS:**\
A welcome financial outcome to accompany the completed sporting record.

**WBNT-C12-19-04**

**MAGS:**\
Making money from racing and spending it wisely are separate talents.


### C12.20 — Actual negative financial result — verified net loss, no insolvency inferred

**WBNT-C12-20-01**

**ROOKS:**\
The financial result of the campaign is a loss.

**WBNT-C12-20-02**

**MAGS:**\
That's worth examining before you commit to another Series. Where did the Gold go?

**WBNT-C12-20-03**

**ROOKS:**\
The sporting record and the financial record tell rather different parts of the story.

**WBNT-C12-20-04**

**MAGS:**\
A costly campaign doesn't automatically mean the Stable is finished. Look at what it can actually afford.


### C12.21 — Campaign condition review — generic post-Series, no inferred condition

**WBNT-C12-21-01**

**MAGS:**\
Check every member of the draft team, not just the one you remember having trouble with.

**WBNT-C12-21-02**

**ROOKS:**\
The conclusion of a competition offers a natural opportunity to assess the whole establishment.

**WBNT-C12-21-03**

**MAGS:**\
Don't make a recruitment decision just because the last race annoyed you.

**WBNT-C12-21-04**

**MAGS:**\
The next entry should be based on the Turnout you can field, not the one you'd hoped to have.

**WBNT-C12-21-05**

**ROOKS:**\
The sporting record is established. Preparation for future competition is a separate consideration.


### C12.22 — Campaign retrospective — general analytical exchanges

**WBNT-C12-22-01**

**ROOKS:**\
What separates a strong campaign from a succession of good afternoons?

**MAGS:**\
The ability to keep producing a useful result when things aren't going exactly to plan.

**WBNT-C12-22-02**

**MAGS:**\
You learn about a Stable between races as much as during them.

**ROOKS:**\
The unseen continuity behind the public spectacle.

**WBNT-C12-22-03**

**ROOKS:**\
I find the final table fascinating precisely because it compresses so much competition into so little space.

**MAGS:**\
Just remember there's a lot of work that never appears in those columns.

**WBNT-C12-22-04**

**MAGS:**\
Don't rebuild a successful Turnout merely because the opposition has something fashionable.

**ROOKS:**\
An admirable defense of proven equipment.

**WBNT-C12-22-05**

**ROOKS:**\
Each completed competition adds another piece to a racing establishment's story.

**MAGS:**\
And gives the owner another chance to decide what sort of establishment it ought to become.


## WBNT-C13 — Career accomplishments and sporting significance


### C13.01 — Actual national Championship win — not ordinary Series

**WBNT-C13-01-01**

**ROOKS:**\
{entrant} has won the national Championship of {nation}!

**WBNT-C13-01-02**

**MAGS:**\
A national title. That's something to be proud of.


### C13.02 — Actual Invitational or named cup victory

**WBNT-C13-02-01**

**ROOKS:**\
The honors of the {series} belong to {entrant}!

**WBNT-C13-02-02**

**MAGS:**\
That's a fine competition to have on the sporting record.


### C13.03 — Actual new geographic access — not entry or travel

**WBNT-C13-03-01** · actual access unlocked

**ROOKS:**\
New racing regions are now accessible to {entrant}.

**WBNT-C13-03-02**

**MAGS:**\
More places to race. More folk to prove yourself against.

**WBNT-C13-03-03** · Sundaran access confirmed

**ROOKS:**\
Sundaran racing country is now within reach.

**WBNT-C13-03-04** · Sundaran access confirmed

**MAGS:**\
Getting there and winning there are two different things.


### C13.04 — Confirmed professional advancement — never provisional

**WBNT-C13-04-01**

**ROOKS:**\
{entrant} has secured advancement in the professional competition.

**WBNT-C13-04-02**

**MAGS:**\
A step up in company. They earned it.


### C13.05 — Actual honor recorded / significant achievement

**WBNT-C13-05-01**

**ROOKS:**\
A new distinction for {entrant}, recorded among the Stable's accomplishments.

**WBNT-C13-05-02** · honor actually recorded there

**MAGS:**\
A good day to put something on the Rock of Legend.




### C13.06 — First career race win — verified first ever

**WBNT-C13-06-01**

**ROOKS:**\
A first career race victory for {entrant}! The beginning of a sporting record worth following.

**WBNT-C13-06-02**

**MAGS:**\
You only get one first win. Enjoy it.

**WBNT-C13-06-03**

**ROOKS:**\
The first victory has been entered in the record of {entrant}.

**WBNT-C13-06-04**

**MAGS:**\
That's a moment a Driver and Stable can take real satisfaction in.


### C13.07 — First Series victory — verified first ever

**WBNT-C13-07-01**

**ROOKS:**\
A first Series triumph for {entrant}, a milestone in the establishment's sporting career!

**WBNT-C13-07-02**

**MAGS:**\
That's a big step from turning up with a Turnout and hoping it all works.

**WBNT-C13-07-03**

**ROOKS:**\
The first overall competition victory is now part of the record of {entrant}.

**WBNT-C13-07-04**

**MAGS:**\
Remember what worked across the campaign, not only what worked in the last race.


### C13.08 — Repeat national title — verified prior same title and new win

**WBNT-C13-08-01**

**ROOKS:**\
Another national Championship victory for {entrant} in {nation}.

**WBNT-C13-08-02**

**MAGS:**\
Winning it again takes just as much actual racing as winning it the first time.

**WBNT-C13-08-03**

**ROOKS:**\
A familiar name returns to the honors of this national competition.

**WBNT-C13-08-04**

**MAGS:**\
There's no substitute for turning a reputation into another result.


### C13.09 — First home national title — verified home nation and first title

**WBNT-C13-09-01**

**ROOKS:**\
The national title of their Homeland now belongs to {entrant}.

**WBNT-C13-09-02**

**MAGS:**\
Winning at home means something. It's a fine result to bring back to the Stable.

**WBNT-C13-09-03**

**ROOKS:**\
A significant sporting milestone in the home region of this establishment.

**WBNT-C13-09-04**

**MAGS:**\
A home title is something to celebrate before you start worrying about the rest of Vaern.


### C13.10 — Away national title — verified away region and championship win

**WBNT-C13-10-01**

**ROOKS:**\
{entrant} has secured the national Championship of {nation}, beyond their own Homeland.

**WBNT-C13-10-02**

**MAGS:**\
Winning away from home is a fine test of a racing establishment.

**WBNT-C13-10-03**

**ROOKS:**\
A new national distinction in a region beyond the Stable's home borders.

**WBNT-C13-10-04**

**MAGS:**\
That's a result earned in somebody else's racing country. Worth respecting.


### C13.11 — New Renown milestone — actual disclosed milestone only

**WBNT-C13-11-01**

**ROOKS:**\
A further milestone in the sporting reputation of {entrant} has been recorded.

**WBNT-C13-11-02**

**MAGS:**\
A reputation is useful. You've still got to bring a competitive Turnout to the next race.

**WBNT-C13-11-03**

**ROOKS:**\
The establishment's growing Renown reflects another recognized accomplishment.

**WBNT-C13-11-04**

**MAGS:**\
Recognition is nice. Making good use of the opportunities it brings is better.


### C13.12 — Continental access — actual new regional access, not entry

**WBNT-C13-12-01**

**ROOKS:**\
The sporting progress of {entrant} has opened further regions of Vaern to competition.

**WBNT-C13-12-02**

**MAGS:**\
Learn what the next region asks of a Turnout before assuming your usual approach will suit it.

**WBNT-C13-12-03**

**ROOKS:**\
A wider sporting world is now accessible to this establishment.

**WBNT-C13-12-04**

**MAGS:**\
More courses, more competitors, more ways to learn something new.


### C13.13 — Seven ordinary national titles — verified distinct collection completed

**WBNT-C13-13-01**

**ROOKS:**\
All seven national Championship distinctions have now been secured by {entrant}.

**WBNT-C13-13-02**

**MAGS:**\
That's a remarkable breadth of sporting achievement. Different racing countries, different challenges.

**WBNT-C13-13-03**

**ROOKS:**\
A complete collection of the seven national titles, and a milestone of continental significance.

**WBNT-C13-13-04**

**MAGS:**\
The whole Stable can take pride in that record.


### C13.14 — Sundaran access — verified newly accessible, no league entry implied

**WBNT-C13-14-01**

**ROOKS:**\
The racing world of the Sundaran League is now accessible to {entrant}.

**WBNT-C13-14-02**

**MAGS:**\
There's a difference between arriving in Sundaran and being ready for its professional competition.

**WBNT-C13-14-03**

**ROOKS:**\
A new destination lies within reach, in the great international center of our sport.

**WBNT-C13-14-04**

**MAGS:**\
Go there with an open mind. There are plenty of ways to put together a competitive Turnout.


### C13.15 — Professional promotion — confirmed final promotion only

**WBNT-C13-15-01**

**ROOKS:**\
The official outcome confirms the promotion of {entrant} within Sundaran's professional structure.

**WBNT-C13-15-02**

**MAGS:**\
A step up earned through competition. Now they get to test themselves in that company.

**WBNT-C13-15-03**

**ROOKS:**\
A new professional level awaits {entrant}, following the confirmed sporting advancement.

**WBNT-C13-15-04**

**MAGS:**\
Keep the habits that got you there. Reconsider the ones that won't serve you at the next level.


### C13.16 — Professional relegation — confirmed final relegation only

**WBNT-C13-16-01**

**ROOKS:**\
The final professional classification confirms relegation for {entrant}.

**WBNT-C13-16-02**

**MAGS:**\
That's disappointing, but it's a sporting result, not a judgment on the worth of everybody in the Stable.

**WBNT-C13-16-03**

**ROOKS:**\
A change in professional level following the official conclusion of competition.

**WBNT-C13-16-04**

**MAGS:**\
Review the campaign properly. There's work to be done wherever you're racing next.


### C13.17 — Northreach — regional color; no specific event implied

**WBNT-C13-17-01**

**ROOKS:**\
Northreach's territories bring distinct sporting traditions to a shared love of racing.

**WBNT-C13-17-02**

**MAGS:**\
Endurance and improvisation count for plenty in Northreach. Neither is an excuse for sloppy preparation.

**WBNT-C13-17-03**

**ROOKS:**\
The Six Banners Championship expresses a national sporting identity without erasing territorial rivalries.

**WBNT-C13-17-04**

**MAGS:**\
A Storm Elk is an impressive sight. Getting a pair to work together is the part that interests me.

**WBNT-C13-17-05**

**ROOKS:**\
Northreach's admiration for courage extends to competitors who overcome difficult circumstances.

**WBNT-C13-17-06**

**MAGS:**\
Ironmarch has a particular taste for combat racing. The sporting traditions in Stonepeak and Redgrass put more emphasis on endurance.


### C13.18 — Frosthall — regional color; Mags' established homeland

**WBNT-C13-18-01**

**MAGS:**\
Back home in Frosthall, people appreciate a Driver who can keep their head when the racing gets rough.

**WBNT-C13-18-02**

**ROOKS:**\
The Twin Crown Classic is a splendid expression of Frosthall's royal partnership and sporting rivalry.

**WBNT-C13-18-03**

**MAGS:**\
Both Crowns can support the same competition without wanting the same Stable to win it.

**WBNT-C13-18-04**

**ROOKS:**\
Precision and reliable equipment are much admired in Frosthall's racing culture.

**WBNT-C13-18-05**

**MAGS:**\
I began on the Frosthall circuit. It's a good country in which to learn the value of a properly prepared Turnout.

**WBNT-C13-18-06**

**MAGS:**\
The Crown Boar is a fine racing Beast. Fine doesn't mean it does all the thinking for you.


### C13.19 — Greenvale — regional color

**WBNT-C13-19-01**

**ROOKS:**\
In Greenvale, community celebrations and professional racing share a long sporting tradition.

**WBNT-C13-19-02**

**MAGS:**\
Greenvale's reputation for clever handling is well deserved. A clever move doesn't need to be a complicated one.

**WBNT-C13-19-03**

**ROOKS:**\
The Commonwealth Cup reflects the importance of local communities within the wider sporting nation.

**WBNT-C13-19-04**

**MAGS:**\
Don't mistake a pretty festival course for an easy one.

**WBNT-C13-19-05**

**ROOKS:**\
The Meadowstrider is one of Greenvale's distinctive contributions to racing stock.

**WBNT-C13-19-06**

**MAGS:**\
Greenvale isn't all one kind of racing. Technical woodland courses and festival ovals ask different things of you.


### C13.20 — Ironhold — regional color

**WBNT-C13-20-01**

**ROOKS:**\
In Ironhold, a race is also a public exhibition of the crafts that make the sport possible.

**WBNT-C13-20-02**

**MAGS:**\
Watch the running gear as well as the Driver. In Ironhold there'll be plenty of folk interested in both.

**WBNT-C13-20-03**

**ROOKS:**\
Independent racing Stables and the guild houses that supply them have distinct sporting responsibilities.

**WBNT-C13-20-04**

**MAGS:**\
A fine wheelwright and a fine Driver are different trades. A good Turnout needs both.

**WBNT-C13-20-05**

**ROOKS:**\
The reputation of Ironhold's racing rams is closely associated with its traditions of husbandry and craft.

**WBNT-C13-20-06**

**MAGS:**\
A supplier can have an interest in more than one competitor. Makes for an interesting afternoon in the grandstand.


### C13.21 — Sundaran — regional color

**WBNT-C13-21-01**

**ROOKS:**\
In my homeland, racing is a conversation that continues well beyond the walls of the hippodrome.

**WBNT-C13-21-02**

**MAGS:**\
Sundaran's international field is what makes it interesting. You can't prepare for just one sort of opponent.

**WBNT-C13-21-03**

**ROOKS:**\
The League's sporting culture celebrates the extraordinary variety of draft stock and racing traditions from across Erf.

**WBNT-C13-21-04**

**MAGS:**\
New equipment from overseas is worth examining. Being unfamiliar doesn't automatically make it better.

**WBNT-C13-21-05**

**ROOKS:**\
Sundaran has no single signature racing Beast, a distinction quite in keeping with its international character.

**WBNT-C13-21-06**

**MAGS:**\
There's plenty to learn in the Sundaran paddock, provided you spend more time listening than boasting.


### C13.22 — Karthen — regional color

**WBNT-C13-22-01**

**ROOKS:**\
In Karthen, the reputation of a celebrated racing Beast may rival that of its Driver.

**WBNT-C13-22-02**

**MAGS:**\
I like a crowd that appreciates the animals as much as the person holding the reins.

**WBNT-C13-22-03**

**ROOKS:**\
Karthen's racing traditions combine regional rivalry, public celebration and admiration for skill under demanding conditions.

**WBNT-C13-22-04**

**MAGS:**\
Aggression's useful when it's controlled. Karthen knows the difference between courage and needless damage.

**WBNT-C13-22-05**

**ROOKS:**\
The Grun’Jho and Dire Wolf are distinctive features of Karthen's sporting culture.

**WBNT-C13-22-06**

**MAGS:**\
Different draft teams ask different things of a Driver. Don't judge them all by the same habits.


### C13.23 — Velmora — regional color

**WBNT-C13-23-01**

**ROOKS:**\
Velmoran racing is much admired for professional preparation and technical precision.

**WBNT-C13-23-02**

**MAGS:**\
Discipline doesn't mean timidity. It means knowing what you're doing when you decide to take a risk.

**WBNT-C13-23-03**

**ROOKS:**\
Military traditions influence Velmoran sporting culture without making racing itself a military institution.

**WBNT-C13-23-04**

**MAGS:**\
A structured training program is worth having. So is the ability to adapt when the race doesn't follow the program.

**WBNT-C13-23-05**

**ROOKS:**\
Velmora's racing establishments place considerable value on conditioning and maintenance.

**WBNT-C13-23-06**

**MAGS:**\
Good preparation makes aggressive racing possible. It doesn't rule it out.


### C13.24 — Zarashi — regional color

**WBNT-C13-24-01**

**ROOKS:**\
The ancient courses and desert trials of Zarashi reflect a longstanding tradition of sporting mastery.

**WBNT-C13-24-02**

**MAGS:**\
Difficult terrain rewards a Driver who understands the animals and reads the course.

**WBNT-C13-24-03**

**ROOKS:**\
Precision and endurance are particularly respected in Zarashi's racing culture.

**WBNT-C13-24-04**

**MAGS:**\
You can't argue the ground into being easier. You can learn how to race over it.

**WBNT-C13-24-05**

**ROOKS:**\
Zarashi's sporting traditions place a high value on accumulated knowledge.

**WBNT-C13-24-06**

**MAGS:**\
The experienced Driver isn't necessarily the one who takes the fewest risks. It's the one who understands the risks being taken.


## WBNT-C14 — General broadcast banter and station identification


### C14.01 — Station introduction or return — sparse use

**WBNT-C14-01-01**

**ROOKS:**\
You're listening to WBNT, the Voice of the Track!

**WBNT-C14-01-02**

**ROOKS:**\
WBNT, home of the Sundaran Open Cup and the Founders’ Cup.

**WBNT-C14-01-03**

**MAGS:**\
Race Day. Every Day.


### C14.02 — General sign-off — post-race or post-Series only

**WBNT-C14-02-01**

**ROOKS:**\
For Mags Varga and all of us at WBNT, thank you for joining us.

**WBNT-C14-02-02**

**ROOKS:**\
Until the next contest, this is WBNT, the Voice of the Track.

**WBNT-C14-02-03**

**ROOKS:**\
You're listening to WBNT, the Voice of the Track!

**MAGS:**\
Race Day. Every Day.


### C14.03 — General banter — safe broadcast window

**WBNT-C14-03-01**

**MAGS:**\
You ever thought about taking a Turnout round a course, Rooks?

**ROOKS:**\
I have a profound respect for the division of professional responsibilities.

**WBNT-C14-03-02**

**ROOKS:**\
A well-turned phrase is a broadcaster's stock in trade.

**MAGS:**\
And a well-turned corner is a Driver's. Both sound better if you don't overdo it.

**WBNT-C14-03-03**

**MAGS:**\
That's why I like this sport. The opposition gets a say in your plans.

**ROOKS:**\
Indeed. An excellent safeguard against sporting complacency.



### C14.04 — Broadcast craft — general exchange

**WBNT-C14-04-01**

**MAGS:**\
How do you manage to remember all those names while they're racing?

**ROOKS:**\
With considerable preparation and a healthy appreciation for clearly marked Turnouts.

**WBNT-C14-04-02**

**ROOKS:**\
There is an art to describing a great race without interrupting its drama.

**MAGS:**\
There is. You can let it be a great race for a moment.

**WBNT-C14-04-03**

**MAGS:**\
You've got a good view from here, Rooks.

**ROOKS:**\
And the rare privilege of not having to steer anything.

**WBNT-C14-04-04**

**ROOKS:**\
A commentator must occasionally admit that the spectacle has left him without words.

**MAGS:**\
I'll believe that when I hear it.

**ROOKS:**\
Or, more accurately, when you don't.


### C14.05 — Driver perspective — general exchange

**WBNT-C14-05-01**

**MAGS:**\
The course feels a good deal narrower when you're standing on the Chariot.

**ROOKS:**\
A perspective not adequately represented by the seating plan.

**WBNT-C14-05-02**

**ROOKS:**\
What do you miss most about competing?

**MAGS:**\
The moment when the Turnout does exactly what you ask of it. That's a lovely feeling.

**WBNT-C14-05-03**

**MAGS:**\
You can be quite calm in the middle of a very noisy race.

**ROOKS:**\
A useful quality in the company of eight ambitious racing establishments.

**WBNT-C14-05-04**

**ROOKS:**\
Does experience make the course less intimidating?

**MAGS:**\
It makes you better at recognizing what deserves your attention.


### C14.06 — Animals and handlers — general exchange

**WBNT-C14-06-01**

**MAGS:**\
People talk about the reins. I like to talk about what happens at the other end of them.

**ROOKS:**\
A fair claim to a greater share of the applause.

**WBNT-C14-06-02**

**ROOKS:**\
There is something magnificent about a well-matched draft team.

**MAGS:**\
Particularly if you've seen the amount of work it takes to get them matched.

**WBNT-C14-06-03**

**MAGS:**\
The animals don't care how impressive the owner's banner is.

**ROOKS:**\
An admirably impartial assessment of heraldry.

**WBNT-C14-06-04**

**ROOKS:**\
A fine Beast deserves a name the spectators remember.

**MAGS:**\
And a handler who remembers to give it a rest.


### C14.07 — Workshops and equipment — general exchange

**WBNT-C14-07-01**

**ROOKS:**\
One can admire the lines of a beautifully built Chariot.

**MAGS:**\
I admire the parts that stay attached to it.

**ROOKS:**\
An equally valid aesthetic.

**WBNT-C14-07-02**

**MAGS:**\
Ever watched a wheelwright check a hub?

**ROOKS:**\
With some fascination. The precision is rather extraordinary.

**MAGS:**\
Good. More people ought to.

**WBNT-C14-07-03**

**ROOKS:**\
There's an elegance to a piece of equipment that does its job without attracting attention.

**MAGS:**\
Exactly. The best compliments a harness gets are often never spoken.

**WBNT-C14-07-04**

**MAGS:**\
The Workshop doesn't need a speech about sporting destiny. It needs time to do the work.

**ROOKS:**\
Then I shall keep my speech out of its doorway.


### C14.08 — Owners and finances — general exchange

**WBNT-C14-08-01**

**ROOKS:**\
The grand ambitions of an owner can be quite inspiring.

**MAGS:**\
So can an owner who pays everybody on time.

**WBNT-C14-08-02**

**MAGS:**\
There's a knack to making Gold last through a campaign.

**ROOKS:**\
A rather less public talent than overtaking, but a consequential one.

**WBNT-C14-08-03**

**ROOKS:**\
I suspect every owner begins with a vision of the trophy cabinet.

**MAGS:**\
A shelf will do to start with. Spend the rest on the Turnout.

**WBNT-C14-08-04**

**MAGS:**\
You know what's pleasant after a race? Opening the accounts without making a noise.

**ROOKS:**\
A moment of quiet triumph, then.


### C14.09 — Crowds and atmosphere — generic color; do not imply specific attendance

**WBNT-C14-09-01**

**ROOKS:**\
Racing brings together people who might otherwise have very little to discuss.

**MAGS:**\
And gives them something to disagree about for hours.

**WBNT-C14-09-02**

**MAGS:**\
A spectator can have a favorite without thinking the other Drivers are useless.

**ROOKS:**\
A distinction I commend to sporting audiences everywhere.

**WBNT-C14-09-03**

**ROOKS:**\
There is an extraordinary intimacy to the relationship between a local racing Stable and its supporters.

**MAGS:**\
Especially when the supporters have to pass the Stable on their way to work.

**WBNT-C14-09-04**

**MAGS:**\
Everybody's got a theory about the best line through a corner.

**ROOKS:**\
And the Driver is afforded the privilege of testing one of them.


### C14.10 — Sporting disagreements — general exchange

**WBNT-C14-10-01**

**ROOKS:**\
I confess a fondness for a beautifully timed late challenge.

**MAGS:**\
So do I. I also like a lead you don't have to recover in the first place.

**WBNT-C14-10-02**

**MAGS:**\
I'd take a dependable Turnout over an impressive-looking one.

**ROOKS:**\
Provided the dependable one is competitive.

**MAGS:**\
Naturally. Dependable at the back is still at the back.

**WBNT-C14-10-03**

**ROOKS:**\
An unexpected approach can transform a contest.

**MAGS:**\
It can. Unexpected isn't the same as sensible, though.

**ROOKS:**\
We shall reserve judgment until the result.

**WBNT-C14-10-04**

**MAGS:**\
You can be too careful.

**ROOKS:**\
And too ambitious.

**MAGS:**\
That's why they pay somebody to make the decisions.


### C14.11 — Mutual admiration and shared enthusiasm — general exchange

**WBNT-C14-11-01**

**MAGS:**\
That's what I love about the sport. No two Drivers have quite the same answer to the same course.

**ROOKS:**\
And no one answer remains superior under every circumstance.

**WBNT-C14-11-02**

**ROOKS:**\
The craft of racing rewards a lifetime of attention.

**MAGS:**\
It certainly keeps giving you things to think about.

**WBNT-C14-11-03**

**MAGS:**\
I still enjoy watching a well-prepared Turnout.

**ROOKS:**\
As do I. The simplicity of its appearance belies the complexity of the work.

**WBNT-C14-11-04**

**ROOKS:**\
I never tire of the prospect of a competitive field.

**MAGS:**\
Nor do I. It's a good way to spend an afternoon.


### C14.12 — Gentle ribbing — general exchange

**WBNT-C14-12-01**

**MAGS:**\
You'd make a good Stable owner, Rooks. You've certainly got the speeches prepared.

**ROOKS:**\
I would have to find someone qualified to do everything else.

**WBNT-C14-12-02**

**ROOKS:**\
I have been known to exercise restraint in my descriptions.

**MAGS:**\
Usually when somebody's asked you how much something costs.

**WBNT-C14-12-03**

**MAGS:**\
You ever finish a broadcast and think of a better way to put something?

**ROOKS:**\
Constantly. It is the broadcaster's equivalent of reconsidering a corner.

**WBNT-C14-12-04**

**ROOKS:**\
I prefer to consider myself an enthusiast of sporting detail.

**MAGS:**\
That's a very detailed way of saying you're an enthusiast.


### C14.13 — Risk and judgment — general exchange

**WBNT-C14-13-01**

**MAGS:**\
Bravery isn't the absence of a second thought.

**ROOKS:**\
Sometimes the second thought is the most valuable one.

**WBNT-C14-13-02**

**ROOKS:**\
The sport offers ample opportunity for calculated risk.

**MAGS:**\
The important word there is calculated.

**WBNT-C14-13-03**

**MAGS:**\
A Driver who changes their mind in time can save a great deal of trouble.

**ROOKS:**\
A skill rarely celebrated in the songs of sporting glory.

**WBNT-C14-13-04**

**ROOKS:**\
Is patience a competitive virtue?

**MAGS:**\
Certainly. Provided you're not patiently waiting for the race to end behind everybody else.


### C14.14 — Paddock conversation — general exchange

**WBNT-C14-14-01**

**ROOKS:**\
I rather enjoy the conversation around a paddock.

**MAGS:**\
You can hear three different explanations for the same result before you've walked ten paces.

**WBNT-C14-14-02**

**MAGS:**\
The quietest person in a Stable may know the most about its Beasts.

**ROOKS:**\
An excellent argument for listening carefully.

**WBNT-C14-14-03**

**ROOKS:**\
A racing establishment has a character quite apart from that of its Driver.

**MAGS:**\
Spend a little time with the people who keep it running and you'll see why.

**WBNT-C14-14-04**

**MAGS:**\
Everybody wants to talk about the next big thing in racing.

**ROOKS:**\
And occasionally the next big thing is simply an old idea executed extremely well.


### C14.15 — International sport — general exchange

**WBNT-C14-15-01**

**ROOKS:**\
One of the pleasures of international racing is the encounter with different sporting traditions.

**MAGS:**\
Especially when somebody shows you a better way to do something you've done for years.

**WBNT-C14-15-02**

**MAGS:**\
I learned a fair bit racing outside Frosthall.

**ROOKS:**\
And brought that experience to our broadcasts, to the benefit of us both.

**WBNT-C14-15-03**

**ROOKS:**\
The vocabulary of racing varies wonderfully across Erf.

**MAGS:**\
The meaning of a broken axle tends to be fairly universal.

**WBNT-C14-15-04**

**MAGS:**\
A foreign Turnout isn't necessarily a mysterious Turnout. Ask the right questions.

**ROOKS:**\
A fine principle for a sporting broadcaster as well.


### C14.16 — Trophies and reputation — general exchange

**WBNT-C14-16-01**

**ROOKS:**\
A trophy is a most satisfying physical expression of sporting success.

**MAGS:**\
It is. A sound Stable is how you get another one.

**WBNT-C14-16-02**

**MAGS:**\
People remember a good Driver for more than just the races they win.

**ROOKS:**\
The manner of a performance can acquire a reputation of its own.

**WBNT-C14-16-03**

**ROOKS:**\
A great sporting record is assembled one result at a time.

**MAGS:**\
Usually with a fair bit of ordinary work in between.

**WBNT-C14-16-04**

**MAGS:**\
Winning doesn't make you an expert on everything.

**ROOKS:**\
Fortunately, losing need not make one an expert on nothing.


### C14.17 — Food, rest and race-day life — general exchange

**WBNT-C14-17-01**

**MAGS:**\
Never underestimate a proper meal between sporting engagements.

**ROOKS:**\
A principle upon which the two of us are in complete agreement.

**WBNT-C14-17-02**

**ROOKS:**\
The race-day preparations of a broadcaster are comparatively modest.

**MAGS:**\
You've still got to remember to bring your notes.

**ROOKS:**\
A critical component of the Turnout, in my particular profession.

**WBNT-C14-17-03**

**MAGS:**\
There are worse ways to spend a day than talking about racing.

**ROOKS:**\
I am delighted to report that this one is also our occupation.

**WBNT-C14-17-04**

**ROOKS:**\
There is a certain satisfaction in the quiet after a sporting contest.

**MAGS:**\
That's when I like to sit down with something warm and think about what I've seen.


## WBNT-C15 — Post-Championship Race coverage

### C15.01 — Opening Championship race — official opening round completed; title not decided; standings confirmed for entry 03

**WBNT-C15-01-01**

**ROOKS:**\
The opening contest of the {series} is in the books. The first measure of the field has been taken.

**WBNT-C15-01-02**

**MAGS:**\
First race done. Now every Stable has something real to work with instead of a head full of expectations.

**WBNT-C15-01-03**

**ROOKS:**\
The first result establishes the order of the campaign, not its conclusion.

**WBNT-C15-01-04** · Exchange

**ROOKS:**\
An opening day at a national Championship carries a particular weight.

**MAGS:**\
It does. But the points you earn today don't care how nervous you were earning them.

### C15.02 — Individual race winner — official Championship round victory; no title claim

**WBNT-C15-02-01**

**ROOKS:**\
{entrant} takes the race in the {series}! A splendid result in the national Championship campaign.

**WBNT-C15-02-02**

**MAGS:**\
That's a race win at Championship level. Nobody needs to dress that up to make it impressive.

**WBNT-C15-02-03**

**ROOKS:**\
Today's honors go to {entrant}. The national title is a separate matter for the final classification.

**WBNT-C15-02-04** · Exchange

**MAGS:**\
A result worth enjoying, that.

**ROOKS:**\
Indeed. A victory in the Championship, though not yet a declaration of the champion.

### C15.03 — Runner-up — official second in the Championship race; next-race references require an ongoing schedule

**WBNT-C15-03-01**

**ROOKS:**\
{entrant} claims second in this Championship contest, an important result in its own right.

**WBNT-C15-03-02**

**MAGS:**\
Second against a field like this is good work. I'd be interested in what they can repeat next time.

**WBNT-C15-03-03**

**ROOKS:**\
The winner receives the applause, but {entrant} has made a considerable contribution to the sporting contest.

**WBNT-C15-03-04** · Exchange

**ROOKS:**\
How do you assess second place here, Mags?

**MAGS:**\
By the race they drove, the points they actually earned and what shape they're in for the next one.

### C15.04 — Third place — official third in Championship race

**WBNT-C15-04-01**

**ROOKS:**\
Third place in the Championship race belongs to {entrant}.

**WBNT-C15-04-02**

**MAGS:**\
There's a lot to like about putting a result like that on the board.

**WBNT-C15-04-03**

**ROOKS:**\
A place among the first three in national Championship competition is worthy of recognition.

**WBNT-C15-04-04** · Exchange

**MAGS:**\
I'd take third over a glorious account of why we didn't finish.

**ROOKS:**\
And the official record is mercifully concise on that distinction.

### C15.05 — Classified finish outside top three — official rank known

**WBNT-C15-05-01**

**ROOKS:**\
{entrant} finishes {rank} in today's Championship race.

**WBNT-C15-05-02**

**MAGS:**\
Not every useful Championship result comes with a place on the podium.

**WBNT-C15-05-03**

**ROOKS:**\
There is more to the national contest than the names at the head of a single result sheet.

**WBNT-C15-05-04** · Exchange

**ROOKS:**\
What would you look at after a finish like this?

**MAGS:**\
Where the time went, what the Driver could control and what needs attention before the next race.

### C15.06 — Close round victory — verified small winning margin; next-race references require an ongoing schedule

**WBNT-C15-06-01**

**ROOKS:**\
An exceptionally close conclusion to this Championship race, and {entrant} has the victory.

**WBNT-C15-06-02**

**MAGS:**\
That's the sort of finish where you appreciate every clean exit from a bend.

**WBNT-C15-06-03**

**ROOKS:**\
The distinction between first and second was remarkably fine today.

**WBNT-C15-06-04** · Exchange

**ROOKS:**\
A narrow victory, but a victory all the same.

**MAGS:**\
Exactly. They don't hand out a smaller first place for winning by less.

### C15.07 — Clear round victory — verified substantial winning margin; next-race references require an ongoing schedule

**WBNT-C15-07-01**

**ROOKS:**\
{entrant} has won this Championship contest by a convincing margin.

**WBNT-C15-07-02**

**MAGS:**\
An excellent result. The interesting question is whether the same approach suits the next course.

**WBNT-C15-07-03**

**ROOKS:**\
A commanding individual performance on a national sporting stage.

**WBNT-C15-07-04** · Exchange

**MAGS:**\
That's a fine day's work.

**ROOKS:**\
And an emphatic statement in the results, rather than a promise about the rest of the Championship.

### C15.08 — Round winner differs from ongoing Championship leader — both official

**WBNT-C15-08-01**

**ROOKS:**\
{entrant} wins the race, while {leader} heads the Championship standings.

**WBNT-C15-08-02**

**MAGS:**\
Two different achievements on the same results sheet. Both deserve a proper look.

**WBNT-C15-08-03**

**ROOKS:**\
The day's victor and the present leader of the national contest are not the same competitor.

**WBNT-C15-08-04** · Exchange

**ROOKS:**\
Which would you rather be today?

**MAGS:**\
Depends on the gap and how many races are left. I wouldn't answer from the race result alone.

### C15.09 — Championship lead changes after round — official comparable standings; ongoing; next-race references require an ongoing schedule

**WBNT-C15-09-01**

**ROOKS:**\
{leader} now leads the {series}. There has been a change at the head of the Championship standings.

**WBNT-C15-09-02**

**MAGS:**\
Now the others have a different name to look for on the points sheet.

**WBNT-C15-09-03**

**ROOKS:**\
Today's classification has altered the leadership of the national contest.

**WBNT-C15-09-04** · Exchange

**ROOKS:**\
The campaign has a new leader.

**MAGS:**\
And the new leader has exactly the same job as before: drive the next race well.

### C15.10 — Championship lead retained — official comparable standings; ongoing; next-race references require an ongoing schedule

**WBNT-C15-10-01**

**ROOKS:**\
{leader} retains the Championship lead following today's contest.

**WBNT-C15-10-02**

**MAGS:**\
Holding the lead doesn't require winning every argument out on the course.

**WBNT-C15-10-03**

**ROOKS:**\
The name at the head of the national standings remains unchanged.

**WBNT-C15-10-04** · Exchange

**MAGS:**\
I'd rather be leading than chasing.

**ROOKS:**\
A privilege that brings its own considerable sporting pressure.

### C15.11 — Points deficit or lead — ongoing; positive actual gap to leader for entrant; deficit only

**WBNT-C15-11-01**

**ROOKS:**\
{entrant} trails the Championship leader by {gap}.

**WBNT-C15-11-02**

**MAGS:**\
That's the deficit. How you approach it depends on what's still available in the remaining races.

**WBNT-C15-11-03**

**ROOKS:**\
The official standings put {gap} between {entrant} and the head of the field.

**WBNT-C15-11-04** · Exchange

**ROOKS:**\
There is ground to recover in the standings.

**MAGS:**\
Yes. But trying to recover all of it in one corner is seldom a good plan.

### C15.12 — Equal points — official ongoing Championship totals; no inferred rank

**WBNT-C15-12-01**

**ROOKS:**\
{entrant} and {other} share the same Championship points total.

**WBNT-C15-12-02**

**MAGS:**\
Equal points aren't necessarily equal positions. Read the official order as well.

**WBNT-C15-12-03**

**ROOKS:**\
The points column offers no separation between these two competitors at present.

**WBNT-C15-12-04** · Exchange

**ROOKS:**\
A pleasing symmetry in the standings.

**MAGS:**\
Probably less pleasing to the two Stables trying to get ahead of one another.

### C15.13 — Final scheduled round next — confirmed ongoing Championship schedule

**WBNT-C15-13-01**

**ROOKS:**\
One scheduled race remains in the {series}. The national contest approaches its conclusion.

**WBNT-C15-13-02**

**MAGS:**\
Last race coming up. Get the Turnout ready for the job, not for the ceremony afterwards.

**WBNT-C15-13-03**

**ROOKS:**\
The next contest will complete the scheduled racing in this Championship, subject to the official outcome.

**WBNT-C15-13-04** · Exchange

**ROOKS:**\
One more opportunity to influence the sporting record.

**MAGS:**\
And one more reason to check everything before leaving the paddock.

### C15.14 — Nonfinish in Championship round — confirmed; no inferred cause or elimination

**WBNT-C15-14-01**

**ROOKS:**\
{entrant} has not completed today's Championship race. We turn to the official result for the consequences.

**WBNT-C15-14-02**

**MAGS:**\
That's a hard result to take. Find out what the Stable has to work with before deciding what comes next.

**WBNT-C15-14-03**

**ROOKS:**\
An incomplete race at national level is a difficult sporting setback.

**WBNT-C15-14-04** · Exchange

**ROOKS:**\
A disappointing conclusion to the day for {entrant}.

**MAGS:**\
Yes. The important thing now is the condition of the people, the Beasts and the equipment.

### C15.15 — Between-round preparation — ongoing Championship; general color, no actual damage claim

**WBNT-C15-15-01**

**MAGS:**\
Championship preparation doesn't stop because you've got a result on the board. It starts again with that result.

**WBNT-C15-15-02**

**ROOKS:**\
The work between these contests is seldom as visible as the racing, but it belongs to the same sporting enterprise.

**WBNT-C15-15-03**

**MAGS:**\
Don't spend tomorrow's racing strength celebrating today's performance.

**WBNT-C15-15-04** · Exchange

**ROOKS:**\
The national title is pursued on the course and in the Stable.

**MAGS:**\
And the Stable part usually involves fewer cheering spectators and more buckets.

### C15.16 — Championship round retrospective — neutral; no implied particular tactics or result

**WBNT-C15-16-01**

**ROOKS:**\
At national level, every race is an opportunity to demonstrate the quality of a racing establishment.

**WBNT-C15-16-02**

**MAGS:**\
You can learn something from a Championship race without changing everything that got you into it.

**WBNT-C15-16-03** · Exchange

**MAGS:**\
People remember the spectacular bit of a race. Drivers tend to remember the awkward bits.

**ROOKS:**\
Which makes the two accounts rather valuable in combination.

**WBNT-C15-16-04** · Exchange

**ROOKS:**\
There is an art to distinguishing a fine performance from a fortunate result.

**MAGS:**\
There is. And sometimes the sensible answer is that you had a bit of both.

### C15.17 — Final scheduled race completed — official round result; final Championship classification pending

**WBNT-C15-17-01**

**ROOKS:**\
The last scheduled race has been classified. We await the official Championship result.

**WBNT-C15-17-02**

**MAGS:**\
We've got the race result. Let the officials finish the other part before we start handing out titles.

**WBNT-C15-17-03**

**ROOKS:**\
The racing is concluded for the scheduled campaign; the national honors await confirmation.

**WBNT-C15-17-04** · Exchange

**ROOKS:**\
The anticipation now belongs to the final standings.

**MAGS:**\
Quite. I've seen enough results sheets to know which one I want to read before celebrating.

## WBNT-C16 — Post-Championship Series wrap-ups

### C16.01 — National champion — official overall title awarded

**WBNT-C16-01-01**

**ROOKS:**\
The national Championship of {nation} belongs to {entrant}! A magnificent sporting distinction.

**WBNT-C16-01-02**

**ROOKS:**\
We have our champion! {entrant} takes the honors of the {series}.

**WBNT-C16-01-03**

**MAGS:**\
National champions. That's a proper achievement, and everyone who contributed to it deserves their moment.

**WBNT-C16-01-04** · Exchange

**ROOKS:**\
The name of {entrant} stands at the head of the final Championship classification.

**MAGS:**\
That's what all the work was for. Enjoy it.

### C16.02 — Championship runner-up — final official second place

**WBNT-C16-02-01**

**ROOKS:**\
{entrant} concludes the national Championship in second place. A distinguished campaign, even without the title.

**WBNT-C16-02-02**

**MAGS:**\
Being beaten for a national title doesn't mean you weren't good enough to belong in the contest.

**WBNT-C16-02-03**

**ROOKS:**\
The championship honors lie elsewhere, but the runner-up has earned a place of considerable distinction.

**WBNT-C16-02-04** · Exchange

**ROOKS:**\
A fine campaign, short of the ultimate prize.

**MAGS:**\
There's plenty to build on there. And a good reason to want another go.

### C16.03 — Championship third place — final official third

**WBNT-C16-03-01**

**ROOKS:**\
Third in the final Championship classification is {entrant}.

**WBNT-C16-03-02**

**MAGS:**\
Finishing among the first three in a national Championship is a result I'd be happy to put my name to.

**WBNT-C16-03-03**

**ROOKS:**\
An honorable place in the final order of this national contest.

**WBNT-C16-03-04** · Exchange

**ROOKS:**\
No national crown today for {entrant}, but a substantial sporting result.

**MAGS:**\
Quite right. Give the performance its due.

### C16.04 — Completed Championship outside first three — official rank

**WBNT-C16-04-01**

**ROOKS:**\
{entrant} concludes the {series} in {rank} place.

**WBNT-C16-04-02**

**MAGS:**\
Now there's a whole campaign to consider, not just the last afternoon of it.

**WBNT-C16-04-03**

**ROOKS:**\
The final national standings provide a useful measure of the work still to be done.

**WBNT-C16-04-04** · Exchange

**MAGS:**\
I'd start by identifying what was competitive and what wasn't.

**ROOKS:**\
A more useful retrospective than simply lamenting the absence of a trophy.

### C16.05 — Narrow title victory — official small final margin

**WBNT-C16-05-01**

**ROOKS:**\
A national Championship decided by the finest of margins! {entrant} has secured the title.

**WBNT-C16-05-02**

**MAGS:**\
Every useful result counts when a Championship ends that close.

**WBNT-C16-05-03**

**ROOKS:**\
The final separation was slight; the distinction conferred upon the winner is considerable.

**WBNT-C16-05-04** · Exchange

**ROOKS:**\
An extraordinarily close national contest.

**MAGS:**\
And a reminder that the race you scraped a result out of can matter every bit as much as the one you won.

### C16.06 — Decisive title victory — official large final margin

**WBNT-C16-06-01**

**ROOKS:**\
{entrant} has secured the national title with a commanding final advantage.

**WBNT-C16-06-02**

**MAGS:**\
That's a convincing Championship result. Credit to the whole operation.

**WBNT-C16-06-03**

**ROOKS:**\
The final standings give emphatic expression to the quality of this campaign.

**WBNT-C16-06-04** · Exchange

**ROOKS:**\
A substantial margin at the conclusion of the national contest.

**MAGS:**\
It takes some doing to put that much distance between yourself and good opposition.

### C16.07 — Final race winner differs from national champion — both confirmed

**WBNT-C16-07-01**

**ROOKS:**\
{entrant} wins the final race, but the Championship title belongs to {leader}.

**WBNT-C16-07-02**

**MAGS:**\
One wins the day, the other wins the campaign. Both can celebrate what they actually achieved.

**WBNT-C16-07-03**

**ROOKS:**\
Two distinct sporting honors emerge from the concluding contest.

**WBNT-C16-07-04** · Exchange

**ROOKS:**\
A magnificent final-race victory and a separate national coronation, figuratively speaking.

**MAGS:**\
Good. Let's make sure the right names go on the right results.

### C16.08 — Final Championship standings — official points and rank

**WBNT-C16-08-01**

**ROOKS:**\
{entrant} concludes the Championship {rank}, with {points} points.

**WBNT-C16-08-02**

**MAGS:**\
That's the final tally. It reflects a campaign, not merely the finish we have just watched.

**WBNT-C16-08-03**

**ROOKS:**\
The official classification records {points} points for {entrant}.

**WBNT-C16-08-04** · Exchange

**ROOKS:**\
The points sheet now belongs to the completed national contest.

**MAGS:**\
Useful reading for anyone planning to come back and compete again.

### C16.09 — Equal final points — official equal totals, no inferred tie-break

**WBNT-C16-09-01**

**ROOKS:**\
{entrant} and {other} conclude the Championship on equal points.

**WBNT-C16-09-02**

**MAGS:**\
Use the official classification for the final places. The points alone don't settle that question.

**WBNT-C16-09-03**

**ROOKS:**\
The totals coincide; the published final order remains our reference.

**WBNT-C16-09-04** · Exchange

**ROOKS:**\
A striking coincidence in the final tally.

**MAGS:**\
And a good reason to read the whole results sheet.

### C16.10 — First national title in Homeland — verified first home title awarded

**WBNT-C16-10-01**

**ROOKS:**\
{entrant} has earned a first national Championship in their own Homeland. A particularly memorable sporting occasion.

**WBNT-C16-10-02**

**MAGS:**\
There's something special about winning the big one where you started.

**WBNT-C16-10-03**

**ROOKS:**\
The home national title is now among the accomplishments of {entrant}.

**WBNT-C16-10-04** · Exchange

**ROOKS:**\
From local competition to the highest national honor.

**MAGS:**\
That's the sort of result you hope for when you're first learning the trade.

### C16.11 — Away national title — verified title outside Homeland

**WBNT-C16-11-01**

**ROOKS:**\
{entrant} has claimed the national honors of {nation}, away from their own Homeland.

**WBNT-C16-11-02**

**MAGS:**\
Winning on someone else's ground is a fine way to show the quality of a Stable.

**WBNT-C16-11-03**

**ROOKS:**\
A notable success beyond the borders of the winner’s home nation.

**WBNT-C16-11-04** · Exchange

**ROOKS:**\
The visitors have earned the highest honors in this national contest.

**MAGS:**\
And the local opposition deserves respect. That's what makes the achievement worthwhile.

### C16.12 — Repeat same national title — verified prior title and new award

**WBNT-C16-12-01**

**ROOKS:**\
Another national Championship of {nation} for {entrant}!

**WBNT-C16-12-02**

**MAGS:**\
Winning it once is impressive. Coming back and doing it again is impressive for a different reason.

**WBNT-C16-12-03**

**ROOKS:**\
A further edition of the national contest joins the sporting accomplishments of this Stable.

**WBNT-C16-12-04** · Exchange

**ROOKS:**\
A familiar name upon the national roll of honor.

**MAGS:**\
But a fresh campaign had to be won. The old trophy didn't drive this one.

### C16.13 — New continental access after Home Championship — actual new access confirmed

**WBNT-C16-13-01**

**ROOKS:**\
This home Championship victory has opened new sporting territory across Vaern to {entrant}.

**WBNT-C16-13-02**

**MAGS:**\
The opportunity to race elsewhere is a prize in itself. Getting there and being ready to compete are separate jobs.

**WBNT-C16-13-03**

**ROOKS:**\
The accomplishment has significance beyond the national results: new regions are now accessible to this Stable.

**WBNT-C16-13-04** · Exchange

**ROOKS:**\
A wider racing world awaits.

**MAGS:**\
It'll still be there after you've checked the Treasury and the Turnout.

### C16.14 — Seven distinct ordinary national titles — verified collection complete

**WBNT-C16-14-01**

**ROOKS:**\
Seven distinct national Championships! {entrant} has completed a remarkable collection of sporting honors across Vaern.

**WBNT-C16-14-02**

**MAGS:**\
Seven different national titles. That's an accomplishment that asks a lot of a racing establishment.

**WBNT-C16-14-03**

**ROOKS:**\
The final outstanding national distinction in this collection has now been secured.

**WBNT-C16-14-04** · Exchange

**ROOKS:**\
What an extraordinary breadth of achievement.

**MAGS:**\
Different courses, different traditions, different opposition. That's what makes the collection worth talking about.

### C16.15 — New Sundaran geographic access — actual unlock confirmed; no league admission implied

**WBNT-C16-15-01**

**ROOKS:**\
The road to the Sundaran League is now open to this racing establishment!

**WBNT-C16-15-02**

**MAGS:**\
You've earned the opportunity to go there. Nobody's awarded you a place in a professional league just for arriving.

**WBNT-C16-15-03**

**ROOKS:**\
My homeland now lies within reach of {entrant}, following their national Championship accomplishments.

**WBNT-C16-15-04** · Exchange

**ROOKS:**\
I look forward to the prospect of seeing this Stable in Sundara.

**MAGS:**\
First find out what competitions they're actually qualified to enter. Then I'll look forward to seeing them race.

### C16.16 — Involuntary Championship elimination — official Series outcome; no assumed career termination

**WBNT-C16-16-01**

**ROOKS:**\
The national Championship campaign of {entrant} has ended in elimination.

**WBNT-C16-16-02**

**MAGS:**\
That's the end of this campaign. Whether it's the end of the Stable is a different question altogether.

**WBNT-C16-16-03**

**ROOKS:**\
An unwelcome conclusion to the national contest for this establishment.

**WBNT-C16-16-04** · Exchange

**ROOKS:**\
A difficult sporting outcome.

**MAGS:**\
Yes. The next useful conversation is about what can be recovered and what cannot.

### C16.17 — Voluntary Championship withdrawal — official Series outcome

**WBNT-C16-17-01**

**ROOKS:**\
{entrant} has withdrawn from the national Championship.

**WBNT-C16-17-02**

**MAGS:**\
Withdrawing ends the campaign, not the obligations the Stable has already taken on.

**WBNT-C16-17-03**

**ROOKS:**\
The official record will reflect a withdrawal rather than a completed national campaign.

**WBNT-C16-17-04** · Exchange

**ROOKS:**\
There is no completion bonus for a voluntary withdrawal.

**MAGS:**\
Nor a market renewal on that account. Make the decision with the actual commitments in mind.

### C16.18 — Championship settlement — general, no inferred paid reward or solvency

**WBNT-C16-18-01**

**ROOKS:**\
The national sporting record and the accounts of the Stable now require their separate consideration.

**WBNT-C16-18-02**

**MAGS:**\
A national title is a wonderful thing. It doesn't settle a contract just by looking impressive.

**WBNT-C16-18-03** · Exchange

**ROOKS:**\
The honors belong in the sporting record, the receipts in the Treasury.

**MAGS:**\
And don't count money you've already been paid as a second prize.

**WBNT-C16-18-04** · Exchange

**MAGS:**\
Before the celebrations get too elaborate, have a look at the outstanding bills.

**ROOKS:**\
A perfectly reasonable limitation upon the grandeur of the festivities.

### C16.19 — National Championship trophy or honor recorded — actual recorded honor

**WBNT-C16-19-01**

**ROOKS:**\
The national accomplishment of {entrant} now has its place in the sporting record.

**WBNT-C16-19-02**

**MAGS:**\
That's one worth remembering long after the dust has settled.

**WBNT-C16-19-03**

**ROOKS:**\
A new entry in the annals of this racing establishment, earned in national competition.

**WBNT-C16-19-04** · Exchange

**ROOKS:**\
There is a certain permanence to an honor properly recorded.

**MAGS:**\
And a certain satisfaction in knowing you earned it the hard way.

### C16.20 — Championship return eligibility — actual recurrence requirement satisfied; no guarantee offering; actual potential return only, not automatic entry

**WBNT-C16-20-01**

**ROOKS:**\
The recurrence requirement for a return to this national Championship has been satisfied.

**WBNT-C16-20-02**

**MAGS:**\
That doesn't put you on a starting line. Check whether there's an actual competition to enter.

**WBNT-C16-20-03**

**ROOKS:**\
An earlier national triumph need not be the last opportunity to contest these honors.

**WBNT-C16-20-04** · Exchange

**ROOKS:**\
The prospect of another national campaign presents itself.

**MAGS:**\
Provided the actual entry requirements and the Stable's condition allow it.

### C16.21 — Championship retrospective — completed national contest; general color

**WBNT-C16-21-01**

**ROOKS:**\
A national Championship brings the ambitions of a racing establishment into particularly sharp focus.

**WBNT-C16-21-02**

**MAGS:**\
You don't have to win every race to drive a good campaign. You do have to make the results count.

**WBNT-C16-21-03** · Exchange

**MAGS:**\
What I like about a Championship is that you get more than one chance to see what a Stable is made of.

**ROOKS:**\
And the final classification provides a rather more complete portrait than a single afternoon.

**WBNT-C16-21-04** · Exchange

**ROOKS:**\
The ceremony lasts a little while; the accomplishment may be remembered for years.

**MAGS:**\
That's why it's worth taking a moment to appreciate it before going back to work.

### C16.22 — National Championship conclusion — final classification pending; not a confirmed title

**WBNT-C16-22-01**

**ROOKS:**\
The campaign has reached its end, but the national title awaits official confirmation.

**WBNT-C16-22-02**

**MAGS:**\
No need to rush the announcement. The actual classification is the one that counts.

**WBNT-C16-22-03**

**ROOKS:**\
We shall reserve the declaration of the champion until the result is confirmed.

**WBNT-C16-22-04** · Exchange

**ROOKS:**\
There is a great deal of anticipation surrounding the final order.

**MAGS:**\
There ought to be. Just keep anticipation and the result in separate columns.

## Catalog review

16 sections; 190 situation groups; 752 selectable entries (including exchanges). Revision 0.3 adds 156 entries across 39 new situation groups. All 596 prior entries and their identifiers are preserved unchanged. Candidate dialogue only; actual runtime availability and integration unverified. Master package unchanged.

| Section | v0.2 | Added | v0.3 |
|---|---:|---:|---:|
| C01 | 16 | 0 | 16 |
| C02 | 21 | 0 | 21 |
| C03 | 22 | 0 | 22 |
| C04 | 18 | 0 | 18 |
| C05 | 26 | 0 | 26 |
| C06 | 19 | 0 | 19 |
| C07 | 15 | 0 | 15 |
| C08 | 15 | 0 | 15 |
| C09 | 17 | 0 | 17 |
| C10 | 103 | 0 | 103 |
| C11 | 67 | 0 | 67 |
| C12 | 88 | 0 | 88 |
| C13 | 104 | 0 | 104 |
| C14 | 65 | 0 | 65 |
| C15 | 0 | 68 | 68 |
| C16 | 0 | 88 | 88 |
| Total | 596 | 156 | 752 |
