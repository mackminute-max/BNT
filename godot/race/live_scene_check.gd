extends SceneTree
## Smoke check a rendered race scene using the live Node transport.
## Pass the normal Quick Race flags, or supply --career-job=<path> and --venue=<expected kit>.

const RaceScene := preload("res://main.tscn")
const Assets := preload("res://venue/venue_assets.gd")
var race: Node3D
var expected_venue := ""
var deadline := 0
var saw_go := false
var slow_cadence := 0.0
var career := false
var scene_verified := false


func _initialize() -> void:
	_start.call_deferred()


func _start() -> void:
	race = RaceScene.instantiate()
	race.autoplay = true
	deadline = Time.get_ticks_msec() + 35000
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--venue="):
			expected_venue = arg.trim_prefix("--venue=")
		elif arg.begins_with("--career-job="):
			var job: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(arg.trim_prefix("--career-job=")))
			career = true
			race.embedded = true
			race.ledger_ready.connect(_check_career_ledger)
			race.config = job.config
			race.race_id = job.raceId
			race.seed_value = int(job.seed)
			race.ledger_dir = job.ledger
			var key := InputEventKey.new()
			key.physical_keycode = KEY_W
			key.pressed = true
			Input.parse_input_event(key)
	root.add_child(race)
	race.client.failed.connect(_fail)
	race.client.race_event.connect(_check_start_event)


func _process(_delta: float) -> bool:
	if Time.get_ticks_msec() >= deadline:
		_fail("Timed out waiting for a live scene. Saw go event: %s" % saw_go)
	if scene_verified or not is_instance_valid(race) or not race._course_ready or not saw_go:
		return false
	var horse: Node3D = race.art.race_horses[0]
	if horse.ground_speed > 1.0 and horse.ground_speed < 4.0 and slow_cadence == 0.0:
		slow_cadence = horse.cadence
	if horse.ground_speed < 13.0 or slow_cadence <= 0.0 or horse.cadence <= slow_cadence:
		return false
	var data: TrackData = race.course_data
	var builder: TrackBuilder = race.art.track_builder
	var dressing: VenueDressing = race.art.venue_dressing
	if not builder or not dressing or dressing.records.is_empty() or dressing.kit.data.key != expected_venue:
		_fail("Track builder or expected venue dressing missing.")
		return false
	if data.time_of_day != race.client.race_ready.venue.timeOfDay:
		_fail("Scene did not retain protocol time of day.")
		return false
	if data.arena.is_empty():
		if builder.road_mesh == null or (data.id == "st-crossed-bridges" and builder.overpasses.is_empty()):
			_fail("Missing road or expected crossing.")
			return false
	elif race.art.get_node_or_null("BuiltArena/ArenaFloor") == null or data.arena_walls.is_empty():
		_fail("Missing arena floor or boundary.")
		return false
	var outfits: Array = [race.art]
	outfits.append_array(race.rivals.values())
	var turnout_triangles := 0
	var visible_turnout_triangles := 0
	var frustum: Array[Plane] = race.camera.get_frustum()
	for outfit in outfits:
		var protocol: RefCounted = outfit.rigged_driver.protocol if outfit.rigged_driver else null
		if outfit.race_horses.size() != 2 or not protocol or protocol.last_step < 0 or not outfit.turnout.visible:
			_fail("Racer is missing its presented horse pair or live driver.")
			return false
		for mesh: MeshInstance3D in outfit.turnout.find_children("*", "MeshInstance3D", true, false):
			if mesh.mesh and mesh.is_visible_in_tree():
				var triangles := Assets.triangle_count(mesh.mesh)
				turnout_triangles += triangles
				var bounds: AABB = mesh.global_transform * mesh.get_aabb()
				if not frustum.any(func(plane: Plane) -> bool: return plane.is_point_over(bounds.get_support(-plane.normal))):
					visible_turnout_triangles += triangles
	print("LIVE %s | %s %s | %d props | %d bridge rows, %d footbridges, %d overpasses | %d wall runs | %d horses, %d live drivers | %.2f m/s, cadence %.2f -> %.2f Hz | %d/%d frustum/total Turnout triangles | %s" % [
		data.id, dressing.kit.data.key, data.time_of_day, dressing.records.size(), data.bridges.size(),
		builder.footbridge_stations.size(), builder.overpasses.size(), data.arena_walls.size(), outfits.size() * 2,
		outfits.size(), horse.ground_speed, slow_cadence, horse.cadence, visible_turnout_triangles, turnout_triangles, race.client.race_ready.source])
	scene_verified = true
	if career:
		deadline = Time.get_ticks_msec() + 60000
		race._headless_fast = true
		Engine.max_fps = 240
	else:
		race.client.stop()
		quit()
	return false


func _check_start_event(event: Dictionary) -> void:
	if event.get("type") != "go":
		return
	var outfits: Array = [race.art]
	outfits.append_array(race.rivals.values())
	for outfit in outfits:
		if not outfit.rigged_driver or not outfit.rigged_driver.pose.channels.values().any(
				func(action: Dictionary) -> bool: return action.kind == "surge"):
			_fail("Start event did not trigger the surge pose for every driver.")
			return
	saw_go = true


func _check_career_ledger(digest: String) -> void:
	var path: String = race.ledger_dir.path_join(race.race_id + ".json")
	if not scene_verified or not FileAccess.file_exists(path):
		_fail("The live career scene did not write its official result.")
		return
	var result: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(path))
	if result.get("digest") != digest or result.get("status") != "complete":
		_fail("The embedded race signalled a mismatched ledger result.")
		return
	var order: Array = result.get("order", [])
	if order.is_empty() or not race.finish_list.visible or race.finish_places.size() != order.size():
		_fail("The finish HUD did not show the official order.")
		return
	for entry: Dictionary in order:
		var rank := int(entry.place)
		var outfit: Node3D = race.art if entry.id == race.player_id else race.rivals.get(entry.id)
		if not outfit or race.finish_places[rank] != entry or outfit.rigged_driver.protocol.place != rank:
			_fail("The finish HUD or driver showed a different place than the ledger.")
			return
		var protocol: RefCounted = outfit.rigged_driver.protocol
		var signals: Dictionary = protocol.sample(0.0, outfit.rigged_driver.pose)
		var should_slump := bool(entry.wrecked) or (rank == order.size() and order.size() > 1)
		if signals.mode != "done" or signals.finish_loss != should_slump:
			_fail("Driver finish reaction did not account for last place or a wreck.")
			return
	print("LIVE CAREER LEDGER ", digest)
	quit()


func _fail(message: String) -> void:
	printerr(message)
	if is_instance_valid(race):
		race.client.stop()
	quit(1)
