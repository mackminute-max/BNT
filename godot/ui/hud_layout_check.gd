extends SceneTree
## Headless geometry check. Pass -- --hud-shots in a rendered run for two live-race captures.

const HUD = preload("res://ui/race_hud.gd")
const Pace = preload("res://ui/hud/pace.gd")
const RaceScene = preload("res://main.tscn")
const WINDOW_SIZES := [Vector2i(1920, 1080), Vector2i(1120, 630), Vector2i(1024, 768), Vector2i(2560, 1080)]
const ANGLES := [PI, PI * 1.5, TAU, TAU]
const SPEEDS := [0.0, 20.0, 40.0, 60.0]
const STAMINA := [100.0, 76.0, 40.0, 5.5]

var failures := 0


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	root.mode = Window.MODE_WINDOWED
	if "--hud-shots" in OS.get_cmdline_user_args():
		if DisplayServer.get_name() == "headless":
			printerr("HUD captures require a rendered Godot window.")
			quit(1)
			return
		await _capture_race()
		quit(failures)
		return
	var hud := HUD.new()
	root.add_child(hud)
	var course := TrackData.new()
	course.points = PackedVector3Array([Vector3.ZERO, Vector3(100, 0, 0), Vector3(100, 0, 40)])
	course.distances = PackedFloat32Array([0, 100, 140])
	course.path_length = 140
	course.finish_s = 115
	var track := {"name": "The Extremely Long Championship Event Title for Text Fitting",
		"kind": "Race", "pointFields": ["x", "z"], "points": [[0, 0], [100, 0], [100, 40]], "closed": false}
	for window in WINDOW_SIZES:
		root.size = window
		await process_frame
		for count in [3, 10]:
			var sample := _field(count)
			hud.setup({"field": sample.field, "track": track, "format": "Combat", "laps": 3}, course)
			hud.set_circumstances([])
			hud.pad = count == 10
			hud.event_received({"type": "radio", "who": "WBNT", "text":
				"The crowd is on its feet as the Turnouts come down the straight into the next turn."})
			for index in SPEEDS.size():
				var racer: Dictionary = sample.racers[-1]
				racer.v = SPEEDS[index]
				racer.stamina = STAMINA[index]
				var state := "countdown" if index == 0 else "race"
				hud.bind({"state": state, "countdown": 2.0, "time": 66.14, "racers": sample.racers,
					"finishOrder": []}, "gallop")
				await process_frame
				await process_frame
				var pace: Pace = hud.new_hud.pace
				_expect(is_equal_approx(pace.needle_angle(), ANGLES[index]),
					"Dial binding failed at %s m/s." % racer.v)
				_check_rects(hud, window)
			var list: Control = hud.new_hud.positions
			_expect(list.order.size() - list.first_row == mini(8, count) and list.order[-1].id == count - 1,
				"The player is missing from the trimmed standings.")
			print("HUD %s, %d rows (%d displayed), speeds %s, long event and house names" %
				[window, count, mini(8, count), SPEEDS])
		_check_surge(hud, window)
	if failures == 0:
		print("HUD LAYOUT PASS | no overlaps or off-screen zones")
	quit(int(failures > 0))


func _check_surge(hud: HUD, window: Vector2i) -> void:
	var pace: Pace = hud.new_hud.pace
	var race_frame := hud.frame.duplicate(true)
	var racer: Dictionary = race_frame.racers[-1]
	var rival: Dictionary = race_frame.racers[0]
	racer.whip = true
	race_frame.events = []
	for max_ticks in [4, 6, 8, 10]:
		racer.surgeMax = max_ticks
		for count in range(max_ticks + 1):
			for refill: float in [0.0, 0.5]:
				racer.surge = count
				racer.surgeRefill = refill
				hud.bind(race_frame, "gallop")
				var next_tick_fill := refill if count < max_ticks else 0.0
				_expect(pace.surge_count == count and pace.surge_max == max_ticks
					and is_equal_approx(pace.surge_refill, next_tick_fill)
					and is_equal_approx(pace.surge_fill_end(), 125.0 + 77.0 * (count + next_tick_fill)),
					"Incorrect Surge fill at %d/%d with refill %s." % [count, max_ticks, refill])
				_expect(pace.surge_ready() == (count > 0), "Incorrect ready state at %d/%d." % [count, max_ticks])
		racer.surge = max_ticks - 1
		racer.surgeRefill = 1.0
		racer.boostLeft = 2.0
		race_frame.events = [{"type": "surge", "r": rival.id, "left": rival.surge, "max": rival.surgeMax,
			"time": race_frame.time}]
		hud.bind(race_frame, "gallop")
		_expect(pace.press_left == 0.0, "A rival Surge event or held whip triggered the player flash.")
		race_frame.events = [{"type": "surge", "r": racer.id, "left": racer.surge, "max": racer.surgeMax,
			"time": race_frame.time}]
		hud.bind(race_frame, "gallop")
		_expect(pace.press_left > 0.0 and pace.boost_left == 2.0 and not pace.surge_ready(),
			"The player's Surge event did not start the boost with a press flash.")
		_expect(is_equal_approx(pace.surge_fill_end(), 125.0 + 77.0 * max_ticks),
			"A completed refill did not reach the final gutter.")
		race_frame.events = []
		racer.surgeRefill = 0.5
		pace._process(0.21)
		_expect(pace.press_left == 0.0, "Press flash did not clear.")
		for seconds in [1.0, 0.25, 0.0]:
			race_frame.time += racer.boostLeft - seconds
			racer.boostLeft = seconds
			hud.bind(race_frame, "gallop")
			_expect(pace.boost_left == seconds and pace.surge_ready() == (seconds == 0.0),
				"Boost countdown or readiness failed at %s seconds." % seconds)
			_expect(pace.press_left == 0.0, "A later frame without a Surge event retriggered the flash.")
		race_frame.time += 0.25
		var frame := pace.surge_frame_rect()
		var expected_width: float = 476.0 - (10 - max_ticks) * 77.0 * 365.0 / 1024.0
		_expect(is_equal_approx(frame.size.x, expected_width), "Surge frame width failed for %d ticks." % max_ticks)
		var bounds := Rect2(Vector2.ZERO, pace.size)
		_expect(bounds.encloses(frame) and frame.position.y >= Pace.DIAL_DRAW_BOTTOM,
			"Surge row overlaps the dial or exceeds the pace zone at %d ticks, %s." % [max_ticks, window])
		for overlay: Rect2 in [Pace.WHIP_ICON, Pace.WHIP_LABEL, Pace.WHIP_PROMPT, Pace.BOOST_READOUT]:
			_expect(frame.encloses(overlay), "A Surge overlay escaped the frame at %d ticks." % max_ticks)
	print("Surge %s | 4/6/8/10 ticks, all counts, refill, boost countdown, press and dial clearance" % window)


func _field(count: int) -> Dictionary:
	var field := []
	var racers := []
	for i in count:
		field.append({"id": i, "player": i == count - 1, "name": "Driver %d" % i,
			"house": "The Very Long House Name of Turnout %d" % i, "emblem": "tower",
			"weapon": "crossbow", "item": "potion", "abilities":
				[{"id": "thunder", "uses": 3, "tier": 3}, {"id": "focus", "uses": 1, "tier": 1}]})
		racers.append({"id": i, "s": 99 - i, "x": 99 - 8 * i, "z": 0, "v": 0.0, "lap": 0,
			"finished": false, "wrecked": false, "whip": false, "stamina": 100.0,
			"surge": 3, "surgeMax": 4, "surgeRefill": 0.0, "boostLeft": 0.0,
			"hp": {"driver": 24, "chariot": 100, "beasts": [72, 86]}, "nerve": 80, "wear": 92,
			"endurance": 50, "item": "potion", "ability": null, "javs": 7, "swingCooldown": 1.25,
			"aim": 0, "lance": 0})
	return {"field": field, "racers": racers}


func _check_rects(hud: Control, window: Vector2i) -> void:
	var canvas := Rect2(Vector2.ZERO, hud.size)
	var zones: Array[Control] = []
	for node in hud.new_hud.get_children():
		zones.append(node)
	for node in hud._message_root.get_children():
		if node.visible and node.size.y > 0.0:
			zones.append(node)
	for a in zones.size():
		var first := zones[a].get_global_rect()
		_expect(canvas.grow(0.5).encloses(first), "%s off-screen %s at %s" % [zones[a].name, first, window])
		if zones[a].get_parent() == hud.new_hud:
			_expect(canvas.grow(-47.5).encloses(first), "%s outside safe margin at %s" % [zones[a].name, window])
		for b in range(a + 1, zones.size()):
			var second := zones[b].get_global_rect()
			_expect(not first.intersects(second), "%s %s overlaps %s %s at %s" %
				[zones[a].name, first, zones[b].name, second, window])


func _expect(ok: bool, detail: String) -> void:
	if not ok:
		failures += 1
		printerr("FAIL ", detail)


func _capture_race() -> void:
	root.size = Vector2i(1120, 630)
	var race := RaceScene.instantiate()
	race.embedded = true
	race.config = {"kind": "fixture", "opts": {"track": "short-oval", "laps": 3, "format": "Combat",
		"venue": "N2", "setting": "wild", "tod": "day", "autopilot": true,
		"pick": {"format": "Combat", "difficulty": "easy", "weapon": "mace", "ability": "thunder", "item": "potion"}}}
	root.add_child(race)
	if not await _until(func() -> bool: return race.race_ui.screen == "intro"):
		race.client.stop()
		return
	race.client.start()
	if not await _until(func() -> bool: return race.client.state == "race"):
		race.client.stop()
		return
	await create_timer(6.0).timeout
	await _shot("race-1120x630")
	root.size = Vector2i(1024, 768)
	await create_timer(1.0).timeout
	await _shot("race-4x3")
	race.client.stop()


func _until(condition: Callable) -> bool:
	var deadline := Time.get_ticks_msec() + 30000
	while not condition.call() and Time.get_ticks_msec() < deadline:
		await process_frame
	var ok: bool = condition.call()
	_expect(ok, "Timed out waiting for the live race capture.")
	return ok


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	var path := "res://review/hud/%s.png" % name
	var result := root.get_texture().get_image().save_png(path)
	_expect(result == OK, "Could not save " + path)
	if result == OK:
		print("Saved ", path)
