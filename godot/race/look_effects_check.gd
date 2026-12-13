extends SceneTree

const Art := preload("res://arena_art.gd")
const Circ := preload("res://race/circumstances.gd")
const Visuals := preload("res://race/circumstance_visuals.gd")
const Look := preload("res://race/look_effects.gd")

var failures := 0


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var art := Art.new()
	var sun := DirectionalLight3D.new()
	var environment := Environment.new()
	root.add_child(art)
	root.add_child(sun)
	var track := TrackData.from_file("res://data/tracks/short-oval.json")
	var ids: Array[String] = [Circ.WIND, Circ.COLD, Circ.HEAT, Circ.ARCANE]
	for venue: Dictionary in [
		{"venue": "N4", "biome": "mountain", "cavern": true, "timeOfDay": "day", "weather": "Rain"},
		{"venue": "classic", "biome": "cavern", "timeOfDay": "day", "weather": "Dust/Wind"},
		{"venue": "N2", "biome": "frost", "timeOfDay": "day", "weather": "Rain"},
		{"venue": "N2", "biome": "frost", "timeOfDay": "day", "weather": "Clear", "snow": true},
		{"venue": "N8", "biome": "desert", "timeOfDay": "night", "weather": "Rain", "snow": true},
	]:
		track.venue_key = VenueKit.snapshot_key(venue)
		track.time_of_day = VenueKit.snapshot_time(venue)
		var view := Visuals.new()
		root.add_child(view)
		var effects := ids.duplicate()
		if not VenueKit.is_cavern(venue):
			effects.erase(Circ.WIND)
		view.build(effects, {"venue": venue}, track, art, {}, environment, sun)
		if VenueKit.is_cavern(venue):
			view.bind({"state": "race", "gust": 3.0, "racers": []}, "player")
			expect(view.get_child_count() == 0, "cavern does not create circumstance or weather nodes")
			expect(track.time_of_day == "cavern" and VenueKit.get_kit(track.venue_key).data.cavern, "cavern override selects cavern kit and time")
		else:
			var snow := view.precipitation != null and view.precipitation.name == "Snow Flurries"
			expect(snow == (venue.biome == "frost" and venue.weather == "Rain"), "snow requires frost and rain")
			if venue.biome == "desert":
				expect(view.breath.is_empty() and view.precipitation.name == "Rain Streaks", "desert rain never becomes snow or breath vapour")
			else:
				expect(view.heat == null, "frost suppresses heat shimmer")
		view.free()
	var look := Look.new()
	var ui := preload("res://ui/race_ui.gd").new()
	root.add_child(look)
	root.add_child(ui)
	ui.look_effects_changed.connect(look.set_enabled)
	look.set_enabled(true)
	expect(look.is_visible_in_tree(), "enabled pass is visible")
	ui.look_effects_changed.emit(false)
	expect(not look.is_visible_in_tree(), "settings signal removes the entire pass")
	ui.look_effects_changed.emit(true)
	expect(look.is_visible_in_tree(), "settings signal restores the pass")
	print("Look and weather check, failures: ", failures)
	quit(int(failures != 0))


func expect(condition: bool, label: String) -> void:
	if not condition:
		failures += 1
		printerr("FAIL: ", label)
