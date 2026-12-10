"""Repaint the generated driver's UV atlas from the supplied turnaround."""
import argparse
import io
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image


def smooth(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def sample_image(image, x, y):
    x = np.clip(x, 0, image.shape[1] - 1.001)
    y = np.clip(y, 0, image.shape[0] - 1.001)
    px, py = x.astype(int), y.astype(int)
    fx, fy = (x - px)[..., None], (y - py)[..., None]
    return ((1 - fy) * ((1 - fx) * image[py, px] + fx * image[py, px + 1]) +
            fy * ((1 - fx) * image[py + 1, px] + fx * image[py + 1, px + 1]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("references", type=Path, help="Directory containing the four turnaround PNGs")
    args = parser.parse_args()
    asset_dir = Path(__file__).resolve().parent / "assets"
    data = (asset_dir / "t-pose-driver.glb").read_bytes()
    json_size = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20 + json_size])
    binary = memoryview(data)[28 + json_size:]

    def view(index):
        info = gltf["bufferViews"][index]
        start = info.get("byteOffset", 0)
        return binary[start:start + info["byteLength"]]

    def accessor(index, columns):
        spec = gltf["accessors"][index]
        dtype = {5123: "<u2", 5125: "<u4", 5126: "<f4"}[spec["componentType"]]
        return np.frombuffer(view(spec["bufferView"]), dtype=dtype,
                             offset=spec.get("byteOffset", 0),
                             count=spec["count"] * columns).reshape(-1, columns)

    primitive = gltf["meshes"][0]["primitives"][0]
    attrs = primitive["attributes"]
    xyz = accessor(attrs["POSITION"], 3).copy()
    low, high = xyz.min(axis=0), xyz.max(axis=0)
    xyz -= [(low[0] + high[0]) / 2, low[1], 0]
    xyz *= 2.04 / (high[1] - low[1])
    normals = accessor(attrs["NORMAL"], 3)
    triangles = accessor(primitive["indices"], 1).reshape(-1, 3)
    atlas = np.asarray(Image.open(io.BytesIO(view(gltf["images"][0]["bufferView"]))).convert("RGB"))
    height, width = atlas.shape[:2]
    uv = accessor(attrs["TEXCOORD_0"], 2) * [width, height] - 0.5
    refs = {
        angle: np.asarray(Image.open(args.references / f"BNT_Driver_TPose_{angle}.png").convert("RGB"))
        for angle in ("Front", "Back", "Side_Left", "Side_Right")
    }
    red = np.mean([refs["Front"][300, 278], refs["Back"][290, 316],
                   refs["Side_Left"][338, 338], refs["Side_Right"][337, 330]], axis=0)
    blue = refs["Front"][466, 320]
    leather = np.mean([refs["Side_Left"][645, 318], refs["Side_Right"][645, 320]], axis=0)
    # Grade the material families across the atlas. Keep the existing painted highlights and shadows.
    paint = atlas.astype(np.float32)
    r, g, b = np.moveaxis(paint, 2, 0)
    ratio = g / np.maximum(r, 1)
    red_mask = (1 - smooth(.43, .61, ratio)) * smooth(22, 54, r - b)
    blue_mask = smooth(8, 34, b - r) * smooth(20, 45, b)
    leather_mask = smooth(.44, .53, ratio) * (1 - smooth(.60, .72, ratio))
    leather_mask *= smooth(18, 48, r - b) * (1 - smooth(145, 215, r))
    for target, channel, weight, reference in [
        (leather, r, leather_mask * .27, 128),
        (red, r, red_mask * .56, 156),
        (blue, b, blue_mask * .41, 105),
    ]:
        shading = np.clip((channel / reference) ** .84, .12, 1.6)
        paint += (target * shading[..., None] - paint) * weight[..., None]

    # Project the painted facial features from the front onto their existing UV islands.
    # Use surface depth and direction to keep the projection off the far cheek and helmet.
    face = refs["Front"]
    graded = paint.copy()
    projected = np.zeros((height, width), dtype=np.float32)
    for triangle in triangles:
        verts = xyz[triangle]
        hand = np.abs(verts[:, 0]).max() > .69
        if not hand and (verts[:, 1].max() < 1.55 or verts[:, 1].min() > 1.96 or
                verts[:, 2].max() < 0.035 or normals[triangle, 2].max() < -0.42):
            continue
        a, c, d = uv[triangle]
        x0, y0 = np.maximum(np.floor(np.min([a, c, d], axis=0)).astype(int), 0)
        x1, y1 = np.minimum(np.ceil(np.max([a, c, d], axis=0)).astype(int), [width - 1, height - 1])
        if x1 < x0 or y1 < y0:
            continue
        dy, dx = np.mgrid[y0:y1 + 1, x0:x1 + 1]
        ax, ay = dx - a[0], dy - a[1]
        u, v = c - a, d - a
        determinant = u[0] * v[1] - u[1] * v[0]
        if abs(determinant) < 1e-6:
            continue
        w1 = (ax * v[1] - ay * v[0]) / determinant
        w2 = (u[0] * ay - u[1] * ax) / determinant
        w0 = 1 - w1 - w2
        barycentric = np.stack([w0, w1, w2], axis=-1)
        x, y, z = np.moveaxis(barycentric @ verts, -1, 0)
        if hand:
            original = atlas[dy, dx].astype(np.float32)
            pale = smooth(151, 218, original[..., 2])
            pale *= smooth(.62, .86, original[..., 2] / np.maximum(original[..., 0], 1))
            mask = pale * smooth(.68, .725, np.abs(x))
            mask *= barycentric.min(axis=-1) >= -1e-5
            current = projected[dy, dx]
            select = mask > current
            iy, ix = dy[select], dx[select]
            # The bright areas are baked into the atlas. Borrow the warm
            # skin color and keep a little of the highlight variation.
            tint = np.clip(original[select, 0] / 247, .80, 1.05)[:, None]
            skin = np.array([227, 151, 93]) * tint
            blend = (mask[select] - current[select]) / np.maximum(1 - current[select], 1e-5)
            paint[iy, ix] += (skin - paint[iy, ix]) * blend[:, None]
            projected[iy, ix] = mask[select]
            continue
        direction = barycentric @ normals[triangle, 2]
        # Register the illustrated eyes to the original neutral render. The
        # profile renders place the nose tip above the nostril and mouth.
        rx = 324 + (x - .004) * 298
        ry = np.interp(y, [1.63, 1.70, 1.725, 1.750, 1.805, 1.865, 1.90],
                       [213, 186, 177, 170, 155, 134, 120])
        sample = sample_image(face, rx, ry)
        cheek = np.interp(y, [1.63, 1.68, 1.77, 1.84, 1.89], [.047, .077, .109, .103, .078])
        mask = 1 - smooth(cheek - .020, cheek, np.abs(x))
        mask *= smooth(.049, .100, z) * smooth(.02, .36, direction)
        mask *= smooth(1.63, 1.66, y) * (1 - smooth(1.877, 1.901, y))

        # Match each profile independently. Keep this pass to cheek skin so it
        # can soften the front projection without introducing a second eye or lip.
        left = sample_image(refs["Side_Left"], 290 - (z - .105) * 525, ry)
        right = sample_image(refs["Side_Right"], 350 + (z - .105) * 525, ry)
        profile = np.where((x > 0)[..., None], left, right)
        profile_skin = smooth(120, 200, profile[..., 0]) * smooth(20, 52, profile[..., 0] - profile[..., 2])
        original = atlas[dy, dx].astype(np.float32)
        original_skin = smooth(120, 195, original[..., 0])
        original_skin *= smooth(.46, .61, original[..., 1] / np.maximum(original[..., 0], 1))
        original_skin *= smooth(24, 58, original[..., 0] - original[..., 2])
        profile_mix = smooth(.25, .65, np.abs(barycentric @ normals[triangle, 0]))
        profile_mix *= smooth(.055, .092, np.abs(x)) * original_skin
        profile_mix *= smooth(1.635, 1.67, y) * (1 - smooth(1.775, 1.812, y))
        profile_mix *= smooth(.035, .065, z) * (.72 + .28 * profile_skin)
        # Match the exposed cheek to the front skin, with a soft contact
        # shadow toward the helmet rim as the surface recedes.
        front_skin = sample_image(face, np.full_like(ry, 303.0), np.clip(ry, 163, 190))
        helmet_shadow = 1 - .18 * (1 - smooth(.044, .120, z))
        cheek_color = front_skin * helmet_shadow[..., None]
        sample += (cheek_color - sample) * profile_mix[..., None]
        mask = np.maximum(mask, profile_mix)
        # Keep the chin in the same palette as the cheek and darken the
        # underside continuously into the scarf and shirt neckline.
        down = -barycentric @ normals[triangle, 1]
        jaw_width = np.interp(y, [1.55, 1.63, 1.69], [.066, .086, .098])
        jaw_skin = smooth(107, 157, original[..., 0])
        jaw_skin *= smooth(.48, .60, original[..., 1] / np.maximum(original[..., 0], 1))
        jaw_skin *= smooth(26, 53, original[..., 0] - original[..., 2])
        jaw = jaw_skin * smooth(.026, .063, z) * (1 - smooth(jaw_width - .019, jaw_width, np.abs(x)))
        jaw *= smooth(1.558, 1.580, y) * (1 - smooth(1.666, 1.689, y))
        neckline = 1 - smooth(1.575, 1.655, y)
        underside = smooth(.10, .78, down)
        shade = 1 - .22 * underside - .40 * neckline
        jaw_color = sample_image(face, np.full_like(ry, 300.0), np.full_like(ry, 181.0))
        jaw_color *= shade[..., None]
        sample += (jaw_color - sample) * jaw[..., None]
        mask = np.maximum(mask, jaw)
        mask *= barycentric.min(axis=-1) >= -1e-5
        current = projected[dy, dx]
        select = mask > current
        iy, ix = dy[select], dx[select]
        # A warm, slightly muted transfer keeps the face consistent with the 3D lighting.
        color = sample[select] * [.97, .91, .88]
        blend = (mask[select] - current[select]) / np.maximum(1 - current[select], 1e-5)
        paint[iy, ix] += (color - paint[iy, ix]) * blend[:, None]
        projected[iy, ix] = mask[select]
    # Extend the repaint across UV island edges for filtered texture sampling.
    delta = paint - graded
    covered = projected > 0.0
    for _ in range(3):
        expanded = covered.copy()
        for axis, offset in [(0, -1), (0, 1), (1, -1), (1, 1)]:
            new = np.roll(covered, offset, axis) & ~expanded
            delta[new] = np.roll(delta, offset, axis)[new]
            expanded |= new
        covered = expanded
    paint = graded + delta
    output = asset_dir / "t-pose-driver-repaint.png"
    Image.fromarray(np.uint8(np.rint(np.clip(paint, 0, 255)))).save(output)
    print(f"Baked {width}x{height} atlas with {np.count_nonzero(projected > .25)} retouched texels.")


if __name__ == "__main__":
    main()
