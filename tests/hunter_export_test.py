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
        frame_count = len(parts[0]['frames'])
        self.assertTrue(all(len(part['frames']) == frame_count for part in parts))
        for skills in attack['skills'].values():
            self.assertEqual(set(skills), {'hunter_'+key for key in ('aimed','power','poison','bone','multi','aim','protection')})
            for clip in skills.values():
                self.assertGreater(clip['release'], 0)
                self.assertLessEqual(clip['release'], clip['duration'])
                for phase in clip['phases']:
                    self.assertGreaterEqual(phase['start'], 194)
                    self.assertLessEqual(phase['start'] + phase['count'], frame_count)
        weapons = [part for part in parts if 'weaponSockets' in part]
        self.assertEqual(len(weapons), 5)
        for weapon in weapons:
            first,second = weapon['weaponSockets']
            self.assertNotEqual(first['points'][0],second['points'][0])
            self.assertEqual(len(first['points']),frame_count)
            self.assertEqual(len(second['axes']),frame_count)
        self.assertEqual(len(game.selection_animations['hunter']),3)
        self.assertEqual({p['weaponId'] for p in parts if 'weaponId' in p},{'shortbow','longbow','lightbow','battlebow','crossbow'})
        self.assertIn('reschar/Archer-m/Archer-m.nif',game.sources)
        self.assertIn('resitem/StealCrossBow.nif',game.sources)

if __name__=='__main__':unittest.main()
