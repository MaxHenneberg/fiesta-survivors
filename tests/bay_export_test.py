"""The new arena must come from the installed RouCos03 terrain and collision data."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import export_fiesta as game

class BayExportTest(unittest.TestCase):
    def test_original_bay_scene_and_collision(self):
        game.sources.clear()
        scene,nav=game.bay_arena()
        self.assertGreater(len(scene),5)
        self.assertEqual((nav['w'],nav['h']),(200,200))
        self.assertEqual(nav['spawn'], {'x':22,'y':14})
        self.assertEqual(scene[0]['bounds'],[-1000,-1000,1000,1000])
        indices=__import__('base64').b64decode(scene[1]['i'])
        self.assertLess(len(indices),100*100*6*2)
        self.assertGreater(len(indices),100*100*6)
        self.assertIn('resmap/field/RouCos03/RouCos03.shbd',game.sources)
        self.assertIn('resmap/field/RouCos03/RouCos03.shmd',game.sources)
        self.assertIn('resmap/field/RouCos03/BigCoast.HTD',game.sources)
        self.assertTrue(any('RouCos03_BigShip01' in p for p in game.sources))
        self.assertIn('resmap/fieldTexture/TevaL_Water.dds',game.sources)
        bits=__import__('numpy').unpackbits(__import__('numpy').frombuffer(__import__('base64').b64decode(nav['bits']),dtype='u1'),bitorder='little').reshape(nav['h'],nav['w'])
        self.assertGreater((bits==0).sum(),1000)
        self.assertTrue(bits[0].all() and bits[-1].all() and bits[:,0].all() and bits[:,-1].all())

if __name__=='__main__':unittest.main()
