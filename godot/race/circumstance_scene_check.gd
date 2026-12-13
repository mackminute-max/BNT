extends "res://race/incident_scene_check.gd"
## Run with Godot --headless --script res://race/circumstance_scene_check.gd.

const Circ := preload("res://race/circumstances.gd")
var rain_pass := false
var checked_countdown := false
var seen_gust := false
var gust_directions: Dictionary = {}


func _initialize() -> void:
	todo = ["circumstances"]
	_start.call_deferred()


func _reply(line: String) -> void:
	var reply: Dictionary = JSON.parse_string(line)
	if reply.t == "raceReady":
		var ids := [Circ.RAIN] if rain_pass else Circ.COPY.keys().filter(func(id: String) -> bool: return id != Circ.RAIN)
		# Use the recorded protocol frames and override only the visual scenario in memory.
		race.config.opts.circumstances = ids
		# Highland dawn can show breath and heat, and the rainy pass stays liquid.
		reply.venue.merge({"venue": "N1", "biome": "highland", "timeOfDay": "dawn"}, true)
		line = JSON.stringify(reply)
		var career := {"kind": "career", "packet": {"display": {"arcade": {"$venue": {"circumstances": ids}}}}}
		if Circ.ids_for(career, reply) != ids:
			_fail("The career packet did not resolve the same circumstance IDs.")
			return
	super._reply(line)


func _check_frame(frame: Dictionary) -> void:
	var hud: Control = race.race_ui.hud
	var view: Node3D = race.circumstance_visuals
	if frame.state == "countdown" and not checked_countdown:
		checked_countdown = true
		_expect(hud.circumstance_pops.is_visible_in_tree(), "countdown cards visible", frame)
		_expect(hud.circumstance_pops.get_child_count() == race.config.opts.circumstances.size()
			and view.effects.size() == race.config.opts.circumstances.size(), "configured circumstance count", frame)
		for id in race.config.opts.circumstances:
			var card := hud.circumstance_pops.get_node_or_null(NodePath(id)) as Control
			var effect: Node3D = view.effects.get(id)
			if not card or not effect:
				_fail("Missing card or effect for " + id)
				return
			var copy_ok := false
			if card is Label:
				copy_ok = card.text == "%s\n%s" % [Circ.COPY[id][0], Circ.COPY[id][1]]
			else:
				var copy := card.get_child(0)
				copy_ok = copy.get_child(0).text == Circ.COPY[id][0] and copy.get_child(1).text == Circ.COPY[id][1]
			_expect(copy_ok
				and effect.is_inside_tree() and _has_effect(id, view, hud), "card and effect " + id, frame)
	if frame.state != "race":
		return
	_expect(not hud.circumstance_pops.visible, "cards clear at race start", frame)
	if rain_pass:
		finished = true
		return
	var gust := float(frame.gust)
	if gust != 0.0:
		seen_gust = true
		gust_directions[signf(gust)] = true
		view.advance(0.0, race.course_data.position(view.station), race.course_data.tangent(view.station))
		var direction: Vector3 = view.wind_dust.process_material.direction
		var normal: Vector3 = race.course_data.normal(view.station + 14.0)
		var bed: AudioStreamPlayer = race.race_sound.beds.get("bed_wind")
		_expect(view.wind_dust.emitting and is_equal_approx(direction.dot(normal), signf(gust))
			and bed != null and bed.playing and bed.get_meta("gain") > 0.0 and hud.wind_arrow.visible
			and ("←" if gust > 0.0 else "→") in hud.wind_arrow.text, "signed gust %s" % signf(gust), frame)
	elif seen_gust:
		view.advance(0.0, race.course_data.position(view.station), race.course_data.tangent(view.station))
		_expect(not view.wind_dust.emitting and not hud.wind_arrow.visible
			and is_zero_approx(race.race_sound.beds["bed_wind"].get_meta("gain")), "gust clears", frame)
	if view.scuffs.visible_instance_count > 0:
		_expect(true, "moving wheels leave scuffs", frame)
	if gust_directions.size() == 2 and covered.has("gust clears") and covered.has("moving wheels leave scuffs"):
		finished = true


func _has_effect(id: String, view: Node3D, hud: Control) -> bool:
	var node: Node3D = view.effects[id]
	match id:
		Circ.RAIN: return view.precipitation.get_parent() == node and race.art.wheel_weather
		Circ.DRY: return race.art.wheel_weather and race.art.dust.lifetime > 0.5
		Circ.COLD: return view.breath.size() == (race.rivals.size() + 1) * 3
		Circ.HEAT: return view.heat != null and node.get_child_count() == 1
		Circ.FRESH: return view.scuffs != null and view.scuffs.visible_instance_count == 0
		Circ.WIND: return view.wind_dust != null and not view.flags.is_empty()
		Circ.CROWD: return node.get_child_count() > 0 and race.race_sound.packed_grandstand
		Circ.RIVAL: return node.get_child_count() > 0 and not hud.circumstance_rivals.is_empty()
		Circ.ARCANE: return view.arcane != null and view.arcane_glow != null
	return false


func _next() -> void:
	pipe.close(race.race_id)
	race.race_sound.stop_race()
	race.queue_free()
	race = null
	if not rain_pass:
		rain_pass = true
		checked_countdown = false
		todo = ["circumstances"]
		_start.call_deferred()
		return
	for id in Circ.COPY:
		if not covered.has("card and effect " + id):
			_fail("Missing scene coverage for " + id)
			return
	if gust_directions.size() != 2 or not covered.has("gust clears") or not covered.has("moving wheels leave scuffs"):
		_fail("Replay did not exercise both gust directions, calm, and track scuffs.")
		return
	print("PASS nine circumstance cards and effects, signed gusts, and track scuffs")
	await create_timer(0.10).timeout
	quit()
