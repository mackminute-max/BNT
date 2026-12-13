extends RefCounted
## Directors read the latest presented protocol frame and its events. A shot supplies
## focus_id, world position, aim, vertical FOV and optional smoothing rates / cut.

var featured_id: Variant
var far := false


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
	var forward := Vector3(target.dx, 0, target.dz).normalized()
	var at := Vector3(target.x, target.y, target.z)
	return {"focus_id": target.id, "kind": "follow", "label": "FAR CHASE" if far else "CHASE",
		"pos": at - forward * (20.0 if far else 9.5) + Vector3.UP * (8.5 if far else 4.45),
		"look": at + forward * 6.1 + Vector3.UP * 1.25, "fov": 57.0,
		"pos_rate": 18.0, "look_rate": 18.0}
