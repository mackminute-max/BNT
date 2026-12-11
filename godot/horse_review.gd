extends RefCounted

## Headless orthographic review renderer. It deforms the imported textured
## triangles with the same mesh weights and bone matrices used by Godot.
const LIGHT := Vector3(0.635, 0.734, 0.238)
const SKY := Color("#344153")
const GROUND := Color("#515f71")
const GRID := Color("#657588")

var vertices: PackedVector3Array
var normals: PackedVector3Array
var uv: PackedVector2Array
var weights: PackedFloat32Array
var bones: PackedInt32Array
var indices: PackedInt32Array
var texture: Image

func load_mesh(horse: Node3D) -> void:
	var arrays: Array = horse.horse_skin.mesh.surface_get_arrays(0)
	vertices = arrays[Mesh.ARRAY_VERTEX]
	normals = arrays[Mesh.ARRAY_NORMAL]
	uv = arrays[Mesh.ARRAY_TEX_UV]
	weights = arrays[Mesh.ARRAY_WEIGHTS]
	bones = arrays[Mesh.ARRAY_BONES]
	indices = arrays[Mesh.ARRAY_INDEX]
	texture = horse.repaint_atlas.get_image()
	if texture.is_compressed():
		texture.decompress()

func matrices(horse: Node3D) -> Array[Transform3D]:
	var result: Array[Transform3D] = []
	for i in horse.pose.size():
		result.append(horse.pose[i] * Transform3D(Basis.IDENTITY, -horse.heads[i]))
	return result

func deform(horse: Node3D) -> PackedVector3Array:
	var skin := matrices(horse)
	var points := PackedVector3Array()
	points.resize(vertices.size())
	for i in vertices.size():
		var point := Vector3.ZERO
		for slot in range(i * 4, i * 4 + 4):
			if weights[slot] > 0.0:
				point += (skin[bones[slot]] * vertices[i]) * weights[slot]
		points[i] = point
	return points

func stretch(points: PackedVector3Array, red_limit: float) -> Vector2:
	var largest := 1.0
	var flagged := 0
	for i in range(0, indices.size(), 3):
		var ratio := triangle_stretch(points, i)
		largest = maxf(largest, ratio)
		flagged += int(ratio > red_limit)
	return Vector2(largest, flagged)

func triangle_stretch(points: PackedVector3Array, triangle: int) -> float:
	var largest := 1.0
	for i in 3:
		var a := indices[triangle+i]
		var b := indices[triangle+(i+1)%3]
		var length := vertices[a].distance_to(vertices[b])
		if length >= 0.008:
			largest = maxf(largest, points[a].distance_to(points[b]) / length)
	return largest

func render(horse: Node3D, eye: Vector3, width: int, height: int,
		points := PackedVector3Array(), red_limit := INF, skin_pose: Array[Transform3D] = []) -> Image:
	if points.is_empty():
		points = deform(horse)
	var forward := eye.normalized()
	var right := Vector3.UP.cross(forward).normalized()
	var up := forward.cross(right)
	var scale := height / 2.65
	var center := Vector3(0, 1.14, 0)
	var image := Image.create(width, height, false, Image.FORMAT_RGB8)
	image.fill(SKY)
	var depth := PackedFloat32Array()
	depth.resize(width * height)
	depth.fill(-INF)
	for y in height:
		for x in width:
			var screen := Vector2(x - width * 0.5, height * 0.5 - y) / scale
			if absf(forward.y) < 0.001:
				if screen.y <= -center.y:
					image.set_pixel(x, y, GROUND if y % 8 > 0 else GRID)
				continue
			var ray := center + right * screen.x + up * screen.y
			var z := -ray.y / forward.y
			var ground := ray + forward * z
			if ground.length() < 16.0:
				var mark := fposmod(ground.x, 0.5) < 0.018 or fposmod(ground.z + horse.ground_distance, 0.5) < 0.018
				image.set_pixel(x, y, GRID if mark else GROUND)

	var projected := PackedVector3Array()
	var shades := PackedFloat32Array()
	projected.resize(points.size())
	shades.resize(points.size())
	var skin := matrices(horse) if skin_pose.is_empty() else skin_pose
	for i in points.size():
		var point := points[i] - center
		projected[i] = Vector3(width * 0.5 + right.dot(point) * scale,
			height * 0.5 - up.dot(point) * scale, forward.dot(point))
		var normal := Vector3.ZERO
		for slot in range(i * 4, i * 4 + 4):
			normal += (skin[bones[slot]].basis * normals[i]) * weights[slot]
		shades[i] = 0.42 + 0.58 * maxf(0, normal.normalized().dot(LIGHT))

	var tex_size := Vector2(texture.get_size() - Vector2i.ONE)
	for i in range(0, indices.size(), 3):
		var ia := indices[i]
		var ib := indices[i+1]
		var ic := indices[i+2]
		var a := projected[ia]
		var b := projected[ib]
		var c := projected[ic]
		var ab := Vector2(b.x - a.x, b.y - a.y)
		var ac := Vector2(c.x - a.x, c.y - a.y)
		var area := ab.cross(ac)
		if absf(area) < 0.0001:
			continue
		var xmin := maxi(0, floori(minf(a.x, minf(b.x, c.x))))
		var xmax := mini(width - 1, ceili(maxf(a.x, maxf(b.x, c.x))))
		var ymin := maxi(0, floori(minf(a.y, minf(b.y, c.y))))
		var ymax := mini(height - 1, ceili(maxf(a.y, maxf(b.y, c.y))))
		var highlight := red_limit < INF and triangle_stretch(points, i) > red_limit
		for y in range(ymin, ymax + 1):
			for x in range(xmin, xmax + 1):
				var ap := Vector2(x + 0.5 - a.x, y + 0.5 - a.y)
				var wb := ap.cross(ac) / area
				var wc := ab.cross(ap) / area
				var wa := 1.0 - wb - wc
				if minf(wa, minf(wb, wc)) < 0.0:
					continue
				var at := x + width * y
				var z := a.z * wa + b.z * wb + c.z * wc
				if z <= depth[at]:
					continue
				depth[at] = z
				var texel := (uv[ia] * wa + uv[ib] * wb + uv[ic] * wc).clamp(Vector2.ZERO, Vector2.ONE) * tex_size
				var color := texture.get_pixel(roundi(texel.x), roundi(texel.y))
				var shade := shades[ia] * wa + shades[ib] * wb + shades[ic] * wc
				image.set_pixel(x, y, Color("#ff4573") if highlight else color * shade)

	if red_limit == INF:
		for leg in horse.legs:
			var at: Vector3 = leg.actual_toe - center
			var x := roundi(width * 0.5 + right.dot(at) * scale)
			var y := roundi(height * 0.5 - up.dot(at) * scale) + 4
			var color := Color("#7aefbf") if leg.supporting else Color("#ffa66b")
			for dy in range(-2, 3):
				for dx in range(-2, 3):
					if x + dx >= 0 and x + dx < width and y + dy >= 0 and y + dy < height:
						image.set_pixel(x + dx, y + dy, color)
	return image

