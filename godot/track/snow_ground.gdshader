shader_type spatial;

uniform sampler2D grass_tile : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D snow_tile : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
varying vec2 ground_position;

void vertex() {
	ground_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz;
}

void fragment() {
	vec2 p = ground_position;
	float patches = sin(p.x * 0.09 + sin(p.y * 0.06)) * cos(p.y * 0.12)
		+ 0.33 * sin(p.x * 0.29 + p.y * 0.18);
	float snow = smoothstep(0.12, 0.63, patches);
	ALBEDO = mix(texture(grass_tile, p * 0.5).rgb, texture(snow_tile, p * 0.5).rgb, snow);
	ROUGHNESS = 0.94;
}
