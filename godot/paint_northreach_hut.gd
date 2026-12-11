extends SceneTree

const SOURCE := "res://assets/terrain/Northreach_small_building.glb"
const OUTPUT := "res://assets/terrain/northreach_small_building_albedo.png"
const BANNER_SOURCE := "res://assets/terrain/Banner.stand.glb"
const BANNER_OUTPUT := "res://assets/terrain/northreach_banner_stand_albedo.png"
const ROCK_SOURCE := "res://assets/terrain/leaning_monolith_dry.glb"
const ROCK_OUTPUT := "res://assets/terrain/leaning_monolith_dry_albedo.png"
const SPLIT_SOURCE := "res://assets/terrain/split_block_dry.glb"
const SPLIT_OUTPUT := "res://assets/terrain/split_block_dry_albedo.png"
const ROCK_ROWS := 96
var reference: Image
var rock_slices: Array[AABB] = []
var rock_views: Array[PackedVector2Array] = []
var rock_rects: Array[Vector2i] = []
var rock_bounds: AABB
var split_block := false


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var banner := "--banner" in args
	if banner:
		args.remove_at(args.find("--banner"))
	split_block = "--split-block" in args
	var rock := "--monolith" in args or split_block
	if rock:
		args.remove_at(args.find("--split-block" if split_block else "--monolith"))
	if args.size() != 1:
		push_error("Pass the Northreach four-view reference PNG after --.")
		quit(1)
		return
	reference = Image.load_from_file(args[0])
	if reference == null or reference.get_size() != Vector2i(1254, 1254):
		push_error("Expected a 1254 × 1254 Northreach reference.")
		quit(1)
		return
	var source := (SPLIT_SOURCE if split_block else ROCK_SOURCE) if rock else (BANNER_SOURCE if banner else SOURCE)
	var model := (load(source) as PackedScene).instantiate()
	var mesh := model.find_children("*", "MeshInstance3D", true, false).front() as MeshInstance3D
	var material := mesh.mesh.surface_get_material(0) as StandardMaterial3D
	var atlas := material.albedo_texture.get_image()
	atlas.convert(Image.FORMAT_RGB8)
	var paint := atlas.duplicate() as Image
	var arrays := mesh.mesh.surface_get_arrays(0)
	var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	if rock:
		rock_bounds = mesh.mesh.get_aabb()
		prepare_rock_projection(vertices)
	var uvs: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
	var indices: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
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
		var root := vertices[indices[i]]
		var edge_u := (vertices[indices[i + 1]] - vertices[indices[i]])
		var edge_v := (vertices[indices[i + 2]] - vertices[indices[i]])
		var face_normal := edge_u.cross(edge_v).normalized().abs()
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
				var color: Color
				if rock:
					color = paint_rock(position, normal + normal_u * s + normal_v * t, original)
				else:
					color = paint_banner(position, face_normal, original) if banner else paint_hut(position, face_normal, original)
				paint.set_pixelv(pixel, color)

	model.free()
	var output := (SPLIT_OUTPUT if split_block else ROCK_OUTPUT) if rock else (BANNER_OUTPUT if banner else OUTPUT)
	quit(int(paint.save_png(output) != OK))


func prepare_rock_projection(vertices: PackedVector3Array) -> void:
	for row in ROCK_ROWS:
		var low := Vector3.INF
		var high := -Vector3.INF
		var y := lerpf(rock_bounds.position.y, rock_bounds.end.y, float(row) / (ROCK_ROWS - 1))
		for vertex in vertices:
			if absf(vertex.y - y) <= 0.042:
				low = low.min(vertex)
				high = high.max(vertex)
		rock_slices.append(AABB(low, high - low))
	for view in 4:
		var bounds := PackedVector2Array()
		var start_x := (view % 2) * 627
		var rows := Vector2i(25, 590) if view < 2 else Vector2i(652, 1217)
		if split_block:
			rows = [Vector2i(77, 553), Vector2i(65, 553), Vector2i(697, 921), Vector2i(691, 921)][view]
		rock_rects.append(rows)
		for y in range(rows.x, rows.y + 1):
			var left := start_x + 626
			var right := start_x
			for x in range(start_x + 35, start_x + 600):
				var color := reference.get_pixel(x, y)
				if maxf(color.r, maxf(color.g, color.b)) < 0.83:
					left = mini(left, x)
					right = maxi(right, x)
			bounds.append(Vector2(left, right))
		rock_views.append(bounds)


func paint_rock(p: Vector3, normal: Vector3, original: Color) -> Color:
	var height := clampf(inverse_lerp(rock_bounds.position.y, rock_bounds.end.y, p.y), 0.0, 1.0)
	var slice := rock_slices[roundi(height * (ROCK_ROWS - 1))]
	var fallback := Color("#626a70").lerp(Color("#b6ae9f"), smoothstep(0.48, 0.82, original.get_luminance()) * 0.38)
	if split_block:
		fallback = Color("#706356").lerp(Color("#b5a793"), smoothstep(0.32, 0.78, original.get_luminance()))
	var across := inverse_lerp(slice.position.x, slice.end.x, p.x)
	var depth := inverse_lerp(slice.position.z, slice.end.z, p.z)
	var broad := rock_sample(0 if normal.z >= 0.0 else 2, across if normal.z >= 0.0 else 1.0 - across, height, fallback)
	var narrow := rock_sample(1 if normal.x >= 0.0 else 3, 1.0 - depth if normal.x >= 0.0 else depth, height, fallback)
	var weight := smoothstep(-0.30, 0.30, absf(normal.x) - absf(normal.z))
	var painted := broad.lerp(narrow, weight).lerp(fallback, 0.07)
	if split_block:
		painted = painted.darkened(0.34 * (1.0 - smoothstep(0.11, 0.29, original.get_luminance())))
	return painted


func rock_sample(view: int, across: float, height: float, fallback: Color) -> Color:
	var last := rock_views[view].size() - 1
	var row := clampi(roundi((1.0 - height) * last), 2, last - 3)
	var bounds := rock_views[view][row]
	if bounds.x >= bounds.y:
		return fallback
	var x := lerpf(bounds.x + 1.0, bounds.y - 1.0, clampf(across, 0.0, 1.0))
	var y := rock_rects[view].x + row
	return projected(Vector2(x, y), Vector2((bounds.x + bounds.y) * 0.5, y), fallback)


func paint_banner(p: Vector3, normal: Vector3, original: Color) -> Color:
	var front := p.z >= -0.02
	var side := p.x >= -0.02
	var height := remap(p.y, -0.9983, 0.9591, 599.0, 21.0)
	var front_x := 340.0 + (p.x + 0.02) * (298.0 if front else -298.0)
	var side_x := (920.0 if side else 923.0) + (p.z + 0.02) * (-287.0 if side else 287.0)
	var face_color := projected(Vector2(front_x, height + (0.0 if front else 627.0)),
		Vector2(340, 300 if front else 925), original)
	var side_color := projected(Vector2(side_x, height + (0.0 if side else 627.0)),
		Vector2(920, 300 if side else 925), original)
	var weight := smoothstep(-0.4, 0.4, normal.x - normal.z)
	# Thin cloth edges retain their border color through the side projection.
	return face_color.lerp(side_color, weight)


func paint_hut(p: Vector3, normal: Vector3, original: Color) -> Color:
	# Match the mesh's footing, wall plate and ridge to the corresponding reference features.
	var y := p.y
	var gable := remap(y, -0.8845, -0.678, 506.0, 461.0)
	var side := gable
	if y > -0.678:
		gable = remap(y, -0.678, 0.153, 461.0, 263.0)
		side = remap(y, -0.678, 0.094, 461.0, 290.0)
	if y > 0.153:
		gable = remap(y, 0.153, 0.844, 263.0, 105.0)
	if y > 0.094:
		side = remap(y, 0.094, 0.844, 290.0, 106.0)

	var front := p.z >= -0.0167
	var right := p.x >= -0.0188
	var gable_x := 328.0 + (p.x + 0.0188) * (337.0 if front else -337.0)
	var side_x := (916.0 if right else 921.0) + (p.z + 0.0167) * (-235.0 if right else 235.0)
	var end_color := projected(Vector2(gable_x, gable + (0.0 if front else 598.0)), Vector2(328, 290 if front else 886), original)
	var side_color := projected(Vector2(side_x, side + (606.0 if right else 0.0)), Vector2(916, 903 if right else 290), original)

	var end_ratio := absf(p.z + 0.0167) / 0.664
	var side_ratio := absf(p.x + 0.0188) / 0.445
	var side_weight := smoothstep(-0.085, 0.085, side_ratio - end_ratio)
	# The roof runs along Z. Use its shingle view except on the gable fascia at either end.
	if y > 0.09:
		var near_gable := smoothstep(0.63, 0.77, absf(p.z + 0.0167))
		var gable_face := smoothstep(0.36, 0.69, normal.z) * near_gable
		var roof_face := smoothstep(0.18, 0.53, maxf(normal.x, normal.y)) * (1.0 - gable_face)
		var roof_weight := lerpf(side_weight, 1.0, roof_face)
		side_weight = lerpf(side_weight, roof_weight * (1.0 - gable_face), smoothstep(0.09, 0.18, y))
	var result := end_color.lerp(side_color, side_weight)
	# Keep the reference's material detail while avoiding double-darkening in the scene lighting.
	return result.lightened(0.045)


func projected(at: Vector2, interior: Vector2, fallback: Color) -> Color:
	var pixel := Vector2i(at.round())
	for step in range(8):
		var sample := reference.get_pixelv(pixel)
		if minf(sample.r, minf(sample.g, sample.b)) < 0.78:
			return sample
		# Stay inside the silhouette when the mesh overhang differs from the drawing.
		pixel = Vector2i(at.move_toward(interior, float(step + 1) * 4.0).round())
	return fallback
