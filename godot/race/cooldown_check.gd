extends SceneTree
## Races to the finish headless, then drives 40 s of cool-down lap and checks that
## Turnouts keep rolling on the course at a gentle pace.
## godot --headless --audio-driver Dummy --script res://race/cooldown_check.gd -- --track=short-oval

const RaceScene := preload("res://main.tscn")
var race: Node3D
var deadline := 0


func _initialize() -> void:
	_start.call_deferred()


func _start() -> void:
	race = RaceScene.instantiate()
	race.autoplay = true
	race.embedded = true
	deadline = Time.get_ticks_msec() + 120000
	root.add_child(race)
	race._headless_fast = true
	Engine.max_fps = 240
	race.client.failed.connect(_fail)


func _process(_delta: float) -> bool:
	if Time.get_ticks_msec() >= deadline:
		_fail("Timed out waiting for the finish.")
		return false
	if not is_instance_valid(race) or race.cooldown == null:
		return false
	var cooldown: RefCounted = race.cooldown
	var result := JSON.stringify(race.client.result)
	var start: Dictionary = {}
	var travelled: Dictionary = {}
	var last: Dictionary = {}
	for runner: Dictionary in cooldown.runners:
		start[runner.id] = runner.speed
		travelled[runner.id] = 0.0
		last[runner.id] = runner.outfit.turnout.position
	var worst_jump := 0.0
	var worst_off := 0.0
	for tick in 2400:
		cooldown.step(1.0 / 60.0)
		for runner: Dictionary in cooldown.runners:
			var at: Vector3 = runner.outfit.turnout.position
			var moved: float = at.distance_to(last[runner.id])
			travelled[runner.id] += moved
			worst_jump = maxf(worst_jump, moved)
			last[runner.id] = at
			if runner.follows and not runner.wrecked:
				var here: Vector3 = race.course_data.position(runner.s)
				worst_off = maxf(worst_off, Vector2(at.x - here.x, at.z - here.z).length())
	var rolling := 0
	var standing := 0
	var fastest := 0.0
	for runner: Dictionary in cooldown.runners:
		if runner.wrecked:
			if travelled[runner.id] > 0.01:
				_fail("A wreck moved.")
				return false
			continue
		standing += 1
		fastest = maxf(fastest, runner.speed)
		if travelled[runner.id] > 40.0:
			rolling += 1
	var loops: bool = race.course_data.arena.is_empty() and race.course_data.closed
	print("COOLDOWN %s | %d Turnouts, %d rolling on | end speed <= %.2f m/s | max step %.2f m | max %.2f m from centre (width %.1f)" % [
		race.course_data.id, standing, rolling, fastest, worst_jump, worst_off, race.course_data.width])
	if loops and rolling < standing:
		_fail("Not every standing Turnout kept going round the course.")
	elif fastest > cooldown.CRUISE + 0.01:
		_fail("A Turnout never slowed down.")
	elif worst_jump > 1.5:
		_fail("A Turnout jumped.")
	elif worst_off > race.course_data.width * 0.5 + 1.0:
		_fail("A Turnout left the road.")
	elif result != JSON.stringify(race.client.result):
		_fail("The cool-down changed the result.")
	else:
		print("COOLDOWN PASS")
		race.client.stop()
		quit()
	race = null
	return false


func _fail(message: String) -> void:
	printerr(message)
	if is_instance_valid(race):
		race.client.stop()
	quit(1)
