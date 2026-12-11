extends RefCounted
## Arena presentation mesh. The server still handles boundaries and contacts.


static func adapt(snapshot: Dictionary, venue: Dictionary, laps: int) -> TrackData:
	var arena: Dictionary = snapshot.arena
	var data := TrackData.new()
	data.title = str(snapshot.name)
	data.id = "arena-" + str(arena.id)
	data.laps = laps
	data.venue_key = VenueKit.snapshot_key(venue)
	data.time_of_day = str(venue.get("timeOfDay", "day"))
	data.arena = arena
	data.surfaces.append(str(arena.terrain))
	if not arena.spawns.is_empty():
		var spawn: Dictionary = arena.spawns[0]
		data.start = Vector3(spawn.u, 0.0, -float(spawn.v))
		data.start_normal = Vector3(sin(float(spawn.a)), 0, cos(float(spawn.a)))
	for shape: Dictionary in arena.get("def", {}).get("areas", []):
		data.arena_floors.append(_shape(shape))
	for path: Dictionary in arena.get("def", {}).get("paths", []):
		for i in range(1, path.pts.size()):
			var a := _xz(path.pts[i - 1])
			var b := _xz(path.pts[i])
			var normal := (b - a).orthogonal().normalized() * float(path.w)
			data.arena_floors.append(PackedVector2Array([a + normal, b + normal, b - normal, a - normal]))
		for p: Array in path.pts:
			data.arena_floors.append(_circle(_xz(p), float(path.w)))
	var outline: Variant = arena.get("outline")
	if outline is Array and not outline.is_empty():
		var outline_points := PackedVector2Array()
		var outline_only := data.arena_floors.is_empty()
		for run: Dictionary in outline:
			var line := PackedVector2Array()
			for p: Dictionary in run.pts:
				line.append(Vector2(p.u, -float(p.v)))
			if line.size() < 2:
				continue
			outline_points.append_array(line)
			if run.closed and line.size() > 2:
				if outline_only:
					data.arena_floors.append(line.duplicate())
				line.append(line[0])
			data.arena_walls.append(line)
		if data.arena_floors.is_empty() and outline_points.size() >= 3:
			# Some outlines provide separate wall runs with no closed polygon.
			var hull := Geometry2D.convex_hull(outline_points)
			data.arena_floors.append(hull.slice(0, hull.size() - 1))
	else:
		# The current companion serializes def but omits its function-valued outline.
		for i in data.arena_floors.size():
			var polygon := data.arena_floors[i]
			var edge := polygon.duplicate()
			edge.append(edge[0])
			var runs: Array[PackedVector2Array] = [edge]
			for j in data.arena_floors.size():
				if j == i:
					continue
				var clipped: Array[PackedVector2Array] = []
				for line in runs:
					clipped.append_array(Geometry2D.clip_polyline_with_polygon(line, data.arena_floors[j]))
				runs = clipped
			data.arena_walls.append_array(runs)
	for polygon in data.arena_floors:
		for p in polygon:
			data.points.append(Vector3(p.x, 0, p.y))
	if data.points.is_empty():
		return null
	return data


static func build(data: TrackData, settings: TrackSettings) -> Node3D:
	var root := Node3D.new()
	root.name = "BuiltArena"
	var grounds := TrackBuilder._surface(settings.ground_material)
	var bounds := Rect2(Vector2(data.points[0].x, data.points[0].z), Vector2.ZERO)
	for p in data.points:
		bounds = bounds.expand(Vector2(p.x, p.z))
	bounds = bounds.grow(420.0)
	_floor(grounds, PackedVector2Array([bounds.position, Vector2(bounds.end.x, bounds.position.y),
		bounds.end, Vector2(bounds.position.x, bounds.end.y)]), -0.16)
	_add(root, "Ground", grounds)

	var floor_mesh := TrackBuilder._surface(settings.road_materials.get(data.surfaces[0],
		settings.road_materials.get("dirt", TrackBuilder._solid(Color("#9b7756"), true))))
	for polygon in data.arena_floors:
		_floor(floor_mesh, polygon, -0.02)
	_add(root, "ArenaFloor", floor_mesh)

	var walls := TrackBuilder._surface(settings.rail_material)
	for run in data.arena_walls:
		_wall(walls, run, 2.6)
	var obstacles: Array = data.arena.get("def", {}).get("obstacles", [])
	for shape: Dictionary in obstacles:
		var polygon := _shape(shape)
		polygon.append(polygon[0])
		var height := 3.4 if shape.get("kind", "") == "pillar" else 1.7
		_wall(walls, polygon, height)
		_floor(walls, polygon.slice(0, polygon.size() - 1), height)
	_add(root, "ArenaWalls", walls)
	return root


static func _shape(shape: Dictionary) -> PackedVector2Array:
	var center := Vector2(shape.u, -float(shape.v))
	if shape.t == "c":
		return _circle(center, float(shape.r))
	var half := Vector2(shape.hu, shape.hv)
	var polygon := PackedVector2Array()
	for corner in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
		polygon.append(center + (corner * half).rotated(-float(shape.get("ang", 0))))
	return polygon


static func _circle(center: Vector2, radius: float) -> PackedVector2Array:
	var polygon := PackedVector2Array()
	var count := maxi(20, ceili(TAU * radius / 2.0))
	for i in count:
		polygon.append(center + Vector2.from_angle(TAU * i / count) * radius)
	return polygon


static func _xz(uv: Array) -> Vector2:
	return Vector2(uv[0], -float(uv[1]))


static func _floor(surface: SurfaceTool, polygon: PackedVector2Array, y: float) -> void:
	var indices := Geometry2D.triangulate_polygon(polygon)
	for i in range(0, indices.size(), 3):
		var a := polygon[indices[i]]
		var b := polygon[indices[i + 1]]
		var c := polygon[indices[i + 2]]
		if (b - a).cross(c - a) < 0.0:
			var swap := b
			b = c
			c = swap
		TrackBuilder._triangle(surface, Vector3(a.x, y, a.y), Vector3(b.x, y, b.y),
			Vector3(c.x, y, c.y), a, b, c)


static func _wall(surface: SurfaceTool, line: PackedVector2Array, height: float) -> void:
	for i in range(1, line.size()):
		var a := Vector3(line[i - 1].x, -0.15, line[i - 1].y)
		var b := Vector3(line[i].x, -0.15, line[i].y)
		TrackBuilder._beam(surface, a + Vector3.UP * (height + 0.15) * 0.5, b + Vector3.UP * (height + 0.15) * 0.5, 0.55, height + 0.15)


static func _add(root: Node3D, label: String, surface: SurfaceTool) -> void:
	var node := MeshInstance3D.new()
	node.name = label
	node.mesh = surface.commit()
	root.add_child(node)
