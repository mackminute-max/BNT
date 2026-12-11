extends RefCounted
## Protocol 1.0 and 1.1 presentation signals. The most recent frame is read-only.

const Pose := preload("res://driver_pose.gd")
const STEP_HZ := 120.0

var race_id := ""
var last_step := -1
var last_seq := -2147483648
var field: Dictionary = {}
var racer_id: Variant
var format := ""
var joust := false
var practice := false
var arena := false
var total_laps := 1
var field_size := 0
var swing_duration := Pose.SWING_TIME
var strike_at := 0.5
var lance_couch_time := 0.0
var frame: Dictionary = {}
var racer: Dictionary = {}
var roster: Dictionary = {}
var controls: Dictionary = {}
var place := 0
var finish_step := -1
var official_place := false
var last_place := false
var finish_loss := false
var swing_step := -1000
var swing_side := 0.0
var shot_step := -1000
var shot_side := 0.0
var reload := false
var since_frame := 0.0
var pending: Dictionary = {}
var look_target: Variant
var shock_target: Variant
var driving_target: Variant
var look_again := 0.0


func configure(ready: Dictionary, id: Variant) -> void:
	race_id = ready.get("raceId", "")
	racer_id = id
	format = str(ready.get("format", "")).to_lower()
	practice = ready.get("practice") != null
	if practice:
		format = str(ready.practice).to_lower()
	var track_kind := str(ready.get("track", {}).get("kind", "")).to_lower()
	joust = track_kind == "joust" or format == "joust"
	arena = track_kind == "arena"
	total_laps = int(ready.get("laps", 1))
	var timing: Dictionary = ready.get("timing", {})
	swing_duration = maxf(.001, float(timing.get("swing", Pose.SWING_TIME)))
	strike_at = clampf(float(timing.get("strikeAt", .5)), .01, .99)
	lance_couch_time = float(timing.get("lanceCouch", 0.0))
	field_size = ready.get("field", []).size()
	for entrant: Dictionary in ready.get("field", []):
		if entrant.get("id") == id:
			field = entrant
			break


func receive(packet: Dictionary, local_controls: Dictionary, pose: RefCounted) -> bool:
	if packet.get("raceId") != race_id or packet.get("stale", false):
		return false
	var step := int(packet.get("step", -1))
	var seq := int(packet.get("seq") if packet.get("seq") != null else -1)
	if step < last_step or (step == last_step and seq <= last_seq and packet.state == frame.get("state")):
		return false
	roster.clear()
	for entry: Dictionary in packet.get("racers", []):
		roster[entry.id] = entry
	racer = roster.get(racer_id, {})
	if racer.is_empty():
		return false
	last_step = step
	last_seq = seq
	frame = packet
	controls = local_controls
	since_frame = 0.0
	var prior_swing := swing_side if step - swing_step <= roundi(Pose.SWING_TIME * STEP_HZ) else 0.0
	for event: Dictionary in packet.get("events", []):
		consume(event, pose)
	var active_swing := float(racer.get("swing", 0.0))
	if not racer.has("swingPhase") and active_swing != 0.0 and active_swing != prior_swing and step - swing_step > roundi(Pose.SWING_TIME * STEP_HZ):
		swing_step = step
		swing_side = active_swing
	var order: Array = packet.get("finishOrder", [])
	var index := order.find(racer_id)
	if index >= 0 and not official_place:
		set_place(index + 1, field_size, step)
	elif packet.has("finishOrder") and not official_place:
		place = 0
		finish_step = -1
		last_place = false
	return true


func consume(event: Dictionary, pose: RefCounted) -> void:
	var own: bool = event.get("r") == racer_id
	var tick := int(event.get("step", last_step))
	match event.get("type"):
		"go":
			start_action(pose, "surge", tick)
		"hurt":
			if own and float(event.get("amount", 0.0)) > .8:
				start_action(pose, "hit", tick, {"side": event.get("side") if event.get("side") != null else 0.0,
					"k": float(event.amount) / 10.0, "wall": event.get("src") in ["wall", "debris"]})
		"wreck":
			if not own and not racer.wrecked and nearby(event.get("r"), 35.0):
				shock_target = event.r
				start_action(pose, "shock", tick, {"look": yaw_to(shock_target)})
		"ram":
			if racer_id in event.get("braced", []):
				start_action(pose, "brace", tick)
		"duck":
			if racer_id in event.get("racers", []):
				start_action(pose, "duck", tick)
		"throw":
			if own:
				shot_step = tick
				shot_side = float(event.get("dir", 0.0))
				reload = bool(event.get("reload", false))
			elif event.get("miss") == racer_id:
				start_action(pose, "duck", tick)
		"swing":
			if own:
				swing_step = tick
				swing_side = float(event.get("dir", 0.0))
		"ability":
			if own:
				start_action(pose, "ability", tick, {"force": true})
		"gesture":
			if own and (pending.is_empty() or event.kind == "roar" or (event.kind == "fist"
					and float(event.at) - float(frame.time) < .6)):
				pending = event
		"item":
			if own:
				start_action(pose, str(event.get("use", "")), tick, {
					"color": event.get("color", "#e89737"), "beast": event.get("beast", 0)})
		"finish":
			if own:
				set_place(int(event.get("place", 0)), field_size, tick)
		"respawn":
			if own:
				pose.channels.clear()
				pending = {}
				swing_step = -1000
				shot_step = -1000
				finish_step = -1
				place = 0
				last_place = false
		# Source contact shakes the camera, and banner changes the HUD.
		"contact", "banner":
			pass


func set_place(rank: int, count: int, tick: int) -> void:
	if rank != place or finish_step < 0:
		finish_step = tick
	place = rank
	last_place = count > 1 and rank == count


func apply_result(entry: Dictionary, count: int) -> void:
	official_place = true
	finish_loss = bool(entry.get("wrecked", false))
	set_place(int(entry.place), count, last_step)


func start_action(pose: RefCounted, kind: String, tick: int, options := {}) -> void:
	if not Pose.ANIM_TIME.has(kind):
		return
	var age := float(last_step - tick) / STEP_HZ
	if age >= float(Pose.ANIM_TIME[kind]):
		return
	pose.trigger(kind, options)
	for action: Dictionary in pose.channels.values():
		if action.kind == kind and is_same(action.options, options):
			action.time = age


func nearby(target: Variant, distance: float) -> bool:
	return roster.has(target) and offset_to(target).length_squared() < distance * distance


func offset_to(target: Variant) -> Vector2:
	var other: Dictionary = roster.get(target, racer)
	return Vector2(float(other.get("x", 0.0)) - float(racer.get("x", 0.0)),
		float(other.get("z", 0.0)) - float(racer.get("z", 0.0)))


func yaw_to(target: Variant) -> float:
	var offset := offset_to(target)
	var forward := Vector2(float(racer.get("dx", 0.0)), float(racer.get("dz", 1.0)))
	return atan2(offset.dot(Vector2(forward.y, -forward.x)), offset.dot(forward))


func choose_look() -> Variant:
	var nearest: Variant
	var best := 14.0 * 14.0
	var forward := Vector2(float(racer.get("dx", 0.0)), float(racer.get("dz", 1.0)))
	var aim := float(racer.get("aim", 0.0))
	for id in roster:
		if id == racer_id or roster[id].wrecked:
			continue
		var offset := offset_to(id)
		var ahead := offset.dot(forward)
		var side := offset.dot(Vector2(forward.y, -forward.x))
		if ahead < -6.0 or (aim != 0.0 and signf(side) != signf(aim)):
			continue
		var distance := ahead * ahead + side * side * 2.25
		if distance < best:
			best = distance
			nearest = id
	return nearest


func sample(delta: float, pose: RefCounted) -> Dictionary:
	since_frame += delta
	if not pending.is_empty() and float(frame.time) + since_frame >= float(pending.at):
		if not racer.wrecked and nearby(pending.get("who"), 30.0):
			look_target = pending.who
			pose.trigger(pending.kind, {"look": yaw_to(look_target)})
		pending = {}
	if pose.channels.has("gesture") and roster.has(look_target) and pose.channels.gesture.kind != "ability":
		pose.channels.gesture.options.look = yaw_to(look_target)
	if pose.channels.has("shock") and roster.has(shock_target):
		pose.channels.shock.options.look = yaw_to(shock_target)
	look_again -= delta
	if look_again <= 0.0:
		driving_target = choose_look()
		look_again = 1.2 + 2.0 * absf(sin(float(frame.time) * .89 + float(hash(racer_id) % 19)))
	var hp: Dictionary = racer.get("hp", {})
	var turnout_hp := float(hp.get("chariot", 100.0))
	var beasts: Array = hp.get("beasts", [])
	if not beasts.is_empty():
		var total := 0.0
		for beast: Variant in beasts:
			total += float(beast)
		turnout_hp = minf(turnout_hp, total / beasts.size())
	var hurt := maxf(clampf((75.0 - float(hp.get("driver", 100.0))) / 60.0, 0, 1),
		.6 * clampf((60.0 - turnout_hp) / 50.0, 0, 1))
	var fear := clampf((.9 - float(racer.get("nerve", 100.0)) / 100.0) / .5, 0, 1)
	var mode := "race" if str(frame.state).trim_prefix("paused:") == "race" else "gate"
	if official_place or (place > 0 and not racer.wrecked):
		mode = "done"
	elif racer.wrecked:
		mode = "wreck"
	elif racer.finished or finish_step >= 0:
		mode = "done"
	var shot_age := float(last_step - shot_step) / STEP_HZ + since_frame
	var swing_age := float(last_step - swing_step) / STEP_HZ + since_frame
	var phase: Variant = racer.get("swingPhase")
	var left := maxf(0.0, float(racer.get("swingLeft", 0.0)) - since_frame)
	var cooldown := maxf(0.0, float(racer.get("swingCooldown", 0.0)) - since_frame)
	var active_side := float(racer.get("swing", 0.0))
	var progress := -1.0
	if phase != null and active_side != 0.0:
		progress = clampf(float(phase) + minf(since_frame, float(racer.get("swingLeft", 0.0))) / swing_duration, 0.0, 1.0)
	var shot := shot_age if shot_age < Pose.SHOT_TIME else -1.0
	if racer.has("swingPhase"):
		shot = progress * Pose.SHOT_TIME if shot_step >= 0 and progress >= 0.0 else -1.0
	var weapon := str(field.get("weapon", "")) if field.get("weapon") != null else ""
	var ammo := int(racer.get("javs", 0))
	if joust:
		weapon = "lance"
	elif format != "combat" or (weapon in ["javelin", "crossbow"] and ammo <= 0 and shot < 0.0):
		weapon = ""
	var swing := {}
	if progress >= 0.0:
		swing = {"time": progress, "side": active_side, "strike_at": strike_at}
	elif not racer.has("swingPhase") and swing_age < Pose.SWING_TIME and swing_side != 0.0:
		swing = {"time": swing_age / Pose.SWING_TIME, "side": swing_side}
	var brake := clampf(float(racer.get("brake", controls.get("brake", 0.0))), 0, 1)
	var couched: Variant = racer.get("couched")
	var lance_held := float(racer.get("lanceHeld", 0.0))
	return {"speed": racer.get("v", 0.0), "lean": racer.get("steer", 0.0),
		"skid": clampf(float(racer.get("skid", 0.0)) / 3.0, 0, 1),
		"brake": brake, "braking": racer.get("braking", brake > .05),
		"throttle": racer.get("throttle", controls.get("throttle", 0.0)), "whip": racer.get("whip", false),
		"hurt": hurt, "fear": fear, "weapon": weapon, "joust": joust, "ammo": ammo, "aim": racer.get("aim", 0.0),
		"look": yaw_to(driving_target) if roster.has(driving_target) and not roster[driving_target].wrecked else 0.0,
		"mood": 1.0 if mode == "race" and racer.get("leading", false) and int(racer.get("lap", 0)) >= total_laps - 1
			and not joust and not practice and not arena else 0.0,
		"mode": mode, "place": place, "finish_loss": finish_loss or last_place,
		"done_time": float(last_step - finish_step) / STEP_HZ + since_frame,
		"swing": swing, "lance": racer.get("lance", 0.0) if weapon == "lance" else null,
		"swing_left": left, "swing_cooldown": cooldown,
		"lance_sag": smoothstep(lance_couch_time, lance_couch_time + .35, lance_held) if couched == false else 0.0,
		"lance_side": racer.get("lanceSide", 0.0), "shot_side": active_side if progress >= 0.0 else shot_side,
		"shot": shot, "shot_release": strike_at * Pose.SHOT_TIME if progress >= 0.0 else .35,
		"reload": shot_age / Pose.RELOAD_TIME if reload and shot_age < Pose.RELOAD_TIME else -1.0}
