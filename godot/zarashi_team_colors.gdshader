shader_type spatial;

uniform sampler2D painted_atlas : source_color, filter_linear_mipmap, repeat_disable;
uniform sampler2D team_mask : filter_linear_mipmap, repeat_disable;
uniform vec4 primary_color : source_color;
uniform vec4 secondary_color : source_color;

void fragment() {
	vec3 paint = texture(painted_atlas, UV).rgb;
	vec2 mask = texture(team_mask, UV).rg;
	float pants_shade = clamp(paint.g / 0.113, 0.07, 2.5);
	float helmet_shade = clamp(paint.g / 0.285, 0.07, 2.5);
	ALBEDO = mix(paint, primary_color.rgb * pants_shade, mask.r);
	ALBEDO = mix(ALBEDO, secondary_color.rgb * helmet_shade, mask.g);
	ROUGHNESS = mix(0.9, 0.76, mask.g);
}
