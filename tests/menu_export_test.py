"""Verify source and geometry of the installed native menu artwork."""
import base64
import io
import sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import export_fiesta as game
from export_menu import menu_art

art = menu_art()
def size(key):
    return Image.open(io.BytesIO(base64.b64decode(art[key].split(',')[1]))).size
assert size('inventory') == (36, 39)
assert size('quest') == (36, 44)
assert size('panel') == (248, 192)
assert size('button') == (160, 18)
assert 'resmenu/game/Menu.nif' in game.sources
assert 'resmenu/game/RevivalMenu.nif' in game.sources
assert size('questTimer') == (202, 34)
assert size('bossCastPanel') == (105, 19)
assert size('bossCastFill') == (93, 7)
assert size('bossWarning') == (1, 42)
assert 'ressystem/Misc/CharSelectMark.nif' in game.sources
assert 'resmenu/game/QuestTime.nif' in game.sources
print('Native menu artwork and sources passed')
