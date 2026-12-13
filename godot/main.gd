extends Node3D

signal leave_requested
signal ledger_ready(digest: String)
signal quit_requested
signal spectator_view(view: Dictionary)

const ArenaArt = preload("res://arena_art.gd")
const RaceClient = preload("res://race/race_client.gd")
const SceneryEditor = preload("res://scenery_editor.gd")
const RaceUI = preload("res://ui/race_ui.gd")
const RaceSound = preload("res://audio/race_sound.gd")
const Palette = preload("res://ui/race_theme.gd")
const DrivingVisuals := preload("res://race/driving_visuals.gd")
const LookEffects := preload("res://race/look_effects.gd")
const IncidentVisuals := preload("res://race/incident_visuals.gd")
const Circumstances := preload("res://race/circumstances.gd")
const CircumstanceVisuals := preload("res://race/circumstance_visuals.gd")
const Cooldown = preload("res://race/cooldown.gd")
const SpectatorDirector = preload("res://race/spectator_director.gd")
const BroadcastDirector = preload("res://race/broadcast_director.gd")
const PRESENTATION_BUFFER := 0.080
## Race seconds a spectator view stays behind the newest frame, per unit of replay speed.
const SPECTATOR_LAG := 0.07
const RIVAL_HORSE_COATS := [-1, 1, 2, 3, -1]
const FIELD_PALETTES := [
	["#244b91", "#a3c0d3"], ["#346844", "#f0c76c"], ["#693583", "#ded0aa"],
	["#ad582b", "#eadf9a"], ["#226d77", "#c5dbd5"],
]
const BUTTONS := {
	KEY_Q: "ramL", KEY_E: "ramR", KEY_Z: "wpnL", KEY_C: "wpnR", KEY_F: "ability",
	KEY_H: "item", KEY_X: "item", KEY_TAB: "abCycle",
}
const PAD_BUTTONS := {
	JOY_BUTTON_LEFT_SHOULDER: "ramL", JOY_BUTTON_RIGHT_SHOULDER: "ramR",
	JOY_BUTTON_X: "wpnL", JOY_BUTTON_B: "wpnR", JOY_BUTTON_Y: "ability",
	JOY_BUTTON_DPAD_LEFT: "abCycle", JOY_BUTTON_DPAD_RIGHT: "item",
}

var config: Dictionary = {}
var race_id := ""
var seed_value := 101
var ledger_dir := ""
var embedded := false
var autoplay := false
var replay_mode := false
var replay_focus := ""
var replay_collapse_view := false
var spectator := false
var spectator_follow: Variant
var spectator_speed := 1
var spectator_camera := 0
var spectator_target: Variant
var spectator_frame: Dictionary = {}
var spectator_events: Array = []
var spectator_intro := 0.0
var spectator_publish := 0.0
var spectator_finished := false
var spectator_clock := -INF
## False draws only the newest frame, as before 2026-12-11 (spectator_motion_check compares).
var spectator_smoothing := true
var chase_director: SpectatorDirector
var broadcast_director: BroadcastDirector
var shot_look := Vector3.ZERO
var shot_tag_time := 0.0
var shot_kind := ""
var incident_visuals := IncidentVisuals.new()
var circumstance_visuals: CircumstanceVisuals
var driving_visuals: DrivingVisuals
var draft_amount := 0.0
var skid_shake := 0.0
var incident_shake := 0.0
var incident_clock := 0.0
var result_saved := false
var retry_action: Callable
var client := RaceClient.new()
var _course_ready := false
var _terminal := ""
var _failing := false
var _art_ready := false
var _headless_fast := false
var _test_races := 0
var _test_crash := false
var _test_pid := -1

var poses: Array[Dictionary] = []
var snapshot: Dictionary = {}
var sample_clock_offset := INF
var last_display_time := -INF
var camera_heading := 0.0
var camera_ready := false
var rivals: Dictionary = {}
var race_paused := false
var free_camera := false
var grunjho_playtest := false
var grunjho_profile := false
var ram_playtest := false
var ram_profile := false
var chase_transform := Transform3D.IDENTITY
var inspection_speed := 8.0
var frostgate_course := false
var comic_outlines := true
var asset_inspect := false
var course_data: TrackData
var turnout_names: Dictionary = {}
var player_id: Variant
var finish_places: Dictionary = {}
var live_finish_order: Array = []

var art: ArenaArt
var camera := Camera3D.new()
var look_effects := LookEffects.new()
var race_ui := RaceUI.new()
var race_sound := RaceSound.new()
var cooldown: Cooldown
# The existing live-scene check reads the results table and its authoritative rows.
var finish_list: Control:
	get:
		return race_ui.table
var error_layer := CanvasLayer.new()
var error_message := Label.new()
var retry_button: Button
var atmosphere := Environment.new()
var sky_paint := ProceduralSkyMaterial.new()
var sun := DirectionalLight3D.new()


func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	autoplay = autoplay or "--seam-autoplay" in args
	_test_races = 2 if "--two-races-check" in args else 0
	_test_crash = "--crash-check" in args
	_headless_fast = DisplayServer.get_name() == "headless" and (_test_crash or _test_races > 0)
	Engine.max_fps = 0 if _headless_fast else 60
	comic_outlines = "--no-outlines" not in args
	asset_inspect = "--asset-inspect" in args
	grunjho_playtest = config.is_empty() and "--grunjho-playtest" in args
	race_ui.offer_free_camera = grunjho_playtest
	race_ui.free_camera_requested.connect(toggle_grunjho_camera)
	client.frostgate_preview = config.is_empty() and ("--frostgate-preview" in args or grunjho_playtest)
	ram_playtest = config.is_empty() and "--ram-playtest" in args
	if ram_playtest:
		client.frostgate_preview = true
		race_ui.offer_free_camera = true
		AudioServer.set_bus_mute(0, true)
	if config.is_empty():
		var preview := client.frostgate_preview
		var track := "oval" if preview else _argument(args, "--track=", "short-oval")
		var style := _argument(args, "--venue=", "N2-wild")
		var venue := style.get_slice("-", 0)
		var setting := _argument(args, "--setting=", style.get_slice("-", 1) if "-" in style else "wild")
		var format := "Combat" if track.begins_with("arena-") else "Pure"
		config = {"kind": "fixture", "opts": {"track": track, "laps": 3 if grunjho_playtest else 1, "format": format,
			"venue": venue, "setting": setting, "tod": _argument(args, "--tod=", ""),
			"surface": _argument(args, "--surface=", ""),
			"autopilot": autoplay or _test_races > 0, "pick": {"format": format, "difficulty": "easy", "species": _argument(args, "--species=", "B01")}}}
		if ram_playtest:
			config.opts.laps = 3
		var demo_seed := _argument(args, "--incident-demo=", "")
		if demo_seed.is_valid_int():
			seed_value = int(demo_seed)
			autoplay = true
			config.opts = {"track": "oval", "laps": 2, "format": "Combat", "autopilot": true,
				"incidents": true, "grudge": 3, "meters": {"wear": 70, "strain": 70, "fatigue": 70}}
		if "--den-demo" in args:
			var demo := FileAccess.open("res://replays/den-spectator.jsonl", FileAccess.READ)
			demo.get_line()
			var packet: Dictionary = JSON.parse_string(demo.get_line())
			config = packet.config
			seed_value = int(packet.seed)
			spectator_follow = config.get("follow", config.packet.display.entries[0].id)
	if race_id.is_empty():
		race_id = "race-%d" % Time.get_ticks_usec()
	spectator = bool(config.get("spectator", false))
	client.followed_id = spectator_follow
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
	camera.fov = 57
	camera.far = 950
	camera.current = true
	add_child(camera)
	camera.add_child(look_effects)
	look_effects.hide()
	add_child(race_sound)
	add_child(incident_visuals)
	add_child(race_ui)
	if not replay_mode:
		race_ui.start_requested.connect(client.start)
		race_ui.pause_requested.connect(client.pause)
		race_ui.end_requested.connect(client.end_race)
	race_ui.continue_requested.connect(_return_to_stable)
	race_ui.exit_requested.connect(_return_to_stable)
	race_ui.retry_requested.connect(_retry)
	race_ui.click.connect(race_sound.click)
	race_ui.look_effects_changed.connect(look_effects.set_enabled)
	race_ui.volume_changed.connect(race_sound.set_volume)
	build_error_panel()
	client.prepared.connect(_prepare_course)
	client.driver_frame.connect(_apply_driver_frame)
	client.sampled.connect(_receive_pose)
	client.race_event.connect(_receive_event)
	client.pause_changed.connect(apply_race_pause)
	client.finished.connect(_finished)
	client.submitted.connect(_submitted)
	client.failed.connect(show_error)
	add_child(client)
	if not replay_mode:
		_launch()


func _argument(args: PackedStringArray, prefix: String, fallback: String) -> String:
	for arg in args:
		if arg.begins_with(prefix):
			return arg.trim_prefix(prefix)
	return fallback


func _launch() -> void:
	_failing = false
	_course_ready = false
	_terminal = ""
	result_saved = false
	poses.clear()
	snapshot = {}
	sample_clock_offset = INF
	last_display_time = -INF
	camera_ready = false
	free_camera = false
	race_paused = false
	cooldown = null
	race_sound.reset()
	error_layer.hide()
	look_effects.hide()
	finish_places.clear()
	incident_shake = 0.0
	skid_shake = 0.0
	draft_amount = 0.0
	incident_visuals.hide()
	if is_instance_valid(driving_visuals):
		driving_visuals.free()
	if is_instance_valid(circumstance_visuals):
		circumstance_visuals.free()
	live_finish_order = []
	race_ui.loading()
	spectator_frame = {}
	spectator_events.clear()
	spectator_intro = 1.8
	spectator_publish = 0.0
	spectator_finished = false
	spectator_clock = -INF
	shot_kind = ""
	var executable := OS.get_environment("BNT_PROTOCOL_NODE") if OS.has_environment("BNT_PROTOCOL_NODE") else "node"
	client.launch(race_id, seed_value, config, ledger_dir, executable)


func _prepare_course(course: TrackData, field: Array) -> void:
	if _art_ready:
		art.queue_free()
		for outfit in rivals.values():
			outfit.queue_free()
		rivals.clear()
	art = ArenaArt.new()
	var player: Dictionary
	turnout_names.clear()
	for entrant: Dictionary in client.race_ready.field:
		turnout_names[entrant.id] = str(entrant.name)
	for entrant in field:
		if entrant.player or (spectator and entrant.id == client.followed_id):
			player = entrant
	player_id = player.id
	_configure_turnout(art, player, -1)
	add_child(art)
	art.configure_driver_protocol(client.race_ready, player.id)
	_art_ready = true
	course_data = course
	frostgate_course = course.frostgate
	var kit := VenueKit.get_kit(course.venue_key)
	kit.light(atmosphere, sun, course.time_of_day)
	look_effects.set_enabled(preload("res://race/visual_settings.gd").look_effects())
	art.course(course, kit, client.actual_seed)
	incident_visuals.reset(course, art.imported_chariot.wheels[1] if art.imported_chariot != null else null)
	incident_visuals.show()
	art.set_outlines(frostgate_course and comic_outlines)
	for entrant in field:
		if entrant.id == player_id:
			continue
		var outfit := ArenaArt.new()
		var index := rivals.size()
		_configure_turnout(outfit, entrant, index)
		rivals[entrant.id] = outfit
		add_child(outfit)
		outfit.configure_driver_protocol(client.race_ready, entrant.id)
		outfit.set_outlines(frostgate_course and comic_outlines)
		outfit.turnout.hide()
	_course_ready = true
	var forward := Vector3(-course.start_normal.z, 0, course.start_normal.x)
	camera.position = course.start - forward * 11.0 + Vector3.UP * 5.2
	camera.look_at(course.start + Vector3.UP * 1.5)
	art.turnout.hide()
	var circumstance_ids := Circumstances.ids_for(config, client.race_ready)
	if VenueKit.is_cavern(client.race_ready.venue) or course.time_of_day == "cavern":
		circumstance_ids.clear()
	circumstance_visuals = CircumstanceVisuals.new()
	circumstance_visuals.name = "Race Circumstances"
	add_child(circumstance_visuals)
	circumstance_visuals.build(circumstance_ids, client.race_ready, course, art, rivals, atmosphere, sun)
	kit.configure_look(look_effects, course.time_of_day, atmosphere.fog_depth_end)
	driving_visuals = DrivingVisuals.new()
	add_child(driving_visuals)
	driving_visuals.build(course, player_id, circumstance_visuals)
	camera.fov = 57.0
	if spectator:
		chase_director = SpectatorDirector.new(player_id)
		var stands: Array = []
		if art.venue_dressing:
			for row in art.venue_dressing.records:
				if String(row.key).begins_with("stand:"):
					var nearest := course.nearest_point(Vector2(row.position.x, row.position.z))
					stands.append({"s": nearest.x, "side": signf(nearest.y), "radius": row.radius})
		var ground := Callable(art.track_builder, "ground_height") if art.track_builder else Callable()
		broadcast_director = BroadcastDirector.new(course, client.race_ready, player_id, ground, stands)
		race_ui.hud.setup(client.race_ready, course, player_id)
		race_ui.hud.set_spectator_camera(spectator_camera == 0)
		race_ui.close()
	else:
		race_ui.intro(client.race_ready, course, config)
	race_ui.hud.set_circumstances(circumstance_ids)
	race_sound.setup(client.race_ready, camera, Circumstances.CROWD in circumstance_ids,
		player_id if spectator else null)
	if asset_inspect:
		frame_inspected_gate()
		race_ui.inspection()
	if "--scenery-editor" in OS.get_cmdline_user_args():
		var editor := SceneryEditor.new()
		add_child(editor)
		if frostgate_course:
			editor.open(camera, art, course)
		elif art.venue_dressing:
			editor.open_venue(camera, art.venue_dressing)
	# The protocol exposes real grid positions in the first start frame. Hold that
	# frame for the intro before sending any steps or opening the live market.
	if not replay_mode and (spectator or autoplay or _test_races > 0 or _test_crash):
		client.start()


func _apply_driver_frame(frame: Dictionary, acknowledged_controls: Dictionary) -> void:
	if not _course_ready:
		return
	if spectator:
		spectator_frame = frame
		spectator_events.append_array(frame.events)
	art.apply_driver_frame(frame, acknowledged_controls)
	incident_visuals.bind(frame)
	circumstance_visuals.bind(frame, player_id)
	driving_visuals.bind(frame, art, rivals)
	for racer: Dictionary in frame.racers:
		if racer.id == player_id:
			draft_amount = float(racer.get("draft", 0.0)) if frame.state == "race" else 0.0
			skid_shake = clampf(float(racer.get("skid", 0.0)) - 1.2, 0.0, 4.0) * 0.045 if frame.state == "race" else 0.0
		var outfit: ArenaArt = art if racer.id == player_id else rivals.get(racer.id)
		if outfit:
			outfit.set_incident(racer, float(frame.step) / 120.0)
			outfit.set_supply(racer.get("supply"))
	for outfit in rivals.values():
		outfit.apply_driver_frame(frame)
	var gait: String = art.gait_label()
	if race_ui.screen == "intro" and frame.state == "countdown":
		race_ui.close()
	if not asset_inspect:
		race_ui.hud.bind(frame, gait)
		if not spectator or spectator_intro <= 0.0:
			race_sound.bind(frame, gait)
	if not client.result.is_empty():
		return
	if frame.has("finishOrder"):
		var order: Array = frame.finishOrder
		if order == live_finish_order:
			return
		live_finish_order = order
		finish_places.clear()
		for index in order.size():
			finish_places[index + 1] = {"id": order[index]}
	else:
		for event: Dictionary in frame.events:
			if event.type == "finish":
				finish_places[int(event.place)] = {"id": event.r}


func _configure_turnout(outfit: Node, entrant: Dictionary, index: int) -> void:
	var args := OS.get_cmdline_user_args()
	outfit.use_rigged_horses = true
	# Beast model by species: B05 Racing Ram and B06 Grun'Jho have their own rigs; every other
	# species without a model yet falls back to the rigged horse (prototype B).
	var species := str(entrant.get("species", "B01"))
	if "--beast-log" in args:
		print("BEAST ", entrant.get("id"), " ", species)
	outfit.use_ram_pair = ram_playtest or species == "B05"
	outfit.use_grunjho_pair = not outfit.use_ram_pair and ((grunjho_playtest and index < 0) or species == "B06")
	outfit.use_t_pose_driver = true
	outfit.use_driver_team_colors = "--t-pose-driver" not in args
	outfit.use_zarashi_driver = outfit.use_rigged_horses and index <= 0
	outfit.use_orc_driver = outfit.use_rigged_horses and index > 0 and index % 2 == 1
	var palette: Array = FIELD_PALETTES[index % FIELD_PALETTES.size()] if index >= 0 else [outfit.team_color, outfit.trim_color]
	if not entrant.colors.is_empty():
		palette = entrant.colors
	outfit.team_color = palette[0]
	outfit.trim_color = palette[1]
	outfit.horse_coat = 0 if index < 0 else RIVAL_HORSE_COATS[index % RIVAL_HORSE_COATS.size()]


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
	var pads := Input.get_connected_joypads()
	var pad := pads[0] if not pads.is_empty() else -1
	if free_camera or (asset_inspect and _course_ready):
		move_inspection_camera(delta)
	if not _course_ready or _failing or asset_inspect:
		return
	if spectator:
		_process_spectator(delta)
		return
	if _test_crash and _test_pid < 0 and client.state == "race":
		_test_pid = client.transport.pid
		OS.kill(_test_pid)
	if cooldown:
		cooldown.step(delta)
		follow_camera(art.turnout.position, cooldown_heading(), delta)
		if not free_camera:
			camera.fov = lerpf(camera.fov, 57.0, 1.0 - exp(-delta * 4.0))
	elif not race_paused and not poses.is_empty():
		present_race(delta)
	if not race_paused:
		incident_visuals.advance(delta)
		driving_visuals.advance(delta, camera.global_position)
		var heading := art.turnout.global_basis.z if art.turnout.visible else course_data.tangent(course_data.start_s)
		var target := art.turnout.global_position if art.turnout.visible else course_data.start
		if rivals.has(replay_focus) and not replay_focus.is_empty():
			target = rivals[replay_focus].turnout.global_position
			heading = rivals[replay_focus].turnout.global_basis.z
		circumstance_visuals.advance(delta, target, heading)
	if not replay_mode:
		client.tick(0.25 if _headless_fast else delta, _controls(pad))


func _controls(pad: int) -> Dictionary:
	var steer := float(Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT))
	steer -= float(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT))
	var throttle := float(Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP))
	var brake := float(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN))
	var whip := Input.is_physical_key_pressed(KEY_SPACE)
	var hold_left := Input.is_physical_key_pressed(KEY_Z)
	var hold_right := Input.is_physical_key_pressed(KEY_C)
	if pad >= 0:
		var stick := Input.get_joy_axis(pad, JOY_AXIS_LEFT_X)
		if absf(stick) > 0.14 and steer == 0.0:
			steer = -(stick - signf(stick) * 0.14) / 0.86
		throttle = maxf(throttle, Input.get_joy_axis(pad, JOY_AXIS_TRIGGER_RIGHT))
		brake = maxf(brake, Input.get_joy_axis(pad, JOY_AXIS_TRIGGER_LEFT))
		hold_left = hold_left or Input.is_joy_button_pressed(pad, JOY_BUTTON_X)
		hold_right = hold_right or Input.is_joy_button_pressed(pad, JOY_BUTTON_B)
		whip = whip or Input.is_joy_button_pressed(pad, JOY_BUTTON_A)
	return {"steer": steer, "throttle": throttle, "brake": brake,
		"holdL": hold_left, "holdR": hold_right, "whip": whip}


func set_spectator_speed(speed: int) -> void:
	if speed in [1, 2, 4]:
		spectator_speed = speed
		spectator_view.emit({"paused": race_paused, "speed": speed})


func cycle_spectator_camera() -> void:
	if not chase_director:
		return
	# WBNT broadcast, or the aerial view over the backed turnout.
	spectator_camera = (spectator_camera + 1) % 2
	camera_ready = false
	race_ui.hud.set_spectator_camera(spectator_camera == 0)
	if not spectator_frame.is_empty():
		_apply_spectator_shot(0.0)


func _process_spectator(delta: float) -> void:
	if spectator_frame.is_empty() or poses.is_empty() or race_paused:
		return
	if spectator_intro > 0.0:
		race_ui.hud.show_grid()
		present_race(delta)
		spectator_intro -= 1.8 if _headless_fast else delta
		return
	present_race(delta)
	incident_visuals.advance(delta)
	driving_visuals.advance(delta, camera.global_position)
	circumstance_visuals.advance(delta, art.turnout.position, art.turnout.basis.z)
	spectator_publish -= delta
	if spectator_publish <= 0.0 or (spectator_frame.state == "results" and spectator_publish != INF):
		var racers: Array = []
		for racer: Dictionary in spectator_frame.racers:
			racers.append({"id": racer.id, "s": racer.s, "lap": racer.lap,
				"finished": racer.finished, "wrecked": racer.wrecked})
		var view := {"step": spectator_frame.step, "state": spectator_frame.state,
			"racers": racers, "finishOrder": spectator_frame.finishOrder}
		spectator_view.emit({"frame": view, "paused": false, "laps": client.race_ready.laps,
			"lapLength": client.race_ready.track.lap})
		spectator_publish = INF if spectator_frame.state == "results" else 0.25
	if not spectator_finished:
		client.tick((1.0 / 60.0 if _headless_fast else delta) * spectator_speed, {})


func _apply_spectator_shot(delta: float) -> void:
	var view := spectator_frame.duplicate()
	if spectator_intro > 0.0:
		view.state = "intro"
	# Aim at the turnouts where they are drawn, a beat behind the newest frame.
	var drawn: Array = []
	for racer: Dictionary in spectator_frame.racers:
		var outfit: ArenaArt = art if racer.id == player_id else rivals.get(racer.id)
		if outfit and outfit.turnout.visible:
			racer = racer.duplicate()
			var at := outfit.turnout.position
			racer.x = at.x
			racer.y = at.y
			racer.z = at.z
		drawn.append(racer)
	view.racers = drawn
	var shot := broadcast_director.update(delta, view, spectator_events)
	if spectator_camera != 0:
		shot = chase_director.update(delta, view, spectator_events)
	spectator_events.clear()
	if shot.is_empty():
		return
	spectator_target = shot.focus_id
	var cut: bool = not camera_ready or shot.get("cut", false) or shot.kind != shot_kind
	var pos_mix := 1.0 if cut or is_inf(shot.pos_rate) else 1.0 - exp(-delta * float(shot.pos_rate))
	var aim_mix := 1.0 if cut else 1.0 - exp(-delta * float(shot.look_rate))
	camera.position = camera.position.lerp(shot.pos, pos_mix)
	shot_look = shot_look.lerp(shot.look, aim_mix)
	if not camera.position.is_equal_approx(shot_look):
		camera.look_at(shot_look)
	camera.fov = lerpf(camera.fov, shot.fov, 1.0 if cut else 1.0 - exp(-delta * 4.0))
	camera_ready = true
	shot_kind = shot.kind
	shot_tag_time = 2.6 if cut else maxf(0.0, shot_tag_time - delta)
	race_ui.hud.set_camera_tag(shot.label if shot_tag_time > 0.0 else "")


func _input(event: InputEvent) -> void:
	var keyboard: bool = event is InputEventKey and event.pressed
	var controller: bool = (event is InputEventJoypadButton and event.pressed) or (
		event is InputEventJoypadMotion and absf(event.axis_value) > 0.35)
	if keyboard or controller:
		if race_ui.pad != controller:
			race_ui.pad = controller
			race_ui.hud.pad = controller
			race_ui.hud.refresh_hints()
	if not error_layer.visible and race_ui.handle_modal(event):
		get_viewport().set_input_as_handled()


func _unhandled_input(event: InputEvent) -> void:
	if replay_mode or _failing:
		return
	if spectator:
		if event is InputEventKey and event.pressed and not event.echo:
			match event.physical_keycode:
				KEY_P: client.pause()
				KEY_C: cycle_spectator_camera()
				KEY_1: set_spectator_speed(1)
				KEY_2: set_spectator_speed(2)
				KEY_4: set_spectator_speed(4)
				KEY_ESCAPE: _return_to_stable()
		return
	if event is InputEventKey and event.pressed and not event.echo:
		var key: int = event.physical_keycode
		if key == KEY_P:
			client.pause()
		elif key == KEY_F and ram_playtest and _course_ready:
			toggle_ram_camera()
		elif key == KEY_F and grunjho_playtest and _course_ready:
			toggle_grunjho_camera()
		elif key == KEY_F and asset_inspect:
			frame_inspected_gate()
		elif key == KEY_O and frostgate_course:
			comic_outlines = not comic_outlines
			art.set_outlines(comic_outlines)
			for outfit in rivals.values():
				outfit.set_outlines(comic_outlines)
		elif key == KEY_ESCAPE:
			if asset_inspect:
				_return_to_stable()
			else:
				client.pause()
		elif BUTTONS.has(key):
			client.press(BUTTONS[key])
	elif event is InputEventJoypadButton and event.pressed:
		if event.button_index == JOY_BUTTON_BACK:
			client.pause()
		elif PAD_BUTTONS.has(event.button_index):
			client.press(PAD_BUTTONS[event.button_index])
	if not (asset_inspect or free_camera) or not _course_ready:
		return
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_RIGHT:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if event.pressed else Input.MOUSE_MODE_VISIBLE
		elif event.pressed and event.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
			inspection_speed = clampf(inspection_speed * (1.28 if event.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0 / 1.28), 0.75, 65.0)
	elif event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		camera.rotation.y -= event.relative.x * 0.0028
		camera.rotation.x = clampf(camera.rotation.x - event.relative.y * 0.0028, -1.54, 1.54)


func _notification(what: int) -> void:
	if (asset_inspect or free_camera) and what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func toggle_grunjho_camera() -> void:
	if ram_playtest:
		toggle_ram_camera()
		return
	if not _course_ready or not art.turnout.visible:
		return
	if race_paused:
		free_camera = not free_camera
		if free_camera:
			frame_grunjho_profile()
			race_ui.close()
		else:
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			race_ui.pause()
	else:
		grunjho_profile = not grunjho_profile
		if grunjho_profile:
			frame_grunjho_profile()


func toggle_ram_camera() -> void:
	if not _course_ready or not art.turnout.visible:
		return
	if race_paused:
		free_camera = not free_camera
		if free_camera:
			frame_ram_profile()
			race_ui.close()
		else:
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			race_ui.pause()
	else:
		ram_profile = not ram_profile
		if ram_profile:
			frame_ram_profile()


func frame_ram_profile() -> void:
	var turnout := art.turnout
	var growth := ArenaArt.RamRig.SIZE - 1.0
	var focus := Vector3(0, .94 + .36*growth, 1.08 + .63*growth)
	camera.global_position = turnout.to_global(focus + Vector3(6.7 + 1.2*growth, 1.22 + .32*growth, 0))
	camera.look_at(turnout.to_global(focus))


func frame_grunjho_profile() -> void:
	var turnout := art.turnout
	camera.global_position = turnout.to_global(Vector3(7.8, 2.45, 1.25))
	camera.look_at(turnout.to_global(Vector3(0.15, 1.3, 1.25)))


func apply_race_pause(paused: bool) -> void:
	race_paused = paused
	if spectator:
		spectator_view.emit({"paused": paused})
	else:
		race_ui.set_paused(paused)
	race_sound.freeze(paused)
	circumstance_visuals.freeze(paused)
	if paused:
		chase_transform = camera.global_transform
	else:
		free_camera = false
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		camera.global_transform = chase_transform
		# Time spent paused belongs to the presentation clock only.
		sample_clock_offset = INF if poses.is_empty() else Time.get_ticks_usec() / 1000000.0 - float(poses.back().sampleTime)
		last_display_time = -INF
	var mode := Node.PROCESS_MODE_DISABLED if paused else Node.PROCESS_MODE_INHERIT
	art.turnout.process_mode = mode
	art.dust.speed_scale = 0.0 if paused else 1.0
	for outfit in rivals.values():
		outfit.turnout.process_mode = mode
		outfit.dust.speed_scale = art.dust.speed_scale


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


func _receive_pose(pose: Dictionary) -> void:
	snapshot = pose
	var stamp := float(pose.sampleTime)
	if not poses.is_empty() and stamp <= float(poses.back().sampleTime):
		return
	var now := Time.get_ticks_usec() / 1000000.0
	sample_clock_offset = minf(sample_clock_offset, now - stamp)
	poses.append(pose)
	if poses.size() > 24:
		poses.pop_front()


func _receive_event(event: Dictionary) -> void:
	if not asset_inspect:
		race_ui.hud.event_received(event)
		race_sound.event_received(event)
	var type := String(event.get("type", ""))
	if type == "hurt" and is_instance_valid(driving_visuals):
		var own: bool = event.get("r") == player_id
		var outfit: ArenaArt = art if own else rivals.get(event.get("r"))
		driving_visuals.hurt(event, outfit, camera.global_position)
		if own and event.get("src") == "wall" and event.get("part") == "chariot":
			incident_shake = maxf(incident_shake, clampf(float(event.get("amount", 0.0)) * 0.055, 0.10, 0.42))
	if type == "item" and event.get("cured") != null:
		var cured_outfit: ArenaArt = art if event.get("r") == player_id else rivals.get(event.get("r"))
		if cured_outfit:
			cured_outfit.clear_cured_incident(String(event.cured))
	if type in ["setpiece.fall", "setpiece.hit"] or (type == "debrisHit" and event.get("piece", {}).get("kind") == "rubble"):
		incident_visuals.setpiece_event(event, camera.global_position)
		if event.get("r") == player_id:
			incident_shake = 0.29
		return
	if type in ["incident.wheelOff", "hazard.hit", "incident.start"] and (type != "incident.start" or event.get("kind") in ["stumble", "wobble", "bolt"]):
		var own: bool = event.get("r") == player_id
		var outfit: ArenaArt = art if own else rivals.get(event.get("r"))
		if not outfit:
			return
		var side := float(event.get("side", 0))
		var local := Vector3(side * 0.80, 0.35, -1.28 if type == "incident.wheelOff" or event.get("kind") == "wobble" else 2.8)
		if type != "incident.start" or event.get("kind") == "wobble":
			var hazard: Dictionary = event.get("hazard", {})
			var at := outfit.turnout.to_global(local) if hazard.is_empty() else Vector3(hazard.x, hazard.y, hazard.z)
			if camera.global_position.distance_squared_to(at) < 95.0 * 95.0:
				incident_visuals.burst_at(at)
		if own:
			incident_shake = 0.23 if type != "incident.start" else 0.14
	elif type == "hazard.fall":
		var hazard: Dictionary = event.hazard
		var at := Vector3(hazard.x, hazard.y, hazard.z)
		if camera.global_position.distance_squared_to(at) < 105.0 * 105.0:
			incident_visuals.burst_at(at)


func present_race(delta: float) -> void:
	var render_time := _spectator_render_time(delta) if spectator else (
		Time.get_ticks_usec() / 1000000.0 - sample_clock_offset - PRESENTATION_BUFFER)
	render_time = maxf(render_time, last_display_time)
	last_display_time = render_time
	while poses.size() > 2 and float(poses[1].sampleTime) <= render_time:
		poses.pop_front()
	# Spectators interpolate too: Den frames arrive in uneven batches, and drawing only the
	# newest one made every turnout hop, which the horse rig read as surges in pace.
	var a: Dictionary = poses[0] if spectator_smoothing or not spectator else poses.back()
	var b: Dictionary = poses[1] if poses.size() > 1 and (spectator_smoothing or not spectator) else a
	var span := float(b.sampleTime) - float(a.sampleTime)
	var blend := clampf((render_time - float(a.sampleTime)) / span, 0.0, 1.0) if span > 0.0 else 0.0
	var target := art.point([a.x, a.y, a.z]).lerp(art.point([b.x, b.y, b.z]), blend)
	var heading := lerp_angle(atan2(float(a.dx), float(a.dz)), atan2(float(b.dx), float(b.dz)), blend)
	var speed := lerpf(float(a.speed), float(b.speed), blend)
	var steer := lerpf(float(a.steer), float(b.steer), blend)
	art.turnout.show()
	art.turnout.position = target
	art.turnout.basis = turnout_basis(a, b, blend, heading)
	# No fresh samples means nothing is moving, so wheels and legs must not either.
	var stalled := not spectator and render_time - float(b.sampleTime) > 0.25
	if stalled:
		speed = 0.0
	art.animate(delta, speed, steer,
		not snapshot.finished and not snapshot.wrecked, {}, float(b.brake) if b.braking else 0.0)
	present_rivals(a.racers, b.racers, blend, delta, stalled)
	var collapse := incident_visuals.setpiece
	if spectator:
		_apply_spectator_shot(delta)
	elif replay_collapse_view and not free_camera and not collapse.piece.is_empty() and (
			collapse.piece.phase == "warn" or collapse.fall_age < 4.0):
		var data: Dictionary = collapse.piece
		var along := float(data.s0) + course_data.start_s
		var side := (float(data.lane[0]) + float(data.lane[1])) * 0.5
		camera.position = course_data.position(along - 24.0) + course_data.normal(along - 24.0) * side + Vector3.UP * 4.6
		camera.look_at(Vector3(data.x, course_data.road_height(along, 0.0) + 4.4, data.z))
	elif not replay_focus.is_empty() and rivals.has(replay_focus):
		var focus: Node3D = rivals[replay_focus].turnout
		follow_camera(focus.position, atan2(focus.basis.z.x, focus.basis.z.z), delta)
	else:
		follow_camera(target, heading, delta)
	if not spectator and not free_camera:
		var collapse_shot: bool = replay_collapse_view and not collapse.piece.is_empty() and (
			collapse.piece.phase == "warn" or collapse.fall_age < 4.0)
		var widening := 0.0 if collapse_shot else minf(16.0, speed * 0.3 + draft_amount * 4.0)
		camera.fov = lerpf(camera.fov, 57.0 + widening, 1.0 - exp(-delta * 4.0))
	if not spectator:
		_update_camera_shake(delta)
	if race_ui.hud.visible:
		race_ui.hud.place_world_labels(camera, rivals, art.turnout)


## Race time to draw in a spectator race. It runs at the replay speed a little behind the
## newest frame, easing toward that lag, so the turnouts move evenly between frames.
func _spectator_render_time(delta: float) -> float:
	var latest := float(poses.back().sampleTime)
	var aim := latest - SPECTATOR_LAG * spectator_speed
	if not is_finite(spectator_clock) or absf(aim - spectator_clock) > 0.5 + SPECTATOR_LAG * spectator_speed * 3.0:
		spectator_clock = aim
	else:
		spectator_clock += delta * spectator_speed
		spectator_clock += (aim - spectator_clock) * minf(1.0, delta * 2.0)
	spectator_clock = clampf(spectator_clock, float(poses[0].sampleTime), latest)
	return spectator_clock


func _update_camera_shake(delta: float) -> void:
	incident_clock += delta
	incident_shake = move_toward(incident_shake, 0.0, delta * 0.6)
	if ram_profile:
		return
	if not free_camera and not grunjho_profile:
		var sustained := 0.055 if art.incident.get("kind") == "wobble" and art.incident.get("phase") == "active" else 0.0
		var amplitude := minf(0.5, incident_shake + skid_shake + sustained) + incident_visuals.setpiece.camera_shake(camera.position)
		camera.position += camera.basis.x * sin(incident_clock * 59.0) * amplitude
		camera.position.y += cos(incident_clock * 49.0) * amplitude * 0.53


func follow_camera(target: Vector3, heading: float, delta: float) -> void:
	if ram_profile and not race_paused:
		frame_ram_profile()
		return
	if grunjho_profile and not race_paused:
		frame_grunjho_profile()
		return
	camera_heading = lerp_angle(camera_heading, heading, 1.0 - exp(-12.0 * delta)) if camera_ready else heading
	camera_ready = true
	var forward := Vector3(sin(camera_heading), 0, cos(camera_heading))
	camera.position = target - forward * 9.5 + Vector3.UP * 4.45
	camera.look_at(target + forward * 6.1 + Vector3.UP * 1.25)


func cooldown_heading() -> float:
	var forward: Vector3 = art.turnout.basis.z
	return atan2(forward.x, forward.z)


func start_cooldown() -> void:
	if poses.is_empty() or not _course_ready:
		return
	var last: Dictionary = poses.back()
	var entries: Array = [{"id": player_id, "outfit": art, "pose": last}]
	for racer: Dictionary in last.racers:
		if rivals.has(racer.id):
			entries.append({"id": racer.id, "outfit": rivals[racer.id], "pose": racer})
	cooldown = Cooldown.new()
	cooldown.begin(course_data, entries)


func turnout_basis(a: Dictionary, b: Dictionary, blend: float, heading: float) -> Basis:
	var up := Vector3.UP
	if course_data.arena.is_empty():
		var first := float(a.s)
		var last := float(b.s)
		if course_data.closed:
			last = first + wrapf(last - first, -course_data.path_length * 0.5, course_data.path_length * 0.5)
		var station := lerpf(first, last, blend)
		var section := course_data.section(station)
		var i := int(section.x)
		var bank := lerpf(course_data.banks[i], course_data.banks[course_data.next(i)], section.y)
		up = (up - course_data.normal(station) * bank
			- course_data.tangent(station) * course_data.grade(station)).normalized()
	var right := up.cross(Vector3(sin(heading), 0, cos(heading))).normalized()
	return Basis(right, up, right.cross(up))


func present_rivals(from: Array, to: Array, blend: float, delta: float, stalled := false) -> void:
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
		var speed := 0.0 if stalled else lerpf(float(a.speed), float(b.speed), blend)
		var lean := lerpf(float(a.steer), float(b.steer), blend)
		outfit.animate(delta, speed, lean, not b.finished and not b.wrecked, {}, float(b.brake) if b.braking else 0.0)


func _finished(status: String, _digest: String) -> void:
	if spectator:
		spectator_finished = true
		race_sound.stop_race()
		client.stop()
		return
	if race_paused:
		apply_race_pause(false)
	_terminal = status
	var order: Array = client.result.get("order", [])
	race_sound.stop_race()
	if not order.is_empty():
		finish_places.clear()
	for entry: Dictionary in order:
		finish_places[int(entry.place)] = entry
		var outfit: ArenaArt = art if entry.id == player_id else rivals.get(entry.id)
		if outfit and outfit.rigged_driver and outfit.rigged_driver.protocol:
			outfit.rigged_driver.protocol.apply_result(entry, order.size())
	var ranks := finish_places.keys()
	ranks.sort()
	var rows: Array = []
	for rank in ranks:
		var entry: Dictionary = finish_places[rank].duplicate()
		entry["place"] = rank
		rows.append(entry)
	race_ui.results(client.result, rows)
	if status == "complete":
		start_cooldown()

func _submitted(digest: String, duplicate: bool) -> void:
	_test_pid = client.transport.pid
	client.stop()
	if embedded:
		ledger_ready.emit(digest)
	else:
		mark_saved()
	print("Protocol result ", race_id, " ", digest, " duplicate=", duplicate)
	if _test_races > 0:
		if OS.is_process_running(_test_pid):
			printerr("Companion still running: ", _test_pid)
			get_tree().quit(1)
			return
		_test_races -= 1
		if _test_races == 0:
			print("Two consecutive races finished and both companions exited.")
			get_tree().quit()
		else:
			race_id += "-again"
			_launch.call_deferred()


func mark_saved() -> void:
	result_saved = true
	race_ui.save_state(true)


func hide_error() -> void:
	_failing = false
	error_layer.hide()
	if race_ui.screen == "results":
		race_ui.save_state(false)


func _retry() -> void:
	if retry_action.is_valid():
		retry_action.call()
	elif client.result.get("status") == "complete" and client.transport.pid > 0:
		hide_error()
		client.submit()
	else:
		_launch()


func _return_to_stable() -> void:
	if spectator:
		if embedded:
			leave_requested.emit()
		else:
			get_tree().quit()
		return
	client.stop()
	if embedded:
		leave_requested.emit()
	else:
		get_tree().quit()


func _quit_game() -> void:
	if embedded:
		quit_requested.emit()
	else:
		get_tree().quit()


func show_error(message: String) -> void:
	_failing = true
	if race_ui.screen == "results" and not _test_crash and _test_races == 0:
		race_ui.save_state(false, message, retry_action.is_valid() or client.transport.pid > 0)
		printerr(message)
		return
	race_sound.stop_race()
	race_ui.close()
	race_ui.hud.hide()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	error_layer.show()
	if spectator and embedded:
		spectator_view.emit({"error": message})
		error_message.text = message + "\nReturn to the Den to reopen the race."
		retry_button.hide()
	else:
		error_message.text = message + "\nChoose Retry, Return to stable, or Quit."
		retry_button.grab_focus()
	printerr(message)
	if _test_crash and _test_pid > 0:
		if not error_layer.visible or OS.is_process_running(_test_pid):
			get_tree().quit(1)
		else:
			print("Crash detected and error panel visible. Invoking Return to stable.")
			_return_to_stable.call_deferred()
	elif _test_races > 0:
		get_tree().quit(1)


func build_error_panel() -> void:
	add_child(error_layer)
	error_layer.layer = 5
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	error_layer.add_child(center)
	var panel := PanelContainer.new()
	panel.theme = Palette.make()
	panel.add_theme_stylebox_override("panel", Palette.box(Palette.PAPER, Palette.BRASS, 24.0))
	center.add_child(panel)
	var column := VBoxContainer.new()
	column.custom_minimum_size.x = 630
	column.add_theme_constant_override("separation", 18)
	panel.add_child(column)
	var title := Label.new()
	title.text = "Race connection lost"
	title.add_theme_font_size_override("font_size", 30)
	column.add_child(title)
	error_message.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	column.add_child(error_message)
	var buttons := HBoxContainer.new()
	column.add_child(buttons)
	retry_button = _add_button(buttons, "Retry", _retry)
	_add_button(buttons, "Return to stable", _return_to_stable)
	_add_button(buttons, "Quit", _quit_game)
	error_layer.hide()


func _add_button(parent: Control, label: String, action: Callable) -> Button:
	var button := Button.new()
	button.text = label
	button.custom_minimum_size = Vector2(160, 42)
	button.pressed.connect(action)
	parent.add_child(button)
	return button




