shader_type spatial;
render_mode cull_disabled, diffuse_burley;

uniform sampler2D tile : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec4 tint : source_color = vec4(1.0);
uniform bool wet = false;
uniform bool groomed = false;
uniform float traffic = 0.0;

void fragment() {
	float detail = dot(texture(tile, UV).rgb, vec3(0.2126, 0.7152, 0.0722));
	ALBEDO = tint.rgb * mix(0.84, 1.18, smoothstep(0.04, 0.54, detail));
	ROUGHNESS = 0.94;
	if (groomed) {
		float grooves = 0.5 + 0.5 * cos(UV.x * 28.0 + sin(UV.y * 0.24) * 0.24);
		vec3 clean = tint.rgb * mix(0.96, 1.13, detail) * mix(0.90, 1.08, grooves);
		ALBEDO = mix(clean, ALBEDO * 0.94, traffic * 0.73);
	}
	if (wet) {
		float sheen = smoothstep(0.26, 0.68, detail);
		ALBEDO *= mix(0.59, 0.82, sheen);
		ROUGHNESS = mix(0.36, 0.16, sheen);
		SPECULAR = 0.62;
	}
}
