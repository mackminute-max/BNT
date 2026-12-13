extends RefCounted
## Directors read the latest presented protocol frame and its events. A shot supplies
## focus_id, world position, aim, vertical FOV and optional smoothing rates / cut.
## This one is the viewer's own camera in a Den race: an aerial view high over the
## turnout they backed. It is the only camera that follows a turnout (Mack, 2026-12-11).

const HEIGHT := 34.0
const BACK := 26.0

var featured_id: Variant


func _init(follow: Variant) -> void:
	featured_id = follow


func update(_delta: float, frame: Dictionary, _events: Array) -> Dictionary:
	var racers: Array = frame.racers
	if racers.is_empty():
		return {}
	var target: Dictionary = racers[0]
	for racer: Dictionary in racers:
		if racer.id == featured_id:
			target = racer
			break
	var forward := Vector3(target.dx, 0, target.dz)
	forward = Vector3.FORWARD if forward.is_zero_approx() else forward.normalized()
	var at := Vector3(target.x, target.y, target.z)
	return {"focus_id": target.id, "kind": "aerial", "label": "AERIAL",
		"pos": at - forward * BACK + Vector3.UP * HEIGHT,
		"look": at + forward * 10.0 + Vector3.UP * 1.0, "fov": 48.0,
		"pos_rate": 2.2, "look_rate": 4.0}
