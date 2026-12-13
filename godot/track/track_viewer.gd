extends Node3D

const DIRECTORY := "res://data/tracks/"
const SceneryEditor := preload("res://scenery_editor.gd")

var catalog: Array
var selected := 0
var builder := TrackBuilder.new()
var course: TrackData
var geometry: Node3D
var camera := Camera3D.new()
var look_effects := preload("res://race/look_effects.gd").new()
var requested_time := ""
var look_disabled := false
var chooser := OptionButton.new()
var venues := OptionButton.new()
var venue_keys := VenueKit.keys()
var venue_key := "classic"
var labels_button := CheckButton.new()
var dressing: VenueDressing
var editor: SceneryEditor
var environment := Environment.new()
var sun := DirectionalLight3D.new()
var chase_button := CheckButton.new()
var hud := CanvasLayer.new()
var driving := false
var scripted := false
var station := 0.0
var speed := 40.0


func _ready() -> void:
	Engine.max_fps = 60
	catalog = JSON.parse_string(FileAccess.get_file_as_string(DIRECTORY + "index.json"))
	_lighting()
	add_child(camera)
	camera.add_child(look_effects)
	camera.current = true
	camera.near = 0.10
	camera.far = 3400.0
	camera.fov = 68.0
	_panel()
	var arguments := OS.get_cmdline_user_args()
	requested_time = _argument(arguments, "--tod=")
	look_disabled = "--no-look-effects" in arguments
	var track_id := _argument(arguments, "--track=", "short-oval")
	var shot := _argument(arguments, "--shot=")
	var review := _argument(arguments, "--review=")
	var review_venues := "--review-venues" in arguments
	var requested_venue := _argument(arguments, "--venue=")
	venue_key = VenueKit.get_kit(requested_venue).data.key if not requested_venue.is_empty() else ""
	labels_button.set_pressed_no_signal("--asset-labels" in arguments)
	if not shot.is_empty() or not review.is_empty() or review_venues:
		scripted = true
		hud.hide()
		if DisplayServer.get_name() == "headless":
			printerr("A rendering display driver is required for PNG capture.")
			get_tree().quit(1)
			return
		get_window().size = Vector2i(1440, 810)
	if review_venues:
		for key in venue_keys:
			if key == "classic":
				continue
			venue_key = key
			if not _select_id(track_id):
				return
			var start := course.start_s - 36.0 if course.closed else course.start_s
			if not await _save_shot("res://review/venues/%s.png" % key, true, str(start)):
				get_tree().quit(1)
				return
		get_tree().quit()
		return
	if not review.is_empty():
		for id in review.split(","):
			if not _select_id(id):
				return
			for close_view in [false, true]:
				var angle := "chase" if close_view else "overhead"
				if not await _save_shot("res://review/tracks/%s-%s.png" % [id, angle], close_view, ""):
					get_tree().quit(1)
					return
		get_tree().quit()
		return
	if _select_id(track_id):
		if not shot.is_empty():
			var saved := await _save_shot(shot, "--chase" in arguments, _argument(arguments, "--station="))
			get_tree().quit(int(not saved))
		elif "--chase" in arguments:
			_toggle_drive(true)


func _select_id(id: String) -> bool:
	for i in catalog.size():
		if catalog[i].id == id:
			_select(i)
			return true
	printerr("Unknown track: ", id)
	get_tree().quit(1)
	return false


func _argument(arguments: PackedStringArray, prefix: String, fallback := "") -> String:
	for argument in arguments:
		if argument.begins_with(prefix):
			return argument.trim_prefix(prefix)
	return fallback


func _select(i: int) -> void:
	if editor:
		editor.queue_free()
		editor = null
	selected = posmod(i, catalog.size())
	chooser.select(selected)
	if geometry != null:
		remove_child(geometry)
		geometry.queue_free()
	course = TrackData.from_file(DIRECTORY + catalog[selected].id + ".json")
	var kit := VenueKit.get_kit(venue_key if not venue_key.is_empty() else course.venue_key)
	if not requested_time.is_empty():
		course.time_of_day = requested_time
	course.time_of_day = kit.resolved_time(course.time_of_day)
	venues.select(venue_keys.find(kit.data.key))
	geometry = builder.build(course, kit.track_settings(course.time_of_day))
	add_child(geometry)
	dressing = VenueDressing.new()
	geometry.add_child(dressing)
	dressing.build(course, builder, kit, 0, labels_button.button_pressed, {}, true,
		preload("res://race/visual_settings.gd").medium_detail())
	kit.light(environment, sun, course.time_of_day)
	kit.configure_look(look_effects, course.time_of_day, environment.fog_depth_end)
	look_effects.set_enabled(not look_disabled and preload("res://race/visual_settings.gd").look_effects())
	station = course.start_s
	if driving:
		_chase()
	else:
		_overhead()


func _lighting() -> void:
	var world := WorldEnvironment.new()
	world.environment = environment
	add_child(world)
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 420.0
	add_child(sun)


func _panel() -> void:
	add_child(hud)
	var panel := PanelContainer.new()
	panel.position = Vector2(20, 20)
	hud.add_child(panel)
	var margin := MarginContainer.new()
	for side in ["left", "top", "right", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 12)
	panel.add_child(margin)
	var column := VBoxContainer.new()
	margin.add_child(column)
	for entry in catalog:
		chooser.add_item("%s   ·   %s" % [entry.name, entry.id])
	chooser.item_selected.connect(_select)
	column.add_child(chooser)
	for key in venue_keys:
		var kit := VenueKit.get_kit(key)
		venues.add_item("%s   %s" % [key, kit.data.label])
	venues.item_selected.connect(func(index: int) -> void:
		venue_key = venue_keys[index]
		_select(selected))
	column.add_child(venues)
	labels_button.text = "Asset IDs"
	labels_button.toggled.connect(func(value: bool) -> void: dressing.set_labels(value))
	column.add_child(labels_button)
	var edit_button := Button.new()
	edit_button.text = "Edit venue overrides"
	edit_button.pressed.connect(_toggle_editor)
	column.add_child(edit_button)
	chase_button.text = "Drive along"
	chase_button.toggled.connect(_toggle_drive)
	column.add_child(chase_button)
	var instructions := Label.new()
	instructions.text = "← / →  Track    C  Drive    F  Overview\nWASD  Fly    Q / E  Down / Up    RMB  Look    Wheel  Speed"
	column.add_child(instructions)


func _toggle_drive(value: bool) -> void:
	driving = value
	chase_button.set_pressed_no_signal(value)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if value:
		var nearest := course.nearest_point(Vector2(camera.position.x, camera.position.z))
		station = nearest.x if nearest.z < course.width * 1.5 else course.start_s
		_chase()


func _toggle_editor() -> void:
	if editor:
		editor.queue_free()
		editor = null
		return
	_toggle_drive(false)
	_overhead()
	editor = SceneryEditor.new()
	add_child(editor)
	editor.open_venue(camera, dressing)


func _overhead() -> void:
	var bounds := AABB(course.points[0], Vector3.ZERO)
	for p in course.points:
		bounds = bounds.expand(p)
	var center := bounds.get_center()
	var span := maxf(bounds.size.z, bounds.size.x / 1.65) + course.width * 2.2
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = span * 1.10
	camera.position = center + Vector3(0, maxf(210.0, span * 0.83), span * 0.33)
	camera.look_at(center)


func _chase() -> void:
	camera.projection = Camera3D.PROJECTION_PERSPECTIVE
	camera.position = course.position(station) + Vector3.UP * 3.05
	var ahead := station + 26.0
	if not course.closed and ahead > course.path_length:
		var forward := course.tangent(station)
		camera.look_at(camera.position + forward * 26.0 + Vector3.DOWN * 1.35)
	else:
		camera.look_at(course.position(ahead) + Vector3.UP * 1.4)


func _review_station() -> float:
	if builder.overpass_station >= 0.0:
		var upper := course.position(builder.overpass_station)
		# Frame the underside by finding the lower branch at the crossing.
		for i in course.segment_count():
			if course.points[i].y < upper.y - 4.0 and Vector2(course.points[i].x - upper.x,
					course.points[i].z - upper.z).length() < 2.5:
				return course.distances[i] - 28.0
	if builder.level_crossing_station >= 0.0:
		return builder.level_crossing_station - 21.0
	if not builder.footbridge_stations.is_empty():
		return builder.footbridge_stations[0] - 27.0
	if not course.closed:
		return course.finish_s - 28.0
	var bank := 0.0
	var rise := 0.0
	var chosen := 0
	for i in course.points.size():
		if absf(course.banks[i]) > bank:
			bank = absf(course.banks[i])
			chosen = i
		if bank < 0.02 and course.grade(course.distances[i] + 0.1) > rise:
			rise = course.grade(course.distances[i] + 0.1)
			chosen = i
	if bank > 0.02 or rise > 0.035:
		return course.distances[chosen] - 8.0
	var curve := 0.0
	for i in course.segment_count():
		var turn := course.normals[i].distance_squared_to(course.normals[course.next(i)])
		if turn > curve:
			curve = turn
			chosen = i
	return course.distances[chosen] - 14.0


func _save_shot(path: String, close_view: bool, specified_station: String) -> bool:
	if close_view:
		station = _review_station() if specified_station.is_empty() else specified_station.to_float()
		_chase()
	else:
		_overhead()
	# Wait for resized viewport, current camera and shadows to reach the framebuffer.
	for i in 3:
		await RenderingServer.frame_post_draw
	if not path.begins_with("res://") and not path.begins_with("user://") and not path.is_absolute_path():
		path = "res://" + path
	var image := get_viewport().get_texture().get_image()
	if image == null or image.is_empty():
		printerr("Viewport capture is empty.")
		return false
	var result := image.save_png(path)
	if result != OK:
		printerr("Cannot save ", path, " (", error_string(result), ")")
		return false
	print(catalog[selected].id, " → ", path, " · station ", "%.1f" % station)
	return true


func _process(delta: float) -> void:
	if scripted or course == null:
		return
	if driving:
		station += speed * 0.77 * delta
		station = fposmod(station, course.path_length) if course.closed else minf(station, course.path_length)
		_chase()
		return
	var movement := Vector3(
		float(Input.is_physical_key_pressed(KEY_D)) - float(Input.is_physical_key_pressed(KEY_A)),
		float(Input.is_physical_key_pressed(KEY_E)) - float(Input.is_physical_key_pressed(KEY_Q)),
		float(Input.is_physical_key_pressed(KEY_S)) - float(Input.is_physical_key_pressed(KEY_W)))
	if not movement.is_zero_approx():
		camera.projection = Camera3D.PROJECTION_PERSPECTIVE
		var direction := camera.basis.x * movement.x + Vector3.UP * movement.y + camera.basis.z * movement.z
		var boost := 3.5 if Input.is_physical_key_pressed(KEY_SHIFT) else 1.0
		camera.position += direction.normalized() * speed * boost * delta


func _unhandled_input(event: InputEvent) -> void:
	if scripted or course == null:
		return
	if event is InputEventKey and event.pressed and not event.echo:
		match event.physical_keycode:
			KEY_LEFT: _select(selected - 1)
			KEY_RIGHT: _select(selected + 1)
			KEY_C: _toggle_drive(not driving)
			KEY_F:
				_toggle_drive(false)
				_overhead()
			KEY_ESCAPE: get_tree().quit()
	elif event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_RIGHT and not driving:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if event.pressed else Input.MOUSE_MODE_VISIBLE
		elif event.pressed and event.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
			speed = clampf(speed * (1.25 if event.button_index == MOUSE_BUTTON_WHEEL_UP else 0.8), 4.0, 450.0)
	elif event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		camera.projection = Camera3D.PROJECTION_PERSPECTIVE
		camera.rotation.y -= event.relative.x * 0.003
		camera.rotation.x = clampf(camera.rotation.x - event.relative.y * 0.003, -1.55, 1.55)
