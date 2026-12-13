class_name VenueKit
extends Resource

const DIRECTORY := "res://venue/kits/"
# Sun tint and energy, direction toward the light, ambient tint and energy, haze, ground and rim.
const DAYS := {
	"classic": ["#fff4dc", 1.14, Vector3(-0.45, 0.82, 0.35), "#dcefff", 0.65, "#dfd3b3", "#9b8f52", 0.08],
	"N1": ["#fff4df", 1.04, Vector3(-0.51, 0.78, 0.30), "#d2e2ed", 0.65, "#aebcaa", "#748164", 0.1],
	"N2": ["#edf5ff", 1.14, Vector3(-0.58, 0.66, 0.41), "#d1e7ff", 0.76, "#c9dbed", "#c6cfda", 0.15],
	"N3": ["#fff1c9", 1.17, Vector3(-0.40, 0.86, 0.33), "#e9f5db", 0.69, "#ccdda9", "#809953", 0.09],
	"N4": ["#f0e6df", 0.98, Vector3(-0.61, 0.70, 0.29), "#c5ccdc", 0.61, "#a8adbb", "#756c62", 0.16],
	"N5": ["#fff1d3", 1.18, Vector3(-0.41, 0.82, 0.39), "#d8f5f7", 0.71, "#a9d9dc", "#9d9661", 0.11],
	"N6": ["#ffe4b1", 1.22, Vector3(-0.50, 0.77, 0.38), "#e2dbbf", 0.63, "#d9c298", "#a38a56", 0.1],
	"N7": ["#fff0d8", 1.10, Vector3(-0.36, 0.88, 0.31), "#e3e5fc", 0.67, "#aaaec8", "#a8a070", 0.13],
	"N8": ["#ffe8bc", 1.27, Vector3(-0.38, 0.89, 0.27), "#f2dfc1", 0.64, "#e4c397", "#c39b62", 0.10],
}
const FOG := {
	"plains": Vector2(255, 970), "highland": Vector2(180, 820), "frost": Vector2(115, 640),
	"meadow": Vector2(225, 865), "mountain": Vector2(150, 740), "coast": Vector2(205, 910),
	"steppe": Vector2(255, 1030), "desert": Vector2(320, 1210), "cavern": Vector2(54, 330),
}
const MOODS := {
	"dawn": {
		"direction": Vector3(0.75, 0.32, -0.35), "sun": "#ffc49a", "energy": 0.75, "ambient": "#ffd8e4", "fill": 0.84,
		"sky": ["#5a6fb4", "#f0a6b4", "#ffd2a0"], "sky_mix": 0.75, "fog": "#e8b8b8", "fog_mix": 0.55,
		"far": 0.86, "scatter": 0.11, "rim": 0.17, "gain": "#ffe8e0", "sat": 0.95,
	},
	"dusk": {
		"direction": Vector3(-0.8, 0.3, 0.3), "sun": "#ffb684", "energy": 0.86, "ambient": "#ffcfb0", "fill": 0.87,
		"sky": ["#46508a", "#d08890", "#ffc082"], "sky_mix": 0.60, "fog": "#d29a88", "fog_mix": 0.42,
		"far": 0.88, "scatter": 0.13, "rim": 0.22, "gain": "#ffeadc", "bright": 0.99,
	},
	"night": {
		"direction": Vector3(0.35, 0.70, -0.4), "sun": "#9ab8ff", "energy": 0.62, "ambient": "#8299ce", "fill": 0.76,
		"sky": ["#060a1e", "#14204a", "#2c3a6a"], "sky_mix": 0.92, "fog": "#1c2648", "fog_mix": 0.75,
		"far": 0.70, "rim": 0.30, "gain": "#c8d8ff", "sat": 0.82, "bright": 1.08,
	},
	"cavern": {
		"direction": Vector3(0.35, 0.70, -0.4), "sun": "#9ab8ff", "energy": 0.53, "ambient": "#b4a0b7", "fill": 0.82,
		"sky": ["#050406", "#0e0c14", "#1c1820"], "sky_mix": 1.0, "fog": "#14121c", "fog_mix": 0.85,
		"far": 0.72, "rim": 0.25, "gain": "#e2d8f8", "sat": 0.88, "bright": 1.08,
	},
}
static var cache: Dictionary[String, VenueKit] = {}
var data: Dictionary


static func read_json(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	var value: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	return value if value is Dictionary else {}


static func keys() -> PackedStringArray:
	var result := PackedStringArray(["classic"])
	for file in DirAccess.get_files_at(DIRECTORY):
		if file.begins_with("N") and file.ends_with(".json"):
			result.append(file.get_basename())
	result.sort()
	return result


static func get_kit(key: String) -> VenueKit:
	if key.contains("/") or key.contains("\\") or not FileAccess.file_exists(DIRECTORY + key + ".json"):
		key = "classic"
	if not cache.has(key):
		var result := VenueKit.new()
		result.data = read_json(DIRECTORY + key + ".json")
		cache[key] = result
	return cache[key]


static func is_cavern(venue: Dictionary) -> bool:
	return bool(venue.get("cavern", false)) or venue.get("biome") == "cavern"


static func snapshot_time(venue: Dictionary) -> String:
	return "cavern" if is_cavern(venue) else str(venue.get("timeOfDay", "day"))


static func snapshot_key(venue: Dictionary) -> String:
	var nation := str(venue.get("venue", ""))
	if nation == "classic" and not is_cavern(venue):
		return "classic"
	var setting := str(venue.get("setting", "wild"))
	var base := setting.trim_prefix("c").trim_prefix("p")
	if is_cavern(venue):
		setting = "c" + base
	var region: String = {"highland": "N1", "frost": "N2", "meadow": "N3",
		"mountain": "N4", "cavern": "N4", "coast": "N5", "steppe": "N6",
		"plains": "N7", "desert": "N8"}.get("cavern" if is_cavern(venue) else venue.get("biome", ""), "")
	var available := keys()
	for key: String in [nation + "-" + setting, region + "-" + setting,
			nation + "-" + base, region + "-" + base, nation + "-wild", region + "-wild"]:
		if key in available:
			return key
	return "classic"


func asset_ids() -> Array:
	var terrain: Dictionary = data.terrain
	var lighting: Dictionary = data.lighting
	var ids: Array = [terrain.ground, terrain.verge, lighting.sky, lighting.sun, data.skyline]
	for road in terrain.roads.values():
		ids.append(road.id)
	for group in ["buildings", "vegetation", "rocks", "props", "landmarks"]:
		ids.append_array(data[group])
	ids.append_array(data.trackside.values())
	if not data.field.is_empty():
		ids.append(data.field)
	return ids


func resolved_time(time_of_day: String) -> String:
	if data.cavern:
		return "cavern"
	return time_of_day if MOODS.has(time_of_day) else "day"


func track_settings(time_of_day := "day") -> TrackSettings:
	time_of_day = resolved_time(time_of_day)
	var settings := TrackSettings.new()
	var terrain: Dictionary = data.terrain
	settings.venue_key = data.key
	settings.snowy_dirt = data.biome == "frost" and not data.cavern
	var registry := read_json("res://venue/assets.json")
	var ground := Color(terrain.ground_color)
	if time_of_day != "cavern":
		ground = ground.lerp(Color(DAYS[data.nation][6]), 0.42)
	settings.ground_material = _terrain_material(registry, terrain.ground, ground, 0.68)
	settings.verge_material = _terrain_material(registry, terrain.verge, Color(terrain.verge_color), 0.58)
	settings.rail_material = TrackBuilder._solid(Color(data.colors.stone).lerp(Color("#3a2d2f"), 0.53), true)
	for surface in terrain.roads:
		var road: Dictionary = terrain.roads[surface]
		var tile: String = "loose_gravel_01" if surface in ["stone", "gravel"] else "packed_dirt_01"
		var tint := Color(road.tint)
		if surface == "dirt" and not data.cavern:
			match data.biome:
				"frost":
					tile = "thin_snow_01"
					tint = Color("#c2c8cc")
				"desert":
					tint = Color("#d6ad72")
		match surface:
			"stone":
				tint = tint.lerp(Color(data.colors.stone), 0.62).lightened(0.20)
			"gravel":
				tint = tint.lerp(Color(data.colors.stone), 0.32)
				if data.biome == "frost":
					tint = tint.lightened(0.18)
			"sand":
				tint = tint.lerp(Color(terrain.ground_color), 0.24) if data.biome == "desert" else tint
		if data.cavern:
			tint = tint.lerp(Color("#5d4644"), 0.66)
		elif time_of_day == "night":
			tint = tint.lerp(Color("#9daec8"), .28).lightened(.12)
		elif time_of_day == "dusk":
			tint = tint.lightened(.10)
		var material := ShaderMaterial.new()
		material.shader = preload("res://track/venue_road.gdshader")
		material.set_shader_parameter("tile", TrackBuilder._tile(tile).albedo_texture)
		material.set_shader_parameter("tint", tint)
		settings.road_materials[surface] = material
	return settings


func _terrain_material(registry: Dictionary, id: String, tint: Color, strength: float) -> Material:
	var spec: Dictionary = registry.get(id, {})
	if spec.has("tile"):
		return TrackBuilder._tile(spec.tile, Color.WHITE.lerp(tint, strength))
	return TrackBuilder._solid(tint, true)


func light(environment: Environment, sun: DirectionalLight3D, time_of_day := "day") -> void:
	time_of_day = resolved_time(time_of_day)
	var lighting: Dictionary = data.lighting
	var day: Array = DAYS[data.nation]
	var mood: Dictionary = MOODS.get(time_of_day, {})
	var sky_mix: float = mood.get("sky_mix", 0.55)
	var sky_colors: Array = mood.get("sky", ["#2a72dc", "#6cb8ff", "#d6f0ff"])
	var sky := ProceduralSkyMaterial.new()
	sky.sky_top_color = Color(lighting.sky_colors[0]).lerp(Color(sky_colors[0]), sky_mix)
	sky.sky_horizon_color = Color(lighting.sky_colors[1]).lerp(Color(sky_colors[1]), sky_mix)
	sky.ground_horizon_color = Color(lighting.sky_colors[2]).lerp(Color(sky_colors[2]), sky_mix)
	sky.ground_bottom_color = Color("#1a1412" if time_of_day == "cavern" else data.terrain.ground_color)
	sky.sky_curve = 0.13
	sky.ground_curve = 0.20
	sky.sun_angle_max = 0.0 if time_of_day in ["night", "cavern"] else 8.0
	environment.sky = Sky.new()
	environment.sky.sky_material = sky
	environment.background_mode = Environment.BG_SKY
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(mood.get("ambient", day[3]))
	environment.ambient_light_energy = float(mood.get("fill", day[4]))
	environment.ambient_light_sky_contribution = 0.0
	environment.fog_enabled = true
	environment.fog_mode = Environment.FOG_MODE_DEPTH
	environment.fog_depth_begin = fog_distances(time_of_day).x
	environment.fog_depth_end = fog_distances(time_of_day).y
	environment.fog_depth_curve = 1.45
	environment.fog_density = 0.72
	var haze := Color(lighting.fog).lerp(Color(day[5]), 0.58)
	environment.fog_light_color = haze.lerp(Color(mood.get("fog", "#cfe6ff")), float(mood.get("fog_mix", 0.3)))
	environment.fog_light_energy = 0.57 if time_of_day == "cavern" else 0.72
	environment.fog_sky_affect = 0.0
	environment.fog_sun_scatter = float(mood.get("scatter", 0.0))
	var direction: Vector3 = mood.get("direction", day[2])
	sun.basis = Basis.looking_at(-direction, Vector3.UP)
	sun.light_color = Color(mood.get("sun", day[0]))
	sun.light_energy = float(mood.get("energy", day[1]))
	var rim := sun.get_node_or_null("Venue Rim") as DirectionalLight3D
	if not rim:
		rim = DirectionalLight3D.new()
		rim.name = "Venue Rim"
		rim.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
		sun.add_child(rim)
		rim.top_level = true
	rim.basis = Basis.looking_at(Vector3(direction.x, -0.42, direction.z), Vector3.UP)
	rim.light_color = Color("#91b5ff" if time_of_day in ["night", "cavern"] else "#ffe2b1")
	rim.light_energy = float(mood.get("rim", day[7]))


func fog_distances(time_of_day: String) -> Vector2:
	time_of_day = resolved_time(time_of_day)
	var distances: Vector2 = FOG.cavern if time_of_day == "cavern" else FOG.get(data.biome, FOG.plains)
	# The two coasts have different maritime haze even at the same time of day.
	if data.nation == "N7":
		distances *= 0.83 if data.biome == "coast" else 0.92
	var far_scale: float = MOODS.get(time_of_day, {}).get("far", 1.0)
	return Vector2(distances.x * 1.2, distances.y * 1.15) * far_scale


func configure_look(effect: MeshInstance3D, time_of_day: String, fog_end: float) -> void:
	effect.mood(MOODS.get(resolved_time(time_of_day), {}), fog_end)
