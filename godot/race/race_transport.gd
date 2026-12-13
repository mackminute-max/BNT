extends RefCounted
## Byte-oriented loopback transport shared by the interactive client and replay runner.
## Windows nonblocking stdio could read snapshots but failed writing the career config.

const READ_SIZE := 8192
const MAX_REPLY := 4 * 1024 * 1024
const COMPANION := "res://seam/race-child.mjs"
const LISTENING := "listening on 127.0.0.1:"

var pid := -1
var failure := ""
var _socket: StreamPeerTCP
var _connected := false
var _stdio: FileAccess
var _stderr: FileAccess
var _line := PackedByteArray()
var _outgoing := PackedByteArray()
var _diagnostic := ""


func open(results_dir := "", executable := "node") -> bool:
	var args := PackedStringArray([ProjectSettings.globalize_path(COMPANION), str(OS.get_process_id()), "--port", "0"])
	if not results_dir.is_empty():
		args.append_array(["--results", ProjectSettings.globalize_path(results_dir)])
	var child := OS.execute_with_pipe(executable, args, false)
	if child.is_empty():
		failure = "Node.js could not be started. Check that node is available on PATH."
		return false
	pid = child.pid
	_stdio = child.stdio
	_stderr = child.stderr
	failure = ""
	return true


func send(message: Dictionary) -> bool:
	var exact_packet: bool = message.t == "race" and bool(message.config.get("spectator", false))
	return write_bytes((JSON.stringify(message, "", not exact_packet, exact_packet) + "\n").to_utf8_buffer())


func write_bytes(bytes: PackedByteArray) -> bool:
	if pid <= 0 or not failure.is_empty():
		return false
	_outgoing.append_array(bytes)
	return true


func drain(receive: Callable) -> void:
	if not _stderr:
		return
	_read_stderr()
	if not _socket:
		return
	_socket.poll()
	if _socket.get_status() != StreamPeerTCP.STATUS_CONNECTED:
		if _socket.get_status() != StreamPeerTCP.STATUS_CONNECTING:
			failure = "The Node race companion's loopback connection closed."
		return
	if not _connected:
		_socket.set_no_delay(true)
		_connected = true
	_flush()
	# Split on bytes before decoding so multibyte names can straddle reads.
	for chunk in range(128):
		var count := mini(READ_SIZE, _socket.get_available_bytes()) if _socket else 0
		if count <= 0:
			break
		var incoming := _socket.get_partial_data(count)
		if incoming[0] != OK:
			failure = "The Node race companion's loopback read failed."
			break
		var bytes: PackedByteArray = incoming[1]
		var start := 0
		var i := bytes.find(10)
		while i >= 0:
			_line.append_array(bytes.slice(start, i))
			if _line.size() > MAX_REPLY:
				failure = "The race companion sent an oversized message."
				return
			if not _line.is_empty():
				receive.call(_line.get_string_from_utf8())
			if not _socket:
				return
			_line.clear()
			start = i + 1
			i = bytes.find(10, start)
		_line.append_array(bytes.slice(start))
		if _line.size() > MAX_REPLY:
			failure = "The race companion sent an oversized message."
			break


func _read_stderr() -> void:
	var bytes := _stderr.get_buffer(READ_SIZE)
	if bytes.is_empty():
		return
	_diagnostic += bytes.get_string_from_utf8()
	var newline := _diagnostic.find("\n")
	while newline >= 0:
		var line := _diagnostic.substr(0, newline).strip_edges()
		_diagnostic = _diagnostic.substr(newline + 1)
		var marker := line.find(LISTENING)
		if marker >= 0 and not _socket:
			var port := int(line.substr(marker + LISTENING.length()))
			_socket = StreamPeerTCP.new()
			if _socket.connect_to_host("127.0.0.1", port) != OK:
				failure = "Godot could not connect to the Node companion on loopback."
		elif not line.is_empty():
			printerr(line)
		newline = _diagnostic.find("\n")


func _flush() -> void:
	if _outgoing.is_empty():
		return
	var sent := _socket.put_partial_data(_outgoing)
	if sent[0] == OK:
		_outgoing = _outgoing.slice(sent[1])
	else:
		failure = "The Node race companion's loopback write failed."


func running() -> bool:
	return pid > 0 and OS.is_process_running(pid)


func close(race_id: String) -> void:
	if _socket:
		if _socket.get_status() == StreamPeerTCP.STATUS_CONNECTED:
			# The shipped v1 session requires raceId even on bye.
			send({"t": "bye", "raceId": race_id})
			for attempt in 10:
				_flush()
				if _outgoing.is_empty():
					break
				OS.delay_msec(5)
			# Give Node a chance to consume bye before releasing its listener.
			OS.delay_msec(25)
		_socket.disconnect_from_host()
		_socket = null
	if _stdio:
		_stdio.close()
		_stdio = null
	if _stderr:
		_stderr.close()
		_stderr = null
	# v1 TCP keeps listening after bye and disconnect. This PID belongs to this client.
	if running():
		OS.kill(pid)
		for attempt in 20:
			if not running():
				break
			OS.delay_msec(5)
	pid = -1
	_connected = false
	_line.clear()
	_outgoing.clear()
	_diagnostic = ""

