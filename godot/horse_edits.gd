extends RefCounted
## Hand edits made in the Horse Editor, applied on top of the horse rig.
## The file horse_edits.json sits next to this script. With no file, the horse is unchanged.
##
## "joints": {joint id: [out, up, forward]} moves a joint away from the fitted skeleton.
##           Torso ids are names ("head"), leg ids are "fore.2" / "hind.1" (both sides).
## "keys":   {animation: {bone: [{t, swing, turn, lean, lift}]}}
##           t is 0..1 through the stride (or through the sudden stop).
##           swing/turn/lean are degrees, lift is centimetres.

const PATH := "res://horse_edits.json"
const GAITS := ["walk", "trot", "canter", "gallop"]
const CHANNELS := ["swing", "turn", "lean", "lift"]

static var _shipped: Variant = null
static var _fits: Dictionary = {}

static func empty() -> Dictionary:
	return {"version": 1, "joints": {}, "keys": {}}

static func read(path: String) -> Dictionary:
	var result := empty()
	if not FileAccess.file_exists(path):
		return result
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not parsed is Dictionary:
		push_warning("Horse edits file could not be read: " + path)
		return result
	if parsed.get("joints") is Dictionary:
		result.joints = parsed.joints
	if parsed.get("keys") is Dictionary:
		result["keys"] = parsed["keys"]
	return result

static func write(path: String, data: Dictionary) -> bool:
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(JSON.stringify(data, "\t"))
	return true

static func shipped() -> Dictionary:
	if _shipped == null:
		_shipped = read(PATH)
	return _shipped

static func clear_cache() -> void:
	_fits.clear()

## Returns the fitted skeleton with the joint moves applied (shared between horses).
static func fitted(fit: Resource, data: Dictionary) -> Resource:
	var joints: Dictionary = data.get("joints", {})
	if joints.is_empty():
		return fit
	var key := [fit, joints.hash()]
	if _fits.has(key):
		return _fits[key]
	var result := fit.duplicate()
	var torso: Dictionary = fit.torso.duplicate(true)
	var fore: Array[Vector4] = fit.fore.duplicate()
	var hind: Array[Vector4] = fit.hind.duplicate()
	for id: String in joints:
		var d: Array = joints[id]
		var move := Vector4(d[0], d[1], d[2], 0.0)
		if id.begins_with("fore.") or id.begins_with("hind."):
			var rows := fore if id.begins_with("fore.") else hind
			var index := int(id.get_slice(".", 1))
			if index >= 0 and index < rows.size():
				rows[index] += move
		elif torso.has(id):
			torso[id] = torso[id] + move
	result.torso = torso
	result.fore = fore
	result.hind = hind
	_fits[key] = result
	return result

## Value of one bone's keys at time t, as Vector4(swing, turn, lean, lift).
static func sample(keys: Array, t: float, loops: bool) -> Vector4:
	if keys.is_empty():
		return Vector4.ZERO
	var sorted := keys.duplicate()
	sorted.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.t < b.t)
	if not loops:
		# A one-off action starts and ends untouched unless keyed there.
		if sorted[0].t > 0.001:
			sorted.push_front({"t": 0.0})
		if sorted[-1].t < 0.999:
			sorted.push_back({"t": 1.0})
	if sorted.size() == 1:
		return _value(sorted[0])
	var before: Dictionary = sorted[-1]
	var after: Dictionary = sorted[0]
	var before_t: float = before.t - 1.0
	var after_t: float = after.t
	for i in sorted.size():
		if sorted[i].t <= t:
			before = sorted[i]
			before_t = before.t
			if i + 1 < sorted.size():
				after = sorted[i + 1]
				after_t = after.t
			else:
				after = sorted[0]
				after_t = after.t + 1.0
	if after_t - before_t < 0.0001:
		return _value(before)
	return _value(before).lerp(_value(after), smoothstep(0.0, 1.0, clampf((t - before_t) / (after_t - before_t), 0.0, 1.0)))

static func _value(key: Dictionary) -> Vector4:
	return Vector4(key.get("swing", 0.0), key.get("turn", 0.0), key.get("lean", 0.0), key.get("lift", 0.0))

## Adds the keyed offsets to the rig's solved pose. Child bones follow their parents.
static func apply_keys(rig: Node3D) -> void:
	var all: Dictionary = rig.edits.get("keys", {})
	if all.is_empty():
		return
	var totals: Dictionary = {}
	var stop_weight := 0.0
	var stop_time: Variant = rig.get("_stop_time")
	if stop_time != null and stop_time < rig.get("_stop_length"):
		var t: float = clampf(stop_time / rig.get("_stop_length"), 0.0, 1.0)
		stop_weight = smoothstep(0.0, 0.10, t) * (1.0 - smoothstep(0.85, 1.0, t))
		_add(totals, all.get("stop", {}), t, false, 1.0)
	for i in GAITS.size():
		var weight: float = maxf(0.0, 1.0 - absf(rig.gait_mix - i)) * rig.motion_gain * (1.0 - stop_weight)
		if weight > 0.001:
			_add(totals, all.get(GAITS[i], {}), rig.phase, true, weight)
	if totals.is_empty():
		return
	var locals: Array[Transform3D] = []
	for i in rig.pose.size():
		var parent: int = rig.parents[i]
		locals.append(rig.pose[parent].affine_inverse() * rig.pose[i] if parent >= 0 else rig.pose[i])
	for label: String in totals:
		if not rig.names.has(label):
			continue
		var index: int = rig.names[label]
		var v: Vector4 = totals[label]
		locals[index].basis = Basis.from_euler(Vector3(deg_to_rad(-v.x), deg_to_rad(v.y), deg_to_rad(v.z))) * locals[index].basis
		locals[index].origin.y += v.w * 0.01
	# Parents are always listed before their children.
	for i in rig.pose.size():
		var parent: int = rig.parents[i]
		rig.pose[i] = rig.pose[parent] * locals[i] if parent >= 0 else locals[i]

static func _add(totals: Dictionary, bones: Dictionary, t: float, loops: bool, weight: float) -> void:
	for label: String in bones:
		totals[label] = totals.get(label, Vector4.ZERO) + sample(bones[label], t, loops) * weight
