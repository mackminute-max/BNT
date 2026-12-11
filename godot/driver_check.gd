extends SceneTree

const Driver := preload("res://race_driver.gd")
const Actions := preload("res://driver_actions.gd")
const Arena := preload("res://arena_art.gd")
const DT := 1.0 / 120.0
const MIRROR := Vector3(-1, 1, 1)

var failures := 0
var max_step := 0.0
var max_angle := 0.0
var max_mirror := 0.0
var max_mirror_axis := 0.0
var max_plant := 0.0
var min_clearance := INF
var rest_controls := {"speed": 19.0, "weapon": ""}
var recorded_events: Dictionary = {}
var recorded_frames := 0


func _initialize() -> void:
	call_deferred("run")


func run() -> void:
	AudioServer.set_bus_mute(0, true)
	for preset in [[Driver.ORC, Driver.GOLIATH], [Driver.FROSTGATE, Driver.DWARF]]:
		var right := make_driver(preset[0], preset[1], "right")
		var left := make_driver(preset[0], preset[1], "left")
		check_skin(right)
		for action in Actions.ACTIONS:
			check_action(right, left, action)
		right.free()
		left.free()
	for path in ResourceLoader.list_directory("res://driver_fits"):
		if path.ends_with(".tres"):
			var driver := make_driver(load("res://driver_fits/" + path), Vector3.ONE, "right")
			check_skin(driver)
			verify(driver.skin_mesh.mesh != null, "Missing mesh in " + path)
			driver.free()
	if DirAccess.dir_exists_absolute("res://.godot/driver-replay"):
		check_replays()
	check_preview()
	print("Driver checks: %d actions × 2 profiles × 2 hands. Bone translation step %.4f m, maximum rotation %.2f deg, mirror error %.6f m / %.6f on bone axes, foot drift %.6f m, minimum weapon clearance %.4f." % [
		Actions.ACTIONS.size(), max_step, rad_to_deg(max_angle), max_mirror, max_mirror_axis, max_plant, min_clearance])
	print("Driver checks: %d failures" % failures)
	quit(1 if failures else 0)


func make_driver(fit: Resource, shape: Vector3, hand: String) -> Node3D:
	var driver := Driver.new()
	driver.fit = fit
	driver.proportions = shape
	driver.hand = hand
	driver.manual = true
	root.add_child(driver)
	return driver


func check_skin(driver: Node3D) -> void:
	if not verify(driver.skin_mesh.mesh != null, "Could not bake " + driver.fit.label):
		return
	var profile := SkeletonProfileHumanoid.new()
	for index in driver.rig.get_bone_count():
		verify(profile.find_bone(driver.rig.get_bone_name(index)) >= 0, "Bone name is outside SkeletonProfileHumanoid")
	for surface in driver.skin_mesh.mesh.get_surface_count():
		var data: Array = driver.skin_mesh.mesh.surface_get_arrays(surface)
		var weights: PackedFloat32Array = data[Mesh.ARRAY_WEIGHTS]
		var bones: PackedInt32Array = data[Mesh.ARRAY_BONES]
		var max_error := 0.0
		for i in range(0, weights.size(), 4):
			max_error = maxf(max_error, absf(weights[i] + weights[i + 1] + weights[i + 2] + weights[i + 3] - 1.0))
		verify(max_error < .0001 and weights.size() == bones.size(), "Skin weights for " + driver.fit.label)


func snapshot(driver: Node3D) -> Array[Transform3D]:
	var value: Array[Transform3D] = []
	for bone in driver.rig.get_bone_count():
		value.append(driver.rig.get_bone_global_pose(bone))
	return value


func check_action(right: Node3D, left: Node3D, action: Array) -> void:
	for driver in [right, left]:
		driver.pose = Driver.Pose.new()
		driver._last_pose.clear()
		driver._targets.clear()
		driver._bend_planes.clear()
		driver.signals = rest_controls
		for i in 60:
			driver.advance(DT)
		Actions.start(driver, action[1])
	var prior := snapshot(right)
	var mirrors := PackedInt32Array()
	for bone in right.rig.get_bone_count():
		var name_: String = right.rig.get_bone_name(bone)
		var other := name_.replace("Left", "Right") if name_.begins_with("Left") else name_.replace("Right", "Left")
		mirrors.append(left.rig.find_bone(other))
	var fired := {"crack": 0, "thrown": 0, "blow": 0}
	var movement := 0.0
	var angle_move := 0.0
	var mirror_error := 0.0
	var mirrored_axis_error := 0.0
	var plant_error := 0.0
	var clearance := INF
	var jump_bone := ""
	var twist_bone := ""
	var at := 0.0
	var action_key: String = "hit" if action[1] == "wall" else action[1]
	var documented_duration := float(Actions.Pose.ANIM_TIME.get(action_key, 0.0))
	for i in ceili((float(action[2]) + .8) / DT):
		var current: String = action[1] if at < float(action[2]) else "drive"
		for driver in [right, left]:
			driver.signals = Actions.signals_for(driver, current, at, rest_controls)
			driver.advance(DT)
		var bones := snapshot(right)
		var flipped := snapshot(left)
		for bone in bones.size():
			var value := bones[bone]
			if not verify(value.is_finite() and flipped[mirrors[bone]].is_finite(), "%s has a non-finite bone" % action[0]):
				return
			var translation := value.origin.distance_to(prior[bone].origin)
			var turn := value.basis.get_rotation_quaternion().angle_to(prior[bone].basis.get_rotation_quaternion())
			if translation > movement:
				movement = translation
				jump_bone = right.rig.get_bone_name(bone)
			if turn > angle_move:
				angle_move = turn
				twist_bone = right.rig.get_bone_name(bone)
			var reflection := flipped[mirrors[bone]]
			mirror_error = maxf(mirror_error, value.origin.distance_to(reflection.origin * MIRROR))
			var axis_error := Vector3((value.basis.x + reflection.basis.x * MIRROR).length(),
				(value.basis.y - reflection.basis.y * MIRROR).length(), (value.basis.z - reflection.basis.z * MIRROR).length())
			mirrored_axis_error = maxf(mirrored_axis_error, axis_error[axis_error.max_axis_index()])
			var name_: String = right.rig.get_bone_name(bone)
			if name_.ends_with("Foot"):
				plant_error = maxf(plant_error, value.origin.distance_to(right.rest[name_]))
		for key in fired:
			fired[key] += int(right.output[key])
		for driver in [right, left]:
			var weapon: String = driver.output.weapon
			if not weapon.is_empty():
				var gear: Node3D = driver.gear.props[weapon]
				if gear.get_parent() != driver.grip(driver.primary_side) or gear.position.length() > .09:
					verify(false, "%s weapon did not stay at the primary grip" % action[0])
				clearance = minf(clearance, driver.gear.clearance(gear.global_position, gear.global_basis.y, weapon))
		prior = bones
		at += DT
		if documented_duration > 0.0 and absf(documented_duration - at) > DT:
			verify((not right.pose.channels.is_empty()) == (at < documented_duration),
				"%s timer disagreed with ANIM_TIME at %.3f" % [action[0], at])
	var label: String = "%s / %s" % [right.fit.label, action[0]]
	verify(right.pose.channels.is_empty() and left.pose.channels.is_empty(), label + " did not return to driving")
	verify(movement < .125, "%s jumped %.4f m at %s" % [label, movement, jump_bone])
	verify(angle_move < .65, "%s jumped %.2f deg at %s" % [label, rad_to_deg(angle_move), twist_bone])
	verify(mirror_error < .001 and mirrored_axis_error < .002,
		"%s mirrored error %.5f m / %.5f on bone axes" % [label, mirror_error, mirrored_axis_error])
	verify(plant_error < .015, "%s foot drift %.5f" % [label, plant_error])
	verify(clearance >= 1.0, "%s weapon penetrated body proxy (%.4f)" % [label, clearance])
	if action[1] == "throw":
		verify(fired.thrown == 1, label + " flask should release once")
	if action[1] == "hammer":
		verify(fired.blow == 3, label + " hammer should strike three times")
	if action[1] == "whip":
		verify(fired.crack == 3, label + " should crack three times in 1.65 seconds")
	max_step = maxf(max_step, movement)
	max_angle = maxf(max_angle, angle_move)
	max_mirror = maxf(max_mirror, mirror_error)
	max_mirror_axis = maxf(max_mirror_axis, mirrored_axis_error)
	max_plant = maxf(max_plant, plant_error)
	min_clearance = minf(min_clearance, clearance)


func check_replays() -> void:
	var arena := Arena.new()
	arena.use_t_pose_driver = true
	arena.use_driver_team_colors = true
	root.add_child(arena)
	for name_ in ["contacts", "abilities", "combat-lance", "joust", "arena", "oval-finish", "fittings", "pause", "practice"]:
		var file := FileAccess.open("res://.godot/driver-replay/" + name_ + ".jsonl", FileAccess.READ)
		if not file:
			continue
		var id: Variant
		var driver: Node3D = arena.rigged_driver
		var last_tick := 0
		while not file.eof_reached():
			var line := file.get_line()
			if line.is_empty():
				continue
			var packet: Dictionary = JSON.parse_string(line)
			if packet.t == "raceReady":
				id = packet.field[0].id
				arena.configure_driver_protocol(packet, id)
				driver = arena.rigged_driver
				continue
			var tick := int(packet.step)
			arena.apply_driver_frame(packet)
			for event in packet.events:
				recorded_events[event.type] = int(recorded_events.get(event.type, 0)) + 1
			arena.animate(minf(.1, float(tick - last_tick) * DT),
				float(driver.protocol.racer.get("v", 0.0)), float(driver.protocol.racer.get("steer", 0)), true)
			verify(driver.rig.get_bone_global_pose(driver.rig.find_bone("Head")).is_finite(), "Replay pose is non-finite")
			recorded_frames += 1
			last_tick = tick
		verify(driver.protocol.last_step >= 0, "Replay frames were not accepted for " + name_)
	arena.free()
	print("Protocol smoke: %d frames via ArenaArt, event types %s" % [recorded_frames, str(recorded_events.keys())])


func check_preview() -> void:
	var preview: Node3D = preload("res://driver_preview.tscn").instantiate()
	root.add_child(preview)
	verify(preview.drivers.size() == 2 and preview.fits.size() >= 6, "Preview mesh list is incomplete")
	for index in Actions.ACTIONS.size():
		preview.play(index)
		preview._process(DT)
		verify(preview.title.text == Actions.ACTIONS[index][0], "Preview did not select its action")
	preview.set_view(0)
	preview.set_view(1)
	preview.set_view(2)
	preview.skeleton = true
	preview._process(DT)
	verify(preview.skeleton_mesh.get_surface_count() == 1, "Preview could not draw its skeleton overlay")
	preview.free()


func verify(condition: bool, detail: String) -> bool:
	if not condition:
		failures += 1
		printerr(detail)
	return condition
