extends RefCounted

const SOURCE := "res://assets/generated-driver.glb"
const T_POSE_SOURCE := "res://assets/t-pose-driver.glb"
const ZARASHI_SOURCE := "res://assets/zarashi-driver-source.glb"
const ORC_SOURCE := "res://assets/orc-driver-source.glb"
const INFLUENCES := 4
const TEAM_COLORS := preload("res://driver_team_colors.gdshader")

static var t_pose_mesh: ArrayMesh
static var orc_mesh: ArrayMesh
static var zarashi_mesh: ArrayMesh
static var zarashi_team_mask: Texture2D
static var repainted_atlas: Texture2D


static func attach(driver: Node3D) -> bool:
	var mesh: ArrayMesh
	if driver.use_zarashi:
		mesh = zarashi_mesh
	else:
		mesh = orc_mesh if driver.use_orc else (t_pose_mesh if driver.use_t_pose else null)
	if mesh == null:
		mesh = load_skin_mesh(driver)
		if mesh == null:
			return false
		if driver.use_zarashi:
			zarashi_mesh = mesh
		elif driver.use_orc:
			orc_mesh = mesh
		elif driver.use_t_pose and not driver.use_zarashi:
			t_pose_mesh = mesh
	var instance := MeshInstance3D.new()
	instance.name = "GeneratedSkin"
	instance.mesh = mesh
	instance.skin = driver.rig.create_skin_from_rest_transforms()
	instance.skeleton = NodePath("..")
	driver.rig.add_child(instance)
	return true


static func load_skin_mesh(driver: Node3D) -> ArrayMesh:
	var document := GLTFDocument.new()
	var state := GLTFState.new()
	var path := ORC_SOURCE if driver.use_orc else (T_POSE_SOURCE if driver.use_t_pose else SOURCE)
	if driver.use_zarashi:
		path = ZARASHI_SOURCE
	if document.append_from_file(path, state) != OK:
		return null
	var scene := document.generate_scene(state)
	if scene == null:
		return null
	var sources := scene.find_children("*", "MeshInstance3D", true, false)
	if sources.is_empty():
		scene.free()
		return null
	var source := sources.front() as MeshInstance3D
	var mesh := ArrayMesh.new()
	var bounds := source.mesh.get_aabb()
	var origin := Vector3(bounds.get_center().x, bounds.position.y, 0)
	for index in source.mesh.get_surface_count():
		var arrays := source.mesh.surface_get_arrays(index)
		var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var regions := PackedColorArray()
		if driver.use_t_pose:
			regions.resize(vertices.size())
		var bones := PackedInt32Array()
		var weights := PackedFloat32Array()
		bones.resize(vertices.size() * INFLUENCES)
		weights.resize(bones.size())
		for i in vertices.size():
			var vertex := (vertices[i] - origin) * (2.04 / bounds.size.y)
			vertices[i] = vertex
			if driver.use_t_pose:
				regions[i] = dye_regions(vertex, driver.use_orc)
			var influences := skin_weights(vertex, driver.joints, driver.use_t_pose, driver.use_orc, driver.use_zarashi)
			var total := 0.0
			for influence: Vector2 in influences:
				total += influence.y
			for slot in influences.size():
				var offset := i * INFLUENCES + slot
				bones[offset] = int(influences[slot].x)
				weights[offset] = influences[slot].y / total
		arrays[Mesh.ARRAY_VERTEX] = vertices
		if driver.use_t_pose:
			arrays[Mesh.ARRAY_COLOR] = regions
		arrays[Mesh.ARRAY_BONES] = bones
		arrays[Mesh.ARRAY_WEIGHTS] = weights
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		var material := source.mesh.surface_get_material(index).duplicate() as StandardMaterial3D
		material.metallic = 0.0
		material.roughness = 0.9
		if driver.use_orc or driver.use_zarashi:
			var paint := load("res://assets/zarashi-driver-repaint.png" if driver.use_zarashi else "res://assets/orc-driver-repaint.png") as Texture2D
			if paint != null:
				material.albedo_texture = paint
		mesh.surface_set_material(index, material)
	scene.free()
	return mesh


static func zarashi_team_material(primary: Color, secondary: Color, atlas: Texture2D) -> ShaderMaterial:
	if zarashi_team_mask == null:
		zarashi_team_mask = load("res://assets/zarashi-driver-team-mask.png") as Texture2D
		if zarashi_team_mask == null:
			push_error("Could not load Zarashi's team-color mask.")
			return null
	var material := ShaderMaterial.new()
	material.shader = preload("res://zarashi_team_colors.gdshader")
	material.set_shader_parameter("team_mask", zarashi_team_mask)
	material.set_shader_parameter("painted_atlas", atlas)
	material.set_shader_parameter("primary_color", primary)
	material.set_shader_parameter("secondary_color", secondary)
	return material


static func team_material(primary: Color, secondary: Color, orc_atlas: Texture2D = null) -> ShaderMaterial:
	if orc_atlas == null and repainted_atlas == null:
		repainted_atlas = load("res://assets/t-pose-driver-repaint.png") as Texture2D
		if repainted_atlas == null:
			push_error("Could not load the repainted driver atlas.")
			return null
	var material := ShaderMaterial.new()
	material.shader = TEAM_COLORS
	material.set_shader_parameter("painted_atlas", orc_atlas if orc_atlas != null else repainted_atlas)
	material.set_shader_parameter("primary_color", primary)
	material.set_shader_parameter("secondary_color", secondary)
	return material


static func dye_regions(vertex: Vector3, orc: bool) -> Color:
	if orc:
		var tunic := smoothstep(1.18, 1.23, vertex.y) * (1.0 - smoothstep(1.72, 1.79, vertex.y))
		tunic *= 1.0 - smoothstep(.33, .45, absf(vertex.x))
		return Color(tunic, 0, tunic, 1)
	# Rest-space gates keep helmet, goggles and boots out of the dye masks.
	var coat := smoothstep(0.73, 0.79, vertex.y) * (1.0 - smoothstep(1.67, 1.72, vertex.y))
	coat *= 1.0 - smoothstep(0.27, 0.37, absf(vertex.x))
	var tabard := smoothstep(0.54, 0.63, vertex.y) * (1.0 - smoothstep(1.09, 1.18, vertex.y))
	tabard *= 1.0 - smoothstep(0.13, 0.19, absf(vertex.x))
	return Color(coat, tabard, 0.0, 1.0)


static func skin_weights(vertex: Vector3, joints: Dictionary, t_pose: bool, orc: bool, zarashi: bool) -> Array[Vector2]:
	var y := vertex.y
	var x := absf(vertex.x)
	var suffix := ".L" if vertex.x < 0.0 else ".R"
	var weights: Array[Vector2] = []
	if y >= 1.62 and (not t_pose or x < (0.17 if zarashi else 0.23)):
		var head := smoothstep(1.64, 1.75, y)
		var neck := smoothstep(1.63, 1.69, y)
		return [Vector2(joints.Head, head), Vector2(joints.Neck, neck * (1.0 - head)),
			Vector2(joints.Chest, (1.0 - neck) * (1.0 - head))]
	var wrist_edge := 0.231 if vertex.x < 0.0 else 0.300
	var elbow_edge := 0.216 if vertex.x < 0.0 else 0.253
	var arm_edge := lerpf(wrist_edge, elbow_edge, smoothstep(1.04, 1.26, y))
	arm_edge = lerpf(arm_edge, 0.211, smoothstep(1.35, 1.59, y))
	var arm := smoothstep(arm_edge - 0.019, arm_edge + 0.016, x) * smoothstep(0.77, 0.81, y)
	arm *= 1.0 - smoothstep(1.55, 1.63, y)
	if t_pose:
		arm = smoothstep(0.17, 0.32, x) * smoothstep(1.32, 1.40, y)
		# Beyond the shoulders, every vertex in the sleeve band belongs to the arm.
		arm = maxf(arm, smoothstep(0.30, 0.36, x) * smoothstep(1.28, 1.35, y))
	if orc:
		arm = smoothstep(.22, .39, x) * smoothstep(1.35, 1.46, y)
	if zarashi:
		arm = smoothstep(.15, .28, x) * smoothstep(1.42, 1.48, y)
	if y >= 0.77:
		var hand := 1.0 - smoothstep(0.94, 1.04, y)
		var forearm := 1.0 - smoothstep(1.21, 1.33, y)
		if t_pose:
			hand = smoothstep(0.65, 0.73, x)
			forearm = smoothstep(0.43, 0.55, x)
		if orc:
			hand = smoothstep(.72, .82, x)
			forearm = smoothstep(.47, .61, x)
		if zarashi:
			hand = smoothstep(.72, .80, x)
			forearm = smoothstep(.45, .57, x)
		weights.append(Vector2(joints["Hand" + suffix], arm * hand))
		weights.append(Vector2(joints["Forearm" + suffix], arm * forearm * (1.0 - hand)))
		weights.append(Vector2(joints["UpperArm" + suffix], arm * (1.0 - forearm)))
		var chest := smoothstep(1.15, 1.43, y)
		var spine := smoothstep(1.02, 1.25, y)
		weights.append(Vector2(joints.Chest, chest * (1.0 - arm)))
		weights.append(Vector2(joints.Spine, spine * (1.0 - chest) * (1.0 - arm)))
		weights.append(Vector2(joints.Pelvis, (1.0 - spine) * (1.0 - arm)))
	if y < 1.10:
		var foot := 1.0 - smoothstep(0.09, 0.21, y)
		var calf := 1.0 - smoothstep(0.47, 0.63, y)
		var tabard := smoothstep(0.105, 0.17, vertex.z) * (1.0 - smoothstep(0.095, 0.16, x)) * smoothstep(0.57, 0.65, y)
		var leg := (1.0 - smoothstep(0.80, 1.10, y)) * (1.0 - arm) * (1.0 - tabard)
		for i in weights.size():
			if int(weights[i].x) == joints.Pelvis:
				weights[i].y = maxf(0.0, weights[i].y - leg)
		weights.append(Vector2(joints["Foot" + suffix], leg * foot))
		weights.append(Vector2(joints["Calf" + suffix], leg * calf * (1.0 - foot)))
		weights.append(Vector2(joints["Thigh" + suffix], leg * (1.0 - calf)))
		weights.append(Vector2(joints.Tabard, (1.0 - arm) * tabard if y < 0.77 else 0.0))
	weights.sort_custom(func(a: Vector2, b: Vector2) -> bool: return a.y > b.y)
	return weights.slice(0, INFLUENCES)

