shader_type spatial;
render_mode specular_disabled;

uniform sampler2D coat_atlas : source_color, filter_linear_mipmap, repeat_disable;
uniform vec4 coat_color : source_color;

void fragment() {
	vec3 base = texture(coat_atlas, UV).rgb;
	vec3 display = pow(base, vec3(1.0 / 2.2));
	float red = max(display.r, .001);
	// The paint regions use the neutral cream base; warm gold and dark tack
	// fall outside the range selected for recoloring.
	float coat = smoothstep(.25, .54, display.r);
	coat *= smoothstep(.55, .72, display.b / red);
	float shade = clamp(dot(base, vec3(.299, .587, .114)) / .62, .06, 1.55);
	ALBEDO = mix(base, coat_color.rgb * shade, coat);
	ROUGHNESS = 1.0;
}
