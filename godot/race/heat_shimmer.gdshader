shader_type canvas_item;
render_mode unshaded;

uniform sampler2D screen : hint_screen_texture, repeat_disable, filter_linear;
uniform float clock = 0.0;
uniform float strength = 0.0004;

void fragment() {
	vec2 uv = SCREEN_UV;
	float height = 1.0 - uv.y;
	float band = 1.0 - smoothstep(0.15, 0.62, height);
	uv.x += sin(height * 140.0 + clock * 7.0) * strength * band;
	COLOR = vec4(texture(screen, uv).rgb, 1.0);
}
