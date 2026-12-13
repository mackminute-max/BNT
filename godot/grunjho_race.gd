extends Node3D

const MODEL := "res://assets/grunjho/grunjho-race.glb"
const BODY_LENGTH := 3.65
# Clip phases measured from the donor’s forward hoof sweeps in profile.
const HOOF_BONES := ["Bone.013.l_09", "Bone.013.r_017", "Bone.016.l.001_013", "Bone.016.r.001_021"]
const SOLES := [Vector3(.51, -.108, .91), Vector3(-.51, -.108, .91),
	Vector3(.49, -.085, -2.83), Vector3(-.49, -.085, -2.83)]
const SWINGS := [Vector2(.49, .50), Vector2(.165, .335), Vector2(.0, .43), Vector2(.46, .47)]
const SOLE_CLEARANCE := .012

class Hoof:
	var bone: int
	var parent: int
	var bind: Transform3D
	var planted := false
	var anchor := Vector3.ZERO
static var packed_model: PackedScene

var phase := 0.0
var track: TrackData
var _hooves: Array[Hoof] = []
var _shoulder_bones: Array[int] = []
var _shoulder_binds: Array[Transform3D] = []
var _animation: AnimationPlayer
var _skeleton: Skeleton3D
var _head := -1
var _clip := ""
var _duration := 0.0
var _head_bind := Transform3D.IDENTITY
var _mesh: MeshInstance3D

func assemble() -> bool:
	if packed_model == null:
		packed_model = load(MODEL) as PackedScene
	if packed_model == null:
		return false
	var visual := packed_model.instantiate() as Node3D
	add_child(visual)
	var meshes := visual.find_children("*", "MeshInstance3D", true, false)
	var skeletons := visual.find_children("*", "Skeleton3D", true, false)
	var players := visual.find_children("*", "AnimationPlayer", true, false)
	if meshes.is_empty() or skeletons.is_empty() or players.is_empty():
		visual.free()
		return false
	var mesh := meshes[0] as MeshInstance3D
	_skeleton = skeletons[0] as Skeleton3D
	_animation = players[0] as AnimationPlayer
	_head = _skeleton.find_bone("Bone.005_05")
	var clips := _animation.get_animation_list()
	if _head < 0 or clips.is_empty():
		visual.free()
		return false
	_mesh = mesh
	var body := _skeleton.find_bone("Bone_00")
	var body_bind := _bind_pose(mesh.skin, body)
	_head_bind = _bind_pose(mesh.skin, _head)
	# The weighted donor bones rotate the authored mesh into a different
	# space. Fit the turnout to the skinned bind axes used by the renderer.
	var mesh_from_skin := _skeleton.get_bone_global_rest(body) * body_bind
	var mesh_to_turnout := global_transform.affine_inverse() * mesh.global_transform
	var skin_basis := (mesh_to_turnout.basis * mesh_from_skin.basis).orthonormalized()
	visual.basis = skin_basis.inverse() * visual.basis
	var bounds := (global_transform.affine_inverse() * mesh.global_transform) * mesh_from_skin * mesh.get_aabb()
	var fit := BODY_LENGTH / bounds.size.z
	visual.scale *= fit
	visual.position -= Vector3(bounds.get_center().x, bounds.position.y, bounds.get_center().z) * fit
	mesh.custom_aabb = (mesh_from_skin * mesh.get_aabb()).grow(1.0)
	_clip = clips[0]
	_duration = _animation.get_animation(_clip).length
	_animation.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	_animation.play(_clip)
	for bone_name in HOOF_BONES:
		var hoof := Hoof.new()
		hoof.bone = _skeleton.find_bone(bone_name)
		hoof.parent = _skeleton.get_bone_parent(hoof.bone)
		hoof.bind = _bind_pose(mesh.skin, hoof.bone)
		_hooves.append(hoof)
	for bone_name in ["Bone.010.r_014", "Bone.010.l_06"]:
		var shoulder := _skeleton.find_bone(bone_name)
		_shoulder_bones.append(shoulder)
		_shoulder_binds.append(_bind_pose(mesh.skin, shoulder))
	step(0.0, 0.0)
	return true

func step(delta: float, speed: float) -> void:
	var moving := speed > .15
	if moving:
		var cycles_per_second := 1.22 * smoothstep(.0, 17.5, speed)
		cycles_per_second = maxf(cycles_per_second, minf(.22, speed * .18))
		phase = fposmod(phase + delta * cycles_per_second, 1.0)
	# Clear the preceding procedural correction before sampling every donor pose.
	_skeleton.reset_bone_poses()
	_animation.seek(phase * _duration, true)
	_skeleton.force_update_all_bone_transforms()
	for i in _hooves.size():
		_plant_hoof(i, moving, delta > 0.0)


func shoulder(side: float) -> Vector3:
	var index := 0 if side < 0.0 else 1
	var point := Vector3(side * .73, 2.87, 1.05)
	return _mesh.to_global(_skeleton.get_bone_global_pose(_shoulder_bones[index]) * _shoulder_binds[index] * point)


func sole_position(index: int) -> Vector3:
	var hoof := _hooves[index]
	var pose := _skeleton.get_bone_global_pose(hoof.bone) * hoof.bind
	var toe := _mesh.to_global(pose * (SOLES[index] + Vector3(0, 0, .12)))
	var heel := _mesh.to_global(pose * (SOLES[index] - Vector3(0, 0, .12)))
	var center := (toe + heel) * .5
	center.y = minf(toe.y, heel.y)
	return center


func road_height(point: Vector3) -> float:
	if track:
		var station := track.nearest_point(Vector2(point.x, point.z))
		return track.road_height(station.x, station.y)
	var up := global_basis.y.normalized()
	var offset := point - global_position
	return global_position.y - (up.x * offset.x + up.z * offset.z) / maxf(up.y, .1)


func _plant_hoof(index: int, moving: bool, capture: bool) -> void:
	var hoof := _hooves[index]
	var window: Vector2 = SWINGS[index]
	var progress := fposmod(phase - window.x, 1.0)
	var swinging := moving and progress < window.y
	var current := sole_position(index)
	var target := current
	if swinging:
		if capture:
			hoof.planted = false
	else:
		if capture and not hoof.planted:
			hoof.anchor = current
			hoof.planted = true
		if moving and capture:
			var fraction := (progress - window.y) / (1.0 - window.y)
			var hold := 1.0 - smoothstep(.77, 1.0, fraction)
			var offset := Vector3(hoof.anchor.x - current.x, 0, hoof.anchor.z - current.z)
			target += offset.limit_length(.28) * hold
	# Preserve a readable swing arc and keep the low point of the sole on the bank.
	var lift := .20 * pow(sin(PI * progress / window.y), 1.2) if swinging else 0.0
	target.y = road_height(target) + SOLE_CLEARANCE + lift
	var to_skin := _mesh.global_transform.affine_inverse()
	var correction := to_skin * target - to_skin * current
	var pose := _skeleton.get_bone_global_pose(hoof.bone)
	var lower := _skeleton.get_bone_global_pose(hoof.parent)
	var from := to_skin * current - lower.origin
	var towards := from + correction
	if from.length_squared() > .001 and towards.length_squared() > .001:
		var bend := Quaternion(from.normalized(), towards.normalized())
		lower.basis = Basis(Quaternion.IDENTITY.slerp(bend, .66)) * lower.basis
		_skeleton.set_bone_global_pose(hoof.parent, lower)
		_skeleton.force_update_all_bone_transforms()
	# Keep the donor hoof pitch, then finish at the desired sole position.
	pose.origin = _skeleton.get_bone_global_pose(hoof.bone).origin
	_skeleton.set_bone_global_pose(hoof.bone, pose)
	_skeleton.force_update_all_bone_transforms()
	pose.origin += to_skin * target - to_skin * sole_position(index)
	_skeleton.set_bone_global_pose(hoof.bone, pose)
	_skeleton.force_update_all_bone_transforms()

func muzzle(mesh_point: Vector3) -> Vector3:
	return _mesh.to_global(_skeleton.get_bone_global_pose(_head) * _head_bind * mesh_point)

func bit_position(side: float) -> Vector3:
	return muzzle(Vector3(side * 0.29, 1.91, 3.11))

func _bind_pose(skin: Skin, bone: int) -> Transform3D:
	var bone_name := _skeleton.get_bone_name(bone)
	for index in skin.get_bind_count():
		if skin.get_bind_name(index) == bone_name or skin.get_bind_bone(index) == bone:
			return skin.get_bind_pose(index)
	return Transform3D.IDENTITY


func gait_label() -> String:
	return "Grun’Jho"



