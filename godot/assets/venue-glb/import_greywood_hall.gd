@tool
extends EditorScenePostImport
## Godot keeps the hall's COLOR_0 data but needs it enabled on the board material.

func _post_import(scene: Node) -> Object:
	var instances := scene.find_children("*", "MeshInstance3D", true, false)
	if scene is MeshInstance3D:
		instances.push_front(scene)
	for instance: MeshInstance3D in instances:
		for surface in instance.mesh.get_surface_count():
			var paint := instance.mesh.surface_get_material(surface) as StandardMaterial3D
			if paint != null and paint.resource_name == "GreywoodBoards":
				paint.vertex_color_use_as_albedo = true
				paint.vertex_color_is_srgb = false
	return scene
