"""Compose new arenas from individual native Fiesta props and original layouts."""
import math
import random

import numpy as np
from PIL import Image, ImageDraw

from export_forge import png

import export_fiesta as game


def layout_texture(name, dark, light, tiled=False):
    image = Image.new("RGB", (128, 128), dark)
    pen = ImageDraw.Draw(image)
    pen.rectangle((1, 1, 126, 126), outline=light, width=2)
    if tiled:
        pen.rectangle((6, 6, 121, 121), outline=light, width=1)
        pen.polygon([(64, 46), (81, 64), (64, 82), (47, 64)], outline=light, width=2)
    return game.save_texture("promotion/" + name, image)


def static_prop(path, height):
    data = game.read(game.CLIENT / path)
    pieces = []
    for node in data.blocks:
        if not game.valid_geom(node) or not game.source(node) or node.flags & 1:
            continue
        v, n, uv, tris = game.raw_geometry(node)
        transform = np.array(node.get_transform().as_list())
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

    def add(vertices, normals, uv, tris, material):
        vertices = np.asarray(vertices)
        low, high = vertices.min(0), vertices.max(0)
        scene.append(dict(game.mesh(vertices, normals, uv, tris, material),
                          bounds=[float(low[0]), float(low[1]), float(high[0]), float(high[1])]))

    def quad(vertices, normal, material, repeat=1):
        add(vertices, np.tile(normal, (4, 1)), [[0, 0], [repeat, 0], [repeat, repeat], [0, repeat]],
            [[0, 1, 2], [0, 2, 3]], material)

    def floor(x0, y0, x1, y1, z, material, repeat=1):
        quad([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [0, 0, 1], material, repeat)

    def prop(model, x, y, angle=0, scale=1):
        co, si = math.cos(angle), math.sin(angle)
        yaw = np.array([[co, si, 0], [-si, co, 0], [0, 0, 1]])
        for v, n, uv, tris, material in model:
            add(v @ yaw * scale + np.array([x, y, 0]), n @ yaw, uv, tris, material)

    def card_face(suit, color):
        image = Image.new("RGB", (72, 112), "#e8d0ae")
        pen = ImageDraw.Draw(image)
        pen.rounded_rectangle((4, 4, 67, 107), 7, fill="#ecddc4", outline=color, width=2)
        if suit == "diamond":
            pen.polygon([(36, 23), (56, 55), (36, 87), (15, 55)], fill=color)
        else:
            for x, y in [(36, 44), (25, 55), (47, 55)]:
                pen.ellipse((x-11, y-11, x+11, y+11), fill=color)
            pen.polygon([(36, 51), (47, 79), (25, 79)], fill=color)
        return game.save_texture("promotion/card-" + suit, image)

    plum = layout_texture("plum-tile", "#42253c", "#896773", True)
    indigo = layout_texture("indigo-tile", "#242a47", "#626680", True)
    frame = layout_texture("frame", "#39283c", "#c69d63")
    red = card_face("diamond", "#841630")
    black = card_face("club", "#22243b")
    for x in range(-16, 16, 4):
        for y in range(-16, 16, 4):
            floor(x, y, x+4, y+4, 0, plum if ((x+y)//4)%2 else indigo)
    for x in [-16, 15.55]:
        floor(x, -16, x+.45, 16, .025, frame, 8)
    for y in [-16, 15.55]:
        floor(-16, y, 16, y+.45, .025, frame, 8)

    # Large cards form a loose colonnade around the stage and an elevated screen behind the entry.
    for i, (x, y, angle) in enumerate([(-13,-10,-.45),(-13,-3,-.25),(-13,6,-.4),
                                       (13,-10,.4),(13,-3,.25),(13,6,.45),
                                       (-10,13,-.25),(-5,14,-.12),(5,14,.12),(10,13,.25)]):
        dx, dy = 1.65*math.cos(angle), 1.65*math.sin(angle)
        mesh = [(x-dx,y-dy,.04), (x+dx,y+dy,.04), (x+dx,y+dy,4.7), (x-dx,y-dy,4.7)]
        quad(mesh, [-math.sin(angle), math.cos(angle), 0], red if i%2 else black)
        quad(mesh[::-1], [math.sin(angle), -math.cos(angle), 0], red if i%2 else black)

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

    lever = static_prop("reschar/Job2_GamOb_stick-up/Job2_GamOb_stick-up.nif", 2.3)
    prop(lever, 0, 0, math.pi)
    # Both original layouts are authored in game coordinates. The jump in time moves between them.
    step, x0, y0, w, h = .5, -17, -20, 208, 80
    mask = bytearray((w*h+7)//8)
    for i in range(w*h):
        x, y = x0+(i%w+.5)*step, y0+(i//w+.5)*step
        hall = abs(x) <= 12.5 and abs(y) <= 12.8 and abs(x)+abs(y) < 22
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
                                      bits=game.pack(mask, "u1"), spawn=dict(x=0,y=-7),
                                      grove=dict(x=66,y=-5)))
    return field
