extends Node3D
## Grounded, low-poly scenery prototypes. Front is local +Z.

var colors: Dictionary
var banner: Color
var trim: Color
var stone: Color
var foliage: Color
var wood := Color("#53332c")
var ink := Color("#29232a")
var materials: Dictionary


func build(id: String, category: String, model: String, kit: Dictionary, variant: int) -> void:
	colors = kit.colors
	banner = Color(colors.banners[0])
	trim = Color(colors.banners[1])
	stone = Color(colors.stone)
	foliage = Color(colors.foliage).darkened(0.16)
	match model:
		"timber_gate":
			box(Vector3(2.7, 0.62, 2.5), Vector3(0, 0.31, 0), stone)
			for x in [-0.8, 0.8]:
				beam(Vector3(x, 0.15, 0), Vector3(x, 5.8, 0), 0.49, wood)
				beam(Vector3(x, 3.2, 0), Vector3(-x, 5.15, 0), 0.18, wood.lightened(0.19))
			box(Vector3(3.8, 0.47, 1.05), Vector3(0, 5.65, 0), wood)
			gable(3.6, 1.55, 0.9, 5.8, ink)
			flag(1.25, 2.9, 0.3, 4.97)
			return
		"stilt_hall":
			for x in [-4.9, 0.0, 4.9]:
				for z in [-2.45, 2.45]:
					box(Vector3(0.9, 0.42, 0.9), Vector3(x, 0.21, z), stone)
					beam(Vector3(x, 0.25, z), Vector3(x, 3.0, z), 0.43, wood)
					beam(Vector3(x, 0.65, z), Vector3(x + (1.7 if x < 1.0 else -1.7), 2.9, z), 0.19, wood)
			timber(12.0, 6.4, 3.4, 2.9, Color("#947650"), Color("#384850"))
			for step in 7:
				box(Vector3(2.05, 0.24, 0.58), Vector3(0, 0.33 + step * 0.37, 6.55 - step * 0.48), wood)
			flag(0.93, 2.2, 3.7, 6.8)
			return
		"verge_post":
			var post_height := 1.48 if variant else 0.9
			box(Vector3(0.32, post_height, 0.32), Vector3.UP * post_height * 0.5, wood)
			box(Vector3(0.36, 0.28, 0.36), Vector3.UP * (post_height - 0.19), trim)
			if variant:
				box(Vector3(0.81, 0.41, 0.16), Vector3(0, 1.26, 0.19), banner.lightened(0.22))
			return
		"fence":
			for x in [-2.1, 2.1]:
				box(Vector3(0.23, 1.28, 0.26), Vector3(x, 0.64, 0), wood)
			for y in [0.51, 1.03]:
				box(Vector3(4.55, 0.16, 0.17), Vector3(0, y, 0), wood.lightened(0.14))
			return
		"stand":
			stand(kit.prestige, kit.density)
			return
		"crowd":
			var width: float = [10.4, 16.2, 22.8, 14.4, 9.4, 13.2][variant % 6]
			var seats := maxi(4, floori(width / 1.22) - 1)
			for row in 5:
				for seat in seats:
					if (seat * 7 + row * 3) % 13 < 2:
						continue
					var at := Vector3((seat - (seats-1)*.5) * 1.2, 1.0 + row * 0.59, 2.6 - row * 1.12)
					pillar(0.29, 0.34, 0.43, at, Color(colors.banners[(seat + row * 2) % 4]), 5)
					pillar(0.15, 0.17, 0.24, at + Vector3.UP * 0.32, Color("#bf8b62").darkened((seat % 4) * 0.13), 6)
			return
		"oak", "palm", "cypress":
			tree(model)
			return
		"hill":
			var rock := Color(colors.hills[variant % 3])
			if kit.cavern:
				# The ledge grows from the wall and carries the dark ceiling masses.
				pillar(18, 23, 22, Vector3.UP * 11.0, rock, 6)
				pillar(22, 18, 14, Vector3.UP * 28.0, rock.darkened(0.25), 6)
				pillar(9, 22, 10, Vector3.UP * 40.0, rock.darkened(0.17), 6)
			else:
				var height := 20.0 + variant * 5.0
				var flat: bool = kit.biome in ["plains", "steppe", "coast"]
				pillar(10.0 if flat else 1.7, 25, height, Vector3.UP * height * 0.48, rock, 5 + variant)
				if variant == 0:
					pillar(1.8, 17.0, height * 0.83, Vector3(17, height * 0.38, -6), rock.darkened(0.09), 5)
			return

	match category:
		"building": building(id, kit.nation)
		"vegetation":
			if id == "vg_cavfungi":
				for i in 3:
					var x := (i - 1) * 0.62
					var h := 0.57 + i * 0.24
					pillar(0.11, 0.16, h, Vector3(x, h * 0.5, -0.3 * (i % 2)), Color("#a36d7f"), 5)
					pillar(0.19, 0.41, 0.23, Vector3(x, h, -0.3 * (i % 2)), Color("#a782d3"), 6, true)
			else:
				tree("snowpine" if "snowpine" in id else "shrub" if "shrub" in id or "tree" not in id else "olive")
		"rock/terrain feature":
			var height := 6.4 if id == "rk_stalag" else 3.2 if id == "rk_standing" else 1.8
			pillar(0.1 if id == "rk_stalag" else 0.66, 1.55, height, Vector3.UP * height * 0.48, stone.darkened(0.23), 5)
		"crowd/banner", "trackside structure":
			if id == "ts_gantry":
				pillar(0.48, 0.72, 4.9, Vector3.UP * 2.45, stone, 5)
				box(Vector3(1.65, 0.24, 1.2), Vector3.UP * 4.86, trim)
			else:
				pillar(0.1, 0.16, 5.1, Vector3.UP * 2.55, wood, 6)
			flag(1.28, 2.35, 0.46, 4.42)
		"terrain material":
			pillar(5.3, 5.5, 0.26, Vector3.UP * 0.13, Color("#62a6b6"), 12)
		_: prop(id)


func building(id: String, nation: String) -> void:
	var wide := id.contains("hall") or id.contains("town") or id.contains("grand") or id.contains("palace")
	var w := 13.0 if wide else 8.2
	var d := 7.4 if wide else 5.7
	var h := 6.3 if wide else 4.2
	if id == "field":
		var crop_colors: Array = colors.crops
		box(Vector3(13.3, 0.26, 6.2), Vector3.UP * 0.13, Color("#62492f"))
		for i in 8:
			var color := Color(crop_colors[i % crop_colors.size()]) if not crop_colors.is_empty() else foliage
			box(Vector3(12.7, 0.22 + 0.16 * (i % 3), 0.52), Vector3(0, 0.34, (i - 3.5) * 0.74), color)
		return
	if "lava" in id or "crystal" in id:
		var fire := "lava" in id
		pillar(4.7, 5.1, 0.45, Vector3.UP * 0.15, Color("#fb6527" if fire else "#584763"), 9, fire)
		for i in 6:
			var a := i * TAU / 6.0
			pillar(0.08, 0.52, 1.6 + (i % 3) * 0.8, Vector3(cos(a) * 2.8, 1.0, sin(a) * 2.8),
				Color("#fdad36" if fire else "#55d8db"), 5, true)
		return
	if id == "windmill":
		pillar(1.55, 2.62, 6.6, Vector3.UP * 3.3, stone, 8)
		pillar(0.08, 2.38, 2.8, Vector3.UP * 7.45, wood, 8)
		var hub := Vector3(0, 5.55, 2.3)
		for i in 4:
			var a := i * TAU / 4.0 + 0.62
			var heading := Vector3(cos(a), sin(a), 0)
			beam(hub, hub + heading * 3.9, 0.23, wood)
			var sail := box(Vector3(2.5, 0.78, 0.11), hub + heading * 2.55, Color("#e7cb8a"))
			sail.rotation.z = a
		return
	if id == "lighthouse":
		pillar(1.06, 1.96, 9.5, Vector3.UP * 4.75, stone, 9)
		pillar(1.38, 1.22, 1.30, Vector3.UP * 9.7, Color("#e6a45a"), 9, true)
		pillar(0.1, 1.62, 1.5, Vector3.UP * 11.0, banner, 9)
		return
	if id == "vm_aqueduct" or id == "ih_viaduct":
		for i in 4:
			var x := (i - 1.5) * 4.6
			box(Vector3(1.26, 6.3, 2.15), Vector3(x, 3.15, 0), stone.darkened(0.11))
			box(Vector3(2.7, 1.3, 2.15), Vector3(x, 5.6, 0), stone)
		box(Vector3(15.1, 1.0, 2.6), Vector3.UP * 6.6, stone)
		return
	if id == "nr_tower" or id == "kt_tower":
		for x in [-1.85, 1.85]:
			for z in [-1.55, 1.55]:
				beam(Vector3(x, 0, z), Vector3(x * 0.78, 8.0, z * 0.8), 0.39, wood)
			beam(Vector3(x, 2.5, 1.55), Vector3(-x, 6.5, 1.4), 0.20, wood)
		timber(3.4, 3.3, 2.1, 7.0, stone, ink)
		flag(0.92, 2.15, 1.63, 8.2)
		return
	if "tower" in id or "obelisk" in id or id in ["kt_totem", "vm_watch", "ih_pillar"]:
		pillar(1.35, 2.3, 12.0, Vector3.UP * 6.0, stone, 5 if nation == "N6" else 8)
		pillar(0.2, 2.55, 2.7, Vector3.UP * 13.0, banner.darkened(0.17), 5)
		flag(1.05, 2.75, 1.76, 10.5)
		return
	if id.begins_with("cv_") or nation == "N4":
		box(Vector3(w, h, d), Vector3.UP * h * 0.5, stone.darkened(0.12))
		for i in 3:
			var x := (i - 1) * w * 0.31
			box(Vector3(1.65, h * 0.66, 0.13), Vector3(x, h * 0.33, d * 0.5), ink)
			box(Vector3(0.30, 0.43, 0.24), Vector3(x + 0.9, h * 0.56, d * 0.5 + 0.14), Color("#f5a05b"), true)
		box(Vector3(w + 0.7, 0.45, d + 0.6), Vector3.UP * h, stone)
	elif nation == "N6":
		pillar(w * 0.45, w * 0.53, h * 0.58, Vector3.UP * (h * 0.28), Color("#ab7953"), 10)
		pillar(0.62, w * 0.47, h * 0.72, Vector3.UP * (h * 0.89), banner.lightened(0.24), 10)
		box(Vector3(1.55, 2.12, 0.60), Vector3(0, 1.06, w * 0.49), ink)
	elif nation == "N5" or nation == "N7" or nation == "N8":
		box(Vector3(w + 0.5, 0.5, d + 0.7), Vector3.UP * 0.25, stone.darkened(0.22))
		box(Vector3(w - 0.5, h - 0.45, d - 1.1), Vector3(0, h * 0.5, -0.34), stone)
		for i in 5:
			var x := (i - 2) * w * 0.21
			box(Vector3(0.82, 2.6, 0.06), Vector3(x, 1.85, d * 0.5 - 0.87), ink)
			pillar(0.23, 0.36, h, Vector3(x, h * 0.5, d * 0.5), stone.lightened(0.13), 8)
		box(Vector3(w, 0.55, d + 0.5), Vector3.UP * h, stone.lightened(0.15))
		if nation == "N8":
			pillar(w * 0.20, w * 0.31, 0.9, Vector3.UP * (h + 0.7), Color("#4b9290"), 10)
			pillar(0.22, w * 0.20, 1.7, Vector3.UP * (h + 2.0), Color("#69a6a0"), 10)
		elif "ziggurat" in id or id.begins_with("sp_"):
			for tier in 3:
				box(Vector3(w - tier * 2.3, 1.0, d - tier * 1.3), Vector3.UP * (h + 0.8 + tier), stone.darkened(tier * 0.08))
		else:
			gable(w + 0.65, d + 0.65, 1.65, h + 0.26, Color("#b65c3c"))
		flag(1.12, 2.14, d * 0.5 + 0.28, h - 0.15)
	else:
		var roof := Color("#423b3e" if nation == "N1" else "#4b627d" if nation == "N2" else "#bc8051")
		timber(w, d, h, 0.52, stone.lightened(0.15), roof)


func timber(w: float, d: float, h: float, floor_y: float, wall: Color, roof: Color) -> void:
	box(Vector3(w, h, d), Vector3.UP * (floor_y + h * 0.5), wall)
	box(Vector3(w + 0.25, 0.4, d + 0.24), Vector3.UP * floor_y, wood)
	gable(w + 0.8, d + 0.8, h * 0.79, floor_y + h, roof)
	for x in [-w * 0.48, -w * 0.25, w * 0.25, w * 0.48]:
		box(Vector3(0.17, h, 0.17), Vector3(x, floor_y + h * 0.5, d * 0.5), wood)
	box(Vector3(w, 0.19, 0.21), Vector3(0, floor_y + h * 0.88, d * 0.5), wood)
	box(Vector3(1.35, h * 0.69, 0.12), Vector3(0, floor_y + h * 0.345, d * 0.5 + 0.09), ink)


func stand(prestige: bool, density: String) -> void:
	var base := stone if prestige else wood
	for row in 5:
		box(Vector3(18.3, 0.65 + row * 0.59, 1.16), Vector3(0, (0.65 + row * 0.59) * 0.5,
			2.6 - row * 1.12), base.lightened(row * 0.043))
	box(Vector3(18.7, 0.54, 0.22), Vector3(0, 0.91, 3.29), banner)
	if density != "wild" or prestige:
		for x in [-9.05, -4.5, 4.5, 9.05]:
			box(Vector3(0.42, 6.4, 0.44), Vector3(x, 3.2, -2.55), base)
		box(Vector3(19.1, 0.4, 3.1), Vector3(0, 6.3, -1.5), stone if prestige else Color(colors.awning[0]))
		box(Vector3(19.2, 0.24, 0.18), Vector3(0, 6.19, 0.07), trim)


func tree(kind: String) -> void:
	var height := 7.4 if kind == "palm" or kind == "cypress" else 5.7
	if kind == "shrub":
		height = 1.7
	var top := Vector3(0.48 if kind == "palm" else 0.0, height * 0.81, 0)
	beam(Vector3.ZERO, top, 0.23 if kind == "shrub" else 0.39, wood)
	match kind:
		"palm":
			for i in 7:
				var a := i * TAU / 7.0
				var out := Vector3(cos(a), 0, sin(a))
				beam(top, top + out * 1.42 + Vector3.UP * 0.43, 0.47, foliage.lightened(0.13))
				beam(top + out * 1.42 + Vector3.UP * 0.43, top + out * 2.8 + Vector3.DOWN * 0.48, 0.3, foliage)
		"cypress", "snowpine":
			for i in 3:
				var col := Color("#d0dce3") if kind == "snowpine" and i == 2 else foliage
				pillar(0.08, (1.62 - i * 0.31) if kind == "snowpine" else (0.98 - i * 0.18),
					height * 0.53, Vector3.UP * height * (0.43 + i * 0.15), col, 7)
		_:
			for i in 4:
				var a := i * TAU / 4.0
				var crown := Vector3(cos(a), 0, sin(a)) * height * 0.18 + top
				pillar(height * 0.16, height * 0.24, height * 0.36, crown, foliage.lightened(i * 0.06), 6)


func prop(id: String) -> void:
	if id in ["pr_barrel", "pr_amphora", "pr_planter", "pr_well"]:
		pillar(0.53, 0.69, 1.08, Vector3.UP * 0.54, Color("#a75c3e"), 8)
		pillar(0.56, 0.56, 0.12, Vector3.UP * 0.91, ink, 8)
	elif id == "pr_sunflag":
		pillar(0.11, 0.16, 4.0, Vector3.UP * 2.0, wood, 7)
		flag(1.3, 2.3, 0.18, 3.95)
	else:
		var color := Color("#b99c56") if "hay" in id else stone.lerp(wood, 0.55)
		box(Vector3(1.62, 0.68, 1.18), Vector3.UP * 0.34, color)
		box(Vector3(1.56, 0.13, 1.21), Vector3.UP * 0.62, color.lightened(0.18))


func flag(w: float, h: float, z: float, top: float) -> void:
	box(Vector3(w, h, 0.11), Vector3(0, top - h * 0.5, z), banner)
	box(Vector3(w, h * 0.115, 0.15), Vector3(0, top - h * 0.87, z), trim)


func gable(w: float, d: float, h: float, y: float, color: Color) -> void:
	for side: float in [-1, 1]:
		var roof := box(Vector3(sqrt(w * w * 0.25 + h * h), 0.23, d),
			Vector3(side * w * 0.25, y + h * 0.5, 0), color.lightened(0.09 if side < 0 else 0.0))
		roof.rotation.z = -side * atan2(h, w * 0.5)
		# A triangular prism closes the gable ends beneath the roof planes.
		var panel := PrismMesh.new()
		panel.size = Vector3(w * 0.94, h * 0.96, 0.15)
		piece(panel, Vector3(0, y + h * 0.48, side * (d * 0.5 - 0.16)), color.darkened(0.15))


func beam(a: Vector3, b: Vector3, width: float, color: Color) -> void:
	var piece_node := box(Vector3(width, a.distance_to(b), width), (a + b) * 0.5, color)
	var direction := (b - a).normalized()
	piece_node.basis = Basis(Quaternion(Vector3.UP, direction))


func box(size_: Vector3, at: Vector3, color: Color, glow := false) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size_
	return piece(mesh, at, color, glow)


func pillar(top: float, bottom: float, height: float, at: Vector3, color: Color,
		sides: int, glow := false) -> void:
	var mesh := CylinderMesh.new()
	mesh.top_radius = top
	mesh.bottom_radius = bottom
	mesh.height = height
	mesh.radial_segments = sides
	mesh.rings = 0
	piece(mesh, at, color, glow)


func piece(mesh: PrimitiveMesh, at: Vector3, color: Color, glow := false) -> MeshInstance3D:
	var key := [color, glow]
	if not materials.has(key):
		var paint := StandardMaterial3D.new()
		paint.albedo_color = color
		paint.roughness = 1.0
		paint.metallic_specular = 0.0
		if glow:
			paint.emission_enabled = true
			paint.emission = color
			paint.emission_energy_multiplier = 0.43
		materials[key] = paint
	mesh.material = materials[key]
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.position = at
	add_child(node)
	return node
