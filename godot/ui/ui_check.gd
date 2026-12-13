extends SceneTree
## Feeds every replay through the race HUD and sound, then walks the pause menu and
## results card with controller buttons only.
## godot --headless --audio-driver Dummy --script res://ui/ui_check.gd

const Pipe = preload("res://race/race_transport.gd")
const Course = preload("res://track/protocol_course.gd")
const RaceUI = preload("res://ui/race_ui.gd")
const RaceSound = preload("res://audio/race_sound.gd")
const REPLAYS := "res://replays/"

var _messages: Array = []
var _replies := 0
var _problems: PackedStringArray = []
var _event_types: Dictionary = {}


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	for id: String in RaceSound.BANK.triggers:
		for clip: String in RaceSound.BANK.triggers[id].clips:
			if not ResourceLoader.exists("res://audio/clips/%s.mp3" % clip):
				_problems.append("Trigger %s is missing clip %s" % [id, clip])
	var ui := RaceUI.new()
	var sound := RaceSound.new()
	var camera := Camera3D.new()
	root.add_child(camera)
	root.add_child(sound)
	root.add_child(ui)
	await process_frame
	var checked := 0
	for file in DirAccess.get_files_at(REPLAYS):
		if not file.ends_with(".jsonl"):
			continue
		checked += 1
		_replay(file)
		var ready := _first("raceReady")
		var result := _first("result")
		if ready.is_empty() or result.is_empty():
			_problems.append(file + ": no raceReady or result")
			continue
		var course: TrackData = Course.adapt(ready.track, ready.venue, int(ready.laps), false)
		ui.intro(ready, course, {})
		sound.setup(ready, camera)
		_expect(ui.screen == "intro" and ui.buttons.size() == 1, file + ": intro card")
		if not ready.field.any(func(entrant: Dictionary) -> bool: return entrant.player):
			ui.hud.setup(ready, course, ready.field[0].id)
			ui.hud.set_spectator_camera(true)
		ui.close()
		var frames := 0
		var shown := 0
		for message: Dictionary in _messages:
			if message.get("t") != "frame":
				continue
			frames += 1
			ui.hud.bind(message, "trot")
			sound.bind(message, "trot")
			if ui.hud.visible:
				shown += 1
			for event: Dictionary in message.get("events", []):
				_event_types[event.type] = true
				ui.hud.event_received(event)
				sound.event_received(event)
			if frames % 400 == 0:
				ui.hud.place_world_labels(camera, {}, camera)
				await process_frame
		_expect(shown > 0 and not ui.hud.standing.text.is_empty(), file + ": HUD never bound a frame")
		_walk_pause(ui, file)
		var order: Array = result.get("order", [])
		ui.results(result, order)
		_expect(ui.screen == "results", file + ": results card")
		if result.status == "complete":
			_expect(ui.continue_button.disabled, file + ": continue enabled before the save")
			ui.save_state(false, "Disk is full.", true)
			_expect(ui.retry_button.visible, file + ": no retry after a failed save")
			_expect(not ui.continue_button.disabled and ui.continue_button.text == "Return to stable", file + ": a failed save must not trap the player on the results card")
			ui.save_state(true)
		_expect(not ui.continue_button.disabled, file + ": cannot leave results")
		sound.stop_race()
		print("UI %s | %d frames | HUD \"%s\"" % [file, frames, ui.hud.standing.text])
		await process_frame
	_expect(checked == 20, "Expected 20 replays, found %d" % checked)
	var types := _event_types.keys()
	types.sort()
	print("Event types handled: ", ", ".join(PackedStringArray(types)))
	for problem in _problems:
		printerr("FAIL ", problem)
	if _problems.is_empty():
		print("UI PASS")
	quit(int(not _problems.is_empty()))


func _walk_pause(ui: CanvasLayer, file: String) -> void:
	ui.pause()
	var labels := PackedStringArray()
	for button: Button in ui.buttons:
		labels.append(button.text)
	var last := "End Practice" if ui.practice else "Leave race"
	_expect(labels == PackedStringArray(["Resume", "Controls", "Sound volumes", "Graphics", "Credits", last]), file + ": pause menu " + str(labels))
	var screens := ["controls", "sound", "graphics", "credits"]
	for index in screens.size():
		ui.pause()
		for press in index + 1:
			_press(ui, JOY_BUTTON_DPAD_DOWN)
		_press(ui, JOY_BUTTON_A)
		_expect(ui.screen == screens[index], "%s: controller could not open %s (on %s)" % [file, screens[index], ui.screen])
		if ui.screen == "sound":
			var before: float = ui.volumes.Master
			_press(ui, JOY_BUTTON_DPAD_LEFT)
			_expect(ui.volumes.Master < before, file + ": D-pad did not change volume")
			_press(ui, JOY_BUTTON_DPAD_RIGHT)
		_press(ui, JOY_BUTTON_B)
		_expect(ui.screen == "pause", file + ": B did not go back from " + screens[index])
	if not ui.practice:
		ui.pause()
		for press in 5:
			_press(ui, JOY_BUTTON_DPAD_DOWN)
		_press(ui, JOY_BUTTON_A)
		_expect(ui.screen == "leave", file + ": no leave confirmation")
		_press(ui, JOY_BUTTON_B)
	ui.close()


func _press(ui: CanvasLayer, button: JoyButton) -> void:
	var event := InputEventJoypadButton.new()
	event.button_index = button
	event.pressed = true
	ui.handle_modal(event)


func _expect(condition: bool, problem: String) -> void:
	if not condition:
		_problems.append(problem)


func _first(kind: String) -> Dictionary:
	for message: Dictionary in _messages:
		if message.get("t") == kind:
			return message
	return {}


func _replay(filename: String) -> void:
	_messages = []
	_replies = 0
	var expected: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(
		REPLAYS + filename.trim_suffix(".jsonl") + ".expected.json"))
	var input := FileAccess.open(REPLAYS + filename, FileAccess.READ)
	var pipe := Pipe.new()
	if not pipe.open():
		_problems.append(pipe.failure)
		return
	var sent := 0
	var deadline := Time.get_ticks_msec() + 30000
	while Time.get_ticks_msec() < deadline and pipe.failure.is_empty() and pipe.running():
		var batch := ""
		while not input.eof_reached() and sent - _replies < 128 and batch.length() < 24500:
			var line := input.get_line()
			if not line.is_empty():
				batch += line + "\n"
				sent += 1
		if not batch.is_empty() and not pipe.write_bytes(batch.to_utf8_buffer()):
			break
		pipe.drain(_reply)
		if input.eof_reached() and sent <= _replies and not _first("result").is_empty():
			break
		OS.delay_usec(20)
	pipe.close(expected.raceId)


func _reply(line: String) -> void:
	var message: Variant = JSON.parse_string(line)
	if not message is Dictionary:
		return
	if message.t != "result":
		_replies += 1
	_messages.append(message)
