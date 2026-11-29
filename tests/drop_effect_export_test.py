"""The collectible sparkle must come from the client's original ground-item effect."""
import sys,unittest,base64
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import export_fiesta as game
from export_spells import native_effect

class DropEffectTest(unittest.TestCase):
    def test_original_loop_is_usable(self):
        game.sources.clear()
        clip=native_effect('GrdItemEffect_Loop01','resitem/GroundItem')
        self.assertIn('resitem/GroundItem/GrdItemEffect_Loop01.nif',game.sources)
        self.assertGreater(clip['duration'],0)
        self.assertTrue(any(p['t']=='twinkle.dds' for p in clip['particles']))
        self.assertTrue(any(base64.b64decode(frame) for p in clip['particles'] for frame in p['frames']))

if __name__=='__main__':unittest.main()
