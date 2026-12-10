extends Node3D

const SOURCE := "res://assets/generated-horse.glb"
const COAT_COLORS := ["#794827", "#aa623a", "#757778", "#454244"]
const COAT_SHADER := preload("res://horse_coat.gdshader")
const TOP_PLAYBACK := 1.18
const WALK_TOP_PLAYBACK := 1.52
const TROT_TOP_PLAYBACK := 1.26
const GAITS := ["Idle", "Walk", "Trot", "Canter", "Gallop"]
# Touchdown phases and stance fractions ordered Fore.L, Fore.R, Hind.L, Hind.R.
const STRIDES := {
	"Walk": {"seconds": 1.22, "touch": [.25, .75, .0, .5], "stance": [.64, .64, .64, .64],
		"travel": .58, "lift": Vector2(.115, .092)},
	"Trot": {"seconds": .79, "touch": [.0, .5, .5, .0], "stance": [.41, .41, .41, .41],
		"travel": 1.22, "lift": Vector2(.20, .155)},
	"Canter": {"seconds": .68, "touch": [.37, .19, .19, .0], "stance": [.36, .37, .38, .40],
		"travel": 1.71, "lift": Vector2(.26, .24)},
	"Gallop": {"seconds": .56, "touch": [.47, .30, .125, .0], "stance": [.215, .220, .240, .250],
		"travel": 3.16, "lift": Vector2(.30, .29)},
}


# Fraction of stride, then body height, body pitch, neck pitch and poll pitch.
# Left lead: hind loading, drive, fore loading, then gathered suspension.
const GALLOP_BODY := [
	[0.00, Vector4(-.072, -.032, .185, -.11)],
	[0.13, Vector4(-.126, -.056, .185, -.10)],
	[0.26, Vector4(-.101, -.061, .290, -.13)],
	[0.39, Vector4(-.102, -.015, .350, -.15)],
	[0.53, Vector4(-.148, .054, .278, -.15)],
	[0.65, Vector4(-.079, .070, .201, -.13)],
	[0.77, Vector4(.005, .026, .157, -.09)],
	[0.85, Vector4(.024, -.025, .140, -.08)],
	[0.94, Vector4(-.015, -.042, .177, -.10)],
]

# Hoof swing samples retargeted from "The Horse" by aaadragon (CC BY 4.0).
# Mirrored to the left lead. Each pair is forward progress and normalized lift.
const RETARGETED_SWINGS := [
	[[0,0],[-.433,.689],[-.002,.919],[.632,.838],[1.271,.947],[1.694,.974],[1.904,.761],[1.707,.462],[1,0]],
	[[0,0],[-1.11,.303],[-.685,.679],[.536,.772],[1.994,.838],[3.201,1],[3.591,.91],[2.899,.465],[1,0]],
	[[0,0],[-.839,.161],[-1.185,.636],[-1.021,.998],[-.489,.932],[.055,.794],[.796,.656],[1.337,.365],[1,0]],
	[[0,0],[-2.07,.385],[-2.371,.902],[-1.747,1],[-.96,.973],[-.184,.846],[.746,.848],[1.823,.628],[1,0]],
]

static var shared_mesh: ArrayMesh
static var shared_repaint: StandardMaterial3D
static var shared_animations: AnimationLibrary

var skeleton := Skeleton3D.new()
var player := AnimationPlayer.new()
var bones: Dictionary = {}
var landmarks: Dictionary = {}
var legs: Array[Dictionary] = []
var horse_skin: MeshInstance3D
var coat_material: ShaderMaterial


func _ready() -> void:
	skeleton.name = "Skeleton3D"
	add_child(skeleton)
	joint("Body", "", Vector3(0, 1.02, -0.19))
	joint("Neck", "Body", Vector3(0, 1.14, 0.34))
	joint("Poll", "Neck", Vector3(0, 1.65, 0.57))
	joint("Tail", "Body", Vector3(0, 1.17, -0.64))
	joint("TailTip", "Tail", Vector3(0, 1.05, -0.85))
	for front: bool in [true, false]:
		for side: float in [-1.0, 1.0]:
			var label := ("Fore" if front else "Hind") + (".L" if side < 0 else ".R")
			var upper := Vector3(side * 0.133, 1.01 if front else 0.98, 0.284 if front else -0.565)
			var knee := Vector3(side * 0.122, 0.52 if front else 0.51, 0.267 if front else -0.719)
			var foot := Vector3(side * 0.124, 0.122, 0.287 if front else -0.698)
			joint(label, "Body", upper)
			joint(label + "Lower", label, knee)
			joint(label + "Hoof", label + "Lower", foot)
			legs.append({"name": label, "front": front, "side": side, "upper": upper, "knee": knee, "foot": foot})
	skeleton.reset_bone_poses()
	if not bind_mesh():
		push_error("Could not bind the generated horse GLB.")
		get_tree().quit(1)
		return
	add_child(player)
	if shared_animations == null:
		shared_animations = build_animations()
	player.add_animation_library("", shared_animations)
	player.play("Idle")


func joint(label: String, parent: String, origin: Vector3) -> void:
	var id := skeleton.add_bone(label)
	if parent != "":
		skeleton.set_bone_parent(id, bones[parent])
	skeleton.set_bone_rest(id, Transform3D(Basis.IDENTITY, origin - landmarks.get(parent, Vector3.ZERO)))
	bones[label] = id
	landmarks[label] = origin


func bind_mesh() -> bool:
	if shared_mesh == null:
		shared_mesh = build_mesh()
		if shared_mesh == null:
			return false
	if shared_repaint == null:
		var atlas := load("res://assets/generated-horse-repaint.png") as Texture2D
		if atlas == null:
			return false
		shared_repaint = shared_mesh.surface_get_material(0).duplicate() as StandardMaterial3D
		shared_repaint.albedo_texture = atlas
	horse_skin = MeshInstance3D.new()
	horse_skin.name = "HorseSkin"
	horse_skin.mesh = shared_mesh
	horse_skin.skin = skeleton.create_skin_from_rest_transforms()
	horse_skin.skeleton = NodePath("..")
	skeleton.add_child(horse_skin)
	set_repaint(true)
	return true


func build_mesh() -> ArrayMesh:
	var document := GLTFDocument.new()
	var state := GLTFState.new()
	if document.append_from_file(SOURCE, state) != OK:
		return null
	var root := document.generate_scene(state)
	if root == null:
		return null
	var nodes := root.find_children("*", "MeshInstance3D", true, false)
	if nodes.is_empty():
		root.free()
		return null
	var source := nodes.front() as MeshInstance3D
	var bounds := source.mesh.get_aabb()
	var origin := Vector3(bounds.get_center().x, bounds.position.y, 0)
	var mesh := ArrayMesh.new()
	for surface in source.mesh.get_surface_count():
		var arrays := source.mesh.surface_get_arrays(surface)
		var points: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var indices := PackedInt32Array()
		var weights := PackedFloat32Array()
		indices.resize(points.size() * 4)
		weights.resize(indices.size())
		for i in points.size():
			points[i] -= origin
			var influences := skin_weights(points[i])
			for slot in influences.size():
				indices[i * 4 + slot] = int(influences[slot].x)
				weights[i * 4 + slot] = influences[slot].y
		arrays[Mesh.ARRAY_VERTEX] = points
		arrays[Mesh.ARRAY_BONES] = indices
		arrays[Mesh.ARRAY_WEIGHTS] = weights
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		var material := source.mesh.surface_get_material(surface).duplicate() as StandardMaterial3D
		material.metallic = 0.0
		material.roughness = 1.0
		material.metallic_specular = 0.0
		mesh.surface_set_material(surface, material)
	root.free()
	return mesh


func set_repaint(enabled: bool) -> void:
	horse_skin.material_override = shared_repaint if enabled else null


func set_coat_color(color: Color) -> void:
	if coat_material == null:
		coat_material = ShaderMaterial.new()
		coat_material.shader = COAT_SHADER
		coat_material.set_shader_parameter("coat_atlas", shared_repaint.albedo_texture)
	coat_material.set_shader_parameter("coat_color", color)
	horse_skin.material_override = coat_material


func follow_pace(pace: float) -> void:
	var gait := gait_for_pace(roundi(pace))
	player.speed_scale = playback_for_pace(pace, gait)
	if player.assigned_animation != gait:
		var blend := .065 if gait in ["Idle", "Walk", "Trot", "Canter"] and player.assigned_animation != "Gallop" else .13
		player.play(gait, blend)


static func gait_for_pace(pace: int) -> String:
	var percent := clampi(pace, 0, 100)
	return GAITS[ceili(percent / 25.0)]


static func playback_for_pace(pace: float, gait: String) -> float:
	# Align stride frequency at each moving gait boundary. A front-loaded
	# ramp gets the horses moving promptly without stepping the playback rate.
	var walk_seconds := float(STRIDES.Walk.seconds)
	var trot_seconds := float(STRIDES.Trot.seconds)
	var canter_seconds := float(STRIDES.Canter.seconds)
	match gait:
		"Walk":
			return lerpf(1.10, WALK_TOP_PLAYBACK, early_ramp(pace, .5, 25.5))
		"Trot":
			var start := WALK_TOP_PLAYBACK * trot_seconds / walk_seconds
			return lerpf(start, TROT_TOP_PLAYBACK, early_ramp(pace, 25.5, 50.5))
		"Canter":
			var start := TROT_TOP_PLAYBACK * canter_seconds / trot_seconds
			return lerpf(start, TOP_PLAYBACK, early_ramp(pace, 50.5, 75.5))
		"Gallop":
			var start := TOP_PLAYBACK * float(STRIDES.Gallop.seconds) / canter_seconds
			return lerpf(start, TOP_PLAYBACK, clampf(inverse_lerp(75.5, 100.0, pace), 0.0, 1.0))
	return 1.0


static func early_ramp(pace: float, start: float, end: float) -> float:
	var t := clampf(inverse_lerp(start, end, pace), 0.0, 1.0)
	return 1.0 - (1.0 - t) * (1.0 - t)


func bit_position(side: float) -> Vector3:
	var rest_point := Vector3(side * .113, 1.415, .806)
	var offset: Vector3 = rest_point - landmarks.Poll
	return skeleton.to_global(skeleton.get_bone_global_pose(bones.Poll) * offset)


func skin_weights(p: Vector3) -> Array[Vector2]:
	var upper_blend := smoothstep(0.60, 0.88, p.y)
	var leg_center := smoothstep(0.013, lerpf(0.036, 0.080, upper_blend), absf(p.x))
	var leg_weight := (1.0 - smoothstep(0.71, 1.02, p.y)) * leg_center
	var fore := p.z > 0.05
	if not fore:
		leg_weight *= 1.0 - smoothstep(-0.49, -0.27, p.z)
	else:
		leg_weight *= smoothstep(0.085, lerpf(0.168, 0.21, upper_blend), p.z)
	if leg_weight > 0.0:
		var label := ("Fore" if fore else "Hind") + (".L" if p.x < 0.0 else ".R")
		var hoof := 1.0 - smoothstep(0.085, 0.175, p.y)
		var lower := 1.0 - smoothstep(0.43, 0.62, p.y)
		return [Vector2(bones.Body, 1.0 - leg_weight),
			Vector2(bones[label], leg_weight * (1.0 - lower)),
			Vector2(bones[label + "Lower"], leg_weight * lower * (1.0 - hoof)),
			Vector2(bones[label + "Hoof"], leg_weight * lower * hoof)]
	var tail_start := lerpf(-0.70, -0.80, smoothstep(1.10, 1.30, p.y))
	var tail := (1.0 - smoothstep(tail_start - 0.09, tail_start, p.z))
	tail *= 1.0 - smoothstep(0.11, 0.22, absf(p.x))
	if tail > 0.0:
		var tip := 1.0 - smoothstep(-0.94, -0.82, p.z)
		return [Vector2(bones.Body, 1.0 - tail), Vector2(bones.Tail, tail * (1.0 - tip)),
			Vector2(bones.TailTip, tail * tip)]
	# Keep the topline on the torso. Height alone also selects the tall croup.
	var neck := smoothstep(1.20, 1.51, p.y + maxf(0.0, p.z - 0.24) * 0.43)
	neck *= smoothstep(-0.10, 0.25, p.z)
	var head := smoothstep(1.56, 1.73, p.y + maxf(0.0, p.z - 0.48) * 0.64)
	return [Vector2(bones.Body, (1.0 - neck) * (1.0 - head)),
		Vector2(bones.Neck, neck * (1.0 - head)), Vector2(bones.Poll, head)]


func build_animations() -> AnimationLibrary:
	var library := AnimationLibrary.new()
	for gait: String in GAITS + ["Stand"]:
		var clip := Animation.new()
		clip.length = float(STRIDES[gait].seconds) if STRIDES.has(gait) else (5.6 if gait == "Idle" else 1.0)
		clip.loop_mode = Animation.LOOP_LINEAR
		var rotation_tracks := {}
		for label: String in bones:
			var track := clip.add_track(Animation.TYPE_ROTATION_3D)
			clip.track_set_path(track, NodePath("Skeleton3D:" + label))
			rotation_tracks[label] = track
		var body_track := clip.add_track(Animation.TYPE_POSITION_3D)
		clip.track_set_path(body_track, NodePath("Skeleton3D:Body"))
		for frame in range(101):
			var phase := float(frame) / 100.0
			var pose := make_pose(gait, phase)
			var time := phase * clip.length
			var body_origin: Vector3 = landmarks.Body
			clip.position_track_insert_key(body_track, time, body_origin + Vector3(pose.get("sway", 0.0), pose.bob, 0))
			for label: String in bones:
				var angles: Vector3 = pose.get(label, Vector3.ZERO)
				clip.rotation_track_insert_key(rotation_tracks[label], time, Quaternion.from_euler(angles))
		library.add_animation(gait, clip)
	return library


func foot_is_down(gait: String, phase: float, index: int) -> bool:
	if not STRIDES.has(gait):
		return true
	var timing: Dictionary = STRIDES[gait]
	return fposmod(phase - float(timing.touch[index]), 1.0) < float(timing.stance[index])


func make_pose(gait: String, phase: float) -> Dictionary:
	var t := phase * TAU
	var pose := {"bob": 0.0}
	if gait == "Stand":
		return pose
	if gait == "Idle":
		var shift := sin(t)
		pose.sway = 0.013 * shift
		pose["Body"] = Vector3(0, 0, 0.026 * shift)
		pose["Hind.R"] = Vector3(.032 * (0.5 - 0.5 * cos(t)), 0, -0.026 * shift)
		pose["Hind.L"] = Vector3(.032 * (0.5 + 0.5 * cos(t)), 0, -0.026 * shift)
		pose["Fore.R"] = Vector3(0, 0, -0.026 * shift)
		pose["Fore.L"] = Vector3(0, 0, -0.026 * shift)
		pose["Neck"] = Vector3(.025 * sin(2.0 * t), .075 * sin(t - .50), 0)
		pose["Poll"] = Vector3(-.015 * sin(2.0 * t - .4), -.035 * sin(t - .9), 0)
		var flick := pow(maxf(sin(t - .65), 0.0), 6.0)
		pose["Tail"] = Vector3(-.07 * flick, .34 * flick, 0)
		pose["TailTip"] = Vector3(0, .24 * pow(maxf(sin(t - .88), 0.0), 6.0), 0)
		return pose

	var bob := 0.0
	var pitch := 0.0
	var neck := 0.0
	var poll := 0.0
	var tail_pitch := 0.0
	match gait:
		"Walk":
			bob = -.044 - .011 * cos(2.0 * t)
			pitch = .027 * sin(2.0 * t + .35)
			neck = .10 * sin(2.0 * t - .52)
			poll = -.058 * sin(2.0 * t - .8)
		"Trot":
			bob = -.077 + .047 * cos(2.0 * t + .52)
			pitch = .020 * sin(2.0 * t + .42)
			neck = .034 * sin(2.0 * t - .85)
			poll = -.023 * sin(2.0 * t - 1.0)
		"Canter":
			bob = -.098 + .066 * cos(t + 1.05)
			pitch = .095 * sin(t - .33)
			neck = .076 * sin(t - .96)
			poll = -.080 * sin(t - 1.17)
			tail_pitch = -.10 * sin(t - .62)
		"Gallop":
			var motion := gallop_body(phase)
			bob = motion.x
			pitch = motion.y
			neck = motion.z
			poll = motion.w
			tail_pitch = .245 + .065 * sin(t - .80)

	pose.bob = bob
	pose["Body"] = Vector3(pitch, 0, 0)
	pose["Neck"] = Vector3(neck - pitch * .27, 0, 0)
	pose["Poll"] = Vector3(poll, 0, 0)
	var tail_sway := .055 if gait == "Gallop" else .11
	pose["Tail"] = Vector3(tail_pitch, tail_sway * sin(t - 1.15), 0)
	pose["TailTip"] = Vector3(tail_pitch * .48, tail_sway * 1.36 * sin(t - 1.52), 0)
	var timing: Dictionary = STRIDES[gait]
	var body_origin: Vector3 = landmarks.Body
	for index in legs.size():
		var leg := legs[index]
		var stance := float(timing.stance[index])
		var step := fposmod(phase - float(timing.touch[index]), 1.0)
		var stride := float(timing.travel) * stance
		var lead := index == 0 and gait in ["Canter", "Gallop"]
		var bias := .055 if lead else 0.0
		if gait == "Gallop":
			bias = [.094, .018, .059, .025][index]
		var swing := clampf((step - stance) / (1.0 - stance), 0, 1)
		# During stance the hoof travels backward at a constant rate relative to the horse.
		# During swing the hoof folds, comes forward, and extends before contact.
		var swing_reach := smoothstep(.06 if leg.front else .0, .92 if leg.front else .85, swing)
		var reach := bias + stride * (.5 - step / stance) if step < stance else bias + stride * (swing_reach - .5)
		var lift: Vector2 = timing.lift
		var rise := pow(maxf(sin(PI * swing), 0.0), 1.35) * (lift.x if leg.front else lift.y)
		var tuck := sin(TAU * swing) * sin(PI * swing) * (.43 if leg.front else .22)
		if gait == "Gallop" and swing > 0.0:
			var swing_pose := gallop_swing(swing, index, bool(leg.front))
			reach = bias + stride * (swing_pose.x - .5)
			rise = swing_pose.y * (lift.x if leg.front else lift.y)
			tuck = swing_pose.z
			if leg.front:
				var extension := smoothstep(.46, .77, swing) * (1.0 - smoothstep(.85, 1.0, swing))
				reach += extension * (.24 if lead else .15)
				rise *= 1.0 - extension * .23
				tuck *= 1.0 - extension * .65
		var hoof: Vector3 = leg.foot
		var target_world := hoof + Vector3(0, rise, reach)
		var target_local := body_origin + (target_world - body_origin - Vector3.UP * bob).rotated(Vector3.RIGHT, -pitch)
		var angles := solve_leg(leg, target_local.z - hoof.z, target_local.y - hoof.y)
		var label: String = leg.name
		pose[label] = Vector3(angles.x, 0, 0)
		pose[label + "Lower"] = Vector3(angles.y, 0, 0)
		pose[label + "Hoof"] = Vector3(-angles.x - angles.y - pitch + tuck, 0, 0)
	return pose


func gallop_body(phase: float) -> Vector4:
	var t := fposmod(phase, 1.0)
	for index in GALLOP_BODY.size():
		var first: Array = GALLOP_BODY[index]
		var last: Array = GALLOP_BODY[(index + 1) % GALLOP_BODY.size()]
		var end := float(last[0]) if index + 1 < GALLOP_BODY.size() else 1.0
		if t >= end:
			continue
		var prior: Array = GALLOP_BODY[posmod(index - 1, GALLOP_BODY.size())]
		var after: Array = GALLOP_BODY[(index + 2) % GALLOP_BODY.size()]
		var before := float(prior[0]) if index > 0 else float(prior[0]) - 1.0
		var following := float(after[0]) if index + 2 < GALLOP_BODY.size() else float(after[0]) + 1.0
		var a: Vector4 = first[1]
		var b: Vector4 = last[1]
		var span := end - float(first[0])
		var m0: Vector4 = (b - prior[1]) * span / (end - before)
		var m1: Vector4 = (after[1] - a) * span / (following - float(first[0]))
		var u := (t - float(first[0])) / span
		var u2 := u * u
		var u3 := u2 * u
		return a * (2 * u3 - 3 * u2 + 1) + b * (3 * u2 - 2 * u3) + m0 * (u3 - 2 * u2 + u) + m1 * (u3 - u2)
	return Vector4.ZERO


func gallop_swing(phase: float, leg_index: int, fore: bool) -> Vector3:
	# Hind hooves sweep forward under the belly earlier. Fore hooves fold
	# after toe-off, then extend late to reach for the next landing.
	var protraction := smoothstep(.19, .98, phase) if fore else smoothstep(.035, .76, phase)
	var elevation := smoothstep(0, .32 if fore else .40, phase) * (1.0 - smoothstep(.52 if fore else .68, 1.0, phase))
	var flexion := smoothstep(0, .24, phase) * (1.0 - smoothstep(.35, .90, phase))
	var hoof_pitch := (.63 if fore else .44) * flexion
	var samples: Array = RETARGETED_SWINGS[leg_index]
	var cursor := phase * (samples.size() - 1)
	var frame := mini(floori(cursor), samples.size() - 2)
	var factor := cursor - frame
	var donor_reach := lerpf(samples[frame][0], samples[frame + 1][0], factor)
	var donor_lift := lerpf(samples[frame][1], samples[frame + 1][1], factor)
	# Preserve the donor's rhythmic accents while limiting its exaggerated
	# fore-aft travel to the range available on our shorter leg chains.
	var reach := protraction + clampf((donor_reach - phase) * .18, -.22, .25)
	return Vector3(reach, lerpf(elevation, donor_lift, .76), hoof_pitch)


func solve_leg(leg: Dictionary, reach: float, rise: float) -> Vector2:
	var upper := Vector2(leg.upper.z, leg.upper.y)
	var knee := Vector2(leg.knee.z, leg.knee.y)
	var foot := Vector2(leg.foot.z, leg.foot.y)
	var first := upper.distance_to(knee)
	var second := knee.distance_to(foot)
	var delta := foot + Vector2(reach, rise) - upper
	var direction := delta.normalized()
	var length := clampf(delta.length(), absf(first - second) + 0.001, first + second - 0.001)
	var along := (first * first - second * second + length * length) / (2.0 * length)
	var lateral := sqrt(maxf(first * first - along * along, 0.0))
	# In the (forward Z, up Y) plane, a downward leg needs a forward carpus
	# so the cannon folds back toward the body. The hind hock points back.
	var forward_pole := Vector2(-direction.y, direction.x)
	var bend := forward_pole if leg.front else -forward_pole
	var solved_knee := upper + direction * along + bend * lateral
	var solved_foot := upper + direction * length
	var upper_delta := pitch_of(solved_knee - upper) - pitch_of(knee - upper)
	var lower_delta := pitch_of(solved_foot - solved_knee) - pitch_of(foot - knee)
	return Vector2(upper_delta, lower_delta - upper_delta)


func pitch_of(segment: Vector2) -> float:
	return atan2(-segment.x, -segment.y)

