"""Extract the native menu icons and dialog artwork from the local client."""
from PIL import Image
import export_fiesta as game
from export_forge import raster, png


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
    panel = Image.new('RGBA', (248, 192))
    for name in ('Theme', 'Panel01', 'Frame'):
        position, image = dialog[name]
        panel.alpha_composite(image, position)
    return {'inventory': png(icons['InventoryNor'][1]), 'quest': png(icons['QuestNor'][1]),
            'panel': png(panel), 'button': png(dialog['Btn01Nor'][1]),
            'buttonHover': png(dialog['Btn01Over'][1])}
