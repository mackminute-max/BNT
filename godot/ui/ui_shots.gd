extends SceneTree
## Opens a real window, plays one race on autopilot and saves screenshots to review/ui/.
## godot --audio-driver Dummy --resolution 1600x900 --script res://ui/ui_shots.gd

const RaceScene := preload("res://main.tscn")
var race: Node3D


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://review/ui"))
	race = RaceScene.instantiate()
	race.embedded = true
	race.config = {"kind": "fixture", "opts": {"track": "short-oval", "laps": 1, "format": "Combat",
		"venue": "N2", "setting": "wild", "tod": "day", "autopilot": true,
		"pick": {"format": "Combat", "difficulty": "easy"}}}
	root.add_child(race)
	race.client.failed.connect(func(message: String):
		printerr(message)
		quit(1))
	await _until(func() -> bool: return race.race_ui.screen == "intro")
	await _shot("intro", 1.5)
	race.client.start()
	await _until(func() -> bool: return race.client.state == "race")
	await _shot("race", 9.0)
	race.client.pause()
	await _until(func() -> bool: return race.race_paused)
	await _shot("pause", 0.8)
	race.client.pause()
	await _until(func() -> bool: return not race.race_paused)
	race._headless_fast = true
	await _until(func() -> bool: return race.cooldown != null)
	race._headless_fast = false
	await _shot("results", 1.5)
	race.race_ui.modal.hide()
	await _shot("cooldown-a", 4.0)
	await _shot("cooldown-b", 3.0)
	race.client.stop()
	quit()


func _until(condition: Callable) -> void:
	var deadline := Time.get_ticks_msec() + 150000
	while not condition.call():
		if Time.get_ticks_msec() > deadline:
			printerr("Timed out; screen ", race.race_ui.screen, " state ", race.client.state)
			quit(1)
			return
		await process_frame


func _shot(name: String, wait: float) -> void:
	await create_timer(wait).timeout
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png("res://review/ui/%s.png" % name)
	print("saved ", name)
