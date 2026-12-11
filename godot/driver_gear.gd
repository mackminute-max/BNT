extends Node3D

const STEEL := Color("#c3cbd7")
const GOLD := Color("#e3ad50")
const WOOD := Color("#9b6440")
const LEATHER := Color("#4d3026")
const SWEAT := Color("#63c4ff")

var props: Dictionary = {}
var probes: Dictionary = {}
var lash_links: Array[MeshInstance3D] = []
var drops: Array[MeshInstance3D] = []
var bolt: Node3D
var flight: MeshInstance3D
var sparks: Array[MeshInstance3D] = []
var flask_material: StandardMaterial3D
var flight_start := Vector3.ZERO
var flight_time := 1.0
var flight_target := 0
var beast_targets := PackedVector3Array([Vector3(-.82, .72, 4.1), Vector3(.82, .72, 4.1)])
var spark_start := Vector3.ZERO
var spark_time := 1.0
var clock := 0.0
var volumes: Array[Transform3D] = []


func _ready() -> void:
	var sword := make_prop("sword", [-.10, 1.49, .065])
	bar(sword, Vector3(0, .055, 0), .31, .046, .046, LEATHER)
	block(sword, Vector3(0, .24, 0), Vector3(.36, .07, .078), GOLD)
	block(sword, Vector3(0, .78, 0), Vector3(.128, 1.0, .052), STEEL)
	bar(sword, Vector3(0, 1.36, 0), .20, 0.0, .068, STEEL)
	var mace := make_prop("mace", [-.12, 1.66, .05])
	bar(mace, Vector3(0, .53, 0), 1.3, .044, .056, WOOD)
	gem(mace, Vector3(0, 1.29, 0), Vector3(.21, .23, .21), STEEL)
	for side: float in [-1, 1]:
		bar(mace, Vector3(side * .225, 1.29, 0), .18, 0.0, .05, STEEL).rotation.z = -side * PI / 2.0
		bar(mace, Vector3(0, 1.29, side * .225), .18, 0.0, .05, STEEL).rotation.x = side * PI / 2.0
	bar(mace, Vector3(0, 1.55, 0), .22, 0.0, .06, STEEL)
	var jav := make_prop("javelin", [-.21, 1.98, .038])
	bar(jav, Vector3(0, .70, 0), 1.82, .031, .043, WOOD)
	bar(jav, Vector3(0, 1.76, 0), .44, 0.0, .071, STEEL)
	make_lance("lance", 5.0)
	make_lance("joust_lance", 8.0)
	var bow := make_prop("crossbow", [-.23, .96, .09])
	block(bow, Vector3(0, .32, 0), Vector3(.10, 1.1, .13), WOOD)
	block(bow, Vector3(0, -.13, -.03), Vector3(.12, .2, .19), LEATHER)
	for side: float in [-1, 1]:
		block(bow, Vector3(side * .235, .68, .02), Vector3(.48, .057, .075), STEEL).rotation.z = -side * .22
		block(bow, Vector3(side * .22, .51, .04), Vector3(.45, .014, .014), GOLD).rotation.z = side * .32
	bolt = Node3D.new()
	bow.add_child(bolt)
	block(bolt, Vector3(0, .76, .08), Vector3(.027, .58, .027), WOOD)
	bar(bolt, Vector3(0, 1.075, .08), .14, 0, .037, STEEL)
	var flask := make_prop("flask", [-.08, .15, .035])
	var bottle := gem(flask, Vector3.ZERO, Vector3(.10, .105, .079), Color("#d56335"))
	flask_material = bottle.material_override
	bar(flask, Vector3(0, .102, 0), .105, .025, .044, GOLD)
	var hammer := make_prop("hammer", [-.09, .50, .064])
	bar(hammer, Vector3(0, .185, 0), .55, .023, .027, WOOD)
	block(hammer, Vector3(0, .43, 0), Vector3(.24, .12, .12), STEEL)
	var whip := make_prop("whip", [-.04, .65, .03])
	bar(whip, Vector3(0, .30, 0), .70, .017, .034, LEATHER)
	for i in 9:
		lash_links.append(bar(self, Vector3.ZERO, 1.0, .010, .014, LEATHER))
	for i in 5:
		drops.append(gem(self, Vector3.ZERO, Vector3(.033, .060, .032), SWEAT))
	flight = gem(self, Vector3.ZERO, Vector3(.085, .10, .075), Color("#df6837"))
	for i in 5:
		sparks.append(gem(self, Vector3.ZERO, Vector3(.025, .055, .025), Color("#ffc464")))


func make_lance(key: String, length: float) -> void:
	var lance := make_prop(key, [-.55, length - .18, .075])
	bar(lance, Vector3(0, length * .5 - .55, 0), length, .048, .083, WOOD)
	bar(lance, Vector3(0, .28, 0), .48, .08, .20, GOLD)
	bar(lance, Vector3(0, length - .42, 0), .62, 0, .091, STEEL)
	var pennant := block(lance, Vector3(0, length - 1.25, .21), Vector3(.055, .59, .42), Color("#993448"))
	lance.set_meta("pennant", pennant)


func set_team_color(primary: Color) -> void:
	for key in ["lance", "joust_lance"]:
		var pennant: MeshInstance3D = props[key].get_meta("pennant")
		pennant.material_override.albedo_color = primary


func make_prop(key: String, hull: Array) -> Node3D:
	var prop := Node3D.new()
	prop.name = key.capitalize().replace(" ", "")
	add_child(prop)
	prop.hide()
	props[key] = prop
	probes[key] = hull
	return prop


func piece(parent: Node3D, mesh: PrimitiveMesh, at: Vector3, color: Color) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.position = at
	var paint := StandardMaterial3D.new()
	paint.albedo_color = color
	paint.roughness = .92
	node.material_override = paint
	parent.add_child(node)
	return node


func block(parent: Node3D, at: Vector3, size: Vector3, color: Color) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	return piece(parent, mesh, at, color)


func bar(parent: Node3D, at: Vector3, length: float, top: float, bottom: float, color: Color) -> MeshInstance3D:
	var mesh := CylinderMesh.new()
	mesh.top_radius = top
	mesh.bottom_radius = bottom
	mesh.height = length
	mesh.radial_segments = 6
	return piece(parent, mesh, at, color)


func gem(parent: Node3D, at: Vector3, radii: Vector3, color: Color) -> MeshInstance3D:
	var mesh := SphereMesh.new()
	mesh.radial_segments = 6
	mesh.rings = 3
	var node := piece(parent, mesh, at, color)
	node.scale = radii * 2.0
	return node


func update_pose(driver: Node3D, sample: Dictionary, aim: Vector3, item_aim: Vector3, dt: float) -> void:
	clock += dt
	var side: float = driver.primary_side
	var strike_hand: Node3D = driver.grip(side)
	var off_hand: Node3D = driver.grip(-side)
	var strike_at: Vector3 = driver.to_local(strike_hand.global_position)
	var off_at: Vector3 = driver.to_local(off_hand.global_position)
	var weapon: String = sample.weapon
	if weapon == "lance" and driver.signals.get("joust", false):
		weapon = "joust_lance"
	var head: Transform3D = driver.rig.get_bone_global_pose(driver.rig.find_bone("Head"))
	var chest: Transform3D = driver.rig.get_bone_global_pose(driver.rig.find_bone("Chest"))
	var hip: Transform3D = driver.rig.get_bone_global_pose(driver.rig.find_bone("Hips"))
	volumes.assign([
		head * Transform3D(Basis.from_scale(Vector3(.139, .202, .151) * driver.proportions),
			Vector3(0, .11, .018) * driver.proportions),
		chest * Transform3D(Basis.from_scale(Vector3(.205 * driver.fit.width, .252, .139) * driver.proportions),
			Vector3(0, -.035, .008) * driver.proportions),
		hip * Transform3D(Basis.from_scale(Vector3(.190 * driver.fit.width, .194, .133) * driver.proportions),
			Vector3(0, .07, 0) * driver.proportions)])
	for key in props:
		props[key].visible = key == weapon or key == sample.prop or (key == "whip" and sample.whip)
	if not weapon.is_empty():
		var at := strike_at + Vector3(0, .015, .04)
		var clear := clear_direction(at, aim, side, weapon)
		attach_aimed(driver, props[weapon], strike_hand, at, clear)
	bolt.visible = driver.signals.get("ammo", 1) > 0 and driver.signals.get("shot", -1.0) < 0.0 and driver.signals.get("reload", -1.0) < 0.0
	if not String(sample.prop).is_empty():
		flask_material.albedo_color = Color.from_string(str(sample.prop_color), Color("#e89737"))
		attach_aimed(driver, props[sample.prop], strike_hand, strike_at + Vector3(0, 0, .042), item_aim)
	var lash: float = sample.lash
	var whip_direction := Vector3(side * .15, .85, -.5).lerp(Vector3(0, .35, 1), lash).normalized()
	if sample.whip:
		attach_aimed(driver, props.whip, off_hand, off_at, whip_direction)
	var tip := off_at + whip_direction * .65
	var end := (tip + Vector3(-side * .2, -1.1, -.5)).lerp(Vector3(-side * .3, .7, 4.2), lash)
	var control := (tip + Vector3(0, -.1, -.4)).lerp((tip + end) * .5 + Vector3.UP * .8, lash)
	var previous := tip
	for i in lash_links.size():
		var t := float(i + 1) / lash_links.size()
		var next := tip.lerp(control, t).lerp(control.lerp(end, t), t)
		next.x -= side * sin(clock * 9.0 + t * 5.0) * .05 * t * (1.0 - lash)
		var link := lash_links[i]
		link.visible = sample.whip
		link.position = (previous + next) * .5
		link.basis = Basis(Quaternion(Vector3.UP, (next - previous).normalized())).scaled_local(Vector3(1, previous.distance_to(next), 1))
		previous = next
	for i in drops.size():
		var cycle := fposmod(clock * (1.8 + i * .16) + i * .23, 1.0)
		var s := -side if i % 2 == 0 else side
		drops[i].visible = sample.fear > .3 and cycle < float(sample.fear) * .8
		drops[i].position = head.origin + Vector3(s * (.13 + cycle * .45), .17 + cycle * .55 - cycle * cycle, .12 + i * .04)
	flight_time += dt
	if sample.thrown:
		flight_start = driver.to_global(strike_at)
		flight_time = 0.0
		flight_target = clampi(int(sample.prop_target), 0, beast_targets.size() - 1)
		flight.material_override.albedo_color = Color.from_string(str(sample.prop_color), Color("#e89737"))
	var travel := clampf(flight_time / .4, 0, 1)
	flight.visible = travel < 1.0 and sample.whip
	flight.global_position = flight_start.lerp(driver.to_global(beast_targets[flight_target]), travel) + Vector3.UP * sin(travel * PI) * 1.2
	flight.rotate_x(dt * 14.0)
	spark_time += dt
	if sample.blow:
		spark_start = strike_at + item_aim * .43
		spark_time = 0.0
	for i in sparks.size():
		sparks[i].visible = spark_time < .23 and sample.whip
		sparks[i].position = spark_start + Vector3(side * sin(i * 2.1), .65, cos(i * 2.1)) * minf(spark_time, .23) * 1.8


func attach_aimed(driver: Node3D, prop: Node3D, socket: Node3D, point: Vector3, direction: Vector3) -> void:
	if prop.get_parent() != socket:
		prop.reparent(socket, false)
	var up := direction.normalized()
	var face := Vector3(0, 0, 1) if absf(up.z) < .92 else Vector3.UP
	var right := up.cross(face).normalized()
	var aimed := Transform3D(Basis(right, up, right.cross(up)), point)
	prop.global_transform = driver.global_transform * aimed


func clearance(at: Vector3, direction: Vector3, key: String) -> float:
	var hull: Array = probes[key]
	var least := INF
	for volume in volumes:
		var inv := volume.affine_inverse()
		var start := inv * at
		var ray := inv.basis * direction
		var t := clampf(-start.dot(ray) / ray.length_squared(), hull[0], hull[1])
		least = minf(least, (start + ray * t).length())
		# Wide heads and the crossbow prod sit away from the centerline.
		var wide_at := 0.68 if key == "crossbow" else (1.29 if key == "mace" else .24)
		var width := .43 if key == "crossbow" else (.23 if key == "mace" else (.17 if key == "sword" else 0.0))
		if width > 0.0:
			var lateral := direction.cross(Vector3.UP if absf(direction.z) >= .92 else Vector3(0, 0, 1)).normalized()
			var center := start + ray * wide_at
			var spread := inv.basis * lateral
			var closest := clampf(-center.dot(spread) / spread.length_squared(), -width, width)
			least = minf(least, (center + spread * closest).length())
	return least


func clear_direction(at: Vector3, direction: Vector3, side: float, key: String) -> Vector3:
	var score := clearance(at, direction, key)
	if score >= 1.09:
		return direction
	var best := direction
	for step in range(1, 11):
		var k := step * .10
		for bias: Vector3 in [Vector3(0, .22, 1), Vector3(side * .72, .2, 1), Vector3(side, .4, .22), Vector3(0, -.7, 1)]:
			var candidate := direction.lerp(bias.normalized(), k).normalized()
			var value := clearance(at, candidate, key)
			if value >= 1.09:
				return candidate
			if value > score:
				best = candidate
				score = value
	return best
