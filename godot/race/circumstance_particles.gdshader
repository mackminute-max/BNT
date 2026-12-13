shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;

uniform vec4 tint : source_color = vec4(1.0);
uniform bool streak = false;
uniform float slant = 0.0;

void vertex() {
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(
		INV_VIEW_MATRIX[0] * length(MODEL_MATRIX[0].xyz),
		INV_VIEW_MATRIX[1] * length(MODEL_MATRIX[1].xyz),
		INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
	VERTEX.x += VERTEX.y * slant;
}

void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float shape = 1.0 - smoothstep(0.12, 1.0, length(p));
	if (streak) {
		shape = (1.0 - smoothstep(0.2, 1.0, abs(p.x))) * (1.0 - abs(p.y));
	}
	ALBEDO = tint.rgb;
	ALPHA = shape * tint.a * COLOR.a;
}
