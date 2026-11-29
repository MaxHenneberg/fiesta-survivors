"""Convert the installed blacksmith window and its result effects for a 2D canvas."""
import base64
import io
import math

import numpy as np
from PIL import Image

import export_fiesta as game


def png(image):
    data = io.BytesIO()
    image.save(data, "PNG", compress_level=2)
    return "data:image/png;base64," + base64.b64encode(data.getvalue()).decode()


def raster(node, root, atlas):
    vertices, _, uv, triangles = game.raw_geometry(node)
    xy = (vertices @ np.array(node.get_transform(root).as_list()))[:, :2]
    lo, hi = np.round(xy.min(axis=0)).astype(int), np.round(xy.max(axis=0)).astype(int)
    xy -= lo
    width, height = hi - lo
    rgba = np.zeros((height, width, 4), dtype=np.uint8)
    pixels = np.asarray(atlas)
    for triangle in triangles:
        a, b, c = xy[triangle]
        matrix = np.column_stack((b-a, c-a))
        if abs(np.linalg.det(matrix)) < .00001:
            continue
        x0, y0 = np.maximum(0, np.floor(np.minimum.reduce([a,b,c])).astype(int))
        x1, y1 = np.minimum([width,height], np.ceil(np.maximum.reduce([a,b,c])).astype(int))
        y, x = np.mgrid[y0:y1, x0:x1]
        coords = np.stack((x+.5-a[0], y+.5-a[1]), axis=-1) @ np.linalg.inv(matrix).T
        inside = (coords.min(axis=-1) >= -.00001) & (coords.sum(axis=-1) <= 1.00001)
        u, v, w = uv[triangle]
        tex = ((u + coords @ np.array([v-u, w-u])) * atlas.size).astype(int)
        tx = np.clip(tex[:,:,0], 0, atlas.width-1)
        ty = np.clip(tex[:,:,1], 0, atlas.height-1)
        rgba[y[inside],x[inside]] = pixels[ty[inside],tx[inside]]
    return tuple(map(int, lo)), Image.fromarray(rgba)


def interface():
    base = game.CLIENT / "resmenu/game"
    data = game.read(base / "ItemUpgrade.nif")
    atlases = {}
    nodes = {g.name.decode():g for g in data.blocks if isinstance(g, game.N.NiTriBasedGeom)}
    def sprite(name):
        g = nodes[name]
        key = game.source(g).file_name.decode().lower()
        if key not in atlases:
            path = next(p for p in base.iterdir() if p.name.lower() == key)
            game.sources.add(path.relative_to(game.CLIENT).as_posix())
            with Image.open(path) as image:
                atlases[key] = image.convert("RGBA")
        return raster(g, data.roots[0], atlases[key])
    panel = Image.new("RGBA", (253,400))
    slots = []
    for name in ["Panel01","Theme","Panel02","Panel03",*(f"ForgeSlot{i:02d}" for i in range(1,13)),
                 "Object01","Frame","IconSlot"]:
        position, image = sprite(name)
        panel.alpha_composite(image, position)
        if name.startswith("ForgeSlot"):
            slots.append([position[0]+image.width//2, position[1]+image.height//2])
    art = {"panel":png(panel)}
    for name in ["SlotOn","SlotBomb","OkNor","OkOver","OkClick","CancelNor","CancelOver","CancelClick",
                 "ClsNor","ClsOver","ClsClick"]:
        art[name] = png(sprite(name)[1])
    # ItemViewInfo.shn icon indexes for ShortStaff, El1, Lix1, Xir1 and Karis.
    for atlas, icons in [("ItemEqu000.dds", {"weapon":(4,5)}),
                         ("Prdct000.DDS", {"Elrue":(6,2),"Lix":(1,3),"Xir":(4,3),"Karis":(4,5)})]:
        path = game.CLIENT/"resmenu/Icon"/atlas
        game.sources.add(path.relative_to(game.CLIENT).as_posix())
        with Image.open(path) as image:
            for key,(col,row) in icons.items():
                art[key] = png(image.crop((col*32,row*32,col*32+32,row*32+32)))
    return art, slots


def sampler(keys, t):
    times = [k.time for k in keys]
    values = [k.value.as_tuple() if hasattr(k.value,'as_tuple') else k.value for k in keys]
    values = np.array(values)
    if values.ndim == 1:
        return np.interp(t,times,values)
    return np.array([np.interp(t,times,v) for v in values.T])


def embedded(source):
    pixels = source.pixel_data
    size = (pixels.mipmaps[0].width, pixels.mipmaps[0].height)
    return Image.frombytes("RGBA", size, bytes(pixels.pixel_data[0]), "bcn",
                           {4:1, 5:2, 6:3}[pixels.pixel_format])


def effect(name, sprites, flashes):
    data = game.read(game.CLIENT/"reseffect"/(name+".nif"))
    root = data.roots[0]
    parents = {c:n for n in data.blocks if isinstance(n,game.N.NiNode) for c in n.children if c}
    def transform(node,t):
        matrix = np.array(node.get_transform().as_list())
        ctrl = node.controller
        interp = getattr(ctrl,"interpolator",None)
        if isinstance(interp,game.N.NiPathInterpolator):
            progress = sampler(interp.float_data.data.keys,t)
            matrix[3,:3] = sampler(interp.pos_data.data.keys,progress)
        elif isinstance(interp,game.N.NiTransformInterpolator) and interp.data:
            keys = interp.data
            if keys.translations.num_keys:
                matrix[3,:3] = sampler(keys.translations.keys,t)
            if keys.rotation_type == 4:
                x,y,z = [sampler(axis.keys,t)/2 if axis.num_keys else 0 for axis in keys.xyz_rotations]
                matrix[:3,:3] = (game.quat(math.cos(x),math.sin(x),0,0)
                                 @ game.quat(math.cos(y),0,math.sin(y),0)
                                 @ game.quat(math.cos(z),0,0,math.sin(z))) * node.scale
        if node in parents and parents[node] != root:
            matrix = matrix @ transform(parents[node],t)
        return matrix
    # The failed upgrade includes three lightning meshes with independently keyed opacity.
    flashes[name] = []
    for mesh in (n for n in data.blocks if isinstance(n,game.N.NiTriBasedGeom) and game.source(n)):
        alpha = next((p.controller for p in mesh.properties if isinstance(p.controller,game.N.NiAlphaController)),None)
        if not alpha:
            continue
        (x,y), image = raster(mesh,root,embedded(game.source(mesh)))
        sprite = name + str(len(flashes[name]))
        # NIF effect coordinates are Y-up and map to the compass around the central slot.
        image = image.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        w,h = image.size
        image.thumbnail((320,320))
        sprites[sprite] = png(image)
        flashes[name].append(dict(sprite=sprite,x=x,y=-y-h,w=w,h=h,
            keys=[[k.time,k.value] for k in alpha.interpolator.data.data.keys]))
    tracks = []
    for ps in (n for n in data.blocks if isinstance(n,game.N.NiParticleSystem)):
        ctrl = ps.controller
        source = game.source(ps)
        tex = source.file_name.decode().lower()
        if tex not in sprites:
            sprites[tex] = png(embedded(source))
        mods = {type(m).__name__:m for m in ps.modifiers}
        emitter = next(m for k,m in mods.items() if k.endswith("Emitter"))
        mesh = isinstance(emitter,game.N.NiPSysMeshEmitter)
        node = emitter.emitter_meshes[0] if mesh else emitter.emitter_object
        gates = ctrl.visibility_interpolator.data.data.keys
        colors = mods["NiPSysColorModifier"].data.data.keys
        duration = ctrl.stop_time
        # Track the original emitter path in the window plane at 30 Hz.
        times = np.arange(0,duration+1/60,1/30)
        path = np.array([transform(node,t)[3,:2] for t in times]).round(2).tolist()
        spread = [[0,0]]
        if mesh:
            verts = np.array([(*v.as_tuple(),0) for v in node.data.vertices])
            spread = ((verts @ transform(node,0))[:,:2]).round(2).tolist()
        tracks.append(dict(sprite=tex, path=path, spread=spread,
            gate=[[round(k.time,4),k.value] for k in gates],rate=ctrl.interpolator.float_value,
            radius=emitter.initial_radius,radiusVariation=emitter.radius_variation,
            life=emitter.life_span,lifeVariation=emitter.life_span_variation,speed=emitter.speed,
            grow=mods["NiPSysGrowFadeModifier"].grow_time,fade=mods["NiPSysGrowFadeModifier"].fade_time,
            colors=[[k.time,k.value.r,k.value.g,k.value.b,k.value.a] for k in colors]))
    return tracks


def forge_art():
    art, slots = interface()
    sprites = {}
    flashes = {}
    names = {"success":"SUCC_1", "double":"SUCC_2", "failure":"FAIL_1"}
    effects = {key:effect(name,sprites,flashes) for key,name in names.items()}
    return dict(art=art,slots=slots,sprites=sprites,effects=effects,
                flashes={key:flashes[name] for key,name in names.items()})

