"""The HUD's nine progress orbs come from the native MainGauge geometry."""
import base64, io, sys, unittest
from pathlib import Path
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import export_fiesta as game
from export_menu import menu_art

class HudProgressExportTest(unittest.TestCase):
    def test_nine_original_exp_orbs_are_readable(self):
        result=menu_art()
        for index in range(1,10):
            url=result[f'hudExp{index:02d}']
            self.assertTrue(url.startswith('data:image/png;base64,'))
            with Image.open(io.BytesIO(base64.b64decode(url.split(',',1)[1]))) as image:
                self.assertEqual(image.size,(10,10))
                self.assertIsNotNone(image.getchannel('A').getbbox())
        self.assertIn('resmenu/game/MainGauge.nif',game.sources)

if __name__=='__main__':unittest.main()
