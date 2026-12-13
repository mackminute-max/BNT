shader_type spatial;
render_mode unshaded, cull_front, depth_draw_never, world_vertex_coords, shadows_disabled;
uniform float pixels = 1.75;
uniform float width = 0.038;

void vertex() {
	vec4 clip = PROJECTION_MATRIX * VIEW_MATRIX * vec4(VERTEX, 1.0);
	if (clip.w > 0.05) {
		vec4 shell = PROJECTION_MATRIX * VIEW_MATRIX * vec4(VERTEX + normalize(NORMAL) * width, 1.0);
		vec2 delta = (shell.xy / max(shell.w, 0.01) - clip.xy / clip.w) * VIEWPORT_SIZE * 0.5;
		float projected_width = length(delta);
		vec2 nudge = delta * (max(projected_width, pixels) / max(projected_width, 0.001));
		clip.xy += nudge * 2.0 * clip.w / VIEWPORT_SIZE;
	}
	POSITION = clip;
}

void fragment() {
	ALBEDO = vec3(0.009, 0.007, 0.010);
}

