"""Validate the original inventory's source assets and interactive slot geometry."""
import base64
import io
import sys
from pathlib import Path
from PIL import Image

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import export_fiesta as game
from export_character import character_art

def test_inventory_geometry_and_source():
    art=character_art()
    panel=Image.open(io.BytesIO(base64.b64decode(art['panel'].split(',')[1])))
    assert panel.size==(340,704)
    assert art['equipmentSlots']['5']==[165,200]
    for tab,x in zip(art['bagTabs'],[18,64],strict=True):
        assert (tab['x'],tab['y'],tab['w'],tab['h'])==(x,416,38,38)
        assert tab['on']!=tab['off']
    assert art['inventorySlots'][0]==[48,529]
    assert art['inventorySlots'][-1]==[233,640]
    assert 'resmenu/game/ChrInv.nif' in game.sources
    assert 'resmenu/game/maininterface_11.tga' in game.sources
    assert len(art['armorIcons'])==4

if __name__=='__main__':
    test_inventory_geometry_and_source()
    print('Character inventory export and slot geometry passed')
