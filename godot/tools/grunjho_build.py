import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

SOURCE = Path(sys.argv[1])
REFERENCE = Path(sys.argv[2])
buffer = SOURCE.read_bytes()
size = struct.unpack_from('<I', buffer, 12)[0]
g = json.loads(buffer[20:20+size])
binary = bytearray(buffer[28+size:])
p = g['meshes'][0]['primitives'][0]

def read(index):
    a = g['accessors'][index]
    v = g['bufferViews'][a['bufferView']]
    types = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}
    width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = np.dtype(types[a['componentType']])
    return np.ndarray((a['count'], width), dtype=dt, buffer=binary,
                      offset=v.get('byteOffset', 0)+a.get('byteOffset', 0),
                      strides=(v.get('byteStride', width*dt.itemsize), dt.itemsize)).copy()

pos, norm, uv, joints, weights = (
    read(p['attributes'][key]) for key in ('POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0'))
faces = read(p['indices']).reshape(-1, 3)

if len(sys.argv) > 3 and sys.argv[3] == 'inspect':
    print(g['scenes'], g['nodes'][:4], g['skins'])
    print(pos.min(0), pos.max(0), g['accessors'][p['attributes']['WEIGHTS_0']])
    canvas = Image.new('RGB', (1200, 420), '#e6e4df')
    draw = ImageDraw.Draw(canvas)
    for k,(x,y,z) in enumerate(((0,1,2),(2,1,0),(0,2,1))):
        points=pos[:,[x,y]]
        points=(points-(points.max(0)+points.min(0))/2)*330/np.ptp(points,axis=0).max()
        points[:,1]*=-1
        points += (200+400*k,210)
        for i in np.argsort(pos[faces,z].mean(1)):
            f=faces[i]
            value=int(np.clip(150+norm[f,z].mean()*65,35,240))
            draw.polygon([tuple(q) for q in points[f]],fill=(value,int(value*.83),int(value*.68)))
        draw.text((15+400*k,15),f'{x} {y}, positive {z} camera',fill='black')
    canvas.save('review/grunjho-source-projections.png')

def smooth(lo, hi, values):
    t = np.clip((values-lo)/(hi-lo), 0, 1)
    return t*t*(3-2*t)


reference = Image.open(REFERENCE).convert('RGB')
panels = [(150, 0, 545, 512), (650, 0, 1390, 512),
          (150, 545, 545, 1050), (612, 545, 1310, 1050)]
paint = []
masks = []
for box in panels:
    picture = np.array(reference.crop(box))
    mask = (picture.max(2)-picture.min(2) > 13) & (picture.min(2) < 219)
    # Fill the margin outward so projection outside the painted silhouette never samples paper.
    padded = np.pad(picture, ((1,1),(1,1),(0,0)), mode='edge')
    valid = np.pad(mask, 1)
    for distance in range(55):
        previous = valid.copy()
        for axis, step in ((0,1),(0,-1),(1,1),(1,-1)):
            shifted = np.roll(previous, step, axis)
            fill = shifted & ~valid
            padded[fill] = np.roll(padded, step, axis)[fill]
            valid |= shifted
    padded[~valid] = [105,51,34]
    paint.append(padded[1:-1,1:-1])
    masks.append(mask)

def project(points, view):
    x,y,z = points.T
    if view in (0,2):
        # Face and rump landmarks sit at different heights from the shoulder crest.
        fy = np.interp(y, [-.12,.4,1.0,1.56,2.05,2.62,3.25,4.17],
                       [496,457,386,320,257,199,113,13])
        head = smooth(1.85,2.8,z) if view == 0 else np.zeros_like(z)
        fy -= head*78*smooth(.9,1.6,y)*(1-smooth(2.55,3.25,y))
        return np.column_stack((348+x*(141 if view == 0 else -143), fy+(546 if view == 2 else 0)))
    sy = np.interp(y, [-.12,.46,1.15,1.85,2.45,3.0,3.5,4.17],
                   [497,456,393,332,260,195,132,21])
    sx = np.interp(z, [-3.565,-3.1,-2.42,-1.54,-.12,.91,1.72,2.37,2.88,3.432],
                   [675,720,790,862,952,1045,1110,1190,1281,1368])
    lower = 1-smooth(.48,2.1,y)
    sx += lower*(46+17*smooth(-2.1,.8,z))
    sx -= smooth(2.28,3.1,z)*(1-smooth(1.7,2.45,y))*64
    sx += 70*smooth(2.65,3.6,y)*smooth(-.6,1.15,z)
    if view == 3:
        return np.column_stack((1939-sx, 540+sy))
    return np.column_stack((sx,sy))


def stylize(points):
    x,y,z = points.T
    horn = smooth(.70,1.12,np.abs(x))*smooth(2.28,3.0,y)*smooth(1.85,2.65,z)
    cuff = (1-smooth(.45,.94,y))*smooth(.0,.24,y)
    crest = smooth(2.75,4.05,y)*smooth(-.8,.3,z)*(1-smooth(1.8,2.75,z))
    rump = smooth(1.2,2.35,y)*(1-smooth(-2.2,-1.0,z))
    tail = (1-smooth(-3.54,-2.97,z))*(1-smooth(.10,.29,np.abs(x)))*smooth(1.5,2.18,y)
    return np.column_stack((x*(1+.055*horn+.15*cuff+.12*rump+4.25*tail),
                            y+.32*horn+.07*crest-.28*tail,
                            z+.45*horn+.05*crest-.11*tail))


# Group coincident UV seams with their neighboring vertices. Within each grid cell,
# keep the closest original point to the centroid to preserve the painted silhouette.
cell_size = .112
cells = np.floor((pos-pos.min(0))/cell_size).astype(np.int32)
_, group = np.unique(cells, axis=0, return_inverse=True)
count = np.bincount(group)
centers = np.column_stack([np.bincount(group, weights=c)/count for c in pos.T])
distance = np.sum((pos-centers[group])**2, axis=1)
order = np.lexsort((distance,group))
representatives = order[np.r_[True,np.diff(group[order])!=0]]
tri = group[faces]
tri = tri[(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,2])]
_, unique = np.unique(np.sort(tri,axis=1),axis=0,return_index=True)
tri = tri[np.sort(unique)]
used, inverse = np.unique(tri,return_inverse=True)
tri = inverse.reshape(-1,3)
ids = representatives[used]
base = pos[ids]
shape = stylize(base)
skin_w = weights[ids].copy()
skin_w /= skin_w.sum(1,keepdims=True)
skin_j = joints[ids]

face_normal = np.cross(shape[tri[:,1]]-shape[tri[:,0]],shape[tri[:,2]]-shape[tri[:,0]])
normal = np.zeros_like(shape)
for corner in range(3):
    np.add.at(normal, tri[:,corner], face_normal)
normal /= np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-9)
opposite = np.sum(normal*norm[ids],axis=1)<0
normal[opposite]=norm[ids][opposite]

def color(points, normals):
    weights4 = np.column_stack((np.maximum(normals[:,2],0),np.maximum(normals[:,0],0),
                               np.maximum(-normals[:,2],0),np.maximum(-normals[:,0],0)))**3
    weights4 += .025
    weights4 /= weights4.sum(1,keepdims=True)
    out = np.zeros_like(points)
    for view,box in enumerate(panels):
        xy = project(points,view)-box[:2]
        pic = paint[view]
        u = np.clip(xy[:,0],0,pic.shape[1]-1.01)
        v = np.clip(xy[:,1],0,pic.shape[0]-1.01)
        i,j = u.astype(int),v.astype(int)
        a,b = (u-i)[:,None],(v-j)[:,None]
        rgb = (pic[j,i]*(1-a)+pic[j,i+1]*a)*(1-b)+(pic[j+1,i]*(1-a)+pic[j+1,i+1]*a)*b
        out += rgb*weights4[:,view,None]
    x,y,z = points.T
    underside = smooth(.38,.9,-normals[:,1])*smooth(.55,1.1,y)*(1-smooth(1.78,2.42,y))
    out = out*(1-.8*underside[:,None])+np.array([68,33,26])*(.8*underside[:,None])
    # Hooves wrap around the foot with a dark center seam, including the reverse sides.
    hoof = 1-smooth(.17,.34,y+.035*np.sin(z*17))
    toe = np.exp(-((np.abs(x)-.62)/.045)**2)*(.35+.65*np.abs(normals[:,2]))
    hoof_rgb = np.array([176,126,79])*(1-.57*toe[:,None])
    out = out*(1-hoof[:,None])+hoof_rgb*hoof[:,None]
    # The turnaround uses white eye accents and a paper background. Restrict
    # those accents to the head, and replace leakage across the coat and mane.
    pale = smooth(0,36,36-(out[:,0]-out[:,2]))*smooth(98,178,out[:,0])
    rust = np.column_stack((out[:,0]*.69+31,out[:,0]*.28+18,out[:,0]*.18+15))
    out = out*(1-pale[:,None])+rust*pale[:,None]
    horn = smooth(.72,1.03,np.abs(x))*smooth(2.55,3.05,y)*smooth(1.35,2.05,z)
    mane = smooth(2.72,3.33,y)*smooth(-1.92,-.08,z)*(1-smooth(2.08,2.68,z))
    dark_fur = np.array([66,33,26])*(.87+.24*np.maximum(0,normals[:,1,None]))
    out = out*(1-.87*mane[:,None])+dark_fur*(.87*mane[:,None])
    ivory = np.array([218,166,111])*(.79+.22*np.maximum(0,normals[:,1,None]))
    out = out*(1-horn[:,None])+ivory*horn[:,None]

    def mark(mask, pigment):
        out[:] = out*(1-mask[:,None])+np.asarray(pigment)*mask[:,None]

    face = smooth(2.09,2.77,z)*(1-smooth(.53,.76,np.abs(x)))
    muzzle = np.exp(-((x/.42)**4+((y-1.72)/.405)**4))*face
    mark(muzzle*.88,[177,104,65])
    nose = np.exp(-((x/.28)**4+((y-2.03)/.19)**4))*smooth(2.64,3.08,z)
    mark(nose,[47,25,20])
    mouth = (1-smooth(.012,.042,np.abs(y-(1.65+.4*x*x))))*muzzle
    mark(mouth*.86,[50,25,20])
    eye_x = np.abs(x)-.39
    eye_y = y-(2.51+.49*eye_x)
    eye_zone = smooth(2.17,2.55,z)*(1-smooth(2.94,3.15,z))
    socket = np.exp(-((eye_x/.18)**4+(eye_y/.10)**4))*eye_zone
    mark(socket,[52,26,21])
    whites = np.exp(-((eye_x/.099)**4+((eye_y+.02)/.043)**4))*eye_zone
    mark(whites,[236,209,158])
    pupil = np.exp(-(((eye_x+.016)/.038)**4+((eye_y+.011)/.045)**4))*eye_zone
    mark(pupil,[38,22,19])
    return np.clip(out,0,255).astype(np.uint8)


# Pair two triangles inside each padded square. Bake the same directional paint
# into both charts; the gutters keep neighboring charts out of the initial mips.
pitch = 18
across = 2048//pitch
atlas = np.zeros((2048,2048,3),np.uint8)
atlas[:] = [87,41,30]
corners = np.array([[[2,2],[13,2],[2,13]],[[15,15],[4,15],[15,4]]])
texcoords = []
for parity in range(2):
    indices = np.arange(parity,len(tri),2)
    cell = indices//2
    origin = np.column_stack((cell%across,cell//across))*pitch
    reference_corners = corners[parity]
    texcoords.append((indices, (origin[:,None,:]+reference_corners+.5)/2048))
    grid = np.array([(x,y) for y in range(pitch) for x in range(pitch)])
    uv_grid = (grid-reference_corners[0])/(11 if parity == 0 else -11)
    keep = uv_grid.sum(1)<1.25
    grid, uv_grid = grid[keep], np.maximum(uv_grid[keep],0)
    uv_grid /= np.maximum(1,uv_grid.sum(1,keepdims=True))
    bary = np.column_stack((1-uv_grid.sum(1),uv_grid))
    for start in range(0,len(indices),512):
        batch = slice(start,start+512)
        f = tri[indices[batch]]
        xyz = (bary @ base[f]).reshape(-1,3)
        n = (bary @ normal[f]).reshape(-1,3)
        n /= np.maximum(1e-8,np.linalg.norm(n,axis=1,keepdims=True))
        colors = color(xyz,n).reshape(len(f),len(grid),3)
        _ = origin[batch,None,:]+grid
        atlas[_[:,:,1],_[:,:,0]] = colors

output = Path('assets/grunjho')
output.mkdir(exist_ok=True)
texture = Image.fromarray(atlas)
texture.save(output/'grunjho-painted.png')
image_data = io.BytesIO()
texture.save(image_data,format='PNG')

def view(data, target=None):
    binary.extend(b'\0'*(-len(binary)%4))
    item = {'buffer':0,'byteOffset':len(binary),'byteLength':len(data)}
    if target:
        item['target']=target
    binary.extend(data)
    g['bufferViews'].append(item)
    return len(g['bufferViews'])-1

def accessor(array, component, kind, target):
    array = np.ascontiguousarray(array)
    item = {'bufferView':view(array.tobytes(),target),'componentType':component,
            'count':len(array),'type':kind}
    if kind == 'VEC3':
        item.update(min=array.min(0).tolist(),max=array.max(0).tolist())
    g['accessors'].append(item)
    return len(g['accessors'])-1


uv_new = np.empty((len(tri),3,2),dtype='<f4')
for idx, chunk in texcoords:
    uv_new[idx]=chunk
expanded=tri.reshape(-1)
p['attributes'] = {
    'POSITION':accessor(shape[expanded].astype('<f4'),5126,'VEC3',34962),
    'NORMAL':accessor(normal[expanded].astype('<f4'),5126,'VEC3',34962),
    'TEXCOORD_0':accessor(uv_new.reshape(-1,2),5126,'VEC2',34962),
    'JOINTS_0':accessor(skin_j[expanded].astype('<u2'),5123,'VEC4',34962),
    'WEIGHTS_0':accessor(skin_w[expanded].astype('<f4'),5126,'VEC4',34962),
}
p['indices'] = accessor(np.arange(len(expanded),dtype='<u2'),5123,'SCALAR',34963)
g['meshes'][0]['name']='GrunJhoRaceMesh'
g['materials']=[{'name':'GrunJho Painted Matte','pbrMetallicRoughness':
                 {'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':1}}]
g['images']=[{'bufferView':view(image_data.getvalue()),'mimeType':'image/png','name':'GrunJho_Painted'}]
g['textures']=[{'source':0}]
g.pop('extensionsUsed',None)
g.pop('extensionsRequired',None)

# Strip donor geometry and images from the output buffer while retaining all
# inverse bind matrices and original animation accessors.
active = set(p['attributes'].values()) | {p['indices']}
active.update(s['inverseBindMatrices'] for s in g['skins'])
for animation in g['animations']:
    for sampler in animation['samplers']:
        active.update((sampler['input'],sampler['output']))
accessor_map={old:i for i,old in enumerate(sorted(active))}
p['attributes']={key:accessor_map[a] for key,a in p['attributes'].items()}
p['indices']=accessor_map[p['indices']]
for skin in g['skins']:
    skin['inverseBindMatrices']=accessor_map[skin['inverseBindMatrices']]
for animation in g['animations']:
    for sampler in animation['samplers']:
        for key in ('input','output'):
            sampler[key]=accessor_map[sampler[key]]
g['accessors']=[g['accessors'][i] for i in sorted(active)]
used_views={a['bufferView'] for a in g['accessors']}|{g['images'][0]['bufferView']}
views=[]
packed=bytearray()
for i in sorted(used_views):
    original=g['bufferViews'][i]
    for a in [*g['accessors'],*g['images']]:
        if a['bufferView']==i:
            a.setdefault('_packed_view',len(views))
    packed.extend(b'\0'*(-len(packed)%4))
    offset=original.get('byteOffset',0)
    views.append(dict(original,byteOffset=len(packed)))
    packed.extend(binary[offset:offset+original['byteLength']])
for a in [*g['accessors'],*g['images']]:
    a['bufferView']=a.pop('_packed_view')
packed.extend(b'\0'*(-len(packed)%4))
g['bufferViews']=views
g['buffers']=[{'byteLength':len(packed)}]
g['asset']['copyright']='Derived from Animated Free Bison by Anees Animates, CC BY 4.0'
meta=json.dumps(g,separators=(',',':')).encode()
meta+=b' '*(-len(meta)%4)
(output/'grunjho-race.glb').write_bytes(struct.pack('<III',0x46546c67,2,28+len(meta)+len(packed))
    +struct.pack('<II',len(meta),0x4e4f534a)+meta+struct.pack('<II',len(packed),0x004e4942)+packed)

overlay=reference.copy()
for i in range(4):
    layers=Image.new('RGBA',reference.size)
    pen=ImageDraw.Draw(layers)
    for points, indices, ink in ((pos,faces,(53,177,252,155)),(shape,tri,(221,53,157,220))):
        projected=project(points,i)
        coverage=Image.new('1',reference.size)
        fill=ImageDraw.Draw(coverage)
        for polygon in projected[indices]:
            fill.polygon([tuple(v) for v in polygon],fill=1)
        from PIL import ImageFilter
        mask=coverage.convert('L')
        border=np.asarray(mask.filter(ImageFilter.MaxFilter(3)))>np.asarray(mask.filter(ImageFilter.MinFilter(3)))
        region=Image.new('RGBA',reference.size,ink)
        region.putalpha(Image.fromarray(np.where(border,ink[3],0).astype('uint8')))
        layers=Image.alpha_composite(layers,region)
    overlay.paste(layers,(0,0),layers)
ImageDraw.Draw(overlay).text((20,20),'Blue: donor mesh   Magenta: race mesh',fill='#20202b')
overlay.save('review/grunjho-turnaround-overlay.png')
print(f'{len(tri):,} triangles, {len(base):,} welded positions, {len(expanded):,} UV vertices')



preview = Image.new('RGB',(1260,470),'#313744')
pen = ImageDraw.Draw(preview)
for index,(lateral,forward) in enumerate(((0,1),(1,0),(.57,.82))):
    xy = np.column_stack((shape[:,0]*forward-shape[:,2]*lateral, -shape[:,1]))
    xy = (xy-(xy.min(0)+xy.max(0))/2)*365/max(np.ptp(xy,axis=0))+(210+420*index,238)
    direction = np.array([lateral,0,forward])
    depth = shape @ direction
    rgb = color(base[tri].mean(1),normal[tri].mean(1))
    light = np.clip(.84+normal[tri].mean(1)@np.array([.10,.26,.13]),.51,1.13)
    for k in np.argsort(depth[tri].mean(1)):
        if face_normal[k] @ direction > 0:
            pen.polygon([tuple(v) for v in xy[tri[k]]], fill=tuple(np.minimum(255,rgb[k]*light[k]).astype(int)))
    pen.text((16+420*index,20),('Front','Profile','Three-quarter')[index],fill='white')
preview.save('review/grunjho-mesh-preview.png')


