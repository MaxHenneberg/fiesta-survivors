import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import export_fiesta as game
from export_hunter import hunter

class HunterExportTest(unittest.TestCase):
    def test_hunter_and_weapon_models_have_compatible_native_poses(self):
        game.sources.clear();parts,attack=hunter()
        self.assertEqual(attack['start'],22)
        self.assertGreater(attack['duration'],0)
        self.assertEqual(attack['crossbow']['start'],50)
        self.assertTrue(all(len(part['frames'])==194 for part in parts))
        self.assertEqual(len(game.selection_animations['hunter']),3)
        self.assertEqual({p['weaponId'] for p in parts if 'weaponId' in p},{'shortbow','longbow','lightbow','battlebow','crossbow'})
        self.assertIn('reschar/Archer-m/Archer-m.nif',game.sources)
        self.assertIn('resitem/StealCrossBow.nif',game.sources)

if __name__=='__main__':unittest.main()
