"""Convert the original west promenade between Valtara's arrival and traders."""
from collections import defaultdict
import re

import numpy as np
from pyffi.object_models.xml.array import Array

from export_bay import navigation, terrain


# MapInfo and MobCoordinate in the German client use native world units.
ORIGIN = np.array([2350., 2400., -936.])
SPAWN = ((2343-ORIGIN[0])/50, (2416-ORIGIN[1])/50)
VENDORS = (('heba', 2408, 4460), ('ardni', 2654, 7485))
RECT = (15, 88, 83, 223)
VIEW = (9, 29, 89, 175)


def read_scenery(api, path):
    # The original Streets.nif embeds over 100 MB of textures. PyFFI normally
    # allocates a Python object per byte, which exceeds the browser worker heap.
    # Preserve the exact bytes as one native byte string per face instead.
    read_array, array_size = Array.read, Array.get_size

    def pixels(array):
        parent = array._parent() if array._parent else None
        return isinstance(parent, api.N.ATextureRenderData) and array is parent._pixel_data_value_

    def read(array, stream, context):
        if not pixels(array):
            return read_array(array, stream, context)
        del array[:]
        count = array._len1()
        if not 0 <= count <= 0x10000000:
            raise ValueError(f'Invalid texture face count in {path.name}')
        for face in range(count):
            length = array._len2(face)
            if not 0 <= length <= 0x10000000:
                raise ValueError(f'Invalid texture length in {path.name}')
            data = stream.read(length)
            if len(data) != length:
                raise ValueError(f'Truncated embedded texture in {path.name}')
            array.append(data)

    def size(array, data=None):
        if pixels(array):
            return sum(map(len, array))
        return array_size(array, data)

    Array.read, Array.get_size = read, size
    try:
        return api.read(path)
    finally:
        Array.read, Array.get_size = read_array, array_size


def scenery(api, field, view):
    source = field/'Valtara.shmd'
    api.sources.add(source.relative_to(api.CLIENT).as_posix())
    lines = source.read_text(encoding='latin1').splitlines()
    places = defaultdict(list)
    # Native street meshes contain the tiled platforms and the paved connectors.
    for stem in ('Streets', 'Wall', 'IceWater'):
        places[field/(stem+'.nif')].append(np.eye(4))
    for index, line in enumerate(lines):
        match = re.fullmatch(r'(resmap[^ ]+\.nif)\s+(\d+)', line.strip(), re.I)
        if not match:
            continue
        for row in lines[index+1:index+1+int(match[2])]:
            x,y,z,qx,qy,qz,qw,scale = map(float,row.split())
            if not (view[0]*50 <= x <= view[2]*50 and view[1]*50 <= y <= view[3]*50):
                continue
            matrix = np.eye(4)
            matrix[:3,:3] = api.quat(qw,qx,qy,qz)*scale
            matrix[3,:3] = [x,y,z]
            places[api.CLIENT/match[1].replace('\\','/')].append(matrix)
    result = []
    for path, transforms in places.items():
        data = read_scenery(api, path)
        for part in data.blocks:
            if not api.valid_geom(part) or not api.source(part) or part.flags&1:
                continue
            parsed = api.source(part)
            # Static billboards for lights and particles have separate native controllers.
            if not parsed.pixel_data or part.flags&2:
                continue
            vertices, normals, uv, indices = api.raw_geometry(part)
            try:
                local = np.array(part.get_transform(data.roots[0]).as_list())
            except ValueError:
                # The NIF contains detached meshes used by inactive controllers.
                continue
            for transform in transforms:
                model = local @ transform
                world = (vertices @ model)[:,:3]
                low, high = world.min(0), world.max(0)
                if high[0] < view[0]*50 or low[0] > view[2]*50 or high[1] < view[1]*50 or low[1] > view[3]*50:
                    continue
                keep = world[indices]
                intersects = ((keep.max(1)[:,:2] >= np.array(view[:2])*50) &
                              (keep.min(1)[:,:2] <= np.array(view[2:])*50)).all(1)
                selected = indices[intersects]
                if not len(selected):
                    continue
                active, faces = np.unique(selected, return_inverse=True)
                positions = (world[active]-ORIGIN)/50
                color = api.texture(parsed, 'valtara/'+path.stem.lower())
                mesh = api.mesh(positions, normals[active] @ model[:3,:3], uv[active],
                                faces.reshape(-1,3), color)
                mesh['bounds'] = [*positions[:,:2].min(0), *positions[:,:2].max(0)]
                result.append(mesh)
    return result


def walking_surface(api, field, terrain_heights):
    # The original rendered plazas and stairs sit above the painted heightmap.
    # Sample the separate native walk mesh for actors and camera elevation.
    data = api.read(field/'WalkMesh.nif')
    shape = next(part for part in data.blocks if isinstance(part, api.N.NiTriStrips))
    transform = np.array(shape.get_transform(data.roots[0]).as_list())
    points = np.array([[v.x,v.y,v.z,1] for v in shape.data.vertices]) @ transform
    points[:,:2] /= 50
    surface = np.full(terrain_heights.shape, -np.inf)
    for indices in shape.data.get_triangles():
        a,b,c = points[list(indices),:3]
        u,v = b-a,c-a
        det = u[0]*v[1]-u[1]*v[0]
        if abs(det) < 1e-8:
            continue
        low = np.maximum(np.ceil(np.minimum(np.minimum(a,b),c)[:2]).astype(int),VIEW[:2])
        high = np.minimum(np.floor(np.maximum(np.maximum(a,b),c)[:2]).astype(int),VIEW[2:])
        if np.any(low > high):
            continue
        x,y = np.meshgrid(np.arange(low[0],high[0]+1),np.arange(low[1],high[1]+1))
        s = ((x-a[0])*v[1]-(y-a[1])*v[0])/det
        t = (u[0]*(y-a[1])-u[1]*(x-a[0]))/det
        z = np.where((s>=-1e-8)&(t>=-1e-8)&(s+t<=1+1e-8),a[2]+s*u[2]+t*v[2],-np.inf)
        surface[y,x] = np.maximum(surface[y,x],z)
    return np.where(np.isfinite(surface),surface,terrain_heights)


def export(api):
    field = api.CLIENT/'resmap/field/Valtara'
    file = field/'Valtara.HTD'
    api.sources.add(file.relative_to(api.CLIENT).as_posix())
    heights = np.frombuffer(file.read_bytes(),dtype='<f4',offset=4,count=257**2).reshape(257,257)
    scene = terrain(api,field,heights,VIEW,ORIGIN)
    scene.extend(scenery(api,field,VIEW))
    walk_heights = walking_surface(api,field,heights)
    nav = navigation(api,field,[],walk_heights,VIEW,RECT,ORIGIN,SPAWN)
    nav['vendors'] = [dict(type=kind,x=(x-ORIGIN[0])/50,y=(y-ORIGIN[1])/50,
                           h=2.3,z=0,angle=0,seed=0,stationary=True) for kind,x,y in VENDORS]
    nav['mapOrigin'] = dict(x=ORIGIN[0]/50,y=ORIGIN[1]/50)
    return dict(scene=scene,nav=nav)
