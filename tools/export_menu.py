"""Extract the native menu icons and dialog artwork from the local client."""
from PIL import Image
import export_fiesta as game
from export_forge import raster, png


def boss_warning_art():
    data = game.read(game.CLIENT / 'ressystem/Misc/CharSelectMark.nif')
    source = next(node for node in data.blocks if isinstance(node, game.N.NiSourceTexture)
                  and node.file_name.lower() == b'charselect2.dds')
    ring = game.embedded_image(source)
    # The radial cut keeps the selection ring's native magenta-to-white edge.
    y = ring.height // 2
    return {'bossWarning': png(ring.crop((82, y, 124, y + 1)).transpose(Image.Transpose.ROTATE_270))}


def boss_art(sprites, base):
    target = sprites('TargetWin.nif', ['Frame', 'Panel01', 'Panel02', 'SPground',
                     'TargetMark_Boss', 'Fill_HP_01', 'Fill_HP_02', 'Fill_HP_03'])
    frame = Image.new('RGBA', (405, 116))
    for name in ('Frame', 'Panel01', 'Panel02', 'SPground', 'TargetMark_Boss'):
        position, image = target[name]
        frame.alpha_composite(image, position)
    health = Image.new('RGBA', (155, 16))
    for name in ('Fill_HP_01', 'Fill_HP_02', 'Fill_HP_03'):
        (x, y), image = target[name]
        health.alpha_composite(image, (x - 4, y - 27))
    result = {'bossFrame': png(frame), 'bossHealth': png(health)}
    portraits = {actor for actor, _, _ in game.ACTORS.values()} - {'Mage-m'}
    portraits.update(('DT_Devildom','SW_ICitrie','SW_SCitrie','SW_S_IMurumuru','SW_S_SMurumuru'))
    for actor in sorted(portraits):
        path = base / 'MobPortrait' / (actor + '.png')
        if actor == 'JokerTrumpy' and not path.is_file():
            continue
        game.sources.add(path.relative_to(game.CLIENT).as_posix())
        with Image.open(path) as image:
            # Native portraits occupy the top-left 38 pixels of a 64px texture.
            result['mobPortrait' + actor] = png(image.convert('RGBA').crop((0, 0, 38, 38)))
    return result

def damage_font():
    data = game.read(game.CLIENT / 'reseffect/Number.nif')
    nodes = {node.name.decode(): node for node in data.blocks
             if isinstance(node, game.N.NiTriBasedGeom)}
    source = game.source(nodes['Y20p00'])
    atlas = game.embedded_image(source)
    glyphs = {}
    for style, prefix in [('normal', 'Y20p'), ('critical', 'R20p')]:
        glyphs[style] = []
        for digit in range(10):
            node = nodes[f'{prefix}{digit:02d}']
            assert game.source(node) is source
            uv = node.data.uv_sets[0]
            x0, x1 = [round(fn(v.u for v in uv) * atlas.width) for fn in (min, max)]
            y0, y1 = [round(fn(v.v for v in uv) * atlas.height) for fn in (min, max)]
            glyphs[style].append([x0, y0, x1-x0, y1-y0])
    return {'atlas': png(atlas), **glyphs}


def map_images(only=None):
    maps = {}
    for area, filename in (('Roumen', 'Rou.DDS'), ('Bay', 'RouCos03.DDS'), ('Moon', 'EldCem01.DDS'), ('Goblin', 'EldGbl01.DDS'), ('Scaffold', 'EldPri02.DDS'), ('Mine', 'WarBL.dds')):
        if only and area.lower()!=only:
            continue
        path = game.CLIENT / 'resmenu/minimap' / filename
        game.sources.add(path.relative_to(game.CLIENT).as_posix())
        with Image.open(path) as image:
            maps['minimap' + area] = png(image.convert('RGBA'))
    return maps


def menu_art(include_maps=True):
    base = game.CLIENT / 'resmenu/game'
    atlases = {}
    def sprites(filename, names):
        data = game.read(base / filename)
        nodes = {node.name.decode(): node for node in data.blocks
                 if isinstance(node, game.N.NiTriBasedGeom)}
        result = {}
        for name in names:
            node = nodes[name]
            key = game.source(node).file_name.decode().lower()
            if key not in atlases:
                path = next(p for p in base.iterdir() if p.name.lower() == key)
                game.sources.add(path.relative_to(game.CLIENT).as_posix())
                with Image.open(path) as image:
                    atlases[key] = image.convert('RGBA')
            result[name] = raster(node, data.roots[0], atlases[key])
        return result
    minimap = sprites('MiniMap.nif', ['Frame', 'Plane01', 'Me01'])
    minimap_frame = Image.new('RGBA', (178, 200))
    for name in ('Frame', 'Plane01'):
        (x, y), image = minimap[name]
        minimap_frame.alpha_composite(image, (x - 26, y))
    maps = map_images() if include_maps else {}
    timer = sprites('QuestTime.nif', ['Panel01'])
    cast = sprites('CastingBar.nif', ['Panel01', 'Panel02', 'Fill_HP', 'Fill_HP_Start', 'Fill_HP_End'])
    cast_panel = Image.new('RGBA', (105, 19))
    cast_fill = Image.new('RGBA', (93, 7))
    for name in ('Panel01', 'Panel02'):
        position, image = cast[name]
        cast_panel.alpha_composite(image, position)
    for name in ('Fill_HP', 'Fill_HP_Start', 'Fill_HP_End'):
        (x, y), image = cast[name]
        cast_fill.alpha_composite(image, (x - 6, y - 6))
    slots = sprites('QuickSlot.nif', ['QSlot01_1', 'QSlot01_2', 'QSlot01_3'])
    slot = Image.new('RGBA', (37, 40))
    for position, image in slots.values():
        slot.alpha_composite(image, position)
    icons = sprites('Menu.nif', ['InventoryNor', 'QuestNor'])
    dialog = sprites('RevivalMenu.nif', ['Theme', 'Panel01', 'Frame', 'Btn01Nor', 'Btn01Over'])
    gauge = sprites('MainGauge.nif', ['Panel01', 'Panel02', 'Panel04', 'Frame',
                     'Fill_Exp', 'Fill_HP_01', 'Fill_HP_02', 'Fill_HP_03',
                     *(f'Exp{i:02d}' for i in range(1, 10))])
    health = Image.new('RGBA', (153, 20))
    for name in ('Fill_HP_01', 'Fill_HP_02', 'Fill_HP_03'):
        (x, y), image = gauge[name]
        health.alpha_composite(image, (x - 185, y - 36))
    panel = Image.new('RGBA', (248, 192))
    for name in ('Theme', 'Panel01', 'Frame'):
        position, image = dialog[name]
        panel.alpha_composite(image, position)
    return {'damageFont': damage_font(), 'quickSlot': png(slot), 'inventory': png(icons['InventoryNor'][1]), 'quest': png(icons['QuestNor'][1]),
            'panel': png(panel), 'button': png(dialog['Btn01Nor'][1]),
            'buttonHover': png(dialog['Btn01Over'][1]),
            'questTimer': png(timer['Panel01'][1]), 'bossCastPanel': png(cast_panel), 'bossCastFill': png(cast_fill),
            **boss_warning_art(),
            'minimapFrame': png(minimap_frame), 'minimapMarker': png(minimap['Me01'][1]), **maps,
            **boss_art(sprites, base),
            'hudPortraitFrame': png(gauge['Panel01'][1]),
            'hudHealthPanel': png(gauge['Panel04'][1]),
            'hudHealthBack': png(gauge['Panel02'][1]),
            'hudNameFrame': png(gauge['Frame'][1]),
            'hudExperience': png(gauge['Fill_Exp'][1]), 'hudHealth': png(health),
            **{f'hudExp{i:02d}': png(gauge[f'Exp{i:02d}'][1]) for i in range(1, 10)}}
