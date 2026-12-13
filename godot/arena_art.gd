extends Node3D

const BURGUNDY := "#78263d"
const BRASS := "#b77b37"
const GOLD := "#f0be60"
const INK := "#211f2a"
const SLATE := "#3b3d4b"
const SUPPLY_COLORS := {"calming": Color("#73b6ff"), "grease": Color("#ffb75e"),
	"harness": Color("#86d8b0"), "horn": Color("#f2d378"), "straps": Color("#c4cbd4"), "charm": Color("#b88aff")}

var turnout := Node3D.new()
var car := Node3D.new()
const ChariotFit := preload("res://chariot_fit.gd")
const HorseRig := preload("res://horse_rig.gd")
const GrunjhoRig := preload("res://grunjho_rig.gd")
const RamRig := preload("res://ram_rig.gd")
const RAM_OUTLINE := preload("res://ram_outline.gdshader")
const RAM_ROOT_Z := 2.67 + .78 * (RamRig.SIZE - 1.0)
const DriverModel := preload("res://race_driver.gd")
const DriverAppearance := preload("res://generated_driver.gd")

var driver := Node3D.new()
var use_t_pose_driver := true
var use_driver_team_colors := false
var use_rigged_horses := false
var horse_coat := -1
var use_orc_driver := false
var use_zarashi_driver := false
var race_horses: Array[HorseRig] = []
var use_grunjho_pair := false
var race_grunjho: Array[GrunjhoRig] = []
var grunjho_bridles: Array[Array] = []
var grunjho_yoke_straps: Array[MeshInstance3D] = []
var use_ram_pair := false
var race_ram: Array[RamRig] = []
var ram_bridles: Array[Array] = []
var ram_yoke_straps: Array[MeshInstance3D] = []
var ram_rein_guides: Array[MeshInstance3D] = []
var ram_outline: ShaderMaterial
var rigged_driver: DriverModel
var imported_chariot: ChariotFit
static var shaft_material: StandardMaterial3D
var wheels: Array[Node3D] = []
var horse_rigs: Array[Dictionary] = []
var reins: Array[MeshInstance3D] = []
var dust := GPUParticles3D.new()
var wheel_weather := false
var wheel_wet := false
var current_dust := Color.TRANSPARENT
var incident: Dictionary = {}
var incident_time := 0.0
var supply_light: OmniLight3D
var limp_side := 0
var gait_phase := 0.0
var previous_animation_speed := 0.0
var hard_stop_left := 0.0
var team_color := BURGUNDY
var trim_color := GOLD
static var paints: Dictionary = {}
static var terrain_tiles: Dictionary = {}
const FROSTGATE_TERRAIN := preload("res://frostgate_terrain.gdshader")
static var meshes: Dictionary = {}
static var outline_shader: Shader
static var outline_materials: Dictionary = {}
var outline_meshes: Dictionary = {}
var frostgate_mount: Node3D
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
	if use_ram_pair:
		if not ram_outline:
			ram_outline = ShaderMaterial.new()
			ram_outline.shader = RAM_OUTLINE
			ram_outline.set_shader_parameter("width", OUTLINE_WIDTH)
		for beast in race_ram:
			beast.beast_skin.material_overlay = ram_outline if enabled else null


# Mack 2026-12-12: the driver and chariot outline matches the beasts' (RAM_OUTLINE width 0.023), not the old 0.038.
const OUTLINE_WIDTH := 0.023


func comic_outline(pixels: float, width := OUTLINE_WIDTH) -> ShaderMaterial:
	if not outline_shader:
		outline_shader = Shader.new()
		outline_shader.code = """
shader_type spatial;
render_mode unshaded, cull_front, depth_draw_never, world_vertex_coords, shadows_disabled;
uniform float pixels = 1.5;
uniform float width = 0.023;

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
		if use_ram_pair:
			build_ram_draft_gear(leather)
	else:
		build_draft_gear(leather)
	for side: float in [-1.0, 1.0]:
		if use_ram_pair:
			build_ram_beast(side, leather)
			continue
		var root := Node3D.new()
		root.position.x = side * (1.02 if use_grunjho_pair else 0.92)
		root.position.z = 2.67
		turnout.add_child(root)
		if use_grunjho_pair:
			var beast := GrunjhoRig.new()
			beast.name = "GrunjhoLeft" if side < 0.0 else "GrunjhoRight"
			beast.phase_offset = 0.06 if side < 0.0 else 0.22
			beast.manual = true
			root.add_child(beast)
			race_grunjho.append(beast)
			outline_meshes[beast.beast_skin] = 1.75
			var bridle: Array[MeshInstance3D] = []
			for segment in 8:
				bridle.append(link(turnout, Vector3.ZERO, Vector3.UP, .029, leather, 1.0))
			grunjho_bridles.append(bridle)
			update_grunjho_bridle(race_grunjho.size() - 1)
			update_grunjho_yoke(race_grunjho.size() - 1)
		elif use_rigged_horses:
			var horse := HorseRig.new()
			horse.scale = Vector3.ONE * 1.44
			horse.phase_offset = fposmod((0.13 if side < 0.0 else 0.47) + (get_instance_id() % 37) * 0.021, 1.0)
			horse.manual = true
			root.add_child(horse)
			if horse_coat >= 0:
				horse.set_coat_color(Color(HorseRig.COAT_COLORS[horse_coat]))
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
	if use_ram_pair:
		# Shift the driving stance on the deck to fit the shorter reach to the bit.
		driver.position.z -= RamRig.RAM.bit.z * .13 / RamRig.SIZE
	if use_t_pose_driver:
		var fit := DriverModel.ZARASHI if use_zarashi_driver else (DriverModel.ORC if use_orc_driver else DriverModel.FROSTGATE)
		if build_rigged_driver(fit):
			return
	build_placeholder_driver(wood, leather)


func build_rigged_driver(fit: Resource) -> bool:
	rigged_driver = DriverModel.new()
	rigged_driver.manual = true
	rigged_driver.fit = fit
	rigged_driver.proportions = fit.body_scale
	rigged_driver.use_orc = fit == DriverModel.ORC
	rigged_driver.use_zarashi = fit == DriverModel.ZARASHI
	driver.add_child(rigged_driver)
	if not rigged_driver.skin_mesh.mesh:
		rigged_driver.free()
		rigged_driver = null
		return false
	apply_driver_colors(Color(team_color), Color(trim_color))
	return true


func apply_driver_colors(primary: Color, trim: Color) -> void:
	rigged_driver.gear.set_team_color(primary)
	if not use_driver_team_colors:
		return
	var mesh := rigged_driver.skin_mesh
	var fit := rigged_driver.fit
	if fit.dye == 3:
		mesh.material_override = DriverAppearance.zarashi_team_material(primary, trim, fit.atlas)
	elif fit.dye in [1, 2]:
		mesh.material_override = DriverAppearance.team_material(primary, trim, fit.atlas)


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
	if use_ram_pair:
		return
	link(turnout, Vector3(0, 0.94, -0.32), Vector3(0, 1.34, 3.48), 0.085, wood)
	link(turnout, Vector3(-1.22, 1.39, 3.35), Vector3(1.22, 1.39, 3.35), 0.077, BRASS, 1.0)

func build_draft_gear(leather: String) -> void:
	if use_ram_pair:
		build_ram_draft_gear(leather)
		return
	var shaft := link(turnout, Vector3(0, .78, -.69), Vector3(0, 1.42, 3.43), .081, "#795033", .72)
	var yoke_half := 1.55 if use_grunjho_pair else 1.12
	var yoke := link(turnout, Vector3(-yoke_half, 1.42, 3.43), Vector3(yoke_half, 1.42, 3.43), .071, "#795033", 1.0)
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
		if use_grunjho_pair:
			grunjho_yoke_straps.append(link(turnout, Vector3.ZERO, Vector3.UP, .055, leather, 1.0))
			grunjho_yoke_straps.append(link(turnout, Vector3.ZERO, Vector3.UP, .055, leather, 1.0))
			continue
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


func set_incident(racer: Dictionary, time: float) -> void:
	var state: Variant = racer.get("incident")
	incident = state if state is Dictionary else {}
	incident_time = time
	limp_side = int(racer.get("limp", 0))


func clear_cured_incident(kind: String) -> void:
	if incident.get("kind") == kind:
		incident = {}


func set_supply(supply: Variant) -> void:
	var kind := String(supply.get("kind", "")) if supply is Dictionary else ""
	if not SUPPLY_COLORS.has(kind) or float(supply.get("left", 0.0)) <= 0.0:
		if supply_light:
			supply_light.hide()
		return
	if not supply_light:
		supply_light = OmniLight3D.new()
		supply_light.position = Vector3(0, 1.8, 0.7)
		supply_light.omni_range = 4.0
		supply_light.light_energy = 0.8
		turnout.add_child(supply_light)
	supply_light.light_color = SUPPLY_COLORS[kind]
	supply_light.show()


func animate(delta: float, speed: float, steer: float, active: bool, driver_state := {}, brake := 0.0) -> void:
	var travel := clampf(speed / 30.0, 0.0, 1.0)
	var moving := smoothstep(0.15, 4.0, speed)
	var canter := smoothstep(7.0, 20.0, speed)
	gait_phase = fmod(gait_phase + delta * (4.9 + speed * 0.47) * moving, TAU)
	var kind := String(incident.get("kind", ""))
	var active_incident: bool = incident.get("phase") == "active"
	# Turnout local +X matches the track normal, which is race-left.
	var side_local := float(incident.get("side", 0.0))
	var wave := sin(incident_time * 20.0)
	var wobble := (0.58 + 0.42 * wave) * (0.115 if active_incident else 0.041) if kind == "wobble" else 0.0
	var roll := -side_local * 0.06 if kind == "bolt" and active_incident else 0.0
	car.position = Vector3(wobble * 0.72, -0.30 * absf(limp_side) + absf(wobble) * 0.65, 0)
	car.rotation.z = lerpf(car.rotation.z, steer * travel * 0.07 - limp_side * 0.51 + wobble + roll, minf(delta * 16.0, 1))
	if previous_animation_speed > 5.0 and previous_animation_speed - speed > maxf(2.5, 18.0 * delta):
		hard_stop_left = .28
	var brace_weight := smoothstep(.2, 3.0, previous_animation_speed) * (1.0 - .68 * smoothstep(3.0, 14.0, speed))
	var stopping := maxf(smoothstep(.05, .85, brake) * brace_weight,
		1.0 if hard_stop_left > 0.0 else 0.0)
	previous_animation_speed = speed
	hard_stop_left = maxf(0.0, hard_stop_left - delta)
	for index in race_horses.size():
		var horse := race_horses[index]
		var side := float(index * 2 - 1)
		# Sample the Turnout's track motion before applying the local animation.
		horse.position = Vector3.ZERO
		horse.rotation = Vector3.ZERO
		horse.incident_head = Vector2.ZERO
		horse.ears_back = 0.0
		horse.incident_trip = 0.0
		var offset := Vector3.ZERO
		var yaw := 0.0
		match kind:
			"bolt":
				horse.ears_back = 0.98 if active_incident else 0.72
				horse.incident_head = Vector2(-0.30 + wave * 0.27, side_local * 0.30 if active_incident else wave * 0.18)
				if active_incident:
					offset = Vector3(side_local * 0.54, 0.04, 0.50 + 0.18 * wave)
					yaw = side_local * 0.29
			"stumble":
				if side == side_local:
					horse.incident_trip = (0.98 + 0.25 * wave) if active_incident else 0.27
					offset.z = -0.41 if active_incident else 0.0
			"tangle":
				var stagger := sin(incident_time * 11.0 + index * PI)
				offset.z = stagger * (0.56 if active_incident else 0.28)
				horse.incident_head = Vector2(stagger * 0.26, -side * 0.23)
				if active_incident:
					offset.x = -side * (0.56 + 0.08 * wave)
					yaw = -side * 0.46
		horse.step_on_track(delta, stopping)
		horse.position = offset
		horse.rotation.y = yaw
	for index in race_ram.size():
		var beast := race_ram[index]
		var side := float(index*2-1)
		beast.incident_trip = .55 if active_incident and kind == "stumble" and side == side_local else 0.0
		beast.ears_back = .74 if active_incident and kind == "bolt" else 0.0
		beast.incident_head = Vector2(-.14, side_local*.16) if beast.ears_back > 0.0 else Vector2.ZERO
		var left_planted := beast.legs[1].contact
		var right_planted := beast.legs[3].contact
		beast.step_on_track(delta, stopping, active and speed > .15, speed)
		update_ram_harness(index)
		if rigged_driver:
			rigged_driver.gear.beast_targets[index] = rigged_driver.to_local(beast.bit_position(-side))
		if active and speed > RamRig.RAM.strides[2].w * RamRig.SIZE:
			if not left_planted and beast.legs[1].contact:
				ram_hoof_dust(beast.to_global(beast.hoof_position(1)))
			if not right_planted and beast.legs[3].contact:
				ram_hoof_dust(beast.to_global(beast.hoof_position(3)))
	for index in race_grunjho.size():
		var beast := race_grunjho[index]
		var side := -1.0 if index == 0 else 1.0
		beast.incident_trip = 0.85 if active_incident and kind == "stumble" and side == side_local else 0.0
		beast.ears_back = 0.74 if active_incident and kind == "bolt" else 0.0
		beast.incident_head = Vector2(-.21, side_local*.20) if beast.ears_back > 0.0 else Vector2.ZERO
		beast.step_on_track(delta, stopping, active and speed > .15, speed)
		update_grunjho_bridle(index)
		update_grunjho_yoke(index)
		if rigged_driver:
			rigged_driver.gear.beast_targets[index] = rigged_driver.to_local(beast.bit_position(-side))
	if rigged_driver:
		rigged_driver.rein_incident = (2 if active_incident else 1) if kind == "fumble" else 0
		rigged_driver.rein_incident_time = incident_time
	if rigged_driver != null:
		for index in race_horses.size():
			var side := -1.0 if index == 0 else 1.0
			rigged_driver.gear.beast_targets[index] = rigged_driver.to_local(race_horses[index].bit_position(-side))
		if not rigged_driver.protocol:
			rigged_driver.signals = driver_state.merged({"speed": speed, "lean": steer, "gait": gait_phase}, false)
		var driver_gait := gait_phase if race_horses.is_empty() or moving < .05 else race_horses[0].phase * TAU
		if not race_grunjho.is_empty() and moving >= .05:
			driver_gait = race_grunjho[0].phase * TAU
		if not race_ram.is_empty() and moving >= .05:
			driver_gait = race_ram[0].phase * TAU
		rigged_driver.advance(delta, driver_gait)
	for index in race_grunjho.size():
		var side := -1.0 if index == 0 else 1.0
		update_rein(index, side, race_grunjho[index].bit_position(side), travel)
	for index in race_ram.size():
		var side := float(index*2-1)
		update_ram_rein(index, side, travel)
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
		update_rein(i, side, horse.bit_position(-side), travel)
	if rigged_driver == null:
		driver.rotation.x = -0.12 * travel + sin(gait_phase * 2.0) * travel * 0.045
		driver.rotation.z = -steer * travel * 0.12
	var rims := imported_chariot.wheels if imported_chariot != null else wheels
	var radius := ChariotFit.WHEEL_RADIUS if imported_chariot != null else 0.89
	for index in rims.size():
		var wheel: Node3D = rims[index]
		var side := float(index * 2 - 1)
		wheel.visible = side != limp_side
		var spin := fposmod(float(wheel.get_meta("spin", 0.0)) + speed * delta / radius, TAU)
		wheel.set_meta("spin", spin)
		var shimmy := wobble if side == side_local else 0.0
		wheel.basis = Basis.from_euler(Vector3(0, shimmy * 2.8, shimmy * 1.6)) * Basis(Vector3.RIGHT, spin)
	dust.position.x = limp_side * 0.8
	dust.emitting = active and (speed > (14.0 if wheel_wet else (3.5 if wheel_weather else 7.0)) or (speed > 1.0 and (limp_side != 0 or active_incident and kind in ["stumble", "wobble"])))


func configure_driver_protocol(ready: Dictionary, racer_id: Variant) -> void:
	if not rigged_driver:
		return
	for entrant: Dictionary in ready.get("field", []):
		if entrant.get("id") != racer_id:
			continue
		var fit := DriverModel.Fit.for_ancestry(str(entrant.get("ancestry", "")))
		if fit and fit != rigged_driver.fit:
			var overlay := rigged_driver.skin_mesh.material_overlay
			for mesh in rigged_driver.find_children("*", "MeshInstance3D", true, false):
				outline_meshes.erase(mesh)
			rigged_driver.free()
			if not build_rigged_driver(fit):
				return
			outline_meshes[rigged_driver.skin_mesh] = 1.75
			rigged_driver.skin_mesh.material_overlay = overlay
		var supplied_colors: Variant = entrant.get("colors")
		var colors: Dictionary = supplied_colors if supplied_colors is Dictionary else {}
		apply_driver_colors(Color.from_string(str(colors.get("p", team_color)), Color(team_color)),
			Color.from_string(str(colors.get("s", trim_color)), Color(trim_color)))
		break
	rigged_driver.configure_protocol(ready, racer_id)


func apply_driver_frame(frame: Dictionary, acknowledged_controls := {}) -> void:
	if rigged_driver:
		rigged_driver.apply_protocol_frame(frame, acknowledged_controls)


static func pace_percent(speed: float) -> int:
	return clampi(roundi(speed * 2.4), 0, 100)


func gait_label() -> String:
	if not race_ram.is_empty():
		return race_ram[0].gait_label()
	if not race_grunjho.is_empty():
		return race_grunjho[0].gait_label()
	return race_horses[0].gait_label() if not race_horses.is_empty() else "Idle"


func ram_pair_half_spacing() -> float:
	var horn_pivot: Vector4 = RamRig.RAM.torso.horns
	return horn_pivot.w * 2.40 * RamRig.SIZE


func ram_yoke_pin(side: float, offset: float) -> Vector3:
	var shoulder: Vector4 = RamRig.RAM.fore[1]
	return Vector3(side*ram_pair_half_spacing()+offset, (shoulder.y+.73)*RamRig.SIZE,
		RAM_ROOT_Z+(shoulder.z-.15)*RamRig.SIZE)


func build_ram_draft_gear(leather: String) -> void:
	var span := (RamRig.RAM.fore[1].x + RamRig.RAM.torso.chest.w*.27) * RamRig.SIZE
	link(turnout, Vector3(0, .78, -.69), ram_yoke_pin(0, 0), .048 * RamRig.SIZE, "#795033", .72)
	link(turnout, ram_yoke_pin(-1, -span), ram_yoke_pin(1, span), .043 * RamRig.SIZE, "#795033", 1.0)
	for i in 4:
		ram_yoke_straps.append(link(turnout, Vector3.ZERO, Vector3.UP, .026 * RamRig.SIZE, leather, 1.0))


func build_ram_beast(side: float, leather: String) -> void:
	var beast := RamRig.new()
	beast.name = "RamLeft" if side < 0.0 else "RamRight"
	beast.position = Vector3(side*ram_pair_half_spacing(), 0, RAM_ROOT_Z)
	beast.phase_offset = fposmod((.08 if side < 0.0 else .26) + float(get_instance_id()%31)*.027, 1.0)
	beast.right_lead = side > 0.0
	beast.manual = true
	turnout.add_child(beast)
	race_ram.append(beast)
	var bridle: Array[MeshInstance3D] = []
	for i in 8:
		bridle.append(link(turnout, Vector3.ZERO, Vector3.UP, .016 * RamRig.SIZE, leather, 1.0))
	ram_bridles.append(bridle)
	ram_rein_guides.append(link(turnout, Vector3.ZERO, Vector3.UP, .009 * RamRig.SIZE, "#594035", 1.0))
	for i in 2:
		reins.append(link(turnout, Vector3.ZERO, Vector3.UP, .010 * RamRig.SIZE, "#594035", 1.0))
	update_ram_harness(race_ram.size()-1)


func update_ram_harness(index: int) -> void:
	var side := float(index*2-1)
	var beast := race_ram[index]
	var span := (RamRig.RAM.fore[1].x + RamRig.RAM.torso.chest.w*.21) * RamRig.SIZE
	for strap in 2:
		var shoulder_side := side if strap == 0 else -side
		var pin := ram_yoke_pin(side, shoulder_side*span)
		var shoulder := turnout.to_local(beast.shoulder(shoulder_side))
		set_link(ram_yoke_straps[index*2+strap], pin, shoulder, .026 * RamRig.SIZE)
	var bit := RamRig.RAM.bit
	var ring_center := Vector3(0, bit.y+.036, bit.z+.012)
	var segments := ram_bridles[index]
	for i in segments.size():
		var a := TAU*i/segments.size()
		var b := TAU*(i+1)/segments.size()
		var from := ring_center + Vector3(cos(a)*bit.x*1.15, sin(a)*.103, -sin(a)*.043)
		var to := ring_center + Vector3(cos(b)*bit.x*1.15, sin(b)*.103, -sin(b)*.043)
		set_link(segments[i], turnout.to_local(beast.muzzle(from)), turnout.to_local(beast.muzzle(to)), .016 * RamRig.SIZE)


func update_ram_rein(index: int, side: float, travel: float) -> void:
	var slack: bool = incident.get("kind") == "fumble"
	var bit := turnout.to_local(race_ram[index].bit_position(side))
	var hand := turnout.to_local(driver_hand_position(side))
	if slack and incident.get("phase") == "active":
		hand = turnout.to_local(car.to_global(Vector3(side*.34, 1.2, -.49 + .10 * (RamRig.SIZE - 1.0))))
	var beast := race_ram[index]
	var outside := beast.position.x + side * (RamRig.RAM.torso.chest.w + .12) * RamRig.SIZE
	var sag := (.30 if slack else lerpf(.075, .025, travel)) * RamRig.SIZE
	var rear := Vector3(outside, maxf(hand.y, bit.y+.34*RamRig.SIZE)-sag,
		beast.position.z + RamRig.RAM.torso.pelvis.z * RamRig.SIZE)
	var cheek := Vector3(outside - side*.06*RamRig.SIZE, bit.y - sag*.40, bit.z - .12*RamRig.SIZE)
	set_link(reins[index*2], hand, rear, .010 * RamRig.SIZE)
	set_link(ram_rein_guides[index], rear, cheek, .009 * RamRig.SIZE)
	set_link(reins[index*2+1], cheek, bit, .008 * RamRig.SIZE)


func ram_hoof_dust(at: Vector3) -> void:
	if DisplayServer.get_name() == "headless":
		return
	var lift := (turnout.global_basis.y*.52 - turnout.global_basis.z*.46) * RamRig.SIZE
	dust.emit_particle(Transform3D(Basis.IDENTITY.scaled(Vector3.ONE*.34*RamRig.SIZE), at), lift,
		Color.WHITE, Color.TRANSPARENT, GPUParticles3D.EMIT_FLAG_POSITION |
		GPUParticles3D.EMIT_FLAG_ROTATION_SCALE | GPUParticles3D.EMIT_FLAG_VELOCITY)


func update_grunjho_yoke(index: int) -> void:
	if grunjho_yoke_straps.size() < (index + 1) * 2:
		return
	var beast := race_grunjho[index]
	var side := -1.0 if index == 0 else 1.0
	for strap in 2:
		var shoulder_side := side if strap == 0 else -side
		var pin := Vector3(side * (1.49 if strap == 0 else .56), 1.42, 3.43)
		var shoulder := turnout.to_local(beast.shoulder(shoulder_side))
		set_link(grunjho_yoke_straps[index * 2 + strap], pin, shoulder, .055)


func update_grunjho_bridle(index: int) -> void:
	var beast := race_grunjho[index]
	var segments := grunjho_bridles[index]
	for i in segments.size():
		var a := TAU * i / segments.size()
		var b := TAU * (i + 1) / segments.size()
		var start := beast.muzzle(Vector3(cos(a) * .225, 1.30 + sin(a) * .162, 1.74 - sin(a) * .07))
		var finish := beast.muzzle(Vector3(cos(b) * .225, 1.30 + sin(b) * .162, 1.74 - sin(b) * .07))
		set_link(segments[i], turnout.to_local(start), turnout.to_local(finish), .029)


func update_rein(index: int, side: float, bit_position: Vector3, travel: float) -> void:
	var slack: bool = incident.get("kind") == "fumble"
	var connected: bool = use_grunjho_pair or slack or rigged_driver == null or rigged_driver.output.whip
	reins[index * 2].visible = connected
	reins[index * 2 + 1].visible = connected
	var hand := turnout.to_local(driver_hand_position(side))
	var bit := turnout.to_local(bit_position)
	if slack and incident.get("phase") == "active":
		hand = turnout.to_local(car.to_global(Vector3(side * 0.39, 1.28, -0.49)))
	var sag := (hand + bit) * 0.5 - Vector3.UP * (0.69 if slack else lerpf(0.26, 0.09, travel))
	if use_grunjho_pair:
		sag.x = bit.x + side * .49
		sag.y += .17
	set_link(reins[index * 2], hand, sag, 0.029)
	set_link(reins[index * 2 + 1], sag, bit, 0.026)


func driver_hand_position(side: float) -> Vector3:
	if rigged_driver != null:
		return rigged_driver.grip(-rigged_driver.primary_side).global_position
	return driver.to_global(Vector3(side * 0.25, 1.18, 0.72))


func build_dust() -> void:
	dust.position = Vector3(0, 0.24, -1.8)
	dust.amount = 26 if preload("res://race/visual_settings.gd").medium_detail() else 45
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
uniform vec3 dust_tint : source_color = vec3(0.69, 0.54, 0.35);
void vertex() {
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(
		INV_VIEW_MATRIX[0] * length(MODEL_MATRIX[0].xyz),
		INV_VIEW_MATRIX[1] * length(MODEL_MATRIX[1].xyz),
		INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
}
void fragment() {
	vec2 q = (UV - vec2(0.5)) * 2.0;
	float r = length(q + vec2(sin(q.y * 11.0), cos(q.x * 9.0)) * 0.035);
	ALBEDO = dust_tint;
	ALPHA = (1.0 - smoothstep(0.12, 0.98, r)) * COLOR.a * 0.88;
}
"""
	mist.shader = shader
	puff.material = mist
	dust.draw_pass_1 = puff
	turnout.add_child(dust)


func set_dust_tint(tint: Color) -> void:
	if tint == current_dust:
		return
	current_dust = tint
	(dust.draw_pass_1.material as ShaderMaterial).set_shader_parameter("dust_tint", tint)


func style_wheel_dust(wet: bool) -> void:
	wheel_weather = true
	wheel_wet = wet
	var plume := dust.process_material as ParticleProcessMaterial
	if wet:
		set_dust_tint(Color("#b8c4cc"))
		dust.lifetime = 0.46
		plume.emission_box_extents = Vector3(1.15, 0.025, 0.18)
		plume.direction = Vector3(0.0, 0.65, -1.0)
		plume.gravity = Vector3.DOWN * 8.0
		plume.initial_velocity_min = 3.0
		plume.initial_velocity_max = 6.8
		plume.scale_min = 0.11
		plume.scale_max = 0.42
	else:
		set_dust_tint(Color("#b08a5a"))
		plume.scale_min = 0.32
		plume.scale_max = 0.91


func point(sample: Array) -> Vector3:
	return Vector3(float(sample[0]), float(sample[1]), float(sample[2]))


func edge(sample: Array, offset: float, height: float) -> Vector3:
	if sample.size() > 5:
		height += float(sample[5]) * offset
	return point(sample) + Vector3(float(sample[3]) * offset, height, float(sample[4]) * offset)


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


var track_builder: TrackBuilder
var venue_dressing: VenueDressing


func course(data: TrackData, kit: VenueKit = null, seed_value := 0) -> void:
	var builder := TrackBuilder.new()
	var settings := kit.track_settings(data.time_of_day) if kit and not data.frostgate else TrackSettings.new()
	if data.frostgate:
		# Keep the existing Frostgate scenery seats close to their authored datum.
		if kit:
			settings.venue_key = kit.data.key
		settings.noise_height = 0.08
		settings.natural_height = data.start.y - absf(data.start_bank) * data.width * 0.5 - 0.11
	track_builder = builder
	if data.arena.is_empty():
		add_child(builder.build(data, settings))
	else:
		builder.track = data
		add_child(preload("res://track/arena_geometry.gd").build(data, settings))
	if data.frostgate:
		var half := data.width * 0.5
		var verge := Vector3(half + 0.78, half + 16.0, settings.natural_height)
		# Retain the inspection camera's start-line anchor.
		frostgate_mount = anchor(data.scenery_start(), 0.0, 0.0, 0.0)
		build_frostgate(data.scenery_samples(), half, verge, data)
	elif kit:
		var dressing := VenueDressing.new()
		add_child(dressing)
		venue_dressing = dressing
		dressing.build(data, builder, kit, seed_value, "--asset-labels" in OS.get_cmdline_user_args(), {}, true,
			preload("res://race/visual_settings.gd").medium_detail())


func build_frostgate(samples: Array, half: float, verge: Vector3, data: TrackData) -> void:
	var center := Vector3.ZERO
	for sample in samples:
		center += point(sample)
	center /= samples.size()
	center.y = verge.z
	build_ridge(center, 470, 52, "#667480", 0.8)
	build_ridge(center, 360, 29, "#777d79", 2.6)
	build_frostgate_foothills(samples, center, half)
	if not data.authored_scenery or not load_frostgate_layout():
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





