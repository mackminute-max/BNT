extends RefCounted

const SOURCE := "res://assets/gate_textured_mesh.glb"
const POST_SETBACK := 4.55


static func build(mount: Node3D, half_width: float, clearance: float, feet: Vector2, repaint: bool) -> MeshInstance3D:
	var document := GLTFDocument.new()
	var state := GLTFState.new()
	var error := document.append_from_file(SOURCE, state)
	if error != OK:
		push_error("Unable to import the Frostgate preview GLB: " + error_string(error))
		return null
	var preview := document.generate_scene(state)
	var source_meshes := preview.find_children("*", "MeshInstance3D", true, false)
	if source_meshes.size() != 1:
		push_error("The Frostgate preview expects a single gate mesh.")
		preview.free()
		return null
	var source := (source_meshes[0] as MeshInstance3D).mesh
	preview.free()
	var arrays := source.surface_get_arrays(0)
	var points: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var positions: PackedVector3Array = points.duplicate()
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	var bounds := source.get_aabb()
	var post_source_x := 0.82
	var post_target_x := half_width + POST_SETBACK
	var deck := maxf(feet.x, feet.y)
	var scale := maxf((half_width + 2.85) / post_source_x * 0.74,
		(clearance - deck + 0.36) / (0.14 - bounds.position.y))
	var span_extension := post_target_x - post_source_x * scale
	var left_low := INF
	var right_low := INF
	for point in points:
		if point.x < 0.0:
			left_low = minf(left_low, point.y)
		else:
			right_low = minf(right_low, point.y)
	var base_delta := Vector2(feet.x - deck - 0.38 - (left_low - bounds.position.y) * scale,
		feet.y - deck - 0.38 - (right_low - bounds.position.y) * scale)
	var fit := func(position: Vector3) -> Vector3:
		var height := position.y - bounds.position.y
		var beam_adjust := smoothstep(0.29, 0.58, absf(position.x))
		var shaft_adjust := 1.0 - smoothstep(0.195, 0.400, height)
		var foot_delta := base_delta.x if position.x < 0.0 else base_delta.y
		return Vector3(position.x * scale + signf(position.x) * span_extension * beam_adjust,
			deck + height * scale + foot_delta * shaft_adjust, position.z * scale)
	for i in points.size():
		var position := points[i]
		var height := position.y - bounds.position.y
		# Translate each end as a unit. Spread the extra width through the
		# crossbeam between the center plaque and the ends of the braces.
		var beam_t := clampf((absf(position.x) - 0.29) / 0.29, 0.0, 1.0)
		# The rocks and lower wraps move together. The straight shaft absorbs
		# the height difference while the braces and crossbeam stay level.
		var shaft_t := clampf((height - 0.195) / 0.205, 0.0, 1.0)
		var foot_delta := base_delta.x if position.x < 0.0 else base_delta.y
		positions[i] = fit.call(position)
		var dx := scale + span_extension * 6.0 * beam_t * (1.0 - beam_t) / 0.29
		var dy := scale - foot_delta * 6.0 * shaft_t * (1.0 - shaft_t) / 0.205
		var normal := normals[i]
		normals[i] = Vector3(normal.x / dx, normal.y / dy, normal.z / scale).normalized()
	arrays[Mesh.ARRAY_VERTEX] = positions
	arrays[Mesh.ARRAY_NORMAL] = normals
	# The supplied asset has no normal map. Tangents would need regeneration after deformation.
	arrays[Mesh.ARRAY_TANGENT] = null
	var fitted := ArrayMesh.new()
	fitted.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var material := (source.surface_get_material(0) as StandardMaterial3D).duplicate() as StandardMaterial3D
	material.metallic = 0.0
	material.roughness = 0.94
	if repaint:
		var albedo := Image.load_from_file("res://assets/gate-repaint-albedo.png")
		var roughness := Image.load_from_file("res://assets/gate-repaint-roughness.png")
		if albedo == null or roughness == null:
			push_error("Missing Frostgate repaint maps.")
			return null
		albedo.generate_mipmaps()
		roughness.generate_mipmaps()
		material.albedo_texture = ImageTexture.create_from_image(albedo)
		material.roughness_texture = ImageTexture.create_from_image(roughness)
		material.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
		material.roughness = 1.0
	fitted.surface_set_material(0, material)
	var result := MeshInstance3D.new()
	result.name = "ImportedFrostgate"
	result.mesh = fitted
	mount.add_child(result)
	if repaint:
		add_wraps(result, fit, scale)
	print("Imported Frostgate fit: ", points.size(), " vertices, matte material, preserved footing proportions")
	return result


static func add_wraps(gate: MeshInstance3D, fit: Callable, scale: float) -> void:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for side: float in [-1.0, 1.0]:
		var beam_x := 0.477 if side < 0.0 else 0.468
		for offset: float in [-0.014, 0.0, 0.014]:
			rope_ring(surface, fit, Vector3(side * (beam_x + offset), 0.276, -0.005),
				Vector3.RIGHT, Vector2(0.065, 0.068), 0.0, scale * 0.0083, 42.0)
		var post_x := -0.803 if side < 0.0 else 0.790
		for y: float in [-0.277, -0.261, -0.245]:
			rope_ring(surface, fit, Vector3(post_x, y, -0.006), Vector3.UP,
				Vector2(0.068, 0.075), 0.0035, scale * 0.0077, 43.0)
		for y: float in [0.012, 0.035]:
			rope_ring(surface, fit, Vector3(post_x, y, -0.009), Vector3.UP,
				Vector2(0.075, 0.075), 0.015, scale * 0.0085, 45.0)
		var brace_axis := Vector3(-side * 0.73, 0.68, 0.0).normalized()
		for offset: float in [-0.009, 0.009]:
			rope_ring(surface, fit, Vector3(side * 0.742, 0.077, -0.008) + brace_axis * offset,
				brace_axis, Vector2(0.048, 0.060), 0.002, scale * 0.0080, 34.0)
	surface.index()
	var ropes := MeshInstance3D.new()
	ropes.name = "ContinuousRopeWraps"
	ropes.mesh = surface.commit()
	var rope_material := ShaderMaterial.new()
	rope_material.shader = preload("res://imported_rope.gdshader")
	ropes.material_override = rope_material
	gate.add_child(ropes)


static func rope_ring(surface: SurfaceTool, fit: Callable, center: Vector3, axis: Vector3,
		radii: Vector2, tilt: float, thickness: float, twists: float) -> void:
	var radial := axis.cross(Vector3.FORWARD).normalized()
	var across := radial.cross(axis)
	const STEPS := 52
	const SIDES := 10
	var centers: Array[Vector3] = []
	var directions: Array[Vector3] = []
	for step in STEPS:
		var angle := TAU * float(step) / STEPS
		var direction := radial * cos(angle) + across * sin(angle)
		directions.append(direction)
		var source := center + radial * cos(angle) * radii.x + across * sin(angle) * radii.y
		source += axis * sin(angle + 0.45) * tilt
		centers.append(fit.call(source))
	for step in STEPS:
		for side in SIDES:
			for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1),
					Vector2i(1, 0), Vector2i(1, 1), Vector2i(0, 1)]:
				var i := (step + corner.x) % STEPS
				var tangent := (centers[(i + 1) % STEPS] - centers[posmod(i - 1, STEPS)]).normalized()
				var outward := (directions[i] - tangent * directions[i].dot(tangent)).normalized()
				var binormal := tangent.cross(outward)
				var v := float(side + corner.y) / SIDES
				var normal := outward * cos(v * TAU) + binormal * sin(v * TAU)
				var u := float(step + corner.x) / STEPS * twists
				surface.set_normal(normal)
				surface.set_uv(Vector2(u, v))
				surface.add_vertex(centers[i] + normal * thickness)
