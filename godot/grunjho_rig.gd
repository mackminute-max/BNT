extends Node3D
## Grun'Jho locomotion, forked from horse B's planted-foot solver.
##
## How it moves (see the research doc for the numbers):
## - Each leg is a chain of rigid bones with one-way hinges, solved in the
##   side-on plane. A planted hoof is locked to the ground until it lifts.
## - Front leg in stance: knee locked straight, the shoulder blade rocks with
##   the leg, the elbow takes the rest. Hind leg: stifle and hock fold together
##   (the reciprocal apparatus), so the cannon keeps its angle to the thigh.
## - In the air the fetlock follows an authored path (up and back first, then
##   forward), the knee and fetlock fold on authored curves, so the hoof flicks
##   up and back and then reaches forward to land flat.
## - The lumbar spine gathers and extends through the gallop. The body bobs and pitches, and the neck and
##   head swing, on curves timed to each gait's footfalls.

const Profile := preload("res://quadruped_profile.gd")
const BeastSkin := preload("res://grunjho_skin.gd")
const GRUNJHO := preload("res://grunjho_profile.tres")
const GRUNJHO_MESH := preload("res://assets/grunjho.glb")
const REPAINT := preload("res://assets/grunjho-paint.png")
const COAT_SHADER := preload("res://grunjho_coat.gdshader")
const COAT_NAMES := ["Deep brown", "Black-brown", "Ash gray", "Reddish umber", "Pale buff"]
const COAT_COLORS := ["#783e28", "#44332f", "#9f9791", "#ad5934", "#d4ae78"]
const LEG_NAMES := ["LH", "LF", "RH", "RF"]
const STANCE := [-.1316, -.0705, .2914, .1692]
const STANCE_BLEND_RATE := 4.8
const MID_X := 0.0
const MAX_STEP := 1.0 / 144.0

## Per gait: walk, trot, canter, gallop.
const LIFT_FORE := [0.07, 0.15, 0.25, 0.43]
const LIFT_HIND := [0.06, 0.13, 0.21, 0.37]
const KNEE := [32.0, 49.0, 66.0, 71.0]          # front knee fold peak (degrees)
const FET_FORE := [28.0, 38.0, 40.0, 39.0]      # fetlock fold peak, front
const FET_HIND := [25.0, 41.0, 35.0, 41.0]      # fetlock fold peak, hind
const FLICK := [0.0, 0.04, 0.07, 0.04]            # fetlock moves back early in swing
const REACH_HIND := [0.0, 0.03, 0.08, 0.14]       # hind feet land further under the belly
const SINK := [10.0, 18.0, 22.0, 30.0]            # fetlock drop under load (degrees)
const STRETCH := [0.0, 0.035, 0.09, 0.21]
const SPEED_MATCH := 0.6                         # how much of the ground speed a hoof carries into landing
const STRAIN_LIFT := deg_to_rad(30.0)          # extra heel lift that makes a stretched hoof leave early
const LAND_DIP := 0.014                           # most the body may dip to reach a landing hoof

class Leg:
	var index := 0
	var fore := false
	var bones := PackedInt32Array()
	var joints3 := PackedVector3Array()       # rest joint positions
	var rest := PackedVector2Array()          # rest joints, side-on (z, y)
	var lens := PackedFloat32Array()
	var rest_ang := PackedFloat32Array()
	var heel := Vector2.ZERO                  # heel of the sole, relative to the coronet at rest
	var planted := true
	var toe := Vector2.ZERO                   # planted toe point (z, y)
	var toe_x := 0.0
	var swing := 1.0                          # 0 lift-off .. 1 touchdown
	var lift_fet := Vector2.ZERO              # fetlock at lift-off
	var lift_rel := Vector2.ZERO              # fetlock and coffin angles at lift-off
	var lift_abs := Vector2.ZERO              # absolute pastern and hoof angles at lift-off
	var lift_knee := 0.0
	var lift_x := 0.0
	var ang := PackedFloat32Array()           # current absolute angles of each bone
	var pts := PackedVector2Array()           # current joints (z, y)
	var stepping := false                     # an idle or stop step, not a gait stride
	var step_to := 0.0
	var step_rate := 3.0
	var step_lift := 0.1
	var skid := 1.0
	var brace_at := -1.0
	var brace_to := 0.0
	var u := 0.0
	var contact := true
	var supporting: bool:                    # older name the preview tools use
		get:
			return contact
	var actual_toe := Vector3.ZERO
	var land_cap := INF                       # furthest reachable landing, set each frame
	var back_cap := -INF                      # furthest back a planted hoof can roll before it must lift
	var u_end := 0.5                          # where this stride's stance ends
	var u_lift := INF                         # stride point this hoof left early, if it did
	var strain := 0.0                         # extra heel lift needed to keep reaching the ground
	var breakover := 0.0
	var reach := 0.0

@export var species: Profile = GRUNJHO
@export var mesh_scene: PackedScene = GRUNJHO_MESH
@export var repaint_atlas: Texture2D = REPAINT
@export var phase_offset := 0.0
@export var manual := false

static var skin_cache: Dictionary = {}
var skeleton := Skeleton3D.new()
var beast_skin := MeshInstance3D.new()
var legs: Array[Leg] = []
var heads := PackedVector3Array()
var tips := PackedVector3Array()
var radii := PackedFloat32Array()
var parents := PackedInt32Array()
var pose: Array[Transform3D] = []
var names: Dictionary = {}
var fit: Profile
var coat_material: ShaderMaterial

var acceleration := 0.0
var windup := 0.0
var launch_cooldown := 0.0
var fur := Vector3.ZERO
var fur_velocity := Vector3.ZERO
var stance_gain := 0.0
var turn_lean := 0.0
var walk_roll := 0.0
var phase := 0.0
var clock := 0.0
var pace := 0.0
var target_pace := 0.0
var target_gait := 0
var gait_mix := 0.0
var motion_gain := 0.0
var cadence := 0.0
var ground_speed := 0.0
var track_speed := -1.0
var track_pace_speed := -1.0
var locomotion_speed := 0.0
var track_side_speed := 0.0
var track_turn_rate := 0.0
var advance_distance := 0.0
var ground_distance := 0.0                 # ground travelled, for scrolling preview floors
var drop := 0.0
var neck := Vector2.ZERO
var neck_velocity := Vector2.ZERO
var tail := Vector2.ZERO
var tail_velocity := Vector2.ZERO
var impact := Vector2.ZERO
var impact_velocity := Vector2.ZERO
var trip := 0.0
## Game hooks set each frame by the race scene: head pull (nod, turn), ears pinned back 0..1,
## extra stumble 0..1, and how hard the Turnout is braking 0..1 (step_on_track).
var incident_head := Vector2.ZERO
var ears_back := 0.0
var incident_trip := 0.0
var ear_bones := PackedInt32Array()
var stop_blend := 0.0
var stop_target := 0.0
var _pose_delta := 0.0
var trip_velocity := 0.0
var rear_time := 9.0
var idle_time := 0.0
var _last_position := Vector3.ZERO
var _last_forward := Vector3.FORWARD
var _has_position := false
var _stop_time := 9.0
var _stop_length := 0.95
var _stop_strength := 0.0
var _stop_entry := 0.0
var _stop_entry_gain := 0.0

func _ready() -> void:
	fit = species
	phase = phase_offset
	skeleton.name = "Quadruped"
	add_child(skeleton)
	build_skeleton()
	beast_skin.name = "GrunJhoSkin"
	beast_skin.mesh = fitted_mesh()
	beast_skin.skin = skeleton.create_skin_from_rest_transforms()
	beast_skin.skeleton = NodePath("..")
	beast_skin.custom_aabb = beast_skin.mesh.get_aabb().grow(0.9)
	skeleton.add_child(beast_skin)
	coat_material = ShaderMaterial.new()
	coat_material.shader = COAT_SHADER
	set_repaint(true)
	for leg in legs:
		leg.toe = leg.rest[-1]
		leg.toe_x = leg.joints3[-1].x
	step(0.0)

func _process(delta: float) -> void:
	if not manual:
		step(delta)

# ---------------------------------------------------------------- skeleton

func add_bone(label: String, parent: int, head: Vector3, tip: Vector3, radius: float) -> int:
	var index := heads.size()
	names[label] = index
	heads.append(head)
	tips.append(tip)
	radii.append(radius)
	parents.append(parent)
	pose.append(Transform3D(Basis.IDENTITY, head))
	skeleton.add_bone(label)
	skeleton.set_bone_parent(index, parent)
	skeleton.set_bone_rest(index, Transform3D(Basis.IDENTITY, head if parent < 0 else head - heads[parent]))
	return index

func _v3(row: Vector4) -> Vector3:
	return Vector3(row.x, row.y, row.z)

func build_skeleton() -> void:
	var t := fit.torso
	var chain := ["pelvis", "spine_a", "spine_b", "chest", "neck_a", "neck_b", "neck_c", "head", "muzzle"]
	var parent := add_bone("root", -1, Vector3.ZERO, Vector3.UP, 0.0)
	for i in chain.size() - 1:
		parent = add_bone(chain[i], parent, _v3(t[chain[i]]), _v3(t[chain[i+1]]), t[chain[i]].w)
	parent = names.pelvis
	chain = ["tail_a", "tail_b", "tail_c", "tail_d", "tail_tuft", "tail_tip"]
	for i in chain.size() - 1:
		parent = add_bone(chain[i], parent, _v3(t[chain[i]]), _v3(t[chain[i+1]]), t[chain[i]].w)
	for row in [["withers", "chest"], ["mane_back", "withers"], ["forelock", "head"],
			["beard", "head"], ["jaw", "head"]]:
		var h := _v3(t[row[0]])
		add_bone(row[0], names[row[1]], h, h + Vector3.DOWN * .19, t[row[0]].w)
	for x: float in [1.0, -1.0]:
		var label := "L" if x > 0 else "R"
		ear_bones.append(add_bone(label + "_ear", names.head,
			Vector3(x*.23, 1.68, 1.1844), Vector3(x*.51, 1.75, 1.128), .075))
		add_bone(label + "_belly", names.chest,
			Vector3(x*.31, .91, -.2538), Vector3(x*.40, .71, .4794), .14)
	for i in 4:
		var leg := Leg.new()
		leg.index = i
		leg.fore = i % 2 == 1
		var rows: Array[Vector4] = fit.fore if leg.fore else fit.hind
		var left := i < 2
		for row in rows:
			var x := row.x if left else 2.0 * MID_X - row.x
			var z: float = row.z + STANCE[i]
			leg.joints3.append(Vector3(x, row.y, z))
			leg.rest.append(Vector2(z, row.y))
		var labels := ["scapula", "humerus", "forearm", "cannon", "pastern", "hoof"] if leg.fore \
			else ["femur", "tibia", "cannon", "pastern", "hoof"]
		parent = names.chest if leg.fore else names.pelvis
		for j in labels.size():
			parent = add_bone(LEG_NAMES[i] + "_" + labels[j], parent, leg.joints3[j], leg.joints3[j+1], rows[j].w)
			leg.bones.append(parent)
			leg.lens.append(leg.rest[j].distance_to(leg.rest[j+1]))
			leg.rest_ang.append(angle_of(leg.rest[j+1] - leg.rest[j]))
		# Back of the sole: the lowest, rearmost point under the hoof.
		var hoof: int = leg.bones[-1]
		var sole := leg.joints3[-1]
		var side_sign := signf(sole.x)
		for digit in 2:
			var x := sole.x + side_sign * (-.103 if digit == 0 else .103)
			var toe_name := "_inner" if digit == 0 else "_outer"
			var dew_name := "_dew_inner" if digit == 0 else "_dew_outer"
			add_bone(LEG_NAMES[i]+toe_name, hoof, Vector3(x, .157, sole.z-.1711),
				Vector3(x, 0, sole.z), .103)
			add_bone(LEG_NAMES[i]+dew_name, leg.bones[-2], Vector3(x, .23, sole.z-.298),
				Vector3(x, .136, sole.z-.3628), .044)
		var heel_z := leg.rest[-1].x - .284
		leg.heel = Vector2(heel_z, 0.0) - leg.rest[-2]
		leg.ang = leg.rest_ang.duplicate()
		leg.pts = leg.rest.duplicate()
		leg.reach = (leg.lens[1]+leg.lens[2]+leg.lens[3])*.985 if leg.fore \
			else _hind_vector(leg, deg_to_rad(-19.0)).length()
		legs.append(leg)

func fitted_mesh() -> ArrayMesh:
	var key: Array = [mesh_scene, fit]
	if skin_cache.has(key):
		return skin_cache[key]
	var source := mesh_scene.instantiate()
	var mesh := find_mesh(source)
	var transform := Transform3D.IDENTITY
	var node: Node = mesh
	while node:
		if node is Node3D:
			transform = (node as Node3D).transform * transform
		node = node.get_parent()
	var min_y := INF
	var points: PackedVector3Array = mesh.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	for point in points:
		min_y = minf(min_y, (transform * point).y)
	transform.origin.y -= min_y
	var result := BeastSkin.bind(mesh.mesh, transform, self)
	source.free()
	skin_cache[key] = result
	return result

func find_mesh(node: Node) -> MeshInstance3D:
	if node is MeshInstance3D and node.mesh:
		return node
	for child in node.get_children():
		var found := find_mesh(child)
		if found:
			return found
	return null

func set_repaint(enabled: bool) -> void:
	coat_material.set_shader_parameter("coat_atlas", repaint_atlas)
	coat_material.set_shader_parameter("recolor", 0.0)
	beast_skin.material_override = coat_material if enabled else null

func set_coat_color(color: Color) -> void:
	coat_material.set_shader_parameter("coat_color", color)
	coat_material.set_shader_parameter("recolor", 1.0)
	beast_skin.material_override = coat_material

# ---------------------------------------------------------------- game API

func follow_pace(value: float) -> void:
	target_pace = clampf(value, 0.0, 100.0)

func step_on_track(delta: float, stopping := 0.0, moving := true, reported_speed := -1.0) -> void:
	# A hard stop at speed (the race scene sends 1.0) plays the sliding stop.
	if stopping > 0.75 and stop_target <= 0.75 and ground_speed > 6.0:
		sudden_stop(clampf(stopping, 0.0, 1.0), "track")
	stop_target = clampf(stopping, 0.0, 1.0)
	var here := global_position
	if _has_position and delta > 0.0:
		var moved := global_transform.basis.inverse() * (here - _last_position)
		var tracking := moving and moved.length_squared() < 16.0
		track_speed = maxf(0.0, moved.z) / delta if tracking else 0.0
		track_pace_speed = maxf(0.0, reported_speed) if reported_speed >= 0.0 and moving else track_speed
		# Poses can catch up by several samples at once. Bound the correction
		# to keep a single missed presentation sample from overextending a leg.
		if reported_speed >= 0.0:
			track_speed = minf(track_speed, maxf(2.0, track_pace_speed*1.26))
		follow_pace(pace_for_speed(track_pace_speed))
		var heading_change := _last_forward.signed_angle_to(global_basis.z.normalized(), Vector3.UP)
		track_turn_rate = clampf(heading_change/delta, -2.25, 2.25) if tracking else 0.0
		track_side_speed = clampf(moved.x/delta, -1.8, 1.8) if tracking else 0.0
		var lean_goal := clampf(track_turn_rate * track_speed*.014, -.10, .10)
		turn_lean = lerpf(turn_lean, lean_goal, 1.0-exp(-delta*9.0))
	_last_position = here
	_last_forward = global_basis.z.normalized()
	_has_position = true
	step(delta)

func pace_for_speed(speed: float) -> float:
	var prior_speed := 0.0
	var prior_pace := 0.0
	for i in 4:
		var end_pace := species.pace_thresholds[i] if i < 3 else 100.0
		var end_speed: float = species.strides[i].w
		if speed <= end_speed:
			return lerpf(prior_pace, end_pace, inverse_lerp(prior_speed, end_speed, speed))
		prior_pace = end_pace
		prior_speed = end_speed
	return 100.0

func speed_for_pace(value: float) -> float:
	var low := 0.0
	var prior := 0.0
	for i in 4:
		var high := species.pace_thresholds[i] if i < 3 else 100.0
		var top: float = species.strides[i].w
		if value <= high:
			return lerpf(prior, top, inverse_lerp(low, high, value))
		prior = top
		low = high
	return prior

func gait_label() -> String:
	return ["Walk", "Trot", "Lope", "Gallop"][target_gait] if motion_gain > 0.05 else "Idle"

func bit_position(side: float) -> Vector3:
	var bit := fit.bit
	bit.x *= signf(side)
	return muzzle(bit)

func muzzle(point: Vector3) -> Vector3:
	var index: int = names.head
	return skeleton.to_global(pose[index] * (point - heads[index]))

func shoulder(side: float) -> Vector3:
	var leg := legs[1 if side > 0.0 else 3]
	var index := leg.bones[1]
	var point := Vector3(signf(side)*.66, 1.31, .70)
	return skeleton.to_global(pose[index] * (point - heads[index]))

func hit(direction: Vector3, strength: float) -> void:
	impact_velocity += Vector2(direction.z, direction.y) * clampf(strength, 0.0, 1.0) * 6.0

func stumble(strength: float) -> void:
	trip_velocity = minf(trip_velocity + clampf(strength, 0.0, 1.0) * 7.0, 8.0)

func rear() -> void:
	if rear_time > 1.4:
		rear_time = 0.0

func sudden_stop(strength: float, _cause: String) -> void:
	strength = clampf(strength, 0.0, 1.0)
	if strength <= 0.0 or _stop_time < _stop_length:
		return
	_stop_time = 0.0
	_stop_strength = strength
	_stop_entry = ground_speed
	_stop_entry_gain = motion_gain
	# Gather and brace: every foot takes one quick step. Hind feet reach far
	# under the belly first, then the forefeet plant out in front, straight.
	var order := [[1, 0.0], [3, 0.05], [0, 0.10], [2, 0.17]]
	for item in order:
		var leg: Leg = legs[item[0]]
		leg.brace_at = item[1]
		leg.brace_to = leg.rest[-1].x + (0.32 if leg.fore else 0.14) * strength

# ---------------------------------------------------------------- stepping

func step(delta: float) -> void:
	if delta <= 0.0:
		apply_pose()
		write_pose()
		return
	var remaining := minf(delta, 0.2)
	var count := maxi(1, ceili(remaining / MAX_STEP - 0.001))
	for i in count:
		advance(remaining / count)
	write_pose()

func gait_weights() -> Vector4:
	var w := Vector4.ZERO
	var low := floori(gait_mix)
	var high := mini(low + 1, 3)
	var blend := smoothstep(0.0, 1.0, gait_mix - low)
	w[low] += 1.0 - blend
	w[high] += blend
	return w

func mixed(values: Array, w: Vector4) -> float:
	return values[0] * w.x + values[1] * w.y + values[2] * w.z + values[3] * w.w

func advance(delta: float) -> void:
	clock += delta
	var stopping := _stop_time < _stop_length
	var previous_speed := locomotion_speed
	launch_cooldown = maxf(0.0, launch_cooldown - delta)
	if not stopping and track_speed < 0 and pace < 2.0 and target_pace > 68.0 and launch_cooldown == 0.0:
		windup = .25
		launch_cooldown = 1.1
	windup = maxf(0, windup-delta) if not stopping else 0.0
	pace = move_toward(pace, 0.0 if windup > 0.0 else target_pace, delta * (400.0 if stopping else 95.0))
	while target_gait < 3 and pace > species.pace_thresholds[target_gait] + 2.0:
		target_gait += 1
	while target_gait > 0 and pace < species.pace_thresholds[target_gait - 1] - 2.0:
		target_gait -= 1
	if target_gait == 1 and target_pace - pace > 42.0:
		target_gait = 2
	var w := gait_weights()
	var stride: Vector4 = species.strides[0] * w.x + species.strides[1] * w.y + species.strides[2] * w.z + species.strides[3] * w.w
	gait_mix = move_toward(gait_mix, float(target_gait), delta * stride.y * 0.8)
	w = gait_weights()
	motion_gain = smoothstep(0.0, 6.0, pace)
	stance_gain = move_toward(stance_gain, motion_gain, STANCE_BLEND_RATE * delta)

	# Ground speed: the track if there is one, otherwise the pace.
	if stopping:
		_stop_time += delta
		ground_speed = _stop_entry * (1.0 - smoothstep(0.0, 0.55, _stop_time))
		if track_speed >= 0.0:
			ground_speed = minf(ground_speed, track_speed)
	else:
		ground_speed = track_speed if track_speed >= 0.0 else speed_for_pace(pace)
	locomotion_speed = track_pace_speed if track_pace_speed >= 0.0 and not stopping else ground_speed
	var speed_rate := (locomotion_speed-previous_speed) / maxf(delta, .001)
	acceleration = lerpf(acceleration, clampf(speed_rate/9.0, -1.0, 1.0), 1.0-exp(-delta*6.0))
	advance_distance = ground_speed * delta
	ground_distance += advance_distance

	# Stride rate rises a little with speed inside a gait, more at race speed.
	var gait_speed: float = maxf(0.3, stride.w)
	var frequency := stride.y * clampf(pow(maxf(locomotion_speed, 0.05) / gait_speed, 0.12), 0.78, 1.12)
	frequency *= 1.0 + .13 * maxf(acceleration, 0.0) * (1.0-w.w)
	var moving := motion_gain > 0.02 and locomotion_speed > 0.15 and not stopping
	cadence = frequency if moving else 0.0
	phase = fposmod(phase + delta * cadence, 1.0)
	var falls: Vector4 = _mixed_falls(w)

	if not moving:
		idle_time += delta
	else:
		idle_time = 0.0
	for leg in legs:
		# The planted hoof stays put on the ground while the body moves on.
		if leg.planted:
			var slide := advance_distance
			if stopping and leg.brace_at < 0.0 and not leg.stepping:
				# Braced hooves skid instead of rolling under the body.
				slide *= 0.35 if leg.fore else 0.2
			if moving:
				var prior := Vector2(leg.toe.x - slide, leg.toe_x - track_side_speed*delta)
				var adjusted := prior.rotated(-track_turn_rate*delta)
				leg.toe.x = adjusted.x + slide
				leg.toe_x = clampf(adjusted.y, leg.joints3[-1].x - .32, leg.joints3[-1].x + .32)
			leg.toe.x -= slide
		if moving:
			_gait_leg(leg, frequency, falls, w, delta)
		else:
			_idle_leg(leg, delta, stopping)
	_secondary(delta, w)

func _mixed_falls(w: Vector4) -> Vector4:
	var out := Vector4.ZERO
	var low := floori(gait_mix)
	var high := mini(low + 1, 3)
	var blend := smoothstep(0.0, 1.0, gait_mix - low)
	for i in 4:
		var a: float = species.footfalls[low][i]
		var b: float = species.footfalls[high][i]
		out[i] = a + (fposmod(b - a + 0.5, 1.0) - 0.5) * blend
	return out

func _duty(leg: Leg, w: Vector4, frequency: float) -> float:
	var duty := 0.0
	for g in 3:
		duty += species.strides[g].x * w[g]
	duty += species.gallop_duty[leg.index] * w.w
	var reach := 1.20 if leg.fore else 1.28
	return minf(duty, reach * frequency / maxf(ground_speed, 0.1))

func _gait_leg(leg: Leg, frequency: float, falls: Vector4, w: Vector4, delta: float) -> void:
	var duty := _duty(leg, w, frequency)
	leg.u = fposmod(phase - falls[leg.index], 1.0)
	leg.stepping = false
	# The stance ends early if the hoof would roll back past where the leg reaches.
	var travel := ground_speed / maxf(frequency, 0.1)
	leg.u_end = minf(duty, maxf(.035, (_landing_z(leg, w) - leg.back_cap) / maxf(travel, 0.001)))
	if leg.u < minf(leg.u_end, leg.u_lift):
		if not leg.planted:
			if leg.swing < .92:
				leg.swing = minf(1.0, leg.swing + delta * frequency * 3.5)
				return
			# Commit the swing's actual landing point. A gait crossover can shift the
			# target phase mid-flight, so it cannot supply an elapsed stance distance.
			_touch_down(leg)
			leg.toe.x -= advance_distance
		elif leg.strain > STRAIN_LIFT and leg.u > leg.u_end * 0.5:
			# Stretched out behind: leave the ground rather than over-bend the hoof.
			_lift_off(leg)
			leg.u_lift = leg.u
			leg.swing = 0.0
	else:
		if leg.planted:
			_lift_off(leg)
			leg.u_lift = leg.u
		var start := leg.u_end if leg.u_lift == INF else leg.u_lift
		var planned := clampf((leg.u - start) / (1.0 - start), 0.0, 1.0)
		leg.swing = move_toward(leg.swing, maxf(leg.swing, planned), delta * frequency * 2.0)

func _landing_z(leg: Leg, w: Vector4) -> float:
	var frequency := maxf(cadence, 0.3)
	var duty := _duty(leg, w, frequency)
	var span := ground_speed * duty / frequency
	var lead := .035 if leg.fore else mixed(REACH_HIND, w)
	if leg.fore:
		lead += w.w * (.21 if leg.index == 1 else .14)
	lead += (-.085 if leg.fore else .04) * maxf(acceleration, 0.0)
	lead += (.10 if leg.fore else .04) * maxf(-acceleration, 0.0)
	return minf(_neutral_toe(leg) + span * 0.5 + lead, leg.land_cap)

func _neutral_toe(leg: Leg) -> float:
	return leg.rest[-1].x - STANCE[leg.index] * stance_gain

func _full_breakover() -> float:
	return deg_to_rad(13.0 + 5.0 * gait_mix) * motion_gain

## Furthest back a hoof can stay down, rolled onto its toe by `breakover`, with no body dip.
func _max_back_z(leg: Leg, breakover: float) -> float:
	var neutral := _neutral_toe(leg)
	return clampf(_reach_limit(leg, breakover, .002, -1.0), neutral - 1.5, neutral)

## Furthest forward a hoof can land flat while the body dips at most LAND_DIP.
func _max_land_z(leg: Leg) -> float:
	var neutral := _neutral_toe(leg)
	return clampf(_reach_limit(leg, 0.0, LAND_DIP, 1.0), neutral, neutral + 1.5)

func _reach_limit(leg: Leg, breakover: float, dip: float, direction: float) -> float:
	var fet: Vector2 = _distal_from_toe(leg, Vector2.ZERO, breakover)[0]
	var root := _reach_root(leg)
	var dy := maxf(root.y - fet.y - dip, 0.0)
	var span := sqrt(maxf(leg.reach * leg.reach - dy * dy, 0.0))
	return root.x - fet.x + direction * span

func _idle_leg(leg: Leg, delta: float, stopping: bool) -> void:
	# Standing, or the sudden stop: finish steps, then square up one foot
	# at a time.
	if stopping and leg.brace_at >= 0.0 and _stop_time >= leg.brace_at:
		leg.brace_at = -1.0
		if leg.planted:
			_start_step(leg, leg.brace_to, 1.0 / 0.12, 0.07)
		else:
			_start_step(leg, leg.brace_to, 1.0 / 0.14, 0.025)
		return
	if not leg.planted:
		if not leg.stepping:
			_start_step(leg, leg.rest[-1].x, 4.5, 0.04)
		leg.swing = minf(1.0, leg.swing + delta * leg.step_rate)
		if leg.swing >= 1.0:
			_touch_down(leg)
		return
	var settle := (not stopping) or _stop_time > 0.58
	if not settle:
		# During the brace a foot that slips too far back takes one short step.
		var back := leg.toe.x - leg.rest[-1].x
		if back < (-0.20 if leg.fore else -0.10):
			_start_step(leg, leg.rest[-1].x + (0.12 if leg.fore else 0.22), 1.0 / 0.14, 0.05)
		return
	var off := absf(leg.toe.x - leg.rest[-1].x) + absf(leg.toe_x-leg.joints3[-1].x)
	if off > 0.07 and not _anyone_stepping():
		var order := [0, 2, 1, 3] if stopping else [0, 1, 2, 3]
		for i in order:
			var other: Leg = legs[i]
			var distance := absf(other.toe.x - other.rest[-1].x) + absf(other.toe_x-other.joints3[-1].x)
			if distance > 0.07 and other.planted:
				if other == leg:
					_start_step(leg, leg.rest[-1].x, 1.0 / 0.2, 0.06)
				break

func _anyone_stepping() -> bool:
	for leg in legs:
		if not leg.planted:
			return true
	return false

func _start_step(leg: Leg, to: float, rate: float, lift: float) -> void:
	_lift_off(leg)
	leg.stepping = true
	leg.step_to = to
	leg.step_rate = rate
	leg.step_lift = lift

func _lift_off(leg: Leg) -> void:
	leg.planted = false
	leg.swing = 0.0
	leg.lift_fet = leg.pts[-3]
	leg.lift_x = leg.actual_toe.x
	var n := leg.ang.size()
	leg.lift_rel = Vector2(leg.ang[n-2] - leg.ang[n-3], leg.ang[n-1] - leg.ang[n-2])
	leg.lift_abs = Vector2(leg.ang[n-2], leg.ang[n-1])
	if leg.fore:
		leg.lift_knee = maxf(leg.ang[2] - leg.ang[3], 0.0)

func _touch_down(leg: Leg) -> void:
	leg.u_lift = INF
	leg.planted = true
	leg.stepping = false
	leg.swing = 1.0
	leg.breakover = 0.0
	leg.toe = Vector2(leg.pts[-1].x, 0.0)
	leg.toe_x = leg.actual_toe.x

# ---------------------------------------------------------------- body

func _secondary(delta: float, w: Vector4) -> void:
	var stopping := _stop_time < _stop_length
	var gain := motion_gain if not stopping else 0.0
	var nod_target := 0.0
	for g in 4:
		if w[g] > 0.0:
			nod_target += w[g] * _curve(g, phase).z
	var target := Vector2(nod_target * gain, 0.03 * sin(clock * 0.9 + phase_offset * TAU) * (1.0 - motion_gain))
	neck_velocity += ((target - neck) * 160.0 - neck_velocity * 20.0) * delta
	neck += neck_velocity * delta
	var tail_target := Vector2((1.35 * w.w + .34*w.z) * gain + .35*maxf(acceleration, 0.0) + 0.08 * sin(phase * TAU) * gain,
		0.35 * pow((sin(clock * 1.13 + phase_offset * TAU) + 1.0) * 0.5, 9.0) * sin(clock * 9.0))
	tail_velocity += ((tail_target - tail) * 24.0 - tail_velocity * 6.5) * delta
	tail += tail_velocity * delta
	impact_velocity += (-impact * 60.0 - impact_velocity * 14.0) * delta
	impact += impact_velocity * delta
	trip_velocity += (-trip * 47.0 - trip_velocity * 11.0) * delta
	trip += trip_velocity * delta
	var roll := .12 * sin(phase*TAU) * w.x * gain
	var loading := .18 * sin(2.0*phase*TAU - .9) * gain
	if w.w > 0.0:
		var fore_impact := exp(-pow(wrapf(phase-.34, -.5, .5)/.058, 2.0)) \
			+ exp(-pow(wrapf(phase-.52, -.5, .5)/.058, 2.0))
		loading += (fore_impact - .28) * .46 * w.w * gain
	var fur_target := Vector3(loading - acceleration*.26, roll, loading*.5 - acceleration*.15)
	fur_velocity += ((fur_target-fur)*58.0 - fur_velocity*8.0)*delta
	fur += fur_velocity*delta
	rear_time += delta
	_pose_delta = delta
	stop_blend = lerpf(stop_blend, stop_target, 1.0 - exp(-delta * (15.0 if stop_target > stop_blend else 5.0)))
	apply_pose()

## Body motion of one gait at a stride phase: bob, pitch, neck nod, loin.
func _curve(g: int, p: float) -> Vector4:
	var a := p * TAU
	var m := species.motion[g]
	match g:
		0:
			return Vector4(-m.x*cos(2.0*(a-TAU*.25)), m.y*sin(a), m.w*cos(2.0*(a-TAU*.25)), 0)
		1:
			return Vector4(-m.x*cos(2.0*(a-TAU*.15)), m.y*sin(2.0*a), m.w*sin(2.0*a), 0)
		2:
			return Vector4(m.x*sin(a), -m.y*cos(a-.52), m.w*cos(a-.52), m.z*sin(a))
		_:
			var impact_drop := exp(-pow(wrapf(p-.52, -.5, .5)/.094, 2.0))
			return Vector4(m.x*(sin(a-.85)-.50*impact_drop), -m.y*cos(a-.43), m.w*cos(a-2.7), m.z*cos(a-TAU*.76))

func fk(index: int, basis: Basis, origin: Vector3) -> void:
	pose[index] = Transform3D(basis, origin)

func rot_about(pivot: Vector3, angle: float) -> Transform3D:
	return Transform3D(Basis(Vector3.RIGHT, angle), pivot) * Transform3D(Basis.IDENTITY, -pivot)

func apply_pose() -> void:
	var w := gait_weights()
	walk_roll = w.x * motion_gain
	var body := Vector4.ZERO
	for g in 4:
		if w[g] > 0.0:
			body += _curve(g, phase) * w[g]
	var body_gain := motion_gain
	if _stop_time < _stop_length:
		body_gain = _stop_entry_gain * (1.0 - smoothstep(0.0, .28, _stop_time))
	body *= body_gain
	var stretch := mixed(STRETCH, w) * motion_gain
	# Flat out the head reaches further forward, nose out ahead of the chest.
	var flat_out := smoothstep(10.0, 25.0, ground_speed) * motion_gain
	stretch += 0.08 * flat_out
	var breathing := 0.008 * sin(clock * 2.2)
	var bob := body.x + breathing - 0.025 * smoothstep(1.0, 3.0, gait_mix) * motion_gain
	var pitch := body.y
	var loin := body.w
	# Sudden stop: fores brace while the rump rises and the head comes up.
	var brace := 0.0
	var toss := 0.0
	if _stop_time < _stop_length:
		var t := _stop_time
		brace = smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.55, 0.9, t)) * _stop_strength
		toss = sin(clampf((t - 0.62) / 0.3, 0.0, 1.0) * TAU) * _stop_strength
		pitch += 0.095 * brace
		bob -= 0.038 * brace
		loin += 0.11 * brace
		stretch *= 1.0 - smoothstep(0.0, 0.2, t)
	# Ordinary braking raises the head and reaches forward with the fores.
	brace = maxf(brace, stop_blend * 0.5)
	var trip_pose := trip + incident_trip
	var bellow := smoothstep(0.0, .19, rear_time) * (1.0-smoothstep(.48, .95, rear_time))
	var drive := maxf(acceleration, 0.0) + sin(PI*clampf(windup/.25, 0, 1))
	var braking := maxf(-acceleration, 0.0)
	pitch += drive*.072 + braking*.035 - trip_pose*.10 + impact.x*.05
	bob += -drive*.055 - braking*.028 - trip_pose*.05 + impact.y*.03
	var pivot := Vector3(0, 1.30, -.12)
	var gallop_gain := w.w * body_gain
	var extension := .096 * cos((phase-.29)*TAU) * gallop_gain
	var lean := Basis(Vector3.FORWARD, turn_lean)
	var trunk := Transform3D(lean, Vector3(0, bob, 0) + pivot - lean*pivot) * rot_about(pivot, pitch)
	# First pass to find how far the body must sink to keep planted feet on the ground.
	_pose_trunk(trunk, loin, extension)
	var need := 0.0
	var gaiting := cadence > 0.0 and motion_gain > 0.05
	for leg in legs:
		leg.land_cap = _max_land_z(leg)
		leg.back_cap = _max_back_z(leg, _full_breakover())
	for leg in legs:
		if leg.planted:
			var weight := 1.0
			if gaiting and not leg.stepping:
				weight = 1.0 - smoothstep(0.55, 1.0, leg.u / maxf(leg.u_end, 0.01))
			need = maxf(need, _reach_drop(leg) * weight)
		elif gaiting and not leg.stepping:
			# Sink a little ahead of a landing so the body never drops in one frame.
			# Aim at where the hoof will be on the ground now, so the dip carries on
			# smoothly through touchdown whatever the frame rate.
			var swing_start := leg.u_end if leg.u_lift == INF else leg.u_lift
			var air_time := (1.0 - swing_start) / cadence
			var land := Vector2(_landing_z(leg, w) + ground_speed * (1.0 - leg.swing) * air_time, 0.0)
			need = maxf(need, minf(_reach_drop(leg, land), LAND_DIP * 1.5) * smoothstep(0.55, 1.0, leg.swing))
	# Ease the dip in and out over a few hundredths of a second. A planted leg may
	# come up short by DROP_GIVE for that moment; beyond that the body follows at once.
	var ease := 1.0 - exp(-_pose_delta * 30.0) if _pose_delta > 0.0 else 1.0
	drop = lerpf(drop, minf(need, .25), ease)
	need = drop
	if need > 0.0:
		trunk = Transform3D(Basis.IDENTITY, Vector3(0, -need, 0)) * trunk
		_pose_trunk(trunk, loin, extension)
	var carriage := stretch + neck.x + incident_head.x - .36*brace + .14*drive - .23*braking + trip_pose*.4 - bellow*.20 + toss*.10
	var na := pose[names.chest] * Transform3D(Basis(Vector3.RIGHT, carriage * 0.50), heads[names.neck_a] - heads[names.chest])
	pose[names.neck_a] = na
	var nb := na * Transform3D(Basis(Vector3.RIGHT, carriage * 0.32 + neck.y * 0.0), heads[names.neck_b] - heads[names.neck_a])
	pose[names.neck_b] = nb
	var nc := nb * Transform3D(Basis(Vector3.RIGHT, carriage * 0.18), heads[names.neck_c] - heads[names.neck_b])
	pose[names.neck_c] = nc
	var head_pitch := -carriage * (0.55 - 0.12 * flat_out) - pitch * 0.4 + 0.10 * brace + trip_pose * 0.2
	head_pitch += (.11 + .20 * cos((phase-.40)*TAU)) * gallop_gain
	pose[names.head] = nc * Transform3D(Basis(Vector3.RIGHT, head_pitch).rotated(Vector3.UP, neck.y + incident_head.y + .10*sin(phase*TAU)*w.x*motion_gain + .22*brace + .12*toss + turn_lean), heads[names.head] - heads[names.neck_c])
	for ear in ear_bones:
		var flick := .14 * pow(maxf(sin(clock*2.1+float(ear)), 0.0), 13.0)
		_child_pose(ear, Basis(Vector3.RIGHT, -ears_back + flick))
	_child_pose(names.jaw, Basis(Vector3.RIGHT, .27*bellow))
	_child_pose(names.withers, Basis(Vector3.FORWARD, fur.y+turn_lean*.4))
	_child_pose(names.mane_back, Basis(Vector3.RIGHT, fur.x*.36))
	_child_pose(names.forelock, Basis(Vector3.RIGHT, fur.x*.52))
	_child_pose(names.beard, Basis(Vector3.RIGHT, fur.x*.82))
	for side in ["L", "R"]:
		_child_pose(names[side+"_belly"], Basis(Vector3.RIGHT, fur.z*.55))
	var pelvis: Transform3D = pose[names.pelvis]
	var ta := pelvis * Transform3D(Basis(Vector3.RIGHT, tail.x * .68 - .12 * brace).rotated(Vector3.UP, tail.y), heads[names.tail_a] - heads[names.pelvis])
	pose[names.tail_a] = ta
	var tb := ta * Transform3D(Basis(Vector3.RIGHT, tail.x * .38 - tail_velocity.x * .05).rotated(Vector3.UP, tail.y * .6), heads[names.tail_b] - heads[names.tail_a])
	pose[names.tail_b] = tb
	pose[names.tail_c] = tb * Transform3D(Basis(Vector3.RIGHT, tail.x * .24 - tail_velocity.x * .07).rotated(Vector3.UP, tail.y * .5), heads[names.tail_c] - heads[names.tail_b])
	_child_pose(names.tail_d, Basis(Vector3.RIGHT, tail.x*.13 - tail_velocity.x*.09))
	_child_pose(names.tail_tuft, Basis(Vector3.RIGHT, tail_velocity.x*.13)
		.rotated(Vector3.UP, tail.y*.4))
	for leg in legs:
		_pose_leg(leg, w)
		var label: String = LEG_NAMES[leg.index]
		var load := sin(PI*clampf(leg.u / maxf(leg.u_end, .01), 0.0, 1.0)) if leg.planted else 0.0
		var sign_x := signf(leg.joints3[0].x)
		_child_pose(names[label+"_inner"], Basis(Vector3.UP, -sign_x*.025*load))
		_child_pose(names[label+"_outer"], Basis(Vector3.UP, sign_x*.025*load))
		_child_pose(names[label+"_dew_inner"], Basis.IDENTITY)
		_child_pose(names[label+"_dew_outer"], Basis.IDENTITY)

func _child_pose(index: int, basis: Basis) -> void:
	var parent := parents[index]
	pose[index] = pose[parent] * Transform3D(basis, heads[index]-heads[parent])

func _pose_trunk(trunk: Transform3D, loin: float, extension: float) -> void:
	pose[names.root] = trunk
	var ls := heads[names.spine_a]
	pose[names.pelvis] = trunk * rot_about(ls, loin) * Transform3D(Basis.IDENTITY, heads[names.pelvis] - Vector3.BACK*extension)
	pose[names.spine_a] = trunk * Transform3D(Basis(Vector3.RIGHT, loin * 0.53), ls - Vector3.BACK*extension*.26)
	pose[names.spine_b] = trunk * Transform3D(Basis.IDENTITY, heads[names.spine_b])
	pose[names.chest] = trunk * Transform3D(Basis.IDENTITY, heads[names.chest] + Vector3.BACK*extension*.65)

func _root(leg: Leg) -> Vector2:
	var parent: int = names.chest if leg.fore else names.pelvis
	var offset: Vector3 = Vector3.BACK * STANCE[leg.index] * stance_gain
	var p: Vector3 = pose[parent] * (leg.joints3[0] - heads[parent] - offset)
	if leg.fore:
		var roll := sin((phase - species.footfalls[0][leg.index])*TAU)*walk_roll
		p += Vector3(0.0, roll*.037, roll*.044)
	return Vector2(p.z, p.y)

func write_pose() -> void:
	for i in pose.size():
		var parent := parents[i]
		var local := pose[parent].affine_inverse() * pose[i] if parent >= 0 else pose[i]
		skeleton.set_bone_pose_position(i, local.origin)
		skeleton.set_bone_pose_rotation(i, local.basis.get_rotation_quaternion())

# ---------------------------------------------------------------- legs

static func dir(angle: float) -> Vector2:
	return Vector2(sin(angle), -cos(angle))

static func angle_of(v: Vector2) -> float:
	return atan2(v.x, -v.y)

## Hoof flat on the ground with its toe at `toe`, tipped forward by `breakover`.
## Returns the fetlock, coronet and the two distal angles.
func _distal_from_toe(leg: Leg, toe: Vector2, breakover: float) -> Array:
	var n := leg.lens.size()
	var hoof_angle := leg.rest_ang[n-1] - breakover
	var pastern_angle := hoof_angle - (leg.rest_ang[n-1] - leg.rest_ang[n-2])
	var coronet := toe - dir(hoof_angle) * leg.lens[n-1]
	var fetlock := coronet - dir(pastern_angle) * leg.lens[n-2]
	return [fetlock, pastern_angle, hoof_angle]

func _reach_drop(leg: Leg, toe := Vector2(INF, 0.0), breakover := 0.0) -> float:
	if toe.x == INF:
		toe = leg.toe
	var distal := _distal_from_toe(leg, toe, breakover)
	var fet: Vector2 = distal[0]
	var root := _reach_root(leg)
	var reach := leg.reach
	var dz := fet.x - root.x
	if absf(dz) >= reach:
		# Out of reach even straight out: the body would have to come right down.
		return maxf(0.0, root.y - fet.y) + absf(dz) - reach
	return maxf(0.0, (root.y - fet.y) - sqrt(reach * reach - dz * dz))

func _reach_root(leg: Leg) -> Vector2:
	var root := _root(leg)
	if leg.fore:
		root += dir(leg.rest_ang[0]) * leg.lens[0]
	return root

## Hind chain from the hip with the thigh straight down, for a fold `h`.
## Stifle and hock fold together (reciprocal apparatus), the hock a little less.
func _hind_angles(leg: Leg, femur: float, h: float) -> Vector3:
	var a1 := leg.rest_ang[0] - leg.rest_ang[1]
	var a2 := leg.rest_ang[2] - leg.rest_ang[1]
	var tibia := femur - a1 - h
	var cannon := tibia + a2 + h * 0.85
	return Vector3(femur, tibia, cannon)

func _hind_vector(leg: Leg, h: float) -> Vector2:
	var a := _hind_angles(leg, 0.0, h)
	return dir(a.x) * leg.lens[0] + dir(a.y) * leg.lens[1] + dir(a.z) * leg.lens[2]

func _solve_hind(leg: Leg, root: Vector2, fet: Vector2) -> Vector3:
	var target := fet - root
	var length := target.length()
	var low := deg_to_rad(-20.0)
	var high := deg_to_rad(105.0)
	if _hind_vector(leg, low).length() <= length:
		high = low
	for i in 11:
		var mid := (low + high) * 0.5
		if _hind_vector(leg, mid).length() > length:
			low = mid
		else:
			high = mid
	var h := (low + high) * 0.5
	var femur := angle_of(target) - angle_of(_hind_vector(leg, h))
	return _hind_angles(leg, femur, h)

## Front chain: blade rocks with the leg, then a two-bone solve from the
## shoulder joint (upper arm, and forearm plus cannon bent by `knee`).
func _solve_fore(leg: Leg, root: Vector2, fet: Vector2, knee: float) -> PackedFloat32Array:
	var rest_fet := leg.rest[4] - leg.rest[0]
	var sweep := wrapf(angle_of(fet - root) - angle_of(rest_fet), -PI, PI)
	var blade := leg.rest_ang[0] + clampf(sweep * 0.59, -0.41, 0.41)
	var shoulder := root + dir(blade) * leg.lens[0]
	var lower := dir(0.0) * leg.lens[2] + dir(-knee) * leg.lens[3]
	var lower_len := lower.length()
	var lower_off := angle_of(lower)
	var upper := leg.lens[1]
	var to_fet := fet - shoulder
	var d := clampf(to_fet.length(), absf(upper - lower_len) + 0.001, upper + lower_len - 0.001)
	var inside := acos(clampf((upper * upper + d * d - lower_len * lower_len) / (2.0 * upper * d), -1.0, 1.0))
	var humerus := angle_of(to_fet) - inside
	var elbow := shoulder + dir(humerus) * upper
	var forearm := angle_of(fet - elbow) - lower_off
	return PackedFloat32Array([blade, humerus, forearm, forearm - knee])

func _pose_leg(leg: Leg, w: Vector4) -> void:
	var n := leg.lens.size()
	var root := _root(leg)
	var lift := mixed(LIFT_FORE if leg.fore else LIFT_HIND, w)
	var fet: Vector2
	var pastern_angle: float
	var hoof_angle: float
	var knee := 0.0
	var fet_fold := 0.0
	var upper := PackedFloat32Array()
	if leg.planted:
		# Heel lifts over the toe late in the stance (breakover).
		var breakover := 0.0
		if not leg.stepping and motion_gain > 0.05 and cadence > 0.0:
			breakover = smoothstep(0.6, 1.0, leg.u / maxf(leg.u_end, 0.01)) * _full_breakover()
		elif leg.index == 2 and idle_time > 2.0 and _stop_time >= _stop_length:
			# From time to time the unloaded hind heel rests up on its toes.
			breakover = .12 * pow(.5 + .5*sin(idle_time*1.17), 4.0)
		var limit := deg_to_rad(49.0)
		var normal := breakover
		if _reach_drop(leg, leg.toe, breakover) > .002:
			var low := breakover
			for i in 6:
				var mid := (low+limit)*.5
				if _reach_drop(leg, leg.toe, mid) > .002:
					low = mid
				else:
					limit = mid
			breakover = limit
		leg.strain = breakover - normal
		leg.breakover = move_toward(leg.breakover, breakover, _pose_delta * 5.0)
		breakover = leg.breakover
		var distal := _distal_from_toe(leg, leg.toe, breakover)
		fet = distal[0]
		pastern_angle = distal[1]
		hoof_angle = distal[2]
		if leg.fore:
			knee = maxf(0.0, trip) * 0.6 if leg.index == 1 else 0.0
	else:
		var s := leg.swing
		var land_z := leg.step_to if leg.stepping else _landing_z(leg, w)
		var land := _distal_from_toe(leg, Vector2(land_z, 0.0), 0.0)
		var land_fet: Vector2 = land[0]
		var height := leg.step_lift if leg.stepping else lift * motion_gain
		var flick := 0.0 if leg.stepping else mixed(FLICK, w) * motion_gain
		var e := smoothstep(0.12, 0.95, s)
		fet = leg.lift_fet.lerp(land_fet, e)
		if leg.stepping or cadence <= 0.0:
			fet.x -= flick * sin(PI * clampf(s / 0.55, 0.0, 1.0))
		else:
			# Ground-speed matching: the foot leaves and arrives already moving back
			# under the body, so there is no jerk at lift-off or touchdown.
			var air_time := (1.0 - _duty(leg, w, cadence)) / cadence
			var match_gain := lerpf(SPEED_MATCH, .39, w.w)
			var m := -minf(ground_speed * air_time * match_gain, 2.0) * motion_gain
			var s2 := s * s
			var s3 := s2 * s
			fet.x = (2.0 * s3 - 3.0 * s2 + 1.0) * leg.lift_fet.x + (s3 - 2.0 * s2 + s) * m \
				+ (-2.0 * s3 + 3.0 * s2) * land_fet.x + (s3 - s2) * m
			fet.x -= flick * sin(PI * clampf(s / 0.55, 0.0, 1.0))
			var trailing := sin(PI*smoothstep(0.0, .68, s))
			var reaching := sin(PI*smoothstep(.36, 1.0, s))
			if leg.fore:
				fet.x += (.28*reaching - .16*trailing) * w.w * motion_gain
			else:
				fet.x -= .12*pow(sin(PI*s), 2.0) * w.w * motion_gain
		fet.y += height * pow(sin(PI * pow(s, 0.85)), 0.9)
		var fold_scale := 0.5 if leg.stepping else motion_gain
		var peak := sin(PI * clampf(s / 0.82, 0.0, 1.0))
		var depart := smoothstep(0.0, .28, s)
		if leg.fore:
			var bend := sin(PI * clampf(s / 0.85, 0.0, 1.0))
			knee = deg_to_rad(mixed(KNEE, w)) * fold_scale * pow(maxf(0.0, bend), 1.35)
			knee = lerpf(leg.lift_knee, knee, depart)
		fet_fold = deg_to_rad(mixed(FET_FORE if leg.fore else FET_HIND, w)) * fold_scale * pow(peak, 0.7)
		pastern_angle = 0.0
		hoof_angle = 0.0
		# Fetlock and coffin angles relative to the cannon, blended from lift-off and into landing.
		var rest_fet := leg.rest_ang[n-2] - leg.rest_ang[n-3]
		var rest_cof := leg.rest_ang[n-1] - leg.rest_ang[n-2]
		var air := Vector2(rest_fet - fet_fold, rest_cof - fet_fold * 0.25)
		var rel := leg.lift_rel.lerp(air, smoothstep(0.0, 0.22, s))
		var land_rel := Vector2(rest_fet, rest_cof)
		rel = rel.lerp(land_rel, smoothstep(0.80, 1.0, s))
		# Solve the upper leg, then hang the distal bones off the cannon.
		upper = _solve_upper(leg, root, fet, knee)
		var cannon_angle: float = upper[upper.size() - 1]
		pastern_angle = cannon_angle + rel.x
		hoof_angle = pastern_angle + rel.y
		# Arrive with the hoof flat, exactly as the planted pose will start.
		var flat := smoothstep(0.63, 1.0, s)
		pastern_angle = lerpf(pastern_angle, land[1], flat)
		hoof_angle = lerpf(hoof_angle, land[2], flat)
		pastern_angle = lerpf(leg.lift_abs.x, pastern_angle, depart)
		hoof_angle = lerpf(leg.lift_abs.y, hoof_angle, depart)
		# Keep the whole hoof above the track.
		var pts := _chain(leg, root, upper, pastern_angle, hoof_angle)
		var lowest := minf(pts[n].y, (pts[n-1] + leg.heel.rotated(hoof_angle - leg.rest_ang[n-1])).y)
		if lowest < 0.005:
			fet.y += 0.005 - lowest
			upper = _solve_upper(leg, root, fet, knee)
			cannon_angle = upper[upper.size() - 1]
			var raised_pastern := lerpf(cannon_angle + rel.x, land[1], flat)
			pastern_angle = lerpf(leg.lift_abs.x, raised_pastern, depart)
			hoof_angle = lerpf(leg.lift_abs.y, lerpf(raised_pastern + rel.y, land[2], flat), depart)
	if upper.is_empty():
		upper = _solve_upper(leg, root, fet, knee)
	var angles := upper.duplicate()
	angles.append(pastern_angle)
	angles.append(hoof_angle)
	leg.ang = angles
	leg.pts = _chain(leg, root, upper, pastern_angle, hoof_angle)
	if leg.planted:
		# Pin the distal bones to the ground point exactly.
		leg.pts[n] = leg.toe
		leg.pts[n-1] = leg.toe - dir(hoof_angle) * leg.lens[n-1]
		leg.pts[n-2] = leg.pts[n-1] - dir(pastern_angle) * leg.lens[n-2]
	leg.contact = leg.planted
	var foot_x := leg.toe_x
	var rest_x := leg.joints3[n].x
	if not leg.planted:
		var outside := signf(rest_x) == signf(track_turn_rate) and not leg.fore
		var extension := minf(absf(turn_lean)*.50, .06) * signf(rest_x) if outside else 0.0
		foot_x = lerpf(leg.lift_x, rest_x+extension, smoothstep(.09, .86, leg.swing))
	for j in n:
		var bone := leg.bones[j]
		var x := leg.joints3[j].x + (foot_x-rest_x)*smoothstep(0.0, .9, float(j)/(n-1))
		var head := Vector3(x, leg.pts[j].y, leg.pts[j].x)
		pose[bone] = Transform3D(Basis(Vector3.RIGHT, -(angles[j] - leg.rest_ang[j])), head)
	leg.actual_toe = Vector3(foot_x, leg.pts[n].y, leg.pts[n].x)

func _solve_upper(leg: Leg, root: Vector2, fet: Vector2, knee: float) -> PackedFloat32Array:
	if leg.fore:
		return _solve_fore(leg, root, fet, knee)
	var a := _solve_hind(leg, root, fet)
	return PackedFloat32Array([a.x, a.y, a.z])

func _chain(leg: Leg, root: Vector2, upper: PackedFloat32Array, pastern_angle: float, hoof_angle: float) -> PackedVector2Array:
	var angles := upper.duplicate()
	angles.append(pastern_angle)
	angles.append(hoof_angle)
	var pts := PackedVector2Array([root])
	for j in angles.size():
		pts.append(pts[j] + dir(angles[j]) * leg.lens[j])
	return pts
