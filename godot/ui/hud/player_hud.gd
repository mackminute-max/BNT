extends Control

const Art = preload("res://ui/hud/art.gd")
const Standings = preload("res://ui/hud/standings.gd")
const Timing = preload("res://ui/hud/timing.gd")
const Condition = preload("res://ui/hud/condition.gd")
const Equipment = preload("res://ui/hud/equipment_slots.gd")
const Pace = preload("res://ui/hud/pace.gd")
const Minimap = preload("res://ui/race_minimap.gd")
const SAFE := 48.0

var positions := Standings.new()
var timing := Timing.new()
var condition := Condition.new()
var equipment := Equipment.new()
var pace := Pace.new()
var map := Minimap.new()


func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	_add_zone(positions, "Standings", Vector2.ZERO, Vector2(SAFE, SAFE), Vector2(310, 494))
	_add_zone(timing, "LapTime", Vector2(0.5, 0), Vector2(0, SAFE), Vector2(550, 69))
	_add_zone(map, "Minimap", Vector2.RIGHT, Vector2(-SAFE - 329, SAFE), Vector2(329, 219))
	_add_zone(condition, "Condition", Vector2.DOWN, Vector2(SAFE, -SAFE - 218), Vector2(449, 218))
	_add_zone(equipment, "Equipment", Vector2(0.5, 1), Vector2(0, -SAFE - 229), Vector2(533, 229))
	var pace_size := Pace.WHIP_FRAME.end
	_add_zone(pace, "Pace", Vector2.ONE, Vector2(-SAFE, -SAFE) - pace_size, pace_size)
	map.decorated = true
	timing.resized.connect(_center_timing)
	_center_timing()


func _add_zone(zone: Control, id: String, anchor: Vector2, offset: Vector2, extent: Vector2) -> void:
	zone.name = id
	zone.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(zone)
	zone.set_anchors_preset(PRESET_TOP_LEFT)
	zone.anchor_left = anchor.x
	zone.anchor_right = anchor.x
	zone.anchor_top = anchor.y
	zone.anchor_bottom = anchor.y
	zone.offset_left = offset.x - (extent.x * 0.5 if anchor.x == 0.5 else 0.0)
	zone.offset_right = zone.offset_left + extent.x
	zone.offset_top = offset.y
	zone.offset_bottom = offset.y + extent.y


func _center_timing() -> void:
	timing.offset_left = -timing.size.x * 0.5
	timing.offset_right = timing.size.x * 0.5


func setup(ready: Dictionary, course: TrackData, field: Dictionary, id: Variant) -> void:
	positions.event_title = str(ready.get("title", ready.track.get("name", ""))).strip_edges()
	if positions.event_title.is_empty():
		positions.event_title = str(ready.track.get("name", ""))
	positions.field = field
	positions.player_id = id
	positions.order = []
	equipment.reset()
	pace.press_left = 0.0
	pace.set_surge(Pace.MAX_SURGE_TICKS, Pace.MAX_SURGE_TICKS, 0.0, 0.0)
	map.setup(ready.track, course, field, id)
