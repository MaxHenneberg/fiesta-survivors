"""Verify original set002 meshes stay attached to both class skeletons."""
import sys
import unittest
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import export_fiesta as game


class ArmorMeshExportTest(unittest.TestCase):
    def test_set_two_uses_native_topology_and_animated_bones(self):
        for folder, anim, textures, expected in [
            ('Mage-m', 'Mag-m_Run_TwoS_Bip01_Run_TwoS.kf',
             {'noviceshirt.dds':'body','novicepants.dds':'legs','noviceboots.dds':'feet'},
             {'body':616,'legs':171,'feet':108}),
            ('Archer-m', 'Arc-m_Run_Bow_Bip01_Run_Bow.kf',
             {'trivialshirt.dds':'body','trivialpants.dds':'legs','trivialboots.dds':'feet'},
             {'body':535,'legs':274,'feet':96}),
        ]:
            with self.subTest(folder=folder):
                path=game.CLIENT/'reschar'/folder
                model=game.read(path/(folder+'.nif'))
                animation=game.read(path/anim).roots[0]
                poses=list(game.poses(model,animation,4))
                meshes=game.armor_geometry(model,poses,folder,textures)
                self.assertEqual({m[-1] for m in meshes},{'body','legs','feet'})
                for frames,_,uv,_,texture,slot in meshes:
                    self.assertEqual(frames.shape,(4,expected[slot],3))
                    self.assertEqual(len(uv),expected[slot])
                    self.assertEqual(texture, next(k for k,v in textures.items() if v==slot))
                    self.assertTrue(np.isfinite(frames).all())
                    self.assertGreater(np.linalg.norm(frames[0]-frames[1]),0.01)


if __name__ == '__main__':
    unittest.main()
