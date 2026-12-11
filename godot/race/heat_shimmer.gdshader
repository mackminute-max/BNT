shader_type canvas_item;
render_mode unshaded;

uniform sampler2D screen : hint_screen_texture, repeat_disable, filter_linear;
uniform float clock = 0.0;

void fragment() {
	vec2 uv = SCREEN_UV;
	float band = smoothstep(0.29, 0.44, uv.y) * (1.0 - smoothstep(0.54, 0.68, uv.y));
	float ripple = sin(uv.y * 265.0 + uv.x * 44.0 + clock * 5.0);
	vec2 offset = vec2(ripple, sin(uv.x * 126.0 - clock * 7.0) * 0.36) * band * 0.0016;
	COLOR = vec4(texture(screen, uv + offset).rgb, band);
}
