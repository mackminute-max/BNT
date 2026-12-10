"""Bake region-limited coat and head retouches into the horse's existing UV atlas."""
from functools import cache
import io
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image, ImageFilter


def smooth(lo, hi, value):
    t = np.clip((value - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def soft_outline(x, y, corners, feather=(-11, 14)):
    inside = np.zeros(x.shape, dtype=bool)
    distance = np.full(x.shape, np.inf)
    for (ax, ay), (bx, by) in zip(corners, corners[1:] + corners[:1]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        distance = np.minimum(distance, np.hypot(x - ax - t * dx, y - ay - t * dy))
        if dy:
            inside ^= ((ay > y) != (by > y)) & (x < ax + (y - ay) * dx / dy)
    return smooth(*feather, np.where(inside, distance, -distance))


def eye_patch(x, y, z, nx, base):
    # Silhouettes traced from the orthographic Godot renders of the two eyes.
    px = 525 - np.sign(x) * (z - .67) * (590 / .44)
    py = 295 - (y - 1.64) * (590 / .44)
    left = [(497, 308), (511, 270), (523, 235), (552, 209), (589, 218),
            (635, 235), (609, 246), (581, 258), (578, 277), (587, 310),
            (608, 334), (588, 347), (557, 367), (531, 342)]
    right = [(450, 237), (487, 212), (525, 209), (550, 228), (556, 264),
             (551, 305), (531, 328), (503, 360), (469, 356), (457, 330),
             (461, 305), (474, 273)]
    outline = np.where(x < 0, soft_outline(px, py, left), soft_outline(px, py, right))
    r, g, b = np.moveaxis(base, -1, 0)
    gold = smooth(117, 180, r) * smooth(65, 105, r - b)
    gold *= smooth(.59, .71, g / np.maximum(r, 1))
    near_eye = np.where(x < 0, smooth(549, 568, px), 1 - smooth(477, 495, px))
    gold *= 1 - near_eye * smooth(253, 275, py)
    facing = smooth(.022, .070, np.abs(x)) * smooth(.10, .48, np.abs(nx))
    return outline * (1 - gold) * facing


# Orthographic profiles traced around the mane, forelock and tail silhouettes.
HAIR_PROFILES = {
    -1: [
        [(476, 199), (504, 193), (518, 180), (514, 176), (542, 147), (567, 114),
         (553, 111), (569, 92), (607, 69), (649, 48), (687, 48), (693, 55),
         (682, 76), (683, 88), (657, 112), (623, 147), (621, 133), (611, 146),
         (600, 178), (581, 198), (582, 177), (571, 187), (548, 204), (532, 216), (487, 215)],
        [(713, 61), (730, 65), (749, 83), (755, 114), (745, 116), (737, 104),
         (727, 97), (711, 94), (718, 81)],
        [(244, 247), (258, 215), (280, 203), (310, 201), (339, 218), (330, 227),
         (323, 247), (318, 269), (316, 290), (316, 308), (303, 328), (258, 341), (247, 313)],
    ],
    1: [
        [(350, 52), (360, 47), (403, 48), (452, 67), (478, 81), (493, 110),
         (477, 110), (507, 143), (537, 178), (525, 181), (541, 194), (574, 202),
         (564, 216), (518, 215), (493, 203), (474, 187), (465, 169), (466, 199),
         (448, 178), (437, 148), (423, 132), (422, 149), (398, 124), (376, 103),
         (361, 91), (367, 76)],
        [(331, 62), (340, 79), (340, 92), (325, 95), (309, 112), (295, 115),
         (299, 91), (313, 72)],
        [(713, 219), (738, 201), (776, 200), (796, 223), (804, 279), (794, 340),
         (756, 331), (736, 318), (733, 296), (733, 271), (728, 246), (720, 229)],
    ],
}


@cache
def profile_masks(side):
    masks = []
    for contour in HAIR_PROFILES[side]:
        points = np.asarray(contour)
        left, top = points.min(axis=0) - 4
        right, bottom = points.max(axis=0) + 4
        rows, cols = np.mgrid[top * 2:bottom * 2 + 1, left * 2:right * 2 + 1]
        raster = soft_outline(cols * .5, rows * .5, contour, (-1.5, 2.0))
        masks.append((left, top, raster))
    return masks


def sample_profile(px, py, profile):
    left, top, raster = profile
    x = np.clip(np.rint((px - left) * 2).astype(int), 0, raster.shape[1] - 1)
    y = np.clip(np.rint((py - top) * 2).astype(int), 0, raster.shape[0] - 1)
    return raster[y, x]


def hair_coverage(x, y, z, luma):
    px = 525 - np.sign(x) * z * (590 / 2.12)
    py = 295 - (y - 1.02) * (590 / 2.12)
    mask = np.zeros_like(y)
    for side in HAIR_PROFILES:
        mane, forelock, tail = (sample_profile(px, py, mask) for mask in profile_masks(side))
        mane *= 1.0 - smooth(.20, .24, np.abs(x))
        forelock *= 1.0 - smooth(.11, .17, np.abs(x))
        tail *= 1.0 - smooth(.12, .19, np.abs(x))
        # The side silhouette also projects onto the cream rump behind the tail.
        rear_top = (1.0 - smooth(.058, .081, np.abs(x))) * smooth(1.194, 1.228, y)
        rear_top *= smooth(.752, .795, -z)
        tail *= np.maximum(1.0 - smooth(89, 148, luma), np.maximum(smooth(.86, .92, -z), rear_top))
        mask = np.maximum(mask, np.where(x * side >= 0, np.maximum(np.maximum(mane, forelock), tail), 0.0))
    return mask


def retouch_horse():
    assets = Path(__file__).resolve().parent / "assets"
    glb = (assets / "generated-horse.glb").read_bytes()
    size = struct.unpack_from("<I", glb, 12)[0]
    meta = json.loads(glb[20:20 + size])
    binary = memoryview(glb)[28 + size:]

    def view(index):
        spec = meta["bufferViews"][index]
        offset = spec.get("byteOffset", 0)
        return binary[offset:offset + spec["byteLength"]]

    def values(index, columns):
        spec = meta["accessors"][index]
        dtype = {5123: "<u2", 5125: "<u4", 5126: "<f4"}[spec["componentType"]]
        return np.frombuffer(view(spec["bufferView"]), dtype=dtype,
                             offset=spec.get("byteOffset", 0)).reshape(-1, columns)

    primitive = meta["meshes"][0]["primitives"][0]
    attributes = primitive["attributes"]
    points = values(attributes["POSITION"], 3).copy()
    low, high = points.min(axis=0), points.max(axis=0)
    points -= [(low[0] + high[0]) / 2, low[1], 0]
    normals = values(attributes["NORMAL"], 3)
    triangles = values(primitive["indices"], 3)
    texture = Image.open(io.BytesIO(view(meta["images"][0]["bufferView"]))).convert("RGB")
    original = np.asarray(texture).astype(np.float32)
    height, width = original.shape[:2]
    uv = values(attributes["TEXCOORD_0"], 2) * [width, height] - 0.5
    softened = np.asarray(texture.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)
    detail = original - softened
    change = np.zeros_like(original)
    coverage = np.zeros((height, width), np.float32)

    for triangle in triangles:
        verts = points[triangle]
        can_be_hair = verts[:, 1].max() > 1.28 or verts[:, 2].min() < -.65
        if not can_be_hair and verts[:, 1].min() > 1.20 and verts[:, 2].max() < .47:
            continue
        a, b, c = uv[triangle]
        lo = np.maximum(np.floor(np.min([a, b, c], axis=0)).astype(int), 0)
        hi = np.minimum(np.ceil(np.max([a, b, c], axis=0)).astype(int), [width - 1, height - 1])
        if (hi < lo).any():
            continue
        row, col = np.mgrid[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1]
        u, v = b - a, c - a
        determinant = u[0] * v[1] - u[1] * v[0]
        if abs(determinant) < 1e-6:
            continue
        dx, dy = col - a[0], row - a[1]
        w1 = (dx * v[1] - dy * v[0]) / determinant
        w2 = (u[0] * dy - u[1] * dx) / determinant
        bary = np.stack([1 - w1 - w2, w1, w2], axis=-1)
        x, y, z = np.moveaxis(bary @ verts, -1, 0)
        nx, ny, _ = np.moveaxis(bary @ normals[triangle], -1, 0)
        base = original[row, col]
        luma = base @ [.299, .587, .114]

        # Retain the hoof caps. Repaint broad black markings in the coat,
        # and taper the lift into the intact shading higher up the legs.
        legs = smooth(.085, .155, y) * (1 - smooth(.82, 1.15, y))
        legs *= smooth(.035, .095, np.abs(x))
        legs *= np.maximum(1 - smooth(-.50, -.38, z), smooth(.12, .23, z))
        belly = smooth(.61, .76, y) * (1 - smooth(.92, 1.17, y))
        belly *= smooth(-.69, -.52, z) * (1 - smooth(.21, .37, z))
        belly *= np.maximum(smooth(.07, .48, -ny), 1 - smooth(24, 78, luma))
        # Dark, nearly neutral pixels on the forechest include the strap edge.
        # Warm leather already has red/chroma and falls out of this mask.
        chroma = base[..., 0] - base[..., 2]
        leather = smooth(29, 62, chroma) * (1 - smooth(114, 158, luma))
        coat = np.maximum(legs, belly) * (1 - .94 * leather)
        coat *= 1 - smooth(144, 204, luma)
        under = np.maximum(smooth(.02, .76, -ny), .50 * (1 - smooth(.04, .15, np.abs(x))))
        coat_value = .88 - .23 * under + .12 * smooth(40, 160, luma)
        cream = np.array([229, 202, 183]) * coat_value[..., None]
        coat_delta = (cream - base) * coat[..., None]

        # Work on the existing artwork: calm noisy shading, then recover
        # the existing edges of the eyes, muzzle, mane and bridle.
        head = smooth(1.34, 1.56, y) * smooth(.48, .65, z)
        head_detail = detail[row, col]
        pale = smooth(125, 208, luma)
        warm_head = base + np.array([5.0, -2.0, -8.0]) * pale[..., None]
        warm_head += np.clip(head_detail, -22, 22) * (.36 - .72 * pale)[..., None]
        head_delta = (warm_head - base) * head[..., None]
        patch = eye_patch(x, y, z, nx, base) if verts[:, 2].max() > .57 and verts[:, 1].min() < 1.71 and verts[:, 1].max() > 1.58 else np.zeros_like(y)
        coat_match = np.array([235, 214, 199]) * (.94 + .08 * smooth(1.59, 1.71, y))[..., None]
        head_delta += (coat_match - base - head_delta) * patch[..., None]
        hair = hair_coverage(x, y, z, luma) if can_be_hair else np.zeros_like(y)
        paint_delta = coat_delta + head_delta
        paint_delta += (np.array([62, 40, 31]) - base - paint_delta) * hair[..., None]
        # Carry the dark hoof wall around all four feet, including the inner faces.
        coronet = .091 + .14 * np.clip(z + .67, -.08, .10)
        hind_hoof = (1.0 - smooth(coronet - .007, coronet + .008, y))
        hind_hoof *= 1.0 - smooth(-.50, -.42, z)
        fore_coronet = .091 + .14 * np.clip(z - .32, -.08, .10)
        fore_hoof = (1.0 - smooth(fore_coronet - .007, fore_coronet + .008, y))
        fore_hoof *= smooth(.14, .20, z)
        hoof = np.maximum(hind_hoof, fore_hoof)
        hoof_color = np.array([40, 27, 24]) * (.84 + .18 * smooth(15, 185, luma))[..., None]
        paint_delta += (hoof_color - base - paint_delta) * hoof[..., None]
        mask = np.maximum.reduce([coat, head, patch, hair, hoof])
        mask *= bary.min(axis=-1) >= -1e-5
        select = mask > coverage[row, col]
        iy, ix = row[select], col[select]
        change[iy, ix] = paint_delta[select]
        coverage[iy, ix] = mask[select]

    # Pad retouched UV edges so bilinear filtering does not expose old black seams.
    covered = coverage > .001
    for _ in range(3):
        expanded = covered.copy()
        for axis, offset in [(0, -1), (0, 1), (1, -1), (1, 1)]:
            new = np.roll(covered, offset, axis) & ~expanded
            change[new] = np.roll(change, offset, axis)[new]
            expanded |= new
        covered = expanded
    result = np.uint8(np.rint(np.clip(original + change, 0, 255)))
    Image.fromarray(result).save(assets / "generated-horse-repaint.png")
    print(f"Baked {width}x{height} retouched atlas.")


if __name__ == "__main__":
    retouch_horse()
