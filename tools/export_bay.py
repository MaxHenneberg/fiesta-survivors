"""Export the western island of RouCos03 in the client's coordinate system."""
from collections import defaultdict, deque
import re

import numpy as np
from PIL import Image, ImageDraw


# The supplied 108 x 95 screenshot starts at (120,164) on the 512px minimap.
# One minimap pixel spans one HTD quad (50 units), with north at the top.
MINIMAP_RECT = (120, 164, 228, 259)
ORIGIN = np.array([8500., 14800., -645.])
UNIT = 50
ORIGIN_X, ORIGIN_Y = map(int, ORIGIN[:2] / UNIT)
SPAWN = (22, 14)


def terrain(api, field, heights, view, origin=ORIGIN):
    extent = len(heights)-1
    ox, oy = origin[:2]/UNIT
    config = field / (field.name + '.ini')
    api.sources.add(config.relative_to(api.CLIENT).as_posix())
    settings = config.read_text(encoding='latin1')
    files = {p.name.lower(): p for directory in [field, field.parent.parent / 'fieldTexture', field / 'mask'] if directory.is_dir()
             for p in directory.iterdir() if p.is_file()}

    def load(filename, mode):
        path = files[filename.split('\\')[-1].lower()]
        api.sources.add(path.relative_to(api.CLIENT).as_posix())
        with Image.open(path) as image:
            return image.convert(mode)

    layers = []
    x0, y0, x1, y1 = view
    # Bilinear sampling can reach one pixel beyond the visible crop.
    mask_box = (x0-1, extent-y1-1, x1+1, extent-y0+1)
    for block in re.findall(r'#Layer\s*\{([^}]+)\}', settings):
        diffuse, mask = re.findall(r'#(?:Diffuse|Blend)FileName\s*:\s*"([^"]+)"', block)
        scale = float(re.search(r'#UVScaleDiffuse\s*:\s*([\d.]+)', block)[1])
        coverage = load(mask, 'L') if layers else None
        if coverage is not None and not coverage.crop(mask_box).getbbox():
            continue
        layers.append((np.asarray(load(diffuse, 'RGB')), coverage, scale))
    colors = load(re.search(r'#VerTexColorTexture\s*:\s*"([^"]+)"', settings)[1], 'RGB')
    scene = []
    gradient_y, gradient_x = np.gradient(heights / UNIT)
    for y in range(y0, y1, 32):
        for x in range(x0, x1, 32):
            w, h = min(32, x1-x), min(32, y1-y)
            ix, iy = np.meshgrid(np.arange(x, x+w+1), np.arange(y, y+h+1))
            points = np.stack((ix*UNIT, iy*UNIT, heights[iy, ix]), axis=-1)
            normals = np.stack((-gradient_x[iy, ix], -gradient_y[iy, ix], np.ones_like(ix)), axis=-1)
            # Each tile bakes the client's diffuse layers, painted masks and vertex colors.
            size = (w*12, h*12)
            tx = x + (np.arange(size[0])+.5)/12
            ty = y + (np.arange(size[1])+.5)/12
            box = (x, extent-y-h, x+w, extent-y)
            def sample(image):
                return np.asarray(image.resize(size, Image.Resampling.BILINEAR, box=box))[::-1]
            for diffuse, mask, scale in layers:
                rgb = diffuse[(np.floor(-ty*diffuse.shape[0]/scale).astype(int)%diffuse.shape[0])[:,None],
                              (np.floor(tx*diffuse.shape[1]/scale).astype(int)%diffuse.shape[1])[None,:]]
                if mask is None:
                    painted = rgb.astype(np.float32)
                else:
                    alpha = sample(mask)[:,:,None].astype(np.float32)/255
                    painted += (rgb-painted)*alpha
            pixels = np.rint(painted * (sample(colors)/255)).astype('u1')
            material = api.save_texture(f'{field.name.lower()}/terrain-{x}-{y}', Image.fromarray(pixels))
            uv = np.stack(((ix-x)/w, (iy-y)/h), axis=-1)
            corners = np.arange((w+1)*(h+1)).reshape(h+1, w+1)
            a, b, c, d = corners[:-1,:-1], corners[:-1,1:], corners[1:,:-1], corners[1:,1:]
            tris = np.stack((a,b,c,b,d,c),axis=-1)
            part = api.mesh(((points-origin)/UNIT).reshape(-1,3), normals.reshape(-1,3),
                            uv.reshape(-1,2), tris, material)
            part['bounds'] = [x-ox,y-oy,x+w-ox,y+h-oy]
            scene.append(part)
    return scene


def navigation(api, field, decks, heights, view, rect=MINIMAP_RECT, origin=ORIGIN, spawn=SPAWN):
    extent = len(heights)-1
    ox, oy = map(int, origin[:2]/UNIT)
    left, top, right, bottom = rect
    x0, y0 = left, extent-bottom
    cols, rows = (right-left)*2, (bottom-top)*2
    path = field/(field.name+'.shbd')
    api.sources.add(path.relative_to(api.CLIENT).as_posix())
    bits = np.unpackbits(np.frombuffer(path.read_bytes()[8:],dtype='u1'),bitorder='little').reshape(extent*8,extent*8)
    crop = bits[y0*8:y0*8+rows*4,x0*8:x0*8+cols*4]
    blocked = crop.reshape(rows,4,cols,4).mean(axis=(1,3)) > .24
    # Rasterize the transformed deck triangles at native collision resolution.
    mask = Image.new('1', (cols*4, rows*4))
    draw = ImageDraw.Draw(mask)
    for triangle in decks:
        draw.polygon([((px/UNIT-x0)*8, (py/UNIT-y0)*8) for px,py in triangle], fill=1)
    blocked |= np.asarray(mask).reshape(rows,4,cols,4).any(axis=(1,3))
    blocked[[0,-1],:] = True
    blocked[:,[0,-1]] = True

    # Neighboring beaches are visible across the original bridges. Keep spawn,
    # routing and pickups on the connected island side of both closed decks.
    sx = int((spawn[0]+origin[0]/UNIT-x0)*2)
    sy = int((spawn[1]+origin[1]/UNIT-y0)*2)
    if blocked[sy,sx]:
        raise ValueError('Spawn is blocked')
    reachable = np.zeros_like(blocked)
    reachable[sy,sx] = True
    pending = deque([(sy,sx)])
    while pending:
        y,x = pending.popleft()
        for yy,xx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
            if not blocked[yy,xx] and not reachable[yy,xx]:
                reachable[yy,xx] = True
                pending.append((yy,xx))
    vx,vy,ex,ey = view
    relief = (heights[vy:ey+1,vx:ex+1]-origin[2])/UNIT
    return dict(w=cols,h=rows,x=x0-ox,y=y0-oy,step=.5,spawn=dict(zip(('x','y'),spawn)),
                bits=api.pack(np.packbits(~reachable.ravel(),bitorder='little'),'u1'),
                terrain=dict(x=vx-ox,y=vy-oy,w=ex-vx+1,h=ey-vy+1,z=api.pack(relief,'<f4')))


def water_material(api, shape):
    """Sample the native shore foam's material alpha and base-texture transform."""
    material = next(p for p in shape.properties if isinstance(p,api.N.NiMaterialProperty))
    texturing = next(p for p in shape.properties if isinstance(p,api.N.NiTexturingProperty))
    alpha = next((c for c in material.get_controllers() if isinstance(c,api.N.NiAlphaController)), None)
    uv = {c.operation:c for c in texturing.get_controllers()
          if isinstance(c,api.N.NiTextureTransformController) and c.texture_slot==0}
    duration = max([c.stop_time for c in [alpha,*uv.values()] if c] or [0])
    count = max(1,round(duration*24))
    def sample(controller, default, time):
        if controller is None:
            return default
        return float(api.sample_key(controller.interpolator.data.data.keys,time,default))
    frames = []
    for i in range(count):
        t = i*duration/count
        # Both foam layers scale across U around the native 0.5 UV pivot.
        scale = sample(uv.get(3),1,t)
        offset = sample(uv.get(0),0,t)+(1-scale)*texturing.base_texture.center_offset.u
        frames.append([round(sample(alpha,material.alpha,t),5),round(scale,5),round(offset,5)])
    return dict(duration=duration,frames=frames)


def export(api, area='bay'):
    if area == 'bay':
        name, filename, rect, origin, spawn = 'RouCos03', 'BigCoast.HTD', MINIMAP_RECT, ORIGIN, SPAWN
    elif area in ('goblin', 'scaffold'):
        name, rect, xy = {
            'goblin': ('EldGbl01', (170, 12, 242, 94), (205, 193)),
            'scaffold': ('EldPri02', (83, 69, 175, 136), (129, 153)),
        }[area]
        filename, origin, spawn = name+'.HTD', np.array([xy[0]*UNIT,xy[1]*UNIT,0.]), (0,0)
    else:
        # EldCem01 uses two minimap pixels per terrain quad. The reference
        # rectangle spans approximately (209,158) to (379,292) on the 512px map.
        name, filename, rect = 'EldCem01', 'EC_fd.HTD', (104,79,190,146)
        origin, spawn = np.array([147*UNIT,144*UNIT,0.]), (0,0)
    field = api.CLIENT/'resmap/field'/name
    heightfile = field/filename
    api.sources.add(heightfile.relative_to(api.CLIENT).as_posix())
    extent = 512 if area == 'bay' else 256
    heights = np.frombuffer(heightfile.read_bytes(),dtype='<f4',offset=4,count=(extent+1)**2).reshape(extent+1,extent+1)
    if area != 'bay':
        origin[2] = heights[int(origin[1]/UNIT),int(origin[0]/UNIT)]
    # Context beyond the playable crop remains visible from each bridge mouth.
    left,top,right,bottom = rect
    view = (left-12, extent-bottom-12, right+12, extent-top+12)
    scene = terrain(api,field,heights,view,origin)
    shmd = field/(name+'.shmd')
    api.sources.add(shmd.relative_to(api.CLIENT).as_posix())
    lines = shmd.read_text(encoding='latin1').splitlines()
    placements = defaultdict(list)
    for i,line in enumerate(lines):
        match = re.fullmatch(r'(resmap[^ ]+\.nif)\s+(\d+)\s*',line.strip(),re.I)
        if not match:
            continue
        for row in lines[i+1:i+1+int(match[2])]:
            x,y,z,qx,qy,qz,qw,scale = map(float,row.split())
            if view[0]*UNIT <= x <= view[2]*UNIT and view[1]*UNIT <= y <= view[3]*UNIT:
                m = np.eye(4)
                m[:3,:3] = api.quat(qw,qx,qy,qz)*scale
                m[3,:3] = [x,y,z]
                placements[api.CLIENT/match[1].replace('\\','/')].append(m)
    decks = []
    for path, places in placements.items():
        data = api.read(path)
        for g in data.blocks:
            if not api.valid_geom(g) or not api.source(g) or g.flags&1:
                continue
            # Lightball sprites are particles; displaying their static mesh makes purple disks.
            if area == 'scaffold' and api.source(g).file_name.decode('latin1').split('\\')[-1].lower() == 'lightball2.tga':
                continue
            v,n,uv,idx = api.raw_geometry(g)
            local = np.array(g.get_transform(data.roots[0]).as_list())
            for place in places:
                matrix = local@place
                world = (v@matrix)[:,:3]
                if path.stem.lower() in ('vally_bridge2','woodbridge') and g.name in (b'Bridge_ground',b'shadowGround'):
                    decks.extend(world[idx,:2])
                pos = (world-origin)/UNIT
                src = api.source(g)
                if src.pixel_data:
                    material = api.texture(src)
                else:
                    filename = src.file_name.decode('latin1').replace('\\','/').split('/')[-1]
                    matches = [p for p in path.parent.iterdir() if p.name.lower() == filename.lower()]
                    if not matches:
                        raise FileNotFoundError(f'{filename} referenced by {path}')
                    material = api.local_dds(matches[0], path.parent.name.lower())
                part = api.mesh(pos,n@matrix[:3,:3],uv,idx,material)
                part['bounds'] = [*pos[:,:2].min(0),*pos[:,:2].max(0)]
                scene.append(part)
    nav = navigation(api,field,decks,heights,view,rect,origin,spawn)
    if area != 'bay':
        return scene, nav
    waterline = next(i for i,line in enumerate(lines) if line.split()==['Water','1'])
    waterpath = lines[waterline+1].strip().replace('\\','/')
    data = api.read(api.CLIENT/waterpath)
    water = []
    for g in data.blocks:
        if not api.valid_geom(g) or not api.source(g):
            continue
        v,n,uv,idx = api.raw_geometry(g)
        transform = np.array(g.get_transform(data.roots[0]).as_list())
        pos = ((v@transform)[:,:3]-origin)/UNIT
        part = api.mesh(pos,n@transform[:3,:3],uv,idx,api.texture(api.source(g)))
        part['bounds'] = [*pos[:,:2].min(0),*pos[:,:2].max(0)]
        part['water'] = water_material(api,g)
        if g.data.has_vertex_colors:
            part['opacity'] = api.pack([round(c.a*255) for c in g.data.vertex_colors],'u1')
        water.append(part)
    scene.extend(sorted(water,key=lambda p:p['t']!='water_blue.dds'))
    return scene,nav
