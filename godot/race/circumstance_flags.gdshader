shader_type spatial;
render_mode cull_disabled, shadows_disabled;

uniform vec4 primary : source_color;
uniform vec4 trim : source_color;
uniform float clock = 0.0;
uniform float gust_strength = 0.0;

void vertex() {
	float edge = UV.x;
	float phase = clock * mix(5.5, 23.0, gust_strength) - edge * 8.0;
	VERTEX.z += sin(phase) * edge * mix(0.14, 0.24, gust_strength);
	VERTEX.y += edge * (-0.56 * (1.0 - gust_strength) + sin(phase - 0.4) * 0.15);
}

void fragment() {
	float border = step(UV.y, 0.13) + step(0.87, UV.y);
	float badge = 1.0 - smoothstep(0.18, 0.21, abs(UV.x - 0.48) + abs(UV.y - 0.5));
	ALBEDO = mix(primary.rgb, trim.rgb, clamp(border + badge, 0.0, 1.0));
	ROUGHNESS = 0.9;
}
