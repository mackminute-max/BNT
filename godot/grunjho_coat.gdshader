shader_type spatial;
render_mode specular_disabled;

uniform sampler2D coat_atlas : source_color, filter_linear_mipmap, repeat_disable;
uniform vec4 coat_color : source_color = vec4(0.46, 0.23, 0.13, 1.0);
uniform float recolor : hint_range(0, 1) = 0.0;

void fragment() {
	vec4 paint = texture(coat_atlas, UV);
	float coat = smoothstep(0.0, 0.95, paint.a);
	float shade = clamp(dot(paint.rgb, vec3(.299, .587, .114)) / .125, .13, 1.60);
	ALBEDO = mix(paint.rgb, coat_color.rgb * shade, coat * recolor);
	ROUGHNESS = 1.0;
}
