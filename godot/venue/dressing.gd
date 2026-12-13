class_name VenueDressing
extends Node3D

const TorchLights := preload("res://venue/torch_lights.gd")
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
var medium_detail := false
var _rng := RandomNumberGenerator.new()
var _assets: Assets
var _center: Vector3
var _occupied: Array[Vector3] = []
var _stand_obstacles: Array[PackedVector2Array] = []
var _stand_views: Array[PackedVector2Array] = []
var _markers: Node3D
var _rendered: Node3D


func build(course: TrackData, geometry: TrackBuilder, venue: VenueKit, seed_value := 0,
		show_labels := false, overrides := {}, render_geometry := true, use_medium := false) -> void:
	track = course
	builder = geometry
	kit = venue
	labels_visible = show_labels
	medium_detail = use_medium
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
		var time := kit.resolved_time(track.time_of_day)
		if time == "cavern":
			_cavern_roof(bounds)
		if time in ["dusk", "night", "cavern"]:
			var torches := TorchLights.new()
			add_child(torches)
			torches.build(track, builder, time == "cavern")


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
	for site: Vector3 in builder.indicator_sites:
		var bounds := AABB(Vector3(-site.y, 0.0, -site.y), Vector3(site.y * 2.0, 1.0, site.y * 2.0))
		_stand_obstacles.append(_footprint(bounds, Transform3D(Basis.IDENTITY, Vector3(site.x, 0.0, site.z))))
	if items.gate != "ts_gantry":
		for side: float in [-1, 1]:
			for offset in [0.0, 4.0, -4.0, 9.0, -9.0, 18.0, -18.0, 27.0, -27.0]:
				var station := track.start_s + float(offset)
				if _along("gate:%s" % side, items.gate, station, side, 0.0, 0, 1.0, true):
					break
	if kit.data.nation == "N1":
		_along("paddock-gate", items.gate, track.start_s + 22.0, _outside(track.start_s), 11.0, 0, 1.0, true)
	_track_structures()
	# Windows with the lowest integrated heading change are tried in order of length.
	var stand_index := 0
	for s: float in _stand_stations():
		var side := _outside(s)
		var slot: int = {"wild": 0, "rural": 1, "urban": 2}.get(kit.data.density, 1)
		if kit.data.prestige:
			slot = [5, 2, 3, 4, 1][stand_index]
		if not _along("stand:%d" % stand_index, items.stand, s, side, 3.8, slot, 1.0, true):
			if not _along("stand:%d" % stand_index, items.stand, s, side, 3.8, 4, 1.0, true):
				continue
			slot = 4
		var stand_row: Dictionary = records.back()
		var crowd := _make("crowd:%d" % stand_index, items.crowd, slot, stand_row.position, stand_row.yaw, Vector3.ONE)
		crowd["attached"] = stand_row.key
		records.append(crowd)
		if items.stand == "ts_stand_frame":
			var skin := _make("stand-skin:%d" % stand_index, "ts_stand_skin", 0, stand_row.position,
				stand_row.yaw, Vector3.ONE)
			skin["attached"] = stand_row.key
			records.append(skin)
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


func _track_structures() -> void:
	var start := track.start_s
	var quarry := track.id.contains("quarry")
	if quarry or kit.data.cavern:
		var variant := 0 if quarry else (1 if kit.data.density == "urban" else 2)
		for station: float in _straight_stations():
			var separation := absf(station - start)
			if track.closed:
				separation = minf(separation, track.path_length - separation)
			else:
				separation = minf(separation, absf(station - track.finish_s))
			if separation > 65.0 and _span("tunnel-portal", "ts_tunnel", variant, station, 19.4, 8.0, 13.7):
				break
	var width := track.width
	var footbridges: Array[Dictionary] = []
	for i in builder.footbridge_stations.size():
		var s := builder.footbridge_stations[i]
		var p := track.position(s)
		p.y = maxf(track.road_height(s,-width*.5),track.road_height(s,width*.5)) + builder.settings.footbridge_clearance + .58
		var normal := track.normal(s)
		var scale_ := Vector3(1.0, 0.82, (width+2.0*builder.settings.verge_width+1.7)/35.7)
		var approach := normal * 26.1 * scale_.z
		var side_a := builder.ground_height(p+approach)
		var side_b := builder.ground_height(p-approach)
		if absf(side_a-side_b) > .80:
			continue
		scale_.y = (p.y-minf(side_a,side_b)+.10)/7.42
		var row := _make("timber-footbridge:%d" % i, "ts_bridge_timber", 1, p, atan2(normal.x,normal.z), scale_)
		row["track_structure"] = true
		footbridges.append(row)
	if footbridges.size() == builder.footbridge_stations.size():
		records.append_array(footbridges)
	if kit.data.nation in ["N1","N3"]:
		for segment in builder.overpasses:
			var stations: Vector2 = builder.overpasses[segment]
			if track.tangent(stations.x-6.0).angle_to(track.tangent(stations.x+6.0)) > .096:
				continue
			var scale_ := Vector3((width+1.18)/26.8, 1.0, 1.0)
			var p := track.position(stations.x)
			for offset: float in [-6.0,0.0,6.0]:
				p.y = minf(p.y, minf(track.road_height(stations.x+offset,-width*.5),
					track.road_height(stations.x+offset,width*.5)))
			p.y -= .065
			var lower := maxf(track.road_height(stations.y,-width*.5),track.road_height(stations.y,width*.5))
			if p.y - .65 - lower < builder.settings.bridge_headroom:
				continue
			var tangent := track.tangent(stations.x)
			var row := _make("timber-race-span:%d" % segment, "ts_bridge_timber", 0, p,
				atan2(tangent.x,tangent.z), scale_)
			row["track_structure"] = true
			records.append(row)


func _span(key: String, id: String, variant: int, s: float, nominal: float,
		reserve: float, height: float) -> bool:
	s = fposmod(s, track.path_length) if track.closed else clampf(s, 0.0, track.path_length)
	var segment := int(track.section(s).x)
	if builder.deck.has(segment) or builder.crossing_spans.has(segment):
		return false
	if track.tangent(s-6.0).angle_to(track.tangent(s+6.0)) > .087:
		return false
	var p := track.position(s)
	var normal := track.normal(s)
	var front := -track.tangent(s)
	var half := track.width*.5 + builder.settings.verge_width + reserve
	var scale_ := Vector3(half/nominal, 1.0, 1.0)
	var sites: Array[Vector2] = []
	var shoulders: Array[Vector3] = []
	var support_radius := 4.45 * maxf(scale_.x, 1.0)
	var footing := p.y
	for side: float in [-1.0,1.0]:
		var support := p + normal*side*half
		var at := Vector2(support.x,support.z)
		if not builder.scenery_clear(at,support_radius,CAMERA_MARGIN) or not _indicator_clear(at, support_radius):
			return false
		for occupied in _occupied:
			if at.distance_to(Vector2(occupied.x,occupied.z)) < support_radius + occupied.y*.63:
				return false
		if id == "ts_tunnel":
			# Sample both ends of each shoulder to protect neighboring course legs.
			var radius := Vector2(3.6 * scale_.x, 2.8).length()
			for depth: float in [-5.4, 0.0, 5.4]:
				var shoulder := p + normal * side * 27.0 * scale_.x + front * depth
				var footprint := Vector2(shoulder.x, shoulder.z)
				if not builder.scenery_clear(footprint, radius, 0.5) or not _indicator_clear(footprint, radius):
					return false
				for occupied in _occupied:
					if footprint.distance_to(Vector2(occupied.x, occupied.z)) < radius + occupied.y * .63:
						return false
				shoulders.append(Vector3(footprint.x, radius, footprint.y))
		footing = minf(footing,builder.ground_height(support) - .08)
		sites.append(at)
	# Raise the overhead portion when foundations sit below the banked road.
	var peak := maxf(track.road_height(s,-track.width*.5),track.road_height(s,track.width*.5))
	scale_.y = 1.0 + maxf(0.0,peak-footing)/height
	p.y = footing
	var row := _make(key,id,variant,p,atan2(front.x,front.z),scale_)
	if row.is_empty():
		return false
	row["track_structure"] = true
	records.append(row)
	for site in sites:
		_occupied.append(Vector3(site.x,support_radius,site.y))
	_occupied.append_array(shoulders)
	return true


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


func _stand_stations() -> Array:
	var primary := _straight_stations()
	var stations := primary.duplicate()
	for s: float in primary:
		for offset: float in [-12.0, 12.0, -24.0, 24.0]:
			var nearby := s + offset
			if track.tangent(nearby - 5.0).angle_to(track.tangent(nearby + 5.0)) < 0.073:
				stations.append(nearby)
	return stations


func _corners() -> void:
	var id: String = kit.data.trackside.post
	for s in range(6, int(track.path_length), 34 if medium_detail else 26):
		var before := track.tangent(s - 7.0)
		var after := track.tangent(s + 7.0)
		var bend := before.signed_angle_to(after, Vector3.UP)
		var corner := absf(bend) > 0.092
		var side := signf(bend) if corner else _outside(s)
		var variant := int(corner)
		if not corner and (s - 6) % 70 == 0:
			variant = 2
		_along("post:%d" % s, id, s, side, 0.0, variant, 1.0, true)


func _scatter() -> void:
	var data := kit.data
	var urban: bool = data.density == "urban"
	var rural: bool = data.density == "rural"
	var length := track.path_length
	var scenic_length := minf(length, 3600.0)
	var cavern: bool = data.cavern
	var marks := maxi(3, roundi(length / 450.0))
	if cavern:
		marks = maxi(marks, data.landmarks.size())
	_zone("landmark", data.landmarks, marks, 15.0 if cavern else 25.0, 34.0 if cavern else 56.0, 1.08, 1.58)
	_zone("building", data.buildings, maxi(data.buildings.size(), int(scenic_length / (26.0 if urban else 79.0 if rural else 215.0))),
		4.0 if urban else 11.0, 11.0 if urban else 25.0, 0.92, 1.25)
	var feature_spacing := 17.0 if cavern else 26.0
	var features := maxi(data.props.size(), roundi(scenic_length / feature_spacing))
	_zone("near", data.props, features, 2.2, 9.2, 0.8, 1.18)
	if data.nation in ["N2","N3","N4","N7"] and data.density != "wild":
		_zone("stone-crossing", ["ts_bridge_stone"], 1, 13.0, 27.0, 1.0, 1.0)
	var rock_spacing := 22.0 if cavern else (63.0 if urban else 41.0)
	_zone("rock", data.rocks, maxi(data.rocks.size(), int(scenic_length / rock_spacing)), 7.0, 40.0, 0.63, 1.43)
	if cavern:
		_zone("grove", data.vegetation, mini(120, roundi(scenic_length / 15.0)), 7.0, 31.0, 0.65, 1.35)
	else:
		var trees := mini(900, roundi(length / 3.5 * float(data.tree_density)))
		_zone("grove", data.vegetation, trees, 12.0, 143.0, 0.64, 1.42)
	var extras := mini(34, maxi(7, roundi(length / 20.0)))
	_zone("cover", data.props + data.rocks, roundi(extras * (0.58 if medium_detail else 1.0)),
		3.0, 32.0, 0.42, 0.75)


func _zone(zone: String, ids: Array, count: int, near: float, far: float,
		minimum_scale: float, maximum_scale: float) -> void:
	if ids.is_empty():
		return
	for i in count:
		var id: String = ids[i % ids.size()]
		# An ID's first appearance and each retry keep their own stable logical slot.
		var variant := _rng.randi_range(0, 5)
		if id == "nr_gate":
			variant = 0
		elif id == "ts_bridge_stone":
			variant = {"N2": 0, "N3": 0, "N4": 1, "N7": 2}.get(kit.data.nation, 0)
		for attempt in 5:
			var s := (i + _rng.randf_range(0.18, 0.82)) * track.path_length / count
			var side := -1.0 if _rng.randf() < 0.5 else 1.0
			if zone == "landmark" and track.closed:
				side = _outside(s)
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
	elif id == "ts_vergepost" and variant != 0:
		var front := -normal - track.tangent(s)
		yaw = atan2(front.x, front.z)
	var at := track.position(s)
	var row := _make(key, id, variant, at, yaw, Vector3.ONE * scale_factor)
	if row.is_empty():
		return false
	at += normal * (track.width * 0.5 + CAMERA_MARGIN + float(row.radius) + setback + 0.3)
	var is_gate: bool = id == kit.data.trackside.gate
	var is_stand := key.begins_with("stand:")
	if not is_gate and not is_stand:
		return _seat(row, at)
	var bounds: AABB = _assets.prototype(id, variant).bounds
	var pose := Transform3D(Basis(Vector3.UP, yaw).scaled_local(row.scale), at)
	if is_stand:
		var road_edge := track.position(s) + normal * track.width * 0.5
		var depth := at.distance_to(road_edge) / scale_factor
		bounds = AABB(Vector3(bounds.position.x - 0.3, 0.0, 0.0),
			Vector3(bounds.size.x + 0.6, 1.0, depth))
	var footprint := _footprint(bounds, pose)
	var forbidden := _stand_obstacles if is_stand else _stand_views
	for other in forbidden:
		if not Geometry2D.intersect_polygons(footprint, other).is_empty():
			return false
	if not _seat(row, at):
		return false
	var reserved := _stand_views if is_stand else _stand_obstacles
	reserved.append(footprint)
	return true


static func _footprint(bounds: AABB, pose: Transform3D) -> PackedVector2Array:
	var polygon := PackedVector2Array()
	for corner: Vector2 in [Vector2(bounds.position.x, bounds.position.z),
			Vector2(bounds.end.x, bounds.position.z), Vector2(bounds.end.x, bounds.end.z),
			Vector2(bounds.position.x, bounds.end.z)]:
		var p := pose * Vector3(corner.x, 0.0, corner.y)
		polygon.append(Vector2(p.x, p.z))
	return polygon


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


func _cavern_roof(bounds: AABB) -> void:
	var roof := MeshInstance3D.new()
	roof.name = "Rock Ceiling"
	var slab := BoxMesh.new()
	slab.size = Vector3(bounds.size.x + 360.0, 8.0, bounds.size.z + 360.0)
	var basalt := StandardMaterial3D.new()
	basalt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	basalt.albedo_color = Color("#120f15")
	slab.material = basalt
	roof.mesh = slab
	roof.position = Vector3(bounds.get_center().x, bounds.end.y + 47.0, bounds.get_center().z)
	roof.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(roof)


func _make(key: String, id: String, variant: int, p: Vector3, yaw: float, scale_: Vector3) -> Dictionary:
	if id == "ts_gantry":
		return {}
	var prototype := _assets.prototype(id, variant)
	if prototype.is_empty():
		return {}
	var bounds: AABB = prototype.bounds
	var radius := Vector2(maxf(absf(bounds.position.x), absf(bounds.end.x)) * scale_.x,
		maxf(absf(bounds.position.z), absf(bounds.end.z)) * scale_.z).length()
	return {"key": key, "asset": id, "variant": variant, "position": p, "yaw": yaw, "scale": scale_,
		"radius": radius, "height": bounds.size.y * scale_.y, "placeholder": prototype.placeholder}


func _clear(row: Dictionary, at: Vector3) -> bool:
	var centre := Vector2(at.x, at.z)
	return (not row.is_empty() and builder.scenery_clear(centre, row.radius, CAMERA_MARGIN)
		and _indicator_clear(centre, row.radius))


func _indicator_clear(centre: Vector2, radius: float) -> bool:
	for site: Vector3 in builder.indicator_sites:
		if centre.distance_to(Vector2(site.x, site.z)) < radius + site.y:
			return false
	return true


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
		var variant: Variant = old.get("variant", value.get("variant", 0))
		if not _finite_number(variant) or float(variant) != floorf(float(variant)) or variant < 0 or variant > 31:
			rejected_overrides.append("Invalid override variant: " + key)
			continue
		var row := _make(key, asset, int(variant), at, deg_to_rad(degrees), Vector3.ONE * float(factor))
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
	var covered_footbridges := 0
	for row in records:
		var prototype := _assets.prototype(row.asset, row.variant)
		if not prototype.boxes.is_empty():
			_place_collision(row, prototype)
		var key: Array = [row.asset, row.variant if prototype.scene.is_empty() else prototype.scene]
		if _uses_lod(row, prototype):
			key.append(_lod_cell(row.position))
		if not groups.has(key):
			groups[key] = []
		groups[key].append(row)
		if row.asset == "ts_bridge_timber" and row.variant == 1 and row.get("track_structure", false):
			covered_footbridges += 1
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
	builder.set_stock_footbridge_visible(covered_footbridges == 0 or covered_footbridges != builder.footbridge_stations.size())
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


func _place_collision(row: Dictionary, prototype: Dictionary) -> void:
	var body := StaticBody3D.new()
	body.set_meta("venue_record", row.key)
	_rendered.add_child(body)
	var pose := Transform3D(Basis(Vector3.UP, row.yaw).scaled_local(row.scale), row.position)
	for box: Dictionary in prototype.boxes:
		var transform: Transform3D = pose * prototype.normalize * box.transform
		var shape := BoxShape3D.new()
		shape.size = box.size * transform.basis.get_scale()
		var collider := CollisionShape3D.new()
		collider.shape = shape
		collider.transform = transform.orthonormalized()
		body.add_child(collider)
