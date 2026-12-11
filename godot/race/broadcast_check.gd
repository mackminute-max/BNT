extends SceneTree

const Director := preload("res://race/broadcast_director.gd")
const Course := preload("res://track/protocol_course.gd")


func _initialize() -> void:
	var source := FileAccess.open(OS.get_cmdline_user_args()[0], FileAccess.READ)
	var failures := 0
	while not source.eof_reached():
		var line := source.get_line()
		if line.is_empty():
			continue
		var fixture: Dictionary = JSON.parse_string(line)
		var ready: Dictionary = fixture.ready
		var course := Course.adapt(ready.track, ready.venue, int(ready.laps), false)
		var director := Director.new(course, ready, fixture.featured)
		var cuts: Array = []
		for i in fixture.frames.size():
			var input: Dictionary = fixture.frames[i]
			var shot := director.update(1.0 / 30.0, input, input.events)
			if not (shot.pos as Vector3).is_finite() or not (shot.look as Vector3).is_finite() or not is_finite(shot.fov):
				printerr("Non-finite shot in ", fixture.name, " at frame ", i)
				failures += 1
				break
			if shot.cut:
				cuts.append([shot.kind, i])
		var terminal: Dictionary = fixture.terminal
		var final_shot := director.update(1.0 / 30.0, terminal, terminal.events)
		if final_shot.kind != "results":
			printerr("Expected an immediate results orbit in ", fixture.name)
			failures += 1
		var expected: Array = fixture.cuts
		var same := expected.size() == cuts.size()
		if same:
			for i in cuts.size():
				if expected[i][0] != cuts[i][0] or absi(int(expected[i][1]) - int(cuts[i][1])) > 3:
					same = false
					break
		if same:
			print("PASS WBNT ", fixture.name, " (", cuts.size(), " cuts within 3 frames)")
		else:
			printerr(fixture.name, " JS cuts: ", expected, "\nGodot cuts: ", cuts)
			failures += 1
	quit(int(failures > 0))
