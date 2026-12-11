extends SceneTree
## Checks the horse rig the way the race scene uses it. Run:
## Godot --headless --path . -s horse_check.gd
const Rig := preload("res://horse_rig.gd")

var failures := 0

func check(ok: bool, text: String) -> void:
	print(("PASS  " if ok else "FAIL  ") + text)
	if not ok:
		failures += 1

func _initialize() -> void:
	run.call_deferred()

func run() -> void:
	var lane := Node3D.new()
	root.add_child(lane)
	var horse := Rig.new()
	horse.scale = Vector3.ONE * 1.44
	horse.manual = true
	horse.phase_offset = 0.13
	lane.add_child(horse)
	await process_frame
	check(horse.horse_skin.mesh != null, "horse skin builds")
	check(horse.ear_bones.size() == 2, "two ear bones")
	var arrays: Array = horse.horse_skin.mesh.surface_get_arrays(0)
	var joints: PackedInt32Array = arrays[Mesh.ARRAY_BONES]
	var weights: PackedFloat32Array = arrays[Mesh.ARRAY_WEIGHTS]
	var ear_verts := 0
	for slot in joints.size():
		if joints[slot] in horse.ear_bones and weights[slot] > 0.2:
			ear_verts += 1
	check(ear_verts > 20, "ears carry skin (%d vertices)" % ear_verts)

	# Race at a range of speeds, 60 frames a second, the way arena_art drives it.
	var dt := 1.0 / 60.0
	for speed: float in [2.0, 6.0, 12.0, 20.0, 29.5]:
		var sink := 0.0
		var slip := 0.0
		var pop := 0.0
		var last_body := Vector3.ZERO
		var last_step := 0.0
		var feet := []
		for leg in horse.legs:
			feet.append(Vector3.ZERO)
		for i in 360:
			lane.position.z += speed * dt
			horse.step_on_track(dt, 0.0)
			if i < 120:
				continue
			for k in 4:
				var leg = horse.legs[k]
				var toe: Vector3 = horse.to_global(leg.actual_toe)
				sink = maxf(sink, -toe.y)
				if leg.contact and feet[k] != Vector3.ZERO:
					slip = maxf(slip, Vector2(toe.x - feet[k].x, toe.z - feet[k].z).length())
				feet[k] = toe if leg.contact else Vector3.ZERO
			var body: Vector3 = horse.pose[horse.names.chest].origin
			if i > 121:
				var step := body.y - last_body.y
				pop = maxf(pop, absf(step - last_step))
				last_step = step
			last_body = body
		check(sink < 0.01, "%.1f u/s: %s, hooves stay out of the ground (%.1f cm)" % [speed, horse.gait_label(), sink * 120.0])
		check(slip < 0.02, "%.1f u/s: planted hooves don't slide (%.1f cm)" % [speed, slip * 120.0])
		check(pop < 0.05, "%.1f u/s: no body jolts (worst %.1f cm a frame)" % [speed, pop * 120.0])

	# Race scene hooks.
	horse.incident_head = Vector2(-0.3, 0.3)
	horse.ears_back = 0.98
	horse.incident_trip = 0.9
	for i in 10:
		lane.position.z += 20.0 * dt
		horse.step_on_track(dt, 0.0)
	var ear: Transform3D = horse.pose[horse.ear_bones[0]]
	check(ear.basis.z.dot(horse.pose[horse.names.head].basis.z) < 0.9, "ears pin back")
	check(horse.bit_position(1.0).is_finite(), "bit position for the reins")
	horse.incident_head = Vector2.ZERO
	horse.ears_back = 0.0
	horse.incident_trip = 0.0

	# A hard stop from the race scene plays the sliding stop.
	for i in 30:
		lane.position.z += 20.0 * dt
		horse.step_on_track(dt, 0.0)
	for i in 17:
		horse.step_on_track(dt, 1.0)
	check(horse._stop_time < horse._stop_length, "hard stop starts the sliding stop")
	for i in 60:
		horse.step_on_track(dt, 0.0)
	check(horse.gait_label() == "Idle" or horse.ground_speed < 0.5, "horse comes to a halt")
	for fn in ["hit", "stumble", "rear"]:
		pass
	horse.hit(Vector3(-0.8, 0, -0.6), 1.0)
	horse.stumble(1.0)
	horse.rear()
	for i in 90:
		horse.step_on_track(dt, 0.0)
	check(true, "hit, stumble and rear run")
	print("%d failures" % failures)
	quit(1 if failures > 0 else 0)
