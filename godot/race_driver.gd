extends Node3D

const Fit := preload("res://driver_fit.gd")
const SkinBuilder := preload("res://driver_skin.gd")
const Pose := preload("res://driver_pose.gd")
const Gear := preload("res://driver_gear.gd")
const Protocol := preload("res://driver_protocol.gd")
const FROSTGATE := preload("res://driver_fits/frostgate.tres")
const ORC := preload("res://driver_fits/orc.tres")
const ZARASHI := preload("res://driver_fits/zarashi.tres")
const GOLIATH := Vector3(1.32, 1.24, 1.32)
const DWARF := Vector3(1.32, .72, 1.35)

var fit: Fit = FROSTGATE
var proportions := Vector3.ONE
var use_orc := false
var use_zarashi := false
var hand := "right"
var manual := false
var rig := Skeleton3D.new()
var skin_mesh := MeshInstance3D.new()
var mounts: Dictionary = {}
var _mount_bones: Dictionary = {}
var rest: Dictionary = {}
var pose := Pose.new()
var gear := Gear.new()
var signals: Dictionary = {}
var output: Dictionary = {}
var rein_incident := 0
var rein_incident_time := 0.0
var protocol: Protocol
var primary_side: float:
	get:
		return 1.0 if hand == "left" else -1.0

var _volumes: Array[Vector4] = []
var _legs: Array = []
var _arms: Dictionary = {}
var _measure: Dictionary = {}
var _last_pose: Dictionary = {}
var _bend_planes: Dictionary = {}
var _targets: Dictionary = {}


func _ready() -> void:
	if use_zarashi:
		fit = ZARASHI
	elif use_orc:
		fit = ORC
	rig.name = "Skeleton3D"
	add_child(rig)
	add_bone("Root", "", Vector3.ZERO)
	var hips := Vector3(0, fit.hip.y, fit.hip.z)
	add_bone("Hips", "Root", hips)
	add_bone("Spine", "Hips", fit.spine)
	add_bone("Chest", "Spine", fit.chest)
	add_bone("UpperChest", "Chest", fit.chest.lerp(fit.neck, .55))
	add_bone("Neck", "UpperChest", fit.neck)
	add_bone("Head", "Neck", fit.head)
	for side: float in [-1.0, 1.0]:
		var prefix := "Left" if side > 0 else "Right"
		var mirror := Vector3(side, 1, 1)
		var collar := fit.shoulder * Vector3(.42, 1, 1)
		add_bone(prefix + "Shoulder", "UpperChest", collar * mirror)
		var upper := add_bone(prefix + "UpperArm", prefix + "Shoulder", fit.shoulder * mirror)
		var lower := add_bone(prefix + "LowerArm", prefix + "UpperArm", fit.elbow * mirror)
		var wrist := add_bone(prefix + "Hand", prefix + "LowerArm", fit.wrist * mirror)
		_arms[side] = [upper, lower, wrist]
		volume(prefix + "UpperArm", fit.shoulder * mirror, fit.elbow * mirror, .105)
		volume(prefix + "LowerArm", fit.elbow * mirror, fit.wrist * mirror, .075)
		volume(prefix + "Hand", fit.wrist * mirror, fit.fingers * mirror, .075)
		var thigh := add_bone(prefix + "UpperLeg", "Hips", fit.hip * mirror)
		var calf := add_bone(prefix + "LowerLeg", prefix + "UpperLeg", fit.knee * mirror)
		var ankle := add_bone(prefix + "Foot", prefix + "LowerLeg", fit.ankle * mirror)
		add_bone(prefix + "Toes", prefix + "Foot", fit.toe * mirror)
		_legs.append([thigh, calf, ankle])
		volume(prefix + "UpperLeg", fit.hip * mirror, fit.knee * mirror, .135)
		volume(prefix + "LowerLeg", fit.knee * mirror, fit.ankle * mirror, .105)
		volume(prefix + "Foot", fit.ankle * mirror, fit.toe * mirror, .085)
		socket(prefix + "Grip", prefix + "Hand", (fit.fingers - fit.wrist) * mirror * proportions * .39)
		socket(prefix + "ShoulderArmor", prefix + "Shoulder",
			(fit.shoulder - collar) * mirror * proportions)
		socket(prefix + "HipArmor", "Hips", Vector3(side * .23, 0, 0) * proportions)
	volume("Hips", hips - Vector3.UP * .19, fit.spine, .21)
	volume("Spine", fit.spine, fit.chest, .205)
	volume("Chest", fit.chest, fit.chest.lerp(fit.neck, .55), .205)
	volume("UpperChest", fit.chest.lerp(fit.neck, .55), fit.neck, .16)
	volume("Neck", fit.neck, fit.head, .09)
	volume("Head", fit.head, fit.head_top, .16)
	socket("HeadArmor", "Head")
	socket("ChestArmor", "Chest", Vector3(0, .04, .14) * proportions)
	socket("Back", "UpperChest", Vector3(0, 0, -.17) * proportions)
	rig.reset_bone_poses()
	skin_mesh.name = "GeneratedSkin"
	skin_mesh.mesh = SkinBuilder.bake(fit, proportions, _volumes)
	skin_mesh.skin = rig.create_skin_from_rest_transforms()
	skin_mesh.skeleton = NodePath("..")
	skin_mesh.extra_cull_margin = 1.0
	rig.add_child(skin_mesh)
	var hip_height := hips.y * proportions.y
	_measure = {"height": proportions.y, "width": fit.width * proportions.x,
		"shoulder": fit.shoulder.y * proportions.y - hip_height,
		"chest": (fit.chest.y + .02) * proportions.y - hip_height,
		"neck": fit.neck.y * proportions.y - hip_height,
		"arm": ((fit.elbow - fit.shoulder) * proportions).length() + ((fit.wrist - fit.elbow) * proportions).length(),
		"rein": Vector3(.23 * proportions.x, (fit.shoulder.y - .23) * proportions.y - hip_height, .33 * proportions.x)}
	add_child(gear)
	advance(0.0)


func add_bone(label: String, parent: String, point: Vector3) -> int:
	var index := rig.add_bone(label)
	var parent_id := rig.find_bone(parent)
	var center := point * proportions
	var parent_center: Vector3 = rest.get(parent, Vector3.ZERO)
	if parent_id >= 0:
		rig.set_bone_parent(index, parent_id)
	rig.set_bone_rest(index, Transform3D(Basis.IDENTITY, center - parent_center))
	rest[label] = center
	return index


func volume(label: String, a: Vector3, b: Vector3, radius: float) -> void:
	a *= proportions
	b *= proportions
	_volumes.append(Vector4(a.x, a.y, a.z, rig.find_bone(label)))
	_volumes.append(Vector4(b.x, b.y, b.z, radius * minf(proportions.x, proportions.y)))


func socket(label: String, bone: String, offset := Vector3.ZERO) -> void:
	var mount := Node3D.new()
	mount.name = label
	rig.add_child(mount)
	mounts[label] = mount
	_mount_bones[label] = [rig.find_bone(bone), offset]


func grip(side: float) -> Node3D:
	return mounts.LeftGrip if side > 0.0 else mounts.RightGrip


func event(kind: String, options := {}) -> void:
	pose.trigger(kind, options)


func configure_protocol(ready: Dictionary, racer_id: Variant) -> void:
	protocol = Protocol.new()
	protocol.configure(ready, racer_id)
	hand = str(protocol.field.get("hand", "right"))
	pose = Pose.new()
	_last_pose.clear()
	_bend_planes.clear()
	_targets.clear()


func apply_protocol_frame(frame: Dictionary, acknowledged_controls := {}) -> void:
	if protocol:
		protocol.receive(frame, acknowledged_controls, pose)


func _process(delta: float) -> void:
	if not manual:
		advance(delta)


func advance(delta: float, gait := NAN) -> void:
	if protocol and not protocol.racer.is_empty():
		delta = 0.0 if str(protocol.frame.state).begins_with("paused:") else delta
		signals = protocol.sample(delta, pose)
	if is_finite(gait):
		signals.gait = gait
	output = pose.sample(signals, delta, primary_side, _measure)
	if rein_incident > 0:
		var wave := sin(rein_incident_time * 24.0)
		var amount := 1.0 if rein_incident == 2 else 0.40
		var lift := (0.20 + 0.16 * wave) if rein_incident == 2 else -0.09
		output.primary += Vector3(primary_side * 0.27, lift, 0.10) * amount
		output.off += Vector3(-primary_side * 0.30, lift - 0.24 * wave, 0.21) * amount
		output.torso += Vector3(0.08, 0, wave * 0.15) * amount
		output.anchor_primary = false
		output.anchor_off = false
	# Blend the applied transforms around changes in authority state and action
	# priority. The analytical legs still solve to the same deck points.
	var weight := 1.0 - exp(-delta * 18.0)
	for key in ["torso", "head", "primary", "off", "dip", "direction", "prop_direction"]:
		var value: Variant = output[key]
		_last_pose[key] = lerp(_last_pose.get(key, value), value, weight)
	var hips: Vector3 = rest.Hips
	var pelvis_shift := Vector3.UP * (float(_last_pose.dip) - .085 * proportions.y)
	var torso := Basis.from_euler(_last_pose.torso, EULER_ORDER_YXZ)
	var hips_id := rig.find_bone("Hips")
	rig.set_bone_pose_position(hips_id, rig.get_bone_rest(hips_id).origin + pelvis_shift)
	rig.set_bone_pose_rotation(hips_id, torso.get_rotation_quaternion())
	rig.set_bone_pose_rotation(rig.find_bone("Head"),
		Basis.from_euler(_last_pose.head, EULER_ORDER_YXZ).get_rotation_quaternion())
	for leg: Array in _legs:
		var foot: Vector3 = rig.get_bone_global_rest(leg[2]).origin
		solve(leg, foot, Vector3(0, 0, 1), delta, true)
	var body := Transform3D(torso, hips + pelvis_shift)
	var rail := hips - Vector3.UP * .085 * proportions.y
	var primary_target := (Transform3D(Basis.IDENTITY, rail) if output.anchor_primary else body) * Vector3(_last_pose.primary)
	var off_target := (Transform3D(Basis.IDENTITY, rail) if output.anchor_off else body) * Vector3(_last_pose.off)
	var anchor_weight := 1.0 - exp(-delta * 23.0)
	_targets[primary_side] = Vector3(_targets.get(primary_side, primary_target)).lerp(primary_target, anchor_weight)
	_targets[-primary_side] = Vector3(_targets.get(-primary_side, off_target)).lerp(off_target, anchor_weight)
	solve_arm(primary_side, torso, delta)
	solve_arm(-primary_side, torso, delta)
	rig.force_update_all_bone_transforms()
	for label in _mount_bones:
		var binding: Array = _mount_bones[label]
		var bone_pose := rig.get_bone_global_pose(binding[0])
		mounts[label].transform = bone_pose.translated_local(binding[1])
	gear.update_pose(self, output, torso * Vector3(_last_pose.direction).normalized(),
		torso * Vector3(_last_pose.prop_direction).normalized(), delta)


func solve_arm(side: float, torso: Basis, delta: float) -> void:
	var arm: Array = _arms[side]
	var shoulder := rig.get_bone_global_pose(arm[0]).origin
	var target: Vector3 = _targets[side]
	var inset := 1.0 - smoothstep(.05, .25 * proportions.x, target.distance_to(shoulder))
	# A wind-up that crosses shoulder space follows a short outward arc.
	target += torso * Vector3(side * .14, .11, 0) * inset
	solve(arm, target, torso * Vector3(side * .7, -.55, -.35), delta)


func solve(chain: Array, target: Vector3, pole: Vector3, delta: float, plant := false) -> void:
	var upper: int = chain[0]
	var lower: int = chain[1]
	var end: int = chain[2]
	var start := rig.get_bone_global_pose(upper).origin
	var first := rig.get_bone_rest(lower).origin
	var second := rig.get_bone_rest(end).origin
	var a := first.length()
	var b := second.length()
	var ray := target - start
	var distance := clampf(ray.length(), absf(a - b) + .002, a + b - .002)
	var axis := ray.normalized() if ray.length_squared() > .000001 else Vector3.DOWN
	var bend := pole - axis * pole.dot(axis)
	if bend.length_squared() < .000001:
		var fallback := Vector3.UP if absf(axis.y) < .9 else Vector3(0, 0, 1)
		bend = fallback - axis * fallback.dot(axis)
	bend = bend.normalized()
	if not plant and _bend_planes.has(upper):
		var previous: Array = _bend_planes[upper]
		var transported: Vector3 = Quaternion(previous[0], axis) * previous[1]
		var wanted := transported.signed_angle_to(bend, axis)
		var limit := delta * 9.0
		bend = transported.rotated(axis, clampf(wanted, -limit, limit)).normalized()
	_bend_planes[upper] = [axis, bend]
	var along := (a * a + distance * distance - b * b) / (2.0 * distance)
	var elbow := axis * along + bend * sqrt(maxf(0.0, a * a - along * along))
	var fore := axis * distance - elbow
	var parent_pose := rig.get_bone_global_pose(rig.get_bone_parent(upper)).basis.get_rotation_quaternion()
	var normal := axis.cross(bend)
	var rest_pole := Vector3(0, 0, 1) if plant else Vector3.DOWN
	var upper_pose := aim_bone(first, elbow, normal, rest_pole)
	var lower_pose := aim_bone(second, fore, normal, rest_pole)
	rig.set_bone_pose_rotation(upper, parent_pose.inverse() * upper_pose)
	rig.set_bone_pose_rotation(lower, upper_pose.inverse() * lower_pose)
	rig.set_bone_pose_rotation(end, lower_pose.inverse() if plant else Quaternion.IDENTITY)


static func aim_bone(rest_axis: Vector3, desired: Vector3, normal: Vector3, rest_pole: Vector3) -> Quaternion:
	var from := rest_axis.normalized()
	var to := desired.normalized()
	var rest_normal := from.cross(rest_pole).normalized()
	if rest_normal.length_squared() < .1:
		rest_normal = from.cross(Vector3(0, 0, 1)).normalized()
	var before := Basis(from, rest_normal.cross(from), rest_normal)
	var after := Basis(to, normal.cross(to), normal)
	return (after * before.transposed()).get_rotation_quaternion()
