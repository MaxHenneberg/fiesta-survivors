"""Original armor assets exist for every catalogued item."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import export_fiesta as game
from export_armor import armor_art, ITEMS

def test_original_armor_icons_and_wearable_textures():
    icons = armor_art()
    assert len(icons) == len(ITEMS) == 38
    assert set(icons) == {item[0] for item in ITEMS}
    for item_id, class_id, texture, _ in ITEMS:
        assert icons[item_id].startswith('data:image/png;base64,')
        if texture:
            assert texture in game.textures
