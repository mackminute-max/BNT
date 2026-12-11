extends CanvasLayer

const SCENERY_GROUP := "frostgate_scenery"
const ASSET_FOLDER := "res://assets/terrain/"
const ASSETS := {
	"northreach_stable": "Stable",
	"northreach_small_building": "Greywood hut",
	"northreach_banner_stand": "Banner stand",
	"split_block_dry": "Split Block boulder",
	"leaning_monolith_dry": "Leaning Monolith",
	"northreach_pine_tiered": "Tiered pine",
	"northreach_pine_spire": "Spire pine",
	"northreach_pine_spreading": "Spreading pine",
	"northreach_pine_full": "Full pine",
	"northreach_pine_compact": "Compact pine",
	"northreach_pine_leaning": "Leaning pine",
}

enum Mode { SELECT, ADD, MOVE, DUPLICATE }

var camera: Camera3D
var scenery: Node3D
var selected: Node3D
var marker: MeshInstance3D
var picker := OptionButton.new()
var status := Label.new()
var selection := Label.new()
var angle: SpinBox
var size: SpinBox
var elevation: SpinBox
var move_button: Button
var duplicate_button: Button
var delete_button: Button
var mode := Mode.SELECT
var ground_y := 0.0
var infield := PackedVector2Array()
var map_center := Vector3.ZERO
var map_span := 0.0
var saving := false
var file_dialog: FileDialog
var venue: VenueDressing
var venue_operations: Array
var venue_selection: OptionButton
var venue_next_id := 0


func open_venue(view: Camera3D, dressing: VenueDressing) -> void:
	camera = view
	venue = dressing
	layer = 4
	var saved: Variant = VenueKit.read_json(venue.override_path()).get("operations", [])
	venue_operations = saved.duplicate(true) if saved is Array else []
	var panel := PanelContainer.new()
	panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	panel.offset_left = -330
	panel.offset_right = -20
	panel.offset_top = 20
	add_child(panel)
	var controls := VBoxContainer.new()
	controls.custom_minimum_size.x = 295
	panel.add_child(controls)
	var heading := Label.new()
	heading.text = "Venue overrides"
	controls.add_child(heading)
	var assets := preload("res://venue/venue_assets.gd")
	for id in assets.inventory:
		if assets.inventory[id] in ["building", "vegetation", "rock/terrain feature", "trackside structure", "prop", "crowd/banner"]:
			picker.add_item(id)
	controls.add_child(picker)
	add_button(controls, "Add at next click", func(): _venue_mode(Mode.ADD))
	venue_selection = OptionButton.new()
	controls.add_child(venue_selection)
	_refresh_venue_selection()
	add_button(controls, "Move at next click", func(): _venue_mode(Mode.MOVE))
	add_button(controls, "Delete selected", func():
		if venue_selection.selected >= 0:
			_edit_venue({"op": "delete", "key": venue_selection.get_item_metadata(venue_selection.selected)}))
	add_button(controls, "Save overrides", _save_venue)
	status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	status.text = "Click scenery or select a placement by ID."
	controls.add_child(status)
	selection.free()


func _refresh_venue_selection(preferred := "") -> void:
	venue_selection.clear()
	for row in venue.records:
		var index := venue_selection.item_count
		venue_selection.add_item("%s · %s" % [row.key, row.asset])
		venue_selection.set_item_metadata(index, row.key)
		if row.key == preferred:
			venue_selection.select(index)


func _venue_mode(next: Mode) -> void:
	mode = next
	status.text = "Click terrain to place the asset. Right-click to cancel."


func _edit_venue(operation: Dictionary) -> void:
	if not venue.edit(operation):
		status.text = "Placement rejected. Leave clearance around the road and bridges."
		return
	venue_operations.append(operation)
	status.text = "Updated " + str(operation.key)
	_refresh_venue_selection(operation.key)


func _save_venue() -> void:
	var path := venue.override_path()
	var folder := ProjectSettings.globalize_path(path.get_base_dir())
	if DirAccess.make_dir_recursive_absolute(folder) != OK:
		status.text = "Could not create the layout folder."
		return
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		status.text = "Could not write the override file."
		return
	file.store_string(JSON.stringify(venue.override_document(venue_operations), "\t") + "\n")
	file.flush()
	status.text = "Saved " + path.get_file() if file.get_error() == OK else "Could not finish writing overrides."


func _venue_click(screen: Vector2) -> void:
	var origin := camera.project_ray_origin(screen)
	var direction := camera.project_ray_normal(screen)
	if mode == Mode.SELECT:
		var nearest := INF
		var key := ""
		for row in venue.records:
			var center: Vector3 = row.position + Vector3.UP * row.height * 0.5
			var relative := center - origin
			var distance := relative.dot(direction)
			if (distance > 0.0 and distance < nearest
					and (relative - direction * distance).length() < maxf(row.radius, row.height * 0.4)):
				nearest = distance
				key = row.key
		if not key.is_empty():
			_refresh_venue_selection(key)
		return
	if absf(direction.y) < 0.02:
		status.text = "Aim the camera down to pick terrain."
		return
	var hit := origin
	for i in 8:
		var distance := (venue.builder.ground_height(hit) - origin.y) / direction.y
		if distance <= 0.0:
			return
		hit = origin + direction * distance
	var ground_height := venue.builder.ground_height(hit)
	if absf(hit.y - ground_height) > 0.25:
		status.text = "The terrain could not be picked from this angle."
		return
	var position := [hit.x, ground_height - 0.08, hit.z]
	if mode == Mode.ADD:
		var key := "authored:%d" % venue_next_id
		while venue_operations.any(func(row: Variant) -> bool: return row is Dictionary and row.get("key") == key):
			venue_next_id += 1
			key = "authored:%d" % venue_next_id
		_edit_venue({"op": "add", "key": key, "asset": picker.get_item_text(picker.selected), "position": position})
	elif venue_selection.selected >= 0:
		_edit_venue({"op": "move", "key": venue_selection.get_item_metadata(venue_selection.selected), "position": position})
	mode = Mode.SELECT


func open(view: Camera3D, landscape: Node3D, course: TrackData) -> void:
	camera = view
	scenery = landscape
	layer = 4
	var props := get_tree().get_nodes_in_group(SCENERY_GROUP)
	if not props.is_empty():
		ground_y = props[0].global_position.y
	var points := course.points
	for point: Vector3 in points:
		map_center += Vector3(point.x, 0, point.z)
	map_center /= points.size()
	map_center.y = ground_y
	for i in points.size():
		var location := Vector3(points[i].x, ground_y, points[i].z)
		var normal := course.normals[i]
		var outward := normal if normal.dot(location - map_center) >= 0 else -normal
		var edge := location - outward * (float(course.width) * 0.5 + 1.0)
		infield.append(Vector2(edge.x, edge.z))
		map_span = maxf(map_span, location.distance_to(map_center))
	build_panel()
	build_marker()
	select_prop(null)
	overview()


func build_panel() -> void:
	angle = SpinBox.new()
	size = SpinBox.new()
	elevation = SpinBox.new()
	var panel := PanelContainer.new()
	panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	panel.offset_left = -320
	panel.offset_right = -20
	panel.offset_top = 20
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#241820")
	style.border_color = Color("#ae814a")
	style.set_border_width_all(1)
	style.content_margin_left = 16
	style.content_margin_right = 16
	style.content_margin_top = 14
	style.content_margin_bottom = 14
	panel.add_theme_stylebox_override("panel", style)
	add_child(panel)
	var controls := VBoxContainer.new()
	controls.add_theme_constant_override("separation", 8)
	panel.add_child(controls)
	var title := Label.new()
	title.text = "Scenery layout"
	title.add_theme_font_size_override("font_size", 25)
	controls.add_child(title)
	add_button(controls, "Overview", overview)
	for id: String in ASSETS:
		picker.add_item(ASSETS[id])
		picker.set_item_metadata(picker.item_count - 1, id)
	controls.add_child(picker)
	add_button(controls, "Add from catalog", func(): set_mode(Mode.ADD))
	controls.add_child(HSeparator.new())
	controls.add_child(selection)
	move_button = add_button(controls, "Move selected", func(): set_mode(Mode.MOVE))
	duplicate_button = add_button(controls, "Duplicate selected", func(): set_mode(Mode.DUPLICATE))
	add_transform(controls, "Rotation °", angle, -360.0, 360.0, 1.0)
	add_transform(controls, "Scale", size, 0.25, 4.0, 0.01)
	add_transform(controls, "Height offset", elevation, -4.0, 6.0, 0.05)
	delete_button = add_button(controls, "Delete selected", delete_selected)
	controls.add_child(HSeparator.new())
	add_button(controls, "Export layout…", func(): choose_file(true))
	add_button(controls, "Open layout…", func(): choose_file(false))
	status.custom_minimum_size.x = 250
	status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	controls.add_child(status)
	var hint := Label.new()
	hint.text = "Click a prop to select it.\nRight-click to cancel placement."
	hint.modulate = Color("#c7b6a5")
	controls.add_child(hint)
	file_dialog = FileDialog.new()
	file_dialog.access = FileDialog.ACCESS_FILESYSTEM
	file_dialog.use_native_dialog = true
	file_dialog.filters = PackedStringArray(["*.json ; Frostgate layout"])
	file_dialog.file_selected.connect(handle_file)
	add_child(file_dialog)


func add_button(parent: Node, caption: String, action: Callable) -> Button:
	var button := Button.new()
	button.text = caption
	button.pressed.connect(action)
	parent.add_child(button)
	return button


func add_transform(parent: Node, caption: String, control: SpinBox, low: float, high: float, step: float) -> void:
	var row := HBoxContainer.new()
	var label := Label.new()
	label.text = caption
	label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(label)
	control.min_value = low
	control.max_value = high
	control.step = step
	control.custom_minimum_size.x = 95
	control.value_changed.connect(update_transform)
	row.add_child(control)
	parent.add_child(row)


func build_marker() -> void:
	marker = MeshInstance3D.new()
	var ring := TorusMesh.new()
	ring.inner_radius = 0.84
	ring.outer_radius = 0.96
	ring.rings = 24
	ring.ring_segments = 8
	var gold := StandardMaterial3D.new()
	gold.albedo_color = Color("#ffd371")
	gold.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	marker.mesh = ring
	marker.material_override = gold
	marker.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	scenery.add_child(marker)


func overview() -> void:
	camera.position = map_center + Vector3(0.0, map_span * 1.95, map_span * 0.62)
	camera.look_at(map_center)


func set_mode(next: Mode) -> void:
	mode = next
	match mode:
		Mode.SELECT: status.text = "Click scenery to select."
		Mode.ADD: status.text = "Click the infield to place the catalog item."
		Mode.MOVE: status.text = "Click the new spot for the selected prop."
		Mode.DUPLICATE: status.text = "Click where the copy should go."


func select_prop(prop: Node3D) -> void:
	selected = prop
	marker.visible = prop != null
	move_button.disabled = prop == null
	duplicate_button.disabled = prop == null
	delete_button.disabled = prop == null
	for control in [angle, size, elevation]:
		control.editable = prop != null
	selection.text = "No prop selected" if prop == null else ASSETS[asset_id(prop)]
	if prop != null:
		angle.set_value_no_signal(wrapf(prop.rotation_degrees.y, -180, 180))
		size.set_value_no_signal(prop.scale.x)
		elevation.set_value_no_signal(prop.position.y - ground_y)
		move_marker()
	set_mode(Mode.SELECT)


func update_transform(_value: float) -> void:
	if selected == null:
		return
	selected.rotation_degrees.y = angle.value
	selected.scale = Vector3.ONE * size.value
	selected.position.y = ground_y + elevation.value
	move_marker()


func move_marker() -> void:
	marker.global_position = selected.global_position + Vector3.UP * 0.08
	marker.scale = Vector3.ONE * maxf(1.0, selected.scale.x)


func delete_selected() -> void:
	if selected == null:
		return
	var prop := selected
	select_prop(null)
	prop.remove_from_group(SCENERY_GROUP)
	prop.queue_free()


func _unhandled_input(event: InputEvent) -> void:
	if venue:
		if event is InputEventMouseButton and event.pressed:
			if event.button_index == MOUSE_BUTTON_LEFT:
				_venue_click(event.position)
				get_viewport().set_input_as_handled()
			elif event.button_index == MOUSE_BUTTON_RIGHT:
				mode = Mode.SELECT
		return
	if camera == null or not event is InputEventMouseButton or not event.pressed:
		return
	if event.button_index == MOUSE_BUTTON_RIGHT and mode != Mode.SELECT:
		set_mode(Mode.SELECT)
		return
	if event.button_index != MOUSE_BUTTON_LEFT or Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		return
	var origin := camera.project_ray_origin(event.position)
	var direction := camera.project_ray_normal(event.position)
	if mode == Mode.SELECT:
		select_prop(pick_prop(origin, direction))
		return
	var hit: Variant = Plane(Vector3.UP, ground_y).intersects_ray(origin, direction)
	if hit == null or not contains_site(hit):
		status.text = "Choose a spot inside the track."
		return
	if mode == Mode.MOVE:
		selected.position = Vector3(hit.x, selected.position.y, hit.z)
		select_prop(selected)
	elif mode == Mode.DUPLICATE:
		var site := Vector3(hit.x, selected.position.y, hit.z)
		select_prop(add_prop(asset_id(selected), site, selected.rotation_degrees.y, selected.scale.x))
	else:
		select_prop(add_prop(String(picker.get_selected_metadata()), hit, 0.0, 1.0))


func pick_prop(origin: Vector3, direction: Vector3) -> Node3D:
	var nearest: Node3D
	var distance := INF
	for prop: Node3D in get_tree().get_nodes_in_group(SCENERY_GROUP):
		for mesh: MeshInstance3D in prop_meshes(prop):
			var inverse := mesh.global_transform.affine_inverse()
			var hit: Variant = mesh.get_aabb().intersects_ray(inverse * origin, inverse.basis * direction)
			if hit == null:
				continue
			var depth := origin.distance_squared_to(mesh.global_transform * hit)
			if depth < distance:
				distance = depth
				nearest = prop
	return nearest


func prop_meshes(node: Node) -> Array[MeshInstance3D]:
	var meshes: Array[MeshInstance3D] = []
	if node is MeshInstance3D:
		meshes.append(node)
	for child in node.get_children(true):
		meshes.append_array(prop_meshes(child))
	return meshes


func contains_site(site: Vector3) -> bool:
	return Geometry2D.is_point_in_polygon(Vector2(site.x, site.z), infield)


func asset_id(prop: Node3D) -> String:
	return prop.scene_file_path.get_file().get_basename()


func add_prop(id: String, position: Vector3, yaw: float, scale_factor: float) -> Node3D:
	var packed := load(ASSET_FOLDER + id + ".tscn") as PackedScene
	var prop := packed.instantiate() as Node3D
	prop.position = position
	prop.rotation_degrees.y = yaw
	prop.scale = Vector3.ONE * scale_factor
	scenery.add_child(prop)
	prop.add_to_group(SCENERY_GROUP)
	return prop


func choose_file(save: bool) -> void:
	saving = save
	file_dialog.file_mode = FileDialog.FILE_MODE_SAVE_FILE if save else FileDialog.FILE_MODE_OPEN_FILE
	file_dialog.current_dir = OS.get_system_dir(OS.SYSTEM_DIR_DOCUMENTS)
	file_dialog.current_file = "Frostgate-scenery.json" if save else ""
	file_dialog.popup_centered_ratio(0.65)


func handle_file(path: String) -> void:
	if saving:
		var output := path if path.get_extension().to_lower() == "json" else path + ".json"
		status.text = "Exported " + output.get_file() if export_layout(output) else "Could not write the layout file."
	else:
		status.text = "Opened " + path.get_file() if import_layout(path) else "Could not open a valid Frostgate layout."


func layout_data() -> Dictionary:
	var props: Array = []
	for prop: Node3D in get_tree().get_nodes_in_group(SCENERY_GROUP):
		var p := prop.position
		props.append({"asset": asset_id(prop), "position": [p.x, p.y, p.z],
			"yaw_degrees": prop.rotation_degrees.y, "scale": prop.scale.x})
	return {"format": "bnt-frostgate-scenery", "version": 1, "props": props}


func export_layout(path: String) -> bool:
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(JSON.stringify(layout_data(), "\t") + "\n")
	file.flush()
	return file.get_error() == OK


func import_layout(path: String) -> bool:
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not data is Dictionary or data.get("format") != "bnt-frostgate-scenery" or data.get("version") != 1:
		return false
	var rows: Variant = data.get("props")
	if not rows is Array or rows.size() > 2000:
		return false
	for row: Variant in rows:
		if not row is Dictionary or not ASSETS.has(row.get("asset")):
			return false
		var p: Variant = row.get("position")
		if not p is Array or p.size() != 3:
			return false
		for component: Variant in [p[0], p[1], p[2], row.get("yaw_degrees"), row.get("scale")]:
			if not (component is float or component is int) or not is_finite(float(component)):
				return false
		if row.scale < 0.25 or row.scale > 4.0 or not contains_site(Vector3(p[0], p[1], p[2])):
			return false
	select_prop(null)
	for prop in get_tree().get_nodes_in_group(SCENERY_GROUP):
		prop.remove_from_group(SCENERY_GROUP)
		prop.queue_free()
	for row: Dictionary in rows:
		add_prop(row.asset, Vector3(row.position[0], row.position[1], row.position[2]), row.yaw_degrees, row.scale)
	return true


func check_round_trip() -> bool:
	var original := get_tree().get_node_count_in_group(SCENERY_GROUP)
	if original < 4:
		return false
	var prop := add_prop("split_block_dry", map_center, 36.0, 1.2)
	var target := map_center + Vector3(1.5, 0.0, 0.7)
	if pick_prop(map_center + Vector3.UP * 10.0, Vector3.DOWN) != prop or not contains_site(target):
		return false
	select_prop(prop)
	set_mode(Mode.MOVE)
	var click := InputEventMouseButton.new()
	click.button_index = MOUSE_BUTTON_LEFT
	click.pressed = true
	click.position = camera.unproject_position(target)
	_unhandled_input(click)
	if prop.position.distance_to(target) > 0.03:
		return false
	angle.value = 59.0
	var path := OS.get_environment("TEMP").path_join("bnt-frostgate-editor-smoke.json")
	if not export_layout(path) or not import_layout(path):
		return false
	var rows: Array = layout_data().props
	var last: Dictionary = rows.back()
	var passed: bool = rows.size() == original + 1 and last.asset == "split_block_dry" \
		and is_equal_approx(last.yaw_degrees, 59.0) and is_equal_approx(last.scale, 1.2)
	print("Frostgate scenery editor round trip: ", rows.size(), " props, passed=", passed)
	return passed
