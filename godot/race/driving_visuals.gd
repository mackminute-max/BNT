extends Node3D
## Presentation only. Continuous effects read race frames and impacts read hurt events.

const ArenaArt := preload("res://arena_art.gd")
const Settings := preload("res://race/visual_settings.gd")
const DUST := {"dirt": "#b08a5a", "stone": "#c9c2b2", "gravel": "#a09a8c", "sand": "#e0c792", "mud": "#6b4e36"}
const ABILITIES := {
	"thunder": "#ffd040", "secondwind": "#7fd6ff", "brace": "#c8d0d8", "perfectline": "#80ff90",
	"savage": "#ff4a30", "focus": "#c890ff", "breath": "#9fffe0", "steady": "#ffa860",
}

var course: TrackData
var frames: Array = []
var outfits: Dictionary = {}
var hoof_contacts: Dictionary = {}
var player: Variant
var active := false
var medium := false
var wet := false
var muddy := false
var pool: MultiMesh
var motes: Array[Dictionary] = []
var elapsed := 0.0
var cursor := 0
var rng := RandomNumberGenerator.new()


func build(track: TrackData, followed: Variant, visuals: Node3D) -> void:
	course = track
	player = followed
	medium = Settings.medium_detail()
	wet = visuals.wet
	muddy = visuals.muddy
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.vertex_color_use_as_albedo = true
	material.vertex_color_is_srgb = true
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.render_priority = 2
	var piece := BoxMesh.new()
	piece.material = material
	pool = MultiMesh.new()
	pool.transform_format = MultiMesh.TRANSFORM_3D
	pool.use_colors = true
	pool.mesh = piece
	pool.instance_count = 88 if medium else 160
	pool.visible_instance_count = 0
	var display := MultiMeshInstance3D.new()
	display.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	display.multimesh = pool
	add_child(display)


func bind(frame: Dictionary, player_art: ArenaArt, rivals: Dictionary) -> void:
	active = frame.state == "race"
	frames = frame.racers
	for racer: Dictionary in frames:
		var outfit: ArenaArt = player_art if racer.id == player else rivals.get(racer.id)
		if outfit:
			outfits[racer.id] = outfit
			var terrain := surface(racer)
			var tint := Color(DUST.get(terrain, DUST.dirt))
			if wet:
				tint = Color("#5a4430" if muddy or terrain == "mud" else "#b8c4cc")
			outfit.set_dust_tint(tint)


func advance(delta: float, eye: Vector3) -> void:
	elapsed += delta
	var period := 0.075 if medium else 0.047
	var spawn := elapsed >= period
	if spawn:
		elapsed = fmod(elapsed, period)
	if active:
		for racer: Dictionary in frames:
			if racer.wrecked or racer.finished or point(racer).distance_squared_to(eye) >= 75.0 * 75.0:
				continue
			if spawn:
				_drive(racer)
			if not wet and (not medium or racer.id == player):
				_hoof_dust(racer)
	for index in motes.size():
		var mote := motes[index]
		if mote.left <= 0.0:
			continue
		mote.left = maxf(0.0, mote.left - delta)
		mote.at += mote.velocity * delta
		mote.velocity -= Vector3.UP * float(mote.gravity) * delta
		var age := float(mote.left) / float(mote.life)
		var color: Color = mote.color
		color.a *= smoothstep(0.0, 0.65, age)
		pool.set_instance_color(index, color)
		pool.set_instance_transform(index, Transform3D(mote.basis.scaled_local(mote.size * maxf(age, 0.45)), mote.at))


func _drive(racer: Dictionary) -> void:
	var at := point(racer)
	var forward := Vector3(racer.dx, 0.0, racer.dz).normalized()
	var lateral := Vector3.UP.cross(forward)
	var speed := float(racer.v)
	var draft := float(racer.get("draft", 0.0))
	if racer.id == player and draft > 0.4 and rng.randf() < draft:
		for i in 2:
			var ahead := at + forward * rng.randf_range(6.0, 21.0) + lateral * rng.randf_range(-4.5, 4.5)
			ahead.y += rng.randf_range(0.65, 3.6)
			_emit(ahead, -forward * (speed + 30.0), Color("#eaf6ff85"),
				Vector3(0.026, 0.026, 2.6), 0.24, 0.0)
	var skid := float(racer.get("skid", 0.0))
	if skid > 1.2:
		var station := float(racer.s) + course.start_s
		var curve := course.tangent(station - 4.0).signed_angle_to(course.tangent(station + 4.0), Vector3.UP) if course.arena.is_empty() else 0.0
		var outside := -signf(curve) if absf(curve) > 0.015 else signf(float(racer.get("slide", 0.0)))
		var spread := clampf(skid * 0.2 + absf(curve) * 4.0, 0.3, 1.0)
		var tint := Color(DUST.get(surface(racer), DUST.dirt), 0.52)
		for i in (2 if medium else 3):
			var kick := lateral * outside * rng.randf_range(2.0, 7.0) * spread
			_emit(at - forward * 0.9 + lateral * outside + Vector3.UP * 0.32,
				kick + Vector3.UP * rng.randf_range(1.4, 3.2) + forward * speed * 0.24,
				tint, Vector3(0.22, 0.17, 0.28) * (0.6 + spread), 0.52, 6.0)
	var ability: Variant = racer.get("ability")
	if ability != null:
		var color := Color(ABILITIES.get(str(ability), "#ffd040"), 0.75)
		_emit(at + forward * rng.randf_range(-0.5, 3.5) + lateral * rng.randf_range(-1.1, 1.1) + Vector3.UP * 0.6,
			Vector3.UP * rng.randf_range(1.2, 2.8) + forward * speed * 0.65,
			color, Vector3(0.13, 0.13, 0.29), 0.45, -0.8)


func _hoof_dust(racer: Dictionary) -> void:
	var outfit: ArenaArt = outfits.get(racer.id)
	if not outfit or not outfit.turnout.visible:
		return
	var speed := float(racer.v)
	var tint := Color(DUST.get(surface(racer), DUST.dirt), 0.37)
	var trailing := Vector3(-racer.dx, 0.0, -racer.dz) * 1.4
	for horse in outfit.race_horses:
		var contacts := 0
		var previous := int(hoof_contacts.get(horse, 15))
		for i in horse.legs.size():
			var leg := horse.legs[i]
			var bit := 1 << i
			if not leg.contact:
				continue
			contacts |= bit
			if speed > 6.0 and (previous & bit) == 0:
				var at := horse.to_global(leg.actual_toe) + Vector3.UP * 0.09
				_emit(at, trailing + Vector3.UP * 0.85, tint, Vector3(0.17, 0.12, 0.19), 0.26, -0.35)
		hoof_contacts[horse] = contacts


func hurt(event: Dictionary, outfit: ArenaArt, eye: Vector3) -> void:
	if not outfit or not outfit.turnout.visible or float(event.get("amount", 0.0)) <= 0.0:
		return
	var at := outfit.turnout.global_position
	if at.distance_squared_to(eye) > 75.0 * 75.0:
		return
	var part := str(event.get("part", ""))
	var chariot := part == "chariot"
	var source := str(event.get("src", ""))
	if chariot and source in ["hazard", "rubble"]:
		return # The incident renderer already supplies the impact burst.
	var side := float(event.get("side", 0.0)) if event.get("side") != null else 0.0
	if part == "beasts":
		side = -side
	at = outfit.turnout.to_global(Vector3(clampf(side, -1.0, 1.0), 0.68 if chariot else 1.35, 3.5 if part == "beasts" else 0.0))
	if chariot and source == "wall" and course.arena.is_empty():
		at = outfit.turnout.to_global(Vector3(1.25 * wall_side(event.get("r")), 0.62, -0.75))
	for i in (3 if medium else 6):
		var velocity := Vector3(rng.randf_range(-3.0, 3.0), rng.randf_range(1.5, 4.6), rng.randf_range(-3.0, 3.0))
		var color := Color("#ffd074" if i % 2 == 0 else "#ff9a41") if chariot else Color("#760f15bf")
		_emit(at, velocity, color, Vector3(0.04, 0.04, 0.28) if chariot else Vector3.ONE * 0.085, 0.32, 9.0)


func wall_side(id: Variant) -> float:
	for racer: Dictionary in frames:
		if racer.id == id:
			return 1.0 if float(racer.d) >= 0.0 else -1.0
	return 1.0


func surface(racer: Dictionary) -> String:
	if not course.arena.is_empty():
		return str(course.arena.get("terrain", "dirt"))
	return course.surfaces[int(course.section(float(racer.s) + course.start_s).x)]


static func point(racer: Dictionary) -> Vector3:
	return Vector3(racer.x, racer.y, racer.z)


func _emit(at: Vector3, velocity: Vector3, color: Color, size: Vector3, life: float, gravity: float) -> void:
	var direction := velocity.normalized()
	var up := Vector3.RIGHT if absf(direction.dot(Vector3.UP)) > 0.98 else Vector3.UP
	var mote := {"at": at, "velocity": velocity, "color": color, "size": size, "life": life,
		"left": life, "gravity": gravity, "basis": Basis.looking_at(direction, up)}
	if cursor == motes.size():
		motes.append(mote)
		pool.visible_instance_count = motes.size()
	else:
		motes[cursor] = mote
	cursor = (cursor + 1) % pool.instance_count
