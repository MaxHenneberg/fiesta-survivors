"""Prevent doubled native Goblin skin weights from stretching the head."""
import sys
import unittest
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import export_fiesta as game

class GoblinSkinningTest(unittest.TestCase):
    def test_native_duplicate_weights_are_normalized_in_every_run_pose(self):
        folder=game.CLIENT/'reschar/Goblin'
        data=game.read(folder/'Goblin.nif')
        seq=game.read(folder/'Goblin_run_Bip01_Run.kf').roots[0]
        poses=game.poses(data,seq,10)
        mesh=next(g for g in data.blocks if game.valid_geom(g) and game.source(g) and g.skin_instance and not g.flags&1)
        vertices,_,_,_=game.raw_geometry(mesh)
        weights=np.zeros(len(vertices))
        for bone in mesh.skin_instance.data.bone_list:
            for vertex in bone.vertex_weights:
                weights[vertex.index]+=vertex.weight
        self.assertGreater(np.count_nonzero(weights>1.5),0)
        frames=np.asarray(game.skinned_frames(vertices,poses,mesh.skin_instance))
        self.assertEqual(len(frames),10)
        # Original vertices peak around 63 units; the old doubled weights push
        # narrow triangles above 100. Every run frame must keep the head intact.
        self.assertLess(float(frames[:,:,2].max()),70)
        self.assertGreater(float(frames[:,:,2].max()),50)

if __name__=='__main__':unittest.main()
