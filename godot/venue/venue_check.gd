extends SceneTree

const Assets := preload("res://venue/venue_assets.gd")
const MATRIX := ["short-oval", "st-crossed-bridges", "st-crosstown-dirt", "hill-rally"]
var failures := 0
var seen: Dictionary
var placed_models: Dictionary
var placed_placeholders: Dictionary
var placed_exports: Dictionary
var heaviest: Dictionary
var total := 0


func _initialize() -> void:
	call_deferred("_check")


func _check() -> void:
	var catalog: Array = JSON.parse_string(FileAccess.get_file_as_string("res://data/tracks/index.json"))
	var keys := VenueKit.keys()
	if "--chase-budget" in OS.get_cmdline_user_args():
		_check_chase_budget(keys)
		return
	if "--triangle-budget" in OS.get_cmdline_user_args():
		_check_triangle_budget(catalog, keys)
		return
	keys.remove_at(keys.find("classic"))
	_expect(keys.size() == 30, "Expected 30 named kits")
	_expect(catalog.size() == 36, "Expected 36 tracks")
	for key in keys:
		var kit := VenueKit.get_kit(key)
		for id in kit.asset_ids():
			_expect(Assets.inventory.has(id), "%s has unknown inventory ID %s" % [key, id])
	for item in catalog:
		var course := TrackData.from_file("res://data/tracks/%s.json" % item.id)
		if not _expect(course != null, "Cannot read track " + str(item.id)):
			continue
		var choices := keys if item.id in MATRIX else PackedStringArray([keys[total % keys.size()]])
		var builder := TrackBuilder.new()
		for key in choices:
			var kit := VenueKit.get_kit(key)
			var track_mesh := builder.build(course, kit.track_settings())
			_check_pair(course, builder, kit)
			track_mesh.free()
	_check_overrides()
	_check_registry()
	_check_export_imports()
	var models := placed_models.keys()
	var placeholders := placed_placeholders.keys()
	models.sort()
	placeholders.sort()
	print("Models: ", ", ".join(models))
	print("Placeholders: ", ", ".join(placeholders))
	print("%d venue/course builds, %d asset IDs placed, %d failures" % [total, seen.size(), failures])
	quit(int(failures != 0))


func _check_pair(course: TrackData, builder: TrackBuilder, kit: VenueKit) -> void:
	var start := Time.get_ticks_usec()
	var first := _dress(course, builder, kit, 917, {}, true)
	var elapsed := (Time.get_ticks_usec() - start) / 1000.0
	var repeat := _dress(course, builder, kit, 917)
	var changed := _dress(course, builder, kit, 918)
	var label := "%s / %s" % [course.id, kit.data.key]
	_expect(first.records.size() >= 8, label + " has too few instances")
	_expect(first.records == repeat.records, label + " is nondeterministic")
	_expect(first.records != changed.records, label + " ignores the seed")
	_expect(not first.find_children("*", "MultiMeshInstance3D", true, false).is_empty(), label + " has no batches")
	var assets := Assets.new(first, kit)
	var collision_by_key: Dictionary
	for body: StaticBody3D in first.find_children("*", "StaticBody3D", true, false):
		var key: String = body.get_meta("venue_record", "")
		_expect(not key.is_empty() and not collision_by_key.has(key), label + " has unexpected collision")
		collision_by_key[key] = body.get_child_count()
	var logical_keys: Dictionary
	for row in first.records:
		var p: Vector3 = row.position
		_expect(Assets.inventory.has(row.asset), label + " has unknown asset " + str(row.asset))
		_expect(not logical_keys.has(row.key), label + " has duplicate key " + str(row.key))
		_expect(p.is_finite() and row.radius > 0.0 and row.height > 0.0, label + " has invalid bounds")
		if row.get("track_structure", false):
			_expect(row.asset in ["ts_bridge_timber", "ts_tunnel"],
				label + " unexpected course structure: " + str(row.key))
		else:
			_expect(builder.scenery_clear(Vector2(p.x, p.z), row.radius, VenueDressing.CAMERA_MARGIN),
				label + " footprint violates the road, chase lane or bridge: " + str(row.key))
		logical_keys[row.key] = true
		_expect(collision_by_key.get(row.key, 0) == assets.prototype(row.asset, row.variant).boxes.size(),
			label + " has incomplete collision for " + str(row.key))
		seen[row.asset] = true
		if row.placeholder:
			placed_placeholders[row.asset] = true
		else:
			placed_models[row.asset] = true
	_expect(first.rejected_overrides.is_empty(), label + " has invalid saved overrides")
	print("%s  %3d instances  %7.2f ms" % [label, first.records.size(), elapsed])
	first.free()
	repeat.free()
	changed.free()
	total += 1


func _check_overrides() -> void:
	var course := TrackData.from_file("res://data/tracks/short-oval.json")
	var packet := VenueKit.read_json("res://data/tracks/short-oval.json")
	packet.erase("id")
	packet.erase("venueStyle")
	packet["venue"] = "N5"
	packet["setting"] = "purban"
	var adapted := TrackData.from_packet(packet)
	_expect(adapted.venue_key == "N5-purban" and adapted.id == course.id, "Venue packet fields or legacy track ID failed")
	packet["venueStyle"] = "N4/cwild"
	_expect(TrackData.from_packet(packet).venue_key == "N4-cwild", "Explicit venue style precedence failed")
	var kit := VenueKit.get_kit("N1-rural")
	var builder := TrackBuilder.new()
	builder.build(course, kit.track_settings()).free()
	var base := _dress(course, builder, kit, 917)
	var row: Dictionary = base.records[0]
	var cart_index := base.records.find_custom(func(record: Dictionary) -> bool: return record.asset == "pr_cart")
	if not _expect(cart_index >= 0, "Override fixture has no safe cart placement"):
		base.free()
		return
	var p: Vector3 = row.position
	var cart: Vector3 = base.records[cart_index].position
	var deleted: String = base.records[1].key
	var override := {"format": "bnt-venue-overrides", "version": 1, "track": course.id,
		"style": kit.data.key, "operations": [
			{"op": "delete", "key": deleted},
			{"op": "move", "key": row.key, "position": [p.x, p.y, p.z], "yaw_degrees": 30},
			{"op": "add", "key": "authored", "asset": "pr_cart", "position": [cart.x, cart.y, cart.z]},
			{"op": "add", "key": "intrusion", "asset": "pr_cart", "position":
				[course.start.x, course.start.y, course.start.z]},
		]}
	var edited := _dress(course, builder, kit, 917, override)
	var rows: Dictionary
	for record in edited.records:
		rows[record.key] = record
	_expect(rows.has("authored") and not rows.has(deleted) and rows.has(row.key), "Override add/delete failed")
	_expect(is_equal_approx(rows[row.key].yaw, PI / 6.0), "Override move failed")
	_expect(edited.rejected_overrides.size() == 1 and not rows.has("intrusion"), "Override keep-out failed")
	_expect(VenueKit.get_kit("unknown") == VenueKit.get_kit("classic"), "Fallback failed")
	base.free()
	edited.free()


func _check_registry() -> void:
	var host := Node3D.new()
	root.add_child(host)
	var assets := Assets.new(host, VenueKit.get_kit("N1-rural"))
	for id in Assets.registry:
		_expect(Assets.inventory.has(id), "Unknown registry asset " + id)
		var spec: Dictionary = Assets.registry[id]
		if spec.has("tile"):
			continue
		for variant in maxi(1, spec.get("scenes", []).size()):
			var slot := variant + 1 if id == "nr_gate" else variant
			var model := assets.prototype(id, slot)
			_expect(not model.is_empty() and not model.get("placeholder", true), "Registry failed for " + id)
	host.free()


func _check_export_imports() -> void:
	var index := FileAccess.open("res://assets/venue-glb/index.csv", FileAccess.READ)
	if not _expect(index != null, "Missing venue GLB index"):
		return
	index.get_csv_line()
	var count := 0
	while not index.eof_reached():
		var row := index.get_csv_line()
		if row.size() != 5:
			continue
		var scene := load("res://assets/venue-glb/" + row[4]) as PackedScene
		if not _expect(scene != null, "Missing imported scene " + row[4]):
			continue
		var model := scene.instantiate()
		var meshes := model.find_children("*", "MeshInstance3D", true, false)
		if model is MeshInstance3D:
			meshes.push_front(model)
		if _expect(meshes.size() == 1, "Expected one combined mesh for " + row[4]):
			var mesh: ArrayMesh = meshes[0].mesh
			_expect(Assets.triangle_count(mesh) == int(row[3]), "Triangle count changed for " + row[4])
			for surface in mesh.get_surface_count():
				var paint := mesh.surface_get_material(surface) as StandardMaterial3D
				_expect(paint != null and paint.vertex_color_use_as_albedo and not paint.vertex_color_is_srgb
					and paint.diffuse_mode == BaseMaterial3D.DIFFUSE_TOON, "Vertex paint material missing for " + row[4])
				var colors: PackedColorArray = mesh.surface_get_arrays(surface)[Mesh.ARRAY_COLOR]
				_expect(not colors.is_empty(), "COLOR_0 missing for " + row[4])
		model.free()
		count += 1
	print("Imported venue GLBs checked: ", count)


func _check_triangle_budget(catalog: Array, keys: PackedStringArray) -> void:
	for item in catalog:
		var course := TrackData.from_file("res://data/tracks/%s.json" % item.id)
		if not _expect(course != null, "Cannot read track " + str(item.id)):
			continue
		var builder := TrackBuilder.new()
		var track_mesh := builder.build(course)
		var track_triangles := 0
		for node: MeshInstance3D in track_mesh.find_children("*", "MeshInstance3D", true, false):
			track_triangles += Assets.triangle_count(node.mesh)
		track_mesh.free()
		for key in keys:
			var kit := VenueKit.get_kit(key)
			var dressing := _dress(course, builder, kit, 917)
			var assets := Assets.new(dressing, kit)
			var triangles := 0
			for row in dressing.records:
				var prototype := assets.prototype(row.asset, row.variant)
				triangles += prototype.triangles
				if prototype.scene.begins_with("res://assets/venue-glb/"):
					placed_exports[prototype.scene.get_file()] = true
			if triangles > heaviest.get(key, {}).get("triangles", 0):
				heaviest[key] = {"course": item.id, "triangles": triangles,
					"course_triangles": track_triangles, "instances": dressing.records.size()}
			dressing.free()
			total += 1
	for key in keys:
		print("Budget ", key, " ", heaviest[key])
	var files := placed_exports.keys()
	files.sort()
	print("Placed GLBs: ", ", ".join(files))
	print("%d dressed tracks measured, %d failures" % [total, failures])
	quit(int(failures != 0))


func _check_chase_budget(keys: PackedStringArray) -> void:
	# Grand Oval is the maximum all-scene count for each kit in --triangle-budget.
	var course := TrackData.from_file("res://data/tracks/grand-oval.json")
	var builder := TrackBuilder.new()
	var track_mesh := builder.build(course)
	root.add_child(track_mesh)
	var views: Array = []
	var camera := Camera3D.new()
	camera.fov = 57.0
	camera.far = 950.0
	root.size = Vector2i(1920, 1080)
	root.add_child(camera)
	for i in ceili(course.path_length / 10.0):
		var station := float(i) * 10.0
		var p := course.position(station)
		var forward := course.tangent(station)
		camera.position = p - forward * 9.5 + Vector3.UP * 4.45
		camera.look_at(p + forward * 6.1 + Vector3.UP * 1.25)
		views.append([camera.position, camera.get_frustum()])
	var course_batches: Array = []
	for mesh: MeshInstance3D in track_mesh.find_children("*", "MeshInstance3D", true, false):
		course_batches.append([mesh.global_transform * mesh.get_aabb(), Assets.triangle_count(mesh.mesh),
			Vector3.ZERO, 0.0, INF])
	for key in keys:
		var kit := VenueKit.get_kit(key)
		var dressing := _dress(course, builder, kit, 917, {}, true)
		var assets := Assets.new(dressing, kit)
		var old_groups: Dictionary = {}
		for row in dressing.records:
			var prototype := assets.prototype(row.asset, row.variant)
			var group := [row.asset, row.variant if prototype.scene.is_empty() else prototype.scene]
			var basis := Basis(Vector3.UP, row.yaw).scaled_local(row.scale)
			var transform: Transform3D = Transform3D(basis, row.position) * prototype.normalize
			for i in prototype.parts.size():
				var part: Dictionary = prototype.parts[i]
				var batch_key := group + [i]
				var box: AABB = transform * part.transform * part.mesh.get_aabb()
				var batch: Array = old_groups.get(batch_key, [box, 0, Vector3.ZERO, 0.0, INF])
				batch[0] = batch[0].merge(box)
				batch[1] += Assets.triangle_count(part.mesh)
				old_groups[batch_key] = batch
		var optimized: Array = course_batches.duplicate()
		for node: MultiMeshInstance3D in dressing.find_children("*", "MultiMeshInstance3D", true, false):
			var batch := node.multimesh
			optimized.append([node.global_transform * batch.custom_aabb,
				Assets.triangle_count(batch.mesh) * batch.instance_count, node.global_position,
				node.visibility_range_begin, node.visibility_range_end if node.visibility_range_end > 0 else INF])
		var before := _peak_chase_triangles(views, old_groups.values() + course_batches)
		var after := _peak_chase_triangles(views, optimized)
		print("Chase %s: %d -> %d track and dressing triangles" % [key, before, after])
		dressing.free()
	track_mesh.free()
	camera.free()
	quit()


func _peak_chase_triangles(views: Array, draws: Array) -> int:
	var peak := 0
	for view: Array in views:
		var count := 0
		for draw: Array in draws:
			var distance: float = view[0].distance_to(draw[2])
			if distance < draw[3] or distance >= draw[4]:
				continue
			var intersects := true
			var bounds: AABB = draw[0]
			for plane: Plane in view[1]:
				# Cull only when even the box corner nearest the frustum is outside.
				if plane.is_point_over(bounds.get_support(-plane.normal)):
					intersects = false
					break
			if intersects:
				count += draw[1]
		peak = maxi(peak, count)
	return peak


func _dress(course: TrackData, builder: TrackBuilder, kit: VenueKit, seed_value: int, overrides := {},
		render_geometry := false) -> VenueDressing:
	var dressing := VenueDressing.new()
	root.add_child(dressing)
	dressing.build(course, builder, kit, seed_value, false, overrides, render_geometry)
	return dressing


func _expect(condition: bool, message: String) -> bool:
	if not condition:
		failures += 1
		printerr("FAIL ", message)
	return condition
