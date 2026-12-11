extends RefCounted

const INK := Color("#2b1814")
const PAPER := Color("#efd4a4")
const BRASS := Color("#c69350")
const GOLD := Color("#ffcf67")
const LIGHT := Color("#fff0ce")
const SHADE := Color("#211418ec")


static func box(background: Color, edge: Color, margin: float = 0.0, border: int = 2) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = background
	style.border_color = edge
	style.set_border_width_all(border)
	style.set_content_margin_all(margin)
	return style


static func make() -> Theme:
	var base := Theme.new()
	base.default_font_size = 26
	base.set_color("font_color", "Label", INK)
	for state in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		var colors := {
			"normal": Color("#e7bd77"), "hover": Color("#ffda95"),
			"pressed": Color("#bf8e4d"), "hover_pressed": Color("#bf8e4d"),
			"disabled": Color("#ddcdb3"),
		}
		base.set_stylebox(state, "Button", box(colors[state], Color("#80512a"), 10))
	for state in ["font_color", "font_hover_color", "font_pressed_color", "font_hover_pressed_color", "font_focus_color", "font_disabled_color"]:
		base.set_color(state, "Button", INK)
	base.set_stylebox("focus", "Button", box(Color.TRANSPARENT, Color("#771b21"), 0, 4))
	return base


static func label(value: String, size: int, color := INK) -> Label:
	var result := Label.new()
	result.text = value
	result.add_theme_font_size_override("font_size", size)
	result.add_theme_color_override("font_color", color)
	result.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return result
