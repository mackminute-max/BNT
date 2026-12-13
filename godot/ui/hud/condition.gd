extends "res://ui/hud/art.gd"

const ICONS := ["Icon_Condition_Wheel", "Icon_Beast_Horse", "Icon_Driver_Velmora"]
const CAUTION := 67.0
const CRITICAL := 33.0

var meters := PackedFloat32Array([100, 100, 100, 100, 100, 100])
var pulse := 0.0


func bind(racer: Dictionary) -> void:
	var beasts: Array = racer.hp.beasts
	meters = PackedFloat32Array([racer.hp.chariot, racer.wear,
		beasts.min() if not beasts.is_empty() else 0.0, racer.endurance, racer.hp.driver, racer.nerve])
	set_process(Array(meters).min() <= CRITICAL)
	queue_redraw()


func _ready() -> void:
	set_process(false)


func _process(delta: float) -> void:
	if is_visible_in_tree():
		pulse = fmod(pulse + delta, 1.0)
		queue_redraw()


func _draw() -> void:
	picture("Condition_Backing", Rect2(12, 13, size.x - 24, size.y - 26))
	picture("Condition_Frame", Rect2(Vector2.ZERO, size))
	for row in 3:
		var y := float(23 + row * 55)
		var x := float(84 - row * 12)
		var critical := minf(meters[row * 2], meters[row * 2 + 1]) <= CRITICAL
		var tint := Color.WHITE.lerp(Color("#ff9861"), 0.5 + 0.5 * sin(pulse * TAU)) if critical else Color.WHITE
		fit_picture(ICONS[row], Rect2(x, y + 1, 47, 47), tint)
		for bar in 2:
			_meter(Rect2(x + 51, y + bar * 21, 172 + row * 20, 19), meters[row * 2 + bar], bar == 0)
		if row < 2:
			picture("Condition_Divider", Rect2(x - 6, y + 45, 269 + row * 12, 8))


func _meter(box: Rect2, value: float, health: bool) -> void:
	var fill := "Fill_Red" if health else "Fill_Green"
	if value <= CRITICAL:
		fill = "Critical"
	elif value <= CAUTION:
		fill = "Caution"
	_layer("Track", box, Rect2(3, 0, 314, 64))
	var tint := Color("#ffc6af") if health and value > CAUTION else Color.WHITE
	var source := Rect2(3, 0, 314, 64)
	if value <= CAUTION:
		source = Rect2(31, 0, 257, 64)
	var inside := box.grow_individual(-6, -2, -6, -2)
	var fraction := clampf(value / 100.0, 0.0, 1.0)
	inside.size.x *= fraction
	source.size.x *= fraction
	if fraction > 0.0:
		_layer(fill, inside, source, tint)
	_layer("Frame", box, Rect2(32, 0, 255, 64))
	# The fixed end symbols identify the two meters even when the state art takes over.
	var at := box.get_center() + Vector2(box.size.x * 0.5 + 11, 0)
	draw_line(at - Vector2(4, 0), at + Vector2(4, 0), CREAM, 2, true)
	if health:
		draw_line(at - Vector2(0, 4), at + Vector2(0, 4), CREAM, 2, true)
	if value <= CRITICAL:
		lettering("!", Rect2(box.end.x - 26, box.position.y - 4, 19, 26), 23,
			DISPLAY, CREAM, HORIZONTAL_ALIGNMENT_CENTER, 4)


func _layer(id: String, box: Rect2, source: Rect2, tint := Color.WHITE) -> void:
	draw_texture_rect_region(texture("Condition_Meter_" + id), box, source, tint)
