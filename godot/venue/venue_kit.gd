class_name VenueKit
extends Resource

const DIRECTORY := "res://venue/kits/"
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


static func snapshot_key(venue: Dictionary) -> String:
	var nation := str(venue.get("venue", ""))
	if nation == "classic":
		return "classic"
	var setting := str(venue.get("setting", "wild"))
	var base := setting.trim_prefix("c").trim_prefix("p")
	if venue.get("cavern", false) or venue.get("biome") == "cavern":
		setting = "c" + base
	var region: String = {"highland": "N1", "frost": "N2", "meadow": "N3",
		"mountain": "N4", "cavern": "N4", "coast": "N5", "steppe": "N6",
		"plains": "N7", "desert": "N8"}.get(venue.get("biome", ""), "")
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


func track_settings(time_of_day := "day") -> TrackSettings:
	var settings := TrackSettings.new()
	var terrain: Dictionary = data.terrain
	settings.venue_key = data.key
	settings.snowy_dirt = data.biome == "frost" and not data.cavern
	var registry := read_json("res://venue/assets.json")
	settings.ground_material = _terrain_material(registry, terrain.ground, Color(terrain.ground_color), 0.68)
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
	var lighting: Dictionary = data.lighting
	var sky := ProceduralSkyMaterial.new()
	sky.sky_top_color = Color(lighting.sky_colors[0])
	sky.sky_horizon_color = Color(lighting.sky_colors[1])
	sky.ground_horizon_color = Color(lighting.sky_colors[2])
	sky.ground_bottom_color = Color(data.terrain.ground_color)
	sky.sky_curve = 0.13
	sky.ground_curve = 0.20
	sky.sun_angle_max = 8.0
	if not data.cavern:
		sky.sky_top_color = sky.sky_top_color.darkened(0.24)
		sky.sky_horizon_color = sky.sky_horizon_color.lerp(sky.sky_top_color, 0.06)
		sky.ground_horizon_color = sky.sky_horizon_color
	environment.sky = Sky.new()
	environment.sky.sky_material = sky
	environment.background_mode = Environment.BG_SKY
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(lighting.ambient)
	environment.ambient_light_energy = lighting.ambient_energy
	environment.ambient_light_sky_contribution = 0.0
	environment.fog_enabled = true
	environment.fog_light_color = Color(lighting.fog)
	environment.fog_sun_scatter = 0.0
	environment.fog_density = {
		"cavern": 0.0013, "frost": 0.00042, "coast": 0.00031, "desert": 0.00019,
	}.get(data.biome, 0.00025)
	environment.fog_light_energy = 0.54 if data.cavern else 0.70
	environment.fog_sky_affect = 0.0
	sun.rotation_degrees = Vector3(-21 if data.cavern else -37, -48, 0)
	sun.light_color = Color(lighting.sun_color)
	sun.light_energy = lighting.sun_energy

	if data.cavern:
		return
	match time_of_day:
		"dawn", "dusk":
			var dawn := time_of_day == "dawn"
			sky.sky_top_color = sky.sky_top_color.lerp(Color("#3d5388" if dawn else "#382d60"), 0.76)
			sky.sky_horizon_color = sky.sky_horizon_color.lerp(Color("#efa980" if dawn else "#ec7f63"), 0.78)
			sky.ground_horizon_color = sky.sky_horizon_color
			environment.fog_light_color = sky.sky_horizon_color
			environment.ambient_light_color = Color("#aebada" if dawn else "#c2b7d8")
			sun.rotation_degrees = Vector3(-15, 65 if dawn else -65, 0)
			sun.light_color = Color("#ffd3a5" if dawn else "#ffab78")
			if not dawn:
				environment.ambient_light_energy = maxf(environment.ambient_light_energy, .86)
				sun.light_energy = maxf(sun.light_energy, 1.1)
		"night":
			sky.sky_top_color = Color("#081225")
			sky.sky_horizon_color = Color("#344c75")
			sky.ground_horizon_color = sky.sky_horizon_color
			environment.fog_light_color = Color("#324664")
			environment.ambient_light_color = Color("#a7b9e2")
			environment.ambient_light_energy = 0.85
			sun.rotation_degrees = Vector3(-43, -48, 0)
			sun.light_energy = 0.84
			sun.light_color = Color("#c7d7ff")
