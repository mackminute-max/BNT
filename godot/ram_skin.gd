extends RefCounted
## Atlas islands keep the two toes, horns and dewclaws on their assigned bones.

static func bind(source: Mesh, transform: Transform3D, rig: Object, linear_scale: float) -> ArrayMesh:
	var arrays: Array = source.surface_get_arrays(0)
	var points: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	var uv: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
	var joints := PackedInt32Array()
	var weights := PackedFloat32Array()
	joints.resize(points.size() * 4)
	weights.resize(points.size() * 4)
	var normal_basis := transform.basis.inverse().transposed()
	for i in points.size():
		points[i] = transform * points[i]
		normals[i] = (normal_basis * normals[i]).normalized()
		var tile := Vector2i(uv[i] * 8.0)
		var island := 0 if tile.y >= 4 else tile.x + tile.y * 8
		var t := clampf((uv[i].y * 2048.0 - tile.y * 256.0 - 5.0) / 245.0, 0, 1)
		var binding := bind_island(rig, points[i], island, t)
		points[i] *= linear_scale
		for slot in binding.size():
			joints[i*4+slot] = binding[slot].x
			weights[i*4+slot] = binding[slot].y
	arrays[Mesh.ARRAY_VERTEX] = points
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_TANGENT] = null
	arrays[Mesh.ARRAY_COLOR] = null
	arrays[Mesh.ARRAY_BONES] = joints
	arrays[Mesh.ARRAY_WEIGHTS] = weights
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh

static func blend(a: int, b: int, amount: float) -> Array[Vector2]:
	return [Vector2(a, 1.0-amount), Vector2(b, amount)]

static func body(rig: Object, p: Vector3) -> Array[Vector2]:
	var n: Dictionary = rig.names
	var side := "L" if p.x >= 0.0 else "R"
	var outside := smoothstep(.02, .39, absf(p.x))
	var top := smoothstep(.92, 1.19, p.y) * (1.0-outside)
	var upper := smoothstep(.56, .94, p.y)
	var zones: Array = [
		[float(-1), n.pelvis, n.rump_wool, .74],
		[-.53, n.pelvis, n.rump_wool, .48],
		[-.30, n.spine_a, n[side+"_flank_wool"], outside*.56],
		[-.05, n.spine_b, n.fleece_back_tip if p.y > .92 else n.belly_wool, top*.65 if p.y > .92 else (1.0-smoothstep(.51,.92,p.y))*.60],
		[.20, n.chest, n[side+"_shoulder_wool"], outside*.64],
		[.43, n.chest, n.chest_wool, (1.0-upper)*.59],
		[.60, n.neck_a, n.chest_wool, (1.0-upper)*.55],
		[.76, n.neck_b, n.chest_wool, (1.0-upper)*.44],
	]
	for i in range(1, zones.size()):
		var a: Array = zones[i-1]
		var b: Array = zones[i]
		if p.z <= b[0] or i == zones.size()-1:
			var f := smoothstep(a[0], b[0], p.z)
			return [Vector2(a[1], (1-f)*(1-a[3])), Vector2(a[2], (1-f)*a[3]),
				Vector2(b[1], f*(1-b[3])), Vector2(b[2], f*b[3])]
	return [Vector2(n.chest, 1)]

static func bind_island(rig: Object, p: Vector3, island: int, t: float) -> Array[Vector2]:
	var n: Dictionary = rig.names
	match island:
		0:
			return body(rig, p)
		1:
			# Track the rising lip line on the squared muzzle, with the pad on the head.
			var lip_height := lerpf(.862, .883, smoothstep(.75, .92, p.z))
			var mouth := (1.0-smoothstep(lip_height-.031, lip_height+.032, p.y))
			mouth *= smoothstep(.70, .87, p.z)
			return blend(n.head, n.jaw, mouth)
		2:
			var crown := smoothstep(1.05, 1.19, p.y)
			var wool := smoothstep(.1, .65, t) * lerpf(.46, .8, crown)
			return blend(n.head, n.brow_wool, wool)
		3:
			return blend(n.tail_b, n.tail_a, smoothstep(.10, .82, t))
	var side := "L" if island < 14 else "R"
	var section := posmod(island-4, 10)
	if section == 0:
		return [Vector2(n.horns, 1)]
	if section == 1:
		if t < .51:
			return blend(n.head, n[side+"_ear"], smoothstep(0.0, .51, t))
		return blend(n[side+"_ear"], n[side+"_ear_tip"], smoothstep(.51, .98, t))
	var is_fore := section < 6
	var leg: Object = rig.legs[(1 if is_fore else 0) + (0 if side == "L" else 2)]
	var part := (section-2) % 4
	if part > 0:
		var label := side + ("F" if is_fore else "H")
		var suffixes := ["_inner", "_outer", "_dew"]
		return [Vector2(n[label+suffixes[part-1]], 1)]
	var last: int = leg.bones.size()-1
	var segment := t * last
	# Below the cannon, spread coronet flex over the length of the pastern.
	var lower_start := float(last-2.5)/last
	if t > lower_start:
		var upper: int = leg.bones[last-3]
		var cannon: int = leg.bones[last-2]
		var pastern: int = leg.bones[last-1]
		var hoof: int = leg.bones[last]
		var lower := inverse_lerp(lower_start, 1.0, t)
		var hoof_weight := lower*.95
		var pastern_weight := sin(PI*lower)*.17
		var upper_share := 1.0-smoothstep(0.0, .54, lower)
		var remaining := 1.0-hoof_weight-pastern_weight
		return [Vector2(upper,remaining*upper_share), Vector2(cannon,remaining*(1.0-upper_share)),
			Vector2(pastern,pastern_weight), Vector2(hoof,hoof_weight)]
	var next := clampi(roundi(segment), 0, last)
	if next == 0:
		return [Vector2(leg.bones[0],1.0)]
	var crease := segment - next + .5
	return blend(leg.bones[next-1], leg.bones[next], lerpf(crease, smoothstep(0, 1, crease), .22))

