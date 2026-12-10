extends Node3D

const BURGUNDY := "#78263d"
const BRASS := "#b77b37"
const GOLD := "#f0be60"
const INK := "#211f2a"
const SLATE := "#3b3d4b"

var turnout := Node3D.new()
var car := Node3D.new()
const ChariotFit := preload("res://chariot_fit.gd")
const HorseRig := preload("res://horse_rig.gd")
const DriverModel := preload("res://driver_model.gd")
const DriverAppearance := preload("res://generated_driver.gd")

var driver := Node3D.new()
var use_t_pose_driver := false
var use_driver_team_colors := false
var use_rigged_horses := false
var horse_coat := -1
var use_orc_driver := false
var use_zarashi_driver := false
var race_horses: Array[HorseRig] = []
var rigged_driver: DriverModel
var imported_chariot: ChariotFit
static var shaft_material: StandardMaterial3D
var driver_terrain := Vector2.ZERO
var driver_terrain_ready := false
var wheels: Array[Node3D] = []
var horse_rigs: Array[Dictionary] = []
var reins: Array[MeshInstance3D] = []
var dust := GPUParticles3D.new()
var gait_phase := 0.0
var team_color := BURGUNDY
var trim_color := GOLD
static var paints: Dictionary = {}
static var terrain_tiles: Dictionary = {}
const FROSTGATE_TERRAIN := preload("res://frostgate_terrain.gdshader")
static var meshes: Dictionary = {}
static var outline_shader: Shader
static var outline_materials: Dictionary = {}
var outline_meshes: Dictionary = {}
var painted_gate_ink: Array[MeshInstance3D] = []
var outline_proxies: Array[MeshInstance3D] = []
var frostgate_mount: Node3D
var uses_imported_gate := false
var uses_painted_gate := false
var uses_painted_model_gate := false
const ImportedGate := preload("res://imported_frostgate.gd")
const ModeledGate := preload("res://frostgate_gate.gd")
const NorthreachSmallBuilding := preload("res://assets/terrain/northreach_small_building.tscn")
const NorthreachBannerStand := preload("res://assets/terrain/northreach_banner_stand.tscn")
const NorthreachStable := preload("res://assets/terrain/northreach_stable.tscn")
const LeaningMonolith := preload("res://assets/terrain/leaning_monolith_dry.tscn")
const SplitBlock := preload("res://assets/terrain/split_block_dry.tscn")
const FROSTGATE_LAYOUT := "res://assets/terrain/frostgate-scenery.json"
const NorthreachPines := [
	preload("res://assets/terrain/northreach_pine_tiered.tscn"),
	preload("res://assets/terrain/northreach_pine_spire.tscn"),
	preload("res://assets/terrain/northreach_pine_spreading.tscn"),
	preload("res://assets/terrain/northreach_pine_full.tscn"),
	preload("res://assets/terrain/northreach_pine_compact.tscn"),
	preload("res://assets/terrain/northreach_pine_leaning.tscn"),
]


func _ready() -> void:
	add_child(turnout)
	turnout.add_child(car)
	build_turnout()
	build_dust()
	for child in turnout.find_children("*", "MeshInstance3D", true, false):
		var mesh_instance := child as MeshInstance3D
		var size: Vector3 = mesh_instance.get_aabb().size * mesh_instance.global_basis.get_scale().abs()
		var dimensions := [size.x, size.y, size.z]
		dimensions.sort()
		if dimensions[1] >= 0.32:
			outline_meshes[mesh_instance] = 1.75


func set_outlines(enabled: bool) -> void:
	for mesh_instance in outline_meshes:
		mesh_instance.material_overlay = comic_outline(outline_meshes[mesh_instance]) if enabled else null
	for mesh_instance in painted_gate_ink:
		mesh_instance.material_overlay = comic_outline(3.0, ModeledGate.PAINTED_OUTLINE_WIDTH) if enabled else null
	for proxy in outline_proxies:
		proxy.visible = enabled


func comic_outline(pixels: float, width := 0.038) -> ShaderMaterial:
	if not outline_shader:
		outline_shader = Shader.new()
		outline_shader.code = """
shader_type spatial;
render_mode unshaded, cull_front, depth_draw_never, world_vertex_coords, shadows_disabled;
uniform float pixels = 1.5;
uniform float width = 0.038;

void vertex() {
	vec4 clip = PROJECTION_MATRIX * VIEW_MATRIX * vec4(VERTEX, 1.0);
	if (clip.w > 0.05) {
		vec4 shell = PROJECTION_MATRIX * VIEW_MATRIX * vec4(VERTEX + normalize(NORMAL) * width, 1.0);
		vec2 delta = (shell.xy / max(shell.w, 0.01) - clip.xy / clip.w) * VIEWPORT_SIZE * 0.5;
		float projected_width = length(delta);
		// Preserve the close outline and increase the width when the mesh recedes.
		vec2 nudge = delta * (max(projected_width, pixels) / max(projected_width, 0.001));
		clip.xy += nudge * 2.0 * clip.w / VIEWPORT_SIZE;
	}
	POSITION = clip;
}
void fragment() {
	ALBEDO = vec3(0.009, 0.007, 0.010);
}
"""
	var key := Vector2(pixels, width)
	if not outline_materials.has(key):
		var material := ShaderMaterial.new()
		material.shader = outline_shader
		material.set_shader_parameter("pixels", pixels)
		material.set_shader_parameter("width", width)
		outline_materials[key] = material
	return outline_materials[key]


func paint(hex: String) -> StandardMaterial3D:
	if not paints.has(hex):
		var material := StandardMaterial3D.new()
		material.albedo_color = Color(hex)
		material.roughness = 0.83
		if hex in [BRASS, GOLD]:
			material.metallic = 0.26
			material.roughness = 0.48
		paints[hex] = material
	return paints[hex]


func model(parent: Node3D, mesh: Mesh, position_: Vector3, material: Material = null) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = material
	node.position = position_
	parent.add_child(node)
	return node


func box(parent: Node3D, size: Vector3, at: Vector3, material: Material) -> MeshInstance3D:
	var key := [0, size]
	if not meshes.has(key):
		var mesh := BoxMesh.new()
		mesh.size = size
		meshes[key] = mesh
	return model(parent, meshes[key], at, material)


func shape(parent: Node3D, size: Vector3, at: Vector3, color: String, pitch := 0.0) -> MeshInstance3D:
	if not meshes.has(1):
		var mesh := SphereMesh.new()
		mesh.radial_segments = 14
		mesh.rings = 7
		meshes[1] = mesh
	var node := model(parent, meshes[1], at, paint(color))
	node.scale = size
	node.rotation.x = pitch
	return node


func cylinder(parent: Node3D, radius_top: float, radius_bottom: float, at: Vector3,
		height: float, color: String, sides := 12) -> MeshInstance3D:
	var key := [2, radius_top, radius_bottom, height, sides]
	if not meshes.has(key):
		var mesh := CylinderMesh.new()
		mesh.top_radius = radius_top
		mesh.bottom_radius = radius_bottom
		mesh.height = height
		mesh.radial_segments = sides
		meshes[key] = mesh
	return model(parent, meshes[key], at, paint(color))


func set_link(node: MeshInstance3D, a: Vector3, b: Vector3, width: float) -> void:
	node.position = (a + b) * 0.5
	node.quaternion = Quaternion(Vector3.UP, (b - a).normalized())
	node.scale = Vector3(width, a.distance_to(b), width)


func link(parent: Node3D, a: Vector3, b: Vector3, width: float, color: String,
		taper := 0.75) -> MeshInstance3D:
	var node := cylinder(parent, taper, 1.0, Vector3.ZERO, 1.0, color, 8)
	set_link(node, a, b, width)
	return node


func gilded_box(parent: Node3D, size: Vector3, at: Vector3, color: String) -> MeshInstance3D:
	var node := box(parent, size, at, paint(color))
	return node


func build_turnout() -> void:
	var wood := "#513042"
	var leather := "#3a2929"
	if use_rigged_horses:
		imported_chariot = ChariotFit.new()
		imported_chariot.position.z = -.92
		car.add_child(imported_chariot)
		if not imported_chariot.assemble():
			imported_chariot.queue_free()
			imported_chariot = null
	if imported_chariot == null:
		build_placeholder_chariot(wood)
	else:
		build_draft_gear(leather)
	for side: float in [-1.0, 1.0]:
		var root := Node3D.new()
		root.position.x = side * 0.92
		root.position.z = 2.67
		turnout.add_child(root)
		if use_rigged_horses:
			var horse := HorseRig.new()
			horse.scale = Vector3.ONE * 1.44
			root.add_child(horse)
			if horse_coat >= 0:
				horse.set_coat_color(Color(HorseRig.COAT_COLORS[horse_coat]))
			horse.player.advance(0.0)
			horse.player.seek(0.6 if side < 0.0 else 1.35, true)
			race_horses.append(horse)
		else:
			horse_rigs.append(build_horse(root, side))
		if imported_chariot == null:
			link(turnout, Vector3(side * 0.96, 0.98, -0.20), Vector3(side * 1.18, 1.37, 3.28), 0.048, leather, 1.0)
		reins.append(link(turnout, Vector3(0, 2, 0), Vector3(side, 2, 4), 0.026, "#594035", 1.0))
		reins.append(link(turnout, Vector3(side, 2, 4), Vector3(side, 2, 4.1), 0.022, "#594035", 1.0))
	car.add_child(driver)
	driver.position = Vector3(0, 0.94, -1.03)
	if imported_chariot != null:
		driver.position = imported_chariot.position + imported_chariot.standing_point()
	if use_t_pose_driver:
		rigged_driver = DriverModel.new()
		rigged_driver.use_generated_mesh = true
		rigged_driver.use_t_pose = true
		rigged_driver.use_orc = use_orc_driver
		rigged_driver.use_zarashi = use_zarashi_driver
		driver.add_child(rigged_driver)
		if not rigged_driver.player.has_animation("Ready"):
			return
		if use_driver_team_colors:
			var mesh := rigged_driver.rig.get_node("GeneratedSkin") as MeshInstance3D
			var atlas: Texture2D
			if use_orc_driver or use_zarashi_driver:
				var material := mesh.mesh.surface_get_material(0) as StandardMaterial3D
				atlas = material.albedo_texture
			if use_zarashi_driver:
				mesh.material_override = DriverAppearance.zarashi_team_material(Color(team_color), Color(trim_color), atlas)
			else:
				mesh.material_override = DriverAppearance.team_material(Color(team_color), Color(trim_color), atlas)
		rigged_driver.player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		rigged_driver.play_clip("Ready", 0.0)
		rigged_driver.player.advance(0.0)
		return
	build_placeholder_driver(wood, leather)


func build_placeholder_chariot(wood: String) -> void:
	gilded_box(car, Vector3(2.48, 0.21, 2.00), Vector3(0, 0.79, -1.12), wood)
	gilded_box(car, Vector3(2.53, 0.10, 2.04), Vector3(0, 0.90, -1.12), BRASS)
	gilded_box(car, Vector3(2.34, 0.66, 0.18), Vector3(0, 1.23, -2.08), team_color)
	gilded_box(car, Vector3(2.38, 0.10, 0.20), Vector3(0, 1.58, -2.08), trim_color)
	gilded_box(car, Vector3(2.45, 0.57, 0.24), Vector3(0, 1.26, -0.22), team_color)
	gilded_box(car, Vector3(2.50, 0.10, 0.28), Vector3(0, 1.58, -0.22), trim_color)
	for side in [-1.0, 1.0]:
		var cheek := gilded_box(car, Vector3(0.22, 0.50, 1.86), Vector3(side * 1.10, 1.13, -1.15), team_color)
		cheek.rotation.z = -side * 0.19
		link(car, Vector3(side * 1.13, 1.42, -2.07), Vector3(side * 1.13, 1.56, -0.2), 0.065, trim_color, 1.0)
		link(car, Vector3(side * 1.00, 1.00, -2.18), Vector3(side * 0.72, 1.37, -2.18), 0.032, trim_color, 1.0)
		var wheel := Node3D.new()
		wheel.position = Vector3(side * 1.40, 0.88, -1.22)
		car.add_child(wheel)
		wheels.append(wheel)
		var rim := TorusMesh.new()
		rim.inner_radius = 0.71
		rim.outer_radius = 0.89
		rim.rings = 20
		rim.ring_segments = 8
		model(wheel, rim, Vector3.ZERO, paint(INK)).rotation.z = TAU * 0.25
		var inset := TorusMesh.new()
		inset.inner_radius = 0.72
		inset.outer_radius = 0.78
		inset.rings = 20
		inset.ring_segments = 6
		model(wheel, inset, Vector3(side * 0.072, 0, 0), paint(BRASS)).rotation.z = TAU * 0.25
		for spoke in range(8):
			var angle := spoke * TAU / 8
			var tip := Vector3(0, cos(angle), sin(angle)) * 0.76
			link(wheel, tip * 0.18, tip, 0.065, BRASS, 0.70)
		cylinder(wheel, 0.18, 0.24, Vector3(side * 0.13, 0, 0), 0.36, trim_color, 8).rotation.z = TAU * 0.25
	cylinder(car, 0.34, 0.34, Vector3(0, 1.26, -2.19), 0.10, BRASS, 8).rotation.x = TAU * 0.25
	cylinder(car, 0.26, 0.26, Vector3(0, 1.26, -2.25), 0.07, INK, 8).rotation.x = TAU * 0.25
	bolt(car, Vector3(0, 1.26, -2.295), 0.25, trim_color)
	link(turnout, Vector3(0, 0.94, -0.32), Vector3(0, 1.34, 3.48), 0.085, wood)
	link(turnout, Vector3(-1.22, 1.39, 3.35), Vector3(1.22, 1.39, 3.35), 0.077, BRASS, 1.0)

func build_draft_gear(leather: String) -> void:
	var shaft := link(turnout, Vector3(0, .78, -.69), Vector3(0, 1.42, 3.43), .081, "#795033", .72)
	var yoke := link(turnout, Vector3(-1.12, 1.42, 3.43), Vector3(1.12, 1.42, 3.43), .071, "#795033", 1.0)
	if shaft_material == null:
		shaft_material = paint("#795033").duplicate() as StandardMaterial3D
		shaft_material.albedo_color = Color.WHITE
		var grain := FastNoiseLite.new()
		grain.seed = 928
		grain.frequency = .16
		var image := Image.create_empty(64, 128, true, Image.FORMAT_RGB8)
		for y in image.get_height():
			for x in image.get_width():
				var shade := grain.get_noise_2d(x, y * .12) * .5 + .5
				image.set_pixel(x, y, Color("#49301c").lerp(Color("#bc8752"), shade))
		image.generate_mipmaps()
		shaft_material.albedo_texture = ImageTexture.create_from_image(image)
	shaft.material_override = shaft_material
	yoke.material_override = shaft_material
	for side: float in [-1.0, 1.0]:
		link(turnout, Vector3(side * 1.09, 1.42, 3.43), Vector3(side * 1.02, 1.52, 3.23),
			.045, leather, 1.0)
		link(turnout, Vector3(side * .77, 1.42, 3.43), Vector3(side * .81, 1.53, 3.21),
			.045, leather, 1.0)


func build_placeholder_driver(wood: String, leather: String) -> void:
	for side in [-1.0, 1.0]:
		link(driver, Vector3(side * 0.19, 0.86, 0), Vector3(side * 0.30, 0.41, 0.13), 0.135, "#6e4352")
		link(driver, Vector3(side * 0.30, 0.41, 0.13), Vector3(side * 0.34, 0.10, -0.13), 0.115, leather)
		shape(driver, Vector3(0.32, 0.20, 0.45), Vector3(side * 0.34, 0.11, -0.03), INK)
		link(driver, Vector3(side * 0.33, 1.35, 0.03), Vector3(side * 0.43, 1.12, 0.35), 0.133, "#9f6448")
		link(driver, Vector3(side * 0.43, 1.12, 0.35), Vector3(side * 0.25, 1.18, 0.71), 0.099, BRASS)
		shape(driver, Vector3(0.19, 0.18, 0.25), Vector3(side * 0.25, 1.18, 0.72), leather)
		shape(driver, Vector3(0.37, 0.24, 0.39), Vector3(side * 0.42, 1.38, 0.03), BRASS)
	shape(driver, Vector3(0.92, 0.87, 0.52), Vector3(0, 1.14, 0), team_color, -0.12)
	shape(driver, Vector3(0.73, 0.48, 0.48), Vector3(0, 0.83, -0.09), wood)
	shape(driver, Vector3(0.59, 0.56, 0.57), Vector3(0, 1.72, 0.14), "#ab7251")
	shape(driver, Vector3(0.67, 0.45, 0.64), Vector3(0, 1.87, 0.12), INK)
	link(driver, Vector3(-0.34, 1.77, 0.12), Vector3(0.34, 1.77, 0.12), 0.071, trim_color, 1.0)
	shape(driver, Vector3(0.13, 0.33, 0.60), Vector3(0, 2.08, 0.08), "#9b3547", 0.10)
	link(driver, Vector3(-0.25, 1.37, -0.25), Vector3(0.22, 0.88, -0.29), 0.075, BRASS, 1.0)


func build_horse(root: Node3D, side: float) -> Dictionary:
	var coat := "#9a573a" if side < 0 else "#78412f"
	var light := "#bd8155" if side < 0 else "#995b45"
	var hide := "#34252a"
	var body := Node3D.new()
	root.add_child(body)
	shape(body, Vector3(1.00, 1.06, 2.00), Vector3(0, 1.52, -0.05), coat)
	shape(body, Vector3(1.02, 1.11, 1.12), Vector3(0, 1.52, -0.70), light)
	shape(body, Vector3(0.88, 1.12, 0.99), Vector3(0, 1.51, 0.65), coat)
	shape(body, Vector3(0.62, 1.35, 0.80), Vector3(0, 1.99, 0.81), light, 0.57)
	shape(body, Vector3(0.28, 1.02, 0.46), Vector3(0, 2.14, 0.60), hide, 0.53)
	var head := Node3D.new()
	head.position = Vector3(0, 2.42, 1.24)
	body.add_child(head)
	shape(head, Vector3(0.55, 0.66, 0.58), Vector3(0, 0.03, 0), coat, -0.30)
	shape(head, Vector3(0.43, 0.67, 0.49), Vector3(0, -0.18, 0.27), light, -0.52)
	shape(head, Vector3(0.50, 0.28, 0.40), Vector3(0, -0.39, 0.41), hide)
	shape(head, Vector3(0.15, 0.37, 0.15), Vector3(0, 0.32, 0.17), "#f0cd9f", -0.24)
	for x in [-1.0, 1.0]:
		link(head, Vector3(x * 0.15, 0.28, -0.10), Vector3(x * 0.23, 0.58, -0.12), 0.102, coat, 0.18)
		shape(head, Vector3(0.075, 0.11, 0.12), Vector3(x * 0.24, 0.05, 0.12), INK)
		link(head, Vector3(x * 0.24, 0.24, -0.11), Vector3(x * 0.23, -0.29, 0.34), 0.036, hide, 1.0)
		shape(head, Vector3(0.08, 0.15, 0.14), Vector3(x * 0.26, -0.26, 0.29), trim_color)
	link(head, Vector3(-0.22, -0.28, 0.46), Vector3(0.22, -0.28, 0.46), 0.045, team_color, 1.0)
	for side_x in [-1.0, 1.0]:
		link(body, Vector3(side_x * 0.44, 1.22, 0.55), Vector3(side_x * 0.34, 1.93, 0.56), 0.082, hide, 1.0)
		shape(body, Vector3(0.15, 0.19, 0.22), Vector3(side_x * 0.46, 1.40, 0.65), trim_color)
	link(body, Vector3(-0.40, 1.28, 0.85), Vector3(0.40, 1.28, 0.85), 0.092, team_color, 1.0)
	var tail := Node3D.new()
	tail.position = Vector3(0, 1.60, -1.0)
	body.add_child(tail)
	link(tail, Vector3.ZERO, Vector3(0.02, -0.48, -0.38), 0.125, hide, 0.62)
	link(tail, Vector3(0.02, -0.46, -0.37), Vector3(-0.05, -0.83, -0.54), 0.084, hide, 0.20)
	var legs: Array[Dictionary] = []
	for fore in [false, true]:
		for x in [-1.0, 1.0]:
			var hip := Vector3(x * 0.32, 1.46 if fore else 1.53, 0.61 if fore else -0.66)
			var upper := link(root, hip, hip - Vector3.UP * 0.6, 0.19 if fore else 0.25, coat, 0.65)
			var lower := link(root, hip, hip - Vector3.UP * 0.6, 0.113, light, 0.74)
			var hoof := gilded_box(root, Vector3(0.23, 0.19, 0.31), Vector3.ZERO, hide)
			legs.append({"hip": hip, "fore": fore, "mirror": x, "upper": upper, "lower": lower, "hoof": hoof})
	return {"root": root, "body": body, "head": head, "tail": tail, "legs": legs, "side": side}


func bolt(parent: Node3D, at: Vector3, size: float, color := GOLD) -> void:
	var silhouette := [Vector2(-0.25, 0.52), Vector2(0.43, 0.52), Vector2(0.11, 0.08),
		Vector2(0.40, 0.08), Vector2(-0.44, -0.60), Vector2(-0.15, -0.11), Vector2(-0.43, -0.11)]
	var triangles := Geometry2D.triangulate_polygon(PackedVector2Array(silhouette))
	var mesh := SurfaceTool.new()
	mesh.begin(Mesh.PRIMITIVE_TRIANGLES)
	for index in triangles:
		var p: Vector2 = silhouette[index]
		mesh.set_normal(Vector3.BACK)
		mesh.add_vertex(Vector3(p.x, p.y, 0) * size)
	var emblem := paint(color).duplicate() as StandardMaterial3D
	emblem.cull_mode = BaseMaterial3D.CULL_DISABLED
	model(parent, mesh.commit(), at, emblem)


func animate(delta: float, speed: float, steer: float, active: bool) -> void:
	var travel := clampf(speed / 30.0, 0.0, 1.0)
	var moving := smoothstep(0.15, 4.0, speed)
	var canter := smoothstep(7.0, 20.0, speed)
	gait_phase = fmod(gait_phase + delta * (4.9 + speed * 0.47) * moving, TAU)
	car.rotation.z = lerpf(car.rotation.z, steer * travel * 0.07, minf(delta * 9.0, 1))
	if rigged_driver != null:
		animate_rigged_driver(delta, travel, moving, steer)
	for i in horse_rigs.size():
		var rig := horse_rigs[i]
		var phase := gait_phase + float(i) * 0.71
		var bob := sin(phase * 2.0) * lerpf(0.033, 0.089, canter) * moving
		rig.body.position.y = bob
		rig.body.rotation.x = sin(phase) * 0.064 * canter
		rig.body.rotation.z = steer * 0.075 * travel
		rig.head.rotation.x = sin(phase + 0.8) * 0.10 * moving - 0.10 * canter
		rig.tail.rotation.y = sin(phase + 1.3) * 0.24 * moving
		for leg in rig.legs:
			var hip: Vector3 = leg.hip + Vector3.UP * bob
			var trot_offset := 0.0 if leg.fore == (leg.mirror < 0.0) else PI
			var gallop_offset: float = (0.1 if leg.fore else 2.3) + float(leg.mirror) * 0.48
			var step := phase + lerp_angle(trot_offset, gallop_offset, canter)
			var reach := cos(step) * lerpf(0.37, 0.89, canter) * moving
			var lift := pow(maxf(0, sin(step)), 1.45) * lerpf(0.28, 0.64, canter) * moving
			var foot := Vector3(hip.x, 0.11 + lift, hip.z + reach + (0.06 if leg.fore else 0.02))
			var knee := hip.lerp(foot, 0.52)
			knee.z += (0.17 if leg.fore else -0.26) + lift * (0.36 if leg.fore else -0.48)
			set_link(leg.upper, hip, knee, 0.19 if leg.fore else 0.235)
			set_link(leg.lower, knee, foot, 0.115)
			leg.hoof.position = foot
			leg.hoof.rotation.x = clampf(-reach * 0.30, -0.38, 0.38)
		var side := float(rig.side)
		update_rein(i, side, rig.head.to_global(Vector3(-side * 0.24, -0.26, 0.29)), travel)
	for i in race_horses.size():
		var horse := race_horses[i]
		var side := -1.0 if i == 0 else 1.0
		horse.follow_pace(speed * 2.4)
		update_rein(i, side, horse.bit_position(-side), travel)
	if rigged_driver == null:
		driver.rotation.x = -0.12 * travel + sin(gait_phase * 2.0) * travel * 0.045
		driver.rotation.z = -steer * travel * 0.12
	for wheel in wheels:
		wheel.rotate_x(speed * delta / 0.89)
	if imported_chariot != null:
		imported_chariot.roll_forward(speed * delta)
	dust.emitting = active and speed > 7.0


func animate_rigged_driver(delta: float, travel: float, moving: float, steer: float) -> void:
	rigged_driver.player.advance(delta)
	if rigged_driver.player.assigned_animation != "Ready":
		return
	var terrain := Vector2(turnout.basis.z.y, turnout.basis.x.y)
	if not driver_terrain_ready:
		driver_terrain = terrain
		driver_terrain_ready = true
	driver_terrain = driver_terrain.lerp(terrain, 1.0 - exp(-7.0 * delta))
	var change := (terrain - driver_terrain).limit_length(.18)
	var ripple := sin(gait_phase) + .24 * sin(gait_phase * 2.0 - .8)
	var bounce := moving * ripple * lerpf(.012, .037, travel)
	var compression := minf(change.length() * .19, .026) * moving
	var shift := Vector3(-steer * .015 * travel + change.y * .11 * moving,
		bounce - .013 * travel - compression, -absf(bounce) * .33)
	var upper := Vector3(-.56 * bounce - change.x * .42 * moving, 0,
		steer * .053 * travel + change.y * .5 * moving)
	rigged_driver.apply_driving_motion(shift, upper)


static func pace_percent(speed: float) -> int:
	return clampi(roundi(speed * 2.4), 0, 100)


func update_rein(index: int, side: float, bit_position: Vector3, travel: float) -> void:
	var hand := turnout.to_local(driver_hand_position(side))
	var bit := turnout.to_local(bit_position)
	var sag := (hand + bit) * 0.5 - Vector3.UP * lerpf(0.26, 0.09, travel)
	set_link(reins[index * 2], hand, sag, 0.029)
	set_link(reins[index * 2 + 1], sag, bit, 0.026)


func driver_hand_position(side: float) -> Vector3:
	if rigged_driver != null:
		var bone := "Hand.L" if side < 0.0 else "Hand.R"
		var grip: BoneAttachment3D = rigged_driver.sockets[bone]
		return grip.to_global(Vector3(side * 0.08, 0.0, 0.02))
	return driver.to_global(Vector3(side * 0.25, 1.18, 0.72))


func build_dust() -> void:
	dust.position = Vector3(0, 0.24, -1.8)
	dust.amount = 52
	dust.lifetime = 0.83
	dust.emitting = false
	dust.visibility_aabb = AABB(Vector3(-25, -4, -55), Vector3(50, 15, 65))
	var emitter := ParticleProcessMaterial.new()
	emitter.direction = Vector3(0, 0.48, -1)
	emitter.spread = 26
	emitter.gravity = Vector3(0, 0.35, 0)
	emitter.initial_velocity_min = 2.0
	emitter.initial_velocity_max = 4.8
	emitter.scale_min = 0.30
	emitter.scale_max = 0.78
	emitter.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	emitter.emission_box_extents = Vector3(0.91, 0.03, 0.34)
	var ramp := Gradient.new()
	ramp.offsets = PackedFloat32Array([0.0, 0.18, 1.0])
	ramp.colors = PackedColorArray([Color(1, 1, 1, 0.16), Color(1, 1, 1, 0.45), Color(1, 1, 1, 0)])
	var alpha := GradientTexture1D.new()
	alpha.gradient = ramp
	emitter.color_ramp = alpha
	dust.process_material = emitter
	var puff := QuadMesh.new()
	puff.size = Vector2(2.2, 2.2)
	var mist := ShaderMaterial.new()
	var shader := Shader.new()
	shader.code = """
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;
void vertex() {
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(
		INV_VIEW_MATRIX[0] * length(MODEL_MATRIX[0].xyz),
		INV_VIEW_MATRIX[1] * length(MODEL_MATRIX[1].xyz),
		INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
}
void fragment() {
	vec2 q = (UV - vec2(0.5)) * 2.0;
	float r = length(q + vec2(sin(q.y * 11.0), cos(q.x * 9.0)) * 0.035);
	ALBEDO = vec3(0.60, 0.39, 0.23);
	ALPHA = (1.0 - smoothstep(0.12, 0.98, r)) * COLOR.a * 0.88;
}
"""
	mist.shader = shader
	puff.material = mist
	dust.draw_pass_1 = puff
	turnout.add_child(dust)


func point(sample: Array) -> Vector3:
	return Vector3(float(sample[0]), float(sample[1]), float(sample[2]))


func edge(sample: Array, offset: float, height: float) -> Vector3:
	if sample.size() > 5:
		height += float(sample[5]) * offset
	return point(sample) + Vector3(float(sample[3]) * offset, height, float(sample[4]) * offset)


func ribbon(samples: Array, left: Vector2, right: Vector2, material: Material, closed: bool,
		verge := Vector3.ZERO, timber_uv := false) -> MeshInstance3D:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segment_count := samples.size() if closed else samples.size() - 1
	var run := 0.0
	for i in segment_count:
		var a: Array = samples[i]
		var b: Array = samples[(i + 1) % samples.size()]
		var corners := [verge_edge(a, left, verge), verge_edge(b, left, verge),
			verge_edge(a, right, verge), verge_edge(b, right, verge)]
		var normal: Vector3 = (corners[2] - corners[0]).cross(corners[1] - corners[0]).normalized()
		var length := point(a).distance_to(point(b)) if timber_uv else 0.0
		for corner in [0, 1, 2, 2, 1, 3]:
			surface.set_normal(normal)
			if timber_uv:
				surface.set_uv(Vector2(run + (corner % 2) * length, 1.0 if corner >= 2 else 0.0))
			else:
				surface.set_uv(Vector2(left.x if corner < 2 else right.x, (i + corner % 2) * 2.0))
			surface.add_vertex(corners[corner])
		run += length
	surface.set_material(material)
	return model(self, surface.commit(), Vector3.ZERO)


func verge_edge(sample: Array, offsets: Vector2, verge: Vector3) -> Vector3:
	var at := edge(sample, offsets.x, offsets.y)
	if verge.y > verge.x:
		at.y = lerpf(at.y, verge.z, smoothstep(verge.x, verge.y, absf(offsets.x)))
	return at


func earthen_material(grass: bool, frostgate := false) -> ShaderMaterial:
	var material := ShaderMaterial.new()
	var shader := Shader.new()
	shader.code = """
shader_type spatial;
render_mode cull_disabled;
uniform bool grass = false;
uniform bool frostgate = false;
varying vec3 world;
float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f*f*(3.0-2.0*f);
	return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
		mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
void vertex() { world = (MODEL_MATRIX * vec4(VERTEX,1.0)).xyz; }
void fragment() {
	float coarse = noise(world.xz*0.14);
	float grain = noise(world.xz*3.2);
	if (grass) {
		ALBEDO = mix(vec3(0.11,0.16,0.12), vec3(0.22,0.27,0.14), coarse) * (0.83+grain*0.27);
		if (frostgate) {
			vec3 dry_grass = mix(vec3(0.15,0.17,0.11), vec3(0.34,0.30,0.18), coarse);
			float drift = noise(world.xz*0.14 + vec2(7.8,12.1))*0.77 + noise(world.xz*0.5)*0.23;
			float snow = smoothstep(0.60, 0.69, drift);
			ALBEDO = mix(dry_grass, vec3(0.67,0.76,0.79), snow) * (0.90+grain*0.18);
		}
	} else {
		float lanes = noise(vec2(UV.x*1.7, UV.y*0.095));
		float worn = (1.0-smoothstep(0.28, 2.2, abs(abs(UV.x)-4.0))) * (0.52+lanes*0.21);
		float pebbles = smoothstep(0.80,0.98,noise(world.xz*7.5));
		vec3 clay = mix(vec3(0.35,0.21,0.12), vec3(0.55,0.37,0.23), coarse*0.61+grain*0.39);
		ALBEDO = mix(clay, vec3(0.28,0.16,0.09), worn*0.32) + pebbles*0.06;
	}
	ROUGHNESS = 0.98;
}
"""
	material.shader = shader
	material.set_shader_parameter("grass", grass)
	material.set_shader_parameter("frostgate", frostgate)
	return material


func terrain_tile(name: String, map: String) -> Texture2D:
	var key := name + "_" + map
	if not terrain_tiles.has(key):
		var texture := load("res://assets/terrain/terrain_" + key + ".png") as Texture2D
		if texture == null:
			return null
		terrain_tiles[key] = texture
	return terrain_tiles[key]


func frostgate_terrain(road: bool, half_width: float) -> ShaderMaterial:
	var base := "packed_dirt_01" if road else "cold_grass_soil_01"
	var blend := "loose_gravel_01" if road else "thin_snow_01"
	var material := ShaderMaterial.new()
	material.shader = FROSTGATE_TERRAIN
	material.set_shader_parameter("track_surface", road)
	material.set_shader_parameter("half_width", half_width)
	for layer in [["base", base], ["blend", blend]]:
		var color_tile := terrain_tile(layer[1], "basecolor")
		var roughness := terrain_tile(layer[1], "roughness")
		if color_tile == null or roughness == null:
			return earthen_material(not road, true)
		material.set_shader_parameter(layer[0] + "_tile", color_tile)
		material.set_shader_parameter(layer[0] + "_roughness", roughness)
	return material


func two_sided(color: String) -> StandardMaterial3D:
	var material := paint(color).duplicate() as StandardMaterial3D
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	return material


func course(course_data: Dictionary) -> void:
	var samples: Array = course_data.points
	var start: Array = course_data.start
	var half := float(course_data.width) / 2.0
	var closed := bool(course_data.get("closed", true))
	var frostgate := String(course_data.get("venueStyle", "")) == "frostgate" and closed
	var ground := point(start)
	var ground_size := Vector3(1200, 0.26, 1200)
	var low := ground
	var high := ground
	for sample in samples:
		low = low.min(edge(sample, -half, 0)).min(edge(sample, half, 0))
		high = high.max(edge(sample, -half, 0)).max(edge(sample, half, 0))
	ground = (low + high) * 0.5
	ground.y = low.y
	ground_size.x = maxf(1200, high.x - low.x + 240)
	ground_size.z = maxf(1200, high.z - low.z + 240)
	var grass := frostgate_terrain(false, half) if frostgate else earthen_material(true)
	var road := frostgate_terrain(true, half) if frostgate else earthen_material(false)
	box(self, ground_size, ground + Vector3.DOWN * 0.24, grass)
	ribbon(samples, Vector2(-half, 0.015), Vector2(half, 0.015), road, closed)
	var wall_logs: Node3D
	var wall_boards: ShaderMaterial
	if frostgate:
		wall_logs = ModeledGate.new()
		wall_logs.name = "FrostgateWallPosts"
		add_child(wall_logs)
		wall_logs.use_painted_materials()
		wall_boards = wall_logs.material(6)
		wall_boards.set_shader_parameter("wall_boards", true)
		wall_boards.set_shader_parameter("muted_timber", true)
		for surface_kind in [0, 1]:
			wall_logs.material(surface_kind).set_shader_parameter("muted_timber", true)
	for side in [-1.0, 1.0]:
		var inside: float = side * (half - 0.65)
		var rail: float = side * (half + 0.30)
		var outside: float = side * (half + 0.76)
		ribbon(samples, Vector2(inside, 0.04), Vector2(rail, 0.05),
			wall_boards if frostgate else two_sided("#b88658"), closed, Vector3.ZERO, frostgate)
		ribbon(samples, Vector2(rail, 0.01), Vector2(rail, 0.87),
			wall_boards if frostgate else two_sided(SLATE), closed, Vector3.ZERO, frostgate)
		ribbon(samples, Vector2(outside, 0.87), Vector2(outside, 0.01),
			wall_boards if frostgate else two_sided("#30303c"), closed, Vector3.ZERO, frostgate)
		ribbon(samples, Vector2(rail, 0.87), Vector2(outside, 0.87),
			wall_boards if frostgate else two_sided("#98755c"), closed, Vector3.ZERO, frostgate)
		if frostgate:
			var ink := two_sided("#161218")
			ink.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			for rim: float in [rail, outside]:
				var edge_line := ribbon(samples, Vector2(rim - 0.046, 0.884), Vector2(rim + 0.046, 0.884), ink, closed)
				edge_line.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				edge_line.hide()
				outline_proxies.append(edge_line)
		for i in range(0, samples.size(), 9):
			var sample: Array = samples[i]
			if frostgate:
				var base := edge(sample, side * (half + 0.48), -0.075)
				wall_logs.log_piece(base, base + Vector3.UP * (1.29 + 0.045 * sin(i * 0.53 + side)),
					0.33, float(i) * 0.27 + side * 2.0)
			else:
				var marker := box(self, Vector3(0.65, 1.18, 0.67),
					edge(sample, side * (half + 0.48), 0.58), paint("#58535c"))
				marker.rotation.y = atan2(float(sample[3]), float(sample[4]))
				box(self, Vector3(0.72, 0.09, 0.72), marker.position + Vector3.UP * 0.59, paint(BRASS))
	if frostgate:
		wall_logs.finish_batches()
		outline_meshes.merge(wall_logs.ink)
		var verge := Vector3(half + 0.78, half + 16.0, ground.y - 0.10)
		for side in [-1.0, 1.0]:
			for strip in range(4):
				var a: float = side * lerpf(half, verge.y, strip / 4.0)
				var b: float = side * lerpf(half, verge.y, (strip + 1) / 4.0)
				ribbon(samples, Vector2(minf(a, b), -0.035), Vector2(maxf(a, b), -0.035), grass, closed, verge)
		build_frostgate(samples, start, half, verge, course_data)
	else:
		build_gate(start, half)
		build_landscape(samples, start, half)


func build_frostgate(samples: Array, start: Array, half: float, verge: Vector3, course_data: Dictionary) -> void:
	var imported := bool(course_data.get("importedGate", false))
	var repaint := bool(course_data.get("paintedGate", false))
	var painted_model := bool(course_data.get("paintedModelGate", false))
	var mount := anchor(start, 0, 0, 0)
	frostgate_mount = mount
	var width := half + (ImportedGate.POST_SETBACK if imported else 2.2)
	var feet := Vector2(verge_edge(start, Vector2(-width, 0), verge).y,
		verge_edge(start, Vector2(width, 0), verge).y) - Vector2.ONE * mount.position.y
	var clearance := 5.1 + absf(float(start[5])) * half
	var imported_mesh: MeshInstance3D = null
	if imported:
		imported_mesh = ImportedGate.build(mount, half, clearance, feet, repaint)
	uses_imported_gate = imported_mesh != null
	uses_painted_gate = uses_imported_gate and repaint
	if uses_imported_gate:
		outline_meshes[imported_mesh] = 3.5
		for wrap in imported_mesh.get_children():
			outline_meshes[wrap] = 1.35
	else:
		var gate := ModeledGate.new()
		mount.add_child(gate)
		if painted_model:
			uses_painted_model_gate = gate.use_painted_materials()
		var slopes := Vector2(
			verge_edge(start, Vector2(-width + 0.5, 0), verge).y - verge_edge(start, Vector2(-width - 0.5, 0), verge).y,
			verge_edge(start, Vector2(width + 0.5, 0), verge).y - verge_edge(start, Vector2(width - 0.5, 0), verge).y)
		gate.build(half, clearance, feet, slopes, "Frostgate Arena")
		if uses_painted_model_gate:
			painted_gate_ink.assign(gate.ink.keys())
			if gate.footing_outline:
				gate.footing_outline.material_override = comic_outline(3.0, ModeledGate.PAINTED_OUTLINE_WIDTH)
				outline_proxies.append(gate.footing_outline)
		else:
			outline_meshes.merge(gate.ink)
		outline_proxies.append_array(gate.sign_outlines)
	var center := Vector3.ZERO
	for sample in samples:
		center += point(sample)
	center /= samples.size()
	center.y = verge.z
	build_ridge(center, 470, 52, "#667480", 0.8)
	build_ridge(center, 360, 29, "#777d79", 2.6)
	build_frostgate_foothills(samples, center, half)
	if not bool(course_data.get("authoredScenery", false)) or not load_frostgate_layout():
		dress_frostgate_infield(samples, center, verge)


func load_frostgate_layout() -> bool:
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(FROSTGATE_LAYOUT))
	if not data is Dictionary or data.get("format") != "bnt-frostgate-scenery" \
			or data.get("version") != 1 or not data.get("props") is Array:
		push_error("Could not read the authored Frostgate scenery layout.")
		return false
	var catalog := {}
	for scene: PackedScene in [NorthreachStable, NorthreachSmallBuilding, NorthreachBannerStand,
			LeaningMonolith, SplitBlock] + NorthreachPines:
		catalog[scene.resource_path.get_file().get_basename()] = scene
	for row: Variant in data.props:
		if not row is Dictionary or not catalog.has(row.get("asset")):
			push_error("The Frostgate layout references an unknown scenery asset.")
			return false
		var position: Variant = row.get("position")
		if not position is Array or position.size() != 3:
			return false
		for value: Variant in position + [row.get("yaw_degrees"), row.get("scale")]:
			if not (value is float or value is int) or not is_finite(float(value)):
				return false
		if row.scale < 0.25 or row.scale > 4.0:
			return false
	var layout := Node3D.new()
	layout.name = "FrostgateAuthoredScenery"
	add_child(layout)
	for row: Dictionary in data.props:
		var prop := (catalog[row.asset] as PackedScene).instantiate() as Node3D
		prop.position = Vector3(row.position[0], row.position[1], row.position[2])
		prop.rotation_degrees.y = row.yaw_degrees
		prop.scale = Vector3.ONE * row.scale
		layout.add_child(prop)
		prop.add_to_group("frostgate_scenery")
		if row.asset == "northreach_stable":
			prop.add_to_group("northreach_buildings")
		elif row.asset.begins_with("northreach_pine_"):
			prop.add_to_group("northreach_pines")
		elif row.asset in ["leaning_monolith_dry", "split_block_dry"]:
			prop.add_to_group("northreach_rocks")
	return true


func frostgate_layout_matches_export() -> bool:
	var layout := get_node_or_null("FrostgateAuthoredScenery")
	if layout == null:
		return false
	var rows: Array = JSON.parse_string(FileAccess.get_file_as_string(FROSTGATE_LAYOUT)).props
	if layout.get_child_count() != rows.size():
		return false
	for i in rows.size():
		var prop := layout.get_child(i) as Node3D
		var row: Dictionary = rows[i]
		var position := Vector3(row.position[0], row.position[1], row.position[2])
		if prop.scene_file_path.get_file().get_basename() != row.asset or not prop.position.is_equal_approx(position) \
				or not prop.scale.is_equal_approx(Vector3.ONE * row.scale) \
				or absf(angle_difference(prop.rotation.y, deg_to_rad(row.yaw_degrees))) > 0.0001:
			return false
	return true


func build_frostgate_foothills(samples: Array, center: Vector3, half: float) -> void:
	var track_radius := 0.0
	for sample: Array in samples:
		var at := point(sample)
		track_radius = maxf(track_radius, Vector2(at.x - center.x, at.z - center.z).length())
	# Start beyond the whole bank and verge. This mesh is scenery and has no physics body.
	var start_radius := track_radius + half + 23.0
	const SPOKES := 144
	const ROWS := 22
	var hills := SurfaceTool.new()
	hills.begin(Mesh.PRIMITIVE_TRIANGLES)
	var vertices := PackedVector3Array()
	for row in ROWS + 1:
		var progress := float(row) / ROWS
		for spoke in SPOKES:
			var azimuth := float(spoke) * TAU / SPOKES
			var headland := pow(0.5 + 0.5 * sin(azimuth * 3.0 + 0.73), 1.5)
			var roll := 0.5 + 0.5 * cos(azimuth * 7.0 - 0.83)
			var crest := 0.40 + 0.09 * sin(azimuth * 4.0 + 1.7)
			var near_hill := exp(-pow((progress - crest) / 0.18, 2.0)) * (6.0 + 28.0 * headland + 8.0 * roll)
			var rear_hill := exp(-pow((progress - 0.70) / 0.19, 2.0)) * (11.0 + 17.0 * (1.0 - headland))
			var edge_fade := smoothstep(0.0, 0.22, progress) * (1.0 - smoothstep(0.82, 1.0, progress))
			var height := (near_hill + rear_hill) * edge_fade - 0.35
			var radius := start_radius + progress * 153.0 + 4.5 * sin(azimuth * 5.0) * edge_fade
			vertices.append(center + Vector3(cos(azimuth) * radius, height, sin(azimuth) * radius))
	for vertex in vertices:
		hills.add_vertex(vertex)
	for row in ROWS:
		for spoke in SPOKES:
			var next := (spoke + 1) % SPOKES
			var inner := row * SPOKES
			var outer := inner + SPOKES
			for index in [inner + spoke, outer + spoke, inner + next, inner + next, outer + spoke, outer + next]:
				hills.add_index(index)
	hills.generate_normals()
	var terrain := frostgate_terrain(false, half)
	if terrain.shader == FROSTGATE_TERRAIN:
		terrain.set_shader_parameter("foothills", true)
	var scenery := model(self, hills.commit(), Vector3.ZERO, terrain)
	scenery.name = "FrostgateFoothills"


func dress_frostgate_infield(samples: Array, center: Vector3, verge: Vector3) -> void:
	var buildings := [
		[NorthreachStable, [0.11, 0.10, 0.12], Vector3(5.7, 9.0, 0.10)],
		[NorthreachSmallBuilding, [0.155, 0.17, 0.18], Vector3(2.9, 4.0, -0.20)],
		[NorthreachSmallBuilding, [0.445, 0.46, 0.43], Vector3(2.9, 4.0, 0.23)],
		[NorthreachSmallBuilding, [0.81, 0.82, 0.79], Vector3(2.9, 4.0, -0.32)],
	]
	var footprints: Array[Vector3] = []
	var building_samples: Array[int] = []
	for entry: Array in buildings:
		for sector: float in entry[1]:
			var index := int(sector * samples.size())
			var building := place_northreach_scenery(entry[0], samples, samples[index], center, verge,
				entry[2], footprints, 4.0)
			if building == null:
				continue
			if entry[0] == NorthreachStable:
				building.add_to_group("northreach_buildings")
			building_samples.append(index)
			break
	# Pair each banner with a building. The offset leaves the entrance itself clear.
	for i in building_samples.size():
		var steps := 7 if i == 0 else 4
		for offset: int in [-steps, steps, -(steps + 2), steps + 2]:
			var sample: Array = samples[posmod(building_samples[i] + offset, samples.size())]
			if place_northreach_scenery(NorthreachBannerStand, samples, sample, center, verge,
					Vector3(1.7, 1.0, 0.10), footprints, 4.0) != null:
				break
	# Stagger deeper stands of trees behind irregular pockets of rock, away from the doors.
	var groves := [0.02, 0.22, 0.33, 0.52, 0.68, 0.9]
	for grove in groves.size():
		for rock in 3:
			var sector := fposmod(float(groves[grove]) + (rock - 1.0) * 0.019, 1.0)
			var sample: Array = samples[int(sector * samples.size())]
			var asset := LeaningMonolith if (rock + grove) % 3 == 0 else SplitBlock
			var boulder := place_northreach_scenery(asset, samples, sample, center, verge,
				Vector3(4.0 + (rock * 7 + grove * 3) % 13, 2.0, rock * 1.28 + grove * 0.73), footprints)
			if boulder != null:
				boulder.add_to_group("northreach_rocks")
		for tree in 7:
			var sector := fposmod(float(groves[grove]) + (tree - 3) * 0.012, 1.0)
			var sample: Array = samples[int(sector * samples.size())]
			var setback := 6.0 + (tree * 11 + grove * 3) % 21
			for depth: float in [0.0, 5.0, 10.0]:
				var pine := place_northreach_scenery(NorthreachPines[(tree + grove) % NorthreachPines.size()],
					samples, sample, center, verge, Vector3(setback + depth, 2.55, tree * 1.37 + grove), footprints)
				if pine != null:
					pine.add_to_group("northreach_pines")
					break


func place_northreach_scenery(asset: PackedScene, samples: Array, sample: Array, center: Vector3,
		verge: Vector3, placement: Vector3, footprints: Array[Vector3], verge_allowance := 0.0) -> Node3D:
	var normal := Vector3(float(sample[3]), 0, float(sample[4]))
	var outward := normal if normal.dot(point(sample) - center) >= 0 else -normal
	var site := point(sample) - outward * (verge.y + placement.x)
	var flat_site := Vector2(site.x, site.z)
	# Keep the full footprint beyond the bank, including at nearby turns.
	for neighbor in samples:
		var track := point(neighbor)
		if Vector2(track.x, track.z).distance_to(flat_site) < verge.y + placement.y - verge_allowance:
			return null
	for footprint in footprints:
		if Vector2(footprint.x, footprint.z).distance_to(flat_site) < footprint.y + placement.y:
			return null
	var prop := asset.instantiate() as Node3D
	prop.position = Vector3(site.x, verge.z - 0.025, site.z)
	prop.rotation.y = atan2(outward.x, outward.z) + placement.z
	add_child(prop)
	prop.add_to_group("frostgate_scenery")
	footprints.append(Vector3(site.x, placement.y, site.z))
	return prop


func anchor(sample: Array, x: float, y: float, z: float) -> Node3D:
	var node := Node3D.new()
	var side := Vector3(float(sample[3]), 0, float(sample[4]))
	var along := Vector3(-side.z, 0, side.x)
	node.position = point(sample) + side * x + Vector3.UP * y + along * z
	node.basis = Basis(side, Vector3.UP, along).orthonormalized()
	add_child(node)
	return node


func banner(parent: Node3D, at: Vector3, w: float, h: float) -> void:
	box(parent, Vector3(w + 0.24, 0.085, 0.14), at + Vector3.UP * (h * 0.51), paint(BRASS))
	box(parent, Vector3(w, h, 0.055), at, paint(BURGUNDY))
	for side in [-1.0, 1.0]:
		box(parent, Vector3(0.06, h, 0.065), at + Vector3.RIGHT * (side * (w * 0.5 - 0.06)), paint(BRASS))
	bolt(parent, at + Vector3(0, 0.07, -0.042), w * 0.59)
	bolt(parent, at + Vector3(0, 0.07, 0.042), w * 0.59)


func build_gate(start: Array, half: float) -> void:
	var gate := anchor(start, 0, 0, 0)
	var ledge := paint(SLATE)
	var bronze := paint(BRASS)
	for side in [-1.0, 1.0]:
		var x: float = side * (half + 1.18)
		box(gate, Vector3(3.1, 0.62, 3.4), Vector3(x, 0.31, 0), ledge)
		box(gate, Vector3(2.35, 7.9, 2.35), Vector3(x, 4.18, 0), ledge)
		box(gate, Vector3(2.65, 0.27, 2.65), Vector3(x, 7.8, 0), bronze)
		box(gate, Vector3(2.84, 0.40, 2.79), Vector3(x, 8.07, 0), paint(INK))
		for trim in [-0.72, 0.72]:
			box(gate, Vector3(0.22, 6.59, 0.18), Vector3(x + trim, 4.02, -1.22), bronze)
			box(gate, Vector3(0.22, 6.59, 0.18), Vector3(x + trim, 4.02, 1.22), bronze)
		cylinder(gate, 0.0, 0.77, Vector3(x, 9.13, 0), 1.90, BRASS, 4).rotation.y = PI / 4
		banner(gate, Vector3(x, 4.95, -1.39), 1.26, 2.86)
		banner(gate, Vector3(x, 4.95, 1.39), 1.26, 2.86)
		for y in [0.81, 6.95]:
			box(gate, Vector3(2.57, 0.13, 2.57), Vector3(x, y, 0), bronze)
	var span := half * 2.0 + 2.70
	box(gate, Vector3(span, 1.35, 1.03), Vector3(0, 7.37, 0), ledge)
	box(gate, Vector3(span, 0.20, 1.20), Vector3(0, 8.12, 0), bronze)
	box(gate, Vector3(span, 0.15, 1.11), Vector3(0, 6.70, 0), bronze)
	for step in range(3):
		box(gate, Vector3(8.0 - step * 1.75, 0.40, 1.16), Vector3(0, 8.36 + step * 0.38, 0), ledge)
	for face in [-1.0, 1.0]:
		var label := Label3D.new()
		label.text = "IMPERIAL  CIRCUS"
		label.font_size = 64
		label.pixel_size = 0.012
		label.modulate = Color(GOLD)
		label.outline_size = 0
		label.position = Vector3(0, 7.35, face * 0.55)
		label.rotation.y = PI if face < 0 else 0.0
		gate.add_child(label)
	for i in range(20):
		for row in range(2):
			var shade := "#bba07a" if (i + row) % 2 == 0 else "#55424a"
			box(gate, Vector3(half * 0.097, 0.024, 0.44),
				Vector3((i - 9.5) * half * 0.097, 0.04, (row - 0.5) * 0.44), paint(shade))


func build_landscape(samples: Array, start: Array, half: float) -> void:
	var random := RandomNumberGenerator.new()
	random.seed = 681240
	var center := Vector3.ZERO
	for sample in samples:
		center += point(sample)
	center /= samples.size()
	build_ridge(center, 475.0, 95.0, "#4a5676", 1.1)
	build_ridge(center, 345.0, 59.0, "#69647a", 2.3)
	for i in range(0, samples.size(), 5):
		var sample: Array = samples[i]
		var p := point(sample)
		var normal := Vector3(float(sample[3]), 0, float(sample[4]))
		var side := 1.0 if normal.dot(p - center) > 0 else -1.0
		var at := edge(sample, side * (half + random.randf_range(42, 78)), 0)
		var size := random.randf_range(0.75, 1.7)
		cylinder(self, 0.15 * size, 0.23 * size, at + Vector3.UP * size, 2.0 * size, "#52433f", 6)
		cylinder(self, 0, 1.45 * size, at + Vector3.UP * (3.5 * size), 5.4 * size,
			["#283e37", "#3c5141", "#526048"][i % 3], 7)
	var exterior := 1.0 if Vector3(float(start[3]), 0, float(start[4])).dot(point(start) - center) > 0 else -1.0
	for along in [-32.0, 32.0]:
		var stand := anchor(start, exterior * (half + 12.4), 0, along)
		for tier in range(5):
			var x: float = exterior * (tier - 2.0) * 1.91
			box(stand, Vector3(2.06, 0.91 + tier * 0.80, 36.0), Vector3(x, 0.4 + tier * 0.40, 0),
				paint("#494853" if tier % 2 == 0 else "#54515a"))
			box(stand, Vector3(0.13, 0.075, 36.0), Vector3(x - exterior * 0.95, 0.89 + tier * 0.80, 0), paint(BRASS))
		for z in [-16.8, 0.0, 16.8]:
			box(stand, Vector3(0.87, 7.1, 0.88), Vector3(exterior * 4.75, 3.55, z), paint(SLATE))
			banner(stand, Vector3(exterior * 4.72, 5.45, z + 0.55), 1.29, 1.72)
		box(stand, Vector3(10.0, 0.38, 36.8), Vector3(exterior * 0.5, 7.23, 0), paint(BURGUNDY))
		box(stand, Vector3(0.22, 0.32, 36.9), Vector3(-exterior * 4.51, 7.21, 0), paint(BRASS))
	for index in [22, 44, 66, 88]:
		var sample: Array = samples[index % samples.size()]
		var pylon := anchor(sample, -exterior * (half + 8.2), 0, 0)
		box(pylon, Vector3(3.5, 0.55, 3.1), Vector3.UP * 0.26, paint(INK))
		box(pylon, Vector3(1.51, 4.4, 1.51), Vector3.UP * 2.64, paint(SLATE))
		box(pylon, Vector3(1.62, 0.12, 1.62), Vector3.UP * 4.78, paint(BRASS))
		cylinder(pylon, 0, 0.79, Vector3.UP * 5.78, 1.96, "#ae8051", 4).rotation.y = PI / 4
		banner(pylon, Vector3(0, 3.28, -0.81), 0.94, 1.76)
	var start_index := 0
	var nearest := INF
	for i in samples.size():
		var distance := point(start).distance_squared_to(point(samples[i]))
		if distance < nearest:
			nearest = distance
			start_index = i
	for offset in [-50, 50, 69]:
		var sample: Array = samples[posmod(start_index + offset, samples.size())]
		var normal := Vector3(float(sample[3]), 0, float(sample[4]))
		var side := 1.0 if normal.dot(point(sample) - center) > 0 else -1.0
		var facade := anchor(sample, side * (half + 7.9), 0, 0)
		var facing := -side
		box(facade, Vector3(5.0, 0.55, 13.5), Vector3.UP * 0.24, paint(INK))
		for z in [-5.3, 0, 5.3]:
			box(facade, Vector3(2.3, 6.7, 2.45), Vector3(0, 3.38, z), paint(SLATE))
			box(facade, Vector3(2.56, 0.23, 2.65), Vector3(0, 6.74, z), paint(BRASS))
			box(facade, Vector3(0.12, 4.8, 1.18), Vector3(facing * 1.18, 3.77, z), paint(BURGUNDY))
		box(facade, Vector3(2.4, 1.12, 13.5), Vector3(0, 7.38, 0), paint(SLATE))
		box(facade, Vector3(2.55, 0.17, 13.7), Vector3(0, 8.02, 0), paint(BRASS))
		for z in [-2.65, 2.65]:
			var mount := Node3D.new()
			mount.position = Vector3(facing * 1.28, 5.17, z)
			mount.rotation.y = facing * PI * 0.5
			facade.add_child(mount)
			banner(mount, Vector3.ZERO, 1.37, 2.57)
		for step in range(3):
			box(facade, Vector3(2.42, 0.32, 4.8 - step * 1.10),
				Vector3(0, 8.20 + step * 0.32, 0), paint(INK))


func build_ridge(center: Vector3, radius: float, height: float, color: String, phase: float) -> void:
	var ridge := SurfaceTool.new()
	ridge.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(90):
		var a := float(i) * TAU / 90.0
		var b := float(i + 1) * TAU / 90.0
		var low_a := Vector3(cos(a), 0, sin(a)) * (radius - 57)
		var low_b := Vector3(cos(b), 0, sin(b)) * (radius - 57)
		var high_a := Vector3(cos(a), 0, sin(a)) * radius
		var high_b := Vector3(cos(b), 0, sin(b)) * radius
		high_a.y = height * ridge_height(a, phase)
		high_b.y = height * ridge_height(b, phase)
		for vertex: Vector3 in [low_a, high_a, low_b, low_b, high_a, high_b]:
			ridge.add_vertex(vertex + center - Vector3.UP * 1.8)
	ridge.generate_normals()
	var palette := two_sided(color)
	palette.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	model(self, ridge.commit(), Vector3.ZERO, palette)


func ridge_height(angle: float, phase: float) -> float:
	var peaks := 0.47 * pow(absf(sin(angle * 4.0 + phase)), 1.7)
	return 0.28 + peaks + 0.22 * absf(sin(angle * 11.0 + phase)) + 0.13 * sin(angle * 23.0)
