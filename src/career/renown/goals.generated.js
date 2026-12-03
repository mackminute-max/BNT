// GENERATED from 04_Goal_Catalogs (approved). spec is the machine-readable predicate; conditional goals need hooks that
// are not verified yet and stay disabled (see goals.js). Honors = internal format 'Pure'.
export const GOAL_PROFILES = {
"house-N1": "Circuit; Honors and Combat",
"house-N2": "Honors; Oval and Grand Oval",
"house-N3": "Honors; Circuit and Long Rally",
"house-N4": "Combat; Short Oval and Oval",
"house-N6": "Combat; Long Rally and Medium Rally",
"house-N7": "Honors; Oval and Short Oval",
"house-N8": "Honors and Combat; Short Rally and Long Rally",
"house-N5": "All formats; Grand Oval, Circuit and Long Rally"
};
export const GOAL_CATALOG = [
{
"id": "house-N1:NRC-01",
"faction": "house-N1",
"tier": "B",
"name": "Home Track Horn",
"text": "Win 1 Circuit race",
"tags": "Circuit",
"spec": {
"kind": "race",
"result": "win",
"n": 1,
"type": "Circuit"
},
"conditional": null
},
{
"id": "house-N1:NRC-02",
"faction": "house-N1",
"tier": "S",
"name": "Preferred Discipline",
"text": "Win 2 Honors races",
"tags": "Honors",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Pure"
},
"conditional": null
},
{
"id": "house-N1:NRC-03",
"faction": "house-N1",
"tier": "S",
"name": "Track Regular",
"text": "Podium in 3 Circuit races",
"tags": "Circuit",
"spec": {
"kind": "race",
"result": "podium",
"n": 3,
"type": "Circuit"
},
"conditional": null
},
{
"id": "house-N1:NRC-04",
"faction": "house-N1",
"tier": "A",
"name": "Regional Showcase",
"text": "Win 3 Honors races on Circuit",
"tags": "Honors; Circuit",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Pure",
"type": "Circuit"
},
"conditional": null
},
{
"id": "house-N1:NRC-05",
"faction": "house-N1",
"tier": "E",
"name": "Master of the Course",
"text": "Win 5 Circuit races across at least 2 completed Series",
"tags": "Circuit",
"spec": {
"kind": "series",
"result": "win",
"n": 5,
"distinct": true
},
"conditional": null
},
{
"id": "house-N1:NRC-06",
"faction": "house-N1",
"tier": "S",
"name": "Native Stock Showcase",
"text": "Podium in 3 races with a pair of Storm Elk beasts",
"tags": "X; stock",
"spec": null,
"conditional": "stock"
},
{
"id": "house-N1:NRC-07",
"faction": "house-N1",
"tier": "S",
"name": "School of the Stable",
"text": "Purchase 5 actual Endurance attribute increases on one owned beast after acceptance",
"tags": "X; training",
"spec": null,
"conditional": "training"
},
{
"id": "house-N1:NRC-08",
"faction": "house-N1",
"tier": "A",
"name": "Long Road",
"text": "Win 3 Long Rally races",
"tags": "Long Rally",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"type": "Long Rally"
},
"conditional": null
},
{
"id": "house-N2:TCRA-01",
"faction": "house-N2",
"tier": "B",
"name": "Home Track Horn",
"text": "Win 1 Grand Oval race",
"tags": "Grand Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 1,
"type": "Grand Oval"
},
"conditional": null
},
{
"id": "house-N2:TCRA-02",
"faction": "house-N2",
"tier": "S",
"name": "Preferred Discipline",
"text": "Win 2 Honors races",
"tags": "Honors",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Pure"
},
"conditional": null
},
{
"id": "house-N2:TCRA-03",
"faction": "house-N2",
"tier": "S",
"name": "Track Regular",
"text": "Podium in 3 Grand Oval races",
"tags": "Grand Oval",
"spec": {
"kind": "race",
"result": "podium",
"n": 3,
"type": "Grand Oval"
},
"conditional": null
},
{
"id": "house-N2:TCRA-04",
"faction": "house-N2",
"tier": "A",
"name": "Regional Showcase",
"text": "Win 3 Honors races on Grand Oval",
"tags": "Honors; Grand Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Pure",
"type": "Grand Oval"
},
"conditional": null
},
{
"id": "house-N2:TCRA-05",
"faction": "house-N2",
"tier": "E",
"name": "Master of the Course",
"text": "Win 5 Grand Oval races across at least 2 completed Series",
"tags": "Grand Oval",
"spec": {
"kind": "series",
"result": "win",
"n": 5,
"distinct": true
},
"conditional": null
},
{
"id": "house-N2:TCRA-06",
"faction": "house-N2",
"tier": "S",
"name": "Native Stock Showcase",
"text": "Podium in 3 races with a pair of Crown Boar beasts",
"tags": "X; stock",
"spec": null,
"conditional": "stock"
},
{
"id": "house-N2:TCRA-07",
"faction": "house-N2",
"tier": "S",
"name": "School of the Stable",
"text": "Purchase 5 actual Discipline attribute increases on one owned beast after acceptance",
"tags": "X; training",
"spec": null,
"conditional": "training"
},
{
"id": "house-N2:TCRA-08",
"faction": "house-N2",
"tier": "A",
"name": "Crown Circuit of Honour",
"text": "Win 3 Honors Oval races",
"tags": "Honors; Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Pure",
"type": "Oval"
},
"conditional": null
},
{
"id": "house-N3:CTC-01",
"faction": "house-N3",
"tier": "B",
"name": "Home Track Horn",
"text": "Win 1 Circuit race",
"tags": "Circuit",
"spec": {
"kind": "race",
"result": "win",
"n": 1,
"type": "Circuit"
},
"conditional": null
},
{
"id": "house-N3:CTC-02",
"faction": "house-N3",
"tier": "S",
"name": "Preferred Discipline",
"text": "Win 2 Honors races",
"tags": "Honors",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Pure"
},
"conditional": null
},
{
"id": "house-N3:CTC-03",
"faction": "house-N3",
"tier": "S",
"name": "Track Regular",
"text": "Podium in 3 Circuit races",
"tags": "Circuit",
"spec": {
"kind": "race",
"result": "podium",
"n": 3,
"type": "Circuit"
},
"conditional": null
},
{
"id": "house-N3:CTC-04",
"faction": "house-N3",
"tier": "A",
"name": "Regional Showcase",
"text": "Win 3 Honors races on Circuit",
"tags": "Honors; Circuit",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Pure",
"type": "Circuit"
},
"conditional": null
},
{
"id": "house-N3:CTC-05",
"faction": "house-N3",
"tier": "E",
"name": "Master of the Course",
"text": "Win 5 Circuit races across at least 2 completed Series",
"tags": "Circuit",
"spec": {
"kind": "series",
"result": "win",
"n": 5,
"distinct": true
},
"conditional": null
},
{
"id": "house-N3:CTC-06",
"faction": "house-N3",
"tier": "S",
"name": "Native Stock Showcase",
"text": "Podium in 3 races with a pair of Meadowstrider beasts",
"tags": "X; stock",
"spec": null,
"conditional": "stock"
},
{
"id": "house-N3:CTC-07",
"faction": "house-N3",
"tier": "S",
"name": "School of the Stable",
"text": "Purchase 5 actual Discipline attribute increases on one owned beast after acceptance",
"tags": "X; training",
"spec": null,
"conditional": "training"
},
{
"id": "house-N3:CTC-08",
"faction": "house-N3",
"tier": "A",
"name": "Greenvale Distance",
"text": "Podium in 5 Long Rally races",
"tags": "Long Rally",
"spec": {
"kind": "race",
"result": "podium",
"n": 5,
"type": "Long Rally"
},
"conditional": null
},
{
"id": "house-N4:IRG-01",
"faction": "house-N4",
"tier": "B",
"name": "Home Track Horn",
"text": "Win 1 Short Oval race",
"tags": "Short Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 1,
"type": "Short Oval"
},
"conditional": null
},
{
"id": "house-N4:IRG-02",
"faction": "house-N4",
"tier": "S",
"name": "Preferred Discipline",
"text": "Win 2 Combat races",
"tags": "Combat",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Combat"
},
"conditional": null
},
{
"id": "house-N4:IRG-03",
"faction": "house-N4",
"tier": "S",
"name": "Track Regular",
"text": "Podium in 3 Short Oval races",
"tags": "Short Oval",
"spec": {
"kind": "race",
"result": "podium",
"n": 3,
"type": "Short Oval"
},
"conditional": null
},
{
"id": "house-N4:IRG-04",
"faction": "house-N4",
"tier": "A",
"name": "Regional Showcase",
"text": "Win 3 Combat races on Short Oval",
"tags": "Combat; Short Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Combat",
"type": "Short Oval"
},
"conditional": null
},
{
"id": "house-N4:IRG-05",
"faction": "house-N4",
"tier": "E",
"name": "Master of the Course",
"text": "Win 5 Short Oval races across at least 2 completed Series",
"tags": "Short Oval",
"spec": {
"kind": "series",
"result": "win",
"n": 5,
"distinct": true
},
"conditional": null
},
{
"id": "house-N4:IRG-06",
"faction": "house-N4",
"tier": "S",
"name": "Native Stock Showcase",
"text": "Podium in 3 races with a pair of Racing Ram beasts",
"tags": "X; stock",
"spec": null,
"conditional": "stock"
},
{
"id": "house-N4:IRG-07",
"faction": "house-N4",
"tier": "A",
"name": "Forge Trial",
"text": "Win 3 Combat Oval races",
"tags": "Combat; Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Combat",
"type": "Oval"
},
"conditional": null
},
{
"id": "house-N6:GRM-01",
"faction": "house-N6",
"tier": "B",
"name": "Home Track Horn",
"text": "Win 1 Long Rally race",
"tags": "Long Rally",
"spec": {
"kind": "race",
"result": "win",
"n": 1,
"type": "Long Rally"
},
"conditional": null
},
{
"id": "house-N6:GRM-02",
"faction": "house-N6",
"tier": "S",
"name": "Preferred Discipline",
"text": "Win 2 Combat races",
"tags": "Combat",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Combat"
},
"conditional": null
},
{
"id": "house-N6:GRM-03",
"faction": "house-N6",
"tier": "S",
"name": "Track Regular",
"text": "Podium in 3 Long Rally races",
"tags": "Long Rally",
"spec": {
"kind": "race",
"result": "podium",
"n": 3,
"type": "Long Rally"
},
"conditional": null
},
{
"id": "house-N6:GRM-04",
"faction": "house-N6",
"tier": "A",
"name": "Regional Showcase",
"text": "Win 3 Combat races on Long Rally",
"tags": "Combat; Long Rally",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Combat",
"type": "Long Rally"
},
"conditional": null
},
{
"id": "house-N6:GRM-05",
"faction": "house-N6",
"tier": "E",
"name": "Master of the Course",
"text": "Win 5 Long Rally races across at least 2 completed Series",
"tags": "Long Rally",
"spec": {
"kind": "series",
"result": "win",
"n": 5,
"distinct": true
},
"conditional": null
},
{
"id": "house-N6:GRM-06",
"faction": "house-N6",
"tier": "S",
"name": "Native Stock Showcase",
"text": "Podium in 3 races with a pair of Grun’Jho beasts",
"tags": "X; stock",
"spec": null,
"conditional": "stock"
},
{
"id": "house-N6:GRM-07",
"faction": "house-N6",
"tier": "A",
"name": "Moot Road Trial",
"text": "Win 3 Combat Medium Rally races",
"tags": "Combat; Medium Rally",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Combat",
"type": "Medium Rally"
},
"conditional": null
},
{
"id": "house-N7:VRC-01",
"faction": "house-N7",
"tier": "B",
"name": "Home Track Horn",
"text": "Win 1 Oval race",
"tags": "Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 1,
"type": "Oval"
},
"conditional": null
},
{
"id": "house-N7:VRC-02",
"faction": "house-N7",
"tier": "S",
"name": "Preferred Discipline",
"text": "Win 2 Honors races",
"tags": "Honors",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Pure"
},
"conditional": null
},
{
"id": "house-N7:VRC-03",
"faction": "house-N7",
"tier": "S",
"name": "Track Regular",
"text": "Podium in 3 Oval races",
"tags": "Oval",
"spec": {
"kind": "race",
"result": "podium",
"n": 3,
"type": "Oval"
},
"conditional": null
},
{
"id": "house-N7:VRC-04",
"faction": "house-N7",
"tier": "A",
"name": "Regional Showcase",
"text": "Win 3 Honors races on Oval",
"tags": "Honors; Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Pure",
"type": "Oval"
},
"conditional": null
},
{
"id": "house-N7:VRC-05",
"faction": "house-N7",
"tier": "E",
"name": "Master of the Course",
"text": "Win 5 Oval races across at least 2 completed Series",
"tags": "Oval",
"spec": {
"kind": "series",
"result": "win",
"n": 5,
"distinct": true
},
"conditional": null
},
{
"id": "house-N7:VRC-06",
"faction": "house-N7",
"tier": "S",
"name": "Native Stock Showcase",
"text": "Podium in 3 races with a pair of Wingless Drake beasts",
"tags": "X; stock",
"spec": null,
"conditional": "stock"
},
{
"id": "house-N7:VRC-07",
"faction": "house-N7",
"tier": "A",
"name": "Republic Sprint",
"text": "Win 3 Honors Short Oval races",
"tags": "Honors; Short Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Pure",
"type": "Short Oval"
},
"conditional": null
},
{
"id": "house-N8:RRAZ-01",
"faction": "house-N8",
"tier": "B",
"name": "Home Track Horn",
"text": "Win 1 Short Rally race",
"tags": "Short Rally",
"spec": {
"kind": "race",
"result": "win",
"n": 1,
"type": "Short Rally"
},
"conditional": null
},
{
"id": "house-N8:RRAZ-02",
"faction": "house-N8",
"tier": "S",
"name": "Preferred Discipline",
"text": "Win 2 Honors races",
"tags": "Honors",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Pure"
},
"conditional": null
},
{
"id": "house-N8:RRAZ-03",
"faction": "house-N8",
"tier": "S",
"name": "Track Regular",
"text": "Podium in 3 Short Rally races",
"tags": "Short Rally",
"spec": {
"kind": "race",
"result": "podium",
"n": 3,
"type": "Short Rally"
},
"conditional": null
},
{
"id": "house-N8:RRAZ-04",
"faction": "house-N8",
"tier": "A",
"name": "Regional Showcase",
"text": "Win 3 Honors races on Short Rally",
"tags": "Honors; Short Rally",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Pure",
"type": "Short Rally"
},
"conditional": null
},
{
"id": "house-N8:RRAZ-05",
"faction": "house-N8",
"tier": "E",
"name": "Master of the Course",
"text": "Win 5 Short Rally races across at least 2 completed Series",
"tags": "Short Rally",
"spec": {
"kind": "series",
"result": "win",
"n": 5,
"distinct": true
},
"conditional": null
},
{
"id": "house-N8:RRAZ-06",
"faction": "house-N8",
"tier": "S",
"name": "Native Stock Showcase",
"text": "Podium in 3 races with a pair of Sunhorn beasts",
"tags": "X; stock",
"spec": null,
"conditional": "stock"
},
{
"id": "house-N8:RRAZ-07",
"faction": "house-N8",
"tier": "S",
"name": "School of the Stable",
"text": "Purchase 5 actual Endurance attribute increases on one owned beast after acceptance",
"tags": "X; training",
"spec": null,
"conditional": "training"
},
{
"id": "house-N8:RRAZ-08",
"faction": "house-N8",
"tier": "A",
"name": "Desert Distance",
"text": "Win 3 Long Rally races",
"tags": "Long Rally",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"type": "Long Rally"
},
"conditional": null
},
{
"id": "house-N5:SRC-01",
"faction": "house-N5",
"tier": "B",
"name": "Home Track Horn",
"text": "Win 1 Grand Oval race",
"tags": "Grand Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 1,
"type": "Grand Oval"
},
"conditional": null
},
{
"id": "house-N5:SRC-02",
"faction": "house-N5",
"tier": "S",
"name": "Preferred Discipline",
"text": "Win 2 Combat races",
"tags": "Combat",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Combat"
},
"conditional": null
},
{
"id": "house-N5:SRC-03",
"faction": "house-N5",
"tier": "S",
"name": "Track Regular",
"text": "Podium in 3 Grand Oval races",
"tags": "Grand Oval",
"spec": {
"kind": "race",
"result": "podium",
"n": 3,
"type": "Grand Oval"
},
"conditional": null
},
{
"id": "house-N5:SRC-04",
"faction": "house-N5",
"tier": "A",
"name": "Regional Showcase",
"text": "Win 3 Combat races on Grand Oval",
"tags": "Combat; Grand Oval",
"spec": {
"kind": "race",
"result": "win",
"n": 3,
"format": "Combat",
"type": "Grand Oval"
},
"conditional": null
},
{
"id": "house-N5:SRC-05",
"faction": "house-N5",
"tier": "E",
"name": "Master of the Course",
"text": "Win 5 Grand Oval races across at least 2 completed Series",
"tags": "Grand Oval",
"spec": {
"kind": "series",
"result": "win",
"n": 5,
"distinct": true
},
"conditional": null
},
{
"id": "house-N5:SRC-06",
"faction": "house-N5",
"tier": "A",
"name": "League Versatility",
"text": "Win races on 3 distinct track types",
"tags": "General",
"spec": {
"kind": "distinctTypes",
"n": 3
},
"conditional": null
},
{
"id": "authority:CRA-01",
"faction": "authority",
"tier": "B",
"name": "First Accreditation",
"text": "Win 1 sanctioned race",
"tags": "P",
"spec": {
"kind": "race",
"result": "win",
"n": 1
},
"conditional": null
},
{
"id": "authority:CRA-02",
"faction": "authority",
"tier": "B",
"name": "Professional Finish",
"text": "Finish 3 sanctioned races",
"tags": "P",
"spec": {
"kind": "race",
"result": "finish",
"n": 3
},
"conditional": null
},
{
"id": "authority:CRA-03",
"faction": "authority",
"tier": "S",
"name": "Podium Standard",
"text": "Podium in 3 sanctioned races",
"tags": "P",
"spec": {
"kind": "race",
"result": "podium",
"n": 3
},
"conditional": null
},
{
"id": "authority:CRA-04",
"faction": "authority",
"tier": "S",
"name": "Reliable Season",
"text": "Complete 1 Series without DNF; enter all races",
"tags": "P",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"noDnf": true,
"allRaces": true
},
"conditional": null
},
{
"id": "authority:CRA-05",
"faction": "authority",
"tier": "S",
"name": "Honors Rack",
"text": "Win 2 Honors races",
"tags": "Honors",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Pure"
},
"conditional": null
},
{
"id": "authority:CRA-06",
"faction": "authority",
"tier": "S",
"name": "Combat Accreditation",
"text": "Win 2 sanctioned Combat races",
"tags": "Combat",
"spec": {
"kind": "race",
"result": "win",
"n": 2,
"format": "Combat"
},
"conditional": null
},
{
"id": "authority:CRA-07",
"faction": "authority",
"tier": "A",
"name": "Steward’s Commendation",
"text": "Complete 1 clean Series",
"tags": "P",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"clean": true
},
"conditional": null
},
{
"id": "authority:CRA-08",
"faction": "authority",
"tier": "A",
"name": "Professional Champion",
"text": "Win 1 Series",
"tags": "P",
"spec": {
"kind": "series",
"result": "win",
"n": 1,
"distinct": true
},
"conditional": null
},
{
"id": "authority:CRA-09",
"faction": "authority",
"tier": "A",
"name": "Versatile Competitor",
"text": "Win races on 3 distinct track types",
"tags": "General",
"spec": {
"kind": "distinctTypes",
"n": 3
},
"conditional": null
},
{
"id": "authority:CRA-10",
"faction": "authority",
"tier": "E",
"name": "Continental Standard",
"text": "Win 2 Series and complete both clean",
"tags": "P",
"spec": {
"kind": "series",
"result": "win",
"n": 2,
"clean": true
},
"conditional": null
},
{
"id": "authority:CRA-11",
"faction": "authority",
"tier": "E",
"name": "Dual Discipline",
"text": "Win 3 Honors and 3 Combat races",
"tags": "General",
"spec": {
"kind": "mixed",
"honors": 3,
"combat": 3
},
"conditional": null
},
{
"id": "ring:VLA-01",
"faction": "ring",
"tier": "B",
"name": "Bookmaker’s Customer",
"text": "Settle 2 distinct Race Book wagers with stake at least 20 Gold each",
"tags": "P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-02",
"faction": "ring",
"tier": "B",
"name": "Winning Ticket",
"text": "Win 1 settled Race Book wager with stake at least 20",
"tags": "P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-03",
"faction": "ring",
"tier": "S",
"name": "Three Winning Tickets",
"text": "Win 3 settled Race Book wagers with stake at least 20 each",
"tags": "P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-04",
"faction": "ring",
"tier": "S",
"name": "Exotic Ticket",
"text": "Win 1 settled exotic wager with stake at least 50",
"tags": "P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-05",
"faction": "ring",
"tier": "S",
"name": "High Stakes",
"text": "Settle wagers totaling at least 300 Gold across 3 distinct races",
"tags": "P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-06",
"faction": "ring",
"tier": "S",
"name": "Leisure Circuit",
"text": "Complete 2 Bones and 2 Beast Pit sessions across distinct cycles",
"tags": "X; P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-07",
"faction": "ring",
"tier": "A",
"name": "Profitable Book",
"text": "Net at least 200 Gold across at least 5 settled Race Book wagers",
"tags": "X; P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-08",
"faction": "ring",
"tier": "A",
"name": "Stable Backer",
"text": "Win 2 settled own-turnout wagers with stake at least 50 each",
"tags": "X; P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-09",
"faction": "ring",
"tier": "A",
"name": "Underdog Patron",
"text": "Win 2 wagers on turnouts with quoted win probability at most 20%, stake at least 50 each",
"tags": "X; P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-10",
"faction": "ring",
"tier": "E",
"name": "Master of the Book",
"text": "Net at least 600 Gold across at least 10 settled Race Book wagers",
"tags": "X; P",
"spec": null,
"conditional": "wager"
},
{
"id": "ring:VLA-11",
"faction": "ring",
"tier": "E",
"name": "Continental Patron",
"text": "Win 6 Race Book wagers with stake at least 50 across 3 distinct cycles",
"tags": "P",
"spec": null,
"conditional": "wager"
},
{
"id": "house-N1:NAT-01",
"faction": "house-N1",
"tier": "B",
"name": "First Horn",
"text": "Win 1 race",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 1
},
"conditional": null
},
{
"id": "house-N1:NAT-02",
"faction": "house-N1",
"tier": "B",
"name": "Reliable Turnout",
"text": "Finish 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "finish",
"n": 3
},
"conditional": null
},
{
"id": "house-N1:NAT-03",
"faction": "house-N1",
"tier": "S",
"name": "Podium Regular",
"text": "Podium in 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "podium",
"n": 3
},
"conditional": null
},
{
"id": "house-N1:NAT-04",
"faction": "house-N1",
"tier": "S",
"name": "Rack",
"text": "Win 2 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 2
},
"conditional": null
},
{
"id": "house-N1:NAT-05",
"faction": "house-N1",
"tier": "S",
"name": "Iron Season",
"text": "Complete 1 Series with no DNF; participate in all races",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"noDnf": true,
"allRaces": true
},
"conditional": null
},
{
"id": "house-N1:NAT-06",
"faction": "house-N1",
"tier": "A",
"name": "Champion’s Ride",
"text": "Win 1 completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 1,
"distinct": true
},
"conditional": null
},
{
"id": "house-N1:NAT-07",
"faction": "house-N1",
"tier": "A",
"name": "Clean Sweep",
"text": "Complete 1 clean Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"clean": true
},
"conditional": null
},
{
"id": "house-N1:NAT-08",
"faction": "house-N1",
"tier": "E",
"name": "Regional Dynasty",
"text": "Win 2 distinct completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 2,
"distinct": true
},
"conditional": null
},
{
"id": "house-N2:NAT-01",
"faction": "house-N2",
"tier": "B",
"name": "First Horn",
"text": "Win 1 race",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 1
},
"conditional": null
},
{
"id": "house-N2:NAT-02",
"faction": "house-N2",
"tier": "B",
"name": "Reliable Turnout",
"text": "Finish 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "finish",
"n": 3
},
"conditional": null
},
{
"id": "house-N2:NAT-03",
"faction": "house-N2",
"tier": "S",
"name": "Podium Regular",
"text": "Podium in 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "podium",
"n": 3
},
"conditional": null
},
{
"id": "house-N2:NAT-04",
"faction": "house-N2",
"tier": "S",
"name": "Rack",
"text": "Win 2 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 2
},
"conditional": null
},
{
"id": "house-N2:NAT-05",
"faction": "house-N2",
"tier": "S",
"name": "Iron Season",
"text": "Complete 1 Series with no DNF; participate in all races",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"noDnf": true,
"allRaces": true
},
"conditional": null
},
{
"id": "house-N2:NAT-06",
"faction": "house-N2",
"tier": "A",
"name": "Champion’s Ride",
"text": "Win 1 completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 1,
"distinct": true
},
"conditional": null
},
{
"id": "house-N2:NAT-07",
"faction": "house-N2",
"tier": "A",
"name": "Clean Sweep",
"text": "Complete 1 clean Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"clean": true
},
"conditional": null
},
{
"id": "house-N2:NAT-08",
"faction": "house-N2",
"tier": "E",
"name": "Regional Dynasty",
"text": "Win 2 distinct completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 2,
"distinct": true
},
"conditional": null
},
{
"id": "house-N3:NAT-01",
"faction": "house-N3",
"tier": "B",
"name": "First Horn",
"text": "Win 1 race",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 1
},
"conditional": null
},
{
"id": "house-N3:NAT-02",
"faction": "house-N3",
"tier": "B",
"name": "Reliable Turnout",
"text": "Finish 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "finish",
"n": 3
},
"conditional": null
},
{
"id": "house-N3:NAT-03",
"faction": "house-N3",
"tier": "S",
"name": "Podium Regular",
"text": "Podium in 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "podium",
"n": 3
},
"conditional": null
},
{
"id": "house-N3:NAT-04",
"faction": "house-N3",
"tier": "S",
"name": "Rack",
"text": "Win 2 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 2
},
"conditional": null
},
{
"id": "house-N3:NAT-05",
"faction": "house-N3",
"tier": "S",
"name": "Iron Season",
"text": "Complete 1 Series with no DNF; participate in all races",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"noDnf": true,
"allRaces": true
},
"conditional": null
},
{
"id": "house-N3:NAT-06",
"faction": "house-N3",
"tier": "A",
"name": "Champion’s Ride",
"text": "Win 1 completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 1,
"distinct": true
},
"conditional": null
},
{
"id": "house-N3:NAT-07",
"faction": "house-N3",
"tier": "A",
"name": "Clean Sweep",
"text": "Complete 1 clean Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"clean": true
},
"conditional": null
},
{
"id": "house-N3:NAT-08",
"faction": "house-N3",
"tier": "E",
"name": "Regional Dynasty",
"text": "Win 2 distinct completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 2,
"distinct": true
},
"conditional": null
},
{
"id": "house-N4:NAT-01",
"faction": "house-N4",
"tier": "B",
"name": "First Horn",
"text": "Win 1 race",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 1
},
"conditional": null
},
{
"id": "house-N4:NAT-02",
"faction": "house-N4",
"tier": "B",
"name": "Reliable Turnout",
"text": "Finish 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "finish",
"n": 3
},
"conditional": null
},
{
"id": "house-N4:NAT-03",
"faction": "house-N4",
"tier": "S",
"name": "Podium Regular",
"text": "Podium in 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "podium",
"n": 3
},
"conditional": null
},
{
"id": "house-N4:NAT-04",
"faction": "house-N4",
"tier": "S",
"name": "Rack",
"text": "Win 2 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 2
},
"conditional": null
},
{
"id": "house-N4:NAT-05",
"faction": "house-N4",
"tier": "S",
"name": "Iron Season",
"text": "Complete 1 Series with no DNF; participate in all races",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"noDnf": true,
"allRaces": true
},
"conditional": null
},
{
"id": "house-N4:NAT-06",
"faction": "house-N4",
"tier": "A",
"name": "Champion’s Ride",
"text": "Win 1 completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 1,
"distinct": true
},
"conditional": null
},
{
"id": "house-N4:NAT-07",
"faction": "house-N4",
"tier": "A",
"name": "Clean Sweep",
"text": "Complete 1 clean Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"clean": true
},
"conditional": null
},
{
"id": "house-N4:NAT-08",
"faction": "house-N4",
"tier": "E",
"name": "Regional Dynasty",
"text": "Win 2 distinct completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 2,
"distinct": true
},
"conditional": null
},
{
"id": "house-N5:NAT-01",
"faction": "house-N5",
"tier": "B",
"name": "First Horn",
"text": "Win 1 race",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 1
},
"conditional": null
},
{
"id": "house-N5:NAT-02",
"faction": "house-N5",
"tier": "B",
"name": "Reliable Turnout",
"text": "Finish 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "finish",
"n": 3
},
"conditional": null
},
{
"id": "house-N5:NAT-03",
"faction": "house-N5",
"tier": "S",
"name": "Podium Regular",
"text": "Podium in 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "podium",
"n": 3
},
"conditional": null
},
{
"id": "house-N5:NAT-04",
"faction": "house-N5",
"tier": "S",
"name": "Rack",
"text": "Win 2 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 2
},
"conditional": null
},
{
"id": "house-N5:NAT-05",
"faction": "house-N5",
"tier": "S",
"name": "Iron Season",
"text": "Complete 1 Series with no DNF; participate in all races",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"noDnf": true,
"allRaces": true
},
"conditional": null
},
{
"id": "house-N5:NAT-06",
"faction": "house-N5",
"tier": "A",
"name": "Champion’s Ride",
"text": "Win 1 completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 1,
"distinct": true
},
"conditional": null
},
{
"id": "house-N5:NAT-07",
"faction": "house-N5",
"tier": "A",
"name": "Clean Sweep",
"text": "Complete 1 clean Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"clean": true
},
"conditional": null
},
{
"id": "house-N5:NAT-08",
"faction": "house-N5",
"tier": "E",
"name": "Regional Dynasty",
"text": "Win 2 distinct completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 2,
"distinct": true
},
"conditional": null
},
{
"id": "house-N6:NAT-01",
"faction": "house-N6",
"tier": "B",
"name": "First Horn",
"text": "Win 1 race",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 1
},
"conditional": null
},
{
"id": "house-N6:NAT-02",
"faction": "house-N6",
"tier": "B",
"name": "Reliable Turnout",
"text": "Finish 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "finish",
"n": 3
},
"conditional": null
},
{
"id": "house-N6:NAT-03",
"faction": "house-N6",
"tier": "S",
"name": "Podium Regular",
"text": "Podium in 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "podium",
"n": 3
},
"conditional": null
},
{
"id": "house-N6:NAT-04",
"faction": "house-N6",
"tier": "S",
"name": "Rack",
"text": "Win 2 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 2
},
"conditional": null
},
{
"id": "house-N6:NAT-05",
"faction": "house-N6",
"tier": "S",
"name": "Iron Season",
"text": "Complete 1 Series with no DNF; participate in all races",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"noDnf": true,
"allRaces": true
},
"conditional": null
},
{
"id": "house-N6:NAT-06",
"faction": "house-N6",
"tier": "A",
"name": "Champion’s Ride",
"text": "Win 1 completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 1,
"distinct": true
},
"conditional": null
},
{
"id": "house-N6:NAT-07",
"faction": "house-N6",
"tier": "A",
"name": "Clean Sweep",
"text": "Complete 1 clean Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"clean": true
},
"conditional": null
},
{
"id": "house-N6:NAT-08",
"faction": "house-N6",
"tier": "E",
"name": "Regional Dynasty",
"text": "Win 2 distinct completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 2,
"distinct": true
},
"conditional": null
},
{
"id": "house-N7:NAT-01",
"faction": "house-N7",
"tier": "B",
"name": "First Horn",
"text": "Win 1 race",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 1
},
"conditional": null
},
{
"id": "house-N7:NAT-02",
"faction": "house-N7",
"tier": "B",
"name": "Reliable Turnout",
"text": "Finish 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "finish",
"n": 3
},
"conditional": null
},
{
"id": "house-N7:NAT-03",
"faction": "house-N7",
"tier": "S",
"name": "Podium Regular",
"text": "Podium in 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "podium",
"n": 3
},
"conditional": null
},
{
"id": "house-N7:NAT-04",
"faction": "house-N7",
"tier": "S",
"name": "Rack",
"text": "Win 2 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 2
},
"conditional": null
},
{
"id": "house-N7:NAT-05",
"faction": "house-N7",
"tier": "S",
"name": "Iron Season",
"text": "Complete 1 Series with no DNF; participate in all races",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"noDnf": true,
"allRaces": true
},
"conditional": null
},
{
"id": "house-N7:NAT-06",
"faction": "house-N7",
"tier": "A",
"name": "Champion’s Ride",
"text": "Win 1 completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 1,
"distinct": true
},
"conditional": null
},
{
"id": "house-N7:NAT-07",
"faction": "house-N7",
"tier": "A",
"name": "Clean Sweep",
"text": "Complete 1 clean Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"clean": true
},
"conditional": null
},
{
"id": "house-N7:NAT-08",
"faction": "house-N7",
"tier": "E",
"name": "Regional Dynasty",
"text": "Win 2 distinct completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 2,
"distinct": true
},
"conditional": null
},
{
"id": "house-N8:NAT-01",
"faction": "house-N8",
"tier": "B",
"name": "First Horn",
"text": "Win 1 race",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 1
},
"conditional": null
},
{
"id": "house-N8:NAT-02",
"faction": "house-N8",
"tier": "B",
"name": "Reliable Turnout",
"text": "Finish 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "finish",
"n": 3
},
"conditional": null
},
{
"id": "house-N8:NAT-03",
"faction": "house-N8",
"tier": "S",
"name": "Podium Regular",
"text": "Podium in 3 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "podium",
"n": 3
},
"conditional": null
},
{
"id": "house-N8:NAT-04",
"faction": "house-N8",
"tier": "S",
"name": "Rack",
"text": "Win 2 races",
"tags": "General",
"spec": {
"kind": "race",
"result": "win",
"n": 2
},
"conditional": null
},
{
"id": "house-N8:NAT-05",
"faction": "house-N8",
"tier": "S",
"name": "Iron Season",
"text": "Complete 1 Series with no DNF; participate in all races",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"noDnf": true,
"allRaces": true
},
"conditional": null
},
{
"id": "house-N8:NAT-06",
"faction": "house-N8",
"tier": "A",
"name": "Champion’s Ride",
"text": "Win 1 completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 1,
"distinct": true
},
"conditional": null
},
{
"id": "house-N8:NAT-07",
"faction": "house-N8",
"tier": "A",
"name": "Clean Sweep",
"text": "Complete 1 clean Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "complete",
"n": 1,
"clean": true
},
"conditional": null
},
{
"id": "house-N8:NAT-08",
"faction": "house-N8",
"tier": "E",
"name": "Regional Dynasty",
"text": "Win 2 distinct completed Series",
"tags": "General",
"spec": {
"kind": "series",
"result": "win",
"n": 2,
"distinct": true
},
"conditional": null
}
];
