extends RefCounted
## Horse B's rigid segments and narrow crease blends, fitted to the generated UV islands.
## Island identity keeps horns, cloven digits and dewclaws on their assigned bones.

static func bind(source: Mesh, transform: Transform3D, rig: Object) -> ArrayMesh:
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
		var island := tile.x + tile.y * 8
		var t := clampf((uv[i].y * 2048.0 - tile.y * 256.0 - 5.0) / 245.0, 0, 1)
		var binding := bind_island(rig, points[i], island, t)
		var offset := i * 4
		joints[offset] = binding[0]
		joints[offset+1] = binding[1]
		weights[offset] = 1.0 - binding[2]
		weights[offset+1] = binding[2]
	arrays[Mesh.ARRAY_VERTEX] = points
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_TANGENT] = null
	arrays[Mesh.ARRAY_COLOR] = null
	arrays[Mesh.ARRAY_BONES] = joints
	arrays[Mesh.ARRAY_WEIGHTS] = weights
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh

static func bind_island(rig: Object, p: Vector3, island: int, t: float) -> Array:
	var n: Dictionary = rig.names
	match island:
		0:
			var z := p.z / .94
			if z < -.62:
				return [n.pelvis, n.spine_a, smoothstep(-1.13, -.62, z)]
			if z < -.25:
				return [n.spine_a, n.spine_b, smoothstep(-.62, -.25, z)]
			if z < .30:
				return [n.spine_b, n.chest, smoothstep(-.25, .30, z)]
			return [n.chest, n.mane_back, .68 * smoothstep(.30, .55, z) * smoothstep(1.80, 2.21, p.y)]
		1:
			if t < .54:
				return [n.chest, n.neck_a, smoothstep(.12, .54, t)]
			return [n.neck_a, n.neck_b, smoothstep(.54, .93, t)]
		2:
			return [n.chest, n.mane_back, smoothstep(.04, .52, t)]
		3:
			return [n.head, n.neck_c, 1.0 - smoothstep(.02, .31, t)]
		4:
			return [n.head, n.forelock, smoothstep(.05, .85, t)]
		5:
			return [n.head, n.jaw, smoothstep(.04, .33, t)]
		6:
			return [n.head, n.beard, smoothstep(.05, .75, t)]
		7, 8:
			if p.y > 1.46:
				return [n.tail_a, n.tail_b, 1.0 - smoothstep(1.46, 1.55, p.y)]
			if p.y > 1.35:
				return [n.tail_b, n.tail_c, 1.0 - smoothstep(1.35, 1.46, p.y)]
			if p.y > 1.21:
				return [n.tail_c, n.tail_d, 1.0 - smoothstep(1.21, 1.35, p.y)]
			return [n.tail_d, n.tail_tuft, 1.0 - smoothstep(.99, 1.21, p.y)]
	var first_side := island < 23
	var section := posmod(island-9, 14)
	var side := "L" if first_side else "R"
	match section:
		0, 2:
			return [n.head, 0, 0.0]
		1:
			return [n.head, n[side+"_ear"], smoothstep(.02, .48, t)]
		3:
			return [n.chest, n[side+"_belly"], .70 * smoothstep(.02, .50, t)]
	var fore := section < 9
	var leg: Object = rig.legs[(1 if fore else 0) + (0 if first_side else 2)]
	var part := posmod(section-4, 5)
	if part > 0:
		var label := side + ("F" if fore else "H")
		var suffixes := ["_inner", "_outer", "_dew_inner", "_dew_outer"]
		return [n[label+suffixes[part-1]], 0, 0.0]
	# Through each landmark ring, skin passes smoothly from one rigid segment to the next.
	# The uppermost rings disappear inside the chest or pelvis.
	var last: int = leg.bones.size() - 1
	var segment := minf(t * last, float(last))
	var pivot := clampi(roundi(segment), 0, last)
	var parent: int = (n.chest if fore else n.pelvis) if pivot == 0 else leg.bones[pivot-1]
	var current: int = leg.bones[pivot]
	var blend := segment-float(pivot)
	if pivot > 0:
		return [parent, current, clampf(blend + .5, 0.0, 1.0)]
	return [parent, current, smoothstep(-.49, .49, blend)]
