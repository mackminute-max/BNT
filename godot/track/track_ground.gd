extends RefCounted

var origin: Vector2
var columns: int
var rows: int
var step: float
var heights := PackedFloat32Array()


func fit(track: TrackData, settings: TrackSettings, deck: Dictionary[int, bool]) -> void:
	step = settings.ground_step
	var lo := Vector2(INF, INF)
	var hi := -lo
	var base := 0.0
	for p in track.points:
		lo = lo.min(Vector2(p.x, p.z))
		hi = hi.max(Vector2(p.x, p.z))
		base += p.y
	base /= track.points.size()
	if is_finite(settings.natural_height):
		base = settings.natural_height
	origin = (lo - Vector2.ONE * (settings.margin + track.width * 0.5)).snappedf(step)
	var extent := hi + Vector2.ONE * (settings.margin + track.width * 0.5) - origin
	columns = ceili(extent.x / step) + 1
	rows = ceili(extent.y / step) + 1
	var count := columns * rows
	heights.resize(count)
	var weights := PackedFloat32Array()
	weights.resize(count)
	var sums := PackedFloat32Array()
	sums.resize(count)
	var influence := PackedFloat32Array()
	influence.resize(count)
	var noise := FastNoiseLite.new()
	noise.seed = 7531
	noise.frequency = 0.027
	for i in track.segment_count():
		if not deck.has(i):
			_accumulate(track, i, settings, weights, sums, influence)
	for z in rows:
		for x in columns:
			var index := z * columns + x
			var p := world(x, z)
			var noise_fade := 1.0 - smoothstep(0.0, 0.84, influence[index])
			var natural := base + settings.noise_height * noise.get_noise_2d(p.x, p.y) * noise_fade
			if weights[index] > 0.0:
				heights[index] = lerpf(natural, sums[index] / weights[index], influence[index])
			else:
				heights[index] = natural
	# Cap all vertices of every grid cell touched by each triangle against its
	# plane. Linear interpolation of that cell then stays below the road too.
	for i in track.segment_count():
		var j := track.next(i)
		var half := track.width * 0.5
		var a := track.edge(i, -half)
		var b := track.edge(j, -half)
		var c := track.edge(i, half)
		var d := track.edge(j, half)
		_cap(a, b, c, settings.road_clearance)
		_cap(c, b, d, settings.road_clearance)


func _accumulate(track: TrackData, i: int, settings: TrackSettings, weights: PackedFloat32Array,
		sums: PackedFloat32Array, influence: PackedFloat32Array) -> void:
	var j := track.next(i)
	var a := Vector2(track.points[i].x, track.points[i].z)
	var b := Vector2(track.points[j].x, track.points[j].z)
	var direction := b - a
	var inverse := 1.0 / maxf(direction.length_squared(), 0.0001)
	var half := track.width * 0.5
	var reach := half + settings.verge_width + settings.blend_distance
	var lo := cell(a.min(b) - Vector2.ONE * reach)
	var hi := cell(a.max(b) + Vector2.ONE * reach)
	var side := Vector2(direction.y, -direction.x).normalized()
	for z in range(lo.y, hi.y + 1):
		for x in range(lo.x, hi.x + 1):
			var shift := world(x, z) - a
			var t := clampf(shift.dot(direction) * inverse, 0.0, 1.0)
			var offset := shift - direction * t
			var distance := offset.length()
			if distance >= reach:
				continue
			var fade := 1.0 - smoothstep(half, reach, distance)
			var lateral := clampf(offset.dot(side), -half, half)
			var bank := lerpf(track.banks[i], track.banks[j], t)
			var grade := lerpf(track.points[i].y, track.points[j].y, t)
			var weight := fade / pow(maxf(1.0, distance - half + 2.0), 2.0)
			var index := z * columns + x
			weights[index] += weight
			sums[index] += (grade + bank * lateral - settings.road_clearance) * weight
			influence[index] = maxf(influence[index], fade)


func _cap(a: Vector3, b: Vector3, c: Vector3, clearance: float) -> void:
	var pa := Vector2(a.x, a.z)
	var pb := Vector2(b.x, b.z)
	var pc := Vector2(c.x, c.z)
	var plane := (b - a).cross(c - a)
	if absf(plane.y) < 0.00001:
		return
	var radius := Vector2.ONE * step * 0.5
	var lo := cell(pa.min(pb).min(pc) - radius)
	var hi := cell(pa.max(pb).max(pc) + radius)
	var sign_y := -signf(plane.y)
	var ab := (pb - pa) * sign_y
	var bc := (pc - pb) * sign_y
	var ca := (pa - pc) * sign_y
	var pad_ab := ab.abs().dot(radius)
	var pad_bc := bc.abs().dot(radius)
	var pad_ca := ca.abs().dot(radius)
	for z in range(lo.y, mini(rows - 2, hi.y) + 1):
		for x in range(lo.x, mini(columns - 2, hi.x) + 1):
			var p := world(x, z) + radius
			if ab.cross(p - pa) < -pad_ab or bc.cross(p - pb) < -pad_bc or ca.cross(p - pc) < -pad_ca:
				continue
			for dz in 2:
				for dx in 2:
					var q := world(x + dx, z + dz) - pa
					var y := a.y - (plane.x * q.x + plane.z * q.y) / plane.y - clearance
					var index := (z + dz) * columns + x + dx
					heights[index] = minf(heights[index], y)


func cell(p: Vector2) -> Vector2i:
	var local := (p - origin) / step
	return Vector2i(floori(local.x), floori(local.y)).clamp(Vector2i.ZERO, Vector2i(columns - 1, rows - 1))


func world(x: int, z: int) -> Vector2:
	return origin + Vector2(x, z) * step


func height_at(p: Vector2) -> float:
	var ij := cell(p).min(Vector2i(columns - 2, rows - 2))
	var uv := ((p - world(ij.x, ij.y)) / step).clamp(Vector2.ZERO, Vector2.ONE)
	var i := ij.y * columns + ij.x
	var a := heights[i]
	var b := heights[i + 1]
	var c := heights[i + columns]
	var d := heights[i + columns + 1]
	if uv.x + uv.y <= 1.0:
		return a + uv.x * (b - a) + uv.y * (c - a)
	return d + (1.0 - uv.x) * (c - d) + (1.0 - uv.y) * (b - d)


func mesh(material: Material) -> ArrayMesh:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	surface.set_material(material)
	for z in rows:
		for x in columns:
			var p := world(x, z)
			surface.set_uv(p)
			surface.add_vertex(Vector3(p.x, heights[z * columns + x], p.y))
	for z in rows - 1:
		for x in columns - 1:
			var i := z * columns + x
			for corner: int in [i, i + 1, i + columns, i + columns, i + 1, i + columns + 1]:
				surface.add_index(corner)
	surface.generate_normals()
	return surface.commit()
