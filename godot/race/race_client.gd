extends Node
## Protocol v1 state machine and presentation adapter. Race rules stay in Node.

signal prepared(course: TrackData, field: Array)
signal driver_frame(frame: Dictionary, acknowledged_controls: Dictionary)
signal sampled(pose: Dictionary)
signal race_event(event: Dictionary)
signal pause_changed(paused: bool)
signal finished(status: String, digest: String)
signal submitted(digest: String, duplicate: bool)
signal failed(message: String)

var frostgate_preview := false
var actual_seed := 0
var followed_id: Variant
var spectator := false
var race_ready: Dictionary = {}
var _pending_controls: Dictionary = {}
var _acknowledged_controls: Dictionary = {}

const Pipe = preload("res://race/race_transport.gd")
const TIMEOUT_MS := 5000
const IDLE_CHECK_MS := 3000
const STEP_HZ := 120
const PRESS_KEYS := ["ramL", "ramR", "wpnL", "wpnR", "ability", "item", "abCycle", "stratUp", "stratDown"]

var transport := Pipe.new()
var race_id := ""
var state := ""
var practice := false
var presses: Dictionary = {}
var result: Dictionary = {}
var _config: Dictionary
var _seed: int
var _player: Variant
var _step := -1
var _seq := 0
var _last_seq := -2
var _await_seq := -1
var _deadline := 0
var _accumulator := 0.0
var _pause_pending := false
var _terminal_pending := false
var _snapshot_pending := false
var _next_idle_check := 0
var _field: Array = []


func launch(id: String, seed_value: int, config: Dictionary, ledger: String, executable := "node") -> void:
	stop()
	race_id = id
	_seed = seed_value
	_config = config
	spectator = bool(config.get("spectator", false))
	_step = -1
	_seq = 0
	_last_seq = -2
	_await_seq = -1
	_accumulator = 0.0
	_pause_pending = false
	_terminal_pending = false
	_snapshot_pending = false
	race_ready = {}
	_pending_controls = {}
	_acknowledged_controls = {}
	result.clear()
	presses.clear()
	state = "connecting"
	if not transport.open(ledger, executable):
		_fail(transport.failure)
		return
	_send({"t": "hello", "protocol": "bnt-race", "versions": [1]})


func stop() -> void:
	transport.close(race_id)
	_deadline = 0
	state = ""


func _exit_tree() -> void:
	stop()


func _process(_delta: float) -> void:
	if transport.pid <= 0:
		return
	transport.drain(_receive)
	if transport.pid <= 0:
		return
	if not transport.running():
		_fail("The Node race companion stopped unexpectedly.")
	elif not transport.failure.is_empty():
		_fail(transport.failure)
	elif _deadline > 0 and Time.get_ticks_msec() >= _deadline:
		if result.get("status") == "complete":
			_deadline = 0
			failed.emit("The Node race companion did not acknowledge the save.")
		else:
			_fail("The Node race companion stopped responding.")
	elif _deadline == 0 and Time.get_ticks_msec() >= _next_idle_check:
		request_snapshot()


func start() -> void:
	if state == "intro":
		state = "starting"
		_send({"t": "start"})


func request_snapshot() -> void:
	if (state == "intro" or state.begins_with("paused:")) and not _snapshot_pending:
		_snapshot_pending = true
		_send({"t": "snapshot"})


func tick(delta: float, controls: Dictionary) -> void:
	if state not in ["countdown", "race"] or _pause_pending or _terminal_pending:
		return
	_accumulator = minf(_accumulator + delta * STEP_HZ, STEP_HZ)
	var steps := floori(_accumulator)
	if steps == 0 or _await_seq >= 0:
		return
	_accumulator -= steps
	_seq += 1
	_await_seq = _seq
	if spectator:
		_send({"t": "input", "seq": _seq, "steps": steps})
		return
	_pending_controls = controls.duplicate()
	_send({"t": "input", "seq": _seq, "steps": steps, "presses": presses,
		"steer": controls.steer, "throttle": controls.throttle, "brake": controls.brake,
		"whip": controls.whip, "holdL": controls.holdL, "holdR": controls.holdR})


func press(key: String) -> void:
	if not spectator and state in ["race", "countdown"] and not _pause_pending and key in PRESS_KEYS:
		presses[key] = int(presses.get(key, 0)) + 1


func pause() -> void:
	if not _pause_pending and (state in ["race", "countdown"] or state.begins_with("paused:")):
		_pause_pending = true
		_send({"t": "pause", "paused": not state.begins_with("paused:")})


func end_race() -> void:
	if not spectator and not _terminal_pending and (state in ["race", "countdown"] or state.begins_with("paused:")):
		_terminal_pending = true
		_send({"t": "endPractice" if practice else "withdraw"})


func submit() -> void:
	if not spectator and result.get("status") == "complete":
		_send({"t": "submit"})


func _send(message: Dictionary) -> void:
	if message.t != "hello":
		message.raceId = race_id
	if transport.send(message):
		var now := Time.get_ticks_msec()
		_deadline = now + TIMEOUT_MS
		_next_idle_check = now + IDLE_CHECK_MS
	else:
		_fail(transport.failure)


func _receive(line: String) -> void:
	var message: Variant = JSON.parse_string(line)
	if not message is Dictionary:
		_fail("The race companion sent invalid JSON.")
		return
	var kind := String(message.get("t", ""))
	if kind == "error":
		var problem := "Race protocol %s: %s" % [message.get("code", "error"), message.get("message", "")]
		if result.get("status") == "complete" and message.get("code") == "internal":
			_deadline = 0
			failed.emit(problem)
		else:
			_fail(problem)
		return
	if kind != "welcome" and message.get("raceId") != race_id:
		return
	match kind:
		"welcome":
			if state != "connecting" or message.get("protocol") != "bnt-race" or message.get("version") != 1 or message.get("stepHz") != STEP_HZ:
				_fail("The Node companion did not negotiate bnt-race v1 at 120 Hz.")
				return
			state = "configuring"
			_send({"t": "race", "seed": _seed, "config": _config})
		"raceReady":
			if state != "configuring":
				return
			_deadline = 0
			race_ready = message
			_field = []
			_player = null
			for entrant in message.field:
				if entrant.player:
					_player = entrant.id
				var colors: Array = []
				if entrant.colors is Dictionary and entrant.colors.get("p") is String and entrant.colors.get("s") is String:
					colors = [entrant.colors.p, entrant.colors.s]
				_field.append({"id": entrant.id, "player": entrant.player, "colors": colors, "species": str(entrant.get("species", "B01"))})
			if spectator and not _field.is_empty():
				if not _field.any(func(entrant: Dictionary) -> bool: return entrant.id == followed_id):
					followed_id = _field[0].id
				_player = followed_id
			practice = message.practice != null
			actual_seed = int(message.seed)
			var course := preload("res://track/protocol_course.gd").adapt(message.track,
				message.venue, int(message.laps), frostgate_preview)
			if course == null:
				_fail("The race companion sent unusable track geometry.")
				return
			state = "intro"
			prepared.emit(course, _field)
		"snapshot":
			if _snapshot_pending:
				_snapshot_pending = false
				if state == "intro" or (state.begins_with("paused:") and not _pause_pending and not _terminal_pending):
					_deadline = 0
		"frame":
			_on_frame(message)
		"pauseAck":
			if _pause_pending:
				_deadline = 0
				_pause_pending = false
				_accumulator = 0.0
				state = message.state
				pause_changed.emit(bool(message.paused))
		"result":
			if not result.is_empty():
				return
			result = message
			_deadline = 0
			_terminal_pending = false
			if message.status == "complete":
				submit()
			finished.emit(message.status, message.digest)
		"resultAck":
			_deadline = 0
			if message.get("conflict", false):
				_fail("A different official result is already recorded for this race.")
			elif not message.get("submitted", false) or message.get("digest") != result.get("digest"):
				_fail("The Node companion did not acknowledge the official result.")
			else:
				submitted.emit(message.digest, bool(message.get("duplicate", false)))


func _on_frame(frame: Dictionary) -> void:
	var seq := int(frame.seq) if frame.seq != null else -1
	if frame.get("stale", false) or (seq >= 0 and seq < _last_seq) or int(frame.step) < _step or frame.racers.is_empty():
		return
	var next_state := String(frame.state)
	if seq == _last_seq and int(frame.step) == _step and next_state == state:
		return
	if seq >= 0:
		_last_seq = seq
	_step = int(frame.step)
	if _await_seq >= 0 and seq == _await_seq:
		_acknowledged_controls = _pending_controls
		_pending_controls = {}
		_await_seq = -1
	state = next_state
	# A frame can precede a queued pause/withdraw acknowledgement or result.
	if state in ["results", "withdrawn"]:
		_deadline = Time.get_ticks_msec() + TIMEOUT_MS
	elif not _pause_pending and not _terminal_pending and not _snapshot_pending:
		_deadline = 0
	driver_frame.emit(frame, _acknowledged_controls)
	var player_pose: Dictionary
	var rivals: Array = []
	for racer in frame.racers:
		var pose := _pose(racer)
		if racer.id == _player:
			player_pose = pose
		else:
			rivals.append(pose)
	for event in frame.events:
		race_event.emit(event)
	if player_pose.is_empty():
		return
	player_pose.merge({"racers": rivals, "sampleTime": _step / float(STEP_HZ),
		"phase": state, "time": frame.time, "countdown": frame.countdown})
	sampled.emit(player_pose)


func _pose(racer: Dictionary) -> Dictionary:
	var brake := float(racer.get("brake", _acknowledged_controls.get("brake", 0.0) if racer.id == _player else 0.0))
	return {"id": racer.id, "x": racer.x, "y": racer.y, "z": racer.z, "dx": racer.dx,
		"dz": racer.dz, "s": racer.s, "steer": racer.steer, "speed": racer.v, "angle": racer.a, "lap": racer.lap,
		"finished": racer.finished, "wrecked": racer.wrecked, "condition": racer.hp.chariot,
		"braking": racer.get("braking", brake > .05), "brake": brake}


func _fail(message: String) -> void:
	stop()
	failed.emit(message)

