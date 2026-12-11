extends Control

const Palette = preload("res://ui/race_theme.gd")
var paths: Array[PackedVector2Array] = []
var bounds := Rect2()
var grid := Vector2.ZERO
var player_id: Variant
var markers: Array = []
var colors: Dictionary = {}


func setup(track: Dictionary, course: TrackData, entrants: Dictionary, player: Variant) -> void:
	paths.clear()
	colors.clear()
	markers.clear()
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
	var space := size - Vector2(30, 30)
	var ratio := minf(space.x / extent.x, space.y / extent.y)
	return size * 0.5 + (point - bounds.get_center()) * ratio


func _draw() -> void:
	for path in paths:
		var line := PackedVector2Array()
		for p in path:
			line.append(map_point(p))
		if line.size() > 1:
			draw_polyline(line, Color("#6d4738"), 10, true)
			draw_polyline(line, Palette.BRASS, 4, true)
	if paths.is_empty():
		return
	draw_circle(map_point(grid), 4, Palette.LIGHT)
	for racer: Dictionary in markers:
		var me: bool = racer.id == player_id
		var point := map_point(Vector2(racer.x, racer.z))
		draw_circle(point, 8 if me else 6, Color("#100b0c"))
		draw_circle(point, 6 if me else 4, Palette.GOLD if me else colors.get(racer.id, Palette.BRASS))
		if racer.wrecked:
			draw_line(point - Vector2(4, 4), point + Vector2(4, 4), Palette.LIGHT, 2)

