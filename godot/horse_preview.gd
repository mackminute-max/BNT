extends Node3D

const Rig := preload("res://horse_rig.gd")
const GAITS := ["Walk", "Trot", "Canter", "Gallop"]
const SPEEDS := [15.0, 35.0, 59.0, 90.0]
const VIEWS := [Vector3(4, 0.36, 0), Vector3(0, 0.42, 4),
	Vector3(0, 0.42, -4), Vector3(3.1, 0.64, 2.4)]
const IVORY := Color("#fff1d2")
const GOLD := Color("#eeb955")
const INK := Color("#222639")
const MINT := Color("#7aefbf")
const ORANGE := Color("#ffa66b")

var horse: Rig
var camera := Camera3D.new()
var lines := MeshInstance3D.new()
var line_mesh := ImmediateMesh.new()
var line_material := StandardMaterial3D.new()
var stripes: Array[MeshInstance3D] = []
var indicators: Array[MeshInstance3D] = []
var speed := HSlider.new()
var status := Label.new()
var speed_label := Label.new()
var coat := OptionButton.new()
var species := OptionButton.new()
var paused := false
var slow := false
var show_rig := false
var view := 3

func _ready() -> void:
	build_stage()
	build_controls()
	select_species(0)
	set_view(3)

func build_stage() -> void:
	var environment := WorldEnvironment.new()
	environment.environment = Environment.new()
	environment.environment.background_mode = Environment.BG_COLOR
	environment.environment.background_color = Color("#334054")
	environment.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.environment.ambient_light_color = Color("#d4e3fb")
	environment.environment.ambient_light_energy = 0.68
	add_child(environment)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-51, 29, 0)
	sun.light_color = Color("#ffe2b9")
	sun.light_energy = 1.08
	sun.shadow_enabled = true
	add_child(sun)
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 3.0
	add_child(camera)
	camera.current = true
	box(Vector3(0, -0.052, 0), Vector3(17, 0.10, 21), material(Color("#46566a")))
	var stripe := material(Color("#71859c"))
	for i in 38:
		stripes.append(box(Vector3(0, 0, 0), Vector3(15, 0.003, 0.011), stripe))
	for i in range(-4, 5):
		box(Vector3(i * 0.5, 0, 0), Vector3(0.012, 0.003, 20), stripe)
	box(Vector3(0, 0, 0), Vector3(0.018, 0.004, 20), material(GOLD.darkened(0.27)))
	for i in 4:
		var marker := MeshInstance3D.new()
		var cylinder := CylinderMesh.new()
		cylinder.top_radius = 0.048
		cylinder.bottom_radius = 0.048
		cylinder.height = 0.007
		marker.mesh = cylinder
		marker.material_override = material(MINT, true)
		add_child(marker)
		indicators.append(marker)
	line_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	line_material.vertex_color_use_as_albedo = true
	line_material.no_depth_test = true
	lines.mesh = line_mesh
	add_child(lines)

func material(color: Color, unshaded := false) -> StandardMaterial3D:
	var result := StandardMaterial3D.new()
	result.albedo_color = color
	result.roughness = 1.0
	if unshaded:
		result.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return result

func box(at: Vector3, size: Vector3, paint: Material) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	node.mesh = mesh
	node.position = at
	node.material_override = paint
	add_child(node)
	return node

func build_controls() -> void:
	var canvas := CanvasLayer.new()
	add_child(canvas)
	var frame := PanelContainer.new()
	frame.position = Vector2(24, 24)
	frame.custom_minimum_size.x = 390
	frame.add_theme_stylebox_override("panel", style(Color("#1e2334"), Color("#566782"), 15))
	frame.theme = controls_theme()
	canvas.add_child(frame)
	var rows := VBoxContainer.new()
	rows.add_theme_constant_override("separation", 12)
	frame.add_child(rows)
	var title := Label.new()
	title.text = "Horse Rig"
	title.add_theme_font_size_override("font_size", 30)
	title.add_theme_color_override("font_color", GOLD)
	rows.add_child(title)
	speed_label.text = "Pace  0 / 100"
	rows.add_child(speed_label)
	speed.max_value = 100.0
	speed.step = 0.25
	speed.custom_minimum_size.y = 26
	speed.value_changed.connect(func(value: float) -> void:
		horse.follow_pace(value)
		speed_label.text = "Pace  %d / 100" % roundi(value))
	rows.add_child(speed)
	var gait_row := row(rows)
	button(gait_row, "Stand", func() -> void: speed.value = 0)
	for i in 4:
		button(gait_row, GAITS[i], func() -> void: speed.value = SPEEDS[i])
	var view_row := row(rows)
	for i in VIEWS.size():
		button(view_row, ["Side", "Front", "Rear", "3/4"][i], func() -> void: set_view(i))
	var toggles := row(rows)
	button(toggles, "Pause", func() -> void: paused = not paused, true)
	button(toggles, "Slow ×¼", func() -> void: slow = not slow, true)
	button(toggles, "Skeleton", func() -> void: show_rig = not show_rig, true)
	var reactions := row(rows)
	button(reactions, "Hit", func() -> void: horse.hit(Vector3(-1, 0, -0.35), 0.85))
	button(reactions, "Stumble", func() -> void: horse.stumble(0.85))
	button(reactions, "Rear up", func() -> void: horse.rear())
	var appearance := row(rows)
	coat.add_item("Repaint")
	coat.add_item("Original texture")
	for label in Rig.COAT_NAMES:
		coat.add_item(label)
	coat.item_selected.connect(select_coat)
	appearance.add_child(coat)
	species.add_item("Horse")
	species.add_item("Heavy gait")
	species.item_selected.connect(select_species)
	appearance.add_child(species)
	rows.add_child(status)

func row(rows: VBoxContainer) -> HBoxContainer:
	var result := HBoxContainer.new()
	result.add_theme_constant_override("separation", 7)
	rows.add_child(result)
	return result

func button(parent: HBoxContainer, label: String, action: Callable, toggle := false) -> void:
	var result := Button.new()
	result.text = label
	result.toggle_mode = toggle
	result.pressed.connect(action)
	parent.add_child(result)

func style(fill: Color, edge: Color, margin_size: int) -> StyleBoxFlat:
	var result := StyleBoxFlat.new()
	result.bg_color = fill
	result.border_color = edge
	result.set_border_width_all(1)
	result.set_corner_radius_all(5)
	for side in [SIDE_LEFT, SIDE_RIGHT, SIDE_TOP, SIDE_BOTTOM]:
		result.set_content_margin(side, margin_size)
	return result

func controls_theme() -> Theme:
	var ui := Theme.new()
	ui.default_font_size = 18
	ui.set_color("font_color", "Label", IVORY)
	for type in ["Button", "OptionButton", "PopupMenu"]:
		ui.set_color("font_color", type, IVORY)
		ui.set_color("font_hover_color", type, Color.WHITE)
		ui.set_color("font_focus_color", type, Color.WHITE)
		ui.set_color("font_pressed_color", type, Color("#161b27"))
		ui.set_color("font_hover_pressed_color", type, Color("#161b27"))
		ui.set_color("font_disabled_color", type, Color("#a9b3c7"))
		ui.set_stylebox("normal", type, style(Color("#34435d"), Color("#657992"), 7))
		ui.set_stylebox("hover", type, style(Color("#4b607e"), Color("#9eb8d7"), 7))
		ui.set_stylebox("pressed", type, style(GOLD, Color("#ffdf99"), 7))
		ui.set_stylebox("hover_pressed", type, style(GOLD.lightened(0.19), Color("#ffdf99"), 7))
		ui.set_stylebox("disabled", type, style(Color("#272e40"), Color("#475572"), 7))
	ui.set_stylebox("panel", "PopupMenu", style(INK, Color("#657992"), 6))
	ui.set_stylebox("hover", "PopupMenu", style(Color("#4b607e"), Color("#9eb8d7"), 3))
	return ui

func select_coat(index: int) -> void:
	if index < 2:
		horse.set_repaint(index == 0)
	else:
		horse.set_coat_color(Color(Rig.COAT_COLORS[index - 2]))

func select_species(index: int) -> void:
	if horse:
		horse.queue_free()
	horse = Rig.new()
	horse.species = Rig.HORSE if index == 0 else Rig.HEAVY
	horse.manual = true
	add_child(horse)
	horse.follow_pace(speed.value)
	select_coat(coat.selected)

func set_view(index: int) -> void:
	view = index
	var center := Vector3(0, 1.02, 0)
	camera.position = center + VIEWS[view]
	camera.look_at(center)
	# Leave room for the controls on the left.
	camera.h_offset = -0.9

func _process(delta: float) -> void:
	if not paused:
		horse.step(delta * (0.25 if slow else 1.0))
	update_display()

func update_display() -> void:
	for i in stripes.size():
		stripes[i].position.z = i * 0.5 - 9.0 - fposmod(horse.ground_distance, 0.5)
	for i in 4:
		var leg := horse.legs[i]
		indicators[i].position = Vector3(leg.actual_toe.x, 0.014, leg.actual_toe.z)
		indicators[i].material_override.albedo_color = MINT if leg.supporting else ORANGE
	var gait: String = "Stand" if horse.pace < 0.5 else GAITS[roundi(horse.gait_mix)]
	status.text = "%s  •  %.2f units/s\nGreen = contact    Amber = swing" % [gait, horse.ground_speed]
	line_mesh.clear_surfaces()
	if show_rig:
		line_mesh.surface_begin(Mesh.PRIMITIVE_LINES, line_material)
		for i in horse.pose.size():
			var parent := horse.parents[i]
			if parent >= 0:
				line_mesh.surface_set_color(GOLD if i < 12 else MINT)
				line_mesh.surface_add_vertex(horse.pose[parent].origin)
				line_mesh.surface_add_vertex(horse.pose[i].origin)
		for leg in horse.legs:
			line_mesh.surface_set_color(ORANGE)
			line_mesh.surface_add_vertex(horse.pose[leg.bones[-1]].origin)
			line_mesh.surface_add_vertex(leg.actual_toe)
		line_mesh.surface_end()

