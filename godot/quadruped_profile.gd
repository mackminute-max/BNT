extends Resource

## Landmark coordinates are in model units after the imported mesh is grounded.
## Row format: position xyz and capsule radius. Leg arrays use LH, LF, RH, RF.
@export var torso: Dictionary
@export var fore: Array[Vector4]
@export var hind: Array[Vector4]
@export var leg_offsets: PackedVector4Array
@export var bit := Vector3.ZERO
@export var pace_thresholds := Vector3(24, 47, 70)
@export var footfalls: Array[Vector4]
## Duty, nominal Hz, swing height, top ground speed for each gait.
@export var strides: Array[Vector4]
## Bounce, pitch, spine flex, neck swing for each gait.
@export var motion: Array[Vector4]
@export var neck_carriage := 0.0
@export var tail_stiffness := 22.0
@export var stride_scale := 1.0

@export var shared_fit: Resource

## Optional extra bind capsules, keyed by their carrying bone.
@export var supports: Dictionary
@export var compact_tail := false

@export var reach_bias := Vector2(0.19, -0.06)
@export var swing_gather := Vector2(0.11, 0.15)
@export var fast_neck := 0.22
@export var tail_stream := 0.5

## Canter and gallop tuning. Zero keeps the regular swing path.
@export var racing_pose := 0.0
@export var race_contact_span := 1.10
@export var race_top_hz := 3.05
