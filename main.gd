extends Node3D

var bridge := StreamPeerTCP.new()
var incoming := ""
var course_ready := false
var race_requested := false
const PRESENTATION_BUFFER := 0.080
const RIVAL_HORSE_COATS := [-1, 1, 2, 3, -1]
const FIELD_PALETTES := [
	["#244b91", "#a3c0d3"], ["#346844", "#f0c76c"], ["#693583", "#ded0aa"],
	["#ad582b", "#eadf9a"], ["#226d77", "#c5dbd5"],
]

var poses: Array[Dictionary] = []
var snapshot: Dictionary = {}
var sample_clock_offset := INF
var last_display_time := -INF
var camera_heading := 0.0
var camera_ready := false
var elapsed := 0.0
var send_elapsed := 0.0
var keyboard_steer := 0.0
var wall_flash := 0.0
var smoke := false
var visual_smoke := false
var field_mode := false
var field_smoke := false
var node_companion := false
var field_preview: Image
var rivals: Dictionary = {}
var career_mode := false
var career_overlay := CanvasLayer.new()
var career_title := Label.new()
var career_body := RichTextLabel.new()
var career_action := Button.new()
var endowment_select := OptionButton.new()
var endowment_detail := Label.new()
var endowment_choices: Array = []
var career_result := false
var career_next := false
var career_series_action := ""
var career_action_label := ""
var series_smoke := ""
var career_continue_smoke := false
var venue_capture := false
var gate_detail := false
var asset_inspect := false
var race_paused := false
var pause_smoke := false
var pause_smoke_time := -1.0
var pause_smoke_started := 0.0
var pause_pending := false
var free_camera := false
var chase_transform := Transform3D.IDENTITY
var inspection_speed := 8.0
var frostgate_course := false
var comic_outlines := true
var controller_start_held := false
var power_held := false
var power_press := 0
var career_received := false
var career_capture := false
var career_full_smoke := false
var track_label := "Short Oval"
var track_laps := 1
var turn_samples := 0
var input_sequence := 0
var input_sent: Dictionary = {}
var last_ack := 0
var ack_times: Array[float] = []
var lap_smoke := false
var saw_wall := false
var sample_time := 0.0
var gate_preview_saved := false
var last_frame_us := 0
var frame_times: Array[float] = []
var straight_motion: Array[float] = []
var straight_pose := Vector3.ZERO
var straight_pose_us := 0
var buffer_underruns := 0
const ArenaArt = preload("res://arena_art.gd")
const SceneryEditor = preload("res://scenery_editor.gd")

var art := ArenaArt.new()
var camera := Camera3D.new()
var hud_layer := CanvasLayer.new()
var meters := Label.new()
var instructions := Label.new()
var atmosphere := Environment.new()
var sky_paint := ProceduralSkyMaterial.new()
var sun := DirectionalLight3D.new()


func _ready() -> void:
	Engine.max_fps = 60
	var port := 0
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--bridge-port="):
			port = int(argument.get_slice("=", 1))
		if argument == "--pause-smoke":
			pause_smoke = true
			smoke = true
		if argument == "--smoke":
			smoke = true
		if argument == "--visual-smoke":
			smoke = true
			visual_smoke = true
		if argument == "--lap-smoke":
			smoke = true
			lap_smoke = true
		if argument in ["--team-driver-field", "--rigged-turnout-field"]:
			art.use_t_pose_driver = true
			art.use_driver_team_colors = true
			art.use_rigged_horses = argument == "--rigged-turnout-field"
			art.use_zarashi_driver = art.use_rigged_horses
			if art.use_rigged_horses:
				art.horse_coat = 0
		if argument == "--t-pose-driver":
			art.use_t_pose_driver = true
		if argument == "--no-outlines":
			comic_outlines = false
		if argument == "--field":
			field_mode = true
		if argument == "--career":
			career_mode = true
		if argument == "--career-capture":
			career_capture = true
		if argument == "--career-full-smoke":
			career_full_smoke = true
			smoke = true
		if argument == "--career-continue-smoke":
			career_continue_smoke = true
			smoke = true
		if argument == "--career-settlement-smoke":
			series_smoke = "settle"
			smoke = true
		if argument == "--career-legacy-smoke":
			series_smoke = "legacy"
			smoke = true
		if argument == "--career-rivals-smoke":
			series_smoke = "finish-rivals"
			smoke = true
		if argument == "--career-venue-capture":
			venue_capture = true
		if argument == "--gate-detail":
			gate_detail = true
		if argument == "--asset-inspect":
			asset_inspect = true
		if argument == "--career-repair-smoke":
			series_smoke = "repair"
			smoke = true
		if argument == "--field-smoke":
			smoke = true
			visual_smoke = true
			field_smoke = true
		if argument == "--node-only":
			node_companion = true
	var world := WorldEnvironment.new()
	var sky := Sky.new()
	sky_paint.ground_bottom_color = Color("#60566c")
	sky_paint.sun_angle_max = 14.0
	sky.sky_material = sky_paint
	atmosphere.sky = sky
	atmosphere.background_mode = Environment.BG_SKY
	atmosphere.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	atmosphere.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	atmosphere.fog_enabled = true
	world.environment = atmosphere
	add_child(world)
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 120.0
	add_child(sun)
	apply_venue_lighting(false)
	add_child(art)
	camera.fov = 57
	camera.far = 950
	camera.current = true
	add_child(camera)
	build_hud()
	if career_mode:
		build_career_screen()
		hud_layer.hide()
	if port == 0 or bridge.connect_to_host("127.0.0.1", port) != OK:
		fail("Launch this proof with Play Arcade Proof.cmd.")
	else:
		bridge.set_no_delay(true)


func apply_venue_lighting(dusk: bool) -> void:
	sky_paint.sky_top_color = Color("#48405e" if dusk else "#34466a")
	sky_paint.sky_horizon_color = Color("#df9677" if dusk else "#e2a489")
	sky_paint.ground_horizon_color = sky_paint.sky_horizon_color
	atmosphere.ambient_light_color = Color("#c7b5c4" if dusk else "#b9c4e9")
	atmosphere.ambient_light_energy = 0.66 if dusk else 0.65
	atmosphere.fog_light_color = Color("#c9a093" if dusk else "#b88f89")
	atmosphere.fog_light_energy = 0.75 if dusk else 0.65
	atmosphere.fog_density = 0.0031 if dusk else 0.0017
	sun.rotation_degrees = Vector3(-17 if dusk else -29, -48, 0)
	sun.light_color = Color("#ffc18d" if dusk else "#ffcb9f")
	sun.light_energy = 1.22 if dusk else 1.45


func _process(delta: float) -> void:
	elapsed += delta
	wall_flash = maxf(0, wall_flash - delta)
	bridge.poll()
	var smoke_deadline := 120.0 if series_smoke == "finish-rivals" else 25.0
	if (career_continue_smoke or not series_smoke.is_empty()) and elapsed > smoke_deadline:
		fail("The career continuation test timed out.")
		return
	if bridge.get_status() != StreamPeerTCP.STATUS_CONNECTED:
		if elapsed > 8.0 and not course_ready:
			fail("Could not connect to the Arcade companion.")
		elif course_ready:
			instructions.text = "Arcade companion disconnected."
		return
	read_packets()
	if race_paused or pause_pending:
		if pause_smoke and race_paused and elapsed - pause_smoke_started > .5 and not pause_pending:
			if not is_equal_approx(float(snapshot.time), pause_smoke_time):
				fail("Race clock advanced during pause.")
				return
			pause_pending = true
			send_packet({"type": "pause", "paused": false})
		if free_camera:
			move_inspection_camera(delta)
		return
	if asset_inspect:
		if course_ready:
			move_inspection_camera(delta)
			if venue_capture:
				venue_capture = false
				var inspector_path := "res://frostgate-inspector.png"
				if gate_detail and art.frostgate_mount:
					var mount: Node3D = art.frostgate_mount
					camera.position = mount.to_global(Vector3(-6.0, 7.8, 24.0))
					camera.look_at(mount.to_global(Vector3(-4.5, 5.4, 0.0)))
					hud_layer.hide()
					inspector_path = "res://frostgate-wrap-detail.png"
				if art.uses_painted_model_gate:
					inspector_path = "res://frostgate-painted-model-detail.png" if gate_detail else "res://frostgate-painted-model.png"
				if "--scenery-editor" in OS.get_cmdline_user_args():
					inspector_path = "res://frostgate-scenery-editor-preview.png"
				await RenderingServer.frame_post_draw
				var view := get_viewport().get_texture().get_image()
				get_tree().quit.call_deferred(int(view.save_png(inspector_path) != OK))
		return
	if venue_capture and not snapshot.is_empty() and snapshot.phase == "race" and float(snapshot.time) > 0.4:
		venue_capture = false
		var grid_position := Vector3(float(snapshot.x), float(snapshot.y), float(snapshot.z))
		var grid_direction := Vector3(float(snapshot.dx), 0, float(snapshot.dz)).normalized()
		camera.position = grid_position - grid_direction * 18.0 + Vector3.UP * 7.0
		camera.look_at(grid_position + grid_direction * 12.0 + Vector3.UP * 3.0)
		var path := "res://frostgate-preview.png"
		if gate_detail and art.frostgate_mount:
			var mount: Node3D = art.frostgate_mount
			var approach := signf(mount.to_local(grid_position).z)
			camera.position = mount.to_global(Vector3(15.5, 5.6, approach * 14.5))
			camera.look_at(mount.to_global(Vector3(9.0, 3.9, 0.0)))
			path = "res://frostgate-detail.png"
		if art.uses_imported_gate:
			path = "res://frostgate-imported-detail.png" if gate_detail else "res://frostgate-imported-preview.png"
		if art.uses_painted_gate:
			path = "res://frostgate-repaint-detail.png" if gate_detail else "res://frostgate-repaint-preview.png"
		if art.uses_painted_model_gate:
			path = "res://frostgate-painted-race-detail.png" if gate_detail else "res://frostgate-painted-race.png"
		hud_layer.hide()
		await RenderingServer.frame_post_draw
		var venue_image := get_viewport().get_texture().get_image()
		print("Captured ", track_label, " · ", track_laps, " laps")
		get_tree().quit.call_deferred(int(venue_image.save_png(path) != OK))
		return
	if career_capture and career_received and (course_ready or career_result):
		career_capture = false
		await RenderingServer.frame_post_draw
		var path := "res://career-result.png" if career_result else "res://career-ready.png"
		var image := get_viewport().get_texture().get_image()
		get_tree().quit(int(image.save_png(path) != OK))
		return
	var direction := float(Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT))
	direction -= float(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT))
	if direction == 0.0:
		keyboard_steer *= pow(0.0001, delta)
	else:
		keyboard_steer = clampf(keyboard_steer + direction * delta * 6.0, -1.0, 1.0)
	send_elapsed += delta
	if send_elapsed >= 1.0 / 30.0:
		send_elapsed = fmod(send_elapsed, 1.0 / 30.0)
		send_controls()
	if snapshot.is_empty():
		return
	present_race(delta)
	if pause_smoke and float(snapshot.time) > .75:
		if pause_smoke_time < 0.0:
			pause_pending = true
			send_packet({"type": "pause", "paused": true})
		elif float(snapshot.time) > pause_smoke_time + .10:
			print("Pause smoke passed: clock held at ", pause_smoke_time, " and resumed to ", snapshot.time)
			get_tree().quit()
		if elapsed > 15.0:
			fail("Pause smoke timed out.")
		return
	if visual_smoke and not gate_preview_saved and snapshot.phase == "countdown":
		var gate_image := get_viewport().get_texture().get_image()
		var gate_path := "res://field-grid.png" if field_smoke else "res://gate-preview.png"
		if node_companion:
			gate_path = "res://node-" + gate_path.trim_prefix("res://")
		if gate_image.save_png(capture_path(gate_path)) != OK:
			fail("Could not save the gate preview.")
			return
		gate_preview_saved = true
	if lap_smoke:
		if snapshot.finished and int(snapshot.lap) == 1 and saw_wall:
			print("Godot full lap passed: wall contact, lap 1, time ", snapshot.time,
				", chariot condition ", snapshot.condition)
			get_tree().quit()
		elif elapsed > 145.0 or snapshot.finished or snapshot.wrecked:
			fail("Godot full lap did not meet the wall-contact and finish criteria.")
	elif visual_smoke and float(snapshot.time) > 1.0:
		var now := Time.get_ticks_usec()
		if last_frame_us != 0:
			var frame_ms := (now - last_frame_us) / 1000.0
			sample_time += frame_ms / 1000.0
			frame_times.append(frame_ms)
		last_frame_us = now
		if field_smoke and absf(float(snapshot.curve)) > 0.002:
			turn_samples += 1
			if field_preview == null and turn_samples > 16:
				field_preview = get_viewport().get_texture().get_image()
				last_frame_us = 0
		if sample_time > (18.0 if field_smoke else 6.0):
			var screenshot := field_preview if field_preview != null else get_viewport().get_texture().get_image()
			var path := "res://field-preview.png" if field_smoke else "res://art-preview.png"
			if node_companion:
				path = "res://node-" + path.trim_prefix("res://")
			var saved := screenshot.save_png(capture_path(path))
			frame_times.sort()
			print("Visual smoke: size=", screenshot.get_size(), " frames=", frame_times.size(), " elapsed=", sample_time,
				" p95 ms=", frame_times[int(frame_times.size() * 0.95)],
				" renderer=", RenderingServer.get_current_rendering_method(),
				" GPU=", RenderingServer.get_video_adapter_name(), " screenshot status=", saved)
			if not straight_motion.is_empty():
				straight_motion.sort()
				print("Straight-line motion: samples=", straight_motion.size(), " p95 speed error=",
					straight_motion[int(straight_motion.size() * 0.95)] * 100.0,
					"% buffer underruns=", buffer_underruns)
			if field_smoke:
				ack_times.sort()
				var ack_p95 := ack_times[int(ack_times.size() * 0.95)] if not ack_times.is_empty() else -1.0
				print("Field: turnouts=", rivals.size() + 1, " in-turn frames=", turn_samples,
					" pair-contact steps=", snapshot.contacts, " p95 input ack ms=", ack_p95,
					" acknowledgements=", ack_times.size())
			var field_failed := field_smoke and (rivals.size() != 5 or turn_samples < 16
				or int(snapshot.contacts) == 0 or ack_times.is_empty())
			if field_smoke and frostgate_course:
				var building_count := get_tree().get_node_count_in_group("northreach_buildings")
				var banner_count := get_tree().get_node_count_in_group("northreach_banner_stands")
				var pine_count := get_tree().get_node_count_in_group("northreach_pines")
				var rock_count := get_tree().get_node_count_in_group("northreach_rocks")
				print("Northreach buildings: ", building_count)
				print("Northreach banner stands: ", banner_count)
				print("Northreach pines: ", pine_count, ", boulders: ", rock_count)
				var matches_export: bool = art.frostgate_layout_matches_export()
				print("Frostgate scenery matches exported transforms: ", matches_export)
				field_failed = field_failed or not matches_export
			if field_smoke and art.use_rigged_horses:
				var horse_count := art.race_horses.size()
				var orc_count := int(art.rigged_driver.use_orc)
				var zarashi_count := int(art.rigged_driver.use_zarashi)
				for rival in rivals.values():
					horse_count += rival.race_horses.size()
					orc_count += int(rival.rigged_driver.use_orc)
					zarashi_count += int(rival.rigged_driver.use_zarashi)
				print("Rigged horses in field: ", horse_count)
				print("Orc drivers in field: ", orc_count)
				print("Zarashi drivers in field: ", zarashi_count)
				field_failed = field_failed or horse_count != 12 or orc_count != 2 or zarashi_count != 2 or not art.rigged_driver.use_zarashi
			if field_smoke and frostgate_course and not field_failed and saved == OK:
				set_process(false)
				capture_frostgate_yard()
			else:
				get_tree().quit(int(saved != OK or field_failed))
	elif career_full_smoke:
		if elapsed > 210.0:
			fail("The live career playtest did not return a published result.")
	elif smoke and not visual_smoke and float(snapshot.time) > 0.75 and float(snapshot.speed) > 1.0:
		print("Godot bridge smoke passed: real race time ", snapshot.time, ", speed ", snapshot.speed)
		get_tree().quit()
	elif smoke and elapsed > 25.0:
		fail("Godot bridge smoke timed out.")


func capture_frostgate_yard() -> void:
	var buildings := get_tree().get_nodes_in_group("northreach_buildings")
	var stable := buildings[0] as Node3D
	var hut := buildings[1] as Node3D
	var center := stable.global_position.lerp(hut.global_position, 0.45) + Vector3.UP * 2.5
	var preview := SubViewport.new()
	preview.size = Vector2i(1400, 850)
	preview.world_3d = get_viewport().world_3d
	preview.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(preview)
	var view := Camera3D.new()
	preview.add_child(view)
	view.global_position = center + stable.global_basis.z * 38.0 - stable.global_basis.x * 12.0 + Vector3.UP * 19.0
	view.look_at(center)
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var status := preview.get_texture().get_image().save_png("res://frostgate-stable-yard.png")
	preview.queue_free()
	get_tree().quit(int(status != OK))


func capture_path(resource_path: String) -> String:
	if not comic_outlines:
		resource_path = "res://no-outlines-" + resource_path.get_file()
	if art.use_rigged_horses:
		resource_path = "res://rigged-turnouts-" + resource_path.get_file()
	var folder := OS.get_environment("BNT_PROOF_CAPTURES")
	return folder.path_join(resource_path.get_file()) if not folder.is_empty() else resource_path


func read_packets() -> void:
	var bytes := bridge.get_available_bytes()
	if bytes <= 0:
		return
	var received := bridge.get_data(bytes)
	if received[0] != OK:
		return
	incoming += received[1].get_string_from_utf8()
	var newline := incoming.find("\n")
	while newline >= 0:
		var packet: Variant = JSON.parse_string(incoming.substr(0, newline))
		incoming = incoming.substr(newline + 1)
		if packet is Dictionary:
			if packet.get("type") == "course" and not course_ready:
				art.course(packet)
				frostgate_course = packet.get("venueStyle", "") == "frostgate" and bool(packet.get("closed", true))
				apply_venue_lighting(frostgate_course)
				art.set_outlines(frostgate_course and comic_outlines)
				track_label = String(packet.name)
				track_laps = int(packet.laps)
				course_ready = true
				if career_mode:
					career_action.disabled = false
				if asset_inspect:
					art.turnout.hide()
					frame_inspected_gate()
					meters.text = "Frostgate · Asset Inspector"
					instructions.text = "WASD  Fly    Q/E  Down/Up    Hold right mouse  Look    Wheel  Speed    Shift  Boost\nF  Frame gate    O  Outlines    Esc  Exit"
				if "--scenery-editor" in OS.get_cmdline_user_args():
					meters.text = "Frostgate · Scenery Editor"
					var editor := SceneryEditor.new()
					add_child(editor)
					editor.open(camera, art, packet)
					if smoke:
						get_tree().quit(int(not editor.check_round_trip()))
						return
					if smoke:
						print("Asset inspector loaded ", track_label, " · race idle, free camera framed")
						get_tree().quit()
				elif smoke:
					if career_continue_smoke:
						print("Loaded next course: ", track_label)
					start_race()
				elif venue_capture:
					start_race()
			elif packet.get("type") == "career":
				show_career_screen(packet)
			elif packet.get("type") == "career-error":
				career_action.text = career_action_label
				career_action.disabled = false
				endowment_detail.text = String(packet.message)
				endowment_detail.show()
			elif packet.get("type") == "pause-state":
				apply_race_pause(bool(packet.paused), float(packet.time))
			elif packet.get("type") == "state":
				snapshot = packet
				if field_mode:
					for rival in packet.racers:
						if not rivals.has(rival.id):
							var palette: Array = FIELD_PALETTES[rivals.size() % FIELD_PALETTES.size()]
							var outfit := ArenaArt.new()
							outfit.team_color = palette[0]
							outfit.trim_color = palette[1]
							outfit.use_t_pose_driver = art.use_driver_team_colors
							outfit.use_driver_team_colors = art.use_driver_team_colors
							outfit.use_rigged_horses = art.use_rigged_horses
							if outfit.use_rigged_horses:
								outfit.horse_coat = RIVAL_HORSE_COATS[rivals.size() % RIVAL_HORSE_COATS.size()]
								outfit.use_zarashi_driver = rivals.is_empty()
								outfit.use_orc_driver = rivals.size() % 2 == 1
							outfit.turnout.visible = false
							rivals[rival.id] = outfit
							add_child(outfit)
							outfit.set_outlines(frostgate_course and comic_outlines)
				if field_smoke and int(packet.ack) > last_ack:
					last_ack = int(packet.ack)
					if input_sent.has(last_ack) and float(packet.time) > 1.0:
						ack_times.append((Time.get_ticks_usec() - int(input_sent[last_ack])) / 1000.0)
					input_sent.erase(last_ack)
				var stamp := float(packet.sampleTime)
				if poses.is_empty() or stamp > float(poses.back().sampleTime):
					var now := Time.get_ticks_usec() / 1000000.0
					sample_clock_offset = minf(sample_clock_offset, now - stamp)
					poses.append(packet)
					if poses.size() > 24:
						poses.pop_front()
				if float(packet.wall) > 0:
					saw_wall = true
					wall_flash = 0.45
		newline = incoming.find("\n")


func _unhandled_key_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if event.physical_keycode == KEY_P and race_requested and not asset_inspect:
			if not pause_pending:
				pause_pending = true
				send_packet({"type": "pause", "paused": not race_paused})
			get_viewport().set_input_as_handled()
			return
		if event.physical_keycode == KEY_F and race_paused:
			free_camera = not free_camera
			if not free_camera:
				camera.global_transform = chase_transform
				Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			update_pause_hint()
			get_viewport().set_input_as_handled()
			return
	if asset_inspect and event is InputEventKey and event.pressed and not event.echo and event.physical_keycode == KEY_F:
		frame_inspected_gate()
		get_viewport().set_input_as_handled()
		return
	if frostgate_course and event is InputEventKey and event.pressed and not event.echo and event.physical_keycode == KEY_O:
		comic_outlines = not comic_outlines
		art.set_outlines(comic_outlines)
		for outfit in rivals.values():
			outfit.set_outlines(comic_outlines)
		get_viewport().set_input_as_handled()
		return
	if event.is_action_pressed("ui_accept") and not event.is_echo():
		if career_mode:
			choose_career_action()
		else:
			start_race()
	if event.is_action_pressed("ui_cancel"):
		get_tree().quit()


func _unhandled_input(event: InputEvent) -> void:
	if not (asset_inspect or free_camera) or not course_ready:
		return
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_RIGHT:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if event.pressed else Input.MOUSE_MODE_VISIBLE
		elif event.pressed and event.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
			var factor := 1.28 if event.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0 / 1.28
			inspection_speed = clampf(inspection_speed * factor, 0.75, 65.0)
	elif event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		camera.rotation.y -= event.relative.x * 0.0028
		camera.rotation.x = clampf(camera.rotation.x - event.relative.y * 0.0028, -1.54, 1.54)


func _notification(what: int) -> void:
	if (asset_inspect or free_camera) and what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func apply_race_pause(paused: bool, authority_time: float) -> void:
	pause_pending = false
	race_paused = paused
	if paused:
		if pause_smoke:
			pause_smoke_time = authority_time
			pause_smoke_started = elapsed
		chase_transform = camera.global_transform
		update_pause_hint()
	else:
		free_camera = false
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		camera.global_transform = chase_transform
		poses.clear()
		snapshot.clear()
		sample_clock_offset = INF
		last_display_time = -INF
		keyboard_steer = 0.0
	var mode := Node.PROCESS_MODE_DISABLED if paused else Node.PROCESS_MODE_INHERIT
	art.turnout.process_mode = mode
	art.dust.speed_scale = 0.0 if paused else 1.0
	for outfit in rivals.values():
		outfit.turnout.process_mode = mode
		outfit.dust.speed_scale = 0.0 if paused else 1.0


func update_pause_hint() -> void:
	instructions.text = "Paused   •   P  Resume     F  Free camera"
	if free_camera:
		instructions.text = "Paused   •   P  Resume     F  Chase view
WASD  Fly     Q/E  Down/Up     Right-drag  Look     Wheel  Speed     Shift  Boost"


func frame_inspected_gate() -> void:
	if not art.frostgate_mount:
		return
	var mount: Node3D = art.frostgate_mount
	camera.position = mount.to_global(Vector3(4.5, 7.7, -30.0))
	camera.look_at(mount.to_global(Vector3(0.0, 4.6, 0.0)))


func move_inspection_camera(delta: float) -> void:
	var strafe := float(Input.is_physical_key_pressed(KEY_D)) - float(Input.is_physical_key_pressed(KEY_A))
	var forward := float(Input.is_physical_key_pressed(KEY_W)) - float(Input.is_physical_key_pressed(KEY_S))
	var rise := float(Input.is_physical_key_pressed(KEY_E)) - float(Input.is_physical_key_pressed(KEY_Q))
	var movement := camera.global_basis.x * strafe - camera.global_basis.z * forward + Vector3.UP * rise
	var boost := 3.0 if Input.is_physical_key_pressed(KEY_SHIFT) else 1.0
	camera.global_position += movement.limit_length() * inspection_speed * boost * delta


func start_race() -> void:
	if not asset_inspect and course_ready and not race_requested:
		race_requested = true
		if career_mode:
			career_overlay.hide()
			hud_layer.show()
		send_packet({"type": "start"})


func send_controls() -> void:
	var steer := keyboard_steer
	var throttle := float(Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP))
	var brake := float(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN))
	var joypads := Input.get_connected_joypads()
	var controller_start := false
	var power_down := Input.is_physical_key_pressed(KEY_F)
	if not joypads.is_empty():
		var pad := joypads[0]
		var stick := Input.get_joy_axis(pad, JOY_AXIS_LEFT_X)
		if absf(stick) >= 0.14:
			var mapped := (stick - signf(stick) * 0.14) / 0.86
			if absf(mapped) > absf(steer):
				steer = -mapped
		throttle = maxf(throttle, Input.get_joy_axis(pad, JOY_AXIS_TRIGGER_RIGHT))
		brake = maxf(brake, Input.get_joy_axis(pad, JOY_AXIS_TRIGGER_LEFT))
		controller_start = Input.is_joy_button_pressed(pad, JOY_BUTTON_START)
		power_down = power_down or Input.is_joy_button_pressed(pad, JOY_BUTTON_Y)
	if controller_start and not controller_start_held:
		if career_mode and career_overlay.visible:
			choose_career_action()
		else:
			start_race()
	controller_start_held = controller_start
	if career_mode and power_down and not power_held and snapshot.get("phase") == "race":
		power_press += 1
	power_held = power_down
	if smoke:
		throttle = 1.0
	if lap_smoke and not snapshot.is_empty():
		steer = 1.0
		if saw_wall:
			var curvature := maxf(absf(float(snapshot.curve)), absf(float(snapshot.nextCurve)))
			var target_speed := 14.0 if curvature > 0.003 else 25.0
			var speed := float(snapshot.speed)
			steer = clampf(float(snapshot.curve) * speed * 0.65 - float(snapshot.angle) * 2.5
				- float(snapshot.offset) * 0.095, -1.0, 1.0)
			throttle = clampf((target_speed - speed) * 0.26, 0.0, 1.0)
			brake = clampf((speed - target_speed) * 0.14, 0.0, 0.45)
	if (field_smoke or career_full_smoke) and not snapshot.is_empty():
		var curvature := maxf(absf(float(snapshot.curve)), absf(float(snapshot.nextCurve)))
		var target_speed := 19.0 if curvature > 0.003 else 32.0
		var speed := float(snapshot.speed)
		steer = clampf(float(snapshot.curve) * speed * 0.65 - float(snapshot.angle) * 2.5
			- float(snapshot.offset) * 0.075, -1.0, 1.0)
		throttle = clampf((target_speed - speed) * 0.30, 0.0, 1.0)
		brake = clampf((speed - target_speed) * 0.14, 0.0, 0.45)
	if field_smoke:
		input_sequence += 1
		input_sent[input_sequence] = Time.get_ticks_usec()
		input_sent.erase(input_sequence - 256)
	send_packet({"type": "input", "steer": steer, "throttle": throttle, "brake": brake,
		"sequence": input_sequence, "abilityPress": power_press})


func send_packet(packet: Dictionary) -> void:
	bridge.put_data((JSON.stringify(packet) + "\n").to_utf8_buffer())


func present_race(delta: float) -> void:
	# Sample a continuously advancing clock. Packet arrival never restarts interpolation.
	var now_us := Time.get_ticks_usec()
	var render_time := now_us / 1000000.0 - sample_clock_offset - PRESENTATION_BUFFER
	render_time = maxf(render_time, last_display_time)
	last_display_time = render_time
	while poses.size() > 2 and float(poses[1].sampleTime) <= render_time:
		poses.pop_front()
	var a := poses[0]
	var b := poses[1] if poses.size() > 1 else a
	var span := float(b.sampleTime) - float(a.sampleTime)
	var blend := clampf((render_time - float(a.sampleTime)) / span, 0.0, 1.0) if span > 0.0 else 0.0
	var target := art.point([a.x, a.y, a.z]).lerp(art.point([b.x, b.y, b.z]), blend)
	var heading := lerp_angle(atan2(float(a.dx), float(a.dz)), atan2(float(b.dx), float(b.dz)), blend)
	var speed := lerpf(float(a.speed), float(b.speed), blend)
	var pose_angle := lerpf(float(a.angle), float(b.angle), blend)
	art.turnout.position = target
	art.turnout.basis = turnout_basis(a, b, blend, heading)
	camera_heading = lerp_angle(camera_heading, heading, 1.0 - exp(-12.0 * delta)) if camera_ready else heading
	camera_ready = true
	var forward := Vector3(sin(camera_heading), 0, cos(camera_heading))
	camera.position = target - forward * 9.5 + Vector3.UP * 4.45
	camera.look_at(target + forward * 6.1 + Vector3.UP * 1.25)
	art.animate(delta, speed, clampf(pose_angle * 2.0, -1.0, 1.0),
		not snapshot.finished and not snapshot.wrecked)
	if field_mode:
		present_rivals(a.racers, b.racers, blend, delta)
	if visual_smoke and snapshot.phase == "race":
		if render_time > float(poses.back().sampleTime):
			buffer_underruns += 1
		if speed > 8.0 and absf(float(b.curve)) < 0.001 and float(b.wall) == 0.0:
			if straight_pose_us > 0:
				var travelled := target.distance_to(straight_pose)
				var expected := speed * (now_us - straight_pose_us) / 1000000.0
				if expected > 0.0:
					straight_motion.append(absf(travelled - expected) / expected)
			straight_pose = target
			straight_pose_us = now_us
		else:
			straight_pose_us = 0
	var phase: String = snapshot.phase
	meters.text = "%s    •    LAP %d / %d    •    %.2f s    •    PACE %d" % [
		track_label.to_upper(), mini(track_laps, int(snapshot.lap) + 1), track_laps,
		float(snapshot.time), ArenaArt.pace_percent(speed) if art.use_rigged_horses else roundi(speed * 2.4)]
	if art.use_rigged_horses:
		meters.text += "%    •    " + str(art.race_horses[0].player.assigned_animation).to_upper()
	if field_mode:
		meters.text += "    •    %d TURNOUTS" % (rivals.size() + 1)
	var result_status := String(snapshot.get("resultStatus", ""))
	if career_mode and result_status.begins_with("Result not saved:"):
		instructions.text = result_status + "  •  Reopen to retry the event"
	elif snapshot.finished:
		instructions.text = "Finishing and saving the official result…" if career_mode else "Race complete  •  Close and reopen to run again"
	elif snapshot.wrecked:
		instructions.text = "Turnout wrecked  •  Close and reopen to run again"
	elif phase == "intro":
		instructions.text = "Enter or controller Start  •  To the gate"
	elif phase == "countdown":
		instructions.text = "At the gate  •  P   Pause"
	else:
		instructions.text = "W/S or RT/LT   Drive / brake     A/D or left stick   Steer     P   Pause     Esc   Exit"
		if frostgate_course:
			instructions.text += "     O   Outlines"
		if career_mode and bool(snapshot.get("powerReady", false)):
			instructions.text += "     F or Y   Active Power"
		if wall_flash > 0.0:
			instructions.text = "Wall contact  •  Chariot condition %.0f" % float(snapshot.condition)


func turnout_basis(a: Dictionary, b: Dictionary, blend: float, heading: float) -> Basis:
	var up := Vector3(lerpf(float(a.get("upX", 0)), float(b.get("upX", 0)), blend),
		1.0, lerpf(float(a.get("upZ", 0)), float(b.get("upZ", 0)), blend)).normalized()
	var right := up.cross(Vector3(sin(heading), 0, cos(heading))).normalized()
	return Basis(right, up, right.cross(up))


func present_rivals(from: Array, to: Array, blend: float, delta: float) -> void:
	# The authority keeps the same grid order for the lifetime of this race.
	for i in mini(from.size(), to.size()):
		var a: Dictionary = from[i]
		var b: Dictionary = to[i]
		if a.id != b.id or not rivals.has(b.id):
			continue
		var outfit: Node3D = rivals[b.id]
		outfit.turnout.visible = true
		outfit.turnout.position = art.point([a.x, a.y, a.z]).lerp(art.point([b.x, b.y, b.z]), blend)
		var heading := lerp_angle(atan2(float(a.dx), float(a.dz)),
			atan2(float(b.dx), float(b.dz)), blend)
		outfit.turnout.basis = turnout_basis(a, b, blend, heading)
		var speed := lerpf(float(a.speed), float(b.speed), blend)
		var lean := clampf(lerpf(float(a.angle), float(b.angle), blend) * 2.0, -1.0, 1.0)
		outfit.animate(delta, speed, lean, not b.finished and not b.wrecked)


func build_hud() -> void:
	add_child(hud_layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(32, 28)
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#26191a")
	style.border_color = Color("#d6ad61")
	style.set_border_width_all(2)
	style.set_content_margin_all(14.0)
	panel.add_theme_stylebox_override("panel", style)
	hud_layer.add_child(panel)
	var column := VBoxContainer.new()
	panel.add_child(column)
	meters.add_theme_font_size_override("font_size", 29)
	meters.add_theme_color_override("font_color", Color("#ffe1a1"))
	column.add_child(meters)
	instructions.add_theme_font_size_override("font_size", 21)
	column.add_child(instructions)
	meters.text = "BLOOD AND THUNDER"
	instructions.text = "Connecting to Arcade…"


func build_career_screen() -> void:
	career_overlay.layer = 8
	add_child(career_overlay)
	var backdrop := ColorRect.new()
	backdrop.color = Color("#150f16eb")
	career_overlay.add_child(backdrop)
	backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var center := CenterContainer.new()
	career_overlay.add_child(center)
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var panel := PanelContainer.new()
	var frame := StyleBoxFlat.new()
	frame.bg_color = Color("#2b1821")
	frame.border_color = Color("#bc9053")
	frame.set_border_width_all(3)
	frame.set_content_margin_all(46)
	frame.set_corner_radius_all(9)
	panel.add_theme_stylebox_override("panel", frame)
	center.add_child(panel)
	var content := VBoxContainer.new()
	content.custom_minimum_size.x = 1000
	content.add_theme_constant_override("separation", 22)
	panel.add_child(content)
	career_title.add_theme_font_size_override("font_size", 46)
	career_title.add_theme_color_override("font_color", Color("#edc681"))
	content.add_child(career_title)
	career_body.bbcode_enabled = true
	career_body.fit_content = true
	career_body.scroll_active = false
	career_body.add_theme_font_size_override("normal_font_size", 26)
	career_body.add_theme_font_size_override("bold_font_size", 26)
	content.add_child(career_body)
	endowment_select.custom_minimum_size.y = 56
	endowment_select.add_theme_font_size_override("font_size", 25)
	endowment_select.item_selected.connect(func(index: int):
		endowment_detail.text = String(endowment_choices[index - 1].description) if index > 0 else ""
		career_action.disabled = index <= 0
		if index > 0:
			career_action.grab_focus())
	content.add_child(endowment_select)
	endowment_detail.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	endowment_detail.add_theme_font_size_override("font_size", 22)
	content.add_child(endowment_detail)
	endowment_select.hide()
	endowment_detail.hide()
	career_action.custom_minimum_size = Vector2(260, 62)
	career_action.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	career_action.add_theme_font_size_override("font_size", 25)
	var button_style := StyleBoxFlat.new()
	button_style.bg_color = Color("#702b40")
	button_style.border_color = Color("#bc9053")
	button_style.set_border_width_all(2)
	button_style.set_corner_radius_all(5)
	career_action.add_theme_stylebox_override("normal", button_style)
	var hover := button_style.duplicate() as StyleBoxFlat
	hover.bg_color = Color("#914259")
	career_action.add_theme_stylebox_override("hover", hover)
	career_action.disabled = true
	career_action.pressed.connect(choose_career_action)
	content.add_child(career_action)
	career_title.text = "Career playtest"
	career_body.text = "Opening the disposable stable…"
	career_action.text = "Enter Race"


func choose_career_action() -> void:
	if career_action.disabled:
		return
	if not career_result:
		start_race()
	elif career_next or not career_series_action.is_empty():
		career_action.disabled = true
		career_action.text = "Preparing…" if career_next else "Recording…"
		if career_series_action == "finish-rivals":
			career_action.text = "Finishing rivals’ races…"
		var reward := ""
		if endowment_select.selected > 0 and not endowment_choices.is_empty():
			reward = String(endowment_choices[endowment_select.selected - 1].id)
		if career_next:
			send_packet({"type": "next", "rewardId": reward})
		else:
			send_packet({"type": "series-action", "action": career_series_action, "rewardId": reward})
	else:
		get_tree().quit()


func reset_career_race() -> void:
	for rival in rivals.values():
		rival.queue_free()
	rivals.clear()
	art.queue_free()
	art = ArenaArt.new()
	add_child(art)
	course_ready = false
	race_requested = false
	camera_ready = false
	poses.clear()
	snapshot = {}
	sample_clock_offset = INF
	last_display_time = -INF
	wall_flash = 0.0
	saw_wall = false
	elapsed = 0.0
	keyboard_steer = 0.0
	power_press = 0


func condition_summary(record: Dictionary) -> String:
	var beasts: Array[String] = []
	for condition in record.beasts:
		beasts.append("%.0f%%" % float(condition))
	return "Your turnout    Driver %.0f%%    Chariot %.0f%%    Beasts %s" % [
		float(record.driver), float(record.chariot), " / ".join(beasts)]


func show_career_screen(packet: Dictionary) -> void:
	if career_result and packet.screen == "ready":
		reset_career_race()
	career_received = true
	hud_layer.hide()
	career_result = packet.screen in ["result", "settled"]
	career_next = bool(packet.get("canContinue", false))
	career_series_action = String(packet.get("seriesAction", ""))
	endowment_choices = packet.get("choices", [])
	endowment_select.clear()
	endowment_select.hide()
	endowment_detail.hide()
	career_title.text = "Official result" if career_result else String(packet.get("series", "Intro Series"))
	career_body.clear()
	if packet.screen == "settled":
		career_title.text = "Series settled"
		career_body.add_text("%s\nPlacement %d  •  %d starts\n\n" % [
			packet.series, int(packet.placement), int(packet.starts)])
		career_body.add_text("Prize and bonus Gold    %d\nNet treasury change for the Series    %+d Gold\nReputation earned    %d\nCurrent treasury    %d Gold" % [
			int(packet.prizeGold), int(packet.netGold), int(packet.reputation), int(packet.treasury)])
		if not String(packet.bonus).is_empty():
			career_body.add_text("\nLegacy Reward    " + String(packet.bonus))
		endowment_choices = packet.get("entries", [])
		career_next = not endowment_choices.is_empty()
		career_action.text = "Close Playtest"
		career_action.disabled = false
		if not String(packet.get("entryBlock", "")).is_empty():
			career_body.add_text("\n\nEntry blocked    " + String(packet.entryBlock))
		if career_series_action == "repair":
			career_body.add_text("\n%s integrity    %.0f%% → 100%%" % [packet.repair.name, float(packet.repair.integrity)])
			career_action.text = "Repair %s for %d Gold" % [packet.repair.name, int(packet.repair.cost)]
		if career_next:
			career_body.add_text("\n\nChoose a local Series to enter with your current turnout.")
			career_action.text = "Enter Series"
			endowment_select.add_item("Choose a local Series")
			for entry in endowment_choices:
				endowment_select.add_item(String(entry.name))
			endowment_select.select(0)
			endowment_detail.text = ""
			endowment_select.show()
			endowment_detail.show()
			career_action.disabled = true
			endowment_select.grab_focus()
		career_action_label = career_action.text
		career_overlay.show()
		if series_smoke == "repair" and career_series_action == "repair":
			choose_career_action()
		elif career_continue_smoke and career_next:
			endowment_select.select(1)
			career_action.disabled = false
			choose_career_action()
		elif smoke:
			print("Series receipt shown; treasury ", packet.treasury, ", reward ", packet.bonus)
			get_tree().quit()
		return
	if career_result:
		career_body.push_bold()
		career_body.add_text("Standings after Race %d\n" % int(packet.completedRaces))
		career_body.pop()
		for row in packet.rows:
			var time_text := "—" if row.time == null else "%.2f s" % float(row.time)
			var place_text := "—" if row.place == null else "%d." % int(row.place)
			if row.player:
				career_body.push_color(Color("#ffd88e"))
			career_body.add_text("%s  %s    %s    %s    %d pts\n" % [
				place_text, row.name, row.status, time_text, int(row.points)])
			if row.player:
				career_body.pop()
		career_body.add_text("\n" + condition_summary(packet.condition) + "\n")
		if career_next:
			career_body.add_text("\nNext event    %s\n%s" % [packet.event, packet.venue])
			if not String(packet.get("startBlock", "")).is_empty():
				career_body.add_text("\nTurnout ineligible    " + String(packet.startBlock)
					+ "\nChoose a treatment or repair if offered. If still ineligible at the start, your turnout is withdrawn.")
			career_action.text = "Prepare Race %d" % int(packet.raceNumber)
		elif career_series_action == "finish-rivals":
			career_body.add_text("\nYour turnout was withdrawn.\n" + String(packet.withdrawal)
				+ "\nFinish the remaining races to reach official settlement.")
			career_action.text = "Finish Rivals’ Races"
		elif career_series_action == "settle":
			career_body.add_text("\nGold due at settlement    %d\nSettle once to apply official awards, payroll and recovery." % int(packet.settlement.due))
			career_action.text = "Settle Series"
		elif career_series_action == "legacy":
			career_title.text = "Choose a Legacy Reward"
			career_body.add_text("\nSeries settled    %d Gold credited  •  %d Gold paid toward wages\nCurrent treasury    %d Gold" % [
				int(packet.settlement.income), int(packet.settlement.wagesPaid), int(packet.settlement.treasury)])
			career_action.text = "Claim Legacy Reward"
		else:
			career_body.add_text("\n%s" % ("Series complete" if packet.phase == "SETTLEMENT_PENDING" else "No further playable event"))
			career_action.text = "Close Playtest"
		career_action.disabled = false
		if not endowment_choices.is_empty():
			endowment_select.add_item("Choose a Legacy Reward" if career_series_action == "legacy" else "Choose an Endowment")
			for choice in endowment_choices:
				endowment_select.add_item(String(choice.name))
			endowment_select.select(0)
			endowment_detail.text = ""
			endowment_select.show()
			endowment_detail.show()
			career_action.disabled = true
			endowment_select.grab_focus()
		career_action_label = career_action.text
		if not series_smoke.is_empty() and series_smoke == career_series_action:
			if series_smoke == "legacy":
				for i in endowment_choices.size():
					if endowment_choices[i].id == "completion-gold":
						endowment_select.select(i + 1)
						career_action.disabled = false
						break
			choose_career_action()
		elif career_continue_smoke and career_next:
			if not endowment_choices.is_empty():
				endowment_select.select(1)
				career_action.disabled = false
			choose_career_action()
		elif smoke:
			print("Career result screen: ", packet.rows.size(), " finishers; action ", career_series_action)
			get_tree().quit()
	else:
		career_body.add_text("Race %d at %s  •  %d turnouts\n\n" % [
			int(packet.get("raceNumber", 1)), packet.venue, int(packet.field)])
		career_body.add_text(condition_summary(packet.condition)
			+ "\n\nPress Enter or controller Start to race. Closing mid-race restarts the event.")
		career_action.text = "Enter Race"
		career_action_label = career_action.text
		career_action.disabled = not course_ready
	career_overlay.show()


func fail(message: String) -> void:
	instructions.text = message
	if career_mode:
		career_body.text = message
	push_error(message)
	if smoke:
		get_tree().quit(1)
