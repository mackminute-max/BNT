class_name TrackBuilder
extends RefCounted

const Ground := preload("res://track/track_ground.gd")
const SnowGround := preload("res://track/snow_ground.gdshader")
const Assets := preload("res://venue/venue_assets.gd")
const TILE_PATH := "res://assets/terrain-textures/BNT_Terrain_Starter/terrain/bnt_starter/terrain_"
const GRID_CELL := 32.0
const GATE_POST := 19.0
const GATE_UNDERSIDE := 7.3
const FLAG_WIDTH := 3.6
const FLAG_HEIGHT := 2.4
const CHECK_COLORS := [Color("#ece6d3"), Color("#262834")]
const SURFACE_TILES := {
	"dirt": ["packed_dirt_01", Color.WHITE],
	"gravel": ["loose_gravel_01", Color.WHITE],
	"stone": ["loose_gravel_01", Color(0.67, 0.72, 0.77)],
	"sand": ["packed_dirt_01", Color(1.0, 0.88, 0.56)],
	"mud": ["packed_dirt_01", Color(0.59, 0.43, 0.33)],
}

var settings: TrackSettings
var track: TrackData
var ground: Ground
var road_mesh: ArrayMesh
var road_sections: Array[PackedVector3Array] = []
var deck: Dictionary[int, bool] = {}
var crossing_spans: Dictionary[int, bool] = {}
var overpasses: Dictionary[int, Vector2] = {}
var footbridge_stations := PackedFloat32Array()
var level_crossing_station := -1.0
var overpass_station := -1.0
var minimum_headroom := INF
var indicator_sites: Array[Vector3] = [] # x and z mark the site, y is its exclusion radius

var _footprints: Array[PackedVector2Array] = []
var _neighbors: Array[PackedInt32Array] = []
var _grid: Dictionary[Vector2i, PackedInt32Array] = {}
var _root: Node3D
static var _materials: Dictionary = {}


func build(data: TrackData, options: TrackSettings = null) -> Node3D:
	track = data
	settings = options if options else TrackSettings.new()
	road_sections.clear()
	deck.clear()
	crossing_spans.clear()
	overpasses.clear()
	footbridge_stations.clear()
	level_crossing_station = -1.0
	overpass_station = -1.0
	minimum_headroom = INF
	_footprints.clear()
	_neighbors.clear()
	_grid.clear()
	indicator_sites.clear()
	_root = Node3D.new()
	_root.name = "BuiltTrack"
	if not track.arena.is_empty():
		return _root
	_index_road()
	_find_crossings()
	ground = Ground.new()
	ground.fit(track, settings, deck)
	var grass: Material = settings.ground_material if settings.ground_material else _tile("cold_grass_soil_01")
	if track.frostgate:
		var frost := ShaderMaterial.new()
		frost.shader = SnowGround
		frost.set_shader_parameter("grass_tile", _tile("cold_grass_soil_01").albedo_texture)
		frost.set_shader_parameter("snow_tile", _tile("thin_snow_01").albedo_texture)
		grass = frost
	_add_mesh("Ground", ground.mesh(grass))
	_build_road()
	_build_edges()
	_build_footbridges()
	var kit := VenueKit.get_kit(settings.venue_key if not settings.venue_key.is_empty() else track.venue_key)
	var assets := Assets.new(_root, kit)
	_build_indicator("StartIndicator", track.start_s, assets)
	if not track.closed:
		_build_indicator("FinishIndicator", track.finish_s, assets)
	return _root


func ground_height(p: Vector3) -> float:
	return ground.height_at(_xz(p)) if track.arena.is_empty() else -0.16


func set_stock_footbridge_visible(value: bool) -> void:
	if is_instance_valid(_root):
		for name_: String in ["Footbridges", "FootbridgeRails"]:
			var part := _root.get_node_or_null(name_) as MeshInstance3D
			if part:
				part.visible = value


# Treat every layer of the road as a keep-out, including the underside of bridges.
func scenery_clear(center: Vector2, radius: float, margin: float) -> bool:
	var clearance := radius + margin
	if not track.arena.is_empty():
		for polygon in track.arena_floors:
			if Geometry2D.is_point_in_polygon(center, polygon):
				return false
			for j in polygon.size():
				var edge_point := Geometry2D.get_closest_point_to_segment(center, polygon[j],
					polygon[(j + 1) % polygon.size()])
				if edge_point.distance_squared_to(center) <= clearance * clearance:
					return false
		return true
	var range_ := Vector2.ONE * clearance
	var checked: Dictionary[int, bool] = {}
	for key in _cells(Rect2(center - range_, range_ * 2.0)):
		for i in _grid.get(key, PackedInt32Array()):
			if checked.has(i):
				continue
			checked[i] = true
			var polygon := _footprints[i]
			if Geometry2D.is_point_in_polygon(center, polygon):
				return false
			for j in polygon.size():
				var p := Geometry2D.get_closest_point_to_segment(center, polygon[j], polygon[(j + 1) % 4])
				if p.distance_squared_to(center) <= clearance * clearance:
					return false
	for station in footbridge_stations:
		var p := _xz(track.position(station))
		var span := _xz(track.normal(station)) * (track.width * 0.5 + settings.verge_width + 12.5)
		if Geometry2D.get_closest_point_to_segment(center, p - span, p + span).distance_to(center) <= radius + 3.5:
			return false
	return true


func _index_road() -> void:
	var half := track.width * 0.5
	for i in track.segment_count():
		var j := track.next(i)
		var row := PackedVector3Array([track.edge(i, -half), track.edge(j, -half),
			track.edge(j, half), track.edge(i, half)])
		road_sections.append(row)
		var polygon := PackedVector2Array()
		for p in row:
			polygon.append(_xz(p))
		_footprints.append(polygon)
		var bounds := _bounds(polygon)
		for key in _cells(bounds):
			var list: PackedInt32Array = _grid.get(key, PackedInt32Array())
			list.append(i)
			_grid[key] = list
	for i in track.segment_count():
		var found: Dictionary[int, bool] = {}
		var bounds := _bounds(_footprints[i]).grow(settings.verge_width + 2.0)
		for key in _cells(bounds):
			for j in _grid.get(key, PackedInt32Array()):
				if found.has(j) or not _nonlocal(i, j):
					continue
				if bounds.intersects(_bounds(_footprints[j])):
					found[j] = true
		var sorted := found.keys()
		sorted.sort()
		_neighbors.append(PackedInt32Array(sorted))


func _nonlocal(i: int, j: int) -> bool:
	var distance := absf(track.distances[i] - track.distances[j])
	if track.closed:
		distance = minf(distance, track.path_length - distance)
	return distance > track.width * 0.82


func _find_crossings() -> void:
	deck.assign(track.bridges)
	var half := track.width * 0.5
	for i in track.segment_count():
		var end := track.next(i)
		var a := _xz(track.points[i])
		var b := _xz(track.points[end])
		for j in _neighbors[i]:
			if j <= i:
				continue
			var c := _xz(track.points[j])
			var d := _xz(track.points[track.next(j)])
			var hit: Variant = Geometry2D.segment_intersects_segment(a, b, c, d)
			if hit == null:
				continue
			var f := float((hit - a).length()) / a.distance_to(b)
			var g := float((hit - c).length()) / c.distance_to(d)
			var si := lerpf(track.distances[i], track.end_distance(i), f)
			var sj := lerpf(track.distances[j], track.end_distance(j), g)
			var separation := track.position(si).y - track.position(sj).y
			if absf(separation) < settings.bridge_headroom + settings.deck_depth:
				level_crossing_station = si
				continue
			var upper := i if separation > 0.0 else j
			var station := si if separation > 0.0 else sj
			var sine := absf((b - a).normalized().cross((d - c).normalized()))
			# Carry the deck past the lower road and place supports outside its verge.
			var span := (half + settings.verge_width + 7.0) / maxf(sine, 0.25)
			overpasses[upper] = Vector2(station, sj if separation > 0.0 else si)
			overpass_station = station
			if not track.bridges.has(upper):
				for k in track.segment_count():
					var distance := absf(track.distances[k] - station)
					if track.closed:
						distance = minf(distance, track.path_length - distance)
					if distance <= span:
						deck[k] = true
	# Compute clearance over the entire overlap. On each road triangle the
	# height is planar, so the extreme occurs at a clipped polygon vertex.
	var reach := half + settings.verge_width
	for i in track.segment_count():
		var j := track.next(i)
		var apron := PackedVector2Array([_xz(track.edge(i, -reach)), _xz(track.edge(j, -reach)),
			_xz(track.edge(j, reach)), _xz(track.edge(i, reach))])
		for k in _neighbors[i]:
			var separation := track.points[i].y - track.points[k].y
			if absf(separation) < settings.bridge_headroom:
				if not Geometry2D.intersect_polygons(apron, _footprints[k]).is_empty():
					crossing_spans[i] = true
			elif deck.has(i) and separation > 0.0:
				_measure_headroom(i, k)


func _measure_headroom(upper: int, lower: int) -> void:
	for iu in [0, 2]:
		var u := _road_triangle(upper, iu)
		for il in [0, 2]:
			var l := _road_triangle(lower, il)
			for polygon in Geometry2D.intersect_polygons(_flatten(u), _flatten(l)):
				for p in polygon:
					var gap := _triangle_height(u, p) - settings.deck_depth - _triangle_height(l, p)
					minimum_headroom = minf(minimum_headroom, gap)


func _road_triangle(i: int, half_index: int) -> PackedVector3Array:
	var row := road_sections[i]
	return PackedVector3Array([row[half_index], row[1], row[3]])


func _build_road() -> void:
	var surfaces: Dictionary[String, SurfaceTool] = {}
	for i in track.segment_count():
		var label := track.surfaces[i]
		if not SURFACE_TILES.has(label):
			label = "dirt"
		if not surfaces.has(label):
			var tile: Array = SURFACE_TILES[label]
			surfaces[label] = _surface(settings.road_materials.get(label, _tile(tile[0], tile[1])))
		var row := road_sections[i]
		var half := track.width * 0.5
		var uv := PackedVector2Array([Vector2(-half, track.distances[i]), Vector2(-half, track.end_distance(i)),
			Vector2(half, track.end_distance(i)), Vector2(half, track.distances[i])])
		for k in [0, 2]:
			var triangle := _road_triangle(i, k)
			var uvs := PackedVector2Array([uv[k], uv[1], uv[3]])
			var pieces: Array[PackedVector2Array] = [_flatten(triangle)]
			for j in _neighbors[i]:
				if j >= i or absf(row[0].y - track.points[j].y) >= settings.bridge_headroom:
					continue
				var remainder: Array[PackedVector2Array] = []
				for piece in pieces:
					if Geometry2D.intersect_polygons(piece, _footprints[j]).is_empty():
						remainder.append(piece)
					else:
						remainder.append_array(Geometry2D.clip_polygons(piece, _footprints[j]))
				pieces = remainder
			_emit_pieces(surfaces[label], pieces, triangle, uvs)
	road_mesh = ArrayMesh.new()
	for surface in surfaces.values():
		if not surface.get_aabb().has_surface():
			continue
		surface.commit(road_mesh)
	_add_mesh("Road", road_mesh)


func _emit_pieces(surface: SurfaceTool, pieces: Array[PackedVector2Array], source: PackedVector3Array,
		uv: PackedVector2Array) -> void:
	var a := _xz(source[0])
	var ab := _xz(source[1]) - a
	var ac := _xz(source[2]) - a
	var area := ab.cross(ac)
	if absf(area) < 0.00001:
		return
	for polygon in pieces:
		var corners := Geometry2D.triangulate_polygon(polygon)
		for i in range(0, corners.size(), 3):
			var points := PackedVector3Array()
			var uvs := PackedVector2Array()
			for k in 3:
				var p := polygon[corners[i + k]]
				var w := (p - a).cross(ac) / area
				var v := ab.cross(p - a) / area
				points.append(source[0] + (source[1] - source[0]) * w + (source[2] - source[0]) * v)
				uvs.append(uv[0] + (uv[1] - uv[0]) * w + (uv[2] - uv[0]) * v)
			if (_xz(points[1]) - _xz(points[0])).cross(_xz(points[2]) - _xz(points[0])) < 0.0:
				_triangle(surface, points[0], points[2], points[1], uvs[0], uvs[2], uvs[1])
			else:
				_triangle(surface, points[0], points[1], points[2], uvs[0], uvs[1], uvs[2])


func _build_edges() -> void:
	var shoulder := _surface(settings.verge_material if settings.verge_material else
		_tile("loose_gravel_01", Color("#a19b8b")))
	var skirt := _surface(_solid(Color("#625647"), true))
	var rail := _surface(settings.rail_material if settings.rail_material else _solid(Color("#6d4b31"), true))
	var steel := _surface(_solid(Color("#41464c"), true))
	var half := track.width * 0.5
	for side: float in [-1.0, 1.0]:
		var next_post := 0.0
		for i in track.segment_count():
			var j := track.next(i)
			var a := track.edge(i, half * side)
			var b := track.edge(j, half * side)
			if deck.has(i):
				var drop := Vector3.DOWN * settings.deck_depth
				_quad(skirt, a, b, b + drop, a + drop)
			elif not crossing_spans.has(i):
				var c := track.edge(j, (half + settings.verge_width) * side)
				var d := track.edge(i, (half + settings.verge_width) * side)
				c.y = ground_height(c) + 0.10
				d.y = ground_height(d) + 0.10
				if side > 0.0:
					_quad(shoulder, b, a, d, c)
				else:
					_quad(shoulder, a, b, c, d)
				_quad(skirt, d, c, c + Vector3.DOWN * settings.skirt_depth, d + Vector3.DOWN * settings.skirt_depth)
			if crossing_spans.has(i):
				continue
			var setback := 0.0 if deck.has(i) or deck.has(posmod(i - 1, track.segment_count())) else 0.38
			a += track.normals[i] * side * setback
			setback = 0.0 if deck.has(i) or deck.has(j) else 0.38
			b += track.normals[j] * side * setback
			var height := Vector3.UP * settings.rail_height
			_beam(rail, a + height, b + height, 0.22, 0.17)
			if track.distances[i] >= next_post:
				_beam(rail, a + Vector3.DOWN * 0.2, a + height + Vector3.UP * 0.12, 0.29, 0.29)
				next_post = track.distances[i] + settings.post_spacing
			if deck.has(i):
				_beam(steel, a + Vector3.DOWN * 0.53, b + Vector3.DOWN * 0.53, 0.28, 0.26)
	var next_support := -INF
	var deck_rows := deck.keys()
	deck_rows.sort()
	for i: int in deck_rows:
		var a := road_sections[i]
		var drop := Vector3.DOWN * settings.deck_depth
		_quad(steel, a[3] + drop, a[2] + drop, a[1] + drop, a[0] + drop)
		var previous := i - 1 if not track.closed else posmod(i - 1, track.segment_count())
		if not deck.has(previous) or track.distances[i] >= next_support:
			_support(steel, i)
			next_support = track.distances[i] + 12.0
		if not deck.has(track.next(i)):
			_support(steel, track.next(i))
	for i in ([] if track.closed else [0, track.points.size() - 1]):
		var a := track.edge(i, -half)
		var b := track.edge(i, half)
		var c := b
		var d := a
		c.y = ground_height(b) - settings.skirt_depth
		d.y = ground_height(a) - settings.skirt_depth
		_quad(skirt, a, b, c, d)
	_commit("Shoulders", shoulder)
	_commit("EdgeSkirts", skirt)
	_commit("Rails", rail)
	if not deck.is_empty():
		_commit("BridgeStructure", steel)


func _support(surface: SurfaceTool, row: int) -> void:
	for side: float in [-0.74, 0.74]:
		var top := track.edge(row, track.width * 0.5 * side) - Vector3.UP * settings.deck_depth
		var site := Rect2(_xz(top) - Vector2.ONE * 1.8, Vector2.ONE * 3.6)
		var clear := true
		for cell in _cells(site):
			for other in _grid.get(cell, PackedInt32Array()):
				if _nonlocal(row, other) and _bounds(_footprints[other]).intersects(site):
					clear = false
		var bottom := Vector3(top.x, ground_height(top) - 0.20, top.z)
		if clear and top.y - bottom.y > 0.30:
			_beam(surface, bottom, top, 2.15, 2.15)


func _build_footbridges() -> void:
	if track.footbridges.is_empty():
		return
	var structure := _surface(_solid(Color("#544536"), true))
	var rail := _surface(_solid(Color("#a17a4c"), true))
	var remaining := track.footbridges.duplicate()
	for i in track.points.size():
		var previous := i - 1 if not track.closed else posmod(i - 1, track.points.size())
		if not remaining.has(i) or track.footbridges.has(previous):
			continue
		_place_footbridge(i, remaining, structure, rail)
	# Also handle an optional flag covering the entire loop.
	if not remaining.is_empty():
		_place_footbridge(int(remaining.keys()[0]), remaining, structure, rail)
	_commit("Footbridges", structure)
	_commit("FootbridgeRails", rail)


func _place_footbridge(first: int, remaining: Dictionary, structure: SurfaceTool, rail: SurfaceTool) -> void:
	var last := first
	while remaining.has(last):
		remaining.erase(last)
		var following := last + 1 if not track.closed else track.next(last)
		if not remaining.has(following):
			break
		last = following
	var span := fposmod(track.distances[last] - track.distances[first], track.path_length)
	var s := track.distances[first] + span * 0.5
	footbridge_stations.append(s)
	var center := track.position(s)
	center.y = maxf(track.road_height(s, -track.width * 0.5), track.road_height(s, track.width * 0.5))
	center.y += settings.footbridge_clearance + 0.25
	var left := track.normal(s)
	var along := track.tangent(s)
	var width := track.width * 0.5 + settings.verge_width + 0.85
	_beam(structure, center - left * width, center + left * width, 2.8, 0.50)
	for side: float in [-1.0, 1.0]:
		var run := along * side * 1.26
		var a := center - left * width + run
		var b := center + left * width + run
		var height := Vector3.UP * 1.18
		_beam(rail, a + height, b + height, 0.17, 0.18)
		for index in 9:
			var p := a.lerp(b, index / 8.0)
			_beam(rail, p, p + height, 0.14, 0.14)
		for p in [a, b]:
			var bottom := Vector3(p.x, ground_height(p) - 0.15, p.z)
			_beam(structure, bottom, p, 0.61, 0.61)
		var near := a if side < 0.0 else b
		var bottom_step := near + side * left * 10.0
		bottom_step.y = ground_height(bottom_step) + 0.15
		_beam(structure, bottom_step, near - side * along * 1.26, 1.8, 0.32)


func _build_indicator(label: String, s: float, assets: Assets) -> void:
	s = fposmod(s, track.path_length) if track.closed else clampf(s, 0.0, track.path_length)
	var marker := Node3D.new()
	marker.name = label
	marker.position = track.position(s)
	marker.set_meta("station", s)
	marker.add_to_group("start_finish_indicator")
	_root.add_child(marker)
	if not _build_gantry(marker, s, assets):
		_build_checkered_flags(marker, s)
	var surface := track.surfaces[int(track.section(s).x)]
	if surface in ["stone", "dirt", "gravel"] and not (surface == "dirt" and settings.snowy_dirt):
		_build_checkered_line(marker, s)


func _build_gantry(marker: Node3D, s: float, assets: Assets) -> bool:
	# Use the same slim flag treatment for the joust lane and self-crossing
	# layouts, so their overhead structures read as bridges or tunnels.
	if track.id == "joust" or level_crossing_station >= 0.0 or overpass_station >= 0.0:
		return false
	if track.tangent(s - 4.0).angle_to(track.tangent(s + 4.0)) > 0.087:
		return false
	var center := marker.position
	var normal := track.normal(s)
	var tangent := track.tangent(s)
	var half := track.width * 0.5 + settings.verge_width + 4.0
	var across := normal * (half + 2.0)
	var along := tangent * 3.0
	var footprint := _flatten(PackedVector3Array([center - across - along, center + across - along,
		center + across + along, center - across + along]))
	var peak := center.y
	var checked: Dictionary[int, bool] = {}
	for cell in _cells(_bounds(footprint)):
		for i in _grid.get(cell, PackedInt32Array()):
			if checked.has(i):
				continue
			checked[i] = true
			var overlap := Geometry2D.intersect_polygons(footprint, _footprints[i])
			if overlap.is_empty():
				continue
			if deck.has(i) or crossing_spans.has(i) or _station_gap(s, i) > track.width * 0.82:
				return false
			for p in road_sections[i]:
				peak = maxf(peak, p.y)
	var scale_ := Vector3(half / GATE_POST, 1.0, 1.0)
	var radius := Vector2(1.15 * scale_.x, 1.105).length()
	var sites: Array[Vector3] = []
	var footing := INF
	for side: float in [-1.0, 1.0]:
		var support := center + normal * side * half
		if not scenery_clear(_xz(support), radius, settings.verge_width):
			return false
		sites.append(Vector3(support.x, radius, support.z))
		for x: float in [-1.15, 1.15]:
			for z: float in [-1.105, 1.105]:
				footing = minf(footing, ground_height(support + normal * x * scale_.x + tangent * z) - 0.10)
	var prototype := assets.prototype("ts_gantry", 0)
	if prototype.is_empty() or prototype.placeholder:
		return false
	# Preserve the regional gate proportions unless extra clearance is needed.
	scale_.y = maxf(1.0, (peak + 6.25 - footing) / GATE_UNDERSIDE)
	var front := -tangent
	var pose: Transform3D = Transform3D(Basis(Vector3.UP, atan2(front.x, front.z)).scaled_local(scale_),
		Vector3.UP * (footing - center.y)) * prototype.normalize
	var gate := StaticBody3D.new()
	gate.name = "Gantry"
	gate.set_meta("asset", "ts_gantry")
	gate.set_meta("scene", prototype.scene)
	marker.add_child(gate)
	for part: Dictionary in prototype.parts:
		var mesh := MeshInstance3D.new()
		mesh.mesh = part.mesh
		mesh.transform = pose * part.transform
		gate.add_child(mesh)
	for box: Dictionary in prototype.boxes:
		var transform: Transform3D = pose * box.transform
		var shape := BoxShape3D.new()
		shape.size = box.size * transform.basis.get_scale()
		var collider := CollisionShape3D.new()
		collider.shape = shape
		collider.transform = transform.orthonormalized()
		gate.add_child(collider)
	indicator_sites.append_array(sites)
	return true


func _station_gap(s: float, segment: int) -> float:
	var first := track.distances[segment]
	var last := track.end_distance(segment)
	var gap := maxf(first - s, s - last)
	if track.closed:
		gap = minf(gap, minf(first + track.path_length - s, s + track.path_length - last))
	return maxf(0.0, gap)


func _build_checkered_flags(marker: Node3D, s: float) -> void:
	var center := marker.position
	var normal := track.normal(s)
	var road_top := maxf(track.road_height(s, -track.width * 0.5), track.road_height(s, track.width * 0.5))
	var poles := Node3D.new()
	poles.name = "FlagPoles"
	marker.add_child(poles)
	for side: float in [-1.0, 1.0]:
		var outward := normal * side
		var distance := track.width * 0.5 + settings.verge_width + 1.4
		var foot := center + outward * distance
		var cloth_center := foot + outward * FLAG_WIDTH * 0.5
		# Crossings can put a second road beside the verge. Search sideways
		# along the same start/finish plane until both the pole and flag clear it.
		while (not scenery_clear(_xz(foot), 0.65, settings.verge_width)
				or not scenery_clear(_xz(cloth_center), FLAG_WIDTH * 0.5 + 0.15, 0.0)):
			distance += 0.75
			foot = center + outward * distance
			cloth_center = foot + outward * FLAG_WIDTH * 0.5
		indicator_sites.append(Vector3(cloth_center.x, FLAG_WIDTH * 0.5 + 0.65, cloth_center.z))
		var base := ground_height(foot) - 0.12
		var top := maxf(base + 9.0, road_top + 8.9)
		var bottom := Vector3(foot.x, base, foot.z) - center
		var tip := Vector3(foot.x, top, foot.z) - center
		var post := _surface(_solid(Color("#423631"), true))
		_beam(post, bottom, tip, 0.22, 0.22)
		var fitting := _surface(_solid(Color("#a18047"), true))
		_beam(fitting, bottom, bottom + Vector3.UP * 0.7, 0.68, 0.68)
		_beam(fitting, tip - Vector3.UP * 0.15, tip + Vector3.UP * 0.28, 0.37, 0.37)
		var pole := Node3D.new()
		pole.name = "LeftPole" if side < 0.0 else "RightPole"
		pole.position = bottom
		poles.add_child(pole)
		for part: SurfaceTool in [post, fitting]:
			var mesh := MeshInstance3D.new()
			mesh.mesh = part.commit()
			mesh.position = -bottom
			pole.add_child(mesh)
		var cloth := [_surface(_solid(CHECK_COLORS[0], true)), _surface(_solid(CHECK_COLORS[1], true))]
		for row in 4:
			for column in 6:
				var a := tip - bottom + outward * (FLAG_WIDTH * column / 6.0) - Vector3.UP * (0.22 + FLAG_HEIGHT * row / 4.0)
				var b := a + outward * (FLAG_WIDTH / 6.0)
				a += track.tangent(s) * (0.12 * sin(column * 1.2))
				b += track.tangent(s) * (0.12 * sin((column + 1) * 1.2))
				var drop := Vector3.DOWN * (FLAG_HEIGHT / 4.0)
				_quad(cloth[(row + column) % 2], a, a + drop, b + drop, b)
		var flag := MeshInstance3D.new()
		flag.name = "CheckeredFlag"
		flag.add_to_group("start_finish_flag")
		var mesh := ArrayMesh.new()
		for squares: SurfaceTool in cloth:
			squares.commit(mesh)
		flag.mesh = mesh
		pole.add_child(flag)


func _build_checkered_line(marker: Node3D, s: float) -> void:
	var squares := [_surface(_solid(CHECK_COLORS[0], true)), _surface(_solid(CHECK_COLORS[1], true))]
	var half := track.width * 0.5
	var columns := maxi(2, roundi(track.width / 1.0))
	# Intersect each square with the road in its station/lateral coordinates,
	# then project onto the same two triangles used by the road mesh.
	for center: float in ([s - track.path_length, s, s + track.path_length] if track.closed else [s]):
		var low := maxf(center - 1.0, 0.0)
		var high := minf(center + 1.0, track.path_length)
		if low >= high:
			continue
		for i in range(int(track.section(low).x), track.segment_count()):
			var start := track.distances[i]
			if start >= high:
				break
			var end := track.end_distance(i)
			var corners := PackedVector2Array([Vector2(-half, start), Vector2(-half, end),
				Vector2(half, end), Vector2(half, start)])
			for k in [0, 2]:
				var uv := PackedVector2Array([corners[k], corners[1], corners[3]])
				var road := _road_triangle(i, k)
				for row in 2:
					var a := maxf(low, center - 1.0 + row)
					var b := minf(high, center + row)
					if a >= b:
						continue
					for column in columns:
						var left := lerpf(-half, half, float(column) / columns)
						var right := lerpf(-half, half, float(column + 1) / columns)
						var tile := PackedVector2Array([Vector2(left, a), Vector2(right, a),
							Vector2(right, b), Vector2(left, b)])
						for polygon in Geometry2D.intersect_polygons(tile, uv):
							var vertices := PackedVector3Array()
							var v := uv[1] - uv[0]
							var w := uv[2] - uv[0]
							var area := v.cross(w)
							for point in polygon:
								var d := point - uv[0]
								vertices.append(road[0] + (road[1] - road[0]) * (d.cross(w) / area)
									+ (road[2] - road[0]) * (v.cross(d) / area) - marker.position + Vector3.UP * 0.035)
							var indices := Geometry2D.triangulate_polygon(polygon)
							for j in range(0, indices.size(), 3):
								_triangle(squares[(row + column) % 2], vertices[indices[j]], vertices[indices[j + 1]],
									vertices[indices[j + 2]], Vector2.ZERO, Vector2.ZERO, Vector2.ZERO)
	var paint := MeshInstance3D.new()
	paint.name = "CheckeredLine"
	paint.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mesh := ArrayMesh.new()
	for square: SurfaceTool in squares:
		square.commit(mesh)
	paint.mesh = mesh
	marker.add_child(paint)


static func _xz(p: Vector3) -> Vector2:
	return Vector2(p.x, p.z)


static func _flatten(triangle: PackedVector3Array) -> PackedVector2Array:
	return PackedVector2Array([_xz(triangle[0]), _xz(triangle[1]), _xz(triangle[2])])


static func _bounds(polygon: PackedVector2Array) -> Rect2:
	var bounds := Rect2(polygon[0], Vector2.ZERO)
	for p in polygon:
		bounds = bounds.expand(p)
	return bounds


static func _cells(bounds: Rect2) -> Array[Vector2i]:
	var result: Array[Vector2i] = []
	var lo := Vector2i((bounds.position / GRID_CELL).floor())
	var hi := Vector2i((bounds.end / GRID_CELL).floor())
	for z in range(lo.y, hi.y + 1):
		for x in range(lo.x, hi.x + 1):
			result.append(Vector2i(x, z))
	return result


static func _triangle_height(triangle: PackedVector3Array, p: Vector2) -> float:
	var a := triangle[0]
	var normal := (triangle[1] - a).cross(triangle[2] - a)
	return a.y - (normal.x * (p.x - a.x) + normal.z * (p.y - a.z)) / normal.y


static func _surface(material: Material) -> SurfaceTool:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	surface.set_material(material)
	return surface


static func _triangle(surface: SurfaceTool, a: Vector3, b: Vector3, c: Vector3,
		ua: Vector2, ub: Vector2, uc: Vector2) -> void:
	var normal := (c - a).cross(b - a)
	if normal.length_squared() < 0.0000000001:
		return
	normal = normal.normalized()
	for p in [a, b, c]:
		surface.set_normal(normal)
		surface.set_uv(ua)
		surface.add_vertex(p)
		ua = ub
		ub = uc


static func _quad(surface: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3) -> void:
	_triangle(surface, a, b, c, _xz(a), _xz(b), _xz(c))
	_triangle(surface, c, d, a, _xz(c), _xz(d), _xz(a))


static func _beam(surface: SurfaceTool, a: Vector3, b: Vector3, width: float, depth: float) -> void:
	var along := (b - a).normalized()
	var right := along.cross(Vector3.UP).normalized()
	if right.is_zero_approx():
		right = Vector3.RIGHT
	var up := right.cross(along).normalized() * depth * 0.5
	right *= width * 0.5
	var low := [a - right - up, a + right - up, a + right + up, a - right + up]
	var high := [b - right - up, b + right - up, b + right + up, b - right + up]
	for i in 4:
		var j := (i + 1) % 4
		_quad(surface, low[i], low[j], high[j], high[i])
	_quad(surface, low[3], low[2], low[1], low[0])
	_quad(surface, high[0], high[1], high[2], high[3])


static func _solid(color: Color, two_sided := false) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.91
	if two_sided:
		material.cull_mode = BaseMaterial3D.CULL_DISABLED
	return material


static func _tile(stem: String, tint := Color.WHITE) -> StandardMaterial3D:
	var key := stem + tint.to_html()
	if not _materials.has(key):
		var material := _solid(tint)
		material.albedo_texture = load(TILE_PATH + stem + "_basecolor.png")
		material.roughness_texture = load(TILE_PATH + stem + "_roughness.png")
		material.uv1_scale = Vector3.ONE * 0.5
		material.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		_materials[key] = material
	return _materials[key]


func _commit(label: String, surface: SurfaceTool) -> void:
	if surface.get_aabb().has_surface():
		_add_mesh(label, surface.commit())


func _add_mesh(label: String, mesh: ArrayMesh) -> void:
	var instance := MeshInstance3D.new()
	instance.name = label
	instance.mesh = mesh
	_root.add_child(instance)
