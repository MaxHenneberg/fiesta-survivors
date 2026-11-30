"""Extract the native menu icons and dialog artwork from the local client."""
from PIL import Image
import export_fiesta as game
from export_forge import raster, png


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


def menu_art():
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
    return {'damageFont': damage_font(), 'inventory': png(icons['InventoryNor'][1]), 'quest': png(icons['QuestNor'][1]),
            'panel': png(panel), 'button': png(dialog['Btn01Nor'][1]),
            'buttonHover': png(dialog['Btn01Over'][1]),
            'hudPortraitFrame': png(gauge['Panel01'][1]),
            'hudHealthPanel': png(gauge['Panel04'][1]),
            'hudHealthBack': png(gauge['Panel02'][1]),
            'hudNameFrame': png(gauge['Frame'][1]),
            'hudExperience': png(gauge['Fill_Exp'][1]), 'hudHealth': png(health),
            **{f'hudExp{i:02d}': png(gauge[f'Exp{i:02d}'][1]) for i in range(1, 10)}}
