extends Control
## Plate and icon layer behind the existing labels. The race HUD still owns their lifetimes.

const Art = preload("res://ui/hud/art.gd")
const PLATES := {
	"Banner": "MajorBanner", "SetPieceWarning": "SetPieceWarning", "TurnoutWarning": "TurnoutWarning",
	"HazardDirection": "HazardWarning", "IncidentNotice": "IncidentOutcome", "Opportunity": "Opportunity",
	"RivalProfile": "RivalProfile", "Alert": "GeneralAlert", "Radio": "WBNTCaption",
}

var plate := ""
var icon := ""
var world := false


static func dress(label: Label, styled: bool, plate_id := "", world_art := false) -> void:
	var previous := label.get_node_or_null("HUDArt")
	if previous != null:
		previous.free()
	if not styled:
		label.remove_theme_font_override("font")
		label.remove_theme_stylebox_override("normal")
		label.custom_minimum_size = Vector2.ZERO
		return
	var skin := new()
	skin.name = "HUDArt"
	skin.plate = plate_id
	skin.world = world_art
	skin.mouse_filter = MOUSE_FILTER_IGNORE
	skin.show_behind_parent = true
	label.add_child(skin)
	skin.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	label.add_theme_font_override("font", Art.DISPLAY if plate_id in ["MajorBanner", "Burst"] else Art.LABEL)
	var insets := StyleBoxEmpty.new()
	insets.content_margin_left = 32 if world_art else 120
	insets.content_margin_right = 45 if world_art else 110
	insets.content_margin_top = 2 if world_art else 14
	insets.content_margin_bottom = 2 if world_art else 10
	label.add_theme_stylebox_override("normal", insets)
	if world_art:
		label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		if plate_id == "Name":
			label.custom_minimum_size = Vector2(245, 43)
	else:
		label.custom_minimum_size.y = 108 if plate_id == "MajorBanner" else 62
	label.resized.connect(skin.queue_redraw)


static func set_icon(label: Label, id: String) -> void:
	var skin := label.get_node_or_null("HUDArt")
	if skin != null:
		skin.icon = id
		skin.queue_redraw()


func _draw() -> void:
	if plate == "Burst":
		if not icon.is_empty():
			draw_texture_rect(Art.texture(icon), Rect2(size * 0.5 - Vector2(77, 67), Vector2(154, 134)),
				false, Color(1, 1, 1, 0.9))
		return
	if plate == "Name":
		draw_texture_rect_region(Art.texture("World_RivalNameTag"), Rect2(Vector2.ZERO, size),
			Rect2(221, 57, 581, 141))
		return
	var id := "Message_" + plate
	# Asymmetric ornaments and corner cuts sit in the fixed side margins.
	Art.nine_slice(self, id, Rect2(Vector2.ZERO, size), 214, 214, 52, 42)
	if not icon.is_empty():
		var extent := minf(size.y - 12.0, 54.0)
		draw_texture_rect(Art.texture(icon), Rect2(77, (size.y - extent) * 0.5, extent, extent), false)
