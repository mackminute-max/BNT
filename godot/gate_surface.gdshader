shader_type spatial;
render_mode cull_disabled;

uniform int surface_kind = 0;
uniform bool use_painted_sheet = false;
uniform bool wall_boards = false;
uniform bool muted_timber = false;
uniform sampler2D painted_sheet : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
varying vec3 asset_position;

void vertex() {
	asset_position = VERTEX;
}

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 cell = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
		mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), f.x), f.y);
}

float stroke(vec2 p, vec2 a, vec2 b, float width) {
	vec2 d = b - a;
	float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0);
	return 1.0 - smoothstep(width * 0.72, width, length(p - a - d * t));
}

float antler(vec2 p) {
	p.x = abs(p.x);
	float crown = stroke(p, vec2(0.064, 0.455), vec2(0.175, 0.375), 0.016);
	crown = max(crown, stroke(p, vec2(0.175, 0.375), vec2(0.260, 0.260), 0.014));
	crown = max(crown, stroke(p, vec2(0.26, 0.26), vec2(0.28, 0.178), 0.012));
	crown = max(crown, stroke(p, vec2(0.207, 0.33), vec2(0.108, 0.229), 0.012));
	crown = max(crown, stroke(p, vec2(0.135, 0.395), vec2(0.083, 0.319), 0.012));
	crown = max(crown, stroke(p, vec2(0.245, 0.285), vec2(0.326, 0.24), 0.011));
	float face = 1.0 - smoothstep(0.85, 1.07, length((p - vec2(0, 0.479)) / vec2(0.089, 0.074)));
	return max(crown, face);
}

vec2 mirror_tile(vec2 uv) {
	return 1.0 - abs(mod(uv, 2.0) - 1.0);
}

vec3 painted_color(int kind, vec2 uv) {
	vec2 tile = vec2(float(kind % 3), float(kind / 3));
	return texture(painted_sheet, (tile + mix(vec2(0.055), vec2(0.945), uv)) / 3.0).rgb;
}

vec3 painted_surface(int kind, vec2 p) {
	if (kind == 0) {
		return painted_color(kind, mirror_tile(vec2(p.x * 2.0, p.y * 0.55)));
	}
	if (kind == 1) {
		return painted_color(kind, clamp(p * 0.44 + 0.5, 0.0, 1.0));
	}
	if (kind == 2) {
		return painted_color(kind, mirror_tile(vec2(p.x * 8.0, p.y * 2.0)));
	}
	if (kind == 3 || kind == 4) {
		return painted_color(kind, mirror_tile(p * (kind == 3 ? 0.75 : 0.33)));
	}
	if (kind == 5) {
		vec2 insignia = vec2(p.x - 0.5, p.y);
		float diamond = abs(abs(insignia.x) + abs(p.y - 0.70) * 1.5 - 0.131);
		float stitch = 1.0 - smoothstep(0.014, 0.022, diamond);
		float edge = min(min(p.x, 1.0 - p.x), (1.0 - p.y) * 1.2);
		float hem = 1.0 - smoothstep(0.032, 0.053, edge);
		return mix(painted_color(kind, p), vec3(0.60, 0.39, 0.135), max(max(antler(insignia), stitch), hem));
	}
	if (kind == 6 || kind == 7) {
		vec3 wood = painted_color(kind, mirror_tile(vec2(p.x * 0.22 + 0.5, p.y * 0.56 + 0.5)));
		return kind == 6 ? wood * vec3(0.48, 0.51, 0.57) : mix(wood, vec3(0.92, 0.61, 0.29), 0.32);
	}
	return painted_color(kind, mirror_tile(asset_position.xy * 2.0 + asset_position.z * 0.3));
}

void fragment() {
	vec2 p = UV;
	float relief = 0.0;
	ROUGHNESS = 0.91;
	if (wall_boards && use_painted_sheet) {
		vec2 board = mirror_tile(vec2(p.x * 0.56, p.y * 0.91 + 0.04));
		float joint = 1.0 - smoothstep(0.010, 0.028, abs(fract(p.y * 3.0 + 0.5) - 0.5));
		ALBEDO = painted_color(6, board) * vec3(0.55, 0.59, 0.61) * (1.0 - 0.34 * joint);
		ROUGHNESS = 1.0;
		SPECULAR = 0.0;
	} else if (use_painted_sheet) {
		ALBEDO = painted_surface(surface_kind, p);
		ROUGHNESS = surface_kind == 8 ? 0.78 : 0.92;
	} else if (surface_kind == 0) {
		// Axis-aligned grain with broad ridges and interrupted split lines.
		float bend = sin(p.y * 1.8 + sin(p.x * TAU * 3.0)) * 0.028;
		vec2 fiber = vec2(p.x + bend, p.y);
		float streak = noise(fiber * vec2(41.0, 1.3));
		float thin = noise(fiber * vec2(147.0, 4.1));
		float ridge = smoothstep(0.12, 0.88, streak * 0.81 + thin * 0.19);
		float split = smoothstep(0.70, 0.94, noise(fiber * vec2(53.0, 0.88))) *
			smoothstep(0.38, 0.62, noise(fiber * vec2(17.0, 3.0)));
		float weathered = noise(vec2(sin(p.x * TAU * 7.0), p.y * 3.4));
		vec3 brown = mix(vec3(0.083, 0.031, 0.016), vec3(0.245, 0.101, 0.045), ridge);
		brown *= 0.88 + weathered * 0.22;
		ALBEDO = mix(brown, vec3(0.034, 0.013, 0.008), split * 0.67);
		relief = ridge * 0.38 - split * 0.24;
	} else if (surface_kind == 1) {
		float angle = atan(p.y, p.x);
		float ring = sin(length(p + vec2(0.04, 0.07)) * 46.0 + sin(angle * 3.0) * 0.38);
		float split = smoothstep(0.92, 1.0, sin(angle * 9.0)) * smoothstep(0.51, 0.94, length(p));
		ALBEDO = mix(vec3(0.32, 0.145, 0.058), vec3(0.145, 0.054, 0.022), max(split, smoothstep(0.56, 1.0, ring) * 0.6));
		relief = ring * 0.19 - split * 0.32;
	} else if (surface_kind == 2) {
		float lay = 0.5 + 0.5 * cos(TAU * (p.x * 34.0 - p.y * 3.0));
		float fibers = 0.5 + 0.5 * sin(TAU * (p.x * 133.0 + p.y * 17.0));
		float crease = smoothstep(0.72, 0.98, lay);
		float curl = (1.0 - lay) * (0.74 + fibers * 0.26);
		ALBEDO = mix(vec3(0.20, 0.090, 0.030), vec3(0.54, 0.33, 0.136), curl);
		ALBEDO *= 1.0 - crease * 0.33;
		relief = curl * 0.76 - crease * 0.40;
	} else if (surface_kind == 3) {
		float broad = noise(p * 5.5);
		float small = noise(p * 31.0);
		float mineral = smoothstep(0.75, 0.88, noise(p * 22.0 + vec2(small)));
		float fracture = smoothstep(0.94, 1.0, sin(p.y * 30.0 + noise(p * 9.0) * 5.2))
			* smoothstep(0.55, 0.83, broad);
		vec3 stone = mix(vec3(0.111, 0.117, 0.134), vec3(0.30, 0.27, 0.243), broad * 0.78 + small * 0.22);
		ALBEDO = mix(stone * (1.0 - fracture * 0.44), vec3(0.39, 0.34, 0.27), mineral * 0.31);
		relief = broad * 0.24 + small * 0.18 - fracture * 0.24;
	} else if (surface_kind == 4) {
		float powder = noise(p * 35.0) * 0.38 + noise(p * 5.0) * 0.62;
		ALBEDO = mix(vec3(0.56, 0.66, 0.76), vec3(0.90, 0.94, 0.96), powder);
		ROUGHNESS = 0.80;
		relief = powder * 0.28;
	} else if (surface_kind == 5) {
		vec2 insignia = vec2(p.x - 0.5, p.y);
		float stag = antler(insignia);
		float diamond = abs(abs(insignia.x) + abs(p.y - 0.70) * 1.5 - 0.131);
		float stitch = 1.0 - smoothstep(0.014, 0.022, diamond);
		float border_distance = min(min(p.x, 1.0 - p.x), (1.0 - p.y) * 1.2);
		float hem = 1.0 - smoothstep(0.032, 0.053, border_distance);
		float weave = 0.92 + (sin(p.x * 270.0) * sin(p.y * 420.0)) * 0.08;
		float folds = 0.71 + cos(p.x * 19.0 + p.y * 1.5) * 0.19 + cos(p.x * 45.0 - p.y * 4.4) * 0.10;
		ALBEDO = mix(vec3(0.275, 0.036, 0.043), vec3(0.64, 0.41, 0.142),
			max(max(stag, stitch), hem)) * weave * (0.76 + folds * 0.28);
		relief = folds * 0.9;
	} else if (surface_kind == 6 || surface_kind == 7) {
		float waves = noise(vec2(p.x * 1.8, p.y * 25.0 + sin(p.x) * 0.37));
		float seams = 1.0 - smoothstep(0.021, 0.125, abs(fract(p.y * 4.6 + 0.22) - 0.5));
		vec3 board = mix(vec3(0.10, 0.034, 0.015), vec3(0.22, 0.083, 0.034), waves);
		ALBEDO = surface_kind == 6 ? board * (1.0 - 0.49 * seams) : board * 1.76;
		relief = waves * 0.23 - seams * 0.23;
	} else {
		float pitting = noise(asset_position.xy * 42.0);
		ALBEDO = mix(vec3(0.075, 0.072, 0.079), vec3(0.27, 0.24, 0.21), pitting);
		METALLIC = 0.69;
		ROUGHNESS = 0.59;
	}
	if (muted_timber) {
		float grain = dot(ALBEDO, vec3(0.2126, 0.7152, 0.0722));
		float tone = smoothstep(wall_boards ? 0.018 : 0.035, wall_boards ? 0.19 : 0.49, grain);
		vec3 shadow = vec3(0.071, 0.055, 0.043);
		vec3 highlight = wall_boards ? vec3(0.30, 0.224, 0.156) : vec3(0.37, 0.276, 0.192);
		ALBEDO = mix(shadow, highlight, tone);
		ROUGHNESS = 1.0;
		SPECULAR = 0.0;
	}
	if (!use_painted_sheet && surface_kind < 8) {
		vec2 delta = clamp(vec2(dFdx(relief), dFdy(relief)), vec2(-0.24), vec2(0.24));
		NORMAL = normalize(NORMAL - delta.x * normalize(dFdx(VERTEX)) * 0.25
			- delta.y * normalize(dFdy(VERTEX)) * 0.25);
	}
}
