extends Node3D
## A neutral deck and reins shared by the live preview and the contact sheets.

var lines: Array[MeshInstance3D] = []


func build(driver: Node3D) -> void:
	var gear = driver.gear
	gear.block(self, Vector3(0, -.06, 0), Vector3(1.46, .12, 1.3), Color("#5b5352"))
	var rail_height: float = (driver.fit.shoulder.y - .39) * driver.proportions.y
	var rail_z: float = .33 * driver.proportions.x
	var rail_color := Color("#846652")
	gear.block(self, Vector3(0, rail_height, rail_z), Vector3(.98, .041, .05), rail_color)
	for side: float in [-1.0, 1.0]:
		gear.block(self, Vector3(side * .46, rail_height * .5, rail_z), Vector3(.045, rail_height, .042), rail_color)
		var line: MeshInstance3D = gear.bar(self, Vector3.ZERO, 1.0, .011, .011, Color("#ad805b"))
		lines.append(line)
	update_reins(driver)


func update_reins(driver: Node3D) -> void:
	var hand: Node3D = driver.grip(-driver.primary_side)
	var start := to_local(hand.global_position)
	for i in lines.size():
		var end := Vector3((float(i) * 2.0 - 1.0) * .52, .53, 1.35)
		var span := end - start
		lines[i].position = (start + end) * .5
		lines[i].basis = Basis(Quaternion(Vector3.UP, span.normalized())).scaled_local(Vector3(1, span.length(), 1))
		lines[i].visible = driver.output.whip
