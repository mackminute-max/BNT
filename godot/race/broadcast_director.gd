extends RefCounted
## WBNT shot selection ported from bnt/src/arcade/broadcast-cam.js.
## Uses only presentation data and a private copy of the broadcast RNG.

const MAX_HOLD := {"static": 11.0, "follow": 8.0, "aerial": 10.0, "incident": 5.5, "finish": 12.0}
const EVENT_WEIGHT := {"wreck": 9.0, "incident.wheelOff": 7.0, "hazard.hit": 5.0,
	"ramHit": 2.5, "blow": 2.5, "setpiece.warn": 11.0, "setpiece.fall": 11.0}
const BATTLE_GAP := 11.0
const MASK := 0xffffffff

var course: TrackData
var track: Dictionary
var featured: Variant
var cavern: bool
var arena: bool
var length: float
var start_s: float
var finish_s: float
var ground_at: Callable
var stands: Array
var stations: Array[Dictionary] = []
var finish_station: Dictionary = {}
var recent: Array = []
var last_kinds: Array[String] = []
var events: Array[Dictionary] = []
var current: Dictionary = {}
var by_id: Dictionary = {}
var ordered: Array = []
var clock := 0.0
var random_state: int
var sequence := 0
var winner: Variant
var winner_at := INF
var finish_shown := false
var last_state := ""
var side: float


func _init(course_: TrackData, ready: Dictionary, follow: Variant, ground := Callable(), stand_runs := []) -> void:
	course = course_
	track = ready.track
	featured = follow
	cavern = bool(ready.venue.get("cavern", false))
	arena = track.has("arena") or track.kind == "Arena"
	length = float(track.length)
	start_s = float(track.startS)
	finish_s = float(track.finishS)
	ground_at = ground
	stands = stand_runs
	random_state = int(ready.seed) ^ 0x57424e54
	_build_stations()
	random_state = int(ready.seed) ^ 0xB0ADCA57
	side = 1.0 if _random() < 0.5 else -1.0


func _random() -> float:
	random_state = (random_state + 0x6D2B79F5) & MASK
	var t := random_state
	t = ((t ^ (t >> 15)) * (t | 1)) & MASK
	t ^= (t + ((t ^ (t >> 7)) * (t | 61))) & MASK
	return float((t ^ (t >> 14)) & MASK) / 4294967296.0


func _ground(at: Vector3) -> float:
	return float(ground_at.call(at)) if ground_at.is_valid() else 0.0


func _build_stations() -> void:
	if arena:
		var b: Dictionary = track.bounds
		var center := Vector3((b.minX + b.maxX) * 0.5, 11, (b.minZ + b.maxZ) * 0.5)
		for i in 8:
			var angle := i * TAU / 8.0 + 0.2
			var at := center + Vector3(cos(angle) * (b.maxX - b.minX), 0,
				sin(angle) * (b.maxZ - b.minZ)) * 0.51
			stations.append({"s": i, "pos": at, "kind": "stand", "corner": false})
		return
	var half_width := course.width / 2.0
	var flip := 1.0 if _random() < 0.5 else -1.0
	var s := 20.0
	while s < length - (0.0 if course.closed else 40.0):
		var a := course.tangent(s - 28.0)
		var c := course.tangent(s + 28.0)
		var cross := a.x * c.z - a.z * c.x
		var corner := absf(cross) > 0.28
		if not corner:
			flip = -flip
		var wanted := (-1.0 if cross < 0.0 else 1.0) if corner else flip
		for edge: float in [wanted, -wanted]:
			if stands.any(func(run: Dictionary) -> bool:
				var offset := wrapf(s - float(run.s), -length * 0.5, length * 0.5) if course.closed else s - float(run.s)
				return run.side == edge and absf(offset) < float(run.radius) + 8.0):
				continue
			var at := course.position(s) + course.normal(s) * edge * (half_width + lerpf(4.0, 7.0, _random()))
			if course.nearest_point(Vector2(at.x, at.z)).z < half_width + 3.5:
				continue
			at.y = _ground(at) + lerpf(2.2, 4.8, _random()) * (0.7 if cavern else 1.0)
			stations.append({"s": s, "pos": at, "kind": "trackside", "corner": corner})
			break
		s += 130.0 * (0.75 + _random() * 0.5)
	var fs := fposmod(finish_s, length)
	for edge: float in [1.0, -1.0]:
		var at := course.position(fs) + course.normal(fs) * edge * (half_width + 6.0)
		if course.nearest_point(Vector2(at.x, at.z)).z >= half_width + 3.0:
			at.y = _ground(at) + 2.6
			finish_station = {"s": fs, "pos": at, "kind": "finish", "corner": false}
			stations.append(finish_station)
			break


func _ahead(racer: Dictionary, station: Dictionary) -> float:
	var distance := float(station.s) - fposmod(float(racer.s) + start_s, length)
	return wrapf(distance, -length * 0.5, length * 0.5) if course.closed else distance


func _station(score: Callable) -> Dictionary:
	var candidates: Array = []
	for i in stations.size():
		var station := stations[i]
		if i in recent:
			continue
		var value: Variant = score.call(station)
		if value != null:
			candidates.append([value, i])
	candidates.sort_custom(func(a: Array, b: Array) -> bool: return a[1] < b[1] if a[0] == b[0] else a[0] > b[0])
	if candidates.is_empty():
		return {}
	return stations[candidates[floori(_random() * mini(3, candidates.size()) * 0.999)][1]]


func _note(event: Dictionary) -> void:
	var type := String(event.type)
	var id: Variant = event.get("r")
	var weight := float(EVENT_WEIGHT.get(type, 0.0))
	var hold := 7.0
	var x: Variant = event.get("x") if type in ["ramHit", "blow"] else null
	var z: Variant = event.get("z") if type in ["ramHit", "blow"] else null
	match type:
		"finish":
			if event.get("place") == 1:
				winner = id
				winner_at = clock
			return
		"hurt": weight = 3.0 if float(event.get("amount", 0)) >= 18.0 else 0.0
		"incident.start": weight = 6.0 if event.get("kind") == "bolt" else 3.0
		"ramHit", "blow": id = event.get("def", event.get("att"))
		"setpiece.warn", "setpiece.fall":
			var piece: Dictionary = event.get("setpiece", {})
			id = null
			x = piece.get("x")
			z = piece.get("z")
			if type == "setpiece.warn":
				hold = maxf(hold, float(piece.get("left", 4.0)) + 6.0)
			type = "setpiece"
	if weight == 0.0:
		return
	if x == null and by_id.has(id):
		x = by_id[id].x
		z = by_id[id].z
	if x == null or z == null:
		return
	sequence += 1
	events.append({"id": sequence, "until": clock + hold, "type": type, "focus": id,
		"site": Vector3(x, 0.0, z), "weight": weight, "shown": false})


func _close_rivals(a: Dictionary, b: Dictionary) -> bool:
	return a.id != b.id and absf(a.s - b.s) < BATTLE_GAP and absf(a.d - b.d) < 9.0


func _battle(racer: Dictionary) -> bool:
	return ordered.any(func(other: Dictionary) -> bool: return _close_rivals(racer, other))


func _pick_focus(racers: Array) -> Dictionary:
	var best: Dictionary = {}
	var high := -1.0
	for racer: Dictionary in racers:
		if racer.finished or racer.wrecked:
			continue
		var rank := ordered.find(racer)
		var score := [3.0, 1.5, 1.0, 0.3][mini(rank, 3)] as float
		if racer.id == featured:
			score += 1.3
		for i in ordered.size():
			var other: Dictionary = ordered[i]
			if _close_rivals(racer, other):
				score += 0.9 * (1.0 - absf(racer.s - other.s) / BATTLE_GAP) * (1.4 if rank < 3 or i < 3 else 0.6)
		for event in events:
			if event.focus == racer.id and clock < event.until:
				score += float(event.weight) * 0.25
		score += _random() * 0.15
		if score > high:
			high = score
			best = racer
	return best


func _pick_kind(battling: bool) -> String:
	var weights := {"follow": 0.5, "static": 0.35, "aerial": 0.15} if battling else {
		"static": 0.52, "follow": 0.2, "aerial": 0.28}
	if cavern:
		weights.aerial *= 0.4
	if arena:
		weights.static *= 0.8
		weights.follow *= 0.6
		weights.aerial *= 1.3
	var previous := last_kinds[-1] if not last_kinds.is_empty() else ""
	match previous:
		"static":
			weights.static *= 0.3
			weights.follow *= 1.4
		"follow", "aerial": weights.static *= 1.5
	if weights.has(previous) and last_kinds.size() > 1 and last_kinds[-2] == previous:
		weights[previous] *= 0.15
	var draw := _random() * (float(weights.static) + float(weights.follow) + float(weights.aerial))
	for kind: String in weights:
		draw -= float(weights[kind])
		if draw <= 0.0:
			return kind
	return "static"


func _start(kind: String, label: String, properties := {}) -> void:
	current = {"kind": kind, "label": label, "cut": true, "born": clock, "priority": 1,
		"until": clock + float(properties.get("hold", MAX_HOLD.get(kind, 8.0)))}
	current.merge(properties, true)
	last_kinds.append("static" if kind == "incident" else kind)
	if last_kinds.size() > 6:
		last_kinds.pop_front()
	if current.has("station") and not current.station.is_empty():
		recent.append(stations.find(current.station))
		if recent.size() > 4:
			recent.pop_front()


func _select(frame: Dictionary, racers: Array) -> void:
	if frame.state in ["intro", "countdown"]:
		_start("grid", "THE GRID", {"priority": 5, "hold": 60.0})
		return
	if frame.state == "results" or ordered.is_empty():
		_start("results", "WBNT", {"priority": 5, "hold": 999.0})
		return
	var leader: Dictionary = ordered[0]
	var remaining := float(frame.get("raceLength", float(track.lap) * course.laps)) - float(leader.s)
	if not finish_shown and track.kind not in ["Arena", "Joust", "Practice"] and not finish_station.is_empty() and remaining > -1.0 and remaining < 190.0:
		finish_shown = true
		_start("finish", "FINISH LINE", {"priority": 6, "station": finish_station, "focus": leader.id})
		return
	var best: Dictionary = {}
	for event in events:
		if not event.shown and clock < event.until and float(event.weight) >= 5.0 and (best.is_empty() or event.weight > best.weight):
			best = event
	if not best.is_empty():
		best.shown = true
		var site: Vector3 = best.site
		var setpiece: bool = best.type == "setpiece"
		var station := _station(func(st: Dictionary) -> Variant:
			if arena:
				return 1.0
			var distance := (st.pos as Vector3).distance_to(Vector3(site.x, st.pos.y, site.z))
			return 100.0 - absf(distance - 48.0) if distance > 22.0 and distance < (95.0 if setpiece else 80.0) else null)
		var label := "ROCKFALL!" if setpiece else ("WRECK!" if best.type == "wreck" else "INCIDENT")
		_start("incident", label, {"priority": 8 if setpiece else 7, "site": site, "event_id": best.id,
			"station": station, "focus": best.focus, "hold": maxf(6.5, best.until - clock) if setpiece else MAX_HOLD.incident})
		return
	var focus := _pick_focus(racers)
	var battle := _battle(focus)
	var kind := _pick_kind(battle)
	if kind == "static":
		var station := _station(func(st: Dictionary) -> Variant:
			if arena:
				return _random()
			var distance := _ahead(focus, st)
			if st.kind == "finish" or distance < 70.0 or distance > 250.0:
				return null
			return (30.0 if st.corner else 0.0) - absf(distance - 150.0) * 0.2)
		if not station.is_empty():
			_start("static", "%s %d" % ["STAND" if arena else "TRACKSIDE", stations.find(station) + 1],
				{"station": station, "focus": focus.id})
			return
	if kind == "aerial":
		_start("aerial", "CRANE" if cavern else "BLIMP", {"focus": focus.id, "drift": _random() * TAU})
		return
	side = -side
	_start("follow", "BATTLE" if battle else "CHASE", {"focus": focus.id, "side": side, "priority": 3 if battle else 1})


func _should_end(frame: Dictionary) -> bool:
	if current.is_empty() or clock >= current.until:
		return true
	if frame.state == "results":
		return current.kind != "results"
	var age := clock - float(current.born)
	var focus: Dictionary = by_id.get(current.get("focus"), {})
	if not focus.is_empty() and (focus.wrecked or focus.finished) and current.kind not in ["incident", "finish"]:
		return age > 0.5
	match String(current.kind):
		"static":
			if not arena and not focus.is_empty() and _ahead(focus, current.station) < -38.0:
				return age > 1.2
		"grid": return frame.state == "race" and float(frame.time) > 0.6
		"results": return not ordered.is_empty()
		"finish": return ordered.is_empty() or clock - winner_at > 3.5
	return age >= 1.2 and events.any(func(event: Dictionary) -> bool:
		return not event.shown and clock < event.until and event.weight >= 5.0 and (8 if event.weight >= 9.0 else 7) > current.priority)


func update(delta: float, frame: Dictionary, new_events: Array) -> Dictionary:
	var racers: Array = frame.racers
	if racers.is_empty():
		return {}
	by_id.clear()
	var grid_order := {}
	for racer: Dictionary in racers:
		grid_order[racer.id] = by_id.size()
		by_id[racer.id] = racer
	for event: Dictionary in new_events:
		_note(event)
	clock += delta
	events = events.filter(func(event: Dictionary) -> bool: return clock < float(event.until) + 1.0)
	ordered = racers.filter(func(racer: Dictionary) -> bool: return not racer.wrecked and not racer.finished)
	ordered.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return grid_order[a.id] < grid_order[b.id] if a.s == b.s else a.s > b.s)
	if frame.state != last_state:
		if last_state in ["intro", "countdown"] and current.get("kind") == "grid":
			current.clear()
		last_state = frame.state
	if _should_end(frame):
		_select(frame, racers)
	var shot := _shot(frame)
	current.cut = false
	return shot


func _point(racer: Dictionary) -> Vector3:
	return Vector3(racer.x, racer.y, racer.z)


func _direction(racer: Dictionary) -> Vector3:
	var direction := Vector3(racer.dx, 0.0, racer.dz)
	return Vector3.RIGHT if direction.is_zero_approx() else direction.normalized()


func _target(racer: Dictionary, lead: float) -> Vector3:
	return _point(racer) + Vector3.UP * 1.7 + _direction(racer) * lead * clampf(float(racer.v) / 35.0, 0.0, 1.3)


func _lens(at: Vector3, look: Vector3) -> float:
	var distance := Vector2(at.x, at.z).distance_to(Vector2(look.x, look.z))
	return clampf(rad_to_deg(2.0 * atan2(13.0, maxf(10.0, distance))), 14.0, 60.0)


func _orbit(center: Vector3, angle: float, radius: float, height: float, clearance: float) -> Vector3:
	var at := center + Vector3(cos(angle) * radius, height, sin(angle) * radius)
	at.y = maxf(at.y, _ground(at) + clearance)
	return at


func _shot(frame: Dictionary) -> Dictionary:
	var leader: Dictionary = frame.racers[0] if ordered.is_empty() else ordered[0]
	var focus: Dictionary = by_id.get(current.get("focus"), leader)
	var p := _point(focus)
	var forward := _direction(focus)
	var lateral := Vector3(-forward.z, 0, forward.x)
	var age := clock - float(current.born)
	var pos: Vector3
	var look: Vector3
	var fov: float
	var pos_rate: float
	var look_rate: float
	match String(current.kind):
		"grid":
			var center := Vector3.ZERO
			for racer: Dictionary in frame.racers:
				center += _point(racer) / float(frame.racers.size())
			pos = _orbit(center, age * 0.12 + 1.2, 17.0 + frame.racers.size() * 0.5, 8.0 if cavern else 9.0, 5.0)
			look = center + Vector3.UP * 1.5
			fov = 52.0
			pos_rate = 3.0
			look_rate = 3.0
		"results":
			var center := p if arena else course.position(fposmod(finish_s, length))
			if not arena:
				center.y = _ground(center)
			pos = _orbit(center, age * 0.15, 38.0, 8.0 if cavern else 20.0, 6.0)
			look = center + Vector3.UP * 2.0
			fov = 52.0
			pos_rate = 2.0
			look_rate = 3.0
		"static", "finish":
			pos = current.station.pos
			var at_finish: bool = current.kind == "finish"
			look = _target(by_id[winner], 0.0) if at_finish and by_id.has(winner) else _target(focus, 6.0)
			fov = _lens(pos, look)
			pos_rate = INF
			look_rate = 9.0 if at_finish else 6.0
		"incident":
			var site: Vector3 = current.site
			var has_racer := by_id.has(current.focus)
			site.y = p.y if has_racer else _ground(site)
			if not current.station.is_empty():
				pos = current.station.pos
				look = p + Vector3.UP * 1.5 if has_racer and not focus.finished else site + Vector3.UP * 2.0
				fov = _lens(pos, look) + 6.0
				pos_rate = INF
				look_rate = 8.0
			elif has_racer:
				pos = p - forward * 13.0 + lateral * (5.0 if int(current.event_id) % 2 else -5.0)
				pos.y = maxf(p.y + 4.5, _ground(pos) + 2.4)
				look = p + Vector3.UP * 1.2
				fov = 42.0
				pos_rate = 5.0
				look_rate = 9.0
			else:
				pos = site + Vector3(-18.0, 8.0 if cavern else 30.0, 18.0)
				pos.y = maxf(pos.y, _ground(pos) + 5.0)
				look = site + Vector3.UP * 1.5
				fov = 48.0
				pos_rate = 3.0
				look_rate = 6.0
		"aerial":
			var pack := p
			var count := 1
			for racer: Dictionary in ordered:
				var other := _point(racer)
				if racer.id != focus.id and Vector2(other.x - p.x, other.z - p.z).length() < 60.0:
					pack += other
					count += 1
					if count == 4:
						break
			pack /= float(count)
			pos = pack - forward * (16.0 if cavern else 22.0) + lateral * (6.0 if cavern else 16.0) * sin(float(current.drift) + age * 0.08)
			pos.y = maxf(pack.y + (8.0 if cavern else 52.0), _ground(pos) + (3.0 if cavern else 10.0))
			look = pack + forward * 12.0 + Vector3.UP * 1.2
			fov = 46.0
			pos_rate = 1.7
			look_rate = 3.0
		_:
			var battle: bool = frame.state == "race" and _battle(focus)
			pos = p - forward * (11.0 if battle else 14.0) + lateral * float(current.side) * (5.5 if battle else 4.0)
			pos.y = maxf(p.y + 3.6, _ground(pos) + 2.4)
			look = p + forward * 9.0 + Vector3.UP * 1.6
			fov = 54.0
			pos_rate = 5.0
			look_rate = 8.0
	return {"kind": current.kind, "label": current.label, "cut": current.cut, "focus_id": focus.id,
		"pos": pos, "look": look, "fov": fov, "pos_rate": pos_rate, "look_rate": look_rate}
