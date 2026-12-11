extends SceneTree

const RaceScene := preload("res://main.tscn")
const Transport := preload("res://race/race_transport.gd")


class RecordingTransport extends Transport:
	var sent: Array[Dictionary] = []

	func send(message: Dictionary) -> bool:
		sent.append(message.duplicate(true))
		return super.send(message)


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var replay := FileAccess.open("res://replays/den-spectator.jsonl", FileAccess.READ)
	replay.get_line()
	var packet: Dictionary = JSON.parse_string(replay.get_line())
	var race := RaceScene.instantiate()
	var transport := RecordingTransport.new()
	race.client.transport = transport
	race.config = packet.config
	race.seed_value = int(packet.seed)
	race.spectator_follow = packet.config.follow
	race.spectator_speed = 4
	var reported: Array[Dictionary] = []
	race.spectator_view.connect(func(view: Dictionary) -> void: reported.append(view))
	root.add_child(race)
	race._headless_fast = true
	Engine.max_fps = 0
	var deadline := Time.get_ticks_msec() + 45000
	while race.spectator_frame.is_empty() and not race._failing and Time.get_ticks_msec() < deadline:
		await process_frame
	# Verify the default grid then switch to the director that follows the backed Turnout.
	await process_frame
	var saw_grid: bool = race.spectator_camera == 0 and race.shot_kind == "grid"
	race.cycle_spectator_camera()
	var followed: bool = race.spectator_target == race.spectator_follow
	while not race.spectator_finished and not race._failing and Time.get_ticks_msec() < deadline:
		await process_frame
	await process_frame
	var inputs: Array[Dictionary] = transport.sent.filter(func(m: Dictionary) -> bool: return m.t == "input")
	var commands := transport.sent.map(func(m: Dictionary) -> String: return m.t)
	var exact := not inputs.is_empty() and inputs.all(func(m: Dictionary) -> bool:
		return m.size() == 4 and m.has("steps") and m.has("seq") and m.has("raceId"))
	var batches := inputs.any(func(m: Dictionary) -> bool: return m.steps == 8)
	var clean_field: bool = not race.client.race_ready.is_empty() and race.client.race_ready.field.all(
		func(entrant: Dictionary) -> bool: return not entrant.player)
	var terminal: bool = race.spectator_finished and not reported.is_empty() and reported[-1].get("frame", {}).get("state") == "results" and reported[-1].frame.step == 12788
	var success: bool = saw_grid and followed and exact and batches and clean_field and terminal and "submit" not in commands
	if success:
		print("PASS Den spectator: WBNT grid, backed Turnout, 4x steps-only, results at step ", reported[-1].frame.step, ", no submit")
	else:
		printerr("Den spectator check failed: grid=%s followed=%s steps-only=%s 4x=%s all-AI=%s results=%s submit=%s" %
			[saw_grid, followed, exact, batches, clean_field, terminal, "submit" in commands])
	race.queue_free()
	await race.tree_exited
	quit(0 if success else 1)
