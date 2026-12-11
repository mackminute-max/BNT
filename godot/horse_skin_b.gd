extends RefCounted
## Prototype B skinning, written from scratch.
##
## Idea: a horse leg is a chain of rigid bones joined by hinges, so every
## vertex of the lower leg belongs to exactly one bone, with only a short blend
## at each joint. Above the elbow and stifle the leg disappears into the body:
## there the skin blends from the upper limb bones into the trunk, and only on
## the outside of the shoulder and thigh. The trunk, neck and tail blend softly
## along the spine. A few smoothing passes over the mesh remove hard seams.

const MID_X := -0.02
const JOINT_BLEND := 0.014      # how soft the knee, hock and fetlock creases are (m)
const TORSO_BLEND := 0.05       # how soft the spine and neck blends are (m)
const SMOOTH_PASSES := 3
const WELD := 0.00003

static func bind(source: Mesh, transform: Transform3D, rig: Object) -> ArrayMesh:
	var heads: PackedVector3Array = rig.heads
	var tips: PackedVector3Array = rig.tips
	var names: Dictionary = rig.names
	var bone_count := heads.size()
	var arrays := source.surface_get_arrays(0)
	var points: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL] if arrays[Mesh.ARRAY_NORMAL] != null else PackedVector3Array()
	var tangents: PackedFloat32Array = arrays[Mesh.ARRAY_TANGENT] if arrays[Mesh.ARRAY_TANGENT] != null else PackedFloat32Array()
	var normal_basis := transform.basis.inverse().transposed()
	for i in points.size():
		points[i] = transform * points[i]
		if i < normals.size():
			normals[i] = (normal_basis * normals[i]).normalized()
		if i * 4 + 3 < tangents.size():
			var t := (transform.basis * Vector3(tangents[i*4], tangents[i*4+1], tangents[i*4+2])).normalized()
			tangents[i*4] = t.x
			tangents[i*4+1] = t.y
			tangents[i*4+2] = t.z
	arrays[Mesh.ARRAY_VERTEX] = points
	arrays[Mesh.ARRAY_NORMAL] = normals if not normals.is_empty() else null
	arrays[Mesh.ARRAY_TANGENT] = tangents if not tangents.is_empty() else null

	# Torso pool: spine, neck, head and tail. The mane bone is left to the neck.
	var torso := PackedInt32Array([names.pelvis, names.spine_a, names.spine_b, names.chest,
		names.neck_a, names.neck_b, names.neck_c, names.head])
	var tail := PackedInt32Array([names.tail_a, names.tail_b, names.tail_c])
	var legs: Array = rig.legs
	var field := PackedFloat32Array()
	field.resize(points.size() * bone_count)

	for i in points.size():
		var p := points[i]
		var row := i * bone_count
		# ---- trunk weights: soft nearest along the spine
		var dist := {}
		var best := INF
		var pool := torso.duplicate()
		if p.z < -0.74 and p.y > 0.75:
			pool.append_array(tail)
		for b in pool:
			var d := _seg(p, heads[b], tips[b]) - (0.0 if b != names.head else 0.04)
			dist[b] = d
			best = minf(best, d)
		var trunk := {}
		var total := 0.0
		for b in pool:
			var w := exp(-(dist[b] - best) / TORSO_BLEND)
			if w > 0.02:
				trunk[b] = w
				total += w
		for b in trunk:
			trunk[b] /= total

		# ---- which leg could own this vertex
		var side := 1 if p.x > MID_X else -1
		var fore := p.z > -0.25
		var leg_index := (1 if fore else 0) + (0 if side > 0 else 2)
		var leg: Object = legs[leg_index]
		var j: PackedVector3Array = leg.joints3
		var lateral := absf(p.x - MID_X)
		var limb := {}
		var limb_w := 0.0
		if fore:
			# joints: 0 withers, 1 shoulder, 2 elbow, 3 knee, 4 fetlock, 5 coronet, 6 toe
			var below := 1.0 - smoothstep(j[2].y - 0.035, j[2].y + 0.05, p.y)
			var column := 1.0 - smoothstep(0.10, 0.16, _poly(p, j, 2, 6))
			limb_w = below * column
			# Outside of the shoulder and upper arm rides on the humerus and blade.
			var arm := (1.0 - smoothstep(0.07, 0.15, _seg(p, j[1], j[2]))) * smoothstep(0.07, 0.15, lateral)
			var blade := (1.0 - smoothstep(0.05, 0.12, _seg(p, j[0], j[1]))) * smoothstep(0.10, 0.18, lateral)
			var upper := maxf(arm * 0.9, blade * 0.55)
			if upper > limb_w:
				limb_w = upper
			var segs := [[1, 2, leg.bones[1]], [2, 3, leg.bones[2]], [3, 4, leg.bones[3]], [4, 5, leg.bones[4]], [5, 6, leg.bones[5]]]
			if p.y > j[2].y + 0.02:
				segs = [[0, 1, leg.bones[0]], [1, 2, leg.bones[1]]]
			limb = _rigid(p, j, segs)
			if p.y < j[5].y - 0.012:
				limb = {leg.bones[5]: 1.0}
		else:
			# joints: 0 hip, 1 stifle, 2 hock, 3 fetlock, 4 coronet, 5 toe
			# The leg leaves the body along a line from the stifle fold down
			# to the back of the gaskin.
			var t := clampf((p.z - j[1].z) / (j[2].z - j[1].z - 0.06), 0.0, 1.0)
			var body_line := lerpf(j[1].y - 0.02, j[2].y + 0.16, t)
			var below := 1.0 - smoothstep(body_line - 0.03, body_line + 0.06, p.y)
			var column := 1.0 - smoothstep(0.10, 0.17, _poly(p, j, 1, 5))
			limb_w = below * column
			var thigh := (1.0 - smoothstep(0.08, 0.17, _seg(p, j[0], j[1]))) * smoothstep(0.08, 0.17, lateral)
			var gaskin := (1.0 - smoothstep(0.06, 0.13, _seg(p, j[1], j[2]))) * smoothstep(0.05, 0.12, lateral)
			var upper := maxf(thigh * 0.6, gaskin * 0.9)
			if upper > limb_w:
				limb_w = upper
			var segs := [[0, 1, leg.bones[0]], [1, 2, leg.bones[1]], [2, 3, leg.bones[2]], [3, 4, leg.bones[3]], [4, 5, leg.bones[4]]]
			limb = _rigid(p, j, segs)
			if p.y < j[4].y - 0.012:
				limb = {leg.bones[4]: 1.0}

		for b in trunk:
			field[row + b] += trunk[b] * (1.0 - limb_w)
		for b in limb:
			field[row + b] += limb[b] * limb_w

	# ---- smoothing over the welded mesh
	var weld := {}
	var ids := PackedInt32Array()
	ids.resize(points.size())
	var unique := 0
	for i in points.size():
		var key := Vector3i((points[i] / WELD).round())
		if not weld.has(key):
			weld[key] = unique
			unique += 1
		ids[i] = weld[key]
	var neighbors: Array[PackedInt32Array] = []
	neighbors.resize(unique)
	var indices: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
	for k in range(0, indices.size(), 3):
		for e in 3:
			var a := ids[indices[k + e]]
			var b := ids[indices[k + (e + 1) % 3]]
			if not b in neighbors[a]:
				neighbors[a].append(b)
				neighbors[b].append(a)
	# Average welded copies, smooth, then write back.
	var shared := PackedFloat32Array()
	shared.resize(unique * bone_count)
	var counts := PackedInt32Array()
	counts.resize(unique)
	for i in points.size():
		counts[ids[i]] += 1
		for b in bone_count:
			shared[ids[i] * bone_count + b] += field[i * bone_count + b]
	for u in unique:
		for b in bone_count:
			shared[u * bone_count + b] /= counts[u]
	var next := shared.duplicate()
	for pass_index in SMOOTH_PASSES:
		for u in unique:
			var n := neighbors[u]
			if n.is_empty():
				continue
			for b in bone_count:
				var s := 0.0
				for v in n:
					s += shared[v * bone_count + b]
				next[u * bone_count + b] = shared[u * bone_count + b] * 0.5 + s / n.size() * 0.5
		var old := shared
		shared = next
		next = old

	var joints := PackedInt32Array()
	var weights := PackedFloat32Array()
	joints.resize(points.size() * 4)
	weights.resize(points.size() * 4)
	for i in points.size():
		var base := ids[i] * bone_count
		var top: Array = []
		for b in bone_count:
			var w := shared[base + b]
			if w > 0.001:
				top.append([w, b])
		top.sort_custom(func(a: Array, c: Array) -> bool: return a[0] > c[0])
		var sum := 0.0
		for k in mini(4, top.size()):
			sum += top[k][0]
		for k in 4:
			if k < top.size():
				joints[i * 4 + k] = top[k][1]
				weights[i * 4 + k] = top[k][0] / sum
			else:
				joints[i * 4 + k] = 0
				weights[i * 4 + k] = 0.0
	# Ears: the tips follow their own bones so the race scene can pin them back.
	var ears: PackedInt32Array = rig.ear_bones
	if ears.size() == 2:
		for i in points.size():
			var p := points[i]
			var influence := smoothstep(1.872, 1.928, p.y) * smoothstep(0.625, 0.666, p.z) \
				* smoothstep(0.027, 0.057, absf(p.x - MID_X))
			if influence <= 0.0:
				continue
			var head_slot := -1
			var free_slot := -1
			for slot in range(i * 4, i * 4 + 4):
				if joints[slot] == names.head and weights[slot] > 0.0:
					head_slot = slot
				elif free_slot < 0 and is_zero_approx(weights[slot]):
					free_slot = slot
			if head_slot >= 0 and free_slot >= 0:
				joints[free_slot] = ears[int(p.x > MID_X)]
				weights[free_slot] = weights[head_slot] * influence
				weights[head_slot] -= weights[free_slot]
	arrays[Mesh.ARRAY_BONES] = joints
	arrays[Mesh.ARRAY_WEIGHTS] = weights
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	mesh.surface_set_material(0, source.surface_get_material(0))
	return mesh

## Nearly rigid ownership by the nearest bone, with a short crease at each joint.
static func _rigid(p: Vector3, j: PackedVector3Array, segs: Array) -> Dictionary:
	var best := INF
	var d := []
	for s in segs:
		var v := _seg(p, j[s[0]], j[s[1]])
		d.append(v)
		best = minf(best, v)
	var out := {}
	var total := 0.0
	for k in segs.size():
		var w := exp(-(d[k] - best) / JOINT_BLEND)
		if w > 0.02:
			out[segs[k][2]] = w
			total += w
	for b in out:
		out[b] /= total
	return out

static func _seg(p: Vector3, a: Vector3, b: Vector3) -> float:
	return p.distance_to(Geometry3D.get_closest_point_to_segment(p, a, b))

static func _poly(p: Vector3, j: PackedVector3Array, first: int, last: int) -> float:
	var best := INF
	for k in range(first, last):
		best = minf(best, _seg(p, j[k], j[k + 1]))
	return best
