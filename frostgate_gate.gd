extends Node3D
## Render-only gate. Dimensions are supplied by the course presentation.

const PAINTED_OUTLINE_WIDTH := 0.088
const WOOD_RADIUS := 0.70
const BEAM_RADIUS := 0.62
const BANNER_HEIGHT := 3.75
const BANNER_WIDTH_SCALE := 1.28
const FOOTING_CLEARANCE := 1.55
const MIN_BANNER_POST_FRACTION := 0.50
var ink: Dictionary = {}
var sign_outlines: Array[MeshInstance3D] = []
var footing_outline: MeshInstance3D
var footing_shell: SurfaceTool
var rng := RandomNumberGenerator.new()
var bark := preload("res://gate_surface.gdshader")
var materials: Dictionary = {}
var batches: Dictionary = {}
var painted_sheet: Texture2D


func use_painted_materials() -> bool:
	painted_sheet = load("res://assets/gate-painted-materials.png") as Texture2D
	if painted_sheet == null:
		push_error("The painted Frostgate material sheet could not be loaded.")
		return false
	return true


func build(half_width: float, clearance: float, foot_heights: Vector2, foot_slopes: Vector2, title: String) -> void:
	rng.seed = 69723
	if painted_sheet:
		footing_shell = SurfaceTool.new()
		footing_shell.begin(Mesh.PRIMITIVE_TRIANGLES)
	var span := half_width + 2.20
	var beam := clearance + 0.45
	var banner_mount := beam - 1.29
	var reference_banner_space := banner_mount - minf(foot_heights.x, foot_heights.y) - FOOTING_CLEARANCE
	var end := span + 1.03
	log_piece(Vector3(-end, beam, 0), Vector3(end, beam, 0), BEAM_RADIUS, 0.37)
	snow_beam(end, beam)
	for side: float in [-1.0, 1.0]:
		var x := side * span
		var foot := foot_heights.x if side < 0 else foot_heights.y
		log_piece(Vector3(x, foot - 0.40, 0), Vector3(x, beam + 1.16, 0), WOOD_RADIUS, side + 1.8)
		var brace_a := Vector3(x - side * 0.18, beam - 2.78, 0)
		var brace_b := Vector3(x - side * 2.88, beam - 0.20, 0)
		log_piece(brace_a, brace_b, 0.36, side + 4.7)
		for band in range(2):
			var mount := Vector3(x - side * (1.22 + 0.24 * band), beam, 0)
			rope_loop(mount, Vector3.RIGHT, BEAM_RADIUS + 0.029, 0.086, 0.11, band * 2.1)
		rope_loop(Vector3(x, beam + 0.04, 0), Vector3.UP, WOOD_RADIUS + 0.09, 0.098, 0.78, PI * 0.5)
		rope_loop(Vector3(x, beam + 0.04, 0), Vector3.UP, WOOD_RADIUS + 0.19, 0.094, 0.78, -PI * 0.5)
		for band in range(2):
			rope_loop(Vector3(x, beam - 0.93 - band * 0.19, 0), Vector3.UP,
				WOOD_RADIUS + 0.040, 0.080, 0.055, band * 1.1)
			rope_loop(Vector3(x, foot + 1.83 + band * 0.18, 0), Vector3.UP,
				WOOD_RADIUS + 0.046, 0.086, 0.09, band * 2.2)
		rope_loop(brace_a.lerp(brace_b, 0.24), (brace_b - brace_a).normalized(), 0.385, 0.079, 0.09, 0.8)
		build_footing(x, foot, foot_slopes.x if side < 0 else foot_slopes.y, side)
		var banner_space := banner_mount - foot - FOOTING_CLEARANCE
		if banner_space >= reference_banner_space * MIN_BANNER_POST_FRACTION and banner_space >= BANNER_HEIGHT:
			for face: float in [-1.0, 1.0]:
				build_banner(Vector3(x, banner_mount, face * 0.84), face)
	var sign_half := maxf(4.0, minf(span - 2.9, title.length() * 0.25))
	for face: float in [-1.0, 1.0]:
		build_sign(beam, sign_half, face, title)
	if footing_shell:
		footing_shell.index()
		footing_outline = MeshInstance3D.new()
		footing_outline.mesh = footing_shell.commit()
		footing_outline.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		footing_outline.hide()
		add_child(footing_outline)
	finish_batches()


func finish_batches() -> void:
	for key in batches:
		var part := MeshInstance3D.new()
		part.mesh = batches[key].commit()
		part.material_override = material(key[0])
		add_child(part)
		if key[1] > 0.0:
			ink[part] = key[1]
	batches.clear()


func material(kind: int) -> ShaderMaterial:
	if not materials.has(kind):
		var result := ShaderMaterial.new()
		result.shader = bark
		result.set_shader_parameter("surface_kind", kind)
		if painted_sheet:
			result.set_shader_parameter("use_painted_sheet", true)
			result.set_shader_parameter("painted_sheet", painted_sheet)
		materials[kind] = result
	return materials[kind]


func draw(surface: SurfaceTool, kind: int, width: float = 0.0) -> void:
	var key := [kind, width]
	if not batches.has(key):
		var batch := SurfaceTool.new()
		batch.begin(Mesh.PRIMITIVE_TRIANGLES)
		batches[key] = batch
	surface.index()
	batches[key].append_from(surface.commit(), 0, Transform3D.IDENTITY)


func triangle(surface: SurfaceTool, points: Array, uvs: Array, normals: Array) -> void:
	for i in range(3):
		surface.set_uv(uvs[i])
		surface.set_normal(normals[i])
		surface.add_vertex(points[i])


func frame(axis: Vector3) -> Basis:
	var cross_axis := Vector3.FORWARD if absf(axis.z) < 0.9 else Vector3.UP
	var right := axis.cross(cross_axis).normalized()
	return Basis(right, axis, right.cross(axis))


func log_profile(angle: float, height: float, seed: float) -> float:
	return 1.0 + sin(angle * 5 + height * 0.48 + seed) * 0.036 \
		+ sin(angle * 11 - height * 0.31 + seed) * 0.026 \
		+ sin(angle * 19 + height * 0.65) * 0.014


func cut_rim(angle: float, seed: float) -> Vector2:
	var chip := pow(maxf(0.0, sin(angle * 7.0 + seed)), 5.0)
	var split := pow(maxf(0.0, sin(angle * 3.0 - seed)), 9.0)
	return Vector2(0.065 * sin(angle * 4.0 + seed) - 0.12 * chip - 0.09 * split,
		0.15 * sin(angle * 2.0 + seed) + 0.055 * cos(angle * 9.0) - 0.26 * chip)


func log_piece(start: Vector3, finish: Vector3, radius: float, seed: float) -> void:
	var axis := (finish - start).normalized()
	var axes := frame(axis)
	var span := start.distance_to(finish)
	var rings := maxi(5, ceili(span * 3.1))
	var sides := 34 if radius > 0.4 else 24
	var skin := SurfaceTool.new()
	skin.begin(Mesh.PRIMITIVE_TRIANGLES)
	for row in rings:
		for side in sides:
			var points: Array[Vector3] = []
			var coords: Array[Vector2] = []
			var normals: Array[Vector3] = []
			for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1)]:
				var u := float(side + corner.x) / sides
				var t := float(row + corner.y) / rings
				var angle := TAU * u
				var radial := axes.x * cos(angle) + axes.z * sin(angle)
				var axial := t * span
				var bevel := 0.09 * (1.0 - smoothstep(0.0, 0.15, minf(axial, span - axial)))
				var sag := sin(t * PI) * radius * 0.085
				var near_cut := 1.0 - smoothstep(0.0, 0.35, axial)
				var far_cut := 1.0 - smoothstep(0.0, 0.35, span - axial)
				var near_rim := cut_rim(angle, seed)
				var far_rim := cut_rim(angle, seed + 2.6)
				var edge_radius := near_rim.x * near_cut + far_rim.x * far_cut
				var edge_shift := -near_rim.y * near_cut + far_rim.y * far_cut
				points.append(start + axis * (axial + radius * edge_shift)
					+ radial * radius * (log_profile(angle, axial, seed) - bevel - 0.055 * t + edge_radius)
					- Vector3.UP * sag)
				normals.append(radial)
				coords.append(Vector2(u, axial + seed))
			for indexes: Array in [[0, 1, 2], [1, 3, 2]]:
				triangle(skin, [points[indexes[0]], points[indexes[1]], points[indexes[2]]],
					[coords[indexes[0]], coords[indexes[1]], coords[indexes[2]]],
					[normals[indexes[0]], normals[indexes[1]], normals[indexes[2]]])
	draw(skin, 0, 3.3 if radius > 0.4 else 2.25)
	for end: int in [0, 1]:
		var slices := SurfaceTool.new()
		slices.begin(Mesh.PRIMITIVE_TRIANGLES)
		var center := start if end == 0 else finish
		var normal := axis * (1.0 if end == 1 else -1.0)
		var bands := [0.0, 0.42, 0.76, 1.0]
		for ring in range(bands.size() - 1):
			for side in sides:
				var points: Array[Vector3] = []
				var coords: Array[Vector2] = []
				for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1)]:
					var angle := TAU * (side + corner.x) / sides
					var distance: float = bands[ring + corner.y]
					var uv := Vector2(cos(angle), sin(angle))
					var rim := cut_rim(angle, seed + end * 2.6)
					var reach := log_profile(angle, end * span, seed) - 0.09 - 0.055 * end + rim.x
					var depth := rim.y * distance - 0.13 * (1.0 - distance * distance)
					points.append(center + (axes.x * uv.x + axes.z * uv.y) * radius * reach * distance
						+ normal * radius * depth)
					coords.append(uv * reach * distance)
				var faces := [[0, 2, 3]] if ring == 0 else [[0, 2, 3], [0, 3, 1]]
				for indexes: Array in faces:
					var a: int = indexes[0]
					var b: int = indexes[1 if end == 1 else 2]
					var c: int = indexes[2 if end == 1 else 1]
					var facet := (points[c] - points[a]).cross(points[b] - points[a]).normalized()
					var cut_normal := normal.lerp(facet, 0.65).normalized()
					triangle(slices, [points[a], points[b], points[c]], [coords[a], coords[b], coords[c]],
						[cut_normal, cut_normal, cut_normal])
		draw(slices, 1)


func rope_loop(center: Vector3, axis: Vector3, radius: float, thickness: float, lift: float, twist: float) -> void:
	var axes := frame(axis)
	var rope := SurfaceTool.new()
	rope.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segments := 60
	var sides := 10
	for row in segments:
		for side in sides:
			var points: Array[Vector3] = []
			var coords: Array[Vector2] = []
			var normals: Array[Vector3] = []
			for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1)]:
				var u := float(row + corner.x) / segments
				var v := float(side + corner.y) / sides
				var travel := TAU * u
				var radial := axes.x * cos(travel) + axes.z * sin(travel)
				var normal := radial * cos(TAU * v) + axis * sin(TAU * v)
				var strand := 1.0 + 0.057 * cos(TAU * (u * 34.0 - v * 3.0))
				points.append(center + radial * radius + axis * sin(travel + twist) * lift + normal * thickness * strand)
				coords.append(Vector2(u, v))
				normals.append(normal)
			for indexes: Array in [[0, 1, 2], [1, 3, 2]]:
				triangle(rope, [points[indexes[0]], points[indexes[1]], points[indexes[2]]],
					[coords[indexes[0]], coords[indexes[1]], coords[indexes[2]]],
					[normals[indexes[0]], normals[indexes[1]], normals[indexes[2]]])
	draw(rope, 2, 1.7)


func snow_beam(half_length: float, height: float) -> void:
	var snow := SurfaceTool.new()
	snow.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rows := ceili(half_length * 7.0)
	for row in rows:
		for side in range(8):
			var p: Array[Vector3] = []
			var uv: Array[Vector2] = []
			var normals: Array[Vector3] = []
			for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1)]:
				var t := float(row + corner.x) / rows
				var across := float(side + corner.y) / 8.0 * 2.0 - 1.0
				var x := lerpf(-half_length + 0.22, half_length - 0.26, t)
				var lip := 0.43 + sin(x * 2.87) * 0.086 + sin(x * 5.1) * 0.058
				var z := across * lip
				var timber_top := sqrt(maxf(BEAM_RADIUS * BEAM_RADIUS - z * z, 0.0))
				var melt := smoothstep(0.0, 0.065, minf(t, 1.0 - t))
				var blanket := (0.026 + 0.107 * (1.0 - absf(across)) + sin(x * 4.3 + z * 6.0) * 0.021) * melt
				p.append(Vector3(x, height + timber_top + blanket, z))
				uv.append(Vector2(x, z))
				normals.append(Vector3(0, 1, z * 1.45).normalized())
			for indexes: Array in [[0, 1, 2], [1, 3, 2]]:
				triangle(snow, [p[indexes[0]], p[indexes[1]], p[indexes[2]]],
					[uv[indexes[0]], uv[indexes[1]], uv[indexes[2]]], [normals[indexes[0]], normals[indexes[1]], normals[indexes[2]]])
	draw(snow, 4, 1.15)


func build_footing(x: float, ground: float, slope: float, side: float) -> void:
	for tier in range(2):
		var count := 8 - tier * 2
		for index in count:
			var a := TAU * index / count + tier * 0.41 + side * 0.19
			var spread := 1.23 - tier * 0.46
			var offset := cos(a) * spread
			var at := Vector3(x + offset, ground + slope * offset - 0.32 + tier * 0.69, sin(a) * spread * 0.93)
			stone(at, rng.randf_range(0.52, 0.72) - tier * 0.09, rng.randf_range(0.73, 1.04), tier > 0 or index % 3 != 1)


func stone(at: Vector3, radius: float, height: float, snow: bool) -> void:
	var stone_skin := SurfaceTool.new()
	stone_skin.begin(Mesh.PRIMITIVE_TRIANGLES)
	var peak := SurfaceTool.new()
	peak.begin(Mesh.PRIMITIVE_TRIANGLES)
	var faces := 7
	var layers := []
	var seed := rng.randf_range(0.0, 18.0)
	for row in range(3):
		var ring: Array[Vector3] = []
		for side in faces:
			var angle := TAU * side / faces + seed
			var scale := [0.86, 1.0, 0.68][row] as float
			var reach := radius * scale * rng.randf_range(0.77, 1.18)
			ring.append(Vector3(cos(angle) * reach, height * [0.0, 0.42, 0.94][row] + rng.randf_range(-0.11, 0.09),
				sin(angle) * reach))
		layers.append(ring)
	var lift := Vector3.UP * (0.041 if snow else 0.0)
	for row in range(2):
		for side in faces:
			var next := (side + 1) % faces
			var edge: Array = [layers[row][side], layers[row][next], layers[row + 1][side], layers[row + 1][next]]
			for order: Array in [[0, 1, 2], [1, 3, 2]]:
				var a: Vector3 = edge[order[0]]
				var b: Vector3 = edge[order[1]]
				var c: Vector3 = edge[order[2]]
				var face := (c - a).cross(b - a).normalized()
				triangle(stone_skin, [at + a, at + b, at + c],
					[Vector2(a.x + a.z, a.y + seed), Vector2(b.x + b.z, b.y + seed), Vector2(c.x + c.z, c.y + seed)],
					[face, face, face])
				if footing_shell:
					var top := lift if row == 1 else Vector3.ZERO
					footing_ink_triangle(at, height, [a, b + top * float(order[1] >= 2),
						c + top * float(order[2] >= 2)])
	for side in faces:
		var a: Vector3 = layers[2][side]
		var b: Vector3 = layers[2][(side + 1) % faces]
		var center := Vector3(0.0, height * 1.06, 0.0)
		triangle(peak, [at + a + lift, at + b + lift, at + center + lift],
			[Vector2(a.x, a.z), Vector2(b.x, b.z), Vector2.ZERO], [Vector3.UP, Vector3.UP, Vector3.UP])
		if footing_shell:
			footing_ink_triangle(at, height, [a + lift, b + lift, center + lift])
			footing_ink_triangle(at, height, [layers[0][side], Vector3.ZERO, layers[0][(side + 1) % faces]])
	draw(stone_skin, 3, 0.0 if footing_shell else 1.45)
	draw(peak, 4 if snow else 3)


func footing_ink_triangle(at: Vector3, height: float, points: Array) -> void:
	var center := Vector3.UP * height * 0.46
	for point: Vector3 in points:
		footing_shell.set_normal((point - center).normalized())
		footing_shell.add_vertex(at + point)


func build_banner(at: Vector3, face: float) -> void:
	var rod_end := Vector3.RIGHT * (0.91 * BANNER_WIDTH_SCALE)
	log_piece(at - rod_end, at + rod_end, 0.103, 1.3)
	for x: float in [-0.77, -0.59, 0.59, 0.77]:
		rope_loop(at + Vector3.RIGHT * x * BANNER_WIDTH_SCALE, Vector3.RIGHT, 0.108, 0.026, 0.0, 0.0)
	var cloth := SurfaceTool.new()
	cloth.begin(Mesh.PRIMITIVE_TRIANGLES)
	for row in range(12):
		for column in range(16):
			var points: Array[Vector3] = []
			var coords: Array[Vector2] = []
			for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1)]:
				var u := float(column + corner.x) / 16.0
				var v := float(row + corner.y) / 12.0
				var x := u * 2.0 - 1.0
				var length := BANNER_HEIGHT - 0.54 * (1.0 - absf(x))
				var fold := (cos(x * 9.4 + v * 2.1) * 0.067 + sin(x * 16.0 - v * 6.0) * 0.028) * sin(v * 1.6)
				points.append(at + Vector3(x * (0.68 - 0.075 * v) * BANNER_WIDTH_SCALE,
					-v * length, face * (0.10 + fold)))
				coords.append(Vector2(u, v))
			for order: Array in [[0, 1, 2], [1, 3, 2]]:
				var front := Vector3(0, 0, face)
				triangle(cloth, [points[order[0]], points[order[1]], points[order[2]]],
					[coords[order[0]], coords[order[1]], coords[order[2]]], [front, front, front])
	draw(cloth, 5)


func build_sign(beam: float, half: float, face: float, title: String) -> void:
	var outer := PackedVector2Array([Vector2(-half, -0.46), Vector2(-half * 0.85, -0.64),
		Vector2(-half * 0.56, -0.71), Vector2(half * 0.56, -0.71), Vector2(half * 0.85, -0.64),
		Vector2(half, -0.46), Vector2(half, 0.34), Vector2(half * 0.83, 0.55),
		Vector2(half * 0.57, 0.92), Vector2(half * 0.27, 1.03), Vector2(0, 1.09),
		Vector2(-half * 0.27, 1.03), Vector2(-half * 0.57, 0.92), Vector2(-half * 0.83, 0.55),
		Vector2(-half, 0.34)])
	var center := Vector3(0.0, beam + 0.05, face * 0.72)
	if painted_sheet:
		var stroke_material := StandardMaterial3D.new()
		stroke_material.albedo_color = Color("#110e13")
		stroke_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		stroke_material.cull_mode = BaseMaterial3D.CULL_DISABLED
		for contour in Geometry2D.offset_polygon(outer, PAINTED_OUTLINE_WIDTH, Geometry2D.JOIN_MITER):
			var stroke := SurfaceTool.new()
			stroke.begin(Mesh.PRIMITIVE_TRIANGLES)
			for index in Geometry2D.triangulate_polygon(contour):
				var p: Vector2 = contour[index]
				stroke.add_vertex(center + Vector3(p.x, p.y, face * 0.005))
			var outline := MeshInstance3D.new()
			outline.mesh = stroke.commit()
			outline.material_override = stroke_material
			outline.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			outline.hide()
			add_child(outline)
			sign_outlines.append(outline)
	var escutcheon := SurfaceTool.new()
	escutcheon.begin(Mesh.PRIMITIVE_TRIANGLES)
	var bevel := SurfaceTool.new()
	bevel.begin(Mesh.PRIMITIVE_TRIANGLES)
	var inner := PackedVector2Array()
	for point in outer:
		inner.append(point * Vector2(0.949, 0.805))
	var normal := Vector3(0, 0, face)
	for index in Geometry2D.triangulate_polygon(inner):
		var p := inner[index]
		escutcheon.set_uv(p)
		escutcheon.set_normal(normal)
		escutcheon.add_vertex(center + Vector3(p.x, p.y, face * 0.20))
	for i in outer.size():
		var next := (i + 1) % outer.size()
		var coords := [outer[i], outer[next], inner[i], inner[next]]
		var points: Array[Vector3] = []
		for j in range(4):
			var p: Vector2 = coords[j]
			points.append(center + Vector3(p.x, p.y, face * (0.20 if j >= 2 else 0.02)))
		for order: Array in [[0, 1, 2], [1, 3, 2]]:
			triangle(bevel, [points[order[0]], points[order[1]], points[order[2]]],
				[coords[order[0]], coords[order[1]], coords[order[2]]], [normal, normal, normal])
	draw(escutcheon, 6)
	draw(bevel, 7)
	for x: float in [-half * 0.88, half * 0.88]:
		var plate := BoxMesh.new()
		plate.size = Vector3(0.36, 1.23, 0.16)
		var bracket := MeshInstance3D.new()
		bracket.mesh = plate
		bracket.position = center + Vector3(x, 0.04, face * 0.21)
		bracket.material_override = material(8)
		add_child(bracket)
		ink[bracket] = 1.5
		for y: float in [-0.36, 0.40]:
			var iron := SphereMesh.new()
			iron.radius = 0.096
			iron.height = 0.192
			iron.radial_segments = 10
			iron.rings = 5
			var rivet := MeshInstance3D.new()
			rivet.mesh = iron
			rivet.position = center + Vector3(x, y, face * 0.30)
			rivet.scale.z = 0.62
			rivet.material_override = material(8)
			add_child(rivet)
	if not title.is_empty():
		var label := Label3D.new()
		label.text = title.to_upper()
		label.font_size = 80
		label.pixel_size = minf(0.010, half * 1.4 / maxf(title.length() * 52.0, 1.0))
		label.modulate = Color("#eed2a1")
		label.outline_size = 5
		label.position = center + Vector3(0, 0.055, face * 0.225)
		label.rotation.y = PI if face < 0 else 0.0
		add_child(label)
