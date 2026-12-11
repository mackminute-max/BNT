extends RefCounted

## Fit capsules establish surface sources. Diffusion follows welded triangle edges,
## so nearby surfaces across a gap cannot exchange weights.
const WELD_GRID := 0.00003
const DIFFUSION_STEPS := 32

static func bind(source: Mesh, transform: Transform3D, heads: PackedVector3Array,
		tips: PackedVector3Array, radii: PackedFloat32Array, groups: PackedInt32Array,
		supports: Dictionary, names: Dictionary, compact_tail: bool, horse_ears := false) -> ArrayMesh:
	var mesh := ArrayMesh.new()
	var surfaces: Array[Array] = []
	var vertices := PackedVector3Array()
	var welds: Dictionary = {}
	var maps: Array[PackedInt32Array] = []
	var edges: Array[Dictionary] = []
	for surface in source.get_surface_count():
		var arrays := source.surface_get_arrays(surface)
		var points: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL] if arrays[Mesh.ARRAY_NORMAL] != null else PackedVector3Array()
		var tangents: PackedFloat32Array = arrays[Mesh.ARRAY_TANGENT] if arrays[Mesh.ARRAY_TANGENT] != null else PackedFloat32Array()
		var normal_transform := transform.basis.inverse().transposed()
		var ids := PackedInt32Array()
		ids.resize(points.size())
		for i in points.size():
			points[i] = transform * points[i]
			if i < normals.size():
				normals[i] = (normal_transform * normals[i]).normalized()
			if i * 4 + 3 < tangents.size():
				var tangent := (transform.basis * Vector3(tangents[i*4], tangents[i*4+1], tangents[i*4+2])).normalized()
				tangents[i*4] = tangent.x
				tangents[i*4+1] = tangent.y
				tangents[i*4+2] = tangent.z
				if transform.basis.determinant() < 0.0:
					tangents[i*4+3] *= -1.0
			var key := Vector3i((points[i] / WELD_GRID).round())
			if not welds.has(key):
				welds[key] = vertices.size()
				vertices.append(points[i])
				edges.append({})
			ids[i] = welds[key]
		var indices: PackedInt32Array = arrays[Mesh.ARRAY_INDEX] if arrays[Mesh.ARRAY_INDEX] != null else PackedInt32Array()
		if indices.is_empty():
			indices.resize(points.size())
			for i in points.size():
				indices[i] = i
		for i in range(0, indices.size(), 3):
			var a := ids[indices[i]]
			var b := ids[indices[i+1]]
			var c := ids[indices[i+2]]
			connect_edge(edges, vertices, a, b)
			connect_edge(edges, vertices, b, c)
			connect_edge(edges, vertices, c, a)
		arrays[Mesh.ARRAY_VERTEX] = points
		arrays[Mesh.ARRAY_NORMAL] = normals if not normals.is_empty() else null
		arrays[Mesh.ARRAY_TANGENT] = tangents if not tangents.is_empty() else null
		surfaces.append(arrays)
		maps.append(ids)

	var bone_count := heads.size()
	var field := PackedFloat32Array()
	field.resize(vertices.size() * bone_count)
	var limb_roots := PackedInt32Array([-1, -1, -1, -1, -1])
	for bone in bone_count:
		var group := groups[bone]
		if group != 0 and limb_roots[group] < 0:
			limb_roots[group] = bone
	var scores := PackedFloat32Array()
	scores.resize(bone_count)
	for i in vertices.size():
		var best := INF
		var row := i * bone_count
		var point := vertices[i]
		for bone in limb_roots[1]:
			var radius := radii[bone]
			var head := heads[bone].lerp(tips[bone], 0.12)
			var tip := heads[bone].lerp(tips[bone], 0.91)
			var axis := Geometry3D.get_closest_point_to_segment(point, head, tip)
			var score := point.distance_to(axis) - radius * 0.55
			if supports.has(bone):
				var extra: Array = supports[bone]
				var extra_axis := Geometry3D.get_closest_point_to_segment(point, extra[0], extra[1])
				score = minf(score, point.distance_to(extra_axis) - float(extra[2]) * 0.55)
			scores[bone] = score
			best = minf(best, score)
		var total := 0.0
		for bone in limb_roots[1]:
			var weight := 1.0 - smoothstep(0.0, 0.068 + radii[bone] * 0.88, scores[bone] - best)
			field[row + bone] = weight * weight
			total += field[row + bone]
		for bone in limb_roots[1]:
			field[row + bone] /= total
		guide_neck(field, row, point, heads, radii, names)
		if compact_tail:
			field[row + names.tail_a] += field[row + names.tail_b] + field[row + names.tail_c]
			field[row + names.tail_b] = 0.0
			field[row + names.tail_c] = 0.0
		guide_limbs(field, row, point, heads, radii, limb_roots)

	var neighbors := PackedInt32Array()
	var conductance := PackedFloat32Array()
	var offsets := PackedInt32Array([0])
	var edge_lengths := PackedFloat32Array()
	for i in edges.size():
		var total := 0.0
		for weight: float in edges[i].values():
			total += weight
		for neighbor: int in edges[i]:
			neighbors.append(neighbor * bone_count)
			edge_lengths.append(vertices[i].distance_to(vertices[neighbor]))
			conductance.append(edges[i][neighbor] / total)
		offsets.append(neighbors.size())

	var next := field.duplicate()
	for step in DIFFUSION_STEPS:
		for i in vertices.size():
			if offsets[i] == offsets[i+1]:
				continue
			var row := i * bone_count
			for bone in bone_count:
				next[row + bone] = field[row + bone] * 0.35
			for n in range(offsets[i], offsets[i+1]):
				var base := neighbors[n]
				var factor := conductance[n] * 0.65
				for bone in bone_count:
					next[row + bone] += field[base + bone] * factor
		var old := field
		field = next
		next = old

	var spine := PackedInt32Array([names.tail_c, names.tail_b, names.tail_a, names.pelvis, names.spine_a,
		names.spine_b, names.chest, names.neck_a, names.neck_b, names.neck_c, names.head])
	var slots := PackedVector4Array()
	var branches := PackedInt32Array()
	var limb_ends := PackedInt32Array()
	for i in vertices.size():
		var row := i * bone_count
		var torso_mass := 0.0
		var torso_moment := 0.0
		for index in spine.size():
			var weight := field[row + spine[index]]
			torso_mass += weight
			torso_moment += index * weight
		var limb_mass := 0.0
		var next_limb_mass := 0.0
		var limb_moment := 0.0
		var first_limb_bone := 0
		var last_limb_bone := 0
		var limb_group := 1
		for group in range(1, 5):
			var first := limb_roots[group]
			var last := limb_roots[group + 1] - 1 if group < 4 else bone_count - 1
			var mass := 0.0
			var moment := 0.0
			for bone in range(first, last + 1):
				var weight := field[row + bone]
				mass += weight
				moment += (bone - first) * weight
			if mass > limb_mass:
				next_limb_mass = limb_mass
				limb_mass = mass
				limb_moment = moment
				first_limb_bone = first
				last_limb_bone = last
				limb_group = group
			else:
				next_limb_mass = maxf(next_limb_mass, mass)
		# Preserve the continuous center of each chain in two adjacent
		# joints. Ranking four individual bones can abruptly exchange a
		# moving forearm for a nearly static rib across a single edge.
		var attachment := clampf(limb_mass - next_limb_mass, 0.0, 1.0)
		var mount_cap := 1.0
		if limb_mass > 0.0:
			var opposite := limb_roots[limb_group + 2 if limb_group <= 2 else limb_group - 2]
			var inside := (heads[first_limb_bone].x + heads[opposite].x) * 0.5
			var across := (vertices[i].x - inside) / (heads[first_limb_bone].x - inside)
			var hinge := first_limb_bone + (2 if limb_group % 2 == 0 else 1)
			var lower := 1.0 - smoothstep(heads[hinge].y - radii[hinge] * 2.2,
				heads[hinge].y - radii[hinge] * 0.23, vertices[i].y)
			attachment *= lerpf(smoothstep(0.08, 0.92, across), 1.0, lower)
			if limb_group % 2 == 1:
				# The inside of the rump stays on the pelvis after
				# the geodesic envelope has widened the thigh mount.
				mount_cap = lerpf(smoothstep(0.0, 0.51, across), 1.0, lower)
		var torso_at := torso_moment / torso_mass if torso_mass > 0.00001 else float(spine.find(names.chest))
		var limb_at := first_limb_bone + limb_moment / maxf(limb_mass, 0.00001)
		slots.append(Vector4(torso_at, limb_at, attachment, mount_cap))
		branches.append(first_limb_bone)
		limb_ends.append(last_limb_bone)

	limit_mount_gradient(slots, branches, offsets, neighbors, edge_lengths, bone_count)
	var joints := PackedInt32Array()
	var weights := PackedFloat32Array()
	joints.resize(vertices.size() * 4)
	weights.resize(vertices.size() * 4)
	for i in vertices.size():
		var control := slots[i]
		var rib := clampi(floori(control.x), 0, spine.size() - 2)
		var rib_blend := clampf(control.x - rib, 0.0, 1.0)
		var joint := clampi(floori(control.y), branches[i], maxi(branches[i], limb_ends[i] - 1))
		var joint_blend := clampf(control.y - joint, 0.0, 1.0)
		var slot := i * 4
		joints[slot] = spine[rib]
		joints[slot + 1] = spine[rib + 1]
		joints[slot + 2] = joint
		joints[slot + 3] = mini(joint + 1, limb_ends[i])
		weights[slot] = (1.0 - control.z) * (1.0 - rib_blend)
		weights[slot + 1] = (1.0 - control.z) * rib_blend
		weights[slot + 2] = control.z * (1.0 - joint_blend)
		weights[slot + 3] = control.z * joint_blend

	if horse_ears:
		for id in vertices.size():
			var point := vertices[id]
			var influence := smoothstep(1.872, 1.928, point.y)
			influence *= smoothstep(0.625, 0.666, point.z)
			influence *= smoothstep(0.027, 0.057, absf(point.x + 0.020))
			if influence <= 0.0:
				continue
			var head_slot := -1
			var free_slot := -1
			for slot in range(id * 4, id * 4 + 4):
				if joints[slot] == names.head and weights[slot] > 0.0:
					head_slot = slot
				elif is_zero_approx(weights[slot]):
					free_slot = slot
			if head_slot >= 0 and free_slot >= 0:
				# At rest the ear and head skin transforms match. Keep the existing fit.
				joints[free_slot] = bone_count + int(point.x > -0.020)
				weights[free_slot] = weights[head_slot] * influence
				weights[head_slot] -= weights[free_slot]

	for surface in surfaces.size():
		var arrays := surfaces[surface]
		var mesh_joints := PackedInt32Array()
		var mesh_weights := PackedFloat32Array()
		for id in maps[surface]:
			for slot in 4:
				mesh_joints.append(joints[id*4+slot])
				mesh_weights.append(weights[id*4+slot])
		arrays[Mesh.ARRAY_BONES] = mesh_joints
		arrays[Mesh.ARRAY_WEIGHTS] = mesh_weights
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		mesh.surface_set_material(surface, source.surface_get_material(surface))
	return mesh

static func limit_mount_gradient(slots: PackedVector4Array, branches: PackedInt32Array,
		offsets: PackedInt32Array, neighbors: PackedInt32Array, lengths: PackedFloat32Array, bone_count: int) -> void:
	# Two geodesic envelopes limit the change of a carrying blend over a
	# short edge. Their midpoint keeps the mount centered on its seed fit.
	var bounds := PackedVector4Array()
	for control in slots:
		bounds.append(Vector4(control.z, control.z, control.x, control.x))
	var next := bounds.duplicate()
	for pass_index in 22:
		for i in slots.size():
			var limit := bounds[i]
			for edge in range(offsets[i], offsets[i+1]):
				var neighbor := neighbors[edge] / bone_count
				var distance := lengths[edge]
				var allowance := distance * 2.55
				if branches[i] == branches[neighbor]:
					limit.x = minf(limit.x, bounds[neighbor].x + allowance)
					limit.y = maxf(limit.y, bounds[neighbor].y - allowance)
				else:
					limit.x = minf(limit.x, allowance)
				if slots[i].z < 0.78 and slots[neighbor].z < 0.78:
					# Ignore the torso coordinate on the lower, fully
					# limb-driven part of the mesh.
					var axial_allowance := distance * 6.6
					limit.z = minf(limit.z, bounds[neighbor].z + axial_allowance)
					limit.w = maxf(limit.w, bounds[neighbor].w - axial_allowance)
			next[i] = limit
		var old := bounds
		bounds = next
		next = old
	for i in slots.size():
		slots[i].z = clampf((bounds[i].x + bounds[i].y) * 0.5, 0.0, slots[i].w)
		slots[i].x = (bounds[i].z + bounds[i].w) * 0.5

static func guide_limbs(field: PackedFloat32Array, row: int, point: Vector3,
		heads: PackedVector3Array, radii: PackedFloat32Array, roots: PackedInt32Array) -> void:
	var fore_root := heads[roots[2]]
	var hind_root := heads[roots[1]]
	var split_z := (hind_root.z + fore_root.z) * 0.5
	var separation := absf(fore_root.z - hind_root.z)
	var total := 0.0
	for group in range(1, 5):
		var first := roots[group]
		var fore := group % 2 == 0
		var count := 6 if fore else 5
		var upper := first + (1 if fore else 0)
		var elbow := upper + 1
		var shoulder_length := heads[upper].y - heads[elbow].y
		var opposite := roots[group + 2 if group <= 2 else group - 2]
		var mid := (heads[first].x + heads[opposite].x) * 0.5
		var side := (point.x - mid) / (heads[first].x - mid)
		var outer := smoothstep(0.0, 1.2, side)
		var vertical_axis := heads[upper].lerp(heads[elbow],
			clampf((heads[upper].y - point.y) / shoulder_length, 0.0, 1.0))
		var backset := absf(point.z - vertical_axis.z) * 0.54
		var top := heads[upper].y + shoulder_length * lerpf(-0.35, 0.45, outer) - backset
		var width := shoulder_length * lerpf(1.45, 1.68, outer)
		var attach := 1.0 - smoothstep(top - width, top, point.y)
		var along := (point.z - split_z) * (1.0 if fore else -1.0)
		attach *= smoothstep(0.0, separation * 0.32, along)
		attach *= smoothstep(0.0, lerpf(0.80, 0.14, 1.0 - smoothstep(
			heads[elbow].y - shoulder_length * 0.58, heads[elbow].y + shoulder_length * 0.38, point.y)), side)
		total += attach
		var above := 1.0
		for i in count - 1:
			var bone := first + i
			var joint := heads[bone + 1].y
			var length := heads[bone].y - joint
			var below_length := joint - heads[bone + 2].y if i < count - 2 else radii[bone + 1]
			var below := minf(above, 1.0 - smoothstep(joint - below_length * 0.63,
				joint + length * 0.43, point.y))
			field[row + bone] = attach * (above - below)
			above = below
		field[row + first + count - 1] = attach * above
	for bone in roots[1]:
		field[row + bone] *= 1.0 - clampf(total, 0.0, 1.0)

static func guide_neck(field: PackedFloat32Array, row: int, point: Vector3,
		heads: PackedVector3Array, radii: PackedFloat32Array, names: Dictionary) -> void:
	var neck_root := heads[names.neck_a]
	var skull := heads[names.head]
	var neck_radius := radii[names.neck_a]
	# The crest includes hair behind the neck axis. A single broad
	# mount makes that captured surface follow through with the neck.
	var neck_weight := smoothstep(neck_root.y - neck_radius * 1.20, neck_root.y + neck_radius * 2.1,
		point.y + (point.z - neck_root.z) * 0.16)
	neck_weight *= smoothstep(neck_root.z - neck_radius * 3.72, neck_root.z - neck_radius * 1.60, point.z)
	var head_radius := radii[names.head]
	var skull_distance := point.z - skull.z
	# Blend behind the cheek, including the brow and muzzle while keeping
	# the mane on the neck's carrying joints.
	var face := smoothstep(-head_radius * 1.48, head_radius * 0.63, skull_distance)
	var mount := maxf(neck_weight, face)
	var body_sum := 0.0
	for bone in heads.size():
		if bone in [names.neck_a, names.neck_b, names.neck_c, names.head, names.mane]:
			field[row + bone] = 0.0
		else:
			body_sum += field[row + bone]
	if body_sum <= 0.0001:
		field[row + names.chest] = 1.0 - mount
	else:
		for bone in heads.size():
			field[row + bone] *= (1.0 - mount) / body_sum
	var lower := smoothstep(heads[names.neck_b].y - neck_radius * 0.64,
		heads[names.neck_b].y + neck_radius * 0.94, point.y)
	var upper := smoothstep(heads[names.neck_c].y - neck_radius * 0.55,
		heads[names.neck_c].y + neck_radius * 0.85, point.y)
	field[row + names.neck_a] = (mount - face) * (1.0 - lower)
	field[row + names.neck_b] = (mount - face) * lower * (1.0 - upper)
	field[row + names.neck_c] = (mount - face) * lower * upper
	field[row + names.head] = face

static func connect_edge(edges: Array[Dictionary], vertices: PackedVector3Array, a: int, b: int) -> void:
	if a == b or edges[a].has(b):
		return
	var strength := 1.0 / sqrt(maxf(vertices[a].distance_to(vertices[b]), 0.002))
	edges[a][b] = strength
	edges[b][a] = strength

