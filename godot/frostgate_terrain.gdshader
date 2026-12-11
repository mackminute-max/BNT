shader_type spatial;
render_mode cull_disabled, specular_disabled;

uniform sampler2D base_tile : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D blend_tile : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D base_roughness : repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D blend_roughness : repeat_enable, filter_linear_mipmap_anisotropic;
uniform bool track_surface = false;
uniform bool foothills = false;
uniform float half_width = 10.0;
varying vec2 world_ground;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f*f*(3.0-2.0*f);
	return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
		mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}

void vertex() {
	world_ground = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xz;
}

void fragment() {
	vec2 tile_uv = world_ground * .5;
	float broad = noise(world_ground * .11);
	float blend;
	if (track_surface) {
		float shoulder = smoothstep(max(half_width - 2.3, .0), half_width, abs(UV.x));
		blend = shoulder * mix(.23, .72, noise(world_ground * .31));
	} else {
		float drift = noise(world_ground * .14 + vec2(7.8, 12.1)) * .77;
		drift += noise(world_ground * .5) * .23;
		blend = smoothstep(.59, .71, drift);
		if (foothills) {
			blend = smoothstep(.64, .80, drift) * .70;
		}
	}
	vec2 blend_uv = tile_uv.yx * vec2(-1.0, 1.0) + vec2(.37, .63);
	ALBEDO = mix(texture(base_tile, tile_uv).rgb, texture(blend_tile, blend_uv).rgb, blend);
	ALBEDO *= mix(.86, 1.08, broad);
	ROUGHNESS = mix(texture(base_roughness, tile_uv).r, texture(blend_roughness, blend_uv).r, blend);
}
