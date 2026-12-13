extends SceneTree
## Headless by default. Run with -- --watch=incidents [--follow=R4] for a paced chase replay.

const RaceScene := preload("res://main.tscn")
const Pipe := preload("res://race/race_transport.gd")
const FIXTURES := ["incidents", "incident-wheel", "supplies", "cave-collapse"]
const KINDS := ["bolt", "fumble", "stumble", "tangle", "wobble"]
const WINDOW := 96

var race: Node3D
var pipe := Pipe.new()
var fixture := ""
var todo: Array = []
var input: FileAccess
var pending := 0
var last_reply := 0
var watching := false
var budget := 0.0
var ready := false
var finished := false
var failure := ""
var observed: Dictionary = {}
var covered: Dictionary = {}
var follow := ""
var collapse_view := false
var rubble_ids: Array = []
var initial_shake := 0.0


func _initialize() -> void:
	todo.assign(FIXTURES)
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--watch="):
			watching = true
			todo = [arg.trim_prefix("--watch=")]
		elif arg.begins_with("--follow="):
			follow = arg.trim_prefix("--follow=")
		elif arg == "--collapse-view":
			collapse_view = true
	_start.call_deferred()


func _start() -> void:
	fixture = todo.pop_front()
	if fixture not in FIXTURES and fixture not in ["contacts", "combat-lance", "circumstances"]:
		_fail("Unknown replay %s." % fixture)
		return
	input = FileAccess.open("res://replays/%s.jsonl" % fixture, FileAccess.READ)
	if not input:
		_fail("Replay file could not be opened.")
		return
	var hello := input.get_line()
	var setup := input.get_line()
	var config: Dictionary = JSON.parse_string(setup)
	race = RaceScene.instantiate()
	race.replay_mode = true
	race.replay_focus = follow
	race.replay_collapse_view = watching and collapse_view
	race.race_id = config.raceId
	race.config = config.config
	root.add_child(race)
	if not watching:
		Engine.max_fps = 0
	race.client.race_id = config.raceId
	race.client.state = "configuring"
	race.client.failed.connect(_fail)
	ready = false
	finished = false
	observed.clear()
	rubble_ids.clear()
	pending = 2
	last_reply = Time.get_ticks_msec()
	if not pipe.open():
		_fail(pipe.failure)
		return
	pipe.write_bytes(("%s\n%s\n" % [hello, setup]).to_utf8_buffer())


func _process(delta: float) -> bool:
	if not failure.is_empty() or not is_instance_valid(race):
		return false
	if finished:
		if watching:
			return false
		_next()
		return false
	if ready:
		var limit := WINDOW
		if watching:
			budget = minf(budget + delta * 120.0, 12.0)
			limit = mini(WINDOW, floori(budget))
		var batch := ""
		while pending < limit and not input.eof_reached():
			var line := input.get_line()
			if line.is_empty():
				continue
			# A viewing/check session has no result submission.
			var message: Dictionary = JSON.parse_string(line)
			if message.t not in ["start", "input", "pause", "withdraw", "endPractice"]:
				continue
			batch += line + "\n"
			pending += 1
			if watching:
				budget -= 1.0
		if not batch.is_empty():
			pipe.write_bytes(batch.to_utf8_buffer())
	pipe.drain(_reply)
	if finished or not failure.is_empty():
		return false
	if not pipe.failure.is_empty() or not pipe.running() or Time.get_ticks_msec() - last_reply > 15000:
		_fail("Replay transport stopped: " + pipe.failure)
	return false


func _reply(line: String) -> void:
	var reply: Dictionary = JSON.parse_string(line)
	last_reply = Time.get_ticks_msec()
	match String(reply.t):
		"welcome":
			pending -= 1
		"raceReady":
			pending -= 1
			race.client._receive(line)
			ready = true
		"frame":
			pending -= 1
			race.client._receive(line)
			if not watching and failure.is_empty():
				_check_frame(reply)
		"result":
			finished = true
			if watching:
				race.client.result = reply
				race._finished(reply.status, reply.digest)
				race.mark_saved()
				pipe.close(race.race_id)
		"error":
			_fail(str(reply.get("message", reply.get("code", "Protocol error"))))


func _check_frame(frame: Dictionary) -> void:
	var hud: Control = race.race_ui.hud
	if fixture == "supplies":
		_check_supplies(frame, hud)
		return
	if fixture == "cave-collapse":
		_check_collapse(frame)
	for event: Dictionary in frame.events:
		var kind := String(event.get("kind", ""))
		var racer_id: Variant = event.get("r")
		var outfit: Node3D = race.art if racer_id == race.player_id else race.rivals.get(racer_id)
		match String(event.type):
			"incident.warn", "incident.start", "incident.end":
				if not outfit or kind not in KINDS:
					_fail("Unexpected Turnout incident in fixture: " + str(event))
					return
				var racer: Dictionary = frame.racers.filter(func(row: Dictionary) -> bool: return row.id == racer_id)[0]
				outfit.turnout.show()
				outfit.animate(1.0 / 60.0, float(racer.v), float(racer.steer), true)
				if event.type == "incident.end":
					_expect(outfit.incident.is_empty() and outfit.rigged_driver.rein_incident == 0,
						"end/" + kind, frame)
				else:
					var phase := "warn" if event.type == "incident.warn" else "active"
					_expect(outfit.incident.get("phase") == phase and _rig_is_animated(outfit, kind, int(event.side), phase),
						phase + "/" + kind, frame)
					if phase == "warn" and kind == "bolt" and not observed.has("bolt ear weights") and not outfit.race_horses.is_empty():
						_expect(_ears_are_skinned(outfit.race_horses[0]), "bolt ear weights", frame)
					if racer_id == race.player_id:
						_expect(hud.warning.is_visible_in_tree(), "HUD/" + kind, frame)
			"incident.wheelOff":
				var piece: Node3D = race.incident_visuals.debris.get(event.piece)
				outfit.animate(1.0 / 60.0, 12.0, 0.0, true)
				var wheel: Node3D = outfit.imported_chariot.wheels[1 if int(event.side) > 0 else 0]
				_expect(_has_mesh(piece) and piece.name == "wheel_%s" % int(event.piece) and not wheel.visible
					and outfit.car.position.y < -0.20, "wheelOff", frame)
			"incident.crashAhead":
				if racer_id == race.player_id:
					_expect(hud.incident_notice.is_visible_in_tree() and "YELLOW FLAG" in hud.incident_notice.text, "yellow flag", frame)
			"hazard.warn", "hazard.live", "hazard.down":
				var hazard: Dictionary = frame.hazards.filter(
					func(row: Dictionary) -> bool: return row.id == event.hazard.id)[0]
				var node: Node3D = race.incident_visuals.hazards.get(hazard.id)
				_expect(_has_mesh(node) and node.position.is_equal_approx(Vector3(hazard.x, hazard.y, hazard.z)),
					"%s/%s" % [hazard.phase, hazard.kind], frame)
			"hazard.fall":
				var visible_pieces: bool = not event.debris.is_empty()
				for id in event.debris:
					visible_pieces = visible_pieces and _has_mesh(race.incident_visuals.debris.get(id))
				_expect(visible_pieces and not race.incident_visuals.hazards.has(event.hazard.id), "fall/load", frame)
			"hazard.clear":
				_expect(not race.incident_visuals.hazards.has(event.hazard.id),
					"clear/" + String(event.hazard.kind), frame)


func _check_collapse(frame: Dictionary) -> void:
	var view: Node3D = race.incident_visuals.setpiece
	var hud: Control = race.race_ui.hud
	if frame.setpieces.is_empty():
		_expect(not view.dust.visible and not hud.setpiece_warning.visible, "collapse waits for engine", frame)
		return
	var piece: Dictionary = frame.setpieces[0]
	var center := Vector3(piece.x, 0.0, piece.z)
	var shake: float = view.camera_shake(center)
	for event: Dictionary in frame.events:
		match event.type:
			"setpiece.warn":
				initial_shake = shake
				var answer := "KEEP LEFT" if int(piece.side) < 0 else "KEEP RIGHT"
				_expect(view.piece.id == piece.id and _has_mesh(view.roof) and _has_mesh(view.cracks)
					and view.dust.is_visible_in_tree() and view.dust.multimesh.visible_instance_count > 0
					and hud.setpiece_warning.is_visible_in_tree() and answer in hud.setpiece_warning.text
					and race.race_sound.setpiece_voice.stream == race.race_sound.rumble and initial_shake > 0.0,
					"collapse warning", frame)
			"setpiece.fall":
				rubble_ids.assign(event.rubble)
				_expect(not rubble_ids.is_empty() and _has_mesh(view.broken_roof) and not view.roof.visible
					and not view.cracks.visible and view.dust.visible and shake > 0.5
					and race.race_sound.setpiece_voice.stream == race.race_sound.collapse,
					"collapse fall", frame)
				var airborne := true
				for id in rubble_ids:
					var node: Node3D = race.incident_visuals.debris.get(id)
					airborne = airborne and _has_mesh(node) and node.get_child(0).position.y > 2.0
				_expect(airborne, "collapse falling rocks", frame)
	if piece.phase == "warn" and float(piece.left) < 0.25:
		_expect(shake > initial_shake * 4.0 and view.cracks.get_child(-1).visible,
			"collapse growing cracks and shake", frame)
	if rubble_ids.is_empty():
		return
	var matched := 0
	for rock: Dictionary in frame.debris:
		if rock.id not in rubble_ids:
			continue
		var node: Node3D = race.incident_visuals.debris.get(rock.id)
		var along: float = float(rock.s) + race.course_data.start_s
		var expected: Vector3 = race.course_data.position(along) + race.course_data.normal(along) * float(rock.d)
		expected.y = race.course_data.road_height(along, float(rock.d))
		var landed: bool = view.fall_age >= view.FALL_TIME
		_expect(_has_mesh(node) and node.global_position.is_equal_approx(expected)
			and node.get_child(0).scale.is_equal_approx(Vector3.ONE * float(rock.r))
			and (not landed or node.get_child(0).global_position.is_equal_approx(expected)),
			"rubble %d %s" % [int(rock.id), "landed" if landed else "target"], frame)
		matched += 1
	_expect(matched == rubble_ids.size(), "all rubble persists", frame)
	if view.fall_age > 2.0 and view.fall_age < 3.0:
		_expect(view.dust.visible and not view.roof.visible, "collapse lingering dust", frame)
	if view.fall_age > view.DUST_TIME:
		_expect(not view.dust.visible and _has_mesh(view.broken_roof), "collapse settled dust", frame)
	if view.fall_age > 1.05 and not observed.has("collapse hit dust"):
		# The recorded Turnouts miss the falling rocks. Exercise the same event listener at a recorded pose.
		var racer: Dictionary = frame.racers[0]
		var expected := Vector3(racer.x, racer.y, racer.z) + Vector3.UP * 0.64
		race.camera.position = expected + Vector3.BACK * 4.0
		race._receive_event({"type": "setpiece.hit", "r": racer.id, "setpiece": piece})
		var bursts: Array = race.incident_visuals.bursts
		_expect(not bursts.is_empty() and bursts.back().position.is_equal_approx(expected)
			and _has_mesh(bursts.back()) and bursts.back().get_node("ImpactDust").is_visible_in_tree(),
			"collapse hit dust", frame)


func _rig_is_animated(outfit: Node3D, kind: String, side: int, phase: String) -> bool:
	if outfit.race_horses.is_empty():
		return true # Ram and Grun'Jho rigs have no incident animation yet; only horse rigs are checked.
	var horse: Node3D = outfit.race_horses[1 if side > 0 else 0]
	match kind:
		"bolt":
			return _has_mesh(horse) and horse.incident_head.length() > 0.02 and horse.ears_back > 0.6 and (
				horse.position.z > 0.25 if phase == "active" else is_zero_approx(horse.position.z))
		"stumble":
			return _has_mesh(horse) and is_equal_approx(horse.incident_trip, 0.27) if phase == "warn" else (
				_has_mesh(horse) and horse.incident_trip > 0.60 and horse.position.z < -0.35)
		"tangle":
			return _has_mesh(horse) and absf(horse.incident_head.y) > 0.15 and (
				absf(horse.position.x) > 0.4 if phase == "active" else is_zero_approx(horse.position.x))
		"wobble":
			var wheel: Node3D = outfit.imported_chariot.wheels[1 if side > 0 else 0]
			return _has_mesh(wheel) and absf(wheel.basis.x.z) > 0.01 and outfit.car.position.x > 0.004
		"fumble":
			return _has_mesh(outfit.rigged_driver) and outfit.reins[0].visible and (
				outfit.rigged_driver.rein_incident == (2 if phase == "active" else 1))
	return false


func _ears_are_skinned(horse: Node3D) -> bool:
	var arrays: Array = horse.horse_skin.mesh.surface_get_arrays(0)
	var joints: PackedInt32Array = arrays[Mesh.ARRAY_BONES]
	var weights: PackedFloat32Array = arrays[Mesh.ARRAY_WEIGHTS]
	var weighted_ears: Dictionary = {}
	for slot in joints.size():
		if joints[slot] in horse.ear_bones and weights[slot] > 0.20:
			weighted_ears[joints[slot]] = true
	return weighted_ears.size() == 2


func _has_mesh(node: Node3D) -> bool:
	if not is_instance_valid(node) or not node.is_visible_in_tree():
		return false
	for child: MeshInstance3D in node.find_children("*", "MeshInstance3D", true, false):
		if child.mesh and child.is_visible_in_tree():
			return true
	return false


func _expect(valid: bool, label: String, frame: Dictionary) -> void:
	if not valid:
		_fail("%s at %.3fs did not match the scene." % [label, frame.time])
	elif not observed.has(label):
		observed[label] = true
		covered[label] = true
		print("VISUAL %s %7.3fs  %s" % [fixture, frame.time, label])


func _check_supplies(frame: Dictionary, hud: Control) -> void:
	for event: Dictionary in frame.events:
		if event.type == "item":
			var outfit: Node3D = race.art if event.r == race.player_id else race.rivals[event.r]
			var actions: Dictionary = outfit.rigged_driver.pose.channels
			_expect(actions.get("item", {}).get("kind") == event.use, "supply pose/" + str(event.use), frame)
		if event.type == "item.end" and event.kind == "grease":
			var outfit: Node3D = race.rivals[event.r]
			_expect(is_instance_valid(outfit.supply_light) and not outfit.supply_light.visible, "supply glow ends", frame)
	if hud.me.get("supply") is Dictionary and float(hud.me.supply.left) > 0.0:
		var left := float(hud.me.supply.left)
		# The art HUD draws the countdown on the equipment slot (status "%.1fs"); only the legacy text slot carries it as text.
		_expect(hud._uses_art() or "%.1f s active" % left in hud.item_slot.text, "supply countdown", frame)
		_expect(is_instance_valid(race.art.supply_light) and race.art.supply_light.visible, "supply glow", frame)


func _next() -> void:
	if fixture == "supplies":
		_check_supply_events()
		if not failure.is_empty():
			return
	pipe.close(race.race_id)
	race.free()
	race = null
	if not todo.is_empty():
		_start.call_deferred()
		return
	var required := ["wheelOff", "warn/animal", "live/animal", "warn/spectator", "live/spectator",
		"down/spectator", "warn/load", "fall/load", "clear/animal", "clear/spectator", "collapse waits for engine",
		"collapse warning", "collapse fall", "collapse falling rocks", "collapse growing cracks and shake",
		"all rubble persists", "collapse hit dust", "collapse lingering dust", "collapse settled dust",
		"supply countdown", "supply glow", "supply glow ends", "supply pose/drink", "supply pose/hammer", "supply pose/throw",
		"supply refusal", "supply cure"]
	for kind in KINDS:
		for phase in ["warn", "active", "end"]:
			required.append(phase + "/" + kind)
	for label in required:
		if not covered.has(label):
			_fail("Required replay coverage is missing: " + label)
			return
	if rubble_ids.is_empty():
		_fail("The collapse fixture furnished no rubble IDs.")
		return
	for id in rubble_ids:
		if not covered.has("rubble %d landed" % int(id)):
			_fail("Rubble %d never reached the road." % int(id))
			return
	print("PASS incident visuals across %d fixtures (%d required checks and %d landed rubble meshes)" %
		[FIXTURES.size(), required.size(), rubble_ids.size()])
	quit()


func _check_supply_events() -> void:
	# The recording exercises successful uses. Inject refusal and cure events into the scene as well.
	var hud: Control = race.race_ui.hud
	race._receive_event({"type": "item.refused", "r": race.player_id, "item": "horn"})
	_expect("Nothing to answer yet" in hud.alert.text, "supply refusal", hud.frame)
	var incident := {"kind": "wobble", "phase": "active", "side": 1}
	hud.me = hud.me.merged({"incident": incident}, true)
	hud._bind_incidents()
	race.art.set_incident(hud.me, float(hud.frame.time))
	race._receive_event({"type": "item", "r": race.player_id, "item": "grease", "cured": "wobble"})
	_expect(race.art.incident.is_empty() and not hud.warning.visible, "supply cure", hud.frame)


func _fail(problem: String) -> void:
	if not failure.is_empty():
		return
	failure = problem
	printerr("FAIL ", fixture, ": ", failure)
	if is_instance_valid(race):
		pipe.close(race.race_id)
	quit(1)
