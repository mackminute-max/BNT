shader_type spatial;
render_mode cull_disabled;

void fragment() {
	float helix = UV.x - UV.y * 3.0;
	float lay = 0.5 + 0.5 * cos(TAU * helix);
	float ridge = smoothstep(0.12, 0.83, lay);
	float fiber = 0.5 + 0.5 * sin(TAU * (helix * 3.0 + UV.y * 13.0));
	vec3 jute = mix(vec3(0.19, 0.097, 0.036), vec3(0.48, 0.286, 0.115),
		ridge * 0.76 + fiber * 0.24);
	ALBEDO = jute * (0.84 + 0.16 * sin(TAU * (UV.x / 17.0 + UV.y)));
	ROUGHNESS = 0.95;
}
