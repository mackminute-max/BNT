shader_type spatial;

uniform sampler2D painted_atlas : source_color, filter_linear_mipmap, repeat_disable;
uniform vec4 primary_color : source_color;
uniform vec4 secondary_color : source_color;

void fragment() {
	vec3 paint = texture(painted_atlas, UV).rgb;
	// Recover approximate display-space ratios for hue selection.
	vec3 display_rgb = pow(paint, vec3(1.0 / 2.2));
	float r = max(display_rgb.r, 0.001);
	float red_cloth = COLOR.r * (1.0 - smoothstep(0.42, 0.61, display_rgb.g / r));
	red_cloth *= smoothstep(0.06, 0.20, display_rgb.r - display_rgb.b);
	float blue_cloth = COLOR.g * smoothstep(0.02, 0.10, display_rgb.b - display_rgb.r);
	float red_shading = clamp(pow(paint.r / 0.28, 0.65), 0.08, 1.9);
	float blue_shading = clamp(pow(paint.b / 0.20, 0.65), 0.08, 1.9);
	ALBEDO = mix(paint, primary_color.rgb * red_shading, red_cloth);
	ALBEDO = mix(ALBEDO, secondary_color.rgb * blue_shading, blue_cloth);
	float gold_cloth = COLOR.b * smoothstep(0.60, 0.82, display_rgb.r);
	gold_cloth *= smoothstep(0.48, 0.59, display_rgb.g / r);
	gold_cloth *= 1.0 - smoothstep(0.72, 0.81, display_rgb.g / r);
	gold_cloth *= smoothstep(0.22, 0.42, display_rgb.r - display_rgb.b);
	ALBEDO = mix(ALBEDO, secondary_color.rgb * clamp(pow(paint.r / 0.65, 0.65), .1, 1.45), gold_cloth);
	ROUGHNESS = 0.9;
}
