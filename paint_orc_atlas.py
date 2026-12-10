"""Repaint the generated orc driver's UV atlas from the supplied turnaround."""
import argparse
import io
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image


from paint_driver_atlas import sample_image, smooth


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path, help="Orc turnaround PNG")
    args = parser.parse_args()
    asset_dir = Path(__file__).resolve().parent / "assets"
    data = (asset_dir / "orc-driver-source.glb").read_bytes()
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
    face = np.asarray(Image.open(args.reference).convert("RGB"))
    paint = atlas.astype(np.float32)
    r, g, b = np.moveaxis(paint, 2, 0)
    ratio = g / np.maximum(r, 1)
    skin = smooth(.61, .74, ratio) * (1 - smooth(.48, .63, b / np.maximum(r, 1)))
    skin *= smooth(65, 130, r) * (1 - smooth(191, 230, r))
    cloth = (1 - smooth(.38, .54, ratio)) * smooth(24, 55, r - b)
    leather = smooth(.40, .51, ratio) * (1 - smooth(.58, .68, ratio))
    leather *= smooth(25, 51, r - b) * (1 - smooth(130, 172, r))
    for target, reference, weight in [
        (face[32, 331], 177, skin * .55),
        (face[195, 330], 113, cloth * .75),
        (face[412, 282], 116, leather * .32),
    ]:
        shade = np.clip((r / reference) ** .87, .15, 1.55)
        paint += (target * shade[..., None] - paint) * weight[..., None]

    graded = paint.copy()
    projected = np.zeros((height, width), dtype=np.float32)
    for triangle in triangles:
        verts = xyz[triangle]
        glove_candidate = np.abs(verts[:, 0]).max() > .65
        if not glove_candidate and (verts[:, 1].max() < 1.57 or np.abs(verts[:, 0]).min() > .16):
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
        direction = barycentric @ normals[triangle, 2]
        rx = 333 + x * 265
        ry = np.interp(y, [1.69, 1.78, 1.84, 1.89, 1.95, 2.04],
                       [111, 91, 71, 57, 38, 16])
        sample = sample_image(face, rx, ry)
        face_width = np.interp(y, [1.69, 1.73, 1.80, 1.92, 2.04],
                               [.053, .081, .115, .116, .086])
        mask = (1 - smooth(face_width - .022, face_width, np.abs(x)))
        mask *= smooth(.049, .114, z) * smooth(.06, .40, direction)
        mask *= smooth(1.69, 1.73, y) * (1 - smooth(1.984, 2.03, y))
        # Exclude the turnaround backdrop and retain a soft transition into the original UVs.
        mask *= 1 - smooth(212, 247, sample.min(axis=-1))
        sample *= [1.0, 1.0, .97]
        # Match the exposed throat and underside to nearby olive skin.
        downward = -(barycentric @ normals[triangle, 1])
        jaw = smooth(1.585, 1.625, y) * (1 - smooth(1.744, 1.775, y))
        jaw *= (1 - smooth(.095, .132, np.abs(x))) * smooth(-.045, .025, z)
        jaw *= np.maximum(1 - smooth(.15, .58, direction), 1 - smooth(1.66, 1.72, y))
        jaw_color = np.array([163, 139, 58]) * (1 - .09 * smooth(.1, .9, downward))[..., None]
        sample += (jaw_color - sample) * jaw[..., None]
        mask = np.maximum(mask, jaw)

        if glove_candidate:
            original = atlas[dy, dx].astype(np.float32)
            pale = smooth(62, 106, original[..., 2])
            pale *= smooth(.49, .69, original[..., 2] / np.maximum(original[..., 0], 1))
            glove = smooth(.65, .71, np.abs(x)) * pale
            glove_color = np.array([99, 57, 34])
            sample += (glove_color - sample) * glove[..., None]
            mask = np.maximum(mask, glove)
        mask *= barycentric.min(axis=-1) >= -1e-5
        current = projected[dy, dx]
        select = mask > current
        iy, ix = dy[select], dx[select]
        color = sample[select]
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
    output = asset_dir / "orc-driver-repaint.png"
    Image.fromarray(np.uint8(np.rint(np.clip(paint, 0, 255)))).save(output)
    print(f"Baked {width}x{height} atlas with {np.count_nonzero(projected > .25)} retouched texels.")


if __name__ == "__main__":
    main()
