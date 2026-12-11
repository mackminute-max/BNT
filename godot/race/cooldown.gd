extends RefCounted
## Cool-down lap. The engine stops sending frames once the official result is in,
## so finished Turnouts keep rolling here. Presentation only: results never change.

const CRUISE := 5.5   # m/s, a gentle trot
const EASE := 3.0     # m/s², how quickly they slow from race pace
const HALT := 5.0     # m/s², courses with nowhere left to go
const GAP := 9.0      # m kept behind the Turnout in front
const LANE := 3.0     # m, two Turnouts closer than this share a lane

var course: TrackData
var runners: Array[Dictionary] = []


## Each entry: id, outfit, pose (that racer's last engine sample).
func begin(data: TrackData, entries: Array) -> void:
	course = data
	runners.clear()
	var loops := course.arena.is_empty() and course.closed
	var follows := course.arena.is_empty()
	for entry: Dictionary in entries:
		var outfit: Node3D = entry.outfit
		var pose: Dictionary = entry.pose
		var at: Vector3 = outfit.turnout.position
		var forward: Vector3 = outfit.turnout.basis.z
		var runner := {"id": entry.id, "outfit": outfit, "wrecked": bool(pose.wrecked),
			"speed": 0.0 if bool(pose.wrecked) else maxf(0.0, float(pose.speed)),
			"heading": atan2(forward.x, forward.z), "follows": follows, "loops": loops}
		if follows:
			var s := float(pose.s)
			var flat := Vector2(at.x, at.z)
			var here := course.position(s)
			# Trust the engine's station (it knows which deck of a crossing we are on)
			# unless it is plainly somewhere else on the course.
			if Vector2(here.x, here.z).distance_to(flat) > course.width:
				s = course.nearest_point(flat).x
				here = course.position(s)
			var limit := maxf(0.0, course.width * 0.5 - 2.0)
			var lateral := clampf((at - here).dot(course.normal(s)), -limit, limit)
			runner.s = s
			runner.lateral = lateral
			runner.direction = -1.0 if forward.dot(course.tangent(s)) < 0.0 else 1.0
			runner.offset = at - _road_point(s, lateral)
		runners.append(runner)


func step(delta: float) -> void:
	for runner in runners:
		var outfit: Node3D = runner.outfit
		if not runner.wrecked:
			_advance(runner, delta)
		outfit.turnout.show()
		outfit.animate(delta, runner.speed, 0.0, false)


func _advance(runner: Dictionary, delta: float) -> void:
	var outfit: Node3D = runner.outfit
	if not runner.follows:
		# Arenas have no lap to follow, so pull up gently.
		runner.speed = move_toward(runner.speed, 0.0, HALT * delta)
		var ahead := Vector3(sin(runner.heading), 0.0, cos(runner.heading))
		outfit.turnout.position += ahead * runner.speed * delta
		return
	var target := CRUISE
	if not runner.loops:
		var left: float = (course.path_length - 6.0 - runner.s) if runner.direction > 0 else (runner.s - 6.0)
		target = minf(CRUISE, sqrt(2.0 * EASE * maxf(0.0, left)))
	var gap := _gap_ahead(runner)
	if gap < GAP:
		target = minf(target, CRUISE * clampf((gap - 4.5) / (GAP - 4.5), 0.0, 1.0))
	var rate := EASE if gap >= GAP else HALT
	runner.speed = move_toward(runner.speed, target, rate * delta)
	runner.s += runner.speed * delta * runner.direction
	if runner.loops:
		runner.s = fposmod(runner.s, course.path_length)
	else:
		runner.s = clampf(runner.s, 0.0, course.path_length)
	runner.offset = (runner.offset as Vector3).lerp(Vector3.ZERO, 1.0 - exp(-2.0 * delta))
	outfit.turnout.position = _road_point(runner.s, runner.lateral) + runner.offset
	var along: Vector3 = course.tangent(runner.s) * runner.direction
	runner.heading = lerp_angle(runner.heading, atan2(along.x, along.z), 1.0 - exp(-6.0 * delta))
	var i := int(course.section(runner.s).x)
	var up: Vector3 = (Vector3.UP - course.normal(runner.s) * course.banks[i]
		- course.tangent(runner.s) * course.grade(runner.s)).normalized()
	var right: Vector3 = up.cross(Vector3(sin(runner.heading), 0, cos(runner.heading))).normalized()
	outfit.turnout.basis = Basis(right, up, right.cross(up))


func _road_point(s: float, lateral: float) -> Vector3:
	var p := course.position(s) + course.normal(s) * lateral
	p.y = course.road_height(s, lateral)
	return p


## Distance to the nearest Turnout ahead in the same lane, wrecks included.
func _gap_ahead(runner: Dictionary) -> float:
	var best := INF
	for other in runners:
		if other == runner or not other.has("s") or absf(other.lateral - runner.lateral) >= LANE:
			continue
		var gap: float = (other.s - runner.s) * runner.direction
		if runner.loops:
			gap = fposmod(gap, course.path_length)
			if gap > course.path_length * 0.5:
				continue
		# Dead level: the lower grid slot yields so the pair cannot overlap forever.
		if gap > 0.01 or (absf(gap) <= 0.01 and runners.find(other) < runners.find(runner)):
			best = minf(best, maxf(0.0, gap))
	return best
