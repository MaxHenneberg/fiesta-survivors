"""Import the native roulette room and compose the Survivors forest encounter."""
import math
import random

import numpy as np
from PIL import Image

from export_forge import png

import export_fiesta as game


def static_prop(path, height):
    data = game.read(game.CLIENT / path)
    pieces = []
    for node in data.blocks:
        if not game.valid_geom(node) or not game.source(node) or node.flags & 1:
            continue
        v, n, uv, tris = game.raw_geometry(node)
        transform = np.array(node.get_transform(data.roots[0]).as_list())
        pieces.append(((v @ transform)[:, :3], n @ transform[:3, :3], uv, tris,
                       game.texture(game.source(node), "promotion/" + path.split("/")[-1])))
    points = np.concatenate([piece[0] for piece in pieces])
    low, high = points.min(0), points.max(0)
    center = (low + high) / 2
    center[2] = low[2]
    return [((v - center) * height / (high[2] - low[2]), n, uv, tris, tex)
            for v, n, uv, tris, tex in pieces]


def promotion_arena():
    scene = []

    def add(vertices, normals, uv, tris, material, **tags):
        vertices = np.asarray(vertices)
        low, high = vertices.min(0), vertices.max(0)
        scene.append(dict(game.mesh(vertices, normals, uv, tris, material),
                          bounds=[float(low[0]), float(low[1]), float(high[0]), float(high[1])], **tags))

    def quad(vertices, normal, material, repeat=1):
        add(vertices, np.tile(normal, (4, 1)), [[0, 0], [repeat, 0], [repeat, repeat], [0, repeat]],
            [[0, 1, 2], [0, 2, 3]], material)

    def floor(x0, y0, x1, y1, z, material, repeat=1):
        quad([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [0, 0, 1], material, repeat)

    def prop(model, x, y, angle=0, scale=1, z=0, **tags):
        co, si = math.cos(angle), math.sin(angle)
        yaw = np.array([[co, si, 0], [-si, co, 0], [0, 0, 1]])
        for v, n, uv, tris, material in model:
            add(v @ yaw * scale + np.array([x, y, z]), n @ yaw, uv, tris, material, **tags)

    field_dir = game.CLIENT / "resmap/field/Job2_Dn01"
    shmd = field_dir / "Job2_Dn01.shmd"
    plan = [line.strip() for line in shmd.read_text(encoding="latin1").splitlines()]
    game.sources.add(shmd.relative_to(game.CLIENT).as_posix())
    model = lambda section: plan[plan.index(section) + 1].split(chr(92))[-1]
    stick_line = next(i for i, line in enumerate(plan) if "stick-up.nif" in line)
    pivot = np.array([float(v) for v in plan[stick_line+1].split()[:3]])
    data = game.read(field_dir / model("GroundObject 1"))
    root = data.roots[0]
    for node in root.tree():
        if not game.valid_geom(node) or not game.source(node) or node.flags & 1:
            continue
        texture = game.source(node)
        material = texture.file_name.lower()
        v, n, uv, tris = game.raw_geometry(node)
        transform = np.array(node.get_transform(root).as_list())
        v = (v @ transform)[:, :3]
        n = n @ transform[:3, :3]
        lo, hi = v.min(0), v.max(0)
        # Keep the original roulette platform and its inset walls, without the
        # original level's corridors and later arena. The translucent roof is
        # outside the top-down gameplay view.
        wheel_floor = material == b"trump-bg-t.dds" and lo[2] >= -.01 and hi[1] < 1109
        wheel_rim = material in (b"trump-black.dds", b"trump-red.dds") and hi[1] < 1145
        if wheel_floor or wheel_rim:
            add((v-pivot)/game.UNIT, n, uv, tris, game.texture(texture, "promotion/hall"),
                nativeHall="floor" if wheel_floor else "rim")
        elif node.name in (b"Object24:0", b"Object24:1", b"Object28:0", b"Object28:1"):
            # Reuse the two pairs of native cards at the edges of the new encounter.
            v[:, 1] -= 1670
            add((v-pivot)/game.UNIT, n, uv, tris, game.texture(texture, "promotion/hall"), nativeHall="cards")

    sky = game.read(field_dir / model("Sky 1"))
    dome = next(node for node in sky.roots[0].tree() if game.valid_geom(node) and game.source(node))
    v, n, uv, tris = game.raw_geometry(dome)
    transform = np.array(dome.get_transform(sky.roots[0]).as_list())
    v = (v @ transform)[:, :3] * .041
    v[:, 2] -= 34
    add(v, n @ transform[:3, :3], uv, tris, game.texture(game.source(dome), "promotion/hall"), nativeHall="sky")

    grass = game.local_dds(game.CLIENT/"resmap/fieldTexture/Elfwood_G5.dds", "promotion")
    floor(46, -20, 86, 20, 0, grass, 10)
    forest = "resmap/nifs/ElfFor01/"
    tree = static_prop(forest+"elf_tree_a01.nif", 7.4)
    stone = static_prop(forest+"elf_stone_01.nif", 1.5)
    fire = static_prop("resmap/nifs/rou/MalonCampFire.nif", 1.25)
    rng = random.Random(60)
    for n in range(19):
        yaw = (n/19)*math.tau
        radius = rng.uniform(16.2, 18.5)
        prop(tree, 66+math.cos(yaw)*radius, math.sin(yaw)*radius, yaw, rng.uniform(.72, 1.3))
    for x,y in [(56,10),(76,10),(54,-8),(78,-9),(65,12),(67,-12),(60,14),(72,14)]:
        prop(stone, x, y, rng.random()*math.tau)
    prop(fire, 66, 2.4)

    # The six authored outcomes end on these six roulette pads in order.
    # Use their world-space centers for the original dice and the mouse targets.
    lever_dir = game.CLIENT / "reschar/Job2_GamOb_stick-up"
    lever_data = game.read(lever_dir / "Job2_GamOb_stick-up.nif")
    lever_root = lever_data.roots[0]
    pads = []
    for i, name in enumerate((b"Object10", b"Object11", b"Object12", b"Object13", b"Object14", b"Object08")):
        pad = next(node for node in lever_root.tree() if getattr(node, 'name', None) == name)
        surface = next(node for node in pad.tree() if game.valid_geom(node) and game.source(node))
        vertices, _, _, _ = game.raw_geometry(surface)
        world = vertices @ np.array(surface.get_transform(lever_root).as_list())
        x, y = ((world.min(0) + world.max(0)) / (2 * game.UNIT))[:2]
        # Match the animated assembly's scale and vertical offset.
        top = float(world[:, 2].max() * .02 + 1.02)
        pads.append(dict(x=float(x), y=float(y), z=top + .42))
        code = f"Job2_GamOb_dice-{i+1:02d}"
        die = static_prop(f"reschar/{code}/{code}.nif", .83)
        prop(die, x, y, math.atan2(y, x)+math.pi/2, z=top + .02, nativeHall=f"die{i+1}")
    cap = game.read(field_dir / plan[stick_line].split()[0].split(chr(92))[-1])
    for node in cap.roots[0].tree():
        if not game.valid_geom(node) or not game.source(node) or node.flags & 1:
            continue
        vertices, normals, uv, tris = game.raw_geometry(node)
        transform = np.array(node.get_transform(cap.roots[0]).as_list())
        add((vertices @ transform)[:, :3]/game.UNIT, normals @ transform[:3, :3], uv, tris,
            game.texture(game.source(node), "promotion/stick-up"), nativeHall="lever")
    # Both original layouts are authored in game coordinates. The jump in time moves between them.
    step, x0, y0, w, h = .5, -17, -20, 208, 80
    mask = bytearray((w*h+7)//8)
    for i in range(w*h):
        x, y = x0+(i%w+.5)*step, y0+(i//w+.5)*step
        hall = abs(x) < 10.77 and abs(y) < 10.78
        grove = ((x-66)/15.4)**2 + (y/15.1)**2 < 1 and (x-66)**2+(y-2.4)**2 > .85
        if not (hall or grove):
            mask[i>>3] |= 1 << (i&7)
    portraits = {}
    for portrait in ("JokerTrumpy", "RoumenY", "ElderinY"):
        path = game.CLIENT / "resmenu" / "game" / "MobPortrait" / (portrait + ".png")
        game.sources.add(path.relative_to(game.CLIENT).as_posix())
        with Image.open(path) as image:
            portraits[portrait] = png(image.convert("RGBA").crop((0, 0, 38, 38)))
    field = dict(scene=scene, portraits=portraits, nav=dict(x=x0, y=y0, w=w, h=h, step=step,
                                      bits=game.pack(mask, "u1"), spawn=dict(x=0,y=-7), rouletteDice=pads,
                                      grove=dict(x=66,y=-5)))
    return field
