extends SceneTree

const Rig := preload("res://horse_rig.gd")
const Render := preload("res://horse_review.gd")
const Arena := preload("res://arena_art.gd")
const Preview := preload("res://horse_preview.tscn")
const DT := 1.0 / 120.0
const NOMINAL := [15.0, 35.0, 59.0, 90.0]
const LABELS := ["walk", "trot", "canter", "gallop"]
const SLIDE_TOLERANCE := 0.006
const PENETRATION_TOLERANCE := 0.018
const JUMP_TOLERANCE := 0.12
const STRETCH_LIMIT := 2.5
# Positive-motion floor, paced median, and full-throttle peak from the Frostgate audit.
const RACE_SPEEDS := [0.0, 0.528, 18.824, 42.438]

var horse: Rig
var renderer := Render.new()
var failures := 0
var worst_skin := Vector2.ONE
var worst_skin_points := PackedVector3Array()
var worst_skin_label := ""
var worst_skin_pose: Array[Transform3D] = []
var peak_skin_points := PackedVector3Array()
var peak_skin_label := ""

func _initialize() -> void:
	run.call_deferred()

func run() -> void:
	var started := Time.get_ticks_usec()
	horse = Rig.new()
	horse.manual = true
	root.add_child(horse)
	print("bind + setup (cold): %.2f ms, %d bones" % [
		(Time.get_ticks_usec() - started) / 1000.0, horse.pose.size()])
	if horse.horse_skin.mesh == null:
		quit(1)
		return
	var arrays := horse.horse_skin.mesh.surface_get_arrays(0)
	var weights: PackedFloat32Array = arrays[Mesh.ARRAY_WEIGHTS]
	var bad_weights := 0
	for i in range(0, weights.size(), 4):
		var total := weights[i] + weights[i+1] + weights[i+2] + weights[i+3]
		bad_weights += int(absf(total - 1.0) > 0.0002)
	check(bad_weights == 0, "weight sums, %d vertices, %d failures" % [weights.size()/4, bad_weights])
	var capture := "--render" in OS.get_cmdline_user_args()
	if capture:
		DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://review"))
	renderer.load_mesh(horse)
	for i in 4:
		steady(i, capture)
	sweep(false)
	sweep(true)
	stress(capture)
	profile_smoke(capture)
	arena_smoke(capture)
	stress_result(capture)
	benchmark()
	quit(1 if failures else 0)

func check(ok: bool, label: String) -> void:
	print("%s  %s" % ["PASS" if ok else "FAIL", label])
	failures += int(not ok)

func settle(value: float) -> void:
	horse.follow_pace(value)
	for frame in 660:
		horse.step(DT)

func steady(gait: int, capture: bool) -> void:
	settle(NOMINAL[gait])
	while horse.phase > 0.04:
		horse.step(DT)
	var contacts: Array[String] = []
	var flight := 0
	var phases := 0
	var frames := 0
	var furthest := Vector3.ZERO
	var sign_errors := 0
	var previous := [false, false, false, false]
	for i in 4:
		previous[i] = horse.legs[i].contact
	var mesh_penetration := 0.0
	var frame: Image
	var sheet: Image
	var cycle := 0.0
	var start_phase := horse.phase
	var best_silhouette := Vector2.ZERO
	var tucked_forearms := 0
	while cycle < 1.001:
		if phases < 8 and cycle >= phases / 8.0:
			var points := sample_skin(LABELS[gait], horse)
			for point in points:
				mesh_penetration = maxf(mesh_penetration, -point.y)
			if capture:
				frame = renderer.render(horse, Vector3.RIGHT, 340, 230, points)
				if sheet == null:
					sheet = Image.create(4 * frame.get_width(), 2 * frame.get_height(), false, Image.FORMAT_RGB8)
				sheet.blit_rect(frame, Rect2i(Vector2i.ZERO, frame.get_size()),
					Vector2i((phases % 4) * frame.get_width(), (phases / 4) * frame.get_height()))
			phases += 1
		var before := snapshot()
		horse.step(DT)
		furthest = furthest.max(check_pose(before))
		sign_errors += bend_errors()
		if gait == 3:
			best_silhouette = best_silhouette.max(gallop_silhouette())
			tucked_forearms += tucked_forearm_count(horse)
		var landed: Array[String] = []
		var planted := 0
		for i in 4:
			var down := horse.legs[i].contact
			if not previous[i] and down:
				landed.append(Rig.LEG_NAMES[i])
			previous[i] = down
			planted += int(down)
		if not landed.is_empty():
			contacts.append("+".join(landed))
		flight += int(planted == 0)
		frames += 1
		cycle += fposmod(horse.phase - start_phase, 1.0)
		start_phase = horse.phase
	if capture:
		sheet.save_png("res://review/%s-side.png" % LABELS[gait])
		if gait in [1, 3]:
			renderer.render(horse, Vector3(0.83, 0.22, 0.63), 720, 460).save_png(
				"res://review/%s-three-quarter.png" % LABELS[gait])
	var order := [ ["LH", "LF", "RH", "RF"], ["LH+RF", "LF+RH"],
		["RH", "LH+RF", "LF"], ["RH", "LH", "RF", "LF"] ]
	check(circular_match(contacts, order[gait]) and ((flight > 0) == (gait > 0)),
		"%s footfalls %s, flight %.0f%%" % [LABELS[gait], ", ".join(contacts), 100.0 * flight / frames])
	check(sign_errors == 0, "%s hinge signs (%d failures)" % [LABELS[gait], sign_errors])
	if gait == 3:
		check(best_silhouette.x > 0.39 and best_silhouette.y > 0.21 and tucked_forearms == 0,
			"gallop silhouette: airborne extension %.3f, airborne gather %.3f, %d tucked forearms" %
			[best_silhouette.x, best_silhouette.y, tucked_forearms])
	evaluate_motion(LABELS[gait], furthest, false)
	check(mesh_penetration <= PENETRATION_TOLERANCE, "%s actual mesh penetration %.4f (8 phases)" % [
		LABELS[gait], mesh_penetration])

func gallop_silhouette() -> Vector2:
	var extension := INF
	var gathering := INF
	var chest := horse.pose[horse.names.chest].origin.z
	var rump := horse.pose[horse.names.pelvis].origin.z
	for leg in horse.legs:
		if leg.supporting:
			return Vector2.ZERO
		if leg.fore:
			extension = minf(extension, leg.actual_toe.z - chest)
			gathering = minf(gathering, leg.toe.z - leg.actual_toe.z)
		else:
			extension = minf(extension, rump - leg.actual_toe.z)
			gathering = minf(gathering, leg.actual_toe.z - leg.toe.z)
	return Vector2(extension, gathering)

func tucked_forearm_count(subject: Rig) -> int:
	var count := 0
	for leg in subject.legs:
		if leg.fore:
			var elbow := subject.pose[leg.bones[2]].origin
			var knee := subject.pose[leg.bones[3]].origin
			count += int(knee.y > elbow.y - 0.015 and knee.z < elbow.z)
	return count

func circular_match(actual: Array[String], expected: Array) -> bool:
	if actual.size() != expected.size():
		return false
	for start in expected.size():
		var matches := true
		for i in actual.size():
			matches = matches and actual[i] == expected[(start + i) % expected.size()]
		if matches:
			return true
	return false

func snapshot() -> Dictionary:
	var feet: Array[Vector3] = []
	var contacts: Array[bool] = []
	for leg in horse.legs:
		feet.append(leg.actual_toe)
		contacts.append(leg.contact)
	return {"feet": feet, "contacts": contacts, "bones": horse.pose.duplicate(), "distance": horse.ground_distance}

func check_pose(before: Dictionary) -> Vector3:
	var furthest := Vector3.ZERO
	for i in 4:
		var leg := horse.legs[i]
		furthest.y = maxf(furthest.y, -minf(leg.actual_toe.y, leg.sole_probe.y))
		if leg.contact and before.contacts[i]:
			var shift: Vector3 = leg.actual_toe - before.feet[i]
			shift.z += horse.ground_distance - before.distance
			furthest.x = maxf(furthest.x, Vector2(shift.x, shift.z).length())
	for i in horse.pose.size():
		furthest.z = maxf(furthest.z, horse.pose[i].origin.distance_to(before.bones[i].origin))
	return furthest

func bend_errors() -> int:
	var bad := 0
	for leg in horse.legs:
		var start := 1 if leg.fore else 0
		var a := horse.pose[leg.bones[start]].origin
		var b := horse.pose[leg.bones[start+1]].origin
		var c := horse.pose[leg.bones[start+2]].origin
		var d := horse.pose[leg.bones[start+3]].origin
		var sign_value := -1.0 if leg.fore else 1.0
		bad += int((b-a).cross(c-b).x * sign_value < -0.00001)
		bad += int((c-b).cross(d-c).x * sign_value > 0.00001)
	return bad

func evaluate_motion(label: String, furthest: Vector3, reaction: bool) -> void:
	var metrics := "%s max stance step %.4f, penetration %.4f, bone step %.4f at 120 Hz" % [
		label, furthest.x, furthest.y, furthest.z]
	check(furthest.z <= JUMP_TOLERANCE and furthest.y <= PENETRATION_TOLERANCE \
		and (reaction or furthest.x <= SLIDE_TOLERANCE), metrics)

func sweep(reactions: bool) -> void:
	settle(0)
	var max_values := Vector3.ZERO
	var sign_errors := 0
	for frame in 1440:
		var level := 100.0 * (1.0 - absf(1.0 - frame / 720.0))
		horse.follow_pace(level)
		if reactions:
			if frame in [15, 652, 1070]:
				horse.rear()
			if frame in [140, 480, 970]:
				horse.hit(Vector3(-0.8, 0, -0.6), 1.0)
			if frame in [102, 310, 648, 1180]:
				horse.stumble(1.0)
		var before := snapshot()
		horse.step(DT)
		var result := check_pose(before)
		max_values = max_values.max(result)
		sign_errors += bend_errors()
	evaluate_motion("speed sweep + reactions" if reactions else "speed sweep", max_values, reactions)
	check(sign_errors == 0, "sweep hinge signs (%d failures)" % sign_errors)

func stress(capture: bool) -> void:
	# Keep the original gallop/reaction sequence and add each reaction in
	# isolation, including recovery. Sheet frames are 0.16 seconds apart.
	settle(94)
	var legacy := Vector2.ONE
	for frame in 72:
		if frame == 22:
			horse.rear()
		if frame == 43:
			horse.stumble(1.0)
		horse.step(1.0 / 60.0)
		if frame % 3 == 0:
			var points := sample_skin("combined gallop, rear and stumble frame %d" % frame, horse)
			legacy = legacy.max(renderer.stretch(points, STRETCH_LIMIT))
	print("Original stress sequence: max %d triangles, worst %.2fx" % [int(legacy.y), legacy.x])
	for reaction in ["rear-up", "stumble", "hit"]:
		settle(0.0 if reaction == "rear-up" else 94.0)
		match reaction:
			"rear-up": horse.rear()
			"stumble": horse.stumble(1.0)
			"hit": horse.hit(Vector3(-0.8, 0.0, -0.6), 1.0)
		var sheet: Image
		for frame in 113:
			if frame % 4 == 0:
				var points := sample_skin("%s frame %d" % [reaction, frame], horse)
				if capture and reaction != "hit" and frame % 16 == 0:
					var image := renderer.render(horse, Vector3.RIGHT, 340, 230, points)
					if sheet == null:
						sheet = Image.create(1360, 460, false, Image.FORMAT_RGB8)
					var panel := frame / 16
					sheet.blit_rect(image, Rect2i(0, 0, 340, 230), Vector2i(panel % 4 * 340, panel / 4 * 230))
			horse.step(0.01)
		if sheet:
			sheet.save_png("res://review/%s-side.png" % reaction)

func sample_skin(label: String, subject: Rig) -> PackedVector3Array:
	var points := renderer.deform(subject)
	var result := renderer.stretch(points, STRETCH_LIMIT)
	if worst_skin_points.is_empty() or result.y > worst_skin.y or (result.y == worst_skin.y and result.x > worst_skin.x):
		worst_skin_points = points
		worst_skin_label = label
		worst_skin_pose = renderer.matrices(subject)
	if result.x > worst_skin.x:
		peak_skin_points = points
		peak_skin_label = label
	worst_skin = worst_skin.max(result)
	return points

func stress_result(capture: bool) -> void:
	check(worst_skin.y == 0, "stress triangles above %.1fx edge stretch: max %d, worst %.2fx (%s shown)" % [
		STRETCH_LIMIT, int(worst_skin.y), worst_skin.x, worst_skin_label])
	if worst_skin.y > 0:
		var regions := {}
		var flagged_ids := PackedInt32Array()
		for i in range(0, renderer.indices.size(), 3):
			var ratio := renderer.triangle_stretch(worst_skin_points, i)
			if ratio <= STRETCH_LIMIT:
				continue
			flagged_ids.append(i / 3)
			var vertex := renderer.indices[i]
			var slot := vertex * 4
			for j in range(vertex * 4 + 1, vertex * 4 + 4):
				if renderer.weights[j] > renderer.weights[slot]:
					slot = j
			var bone := horse.skeleton.get_bone_name(renderer.bones[slot])
			if not regions.has(bone):
				regions[bone] = Vector2.ZERO
			regions[bone] += Vector2(1, 0)
			regions[bone].y = maxf(regions[bone].y, ratio)
		print("Flagged triangle count and worst edge by first vertex's dominant bone: ", regions)
		if flagged_ids.size() <= 64:
			print("  Highlighted zero-based triangle IDs: ", flagged_ids)
		var peak := 0.0
		var offset := 0
		for i in range(0, renderer.indices.size(), 3):
			var ratio := renderer.triangle_stretch(peak_skin_points, i)
			if ratio > peak:
				peak = ratio
				offset = i
		print("  Peak edge frame %s, triangle %d, rest points %s %s %s" % [peak_skin_label, offset / 3,
			renderer.vertices[renderer.indices[offset]], renderer.vertices[renderer.indices[offset + 1]],
			renderer.vertices[renderer.indices[offset + 2]]])
	if capture:
		renderer.render(horse, Vector3(0.85, 0.21, 0.52), 800, 490, worst_skin_points,
			STRETCH_LIMIT, worst_skin_pose).save_png("res://review/skin-stress.png")

func profile_smoke(capture: bool) -> void:
	var preview := Preview.instantiate()
	root.add_child(preview)
	preview.select_species(1)
	preview.select_coat(3)
	preview.set_view(1)
	preview.show_rig = true
	preview.speed.value = 44.0
	for i in 300:
		preview.horse.step(DT)
	preview.update_display()
	var heavy: Rig = preview.horse
	check(heavy.species == Rig.HEAVY and heavy.horse_skin.mesh == horse.horse_skin.mesh 		and heavy.gait_mix == 1.0 and heavy.motion_gain > 0.9 		and heavy.horse_skin.material_override is ShaderMaterial,
		"preview heavy gait, shared skin, pace, skeleton and coat controls")
	if capture:
		renderer.render(heavy, Vector3(0.84, 0.20, 0.54), 720, 460).save_png(
			"res://review/heavy-three-quarter.png")
	preview.free()

func arena_smoke(capture: bool) -> void:
	var arena := Arena.new()
	arena.use_rigged_horses = true
	arena.horse_coat = 2
	root.add_child(arena)
	for speed: float in RACE_SPEEDS:
		race_stance(arena, speed, 0.0, capture and speed == RACE_SPEEDS[-1])
	race_stance(arena, RACE_SPEEDS[2], 0.46, false)
	check(arena.race_horses.size() == 2 and absf(arena.race_horses[0].phase - arena.race_horses[1].phase) > 0.1,
		"arena turnout creates two phase-offset horses")
	var max_error := 0.0
	for i in arena.race_horses.size():
		var bit := arena.race_horses[i].bit_position(1.0 if i == 0 else -1.0)
		var rein := arena.reins[i * 2 + 1]
		var length := rein.scale.y * 0.5
		var axis := rein.global_basis.y.normalized() * length
		max_error = maxf(max_error, minf(bit.distance_to(rein.global_position + axis),
			bit.distance_to(rein.global_position - axis)))
	check(max_error < 0.003, "bit-to-rein endpoint max %.5f" % max_error)
	arena.free()

func advance_turnout(arena: Arena, speed: float, turn_rate: float) -> void:
	arena.turnout.rotate_y(turn_rate * DT)
	arena.turnout.position += arena.turnout.basis.z * speed * DT
	arena.animate(DT, speed, turn_rate, true)

func race_stance(arena: Arena, speed: float, turn_rate: float, capture: bool) -> void:
	for frame in 420:
		advance_turnout(arena, speed, turn_rate)
	var steps := PackedFloat32Array()
	var max_penetration := 0.0
	var max_bone_step := 0.0
	var forearm_at_risk := 0
	for frame in 240:
		var toes := PackedVector3Array()
		var planted := PackedByteArray()
		var previous_poses: Array = []
		for subject in arena.race_horses:
			previous_poses.append(subject.pose.duplicate())
			for leg in subject.legs:
				toes.append(subject.to_global(leg.actual_toe))
				planted.append(int(leg.supporting))
		advance_turnout(arena, speed, turn_rate)
		var index := 0
		for subject in arena.race_horses:
			for leg in subject.legs:
				if leg.supporting and planted[index]:
					var travel := subject.to_global(leg.actual_toe) - toes[index]
					steps.append(Vector2(travel.x, travel.z).length())
				max_penetration = maxf(max_penetration, -minf(leg.actual_toe.y, leg.sole_probe.y) * subject.scale.y)
				index += 1
			if subject.gait_mix >= 2.99:
				forearm_at_risk += tucked_forearm_count(subject)
			var before: Array = previous_poses.pop_front()
			for i in subject.pose.size():
				max_bone_step = maxf(max_bone_step, subject.pose[i].origin.distance_to(before[i].origin))
	steps.sort()
	var peak := steps[-1] if not steps.is_empty() else INF
	var p95 := steps[floori((steps.size() - 1) * 0.95)] if not steps.is_empty() else INF
	var rig := arena.race_horses[0]
	check(not steps.is_empty() and peak <= SLIDE_TOLERANCE * rig.scale.z and max_penetration <= PENETRATION_TOLERANCE * rig.scale.y
		and forearm_at_risk == 0 and max_bone_step < JUMP_TOLERANCE + speed * DT / rig.scale.z,
		"race %.3f world u/s %s: %.2f Hz, %d%% duty, %d planted pairs, slide p95 %.5f max %.5f, penetration %.5f world u, bone step %.5f model u, %d tucked forearms" %
		[speed, "curve" if turn_rate else "straight", rig.cadence, roundi(rig.contact_duty * 100.0), steps.size(), p95, peak, max_penetration, max_bone_step, forearm_at_risk])
	if speed > 18.0:
		var sheet: Image
		if capture:
			sheet = Image.create(1360, 460, false, Image.FORMAT_RGB8)
		for phase_index in 8:
			for frame in 5:
				advance_turnout(arena, speed, turn_rate)
			var points := sample_skin("race %.3f u/s %s phase %d" % [
				speed, "curve" if turn_rate else "straight", phase_index], rig)
			if sheet:
				var image := renderer.render(rig, Vector3.RIGHT, 340, 230, points)
				sheet.blit_rect(image, Rect2i(0, 0, 340, 230), Vector2i(phase_index % 4 * 340, phase_index / 4 * 230))
		if sheet:
			sheet.save_png("res://review/gallop-race-side.png")

func benchmark() -> void:
	var group: Array[Rig] = []
	var before := Time.get_ticks_usec()
	for i in 16:
		var subject := Rig.new()
		subject.manual = true
		subject.phase_offset = i * 0.061
		root.add_child(subject)
		subject.follow_pace(75.0 + i)
		group.append(subject)
	var warm_bind_ms := (Time.get_ticks_usec() - before) / 1000.0 / group.size()
	before = Time.get_ticks_usec()
	for frame in 360:
		for subject in group:
			subject.step(1.0 / 60.0)
	var cost := (Time.get_ticks_usec() - before) / 1000.0 / 360.0
	print("16-horse headless CPU: %.3f ms/frame total, %.3f ms/horse, %.3f ms/horse warm creation" % [
		cost, cost / group.size(), warm_bind_ms])

