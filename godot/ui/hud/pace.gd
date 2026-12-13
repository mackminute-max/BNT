extends "res://ui/hud/art.gd"

const FULL_SCALE_MPS := 40.0
const DIAL := Rect2(0, 0, 476, 238)
const DIAL_PIVOT := Vector2(512, 496) * (476.0 / 1024.0)
const NEEDLE_PIVOT := Vector2(60, 256)
# The rotating hub's opaque pixels reach y=251.58 across the three needle exports.
const DIAL_DRAW_BOTTOM := 252.0
const WHIP_FRAME := Rect2(0, 253, 476, 55)
const SEGMENTS := Rect2(112, 254, 365, 51)
const WHIP_ICON := Rect2(39, 255, 42, 44)
const WHIP_LABEL := Rect2(81, 257, 67, 23)
const WHIP_PROMPT := Rect2(83, 278, 35, 23)
const BOOST_READOUT := Rect2(118, 279, 34, 22)
const MAX_SURGE_TICKS := 10
const BOOST_DURATION := 2.0
# Source pixels at the first segment's left gutter and the pitch of the baked sockets.
const WHIP_SOURCE_WIDTH := 1024.0
const WHIP_FIRST_GUTTER := 125.0
const WHIP_SEGMENT_PITCH := 77.0
const TRACK_CAP_START := WHIP_FIRST_GUTTER + MAX_SURGE_TICKS * WHIP_SEGMENT_PITCH
const FRAME_CAP_START := 895.0

var speed := 0.0
var gait := ""
var pad := false
var surge_count := MAX_SURGE_TICKS
var surge_max := MAX_SURGE_TICKS
var surge_refill := 0.0
var boost_left := 0.0
var press_left := 0.0


func bind(value: float, gait_name: String) -> void:
	speed = value
	gait = gait_name
	queue_redraw()


func set_surge(count: int, max_ticks: int, refill_fraction: float, boost_seconds_left: float) -> void:
	surge_max = clampi(max_ticks, 1, MAX_SURGE_TICKS)
	surge_count = clampi(count, 0, surge_max)
	surge_refill = clampf(refill_fraction, 0.0, 1.0) if surge_count < surge_max else 0.0
	boost_left = clampf(boost_seconds_left, 0.0, BOOST_DURATION)
	queue_redraw()


func whip_pressed() -> void:
	press_left = 0.20
	queue_redraw()


func _process(delta: float) -> void:
	if press_left > 0.0:
		press_left = maxf(0.0, press_left - delta)
		queue_redraw()


func needle_angle() -> float:
	# The right-hand baseline tick is also the over-range stop.
	return PI + PI * clampf(speed / FULL_SCALE_MPS, 0.0, 1.0)


func surge_ready() -> bool:
	return surge_count > 0 and boost_left == 0.0


func surge_fill_end() -> float:
	return WHIP_FIRST_GUTTER + (surge_count + surge_refill) * WHIP_SEGMENT_PITCH


func surge_frame_rect() -> Rect2:
	var removed_width := (MAX_SURGE_TICKS - surge_max) * WHIP_SEGMENT_PITCH * SEGMENTS.size.x / WHIP_SOURCE_WIDTH
	return Rect2(WHIP_FRAME.position, WHIP_FRAME.size - Vector2(removed_width, 0))


func _draw() -> void:
	for layer in ["Back", "Zone_Combined", "Spokes", "Frame", "Ticks"]:
		picture("Speedo_" + layer, DIAL)
	var boost := boost_left > 0.0
	var stop := DIAL_PIVOT + Vector2(204, 0)
	draw_line(stop + Vector2(-4, -10), stop + Vector2(-4, 1), GOLD, 5, true)
	var variant := "Boost" if boost else ("Critical" if speed > FULL_SCALE_MPS else "Std")
	var scale_factor := DIAL.size.x / 1024.0
	draw_set_transform(DIAL_PIVOT, needle_angle(), Vector2.ONE * scale_factor)
	picture("Needle_" + variant, Rect2(-NEEDLE_PIVOT, Vector2(512, 512)))
	draw_set_transform(Vector2.ZERO)
	lettering("%.1f m/s" % speed, Rect2(133, 171, 210, 34), 32, DISPLAY, CREAM,
		HORIZONTAL_ALIGNMENT_CENTER, 6)
	lettering(gait, Rect2(138, 202, 200, 30), 25, LABEL, GOLD, HORIZONTAL_ALIGNMENT_CENTER, 5)
	_whip(boost)


func _whip(boost: bool) -> void:
	var empty := surge_count == 0
	var ready := surge_ready()
	var flashing := press_left > 0.0
	var flash := GOLD if flashing else Color.WHITE
	var removed_width := WHIP_FRAME.size.x - surge_frame_rect().size.x
	draw_style_box(_whip_back(), Rect2(34, 259, 408 - removed_width, 43))
	_shortened_layer("Whip_Track", SEGMENTS, TRACK_CAP_START, removed_width)
	if surge_count > 0 or surge_refill > 0.0:
		var fill := "Whip_Fill_Boost" if boost else "Whip_Fill_Active"
		reveal(fill, SEGMENTS, surge_fill_end() / WHIP_SOURCE_WIDTH, flash)
	_shortened_layer("Whip_Frame", WHIP_FRAME, FRAME_CAP_START, removed_width, flash)
	fit_picture("Icon_Support_WhipExhausted" if empty else "Icon_Support_Whip", WHIP_ICON)
	lettering("SURGE", WHIP_LABEL, 22)
	var prompt_tint := flash if ready or flashing else Color(0.65, 0.65, 0.65, 0.55)
	fit_picture("Glyph_Pad_A" if pad else "Glyph_Key_Space", WHIP_PROMPT, prompt_tint)
	if ready:
		var mark_x := 435.0 - removed_width
		draw_line(Vector2(mark_x, 265), Vector2(mark_x, 295), GOLD, 3, true)
	if boost:
		var sweep_start := Vector2(154, 300)
		var sweep_end := Vector2(430 - removed_width, 300)
		draw_line(sweep_start, sweep_end, Color("#65472b"), 4)
		draw_line(sweep_start, sweep_start.lerp(sweep_end, boost_left / BOOST_DURATION), GOLD, 4)
		lettering("%.1fs" % (ceilf(boost_left * 10.0) / 10.0), BOOST_READOUT, 17, DISPLAY, CREAM,
			HORIZONTAL_ALIGNMENT_CENTER, 2)


func _shortened_layer(id: String, box: Rect2, cap_start: float, removed_width: float,
		tint := Color.WHITE) -> void:
	if removed_width == 0.0:
		picture(id, box, tint)
		return
	var image := texture(id)
	var pitch_scale := box.size.x / WHIP_SOURCE_WIDTH
	var left_source_width := cap_start - removed_width / pitch_scale
	var cap_source_width := WHIP_SOURCE_WIDTH - cap_start
	var seam := box.position.x + left_source_width * pitch_scale
	draw_texture_rect_region(image,
		Rect2(box.position, Vector2(left_source_width * pitch_scale, box.size.y)),
		Rect2(0, 0, left_source_width, image.get_height()), tint)
	draw_texture_rect_region(image,
		Rect2(seam, box.position.y, cap_source_width * pitch_scale, box.size.y),
		Rect2(cap_start, 0, cap_source_width, image.get_height()), tint)


func _whip_back() -> StyleBoxFlat:
	var plate := StyleBoxFlat.new()
	plate.bg_color = INK
	plate.set_corner_radius_all(12)
	return plate
