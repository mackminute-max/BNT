extends RefCounted
## Converts the v1 snapshot into the same geometry used by the offline track viewer.

const Arena := preload("res://track/arena_geometry.gd")


static func adapt(snapshot: Dictionary, venue: Dictionary, laps: int, preview: bool) -> TrackData:
	if snapshot.has("arena"):
		return Arena.adapt(snapshot, venue, laps)

	var fields: Array = snapshot.pointFields
	var indices: Array[int] = []
	for field in ["s", "x", "y", "z", "nx", "nz", "yLeft", "yRight", "terrain"]:
		indices.append(fields.find(field))
		if indices[-1] < 0:
			return null
	if float(snapshot.width) <= 0 or snapshot.points.size() < 2:
		return null

	var data := TrackData.new()
	data.title = str(snapshot.name)
	data.id = str(snapshot.get("id", TrackData._id_from_title(data.title)))
	data.venue_key = VenueKit.snapshot_key(venue)
	data.time_of_day = str(venue.get("timeOfDay", "day"))
	data.width = float(snapshot.width)
	data.laps = laps
	data.closed = bool(snapshot.closed)
	data.path_length = float(snapshot.length)
	data.length = float(snapshot.lap)
	data.start_s = float(snapshot.startS)
	data.finish_s = float(snapshot.finishS)
	data.frostgate = preview and data.closed
	data.authored_scenery = data.frostgate
	data.painted_model_gate = data.frostgate
	var terrains: Array = snapshot.get("terrains", [])
	var last_distance := -1.0
	var max_index: int = indices.max()
	for row: Array in snapshot.points:
		if row.size() <= max_index:
			return null
		var terrain := int(row[indices[8]])
		var distance := float(row[indices[0]])
		if not is_finite(distance) or distance <= last_distance:
			return null
		last_distance = distance
		data.distances.append(distance)
		data.points.append(Vector3(row[indices[1]], row[indices[2]], row[indices[3]]))
		data.normals.append(Vector3(row[indices[4]], 0.0, row[indices[5]]).normalized())
		data.banks.append((float(row[indices[6]]) - float(row[indices[7]])) / data.width)
		data.surfaces.append(str(terrains[terrain].id) if terrain >= 0 and terrain < terrains.size() else "dirt")
	var section := data.section(data.start_s)
	var i := int(section.x)
	data.start = data.position(data.start_s)
	data.start_normal = data.normal(data.start_s)
	data.start_bank = lerpf(data.banks[i], data.banks[data.next(i)], section.y)
	for segment: Dictionary in snapshot.get("segments", []):
		if not segment.get("bridge", false) and not segment.get("footbridge", false):
			continue
		var start := float(segment.s0)
		var end := start + float(segment.len)
		for j in data.segment_count():
			var overlaps := data.end_distance(j) > start and data.distances[j] < end
			var wraps := data.closed and data.distances[j] < end - data.path_length
			if not overlaps and not wraps:
				continue
			if segment.get("bridge", false):
				data.bridges[j] = true
			if segment.get("footbridge", false):
				data.footbridges[j] = true
	return data
