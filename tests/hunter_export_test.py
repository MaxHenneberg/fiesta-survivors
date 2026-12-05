import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import export_fiesta as game
from export_hunter import hunter

class HunterExportTest(unittest.TestCase):
    def test_hunter_glows_keep_their_embedded_alpha(self):
        import base64, io
        from PIL import Image
        from export_spells import native_effect
        # Map and spell NIFs reuse these names with different embedded pixels.
        for source, name in [('WolfClaw3rd','ball_1.dds'),('AimingShotSw1_CS','ball_1.dds'),('ItemEffect045','ball.dds')]:
            game.textures[name] = 'unrelated opaque material'
            clip = native_effect(source, scoped=True)
            key = source + '/' + name
            self.assertTrue(any(key in layer['textures'] for layer in clip['layers']))
            data = base64.b64decode(game.textures[key].split(',')[1])
            with Image.open(io.BytesIO(data)) as bitmap:
                self.assertEqual(bitmap.getpixel((0,0))[3], 0)
                self.assertGreater(bitmap.getchannel('A').getextrema()[1], 200)
            del game.textures[name]

    def test_hunter_and_weapon_models_have_compatible_native_poses(self):
        game.sources.clear();parts,attack=hunter()
        self.assertEqual(attack['start'],22)
        self.assertGreater(attack['duration'],0)
        self.assertEqual(attack['crossbow']['start'],50)
        frame_count = len(parts[0]['frames'])
        self.assertTrue(all(len(part['frames']) == frame_count for part in parts))
        for skills in attack['skills'].values():
            self.assertEqual(set(skills), {'hunter_'+key for key in ('aimed','power','poison','bone','multi','aim','protection')})
            self.assertGreater(skills['hunter_aimed']['castTime'],1)
            self.assertAlmostEqual(skills['hunter_aim']['castTime'],.6,places=3)
            self.assertLess(skills['hunter_multi']['impactTime'],skills['hunter_multi']['release'])
            for clip in skills.values():
                self.assertGreater(clip['release'], 0)
                self.assertLessEqual(clip['release'], clip['duration'])
                for phase in clip['phases']:
                    self.assertGreaterEqual(phase['start'], 194)
                    self.assertLessEqual(phase['start'] + phase['count'], frame_count)
        weapons = [part for part in parts if 'weaponSockets' in part]
        self.assertEqual(len(weapons), 11)
        for weapon in weapons:
            first,second = weapon['weaponSockets']
            self.assertNotEqual(first['points'][0],second['points'][0])
            self.assertEqual(len(first['points']),frame_count)
            self.assertEqual(len(second['axes']),frame_count)
        self.assertEqual(len(game.selection_animations['hunter']),3)
        self.assertEqual({p['weaponId'] for p in parts if 'weaponId' in p},{'shortbow','longbow','lightbow','battlebow','crossbow','closebow','zombiecrossbow','heavycrossbow','goblinbow','compositbow','torturercrossbow'})
        self.assertIn('reschar/Archer-m/Archer-m.nif',game.sources)
        self.assertIn('resitem/StealCrossBow.nif',game.sources)

if __name__=='__main__':unittest.main()
