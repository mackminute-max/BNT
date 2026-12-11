extends Node3D

const ChariotFit = preload("res://chariot_fit.gd")
const Driver = preload("res://driver_model.gd")
const CLIPS := ["Model", "Ready", "Boost", "Attack", "Potion", "Rival", "Win", "Loss", "Anger"]
const LABELS := ["Model stance", "Ready stance", "Whip boost", "Weapon swing", "Drink potion",
	"Look at rival", "Celebrate", "Mourn loss", "Anger"]
const TEAM_COLORS := preload("res://driver_team_colors.gdshader")
const PALETTES := [["#237276", "#ba3838"], ["#6d4198", "#439b66"], ["#355caa", "#ce8c2f"]]

var chariot: ChariotFit
var dye := ShaderMaterial.new()
var dyed_mesh: MeshInstance3D
var repaint := false
var repaint_material: StandardMaterial3D
var face_view := false
var driver := Driver.new()
var camera := Camera3D.new()
var choices := OptionButton.new()
var pause_button := Button.new()
var yaw := 0.22
var pitch := 0.10
var distance := 3.6


func _ready() -> void:
	Engine.max_fps = 60
	var world := WorldEnvironment.new()
	world.environment = Environment.new()
	world.environment.background_mode = Environment.BG_COLOR
	world.environment.background_color = Color("#303744")
	world.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	world.environment.ambient_light_color = Color("#e3d7ce")
	world.environment.ambient_light_energy = 0.63
	add_child(world)
	stage_light(Vector3(-31,-28,0), Color("#ffe3c0"), 1.1, true)
	stage_light(Vector3(-28,149,0), Color("#99b7e9"), 0.96, false)
	var plinth := CylinderMesh.new()
	var fit := "--chariot-fit" in OS.get_cmdline_user_args()
	plinth.top_radius = 2.35 if fit else .72
	plinth.bottom_radius = 2.46 if fit else .83
	plinth.height = 0.17
	driver.piece(self, plinth, Vector3(0,-0.091,0), "#454a59", false)
	driver.use_orc = "--orc-driver" in OS.get_cmdline_user_args()
	driver.use_zarashi = "--zarashi-driver" in OS.get_cmdline_user_args()
	driver.use_t_pose = driver.use_zarashi or driver.use_orc or "--t-pose-driver" in OS.get_cmdline_user_args()
	driver.use_generated_mesh = driver.use_t_pose or "--generated-driver" in OS.get_cmdline_user_args()
	if fit:
		chariot = ChariotFit.new()
		add_child(chariot)
		if not chariot.assemble():
			get_tree().quit(1)
			return
		driver.position = chariot.standing_point()
		distance = 5.25
		yaw = 2.38
		pitch = .43
	add_child(driver)
	repaint = driver.use_t_pose and "--driver-repaint" in OS.get_cmdline_user_args()
	if repaint and not load_repaint():
		get_tree().quit(1)
		return
	add_child(camera)
	camera.current = true
	camera.fov = 45.0
	update_camera()
	build_controls()
	if fit:
		play(1)
		driver.play_clip("Ready", 0.0)
		driver.player.advance(0.0)
	if driver.use_t_pose and "--team-colors" in OS.get_cmdline_user_args():
		play(1)
		if not driver.use_zarashi:
			set_palette(1)
		elif "--capture-team-palette" in OS.get_cmdline_user_args():
			set_palette(2)
	var options := OS.get_cmdline_user_args()
	if "--driver-smoke" in options:
		check_rig()
	elif fit and "--chariot-capture" in options:
		capture_chariot()
	elif "--driver-hands-capture" in options:
		capture_hands()
	elif driver.use_orc and "--export-orc-driver" in options:
		export_driver("OrcDriver", "res://assets/orc-driver.glb")
	elif driver.use_zarashi and "--export-zarashi-driver" in options:
		export_driver("FemaleZarashi", "res://assets/zarashi-driver.glb")
	elif "--driver-face-capture" in options:
		capture_face()
	elif "--driver-capture" in options:
		capture()


func stage_light(angles: Vector3, color: Color, energy: float, shadows: bool) -> void:
	var lamp := DirectionalLight3D.new()
	lamp.rotation_degrees = angles
	lamp.light_color = color
	lamp.light_energy = energy
	lamp.shadow_enabled = shadows
	lamp.directional_shadow_max_distance = 10.0
	add_child(lamp)


func build_controls() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(26, 26)
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#171c29")
	style.border_color = Color("#a57b4b")
	style.set_border_width_all(1)
	style.content_margin_left = 16
	style.content_margin_right = 16
	style.content_margin_top = 12
	style.content_margin_bottom = 12
	panel.add_theme_stylebox_override("panel", style)
	layer.add_child(panel)
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 9)
	panel.add_child(column)
	var title := Label.new()
	title.text = "Orc Driver" if driver.use_orc else ("T-pose Driver" if driver.use_t_pose else ("Generated Driver" if driver.use_generated_mesh else "Frostgate Driver"))
	title.add_theme_font_size_override("font_size", 24)
	if driver.use_zarashi:
		title.text = "Female Zarashi Driver"
	if chariot != null:
		title.text = "Chariot Fit Test"
	column.add_child(title)
	var row := HBoxContainer.new()
	column.add_child(row)
	for i in CLIPS.size():
		choices.add_item("%d  %s" % [i + 1, LABELS[i]])
	choices.custom_minimum_size.x = 184
	choices.item_selected.connect(play)
	row.add_child(choices)
	pause_button.text = "Pause"
	pause_button.pressed.connect(toggle_pause)
	row.add_child(pause_button)
	if repaint:
		var finish := CheckButton.new()
		finish.text = "Repainted texture"
		finish.button_pressed = true
		finish.toggled.connect(show_repaint)
		column.add_child(finish)
	if repaint or driver.use_zarashi:
		var closeup := Button.new()
		closeup.text = "Toggle face close-up"
		closeup.pressed.connect(toggle_face_view)
		column.add_child(closeup)
	var help := Label.new()
	if driver.use_t_pose and "--team-colors" in OS.get_cmdline_user_args():
		dye.shader = preload("res://zarashi_team_colors.gdshader") if driver.use_zarashi else TEAM_COLORS
		if driver.use_zarashi:
			var mask := Image.load_from_file("res://assets/zarashi-driver-team-mask.png")
			mask.generate_mipmaps()
			dye.set_shader_parameter("team_mask", ImageTexture.create_from_image(mask))
		dyed_mesh = driver.rig.get_node("GeneratedSkin") as MeshInstance3D
		var original := dyed_mesh.mesh.surface_get_material(0) as StandardMaterial3D
		dye.set_shader_parameter("painted_atlas", original.albedo_texture)
		var palettes := OptionButton.new()
		palettes.tooltip_text = "Pants / Helmet" if driver.use_zarashi else ""
		for label in ["Painted turquoise", "Teal / Crimson", "Violet / Green", "Blue / Amber"] if driver.use_zarashi else ["Original texture", "Teal / Crimson", "Violet / Green", "Blue / Amber"]:
			palettes.add_item(label)
		palettes.select((2 if "--capture-team-palette" in OS.get_cmdline_user_args() else 0) if driver.use_zarashi else 1)
		palettes.item_selected.connect(set_palette)
		column.add_child(palettes)
	help.text = "Right drag  Orbit   ·   Wheel  Zoom\nF  Frame   ·   1–9  Clips   ·   Esc  Close"
	if chariot != null:
		help.text += "\nR  Spin or stop wheels"
	column.add_child(help)


func load_repaint() -> bool:
	var atlas := Image.load_from_file("res://assets/t-pose-driver-repaint.png")
	if atlas == null or atlas.is_empty():
		push_error("Could not load the repainted driver atlas.")
		return false
	atlas.generate_mipmaps()
	var mesh := driver.rig.get_node("GeneratedSkin") as MeshInstance3D
	repaint_material = mesh.mesh.surface_get_material(0).duplicate() as StandardMaterial3D
	repaint_material.albedo_texture = ImageTexture.create_from_image(atlas)
	show_repaint(true)
	return true


func show_repaint(enabled: bool) -> void:
	var mesh := driver.rig.get_node("GeneratedSkin") as MeshInstance3D
	mesh.material_override = repaint_material if enabled else null


func toggle_face_view() -> void:
	face_view = not face_view
	update_camera()


func set_palette(index: int) -> void:
	if index == 0:
		dyed_mesh.material_override = null
		return
	var colors: Array = PALETTES[index - 1]
	dye.set_shader_parameter("primary_color", Color(colors[0]))
	dye.set_shader_parameter("secondary_color", Color(colors[1]))
	dyed_mesh.material_override = dye


func play(index: int) -> void:
	choices.select(index)
	driver.play_clip(CLIPS[index])
	pause_button.text = "Pause"


func toggle_pause() -> void:
	if driver.player.is_playing():
		driver.player.pause()
		pause_button.text = "Resume"
	else:
		driver.player.play()
		pause_button.text = "Pause"


func update_camera() -> void:
	var height := 1.78 if face_view else lerpf(1.48, 1.03, smoothstep(1.05, 3.2, distance))
	var target := Vector3(0, 1.42, -.12) if chariot != null else Vector3(0, height, 0)
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL if face_view else Camera3D.PROJECTION_PERSPECTIVE
	camera.size = clampf(distance * 0.153, 0.27, 0.85)
	camera.position = target + Vector3(sin(yaw)*cos(pitch), sin(pitch), cos(yaw)*cos(pitch)) * distance
	camera.look_at(target)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		yaw -= event.relative.x * 0.008
		pitch = clampf(pitch + event.relative.y * 0.008, -0.9, 1.2)
		update_camera()
	elif event is InputEventMouseButton and event.pressed:
		if event.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
			distance = clampf(distance * (0.88 if event.button_index == MOUSE_BUTTON_WHEEL_UP else 1.14), 1.05, 6.5)
			update_camera()
	elif event is InputEventKey and event.pressed and not event.echo:
		if event.physical_keycode >= KEY_1 and event.physical_keycode <= KEY_9:
			play(event.physical_keycode - KEY_1)
		elif event.physical_keycode == KEY_ESCAPE:
			get_tree().quit()
		elif event.physical_keycode == KEY_SPACE:
			toggle_pause()
		elif event.physical_keycode == KEY_R and chariot != null:
			chariot.rolling = not chariot.rolling
		elif event.physical_keycode == KEY_F:
			yaw = 0.22
			pitch = 0.10
			distance = 5.25 if chariot != null else 3.6
			update_camera()


func check_rig() -> void:
	await get_tree().process_frame
	driver.player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	for i in CLIPS.size():
		driver.play_clip(CLIPS[i], 0)
		driver.player.advance(0)
		var initial: Array[Quaternion] = []
		for bone in driver.rig.get_bone_count():
			initial.append(driver.rig.get_bone_pose_rotation(bone))
		var planted: Dictionary = {}
		if driver.use_t_pose and CLIPS[i] != "Model":
			driver.rig.force_update_all_bone_transforms()
			for foot in ["Foot.L", "Foot.R"]:
				planted[foot] = driver.rig.get_bone_global_pose(driver.joints[foot]).origin
		driver.player.advance(0.53)
		driver.rig.force_update_all_bone_transforms()
		for foot: String in planted:
			if driver.rig.get_bone_global_pose(driver.joints[foot]).origin.distance_to(planted[foot]) > .003:
				push_error("%s shifted a planted foot." % CLIPS[i])
				get_tree().quit(1)
				return
		var clip: Animation = driver.player.get_animation(CLIPS[i])
		var brace_track := int(driver.use_t_pose)
		if clip == null or clip.get_track_count() != driver.rig.get_bone_count() + 3 + brace_track:
			get_tree().quit(1)
			return
		var moved := false
		for bone in initial.size():
			if not initial[bone].is_equal_approx(driver.rig.get_bone_pose_rotation(bone)):
				moved = true
				break
		if i > 0 and not moved:
			get_tree().quit(1)
			return
		for key: String in driver.props:
			if driver.props[key].visible != (key == CLIPS[i]):
				get_tree().quit(1)
				return
		if driver.use_t_pose and CLIPS[i] == "Ready":
			for bounce in [-.052, .045]:
				driver.player.seek(.45, true)
				driver.apply_driving_motion(Vector3(.024, bounce, -.016), Vector3(.06, 0, -.08))
				for foot: String in planted:
					if driver.rig.get_bone_global_pose(driver.joints[foot]).origin.distance_to(planted[foot]) > .003:
						push_error("Driving bounce shifted a planted boot.")
						get_tree().quit(1)
						return
		print(CLIPS[i], " · hand pose ", driver.rig.get_bone_global_pose(driver.joints["Hand.R"]).origin)
		for sample in range(1, 12):
			if planted.is_empty():
				break
			driver.player.seek(clip.length * sample / 12.0, true)
			driver.rig.force_update_all_bone_transforms()
			for foot: String in planted:
				if driver.rig.get_bone_global_pose(driver.joints[foot]).origin.distance_to(planted[foot]) > .003:
					push_error("%s shifted a planted foot at sample %d." % [CLIPS[i], sample])
					get_tree().quit(1)
					return
	print("Driver rig · ", driver.rig.get_bone_count(), " bones · ", CLIPS.size(), " animated clips")
	get_tree().quit()


func capture() -> void:
	driver.player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	for i: int in ([0, 1, 3] if driver.use_t_pose else [0, 3]):
		play(i)
		driver.play_clip(CLIPS[i], 0)
		driver.player.advance(0.50)
		driver.player.pause()
		await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var path := "res://driver-ready-preview.png" if i == 1 else ("res://driver-preview.png" if i == 0 else "res://driver-attack-preview.png")
		if driver.use_generated_mesh:
			path = path.replace("res://", "res://t-pose-" if driver.use_t_pose else "res://generated-")
		if driver.use_zarashi:
			path = path.replace("res://t-pose-", "res://zarashi-")
		if driver.use_orc:
			path = path.replace("res://t-pose-", "res://orc-")
		if repaint:
			path = path.replace("res://", "res://repaint-")
		if dyed_mesh != null:
			path = path.replace("res://", "res://team-colors-")
		if get_viewport().get_texture().get_image().save_png(path) != OK:
			get_tree().quit.call_deferred(1)
			return
	get_tree().quit.call_deferred(0)


func capture_face() -> void:
	face_view = true
	pitch = 0.0
	var views := {"front": 0.0, "three-quarter": 0.62, "left": -PI / 2.0, "right": PI / 2.0, "back": PI}
	if driver.use_zarashi:
		views["rear-left"] = -2.48
		views["rear-right"] = 2.48
		views["underside"] = 0.0
	if driver.use_orc:
		views["low"] = 0.0
	for view: String in views:
		var angle: float = views[view]
		yaw = angle
		face_view = angle != PI and view != "low"
		pitch = -.36 if view == "low" or view == "underside" else 0.0
		distance = 2.65 if view == "low" else 3.6
		update_camera()
		await RenderingServer.frame_post_draw
		var texture_name := "zarashi" if driver.use_zarashi else ("orc" if driver.use_orc else ("repaint" if repaint else "original"))
		var path := "res://driver-%s-%s.png" % [texture_name, view]
		if get_viewport().get_texture().get_image().save_png(path) != OK:
			get_tree().quit.call_deferred(1)
			return
	get_tree().quit.call_deferred()


func capture_hands() -> void:
	driver.player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	driver.play_clip("Ready", 0.0)
	driver.player.advance(0.0)
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 0.72
	camera.position = Vector3(0, 1.63, 3.0)
	camera.look_at(Vector3(0, 1.39, 0))
	await RenderingServer.frame_post_draw
	var tag := "repaint" if repaint else "original"
	var status := get_viewport().get_texture().get_image().save_png("res://driver-%s-hands.png" % tag)
	get_tree().quit.call_deferred(int(status != OK))


func export_driver(driver_name: String, path: String) -> void:
	driver.name = driver_name
	for socket: BoneAttachment3D in driver.sockets.values():
		socket.free()
	var document := GLTFDocument.new()
	var state := GLTFState.new()
	var status := document.append_from_scene(driver, state)
	if status == OK:
		status = document.write_to_filesystem(state, path)
	if status != OK:
		push_error("Could not export driver (%s)." % error_string(status))
	get_tree().quit(int(status != OK))


func capture_chariot() -> void:
	for angle in [2.38, .72]:
		yaw = angle
		update_camera()
		await RenderingServer.frame_post_draw
		var view := "deck" if angle > 1.0 else "front"
		if get_viewport().get_texture().get_image().save_png("res://chariot-fit-%s.png" % view) != OK:
			get_tree().quit.call_deferred(1)
			return
	get_tree().quit.call_deferred()
