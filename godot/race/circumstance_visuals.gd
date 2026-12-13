extends Node3D

const Circ := preload("res://race/circumstances.gd")
const ArenaArt := preload("res://arena_art.gd")
const Particles := preload("res://race/circumstance_particles.gdshader")
const Flag := preload("res://race/circumstance_flags.gdshader")
const Heat := preload("res://race/heat_shimmer.gdshader")
const Road := preload("res://track/venue_road.gdshader")
const SCUFF_LIMIT := 640

var effects: Dictionary = {}
var flags: Array[Dictionary] = []
var flag_materials: Dictionary = {}
var breath: Array[Dictionary] = []
var course: TrackData
var scene_art: ArenaArt
var station := 0.0
var gust := 0.0
var clock := 0.0
var racing := false
var cavern := false
var wet := false
var muddy := false
var near_track := Vector3.ZERO
var precipitation: GPUParticles3D
var wind_dust: GPUParticles3D
var arcane: GPUParticles3D
var arcane_glow: OmniLight3D
var heat: ShaderMaterial
var scuffs: MultiMesh
var scuff_cursor := 0
var scuff_time := -1.0
var groomed_materials: Array[ShaderMaterial] = []


func build(ids: Array[String], ready: Dictionary, track: TrackData, art: ArenaArt,
		rivals: Dictionary, environment: Environment, sun: DirectionalLight3D) -> void:
	course = track
	scene_art = art
	station = course.start_s
	var venue: Dictionary = ready.venue
	cavern = VenueKit.is_cavern(venue) or course.time_of_day == "cavern"
	if cavern:
		return
	for id in ids:
		var effect := Node3D.new()
		effect.name = id
		add_child(effect)
		effects[id] = effect
	var biome: String = venue.get("biome", VenueKit.get_kit(course.venue_key).data.biome)
	var raining: bool = venue.get("weather") in ["Rain", "Heavy Rain", "Heavy Rain/Mud"] or Circ.RAIN in ids
	var snowing := raining and biome == "frost"
	wet = raining and not snowing
	muddy = wet and venue.get("weather") == "Heavy Rain/Mud"
	if wet or snowing:
		_build_precipitation(effects.get(Circ.RAIN, self), snowing)
		var visibility := 0.60 if muddy or Circ.RAIN in ids else 0.80
		environment.fog_depth_end *= visibility
		environment.fog_depth_begin *= visibility
		environment.fog_light_color = environment.fog_light_color.lerp(Color("#9aa3ad"), 0.38)
		sun.light_energy *= 0.71
	if wet or Circ.FRESH in ids:
		_surface(wet, Circ.FRESH in ids)
	if Circ.FRESH in ids:
		_build_scuffs(effects[Circ.FRESH])
	if wet or Circ.DRY in ids:
		art.style_wheel_dust(wet)
		for outfit: ArenaArt in rivals.values():
			outfit.style_wheel_dust(wet)
	var cold_land := biome in ["frost", "highland", "mountain"]
	if biome == "frost" or (cold_land and course.time_of_day in ["night", "dawn"]):
		var parent: Node3D = effects.get(Circ.COLD, self)
		_add_breath(parent, art)
		for outfit: ArenaArt in rivals.values():
			_add_breath(parent, outfit)
	if (Circ.HEAT in ids or venue.get("weather") == "Extreme Heat") and biome != "frost":
		sun.light_color = sun.light_color.lerp(Color("#ffac60"), 0.39)
		environment.fog_light_color = environment.fog_light_color.lerp(Color("#e8bf8b"), 0.38)
		_build_heat(effects.get(Circ.HEAT, self))
	if Circ.WIND in ids or venue.get("weather") == "Dust/Wind":
		_build_wind(effects.get(Circ.WIND, self))
	if Circ.CROWD in ids:
		_build_crowd(effects[Circ.CROWD])
	if Circ.RIVAL in ids:
		_build_rivalry(effects[Circ.RIVAL], ready.get("rules", {}).get("grudges", []), rivals)
	if Circ.ARCANE in ids:
		_build_arcane(effects[Circ.ARCANE])
	advance(0.0, track.start, track.tangent(track.start_s))


func bind(frame: Dictionary, player_id: Variant) -> void:
	if cavern:
		return
	racing = frame.state == "race"
	gust = float(frame.get("gust", 0.0)) if racing else 0.0
	for racer: Dictionary in frame.racers:
		if racer.id == player_id:
			station = float(racer.s) + course.start_s
			break
	if gust != 0.0 and wind_dust == null:
		_build_wind(self)
	if scuffs != null and racing and float(frame.time) >= scuff_time + 0.09:
		scuff_time = float(frame.time)
		_stamp_scuffs(frame.racers)
		var wear := smoothstep(0.0, 95.0, scuff_time)
		for surface in groomed_materials:
			surface.set_shader_parameter("traffic", wear)


func advance(delta: float, target: Vector3, forward: Vector3) -> void:
	clock += delta
	near_track = target
	if precipitation:
		precipitation.position = target + forward * 10.0 + Vector3.UP * 11.0
	if arcane:
		arcane.position = target + forward * 11.0 + Vector3.UP * 1.3
		arcane_glow.position = target + forward * 8.0 + Vector3.UP * 3.8
		arcane_glow.light_energy = 0.21 + sin(clock * 2.0) * 0.045
	if heat:
		heat.set_shader_parameter("clock", clock)
	if wind_dust:
		var ahead := station + 14.0
		var across := course.normal(ahead) * signf(gust)
		wind_dust.position = course.position(ahead) - across * course.width * 0.35 + Vector3.UP * 0.65
		wind_dust.emitting = gust != 0.0
		if wind_dust.emitting:
			var flow := wind_dust.process_material as ParticleProcessMaterial
			flow.direction = across
			flow.initial_velocity_min = 7.0 + absf(gust) * 1.1
			flow.initial_velocity_max = flow.initial_velocity_min + 4.0
	var force := clampf(absf(gust) / 2.5, 0.0, 1.0)
	for material: ShaderMaterial in flag_materials.values():
		material.set_shader_parameter("clock", clock)
		material.set_shader_parameter("gust_strength", force)
	for row in flags:
		var flag: MeshInstance3D = row.mesh
		if flag.global_position.distance_squared_to(target) > 165.0 * 165.0:
			continue
		var angle: float = row.angle + (PI if gust < 0.0 else 0.0)
		flag.rotation.y = lerp_angle(float(row.angle) + 0.4, angle, minf(force * 5.0, 1.0))
	for row in breath:
		_place_breath(row)


func freeze(paused: bool) -> void:
	var speed := 0.0 if paused else 1.0
	for emitter: GPUParticles3D in find_children("*", "GPUParticles3D", true, false):
		emitter.speed_scale = speed


func _build_precipitation(parent: Node3D, snow: bool) -> void:
	precipitation = _emitter(parent, "Snow Flurries" if snow else "Rain Streaks",
		125 if snow else 256, 2.8 if snow else 0.9, Vector3(23, 4, 21),
		Vector2(0.09, 0.09) if snow else Vector2(0.027, 0.76),
		Color("#dceafaab") if snow else Color("#bcd9ee65"), not snow)
	var material := precipitation.process_material as ParticleProcessMaterial
	material.direction = Vector3(0.19, -1.0, 0.04)
	material.spread = 9.0 if snow else 2.0
	material.initial_velocity_min = 2.0 if snow else 18.0
	material.initial_velocity_max = 3.7 if snow else 23.0
	(precipitation.draw_pass_1.material as ShaderMaterial).set_shader_parameter("slant", 0.19)
	precipitation.preprocess = precipitation.lifetime
	precipitation.emitting = true


func _surface(wet: bool, fresh: bool) -> void:
	for mesh_name in ["Road", "ArenaFloor"]:
		var road := scene_art.find_child(mesh_name, true, false) as MeshInstance3D
		if not road:
			continue
		for index in road.mesh.get_surface_count():
			var base := road.mesh.surface_get_material(index)
			var material: ShaderMaterial
			if base is ShaderMaterial and base.shader == Road:
				material = base.duplicate()
			elif base is StandardMaterial3D:
				material = ShaderMaterial.new()
				material.shader = Road
				material.set_shader_parameter("tile", base.albedo_texture)
				material.set_shader_parameter("tint", base.albedo_color)
			else:
				continue
			material.set_shader_parameter("wet", wet)
			material.set_shader_parameter("groomed", fresh)
			road.set_surface_override_material(index, material)
			if fresh:
				groomed_materials.append(material)


func _build_scuffs(parent: Node3D) -> void:
	var mark := QuadMesh.new()
	mark.orientation = PlaneMesh.FACE_Y
	mark.size = Vector2(0.18, 3.15)
	var ink := StandardMaterial3D.new()
	ink.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ink.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ink.albedo_color = Color("#43342452")
	var fade := Gradient.new()
	fade.offsets = PackedFloat32Array([0.0, 0.68, 1.0])
	fade.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, 0.68), Color(1, 1, 1, 0)])
	var texture := GradientTexture2D.new()
	texture.gradient = fade
	texture.fill = GradientTexture2D.FILL_RADIAL
	texture.fill_from = Vector2(0.5, 0.5)
	texture.fill_to = Vector2(0.5, 0.0)
	ink.albedo_texture = texture
	mark.material = ink
	var pool := MultiMeshInstance3D.new()
	pool.name = "Wheel Scuffs"
	pool.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	scuffs = MultiMesh.new()
	scuffs.transform_format = MultiMesh.TRANSFORM_3D
	scuffs.mesh = mark
	scuffs.instance_count = SCUFF_LIMIT
	scuffs.visible_instance_count = 0
	pool.multimesh = scuffs
	parent.add_child(pool)


func _stamp_scuffs(racers: Array) -> void:
	if not course.arena.is_empty():
		return
	for racer: Dictionary in racers:
		var position_on_frame := Vector3(racer.x, racer.y, racer.z)
		if racer.v < 4.0 or racer.wrecked or racer.finished or near_track.distance_squared_to(position_on_frame) > 65.0 * 65.0:
			continue
		var along := float(racer.s) + course.start_s - 1.1
		var across := course.normal(along)
		var forward := course.tangent(along)
		var ground_forward := (forward + Vector3.UP * course.grade(along)).normalized()
		var slope := (course.road_height(along, 1.0) - course.road_height(along, -1.0)) * 0.5
		var ground_across := (across + Vector3.UP * slope).normalized()
		var ground_up := ground_forward.cross(ground_across).normalized()
		var frame := Basis(ground_across, ground_up, ground_forward).orthonormalized()
		for side in [-1, 1]:
			if int(racer.get("limp", 0)) == side:
				continue
			var lane := float(racer.d) + float(side) * 1.15
			if absf(lane) > course.width * 0.5 - 0.2:
				continue
			var at := course.position(along) + across * lane
			at.y = course.road_height(along, lane) + 0.035
			scuffs.set_instance_transform(scuff_cursor, Transform3D(frame, at))
			scuffs.visible_instance_count = maxi(scuffs.visible_instance_count, scuff_cursor + 1)
			scuff_cursor = (scuff_cursor + 1) % SCUFF_LIMIT


func _add_breath(parent: Node3D, outfit: ArenaArt) -> void:
	for slot in outfit.race_horses.size() + 1:
		var emitter := _emitter(parent, "Breath Vapour", 8, 0.72, Vector3(0.02, 0.02, 0.02),
			Vector2(0.43, 0.31), Color("#e6f5ff84"))
		var flow := emitter.process_material as ParticleProcessMaterial
		flow.spread = 19.0
		flow.gravity = Vector3.UP * 0.9
		flow.initial_velocity_min = 0.7
		flow.initial_velocity_max = 1.5
		breath.append({"outfit": outfit, "slot": slot, "emitter": emitter, "phase": breath.size() * 0.37})


func _place_breath(row: Dictionary) -> void:
	var outfit: ArenaArt = row.outfit
	var emitter: GPUParticles3D = row.emitter
	var close := outfit.turnout.visible and outfit.turnout.global_position.distance_squared_to(near_track) < 52.0 * 52.0
	emitter.emitting = close and fposmod(clock + float(row.phase), 1.45) < 0.28
	if not close:
		return
	var forward := outfit.turnout.global_basis.z.normalized()
	var slot := int(row.slot)
	if slot < outfit.race_horses.size():
		var horse = outfit.race_horses[slot]
		emitter.global_position = horse.bit_position(-1.0).lerp(horse.bit_position(1.0), 0.5) + forward * 0.12
	else:
		emitter.global_position = outfit.driver.to_global(Vector3(0.0, 1.68, 0.23))
	(emitter.process_material as ParticleProcessMaterial).direction = forward + Vector3.UP * 0.24


func _build_heat(parent: Node3D) -> void:
	var layer := CanvasLayer.new()
	layer.layer = -1
	parent.add_child(layer)
	var shimmer := ColorRect.new()
	shimmer.name = "Heat Shimmer"
	shimmer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(shimmer)
	shimmer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	heat = ShaderMaterial.new()
	heat.shader = Heat
	heat.set_shader_parameter("strength", 0.0004)
	shimmer.material = heat


func _build_wind(parent: Node3D) -> void:
	wind_dust = _emitter(parent, "Cross-track Dust", 102, 1.3, Vector3(9.0, 0.32, 9.0),
		Vector2(2.4, 0.36), Color("#e4c59b80"))
	var material := wind_dust.process_material as ParticleProcessMaterial
	material.spread = 9.0
	material.gravity = Vector3(0.0, 0.3, 0.0)
	var count := clampi(ceili(course.path_length / 34.0), 2, 30)
	for index in count:
		var along := float(index) / count * course.path_length
		var side := -1.0 if index % 2 == 0 else 1.0
		_road_flag(parent, along, side, Color("#8b5741"), Color("#e9c886"))


func _build_crowd(parent: Node3D) -> void:
	if not scene_art.venue_dressing:
		return
	var colors: Array = scene_art.venue_dressing.kit.data.colors.banners
	for row: Dictionary in scene_art.venue_dressing.records:
		if not str(row.key).begins_with("crowd:"):
			continue
		var stand := Node3D.new()
		stand.name = "Filled Seats"
		parent.add_child(stand)
		stand.position = row.position
		stand.rotation.y = row.yaw
		stand.scale = row.scale
		var seats: Array[Vector3] = []
		var clothes: Array[Color] = []
		for tier in 5:
			for seat in 14:
				if (seat * 7 + tier * 3) % 13 >= 2:
					continue
				var at := Vector3((seat - 6.5) * 1.2, 1.0 + tier * 0.59, 2.6 - tier * 1.12)
				var color := Color(colors[(seat + tier * 2) % colors.size()])
				seats.append(at)
				clothes.append(color)
				if (seat + tier) % 3 == 0:
					_flag(stand, at + Vector3.UP * 0.65, 0.49, color, color.lightened(0.48), 0.0)
		_seat_fill(stand, seats, clothes)


func _seat_fill(parent: Node3D, seats: Array[Vector3], clothes: Array[Color]) -> void:
	for part in [Vector3(0.28, 0.22, 0.0), Vector3(0.14, 0.13, 0.32)]:
		var mesh := CylinderMesh.new()
		mesh.radial_segments = 5
		mesh.rings = 0
		mesh.top_radius = part.x * 0.86
		mesh.bottom_radius = part.x
		mesh.height = part.y * 2.0
		var colors := StandardMaterial3D.new()
		colors.vertex_color_use_as_albedo = true
		colors.vertex_color_is_srgb = true
		mesh.material = colors
		var figures := MultiMesh.new()
		figures.transform_format = MultiMesh.TRANSFORM_3D
		figures.use_colors = true
		figures.mesh = mesh
		figures.instance_count = seats.size()
		for seat in seats.size():
			figures.set_instance_transform(seat, Transform3D(Basis.IDENTITY, seats[seat] + Vector3.UP * part.z))
			figures.set_instance_color(seat, clothes[seat] if part.z == 0.0 else Color("#b78761"))
		var instance := MultiMeshInstance3D.new()
		instance.multimesh = figures
		instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		parent.add_child(instance)


func _build_rivalry(parent: Node3D, grudges: Array, rivals: Dictionary) -> void:
	var rival: ArenaArt
	for grudge: Dictionary in grudges:
		if grudge.profile in ["grudgeMatch", "aggressor"] and rivals.has(grudge.id):
			rival = rivals[grudge.id]
			break
	if not rival:
		return
	for offset in [4.0, 25.0, 67.0, 108.0]:
		var along := course.start_s + float(offset)
		if not course.closed and along > course.path_length:
			break
		_road_flag(parent, along, -1.0, Color(scene_art.team_color), Color(scene_art.trim_color), 1.56)
		_road_flag(parent, along, 1.0, Color(rival.team_color), Color(rival.trim_color), 1.56)


func _road_flag(parent: Node3D, along: float, side: float, color: Color, trim: Color, size := 1.08) -> void:
	if not course.arena.is_empty():
		return
	var across := course.normal(along)
	var at := course.position(along) + across * side * (course.width * 0.5 + 3.2)
	if not scene_art.track_builder.scenery_clear(Vector2(at.x, at.z), 0.25, 1.35):
		return
	at.y = scene_art.track_builder.ground_height(at)
	var pole := CylinderMesh.new()
	pole.top_radius = 0.05
	pole.bottom_radius = 0.085
	pole.height = 4.25
	pole.radial_segments = 6
	var wood := StandardMaterial3D.new()
	wood.albedo_color = Color("#59402e")
	pole.material = wood
	var post := MeshInstance3D.new()
	post.mesh = pole
	post.position = at + Vector3.UP * pole.height * 0.5
	parent.add_child(post)
	_flag(parent, at + Vector3.UP * (pole.height - 0.43), size, color, trim, atan2(-across.z, across.x), across)


func _flag(parent: Node3D, at: Vector3, size: float, color: Color, trim: Color, angle: float,
		across := Vector3.ZERO) -> void:
	var key := [color, trim]
	if not flag_materials.has(key):
		var paint := ShaderMaterial.new()
		paint.shader = Flag
		paint.set_shader_parameter("primary", color)
		paint.set_shader_parameter("trim", trim)
		flag_materials[key] = paint
	var cloth := PlaneMesh.new()
	cloth.orientation = PlaneMesh.FACE_Z
	cloth.size = Vector2(size, size * 0.72)
	cloth.subdivide_width = 9
	cloth.center_offset = Vector3(size * 0.5, 0.0, 0.0)
	cloth.material = flag_materials[key]
	var mesh := MeshInstance3D.new()
	mesh.name = "Wind Flag"
	mesh.mesh = cloth
	mesh.position = at
	mesh.rotation.y = angle
	mesh.extra_cull_margin = 0.7
	mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mesh)
	if across != Vector3.ZERO:
		flags.append({"mesh": mesh, "angle": angle})


func _build_arcane(parent: Node3D) -> void:
	arcane = _emitter(parent, "Arcane Motes", 69, 3.4, Vector3(14.0, 2.0, 18.0),
		Vector2(0.14, 0.14), Color("#c2a0f6af"))
	var motion := arcane.process_material as ParticleProcessMaterial
	motion.direction = Vector3.UP
	motion.spread = 57.0
	motion.initial_velocity_min = 0.19
	motion.initial_velocity_max = 0.52
	arcane.preprocess = 2.0
	arcane.emitting = true
	arcane_glow = OmniLight3D.new()
	arcane_glow.name = "Arcane Glow"
	arcane_glow.light_color = Color("#ae8bea")
	arcane_glow.omni_range = 17.0
	parent.add_child(arcane_glow)


func _emitter(parent: Node3D, label: String, count: int, life: float, extent: Vector3, size: Vector2,
		tint: Color, streak := false) -> GPUParticles3D:
	var emitter := GPUParticles3D.new()
	emitter.name = label
	emitter.emitting = false
	emitter.amount = count
	emitter.lifetime = life
	emitter.visibility_aabb = AABB(Vector3(-42.0, -27.0, -42.0), Vector3(84.0, 57.0, 84.0))
	var process := ParticleProcessMaterial.new()
	process.gravity = Vector3.ZERO
	process.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	process.emission_box_extents = extent
	process.scale_min = 0.55
	process.scale_max = 1.3
	var ramp := Gradient.new()
	ramp.offsets = PackedFloat32Array([0.0, 0.18, 0.63, 1.0])
	ramp.colors = PackedColorArray([Color(1, 1, 1, 0), Color.WHITE, Color.WHITE, Color(1, 1, 1, 0)])
	var gradient := GradientTexture1D.new()
	gradient.gradient = ramp
	process.color_ramp = gradient
	emitter.process_material = process
	var quad := QuadMesh.new()
	quad.size = size
	var shader := ShaderMaterial.new()
	shader.shader = Particles
	shader.set_shader_parameter("tint", tint)
	shader.set_shader_parameter("streak", streak)
	quad.material = shader
	emitter.draw_pass_1 = quad
	emitter.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(emitter)
	return emitter
