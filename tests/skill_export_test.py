"""Original skill atlas mappings and rank colors from client view tables."""
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"tools"))
import export_armor
import export_spells

class SkillExportTest(unittest.TestCase):
    def test_direct_texture_controllers_and_heal_target(self):
        triple=export_spells.native_effect("TriPleHitSw1", scoped=True)
        self.assertEqual(len(triple["layers"]),9)
        for layer in triple["layers"]:
            samples=layer["uvMotion"]
            self.assertEqual(len(samples),triple["count"])
            self.assertGreater(len(set(map(tuple,samples))),3)
            self.assertEqual(layer["uvClamp"],[1,1])
        self.assertEqual(export_spells.FILES["cleric_heal"],("HealingStart",None,"HealingSw1_CS"))
        target=export_spells.native_effect("HealingSw1_CS", scoped=True)
        self.assertGreater(len(target["particles"]),0)
        self.assertTrue(any("uvMotion" in layer for layer in target["layers"]))

    def test_ranked_icons(self):
        icons=export_armor.skill_art()
        self.assertEqual(set(icons), {"power","fire","ice","lightning","aura","hunter_aimed","hunter_power","hunter_bow","hunter_poison","hunter_dodge","hunter_bone","hunter_multi","hunter_crossbow","hunter_aim","hunter_protection","fighter_triple","fighter_sever","fighter_red","fighter_stun","fighter_taunt","fighter_shout","cleric_wield","cleric_heal","cleric_blessing","cleric_mental"})
        for name, ranks in icons.items():
            self.assertGreater(len(ranks),0,name)
            for item in ranks:
                self.assertTrue(item["image"].startswith("data:image/png;base64,"),name)
                self.assertEqual(len(item["color"]),3)
        self.assertEqual(icons["power"][0]["color"],[18,255,0])
        self.assertEqual(icons["power"][1]["color"],[9,255,84])
        self.assertEqual(icons["hunter_bow"][0]["color"],[18,255,0])
        self.assertEqual(icons["hunter_bow"][1]["color"],[0,255,167])
        self.assertNotEqual(icons["fire"][0]["image"],icons["ice"][0]["image"])

if __name__ == "__main__": unittest.main()
