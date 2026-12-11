@tool
extends Node3D

const SURFACE := preload("res://assets/terrain/northreach_pine_surface.gdshader")
const PROFILES := [
	{"height": 4.2, "width": 1.62, "levels": [0.29, 0.46, 0.63, 0.78], "count": 6, "droop": 0.09, "lean": 0.04, "hue": "#748129", "tip": "#c3a834"},
	{"height": 5.3, "width": 1.49, "levels": [0.32, 0.51, 0.68, 0.82], "count": 5, "droop": 0.04, "lean": -0.11, "hue": "#667f37", "tip": "#b3ae47"},
	{"height": 4.5, "width": 2.01, "levels": [0.25, 0.40, 0.56, 0.71, 0.83], "count": 7, "droop": 0.15, "lean": 0.07, "hue": "#63732c", "tip": "#baa53a"},
	{"height": 5.2, "width": 2.00, "levels": [0.19, 0.29, 0.39, 0.49, 0.59, 0.69, 0.78, 0.86], "count": 7, "droop": 0.25, "lean": -0.025, "hue": "#526926", "tip": "#a1aa37"},
	{"height": 3.6, "width": 1.86, "levels": [0.17, 0.27, 0.37, 0.47, 0.57, 0.67, 0.77, 0.86], "count": 7, "droop": 0.18, "lean": 0.01, "hue": "#718336", "tip": "#c4ac3d"},
	{"height": 6.0, "width": 1.98, "levels": [0.23, 0.32, 0.42, 0.53, 0.62, 0.71, 0.80, 0.88], "count": 7, "droop": 0.28, "lean": 0.11, "hue": "#506b3e", "tip": "#a5a74b"}
]

@export_range(0, 5) var variant := 0
static var cached_meshes: Dictionary

var rng := RandomNumberGenerator.new()
var foliage: SurfaceTool
var bark: SurfaceTool
var height: float
var lean: float
var mid_color: Color
var tip_color: Color


func _ready() -> void:
	if not cached_meshes.has(variant):
		cached_meshes[variant] = build_tree()
	var model := MeshInstance3D.new()
	model.name = "PineMesh"
	model.mesh = cached_meshes[variant]
	add_child(model, false, Node.INTERNAL_MODE_BACK)


func build_tree() -> ArrayMesh:
	var profile: Dictionary = PROFILES[variant]
	height = profile.height
	lean = profile.lean
	mid_color = Color(profile.hue)
	tip_color = Color(profile.tip)
	rng.seed = 659 + variant * 223
	foliage = SurfaceTool.new()
	foliage.begin(Mesh.PRIMITIVE_TRIANGLES)
	foliage.set_smooth_group(-1)
	bark = SurfaceTool.new()
	bark.begin(Mesh.PRIMITIVE_TRIANGLES)
	var radius := 0.044 * height
	for section in 7:
		var bottom := float(section) / 7
		var top := float(section + 1) / 7
		wood(trunk_at(bottom), trunk_at(top), radius * pow(1.0 - bottom, 0.85),
			maxf(0.009, radius * pow(1.0 - top, 0.85)), 9, bottom * height, top * height)
	var levels: Array = profile.levels
	for layer in levels.size():
		var level: float = levels[layer]
		var proportion := inverse_lerp(float(levels[0]), 0.99, level)
		var length: float = profile.width * lerpf(1.0, 0.25, pow(proportion, 1.1))
		var turn := layer * 2.399 + rng.randf_range(-0.19, 0.19)
		for branch in int(profile.count):
			var angle := turn + TAU * branch / int(profile.count) + rng.randf_range(-0.23, 0.23)
			var direction := Vector3(cos(angle), 0, sin(angle))
			var branch_length := length * rng.randf_range(0.76, 1.11)
			var base := trunk_at(level + rng.randf_range(-0.019, 0.019))
			var elbow := base + direction * branch_length * 0.36 + Vector3.UP * branch_length * 0.12
			var end := base + direction * branch_length + Vector3.DOWN * branch_length * float(profile.droop)
			wood(base, elbow, radius * 0.30 * (1.0 - proportion * 0.64), radius * 0.17, 5, 0.0, 0.8)
			wood(elbow, end, radius * 0.17, 0.007, 5, 0.8, 1.7)
			add_branch(base, elbow, end, branch_length, direction, float(profile.droop), levels.size() > 5)
	var crown := trunk_at(0.84)
	var crown_length := height * 0.175
	for i in 13:
		var angle := i * 2.399
		var radial := Vector3(cos(angle), 0, sin(angle))
		var base := crown + Vector3.UP * crown_length * rng.randf_range(-0.16, 0.32) + radial * 0.04
		var aim := (Vector3.UP + radial * rng.randf_range(0.25, 1.16)).normalized()
		var length := crown_length * rng.randf_range(0.43, 0.99)
		needle(base, aim, length, length * 0.19, rng.randf_range(0.2, 0.8))
	needle(trunk_at(0.88), Vector3(lean * 2.0, 1.0, 0).normalized(), height * 0.16, height * 0.027, 0.89)

	var mesh := ArrayMesh.new()
	bark.generate_normals()
	bark.index()
	bark.commit(mesh)
	foliage.generate_normals()
	foliage.index()
	foliage.commit(mesh)
	for surface in mesh.get_surface_count():
		var finish := ShaderMaterial.new()
		finish.shader = SURFACE
		finish.set_shader_parameter("bark", surface == 0)
		mesh.surface_set_material(surface, finish)
	return mesh


func trunk_at(level: float) -> Vector3:
	return Vector3(lean * height * level * level, height * level, sin(level * PI * 1.25) * absf(lean) * height * 0.20)


func add_branch(base: Vector3, elbow: Vector3, end: Vector3, length: float, direction: Vector3,
		droop: float, full: bool) -> void:
	var across := Vector3.UP.cross(direction)
	for group in 4:
		var progress := float(group) / 3.0
		var root := (base.lerp(elbow, 0.43) if full else elbow).lerp(end, progress * 0.75)
		var width := lerpf(1.0, 0.62, progress)
		for i in 11:
			var fan := rng.randf_range(-1.35, 1.35) * width
			var pitch := rng.randf_range(-0.49, 0.48) - droop * 0.45
			if full and group < 2:
				pitch += 0.20
			var aim := (direction + across * fan + Vector3.UP * pitch).normalized()
			var needle_length := length * rng.randf_range(0.34, 0.59) * width
			var start := root + across * length * rng.randf_range(-0.16, 0.16) * width
			start.y += length * rng.randf_range(-0.105, 0.105)
			needle(start, aim, needle_length, needle_length * rng.randf_range(0.18, 0.29),
				rng.randf_range(0.05, 0.69) + maxf(0.0, pitch) * 0.31)


func needle(root: Vector3, aim: Vector3, length: float, width: float, sun: float) -> void:
	var sideways := aim.cross(Vector3.UP)
	if sideways.length_squared() < 0.002:
		sideways = aim.cross(Vector3.FORWARD)
	sideways = sideways.normalized().rotated(aim, rng.randf_range(-0.65, 0.65))
	var lift := sideways.cross(aim).normalized()
	if lift.y < 0.0:
		lift = -lift
	var middle := root + aim * length * 0.49
	var points := [
		root, middle - sideways * width, middle + lift * width * 0.52,
		middle + sideways * width, root + aim * length + lift * width * 0.27,
		middle - lift * width * 0.27
	]
	var uvs := [Vector2(0.5, 0), Vector2(0, 0.48), Vector2(0.5, 0.48),
		Vector2(1, 0.48), Vector2(0.5, 1), Vector2(0.5, 0.48)]
	var dark := mid_color.darkened(0.53)
	var highlight := mid_color.lerp(tip_color, clampf(sun, 0, 1))
	var colors := [dark, dark.lerp(mid_color, sun), mid_color.lerp(highlight, 0.57),
		dark.lerp(mid_color, sun), highlight, dark.lerp(mid_color, 0.42)]
	for index in [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4, 0, 1, 5, 0, 5, 3, 1, 4, 5, 5, 4, 3]:
		foliage.set_uv(uvs[index])
		foliage.set_color(colors[index].srgb_to_linear())
		foliage.add_vertex(points[index])


func wood(start: Vector3, end: Vector3, base_radius: float, tip_radius: float, sides: int,
		v_start: float, v_end: float) -> void:
	var axis := (end - start).normalized()
	var radial := axis.cross(Vector3.FORWARD).normalized() if absf(axis.z) < 0.9 else axis.cross(Vector3.RIGHT).normalized()
	for i in sides:
		var a := radial.rotated(axis, TAU * i / sides)
		var b := radial.rotated(axis, TAU * (i + 1) / sides)
		var p := [start + a * base_radius, start + b * base_radius, end + a * tip_radius, end + b * tip_radius]
		var u0 := float(i) / sides
		var u1 := float(i + 1) / sides
		var uv := [Vector2(u0, v_start), Vector2(u1, v_start), Vector2(u0, v_end), Vector2(u1, v_end)]
		for index in [0, 1, 2, 1, 3, 2]:
			bark.set_color((Color("#895831") if index < 2 else Color("#a97949")).srgb_to_linear())
			bark.set_uv(uv[index])
			bark.add_vertex(p[index])
