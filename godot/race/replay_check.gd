extends SceneTree
## Run with Godot --headless --script res://race/replay_check.gd.

const Pipe = preload("res://race/race_transport.gd")
const REPLAYS := "res://replays/"
const WINDOW := 128

var _outstanding := 0
var _last_reply := 0
var _result: Dictionary
var _acks: Array
var _error := ""


func _initialize() -> void:
	var files := DirAccess.get_files_at(REPLAYS)
	var checked := 0
	var failed := 0
	var started := Time.get_ticks_msec()
	for file in files:
		if not file.ends_with(".jsonl"):
			continue
		checked += 1
		var problem := _check(file)
		if problem.is_empty():
			print("PASS ", file, " ", _result.get("status"), " ", _result.get("digest"))
		else:
			printerr("FAIL ", file, ": ", problem)
			failed += 1
	print("%d/%d fixtures passed in %.2f s" % [checked - failed, checked,
		(Time.get_ticks_msec() - started) / 1000.0])
	quit(int(failed > 0 or checked != 11))


func _check(filename: String) -> String:
	var input := FileAccess.open(REPLAYS + filename, FileAccess.READ)
	var expected: Variant = JSON.parse_string(FileAccess.get_file_as_string(
		REPLAYS + filename.trim_suffix(".jsonl") + ".expected.json"))
	if not input or not expected is Dictionary:
		return "Replay or expected result is missing."
	_result = {}
	_acks = []
	_error = ""
	_outstanding = 0
	_last_reply = Time.get_ticks_msec()
	var pipe := Pipe.new()
	if not pipe.open():
		return pipe.failure
	while not input.eof_reached() or _outstanding > 0:
		var batch := ""
		while not input.eof_reached() and _outstanding < WINDOW and batch.length() < 24500:
			var line := input.get_line()
			if not line.is_empty():
				batch += line + "\n"
				_outstanding += 1
		if not batch.is_empty() and not pipe.write_bytes(batch.to_utf8_buffer()):
			break
		pipe.drain(_reply)
		if not _error.is_empty() or not pipe.failure.is_empty():
			break
		if not pipe.running() or Time.get_ticks_msec() - _last_reply > 10000:
			_error = "Companion exited or stopped responding."
			break
		if _outstanding > 0:
			OS.delay_usec(20)
	# The final input's frame precedes its result on the wire.
	var deadline := Time.get_ticks_msec() + 2000
	while _error.is_empty() and pipe.failure.is_empty() and _result.is_empty() and pipe.running() and Time.get_ticks_msec() < deadline:
		pipe.drain(_reply)
		OS.delay_msec(1)
	pipe.close(expected.raceId)
	if not _error.is_empty():
		return _error
	if not pipe.failure.is_empty():
		return pipe.failure
	for key in ["raceId", "status", "outcome", "digest", "steps"]:
		if _result.get(key) != expected.get(key):
			return "%s differs from the expected result" % key
	if _acks != expected.submits:
		return "Submit acknowledgements differ."
	if expected.status == "complete" and (_acks.size() != 2 or not _acks[1].get("duplicate", false)):
		return "The second submit did not report a duplicate."
	return ""


func _reply(line: String) -> void:
	_last_reply = Time.get_ticks_msec()
	var message: Variant = JSON.parse_string(line)
	if not message is Dictionary:
		_error = "Companion sent invalid JSON."
		return
	match message.t:
		"error":
			_error = "%s: %s" % [message.code, message.message]
		"result":
			_result = message
		"resultAck":
			_acks.append(message)
			_outstanding -= 1
		_:
			_outstanding -= 1


