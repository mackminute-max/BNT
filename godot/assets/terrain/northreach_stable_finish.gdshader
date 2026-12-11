shader_type spatial;

uniform vec4 color : source_color = vec4(1.0);
uniform int finish = 0;
varying vec3 asset_position;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
		mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void vertex() {
	asset_position = VERTEX;
}

void fragment() {
	float shade = 1.0;
	if (finish == 0) {
		vec2 grain = vec2(UV.x * 140.0, UV.y * 6.0);
		grain.x += noise(UV * vec2(12.0, 7.0)) * 5.0;
		float fiber = noise(grain);
		float split = smoothstep(0.72, 0.92, fiber) * noise(UV * vec2(26.0, 11.0));
		shade = 0.80 + 0.36 * fiber - 0.31 * split;
	} else if (finish < 3) {
		vec2 p = UV * vec2(31.0, 34.0);
		float cloud = noise(p * 0.34 + asset_position.xz * 1.6);
		float grit = noise(p * 3.0);
		float scratch = smoothstep(0.82, 0.94, noise(vec2(p.x * 2.0 + p.y, p.y * 0.30)));
		shade = 0.78 + 0.34 * cloud + 0.10 * grit - 0.16 * scratch;
	}
	ALBEDO = color.rgb * shade;
	ROUGHNESS = 1.0;
	METALLIC = 0.0;
	SPECULAR = 0.0;
}
