extends SceneTree
## Streams the same fitted geometry and chase camera to the offline review rasterizer.

const Assets := preload("res://venue/venue_assets.gd")


func _initialize() -> void:
	call_deferred("_capture")


func _capture() -> void:
	var arguments := OS.get_cmdline_user_args()
	var selected := arguments[0] if not arguments.is_empty() else ""
	var course := TrackData.from_file("res://data/tracks/short-oval.json")
	var start := course.start_s - 36.0
	var eye := course.position(start) + Vector3.UP * 3.05
	var target := course.position(start + 26.0) + Vector3.UP * 1.4
	var camera := Transform3D(Basis.looking_at(target - eye, Vector3.UP), eye)
	var destination := "res://.local-user/venue-review/"
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(destination))
	for key in VenueKit.keys():
		if key == "classic" or (not selected.is_empty() and key != selected):
			continue
		var kit := VenueKit.get_kit(key)
		var builder := TrackBuilder.new()
		var geometry := builder.build(course, kit.track_settings(course.time_of_day))
		root.add_child(geometry)
		var dressing := VenueDressing.new()
		geometry.add_child(dressing)
		dressing.build(course, builder, kit, 0, false, {}, false)
		var sunlight := DirectionalLight3D.new()
		kit.light(Environment.new(), sunlight, course.time_of_day)
		var light := sunlight.basis.z
		sunlight.free()
		if not Capture.new().write(destination + key + ".bin", kit, camera, light, geometry, dressing):
			geometry.free()
			quit(1)
			return
		geometry.free()
		print("Capture geometry: ", key)
	quit()


class Capture:
	var output: FileAccess
	var camera: Transform3D
	var kit: VenueKit
	var sun: Vector3
	var texture_colors: Dictionary
	var atmosphere: Environment
	var key_light: DirectionalLight3D
	var warm_lights: Array[Vector3] = []


	func write(path: String, venue: VenueKit, view: Transform3D, light: Vector3,
			geometry: Node3D, dressing: VenueDressing,
			lighting: Environment = null, directional: DirectionalLight3D = null) -> bool:
		kit = venue
		atmosphere = lighting
		key_light = directional
		camera = view.affine_inverse()
		sun = light
		output = FileAccess.open(path, FileAccess.WRITE)
		if output == null:
			return false
		var colors: Array = [kit.data.lighting.sky_colors[0], kit.data.lighting.sky_colors[1], kit.data.lighting.fog]
		if atmosphere:
			var sky := atmosphere.sky.sky_material as ProceduralSkyMaterial
			colors = [sky.sky_top_color, sky.sky_horizon_color, atmosphere.fog_light_color]
		for color in colors:
			output.store_32(Color(color).to_rgba32())
		if atmosphere:
			for fixtures: Node3D in dressing.get_children():
				if fixtures.name in ["Torch Lights", "Brazier Lights"]:
					for flame: Vector3 in fixtures.get("flames"):
						if view.origin.distance_squared_to(fixtures.to_global(flame)) < 75.0 * 75.0:
							warm_lights.append(fixtures.to_global(flame))
			if kit.data.cavern:
				for node: OmniLight3D in dressing.find_children("*", "OmniLight3D", true, false):
					if node.get_parent().name != "Brazier Lights" and view.origin.distance_squared_to(node.global_position) < 85.0 * 85.0:
						warm_lights.append(node.global_position)
		for node: MeshInstance3D in geometry.find_children("*", "MeshInstance3D", true, false):
			if node.is_visible_in_tree():
				_mesh(node.mesh, node.global_transform, node.name, node.material_override)
		if atmosphere:
			for fixtures: Node3D in dressing.get_children():
				if fixtures.name not in ["Torch Lights", "Brazier Lights"]:
					continue
				for node: MultiMeshInstance3D in fixtures.find_children("*", "MultiMeshInstance3D", true, false):
					for i in node.multimesh.instance_count:
						_mesh(node.multimesh.mesh, node.global_transform * node.multimesh.get_instance_transform(i), "Fixture")
		var assets := Assets.new(geometry, kit)
		for row in dressing.records:
			var prototype := assets.prototype(row.asset, row.variant)
			var pose := Transform3D(Basis(Vector3.UP, row.yaw).scaled_local(row.scale), row.position)
			for part in prototype.parts:
				_mesh(part.mesh, pose * prototype.normalize * part.transform, "")
		output.close()
		return true


	func _mesh(mesh: Mesh, world: Transform3D, label: String, override: Material = null) -> void:
		var transform := camera * world
		var bounds := transform * mesh.get_aabb()
		if bounds.position.z > -0.19 or bounds.end.z < -620.0:
			return
		var depth := -bounds.position.z
		if bounds.position.x > depth * 1.3 or bounds.end.x < -depth * 1.3:
			return
		if bounds.position.y > depth * 0.74 or bounds.end.y < -depth * 0.74:
			return
		for surface in mesh.get_surface_count():
			var arrays := mesh.surface_get_arrays(surface)
			if arrays.is_empty():
				continue
			var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
			var indices: PackedInt32Array = arrays[Mesh.ARRAY_INDEX] if arrays[Mesh.ARRAY_INDEX] else PackedInt32Array()
			var colors: PackedColorArray = arrays[Mesh.ARRAY_COLOR] if arrays[Mesh.ARRAY_COLOR] else PackedColorArray()
			var uv: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV] if arrays[Mesh.ARRAY_TEX_UV] else PackedVector2Array()
			var material := override if override else mesh.surface_get_material(surface)
			var tint := Color.WHITE
			var glow := false
			var toon := false
			var unlit := false
			var texture: Image
			if material is StandardMaterial3D:
				tint = material.albedo_color
				glow = material.emission_enabled
				toon = material.diffuse_mode == BaseMaterial3D.DIFFUSE_TOON and material.vertex_color_use_as_albedo
				unlit = material.shading_mode == BaseMaterial3D.SHADING_MODE_UNSHADED
				if material.albedo_texture and label.is_empty():
					texture = _texture(material.albedo_texture)
			elif material is ShaderMaterial:
				var shader_color: Variant = material.get_shader_parameter("tint" if label == "Road" else "color")
				if shader_color is Color:
					tint = shader_color
				var venue_tint: Variant = material.get_shader_parameter("venue_tint")
				if venue_tint is Color:
					tint *= venue_tint
			if label == "Ground":
				tint = Color(kit.data.terrain.ground_color)
			elif label == "Shoulders":
				tint = Color(kit.data.terrain.verge_color)
			var projected := PackedVector3Array()
			projected.resize(vertices.size())
			for i in vertices.size():
				projected[i] = transform * vertices[i]
			var buffer := PackedFloat32Array()
			for i in range(0, indices.size() if not indices.is_empty() else vertices.size(), 3):
				var a := i if indices.is_empty() else indices[i]
				var b := i + 1 if indices.is_empty() else indices[i + 1]
				var c := i + 2 if indices.is_empty() else indices[i + 2]
				var pa := projected[a]
				var pb := projected[b]
				var pc := projected[c]
				var dist := -minf(pa.z, minf(pb.z, pc.z))
				if dist < 0.19 or maxf(pa.x, maxf(pb.x, pc.x)) < -dist * 1.3 or minf(pa.x, minf(pb.x, pc.x)) > dist * 1.3:
					continue
				if maxf(pa.y, maxf(pb.y, pc.y)) < -dist * 0.74 or minf(pa.y, minf(pb.y, pc.y)) > dist * 0.74:
					continue
				var normal := (world.basis * (vertices[c] - vertices[a])).cross(world.basis * (vertices[b] - vertices[a])).normalized()
				var color := tint
				if not colors.is_empty():
					color *= (colors[a] + colors[b] + colors[c]) / 3.0
				if texture and not uv.is_empty():
					var texel := (uv[a] + uv[b] + uv[c]) / 3.0
					var x := int(fposmod(texel.x, 1.0) * texture.get_width())
					var y := int(fposmod(texel.y, 1.0) * texture.get_height())
					color *= texture.get_pixel(x, y)
				var slope := normal.dot(sun)
				var light := 1.15 if glow else 0.62 + 0.46 * maxf(slope, 0.0)
				if toon:
					light = 1.0 if unlit else 0.49 + 0.59 * smoothstep(0.05, 0.37, slope)
					color = (color * light).linear_to_srgb()
					light = 1.0
				if label == "Ground":
					light *= 0.96 + 0.07 * sin(vertices[a].x * 0.3 + vertices[b].z * 0.21)
				if atmosphere and key_light and not (glow or unlit):
					var ambient := atmosphere.ambient_light_color * atmosphere.ambient_light_energy
					var direct := key_light.light_color * key_light.light_energy * maxf(0.0, slope)
					var fill := ambient * 0.75 + direct * 0.68
					if kit.data.cavern:
						fill = ambient * 0.90 + direct * 0.65 + Color("#78616f") * 0.55
					if not warm_lights.is_empty():
						var midpoint := world * ((vertices[a] + vertices[b] + vertices[c]) / 3.0)
						var warm := 0.0
						for source in warm_lights:
							warm = maxf(warm, 1.0 - midpoint.distance_to(source) / 22.0)
						fill += Color("#ffad62") * warm * 0.67
					color *= fill / maxf(light, 0.01)
				elif atmosphere and unlit:
					light = 1.0
				for p in [pa, pb, pc]:
					buffer.append(p.x)
					buffer.append(p.y)
					buffer.append(-p.z)
				buffer.append(color.r * light)
				buffer.append(color.g * light)
				buffer.append(color.b * light)
			output.store_buffer(buffer.to_byte_array())


	func _texture(texture: Texture2D) -> Image:
		if not texture_colors.has(texture):
			var image := texture.get_image()
			if image and image.is_compressed() and image.decompress() != OK:
				image = null
			texture_colors[texture] = image
		return texture_colors[texture]
