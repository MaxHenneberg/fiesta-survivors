"""Extract the installed Fiesta world map and native interface geometry."""
from PIL import Image
import export_fiesta as game
from export_forge import raster, png


def worldmap_art():
    base = game.CLIENT / 'resmenu/game'
    data = game.read(base / 'worldmap.nif')
    nodes = {n.name.decode(): n for n in data.blocks if isinstance(n, game.N.NiTriBasedGeom)}
    atlases = {}

    def sprite(name):
        node = nodes[name]
        key = game.source(node).file_name.decode().lower()
        if key not in atlases:
            path = next(p for p in base.iterdir() if p.name.lower() == key)
            game.sources.add(path.relative_to(game.CLIENT).as_posix())
            with Image.open(path) as image:
                atlases[key] = image.convert('RGBA')
        return raster(node, data.roots[0], atlases[key])

    canvas = Image.new('RGBA', (1024, 768))
    for name in ('Panel02', 'Plane01'):
        position, image = sprite(name)
        canvas.alpha_composite(image, position)
    pins = {}
    # Original worldmap.nif markers align with their names printed on the map.
    for area, name in (('roumen', 'WM01Nor'), ('bay', 'WM04Nor'), ('moon', 'WM08Nor'), ('goblin', 'WM10Nor'), ('scaffold', 'WM21Nor')):
        (x, y), icon = sprite(name)
        pins[area] = {'x': x + icon.width / 2, 'y': y + icon.height / 2}
    return {'panel': png(canvas), 'close': png(sprite('ClsNor')[1]), 'pins': pins}
