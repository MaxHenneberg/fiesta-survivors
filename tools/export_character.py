"""Extract the original character inventory artwork and slot geometry."""
from PIL import Image
import export_fiesta as game
from export_forge import raster, png

def status_art():
    base=game.CLIENT/'resmenu/game'
    data=game.read(base/'ChrStatus.nif')
    nodes={n.name.decode():n for n in data.blocks if isinstance(n,game.N.NiTriBasedGeom)}
    atlases={}
    def sprite(name):
        node=nodes[name];key=game.source(node).file_name.decode().lower()
        if key not in atlases:
            path=next(p for p in base.iterdir() if p.name.lower()==key)
            game.sources.add(path.relative_to(game.CLIENT).as_posix())
            with Image.open(path) as image: atlases[key]=image.convert('RGBA')
        return raster(node,data.roots[0],atlases[key])
    panel=Image.new('RGBA',(523,505))
    for name in ('Panel01','Panel02','Frame','IconSlot'):
        position,image=sprite(name);panel.alpha_composite(image,position)
    return {'panel':png(panel),'close':png(sprite('ClsNor')[1])}

def character_art():
    base=game.CLIENT/'resmenu/game'
    data=game.read(base/'ChrInv.nif')
    nodes={n.name.decode():n for n in data.blocks if isinstance(n,game.N.NiTriBasedGeom)}
    atlases={}
    def sprite(name):
        node=nodes[name]
        key=game.source(node).file_name.decode().lower()
        if key not in atlases:
            path=next(p for p in base.iterdir() if p.name.lower()==key)
            game.sources.add(path.relative_to(game.CLIENT).as_posix())
            with Image.open(path) as image: atlases[key]=image.convert('RGBA')
        return raster(node,data.roots[0],atlases[key])
    canvas=Image.new('RGBA',(340,704))
    # NIF positions use a -335 origin for the upper character section and
    # a zero origin for the inventory section; both are in the same window.
    names=['Panel05','Theme01','Panel01','Theme','Panel02','Panel03','Panel04',
           'Frame','IconSlot','ChrEquipON',
           *(f'EquipSlot{i:03}' for i in range(1,27)),
           *(f'InvItemSlot{i:03}' for i in range(1,25))]
    for name in names:
        if name not in nodes: continue
        (x,y),image=sprite(name)
        canvas.alpha_composite(image,(x,y+335))
    bag_tabs = []
    for number in (1, 2):
        (x, y), on = sprite(f'Inv{number}thTabOn')
        _, off = sprite(f'Inv{number}thTabOff')
        bag_tabs.append(dict(x=x, y=y+335, w=on.width, h=on.height, on=png(on), off=png(off)))
    close=sprite('ClsNor')[1]
    # Inventory positions map to the exact native slot centers.
    icon_path=game.CLIENT/'resmenu/Icon/ItemEqu000.dds'
    game.sources.add(icon_path.relative_to(game.CLIENT).as_posix())
    with Image.open(icon_path) as atlas:
        armor_icons=[png(atlas.crop((col*32,row*32,col*32+32,row*32+32))) for col,row in ((3,2),(3,3),(7,2),(7,3))]
        weapon=png(atlas.crop((128,160,160,192)))
        bow=png(atlas.crop((0,160,32,192)))
    return {'panel':png(canvas),'close':png(close),'armorIcons':armor_icons,'weaponIcon':weapon,'bowIcon':bow,'status':status_art(),
            'bagTabs':bag_tabs, 'inventorySlots':[[48+(i%6)*37,529+(i//6)*37] for i in range(24)],
            'equipmentSlots':{str(i):[round(sprite(f'EquipSlot{i:03}')[0][0]+17),round(sprite(f'EquipSlot{i:03}')[0][1]+352)] for i in range(1,27) if f'EquipSlot{i:03}' in nodes}}
