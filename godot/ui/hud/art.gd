extends Control
## Common drawing helpers for the HUD's 1920 x 1080 design units.

const DISPLAY = preload("res://ui/hud/fonts/Bangers-Regular.ttf")
const LABEL = preload("res://ui/hud/fonts/IMFellEnglishSC-Regular.ttf")
const CREAM := Color("#fff2cf")
const GOLD := Color("#ffdc77")
const INK := Color("#20100e")
const DIR := "res://ui/hud/textures/BNT_UI_RaceHUD_"
static var textures: Dictionary = {}


static func texture(id: String) -> Texture2D:
	if not textures.has(id):
		textures[id] = load(DIR + id + "_01.png")
	return textures[id]


func picture(id: String, box: Rect2, tint := Color.WHITE) -> void:
	draw_texture_rect(texture(id), box, false, tint)


func fit_picture(id: String, box: Rect2, tint := Color.WHITE) -> void:
	var image := texture(id)
	var extent := image.get_size()
	var fitted := extent * minf(box.size.x / extent.x, box.size.y / extent.y)
	draw_texture_rect(image, Rect2(box.get_center() - fitted * 0.5, fitted), false, tint)


func reveal(id: String, box: Rect2, fraction: float, tint := Color.WHITE) -> void:
	var amount := clampf(fraction, 0.0, 1.0)
	if amount <= 0.0:
		return
	var image := texture(id)
	draw_texture_rect_region(image, Rect2(box.position, box.size * Vector2(amount, 1)),
		Rect2(Vector2.ZERO, image.get_size() * Vector2(amount, 1)), tint)


func lettering(value: String, box: Rect2, points: int, font: Font = DISPLAY,
		color := CREAM, align := HORIZONTAL_ALIGNMENT_CENTER, outline := 0) -> void:
	var line := TextLine.new()
	line.add_string(value, font, points)
	line.width = maxf(1.0, box.size.x)
	line.alignment = align
	line.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	var at := box.position + Vector2(0, (box.size.y - line.get_size().y) * 0.5)
	if outline > 0:
		line.draw_outline(get_canvas_item(), at, outline, INK)
	line.draw(get_canvas_item(), at, color)


static func nine_slice(control: CanvasItem, id: String, box: Rect2, left: float,
		right: float, top: float, bottom: float) -> void:
	var image := texture(id)
	var extent := image.get_size()
	var source := StyleBoxTexture.new()
	source.texture = image
	source.set_texture_margin(SIDE_LEFT, left)
	source.set_texture_margin(SIDE_RIGHT, right)
	source.set_texture_margin(SIDE_TOP, top)
	source.set_texture_margin(SIDE_BOTTOM, bottom)
	# Canvas margins are half the export pixels. A draw transform preserves the corner proportions.
	RenderingServer.canvas_item_add_set_transform(control.get_canvas_item(),
		Transform2D(0.0, Vector2(0.5, 0.5), 0.0, box.position))
	source.draw(control.get_canvas_item(), Rect2(Vector2.ZERO, box.size * 2.0))
	RenderingServer.canvas_item_add_set_transform(control.get_canvas_item(), Transform2D.IDENTITY)
