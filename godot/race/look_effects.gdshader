shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never, depth_test_disabled, shadows_disabled, blend_mix;

uniform sampler2D scene_color : hint_screen_texture, repeat_disable, filter_linear;
uniform sampler2D scene_depth : hint_depth_texture, repeat_disable, filter_nearest;
uniform vec3 ink : source_color = vec3(0.07843, 0.04706, 0.06275);
uniform vec3 lift : source_color = vec3(0.06275, 0.09412, 0.18824);
uniform float lift_amount = 0.0;
uniform vec3 gain : source_color = vec3(1.0);
uniform float saturation = 1.28;
uniform float brightness = 1.02;
uniform float ink_far = 510.0;

void vertex() {
	POSITION = vec4(VERTEX.xy, 1.0, 1.0);
}

// In reverse-Z perspective projection, depth is affine in reciprocal distance.
float inverse_distance(vec2 uv, vec2 coefficients) {
	return max(texture(scene_depth, uv).x * coefficients.x + coefficients.y, 0.000001);
}

void fragment() {
	vec2 uv = SCREEN_UV;
	vec2 pixel = 1.0 / VIEWPORT_SIZE;
	vec3 color = texture(scene_color, uv).rgb;
	float band = smoothstep(0.22, 0.5, abs(1.0 - uv.y - 0.47)) * 0.35;
	if (band > 0.01) {
		vec2 radius = pixel * band * 2.6;
		for (int y = -1; y <= 1; y++) {
			for (int x = -1; x <= 1; x++) {
				if (x != 0 || y != 0) {
					float diagonal = (x != 0 && y != 0) ? 0.7 : 1.0;
					color += texture(scene_color, uv + vec2(float(x), float(y)) * radius * diagonal).rgb;
				}
			}
		}
		color /= 9.0;
	}

	vec2 coefficients = vec2(INV_PROJECTION_MATRIX[2].w, INV_PROJECTION_MATRIX[3].w);
	float center = inverse_distance(uv, coefficients);
	float distance_to_camera = 1.0 / center;
	if (distance_to_camera < ink_far) {
		vec2 width = pixel * 2.3;
		float left = inverse_distance(uv - vec2(width.x, 0.0), coefficients);
		float right = inverse_distance(uv + vec2(width.x, 0.0), coefficients);
		float top = inverse_distance(uv - vec2(0.0, width.y), coefficients);
		float bottom = inverse_distance(uv + vec2(0.0, width.y), coefficients);
		float laplacian = (abs(left + right - 2.0 * center) + abs(top + bottom - 2.0 * center)) / center;
		float jump = max(max(left, right), max(top, bottom)) - center;
		float edge = smoothstep(0.04, 0.1, laplacian) * step(0.0, jump)
			+ 0.7 * smoothstep(0.012, 0.03, laplacian);
		float fade = 1.0 - smoothstep(ink_far * 0.35, ink_far, distance_to_camera);
		color = mix(color, ink, clamp(edge * fade, 0.0, 1.0) * 0.9);
	}

	color *= brightness;
	color = (color + lift * lift_amount * (1.0 - color)) * gain;
	float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
	color = (mix(vec3(luminance), color, saturation) - 0.18) * 1.08 + 0.18;
	vec2 corner = uv - 0.5;
	color *= 1.0 - 0.14 * smoothstep(0.25, 0.85, dot(corner, corner) * 2.2);
	ALBEDO = max(color, vec3(0.0));
	ALPHA = 1.0;
}
