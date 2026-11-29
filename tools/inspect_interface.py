import sys
import numpy as np
sys.path.insert(0, 'tools')
import export_fiesta as game

for filename in ('ChrInv.nif',):
    data=game.read(game.CLIENT/'resmenu/game'/filename)
    print('\n',filename)
    for node in data.blocks:
        if isinstance(node,game.N.NiTriBasedGeom) and game.source(node):
            try:
                vertices,_,_,_=game.raw_geometry(node)
                xy=(vertices@np.array(node.get_transform(data.roots[0]).as_list()))[:,:2]
                print(node.name.decode(errors='ignore'), game.source(node).file_name.decode(errors='ignore'),np.round(xy.min(axis=0),1),np.round(xy.max(axis=0),1))
            except Exception as exc: print(exc)
