extends SceneTree
## Drives the same Godot client with the session prepared by the management host check.

const Client = preload("res://race/race_client.gd")
var client := Client.new()
var deadline := 0
var expect_conflict := false


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var request: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	expect_conflict = args.size() > 1 and args[1] == "conflict"
	deadline = Time.get_ticks_msec() + 25000
	client.prepared.connect(func(_course, _field): client.start())
	client.submitted.connect(_submitted)
	client.failed.connect(_failed)
	root.add_child.call_deferred(client)
	client.launch.call_deferred(request.raceId, int(request.seed), request.config, request.ledger)


func _process(_delta: float) -> bool:
	if Time.get_ticks_msec() >= deadline:
		printerr("Career race timed out.")
		quit(1)
	client.tick(1.0, {"steer": 0.0, "throttle": 1.0, "brake": 0.0,
		"whip": false, "holdL": false, "holdR": false})
	OS.delay_usec(20)
	return false


func _submitted(digest: String, duplicate: bool) -> void:
	print("CAREER RESULT ", digest, " ", "duplicate" if duplicate else "new")
	client.stop()
	quit(int(expect_conflict))


func _failed(message: String) -> void:
	print("CAREER ERROR ", message)
	quit(int(not expect_conflict or not message.contains("different official result")))

