extends Node3D
## Emissive fixtures stay in place. Six shadowless lights follow the nearest flames.

const LIGHT_COUNT := 6
var flames: Array[Vector3] = []
var lights: Array[OmniLight3D] = []
var last_eye := Vector3.INF


func build(track: TrackData, builder: TrackBuilder, cavern: bool) -> void:
	name = "Brazier Lights" if cavern else "Torch Lights"
	var spacing := 60 if cavern else 70
	var height := 2.4 if cavern else 3.2
	var fixtures: Array[Vector3] = []
	if track.arena.is_empty():
		for station in range(20, int(track.path_length), spacing):
			for side in [-1.0, 1.0]:
				var at := track.position(station) + track.normal(station) * (track.width * 0.5 + 3.6) * float(side)
				if not builder.scenery_clear(Vector2(at.x, at.z), 0.30, 1.45):
					continue
				at.y = builder.ground_height(at)
				fixtures.append(at)
	else:
		var bounds := AABB(track.points[0], Vector3.ZERO)
		for point in track.points:
			bounds = bounds.expand(point)
		for i in 10:
			var angle := TAU * i / 10.0
			var at := bounds.get_center() + Vector3(cos(angle), 0.0, sin(angle)) * (bounds.size * 0.5 + Vector3.ONE * 5.0)
			at.y = builder.ground_height(at)
			fixtures.append(at)
	if fixtures.is_empty():
		return
	var pole := CylinderMesh.new()
	pole.top_radius = 0.12
	pole.bottom_radius = 0.23 if cavern else 0.13
	pole.radial_segments = 5
	pole.height = height
	var wood := StandardMaterial3D.new()
	wood.albedo_color = Color("#35251d")
	pole.material = wood
	var flame := CylinderMesh.new()
	flame.top_radius = 0.0
	flame.bottom_radius = 0.31 if cavern else 0.22
	flame.height = 0.68
	flame.radial_segments = 5
	var glow := StandardMaterial3D.new()
	glow.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	glow.albedo_color = Color("#ffad32")
	flame.material = glow
	for at in fixtures:
		flames.append(at + Vector3.UP * (height + 0.30))
	_batch(pole, fixtures, Vector3.UP * height * 0.5)
	_batch(flame, flames, Vector3.ZERO)
	for i in mini(LIGHT_COUNT, flames.size()):
		var light := OmniLight3D.new()
		light.light_color = Color("#ffab59")
		light.light_energy = 1.6 if cavern else 1.25
		light.omni_range = 13.0 if cavern else 10.5
		add_child(light)
		lights.append(light)


func _process(_delta: float) -> void:
	var camera := get_viewport().get_camera_3d()
	if not camera or flames.is_empty() or camera.global_position.distance_squared_to(last_eye) < 9.0:
		return
	last_eye = camera.global_position
	var ordered := flames.duplicate()
	ordered.sort_custom(func(a: Vector3, b: Vector3) -> bool:
		return last_eye.distance_squared_to(to_global(a)) < last_eye.distance_squared_to(to_global(b)))
	for i in lights.size():
		lights[i].position = ordered[i]


func _batch(mesh: Mesh, points: Array[Vector3], offset: Vector3) -> void:
	var batch := MultiMesh.new()
	batch.transform_format = MultiMesh.TRANSFORM_3D
	batch.mesh = mesh
	batch.instance_count = points.size()
	for i in points.size():
		batch.set_instance_transform(i, Transform3D(Basis.IDENTITY, points[i] + offset))
	var shapes := MultiMeshInstance3D.new()
	shapes.multimesh = batch
	shapes.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(shapes)
