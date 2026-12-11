extends Node3D

const Profile := preload("res://quadruped_profile.gd")
const SkinBuilder := preload("res://quadruped_skin.gd")
const Edits := preload("res://horse_edits.gd")
const HORSE := preload("res://horse_profile.tres")
const HEAVY := preload("res://heavy_profile.tres")
const HORSE_MESH := preload("res://assets/generated-horse.glb")
const REPAINT := preload("res://assets/generated-horse-repaint.png")
const COAT_SHADER := preload("res://horse_coat.gdshader")
const COAT_NAMES := ["Bay", "Black", "Gray", "Chestnut", "Palomino"]
const COAT_COLORS := ["#864b36", "#343039", "#a2a4af", "#b96232", "#d8a769"]
const LEG_NAMES := ["LH", "LF", "RH", "RF"]
const GROUND_CLEARANCE := 0.006

class Leg:
	var bones := PackedInt32Array()
	var lengths := Vector3.ZERO
	var toe := Vector3.ZERO
	var fore := false
	var contact := true
	var initialized := false
	var anchor := 0.0
	var release := 0.0
	var release_x := 0.0
	var swing_start := 0.0
	var early_swing := false
	var end_progress := 0.0
	var roll := 0.0
	var give := 0.0
	var pivot := Vector3.ZERO
	var actual_toe := Vector3.ZERO
	var sole_probe := Vector3.ZERO
	var supporting := true

@export var species: Profile = HORSE
@export var mesh_scene: PackedScene = HORSE_MESH
@export var repaint_atlas: Texture2D = REPAINT
@export var phase_offset := 0.0
@export var manual := false

static var skin_cache: Dictionary = {}
## Hand edits from the Horse Editor. Left null, the rig loads horse_edits.json.
var edits: Variant = null
var edits_enabled := true
var skeleton := Skeleton3D.new()
var horse_skin := MeshInstance3D.new()
var legs: Array[Leg] = []
var heads := PackedVector3Array()
var tips := PackedVector3Array()
var radii := PackedFloat32Array()
var parents := PackedInt32Array()
var skin_groups := PackedInt32Array()
var pose: Array[Transform3D] = []
var rest_segments := PackedVector3Array()
var names: Dictionary = {}
var repaint_material: StandardMaterial3D
var coat_material: ShaderMaterial
var phase := 0.0
var ground_distance := 0.0
var ground_speed := 0.0
var pace := 0.0
var target_pace := 0.0
var target_gait := 0
var gait_mix := 0.0
var clock := 0.0
var neck := Vector2.ZERO
var neck_velocity := Vector2.ZERO
var tail := Vector2.ZERO
var tail_velocity := Vector2.ZERO
var impact := Vector3.ZERO
var impact_velocity := Vector3.ZERO
var incident_head := Vector2.ZERO
var ears_back := 0.0
var ear_bones := PackedInt32Array()
var incident_trip := 0.0
var trip := 0.0
var trip_velocity := 0.0
var rear_time := 2.0
var fit: Profile
var motion_gain := 0.0
var advance_distance := 0.0
var track_speed := -1.0
var previous_track := Transform3D.IDENTITY
var track_target := Transform3D.IDENTITY
var track_sample := Transform3D.IDENTITY
var track_interval := 0.0
var track_elapsed := 0.0
var track_started := false
var cadence := 0.0
var contact_duty := 0.0
var racing_pose := 0.0
var stop_blend := 0.0
var stop_target := 0.0

func _ready() -> void:
	fit = species.shared_fit as Profile if species.shared_fit else species
	if edits == null:
		edits = Edits.shipped()
	fit = Edits.fitted(fit, edits)
	phase = phase_offset
	skeleton.name = "Quadruped"
	add_child(skeleton)
	build_skeleton()
	horse_skin.name = "HorseSkin"
	horse_skin.mesh = fitted_mesh()
	if horse_skin.mesh:
		if mesh_scene == HORSE_MESH:
			# The shipped mesh has a slightly offset head. Fit each ear at its root.
			for x: float in [-0.105, 0.065]:
				ear_bones.append(add_bone("ear_left" if x < 0.0 else "ear_right", names.head,
					Vector4(x, 1.875, 0.662, 0.035), Vector4(x, 1.953, 0.703, 0.023)))
		horse_skin.skin = skeleton.create_skin_from_rest_transforms()
		horse_skin.skeleton = NodePath("..")
		horse_skin.custom_aabb = horse_skin.mesh.get_aabb().grow(0.9)
		skeleton.add_child(horse_skin)
	else:
		horse_skin.free()
		push_error("Quadruped mesh could not be fitted.")
	if repaint_atlas and is_instance_valid(horse_skin):
		repaint_material = StandardMaterial3D.new()
		repaint_material.albedo_texture = repaint_atlas
		repaint_material.roughness = 1.0
		set_repaint(true)
	step(0.0)

func _process(delta: float) -> void:
	if not manual:
		step(delta)

func add_bone(label: String, parent: int, point: Vector4, tip: Vector4) -> int:
	var index := heads.size()
	var head := Vector3(point.x, point.y, point.z)
	var end := Vector3(tip.x, tip.y, tip.z)
	names[label] = index
	heads.append(head)
	tips.append(end)
	radii.append(point.w)
	parents.append(parent)
	skin_groups.append(0)
	pose.append(Transform3D(Basis.IDENTITY, head))
	rest_segments.append((end - head).normalized())
	skeleton.add_bone(label)
	skeleton.set_bone_parent(index, parent)
	skeleton.set_bone_rest(index, Transform3D(Basis.IDENTITY, head if parent < 0 else head - heads[parent]))
	return index

func build_skeleton() -> void:
	var torso := fit.torso
	var chain := ["pelvis", "spine_a", "spine_b", "chest", "neck_a", "neck_b", "neck_c", "head", "muzzle"]
	var parent := -1
	for i in chain.size() - 1:
		parent = add_bone(chain[i], parent, torso[chain[i]], torso[chain[i+1]])
	parent = names.pelvis
	chain = ["tail_a", "tail_b", "tail_c", "tail_tip"]
	for i in chain.size() - 1:
		parent = add_bone(chain[i], parent, torso[chain[i]], torso[chain[i+1]])
	add_bone("mane", names.neck_c, torso.mane, torso.mane_tip)
	for i in 4:
		var leg := Leg.new()
		leg.fore = i % 2 == 1
		var rows := fit.fore if leg.fore else fit.hind
		var labels := ["scapula", "humerus", "forearm", "cannon", "pastern", "hoof"] if leg.fore \
			else ["femur", "tibia", "cannon", "pastern", "hoof"]
		parent = names.chest if leg.fore else names.pelvis
		for j in labels.size():
			leg.bones.append(add_bone(LEG_NAMES[i] + "_" + labels[j], parent,
				leg_point(rows[j], i), leg_point(rows[j+1], i)))
			parent = leg.bones[-1]
			skin_groups[parent] = i + 1
		leg.toe = tips[parent]
		var root := 1 if leg.fore else 0
		for j in 3:
			leg.lengths[j] = heads[leg.bones[root+j]].distance_to(heads[leg.bones[root+j+1]])
		legs.append(leg)

func leg_point(row: Vector4, index: int) -> Vector4:
	var sign_x := 1.0 if index < 2 else -1.0
	var offset := fit.leg_offsets[index]
	return Vector4(row.x * sign_x + offset.x, row.y + offset.y, row.z + offset.z, row.w)

func fitted_mesh() -> ArrayMesh:
	# Instance IDs are 64-bit. Use the resource pair itself as the cache key.
	var cache_key: Array[Resource] = [mesh_scene, fit]
	if skin_cache.has(cache_key):
		return skin_cache[cache_key]
	var source := mesh_scene.instantiate()
	var mesh := find_mesh(source)
	if mesh == null:
		source.free()
		return null
	var transform := Transform3D.IDENTITY
	var node: Node = mesh
	while node:
		if node is Node3D:
			transform = (node as Node3D).transform * transform
		node = node.get_parent()
	var min_y := INF
	for surface in mesh.mesh.get_surface_count():
		var points: PackedVector3Array = mesh.mesh.surface_get_arrays(surface)[Mesh.ARRAY_VERTEX]
		for point in points:
			min_y = minf(min_y, (transform * point).y)
	transform.origin.y -= min_y
	var support_capsules := {}
	for label: String in fit.supports:
		var rows: Array = fit.supports[label]
		var a: Vector4 = rows[0]
		var b: Vector4 = rows[1]
		support_capsules[names[label]] = [Vector3(a.x, a.y, a.z), Vector3(b.x, b.y, b.z), (a.w + b.w) * 0.5]
	var result := SkinBuilder.bind(mesh.mesh, transform, heads, tips, radii, skin_groups, support_capsules, names, fit.compact_tail, mesh_scene == HORSE_MESH)
	source.free()
	skin_cache[cache_key] = result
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
	if is_instance_valid(horse_skin):
		horse_skin.material_override = repaint_material if enabled else null

func set_coat_color(color: Color) -> void:
	if not repaint_atlas or not is_instance_valid(horse_skin):
		return
	if coat_material == null:
		coat_material = ShaderMaterial.new()
		coat_material.shader = COAT_SHADER
		coat_material.set_shader_parameter("coat_atlas", repaint_atlas)
	coat_material.set_shader_parameter("coat_color", color)
	horse_skin.material_override = coat_material

func follow_pace(value: float) -> void:
	target_pace = clampf(value, 0.0, 100.0)

func step_on_track(delta: float, stopping := 0.0) -> void:
	# The Turnout is already positioned by the Arcade presentation code.
	stop_target = stopping
	track_target = global_transform
	track_sample = previous_track if track_started else track_target
	previous_track = track_target
	track_started = true
	track_interval = minf(delta, 0.2)
	track_elapsed = 0.0
	var displacement := track_target.basis.inverse() * (track_target.origin - track_sample.origin)
	var track_distance := maxf(0.0, displacement.z)
	track_speed = Vector2(displacement.x, track_distance).length() / track_interval if track_interval > 0.0 else 0.0
	follow_pace(pace_for_speed(track_speed))
	step(delta)

func pace_for_speed(speed: float) -> float:
	var previous_speed := 0.0
	var previous_pace := 0.0
	for i in 4:
		var end_pace := species.pace_thresholds[i] if i < 3 else 100.0
		var end_speed := species.strides[i].w * species.stride_scale
		if speed <= end_speed:
			return lerpf(previous_pace, end_pace, inverse_lerp(previous_speed, end_speed, speed))
		previous_pace = end_pace
		previous_speed = end_speed
	return 100.0

func gait_label() -> String:
	return ["Walk", "Trot", "Canter", "Gallop"][target_gait] if motion_gain > 0.05 else "Idle"

func bit_position(side: float) -> Vector3:
	var index: int = names.head
	var bit := fit.bit
	bit.x *= signf(side)
	return skeleton.to_global(pose[index] * (bit - heads[index]))

func hit(direction: Vector3, strength: float) -> void:
	impact_velocity += direction.limit_length() * clampf(strength, 0.0, 1.0) * 7.5
	impact_velocity = impact_velocity.limit_length(9.0)

func stumble(strength: float) -> void:
	trip_velocity = minf(trip_velocity + clampf(strength, 0.0, 1.0) * 7.0, 8.0)

func rear() -> void:
	if rear_time >= 1.15:
		rear_time = 0.0

func stance_at(gait: int, at_phase: float, leg: int) -> bool:
	return fposmod(at_phase - species.footfalls[gait][leg], 1.0) < species.strides[gait].x

func parameters(mix_value: float) -> Array:
	var lower := floori(mix_value)
	var upper := mini(lower + 1, 3)
	var blend := smoothstep(0.0, 1.0, mix_value - lower)
	var offsets := Vector4.ZERO
	for i in 4:
		var start := species.footfalls[lower][i]
		var difference := fposmod(species.footfalls[upper][i] - start + 0.5, 1.0) - 0.5
		offsets[i] = start + difference * blend
	return [species.strides[lower].lerp(species.strides[upper], blend),
		species.motion[lower].lerp(species.motion[upper], blend), offsets]

func speed_for_pace(value: float) -> float:
	var low := 0.0
	var prior_speed := 0.0
	for i in 4:
		var high := species.pace_thresholds[i] if i < 3 else 100.0
		var next_speed := species.strides[i].w
		if value <= high:
			return lerpf(prior_speed, next_speed, inverse_lerp(low, high, value)) * species.stride_scale
		prior_speed = next_speed
		low = high
	return prior_speed * species.stride_scale

func step(delta: float) -> void:
	# Keep spring and contact integration bounded after a slow rendered frame.
	var remaining := minf(delta, 0.2)
	while remaining > 0.02:
		advance(0.02)
		remaining -= 0.02
	advance(remaining)
	apply_pose()

func advance(delta: float) -> void:
	clock += delta
	stop_blend = lerpf(stop_blend, stop_target, 1.0 - exp(-delta * (15.0 if stop_target > stop_blend else 5.0)))
	pace = move_toward(pace, target_pace, delta * 105.0)
	while target_gait < 3 and pace > species.pace_thresholds[target_gait] + 2.0:
		target_gait += 1
	while target_gait > 0 and pace < species.pace_thresholds[target_gait - 1] - 2.0:
		target_gait -= 1
	var sample := parameters(gait_mix)
	var stride: Vector4 = sample[0]
	var old_mix := gait_mix
	gait_mix = move_toward(gait_mix, float(target_gait), delta * stride.y)
	if gait_mix != old_mix:
		sample = parameters(gait_mix)
		stride = sample[0]
	motion_gain = smoothstep(0.0, 7.0, pace)
	racing_pose = species.racing_pose * smoothstep(1.0, 3.0, gait_mix) * motion_gain
	var frequency := stride.y * lerpf(0.67, 1.13, smoothstep(0.0, 100.0, pace))
	frequency *= smoothstep(0.0, 4.0, pace)
	ground_speed = track_speed if track_speed >= 0.0 else speed_for_pace(pace)
	if track_speed >= 0.0:
		frequency = lerpf(frequency, species.race_top_hz, smoothstep(3.8, 23.0, ground_speed))
		# At race speed the ground covers several leg lengths per cycle.
		# Shorten the stance before the planted foot can run out of travel.
		stride.x = minf(stride.x, species.race_contact_span * frequency / maxf(ground_speed, 0.1))
	cadence = frequency
	contact_duty = stride.x
	phase = fposmod(phase + delta * frequency, 1.0)
	var contact_frame := Transform3D.IDENTITY
	advance_distance = delta * ground_speed
	var on_track := track_speed >= 0.0 and track_interval > 0.0
	if on_track:
		track_elapsed += delta
		var next := track_sample
		if track_elapsed + 0.000001 >= track_interval:
			next = track_target
		elif delta > 0.0:
			next = track_sample.interpolate_with(track_target, delta / (track_interval - track_elapsed + delta))
		contact_frame = next.affine_inverse() * track_sample
		advance_distance = -contact_frame.origin.z
		track_sample = next
	ground_distance += advance_distance
	var offsets: Vector4 = sample[2]
	for i in 4:
		var leg := legs[i]
		if on_track and leg.initialized and leg.contact:
			var planted := contact_frame * leg.pivot
			leg.anchor = ground_distance + planted.z
			leg.pivot.x = planted.x
		update_foot(leg, fposmod(phase - offsets[i], 1.0), stride, frequency, delta)
	update_secondary(delta, sample[1])

func update_foot(leg: Leg, cycle: float, stride: Vector4, frequency: float, delta: float) -> void:
	var duty := stride.x
	var span := ground_speed / maxf(frequency, 0.25)
	var reach_gain := smoothstep(1.25, 3.0, gait_mix) * motion_gain
	var bias := species.reach_bias[0 if leg.fore else 1] * reach_gain
	var lead := span * duty * lerpf(0.52, 0.64, gait_mix / 3.0) * motion_gain + bias
	var long_lead := 0.60 + span * duty * 0.05 if leg.fore else clampf(span * duty - 0.32, 0.04, 0.51)
	lead = lerpf(lead, long_lead, racing_pose)
	var soft_limit := lerpf(0.52, 0.82, racing_pose)
	var wants_support := cycle < duty
	var reached_limit := leg.initialized and leg.contact and (
		leg.anchor - ground_distance < leg.toe.z - leg.lengths.dot(Vector3.ONE) * soft_limit
		or absf(leg.pivot.x - leg.toe.x) > leg.lengths.length() * 0.4)
	if not wants_support or pace < 0.5:
		leg.early_swing = false
	elif reached_limit:
		leg.early_swing = true
	var is_down := (wants_support and not leg.early_swing) or pace < 0.5
	# Translate the saved contact in travelled-distance coordinates. Roll
	# happens about this toe, so the planted patch stays fixed during toe-off.
	if not leg.initialized:
		leg.anchor = leg.toe.z + ground_distance + lead - span * minf(cycle, duty)
		leg.release = leg.anchor - ground_distance
		leg.release_x = leg.toe.x
		leg.pivot.x = leg.toe.x
		leg.contact = is_down
		leg.swing_start = 0.0
		leg.end_progress = 0.0
		leg.initialized = true
	var pivot := leg.pivot
	if is_down:
		if not leg.contact:
			leg.anchor = pivot.z + ground_distance - advance_distance
		if pace < 0.5:
			leg.anchor = move_toward(leg.anchor, leg.toe.z + ground_distance, maxf(0.004, advance_distance * 1.2))
			pivot.x = move_toward(pivot.x, leg.toe.x, delta * 0.4)
		pivot.y = leg.toe.y + GROUND_CLEARANCE
		pivot.z = leg.anchor - ground_distance
		leg.end_progress = 0.0
	else:
		var t := cycle
		if leg.contact:
			leg.release = leg.anchor - ground_distance
			leg.release_x = pivot.x
			leg.swing_start = minf(t, duty) if leg.early_swing else maxf(t, duty)
			leg.end_progress = 0.0
		# Keep an in-flight foot moving forward if the gait offsets move.
		var progress := maxf(leg.end_progress, clampf((t - leg.swing_start) / maxf(0.05, 1.0 - leg.swing_start), 0.0, 1.0))
		leg.end_progress = progress
		pivot.x = lerpf(leg.release_x, leg.toe.x, smoothstep(0.04, 0.84, progress))
		var lift := smoothstep(0.0, 0.34, progress) * (1.0 - smoothstep(0.38, 0.99, progress))
		var swing_height := stride.z * motion_gain * lift
		pivot.y = leg.toe.y + GROUND_CLEARANCE + swing_height
		pivot.z = lerpf(leg.release, leg.toe.z + lead, smoothstep(0.02, 0.91, progress))
		pivot.z -= species.swing_gather[0 if leg.fore else 1] * reach_gain * lift
		# Travel through one low trailing pose before reaching for
		# touchdown. Hind feet reach under the belly earlier and skim
		# back to their landing point as the forelegs stay folded.
		var trailing_z := leg.toe.z - (0.30 if leg.fore else 0.62)
		var trailing_end := 0.25 if leg.fore else 0.19
		var racing_z := lerpf(leg.release, trailing_z, smoothstep(0.0, trailing_end, progress))
		var reach_z := leg.toe.z + (lead if leg.fore else maxf(0.40, lead))
		var reach_start := 0.37 if leg.fore else 0.20
		var reach_end := 0.89 if leg.fore else 0.77
		racing_z = lerpf(racing_z, reach_z, smoothstep(reach_start, reach_end, progress))
		racing_z = lerpf(racing_z, leg.toe.z + lead, smoothstep(0.80, 1.0, progress))
		var racing_lift := smoothstep(0.0, 0.22, progress) * (1.0 - smoothstep(0.53, 1.0, progress))
		var extension := 1.0 - smoothstep(0.0, 0.16, absf(phase - 0.37))
		racing_lift *= 1.0 - extension * 0.24
		racing_lift *= 1.0 - 0.15 * smoothstep(9.0, 25.0, ground_speed)
		pivot.z = lerpf(pivot.z, racing_z, racing_pose)
		pivot.y = lerpf(pivot.y, leg.toe.y + GROUND_CLEARANCE + stride.z * racing_lift, racing_pose)
	leg.contact = is_down
	leg.pivot = pivot
	var reach := pivot.z - leg.toe.z
	var toe_off := smoothstep(0.10, 0.44, -reach)
	var desired_roll := toe_off * 0.29 if is_down else 		0.51 * sin(PI * leg.end_progress) - 0.22 * sin(TAU * leg.end_progress)
	var desired_give := sin(PI * clampf((0.33 - reach) / 0.66, 0.0, 1.0))
	var blend := 1.0 - exp(-23.0 * delta)
	leg.roll = lerpf(leg.roll, desired_roll * motion_gain, blend)
	leg.give = lerpf(leg.give, -0.21 * desired_give * motion_gain if is_down else leg.roll * 0.84, blend)

func update_secondary(delta: float, motion: Vector4) -> void:
	var wave := phase * TAU
	var rock := sin(wave + lerpf(0.6, -0.94, smoothstep(1.6, 3.0, gait_mix)))
	var gait_nod := lerpf(sin(2.0 * wave + 0.8), -rock, smoothstep(1.0, 2.0, gait_mix))
	var neck_target := Vector2(gait_nod * motion.w * motion_gain + 0.034 * sin(clock * 1.67),
		0.045 * sin(clock * 0.81 + phase_offset * TAU) * (1.0 - motion_gain))
	neck_velocity += ((neck_target - neck) * 125.0 - neck_velocity * 17.0) * delta
	neck += neck_velocity * delta
	var swish := pow((sin(clock * 1.13 + phase_offset * TAU) + 1.0) * 0.5, 9.0)
	var tail_target := Vector2(species.tail_stream * motion_gain + 0.1 * rock * motion_gain,
		0.44 * swish * sin(clock * 9.0) + 0.10 * sin(wave) * motion_gain)
	var stiffness := species.tail_stiffness
	tail_velocity += ((tail_target - tail) * stiffness - tail_velocity * sqrt(stiffness) * 1.35) * delta
	tail += tail_velocity * delta
	impact_velocity += (-impact * 61.0 - impact_velocity * 15.0) * delta
	impact += impact_velocity * delta
	trip_velocity += (-trip * 47.0 - trip_velocity * 11.0) * delta
	trip += trip_velocity * delta
	rear_time += delta

func fk(index: int, rotation: Basis, shift := Vector3.ZERO) -> void:
	var parent := parents[index]
	var local_origin := heads[index] + shift
	if parent >= 0:
		local_origin -= heads[parent]
	var local := Transform3D(rotation, local_origin)
	pose[index] = pose[parent] * local if parent >= 0 else local

func apply_pose() -> void:
	var trip_pose := trip + incident_trip
	var head_motion := neck + incident_head
	var wave := phase * TAU
	var m: Vector4 = parameters(gait_mix)[1]
	var asymmetry := smoothstep(1.0, 2.0, gait_mix)
	var rock := sin(wave + lerpf(0.6, -0.94, smoothstep(1.6, 3.0, gait_mix)))
	var bounce := lerpf(-cos(2.0 * wave), sin(wave + lerpf(-0.48, 2.96, smoothstep(1.6, 3.0, gait_mix))), asymmetry)
	var raise := smoothstep(0.0, 0.40, rear_time) * (1.0 - smoothstep(0.51, 1.12, rear_time))
	var pitch := motion_gain * rock * m.y + trip_pose * 0.23 - raise * 0.53 - stop_blend * 0.17
	var breathing := 0.011 * sin(clock * 2.42)
	var bob := bounce * m.x * motion_gain * (1.0 - stop_blend) + breathing - trip_pose * 0.16 - stop_blend * 0.18
	var pelvis: int = names.pelvis
	fk(pelvis, Basis.from_euler(Vector3(pitch, impact.x * 0.12, impact.x * 0.20)),
		Vector3(0.017 * sin(clock * 1.5) + impact.x * 0.13,
			bob - 0.039 * motion_gain - raise * 0.084, -raise * 0.13 + impact.z * 0.12))
	var extension := cos(wave - TAU * 0.37) * racing_pose
	var flex := lerpf(sin(wave - 0.45), -cos(wave - TAU * 0.37), racing_pose) * m.z * motion_gain
	var stretch := Vector3(0, 0, extension * 0.027)
	fk(names.spine_a, Basis(Vector3.RIGHT, flex * 0.62), stretch)
	fk(names.spine_b, Basis(Vector3.RIGHT, flex * 0.63), stretch)
	fk(names.chest, Basis(Vector3.RIGHT, -flex * 0.35), stretch)
	var carriage := species.neck_carriage + head_motion.x + trip_pose * 0.45 - raise * 0.17 + species.fast_neck * smoothstep(1.25, 3.0, gait_mix)
	# Lift the head with the chest during a rear. Holding the racing
	# silhouette here would counter-rotate the base of the neck.
	var racing_neck := racing_pose * (1.0 - raise)
	var neck_pitch := pose[names.chest].basis.get_euler().x
	var racing_carriage := 0.81 + head_motion.x * 0.36 + trip_pose * 0.35 - raise * 0.16 - neck_pitch
	carriage = lerpf(carriage, racing_carriage, racing_neck)
	carriage -= stop_blend * 0.36
	fk(names.neck_a, Basis.from_euler(Vector3(carriage * lerpf(0.43, 0.56, racing_neck), head_motion.y * 0.40, 0)))
	fk(names.neck_b, Basis.from_euler(Vector3(carriage * lerpf(0.34, 0.28, racing_neck), head_motion.y * 0.38, 0)))
	var neck_tip := lerpf(carriage * 0.23, 0.40 - pose[names.neck_b].basis.get_euler().x, racing_neck)
	fk(names.neck_c, Basis.from_euler(Vector3(neck_tip, head_motion.y * 0.24, 0)))
	var head_pitch := head_motion.x * 0.35 - pitch * 0.47 + impact.z * 0.31
	var racing_head := -0.36 + head_motion.x * 0.5 + trip_pose * 0.22 + impact.z * 0.31 - pose[names.neck_c].basis.get_euler().x
	fk(names.head, Basis.from_euler(Vector3(lerpf(head_pitch, racing_head, racing_neck) - stop_blend * 0.12,
		head_motion.y * 0.42 + impact.x * 0.28, 0)))
	fk(names.mane, Basis.from_euler(Vector3(-neck_velocity.x * 0.055, 0, -tail_velocity.y * 0.11)))
	fk(names.tail_a, Basis.from_euler(Vector3(tail.x, tail.y * 0.65, 0)))
	fk(names.tail_b, Basis.from_euler(Vector3(tail.x * 0.53 + tail_velocity.x * 0.065, tail.y * 0.48, 0)))
	fk(names.tail_c, Basis.from_euler(Vector3(tail.x * 0.32, tail.y * 0.36 - tail_velocity.y * 0.14, 0)))
	var reach_drop := 0.0
	for i in 4:
		reach_drop = maxf(reach_drop, stance_drop(legs[i], i, raise))
	for i in range(int(names.mane) + 1):
		pose[i].origin.y -= reach_drop
	for ear in ear_bones:
		fk(ear, Basis(Vector3.RIGHT, -ears_back))
	for i in 4:
		pose_leg(legs[i], i, raise)
	if edits_enabled:
		Edits.apply_keys(self)
	write_pose()

func write_pose() -> void:
	for i in pose.size():
		var parent := parents[i]
		var local := pose[parents[i]].inverse() * pose[i] if parent >= 0 else pose[i]
		skeleton.set_bone_pose_position(i, local.origin)
		skeleton.set_bone_pose_rotation(i, local.basis.get_rotation_quaternion())

func leg_frame(leg: Leg, index: int, raise: float) -> Array:
	var ids := leg.bones
	var root := 1 if leg.fore else 0
	var joint := ids[root]
	var foot := ids[-1]
	var pastern := ids[-2]
	var pivot := leg.pivot
	var brace_z := leg.toe.z + (0.34 if leg.fore else 0.19)
	pivot = pivot.lerp(Vector3(leg.toe.x, leg.toe.y + GROUND_CLEARANCE, brace_z), stop_blend)
	var idle_rest := smoothstep(0.84, 0.99, sin(clock * 0.65 + phase_offset * TAU))
	if index == 2:
		pivot += Vector3(0, 0.08, -0.11) * idle_rest * (1.0 - motion_gain)
	if leg.fore:
		pivot += Vector3(0, 0.40, -0.20) * raise
	var fore_reach := pivot.z - leg.toe.z
	var foot_basis := Basis(Vector3.RIGHT, leg.roll * (1.0 - stop_blend))
	var foot_head := pivot + foot_basis * (heads[foot] - leg.toe)
	var pastern_basis := Basis(Vector3.RIGHT, leg.give * (1.0 - stop_blend))
	var ankle := foot_head + pastern_basis * (heads[pastern] - heads[foot])
	if leg.fore:
		var blade := ids[0]
		fk(blade, Basis(Vector3.RIGHT, -0.34 * fore_reach),
			Vector3(0, 0.09 * fore_reach - 0.028 * absf(fore_reach), lerpf(0.14, 0.26, racing_pose) * fore_reach))
	var attachment := pose[parents[joint]] * (heads[joint] - heads[parents[joint]])
	return [pivot, foot_head, foot_basis, pastern_basis, ankle, attachment]

func stance_drop(leg: Leg, index: int, raise: float) -> float:
	var frame := leg_frame(leg, index, raise)
	var delta: Vector3 = frame[5] - frame[4]
	var length := leg.lengths.dot(Vector3.ONE) * 0.993
	var vertical := sqrt(maxf(0.01, length * length - delta.x * delta.x - delta.z * delta.z))
	# Apply the adjustment to low swing feet as well so changing contact
	# state cannot snap the body on the frame of a footfall.
	var clearance: float = frame[0].y - leg.toe.y
	var swing_fade := lerpf(0.28, 0.35, racing_pose)
	return clampf(delta.y - vertical, 0.0, lerpf(0.19, 0.32, racing_pose)) * (1.0 - smoothstep(0.10, swing_fade, clearance))

func pose_leg(leg: Leg, index: int, raise: float) -> void:
	var ids := leg.bones
	var root := 1 if leg.fore else 0
	var joint := ids[root]
	var foot := ids[-1]
	var pastern := ids[-2]
	var frame := leg_frame(leg, index, raise)
	var pivot: Vector3 = frame[0]
	var foot_head: Vector3 = frame[1]
	var foot_basis: Basis = frame[2]
	var pastern_basis: Basis = frame[3]
	var ankle: Vector3 = frame[4]
	var attachment: Vector3 = frame[5]
	var delta := ankle - attachment
	var aim := delta.normalized()
	var sagittal := (Vector3.BACK - aim * aim.z).normalized()
	if sagittal.length_squared() < 0.1:
		sagittal = (Vector3.UP - aim * aim.y).normalized()
	var lengths := leg.lengths
	var low := 0.0
	var high := 1.83
	var extension := minf(delta.length(), (lengths.x + lengths.y + lengths.z) * 0.9996)
	# The two signed hinge rotations share one compression parameter.
	# Solve reach first, then align the resulting chain to the hoof target.
	for pass_index in 13:
		var mid := (low + high) * 0.5
		var curve := limb_curve(lengths, mid, leg.fore)
		if curve.length() > extension:
			low = mid
		else:
			high = mid
	var bend := (low + high) * 0.5
	var angles := hinge(bend, leg.fore)
	var curve := limb_curve(lengths, bend, leg.fore)
	var correction := -curve.angle()
	var a := direction(aim, sagittal, correction)
	var b := direction(aim, sagittal, correction + angles.x)
	var c := direction(aim, sagittal, correction + angles.x + angles.y)
	var mid_joint := attachment + a * lengths.x
	var lower_joint := mid_joint + b * lengths.y
	var solved_ankle := lower_joint + c * lengths.z
	var error := solved_ankle - ankle
	align(joint, attachment, a)
	align(ids[root+1], mid_joint, b)
	align(ids[root+2], lower_joint, c)
	pose[pastern] = Transform3D(pastern_basis, solved_ankle)
	pose[foot] = Transform3D(foot_basis, foot_head + error)
	leg.actual_toe = pivot + error
	leg.supporting = leg.contact and leg.actual_toe.y - leg.toe.y < 0.030
	leg.sole_probe = pose[foot] * Vector3(0, -heads[foot].y, 0)

func hinge(bend: float, fore: bool) -> Vector2:
	# In the down/forward plane, the elbow enters behind the shoulder and
	# the carpus folds the distal leg back. Hind joints use the opposite signs.
	if fore:
		var elbow := lerpf(0.87, 0.52, racing_pose)
		return Vector2(elbow * bend, -bend * (0.37 + lerpf(0.63, 0.86, racing_pose) * bend))
	return Vector2(-1.31 * bend, 1.20 * bend)

func limb_curve(lengths: Vector3, bend: float, fore: bool) -> Vector2:
	var angles := hinge(bend, fore)
	return Vector2(lengths.x, 0) + Vector2.from_angle(angles.x) * lengths.y \
		+ Vector2.from_angle(angles.x + angles.y) * lengths.z

func direction(aim: Vector3, sagittal: Vector3, angle: float) -> Vector3:
	return aim * cos(angle) + sagittal * sin(angle)

func align(index: int, at: Vector3, axis: Vector3) -> void:
	pose[index] = Transform3D(Basis(Quaternion(rest_segments[index], axis)), at)

