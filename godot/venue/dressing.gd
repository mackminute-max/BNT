class_name VenueDressing
extends Node3D

const Assets := preload("res://venue/venue_assets.gd")
const CAMERA_MARGIN := 4.2
const LOD_CELL := 32.0
const DETAIL_RANGE := 55.0
const DRESSING_RANGE := 380.0
const LOD_MIN_TRIANGLES := 3000
const OVERRIDES := "res://venue/overrides/"

var records: Array[Dictionary] = []
var rejected_overrides: Array[String] = []
var kit: VenueKit
var track: TrackData
var builder: TrackBuilder
var labels_visible := false
var _rng := RandomNumberGenerator.new()
var _assets: Assets
var _center: Vector3
var _occupied: Array[Vector3] = []
var _markers: Node3D
var _rendered: Node3D


func build(course: TrackData, geometry: TrackBuilder, venue: VenueKit, seed_value := 0,
		show_labels := false, overrides := {}, render_geometry := true) -> void:
	track = course
	builder = geometry
	kit = venue
	labels_visible = show_labels
	_assets = Assets.new(self, venue)
	name = "VenueDressing"
	_rng.seed = ("%s|%s|%d" % [track.id, kit.data.key, seed_value]).hash()
	var bounds := AABB(track.points[0], Vector3.ZERO)
	for p in track.points:
		bounds = bounds.expand(p)
	_center = bounds.get_center()
	if track.arena.is_empty():
		_structures()
		_corners()
		_scatter()
	else:
		_arena_exterior(bounds)
	_skyline(bounds)
	var saved := VenueKit.read_json(override_path())
	if not saved.is_empty():
		_apply_overrides(saved)
	if not overrides.is_empty():
		_apply_overrides(overrides)
	if render_geometry:
		_render()


func override_path() -> String:
	var folder := track.id.uri_encode()
	if folder in ["", ".", ".."]:
		folder = "_" + folder
	return OVERRIDES + folder + "/" + kit.data.key + ".json"


func set_labels(value: bool) -> void:
	labels_visible = value
	if _markers:
		_markers.visible = value


func edit(operation: Dictionary) -> bool:
	var previous_errors := rejected_overrides.size()
	_apply_overrides(override_document([operation]))
	if rejected_overrides.size() != previous_errors:
		return false
	if _rendered:
		_rendered.free()
		_markers.free()
		_render()
	return true


func override_document(operations: Array) -> Dictionary:
	return {"format": "bnt-venue-overrides", "version": 1, "track": track.id,
		"style": kit.data.key, "operations": operations}


func _structures() -> void:
	var items: Dictionary = kit.data.trackside
	# Two banks of modules define the entrance without a beam in the chase corridor.
	for side: float in [-1, 1]:
		for offset in [0.0, 4.0, -4.0, 9.0, -9.0, 18.0, -18.0]:
			var station := track.start_s + float(offset)
			if _along("gate:%s" % side, items.gate, station, side, 0.0, 0, 1.0, true):
				break
	if kit.data.nation == "N1":
		_along("paddock-gate", items.gate, track.start_s + 22.0, _outside(track.start_s), 11.0, 1, 1.0, true)
	# Windows with the lowest integrated heading change are tried in order of length.
	var stand_index := 0
	for s: float in _straight_stations():
		var side := _outside(s)
		if not _along("stand:%d" % stand_index, items.stand, s, side, 3.8, 0, 1.0, true):
			continue
		var stand_row: Dictionary = records.back()
		var crowd := _make("crowd:%d" % stand_index, items.crowd, 0, stand_row.position, stand_row.yaw, Vector3.ONE)
		crowd["attached"] = stand_row.key
		records.append(crowd)
		stand_index += 1
		if stand_index >= (5 if kit.data.prestige else 1):
			break
	for i in range(0, mini(14, maxi(4, int(track.path_length / 80.0)))):
		var s := track.start_s + 15.0 + i * 42.0
		if not track.closed and s > track.path_length:
			break
		var side := _outside(s)
		_along("banner:%d" % i, items.flags, s, side, 2.8, 0, 1.0, true)
		if kit.data.density != "wild" and i % 2 == 0:
			@warning_ignore("integer_division")
			_along("fence:%d" % i, items.barrier, s + 11.0, side, 1.8, i / 2, 1.0, true)
	_entry_dressing()


func _entry_dressing() -> void:
	var data := kit.data
	var outside := _outside(track.start_s)
	var id: String = data.landmarks[0]
	if data.density == "urban" and not data.buildings.is_empty():
		id = data.buildings[0]
	if data.cavern and data.density == "wild":
		id = "ih_lava"
	for offset in [14.0, 24.0, 40.0, -10.0]:
		if _along("entry-view", id, track.start_s + offset, -outside, 3.7, 0, 1.38, true):
			break
	if not data.field.is_empty():
		for offset in [35.0, 53.0, 75.0]:
			if _along("farm-plot", data.field, track.start_s + offset, -outside, 5.6, 0, 1.18, true):
				break


func _straight_stations() -> Array:
	var runs: Array[Dictionary] = []
	var start := -1.0
	var result: Array = []
	for s in range(0, int(track.path_length), 5):
		var bend := track.tangent(s - 5.0).angle_to(track.tangent(s + 5.0))
		var segment := int(track.section(s).x)
		var usable := (bend < 0.073 and not builder.crossing_spans.has(segment)
			and not builder.deck.has(segment))
		if usable and start < 0.0:
			start = s
		if start >= 0.0 and (not usable or s + 5 >= track.path_length):
			runs.append({"start": start, "end": float(s), "length": float(s) - start})
			start = -1.0
	if track.closed and runs.size() > 1 and runs[0].start == 0.0 and runs[-1].end >= track.path_length - 5.0:
		var leading: Dictionary = runs.pop_front()
		runs[-1].end = track.path_length + leading.end
		runs[-1].length = runs[-1].end - runs[-1].start
	runs.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.length > b.length)
	for run in runs:
		var mid: float = (run.start + run.end) * 0.5
		result.append(mid)
		for i in range(1, int(run.length / 54.0) + 1):
			result.append(mid - i * 27.0)
			result.append(mid + i * 27.0)
	if result.is_empty():
		result.append(track.start_s + track.path_length * 0.35)
	return result


func _corners() -> void:
	var id: String = kit.data.trackside.post
	for s in range(6, int(track.path_length), 14):
		var before := track.tangent(s - 7.0)
		var after := track.tangent(s + 7.0)
		var bend := before.signed_angle_to(after, Vector3.UP)
		var corner := absf(bend) > 0.092
		var side := signf(bend) if corner else _outside(s)
		_along("post:%d" % s, id, s, side, 0.0, int(corner), 1.0, true)


func _scatter() -> void:
	var data := kit.data
	var urban: bool = data.density == "urban"
	var rural: bool = data.density == "rural"
	var length := minf(track.path_length, 3600.0)
	_zone("landmark", data.landmarks, length, 73.0 if urban else 110.0, 13.0, 29.0, 1.08, 1.58)
	_zone("building", data.buildings, length, 26.0 if urban else 79.0 if rural else 215.0,
		4.0 if urban else 11.0, 11.0 if urban else 25.0, 0.92, 1.25)
	_zone("near", data.props, length, 22.0 if urban or rural else 33.0, 2.2, 8.2, 0.8, 1.18)
	_zone("rock", data.rocks, length, 63.0 if urban else 41.0, 7.0, 40.0, 0.63, 1.43)
	_zone("grove", data.vegetation, length, 15.0 / maxf(0.2, data.tree_density),
		6.0, 56.0, 0.74, 1.62)


func _zone(zone: String, ids: Array, length: float, spacing: float, near: float, far: float,
		minimum_scale: float, maximum_scale: float) -> void:
	if ids.is_empty():
		return
	var count := maxi(ids.size(), int(length / spacing))
	for i in count:
		var id: String = ids[i % ids.size()]
		# An ID's first appearance and each retry keep their own stable logical slot.
		var variant := _rng.randi_range(0, 5)
		if id == "nr_gate":
			variant = 1
		for attempt in 5:
			var s := (i + _rng.randf_range(0.18, 0.82)) * track.path_length / count
			var side := -1.0 if _rng.randf() < 0.5 else 1.0
			var scales := _rng.randf_range(minimum_scale, maximum_scale)
			if _along("%s:%d" % [zone, i], id, s, side, _rng.randf_range(near, far), variant, scales,
					zone in ["building", "landmark"] or id in ["ts_barrier", "ts_banner_pole"]):
				break


func _along(key: String, id: String, s: float, side: float, setback: float, variant: int,
		scale_factor: float, face_road: bool) -> bool:
	s = fposmod(s, track.path_length) if track.closed else clampf(s, 0.0, track.path_length)
	var section := int(track.section(s).x)
	if builder.crossing_spans.has(section) or (builder.deck.has(section) and setback < 8.0):
		return false
	var normal := track.normal(s) * side
	var yaw := atan2(-normal.x, -normal.z) if face_road else _rng.randf_range(-PI, PI)
	if key.begins_with("gate:"):
		var front := -track.tangent(s)
		yaw = atan2(front.x, front.z)
	var at := track.position(s)
	var row := _make(key, id, variant, at, yaw, Vector3.ONE * scale_factor)
	if row.is_empty():
		return false
	at += normal * (track.width * 0.5 + CAMERA_MARGIN + float(row.radius) + setback + 0.3)
	return _seat(row, at)


func _outside(s: float) -> float:
	return 1.0 if (track.position(s) - _center).dot(track.normal(s)) >= 0.0 else -1.0


func _arena_exterior(bounds: AABB) -> void:
	var items: Array = kit.data.buildings + kit.data.landmarks + kit.data.vegetation + kit.data.props
	items.append(kit.data.trackside.flags)
	for i in 28:
		var angle := TAU * i / 28.0
		var direction := Vector3(cos(angle), 0, sin(angle))
		var id: String = items[i % items.size()]
		var p := _center + direction * (bounds.size * 0.5 + Vector3.ONE * 12.0)
		var row := _make("arena:%d" % i, id, i % 3, p, -angle, Vector3.ONE)
		for step in 8:
			if _seat(row, p + direction * step * 7.0):
				break


func _skyline(bounds: AABB) -> void:
	var cavern: bool = kit.data.cavern
	var count := 22 if cavern else 19
	var padding := 59.0 if cavern else 142.0
	for i in count:
		var a := TAU * i / count
		var direction := Vector3(cos(a), 0, sin(a))
		# Use a looser rectangular ring so long courses retain their background.
		var at := _center + direction * (1.48 + 0.07 * sin(i * 2.2)) * bounds.size * 0.5 + direction * padding
		var radial := _rng.randf_range(0.88, 1.25)
		var stretch := Vector3(radial, _rng.randf_range(0.65, 1.38), radial)
		if cavern:
			stretch *= Vector3(1.8, 1.08, 1.8)
		var row := _make("skyline:%d" % i, kit.data.skyline, i % 3, at, a, stretch)
		if not _seat(row, at, true):
			_seat(row, at + direction * 48.0, true)


func _make(key: String, id: String, variant: int, p: Vector3, yaw: float, scale_: Vector3) -> Dictionary:
	var prototype := _assets.prototype(id, variant)
	if prototype.is_empty():
		return {}
	var bounds: AABB = prototype.bounds
	var radius := Vector2(maxf(absf(bounds.position.x), absf(bounds.end.x)) * scale_.x,
		maxf(absf(bounds.position.z), absf(bounds.end.z)) * scale_.z).length()
	return {"key": key, "asset": id, "variant": variant, "position": p, "yaw": yaw, "scale": scale_,
		"radius": radius, "height": bounds.size.y * scale_.y, "placeholder": prototype.placeholder}


func _clear(row: Dictionary, at: Vector3) -> bool:
	return not row.is_empty() and builder.scenery_clear(Vector2(at.x, at.z), row.radius, CAMERA_MARGIN)


func _seat(row: Dictionary, at: Vector3, background := false) -> bool:
	if not _clear(row, at):
		return false
	var ground_height := builder.ground_height(at)
	var p := Vector2(at.x, at.z)
	var radius: float = row.radius
	if not background:
		for other in _occupied:
			if p.distance_squared_to(Vector2(other.x, other.z)) < pow((radius + other.y) * 0.83, 2):
				return false
		var lower := ground_height
		for axis in [Vector3.RIGHT, Vector3.BACK, Vector3.LEFT, Vector3.FORWARD]:
			lower = minf(lower, builder.ground_height(at + axis * radius * 0.63))
		if ground_height - lower > maxf(0.48, row.height * 0.18):
			return false
		ground_height = lower
		_occupied.append(Vector3(at.x, radius, at.z))
	at.y = ground_height - (0.35 if background else 0.08)
	row.position = at
	records.append(row)
	return true


func _apply_overrides(file: Dictionary) -> void:
	if (file.get("format") != "bnt-venue-overrides" or file.get("version") != 1
			or file.get("track") != track.id or file.get("style") != kit.data.key
			or not file.get("operations") is Array):
		rejected_overrides.append("Invalid override header")
		return
	for value in file.operations:
		if not value is Dictionary:
			rejected_overrides.append("Invalid override row")
			continue
		var key := str(value.get("key", ""))
		var operation := str(value.get("op", ""))
		var index := records.find_custom(func(row: Dictionary) -> bool: return row.key == key)
		if (key.is_empty() or (operation == "add" and index != -1)
				or (operation in ["delete", "move"] and index == -1)):
			rejected_overrides.append("Invalid override key: " + key)
			continue
		if operation == "delete":
			records.remove_at(index)
			records = records.filter(func(row: Dictionary) -> bool: return row.get("attached") != key)
			continue
		var position: Variant = value.get("position")
		var old: Dictionary = records[index] if index != -1 else {}
		if operation not in ["add", "move"] or not position is Array or position.size() != 3:
			rejected_overrides.append("Invalid override transform: " + key)
			continue
		var factor: Variant = value.get("scale", old.get("scale", Vector3.ONE).x)
		var degrees: Variant = value.get("yaw_degrees", rad_to_deg(old.get("yaw", 0.0)))
		if (not [position[0], position[1], position[2], factor, degrees].all(_finite_number)
				or factor < 0.25 or factor > 4.0):
			rejected_overrides.append("Invalid override transform: " + key)
			continue
		var at := Vector3(position[0], position[1], position[2])
		var asset := str(value.get("asset", "")) if operation == "add" else str(old.asset)
		var row := _make(key, asset, int(old.get("variant", 0)), at, deg_to_rad(degrees), Vector3.ONE * float(factor))
		if not _clear(row, at):
			rejected_overrides.append("Unknown asset or unsafe footprint: " + key)
			continue
		if index == -1:
			records.append(row)
		else:
			records[index] = row
			for child in records:
				if child.get("attached") == key:
					child.position = row.position
					child.yaw = row.yaw
					child.scale = row.scale
					child.radius *= row.scale.x / old.scale.x
					child.height *= row.scale.y / old.scale.y


func _finite_number(value: Variant) -> bool:
	return (value is float or value is int) and is_finite(float(value))


func _render() -> void:
	_rendered = Node3D.new()
	add_child(_rendered)
	_markers = Node3D.new()
	add_child(_markers)
	var groups: Dictionary
	var lava_lights := 0
	for row in records:
		var prototype := _assets.prototype(row.asset, row.variant)
		var key: Array = [row.asset, row.variant if prototype.scene.is_empty() else prototype.scene]
		if _uses_lod(row, prototype):
			key.append(_lod_cell(row.position))
		if not groups.has(key):
			groups[key] = []
		groups[key].append(row)
		if kit.data.cavern and row.asset == "ih_lava" and lava_lights < 8:
			var glow := OmniLight3D.new()
			glow.position = row.position + Vector3.UP * 1.65
			glow.light_color = Color("#fa6535")
			glow.light_energy = 1.1
			glow.omni_range = 13.5
			_rendered.add_child(glow)
			lava_lights += 1
		if row.placeholder:
			var label := Label3D.new()
			label.text = row.asset
			label.position = row.position + Vector3.UP * (row.height + 0.36)
			label.font_size = 30
			label.pixel_size = 0.013
			label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
			label.visibility_range_end = 130.0
			_markers.add_child(label)
	for key in groups:
		var rows: Array = groups[key]
		var prototype := _assets.prototype(key[0], rows[0].variant)
		var uses_lod: bool = key.size() == 3
		var origin := _lod_origin(key[2]) if uses_lod else Vector3.ZERO
		for part in prototype.parts:
			var transforms: Array[Transform3D] = []
			for row in rows:
				var basis := Basis(Vector3.UP, row.yaw).scaled_local(row.scale)
				transforms.append(Transform3D(basis, row.position - origin) * prototype.normalize * part.transform)
			if uses_lod:
				_add_batch(part.mesh, transforms, origin, 0.0, DETAIL_RANGE, true)
				_add_batch(Assets.distant_mesh(part.mesh), transforms, origin, DETAIL_RANGE, DRESSING_RANGE, false)
			else:
				_add_batch(part.mesh, transforms, origin, 0.0, 0.0, key[0] != kit.data.skyline)
	set_labels(labels_visible)


func _add_batch(mesh: Mesh, transforms: Array[Transform3D], origin: Vector3,
		near: float, far: float, shadows: bool) -> void:
	var batch := MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.mesh = mesh
	batch.instance_count = transforms.size()
	var bounds := transforms[0] * mesh.get_aabb()
	for i in transforms.size():
		batch.set_instance_transform(i, transforms[i])
		bounds = bounds.merge(transforms[i] * mesh.get_aabb())
	batch.custom_aabb = bounds
	var drawable := MultiMeshInstance3D.new()
	drawable.multimesh = batch
	drawable.position = origin
	drawable.visibility_range_begin = near
	drawable.visibility_range_end = far
	if not shadows:
		drawable.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_rendered.add_child(drawable)


func _uses_lod(row: Dictionary, prototype: Dictionary) -> bool:
	return row.asset != kit.data.skyline and prototype.triangles >= LOD_MIN_TRIANGLES


static func _lod_cell(point: Vector3) -> Vector3i:
	return Vector3i((point / LOD_CELL).floor())


static func _lod_origin(cell: Vector3i) -> Vector3:
	return (Vector3(cell) + Vector3.ONE * 0.5) * LOD_CELL
