extends RefCounted

const Meshes := preload("res://venue/venue_meshes.gd")
static var inventory := VenueKit.read_json("res://venue/inventory.json")
static var registry := VenueKit.read_json("res://venue/assets.json")
static var exports := VenueKit.read_json("res://venue/exported-models.json")
static var cached_prototypes: Dictionary
static var cached_models: Dictionary
static var distant_meshes: Dictionary[Mesh, Mesh]

const DISTANT_AREA_KEPT := 0.88
const AUTHORED_FIRST :=["nr_gate", "nr_stilt", "ts_vergepost"]

var kit: VenueKit
var host: Node3D


func _init(in_tree: Node3D, venue: VenueKit) -> void:
	host = in_tree
	kit = venue


func prototype(id: String, variant: int) -> Dictionary:
	if not inventory.has(id):
		return {}
	var spec: Dictionary = registry.get(id, {})
	var regional_scenes: Dictionary = spec.get("nation_scenes", {})
	var scenes: Array = regional_scenes.get(kit.data.nation, spec.get("scenes", []))
	var scene_path := ""
	var model: String = spec.get("model", "")
	var export_spec: Dictionary
	# The Northreach banner is national.
	if not scenes.is_empty() and (id != "ts_banner_pole" or kit.data.nation == "N1"):
		scene_path = scenes[variant % scenes.size()]
	elif id not in AUTHORED_FIRST:
		export_spec = _export_for(id, variant)
		scene_path = export_spec.get("scene", "")
	var key := [kit.data.key, id, variant if scene_path.is_empty() else scene_path]
	if cached_prototypes.has(key):
		return cached_prototypes[key]
	if not export_spec.is_empty() and cached_models.has(scene_path):
		return cached_models[scene_path]
	var source: Node3D
	if not scene_path.is_empty():
		var scene := load(scene_path) as PackedScene
		if scene:
			source = scene.instantiate() as Node3D
		else:
			push_error("Cannot load venue asset %s: %s" % [id, scene_path])
	var imported := source != null
	if source == null:
		var generated := Meshes.new()
		generated.build(id, inventory[id], model, kit.data, variant)
		source = generated
	host.add_child(source)
	var boxes: Array[Dictionary] = []
	if imported and spec.get("placement_collision", false):
		for node in source.find_children("*", "CollisionShape3D", true, false):
			var collider := node as CollisionShape3D
			if not collider.disabled and collider.shape is BoxShape3D:
				boxes.append({"size": collider.shape.size,
					"transform": _host_transform(collider)})
	var parts: Array = []
	var bounds := AABB()
	var procedural_batches: Dictionary
	var meshes := source.find_children("*", "MeshInstance3D", true, false)
	if source is MeshInstance3D:
		meshes.push_front(source)
	for node in meshes:
		var instance := node as MeshInstance3D
		if instance.mesh == null or not instance.visible:
			continue
		var transform := _host_transform(instance)
		if export_spec.has("yaw"):
			transform = Transform3D(Basis(Vector3.UP, deg_to_rad(export_spec.yaw)), Vector3.ZERO) * transform
		var mesh := instance.mesh
		var extent := transform * mesh.get_aabb()
		bounds = extent if parts.is_empty() and procedural_batches.is_empty() else bounds.merge(extent)
		if not imported:
			var material := mesh.surface_get_material(0)
			if not procedural_batches.has(material):
				var batch := SurfaceTool.new()
				batch.begin(Mesh.PRIMITIVE_TRIANGLES)
				batch.set_material(material)
				procedural_batches[material] = batch
			procedural_batches[material].append_from(mesh, 0, transform)
		elif export_spec.is_empty():
			parts.append({"mesh": _skin(instance, id), "transform": transform})
		else:
			parts.append({"mesh": mesh, "transform": transform})
	for batch: SurfaceTool in procedural_batches.values():
		parts.append({"mesh": batch.commit(), "transform": Transform3D.IDENTITY})
	source.free()
	if parts.is_empty() or bounds.size.y <= 0.0:
		push_error("No visible mesh for venue asset %s" % id)
		return {}
	var heights: Array = spec.get("scene_heights", [])
	var target_height: float = spec.get("height", 0.0) if heights.is_empty() else heights[variant % heights.size()]
	var scale_factor := target_height / bounds.size.y if imported and target_height > 0.0 else 1.0
	var pivot := bounds.get_center()
	pivot.y = bounds.position.y
	if not export_spec.is_empty():
		scale_factor = export_spec.get("scale", 1.0)
		# Exported foundations and roots can extend down from their authored grade.
		pivot.y = maxf(pivot.y, 0.0)
	var normalize := Transform3D(Basis.from_scale(Vector3.ONE * scale_factor), -pivot * scale_factor)
	# Keep compatible origins for the two parts of a stand module.
	if id in ["ts_stand_frame", "cb_crowd"] or spec.get("preserve_origin", false):
		normalize = Transform3D.IDENTITY
	var result := {
		"parts": parts, "bounds": normalize * bounds, "normalize": normalize, "boxes": boxes,
		"placeholder": not imported and model.is_empty(),
		"scene": scene_path if imported else "",
		"triangles": parts.reduce(func(sum: int, part: Dictionary) -> int:
			return sum + triangle_count(part.mesh), 0),
	}
	if imported and not export_spec.is_empty():
		cached_models[scene_path] = result
	else:
		cached_prototypes[key] = result
	return result


func _host_transform(node: Node3D) -> Transform3D:
	var pose := node.transform
	var parent := node.get_parent_node_3d()
	while parent != host:
		pose = parent.transform * pose
		parent = parent.get_parent_node_3d()
	return pose


func _export_for(id: String, variant: int) -> Dictionary:
	var choices: Array = exports.get(id, [])
	if choices.is_empty():
		return {}
	var setting: String = kit.data.nation + "/" + kit.data.setting
	var exact := choices.filter(func(entry: Dictionary) -> bool: return setting in entry.settings)
	if not exact.is_empty():
		return exact[variant % exact.size()]
	var prefix: String = kit.data.nation + "/"
	var regional := choices.filter(func(entry: Dictionary) -> bool:
		return entry.settings.any(func(tag: String) -> bool: return tag.begins_with(prefix)))
	if not regional.is_empty():
		return regional[variant % regional.size()]
	if id == "ts_barrier":
		var neutral := choices.filter(func(entry: Dictionary) -> bool: return entry.settings.is_empty())
		if not neutral.is_empty():
			return neutral[variant % neutral.size()]
	# Use the canonical kind when the kit has no local match.
	return choices[0]


static func triangle_count(mesh: Mesh) -> int:
	var array_mesh := mesh as ArrayMesh
	if array_mesh == null:
		@warning_ignore("integer_division")
		return mesh.get_faces().size() / 3
	var count := 0
	for surface in array_mesh.get_surface_count():
		if array_mesh.surface_get_primitive_type(surface) == Mesh.PRIMITIVE_TRIANGLES:
			var indices := array_mesh.surface_get_array_index_len(surface)
			@warning_ignore("integer_division")
			count += (indices if indices > 0 else array_mesh.surface_get_array_len(surface)) / 3
	return count


static func distant_mesh(mesh: Mesh) -> Mesh:
	if distant_meshes.has(mesh):
		return distant_meshes[mesh]
	var source := ImporterMesh.new()
	for surface in mesh.get_surface_count():
		source.add_surface(mesh.surface_get_primitive_type(surface), mesh.surface_get_arrays(surface),
			[], {}, mesh.surface_get_material(surface))
	source.generate_lods(25.0, 60.0, [])
	var simplified := ArrayMesh.new()
	for surface in source.get_surface_count():
		var arrays := source.get_surface_arrays(surface)
		var indices: Variant = arrays[Mesh.ARRAY_INDEX]
		# Aggressive simplification deletes thin wall boards entirely. Take the coarsest level that
		# still covers most of the surface area, and keep the full surface when none does.
		var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var full: PackedInt32Array = indices if indices is PackedInt32Array and not indices.is_empty() else PackedInt32Array()
		var full_area := _surface_area(vertices, full)
		var chosen := full
		for level in source.get_surface_lod_count(surface):
			var lod := source.get_surface_lod_indices(surface, level)
			if lod.size() < chosen.size() and lod.size() >= 3 and _surface_area(vertices, lod) >= full_area * DISTANT_AREA_KEPT:
				chosen = lod
		if not chosen.is_empty():
			arrays[Mesh.ARRAY_INDEX] = chosen
		simplified.add_surface_from_arrays(source.get_surface_primitive_type(surface), arrays)
		simplified.surface_set_material(surface, source.get_surface_material(surface))
	distant_meshes[mesh] = simplified
	return simplified


static func _surface_area(vertices: PackedVector3Array, indices: PackedInt32Array) -> float:
	var area := 0.0
	for i in range(0, indices.size() - 2, 3):
		area += (vertices[indices[i + 1]] - vertices[indices[i]]).cross(vertices[indices[i + 2]] - vertices[indices[i]]).length()
	return area * 0.5


func _skin(instance: MeshInstance3D, id: String) -> Mesh:
	var mesh := instance.mesh.duplicate() as Mesh
	for i in mesh.get_surface_count():
		var material := instance.get_active_material(i)
		if id == "stable" and material is ShaderMaterial and kit.data.nation != "N1":
			material = material.duplicate()
			var original: Color = material.get_shader_parameter("color")
			var target := Color(kit.data.colors.awning[0]) if material.get_shader_parameter("finish") == 1 else Color(kit.data.colors.stone)
			material.set_shader_parameter("color", original.lerp(target, 0.48))
		elif id == "vg_tree_pine" and material is ShaderMaterial and kit.data.nation != "N1":
			if not material.get_shader_parameter("bark"):
				material = material.duplicate()
				material.set_shader_parameter("venue_tint", Color("#a5bbad") if kit.data.nation == "N4" else Color("#cfdeed"))
		elif id == "rk_rocks" and material is StandardMaterial3D and kit.data.nation != "N1":
			material = material.duplicate()
			material.albedo_color = Color(kit.data.colors.hills[0]).lightened(0.33)
		mesh.surface_set_material(i, material)
	return mesh
