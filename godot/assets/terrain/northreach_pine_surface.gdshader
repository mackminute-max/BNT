shader_type spatial;
render_mode cull_disabled;

uniform bool bark = false;
uniform vec4 venue_tint : source_color = vec4(1.0);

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

void fragment() {
	float detail;
	if (bark) {
		vec2 grain = vec2(UV.x * 35.0, UV.y * 5.0);
		grain.x += 1.7 * sin(UV.y * 7.7 + UV.x * 19.0);
		float ridge = noise(grain);
		float crack = smoothstep(0.77, 0.93, ridge);
		detail = 0.75 + ridge * 0.43 - crack * 0.37;
	} else {
		float spine = 1.0 - smoothstep(0.02, 0.18, abs(UV.x - 0.5));
		float fibers = noise(vec2(UV.x * 29.0 + UV.y * 6.0, UV.y * 7.0));
		detail = 0.80 + fibers * 0.25 + spine * 0.11;
	}
	ALBEDO = COLOR.rgb * venue_tint.rgb * detail;
	ROUGHNESS = 1.0;
	METALLIC = 0.0;
	SPECULAR = 0.0;
}
