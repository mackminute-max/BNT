extends Node3D
## Presentation of a single engine set piece. The fixture and live race share this path.

const ROOF_HEIGHT := 10.5
const ROOF_SECTIONS := 6
const DUST_COUNT := 72
const FALL_TIME := 0.82
const DUST_TIME := 12.0
const PROFILES := {
	"caveCollapse": {"roof": true, "dust": Color("#ca9e80"), "drop": ROOF_HEIGHT},
}

var course: TrackData
var piece: Dictionary = {}
var profile: Dictionary
var fall_age := INF
var fall_step := -1
var warning_progress := 0.0
var roof: Node3D
var broken_roof: Node3D
var cracks: Node3D
var dust: MultiMeshInstance3D
var dust_origins := PackedVector3Array()
var dust_clock := 0.0
var drops: Dictionary = {}
var rock_meshes: Array[ArrayMesh] = []


func _ready() -> void:
	roof = _group("UnbrokenCeiling")
	broken_roof = _group("BrokenCeiling")
	cracks = _group("CeilingCracks")
	dust = MultiMeshInstance3D.new()
	dust.name = "SetPieceDust"
	dust.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mesh := QuadMesh.new()
	mesh.size = Vector2.ONE
	var material := ShaderMaterial.new()
	var shader := Shader.new()
	shader.code = """
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, shadows_disabled;

void vertex() {
	vec4 center = VIEW_MATRIX * MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0);
	MODELVIEW_MATRIX = mat4(vec4(length(MODEL_MATRIX[0].xyz),0,0,0),
		vec4(0,length(MODEL_MATRIX[1].xyz),0,0), vec4(0,0,1,0), center);
}

void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float edge = dot(p,p) + 0.13 * sin(p.x * 11.0 + p.y * 8.0);
	ALBEDO = COLOR.rgb;
	ALPHA = COLOR.a * (1.0 - smoothstep(0.03, 0.96, edge));
}
"""
	material.shader = shader
	mesh.material = material
	var batch := MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.use_colors = true
	batch.mesh = mesh
	batch.instance_count = DUST_COUNT
	dust.multimesh = batch
	add_child(dust)
	dust.hide()
	for variant in 3:
		rock_meshes.append(_rock(variant))


func reset(next_course: TrackData) -> void:
	course = next_course
	piece = {}
	profile = {}
	drops.clear()
	fall_age = INF
	fall_step = -1
	warning_progress = 0.0
	dust_clock = 0.0
	dust.hide()
	for group in [roof, broken_roof, cracks]:
		group.hide()


func bind(frame: Dictionary) -> void:
	for data: Dictionary in frame.get("setpieces", []):
		var changed: bool = piece.is_empty() or piece.id != data.id
		if changed:
			profile = PROFILES.get(data.kind, {"roof": false, "dust": Color("#b8a697"), "drop": 6.0})
			fall_age = INF
			fall_step = -1
			drops.clear()
			_prepare(data)
		piece = data
		var warning: bool = data.phase == "warn"
		warning_progress = clampf(1.0 - float(data.left) / maxf(float(data.warn), 0.01), 0.0, 1.0)
		roof.visible = warning and bool(profile.roof)
		broken_roof.visible = not warning and bool(profile.roof)
		cracks.visible = roof.visible and "cracks" in data.vfx
		for index in cracks.get_child_count():
			cracks.get_child(index).visible = index == 0 or warning_progress >= float(index) / cracks.get_child_count()
		if fall_step >= 0:
			fall_age = maxf(fall_age, float(int(frame.step) - fall_step) / 120.0)
			if not drops.is_empty():
				_update_drops()
			if fall_age >= DUST_TIME:
				dust.hide()
		if changed:
			_update_dust()


func fall(event: Dictionary, rubble: Dictionary, frame_step: int) -> void:
	if piece.is_empty() or piece.id != event.setpiece.id:
		return
	# The engine can deliver several steps at once. Start at the age of the actual event.
	fall_step = int(event.step)
	fall_age = maxf(0.0, float(frame_step - fall_step) / 120.0)
	if "rocks" in event.setpiece.vfx:
		for id in event.rubble:
			var node: Node3D = rubble.get(id)
			if is_instance_valid(node):
				drops[id] = node.get_child(0)
	_update_drops()
	_update_dust()


func advance(delta: float) -> void:
	if piece.is_empty():
		return
	dust_clock += delta
	fall_age += delta
	_update_drops()
	_update_dust()


func camera_shake(at: Vector3) -> float:
	if piece.is_empty() or "shake" not in piece.vfx:
		return 0.0
	var distance := Vector2(at.x - float(piece.x), at.z - float(piece.z)).length()
	if piece.phase == "warn":
		return lerpf(0.025, 0.18, warning_progress * warning_progress) * lerpf(1.0, 0.5, smoothstep(45.0, 240.0, distance))
	return 0.65 * (1.0 - smoothstep(0.04, 0.61, fall_age)) * lerpf(1.0, 0.45, smoothstep(40.0, 190.0, distance))


func rock_for(id: int) -> ArrayMesh:
	return rock_meshes[posmod(id, rock_meshes.size())]


func _update_drops() -> void:
	for id in drops.keys():
		var model: MeshInstance3D = drops[id]
		var lead := float(int(id) % 5) * 0.044
		var travel := clampf((fall_age - lead) / (FALL_TIME - lead), 0.0, 1.0)
		model.position.y = float(profile.drop) * (1.0 - travel * travel)
		model.rotation.z = (1.0 - travel) * (0.42 - 0.19 * float(int(id) % 5))
		if travel >= 1.0:
			drops.erase(id)


func _group(label: String) -> Node3D:
	var node := Node3D.new()
	node.name = label
	add_child(node)
	node.hide()
	return node


func _point(station: float, lateral: float) -> Vector3:
	var along := station + course.start_s
	var at := course.position(along) + course.normal(along) * lateral
	at.y = course.road_height(along, lateral)
	return at


func _prepare(data: Dictionary) -> void:
	dust_origins.resize(DUST_COUNT)
	var random := RandomNumberGenerator.new()
	random.seed = 5903 + int(data.id)
	for index in DUST_COUNT:
		var lateral := lerpf(float(data.band[0]), float(data.band[1]), random.randf_range(0.18, 0.82))
		dust_origins[index] = _point(lerpf(float(data.s0), float(data.s1), random.randf()), lateral)
	for group in [roof, broken_roof, cracks]:
		for child in group.get_children():
			group.remove_child(child)
			child.queue_free()
	if not profile.roof:
		return
	var wall := float(data.band[1] if int(data.side) > 0 else data.band[0])
	var edge := float(data.band[0] if int(data.side) > 0 else data.band[1])
	var lip := PackedVector3Array()
	var seam := PackedVector3Array()
	var back := PackedVector3Array()
	for index in ROOF_SECTIONS + 1:
		var along := lerpf(float(data.s0), float(data.s1), float(index) / ROOF_SECTIONS)
		var height := ROOF_HEIGHT + random.randf_range(-0.7, 0.7)
		lip.append(_point(along, lerpf(edge, wall, random.randf_range(0.05, 0.17))) + Vector3.UP * height)
		seam.append(_point(along, lerpf(edge, wall, random.randf_range(0.40, 0.68))) + Vector3.UP * (height + 0.32))
		back.append(_point(along, wall + float(data.side) * 12.0) + Vector3.UP * (height + 2.3))
	var shelf := SurfaceTool.new()
	var cap := SurfaceTool.new()
	shelf.begin(Mesh.PRIMITIVE_TRIANGLES)
	cap.begin(Mesh.PRIMITIVE_TRIANGLES)
	for index in ROOF_SECTIONS:
		var tint := Color("#4a3b40").lightened(random.randf_range(0.0, 0.18))
		var rim := Color("#946e63").darkened(random.randf_range(0.0, 0.18))
		var top := seam[index] + Vector3.UP * 2.25
		var next_top := seam[index + 1] + Vector3.UP * 2.25
		_quad(shelf, seam[index], back[index], back[index + 1], seam[index + 1], tint)
		_quad(shelf, seam[index], seam[index + 1], next_top, top, rim)
		_quad(shelf, top, next_top, back[index + 1] + Vector3.UP, back[index] + Vector3.UP, tint.darkened(0.55))
		_quad(cap, lip[index], seam[index], seam[index + 1], lip[index + 1], tint.lightened(0.13))
		_quad(cap, lip[index], lip[index + 1], lip[index + 1] + Vector3.UP * 1.7, lip[index] + Vector3.UP * 1.7, tint)
		var middle := (lip[index] + seam[index] + seam[index + 1] + lip[index + 1]) * 0.25
		_crack(seam[index], middle, seam[index + 1], 0.13)
		_crack(middle, middle.lerp(lip[index + 1], 0.55), lip[index + 1], 0.085)
	var intact := _colored_mesh(cap, roof, true)
	intact.name = "ShearingShelf"
	var scar := _colored_mesh(shelf, broken_roof, true)
	scar.name = "ExposedFracture"
	var backing := MeshInstance3D.new()
	backing.mesh = scar.mesh
	roof.add_child(backing)


func _crack(a: Vector3, b: Vector3, c: Vector3, width: float) -> void:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for segment in [[a, b], [b, c]]:
		var start: Vector3 = segment[0] + Vector3.DOWN * 0.14
		var end: Vector3 = segment[1] + Vector3.DOWN * 0.14
		var cross := (end - start).cross(Vector3.UP).normalized() * width
		_quad(surface, start - cross, start + cross, end + cross, end - cross, Color("#281a1b"))
		_quad(surface, start + cross, start + cross * 1.45, end + cross * 1.45, end + cross, Color("#bd8d70"))
	_colored_mesh(surface, cracks, true)


func _update_dust() -> void:
	var warning: bool = piece.phase == "warn"
	dust.visible = "dust" in piece.vfx and (warning or fall_age < DUST_TIME)
	if not dust.visible:
		return
	var count := 18 + int(warning_progress * 44.0) if warning else DUST_COUNT
	dust.multimesh.visible_instance_count = count
	for index in count:
		var at := dust_origins[index]
		var phase := fposmod(dust_clock * (0.46 + float(index % 4) * 0.07) + float(index) * 0.618, 1.0)
		var size: float
		var opacity: float
		if warning:
			at.y += float(profile.drop) - phase * phase * (4.8 + warning_progress * 3.2)
			size = 0.20 + phase * (0.52 + warning_progress * 0.65)
			opacity = sin(phase * PI) * lerpf(0.28, 0.63, warning_progress)
		else:
			var age := maxf(0.0, fall_age - float(index % 7) * 0.073 - 0.28)
			at.y += 0.25 + (0.30 + float(index % 9) * 0.21) * (1.0 - exp(-age * 4.4)) * exp(-age * 0.24)
			size = 0.35 + (1.0 - exp(-age * 3.0)) * (0.95 + float(index % 5) * 0.22)
			opacity = smoothstep(0.0, 0.18, age) * (0.46 * exp(-age * 1.05) + 0.075) * (1.0 - smoothstep(4.0, DUST_TIME, fall_age))
		size = minf(size, float(piece.band[1] - piece.band[0]) * 0.31)
		dust.multimesh.set_instance_transform(index, Transform3D(Basis.from_scale(Vector3.ONE * size), at))
		var tint: Color = profile.dust
		tint.a = opacity
		dust.multimesh.set_instance_color(index, tint)


func _rock(variant: int) -> ArrayMesh:
	var random := RandomNumberGenerator.new()
	random.seed = 637 + variant
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	const SIDES := 7
	var base := PackedVector3Array()
	var waist := PackedVector3Array()
	var crown := PackedVector3Array()
	for index in SIDES:
		var angle := TAU * index / SIDES + random.randf_range(-0.11, 0.11)
		var ray := Vector3(cos(angle), 0, sin(angle))
		base.append(ray * random.randf_range(0.53, 0.82) + Vector3.DOWN * 0.045)
		waist.append(ray * random.randf_range(0.82, 1.0) + Vector3.UP * random.randf_range(0.24, 0.52))
		crown.append(ray.rotated(Vector3.UP, 0.16) * random.randf_range(0.35, 0.66) + Vector3.UP * random.randf_range(0.60, 0.96))
	for index in SIDES:
		var next := (index + 1) % SIDES
		var stone := Color("#806760").lightened(random.randf_range(0.0, 0.19))
		_quad(surface, base[index], base[next], waist[next], waist[index], stone.darkened(0.26))
		_quad(surface, waist[index], waist[next], crown[next], crown[index], stone)
		_triangle(surface, crown[index], crown[next], Vector3(0.06, 0.99, -0.13), stone.lightened(0.19))
		_triangle(surface, base[next], base[index], Vector3.DOWN * 0.05, stone.darkened(0.37))
	surface.generate_normals()
	return surface.commit()


func _triangle(surface: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, tint: Color) -> void:
	surface.set_smooth_group(-1)
	for point in [a, b, c]:
		surface.set_color(tint)
		surface.add_vertex(point)


func _quad(surface: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3, tint: Color) -> void:
	_triangle(surface, a, b, c, tint)
	_triangle(surface, a, c, d, tint)


func _colored_mesh(surface: SurfaceTool, node: Node3D, two_sided: bool) -> MeshInstance3D:
	surface.generate_normals()
	var material := StandardMaterial3D.new()
	material.vertex_color_use_as_albedo = true
	material.cull_mode = BaseMaterial3D.CULL_DISABLED if two_sided else BaseMaterial3D.CULL_BACK
	material.roughness = 0.96
	surface.set_material(material)
	var part := MeshInstance3D.new()
	part.mesh = surface.commit()
	node.add_child(part)
	return part
