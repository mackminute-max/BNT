extends Node3D

const Horse = preload("res://horse_rig.gd")
var horse := Horse.new()
var camera := Camera3D.new()
var yaw := 1.1
var pitch := 0.18
var distance := 3.75
var selector := OptionButton.new()
var pause := Button.new()
var contacts := Label.new()
var coats := OptionButton.new()


func _ready() -> void:
	var world := WorldEnvironment.new()
	world.environment = Environment.new()
	world.environment.background_mode = Environment.BG_COLOR
	world.environment.background_color = Color("#303744")
	world.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	world.environment.ambient_light_color = Color("#e7ded7")
	world.environment.ambient_light_energy = 0.68
	add_child(world)
	for angles in [Vector3(-43, 35, 0), Vector3(-25, -142, 0)]:
		var light := DirectionalLight3D.new()
		light.rotation_degrees = angles
		light.light_energy = 1.0 if angles.y > 0 else 0.65
		light.shadow_enabled = angles.y > 0
		add_child(light)
	var floor_mesh := CylinderMesh.new()
	floor_mesh.top_radius = 1.35
	floor_mesh.bottom_radius = 1.42
	floor_mesh.height = 0.14
	var floor_material := StandardMaterial3D.new()
	floor_material.albedo_color = Color("#4e5360")
	floor_mesh.material = floor_material
	var plinth := MeshInstance3D.new()
	plinth.mesh = floor_mesh
	plinth.position.y = -0.071
	add_child(plinth)
	add_child(horse)
	add_child(camera)
	camera.current = true
	camera.fov = 46.0
	update_camera()
	add_controls()
	select_gait(0)
	var args := OS.get_cmdline_user_args()
	if "--horse-smoke" in args:
		check_rig()
	elif "--horse-coats-capture" in args:
		capture_coats()
	elif "--horse-tail-capture" in args:
		capture_tail()
	elif "--horse-hair-capture" in args:
		capture_eyes(true)
	elif "--horse-eyes-capture" in args:
		capture_eyes()
	elif "--horse-capture" in args:
		capture()


func add_controls() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(24, 24)
	layer.add_child(panel)
	var column := VBoxContainer.new()
	panel.add_child(column)
	var heading := Label.new()
	heading.text = "Horse Rig Preview"
	heading.add_theme_font_size_override("font_size", 24)
	column.add_child(heading)
	for label in Horse.GAITS:
		selector.add_item(label)
	selector.item_selected.connect(select_gait)
	column.add_child(selector)
	pause.text = "Pause"
	pause.pressed.connect(toggle_pause)
	column.add_child(pause)
	for label in ["Cream (retouched)", "Bay", "Chestnut", "Gray", "Charcoal", "Original texture"]:
		coats.add_item(label)
	coats.item_selected.connect(select_coat)
	column.add_child(coats)
	var speed_choice := OptionButton.new()
	for label in ["Full speed", "Half speed", "Quarter speed"]:
		speed_choice.add_item(label)
	speed_choice.item_selected.connect(func(index: int) -> void: horse.player.speed_scale = [1.0, .5, .25][index])
	column.add_child(speed_choice)
	var profile := Button.new()
	profile.text = "Side profile"
	profile.pressed.connect(func() -> void:
		yaw = PI * 0.5 if sin(yaw) <= 0.99 or absf(pitch) > 0.01 else -PI * 0.5
		pitch = 0.0
		update_camera()
	)
	column.add_child(profile)
	column.add_child(contacts)
	var help := Label.new()
	help.text = "Right-drag  Orbit  |  Wheel  Zoom\n1-5  States  |  Space  Pause  |  Esc  Close"
	column.add_child(help)


func select_coat(index: int) -> void:
	coats.select(index)
	if index == 0 or index == coats.item_count - 1:
		horse.set_repaint(index == 0)
	else:
		horse.set_coat_color(Color(Horse.COAT_COLORS[index - 1]))


func _process(_delta: float) -> void:
	var gait := String(horse.player.assigned_animation)
	if gait.is_empty():
		return
	var phase := horse.player.current_animation_position / horse.player.current_animation_length
	var grounded: PackedStringArray = []
	for index in horse.legs.size():
		if horse.foot_is_down(gait, phase, index):
			grounded.append(["LF", "RF", "LH", "RH"][index])
	contacts.text = "Contact timing  " + ("Suspension" if grounded.is_empty() else " ".join(grounded))


func select_gait(index: int) -> void:
	selector.select(index)
	horse.player.play(Horse.GAITS[index], 0.16)
	pause.text = "Pause"


func toggle_pause() -> void:
	if horse.player.is_playing():
		horse.player.pause()
		pause.text = "Resume"
	else:
		horse.player.play()
		pause.text = "Pause"


func update_camera() -> void:
	var focus := Vector3(0, 0.96, 0)
	camera.position = focus + Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) * distance
	camera.look_at(focus)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		yaw -= event.relative.x * 0.008
		pitch = clampf(pitch + event.relative.y * 0.008, -0.24, 1.25)
		update_camera()
	elif event is InputEventMouseButton and event.pressed:
		if event.button_index == MOUSE_BUTTON_WHEEL_UP or event.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			distance = clampf(distance * (0.88 if event.button_index == MOUSE_BUTTON_WHEEL_UP else 1.14), 1.8, 7.0)
			update_camera()
	elif event is InputEventKey and event.pressed and not event.echo:
		if event.physical_keycode >= KEY_1 and event.physical_keycode <= KEY_5:
			select_gait(event.physical_keycode - KEY_1)
		elif event.physical_keycode == KEY_SPACE:
			toggle_pause()
		elif event.physical_keycode == KEY_ESCAPE:
			get_tree().quit()


func check_rig() -> void:
	var pace_edges := {0: "Idle", 1: "Walk", 25: "Walk", 26: "Trot", 50: "Trot",
		51: "Canter", 75: "Canter", 76: "Gallop", 100: "Gallop"}
	for pace: int in pace_edges:
		if Horse.gait_for_pace(pace) != pace_edges[pace]:
			push_error("Unexpected horse gait at pace %d." % pace)
			get_tree().quit(1)
			return
	for boundary in [[25.5, "Walk", "Trot"], [50.5, "Trot", "Canter"], [75.5, "Canter", "Gallop"]]:
		var before := Horse.playback_for_pace(boundary[0], boundary[1]) / float(Horse.STRIDES[boundary[1]].seconds)
		var after := Horse.playback_for_pace(boundary[0], boundary[2]) / float(Horse.STRIDES[boundary[2]].seconds)
		if not is_equal_approx(before, after):
			push_error("Stride cadence jumps at pace %s." % boundary[0])
			get_tree().quit(1)
			return
	if not is_equal_approx(Horse.playback_for_pace(100.0, "Gallop"), 1.18):
		get_tree().quit(1)
		return
	print("Pace boundaries and cadence ramps passed.")
	var instance := horse.skeleton.get_node("HorseSkin") as MeshInstance3D
	var arrays := instance.mesh.surface_get_arrays(0)
	var weights: PackedFloat32Array = arrays[Mesh.ARRAY_WEIGHTS]
	var indices: PackedInt32Array = arrays[Mesh.ARRAY_BONES]
	var used := {}
	for i in range(0, weights.size(), 4):
		var total := 0.0
		for j in range(i, i + 4):
			total += weights[j]
			if weights[j] > 0.0:
				used[indices[j]] = true
		if absf(total - 1.0) > 0.0001:
			push_error("Invalid skin weights.")
			get_tree().quit(1)
			return
	if used.size() != horse.skeleton.get_bone_count():
		push_error("Some horse bones have no weighted geometry.")
		get_tree().quit(1)
		return
	horse.player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	for gait: String in Horse.GAITS:
		horse.player.play(gait, 0)
		horse.player.advance(0)
		horse.skeleton.force_update_all_bone_transforms()
		var min_contacts := 4
		var flight_frames := 0
		var plant_error := 0.0
		var max_lift := 0.0
		for i in range(100):
			var phase := float(i) / 100.0
			horse.player.seek(phase * horse.player.current_animation_length, true)
			horse.skeleton.force_update_all_bone_transforms()
			var contacts_count := 0
			for index in horse.legs.size():
				var leg := horse.legs[index]
				var bone: int = horse.bones[leg.name + "Hoof"]
				if gait != "Idle":
					var upper := horse.skeleton.get_bone_global_pose(horse.bones[leg.name]).origin
					var joint := horse.skeleton.get_bone_global_pose(horse.bones[leg.name + "Lower"]).origin
					var hoof := horse.skeleton.get_bone_global_pose(bone).origin
					var upper_segment := Vector2(joint.z - upper.z, joint.y - upper.y)
					var lower_segment := Vector2(hoof.z - joint.z, hoof.y - joint.y)
					var bend := upper_segment.cross(lower_segment)
					if (leg.front and bend > 0.0001) or (not leg.front and bend < -0.0001):
						push_error("%s %s bends backward at phase %.2f." % [gait, leg.name, phase])
						get_tree().quit(1)
						return
				var offset := horse.skeleton.get_bone_global_pose(bone).origin.y - float(leg.foot.y)
				max_lift = maxf(max_lift, offset)
				if horse.foot_is_down(gait, phase, index):
					contacts_count += 1
					plant_error = maxf(plant_error, absf(offset))
			min_contacts = mini(min_contacts, contacts_count)
			flight_frames += int(contacts_count == 0)
		print(gait, " | min contacts: ", min_contacts, " | flight samples: ", flight_frames,
			" | max plant error: ", snappedf(plant_error, .0001), " | max lift: ", snappedf(max_lift, .0001))
		var valid_contacts := min_contacts >= 2 if gait in ["Idle", "Walk"] else flight_frames > 0
		if not valid_contacts or plant_error > .04 or (gait != "Idle" and max_lift < .05):
			get_tree().quit(1)
			return

	print("Horse rig: ", used.size(), " weighted bones, ", weights.size() / 4, " vertices")
	get_tree().quit()


func capture() -> void:
	horse.player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	yaw = PI * 0.5
	pitch = 0.0
	update_camera()
	for gait: String in Horse.GAITS:
		selector.select(Horse.GAITS.find(gait))
		horse.player.play(gait, 0.0)
		horse.player.advance(0)
		horse.player.seek(horse.player.current_animation_length * 0.71, true)
		horse.player.pause()
		await RenderingServer.frame_post_draw
		var status := get_viewport().get_texture().get_image().save_png("res://horse-gait-%s.png" % gait.to_lower())
		if status != OK:
			get_tree().quit.call_deferred(1)
			return
	horse.player.play("Gallop", 0.0)
	horse.player.advance(0.0)
	selector.select(Horse.GAITS.find("Gallop"))
	for stage in [["hind-drive", .23], ["extension", .29], ["fore-load", .52], ["gathered", .85]]:
		horse.player.seek(horse.player.current_animation_length * float(stage[1]), true)
		horse.player.pause()
		await RenderingServer.frame_post_draw
		var saved := get_viewport().get_texture().get_image().save_png("res://horse-gallop-%s.png" % stage[0])
		if saved != OK:
			get_tree().quit.call_deferred(1)
			return
	selector.select(0)
	horse.player.play("Stand", 0.0)
	horse.player.advance(0.0)
	horse.player.pause()
	camera.position = Vector3(1.60, 1.69, 1.37)
	camera.look_at(Vector3(0, 1.58, 0.58))
	await RenderingServer.frame_post_draw
	var status := get_viewport().get_texture().get_image().save_png("res://horse-repaint-head.png")
	get_tree().quit.call_deferred(int(status != OK))





func capture_eyes(full_profile := false) -> void:
	horse.player.play("Stand", 0.0)
	horse.player.advance(0)
	horse.player.pause()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 2.12 if full_profile else 0.44
	var focus := Vector3(0, 1.02, 0) if full_profile else Vector3(0, 1.64, 0.67)
	for side: int in [-1, 1]:
		camera.position = focus + Vector3(side * 3, 0, 0)
		camera.look_at(focus)
		await RenderingServer.frame_post_draw
		var name := "hair" if full_profile else "eye"
		var status := get_viewport().get_texture().get_image().save_png("res://horse-%s-%d.png" % [name, side])
		if status != OK:
			get_tree().quit.call_deferred(1)
			return
	get_tree().quit.call_deferred()


func capture_tail() -> void:
	horse.player.play("Stand", 0.0)
	horse.player.advance(0)
	horse.player.pause()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 1.04
	var focus := Vector3(0, 1.04, -.67)
	for side: int in [-1, 0, 1]:
		camera.position = focus + Vector3(side * 1.15, 0.0, -3.0)
		camera.look_at(focus)
		await RenderingServer.frame_post_draw
		if get_viewport().get_texture().get_image().save_png("res://horse-tail-view-%d.png" % side) != OK:
			get_tree().quit.call_deferred(1)
			return
	get_tree().quit.call_deferred()


func capture_coats() -> void:
	horse.player.play("Stand", 0.0)
	horse.player.advance(0)
	horse.player.pause()
	for index in range(1, 5):
		select_coat(index)
		await RenderingServer.frame_post_draw
		if get_viewport().get_texture().get_image().save_png("res://horse-coat-%d.png" % index) != OK:
			get_tree().quit.call_deferred(1)
			return
	get_tree().quit.call_deferred()
