extends Control

const USE_NEW_HUD := true
# WBNT radio captions are hidden until text-to-speech is added. Set true to show them again.
const SHOW_RADIO_CAPTIONS := false
var last_radio := ""
const PlayerHUD = preload("res://ui/hud/player_hud.gd")
const HUDMessages = preload("res://ui/hud/messages.gd")
const HUDArt = preload("res://ui/hud/art.gd")

const Palette = preload("res://ui/race_theme.gd")
const Minimap = preload("res://ui/race_minimap.gd")
const Circ := preload("res://race/circumstances.gd")
const EQUIPMENT = preload("res://ui/equipment.json").data
const KEY_HINT := "W/S  Drive / brake     A/D  Steer     Space  Whip     Q/E  Ram     P  Pause"
const PAD_HINT := "RT/LT  Drive / brake     Left stick  Steer     A  Whip     LB/RB  Ram     View  Pause"

const INCIDENT_COPY := {
	"bolt": ["BEASTS SPOOKED", "BEASTS BOLTING", "Lift off or rein in"],
	"stumble": ["BEAST FALTERING", "BEAST STUMBLING", "Lift off or rein in"],
	"tangle": ["PAIR OUT OF STEP", "TRACES TANGLED", "Lift off or rein in. Don't whip"],
	"wobble": ["WHEEL SHIMMY", "WHEEL WOBBLE", "Ease below 80% pace"],
	"fumble": ["REINS SLIPPING", "REINS DROPPED", "Lift off or rein in"],
}
const PROFILES := {
	"grudgeMatch": "Grudge match", "aggressor": "Aggressor",
	"reconciled": "Reconciled", "desperate": "Desperate rival",
}
const INCIDENT_ALERTS := [
	"BEASTS SPOOKED!", "BEASTS BOLTING!", "BEAST FALTERING!", "STUMBLE!",
	"TRACES TWISTING!", "TANGLED!", "WHEEL WOBBLE!", "NERVES!", "REINS DROPPED!",
	"WHEEL GONE!", "CRASH AHEAD!", "ANIMAL ON TRACK!", "SPECTATOR ON TRACK!", "LOOK OUT!",
	"RAN OVER THE BODY", "HIT A SPECTATOR!", "CROWD ROAR!", "LAST-LAP RALLY!",
	"RIVAL MISTAKE!", "PERFECT RECOVERY", "DIVINE FAVOR",
	"THE ROOF IS GOING!", "ROCKFALL!",
]

var profiles: Dictionary = {}
var warning: Label
var hazard_warning: Label
var setpiece_warning: Label
var incident_notice: Label
var opportunity_pop: Label
var rival_pop: Label
var circumstance_pops: VBoxContainer
var wind_arrow: Label
var circumstance_rivals: Array = []
var starting_grudges := ""
var entrants: Dictionary = {}
var player: Dictionary = {}
var frame: Dictionary = {}
var me: Dictionary = {}
var kind := ""
var format := ""
var laps := 1
var ability_index := 0
var abilities: Array = []
var ability_until := 0.0
var practice_best := INF
var practice_last := 0.0
var tags: Dictionary = {}
var messages: Dictionary = {}
var impact_id: Variant
var pad := false
var new_hud: PlayerHUD
var route_panel: Control
var max_ability_uses: Array[int] = []
var ability_active_id := ""
var ability_duration := 0.0

var standing: Label
var timer: Label
var pace: Label
var hint: Label
var weapon_slot: Label
var ability_slot: Label
var item_slot: Label
var bars: Dictionary = {}
var meter_values: Dictionary = {}
var map: Control
var banner: Label
var radio: Label
var alert: Label
var impact: Label
var aim: Label
var _message_root: VBoxContainer
var _world_labels: Control
var driving_hint: Label
var spectator := false
var broadcast := false
var condition_panel: Control
var equipment_panel: Control
var timing_panel: Control
var standings: Label
var route_title: Label
var station_mark: VBoxContainer
var camera_tag: Label


func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

	var timing := _panel(Vector2(28, 24), Vector2(318, 0))
	timing_panel = timing.get_parent()
	standing = _add(timing, "", 32, Palette.GOLD)
	timer = _add(timing, "", 25)
	pace = _add(timing, "", 27)
	_add_meter(timing, "Stamina")

	var route := _panel(Vector2(-320, 24), Vector2(292, 0), Vector2.RIGHT)
	route_panel = route.get_parent()
	route_title = _add(route, "COURSE", 21, Palette.GOLD)
	map = Minimap.new()
	map.custom_minimum_size = Vector2(258, 177)
	map.mouse_filter = MOUSE_FILTER_IGNORE
	route.add_child(map)
	wind_arrow = _add(route, "", 22, Palette.GOLD)
	wind_arrow.hide()
	standings = _add(route, "", 20)
	standings.hide()

	var health := _panel(Vector2(28, -288), Vector2(324, 0), Vector2.DOWN)
	condition_panel = health.get_parent()
	_add(health, "TURNOUT CONDITION", 20, Palette.GOLD)
	for label in ["Driver", "Chariot", "Beasts", "Endurance", "Nerve", "Wear"]:
		_add_meter(health, label)

	var kit := _panel(Vector2(-344, -288), Vector2(316, 0), Vector2.ONE)
	equipment_panel = kit.get_parent()
	weapon_slot = _add(kit, "", 22)
	ability_slot = _add(kit, "", 22)
	item_slot = _add(kit, "", 22)
	for slot in [weapon_slot, ability_slot, item_slot]:
		slot.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

	var keys := _panel(Vector2(-450, -67), Vector2(900, 0), Vector2(0.5, 1))
	hint = _add(keys, "", 23)
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER

	_message_root = VBoxContainer.new()
	_attach(_message_root, Vector2(0.5, 0), Vector2(-488, 40), Vector2(976, 0))
	banner = _outlined("Banner", 68, Palette.GOLD)
	radio = _outlined("Radio", 27, Palette.LIGHT)
	alert = _outlined("Alert", 32, Palette.GOLD)
	warning = _outlined("TurnoutWarning", 32, Palette.GOLD)
	hazard_warning = _outlined("HazardDirection", 28, Palette.GOLD)
	setpiece_warning = _outlined("SetPieceWarning", 36, Color("#ffcd72"))
	incident_notice = _outlined("IncidentNotice", 28, Palette.GOLD)
	opportunity_pop = _outlined("Opportunity", 27, Color("#a7ebb1"))
	rival_pop = _outlined("RivalProfile", 26, Palette.LIGHT)
	for label in [banner, setpiece_warning, warning, hazard_warning, incident_notice, opportunity_pop, rival_pop, alert, radio]:
		_message_root.add_child(label)
		label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		label.hide()
	circumstance_pops = VBoxContainer.new()
	circumstance_pops.name = "CircumstancePops"
	circumstance_pops.mouse_filter = MOUSE_FILTER_IGNORE
	circumstance_pops.add_theme_constant_override("separation", 5)
	_message_root.add_child(circumstance_pops)
	_message_root.move_child(circumstance_pops, 1)
	circumstance_pops.hide()
	if USE_NEW_HUD:
		driving_hint = _outlined("DrivingHint", 24, Palette.LIGHT)
		driving_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		driving_hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		driving_hint.add_theme_constant_override("outline_size", 2)
		_message_root.add_child(driving_hint)
		HUDMessages.dress(driving_hint, true, "GeneralAlert")
		driving_hint.hide()

	_world_labels = Control.new()
	_world_labels.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_world_labels)
	aim = _outlined("Aim", 28, Palette.LIGHT)
	aim.hide()
	add_child(aim)
	impact = _outlined("Pow", 51, Palette.GOLD)
	impact.rotation = -0.12
	impact.hide()
	add_child(impact)
	if USE_NEW_HUD:
		new_hud = PlayerHUD.new()
		new_hud.name = "PlayerHUD"
		add_child(new_hud)
		move_child(new_hud, 0)
		new_hud.hide()
	station_mark = VBoxContainer.new()
	_attach(station_mark, Vector2.ZERO, Vector2(28, 18), Vector2(132, 0))
	var logo := TextureRect.new()
	logo.texture = preload("res://assets/wbnt-logo.webp")
	logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	logo.custom_minimum_size = Vector2(132, 88)
	station_mark.add_child(logo)
	var live := _add(station_mark, "●  LIVE", 21, Color("#ff6767"))
	live.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	station_mark.hide()
	camera_tag = _outlined("CameraTag", 27, Palette.LIGHT)
	_attach(camera_tag, Vector2.DOWN, Vector2(28, -52), Vector2(300, 0))
	camera_tag.hide()
	hide()


func setup(ready: Dictionary, course: TrackData, followed: Variant = null) -> void:
	spectator = followed != null
	_configure_art()
	player = {}
	entrants.clear()
	profiles.clear()
	circumstance_rivals.clear()
	wind_arrow.hide()
	circumstance_pops.hide()
	starting_grudges = ""
	for tag: Label in tags.values():
		tag.queue_free()
	tags.clear()
	for entrant: Dictionary in ready.field:
		entrants[entrant.id] = entrant
		if entrant.player or entrant.id == followed:
			player = entrant
		else:
			var tag := _outlined("Rival", 23, Palette.LIGHT)
			tag.text = str(entrant.name).left(36)
			if _uses_art():
				HUDMessages.dress(tag, true, "Name", true)
				tag.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
				tag.custom_minimum_size.x = 294
			_world_labels.add_child(tag)
			tag.hide()
			tags[entrant.id] = tag
	var introductions := PackedStringArray()
	for grudge: Dictionary in ready.get("rules", {}).get("grudges", []):
		if tags.has(grudge.id) and PROFILES.has(grudge.profile):
			profiles[grudge.id] = grudge.profile
			introductions.append("%s / %s" % [str(entrants[grudge.id].name).left(24), PROFILES[grudge.profile]])
	starting_grudges = "   |   ".join(introductions)
	abilities = player.get("abilities", []).duplicate(true)
	ability_index = 0
	ability_until = 0.0
	ability_active_id = ""
	ability_duration = 0.0
	max_ability_uses.clear()
	for ability: Dictionary in abilities:
		max_ability_uses.append(int(ability.uses))
	practice_best = INF
	practice_last = 0.0
	frame = {}
	me = {}
	messages.clear()
	for label in [banner, alert, radio, impact, aim, warning, hazard_warning, setpiece_warning, incident_notice, opportunity_pop, rival_pop]:
		label.hide()
	kind = str(ready.track.kind)
	format = str(ready.format)
	laps = int(ready.laps)
	if player.is_empty():
		hide()
		return
	if _uses_art():
		new_hud.setup(ready, course, entrants, player.id)
	else:
		map.setup(ready.track, course, entrants, player.id)


func set_event_title(value: String) -> void:
	if _uses_art() and not value.strip_edges().is_empty():
		new_hud.positions.event_title = value
		new_hud.positions.queue_redraw()


func set_surge(count: int, max_ticks: int, refill_fraction: float, boost_seconds_left: float) -> void:
	if _uses_art():
		new_hud.pace.set_surge(count, max_ticks, refill_fraction, boost_seconds_left)


func whip_pressed() -> void:
	if _uses_art():
		new_hud.pace.whip_pressed()


func _uses_art() -> bool:
	return USE_NEW_HUD and not spectator


func _configure_art() -> void:
	var styled := _uses_art()
	if is_instance_valid(driving_hint):
		driving_hint.hide()
		driving_hint.modulate.a = 1.0
	if is_instance_valid(new_hud):
		new_hud.visible = styled
	timing_panel.visible = not styled
	route_panel.visible = not styled
	condition_panel.visible = not styled
	equipment_panel.visible = not styled
	station_mark.hide()
	camera_tag.hide()
	broadcast = false
	timing_panel.position.y = 24
	pace.show()
	bars.Stamina.get_parent().show()
	map.show()
	route_title.text = "COURSE"
	standings.hide()
	hint.get_parent().get_parent().visible = not styled
	var width := 800.0 if styled else 976.0
	_message_root.custom_minimum_size.x = width
	_message_root.offset_left = -width * 0.5
	_message_root.offset_right = width * 0.5
	_message_root.offset_top = 123 if styled else 40
	_message_root.add_theme_constant_override("separation", 4)
	for label in [banner, setpiece_warning, warning, hazard_warning, incident_notice, opportunity_pop, rival_pop, alert, radio]:
		HUDMessages.dress(label, styled, HUDMessages.PLATES[label.name])
		label.add_theme_constant_override("outline_size", (4 if label == banner else 2) if styled else (13 if label == banner or label == setpiece_warning else 8))
	HUDMessages.dress(impact, styled, "Burst", true)
	if styled:
		aim.add_theme_font_override("font", HUDArt.DISPLAY)
	else:
		aim.remove_theme_font_override("font")



func set_spectator_camera(use_broadcast: bool) -> void:
	if not spectator:
		return
	broadcast = use_broadcast
	station_mark.visible = broadcast
	timing_panel.position.y = 142.0 if broadcast else 24.0
	condition_panel.visible = not broadcast
	pace.visible = not broadcast
	standing.show()
	bars.Stamina.get_parent().visible = not broadcast
	equipment_panel.hide()
	standings.visible = broadcast
	route_title.text = "STANDINGS" if broadcast else "COURSE"
	map.visible = not broadcast
	hint.get_parent().get_parent().hide()


func set_camera_tag(value: String) -> void:
	camera_tag.text = value
	camera_tag.visible = not value.is_empty()


func show_grid() -> void:
	_message(banner, "STARTING FIELD", 0.15)


func set_circumstances(ids: Array[String]) -> void:
	for card in circumstance_pops.get_children():
		card.free()
	for id in ids:
		if _uses_art():
			var caption := _outlined(id, 25, HUDArt.CREAM)
			caption.text = "%s\n%s" % [Circ.COPY[id][0], Circ.COPY[id][1]]
			caption.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			caption.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			caption.add_theme_constant_override("outline_size", 2)
			circumstance_pops.add_child(caption)
			HUDMessages.dress(caption, true, "Circumstance")
			continue
		var card := PanelContainer.new()
		card.name = id
		card.mouse_filter = MOUSE_FILTER_IGNORE
		card.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		card.custom_minimum_size.x = 680.0
		card.add_theme_stylebox_override("panel", Palette.box(Palette.SHADE, Palette.BRASS, 6))
		circumstance_pops.add_child(card)
		var text := VBoxContainer.new()
		text.mouse_filter = MOUSE_FILTER_IGNORE
		card.add_child(text)
		_add(text, Circ.COPY[id][0], 24, Palette.GOLD).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_add(text, Circ.COPY[id][1], 19).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	if Circ.RIVAL in ids:
		for id in profiles:
			if profiles[id] in ["grudgeMatch", "aggressor"]:
				circumstance_rivals.append(id)


func bind(next: Dictionary, gait: String) -> void:
	if player.is_empty():
		return
	frame = next
	var gust := float(frame.get("gust", 0.0))
	wind_arrow.visible = frame.state in ["race", "paused:race"] and gust != 0.0
	if wind_arrow.visible:
		# The track normal points toward screen left in the chase view.
		wind_arrow.text = "←  GUST" if gust > 0.0 else "GUST  →"
	circumstance_pops.visible = String(frame.state).ends_with("countdown") and circumstance_pops.get_child_count() > 0
	var live_map: Control = new_hud.map if _uses_art() else map
	live_map.markers = frame.racers
	live_map.gust = gust if frame.state in ["race", "paused:race"] else 0.0
	live_map.queue_redraw()
	me = {}
	for racer: Dictionary in frame.racers:
		if racer.id == player.id:
			me = racer
			break
	if me.is_empty():
		return
	var active: bool = spectator or frame.state in ["race", "countdown"] or String(frame.state).begins_with("paused:")
	visible = active
	if not active:
		return

	var lap := mini(laps, int(me.lap) + 1)
	match kind:
		"Practice":
			standing.text = "PRACTICE  •  LAP %d" % (int(me.lap) + 1)
		"Arena", "Joust":
			var standing_count: int = frame.racers.filter(func(r: Dictionary) -> bool: return not r.wrecked).size()
			standing.text = "%s  •  %d STANDING" % [kind.to_upper(), standing_count]
		_:
			var order: Array = frame.get("finishOrder", [])
			var position := order.find(me.id) + 1
			if position == 0 and not me.wrecked:
				position = order.size() + 1
				for racer: Dictionary in frame.racers:
					if not racer.finished and not racer.wrecked and racer.s > me.s:
						position += 1
			standing.text = "%s  •  LAP %d/%d" % ["%d / %d" % [position, frame.racers.size()] if position > 0 else "WRECKED", lap, laps]
	timer.text = _time(float(frame.time))
	if kind == "Practice" and is_finite(practice_best):
		timer.text += "   Best %s" % _time(practice_best)
	pace.text = "%s   %.1f m/s" % [gait.capitalize(), float(me.v)]
	if _uses_art():
		_bind_player_art(gait, lap)
	else:
		_bind_legacy_condition()
	if spectator:
		_bind_spectator()
		return
	refresh_hints()
	_bind_incidents()
	if not starting_grudges.is_empty():
		_message(rival_pop, starting_grudges, 4.0)
		starting_grudges = ""
	if String(frame.state).ends_with("countdown"):
		_message(banner, str(maxi(1, ceili(float(frame.countdown)))), 1.2)


func _bind_player_art(gait: String, lap: int) -> void:
	var heading := "LAP %d/%d" % [lap, laps]
	match kind:
		"Practice":
			heading = "LAP %d / OPEN" % (int(me.lap) + 1)
		"Arena":
			heading = "%d STANDING" % frame.racers.filter(func(r: Dictionary) -> bool: return not r.wrecked).size()
		"Joust":
			heading = "JOUST / DUEL"
	new_hud.timing.bind(heading, timer.text)
	new_hud.positions.bind(frame.racers, frame.get("finishOrder", []))
	new_hud.condition.bind(me)
	new_hud.pace.bind(float(me.v), gait)
	_bind_surge()


# Surge (protocol 1.4): ticks from the racer's surge and surgeMax, the next tick filling by surgeRefill,
# the running one draining by boostLeft; the accepted-press event flashes the whip once.
func _bind_surge() -> void:
	for event: Dictionary in frame.get("events", []):
		if event.get("type") == "surge" and event.get("r") == me.get("id"):
			whip_pressed()
	var ticks := clampi(int(me.get("surgeMax", 6)), 1, 10)
	set_surge(clampi(int(me.get("surge", 0)), 0, ticks), ticks, float(me.get("surgeRefill", 0.0)), float(me.get("boostLeft", 0.0)))

func _bind_legacy_condition() -> void:
	var stamina := float(me.stamina)
	_meter("Stamina", stamina, "", me.whip)
	for key in ["driver", "chariot"]:
		_meter(key.capitalize(), float(me.hp[key]))
	var beasts: Array = me.hp.beasts
	var pair := PackedStringArray()
	for hp in beasts:
		pair.append(str(roundi(float(hp))))
	_meter("Beasts", float(beasts.min()) if not beasts.is_empty() else 0.0, "/".join(pair))
	for key in ["endurance", "nerve", "wear"]:
		_meter(key.capitalize(), float(me[key]))


func _bind_spectator() -> void:
	var order: Array = frame.racers.duplicate()
	var finished: Array = frame.get("finishOrder", [])
	order.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		var a_place := finished.find(a.id)
		var b_place := finished.find(b.id)
		if a_place >= 0 or b_place >= 0:
			return a_place >= 0 and (b_place < 0 or a_place < b_place)
		if a.wrecked != b.wrecked:
			return not a.wrecked
		return a.s > b.s)
	var rows := PackedStringArray()
	for racer: Dictionary in order:
		var name := str(entrants[racer.id].get("house", entrants[racer.id].name))
		rows.append("%s  %s%s" % ["×" if racer.wrecked else str(rows.size() + 1),
			"◆ " if racer.id == player.id else "", name.left(21)])
	standings.text = "\n".join(rows)
	if broadcast and kind not in ["Arena", "Joust"]:
		standing.text = "LAP %d/%d" % [clampi(int(order[0].lap) + 1, 1, laps), laps]
	setpiece_warning.visible = not frame.get("setpieces", []).is_empty()
	if setpiece_warning.visible:
		var piece: Dictionary = frame.setpieces[0]
		setpiece_warning.text = String(piece.name).to_upper() if piece.phase == "warn" else "ROCKS ON TRACK"
	if frame.state == "countdown":
		_message(banner, str(maxi(1, ceili(float(frame.countdown)))), 1.2)


func _bind_incidents() -> void:
	var incident: Variant = me.get("incident")
	var info: Array = INCIDENT_COPY.get(incident.get("kind") if incident is Dictionary else "", [])
	warning.visible = not info.is_empty()
	if warning.visible:
		var index := 0 if incident.phase == "warn" else 1
		var answer: String = info[2]
		if incident.get("eased", false):
			answer = "Hold the reduced pace" if incident.kind == "wobble" else (
				"Keep easing. Don't whip" if incident.kind == "tangle" else "Keep easing")
		warning.text = "%s   /   %s" % [info[index], answer]
		HUDMessages.set_icon(warning, "Icon_Incident_" + str(incident.kind).capitalize() + ("Warn" if index == 0 else "Active"))
	for racer: Dictionary in frame.racers:
		if not tags.has(racer.id):
			continue
		var suffix := PackedStringArray()
		var profile: String = profiles.get(racer.id, "")
		if racer.get("desperate", false):
			profile = "desperate"
		if racer.id in circumstance_rivals:
			suffix.append("Rival")
		if PROFILES.has(profile) and (profile == "desperate" or racer.id in circumstance_rivals or int(racer.get("grudge", 0)) > 0):
			suffix.append(PROFILES[profile])
		if racer.get("opportunity") is Dictionary:
			suffix.append("Surging")
		tags[racer.id].text = str(entrants[racer.id].name).left(36) + (
			"\n" + "  /  ".join(suffix) if not suffix.is_empty() else "")
	_track_warning()
	_setpiece_warning()


func _setpiece_warning() -> void:
	setpiece_warning.hide()
	for piece: Dictionary in frame.get("setpieces", []):
		var gap := float(piece.s0) - float(me.s)
		var warning_phase: bool = piece.phase == "warn"
		if float(me.s) > float(piece.s1) + 3.0 or (not warning_phase and gap > 135.0):
			continue
		var left := float(piece.lane[0]) + float(piece.lane[1]) > float(piece.band[0]) + float(piece.band[1])
		var direction := "« KEEP LEFT" if left else "KEEP RIGHT »"
		var headline := String(piece.name).to_upper()
		if piece.kind == "caveCollapse" and not warning_phase:
			headline = "ROCKS ON TRACK"
		setpiece_warning.text = "%s   /   %s   /   %d m" % [headline, direction, maxi(0, roundi(gap))]
		HUDMessages.set_icon(setpiece_warning, "Icon_Incident_Rockfall")
		setpiece_warning.show()
		return


func _track_warning() -> void:
	var closest: Dictionary = {}
	var distance := 105.0
	var title := ""
	for hazard: Dictionary in frame.get("hazards", []):
		var gap := float(hazard.s) - float(me.s)
		if gap < -2.0 or gap >= distance or hazard.kind not in ["animal", "spectator", "load"]:
			continue
		closest = hazard
		distance = gap
		title = "Spectator down" if hazard.phase == "down" else str(hazard.variant).capitalize()
	for piece: Dictionary in frame.get("debris", []):
		var gap := float(piece.s) - float(me.s)
		var piece_kind := String(piece.get("kind", "wreck"))
		if gap < -2.0 or gap >= distance or piece_kind not in ["wheel", "load", "wreck"]:
			continue
		# Keep warnings for scattered planks and wheels relevant to the chase view.
		if piece_kind == "wreck" and (gap > 48.0 or absf(float(piece.d) - float(me.d)) > 4.0):
			continue
		closest = piece
		distance = gap
		title = "Loose wheel" if piece_kind == "wheel" else (
			str(piece.get("variant", "Debris")).capitalize() if piece_kind == "load" else "Wreck debris")
	hazard_warning.visible = not closest.is_empty()
	if hazard_warning.visible:
		var hazard_icon: String = {"animal": "Animal", "spectator": "Spectator", "load": "FallingLoad"}.get(closest.get("kind"), "Debris")
		HUDMessages.set_icon(hazard_warning, "Icon_Incident_" + hazard_icon)
		var lateral := float(closest.d) - float(me.d)
		var cue := "? LEFT" if lateral > 1.4 else ("RIGHT ?" if lateral < -1.4 else "? AHEAD")
		var answer := "Ease off. Give it room"
		if closest.get("kind") == "load":
			var room_left := float(closest.d) < 0.0
			answer = "Keep left" if room_left else "Keep right"
		hazard_warning.text = "%s  /  %s  /  %d m  /  %s" % [
			cue, title, maxi(0, roundi(distance)), answer]


func refresh_hints() -> void:
	if spectator:
		return
	if _uses_art():
		driving_hint.text = PAD_HINT if pad else KEY_HINT
		var elapsed := float(frame.get("time", 0.0))
		driving_hint.visible = frame.get("state") == "race" and elapsed < 6.0
		driving_hint.modulate.a = clampf(6.0 - elapsed, 0.0, 1.0)
		new_hud.equipment.pad = pad
		new_hud.pace.pad = pad
		new_hud.pace.queue_redraw()
		if not me.is_empty():
			var left := maxf(0.0, ability_until - float(frame.time)) if me.ability != null else 0.0
			var uses := max_ability_uses[ability_index] if not max_ability_uses.is_empty() else 0
			new_hud.equipment.bind(player, me, format != "Pure" or kind == "Joust", kind == "Joust",
				abilities, ability_index, uses, ability_active_id, left, ability_duration)
		return
	hint.text = PAD_HINT if pad else KEY_HINT
	if me.is_empty():
		return
	var weapon := str(player.get("weapon", ""))
	var armed := format != "Pure" or kind == "Joust"
	var weapon_name := _name("weapons", weapon)
	if kind == "Joust":
		weapon_name = "Lance"
	var weapon_status := "Ready"
	if not armed:
		weapon_status = "Unavailable in this format"
	elif float(me.get("lance", 0.0)) > 0:
		weapon_status = "Couched" if me.get("couched", false) else "Lowered"
	elif float(me.get("swingCooldown", 0.0)) > 0:
		weapon_status = "%.1fs" % float(me.swingCooldown)
	if armed and weapon in ["javelin", "crossbow"]:
		weapon_status += "  •  %d %s" % [int(me.javs), "bolts" if weapon == "crossbow" else "javelins"]
	weapon_slot.text = "%s   %s\n%s" % ["X / B" if pad else "Z / C", weapon_name, weapon_status]
	if abilities.is_empty():
		ability_slot.text = "Ability\nNone equipped"
	else:
		var selected: Dictionary = abilities[ability_index]
		var state := "%d left" % int(selected.uses)
		if me.ability != null:
			state += "  •  %.1fs active" % maxf(0.0, ability_until - float(frame.time))
		ability_slot.text = "%s   %s\n%s%s" % ["Y" if pad else "F", _name("abilities", str(selected.id)),
			state, ("  •  ← Cycle" if pad else "  •  Tab Cycle") if abilities.size() > 1 else ""]
	var item: Variant = player.get("item")
	var supply: Variant = me.get("supply")
	var item_status := "1 use" if me.get("item") != null else ("Spent" if item != null else "None equipped")
	if supply is Dictionary and float(supply.get("left", 0.0)) > 0.0:
		item_status = "%.1f s active" % float(supply.left)
	item_slot.text = "%s   %s\n%s" % ["→" if pad else "H / X",
		_name("items", str(item)) if item != null else "Race supply", item_status]


func event_received(event: Dictionary) -> void:
	var own: bool = not spectator and event.get("r") == player.get("id")
	if spectator:
		match String(event.type):
			"wreck": _message(incident_notice, "WRECK!", 2.0)
			"incident.wheelOff": _message(incident_notice, "WHEEL GONE!", 2.0)
			"hazard.hit": _message(incident_notice, "INCIDENT ON TRACK", 2.0)
	match String(event.type):
		"go":
			_message(banner, "THUNDER!", 1.25)
		"banner":
			_message(banner, str(event.text), float(event.get("ms", 1600)) / 1000.0)
		"alert":
			if event.text in INCIDENT_ALERTS or String(event.text).begins_with("HIT THE "):
				return
			var sub: Variant = event.get("sub")
			_message(alert, str(event.text) + ("  •  " + str(sub) if sub else ""), 3.5)
		"radio":
			# The data still arrives; it is only kept, not drawn, until text-to-speech exists.
			last_radio = "%s  /  %s" % [str(event.get("who", "WBNT")), str(event.text)]
			if SHOW_RADIO_CAPTIONS:
				_message(radio, last_radio, 4.8)
		"incident.end":
			if own and INCIDENT_COPY.has(event.get("kind")):
				var icon := "Icon_Incident_%sActive" % str(event.kind).capitalize()
				HUDMessages.set_icon(incident_notice, icon)
				match event.get("outcome"):
					"recovered": _message(incident_notice, "Turnout steady", 1.8)
					"failed":
						var aftermath := "Turnout unsettled"
						match event.kind:
							"wobble": aftermath = "Bent rim"
							"fumble": aftermath = "Steering lost"
						_message(incident_notice, aftermath, 1.8)
		"incident.wheelOff":
			if own:
				HUDMessages.set_icon(incident_notice, "Icon_Incident_WheelGone")
				_message(incident_notice, "WHEEL GONE   /   Ease off and steer gently", 3.5)
		"incident.crashAhead":
			if own:
				HUDMessages.set_icon(incident_notice, "Icon_Incident_YellowFlag")
				_message(incident_notice, "?  YELLOW FLAG   /   Wreck %d m ahead. Slow down and steer clear" % roundi(float(event.dist)), 3.0)
		"hazard.hit":
			if own:
				var icon: String = {"animal": "Animal", "spectator": "Spectator", "load": "FallingLoad"}.get(event.hazard.kind, "Debris")
				HUDMessages.set_icon(incident_notice, "Icon_Incident_" + icon)
				_message(incident_notice, "Hit %s   /   Ease off and steady the Turnout" % str(event.hazard.variant), 2.0)
		"setpiece.hit":
			if own:
				HUDMessages.set_icon(incident_notice, "Icon_Incident_Rockfall")
				_message(incident_notice, "%s hit the Turnout" % String(event.setpiece.name), 2.0)
		"opportunity":
			if own:
				var key := str(event.get("kind", event.name)).to_lower().replace(" ", "").replace("-", "")
				var icon: String = {"crowdroar": "CrowdRoar", "lastlaprally": "LastLapRally",
					"rivalmistake": "RivalMistake", "perfectrecovery": "PerfectRecovery",
					"divinefavor": "DivineFavor", "divinefavour": "DivineFavor"}.get(key, "")
				HUDMessages.set_icon(opportunity_pop, "Icon_Opportunity_" + icon if not icon.is_empty() else "")
				_message(opportunity_pop, "%s   /   Pace boost" % str(event.name), minf(float(event.time), 4.0))
		"rival.profile":
			var profile := String(event.get("profile", ""))
			if tags.has(event.get("r")) and PROFILES.has(profile) and profiles.get(event.r) != profile:
				profiles[event.r] = profile
				_message(rival_pop, "%s   /   %s" % [str(entrants[event.r].name), PROFILES[profile]], 4.0)
		"abilitySelect":
			if own and not abilities.is_empty():
				ability_index = clampi(int(event.index), 0, abilities.size() - 1)
				refresh_hints()
		"ability":
			if own:
				for ability: Dictionary in abilities:
					if ability.id == event.id:
						ability.uses = maxi(0, int(ability.uses) - 1)
						break
				var durations: Array = EQUIPMENT.abilities.get(event.id, {}).get("duration", [0, 0, 0])
				var elapsed := float(frame.get("time", 0.0)) - maxf(0.0, float(frame.get("step", event.step)) - float(event.step)) / 120.0
				ability_active_id = str(event.id)
				ability_duration = float(durations[clampi(int(event.tier) - 1, 0, 2)])
				ability_until = elapsed + ability_duration
				refresh_hints()
				_message(alert, str(event.name), 2.4)
		"item":
			if own:
				_message(alert, "%s used" % _name("items", str(event.item)), 2.5)
				if event.get("cured") != null:
					var incident: Variant = me.get("incident")
					if incident is Dictionary and incident.get("kind") == event.cured:
						warning.hide()
		"item.refused":
			if own:
				_message(alert, "%s • Nothing to answer yet" % _name("items", str(event.item)), 2.5)
		"boon":
			if own:
				var names := PackedStringArray()
				for boon: Dictionary in event.fired:
					names.append(str(boon.name))
				_message(alert, "  •  ".join(names), 2.5)
		"lap":
			if own:
				practice_last = float(event.time)
				practice_best = minf(practice_best, practice_last)
				_message(alert, "Lap %d  •  %s" % [int(event.lap), _time(practice_last)], 2.75)
		"finish":
			if own:
				_message(banner, "FINISH  /  PLACE %d" % int(event.place), 2.75)
		"wreck":
			if own:
				_message(banner, "WRECKED", 2.5)
		"hurt":
			if own and event.get("src") == "wall":
				_message(alert, "Wall contact", 1.4)
		"blow", "ramHit", "beastStrike", "debrisHit":
			var defender: Variant = event.get("def", event.get("r"))
			if not player.is_empty() and (own or defender == player.id or event.get("att") == player.id):
				impact_id = defender
				var word: String = {"blow": "POW!", "ramHit": "CRASH!", "beastStrike": "WHAM!", "debrisHit": "CLATTER!"}[event.type]
				var burst: String = {"blow": "BlowBurst", "ramHit": "RamBurst",
					"beastStrike": "BeastStrike", "debrisHit": "DebrisBurst"}[event.type]
				HUDMessages.set_icon(impact, "World_" + burst)
				_message(impact, word, 0.8)


func place_world_labels(camera: Camera3D, outfits: Dictionary, player_model: Node3D) -> void:
	if spectator or player.is_empty():
		return
	for id in tags:
		var model: Node3D = outfits[id].turnout if outfits.has(id) else null
		_project(tags[id], camera, model, 3.4, 72.0)
	if impact.visible:
		var model: Node3D = player_model if impact_id == player.id else null
		if outfits.has(impact_id):
			model = outfits[impact_id].turnout
		if not _project(impact, camera, model, 2.4, 72.0):
			impact.show()
			impact.position = size * Vector2(0.61, 0.47)
	if me.is_empty():
		return
	var direction := float(me.aim)
	aim.visible = (direction != 0 and int(me.javs) > 0) or float(me.lance) > 0.1
	if aim.visible:
		if direction == 0:
			direction = float(me.get("lanceSide", 0))
		var side := "‹  AIM" if direction < 0 else ("AIM  ›" if direction > 0 else "◇  LANCE")
		aim.text = side
		aim.position = size * Vector2(0.5 + signf(direction) * 0.105, 0.53) - aim.get_minimum_size() * 0.5


func _process(delta: float) -> void:
	for label: Label in messages.keys():
		messages[label] -= delta
		if float(messages[label]) <= 0:
			label.hide()
			messages.erase(label)


func _message(label: Label, value: String, duration: float) -> void:
	label.text = value
	label.show()
	messages[label] = duration


func _project(label: Label, camera: Camera3D, model: Node3D, height: float, distance: float) -> bool:
	if not is_instance_valid(model) or not model.visible:
		label.hide()
		return false
	var point := model.global_position + Vector3.UP * height
	if camera.is_position_behind(point) or camera.global_position.distance_squared_to(point) > distance * distance:
		label.hide()
		return false
	if _uses_art():
		label.reset_size()
	var at := camera.unproject_position(point) - Vector2(label.size.x * 0.5 if _uses_art() else label.get_minimum_size().x * 0.5, 20.0)
	if _uses_art():
		label.visible = Rect2(Vector2(48, 48), size - Vector2(96, 96)).encloses(Rect2(at, label.size))
	else:
		label.visible = Rect2(Vector2(24, 20), size - Vector2(180, 65)).has_point(at)
	label.position = at
	return label.visible


func _add_meter(panel: VBoxContainer, label: String) -> void:
	var row := HBoxContainer.new()
	panel.add_child(row)
	var title := _add(row, label, 22)
	title.custom_minimum_size.x = 118
	var bar := ProgressBar.new()
	bar.show_percentage = false
	bar.mouse_filter = MOUSE_FILTER_IGNORE
	bar.custom_minimum_size = Vector2(125, 10)
	bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	bar.add_theme_stylebox_override("background", Palette.box(Color("#4d3637"), Palette.BRASS, 0, 0))
	row.add_child(bar)
	bars[label] = bar
	meter_values[label] = _add(row, "", 22)


func _meter(key: String, value: float, readout := "", whipping := false) -> void:
	var bar: ProgressBar = bars[key]
	bar.value = value
	var band := 2 if value > 67 else (1 if value > 33 else 0)
	if bar.get_meta("band", -1) != band:
		var fills := [Color("#e87954"), Color("#e7be58"), Color("#83bf72")]
		bar.add_theme_stylebox_override("fill", Palette.box(fills[band], Color.TRANSPARENT, 0, 0))
		bar.set_meta("band", band)
	meter_values[key].text = str(roundi(value)) if readout.is_empty() else readout
	if key == "Stamina":
		var color := Color("#e87954") if value <= 33.0 else Palette.LIGHT
		bar.modulate = Color("#ffdc8c") if whipping else Color.WHITE
		meter_values[key].add_theme_color_override("font_color", Color("#ffdc8c") if whipping else color)


func _panel(offset: Vector2, minimum: Vector2, anchor := Vector2.ZERO) -> VBoxContainer:
	var panel := PanelContainer.new()
	panel.mouse_filter = MOUSE_FILTER_IGNORE
	panel.add_theme_stylebox_override("panel", Palette.box(Palette.SHADE, Palette.BRASS, 13))
	_attach(panel, anchor, offset, minimum)
	var column := VBoxContainer.new()
	column.mouse_filter = MOUSE_FILTER_IGNORE
	panel.add_child(column)
	return column


func _attach(control: Control, anchor: Vector2, offset: Vector2, minimum: Vector2) -> void:
	add_child(control)
	control.anchor_left = anchor.x
	control.anchor_right = anchor.x
	control.anchor_top = anchor.y
	control.anchor_bottom = anchor.y
	control.offset_left = offset.x
	control.offset_top = offset.y
	control.custom_minimum_size = minimum


func _add(parent: Control, value: String, points: int, color := Palette.LIGHT) -> Label:
	var label := Palette.label(value, points, color)
	parent.add_child(label)
	return label


func _outlined(id: String, points: int, color: Color) -> Label:
	var label := Palette.label("", points, color)
	label.name = id
	label.add_theme_color_override("font_outline_color", Color("#160c12"))
	label.add_theme_constant_override("outline_size", 13 if points > 35 else 8)
	return label


func _name(group: String, id: String) -> String:
	var value: Variant = EQUIPMENT[group].get(id, id.capitalize())
	return str(value.name) if value is Dictionary else str(value)


static func _time(seconds: float) -> String:
	var centiseconds := roundi(maxf(0.0, seconds) * 100.0)
	return "%d:%02d.%02d" % [floori(centiseconds / 6000.0),
		floori((centiseconds % 6000) / 100.0), centiseconds % 100]
