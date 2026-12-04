// GENERATED from the approved Faction & Renown catalogs (02_Upgrade_Catalogs, 03_Economy). 132 upgrades (CRA and VLA also carry the Signature Endowment tiers).
// need: faction Renown required. cost: Reputation. after: prerequisites. replaces: the lower tier it supersedes (highest tier counts).
// type: Progressive / Permanent / Repeatable regional / Endowment / Service. Effects marked 'conditional' in the handoff need runtime hooks and are reported, not sold, until wired (see effects.js).
export const UPGRADE_CATALOG = Object.freeze([
{
"id": "authority:agent-s-cut",
"faction": "authority",
"name": "Agent’s Cut",
"type": "",
"effect": "5% driver/specialist recruitment signing fee discount",
"renown": 25,
"rep": 25,
"after": []
},
{
"id": "authority:trusted-agent",
"faction": "authority",
"name": "Trusted Agent",
"type": "",
"effect": "10%, replaces Agent’s Cut",
"renown": 75,
"rep": 50,
"after": [
"authority:agent-s-cut"
],
"replaces": "authority:agent-s-cut"
},
{
"id": "authority:professional-accreditation",
"faction": "authority",
"name": "Professional Accreditation",
"type": "",
"effect": "10% normal Series entry fee discount",
"renown": 50,
"rep": 40,
"after": []
},
{
"id": "authority:accredited-instructor",
"faction": "authority",
"name": "Accredited Instructor",
"type": "",
"effect": "10% driver training discount",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "authority:master-instructor",
"faction": "authority",
"name": "Master Instructor",
"type": "",
"effect": "20%, replaces Accredited Instructor",
"renown": 75,
"rep": 40,
"after": [
"authority:accredited-instructor"
],
"replaces": "authority:accredited-instructor"
},
{
"id": "authority:steward-s-leniency",
"faction": "authority",
"name": "Steward’s Leniency",
"type": "",
"effect": "Refund actual next Series entry fee; one pending",
"renown": 0,
"rep": 15,
"after": []
},
{
"id": "authority:signature-endowment-i",
"faction": "authority",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "authority:signature-endowment-ii",
"faction": "authority",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"authority:signature-endowment-i"
]
},
{
"id": "authority:signature-endowment-iii",
"faction": "authority",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"authority:signature-endowment-ii"
]
},
{
"id": "ring:inside-odds",
"faction": "ring",
"name": "Inside Odds",
"type": "",
"effect": "Show actual Race Book win probabilities",
"renown": 25,
"rep": 25,
"after": []
},
{
"id": "ring:trader-s-eye",
"faction": "ring",
"name": "Trader’s Eye",
"type": "",
"effect": "Market grade +1",
"renown": 75,
"rep": 60,
"after": []
},
{
"id": "ring:handshake-deals",
"faction": "ring",
"name": "Handshake Deals",
"type": "",
"effect": "Waive applicable standard/long contract signing fees",
"renown": 100,
"rep": 70,
"after": []
},
{
"id": "ring:preferred-bookmaker",
"faction": "ring",
"name": "Preferred Bookmaker",
"type": "",
"effect": "10% relative margin reduction",
"renown": 25,
"rep": 25,
"after": []
},
{
"id": "ring:high-roller",
"faction": "ring",
"name": "High Roller",
"type": "",
"effect": "20% relative margin reduction, replaces Preferred Bookmaker",
"renown": 75,
"rep": 50,
"after": [
"ring:preferred-bookmaker"
],
"replaces": "ring:preferred-bookmaker"
},
{
"id": "ring:commercial-patronage",
"faction": "ring",
"name": "Commercial Patronage",
"type": "",
"effect": "+10% Series placement Gold",
"renown": 100,
"rep": 75,
"after": []
},
{
"id": "ring:bookie-s-insurance",
"faction": "ring",
"name": "Bookie’s Insurance",
"type": "",
"effect": "Next qualifying Race Book race loss refunded, cap 150 Gold, one pending",
"renown": 0,
"rep": 15,
"after": []
},
{
"id": "ring:signature-endowment-i",
"faction": "ring",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "ring:signature-endowment-ii",
"faction": "ring",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"ring:signature-endowment-i"
]
},
{
"id": "ring:signature-endowment-iii",
"faction": "ring",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"ring:signature-endowment-ii"
]
},
{
"id": "house-N1:trade-terms",
"faction": "house-N1",
"name": "Trade Terms",
"type": "Progressive I",
"effect": "10% off recruits and stock originating in the faction's nation",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N1:preferred-buyer",
"faction": "house-N1",
"name": "Preferred Buyer",
"type": "Progressive II",
"effect": "20% origin-specific discount, replacing Trade Terms",
"renown": 75,
"rep": 40,
"after": [
"house-N1:trade-terms"
],
"replaces": "house-N1:trade-terms"
},
{
"id": "house-N1:house-stock",
"faction": "house-N1",
"name": "House Stock",
"type": "Permanent",
"effect": "Adds one unique national beast or chariot offer at Home Market renewal (maximum three nations)",
"renown": 100,
"rep": 50,
"after": []
},
{
"id": "house-N1:local-mechanic",
"faction": "house-N1",
"name": "Local Mechanic",
"type": "Repeatable regional",
"effect": "All owned chariots +30 condition and integrity; all owned beasts +20 condition, capped at normal maxima",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N1:signature-endowment-i",
"faction": "house-N1",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N1:signature-endowment-ii",
"faction": "house-N1",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"house-N1:signature-endowment-i"
]
},
{
"id": "house-N1:signature-endowment-iii",
"faction": "house-N1",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"house-N1:signature-endowment-ii"
]
},
{
"id": "house-N1:breeder-s-connections",
"faction": "house-N1",
"name": "Breeder's Connections",
"type": "Progressive I",
"effect": "5% beast acquisition discount",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N1:preferred-breeder",
"faction": "house-N1",
"name": "Preferred Breeder",
"type": "Progressive II",
"effect": "10%, replaces I",
"renown": 75,
"rep": 40,
"after": [
"house-N1:breeder-s-connections"
],
"replaces": "house-N1:breeder-s-connections"
},
{
"id": "house-N1:master-stockman",
"faction": "house-N1",
"name": "Master Stockman",
"type": "Progressive III",
"effect": "15%, replaces II",
"renown": 150,
"rep": 65,
"after": [
"house-N1:preferred-breeder"
],
"replaces": "house-N1:preferred-breeder"
},
{
"id": "house-N1:conditioning-grounds",
"faction": "house-N1",
"name": "Conditioning Grounds",
"type": "Progressive I",
"effect": "10% beast attribute training cost reduction",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N1:master-conditioner",
"faction": "house-N1",
"name": "Master Conditioner",
"type": "Progressive II",
"effect": "20%, replaces I",
"renown": 75,
"rep": 40,
"after": [
"house-N1:conditioning-grounds"
],
"replaces": "house-N1:conditioning-grounds"
},
{
"id": "house-N1:hardy-stock",
"faction": "house-N1",
"name": "Hardy Stock",
"type": "Permanent",
"effect": "10% relative increase to passive between-race beast condition recovery",
"renown": 50,
"rep": 30,
"after": []
},
{
"id": "house-N1:winter-pastures",
"faction": "house-N1",
"name": "Winter Pastures",
"type": "Permanent",
"effect": "15% reduction in beast upkeep",
"renown": 75,
"rep": 40,
"after": []
},
{
"id": "house-N1:stockman-s-care",
"faction": "house-N1",
"name": "Stockman's Care",
"type": "Repeatable regional",
"effect": "Restore 40 condition to each owned beast; no chariot repair or injury cure",
"renown": 0,
"rep": 10,
"after": []
},
{
"id": "house-N2:trade-terms",
"faction": "house-N2",
"name": "Trade Terms",
"type": "Progressive I",
"effect": "10% off recruits and stock originating in the faction's nation",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N2:preferred-buyer",
"faction": "house-N2",
"name": "Preferred Buyer",
"type": "Progressive II",
"effect": "20% origin-specific discount, replacing Trade Terms",
"renown": 75,
"rep": 40,
"after": [
"house-N2:trade-terms"
],
"replaces": "house-N2:trade-terms"
},
{
"id": "house-N2:house-stock",
"faction": "house-N2",
"name": "House Stock",
"type": "Permanent",
"effect": "Adds one unique national beast or chariot offer at Home Market renewal (maximum three nations)",
"renown": 100,
"rep": 50,
"after": []
},
{
"id": "house-N2:local-mechanic",
"faction": "house-N2",
"name": "Local Mechanic",
"type": "Repeatable regional",
"effect": "All owned chariots +30 condition and integrity; all owned beasts +20 condition, capped at normal maxima",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N2:signature-endowment-i",
"faction": "house-N2",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N2:signature-endowment-ii",
"faction": "house-N2",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"house-N2:signature-endowment-i"
]
},
{
"id": "house-N2:signature-endowment-iii",
"faction": "house-N2",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"house-N2:signature-endowment-ii"
]
},
{
"id": "house-N2:lean-upkeep",
"faction": "house-N2",
"name": "Lean Upkeep",
"type": "Progressive I",
"effect": "25% facility upkeep reduction (transferred existing effect)",
"renown": 50,
"rep": 40,
"after": []
},
{
"id": "house-N2:self-sufficient",
"faction": "house-N2",
"name": "Self-Sufficient",
"type": "Progressive II",
"effect": "50% facility upkeep reduction, replaces I (transferred)",
"renown": 150,
"rep": 100,
"after": [
"house-N2:lean-upkeep"
],
"replaces": "house-N2:lean-upkeep"
},
{
"id": "house-N2:royal-physicians",
"faction": "house-N2",
"name": "Royal Physicians",
"type": "Progressive I",
"effect": "10% discount on paid driver treatment",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N2:hearth-physicians",
"faction": "house-N2",
"name": "Hearth Physicians",
"type": "Progressive II",
"effect": "20% driver treatment discount, replaces I",
"renown": 75,
"rep": 40,
"after": [
"house-N2:royal-physicians"
],
"replaces": "house-N2:royal-physicians"
},
{
"id": "house-N2:recovery-quarters",
"faction": "house-N2",
"name": "Recovery Quarters",
"type": "Permanent",
"effect": "10% relative increase to passive driver recovery where supported",
"renown": 50,
"rep": 30,
"after": []
},
{
"id": "house-N2:crown-veterinary-charter",
"faction": "house-N2",
"name": "Crown Veterinary Charter",
"type": "Permanent",
"effect": "10% discount on paid beast injury treatment",
"renown": 50,
"rep": 25,
"after": []
},
{
"id": "house-N2:hearth-rest",
"faction": "house-N2",
"name": "Hearth Rest",
"type": "Repeatable regional",
"effect": "Restore 30 driver condition to owned drivers, capped; no injury cure",
"renown": 0,
"rep": 10,
"after": []
},
{
"id": "house-N3:trade-terms",
"faction": "house-N3",
"name": "Trade Terms",
"type": "Progressive I",
"effect": "10% off recruits and stock originating in the faction's nation",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N3:preferred-buyer",
"faction": "house-N3",
"name": "Preferred Buyer",
"type": "Progressive II",
"effect": "20% origin-specific discount, replacing Trade Terms",
"renown": 75,
"rep": 40,
"after": [
"house-N3:trade-terms"
],
"replaces": "house-N3:trade-terms"
},
{
"id": "house-N3:house-stock",
"faction": "house-N3",
"name": "House Stock",
"type": "Permanent",
"effect": "Adds one unique national beast or chariot offer at Home Market renewal (maximum three nations)",
"renown": 100,
"rep": 50,
"after": []
},
{
"id": "house-N3:local-mechanic",
"faction": "house-N3",
"name": "Local Mechanic",
"type": "Repeatable regional",
"effect": "All owned chariots +30 condition and integrity; all owned beasts +20 condition, capped at normal maxima",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N3:signature-endowment-i",
"faction": "house-N3",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N3:signature-endowment-ii",
"faction": "house-N3",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"house-N3:signature-endowment-i"
]
},
{
"id": "house-N3:signature-endowment-iii",
"faction": "house-N3",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"house-N3:signature-endowment-ii"
]
},
{
"id": "house-N3:turf-school",
"faction": "house-N3",
"name": "Turf School",
"type": "Progressive I",
"effect": "10% discount on driver training in Awareness and Nerve",
"renown": 25,
"rep": 15,
"after": []
},
{
"id": "house-N3:master-of-the-turf",
"faction": "house-N3",
"name": "Master of the Turf",
"type": "Progressive II",
"effect": "20% discount on those attributes, replaces I",
"renown": 75,
"rep": 30,
"after": [
"house-N3:turf-school"
],
"replaces": "house-N3:turf-school"
},
{
"id": "house-N3:paired-harness-school",
"faction": "house-N3",
"name": "Paired Harness School",
"type": "Progressive I",
"effect": "10% discount on beast Discipline training",
"renown": 25,
"rep": 15,
"after": []
},
{
"id": "house-N3:commonwealth-handlers",
"faction": "house-N3",
"name": "Commonwealth Handlers",
"type": "Progressive II",
"effect": "20% discount on beast Discipline training, replaces I",
"renown": 75,
"rep": 30,
"after": [
"house-N3:paired-harness-school"
],
"replaces": "house-N3:paired-harness-school"
},
{
"id": "house-N3:careful-preparation",
"faction": "house-N3",
"name": "Careful Preparation",
"type": "Permanent",
"effect": "10% discount on paid routine beast care",
"renown": 50,
"rep": 25,
"after": []
},
{
"id": "house-N3:club-outfitter",
"faction": "house-N3",
"name": "Club Outfitter",
"type": "Permanent",
"effect": "10% discount on noncombat racing equipment purchases",
"renown": 50,
"rep": 25,
"after": []
},
{
"id": "house-N3:turf-yard-care",
"faction": "house-N3",
"name": "Turf Yard Care",
"type": "Repeatable regional",
"effect": "Restore 30 beast condition and 15 chariot condition to owned assets; no integrity repair",
"renown": 0,
"rep": 10,
"after": []
},
{
"id": "house-N4:trade-terms",
"faction": "house-N4",
"name": "Trade Terms",
"type": "Progressive I",
"effect": "10% off recruits and stock originating in the faction's nation",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N4:preferred-buyer",
"faction": "house-N4",
"name": "Preferred Buyer",
"type": "Progressive II",
"effect": "20% origin-specific discount, replacing Trade Terms",
"renown": 75,
"rep": 40,
"after": [
"house-N4:trade-terms"
],
"replaces": "house-N4:trade-terms"
},
{
"id": "house-N4:house-stock",
"faction": "house-N4",
"name": "House Stock",
"type": "Permanent",
"effect": "Adds one unique national beast or chariot offer at Home Market renewal (maximum three nations)",
"renown": 100,
"rep": 50,
"after": []
},
{
"id": "house-N4:local-mechanic",
"faction": "house-N4",
"name": "Local Mechanic",
"type": "Repeatable regional",
"effect": "All owned chariots +30 condition and integrity; all owned beasts +20 condition, capped at normal maxima",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N4:signature-endowment-i",
"faction": "house-N4",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N4:signature-endowment-ii",
"faction": "house-N4",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"house-N4:signature-endowment-i"
]
},
{
"id": "house-N4:signature-endowment-iii",
"faction": "house-N4",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"house-N4:signature-endowment-ii"
]
},
{
"id": "house-N4:guild-rates",
"faction": "house-N4",
"name": "Guild Rates",
"type": "Progressive I",
"effect": "10% facility construction discount (transferred)",
"renown": 25,
"rep": 30,
"after": []
},
{
"id": "house-N4:master-builder",
"faction": "house-N4",
"name": "Master Builder",
"type": "Progressive II",
"effect": "20% facility construction discount, replaces I (transferred)",
"renown": 100,
"rep": 70,
"after": [
"house-N4:guild-rates"
],
"replaces": "house-N4:guild-rates"
},
{
"id": "house-N4:workshop-connections",
"faction": "house-N4",
"name": "Workshop Connections",
"type": "Progressive I",
"effect": "5% chariot acquisition discount",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N4:forge-contract",
"faction": "house-N4",
"name": "Forge Contract",
"type": "Progressive II",
"effect": "10% chariot acquisition discount, replaces I",
"renown": 75,
"rep": 40,
"after": [
"house-N4:workshop-connections"
],
"replaces": "house-N4:workshop-connections"
},
{
"id": "house-N4:guild-outfitter",
"faction": "house-N4",
"name": "Guild Outfitter",
"type": "Permanent",
"effect": "10% equipment acquisition discount",
"renown": 50,
"rep": 35,
"after": []
},
{
"id": "house-N4:certified-workshops",
"faction": "house-N4",
"name": "Certified Workshops",
"type": "Permanent",
"effect": "15% discount on paid chariot repairs",
"renown": 50,
"rep": 30,
"after": []
},
{
"id": "house-N4:forge-overhaul",
"faction": "house-N4",
"name": "Forge Overhaul",
"type": "Repeatable regional",
"effect": "Restore 50 condition and integrity to owned chariots, capped; no beast recovery",
"renown": 0,
"rep": 14,
"after": []
},
{
"id": "house-N5:trade-terms",
"faction": "house-N5",
"name": "Trade Terms",
"type": "Progressive I",
"effect": "10% off recruits and stock originating in the faction's nation",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N5:preferred-buyer",
"faction": "house-N5",
"name": "Preferred Buyer",
"type": "Progressive II",
"effect": "20% origin-specific discount, replacing Trade Terms",
"renown": 75,
"rep": 40,
"after": [
"house-N5:trade-terms"
],
"replaces": "house-N5:trade-terms"
},
{
"id": "house-N5:house-stock",
"faction": "house-N5",
"name": "House Stock",
"type": "Permanent",
"effect": "Adds one unique national beast or chariot offer at Home Market renewal (maximum three nations)",
"renown": 100,
"rep": 50,
"after": []
},
{
"id": "house-N5:local-mechanic",
"faction": "house-N5",
"name": "Local Mechanic",
"type": "Repeatable regional",
"effect": "All owned chariots +30 condition and integrity; all owned beasts +20 condition, capped at normal maxima",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N5:signature-endowment-i",
"faction": "house-N5",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N5:signature-endowment-ii",
"faction": "house-N5",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"house-N5:signature-endowment-i"
]
},
{
"id": "house-N5:signature-endowment-iii",
"faction": "house-N5",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"house-N5:signature-endowment-ii"
]
},
{
"id": "house-N5:kingmaker",
"faction": "house-N5",
"name": "Kingmaker",
"type": "Progressive III",
"effect": "15% driver/specialist signing fee discount, replacing CRA Trusted Agent; requires Trusted Agent (and its prerequisite)",
"renown": 100,
"rep": 100,
"after": [
"authority:trusted-agent"
],
"replaces": "authority:trusted-agent"
},
{
"id": "house-N5:private-stockyards",
"faction": "house-N5",
"name": "Private Stockyards",
"type": "Progressive II",
"effect": "Market grade +2 above base grade, replacing VLA Trader's Eye +1; requires Trader's Eye",
"renown": 100,
"rep": 120,
"after": [
"ring:trader-s-eye"
],
"replaces": "ring:trader-s-eye"
},
{
"id": "house-N5:international-stock-exchange",
"faction": "house-N5",
"name": "International Stock Exchange",
"type": "Permanent",
"effect": "10% discount on beast purchases regardless of origin",
"renown": 50,
"rep": 45,
"after": []
},
{
"id": "house-N5:professional-workshops",
"faction": "house-N5",
"name": "Professional Workshops",
"type": "Permanent",
"effect": "15% discount on paid chariot repairs",
"renown": 50,
"rep": 35,
"after": []
},
{
"id": "house-N5:elite-conditioning",
"faction": "house-N5",
"name": "Elite Conditioning",
"type": "Permanent",
"effect": "15% discount on beast attribute training",
"renown": 75,
"rep": 45,
"after": []
},
{
"id": "house-N5:league-academy",
"faction": "house-N5",
"name": "League Academy",
"type": "Permanent",
"effect": "15% discount on driver attribute training",
"renown": 75,
"rep": 45,
"after": []
},
{
"id": "house-N5:premier-service-package",
"faction": "house-N5",
"name": "Premier Service Package",
"type": "Repeatable regional",
"effect": "Restore 40 chariot condition and integrity, 30 beast condition and 20 driver condition to owned assets, capped; no injury cure",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N6:trade-terms",
"faction": "house-N6",
"name": "Trade Terms",
"type": "Progressive I",
"effect": "10% off recruits and stock originating in the faction's nation",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N6:preferred-buyer",
"faction": "house-N6",
"name": "Preferred Buyer",
"type": "Progressive II",
"effect": "20% origin-specific discount, replacing Trade Terms",
"renown": 75,
"rep": 40,
"after": [
"house-N6:trade-terms"
],
"replaces": "house-N6:trade-terms"
},
{
"id": "house-N6:house-stock",
"faction": "house-N6",
"name": "House Stock",
"type": "Permanent",
"effect": "Adds one unique national beast or chariot offer at Home Market renewal (maximum three nations)",
"renown": 100,
"rep": 50,
"after": []
},
{
"id": "house-N6:local-mechanic",
"faction": "house-N6",
"name": "Local Mechanic",
"type": "Repeatable regional",
"effect": "All owned chariots +30 condition and integrity; all owned beasts +20 condition, capped at normal maxima",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N6:signature-endowment-i",
"faction": "house-N6",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N6:signature-endowment-ii",
"faction": "house-N6",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"house-N6:signature-endowment-i"
]
},
{
"id": "house-N6:signature-endowment-iii",
"faction": "house-N6",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"house-N6:signature-endowment-ii"
]
},
{
"id": "house-N6:war-gear-contracts",
"faction": "house-N6",
"name": "War Gear Contracts",
"type": "Progressive I",
"effect": "10% discount on combat equipment purchases",
"renown": 25,
"rep": 25,
"after": []
},
{
"id": "house-N6:moot-armourers",
"faction": "house-N6",
"name": "Moot Armourers",
"type": "Progressive II",
"effect": "20% combat equipment discount, replaces I",
"renown": 75,
"rep": 45,
"after": [
"house-N6:war-gear-contracts"
],
"replaces": "house-N6:war-gear-contracts"
},
{
"id": "house-N6:veteran-sparring",
"faction": "house-N6",
"name": "Veteran Sparring",
"type": "Progressive I",
"effect": "10% discount on training existing driver combat attributes",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N6:horde-champions",
"faction": "house-N6",
"name": "Horde Champions",
"type": "Progressive II",
"effect": "20% discount on those attributes, replaces I",
"renown": 75,
"rep": 40,
"after": [
"house-N6:veteran-sparring"
],
"replaces": "house-N6:veteran-sparring"
},
{
"id": "house-N6:rugged-harness",
"faction": "house-N6",
"name": "Rugged Harness",
"type": "Permanent",
"effect": "10% discount on paid beast care",
"renown": 50,
"rep": 25,
"after": []
},
{
"id": "house-N6:roadside-smiths",
"faction": "house-N6",
"name": "Roadside Smiths",
"type": "Permanent",
"effect": "10% discount on paid chariot repairs",
"renown": 50,
"rep": 25,
"after": []
},
{
"id": "house-N6:moot-recovery-camp",
"faction": "house-N6",
"name": "Moot Recovery Camp",
"type": "Repeatable regional",
"effect": "Restore 30 beast condition and 30 chariot condition to owned assets; no integrity repair or injury cure",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N7:trade-terms",
"faction": "house-N7",
"name": "Trade Terms",
"type": "Progressive I",
"effect": "10% off recruits and stock originating in the faction's nation",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N7:preferred-buyer",
"faction": "house-N7",
"name": "Preferred Buyer",
"type": "Progressive II",
"effect": "20% origin-specific discount, replacing Trade Terms",
"renown": 75,
"rep": 40,
"after": [
"house-N7:trade-terms"
],
"replaces": "house-N7:trade-terms"
},
{
"id": "house-N7:house-stock",
"faction": "house-N7",
"name": "House Stock",
"type": "Permanent",
"effect": "Adds one unique national beast or chariot offer at Home Market renewal (maximum three nations)",
"renown": 100,
"rep": 50,
"after": []
},
{
"id": "house-N7:local-mechanic",
"faction": "house-N7",
"name": "Local Mechanic",
"type": "Repeatable regional",
"effect": "All owned chariots +30 condition and integrity; all owned beasts +20 condition, capped at normal maxima",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N7:signature-endowment-i",
"faction": "house-N7",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N7:signature-endowment-ii",
"faction": "house-N7",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"house-N7:signature-endowment-i"
]
},
{
"id": "house-N7:signature-endowment-iii",
"faction": "house-N7",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"house-N7:signature-endowment-ii"
]
},
{
"id": "house-N7:haggler",
"faction": "house-N7",
"name": "Haggler",
"type": "Progressive I",
"effect": "5% discount on beasts, chariots and equipment (transferred)",
"renown": 25,
"rep": 25,
"after": []
},
{
"id": "house-N7:hard-bargainer",
"faction": "house-N7",
"name": "Hard Bargainer",
"type": "Progressive II",
"effect": "10% discount on same categories, replaces I (transferred)",
"renown": 75,
"rep": 50,
"after": [
"house-N7:haggler"
],
"replaces": "house-N7:haggler"
},
{
"id": "house-N7:dealer-s-friend",
"faction": "house-N7",
"name": "Dealer's Friend",
"type": "Progressive III",
"effect": "15% discount on same categories, replaces II (transferred)",
"renown": 150,
"rep": 90,
"after": [
"house-N7:hard-bargainer"
],
"replaces": "house-N7:hard-bargainer"
},
{
"id": "house-N7:commission-contracts",
"faction": "house-N7",
"name": "Commission Contracts",
"type": "Progressive I",
"effect": "5% discount on specialist wages",
"renown": 50,
"rep": 30,
"after": []
},
{
"id": "house-N7:republic-contracts",
"faction": "house-N7",
"name": "Republic Contracts",
"type": "Progressive II",
"effect": "10% specialist wage discount, replaces I",
"renown": 100,
"rep": 55,
"after": [
"house-N7:commission-contracts"
],
"replaces": "house-N7:commission-contracts"
},
{
"id": "house-N7:standardized-maintenance",
"faction": "house-N7",
"name": "Standardized Maintenance",
"type": "Permanent",
"effect": "10% discount on paid routine chariot maintenance",
"renown": 50,
"rep": 25,
"after": []
},
{
"id": "house-N7:commission-service-yard",
"faction": "house-N7",
"name": "Commission Service Yard",
"type": "Repeatable regional",
"effect": "Restore 40 chariot condition and 20 integrity to owned chariots, capped",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N8:trade-terms",
"faction": "house-N8",
"name": "Trade Terms",
"type": "Progressive I",
"effect": "10% off recruits and stock originating in the faction's nation",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N8:preferred-buyer",
"faction": "house-N8",
"name": "Preferred Buyer",
"type": "Progressive II",
"effect": "20% origin-specific discount, replacing Trade Terms",
"renown": 75,
"rep": 40,
"after": [
"house-N8:trade-terms"
],
"replaces": "house-N8:trade-terms"
},
{
"id": "house-N8:house-stock",
"faction": "house-N8",
"name": "House Stock",
"type": "Permanent",
"effect": "Adds one unique national beast or chariot offer at Home Market renewal (maximum three nations)",
"renown": 100,
"rep": 50,
"after": []
},
{
"id": "house-N8:local-mechanic",
"faction": "house-N8",
"name": "Local Mechanic",
"type": "Repeatable regional",
"effect": "All owned chariots +30 condition and integrity; all owned beasts +20 condition, capped at normal maxima",
"renown": 0,
"rep": 12,
"after": []
},
{
"id": "house-N8:signature-endowment-i",
"faction": "house-N8",
"name": "Signature Endowment I",
"type": "Endowment",
"effect": "Adds the faction Boon to between-race offers, maximum level I",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N8:signature-endowment-ii",
"faction": "house-N8",
"name": "Signature Endowment II",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to II",
"renown": 75,
"rep": 40,
"after": [
"house-N8:signature-endowment-i"
]
},
{
"id": "house-N8:signature-endowment-iii",
"faction": "house-N8",
"name": "Signature Endowment III",
"type": "Endowment",
"effect": "Raises the available Boon ceiling to III",
"renown": 150,
"rep": 70,
"after": [
"house-N8:signature-endowment-ii"
]
},
{
"id": "house-N8:court-introductions",
"faction": "house-N8",
"name": "Court Introductions",
"type": "Progressive I",
"effect": "5% specialist signing fee discount",
"renown": 25,
"rep": 20,
"after": []
},
{
"id": "house-N8:royal-patronage",
"faction": "house-N8",
"name": "Royal Patronage",
"type": "Progressive II",
"effect": "10% specialist signing fee discount, replaces I",
"renown": 75,
"rep": 40,
"after": [
"house-N8:court-introductions"
],
"replaces": "house-N8:court-introductions"
},
{
"id": "house-N8:ancient-schools",
"faction": "house-N8",
"name": "Ancient Schools",
"type": "Progressive I",
"effect": "10% discount on beast Endurance training",
"renown": 25,
"rep": 15,
"after": []
},
{
"id": "house-N8:masters-of-the-sands",
"faction": "house-N8",
"name": "Masters of the Sands",
"type": "Progressive II",
"effect": "20% discount on beast Endurance training, replaces I",
"renown": 75,
"rep": 30,
"after": [
"house-N8:ancient-schools"
],
"replaces": "house-N8:ancient-schools"
},
{
"id": "house-N8:precision-outfitter",
"faction": "house-N8",
"name": "Precision Outfitter",
"type": "Permanent",
"effect": "10% discount on noncombat racing equipment",
"renown": 50,
"rep": 25,
"after": []
},
{
"id": "house-N8:court-artisans",
"faction": "house-N8",
"name": "Court Artisans",
"type": "Permanent",
"effect": "10% discount on existing magical specialist services, if separately priced and implemented",
"renown": 75,
"rep": 35,
"after": []
},
{
"id": "house-N8:oasis-rest",
"faction": "house-N8",
"name": "Oasis Rest",
"type": "Repeatable regional",
"effect": "Restore 40 beast condition and 15 driver condition to owned assets; no injury cure",
"renown": 0,
"rep": 12,
"after": []
}
].map(u => Object.freeze({after: [], ...u})));
