extends RefCounted

const Fit := preload("res://driver_fit.gd")
const Appearance := preload("res://generated_driver.gd")
static var meshes: Dictionary = {}


static func bake(fit: Fit, shape: Vector3, volumes: Array[Vector4]) -> ArrayMesh:
	var key := "%s:%s" % [fit.resource_path, shape]
	if meshes.has(key):
		return meshes[key]
	var scene := fit.scene.instantiate()
	var sources := scene.find_children("*", "MeshInstance3D", true, false)
	if scene is MeshInstance3D:
		sources.push_front(scene)
	if sources.is_empty():
		scene.free()
		return null
	var source := sources.front() as MeshInstance3D
	var bounds := source.mesh.get_aabb()
	var origin := Vector3(bounds.get_center().x, bounds.position.y, 0)
	var mesh := ArrayMesh.new()
	for surface in source.mesh.get_surface_count():
		var arrays := source.mesh.surface_get_arrays(surface)
		var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
		var tangents: PackedFloat32Array = arrays[Mesh.ARRAY_TANGENT] if arrays[Mesh.ARRAY_TANGENT] != null else PackedFloat32Array()
		var regions := PackedColorArray()
		var bones := PackedInt32Array()
		var weights := PackedFloat32Array()
		regions.resize(vertices.size())
		bones.resize(vertices.size() * 4)
		weights.resize(vertices.size() * 4)
		var starts := PackedVector3Array()
		var directions := PackedVector3Array()
		var radii := PackedFloat32Array()
		for pair in range(0, volumes.size(), 2):
			var a := volumes[pair]
			var b := volumes[pair + 1]
			var p := Vector3(a.x, a.y, a.z)
			var q := Vector3(b.x, b.y, b.z)
			starts.append(p.lerp(q, .12))
			directions.append((q - p) * .76)
			radii.append(b.w)
		for i in vertices.size():
			var original := (vertices[i] - origin) * (2.04 / bounds.size.y)
			var point := original * shape
			vertices[i] = point
			if fit.dye in [1, 2]:
				regions[i] = Appearance.dye_regions(original, fit.dye == 2)
			if not normals.is_empty():
				normals[i] = (normals[i] / shape).normalized()
			if not tangents.is_empty():
				var j := i * 4
				var tangent := (Vector3(tangents[j], tangents[j + 1], tangents[j + 2]) * shape).normalized()
				tangents[j] = tangent.x
				tangents[j + 1] = tangent.y
				tangents[j + 2] = tangent.z
			write_weights(point, i * 4, starts, directions, radii, volumes, bones, weights)
		arrays[Mesh.ARRAY_VERTEX] = vertices
		if not normals.is_empty():
			arrays[Mesh.ARRAY_NORMAL] = normals
		if not tangents.is_empty():
			arrays[Mesh.ARRAY_TANGENT] = tangents
		if fit.dye in [1, 2]:
			arrays[Mesh.ARRAY_COLOR] = regions
		arrays[Mesh.ARRAY_BONES] = bones
		arrays[Mesh.ARRAY_WEIGHTS] = weights
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		var original_material := source.mesh.surface_get_material(surface) as StandardMaterial3D
		var material := original_material.duplicate() as StandardMaterial3D if original_material else StandardMaterial3D.new()
		material.metallic = 0.0
		material.roughness = .9
		if fit.atlas:
			material.albedo_texture = fit.atlas
		mesh.surface_set_material(surface, material)
	scene.free()
	meshes[key] = mesh
	return mesh


static func write_weights(point: Vector3, offset: int, starts: PackedVector3Array,
		directions: PackedVector3Array, radii: PackedFloat32Array, volumes: Array[Vector4],
		bones: PackedInt32Array, weights: PackedFloat32Array) -> void:
	var best := Vector4(INF, INF, INF, INF)
	var ids := Vector4i.ZERO
	for j in starts.size():
		var line := directions[j]
		var relative := point - starts[j]
		var along := clampf(relative.dot(line) / line.length_squared(), 0.0, 1.0)
		var distance := (relative - line * along).length_squared()
		# A wider capsule reaches the coat and head without pulling limb vertices.
		var score := distance - radii[j] * radii[j] * .28
		if score >= best.w:
			continue
		var slot := 3
		while slot > 0 and score < best[slot - 1]:
			best[slot] = best[slot - 1]
			ids[slot] = ids[slot - 1]
			slot -= 1
		best[slot] = score
		ids[slot] = int(volumes[j * 2].w)
	var total := 0.0
	for k in 4:
		var weight := exp((best.x - best[k]) / .005)
		weights[offset + k] = weight
		bones[offset + k] = ids[k]
		total += weight
	for k in 4:
		weights[offset + k] /= total
