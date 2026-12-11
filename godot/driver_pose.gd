extends RefCounted
## Layered pose channels from reference/src/arcade/driver-anim.js.
## +X is the driver's left. +Z points down the traces toward the beasts.

const ANIM_TIME := {"hit": .45, "duck": .7, "shock": 1.3, "ability": 1.0,
	"fist": 1.4, "beckon": 1.4, "salute": 1.3, "roar": 1.6, "drink": 1.3,
	"throw": .95, "hammer": 1.7, "brace": .5, "surge": 1.4}
const CRACK := .55
const SWING_TIME := .32
const SHOT_TIME := .6
const RELOAD_TIME := 1.7

var time := 0.0
var phase := .8
var channels: Dictionary = {}
var filtered: Dictionary = {}
var look := 0.0
var whip_clock := .3
var cracking := false


func trigger(kind: String, options := {}) -> void:
	if not ANIM_TIME.has(kind):
		return
	var channel := kind
	if kind in ["drink", "throw", "hammer"]:
		channel = "item"
	elif kind in ["ability", "fist", "beckon", "salute", "roar"]:
		channel = "gesture"
		if channels.has(channel) and channels[channel].time < .6 and not options.get("force", false):
			return
	channels[channel] = {"kind": kind, "time": 0.0, "options": options, "fired": 0}


static func section(t: float, start: float, end: float) -> float:
	return clampf(inverse_lerp(start, end, t), 0.0, 1.0)


static func ease_section(t: float, start: float, end: float) -> float:
	return smoothstep(start, end, t)


static func bump(t: float, duration: float) -> float:
	return sin(PI * clampf(t / duration, 0, 1))


func remaining(kind: String) -> float:
	return 1.0 - float(channels[kind].time) / float(ANIM_TIME[kind]) if channels.has(kind) else 0.0


func sample(sig: Dictionary, dt: float, ps: float, proportions: Dictionary) -> Dictionary:
	time += dt
	for channel in channels.keys():
		var action: Dictionary = channels[channel]
		action.time += dt
		if action.time >= ANIM_TIME[action.kind]:
			channels.erase(channel)
	for key in ["hurt", "fear", "lean", "skid", "brake", "throttle", "mood"]:
		var value := float(sig.get(key, 0.0))
		var rate := 6.0 if key in ["lean", "skid", "brake"] else 3.0
		filtered[key] = lerpf(filtered.get(key, value), value, 1.0 - exp(-dt * rate))
	var h: float = proportions.height
	var w: float = proportions.width
	var shoulder: float = proportions.shoulder
	var chest: float = proportions.chest
	var neck: float = proportions.neck
	var arm_length: float = proportions.arm
	var os := -ps
	var hurt: float = filtered.hurt
	var fear: float = filtered.fear
	var skid: float = filtered.skid
	var brake: float = filtered.brake
	var throttle: float = filtered.throttle
	var mood: float = filtered.mood
	var brace := remaining("brace")
	var duck := remaining("duck")
	var surge := remaining("surge")
	var mode: String = sig.get("mode", "race")
	var done := mode == "done"
	var wrecked := mode == "wreck"
	var spd := clampf(float(sig.get("speed", 0.0)) / 25.0, 0.0, 1.0)
	var gait := float(sig.get("gait", time * 6.0))
	var gesture: Dictionary = channels.get("gesture", {})
	var shock: Dictionary = channels.get("shock", {})
	var desired_look := float(sig.get("look", 0.0))
	if fear > .25 and not done:
		desired_look += os * sin(time * 6.3) * .5 * fear
		if sin(time * 1.7) > .8:
			desired_look += os * 2.2 * signf(sin(time * .9)) * fear
	if not shock.is_empty():
		desired_look = shock.options.get("look", 0.0)
	if not gesture.is_empty():
		desired_look = gesture.options.get("look", desired_look)
	look = lerpf(look, clampf(desired_look, -2.6, 2.6), 1.0 - exp(-dt * 7.0))

	# The source bends around the hips. Godot's +X rotation also tips +Y forward.
	var pitch := .06 + hurt * .42 + fear * .22 + skid * .14 + brace * .18 - brake * .14
	pitch += surge * .38 - mood * .08 + maxf(0.0, -mood) * .18 + duck * .45
	if mode == "race" and not sig.get("braking", false):
		pitch += throttle * .08
	var roll := -float(filtered.lean) * .2 + os * sin(time * 1.1) * .07 * hurt
	if fear > .3:
		roll += os * sin(time * 31.0) * .012 * fear
	var yaw := 0.0
	var dip := -hurt * .05 - fear * .06 - brace * .05 - duck * .12
	var head_pitch := hurt * .32 + maxf(0.0, -mood) * .25 - mood * .12 + duck * .35 - fear * .1
	var head_roll := os * sin(time * 1.3) * .22 * hurt * hurt
	if mode == "gate":
		roll += os * sin(time * 2.2 + phase) * .05
		yaw += os * sin(time * .7 + phase) * .12
		head_pitch += .15 + sin(time * 1.9 + phase) * .1
	if channels.has("hit"):
		var hit: Dictionary = channels.hit
		var impact := bump(hit.time, ANIM_TIME.hit) * clampf(hit.options.get("k", .5), .2, 1.0)
		var side := float(hit.options.get("side", 0.0))
		if hit.options.get("wall", false) or is_zero_approx(side):
			pitch -= .35 * impact
			head_pitch -= .4 * impact
		else:
			roll -= side * .45 * impact
			head_roll -= side * .5 * impact
			yaw += side * .2 * impact
			dip -= .06 * impact
	if not shock.is_empty():
		var recoil := bump(shock.time, ANIM_TIME.shock)
		roll += signf(shock.options.get("look", os)) * .12 * recoil
		pitch -= .15 * recoil
	yaw += clampf(look * .4, -.7, .7)
	var head_yaw := look - yaw + (os * sin(time * 13.0) * .05 * fear if fear > .3 else 0.0)
	var bounce := 0.0
	if not wrecked:
		dip -= absf(sin(gait)) * (.012 + .03 * spd)
		pitch += sin(gait * 2.0) * .025 * spd + sin(time * 1.6) * .012
		roll += os * (sin(gait * .5 + .4) * .03 * spd + sin(time * .37 + phase) * .035)
		yaw += os * sin(time * .23 + phase * 2.0) * .06
		head_pitch += -sin(gait * 2.0 + .6) * .03 * spd + sin(time * .5) * .04
		head_roll += os * sin(time * .41 + phase) * .05

	var rein: Vector3 = proportions.rein
	var off := Vector3(os * rein.x * (1.0 - fear * .25),
		rein.y + fear * .06 - brake * .02 - skid * .06 - brace * .05,
		rein.z - brake * .28 + sin(time * 2.4 + phase) * .02 + skid * .04)
	if not wrecked:
		off.y += sin(gait * 2.0 + 1.1) * .025 * spd
		off.z += sin(gait * 2.0) * .03 * spd
	if brake > .05:
		off.y = lerpf(off.y, chest - .02 * h, brake)
		off.x = lerpf(off.x, os * .16 * w, brake)
	var lash := 0.0
	var crack := false
	var whipping := bool(sig.get("whip", false)) and not wrecked
	if whipping:
		whip_clock += dt / CRACK
		if whip_clock >= 1.0:
			whip_clock = fposmod(whip_clock, 1.0)
			cracking = false
		var wind_up := ease_section(whip_clock, 0.0, .45) * (1.0 - ease_section(whip_clock, .45, .6))
		lash = ease_section(whip_clock, .45, .6) * (1.0 - ease_section(whip_clock, .75, 1.0))
		off = off.lerp(Vector3(os * .32 * w, shoulder + .32 * h, -.12), wind_up)
		off = off.lerp(Vector3(os * .26 * w, shoulder + .02 * h, rein.z + .32), lash)
		crack = whip_clock > .52 and not cracking
		cracking = cracking or crack
		yaw += os * .1 * wind_up
		pitch += .08 * lash
	else:
		whip_clock = .3
		cracking = false

	var weapon: String = sig.get("weapon", "")
	var primary := Vector3(ps * (rein.x + .04), rein.y - .04, rein.z - .04)
	var direction := Vector3.UP
	var show_weapon := not weapon.is_empty()
	var swing: Dictionary = sig.get("swing", {})
	var lance: Variant = sig.get("lance")
	var aim := float(sig.get("aim", 0.0))
	var shot := float(sig.get("shot", -1.0))
	var shot_side := float(sig.get("shot_side", ps))
	var reload := float(sig.get("reload", -1.0))
	if show_weapon:
		primary = Vector3(ps * .3 * w, chest + .02 * h, .32)
	if hurt > .55 and swing.is_empty() and lance == null and is_zero_approx(aim):
		primary = primary.lerp(Vector3(ps * .17 * w, chest - .28 * h, .17 * w),
			section(hurt, .55, .9) * (.5 if show_weapon else 1.0))
	match weapon:
		"sword", "mace":
			direction = Vector3(ps * .28, .95, .12)
			if swing.is_empty():
				var recovering := smoothstep(0.0, .25, float(sig.get("swing_cooldown", 0.0)))
				primary.y -= .08 * h * recovering
			if not swing.is_empty():
				var side := float(swing.side)
				var fore := side == ps
				var sword := weapon == "sword"
				var impact_phase := float(swing.get("strike_at", .6))
				var wind := ease_section(swing.time, 0.0, impact_phase * .58)
				var strike := ease_section(swing.time, impact_phase * .58, impact_phase)
				var back := ease_section(swing.time, lerpf(impact_phase, 1.0, .125), 1.0)
				var wind_hand := Vector3(ps * .26 * w, shoulder + (.12 if sword else .32) * h,
					.05 if sword else -.08) if fore else Vector3(-side * .05,
					shoulder + (.1 if sword else .3) * h, .23 if sword else .25)
				var strike_hand := Vector3(side * (.27 * w + .8 * arm_length),
					shoulder - (.02 if sword else .14) * h, .55 if sword else .32) if fore else Vector3(
					side * (.15 * w + .45 * arm_length), shoulder - .05 * h, .6 if sword else .54)
				var wind_dir := Vector3(-side * .5, .55, -.2) if sword else Vector3(-side * .15, .75, -.65)
				var strike_dir := Vector3(side * .85, .05, .55) if sword else Vector3(side * .85, -.25, .4)
				primary = primary.lerp(wind_hand, wind).lerp(strike_hand, strike).lerp(primary, back)
				direction = direction.lerp(wind_dir.normalized(), wind).lerp(strike_dir.normalized(), strike).lerp(direction, back)
				yaw += side * .38 * strike * (1.0 - back) - side * .15 * wind * (1.0 - strike)
				pitch += .1 * strike * (1.0 - back)
		"lance":
			var couch := float(lance) if lance != null else 0.0
			primary = primary.lerp(Vector3(ps * .27 * w, chest - .06 * h, .18), couch)
			var angle := .96 if sig.get("joust", false) else .62
			var side := signf(float(sig.get("lance_side", 0)))
			if is_zero_approx(side):
				side = ps
			var raised := Vector3(-ps * .25, .75, -.65).normalized()
			var couched := Vector3(side * sin(angle), .04 - .28 * float(sig.get("lance_sag", 0.0)), cos(angle)).normalized()
			direction = raised.lerp(couched, couch)
		"javelin":
			direction = Vector3(ps * .12, .92, .35)
			if aim != 0.0 or shot >= 0.0:
				var side := aim if aim != 0.0 else shot_side
				var draw := Vector3(ps * .3 * w, shoulder + .32 * h, -.32)
				var release := Vector3(side * .25 + ps * .12, shoulder + .08 * h, .62)
				var aim_dir := Vector3(side * .45, .35, .82).normalized()
				if shot < 0.0:
					primary = draw
					direction = aim_dir
					yaw -= side * .18
				else:
					var release_at := float(sig.get("shot_release", .35))
					var strike := ease_section(shot, 0.0, release_at)
					var recover := ease_section(shot, release_at, SHOT_TIME)
					primary = draw.lerp(release, strike).lerp(primary, recover)
					direction = aim_dir.lerp(direction, recover)
					show_weapon = shot < release_at
					yaw += side * .3 * strike * (1.0 - recover)
					pitch += .1 * strike * (1.0 - recover)
		"crossbow":
			direction = Vector3(ps * .08, .3, 1)
			primary = Vector3(ps * .28 * w, chest - .02 * h, .34)
			var side := aim if aim != 0.0 else shot_side
			var aim_hand := Vector3(side * (.2 * w + .25) + ps * .04, shoulder + .14 * h, .3)
			var aim_dir := Vector3(side * .88, .06, .48).normalized()
			var shot_release := float(swing.get("strike_at", 0.0)) * SHOT_TIME
			var recoil := shot - shot_release
			if (aim != 0.0 and shot < 0.0) or (shot >= 0.0 and recoil < 0.0):
				primary = aim_hand
				direction = aim_dir
				yaw += side * .32
				head_pitch += .05
			elif shot >= 0.0 and recoil < .3:
				var kick := bump(recoil, .3)
				var recover := ease_section(recoil, .13, .3)
				primary = (aim_hand + Vector3(-side * .06, .05, -.08) * kick).lerp(primary, recover)
				direction = (aim_dir + Vector3.UP * .35 * kick).lerp(direction, recover)
				yaw += side * .32 * (1.0 - recoil / .3)
			elif reload >= 0.0:
				var k := clampf(minf(reload, 1.0 - reload) / .15, 0.0, 1.0)
				var crank := reload * TAU * 4.0
				primary = primary.lerp(Vector3(ps * (.22 * w + cos(crank) * .05),
					chest - .12 * h + sin(crank) * .05, .3), k)
				direction = direction.lerp(Vector3(ps * .05, -.55, .85).normalized(), k)
				pitch += .08 * k
				head_pitch += .12 * k

	if not gesture.is_empty():
		var at: float = gesture.time
		var k := clampf(minf(at, float(ANIM_TIME[gesture.kind]) - at) / .25, 0.0, 1.0)
		var target_side := signf(float(gesture.options.get("look", ps)))
		match gesture.kind:
			"ability":
				primary = primary.lerp(Vector3(ps * .2 * w, shoulder + .55 * h, .15), k)
				head_pitch -= .35 * k
				pitch -= .08 * k
				direction = direction.lerp(Vector3(0, 1, .1), k)
			"fist":
				primary = primary.lerp(Vector3(ps * .22 * w + target_side * .25,
					shoulder + .32 * h + sin(at * 22.0) * .07, .15), k)
				direction = direction.lerp(Vector3(target_side * .3, 1, -.2), k)
			"beckon":
				var curl := sin(at * 9.0)
				primary = primary.lerp(Vector3(ps * (.40 + curl * .055) * w,
					shoulder + .16 * h + curl * .10, .22 + curl * .17), k)
				head_pitch -= .1 * k
			"salute":
				primary = primary.lerp(Vector3(ps * .12 * w, neck + .12 * h, .22), k)
				head_pitch += .18 * k * maxf(0.0, sin(at * 3.0))
			"roar":
				primary = primary.lerp(Vector3(ps * .18 * w, shoulder + .6 * h + sin(at * 14.0) * .05, .05), k)
				off = off.lerp(Vector3(os * .3 * w, shoulder + .15 * h, .2), k * .6)
				head_pitch -= .45 * k
				pitch -= .15 * k
				direction = direction.lerp(Vector3(0, 1, -.15), k)

	var prop := ""
	var prop_direction := Vector3.UP
	var thrown := false
	var blow := false
	var item: Dictionary = channels.get("item", {})
	if not item.is_empty():
		var duration: float = ANIM_TIME[item.kind]
		var s: float = item.time / duration
		var k := clampf(minf(item.time, duration - item.time) / .22, 0.0, 1.0)
		show_weapon = false
		match item.kind:
			"drink":
				prop = "flask"
				var up := ease_section(s, .15, .4) * k
				primary = primary.lerp(Vector3(ps * .08 * w, neck + .05 * h, .2 + .04 * h), k)
				prop_direction = Vector3.UP.lerp(Vector3(0, .25, -1), up)
				head_pitch -= .5 * up
				pitch -= .1 * up
			"throw":
				var wind := ease_section(s, 0.0, .4)
				var release := ease_section(s, .4, .6)
				primary = primary.lerp(Vector3(ps * .3 * w, shoulder + .25 * h, -.25), wind * k)
				primary = primary.lerp(Vector3(ps * .1, shoulder + .05 * h, .75), release * k)
				if s < .5:
					prop = "flask"
				elif item.fired == 0:
					item.fired = 1
					thrown = true
				yaw += -ps * .15 * wind * k + ps * .25 * release * k
			"hammer":
				prop = "hammer"
				var bend := clampf(minf(s, 1.0 - s) / .15, 0.0, 1.0)
				pitch += .65 * bend
				dip -= .1 * bend
				head_pitch += .3 * bend
				var n := maxf(0.0, (s - .15) / .7) * 3.0
				var beat := fposmod(n, 1.0)
				var hit_count := floori(n)
				var swing_down := 0.0
				if s > .15 and s < .85:
					swing_down = .5 - .5 * cos(beat / .6 * PI) if beat < .6 else 1.0 - smoothstep(.6, 1.0, beat)
					if hit_count >= int(item.fired) and beat > .55:
						item.fired = hit_count + 1
						blow = true
				primary = primary.lerp(Vector3(ps * .18 * w,
					lerpf(shoulder + .05 * h, chest - .45 * h, swing_down), .42), bend)
				prop_direction = Vector3.UP.lerp(Vector3(0, -.32, .95), swing_down)

	if done:
		var place := int(sig.get("place", 0))
		var lost := bool(sig.get("finish_loss", false))
		if place == 1 and not lost:
			var pump := sin(time * 7.0)
			primary = Vector3(ps * .32 * w, shoulder + .58 * h + pump * .08, .1)
			off = Vector3(os * .32 * w, shoulder + .55 * h - pump * .08, .1)
			pitch = -.08
			head_pitch = -.4
			bounce = absf(pump) * .08
			direction = Vector3(ps * .15, 1, 0)
			head_yaw += os * sin(time * 1.3) * .5
		elif place > 0 and place <= 3 and not lost:
			var pump := maxf(0, sin(time * 5.0))
			primary = Vector3(ps * .25 * w, shoulder + .2 * h + pump * .32 * h, .2)
			head_pitch -= .2
			direction = Vector3(0, 1, .1)
		else:
			head_yaw += os * sin(time * 7.0) * .35 * maxf(0, 1.0 - float(sig.get("done_time", 0.0)) / 2.5)
			pitch += .31
			head_pitch += .42
			dip -= .045
	if wrecked:
		pitch = .85
		roll = os * .25
		head_pitch = .6
		head_roll = os * .35
		yaw = 0.0
		head_yaw = 0.0
		dip = -.1
		primary = Vector3(ps * .28 * w, chest - .7 * h, .32)
		off = Vector3(os * .25 * w, chest - .75 * h, .28)
		show_weapon = false
		prop = ""

	return {"dip": dip * h + bounce, "torso": Vector3(pitch, yaw, roll),
		"head": Vector3(clampf(head_pitch, -.7, .8), clampf(head_yaw, -1.5, 1.5), clampf(head_roll, -.5, .5)),
		"primary": primary, "off": off, "weapon": weapon if show_weapon else "",
		"direction": direction.normalized(), "prop": prop, "prop_direction": prop_direction.normalized(),
		"prop_color": item.get("options", {}).get("color", "#e89737"),
		"prop_target": item.get("options", {}).get("beast", 0),
		"thrown": thrown, "blow": blow, "whip": not wrecked, "lash": lash, "crack": crack,
		"fear": fear if not wrecked and not done else 0.0,
		"anchor_off": not whipping and item.is_empty() and not done and not wrecked,
		"anchor_primary": weapon.is_empty() and gesture.is_empty() and item.is_empty() and not done and not wrecked and hurt < .55}
