extends SceneTree
## Den spectator smoothness check: plays the den-spectator replay in real time at 1x and 4x
## and measures how evenly the backed turnout and its horses move from one drawn frame to the
## next. Before the fix the turnout hopped (no movement, then a jump), so the horse rig read
## its pace as surging. Also checks that the broadcast never uses a chase camera.
## Run: runtime\Godot_v4.7.2-stable_win64_console.exe --headless --audio-driver Dummy --script res://race/spectator_motion_check.gd

const RaceScene := preload("res://main.tscn")
const SECONDS := 9.0


func _initialize() -> void:
	_run.call_deferred()


func _measure(speed: int, smoothing := true) -> Dictionary:
	var replay := FileAccess.open("res://replays/den-spectator.jsonl", FileAccess.READ)
	replay.get_line()
	var packet: Dictionary = JSON.parse_string(replay.get_line())
	var race := RaceScene.instantiate()
	race.config = packet.config
	race.seed_value = int(packet.seed)
	race.spectator_follow = packet.config.follow
	race.spectator_speed = speed
	race.spectator_smoothing = smoothing
	root.add_child(race)
	var deadline := Time.get_ticks_msec() + 60000
	while (race.spectator_frame.is_empty() or race.spectator_intro > 0.0 or race.spectator_frame.state != "race") and not race._failing and Time.get_ticks_msec() < deadline:
		await process_frame
	var steps: Array[float] = []
	var paces: Array[float] = []
	var kinds := {}
	var last: Vector3 = race.art.turnout.position
	var started := Time.get_ticks_msec()
	while Time.get_ticks_msec() - started < SECONDS * 1000.0 and not race._failing and not race.spectator_finished:
		await process_frame
		var here: Vector3 = race.art.turnout.position
		steps.append(here.distance_to(last))
		last = here
		paces.append(race.art.race_horses[0].track_speed)
		kinds[race.shot_kind] = true
	race.queue_free()
	await race.tree_exited
	# Frames that barely moved, and the spread of the horse's sensed pace.
	var moving := steps.filter(func(d: float) -> bool: return d > 0.0)
	var mean := 0.0
	for d in moving:
		mean += d / maxf(1.0, moving.size())
	var stalls := steps.filter(func(d: float) -> bool: return d < mean * 0.25).size()
	var pace_mean := 0.0
	for p in paces:
		pace_mean += p / maxf(1.0, paces.size())
	# Frame-to-frame change in sensed pace: a steady gallop changes little between frames.
	var spread := 0.0
	for i in range(1, paces.size()):
		spread += absf(paces[i] - paces[i - 1]) / maxf(1.0, paces.size() - 1)
	return {"frames": steps.size(), "stall_share": float(stalls) / maxf(1.0, steps.size()),
		"pace": pace_mean, "pace_spread": spread / maxf(0.01, pace_mean), "kinds": kinds.keys()}


func _run() -> void:
	Engine.max_fps = 60
	var ok := true
	for speed in [1, 4]:
		var m := await _measure(speed)
		var before := await _measure(speed, false)
		print("  before the fix %dx: %.1f%% stalled frames, horse pace jumps %.1f%% per frame" % [
			speed, before.stall_share * 100.0, before.pace_spread * 100.0])
		var smooth: bool = m.frames > 60 and m.stall_share < 0.1 and m.pace_spread < 0.1
		var no_chase: bool = "follow" not in m.kinds
		ok = ok and smooth and no_chase
		print("%s %dx: %d frames, %.1f%% stalled frames, horse pace %.1f m/s jumps %.1f%% per frame, shots %s" % [
			"PASS" if smooth and no_chase else "FAIL", speed, m.frames, m.stall_share * 100.0,
			m.pace, m.pace_spread * 100.0, m.kinds])
	quit(0 if ok else 1)
