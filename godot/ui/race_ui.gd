extends CanvasLayer

signal start_requested
signal pause_requested
signal free_camera_requested
signal end_requested
signal continue_requested
signal retry_requested
signal exit_requested
signal click
signal look_effects_changed(enabled: bool)
signal volume_changed(channel: String, value: float)

const Palette = preload("res://ui/race_theme.gd")
const HUD = preload("res://ui/race_hud.gd")
const CREDITS := "res://ui/credits.txt"
const VisualSettings := preload("res://race/visual_settings.gd")
const Sound = preload("res://audio/race_sound.gd")

var hud := HUD.new()
var modal := ColorRect.new()
var sheet: VBoxContainer
var table: VBoxContainer
var status: Label
var continue_button: Button
var retry_button: Button
var buttons: Array[Button] = []
var scroll: ScrollContainer
var screen := ""
var practice := false
var offer_free_camera := false
var pad := false
var ready_data: Dictionary
var show_credits := ""
var volumes := {"Master": 1.0, "Effects": 1.0, "Music": 0.0}


func _ready() -> void:
	volumes = Sound.saved_volumes()
	add_child(hud)
	add_child(modal)
	modal.color = Color("#10090bb5")
	modal.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	modal.theme = Palette.make()
	modal.hide()


func loading() -> void:
	hud.hide()
	form("loading", "Blood and Thunder", "Connecting to the race companion…", 610)


func intro(ready: Dictionary, course: TrackData, config: Dictionary) -> void:
	ready_data = ready
	practice = ready.get("practice") != null
	hud.setup(ready, course)
	var display: Dictionary = config.get("packet", {}).get("display", {})
	var series: Variant = display.get("arcade", {}).get("$venue", {}).get("series")
	hud.set_event_title(str(series) if series else str(display.get("trackName", course.title)))
	var title := str(display.get("raceKind") if display.get("raceKind") else course.title)
	if course.arena.is_empty() == false:
		title = "Arena Death Match"
	if practice:
		title = "%s Practice" % str(ready.practice).capitalize()
	var course_name := str(display.get("trackName") if display.get("trackName") else course.title)
	var format := str(ready.format)
	var detail := "%d %s" % [int(ready.laps), "lap" if int(ready.laps) == 1 else "laps"]
	match String(ready.track.kind):
		"Practice": detail = "Open laps"
		"Arena": detail = "Last Turnout standing"
		"Joust": detail = "Two-Turnout duel"
	form("intro", title, "%s  •  %s\n%s  /  %s" % [course_name,
		ready.venue.get("label", ""), "Joust" if ready.track.kind == "Joust" else format, detail], 820,
		str(series) if series else "Starting field")
	make_table("GRID", "TURNOUT", "DRIVER", "")
	var i := 0
	for entrant: Dictionary in ready.field:
		i += 1
		add_row(str(i), str(entrant.house), str(entrant.name), "YOU" if entrant.player else "", entrant)
	button("To the gate", start_requested.emit)


func inspection() -> void:
	form("inspection", "Gate inspection", "WASD Fly   Q/E Down/Up   Right-drag Look   Wheel Speed   F Frame gate", 1060)
	modal.mouse_filter = Control.MOUSE_FILTER_IGNORE


func set_paused(paused: bool) -> void:
	if paused:
		pause()
	else:
		close()


func pause() -> void:
	form("pause", "Race paused", str(ready_data.get("track", {}).get("name", "")), 610)
	button("Resume", pause_requested.emit)
	if offer_free_camera:
		button("Free camera (F)", free_camera_requested.emit)
	button("Controls", controls)
	button("Sound volumes", sound)
	button("Graphics", graphics)
	button("Credits", credits)
	if practice:
		button("End Practice", end_requested.emit)
	else:
		button("Leave race", confirm_leave)


func graphics() -> void:
	form("graphics", "Graphics", "Detail applies from the next race.", 610)
	var look := button("Look effects   " + ("On" if VisualSettings.look_effects() else "Off"))
	look.pressed.connect(func():
		var enabled := not VisualSettings.look_effects()
		VisualSettings.save("look_effects", enabled)
		look_effects_changed.emit(enabled)
		look.text = "Look effects   " + ("On" if enabled else "Off"))
	var detail := button("Detail   " + ("Medium" if VisualSettings.medium_detail() else "High"))
	detail.pressed.connect(func():
		var medium := not VisualSettings.medium_detail()
		VisualSettings.save("medium_detail", medium)
		detail.text = "Detail   " + ("Medium" if medium else "High"))
	button("Back", pause)


func controls() -> void:
	form("controls", "Race controls", "", 820)
	_small("ACTION                         KEYBOARD                         CONTROLLER")
	for row in [
		"Drive / brake                 W / S                                    RT / LT",
		"Steer                              A / D                                    Left stick",
		"Whip                              Space                                   A",
		"Ram left / right               Q / E                                    LB / RB",
		"Weapon left / right          Z / C                                    X / B",
		"Ability / cycle                  F / Tab                                 Y / D-pad left",
		"Use race supply               H / X                                     D-pad right",
		"Pause                              P or Esc                               View",
	]:
		_small(row)
	button("Back", pause)


func sound() -> void:
	form("sound", "Sound volumes", "Use Left and Right to adjust the selected volume.", 690)
	for channel: String in volumes:
		var row := HBoxContainer.new()
		sheet.add_child(row)
		var adjust := button("", func(): adjust_volume(channel, 0.05), row)
		adjust.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		adjust.set_meta("volume", channel)
		var lower := button("−", func(): adjust_volume(channel, -0.05), row, false)
		var raise := button("+", func(): adjust_volume(channel, 0.05), row, false)
		for arrow in [lower, raise]:
			arrow.custom_minimum_size.x = 54
		volume_label(adjust, channel)
	button("Back", pause)


func adjust_volume(channel: String, change: float) -> void:
	volumes[channel] = clampf(float(volumes[channel]) + change, 0.0, 1.0)
	volume_changed.emit(channel, volumes[channel])
	Sound.save_volumes(volumes)
	for control in buttons:
		if control.get_meta("volume", "") == channel:
			volume_label(control, channel)


func volume_label(control: Button, channel: String) -> void:
	var value := roundi(float(volumes[channel]) * 100)
	control.text = "%s   %s" % [channel, "Off" if value == 0 else "%d%%" % value]


func credits() -> void:
	form("credits", "Credits", "", 850)
	var area := scrolling(530, true)
	var text := Palette.label(FileAccess.get_file_as_string(CREDITS), 24)
	text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	area.add_child(text)
	button("Back", pause)


func confirm_leave() -> void:
	form("leave", "Leave this race?", "The race will not be saved.", 640)
	button("Keep racing", pause)
	button("Leave race", end_requested.emit)


func results(result: Dictionary, entries: Array) -> void:
	hud.hide()
	var withdrawn: bool = result.status == "withdrawn"
	var title := "Race results"
	if withdrawn:
		title = "Turnout withdrawn"
	elif practice:
		title = "Practice complete"
	form("results", title, str(ready_data.get("track", {}).get("name", "")), 830)
	if not entries.is_empty():
		make_table("PLACE", "TURNOUT", "DRIVER", "TIME")
		for entry: Dictionary in entries:
			var entrant: Dictionary = hud.entrants.get(entry.id, {"id": entry.id, "player": false})
			var mark := "—"
			if entry.get("time") != null:
				mark = HUD._time(float(entry.time))
			if entry.get("wrecked", false):
				mark = "Wrecked" if mark == "—" else "Wrecked  " + mark
			add_row(str(int(entry.place)), str(entrant.get("house", "")), str(entrant.get("name", entry.id)), mark, entrant)
	status = _small("Race will not be saved." if withdrawn else "Saving…", 25)
	status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	retry_button = button("Retry save", retry_requested.emit)
	retry_button.hide()
	continue_button = button("Continue to stable", continue_requested.emit)
	continue_button.disabled = not withdrawn
	if withdrawn:
		continue_button.grab_focus()


func save_state(saved: bool, problem := "", can_retry := true) -> void:
	if screen != "results":
		return
	# A failed save is never a dead end: the result is kept on this PC and the stable can open the saved race again.
	var hint := "" if not can_retry else "\nYour result is kept. Retry, or return to the stable and open the saved race again."
	status.text = "Official result saved" if saved else ("Saving…" if problem.is_empty() else problem + hint)
	retry_button.visible = not problem.is_empty() and can_retry
	continue_button.text = "Return to stable" if not problem.is_empty() else "Continue to stable"
	continue_button.disabled = not saved and problem.is_empty()
	if retry_button.visible:
		retry_button.grab_focus()
	elif not continue_button.disabled:
		continue_button.grab_focus()


func form(id: String, title: String, subtitle: String, width: int, heading := "") -> void:
	screen = id
	buttons.clear()
	scroll = null
	modal.mouse_filter = Control.MOUSE_FILTER_STOP
	for content in modal.get_children():
		modal.remove_child(content)
		content.queue_free()
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	modal.add_child(center)
	var frame := PanelContainer.new()
	frame.custom_minimum_size.x = width
	frame.add_theme_stylebox_override("panel", Palette.box(Palette.PAPER, Palette.BRASS, 30, 5))
	center.add_child(frame)
	sheet = VBoxContainer.new()
	sheet.add_theme_constant_override("separation", 10)
	frame.add_child(sheet)
	if not heading.is_empty():
		_small(heading.to_upper(), 20)
	_small(title, 48)
	if not subtitle.is_empty():
		var sub := _small(subtitle, 25)
		sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var rule := ColorRect.new()
	rule.color = Color("#a16b3a")
	rule.custom_minimum_size.y = 3
	sheet.add_child(rule)
	modal.show()


func make_table(place: String, house: String, driver: String, mark: String) -> void:
	table = VBoxContainer.new()
	table.add_theme_constant_override("separation", 2)
	var header := row_container(sheet, Color("#d6ab70"))
	row_text(header, place, house, driver, mark, {}, 19)
	var area := scrolling(0)
	if id_count() > 8:
		area.custom_minimum_size.y = 360
	else:
		area.custom_minimum_size.y = id_count() * 43
	table.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	area.add_child(table)


func id_count() -> int:
	return hud.entrants.size()


func add_row(place: String, house: String, driver: String, mark: String, entrant: Dictionary) -> void:
	var background := Color("#e4c18a") if entrant.get("player", false) else Color("#f5dfb7")
	var row := row_container(table, background)
	row_text(row, place, house, driver, mark, entrant, 23)


func row_container(parent: Control, color: Color) -> HBoxContainer:
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", Palette.box(color, color, 5, 0))
	parent.add_child(panel)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 9)
	panel.add_child(row)
	return row


func row_text(row: HBoxContainer, place: String, house: String, driver: String, mark: String, entrant: Dictionary, points: int) -> void:
	var colors: Variant = entrant.get("colors")
	var rank := Palette.label(place, points)
	rank.custom_minimum_size.x = 68
	row.add_child(rank)
	for key in ["p", "s"]:
		var swatch := ColorRect.new()
		swatch.custom_minimum_size = Vector2(8, 18)
		swatch.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		swatch.color = Color.from_string(str(colors.get(key, "")), Palette.BRASS) if colors is Dictionary else Color.TRANSPARENT
		row.add_child(swatch)
	for value in [house, driver]:
		var label := Palette.label(value, points)
		label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		label.clip_text = true
		label.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		label.tooltip_text = value
		row.add_child(label)
	var timing := Palette.label(mark, points)
	timing.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	timing.custom_minimum_size.x = 155
	row.add_child(timing)


func scrolling(height: int, keyboard_scroll := false) -> ScrollContainer:
	var area := ScrollContainer.new()
	area.custom_minimum_size.y = height
	area.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sheet.add_child(area)
	if keyboard_scroll or id_count() > 8:
		scroll = area
	return area


func _small(value: String, points := 26) -> Label:
	var label := Palette.label(value, points)
	sheet.add_child(label)
	return label


func button(value: String, action := Callable(), parent: Control = null, focusable := true) -> Button:
	var control := Button.new()
	control.text = value
	control.custom_minimum_size.y = 50
	control.pressed.connect(func():
		click.emit()
		if action.is_valid():
			action.call())
	if not parent:
		parent = sheet
	parent.add_child(control)
	if focusable:
		buttons.append(control)
	else:
		control.focus_mode = Control.FOCUS_NONE
	if buttons.size() == 1 and screens_with_focused_button():
		control.grab_focus()
	return control


func screens_with_focused_button() -> bool:
	return not screen in ["results", "inspection", "loading"]


func close() -> void:
	screen = ""
	modal.hide()


func handle_modal(event: InputEvent) -> bool:
	if screen.is_empty() or screen == "inspection":
		return false
	var direction := 0
	var lateral := 0
	var accept := false
	var back := false
	if event is InputEventJoypadButton and event.pressed:
		direction = int(event.button_index == JOY_BUTTON_DPAD_DOWN) - int(event.button_index == JOY_BUTTON_DPAD_UP)
		lateral = int(event.button_index == JOY_BUTTON_DPAD_RIGHT) - int(event.button_index == JOY_BUTTON_DPAD_LEFT)
		accept = event.button_index in [JOY_BUTTON_A, JOY_BUTTON_START]
		back = event.button_index in [JOY_BUTTON_B, JOY_BUTTON_BACK]
	elif event is InputEventKey and event.pressed:
		direction = int(event.physical_keycode in [KEY_DOWN, KEY_S, KEY_TAB] and not event.shift_pressed) - int(event.physical_keycode in [KEY_UP, KEY_W] or (event.physical_keycode == KEY_TAB and event.shift_pressed))
		lateral = int(event.physical_keycode in [KEY_RIGHT, KEY_D]) - int(event.physical_keycode in [KEY_LEFT, KEY_A])
		accept = not event.echo and event.physical_keycode in [KEY_ENTER, KEY_KP_ENTER, KEY_SPACE]
		back = not event.echo and event.physical_keycode in [KEY_ESCAPE, KEY_P, KEY_BACKSPACE]
	else:
		return false
	if back:
		match screen:
			"pause": pause_requested.emit()
			"controls", "sound", "graphics", "credits", "leave": pause()
			"intro": exit_requested.emit()
			"results":
				if not continue_button.disabled:
					continue_requested.emit()
		return true
	var options := buttons.filter(func(control: Button) -> bool: return control.visible and not control.disabled)
	if options.is_empty():
		return true
	var focus := options.find(get_viewport().gui_get_focus_owner())
	if direction != 0:
		if scroll and scroll.get_v_scroll_bar().visible:
			scroll.scroll_vertical += direction * 74
		elif focus < 0:
			options[0].grab_focus()
		else:
			options[posmod(focus + direction, options.size())].grab_focus()
	elif lateral != 0 and focus >= 0 and options[focus].has_meta("volume"):
		adjust_volume(options[focus].get_meta("volume"), lateral * 0.05)
	elif accept:
		options[maxi(focus, 0)].pressed.emit()
	return true


