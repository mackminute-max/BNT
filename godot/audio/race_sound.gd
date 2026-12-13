extends Node3D

const BANK = preload("res://audio/triggers.json").data
const Countdown = preload("res://audio/race_tone.gd")
const MAX_VOICES := 36
const RANGE := 105.0
const SETTINGS := preload("res://race/visual_settings.gd").PATH

var volumes := {"Master": 1.0, "Effects": 1.0, "Music": 0.0}
var streams: Dictionary = {}
var cooldowns: Dictionary = {}
var emitters: Dictionary = {}
var strides: Dictionary = {}
var horses: Dictionary = {}
var sounds: Array[Node] = []
var beds: Dictionary = {}
var course: Dictionary = {}
var venue: Dictionary = {}
var player: Variant
var camera: Camera3D
var wheel := ""
var crowd := ""
var packed_grandstand := false
var previous_time := 0.0
var race_laps := -1
var pose: Dictionary = {}
var active := false
var frozen := false
var tone: AudioStreamWAV
var music: AudioStreamPlayer
var setpiece_voice: AudioStreamPlayer
var rumble: AudioStreamWAV
var collapse: AudioStreamWAV


## Volumes carry over between races and launches. Music starts off.
static func saved_volumes() -> Dictionary:
	var file := ConfigFile.new()
	file.load(SETTINGS)
	var values := {"Master": 1.0, "Effects": 1.0, "Music": 0.0}
	for channel: String in values:
		values[channel] = clampf(float(file.get_value("volume", channel, values[channel])), 0.0, 1.0)
	return values


static func save_volumes(values: Dictionary) -> void:
	var file := ConfigFile.new()
	file.load(SETTINGS)
	for channel: String in values:
		file.set_value("volume", channel, values[channel])
	file.save(SETTINGS)


func _ready() -> void:
	volumes = saved_volumes()
	tone = Countdown.beep()
	music = AudioStreamPlayer.new()
	add_child(music)
	setpiece_voice = AudioStreamPlayer.new()
	add_child(setpiece_voice)


func setup(ready: Dictionary, listener: Camera3D, packed := false, followed: Variant = null) -> void:
	reset()
	camera = listener
	course = ready.track
	venue = ready.venue
	race_laps = int(ready.laps)
	for racer: Dictionary in ready.field:
		if racer.player or racer.id == followed:
			player = racer.id
		horses[racer.id] = racer.species
	crowd = "bed_hall" if venue.get("cavern", false) else "bed_crowd"
	packed_grandstand = packed
	if ready.get("rules", {}).get("setPieces", false) and venue.get("cavern", false):
		_prepare_setpiece_cues()
	if ready.get("practice") != null:
		crowd = ""


func reset() -> void:
	stop_race()
	cooldowns.clear()
	emitters.clear()
	strides.clear()
	horses.clear()
	previous_time = 0.0
	pose = {}
	frozen = false


func set_volume(channel: String, value: float) -> void:
	volumes[channel] = value
	for voice in sounds:
		_apply_gain(voice)
	for bed in beds.values():
		_apply_gain(bed)
	_apply_gain(setpiece_voice)
	if channel != "Effects":
		_update_music()


func freeze(value: bool) -> void:
	frozen = value
	for voice in sounds:
		voice.stream_paused = value and not voice.get_meta("menu", false)
	for bed in beds.values():
		bed.stream_paused = value
	setpiece_voice.stream_paused = value
	_update_music()


func stop_race() -> void:
	active = false
	for voice in sounds:
		voice.stop()
		voice.queue_free()
	sounds.clear()
	for bed in beds.values():
		bed.stop()
		bed.queue_free()
	beds.clear()
	music.stop()
	setpiece_voice.stop()


func bind(frame: Dictionary, gait: String) -> void:
	emitters.clear()
	for racer: Dictionary in frame.racers:
		emitters[racer.id] = racer
		if racer.id == player:
			pose = racer
	if frame.state != "race" or pose.is_empty() or frozen:
		return
	if not active:
		active = true
		_update_music()
	var now := float(frame.time)
	var span := clampf(now - previous_time, 0.0, 0.25)
	previous_time = now
	for piece: Dictionary in frame.get("setpieces", []):
		if piece.phase == "warn" and "rumble" in piece.vfx:
			_prepare_setpiece_cues()
			if setpiece_voice.stream != rumble or not setpiece_voice.playing:
				setpiece_voice.stream = rumble
				setpiece_voice.play()
			var progress := 1.0 - float(piece.left) / maxf(float(piece.warn), 0.01)
			setpiece_voice.set_meta("gain", lerpf(0.27, 0.83, progress * progress))
			_apply_gain(setpiece_voice)
	# One whip crack per accepted press (protocol 1.4 surge event), not while the boost runs.
	var whipped := {}
	for event: Dictionary in frame.get("events", []):
		if event.get("type") == "surge":
			whipped[event.get("r")] = true
	for racer: Dictionary in frame.racers:
		if racer.finished or racer.wrecked:
			continue
		var speed := float(racer.v)
		var surface := surface_at(racer)
		var ground := "mud" if surface == "mud" else ("hard" if surface in ["stone", "gravel", "wood"] else "dirt")
		var pace := _foot_rate(gait if racer.id == player else "", speed)
		var phase := float(strides.get(racer.id, 0.0)) + pace * span
		if phase >= 1.0:
			play("hoof_" + ground, racer.id, 0.45 + 0.55 * clampf(speed / 30.0, 0.0, 1.0))
		strides[racer.id] = fmod(phase, 1.0)
		if whipped.has(racer.id):
			play("whip", racer.id)
			if horses.get(racer.id) == "B03":
				play("huff", racer.id, 0.55)
		if int(racer.get("limp", 0)) != 0 and speed > 2.0:
			play("scrape", racer.id, minf(0.56, speed / 42.0))
		if float(racer.skid) > 0.35:
			play("skid", racer.id, clampf(float(racer.skid), 0.35, 1.0))
	var ground := surface_at(pose)
	var next_wheel := "bed_wheel_wood" if ground in ["mud", "wood"] else ("bed_wheel_gravel" if ground in ["stone", "gravel"] else "bed_wheel_roll")
	var speed_gain := clampf(float(pose.v) / 32.0, 0.0, 1.0) if not (pose.wrecked or pose.finished) else 0.0
	if wheel != next_wheel and beds.has(wheel):
		beds[wheel].volume_db = -80.0
		beds[wheel].set_meta("gain", 0.0)
	wheel = next_wheel
	bed(wheel, pow(speed_gain, 0.8) * 0.65, 0.7 + speed_gain * 0.7)
	if not crowd.is_empty():
		var crowd_gain := 0.15 if course.kind == "Arena" else 0.09
		bed(crowd, crowd_gain * (1.4 if packed_grandstand else 1.0), 1.0)
	var gust := clampf(absf(float(frame.get("gust", 0.0))) / 4.2, 0.0, 1.0)
	if gust > 0.0 or beds.has("bed_wind"):
		bed("bed_wind", sqrt(gust) * 0.28, 0.86 + gust * 0.25)


func event_received(event: Dictionary) -> void:
	var racer: Variant = event.get("r")
	var target: Variant = event.get("def", racer)
	match String(event.type):
		"countdown":
			var voice := AudioStreamPlayer.new()
			voice.stream = tone
			voice.pitch_scale = 1.0 + (3.0 - float(event.n)) * 0.1
			_start(voice, 0.38, 0.0)
		"go":
			play("horn_start")
		"lap":
			play("horn_lap" if int(event.lap) == _final_lap() else "ui_ok")
		"finish":
			if racer == player:
				play("horn_win")
				if int(event.place) == 1:
					play("shout_win", racer)
		"cheer":
			play("cheer_ooh" if event.get("ooh", false) else "cheer", racer, clampf(float(event.strength), 0.2, 1.0))
		"incident.warn":
			match event.get("kind"):
				"bolt": play("huff", racer, 0.9)
				"wobble": play("scrape", racer, 0.45)
				"fumble": play("brace", racer, 0.6)
		"incident.start":
			match event.get("kind"):
				"bolt": play("howl", racer, 0.55)
				"stumble": play("ram", racer, 0.8)
				"tangle": play("brace", racer, 0.85)
				"wobble": play("scrape", racer, 0.7)
		"incident.wheelOff":
			play("wood_break", racer)
			play("ram_layer", racer, 0.65)
		"incident.crashAhead":
			if racer == player:
				play("horn_lap", null, 0.64)
		"hazard.hit":
			play("ram", racer, 0.75)
		"hazard.fall":
			var hazard: Dictionary = event.hazard
			if is_instance_valid(camera) and camera.global_position.distance_squared_to(Vector3(hazard.x, hazard.y, hazard.z)) < 105.0 * 105.0:
				play("ram_layer", null, 0.45)
		"setpiece.fall":
			setpiece_voice.stop()
			if "rocks" in event.setpiece.vfx:
				_prepare_setpiece_cues()
				setpiece_voice.stream = collapse
				setpiece_voice.set_meta("gain", 1.0)
				_apply_gain(setpiece_voice)
				setpiece_voice.play()
		"setpiece.hit":
			play("ram", racer, 0.95)
		"opportunity":
			if racer == player:
				play("cheer", racer, 0.66)
		"wreck":
			play("wood_break", racer)
			play("ram_layer", racer)
		"hurt":
			if event.get("src") == "wall" and float(event.amount) > 0.5:
				play("scrape", racer)
		"debrisHit":
			play("scrape", racer)
			play("ram", racer, 0.55)
		"contact":
			if float(event.strength) > 0.18:
				play("ram", event.get("a"), minf(1.0, float(event.strength)))
		"ram":
			play("brace", racer)
		"ramHit":
			play("ram", target)
			play("ram_layer", target, 0.8)
		"swing":
			play("swing", racer)
		"throw":
			play("arrow" if event.get("bow", false) else "swing", racer)
		"blow":
			var weapon: String = event.get("weapon", "")
			play("ram", target, 0.55)
			play("hit_metal" if weapon in ["lance", "joust"] else "hit_spear", target)
		"beastStrike":
			play("hit_gore", target, 0.7)
		"lanceWall":
			play("clang", racer, 0.55)
		"ability":
			play("pow_" + str(event.id), racer)
		"boon":
			play("ui_ok", racer)
		"item":
			play("horn_lap" if event.get("item") == "horn" else "pickup", racer)
		"abilitySelect":
			if racer == player:
				click()


func click() -> void:
	play("ui_click", null, 1.0, true)


func _prepare_setpiece_cues() -> void:
	if rumble == null:
		rumble = Countdown.rockfall(false)
		collapse = Countdown.rockfall(true)


func surface_at(racer: Dictionary) -> String:
	var arena: Dictionary = course.get("arena", {})
	if not arena.is_empty():
		return str(arena.terrain)
	var station := float(racer.s) + float(course.startS)
	station = fposmod(station, float(course.length)) if course.closed else clampf(station, 0.0, float(course.length))
	if venue.get("weather", "") in ["Heavy Rain", "Blizzard"]:
		return "mud"
	for pool: Dictionary in venue.get("pools", []):
		var travel := absf(float(pool.s) - station)
		if course.closed:
			travel = minf(travel, float(course.length) - travel)
		if pool.mud and Vector2(travel, float(pool.d) - float(racer.d)).length() < float(pool.r):
			return "mud"
	for segment: Dictionary in course.segments:
		if segment.bridge and station >= float(segment.s0) and station < float(segment.s0) + float(segment.len):
			return "wood"
	var points: Array = course.points
	var index := clampi(floori(station * (points.size() if course.closed else points.size() - 1) / float(course.length)), 0, points.size() - 1)
	var field: int = course.pointFields.find("terrain")
	return str(course.terrains[int(points[index][field])].id)


func _foot_rate(gait: String, speed: float) -> float:
	if speed < 0.75:
		return 0.0
	match gait.to_lower():
		"walk": return lerpf(2.1, 3.6, clampf(speed / 7.0, 0.0, 1.0))
		"trot": return lerpf(3.8, 5.7, clampf(speed / 18.0, 0.0, 1.0))
		"canter": return lerpf(5.5, 7.1, clampf(speed / 25.0, 0.0, 1.0))
		_: return clampf(1.7 + speed * 0.25, 2.2, 10.0)


func _final_lap() -> int:
	return race_laps - 1


func _clip(name: String) -> AudioStreamMP3:
	if not streams.has(name):
		streams[name] = load("res://audio/clips/%s.mp3" % name)
	return streams[name]


func play(id: String, racer: Variant = null, gain := 1.0, menu := false) -> void:
	var trigger: Dictionary = BANK.triggers.get(id, {})
	if trigger.is_empty() or trigger.clips.is_empty() or sounds.size() >= MAX_VOICES:
		return
	var position := Vector3.ZERO
	var spatial: bool = racer != null and racer != player and emitters.has(racer)
	if spatial:
		var data: Dictionary = emitters[racer]
		position = Vector3(data.x, data.y, data.z)
		if not is_instance_valid(camera) or camera.global_position.distance_squared_to(position) > RANGE * RANGE:
			return
	var now := Time.get_ticks_msec() / 1000.0
	var key := "%s:%s" % [id, racer]
	if now < float(cooldowns.get(key, 0.0)):
		return
	cooldowns[key] = now + float(trigger.gap)
	var voice: Node
	if spatial:
		voice = AudioStreamPlayer3D.new()
		voice.max_distance = RANGE
		voice.unit_size = 7.0
		voice.position = position
		gain *= 0.65
	else:
		voice = AudioStreamPlayer.new()
	voice.stream = _clip(str(trigger.clips.pick_random()))
	voice.pitch_scale = maxf(0.1, float(trigger.rate) * (1.0 + randf_range(-float(trigger.jit), float(trigger.jit))))
	voice.set_meta("menu", menu)
	_start(voice, gain * float(trigger.vol), float(trigger.off))


func _start(voice: Node, gain: float, offset: float) -> void:
	voice.set_meta("gain", gain)
	add_child(voice)
	sounds.append(voice)
	_apply_gain(voice)
	voice.finished.connect(func():
		sounds.erase(voice)
		voice.queue_free())
	voice.play(offset)


func bed(id: String, gain: float, pitch: float) -> void:
	var trigger: Dictionary = BANK.triggers[id]
	if not beds.has(id):
		var voice := AudioStreamPlayer.new()
		var stream: AudioStreamMP3 = _clip(str(trigger.clips[0])).duplicate()
		stream.loop = true
		voice.stream = stream
		voice.volume_db = -80.0
		beds[id] = voice
		add_child(voice)
		voice.play(float(trigger.off))
	var bed_voice: AudioStreamPlayer = beds[id]
	bed_voice.pitch_scale = pitch * float(trigger.rate)
	bed_voice.set_meta("gain", gain * float(trigger.vol))
	_apply_gain(bed_voice)


func _apply_gain(voice: Node) -> void:
	var value := float(voice.get_meta("gain", 0.0)) * float(BANK.master) * float(volumes.Master) * float(volumes.Effects)
	voice.volume_db = linear_to_db(maxf(0.0001, value))


func _update_music() -> void:
	var gain := float(volumes.Master) * float(volumes.Music)
	music.volume_db = linear_to_db(maxf(0.0001, gain * 0.24))
	if not active or gain <= 0.0:
		music.stop()
		return
	if not music.stream:
		music.stream = Countdown.score()
	if not music.playing:
		music.play()
	music.stream_paused = frozen
