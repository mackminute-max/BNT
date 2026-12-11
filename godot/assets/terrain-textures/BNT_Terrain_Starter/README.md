# Blood and Thunder · Terrain starter set

Four opaque 2 × 2 meter tiles with a shared detail scale. Each tile has its own base color, normal, roughness, and source height PNG. The Ironhold highlands informed the muted mineral, turf, and snow palette.

| Material | Filename stem |
| --- | --- |
| Compacted racing dirt | `terrain_packed_dirt_01` |
| Loose gravel | `terrain_loose_gravel_01` |
| Cold grass and soil | `terrain_cold_grass_soil_01` |
| Thin snow | `terrain_thin_snow_01` |

All files are 1024 × 1024. Base color uses 8-bit sRGB RGB. Normals use 8-bit RGB and OpenGL +Y. Roughness uses linear 8-bit grayscale with white as rough. Height uses linear 16-bit grayscale.

## Godot 4

1. Copy `terrain/bnt_starter` into your project so it appears at `res://terrain/bnt_starter`. Copy the `.png.import` files alongside their PNGs. Godot creates the platform-specific texture cache on import.
2. Assign a matching `.tres` to a mesh surface. The materials enable repeat, linear mipmapped anisotropic filtering, and a subtle normal strength. Their import settings enable mipmaps and VRAM compression for the three runtime maps. Leave **Normal Map Invert Y** off.
3. Start at one repeat per 2 meters in both directions. For a mesh whose UVs run 0–1 across its full width and length, use half those dimensions in meters as the U and V scale. For example, an 8 × 12 meter plane starts at UV scale (4, 6).
4. Use thin snow as a separate layer with the venue's terrain blend mask. The height PNGs are optional source maps for future blending or relief and can be kept with your source art. The supplied materials use base color, normal, and roughness.

For custom shaders, mark the base color sampler as `source_color` and sample the roughness and height as linear data. See [Godot material properties](https://docs.godotengine.org/en/stable/classes/class_basematerial3d.html) and [texture import options](https://docs.godotengine.org/en/stable/classes/class_resourceimportertexture.html).

## Previews

- `terrain_3x3_preview.png` shows nine repeats per material.
- `terrain_chase_camera_preview.png` projects the base colors onto flat ground from a 1.35-meter camera. It is a static preview.
