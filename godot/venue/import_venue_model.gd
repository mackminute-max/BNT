@tool
extends EditorScenePostImport
## The arcade exports paint into linear COLOR_0 and splits meshes by source material.


func _post_import(scene: Node) -> Object:
	var surfaces: Dictionary
	var instances := scene.find_children("*", "MeshInstance3D", true, false)
	if scene is MeshInstance3D:
		instances.push_front(scene)
	for instance: MeshInstance3D in instances:
		var pose := Transform3D.IDENTITY
		var current: Node3D = instance
		while current != scene:
			pose = current.transform * pose
			current = current.get_parent()
		for i in instance.mesh.get_surface_count():
			var source := instance.get_active_material(i) as StandardMaterial3D
			var flags := [source.shading_mode, source.cull_mode, source.transparency]
			if not surfaces.has(flags):
				var paint := source.duplicate() as StandardMaterial3D
				paint.vertex_color_use_as_albedo = true
				paint.vertex_color_is_srgb = false
				paint.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
				paint.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
				paint.roughness = 0.88
				var surface := SurfaceTool.new()
				surface.begin(Mesh.PRIMITIVE_TRIANGLES)
				surface.set_material(paint)
				surfaces[flags] = surface
			surfaces[flags].append_from(instance.mesh, i, pose)
	var mesh := ArrayMesh.new()
	for surface: SurfaceTool in surfaces.values():
		surface.commit(mesh)
	if scene is MeshInstance3D:
		scene.mesh = mesh
		return scene
	for child in scene.get_children():
		child.free()
	var model := MeshInstance3D.new()
	model.name = "VenueModel"
	model.mesh = mesh
	scene.add_child(model)
	model.owner = scene
	return scene
