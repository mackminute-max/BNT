extends "res://ui/hud/art.gd"

const MIN_WIDTH := 550.0
const MAX_WIDTH := 780.0

var heading := ""
var clock := ""


func bind(value: String, time_text: String) -> void:
	if heading == value and clock == time_text:
		return
	heading = value
	clock = time_text
	custom_minimum_size.x = clampf(ceilf(DISPLAY.get_string_size(heading, 0, -1, 42).x
		+ DISPLAY.get_string_size(clock, 0, -1, 42).x + 245.0), MIN_WIDTH, MAX_WIDTH)
	size.x = custom_minimum_size.x
	queue_redraw()


func _draw() -> void:
	var box := Rect2(Vector2.ZERO, size)
	# Preserve the angled ends and wings. The central strip contains plain horizontal borders.
	nine_slice(self, "LapTime_Back", box, 230, 230, 30, 30)
	nine_slice(self, "LapTime_Frame", box, 230, 230, 30, 30)
	var body_width := size.x - 184.0
	var lap_width := minf(DISPLAY.get_string_size(heading, 0, -1, 42).x + 13.0, body_width * 0.56)
	var clock_width := minf(DISPLAY.get_string_size(clock, 0, -1, 42).x + 13.0, body_width - lap_width - 54.0)
	var x := (size.x - lap_width - clock_width - 54.0) * 0.5
	lettering(heading, Rect2(x, 0, lap_width, size.y), 42, DISPLAY, GOLD)
	x += lap_width
	fit_picture("LapTime_Divider", Rect2(x + 5, 22, 12, 25))
	draw_circle(Vector2(x + 25, 34), 3, GOLD, true, -1, true)
	_stopwatch(Vector2(x + 41, 35))
	lettering(clock, Rect2(x + 54, 0, clock_width, size.y), 42)


func _stopwatch(at: Vector2) -> void:
	draw_arc(at, 9, 0, TAU, 22, GOLD, 2.2, true)
	draw_line(at, at + Vector2(4, -5), GOLD, 2.0, true)
	draw_line(at + Vector2(0, -9), at + Vector2(0, -13), GOLD, 2.0, true)
	draw_line(at + Vector2(-4, -13), at + Vector2(4, -13), GOLD, 2.0, true)
