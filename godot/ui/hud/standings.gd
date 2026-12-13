extends "res://ui/hud/art.gd"

const MAX_ROWS := 8
const ROW_TOP := 187
const ROW_STEP := 38
const MEDALS := ["Gold", "Silver", "Bronze"]
const EMBLEMS := ["wheel", "shield", "bolt", "crown", "skull", "flame", "star",
	"sun", "hammer", "horseshoe", "moon", "tower", "spears"]

var event_title := ""
var field: Dictionary
var player_id: Variant
var order: Array
var first_row := 0


static func stable_name(entrant: Dictionary) -> String:
	var house := str(entrant.get("house", "")).strip_edges()
	return house if not house.is_empty() else str(entrant.get("name", ""))


func bind(racers: Array, finished: Array) -> void:
	# Presentation order only. The companion supplies the finish order and race state.
	order = racers.duplicate()
	order.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		var a_place := finished.find(a.id)
		var b_place := finished.find(b.id)
		if a_place >= 0 or b_place >= 0:
			return a_place >= 0 and (b_place < 0 or a_place < b_place)
		if a.wrecked != b.wrecked:
			return not a.wrecked
		return a.s > b.s)
	var player_index := order.find_custom(func(racer: Dictionary) -> bool: return racer.id == player_id)
	first_row = clampi(player_index - MAX_ROWS / 2, 0, maxi(0, order.size() - MAX_ROWS))
	queue_redraw()


func _draw() -> void:
	fit_picture("WBNT_Logo", Rect2(0, 0, 254, 169))
	# The supplied logo has a baked slogan. The live event plate sits beneath the logo.
	picture("Prompt_Plate", Rect2(0, 139, 300, 44))
	lettering(event_title, Rect2(16, 142, 265, 34), 26)
	for index in range(first_row, mini(order.size(), first_row + MAX_ROWS)):
		var racer: Dictionary = order[index]
		var entrant: Dictionary = field.get(racer.id, {})
		var own: bool = racer.id == player_id
		var y := float(ROW_TOP + (index - first_row) * ROW_STEP)
		picture("Standings_Row_" + ("Player" if own else "Base"), Rect2(30, y, 279, 36))
		var tab: String = "Player" if own else (MEDALS[index] if index < 3 else "Inverted")
		picture("Standings_Tab_" + tab, Rect2(0, y - 1, 61, 38))
		lettering(str(index + 1), Rect2(5, y, 48, 35), 27, DISPLAY,
			INK if index < 3 and not own else CREAM)
		var emblem := str(entrant.get("emblem", ""))
		if emblem in EMBLEMS:
			fit_picture("Icon_Emblem_" + emblem.capitalize(), Rect2(56, y + 2, 32, 32))
		if racer.wrecked or racer.finished:
			fit_picture("Standings_Marker_" + ("Wrecked" if racer.wrecked else "Finished"),
				Rect2(262, y + 3, 30, 30))
		lettering(stable_name(entrant), Rect2(92, y, 166 if racer.wrecked or racer.finished else 194, 36),
			25, LABEL, GOLD if own else CREAM, HORIZONTAL_ALIGNMENT_LEFT)
