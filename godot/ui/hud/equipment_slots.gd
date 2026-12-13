extends "res://ui/hud/art.gd"

const EQUIPMENT: Dictionary = preload("res://ui/equipment.json").data
const SLOT_NAMES := ["Weapon", "Ability", "Supply"]
const ABILITY_ICONS := {"secondwind": "SecondWind", "perfectline": "PerfectLine"}
const KEY_GLYPHS := [["Key_Z", "Key_C"], ["Key_F"], ["Key_H"]]
const PAD_GLYPHS := [["Pad_X", "Pad_B"], ["Pad_Y"], ["Pad_DPadRight"]]

var slots: Array[Dictionary] = [{}, {}, {}]
var selected := 1
var cycle := false
var pad := false
var weapon_peak := 0.0
var supply_peak := 0.0


func reset() -> void:
	selected = 1
	weapon_peak = 0.0
	supply_peak = 0.0


func bind(entrant: Dictionary, racer: Dictionary, armed: bool, joust: bool, abilities: Array,
		index: int, max_uses: int, active_id: String, active_left: float, active_total: float) -> void:
	var weapon := "lance" if joust else str(entrant.get("weapon", ""))
	var ammo := 5 if weapon == "javelin" else (10 if weapon == "crossbow" else 0)
	var cooldown := float(racer.get("swingCooldown", 0))
	weapon_peak = maxf(weapon_peak, cooldown) if cooldown > 0.0 else 0.0
	var lance := float(racer.get("lance", 0.0))
	slots[0] = {"id": weapon if EQUIPMENT.weapons.has(weapon) else "",
		"unavailable": not armed, "spent": ammo > 0 and int(racer.javs) == 0,
		"uses": int(racer.javs) if armed else 0, "max": ammo if armed else 0,
		"left": cooldown if armed else 0.0, "total": weapon_peak,
		"ready": ("COUCHED" if racer.get("couched", false) else "LOWERED") if joust and lance > 0.0 else ""}
	var ability: Dictionary = abilities[index] if not abilities.is_empty() else {}
	var ability_id := str(ability.get("id", ""))
	var uses := int(ability.get("uses", 0))
	var ability_active := not ability_id.is_empty() and active_id == ability_id
	slots[1] = {"id": ability_id if EQUIPMENT.abilities.has(ability_id) else "",
		"unavailable": false, "spent": max_uses > 0 and uses == 0 and not ability_active,
		"uses": uses, "max": max_uses, "tier": int(ability.get("tier", 0)),
		"left": active_left if ability_active else 0.0, "total": active_total}
	var item := str(entrant.get("item", "")) if entrant.get("item") != null else ""
	var supply: Variant = racer.get("supply")
	var left := float(supply.get("left", 0.0)) if supply is Dictionary else 0.0
	supply_peak = maxf(left, supply_peak) if left > 0.0 else 0.0
	var unspent: bool = racer.get("item") != null
	slots[2] = {"id": item if EQUIPMENT.items.has(item) else "", "unavailable": false,
		"spent": not item.is_empty() and not unspent and left <= 0.0, "uses": int(unspent),
		"max": int(not item.is_empty()), "left": left, "total": supply_peak}
	cycle = abilities.size() > 1
	queue_redraw()


func _draw() -> void:
	fit_picture("Plate_Base", Rect2(0, 113, size.x, 125))
	for index in [0, 2, 1]:
		var at := Vector2(size.x * 0.5 + (index - 1) * 147, 95 if index == selected else 102)
		_slot(index, at)
		if cycle and index == 1:
			_prompt(Rect2(at.x + 40, 161, 73, 34), ["Pad_DPadLeft" if pad else "Key_Tab"])


func _slot(index: int, at: Vector2) -> void:
	var slot := slots[index]
	var active := index == selected
	var radius := 80.0 if active else 68.0
	var box := Rect2(at - Vector2.ONE * radius, Vector2.ONE * radius * 2.0)
	if active:
		picture("Frame_Glow_Active", box.grow(12))
	picture("Frame_Backing_Disc", box, Color("#bb5843"))
	var id := str(slot.get("id", ""))
	var name: String = SLOT_NAMES[index]
	var glyph := "Icon_Support_Empty" + name
	if not id.is_empty():
		glyph = "Icon_%s_%s" % [name, ABILITY_ICONS.get(id, id.capitalize()) if index == 1 else id.capitalize()]
	var unavailable: bool = slot.get("unavailable", false)
	fit_picture(glyph, box.grow(-radius * 0.16), Color("#817c78") if unavailable else Color.WHITE)
	if slot.get("spent", false):
		picture("Frame_Spent_Overlay", box)
	picture("Frame_Ring_" + ("Unavailable" if unavailable else ("Selected" if active else "Base")), box)
	var left := float(slot.get("left", 0))
	if left > 0.0:
		picture("Frame_Timer_Track", box, Color("#9f8667"))
		_sweep(box, left / maxf(0.01, slot.total))
	_charges(slot, at, radius, active, left > 0.0)
	if index == 1 and int(slot.get("tier", 0)) > 0:
		for tier in 3:
			picture("Tier_Mark_" + ("Filled" if tier < slot.tier else "Empty"),
				Rect2(at.x - 28 + tier * 19, at.y + radius - 24, 18, 18))
	var glyphs: Array = PAD_GLYPHS[index] if pad else KEY_GLYPHS[index]
	_prompt(Rect2(at.x - radius - 5, 161, 80 if index == 0 else 56, 38), glyphs)
	var status := "%.1fs" % left if left > 0.0 else str(slot.get("ready", ""))
	if not status.is_empty():
		lettering(status, Rect2(at.x - 54, 197, 108, 31), 24, DISPLAY, CREAM,
			HORIZONTAL_ALIGNMENT_CENTER, 5)


func _charges(slot: Dictionary, at: Vector2, radius: float, active: bool, timing: bool) -> void:
	var count := int(slot.get("max", 0))
	for i in count:
		var angle := -PI * 0.5 + (i - (count - 1) * 0.5) * minf(0.31, 2.5 / maxf(1, count - 1))
		var point := at + Vector2.from_angle(angle) * radius * 0.83
		var state := "Empty"
		if i < int(slot.get("uses", 0)):
			state = "Active" if active and timing else "Filled"
		picture("Pip_" + state, Rect2(point - Vector2(7, 7), Vector2(14, 14)))


func _sweep(box: Rect2, fraction: float) -> void:
	var amount := clampf(fraction, 0.0, 1.0)
	var tint := Color("#ffcb5d")
	if amount >= 0.999:
		picture("Frame_Timer_Fill", box, tint)
		return
	# A fan samples the exported ring with its original UVs.
	var points := PackedVector2Array([box.get_center()])
	var uv := PackedVector2Array([Vector2(0.5, 0.5)])
	var steps := maxi(2, ceili(64 * amount))
	for step in range(steps + 1):
		var offset := Vector2.from_angle(-PI * 0.5 + TAU * amount * step / steps) * 0.5
		points.append(box.get_center() + offset * box.size)
		uv.append(Vector2(0.5, 0.5) + offset)
	draw_polygon(points, PackedColorArray([tint]), uv, texture("Frame_Timer_Fill"))


func _prompt(box: Rect2, glyphs: Array) -> void:
	picture("Prompt_Plate", box)
	var w := box.size.x / glyphs.size()
	for index in glyphs.size():
		var key: String = glyphs[index]
		var glyph_box := Rect2(box.position + Vector2(index * w + 2, 2), Vector2(w - 4, box.size.y - 4))
		fit_picture("Glyph_" + key, glyph_box)
