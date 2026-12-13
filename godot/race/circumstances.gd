extends RefCounted
## Presentation copy from bnt/src/arcade/circumstances.js.

const RAIN := "EV-CIR-001"
const DRY := "EV-CIR-002"
const COLD := "EV-CIR-003"
const HEAT := "EV-CIR-004"
const FRESH := "EV-CIR-006"
const WIND := "EV-CIR-007"
const CROWD := "EV-CIR-009"
const RIVAL := "EV-CIR-010"
const ARCANE := "EV-CIR-012"
const COPY := {
	RAIN: ["Heavy Rain", "Heavy rain: slick turns, and the beasts tire sooner."],
	DRY: ["Dry Track", "A dry track: a little more grip all round."],
	COLD: ["Cold Morning", "A cold morning: the beasts hold their wind, but grip is thinner."],
	HEAT: ["Summer Heat", "Summer heat: the beasts tire faster and recover slower."],
	FRESH: ["Freshly Prepared Track", "The crew has dressed the track: a little more grip all round."],
	WIND: ["Crosswind", "A crosswind shoves turnouts across the open stretches."],
	CROWD: ["Packed Grandstand", "A packed grandstand: a Crowd Roar lifts a turnout further."],
	RIVAL: ["Rivalry Meeting", "Old rivals share the grid: they will press you harder."],
	ARCANE: ["Arcane Atmosphere", "An arcane hum over the course: beasts recover their wind faster."],
}


static func ids_for(config: Dictionary, ready: Dictionary) -> Array[String]:
	var ids: Array[String] = []
	if ready.get("venue", {}).get("cavern", false):
		return ids
	var candidates: Array = []
	match config.get("kind"):
		"fixture":
			candidates = config.get("opts", {}).get("circumstances", [])
		"career":
			if ready.get("practice") == null and not ready.track.has("arena"):
				candidates = config.get("packet", {}).get("display", {}).get("arcade", {}).get("$venue", {}).get("circumstances", [])
	for id in candidates:
		if COPY.has(id) and id not in ids:
			ids.append(id)
	return ids
