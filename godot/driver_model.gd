extends Node3D

const RED := "#8f2c24"
const DARK_RED := "#5e211f"
const GOLD := "#dfa74e"
const CLOTH := "#eee0be"
const NAVY := "#29304a"
const LEATHER := "#75452f"
const INK := "#211914"
const SKIN := "#de935c"
const HAIR := "#30221c"

var use_generated_mesh := false
var use_t_pose := false
var use_orc := false
var use_zarashi := false
var rig := Skeleton3D.new()
var player := AnimationPlayer.new()
var joints: Dictionary = {}
var sockets: Dictionary = {}
var rest_origins: Dictionary = {}
var materials: Dictionary = {}
var props: Dictionary = {}
var outline := StandardMaterial3D.new()


func _ready() -> void:
	outline.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	outline.albedo_color = Color("#1d171c")
	outline.cull_mode = BaseMaterial3D.CULL_FRONT
	outline.grow = true
	outline.grow_amount = 0.004
	rig.name = "Skeleton3D"
	add_child(rig)
	joint("Pelvis", "", Vector3(0, 1.02, 0))
	joint("Spine", "Pelvis", Vector3(0, 1.15, 0))
	joint("Chest", "Spine", Vector3(0, 1.47, 0))
	joint("Neck", "Chest", Vector3(0, 1.67, 0))
	joint("Head", "Neck", Vector3(0, 1.77, 0.012))
	joint("Brow.L", "Head", Vector3(-0.044, 1.916, 0.107))
	joint("Brow.R", "Head", Vector3(0.044, 1.916, 0.107))
	joint("Mouth", "Head", Vector3(0, 1.809, 0.115))
	for side: float in [-1.0, 1.0]:
		var suffix := ".L" if side < 0.0 else ".R"
		joint("Clavicle" + suffix, "Chest", Vector3(side * 0.11, 1.59, 0))
		if use_zarashi:
			joint("UpperArm" + suffix, "Clavicle" + suffix, Vector3(side * .23, 1.57, -.044))
			joint("Forearm" + suffix, "UpperArm" + suffix, Vector3(side * .51, 1.56, -.04))
			joint("Hand" + suffix, "Forearm" + suffix, Vector3(side * .76, 1.55, -.037))
		else:
			joint("UpperArm" + suffix, "Clavicle" + suffix, Vector3(side * (.31 if use_orc else .245), (1.59 if use_orc else 1.51), -0.035) if use_t_pose else Vector3(side * 0.245, 1.55, 0))
			joint("Forearm" + suffix, "UpperArm" + suffix, Vector3(side * (.54 if use_orc else .49), (1.58 if use_orc else 1.49), -0.039) if use_t_pose else Vector3(side * (0.34 if use_generated_mesh else 0.295), 1.28, 0))
			joint("Hand" + suffix, "Forearm" + suffix, Vector3(side * (.77 if use_orc else .69), (1.57 if use_orc else 1.47), -0.018) if use_t_pose else Vector3(side * (0.38 if use_generated_mesh else 0.323), 0.98 if use_generated_mesh else 1.075, 0.012))
		joint("Thigh" + suffix, "Pelvis", Vector3(side * 0.126, 1.015, 0))
		joint("Calf" + suffix, "Thigh" + suffix, Vector3(side * 0.17, 0.55, 0.015))
		joint("Foot" + suffix, "Calf" + suffix, Vector3(side * (.225 if use_orc else .189), 0.13, -0.025))
	joint("Tabard", "Pelvis", Vector3(0, 1.016, 0.125))
	rig.reset_bone_poses()
	if use_generated_mesh:
		if not preload("res://generated_driver.gd").attach(self):
			push_error("Could not load the generated driver mesh")
			get_tree().quit(1)
			return
	else:
		rig.set_bone_pose_scale(joints.Head, Vector3.ONE * 1.15)
		build_costume()
		build_head()
	build_props()
	add_child(player)
	build_animations()
	play_clip("Model")


func joint(key: String, parent: String, origin: Vector3) -> void:
	var id := rig.add_bone(key)
	var parent_id: int = joints.get(parent, -1)
	if parent_id >= 0:
		rig.set_bone_parent(id, parent_id)
	var offset: Vector3 = origin - rest_origins.get(parent, Vector3.ZERO)
	rig.set_bone_rest(id, Transform3D(Basis.IDENTITY, offset))
	joints[key] = id
	rest_origins[key] = origin
	var socket := BoneAttachment3D.new()
	socket.name = key.replace(".", "_") + "_mount"
	rig.add_child(socket)
	socket.bone_name = key
	sockets[key] = socket


func paint(color: String) -> StandardMaterial3D:
	if not materials.has(color):
		var material := StandardMaterial3D.new()
		material.albedo_color = Color(color)
		material.roughness = 0.9
		materials[color] = material
	return materials[color]


func piece(parent: Node3D, mesh: Mesh, at: Vector3, color: String, ink := true) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = paint(color)
	node.position = at
	if ink:
		node.material_overlay = outline
	parent.add_child(node)
	return node


func oval(parent: Node3D, at: Vector3, size: Vector3, color: String, ink := true) -> MeshInstance3D:
	var sphere := SphereMesh.new()
	sphere.radius = 0.5
	sphere.height = 1.0
	sphere.radial_segments = 20
	sphere.rings = 11
	var result := piece(parent, sphere, at, color, ink)
	result.scale = size
	return result


func block(parent: Node3D, at: Vector3, size: Vector3, color: String, ink := true) -> MeshInstance3D:
	var shape := BoxMesh.new()
	shape.size = size
	return piece(parent, shape, at, color, ink)


func bar(parent: Node3D, a: Vector3, b: Vector3, radius: float, color: String, end_scale := 1.0) -> void:
	var mesh := CylinderMesh.new()
	mesh.radial_segments = 10
	mesh.bottom_radius = radius
	mesh.top_radius = radius * end_scale
	mesh.height = a.distance_to(b)
	var node := piece(parent, mesh, (a + b) * 0.5, color, false)
	node.quaternion = Quaternion(Vector3.UP, (b - a).normalized())


func panel(parent: Node3D, corners: Array, color: String) -> void:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(1, corners.size() - 1):
		for index in [0, i + 1, i]:
			surface.add_vertex(corners[index])
	surface.generate_normals()
	var node := piece(parent, surface.commit(), Vector3.ZERO, color, false)
	var material := paint(color).duplicate() as StandardMaterial3D
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	node.material_override = material


# Rows are (height, half-width, half-depth, center depth). Weight pairs give
# shoulders, knees and waist gentle bends while leather and buckles stay rigid.
func loft(parent: Node3D, rows: Array, color: String, bones: Array = [], weights: Array = [], x := 0.0) -> void:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	const SIDES := 20
	for row in range(rows.size() - 1):
		for side in SIDES:
			for corner: Vector2i in [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1),
					Vector2i(1, 0), Vector2i(1, 1), Vector2i(0, 1)]:
				var index := row + corner.y
				var r: Vector4 = rows[index]
				var angle := TAU * (side + corner.x) / SIDES
				var radius := 1.0 + 0.018 * sin(angle * 5.0 + r.x * 12.0)
				if not bones.is_empty():
					if bones.size() == 3:
						var w: Vector2 = weights[index]
						surface.set_bones(PackedInt32Array([joints[bones[0]], joints[bones[1]], joints[bones[2]], 0]))
						surface.set_weights(PackedFloat32Array([w.x, 1.0 - w.x - w.y, w.y, 0]))
					else:
						var w: float = weights[index]
						surface.set_bones(PackedInt32Array([joints[bones[0]], joints[bones[1]], 0, 0]))
						surface.set_weights(PackedFloat32Array([1.0 - w, w, 0, 0]))
				surface.add_vertex(Vector3(x + cos(angle) * r.y * radius, r.x, r.w + sin(angle) * r.z * radius))
	finish_loft(parent, surface, color, not bones.is_empty())


func finish_loft(parent: Node3D, surface: SurfaceTool, color: String, skinned: bool) -> void:
	surface.index()
	surface.generate_normals()
	var part := piece(parent, surface.commit(), Vector3.ZERO, color)
	if skinned:
		part.skeleton = part.get_path_to(rig)
		part.skin = rig.create_skin_from_rest_transforms()


func build_trousers() -> void:
	const SIDES := 24
	# The two leg loops share the same waist arcs. The inner faces start
	# below the waistband and open into the crotch, avoiding overlapping hips.
	var rows := [
		Vector4(1.075, 0.168, 0.104, 0.0), Vector4(1.018, 0.196, 0.115, 0.0),
		Vector4(0.946, 0.108, 0.105, 0.111), Vector4(0.846, 0.106, 0.106, 0.137),
		Vector4(0.718, 0.095, 0.098, 0.151), Vector4(0.613, 0.084, 0.085, 0.163),
		Vector4(0.551, 0.078, 0.079, 0.170), Vector4(0.476, 0.070, 0.075, 0.175),
		Vector4(0.343, 0.060, 0.065, 0.181),
	]
	var pose_weights := [Vector2(1,0),Vector2(.85,0),Vector2(.54,0),
		Vector2(.22,0),Vector2(.04,0),Vector2(0,.17),Vector2(0,.48),Vector2(0,.86),Vector2(0,1)]
	var fabric := SurfaceTool.new()
	fabric.begin(Mesh.PRIMITIVE_TRIANGLES)
	for leg: float in [-1.0, 1.0]:
		var suffix := ".L" if leg < 0.0 else ".R"
		var influences := PackedInt32Array([joints.Pelvis, joints["Thigh" + suffix], joints["Calf" + suffix], 0])
		for row in range(rows.size() - 1):
			for side in SIDES:
				var inside := cos(TAU * (side + 0.5) / SIDES) * leg < 0.0
				if row == 0 and inside:
					continue
				for corner: Vector2i in [Vector2i(0,0),Vector2i(0,1),Vector2i(1,0),
						Vector2i(1,0),Vector2i(0,1),Vector2i(1,1)]:
					var i := row + corner.y
					var r: Vector4 = rows[i]
					var angle := TAU * (side + corner.x) / SIDES
					var across := cos(angle)
					var depth := sin(angle)
					var x := r.w * leg + across * r.y
					var y := r.x
					var w: Vector2 = pose_weights[i]
					if i < 2:
						x = maxf(0.0, across * leg) * r.y * leg
						w = Vector2(1,0)
					elif i == 2:
						y -= maxf(0.0, -across * leg) * 0.057
					var fold := (sin(angle * 5.0 + y * 19.0) + sin(angle * 8.0 - y * 23.0) * 0.42) * 0.025
					var z := depth * r.z * (1.0 + fold) + (1.0 - smoothstep(0.53, 0.94, y)) * 0.011
					fabric.set_bones(influences)
					fabric.set_weights(PackedFloat32Array([w.x, 1.0 - w.x - w.y, w.y, 0.0]))
					fabric.add_vertex(Vector3(x, y, z))
	finish_loft(self, fabric, "#36302e", true)


func build_costume() -> void:
	var chest: Node3D = sockets.Chest
	var pelvis: Node3D = sockets.Pelvis
	build_trousers()
	loft(self, [Vector4(1.018, .128, .082, 0), Vector4(1.09, .163, .111, 0),
		Vector4(1.24, .172, .116, 0), Vector4(1.42, .218, .121, .008),
		Vector4(1.54, .246, .105, .003), Vector4(1.61, .175, .09, 0),
		Vector4(1.65, .084, .073, 0)], RED,
		["Spine", "Chest"], [0, 0, .13, .72, 1, 1, 1])
	oval(sockets.Neck, Vector3(0, .045, .005), Vector3(.154, .20, .144), SKIN)
	panel(chest, [Vector3(-.093,.17,.071),Vector3(.093,.17,.071),Vector3(.10,-.035,.123),
		Vector3(0,-.175,.132),Vector3(-.10,-.035,.123)], CLOTH)
	loft(chest, [Vector4(.13,.091,.095,.019),Vector4(.16,.104,.098,.012),Vector4(.213,.088,.080,.008)], NAVY)
	panel(chest, [Vector3(-.099,.16,.103),Vector3(.099,.16,.103),Vector3(.079,.08,.127),
		Vector3(0,-.059,.147),Vector3(-.08,.052,.135)], NAVY)
	for side: float in [-1.0, 1.0]:
		var lapel := [Vector3(side*.072,.18,-.02),Vector3(side*.154,.192,.006),
			Vector3(side*.113,.087,.109),Vector3(side*.118,.061,.127),Vector3(side*.037,-.16,.138)]
		panel(chest, lapel, DARK_RED)
		for i in range(1, lapel.size()):
			bar(chest, lapel[i - 1], lapel[i], .007, GOLD)
		bar(chest, Vector3(side*.037,-.16,.138), Vector3(side*.042,-.287,.124), .008, GOLD)
	for y: float in [-.185, -.244]:
		bar(chest, Vector3(-.046,y,.139), Vector3(.046,y,.139), .010, GOLD)
		for side: float in [-1, 1]:
			oval(chest, Vector3(side*.048,y,.139), Vector3(.024,.025,.019), GOLD, false)
	panel(chest, [Vector3(.123,.028,.120),Vector3(.091,-.062,.133),Vector3(.127,-.055,.137),
		Vector3(.104,-.129,.14),Vector3(.157,-.031,.121),Vector3(.124,-.039,.134)], GOLD)
	loft(pelvis, [Vector4(.043,.168,.119,0),Vector4(.086,.173,.119,0),Vector4(.104,.168,.116,0)], INK)
	buckle(pelvis, Vector3(0,.076,.125), .090, .053)
	loft(pelvis, [Vector4(-.018,.174,.117,0),Vector4(.010,.177,.121,0),Vector4(.027,.168,.116,0)], LEATHER)
	var pouch := oval(pelvis, Vector3(-.166,-.055,.101), Vector3(.117,.172,.094), LEATHER)
	pouch.rotation.z = -.28
	block(pelvis, Vector3(-.166,-.027,.148), Vector3(.080,.040,.018), "#95603c", false).rotation.z = -.24
	oval(pelvis, Vector3(-.173,-.043,.162), Vector3(.018,.019,.013), GOLD, false)
	var tail: Node3D = sockets.Tabard
	panel(tail, [Vector3(-.082,.035,.012),Vector3(.082,.035,.012),Vector3(.084,-.22,.024),
		Vector3(0,-.315,.030),Vector3(-.084,-.22,.024)], GOLD)
	panel(tail, [Vector3(-.068,.035,.018),Vector3(.068,.035,.018),Vector3(.069,-.212,.031),
		Vector3(0,-.286,.035),Vector3(-.069,-.212,.031)], NAVY)
	for side: float in [-1.0, 1.0]:
		var coat := [Vector3(side*.062,.044,.114),Vector3(side*.150,.055,.107),
			Vector3(side*.209,-.180,.102),Vector3(side*.099,-.155,.134)]
		panel(pelvis, coat, GOLD)
		panel(pelvis, [Vector3(side*.073,.042,.117),Vector3(side*.142,.051,.112),
			Vector3(side*.195,-.161,.108),Vector3(side*.108,-.142,.138)], DARK_RED)
		build_limbs(side)


func buckle(parent: Node3D, at: Vector3, width: float, height: float) -> void:
	block(parent, at, Vector3(width,height,.018), GOLD, false)
	block(parent, at + Vector3(0,0,.011), Vector3(width*.66,height*.57,.009), INK, false)
	bar(parent, at + Vector3(-width*.21,0,.019), at + Vector3(width*.13,0,.019), .004, GOLD)


func build_limbs(side: float) -> void:
	var suffix := ".L" if side < 0.0 else ".R"
	var upper: Node3D = sockets["UpperArm" + suffix]
	var lower: Node3D = sockets["Forearm" + suffix]
	var hand: Node3D = sockets["Hand" + suffix]
	var calf: Node3D = sockets["Calf" + suffix]
	var foot: Node3D = sockets["Foot" + suffix]
	loft(self, [Vector4(1.208,.043,.055,0),Vector4(1.255,.064,.068,0),Vector4(1.30,.072,.073,0),
		Vector4(1.38,.076,.071,0),Vector4(1.48,.089,.089,0),Vector4(1.58,.085,.076,0),
		Vector4(1.61,.055,.054,0)], CLOTH, ["Clavicle" + suffix, "UpperArm" + suffix,"Forearm" + suffix],
		[Vector2(0,1),Vector2(0,1),Vector2(0,.82),Vector2(0,.24),Vector2(.10,0),Vector2(.46,0),Vector2(.72,0)], side * .268)
	oval(upper, Vector3(-side*.016,.018,0), Vector3(.198,.148,.183), RED)
	bar(upper, Vector3(side*.052,.065,.060), Vector3(side*.075,-.030,.071), .009, GOLD)
	loft(lower, [Vector4(-.223,.041,.045,.009),Vector4(-.167,.047,.051,.006),
		Vector4(-.096,.059,.061,0),Vector4(-.034,.061,.060,0),Vector4(.024,.053,.057,0)], SKIN)
	loft(lower, [Vector4(-.040,.064,.064,0),Vector4(-.018,.074,.071,0),
		Vector4(.019,.075,.073,0),Vector4(.036,.064,.064,0)], "#dcc8a3")
	loft(lower, [Vector4(-.211,.049,.054,.009),Vector4(-.178,.045,.052,.009),
		Vector4(-.098,.062,.068,0)], LEATHER)
	for y: float in [-.116,-.192]:
		oval(lower, Vector3(side*.026,y,.061), Vector3(.018,.018,.012), GOLD, false)
	oval(hand, Vector3(0,-.034,.012), Vector3(.093,.108,.084), LEATHER)
	oval(hand, Vector3(0,-.067,.045), Vector3(.081,.054,.036), SKIN)
	oval(hand, Vector3(-side*.041,-.028,.042), Vector3(.034,.067,.034), SKIN).rotation.z = side*.30
	for finger: int in range(3):
		var x := (finger - 1) * .019
		bar(hand, Vector3(x,-.081,.060), Vector3(x,-.062,.064), .0024, "#86462b")
	loft(calf, [Vector4(-.406,.055,.067,-.025),Vector4(-.28,.064,.069,-.012),
		Vector4(-.13,.081,.080,-.002),Vector4(-.031,.090,.083,0)], LEATHER)
	for y: float in [-.08,-.20,-.31]:
		loft(calf, [Vector4(y-.027,.077,.085,0),Vector4(y+.016,.081,.087,0)], "#4b2d24")
		buckle(calf, Vector3(side*.03,y,.085), .046,.034)
	oval(foot, Vector3(0,-.056,.067), Vector3(.141,.142,.244), LEATHER)
	oval(foot, Vector3(0,-.103,.066), Vector3(.146,.044,.258), INK)
	oval(foot, Vector3(0,-.04,.130), Vector3(.134,.075,.121), "#8c5735")


func build_head() -> void:
	var head: Node3D = sockets.Head
	loft(head, [Vector4(-.034,.035,.054,.029),Vector4(-.011,.064,.076,.024),
		Vector4(.040,.090,.088,.016),Vector4(.100,.100,.087,.008),Vector4(.158,.104,.086,-.004),
		Vector4(.222,.092,.080,-.014),Vector4(.252,.053,.058,-.018),Vector4(.260,.005,.009,-.018)], SKIN)
	oval(head, Vector3(0,.160,-.044), Vector3(.235,.269,.173), HAIR)
	for side: float in [-1.0, 1.0]:
		oval(head, Vector3(side*.103,.090,.004), Vector3(.049,.071,.046), SKIN)
		oval(head, Vector3(side*.118,.092,.021), Vector3(.017,.037,.016), "#a45f41", false)
		var eye := oval(head, Vector3(side*.045,.119,.085), Vector3(.054,.023,.020), "#fcdfbc", false)
		eye.rotation.z = side * .13
		oval(head, Vector3(side*.041,.119,.096), Vector3(.019,.019,.009), "#573c27", false)
		oval(head, Vector3(side*.041,.119,.102), Vector3(.010,.013,.004), INK, false)
		var brow: Node3D = sockets["Brow.L" if side < 0 else "Brow.R"]
		bar(brow, Vector3(-side*.032,-.007,.001), Vector3(0,.005,.004), .007, HAIR)
		bar(brow, Vector3(0,.005,.004), Vector3(side*.029,0,-.017), .007, HAIR, .63)
		for i in range(3):
			var h := .174 - i * .041
			hair_lock(head, [Vector3(side*.077,h+.052,-.044),Vector3(side*.121,h,-.028),
				Vector3(side*.133,h-.022,-.050),Vector3(side*(.143-i*.012),h+.003,-.071)], .030, HAIR)
	oval(head, Vector3(0,.085,.096), Vector3(.038,.058,.051), SKIN, false).rotation.x = -.16
	var mouth: Node3D = sockets.Mouth
	bar(mouth, Vector3(-.034,-.002,-.005), Vector3(.005,.001,.004), .0032, "#663327")
	bar(mouth, Vector3(.005,.001,.004), Vector3(.030,-.003,-.004), .0032, "#663327", .58)
	hair_lock(head, [Vector3(-.047,.238,-.043),Vector3(-.043,.279,.026),Vector3(.018,.250,.076),
		Vector3(.019,.206,.087),Vector3(-.013,.175,.102)], .041, HAIR)
	hair_lock(head, [Vector3(-.005,.229,-.060),Vector3(.058,.267,-.004),Vector3(.083,.231,.053),
		Vector3(.117,.207,.047),Vector3(.140,.224,.018)], .038, "#493128")
	hair_lock(head, [Vector3(-.034,.258,-.002),Vector3(-.083,.220,.053),Vector3(-.103,.180,.066),
		Vector3(-.133,.181,.047),Vector3(-.146,.208,.021)], .036, "#493128")
	hair_lock(head, [Vector3(-.074,.236,-.069),Vector3(-.113,.193,-.023),Vector3(-.135,.158,.030),
		Vector3(-.149,.175,.039)], .031, HAIR)
	hair_lock(head, [Vector3(.047,.251,-.036),Vector3(.089,.228,.019),Vector3(.109,.207,.044),
		Vector3(.136,.211,.047)], .017, "#624234")


func hair_lock(parent: Node3D, path: Array, width: float, color: String) -> void:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for segment in range(path.size()-1):
		var tangent: Vector3 = (path[segment+1] - path[segment]).normalized()
		var lateral := tangent.cross(Vector3.FORWARD).normalized()
		var depth_axis := tangent.cross(lateral)
		for side in range(10):
			for corner: Vector2i in [Vector2i(0,0),Vector2i(1,0),Vector2i(0,1),
					Vector2i(1,0),Vector2i(1,1),Vector2i(0,1)]:
				var t := float(segment + corner.y) / (path.size()-1)
				var reach := width * (0.14 + 0.86 * pow(sin(PI * t),.68)) * (1.0 - 0.75*t*t)
				var angle := TAU * (side + corner.x) / 10.0
				var offset := lateral * cos(angle) + depth_axis * sin(angle) * .67
				surface.set_normal(offset.normalized())
				surface.add_vertex(path[segment + corner.y] + offset * reach)
	piece(parent, surface.commit(), Vector3.ZERO, color)


func build_props() -> void:
	for key: String in ["Boost", "Attack", "Potion"]:
		var prop := Node3D.new()
		prop.name = key + "_prop"
		sockets["Hand.R"].add_child(prop)
		props[key] = prop
		prop.position = Vector3(0,-.041,.047)
	var whip: Node3D = props.Boost
	bar(whip, Vector3(0,.070,0), Vector3(0,-.16,0), .016, LEATHER, .75)
	var whip_path := [Vector3(0,-.16,0),Vector3(0,-.34,.025),Vector3(.025,-.50,.11),
		Vector3(.07,-.59,.23),Vector3(.13,-.61,.36),Vector3(.18,-.55,.48)]
	for i in range(1, whip_path.size()):
		bar(whip, whip_path[i-1], whip_path[i], .009 - i*.00125, "#30231d", .78)
	var club: Node3D = props.Attack
	bar(club, Vector3(0,.084,0), Vector3(0,-.37,0), .019, LEATHER)
	oval(club, Vector3(0,-.35,0), Vector3(.112,.138,.112), "#5d6067")
	for side: float in [-1,1]:
		bar(club, Vector3(side*.039,-.355,0), Vector3(side*.087,-.355,0), .019, "#8b8f96", .06)
	var potion: Node3D = props.Potion
	potion.position.z = .080
	oval(potion, Vector3(0,-.025,0), Vector3(.109,.138,.102), "#6b284d")
	bar(potion, Vector3(0,.023,0), Vector3(0,.076,0), .025, "#ac5b80", .88)
	bar(potion, Vector3(0,.069,0), Vector3(0,.096,0), .023, "#c9985c")
	oval(potion, Vector3(-.023,-.034,.042), Vector3(.019,.055,.012), "#bb729b", false)

	if use_t_pose:
		var grip := Basis(Vector3.BACK, PI / 2.0)
		for prop: Node3D in props.values():
			prop.transform = Transform3D(grip, Vector3.ZERO) * prop.transform


func brace_offset(progress: float) -> Vector3:
	var phase := progress * TAU
	return Vector3(.012 * sin(phase), -.065 + .009 * cos(phase), -.065)


func brace_leg(suffix: String, pelvis_shift: Vector3) -> Dictionary:
	var side := -1.0 if suffix == ".L" else 1.0
	var hip: Vector3 = rest_origins["Thigh" + suffix]
	var knee: Vector3 = rest_origins["Calf" + suffix]
	var ankle: Vector3 = rest_origins["Foot" + suffix]
	var thigh := knee - hip
	var shin := ankle - knee
	var planted := Vector3(side * .300, ankle.y, ankle.z + side * .052)
	var aim := planted - hip - pelvis_shift
	var axis := aim.normalized()
	var forward := Vector3(.16 * side, 0, 1.0)
	var bend := (forward - axis * forward.dot(axis)).normalized()
	var reach := aim.length()
	var along := (thigh.length_squared() - shin.length_squared() + reach * reach) / (2.0 * reach)
	var new_thigh := axis * along + bend * sqrt(maxf(0.0, thigh.length_squared() - along * along))
	var new_shin := aim - new_thigh
	var upper := Quaternion(thigh.normalized(), new_thigh.normalized())
	var lower := Quaternion(shin.normalized(), (upper.inverse() * new_shin).normalized())
	var foot := (upper * lower).inverse() * Quaternion(Vector3.UP, side * .12)
	return {"Thigh" + suffix: upper, "Calf" + suffix: lower, "Foot" + suffix: foot}


func apply_driving_motion(offset: Vector3, torso: Vector3) -> void:
	var hip_rest: Vector3 = rest_origins.Pelvis
	var pelvis := rig.get_bone_pose_position(joints.Pelvis) + offset
	# Leave enough knee flexion at the crest to keep both boots within reach.
	pelvis.y = minf(pelvis.y, hip_rest.y - .037)
	rig.set_bone_pose_position(joints.Pelvis, pelvis)
	for suffix in [".L", ".R"]:
		var stance := brace_leg(suffix, pelvis - hip_rest)
		for bone: String in stance:
			rig.set_bone_pose_rotation(joints[bone], stance[bone])
	var chest := rig.get_bone_pose_rotation(joints.Chest)
	var head := rig.get_bone_pose_rotation(joints.Head)
	rig.set_bone_pose_rotation(joints.Chest, chest * Quaternion.from_euler(torso))
	rig.set_bone_pose_rotation(joints.Head, head * Quaternion.from_euler(-torso * .45))
	rig.force_update_all_bone_transforms()


func build_animations() -> void:
	var library := AnimationLibrary.new()
	var ready := {"Chest":Vector3(-8,0,0), "UpperArm.R":Vector3(-34,0,11),
		"UpperArm.L":Vector3(-34,0,-11), "Forearm.R":Vector3(-35,0,-6), "Forearm.L":Vector3(-35,0,6),
		"Thigh.R":Vector3(-5,0,0), "Thigh.L":Vector3(-5,0,0), "Calf.R":Vector3(10,0,0), "Calf.L":Vector3(10,0,0)}
	var clips := {
		"Model":[[0.0,{}],[1.0,{}]],
		"Ready":[[0.0,ready],[.90,{"Chest":Vector3(-5,0,1),"Head":Vector3(2,0,0)}],[1.8,ready]],
		"Boost":[[0.0,ready],[.34,{"UpperArm.R":Vector3(-153,-32,34),"Forearm.R":Vector3(-40,0,6),"Chest":Vector3(-3,18,-12),"Head":Vector3(-7,-8,0)}],
			[.55,{"UpperArm.R":Vector3(-105,20,14),"Forearm.R":Vector3(-12,0,-5),"Hand.R":Vector3(-45,0,0),"Chest":Vector3(-21,-12,7)}],
			[.72,{"UpperArm.R":Vector3(-52,-8,7),"Hand.R":Vector3(26,0,0)}],[1.3,ready]],
		"Attack":[[0.0,ready],[.39,{"UpperArm.R":Vector3(-116,-51,59),"Forearm.R":Vector3(-75,0,0),"Chest":Vector3(-5,-42,-7),"Head":Vector3(0,-30,0)}],
			[.61,{"UpperArm.R":Vector3(-84,42,-26),"Forearm.R":Vector3(-8,0,-7),"Chest":Vector3(-10,45,9)}],
			[.84,{"UpperArm.R":Vector3(-73,15,-18),"Forearm.R":Vector3(-27,0,0),"Chest":Vector3(-8,22,3)}],[1.4,ready]],
		"Potion":[[0.0,ready],[.40,{"UpperArm.R":Vector3(-47,-12,-25),"Forearm.R":Vector3(-105,-9,-9),"Hand.R":Vector3(-22,0,0),"Head":Vector3(7,15,0)}],
			[.90,{"UpperArm.R":Vector3(-48,-8,-31),"Forearm.R":Vector3(-113,0,-10),"Hand.R":Vector3(-44,0,0),"Head":Vector3(-19,12,1)}],
			[1.17,{"UpperArm.R":Vector3(-39,-8,-23),"Forearm.R":Vector3(-77,0,-5),"Hand.R":Vector3(-15,0,0)}],[1.55,ready]],
		"Rival":[[0.0,ready],[.34,{"Head":Vector3(-3,-68,4),"Neck":Vector3(0,-12,0),"Chest":Vector3(-8,-14,-4)}],
			[.87,{"Head":Vector3(1,-65,5),"Neck":Vector3(0,-12,0),"Chest":Vector3(-9,-14,-4)}],[1.30,ready]],
		"Win":[[0.0,ready],[.40,{"UpperArm.R":Vector3(-146,0,25),"UpperArm.L":Vector3(-140,0,-25),
			"Forearm.R":Vector3(-27,0,0),"Forearm.L":Vector3(-28,0,0),"Head":Vector3(-18,0,0),"Chest":Vector3(8,0,0)}],
			[.67,{"UpperArm.R":Vector3(-164,0,28),"UpperArm.L":Vector3(-148,0,-36),"Forearm.R":Vector3(-15,0,0),
			"Forearm.L":Vector3(-45,0,0),"Head":Vector3(-13,14,-8),"Chest":Vector3(4,9,-4)}],[1.5,ready]],
		"Loss":[[0.0,ready],[.57,{"Chest":Vector3(27,0,5),"Spine":Vector3(14,0,0),"Head":Vector3(31,-9,-4),
			"UpperArm.R":Vector3(-5,0,4),"UpperArm.L":Vector3(-7,0,-6),"Forearm.R":Vector3(-14,0,0),"Forearm.L":Vector3(-20,0,0)}],
			[1.53,{"Chest":Vector3(25,0,5),"Spine":Vector3(13,0,0),"Head":Vector3(34,-10,-4),
			"UpperArm.R":Vector3(-4,0,3),"UpperArm.L":Vector3(-7,0,-7),"Forearm.R":Vector3(-10,0,0),"Forearm.L":Vector3(-16,0,0)}],
			[2.2,ready]],
		"Anger":[[0.0,ready],[.31,{"Chest":Vector3(11,6,-3),"Head":Vector3(11,18,0),"UpperArm.R":Vector3(-50,0,23),
			"Forearm.R":Vector3(-111,0,-23),"UpperArm.L":Vector3(-38,0,-16),"Forearm.L":Vector3(-90,0,17)}],
			[.67,{"Chest":Vector3(-12,-12,-4),"Head":Vector3(-9,2,-7),"UpperArm.R":Vector3(-58,0,23),
			"Forearm.R":Vector3(-116,0,-17),"UpperArm.L":Vector3(-35,0,-17),"Forearm.L":Vector3(-69,0,14)}],[1.30,ready]],
	}
	for key: String in clips:
		var poses: Array = clips[key]
		var braced := use_t_pose and key != "Model"
		if braced and key == "Ready":
			poses = [[0.0, {}], [.45, {}], [.90, {}], [1.35, {}], [1.8, {}]]
		var animation := Animation.new()
		animation.length = poses[-1][0]
		animation.loop_mode = Animation.LOOP_LINEAR
		for bone: String in joints:
			var track := animation.add_track(Animation.TYPE_ROTATION_3D)
			animation.track_set_path(track, NodePath("Skeleton3D:" + bone))
			for pose: Array in poses:
				var base: Vector3 = Vector3.ZERO if key == "Model" else ready.get(bone, Vector3.ZERO)
				var angles: Vector3 = pose[1].get(bone, base)
				var rotation := Quaternion.from_euler(angles * PI / 180.0)
				if use_t_pose and key != "Model":
					rotation = retarget_arm(bone, rotation)
				if braced:
					var brace_angles := {
						"Spine": Vector3(5, 0, 0),
						"Chest": Vector3(9, 0, 2 * sin(float(pose[0]) / animation.length * TAU)),
						"Neck": Vector3(-6, 0, 0), "Head": Vector3(-4, 0, 0),
					}
					if brace_angles.has(bone) and (pose[1] == ready or not pose[1].has(bone)):
						rotation = Quaternion.from_euler(brace_angles[bone] * PI / 180.0)
					elif bone.begins_with("Thigh") or bone.begins_with("Calf") or bone.begins_with("Foot"):
						var stance := brace_leg(bone.right(2), brace_offset(float(pose[0]) / animation.length))
						rotation = stance[bone]
				animation.rotation_track_insert_key(track, pose[0], rotation)
		if use_t_pose:
			var hips := animation.add_track(Animation.TYPE_POSITION_3D)
			animation.track_set_path(hips, NodePath("Skeleton3D:Pelvis"))
			animation.track_set_interpolation_type(hips, Animation.INTERPOLATION_LINEAR)
			for pose: Array in poses:
				var hip_rest: Vector3 = rest_origins.Pelvis
				animation.position_track_insert_key(hips, pose[0], hip_rest + (brace_offset(float(pose[0]) / animation.length) if braced else Vector3.ZERO))
		for control: String in ["Brow.L", "Brow.R", "Mouth"]:
			var track := animation.add_track(Animation.TYPE_POSITION_3D)
			animation.track_set_path(track, NodePath("Skeleton3D:" + control))
			var bone_id: int = joints[control]
			var neutral := rig.get_bone_rest(bone_id).origin
			animation.position_track_insert_key(track, 0, neutral)
			if key in ["Win", "Loss", "Anger"]:
				var expression := Vector3.ZERO
				if control == "Mouth":
					expression.y = 0.004 if key == "Win" else -0.005
				else:
					expression.y = 0.010 if key == "Win" else (-0.006 if key == "Anger" else 0.004)
				animation.position_track_insert_key(track, poses[1][0], neutral + expression)
				animation.position_track_insert_key(track, poses[2][0], neutral + expression)
			animation.position_track_insert_key(track, animation.length, neutral)
		library.add_animation(key, animation)
	player.add_animation_library("", library)


func retarget_arm(bone: String, rotation: Quaternion) -> Quaternion:
	var sign_z := 1.0 if bone.ends_with(".L") else -1.0
	var lower_arm := Quaternion(Vector3.BACK, sign_z * PI / 2.0)
	if bone.begins_with("UpperArm"):
		return rotation * lower_arm
	if bone.begins_with("Forearm") or bone.begins_with("Hand"):
		return lower_arm.inverse() * rotation * lower_arm
	return rotation


func play_clip(clip: String, blend_time := 0.12) -> void:
	for prop: String in props:
		props[prop].visible = prop == clip
	player.play(clip, blend_time)
