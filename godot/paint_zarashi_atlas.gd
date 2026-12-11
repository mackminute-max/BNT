extends SceneTree

const SOURCE := "res://assets/zarashi-driver-source.glb"
var face_reference: Image


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 1:
		push_error("Pass the Zarashi turnaround's Front PNG after --.")
		quit(1)
		return
	face_reference = Image.load_from_file(args[0])
	if face_reference == null or face_reference.get_size() != Vector2i(627, 627):
		push_error("Expected the 627 × 627 Zarashi front turnaround.")
		quit(1)
		return
	var document := GLTFDocument.new()
	var state := GLTFState.new()
	if document.append_from_file(SOURCE, state) != OK:
		quit(1)
		return
	var scene := document.generate_scene(state)
	var source := scene.find_children("*", "MeshInstance3D", true, false).front() as MeshInstance3D
	var material := source.mesh.surface_get_material(0) as StandardMaterial3D
	var atlas := material.albedo_texture.get_image()
	atlas.convert(Image.FORMAT_RGB8)
	var paint := atlas.duplicate() as Image
	var mask := Image.create_empty(atlas.get_width(), atlas.get_height(), false, Image.FORMAT_RGB8)
	var arrays := source.mesh.surface_get_arrays(0)
	var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	var uvs: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
	var indices: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
	var bounds := source.mesh.get_aabb()
	var origin := Vector3(bounds.get_center().x, bounds.position.y, 0.0)
	var size := Vector2(atlas.get_size())
	for i in range(0, indices.size(), 3):
		var a := uvs[indices[i]] * size - Vector2(0.5, 0.5)
		var b := uvs[indices[i + 1]] * size - Vector2(0.5, 0.5)
		var c := uvs[indices[i + 2]] * size - Vector2(0.5, 0.5)
		var u := b - a
		var v := c - a
		var area := u.cross(v)
		if absf(area) < 0.00001:
			continue
		var low := Vector2i(a.min(b).min(c).floor()).max(Vector2i.ZERO)
		var high := Vector2i(a.max(b).max(c).ceil()).min(atlas.get_size() - Vector2i.ONE)
		var root := (vertices[indices[i]] - origin) * (2.04 / bounds.size.y)
		var edge_u := (vertices[indices[i + 1]] - vertices[indices[i]]) * (2.04 / bounds.size.y)
		var edge_v := (vertices[indices[i + 2]] - vertices[indices[i]]) * (2.04 / bounds.size.y)
		var normal := normals[indices[i]]
		var normal_u := normals[indices[i + 1]] - normal
		var normal_v := normals[indices[i + 2]] - normal
		for y in range(low.y, high.y + 1):
			for x in range(low.x, high.x + 1):
				var delta := Vector2(x, y) - a
				var s := delta.cross(v) / area
				var t := u.cross(delta) / area
				if s < -0.001 or t < -0.001 or s + t > 1.001:
					continue
				var position := root + edge_u * s + edge_v * t
				var pixel := Vector2i(x, y)
				var original := atlas.get_pixelv(pixel)
				repaint_texel(original, position, pixel, paint, mask)
				if position.y > 1.53 and position.y < 1.89 and absf(position.x) < 0.12:
					var color := paint.get_pixelv(pixel)
					paint.set_pixelv(pixel, repaint_face(color, position, normal + normal_u * s + normal_v * t))
	scene.free()
	var status := paint.save_png("res://assets/zarashi-driver-repaint.png")
	if status == OK:
		status = mask.save_png("res://assets/zarashi-driver-team-mask.png")
	quit(int(status != OK))


func repaint_texel(original: Color, p: Vector3, pixel: Vector2i, paint: Image, mask: Image) -> void:
	var red := maxf(original.r, 0.001)
	var warm := smoothstep(0.045, 0.16, original.r - original.b)
	var gold := smoothstep(0.59, 0.76, red) * smoothstep(0.53, 0.67, original.g / red)
	var crown := smoothstep(1.865, 1.91, p.y)
	var rear_panel := (1.0 - smoothstep(-0.105, -0.073, p.z))
	rear_panel *= smoothstep(1.75, 1.775, p.y)
	rear_panel *= 1.0 - smoothstep(0.126, 0.146, absf(p.x))
	var helmet := maxf(crown, rear_panel) * (1.0 - gold) * warm
	var pants := smoothstep(0.075, 0.17, original.g - original.r)
	pants *= smoothstep(0.31, 0.39, p.y) * (1.0 - smoothstep(0.93, 1.01, p.y))
	var helmet_shade := clampf(pow(red / 0.53, 0.75), 0.40, 1.5)
	var pants_shade := clampf(pow(original.g / 0.36, 0.86), 0.22, 1.5)
	var cream := smoothstep(0.56, 0.84, original.b) * (1.0 - smoothstep(0.04, 0.12, original.b - original.r))
	var leather := warm * (1.0 - smoothstep(0.52, 0.75, red))
	leather *= 1.0 - smoothstep(1.56, 1.66, p.y) if absf(p.x) < 0.22 else 1.0
	var color := original.lerp(Color(original.r * 1.025, original.g * 0.96, original.b * 0.83), cream * 0.8)
	color = color.lerp(Color(original.r * 1.05, original.g * 0.97, original.b * 0.91), leather * 0.45)
	color = color.lerp(Color(0.13, 0.57, 0.56) * helmet_shade, helmet)
	color = color.lerp(Color(0.07, 0.37, 0.40) * pants_shade, pants)
	# Restore skin where the source atlas picked up the white backdrop at the ear tips.
	if absf(p.x) > 0.127 and p.y > 1.70 and p.y < 1.90:
		var ear_tip := smoothstep(0.127, 0.151, absf(p.x))
		var pale := smoothstep(0.40, 0.62, original.b)
		pale *= 1.0 - smoothstep(0.15, 0.30, original.r - original.b)
		color = color.lerp(Color(0.56, 0.35, 0.24), ear_tip * pale)
	paint.set_pixelv(pixel, color)
	mask.set_pixelv(pixel, Color(pants, helmet, 0.0))


func repaint_face(color: Color, p: Vector3, normal: Vector3) -> Color:
	var x := absf(p.x)
	var forward := smoothstep(0.015, 0.070, p.z)
	var brim := 1.825 + 0.036 * smoothstep(0.005, 0.128, x)
	var forehead := 1.0 - smoothstep(brim - 0.003, brim + 0.003, p.y)
	var face_width := lerpf(0.068, 0.116, smoothstep(1.668, 1.79, p.y))
	var face := (1.0 - smoothstep(face_width - 0.018, face_width, x)) * forward * forehead
	face *= smoothstep(1.665, 1.680, p.y) * lerpf(0.72, 1.0, smoothstep(-0.20, 0.45, normal.z))
	var neck := (1.0 - smoothstep(0.025, 0.047, x))
	neck *= smoothstep(1.535, 1.572, p.y) * (1.0 - smoothstep(1.657, 1.687, p.y))
	neck *= smoothstep(-0.005, 0.05, p.z) * smoothstep(0.115, 0.29, color.r - color.b)
	neck *= 1.0 - smoothstep(0.66, 0.79, color.g)
	var reference_y := remap(p.y, 1.541, 1.670, 165.0, 134.0)
	if p.y >= 1.670:
		reference_y = remap(p.y, 1.670, 1.732, 134.0, 120.0)
	if p.y >= 1.732:
		reference_y = remap(p.y, 1.732, 1.817, 120.0, 97.0)
	if p.y >= 1.817:
		reference_y = remap(p.y, 1.817, 1.860, 97.0, 88.0)
	var reference_x := 317.0 + p.x * lerpf(160.0, 206.0, smoothstep(1.66, 1.79, p.y))
	var uv := Vector2(reference_x, reference_y)
	var corner := Vector2i(uv.floor())
	var fraction := uv - Vector2(corner)
	var top := face_reference.get_pixelv(corner).lerp(face_reference.get_pixelv(corner + Vector2i.RIGHT), fraction.x)
	var bottom := face_reference.get_pixelv(corner + Vector2i.DOWN).lerp(face_reference.get_pixelv(corner + Vector2i.ONE), fraction.x)
	var sample := top.lerp(bottom, fraction.y)
	# Keep the reference's ivory collar and backdrop outside the skin pass.
	var opacity := maxf(face, neck) * (1.0 - smoothstep(0.88, 0.97, sample.b))
	var shaded := color.lerp(sample, opacity)
	var pale := smoothstep(0.27, 0.47, shaded.b)
	pale *= 1.0 - smoothstep(0.23, 0.38, shaded.r - shaded.b)
	var brim_patch := (1.0 - smoothstep(0.026, 0.055, x)) * forward
	brim_patch *= smoothstep(1.811, 1.826, p.y) * (1.0 - smoothstep(1.862, 1.884, p.y))
	var jaw_patch := (1.0 - smoothstep(0.064, 0.100, x))
	jaw_patch *= smoothstep(0.010, 0.042, p.z)
	jaw_patch *= smoothstep(1.618, 1.646, p.y) * (1.0 - smoothstep(1.697, 1.711, p.y))
	jaw_patch *= smoothstep(-0.12, 0.36, -normal.y)
	shaded = shaded.lerp(Color(0.61, 0.38, 0.16), brim_patch * pale)
	var dark_seam := (1.0 - smoothstep(0.12, 0.23, shaded.r)) * smoothstep(0.45, 0.80, -normal.y)
	return shaded.lerp(Color(0.45, 0.25, 0.15), jaw_patch * maxf(pale, dark_seam * 0.6))
