extends Node3D

const Driver := preload("res://race_driver.gd")
const Actions := preload("res://driver_actions.gd")
const Deck := preload("res://driver_preview_deck.gd")
const EYES := [Vector3(0, 1.9, 7), Vector3(7, 1.55, 0), Vector3(3.8, 2.6, 6.6)]

var drivers: Array[Node3D] = []
var fits: Array[Resource] = []
var selected := 0
var elapsed := 0.0
var is_playing_all := false
var controls := {"hurt": 0.0, "fear": 0.0, "speed": 16.0, "lean": 0.0, "weapon": ""}
var left_handed := false
var slow := false
var skeleton := false
var title := Label.new()
var mesh_labels := Label.new()
var camera := Camera3D.new()
var aim_point := Vector3(0, 1.28, 0)
var skeleton_mesh := ImmediateMesh.new()
var skeleton_material := StandardMaterial3D.new()
var stage := SubViewport.new()


func _ready() -> void:
	AudioServer.set_bus_mute(0, true)
	Engine.max_fps = 60
	var ui := HSplitContainer.new()
	add_child(ui)
	ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui.theme = make_theme()
	var left := VBoxContainer.new()
	left.custom_minimum_size.x = 384
	ui.add_child(left)
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	left.add_child(scroll)
	var buttons := GridContainer.new()
	buttons.columns = 2
	scroll.add_child(buttons)
	for index in Actions.ACTIONS.size():
		var button := make_button(buttons, Actions.ACTIONS[index][0])
		button.custom_minimum_size = Vector2(183, 30)
		button.pressed.connect(play.bind(index))
	make_button(left, "Play all").pressed.connect(func() -> void:
		play(0)
		is_playing_all = true)
	make_slider(left, "Hurt", "hurt", 0.0, 1.0)
	make_slider(left, "Nerve fear", "fear", 0.0, 1.0)
	make_slider(left, "Speed", "speed", 0.0, 30.0)
	make_slider(left, "Steer", "lean", -1.0, 1.0)
	var weapon := make_options(left, "Weapon", ["None", "Sword", "Mace", "Javelin", "Crossbow", "Lance"])
	weapon.item_selected.connect(func(index: int) -> void:
		controls.weapon = weapon.get_item_text(index).to_lower() if index > 0 else "")
	var hand := make_options(left, "Hand", ["Right", "Left"])
	hand.item_selected.connect(func(index: int) -> void:
		left_handed = index == 1
		for driver in drivers:
			driver.hand = "left" if left_handed else "right")
	var view := make_options(left, "Camera", ["Front", "Side", "Three-quarter"])
	view.select(2)
	view.item_selected.connect(set_view)
	var rate := make_options(left, "Playback", ["Normal", "Quarter speed"])
	rate.item_selected.connect(func(index: int) -> void: slow = index == 1)
	var overlay := make_button(left, "Skeleton overlay")
	overlay.toggle_mode = true
	overlay.toggled.connect(func(on: bool) -> void: skeleton = on)

	var right := VBoxContainer.new()
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ui.add_child(right)
	title.add_theme_font_size_override("font_size", 26)
	right.add_child(title)
	mesh_labels.add_theme_font_size_override("font_size", 19)
	right.add_child(mesh_labels)
	var mesh_row := HBoxContainer.new()
	right.add_child(mesh_row)
	var files := ResourceLoader.list_directory("res://driver_fits")
	files.sort()
	var names: Array[String] = []
	for path in files:
		if path.ends_with(".tres"):
			var fit: Resource = load("res://driver_fits/" + path)
			fits.append(fit)
			names.append(fit.label)
	var goliath := make_options(mesh_row, "Goliath mesh", names)
	var dwarf := make_options(mesh_row, "Dwarf mesh", names)

	var view_box := SubViewportContainer.new()
	view_box.stretch = true
	view_box.size_flags_vertical = Control.SIZE_EXPAND_FILL
	right.add_child(view_box)
	stage.own_world_3d = true
	stage.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	view_box.add_child(stage)
	build_stage()
	var orc_index := names.find("Orc")
	var frostgate_index := names.find("Frostgate T-pose")
	goliath.select(orc_index)
	dwarf.select(frostgate_index)
	drivers.resize(2)
	replace_driver(orc_index, 0)
	replace_driver(frostgate_index, 1)
	goliath.item_selected.connect(replace_driver.bind(0))
	dwarf.item_selected.connect(replace_driver.bind(1))
	play(0)


func make_theme() -> Theme:
	var result := Theme.new()
	result.default_font_size = 16
	for type in ["Button", "OptionButton"]:
		for state in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
			var panel := StyleBoxFlat.new()
			panel.bg_color = Color("#29384b") if state == "normal" else Color("#425c77")
			if state == "pressed" or state == "hover_pressed":
				panel.bg_color = Color("#6f482f")
			if state == "disabled":
				panel.bg_color = Color("#333b46")
			panel.content_margin_left = 8
			panel.content_margin_right = 8
			panel.content_margin_top = 3
			panel.content_margin_bottom = 3
			panel.set_corner_radius_all(4)
			result.set_stylebox(state, type, panel)
		for color in ["font_color", "font_hover_color", "font_pressed_color", "font_hover_pressed_color", "font_focus_color", "font_disabled_color"]:
			result.set_color(color, type, Color("#b4c5d3") if color == "font_disabled_color" else Color("#fff1d6"))
	return result


func make_button(parent: Control, caption: String) -> Button:
	var button := Button.new()
	button.text = caption
	parent.add_child(button)
	return button


func labeled(parent: Control, caption: String) -> HBoxContainer:
	var row := HBoxContainer.new()
	parent.add_child(row)
	var label := Label.new()
	label.custom_minimum_size.x = 110
	label.text = caption
	row.add_child(label)
	return row


func make_options(parent: Control, caption: String, options: Array) -> OptionButton:
	var row := labeled(parent, caption)
	var button := OptionButton.new()
	for name_: String in options:
		button.add_item(name_)
	row.add_child(button)
	button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return button


func make_slider(parent: Control, caption: String, key: String, low: float, high: float) -> void:
	var row := labeled(parent, caption)
	var bar := HSlider.new()
	bar.min_value = low
	bar.max_value = high
	bar.step = .01 if high <= 1.0 else .1
	bar.value = controls[key]
	row.add_child(bar)
	bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bar.value_changed.connect(func(value: float) -> void: controls[key] = value)


func build_stage() -> void:
	var world := WorldEnvironment.new()
	world.environment = Environment.new()
	world.environment.background_mode = Environment.BG_COLOR
	world.environment.background_color = Color("#263449")
	world.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	world.environment.ambient_light_color = Color("#c5d6f3")
	world.environment.ambient_light_energy = .62
	stage.add_child(world)
	var key := DirectionalLight3D.new()
	key.rotation_degrees = Vector3(-34, 147, 0)
	key.light_energy = 1.5
	key.light_color = Color("#ffdbb0")
	stage.add_child(key)
	var rim := DirectionalLight3D.new()
	rim.rotation_degrees = Vector3(-28, -32, 0)
	rim.light_color = Color("#9fb9ff")
	rim.light_energy = .75
	stage.add_child(rim)
	stage.add_child(camera)
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	set_view(2)
	var bones := MeshInstance3D.new()
	bones.mesh = skeleton_mesh
	skeleton_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	skeleton_material.albedo_color = Color("#ffe17b")
	skeleton_material.no_depth_test = true
	bones.material_override = skeleton_material
	stage.add_child(bones)


func set_view(index: int) -> void:
	camera.position = EYES[index]
	camera.size = 3.8
	camera.look_at(aim_point)
	for i in drivers.size():
		if drivers[i]:
			drivers[i].position = camera.basis.x * (float(i) * 2.25 - 1.125)


func replace_driver(index: int, slot: int) -> void:
	if drivers[slot]:
		drivers[slot].free()
	var driver := Driver.new()
	driver.manual = true
	driver.fit = fits[index]
	driver.hand = "left" if left_handed else "right"
	driver.proportions = driver.fit.body_scale * (Driver.GOLIATH if slot == 0 else Driver.DWARF)
	driver.position = camera.basis.x * (float(slot) * 2.25 - 1.125)
	stage.add_child(driver)
	var deck := Deck.new()
	deck.name = "Deck"
	driver.add_child(deck)
	deck.build(driver)
	drivers[slot] = driver
	if drivers[0] and drivers[1]:
		mesh_labels.text = "Goliath stand-in (%s)     ·     Dwarf stand-in (%s)" % [drivers[0].fit.label, drivers[1].fit.label]
		play(selected)


func play(index: int) -> void:
	is_playing_all = false
	select_action(index)


func select_action(index: int) -> void:
	selected = index
	elapsed = 0.0
	title.text = Actions.ACTIONS[selected][0]
	var kind: String = Actions.ACTIONS[selected][1]
	camera.size = 5.5 if kind.begins_with("lance") else (4.25 if kind.get_slice("_", 0) in ["mace", "sword", "javelin"] else 3.8)
	for driver in drivers:
		driver.pose.channels.clear()
		Actions.start(driver, Actions.ACTIONS[selected][1])


func _process(delta: float) -> void:
	var dt := delta * (.25 if slow else 1.0)
	elapsed += dt
	var action: Array = Actions.ACTIONS[selected]
	if is_playing_all and elapsed >= float(action[2]) + .35:
		if selected + 1 < Actions.ACTIONS.size():
			select_action(selected + 1)
			action = Actions.ACTIONS[selected]
		else:
			is_playing_all = false
	var loop: bool = elapsed > float(action[2]) and (is_playing_all or action[1] in [
		"sword_fore", "sword_back", "mace_fore", "mace_back", "javelin_shot", "crossbow_shot", "crossbow_reload"]
		or Actions.Pose.ANIM_TIME.has(action[1]) or action[1] == "wall")
	if loop and not is_playing_all and elapsed > float(action[2]) + 1.1:
		select_action(selected)
	for driver in drivers:
		driver.signals = Actions.signals_for(driver, "drive" if loop else action[1], elapsed, controls)
		driver.advance(dt)
		driver.get_node("Deck").update_reins(driver)
	skeleton_mesh.clear_surfaces()
	if skeleton:
		skeleton_mesh.surface_begin(Mesh.PRIMITIVE_LINES)
		for driver in drivers:
			for i in range(2, driver.rig.get_bone_count()):
				var parent: int = driver.rig.get_bone_parent(i)
				skeleton_mesh.surface_add_vertex(driver.to_global(driver.rig.get_bone_global_pose(i).origin))
				skeleton_mesh.surface_add_vertex(driver.to_global(driver.rig.get_bone_global_pose(parent).origin))
		skeleton_mesh.surface_end()
