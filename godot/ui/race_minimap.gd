extends Control

const Art = preload("res://ui/hud/art.gd")
const Palette = preload("res://ui/race_theme.gd")
var decorated := false
var finish := Vector2.ZERO
var has_finish := false
var gust := 0.0
var paths: Array[PackedVector2Array] = []
var bounds := Rect2()
var grid := Vector2.ZERO
var player_id: Variant
var markers: Array = []
var colors: Dictionary = {}


func setup(track: Dictionary, course: TrackData, entrants: Dictionary, player: Variant) -> void:
	paths.clear()
	colors.clear()
	markers = []
	gust = 0.0
	has_finish = decorated and course.arena.is_empty() and not course.points.is_empty()
	if has_finish:
		var end := course.position(course.finish_s)
		finish = Vector2(end.x, end.z)
	player_id = player
	grid = Vector2(course.start.x, course.start.z)
	if not course.arena.is_empty():
		paths.assign(course.arena_walls)
	else:
		var columns: Array = track.pointFields
		var x: int = columns.find("x")
		var z: int = columns.find("z")
		var line := PackedVector2Array()
		for point: Array in track.points:
			line.append(Vector2(point[x], point[z]))
		if track.closed and not line.is_empty():
			line.append(line[0])
		paths.append(line)
	var first := true
	for path in paths:
		for p in path:
			bounds = Rect2(p, Vector2.ZERO) if first else bounds.expand(p)
			first = false
	for entrant: Dictionary in entrants.values():
		var paint: Variant = entrant.get("colors")
		colors[entrant.id] = Color.from_string(str(paint.get("p", "")), Palette.BRASS) if paint is Dictionary else Palette.BRASS
	queue_redraw()


func map_point(point: Vector2) -> Vector2:
	var extent := bounds.size.max(Vector2.ONE)
	var space := size - (Vector2(48, 48) if decorated else Vector2(30, 30))
	var ratio := minf(space.x / extent.x, space.y / extent.y)
	return size * 0.5 + (point - bounds.get_center()) * ratio


func _draw() -> void:
	if decorated:
		var frame := StyleBoxFlat.new()
		frame.bg_color = Color("#36190fda")
		frame.border_color = Color("#d3882d")
		frame.set_border_width_all(3)
		frame.set_corner_radius_all(18)
		draw_style_box(frame, Rect2(Vector2.ZERO, size))
	for path in paths:
		var line := PackedVector2Array()
		for p in path:
			line.append(map_point(p))
		if line.size() > 1:
			draw_polyline(line, Color("#221009") if decorated else Color("#6d4738"), 11 if decorated else 10, true)
			draw_polyline(line, Art.CREAM if decorated else Palette.BRASS, 6 if decorated else 4, true)
	if paths.is_empty():
		return
	if decorated:
		_draw_markers()
		return
	draw_circle(map_point(grid), 4, Palette.LIGHT)
	for racer: Dictionary in markers:
		var me: bool = racer.id == player_id
		var point := map_point(Vector2(racer.x, racer.z))
		draw_circle(point, 8 if me else 6, Color("#100b0c"))
		draw_circle(point, 6 if me else 4, Palette.GOLD if me else colors.get(racer.id, Palette.BRASS))
		if racer.wrecked:
			draw_line(point - Vector2(4, 4), point + Vector2(4, 4), Palette.LIGHT, 2)



func _draw_markers() -> void:
	var start_point := map_point(grid)
	if has_finish:
		var flag_point := map_point(finish)
		var flag_offset := Vector2(10, -15) if flag_point.distance_to(start_point) < 16.0 else Vector2(0, -12)
		_marker("Finish", flag_point + flag_offset, 34)
	_marker("Start", start_point, 18)
	for racer: Dictionary in markers:
		if racer.id != player_id:
			_racer(racer)
	for racer: Dictionary in markers:
		if racer.id == player_id:
			_racer(racer)
	if gust != 0.0:
		var at := Vector2(size.x - 26, size.y - 22)
		draw_set_transform(at, PI if gust > 0.0 else 0.0)
		_marker("Gust", Vector2.ZERO, 31)
		draw_set_transform(Vector2.ZERO)


func _racer(racer: Dictionary) -> void:
	var own: bool = racer.id == player_id
	var at := map_point(Vector2(racer.x, racer.z))
	if racer.wrecked:
		if own:
			draw_arc(at, 11, 0, TAU, 24, Art.GOLD, 2.5, true)
		_marker("Wrecked", at, 23)
	elif own:
		draw_arc(at, 11, 0, TAU, 24, Color("#23120c"), 5.0, true)
		draw_arc(at, 11, 0, TAU, 24, Art.GOLD, 2.5, true)
		_marker("Player", at, 22)
	else:
		var paint: Color = colors.get(racer.id, Palette.BRASS)
		draw_circle(at, 7, Color("#23120c"), true, -1, true)
		_marker("Rival", at, 23, paint.lerp(Color.WHITE, 0.24))


func _marker(id: String, at: Vector2, extent: float, tint := Color.WHITE) -> void:
	var box := Rect2(at - Vector2.ONE * extent * 0.5, Vector2.ONE * extent)
	draw_texture_rect(Art.texture("Minimap_" + id), box, false, tint)
