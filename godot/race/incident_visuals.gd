extends Node3D
## Frame-driven scenery and pooled presentation effects for protocol 1.2.

const Chariot := preload("res://chariot_fit.gd")
const SetpieceVisuals := preload("res://race/setpiece_visuals.gd")
const WOOD := Color("#6f3b25")
const IRON := Color("#46454b")
const GOLD := Color("#ffbc4c")
const HIDE := Color("#b88d66")
const BURST_COUNT := 6
const BURST_LIFE := 0.42

var frame_stamp := 0
var course: TrackData
var wheel_model: Node3D
var hazards: Dictionary = {}
var debris: Dictionary = {}
var pool: Dictionary = {}
var bursts: Array[Node3D] = []
var burst_index := 0
var materials: Dictionary = {}
var setpiece := SetpieceVisuals.new()
var turnouts: Dictionary = {}
var frame_step := 0


func _ready() -> void:
	add_child(setpiece)
	var puff := QuadMesh.new()
	puff.size = Vector2.ONE
	var gradient := Gradient.new()
	gradient.colors = PackedColorArray([Color("#c49e80b0"), Color("#a8816800")])
	var texture := GradientTexture2D.new()
	texture.gradient = gradient
	texture.fill = GradientTexture2D.FILL_RADIAL
	texture.fill_from = Vector2(0.5, 0.5)
	texture.fill_to = Vector2(1.0, 0.5)
	var dust_material := StandardMaterial3D.new()
	dust_material.albedo_texture = texture
	dust_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	dust_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	dust_material.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	puff.material = dust_material
	for index in BURST_COUNT:
		var burst := Node3D.new()
		burst.name = "IncidentBurst%d" % index
		add_child(burst)
		for chip in 6:
			_box(burst, Vector3(0.045, 0.055, 0.23 - chip * 0.022),
				Vector3.ZERO, GOLD if chip < 2 else WOOD)
		var dust := MeshInstance3D.new()
		dust.name = "ImpactDust"
		dust.mesh = puff
		dust.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		burst.add_child(dust)
		dust.hide()
		burst.hide()


func reset(next_course: TrackData, rim: Node3D) -> void:
	_recycle(hazards)
	_recycle(debris)
	for burst in bursts:
		burst.hide()
	bursts.clear()
	turnouts.clear()
	setpiece.reset(next_course)
	course = next_course
	wheel_model = rim


func bind(frame: Dictionary) -> void:
	frame_stamp += 1
	frame_step = int(frame.step)
	var time := frame_step / 120.0
	setpiece.bind(frame)
	turnouts.clear()
	for racer: Dictionary in frame.racers:
		turnouts[racer.id] = racer
	for hazard: Dictionary in frame.get("hazards", []):
		var kind := String(hazard.kind)
		if kind not in ["animal", "spectator", "load"] or hazard.phase not in ["warn", "live", "down"]:
			continue
		var node := _acquire(hazards, hazard.id, kind + "/" + String(hazard.variant), frame_stamp)
		node.position = Vector3(hazard.x, hazard.y, hazard.z)
		var forward := course.tangent(float(hazard.s) + course.start_s)
		var crossing := float(hazard.vd) if hazard.phase == "live" else -float(hazard.side)
		var direction := Vector3(forward.z, 0, -forward.x) * crossing
		node.rotation.y = atan2(direction.x, direction.z)
		var model := node.get_child(0) as Node3D
		model.position.y = 0.0
		model.rotation = Vector3.ZERO
		for limb: Node3D in model.get_children():
			if limb.name.begins_with("Limb"):
				limb.rotation.x = 0.0
		if hazard.phase == "down":
			model.rotation.x = -PI * 0.5
			model.position.y = 0.25
		elif hazard.phase == "live":
			model.position.y = absf(sin(time * 17.0)) * (0.22 if kind == "animal" else 0.12)
			model.rotation.x = 0.15
			if kind != "load":
				for index in model.get_child_count():
					var part := model.get_child(index) as Node3D
					if part.name.begins_with("Limb"):
						part.rotation.x = sin(time * 17.0 + index * PI) * 0.70
		else:
			model.rotation.z = sin(time * 14.0) * (0.21 if kind == "load" else 0.11)
			if kind == "spectator":
				model.position.y = 0.22 + sin(time * 9.0) * 0.13
		node.get_child(1).visible = hazard.phase == "warn"
	for piece: Dictionary in frame.get("debris", []):
		var kind := String(piece.get("kind", "wheel" if piece.get("wheel", false) else "wreck"))
		if kind not in ["wreck", "wheel", "load", "rubble"]:
			continue
		var station := float(piece.s) + course.start_s
		var lateral := float(piece.d)
		var node := _acquire(debris, piece.id, kind + "/" + String(piece.get("variant", "")), frame_stamp)
		var location := course.position(station) + course.normal(station) * lateral
		location.y = course.road_height(station, lateral)
		var path := course.tangent(station)
		var model := node.get_child(0) as Node3D
		if kind == "wheel":
			var travel := location - node.position
			if node.get_meta("fresh") or absf(float(piece.spin) - float(node.get_meta("spin", piece.spin))) > 2.0:
				node.rotation.y = atan2(path.x, path.z)
			elif travel.length_squared() > 0.000004:
				node.rotation.y = atan2(travel.x, travel.z)
			model.position.y = Chariot.WHEEL_RADIUS
			model.rotation.x = fposmod(float(piece.spin), TAU)
			node.set_meta("spin", piece.spin)
		elif kind == "rubble":
			node.rotation.y = float(piece.spin)
			model.scale = Vector3.ONE * float(piece.r)
			if node.get_meta("fresh"):
				model.position = Vector3.ZERO
				model.rotation = Vector3.ZERO
				model.mesh = setpiece.rock_for(int(piece.id))
		else:
			node.rotation.y = atan2(path.x, path.z) + float(piece.spin)
			model.scale = Vector3.ONE * float(piece.size)
		node.position = location
		node.set_meta("fresh", false)
	_release_missing(hazards, frame_stamp)
	_release_missing(debris, frame_stamp)


func setpiece_event(event: Dictionary, camera_at: Vector3) -> void:
	if event.type == "setpiece.fall":
		setpiece.fall(event, debris, frame_step)
		return
	var racer: Dictionary = turnouts.get(event.get("r"), {})
	if racer.is_empty():
		return
	var at := Vector3(racer.x, racer.y, racer.z) + Vector3.UP * 0.64
	if event.type == "debrisHit":
		at += Vector3(racer.dx, 0.0, racer.dz) * 2.0
	if camera_at.distance_squared_to(at) < 105.0 * 105.0:
		burst_at(at, true)


func burst_at(at: Vector3, dusty := false) -> void:
	var burst := get_node("IncidentBurst%d" % burst_index) as Node3D
	burst_index = (burst_index + 1) % BURST_COUNT
	burst.position = at
	burst.set_meta("age", 0.0)
	burst.get_node("ImpactDust").visible = dusty
	burst.show()
	if not bursts.has(burst):
		bursts.append(burst)
	_update_burst(burst, 0.0)


func advance(delta: float) -> void:
	setpiece.advance(delta)
	for index in range(bursts.size() - 1, -1, -1):
		var burst := bursts[index]
		var age := float(burst.get_meta("age")) + delta
		burst.set_meta("age", age)
		if age >= BURST_LIFE:
			burst.hide()
			bursts.remove_at(index)
		else:
			_update_burst(burst, age)


func _update_burst(burst: Node3D, age: float) -> void:
	for index in 6:
		var chip := burst.get_child(index) as Node3D
		var angle := index * TAU / 6.0
		var direction := Vector3(cos(angle), 0.0, sin(angle))
		chip.position = direction * (0.15 + age * (1.8 + index * 0.42))
		chip.position.y = age * (1.75 + index * 0.19) - 4.2 * age * age
		chip.rotation = Vector3(age * 12.0, angle + age * 7.0, age * 9.0)
		chip.scale = Vector3.ONE * (1.0 - age / BURST_LIFE)
	var dust := burst.get_node("ImpactDust") as MeshInstance3D
	if dust.visible:
		dust.position.y = age * 1.4
		dust.scale = Vector3.ONE * (0.62 + age * 4.8)
		dust.transparency = smoothstep(0.06, BURST_LIFE, age)


func _acquire(active: Dictionary, id: Variant, key: String, step: int) -> Node3D:
	if not active.has(id):
		if not pool.has(key):
			pool[key] = []
		var free_nodes: Array = pool[key]
		var node: Node3D = _build(key) if free_nodes.is_empty() else free_nodes.pop_back()
		node.name = "%s_%s" % [key.get_slice("/", 0), int(id)]
		node.set_meta("fresh", true)
		node.show()
		active[id] = node
	var node: Node3D = active[id]
	node.set_meta("step", step)
	return node


func _release_missing(active: Dictionary, step: int) -> void:
	for id in active.keys():
		var node: Node3D = active[id]
		if node.get_meta("step") != step:
			_release(node)
			active.erase(id)


func _release(node: Node3D) -> void:
	node.hide()
	pool[node.get_meta("key")].append(node)


func _recycle(active: Dictionary) -> void:
	for node in active.values():
		_release(node)
	active.clear()


func _build(key: String) -> Node3D:
	var node := Node3D.new()
	node.set_meta("key", key)
	add_child(node)
	var model := Node3D.new()
	node.add_child(model)
	var kind := key.get_slice("/", 0)
	var variant := key.get_slice("/", 1)
	match kind:
		"animal":
			_animal(model, variant)
		"spectator":
			_box(model, Vector3(0.62, 0.79, 0.34), Vector3(0, 1.22, 0), Color("#c55d36"))
			_ball(model, Vector3(0.42, 0.44, 0.41), Vector3(0, 1.85, 0.04), HIDE)
			for side in [-1.0, 1.0]:
				_box(model, Vector3(0.24, 0.75, 0.28), Vector3(side * 0.18, 0.43, 0), IRON).name = "LimbLeg%s" % (1 if side > 0 else 0)
				_box(model, Vector3(0.19, 0.67, 0.24), Vector3(side * 0.42, 1.19, 0.12), HIDE).name = "LimbArm%s" % (1 if side > 0 else 0)
		"wheel":
			if is_instance_valid(wheel_model):
				model.add_child(wheel_model.get_child(0).duplicate())
			else:
				var rim := _barrel(model, 0.78, 0.23, Vector3.ZERO, WOOD)
				rim.rotation.z = PI * 0.5
		"load":
			_load(model, variant)
		"rubble":
			model.free()
			var rock := MeshInstance3D.new()
			var material := StandardMaterial3D.new()
			material.vertex_color_use_as_albedo = true
			material.roughness = 0.94
			rock.material_override = material
			node.add_child(rock)
		"wreck":
			for index in 3:
				var plank := _box(model, Vector3(0.20, 0.15, 1.26),
					Vector3(index * 0.21 - 0.22, 0.08 + index * 0.055, 0), WOOD)
				plank.rotation.y = index * 0.64 - 0.6
	if kind in ["animal", "spectator", "load"]:
		var marker := _box(node, Vector3(0.30, 0.30, 0.30), Vector3(0, 2.33, 0), GOLD, true)
		marker.rotation.z = PI / 4.0
		marker.hide()
	return node


func _animal(model: Node3D, variant: String) -> void:
	var antlered := variant in ["elk", "deer"]
	var horned := variant in ["goat", "cave goat"]
	var boar := variant == "boar"
	var size_factor := 1.30 if antlered else (0.88 if variant in ["dog", "jackal"] else 1.0)
	model.scale = Vector3.ONE * size_factor
	var coat := IRON if boar else (Color("#947763") if horned else HIDE)
	_ball(model, Vector3(0.73, 0.73, 1.43), Vector3(0, 0.82, 0), coat)
	var shoulder := 1.22 if antlered or horned else 0.92
	_ball(model, Vector3(0.40, 0.65 if antlered else 0.37, 0.44), Vector3(0, shoulder - 0.16, 0.56), coat)
	_ball(model, Vector3(0.41, 0.41, 0.61), Vector3(0, shoulder, 0.78), coat)
	_ball(model, Vector3(0.28, 0.26, 0.41), Vector3(0, shoulder - 0.08, 1.04), WOOD if not boar else HIDE)
	for side in [-1.0, 1.0]:
		for end in [-1.0, 1.0]:
			var limb := _box(model, Vector3(0.15, 0.70, 0.18), Vector3(side * 0.24, 0.37, end * 0.47), coat)
			limb.name = "Limb%d%d" % [int(side > 0), int(end > 0)]
		var ear := _box(model, Vector3(0.13, 0.20, 0.12), Vector3(side * 0.19, shoulder + 0.17, 0.73), coat)
		ear.rotation.z = -side * 0.48
		if antlered or horned:
			var horn := _box(model, Vector3(0.075, 0.43, 0.075), Vector3(side * 0.19, shoulder + 0.35, 0.67), HIDE)
			horn.rotation.z = -side * 0.41
			horn.rotation.x = -0.36
			if antlered:
				var tine := _box(model, Vector3(0.06, 0.29, 0.06), Vector3(side * 0.30, shoulder + 0.43, 0.76), HIDE)
				tine.rotation.x = 0.52
	var tail := _box(model, Vector3(0.12, 0.12, 0.37), Vector3(0, 0.86, -0.78), coat)
	tail.rotation.x = 0.55


func _load(model: Node3D, variant: String) -> void:
	match variant:
		"barrels":
			for index in 2:
				var at := Vector3(index * 0.60 - 0.30, 0.37, 0)
				_barrel(model, 0.33, 0.72, at, WOOD)
				for band in [-0.23, 0.23]:
					_barrel(model, 0.34, 0.058, at + Vector3.UP * band, IRON)
		"hay cart", "ore cart":
			_box(model, Vector3(0.94, 0.35, 1.20), Vector3(0, 0.47, 0), WOOD if variant == "hay cart" else IRON)
			_box(model, Vector3(0.81, 0.43, 1.02), Vector3(0, 0.79, 0), Color("#c9a255") if variant == "hay cart" else Color("#74717e"))
			for side in [-1.0, 1.0]:
				var rim := _barrel(model, 0.28, 0.14, Vector3(side * 0.51, 0.29, 0), IRON)
				rim.rotation.z = PI * 0.5
		_:
			var log_mesh := _barrel(model, 0.27, 1.34, Vector3(0, 0.29, 0), WOOD)
			log_mesh.rotation.x = PI * 0.5
			for side in [-1.0, 1.0]:
				var cut := _barrel(model, 0.245, 0.025, Vector3(0, 0.29, side * 0.675), HIDE)
				cut.rotation.x = PI * 0.5


func _box(root: Node3D, dimensions: Vector3, at: Vector3, tint: Color, glow := false) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = dimensions
	return _mesh(root, mesh, at, tint, glow)


func _ball(root: Node3D, dimensions: Vector3, at: Vector3, tint: Color) -> MeshInstance3D:
	var mesh := SphereMesh.new()
	mesh.radius = 0.5
	mesh.height = 1.0
	mesh.radial_segments = 8
	mesh.rings = 4
	var part := _mesh(root, mesh, at, tint, false)
	part.scale = dimensions
	return part


func _barrel(root: Node3D, radius: float, height: float, at: Vector3, tint: Color) -> MeshInstance3D:
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = 9
	mesh.rings = 0
	return _mesh(root, mesh, at, tint, false)


func _mesh(root: Node3D, mesh: Mesh, at: Vector3, tint: Color, glow: bool) -> MeshInstance3D:
	var key := Vector2i(tint.to_rgba32(), int(glow))
	if not materials.has(key):
		var material := StandardMaterial3D.new()
		material.albedo_color = tint
		material.roughness = 0.91
		if glow:
			material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		materials[key] = material
	var part := MeshInstance3D.new()
	part.mesh = mesh
	part.material_override = materials[key]
	part.position = at
	part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(part)
	return part
