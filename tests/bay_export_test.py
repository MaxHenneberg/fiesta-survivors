"""Exercise the real terrain, two island exits and the wreck's boarding bridge."""
import base64
import json
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import export_fiesta as game


class BayExportTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game.sources.clear()
        game.textures.clear()
        cls.scene, cls.nav = game.bay_arena()
        cls.sources = set(game.sources)
        nav = cls.nav
        bits = np.frombuffer(base64.b64decode(nav['bits']), dtype='u1')
        cls.grid = np.unpackbits(bits,bitorder='little')[:nav['h']*nav['w']].reshape(nav['h'],nav['w'])

    def blocked(self, x, y):
        nav = self.nav
        i,j = int((x-nav['x'])//nav['step']),int((y-nav['y'])//nav['step'])
        return not (0<=i<nav['w'] and 0<=j<nav['h']) or self.grid[j,i]

    def test_reference_area_matches_native_relief(self):
        nav = self.nav
        self.assertEqual((nav['x'],nav['y'],nav['w'],nav['h']),(-50,-43,216,190))
        native = np.fromfile(game.CLIENT/'resmap/field/RouCos03/BigCoast.HTD',
                             dtype='<f4',offset=4,count=513**2).reshape(513,513)
        relief = nav['terrain']
        heights = np.frombuffer(base64.b64decode(relief['z']),dtype='<f4').reshape(relief['h'],relief['w'])
        for x,y in ((22,14),(0,0),(-18,7),(12,-11)):
            self.assertAlmostEqual(heights[y-relief['y'],x-relief['x']],(native[y+296,x+170]+645)/50)
        for m in self.scene:
            if m['t'].startswith('roucos03/terrain-'):
                v = np.frombuffer(base64.b64decode(m['p']),dtype='<f4').reshape(-1,3)
                np.testing.assert_allclose(v[:,2],(native[v[:,1].astype(int)+296,v[:,0].astype(int)+170]+645)/50)
        water = next(m for m in self.scene if m['t']=='water_blue.dds')
        alpha = np.frombuffer(base64.b64decode(water['opacity']),dtype='u1')
        self.assertEqual((alpha.min(),alpha.max()),(0,255))
        self.assertTrue(((alpha>0)&(alpha<255)).any())
        foam = next(m['water'] for m in self.scene if m['t']=='wave3.dds')
        self.assertGreater(foam['duration'],6)
        self.assertGreater(np.ptp(foam['frames'],axis=0)[0],.95)
        self.assertIn('resmap/field/RouCos03/RouCos03_BigShip01.nif',self.sources)
        required = json.loads((game.PROJECT/'import-files.json').read_text())
        self.assertTrue(self.sources.issubset(required['world']))

    def test_island_paths_and_native_bridge_decks(self):
        self.assertEqual(self.nav['spawn'],{'x':22,'y':14})
        for xy in ((22,14),(30.9,14.5),(-1.5,-26.3)):
            self.assertFalse(self.blocked(*xy),xy)
        for xy in ((34.9,17.6),(43.2,24.2),(51,30.5),(-1.5,-31.8),(-1.5,-40),(-24,23.3)):
            self.assertTrue(self.blocked(*xy),xy)
        # Water west of the island and the peninsula past the NE bridge.
        for xy in ((-46,15),(54.5,33.3)):
            self.assertTrue(self.blocked(*xy),xy)
        self.assertGreater((self.grid==0).sum(),10000)
        self.assertTrue(self.grid[0].all() and self.grid[-1].all() and self.grid[:,0].all() and self.grid[:,-1].all())


if __name__=='__main__':
    unittest.main()
