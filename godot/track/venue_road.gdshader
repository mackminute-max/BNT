shader_type spatial;
render_mode cull_disabled, diffuse_burley;

uniform sampler2D tile : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec4 tint : source_color = vec4(1.0);

void fragment() {
	float detail = dot(texture(tile, UV).rgb, vec3(0.2126, 0.7152, 0.0722));
	ALBEDO = tint.rgb * mix(0.84, 1.18, smoothstep(0.04, 0.54, detail));
	ROUGHNESS = 0.94;
}
