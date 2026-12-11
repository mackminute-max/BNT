extends SceneTree

const DIRECTORY := "res://data/tracks/"


func _initialize() -> void:
	call_deferred("_check_all")


func _check_all() -> void:
	var index: Variant = JSON.parse_string(FileAccess.get_file_as_string(DIRECTORY + "index.json"))
	if not index is Array or index.is_empty():
		printerr("No track index found.")
		quit(1)
		return
	var expected: Dictionary = {}
	for entry in index:
		expected[entry.id] = entry
	var files := DirAccess.get_files_at(DIRECTORY)
	var failures := 0
	var count := 0
	print("%-25s %-5s %10s %10s  %s" % ["Track", "Check", "Build ms", "Headroom", "Details"])
	for file in files:
		if file == "index.json" or not file.ends_with(".json"):
			continue
		var id := file.get_basename()
		var metadata: Dictionary = expected.get(id, {})
		var data := TrackData.from_file(DIRECTORY + file)
		if data == null:
			printerr(id, "  FAIL  invalid packet")
			failures += 1
			continue
		var start := Time.get_ticks_usec()
		var builder := TrackBuilder.new()
		var scene := builder.build(data)
		var ms := (Time.get_ticks_usec() - start) / 1000.0
		var problems := _validate(data, builder, metadata)
		if metadata.get("bridge", false):
			# The live packet omits the exported span annotation.
			data.bridges.clear()
			var inferred := TrackBuilder.new()
			var inferred_scene := inferred.build(data)
			for issue in _validate(data, inferred, metadata):
				problems.append("unannotated: " + issue)
			inferred_scene.free()
		count += 1
		failures += int(not problems.is_empty())
		print("%-25s %-5s %10.1f %10s  %s" % [id, "PASS" if problems.is_empty() else "FAIL", ms,
			"%.2f" % builder.minimum_headroom if is_finite(builder.minimum_headroom) else "—",
			", ".join(problems)])
		scene.free()
		expected.erase(id)
	if not expected.is_empty():
		printerr("Missing track files: ", expected.keys())
		failures += expected.size()
	print("%d built, %d failed" % [count, failures])
	quit(int(failures > 0))


func _validate(data: TrackData, builder: TrackBuilder, metadata: Dictionary) -> PackedStringArray:
	var problems := PackedStringArray()
	var mesh := builder.road_mesh
	var emitted: Array[PackedVector3Array] = []
	for surface in mesh.get_surface_count():
		var vertices: PackedVector3Array = mesh.surface_get_arrays(surface)[Mesh.ARRAY_VERTEX]
		emitted.append(vertices)
		for i in range(0, vertices.size(), 3):
			var a := vertices[i]
			var b := vertices[i + 1]
			var c := vertices[i + 2]
			if not a.is_finite() or not b.is_finite() or not c.is_finite() or (b - a).cross(c - a).length_squared() < 0.0000000001:
				problems.append("invalid emitted triangle")
				break
	if emitted.is_empty():
		problems.append("missing road mesh")
	if data.closed:
		var last := builder.road_sections[-1]
		var first := builder.road_sections[0]
		if not last[1].is_equal_approx(first[0]) or not last[2].is_equal_approx(first[3]):
			problems.append("loop seam")
	var spatial: Dictionary[Vector2i, Array] = {}
	for vertices in emitted:
		for i in range(0, vertices.size(), 3):
			var triangle := PackedVector3Array([vertices[i], vertices[i + 1], vertices[i + 2]])
			var minimum := triangle[0].min(triangle[1]).min(triangle[2])
			var maximum := triangle[0].max(triangle[1]).max(triangle[2])
			for z in range(floori(minimum.z / 16), floori(maximum.z / 16) + 1):
				for x in range(floori(minimum.x / 16), floori(maximum.x / 16) + 1):
					var key := Vector2i(x, z)
					if not spatial.has(key):
						spatial[key] = []
					spatial[key].append(triangle)
	var uncovered := 0
	var terrain_above := 0
	for row in builder.road_sections:
		for along: float in [0.15, 0.5, 0.85]:
			for across: float in [0.02, 0.10, 0.25, 0.5, 0.75, 0.90, 0.98]:
				var p: Vector3
				if along + across <= 1.0:
					p = row[0] + along * (row[1] - row[0]) + across * (row[3] - row[0])
				else:
					p = row[2] + (1.0 - across) * (row[1] - row[2]) + (1.0 - along) * (row[3] - row[2])
				if not _covered(p, spatial):
					uncovered += 1
				if builder.ground_height(p) > p.y + 0.015:
					terrain_above += 1
	if uncovered > 0:
		problems.append("%d uncovered road probes" % uncovered)
	if terrain_above > 0:
		problems.append("%d terrain intrusions" % terrain_above)
	if metadata.get("bridge", false) and (builder.overpasses.is_empty() or not is_finite(builder.minimum_headroom)):
		problems.append("expected overpass missing")
	if is_finite(builder.minimum_headroom) and builder.minimum_headroom < builder.settings.bridge_headroom:
		problems.append("insufficient bridge clearance")
	for crossing in builder.overpasses.values():
		var lower := course_cross_section(data, crossing.y)
		for p in lower:
			var depth := p.y - builder.ground_height(p)
			if depth < -0.015 or depth > 0.65:
				problems.append("ground under bridge does not follow lower road")
				break
	if metadata.get("footbridge", false) and builder.footbridge_stations.is_empty():
		problems.append("expected footbridge missing")
	return problems


func course_cross_section(data: TrackData, station: float) -> PackedVector3Array:
	var points := PackedVector3Array()
	for fraction: float in [-0.40, -0.20, 0.0, 0.20, 0.40]:
		var offset := fraction * data.width
		var p := data.position(station) + data.normal(station) * offset
		p.y = data.road_height(station, offset)
		points.append(p)
	return points


func _covered(p: Vector3, spatial: Dictionary) -> bool:
	var point := Vector2(p.x, p.z)
	var key := Vector2i((point / 16).floor())
	for triangle in spatial.get(key, []):
		var a := Vector2(triangle[0].x, triangle[0].z)
		var ab := Vector2(triangle[1].x, triangle[1].z) - a
		var ac := Vector2(triangle[2].x, triangle[2].z) - a
		var area := ab.cross(ac)
		var u := (point - a).cross(ac) / area
		var v := ab.cross(point - a) / area
		if u >= -0.002 and v >= -0.002 and u + v <= 1.002:
			var y: float = triangle[0].y + (triangle[1].y - triangle[0].y) * u + (triangle[2].y - triangle[0].y) * v
			if absf(y - p.y) < 0.08:
				return true
	return false
