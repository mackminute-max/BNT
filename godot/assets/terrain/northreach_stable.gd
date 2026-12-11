@tool
extends Node3D

const FINISH := preload("res://assets/terrain/northreach_stable_finish.gdshader")
const PALETTE := [
	Color("#8b6b51"), Color("#a28261"), Color("#b39472"), Color("#755b49"),
	Color("#655c60"), Color("#716769"), Color("#7d7170"), Color("#5a5155"),
	Color("#81766c"), Color("#9a8b7c"), Color("#6b6059"), Color("#a99b8e"),
	Color("#423b36")
]
static var stable_mesh: ArrayMesh
var batches: Dictionary
var board := BoxMesh.new()
var round_piece := CylinderMesh.new()
var beveled_block: ArrayMesh


func _ready() -> void:
	if stable_mesh == null:
		stable_mesh = build_stable()
	var model := MeshInstance3D.new()
	model.name = "StableMesh"
	model.mesh = stable_mesh
	add_child(model, false, Node.INTERNAL_MODE_BACK)


func build_stable() -> ArrayMesh:
	beveled_block = make_beveled_block()
	round_piece.radial_segments = 12
	round_piece.rings = 0
	build_walls()
	build_gables()
	build_roof()
	build_lean_to()
	var mesh := ArrayMesh.new()
	for index: int in batches:
		var batch: SurfaceTool = batches[index]
		batch.index()
		batch.commit(mesh)
		var material := ShaderMaterial.new()
		material.shader = FINISH
		material.set_shader_parameter("color", PALETTE[index])
		material.set_shader_parameter("finish", 0 if index < 4 else (1 if index < 8 else (2 if index < 11 else 3)))
		mesh.surface_set_material(mesh.get_surface_count() - 1, material)
	batches.clear()
	return mesh


func build_walls() -> void:
	block(Vector3(0, 0.44, 0), Vector3(8.12, 0.84, 10.95), 7)
	for side: float in [-1, 1]:
		for row in 2:
			for i in 12:
				var depth := -5.34 + i * 0.96 + (0.13 if row == 1 and i not in [0, 11] else 0.0)
				block(Vector3(side * 4.0, 0.245 + row * 0.46, depth),
					Vector3(0.60, 0.43, 0.93), 8 + (row + i * 2) % 3)
		for i in 30:
			var depth := -5.35 + i * 0.368
			block(Vector3(side * 3.96, 2.37, depth),
				Vector3(0.21, 3.12, 0.351), [0, 0, 1, 3, 1][i % 5])
		for depth: float in [-5.46, 0.0, 5.46]:
			block(Vector3(side * 4.08, 2.36, depth), Vector3(0.42, 3.25, 0.39), 2)
		beam(Vector3(side * 4.10, 3.83, -5.52), Vector3(side * 4.10, 3.83, 5.52), 0.32, 1)
		for depth: float in [-2.56, 2.56]:
			block(Vector3(side * 4.08, 3.02, depth), Vector3(0.18, 0.75, 1.13), 12)
			for slat in 3:
				block(Vector3(side * 4.19, 2.83 + slat * 0.18, depth),
					Vector3(0.16, 0.085, 0.90), 2, Basis(Vector3.BACK, side * 0.24))
			for border: float in [-1, 1]:
				block(Vector3(side * 4.17, 3.02, depth + border * 0.54), Vector3(0.20, 0.78, 0.12), 1)
				block(Vector3(side * 4.17, 3.02 + border * 0.35, depth), Vector3(0.20, 0.12, 1.19), 2)
		for depth: float in [-5.25, -0.17, 0.17, 5.25]:
			var top := depth + signf(depth) * (-1.45 if absf(depth) > 1.0 else 1.70)
			beam(Vector3(side * 4.11, 3.69, top), Vector3(side * 4.11, 2.02, depth), 0.23, 1)


func build_gables() -> void:
	for end: float in [-1, 1]:
		var z := end * 5.48
		for i in 22:
			var x := (i - 10.5) * 0.365
			var upper := 7.22 - absf(x) * 0.82
			var lower := 0.89 if end < 0 or absf(x) > 2.41 else 3.64
			block(Vector3(x, (upper + lower) * 0.5, z), Vector3(0.351, upper - lower, 0.23),
				[0, 3, 1, 0, 1][i % 5])
		for row in 2:
			for i in 10:
				var x := (i - 4.5) * 0.81
				if end < 0 or absf(x) > 2.39:
					block(Vector3(x, 0.245 + row * 0.46, z), Vector3(0.78, 0.43, 0.58), 8 + (i + row) % 3)
		for side: float in [-1, 1]:
			block(Vector3(side * 3.89, 2.25, z + end * 0.13), Vector3(0.43, 3.15, 0.42), 2)
			beam(Vector3(side * 4.35, 3.66, z + end * 0.36), Vector3(0, 7.35, z + end * 0.36), 0.33, 2)
			beam(Vector3(side * 0.19, 3.98, z + end * 0.18), Vector3(side * 1.52, 5.75, z + end * 0.18), 0.32, 1)
			beam(Vector3(side * 3.77, 2.09, z + end * 0.18), Vector3(side * 2.09, 3.70, z + end * 0.18), 0.26, 1)
		beam(Vector3(-3.91, 3.89, z + end * 0.21), Vector3(3.91, 3.89, z + end * 0.21), 0.36, 2)
		block(Vector3(0, 5.53, z + end * 0.19), Vector3(0.36, 3.02, 0.27), 2)
		for x: float in [-2.26, 0, 2.26]:
			bolt(Vector3(x, 3.90, z + end * 0.43), Vector3.BACK * end, 0.115)
	build_doors()


func build_doors() -> void:
	for side: float in [-1, 1]:
		var center := side * 1.18
		block(Vector3(side * 2.48, 1.83, 5.70), Vector3(0.27, 3.64, 0.42), 2)
		for i in 8:
			block(Vector3(center + (i - 3.5) * 0.282, 1.84, 5.53),
				Vector3(0.271, 3.54, 0.18), [0, 1, 0, 3][i % 4])
		for rail: float in [0.22, 3.47]:
			beam(Vector3(center - 1.12, rail, 5.69), Vector3(center + 1.12, rail, 5.69), 0.20, 2)
			for x: float in [-0.91, 0.91]:
				bolt(Vector3(center + x, rail, 5.81), Vector3.BACK, 0.084)
		for diagonal: float in [-1, 1]:
			beam(Vector3(center - 1.02, 0.31 if diagonal < 0 else 3.39, 5.66),
				Vector3(center + 1.02, 3.39 if diagonal < 0 else 0.31, 5.66), 0.19, 2)
		bolt(Vector3(center, 1.84, 5.82), Vector3.BACK, 0.079)


func build_roof() -> void:
	for side: float in [-1, 1]:
		shingles(Vector3(0, 7.37, 0), Vector3(side * 4.47, 3.73, 0), 11.9, 7, 19)
		for i in 10:
			block(Vector3(side * 4.04, 3.57, (i - 4.5) * 1.15), Vector3(0.68, 0.31, 0.26), 2)
	axial(Vector3(0, 7.42, -6.02), Vector3(0, 7.42, 6.02), 0.24, 2)
	for i in 7:
		var z := (i - 3) * 1.72
		axial(Vector3(0, 7.42, z - 0.105), Vector3(0, 7.42, z + 0.105), 0.274, 10)
	for end: float in [-1, 1]:
		for ring in 3:
			axial(Vector3(0, 7.42, end * (6.024 + ring * 0.006)),
				Vector3(0, 7.42, end * (6.034 + ring * 0.006)), 0.193 - ring * 0.050, 1 + ring % 2)


func build_lean_to() -> void:
	shingles(Vector3(-3.98, 3.13, 0), Vector3(-6.02, 2.34, 0), 10.95, 3, 17)
	beam(Vector3(-6.00, 2.28, -5.4), Vector3(-6.00, 2.28, 5.4), 0.24, 2)
	for z: float in [-5.14, 0, 5.14]:
		block(Vector3(-5.83, 0.23, z), Vector3(0.79, 0.46, 0.77), 9)
		block(Vector3(-5.83, 1.34, z), Vector3(0.32, 1.95, 0.33), 2)
		beam(Vector3(-5.80, 1.51, z), Vector3(-4.30, 2.86, z), 0.19, 1)
		for direction: float in [-1, 1]:
			if absf(z + direction) < 5.4:
				beam(Vector3(-5.83, 1.52, z), Vector3(-5.83, 2.22, z + direction * 0.92), 0.19, 1)
		bolt(Vector3(-6.015, 2.09, z), Vector3.LEFT, 0.088)
	for end: float in [-1, 1]:
		beam(Vector3(-3.98, 3.14, end * 5.52), Vector3(-6.13, 2.30, end * 5.52), 0.20, 2)


func shingles(ridge: Vector3, eave: Vector3, length: float, rows: int, columns: int) -> void:
	var slope := eave - ridge
	var down := slope.normalized()
	var along := Vector3.FORWARD if down.x > 0.0 else Vector3.BACK
	var basis := Basis(along, down.cross(along), down)
	var step := length / columns
	var pitch := slope.length() / rows
	block(ridge.lerp(eave, 0.51), Vector3(length, 0.18, slope.length()), 7, basis)
	for row in rows:
		for column in range(columns + 1):
			var left := (column - (0.5 if row % 2 else 0.0)) * step - length * 0.5
			var right := minf(left + step, length * 0.5)
			left = maxf(left, -length * 0.5)
			if right - left < 0.06:
				continue
			var at := ridge + down * ((row + 0.51) * pitch) + Vector3.BACK * ((left + right) * 0.5)
			at.y += 0.17 + ((row * 7 + column * 13) % 5) * 0.007
			block(at, Vector3(right - left - 0.031, 0.12, pitch * 0.965),
				4 + (column * 7 + row * 3 + column * row) % 4, basis)


func block(at: Vector3, size: Vector3, material: int, basis := Basis.IDENTITY) -> void:
	var source: Mesh = beveled_block if material >= 4 and material <= 10 else board
	append(source, Transform3D(basis.scaled_local(size), at), material)


func beam(from: Vector3, to: Vector3, width: float, material: int) -> void:
	var axis := (to - from).normalized()
	var across := axis.cross(Vector3.BACK).normalized() if absf(axis.z) < 0.9 else Vector3.RIGHT
	block(from.lerp(to, 0.5), Vector3(width, from.distance_to(to), width),
		material, Basis(across, axis, across.cross(axis)))


func axial(from: Vector3, to: Vector3, radius: float, material: int) -> void:
	var axis := (to - from).normalized()
	var across := axis.cross(Vector3.UP).normalized()
	var dimensions := Vector3(radius * 2.0, from.distance_to(to) / 2.0, radius * 2.0)
	var basis := Basis(across, axis, across.cross(axis)).scaled_local(dimensions)
	append(round_piece, Transform3D(basis, from.lerp(to, 0.5)), material)


func bolt(at: Vector3, normal: Vector3, radius: float) -> void:
	axial(at - normal * 0.018, at + normal * 0.038, radius, 12)
	axial(at + normal * 0.039, at + normal * 0.060, radius * 0.77, 11)


func make_beveled_block() -> ArrayMesh:
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	tool.set_smooth_group(-1)
	var outline := [
		Vector2(-0.43, -0.5), Vector2(-0.5, -0.43), Vector2(-0.5, 0.43), Vector2(-0.43, 0.5),
		Vector2(0.43, 0.5), Vector2(0.5, 0.43), Vector2(0.5, -0.43), Vector2(0.43, -0.5)
	]
	var rings: Array[PackedVector3Array] = []
	for height: float in [-0.5, -0.36, 0.30, 0.5]:
		var ring := PackedVector3Array()
		var inset := 0.89 if absf(height) > 0.49 else 1.0
		for p: Vector2 in outline:
			ring.append(Vector3(p.x * inset, height, p.y * inset))
		rings.append(ring)
	for r in 3:
		for i in 8:
			var j := (i + 1) % 8
			var a := rings[r][i]
			var b := rings[r][j]
			var c := rings[r + 1][i]
			var d := rings[r + 1][j]
			face(tool, a, c, b, false)
			face(tool, b, c, d, false)
	for i in 8:
		var j := (i + 1) % 8
		face(tool, Vector3.UP * 0.5, rings[3][j], rings[3][i], true)
		face(tool, Vector3.DOWN * 0.5, rings[0][i], rings[0][j], true)
	tool.generate_normals()
	return tool.commit()


func face(tool: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, cap: bool) -> void:
	var across_x := absf((b - a).x) + absf((c - a).x) > absf((b - a).z) + absf((c - a).z)
	for p: Vector3 in [a, b, c]:
		tool.set_uv(Vector2(p.x if cap or across_x else p.z, p.z if cap else p.y) + Vector2(0.5, 0.5))
		tool.add_vertex(p)


func append(source: Mesh, transform: Transform3D, material: int) -> void:
	if not batches.has(material):
		var surface := SurfaceTool.new()
		surface.begin(Mesh.PRIMITIVE_TRIANGLES)
		batches[material] = surface
	batches[material].append_from(source, 0, transform)
