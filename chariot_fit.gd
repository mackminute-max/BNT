extends Node3D

const BODY_SCALE := Vector3(.99, 1.02, .94)
const WHEEL_SCALE := .91 * (BODY_SCALE.y / 1.20)
const WHEEL_RADIUS := .9787 * WHEEL_SCALE
const AXLE := Vector3(-.0206, -.532, -.426)
const DECK_Y := -.478

var wheels: Array[Node3D] = []
var rolling := false
static var models: Dictionary = {}


func assemble() -> bool:
	var body := load_model("res://assets/chariot-chassis.glb")
	var wheel := load_model("res://assets/chariot-wheel.glb", "res://assets/chariot-wheel-repaint.png")
	if body == null or wheel == null:
		if body != null:
			body.free()
		if wheel != null:
			wheel.free()
		return false
	body.scale = BODY_SCALE
	body.position = Vector3(-AXLE.x * BODY_SCALE.x, WHEEL_RADIUS - AXLE.y * BODY_SCALE.y, 0)
	add_child(body)
	# Zero the wheel on its hub and rim center, then mirror the assembly across the axle.
	var hub := Vector3(-.0191, -.0195, -.0197)
	for side: float in [-1.0, 1.0]:
		var pivot := Node3D.new()
		pivot.position = Vector3(side * 1.10 * (BODY_SCALE.x / 1.20), WHEEL_RADIUS, AXLE.z * BODY_SCALE.z)
		add_child(pivot)
		wheels.append(pivot)
		var facing := Node3D.new()
		pivot.add_child(facing)
		facing.rotation.y = PI if side < 0.0 else 0.0
		var rim := wheel.duplicate() as Node3D
		rim.position = -hub * WHEEL_SCALE
		rim.scale = Vector3.ONE * WHEEL_SCALE
		facing.add_child(rim)
	wheel.free()
	return true


func standing_point() -> Vector3:
	return Vector3(0, WHEEL_RADIUS + (DECK_Y - AXLE.y) * BODY_SCALE.y, -.57 * (BODY_SCALE.z / 1.20))


func _process(delta: float) -> void:
	if rolling:
		roll_forward(delta * 2.3 * WHEEL_RADIUS)


func roll_forward(distance: float) -> void:
	# Forward is +Z. Positive X rotation moves the bottom rim toward -Z.
	for wheel in wheels:
		wheel.rotate_x(distance / WHEEL_RADIUS)


func load_model(path: String, repaint_path := "") -> Node3D:
	if models.has(path):
		return models[path].instantiate() as Node3D
	var document := GLTFDocument.new()
	var state := GLTFState.new()
	if document.append_from_file(path, state) != OK:
		push_error("Could not open " + path)
		return null
	var model := document.generate_scene(state) as Node3D
	if model == null:
		return null
	var repaint: Texture2D
	if not repaint_path.is_empty():
		repaint = load(repaint_path) as Texture2D
		if repaint == null:
			model.free()
			return null
	for node in model.find_children("*", "MeshInstance3D", true, false):
		var instance := node as MeshInstance3D
		for surface in instance.mesh.get_surface_count():
			var original := instance.mesh.surface_get_material(surface) as StandardMaterial3D
			if original != null:
				var material := original.duplicate() as StandardMaterial3D
				material.metallic = 0.0
				material.roughness = .92
				if repaint != null:
					material.albedo_texture = repaint
				instance.set_surface_override_material(surface, material)
	var packed := PackedScene.new()
	for child in model.find_children("*", "", true, false):
		child.owner = model
	if packed.pack(model) == OK:
		models[path] = packed
	return model
