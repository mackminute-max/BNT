"""Build Frostgate's repaint from its GLB UVs. Run with Python, Pillow and NumPy."""
import io
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image


ASSETS = Path(__file__).resolve().parent / "assets"


def load_gate():
    raw = (ASSETS / "gate_textured_mesh.glb").read_bytes()
    json_length = struct.unpack_from("<I", raw, 12)[0]
    document = json.loads(raw[20:20 + json_length])
    binary = memoryview(raw)[28 + json_length:]
    primitive = document["meshes"][0]["primitives"][0]

    def accessor(index, width):
        entry = document["accessors"][index]
        view = document["bufferViews"][entry["bufferView"]]
        dtype = {5123: "<u2", 5125: "<u4", 5126: "<f4"}[entry["componentType"]]
        components = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[entry["type"]]
        return np.frombuffer(binary, dtype=dtype, count=entry["count"] * components,
                             offset=view.get("byteOffset", 0) + entry.get("byteOffset", 0)).reshape(-1, width)

    embedded = document["bufferViews"][document["images"][0]["bufferView"]]
    start = embedded.get("byteOffset", 0)
    image = Image.open(io.BytesIO(binary[start:start + embedded["byteLength"]])).convert("RGB")
    return (image, accessor(primitive["attributes"]["POSITION"], 3),
            accessor(primitive["attributes"]["TEXCOORD_0"], 2), accessor(primitive["indices"], 3))


def unwrap_positions(size, vertices, uv, triangles):
    width, height = size
    positions = np.full((height, width, 3), np.nan, dtype=np.float32)
    pixel_uv = uv * np.array([width, height], dtype=np.float32) - 0.5
    for ids in triangles:
        a, b, c = pixel_uv[ids]
        lower = np.maximum(np.ceil(np.minimum(np.minimum(a, b), c)).astype(int), 0)
        upper = np.minimum(np.floor(np.maximum(np.maximum(a, b), c)).astype(int), [width - 1, height - 1])
        x0, y0 = lower
        x1, y1 = upper
        if x0 > x1 or y0 > y1:
            continue
        ab, ac = b - a, c - a
        det = ab[0] * ac[1] - ab[1] * ac[0]
        if abs(det) < 1e-5:
            continue
        y, x = np.ogrid[y0:y1 + 1, x0:x1 + 1]
        u = ((x - a[0]) * ac[1] - (y - a[1]) * ac[0]) / det
        v = (ab[0] * (y - a[1]) - ab[1] * (x - a[0])) / det
        mask = (u >= -0.001) & (v >= -0.001) & (u + v <= 1.001)
        pa, pb, pc = vertices[ids]
        positions[y0:y1 + 1, x0:x1 + 1][mask] = (
            pa + u[mask, None] * (pb - pa) + v[mask, None] * (pc - pa))
    return positions


def smooth(low, high, value):
    t = np.clip((value - low) / (high - low), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def blend(a, b, weight):
    start = np.asarray(a, dtype=np.float32)
    end = np.asarray(b, dtype=np.float32)
    return start + (end - start) * weight.astype(np.float32, copy=False)[..., None]


def paint(image, positions):
    source = np.asarray(image, dtype=np.float32) / 255.0
    red, green, blue = np.moveaxis(source, -1, 0)
    light = red * 0.24 + green * 0.62 + blue * 0.14
    valid = np.isfinite(positions[..., 0])
    x, y, z = np.moveaxis(np.nan_to_num(positions), -1, 0)
    # Use the original artwork to locate boundaries on the fused mesh.
    orange = smooth(0.045, 0.22, red - green) * smooth(0.105, 0.285, red - blue)
    neutral = 1.0 - smooth(0.075, 0.26, red - blue)
    footing = 1.0 - smooth(-0.325, -0.275, y)
    end = np.abs(x)
    post = smooth(0.70, 0.77, end) * (1.0 - smooth(0.16, 0.22, y))
    brace = smooth(0.57, 0.64, end) * (1.0 - smooth(0.73, 0.80, end)) * (1.0 - smooth(0.15, 0.25, y))
    braid_area = np.maximum(post, smooth(0.35, 0.48, end))
    rope = neutral * smooth(0.33, 0.68, light) * braid_area * (1.0 - footing)
    rope *= 1.0 - smooth(0.249, 0.33, y)
    # Sampled from this GLB in model space. Captures both light and shadow sides.
    coil_x = end + np.where(x > 0.0, 0.008, 0.0)
    beam_coils = smooth(0.437, 0.449, coil_x) * (1.0 - smooth(0.503, 0.517, coil_x))
    beam_coils *= smooth(0.190, 0.220, y) * (1.0 - smooth(0.339, 0.365, y))
    # These crossbar coils now have their own geometry. Tone down the old
    # painted bands beneath them so the gaps read as timber.
    rope *= 1.0 - beam_coils * 0.91
    snow = neutral * smooth(0.47, 0.81, light) * np.maximum(footing, smooth(0.267, 0.312, y))
    bracket_x = end + np.where(x > 0.0, 0.004, 0.0)
    iron = smooth(0.209, 0.219, bracket_x) * (1.0 - smooth(0.257, 0.267, bracket_x))
    iron *= smooth(0.184, 0.215, y) * (1.0 - smooth(0.348, 0.372, y))

    # Grain runs across the beam, along the uprights, and diagonally on the braces.
    along = x * (1.0 - post) + y * post
    across = y * (1.0 - post) + x * post
    along = along * (1.0 - brace) + (end - y) * brace
    across = across * (1.0 - brace) + (end + y) * brace
    waviness = np.sin(along * 29.0 + z * 21.0) * 0.80 + np.sin(along * 91.0) * 0.23
    grain = 0.5 + 0.5 * np.sin(across * 285.0 + z * 42.0 + waviness)
    coarse = 0.5 + 0.5 * np.sin(across * 111.0 + z * 59.0 + waviness)
    fissure = smooth(0.83, 0.99, grain) * smooth(-0.36, 0.58, np.sin(along * 51.0 + across * 96.0))
    fine = 0.5 + 0.5 * np.sin(across * 633.0 + z * 71.0 + waviness * 2.7)
    weather = 0.5 + 0.5 * np.sin(along * 20.0 + np.sin(across * 83.0) * 1.7 + z * 34.0)
    brown = blend([0.185, 0.099, 0.056], [0.53, 0.352, 0.234],
                  np.clip(0.20 * grain + 0.27 * coarse + 0.08 * fine + 0.13 * weather + 0.18 * light + 0.14 * orange, 0, 1))
    brown = blend(brown, [0.111, 0.059, 0.037], fissure * (0.38 + 0.16 * weather))
    shadow = 1.0 - smooth(0.06, 0.27, light)
    brown *= (1.0 - shadow * 0.36)[..., None]

    coil_angle = np.arctan2(z, y - 0.274)
    twist = 0.5 + 0.5 * np.sin(end * 570.0 - coil_angle * 7.0)
    lay = 0.5 + 0.5 * np.sin(105.0 * x + 203.0 * y - 84.0 * z)
    lay = lay * (1.0 - beam_coils) + twist * beam_coils
    jute = blend([0.45, 0.305, 0.159], [0.89, 0.756, 0.531], 0.24 + 0.39 * light + 0.32 * lay)
    mottled = 0.5 + 0.5 * np.sin(x * 89.0 + z * 116.0 + 2.0 * np.sin(y * 126.0))
    stone = blend([0.23, 0.232, 0.252], [0.61, 0.572, 0.542], 0.64 * light + 0.21 * mottled)
    frost = blend([0.67, 0.735, 0.805], [0.94, 0.951, 0.962], 0.78 * light + 0.12 * mottled)
    bevel = smooth(0.214, 0.226, bracket_x) * (1.0 - smooth(0.244, 0.259, bracket_x))
    iron_color = blend([0.22, 0.234, 0.260], [0.46, 0.474, 0.496],
                       0.54 * light + 0.23 * mottled + (1.0 - bevel) * 0.20)
    painted = blend(brown, stone, footing)
    painted = blend(painted, jute, rope * 0.96)
    painted = blend(painted, iron_color, iron * 0.90)
    painted = blend(painted, frost, snow * 0.95)
    # Keep a subtle amount of the original small-scale hand-painted detail.
    painted *= (0.90 + light * 0.18)[..., None]
    rough = (0.91 - rope * 0.025 - iron * 0.16 - snow * 0.08 + fissure * 0.034)
    # Extend painted edge pixels into empty atlas gutters for texture filtering.
    for _ in range(6):
        for axis, shift in [(0, 1), (0, -1), (1, 1), (1, -1)]:
            offered = np.roll(valid, shift, axis=axis)
            if axis == 0:
                offered[0 if shift > 0 else -1, :] = False
            else:
                offered[:, 0 if shift > 0 else -1] = False
            take = offered & ~valid
            painted[take] = np.roll(painted, shift, axis=axis)[take]
            rough[take] = np.roll(rough, shift, axis=axis)[take]
            valid[take] = True
    return painted, rough


if __name__ == "__main__":
    image, vertices, uv, triangles = load_gate()
    positions = unwrap_positions(image.size, vertices, uv, triangles)
    base_map = np.empty((image.height, image.width, 3), dtype=np.uint8)
    rough_map = np.empty((image.height, image.width), dtype=np.uint8)
    for row in range(0, image.height, 256):
        last = min(row + 256, image.height)
        top, bottom = max(row - 12, 0), min(last + 12, image.height)
        base, roughness = paint(image.crop((0, top, image.width, bottom)), positions[top:bottom])
        valid_rows = slice(row - top, last - top)
        base_map[row:last] = np.clip(base[valid_rows], 0, 1) * 255 + 0.5
        rough_map[row:last] = np.clip(roughness[valid_rows], 0, 1) * 255 + 0.5
    Image.fromarray(base_map).save(ASSETS / "gate-repaint-albedo.png")
    Image.fromarray(rough_map).save(ASSETS / "gate-repaint-roughness.png")
