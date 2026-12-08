extends Node3D

const BURGUNDY := "#78263d"
const BRASS := "#b77b37"
const GOLD := "#f0be60"
const INK := "#211f2a"
const SLATE := "#3b3d4b"

var turnout := Node3D.new()
var car := Node3D.new()
var driver := Node3D.new()
var wheels: Array[Node3D] = []
var horse_rigs: Array[Dictionary] = []
var reins: Array[MeshInstance3D] = []
var dust := GPUParticles3D.new()
var gait_phase := 0.0
var team_color := BURGUNDY
var trim_color := GOLD
static var paints: Dictionary = {}
static var meshes: Dictionary = {}
static var gate_timber: ShaderMaterial
static var gate_rope: ShaderMaterial
static var outline_shader: Shader
static var outline_materials: Dictionary = {}
var outline_meshes: Dictionary = {}
var outline_proxies: Array[MeshInstance3D] = []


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
	for proxy in outline_proxies:
		proxy.visible = enabled


func comic_outline(pixels: float) -> ShaderMaterial:
	if not outline_shader:
		outline_shader = Shader.new()
		outline_shader.code = """
shader_type spatial;
render_mode unshaded, cull_front, depth_draw_never, world_vertex_coords, shadows_disabled;
uniform float pixels = 1.5;

void vertex() {
	vec4 clip = PROJECTION_MATRIX * VIEW_MATRIX * vec4(VERTEX, 1.0);
	if (clip.w > 0.05) {
		vec4 shell = PROJECTION_MATRIX * VIEW_MATRIX * vec4(VERTEX + normalize(NORMAL) * 0.038, 1.0);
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
	if not outline_materials.has(pixels):
		var material := ShaderMaterial.new()
		material.shader = outline_shader
		material.set_shader_parameter("pixels", pixels)
		outline_materials[pixels] = material
	return outline_materials[pixels]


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
		var root := Node3D.new()
		root.position.x = side * 0.92
		root.position.z = 2.67
		turnout.add_child(root)
		horse_rigs.append(build_horse(root, side))
		link(turnout, Vector3(side * 0.96, 0.98, -0.20), Vector3(side * 1.18, 1.37, 3.28), 0.048, leather, 1.0)
		reins.append(link(turnout, Vector3(0, 2, 0), Vector3(side, 2, 4), 0.026, "#594035", 1.0))
		reins.append(link(turnout, Vector3(side, 2, 4), Vector3(side, 2, 4.1), 0.022, "#594035", 1.0))
	cylinder(car, 0.34, 0.34, Vector3(0, 1.26, -2.19), 0.10, BRASS, 8).rotation.x = TAU * 0.25
	cylinder(car, 0.26, 0.26, Vector3(0, 1.26, -2.25), 0.07, INK, 8).rotation.x = TAU * 0.25
	bolt(car, Vector3(0, 1.26, -2.295), 0.25, trim_color)
	link(turnout, Vector3(0, 0.94, -0.32), Vector3(0, 1.34, 3.48), 0.085, wood)
	link(turnout, Vector3(-1.22, 1.39, 3.35), Vector3(1.22, 1.39, 3.35), 0.077, BRASS, 1.0)

	car.add_child(driver)
	driver.position = Vector3(0, 0.94, -1.03)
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
		var hand := turnout.to_local(driver.to_global(Vector3(float(rig.side) * 0.25, 1.18, 0.72)))
		var bit := turnout.to_local(rig.head.to_global(Vector3(-float(rig.side) * 0.24, -0.26, 0.29)))
		var sag := (hand + bit) * 0.5 - Vector3.UP * lerpf(0.26, 0.09, travel)
		set_link(reins[i * 2], hand, sag, 0.029)
		set_link(reins[i * 2 + 1], sag, bit, 0.026)
	driver.rotation.x = -0.12 * travel + sin(gait_phase * 2.0) * travel * 0.045
	driver.rotation.z = -steer * travel * 0.12
	car.rotation.z = lerpf(car.rotation.z, steer * travel * 0.07, minf(delta * 9.0, 1))
	for wheel in wheels:
		wheel.rotate_x(-speed * delta / 0.89)
	dust.emitting = active and speed > 7.0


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
		verge := Vector3.ZERO) -> MeshInstance3D:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segment_count := samples.size() if closed else samples.size() - 1
	for i in segment_count:
		var a: Array = samples[i]
		var b: Array = samples[(i + 1) % samples.size()]
		var corners := [verge_edge(a, left, verge), verge_edge(b, left, verge),
			verge_edge(a, right, verge), verge_edge(b, right, verge)]
		var normal: Vector3 = (corners[2] - corners[0]).cross(corners[1] - corners[0]).normalized()
		for corner in [0, 1, 2, 2, 1, 3]:
			surface.set_normal(normal)
			surface.set_uv(Vector2(left.x if corner < 2 else right.x, (i + corner % 2) * 2.0))
			surface.add_vertex(corners[corner])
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
	var grass := earthen_material(true, frostgate)
	box(self, ground_size, ground + Vector3.DOWN * 0.24, grass)
	ribbon(samples, Vector2(-half, 0.015), Vector2(half, 0.015), earthen_material(false), closed)
	for side in [-1.0, 1.0]:
		var inside: float = side * (half - 0.65)
		var rail: float = side * (half + 0.30)
		var outside: float = side * (half + 0.76)
		ribbon(samples, Vector2(inside, 0.04), Vector2(rail, 0.05), two_sided("#b88658"), closed)
		ribbon(samples, Vector2(rail, 0.01), Vector2(rail, 0.87), two_sided(SLATE), closed)
		ribbon(samples, Vector2(outside, 0.87), Vector2(outside, 0.01), two_sided("#30303c"), closed)
		ribbon(samples, Vector2(rail, 0.87), Vector2(outside, 0.87), two_sided("#98755c"), closed)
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
			var marker := box(self, Vector3(0.65, 1.18, 0.67),
				edge(sample, side * (half + 0.48), 0.58), paint("#58535c"))
			marker.rotation.y = atan2(float(sample[3]), float(sample[4]))
			var cap := box(self, Vector3(0.72, 0.09, 0.72), marker.position + Vector3.UP * 0.59, paint(BRASS))
			if frostgate:
				outline_meshes[marker] = 2.0
				outline_meshes[cap] = 1.5
	if frostgate:
		var verge := Vector3(half + 0.78, half + 16.0, ground.y - 0.10)
		for side in [-1.0, 1.0]:
			for strip in range(4):
				var a: float = side * lerpf(half, verge.y, strip / 4.0)
				var b: float = side * lerpf(half, verge.y, (strip + 1) / 4.0)
				ribbon(samples, Vector2(minf(a, b), -0.035), Vector2(maxf(a, b), -0.035), grass, closed, verge)
		build_frostgate(samples, start, half, verge)
	else:
		build_gate(start, half)
		build_landscape(samples, start, half)


func build_frostgate(samples: Array, start: Array, half: float, verge: Vector3) -> void:
	var timber := paint("#684632")
	var stone := paint("#616970")
	var gate := anchor(start, 0, 0, 0)
	var beam_height := 5.55 + absf(float(start[5])) * half
	var post_x := half + 2.12
	var beam_end := post_x + 0.92
	var rng := RandomNumberGenerator.new()
	rng.seed = 38142
	frostgate_log(gate, Vector3(-beam_end, beam_height, 0), Vector3(beam_end, beam_height, 0), 0.64)
	for side in [-1.0, 1.0]:
		var x: float = side * post_x
		var foot := verge_edge(start, Vector2(x, 0), verge).y - gate.position.y
		frostgate_log(gate, Vector3(x, foot - 0.30, 0), Vector3(x, beam_height + 1.10, 0), 0.71)
		var brace_base := Vector3(x, beam_height - 2.12, 0)
		var brace_top := Vector3(x - side * 2.35, beam_height - 0.22, 0)
		frostgate_log(gate, brace_base, brace_top, 0.36)
		for i in range(9):
			var angle := float(i) * TAU / 9.0
			var rock_x := x + cos(angle) * rng.randf_range(0.74, 1.23)
			var rock_z := sin(angle) * rng.randf_range(0.74, 1.33)
			var rock_y := verge_edge(start, Vector2(rock_x, 0), verge).y - gate.position.y
			frostgate_rock(gate, Vector3(rock_x, rock_y - 0.10, rock_z), rng)
		for turn in range(3):
			var spacing := turn * 0.14
			frostgate_ring(gate, Vector3(x, beam_height + 0.45 + spacing, 0), 0.74, 0.075, "#ca9f66", Vector3.UP, true)
			frostgate_ring(gate, Vector3(x - side * (0.78 + spacing), beam_height, 0), 0.66, 0.073,
				"#ca9f66", Vector3.RIGHT, true)
			frostgate_ring(gate, Vector3(x, beam_height - 0.74 - spacing, 0), 0.74, 0.070, "#bd925e", Vector3.UP, true)
			frostgate_ring(gate, Vector3(x, foot + 1.45 + spacing, 0), 0.72, 0.070, "#b58a53", Vector3.UP, true)
		for face in [-1.0, 1.0]:
			frostgate_pennant(gate, Vector3(x, beam_height - 1.24, face * 0.79))
	for i in range(11):
		var x := lerpf(-beam_end + 0.34, beam_end - 0.34, i / 10.0)
		if absf(x) > 4.0:
			shape(gate, Vector3(rng.randf_range(0.9, 1.6), 0.20, rng.randf_range(0.55, 0.92)),
				Vector3(x, beam_height + 0.60, rng.randf_range(-0.10, 0.10)), "#d3dfe1")
	var plaque := [Vector2(-4.1, -0.38), Vector2(-3.65, -0.70), Vector2(3.65, -0.70),
		Vector2(4.1, -0.38), Vector2(4.1, 0.37), Vector2(2.75, 0.76), Vector2(0, 0.93),
		Vector2(-2.75, 0.76), Vector2(-4.1, 0.37)]
	for face in [-1.0, 1.0]:
		var face_z: float = face * 0.66
		frostgate_panel(gate, Vector3(0, beam_height, face_z), plaque, "#a46836")
		frostgate_panel_ink(gate, Vector3(0, beam_height, face_z), plaque, 0.075)
		var inset := []
		for vertex in plaque:
			inset.append(vertex * Vector2(0.94, 0.82))
		frostgate_panel(gate, Vector3(0, beam_height, face_z * 1.025), inset, "#4a2c22")
		var signboard := Label3D.new()
		signboard.text = "FROSTGATE  ARENA"
		signboard.font_size = 64
		signboard.pixel_size = 0.011
		signboard.modulate = Color("#f2d293")
		signboard.outline_size = 0
		signboard.position = Vector3(0, beam_height - 0.04, face * 0.73)
		signboard.rotation.y = PI if face < 0 else 0.0
		gate.add_child(signboard)
	var center := Vector3.ZERO
	for sample in samples:
		center += point(sample)
	center /= samples.size()
	center.y = verge.z
	build_ridge(center, 470, 52, "#667480", 0.8)
	build_ridge(center, 360, 29, "#777d79", 2.6)
	for i in range(0, samples.size(), 10):
		var sample: Array = samples[i]
		var normal := Vector3(float(sample[3]), 0, float(sample[4]))
		var side := 1.0 if normal.dot(point(sample) - center) > 0 else -1.0
		var offset := side * (half + 6.4)
		var at := verge_edge(sample, Vector2(offset, 0), verge)
		var post := box(self, Vector3(0.32, 1.14, 0.32), at + Vector3.UP * 0.52, timber)
		post.rotation.y = atan2(normal.x, normal.z)
		if i % 30 == 0:
			var stand := anchor(sample, offset, 0, 0)
			stand.position = at
			for tier in range(3):
				var x := float(tier) * side * 1.03
				var height := 0.70 + tier * 0.48
				box(stand, Vector3(1.15, height + 0.9, 8.5), Vector3(x, (height - 0.9) * 0.5, 0), stone)
				box(stand, Vector3(1.23, 0.15, 8.7), Vector3(x, height, 0), timber)


func frostgate_log(parent: Node3D, a: Vector3, b: Vector3, radius: float) -> void:
	var axis := (b - a).normalized()
	var right := axis.cross(Vector3.FORWARD).normalized()
	var forward := right.cross(axis)
	var body := cylinder(parent, radius * 0.94, radius, (a + b) * 0.5, a.distance_to(b), "#805037", 32)
	body.material_override = frostgate_grain()
	body.set_instance_shader_parameter("log_length", a.distance_to(b))
	var small := radius < 0.45
	body.set_instance_shader_parameter("bark_scale", radius / 0.64 if small else 1.0)
	body.basis = Basis(right, axis, forward)
	if radius >= 0.30:
		outline_meshes[body] = 3.5
	for face in [-1.0, 1.0]:
		var end := b if face > 0 else a
		var cut := cylinder(parent, radius * 0.87, radius * 0.87, end + axis * face * 0.015,
			0.056, "#875832", 32)
		cut.basis = body.basis
		if not small:
			for band in [0.28, 0.51, 0.73]:
				frostgate_ring(parent, end + axis * face * 0.051, radius * band, radius * 0.018, "#62402a", axis)


func frostgate_grain() -> ShaderMaterial:
	if not gate_timber:
		var shader := Shader.new()
		shader.code = """
shader_type spatial;
instance uniform float log_length = 1.0;
instance uniform float bark_scale = 1.0;
varying vec3 log_position;

void vertex() {
	log_position = VERTEX;
}

void fragment() {
	float angle = atan(log_position.z, log_position.x);
	float along = log_position.y / log_length + 0.5;
	// Use fewer ridges around a narrow log and space its breaks along the timber.
	float axial = bark_scale < 1.0 ? log_position.y / 8.0 + 0.5 : along;
	float winding = max(1.0, round(4.0 * bark_scale));
	float flow = 0.27 * sin(axial * 22.0 + sin(angle * max(1.0, winding - 1.0)))
		+ 0.19 * sin(axial * 43.0 - angle * winding);
	float grain = 0.5 + 0.5 * sin(angle * round(11.0 * bark_scale) + flow * 3.2);
	float brush = 0.5 + 0.5 * sin(angle * round(32.0 * bark_scale) + flow * 7.0);
	float split = smoothstep(0.88, 0.99, grain) *
		smoothstep(0.07, 0.59, 0.5 + 0.5 * sin(angle * winding + flow + axial * 38.0));
	float broken_ridge = 0.5 + 0.5 * sin(angle * round(23.0 * bark_scale) + axial * 58.0 + flow * 6.0);
	float ridge = smoothstep(0.21, 0.88, grain * 0.65 + brush * 0.24 + broken_ridge * 0.11);
	vec3 bark = mix(vec3(0.112, 0.035, 0.016), vec3(0.295, 0.123, 0.050), ridge);
	ALBEDO = mix(bark, vec3(0.038, 0.013, 0.007), split * 0.80);
	ROUGHNESS = 0.97;
}
"""
		gate_timber = ShaderMaterial.new()
		gate_timber.shader = shader
	return gate_timber


func frostgate_ring(parent: Node3D, at: Vector3, radius: float, thickness: float, color: String,
		axis := Vector3.UP, rope := false) -> void:
	var key := [3, radius, thickness, rope]
	if not meshes.has(key):
		var torus := TorusMesh.new()
		torus.inner_radius = radius - thickness
		torus.outer_radius = radius + thickness
		torus.rings = 48 if rope else 20
		torus.ring_segments = 12 if rope else 8
		meshes[key] = torus
	var ring := model(parent, meshes[key], at, paint(color))
	if rope:
		ring.material_override = frostgate_rope()
		ring.set_instance_shader_parameter("wrap_radius", radius)
		outline_meshes[ring] = 1.45
	ring.quaternion = Quaternion(Vector3.UP, axis)


func frostgate_rope() -> ShaderMaterial:
	if not gate_rope:
		var shader := Shader.new()
		shader.code = """
shader_type spatial;
instance uniform float wrap_radius = 0.74;
varying vec3 rope_position;

void vertex() {
	rope_position = VERTEX;
}

void fragment() {
	float travel = atan(rope_position.z, rope_position.x);
	float around = atan(rope_position.y, length(rope_position.xz) - wrap_radius);
	float twist = travel * round(53.0 * wrap_radius) - around * 3.0;
	float grooves = 0.5 + 0.5 * cos(twist);
	float blend = max(fwidth(twist) * 0.12, 0.03);
	float seam = smoothstep(0.81 - blend, 0.98 + blend, grooves);
	vec3 jute = mix(vec3(0.27, 0.132, 0.053), vec3(0.55, 0.327, 0.149), 1.0 - grooves * 0.60);
	ALBEDO = mix(jute, vec3(0.108, 0.051, 0.022), seam * 0.65);
	ROUGHNESS = 0.94;
}
"""
		gate_rope = ShaderMaterial.new()
		gate_rope.shader = shader
	return gate_rope


func frostgate_rock(parent: Node3D, at: Vector3, rng: RandomNumberGenerator) -> void:
	var sides := 6
	var base: Array[Vector3] = []
	var top: Array[Vector3] = []
	var height := rng.randf_range(1.14, 1.69)
	var radius := rng.randf_range(0.56, 0.86)
	var offset := rng.randf_range(0.0, TAU)
	for i in sides:
		var angle := offset + i * TAU / sides
		var radial := Vector3(cos(angle), 0, sin(angle))
		base.append(radial * radius * rng.randf_range(0.88, 1.18))
		top.append(radial * radius * rng.randf_range(0.49, 0.85) + Vector3.UP * height * rng.randf_range(0.79, 1.16))
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var cap := SurfaceTool.new()
	cap.begin(Mesh.PRIMITIVE_TRIANGLES)
	var silhouette := SurfaceTool.new()
	silhouette.begin(Mesh.PRIMITIVE_TRIANGLES)
	var crown := Vector3.UP * height * 1.02
	for i in sides:
		var next := (i + 1) % sides
		for vertex in [base[i], base[next], top[i], base[next], top[next], top[i]]:
			surface.add_vertex(vertex)
			silhouette.set_normal((vertex - Vector3.UP * height * 0.48).normalized())
			silhouette.add_vertex(vertex)
		for vertex in [top[i], top[next], crown]:
			cap.add_vertex(vertex)
			silhouette.set_normal((vertex - Vector3.UP * height * 0.48).normalized())
			silhouette.add_vertex(vertex)
	surface.generate_normals()
	cap.generate_normals()
	model(parent, surface.commit(), at, two_sided(["#56575d", "#6f6b68", "#7b7975"][rng.randi_range(0, 2)]))
	model(parent, cap.commit(), at, two_sided("#cedbdd" if rng.randf() > 0.28 else "#777474"))
	var ink := model(parent, silhouette.commit(), at, comic_outline(2.0))
	ink.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ink.hide()
	outline_proxies.append(ink)


func frostgate_panel(parent: Node3D, at: Vector3, outline: Array, color: String,
		material: Material = null) -> MeshInstance3D:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for index in Geometry2D.triangulate_polygon(PackedVector2Array(outline)):
		var vertex: Vector2 = outline[index]
		surface.add_vertex(Vector3(vertex.x, vertex.y, 0))
	surface.generate_normals()
	return model(parent, surface.commit(), at, material if material else two_sided(color))


func frostgate_panel_ink(parent: Node3D, at: Vector3, outline: Array, width: float) -> void:
	var contours := Geometry2D.offset_polygon(PackedVector2Array(outline), width)
	for contour in contours:
		var mat := two_sided("#161218")
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		var ink := frostgate_panel(parent, at - Vector3(0, 0, signf(at.z) * 0.015),
			Array(contour), "#161218", mat)
		ink.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		ink.hide()
		outline_proxies.append(ink)


func frostgate_pennant(parent: Node3D, at: Vector3) -> void:
	var hem := [Vector2(-0.61, 0), Vector2(0.61, 0), Vector2(0.56, -2.16),
		Vector2(0, -1.80), Vector2(-0.56, -2.16)]
	frostgate_panel(parent, at, hem, BRASS)
	frostgate_panel_ink(parent, at, hem, 0.045)
	var cloth := [Vector2(-0.52, -0.04), Vector2(0.52, -0.04), Vector2(0.48, -1.97),
		Vector2(0, -1.66), Vector2(-0.48, -1.97)]
	var face := signf(at.z)
	frostgate_panel(parent, at + Vector3.FORWARD * -face * 0.024, cloth, "#742e33")
	var emblem := [Vector2(0, 0.36), Vector2(0.28, 0), Vector2(0, -0.36), Vector2(-0.28, 0)]
	frostgate_panel(parent, at + Vector3(0, -0.87, face * 0.043), emblem, "#e4c58e")
	frostgate_log(parent, at - Vector3.RIGHT * 0.75, at + Vector3.RIGHT * 0.75, 0.085)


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
