class_name TrackData
extends RefCounted

var title: String
var id: String
var venue_key := "classic"
var time_of_day := "day"
var arena: Dictionary
var arena_floors: Array[PackedVector2Array] = []
var arena_walls: Array[PackedVector2Array] = []
var laps: int
var length: float
var width: float
var closed: bool
var start: Vector3
var start_normal: Vector3
var start_bank: float
var start_s: float
var finish_s: float
var path_length: float
var points := PackedVector3Array()
var normals := PackedVector3Array()
var banks := PackedFloat32Array()
var distances := PackedFloat32Array()
var surfaces := PackedStringArray()
var bridges: Dictionary[int, bool] = {}
var footbridges: Dictionary[int, bool] = {}
var frostgate: bool
var imported_gate: bool
var painted_gate: bool
var painted_model_gate: bool
var authored_scenery: bool
static var catalog_ids: Dictionary


static func from_file(path: String) -> TrackData:
	var packet: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	return from_packet(packet) if packet is Dictionary else null


static func from_packet(packet: Dictionary) -> TrackData:
	var samples: Array = packet.get("points", [])
	var start_row: Array = packet.get("start", [])
	if samples.size() < 2 or start_row.size() < 6 or float(packet.get("width", 0)) <= 0.0:
		return null
	var track := TrackData.new()
	track.title = str(packet.get("name", "Course"))
	track.id = str(packet.get("id", _id_from_title(track.title)))
	var style := str(packet.get("venueStyle", "")).strip_edges()
	var nation := str(packet.get("venue", "classic"))
	var setting := str(packet.get("setting", "wild"))
	track.venue_key = style if not style.is_empty() else "%s-%s" % [nation, setting]
	if track.venue_key.begins_with("N"):
		track.venue_key = track.venue_key.replace("/", "-").replace(" ", "-").replace("_", "-")
	track.time_of_day = VenueKit.snapshot_time(packet)
	track.laps = int(packet.get("laps", 1))
	track.length = float(packet.get("length", 0.0))
	track.width = float(packet.width)
	track.closed = bool(packet.get("closed", true))
	track.frostgate = track.closed and packet.get("venueStyle", "") == "frostgate"
	track.imported_gate = bool(packet.get("importedGate", false))
	track.painted_gate = bool(packet.get("paintedGate", false))
	track.painted_model_gate = bool(packet.get("paintedModelGate", false))
	track.authored_scenery = bool(packet.get("authoredScenery", false))
	var terrain: Array = packet.get("terrain", [])
	for i in samples.size():
		var row: Array = samples[i]
		if row.size() < 6:
			return null
		var p := _position(row)
		var n := _normal(row)
		var b := float(row[5])
		if not p.is_finite() or not n.is_finite() or n.is_zero_approx() or not is_finite(b):
			return null
		track.points.append(p)
		track.normals.append(n)
		track.banks.append(b)
		track.surfaces.append(str(terrain[i]) if i < terrain.size() else "dirt")
		if i > 0:
			track.path_length += _xz(p).distance_to(_xz(track.points[i - 1]))
		track.distances.append(track.path_length)
	if track.closed:
		track.path_length += _xz(track.points[-1]).distance_to(_xz(track.points[0]))
	if track.path_length <= 0.0:
		return null
	for i in packet.get("bridge", []):
		if int(i) >= 0 and int(i) < track.segment_count():
			track.bridges[int(i)] = true
	for i in packet.get("foot", []):
		if int(i) >= 0 and int(i) < track.points.size():
			track.footbridges[int(i)] = true
	track.start = _position(start_row)
	track.start_normal = _normal(start_row)
	track.start_bank = float(start_row[5])
	track.start_s = track.nearest_point(_xz(track.start)).x
	# Open courses carry samples beyond the scored finish.
	track.finish_s = minf(track.start_s + track.length, track.path_length)
	return track


static func _id_from_title(title_: String) -> String:
	if catalog_ids.is_empty():
		var rows: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/tracks/index.json"))
		if rows is Array:
			for row: Dictionary in rows:
				catalog_ids[row.name] = row.id
	return catalog_ids.get(title_, title_)


static func _xz(p: Vector3) -> Vector2:
	return Vector2(p.x, p.z)


static func _position(row: Array) -> Vector3:
	return Vector3(float(row[0]), float(row[1]), float(row[2]))


static func _normal(row: Array) -> Vector3:
	return Vector3(float(row[3]), 0.0, float(row[4])).normalized()


func segment_count() -> int:
	return points.size() if closed else points.size() - 1


func next(i: int) -> int:
	return (i + 1) % points.size()


func end_distance(i: int) -> float:
	return path_length if next(i) == 0 else distances[i + 1]


func section(s: float) -> Vector2:
	s = fposmod(s, path_length) if closed else clampf(s, 0.0, path_length)
	var i := clampi(distances.bsearch(s, false) - 1, 0, segment_count() - 1)
	return Vector2(i, inverse_lerp(distances[i], end_distance(i), s))


func position(s: float) -> Vector3:
	var section_at := section(s)
	var i := int(section_at.x)
	return points[i].lerp(points[next(i)], section_at.y)


func normal(s: float) -> Vector3:
	var section_at := section(s)
	var i := int(section_at.x)
	return normals[i].lerp(normals[next(i)], section_at.y).normalized()


func tangent(s: float) -> Vector3:
	var n := normal(s)
	return Vector3(-n.z, 0.0, n.x)


func grade(s: float) -> float:
	var i := int(section(s).x)
	return (points[next(i)].y - points[i].y) / maxf(0.001, end_distance(i) - distances[i])


func road_height(s: float, lateral: float) -> float:
	var section_at := section(s)
	var i := int(section_at.x)
	return lerpf(edge(i, lateral).y, edge(next(i), lateral).y, section_at.y)


func edge(i: int, lateral: float) -> Vector3:
	return points[i] + normals[i] * lateral + Vector3.UP * banks[i] * lateral


# Returns station, signed lateral offset, and horizontal distance.
func nearest_point(p: Vector2) -> Vector3:
	var best := Vector3(0.0, 0.0, INF)
	for i in segment_count():
		var a := _xz(points[i])
		var b := _xz(points[next(i)])
		var q := Geometry2D.get_closest_point_to_segment(p, a, b)
		var distance := p.distance_to(q)
		if distance < best.z:
			var weight := clampf((q - a).dot(b - a) / maxf(0.00001, a.distance_squared_to(b)), 0.0, 1.0)
			var n := _xz(normals[i].lerp(normals[next(i)], weight)).normalized()
			best = Vector3(lerpf(distances[i], end_distance(i), weight), (p - q).dot(n), distance)
	return best


# Existing Frostgate dressing helpers consume these local geometry rows.
func scenery_samples() -> Array:
	var rows: Array = []
	for i in points.size():
		rows.append(_scenery_row(points[i], normals[i], banks[i]))
	return rows


func scenery_start() -> Array:
	return _scenery_row(start, start_normal, start_bank)


func _scenery_row(p: Vector3, n: Vector3, b: float) -> Array:
	return [p.x, p.y, p.z, n.x, n.z, b]
