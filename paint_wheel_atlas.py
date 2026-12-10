"""Repaint the chariot wheel's UV atlas from the supplied turnaround."""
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
    parser.add_argument("reference", type=Path, help="Wheel turnaround PNG")
    args = parser.parse_args()
    asset_dir = Path(__file__).resolve().parent / "assets"
    data = (asset_dir / "chariot-wheel.glb").read_bytes()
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
    xyz -= (xyz.min(axis=0) + xyz.max(axis=0)) * .5
    xyz /= .9787
    normals = accessor(attrs["NORMAL"], 3)
    triangles = accessor(primitive["indices"], 1).reshape(-1, 3)
    atlas = np.asarray(Image.open(io.BytesIO(view(gltf["images"][0]["bufferView"]))).convert("RGB"))
    height, width = atlas.shape[:2]
    uv = accessor(attrs["TEXCOORD_0"], 2) * [width, height] - .5
    ref = np.asarray(Image.open(args.reference).convert("RGB"))
    paint = atlas.astype(np.float32)
    graded = paint.copy()
    projected = np.zeros((height, width), dtype=np.float32)
    for triangle in triangles:
        verts = xyz[triangle]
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
        radius = np.hypot(y, z)
        angle = np.arctan2(z, y)
        side = barycentric @ normals[triangle, 0]
        # Wrap the cracks and scuffs from the reference ring around the tread.
        ring_radius = np.interp(radius, [.76, .84, .98, 1.025], [157, 171, 195, 198])
        ring_radius = np.where(np.abs(side) < .44, 184 + np.clip(x * 91, -12, 12), ring_radius)
        ring = sample_image(ref, 854 + np.sin(angle) * ring_radius, 298 - np.cos(angle) * ring_radius)
        # Sample the top wooden spoke along its grain. Repeat it with slight
        # variation on the other spokes, following their local angle.
        spoke_angle = (angle + np.pi / 8) % (np.pi / 4) - np.pi / 8
        spoke_u = np.clip(spoke_angle / .30, -.91, .91)
        distance = np.clip((radius - .27) / .52, 0, 1)
        wood = sample_image(ref, 854 + spoke_u * (14 + 6 * distance), 231 - distance * 86)
        wood *= (0.96 + .052 * np.cos(5 * angle))[..., None]
        rim = smooth(.72, .80, radius)
        sample = wood + (ring - wood) * rim[..., None]
        # The two hub faces use separate artwork from the cap and cup views.
        hub_r = np.clip(radius * 196, 0, 60)
        hub_y = np.where(x > 0, 295, 885)
        hub = sample_image(ref, 854 + np.sin(angle) * hub_r, hub_y - np.cos(angle) * hub_r)
        hub_mask = 1 - smooth(.26, .33, radius)
        sample += (hub - sample) * hub_mask[..., None]
        mask = barycentric.min(axis=-1) >= -1e-5
        iy, ix = dy[mask], dx[mask]
        paint[iy, ix] = sample[mask]
        projected[iy, ix] = 1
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
    output = asset_dir / "chariot-wheel-repaint.png"
    Image.fromarray(np.uint8(np.rint(np.clip(paint, 0, 255)))).save(output)
    print(f"Baked {width}x{height} atlas with {np.count_nonzero(projected > .25)} retouched texels.")


if __name__ == "__main__":
    main()
