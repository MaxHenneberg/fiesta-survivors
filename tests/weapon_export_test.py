"""Verify the local Fiesta staff enhancement art used in gameplay."""
import sys
import base64
import unittest
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import export_fiesta as exporter


class WeaponExportTest(unittest.TestCase):
    def test_staff_axis_follows_sampled_poses(self):
        actors, _, _ = exporter.actors()
        staff = next(part for part in actors["mage"] if part["t"] == "shotstaff.dds")
        axes = np.asarray(staff["effectAxes"])
        self.assertEqual(len(axes), len(staff["frames"]))
        self.assertEqual(len(staff["effectAnchors"]), len(axes))
        np.testing.assert_allclose(np.linalg.norm(axes, axis=1), 1, atol=1e-4)
        self.assertGreater(len(np.unique(axes, axis=0)), 10)
        data = exporter.read(exporter.CLIENT / "resitem/ShortStaff.nif")
        mesh = max((node for node in data.blocks if exporter.valid_geom(node)), key=lambda node: node.data.num_vertices)
        vertices, _, _, _ = exporter.raw_geometry(mesh)
        vertices = vertices @ np.array(mesh.get_transform(data.roots[0]).as_list())
        tip = vertices[:, 2] >= np.quantile(vertices[:, 2], .9)
        for frame, anchor in zip(staff["frames"], staff["effectAnchors"]):
            posed = np.frombuffer(base64.b64decode(frame), dtype="<i2").reshape(-1, 3) / 4096
            np.testing.assert_allclose(posed[tip].mean(axis=0), anchor, atol=.0002)

    def test_plus11_uses_its_embedded_ball_even_if_another_effect_exported_an_opaque_namesake(self):
        from export_spells import native_effect
        import io
        from PIL import Image
        exporter.textures.clear()
        exporter.save_texture("ball.dds", Image.new("RGBA",(64,64),(82,4,0,255)))
        clip=native_effect("ItemEffect026")
        balls=[layer for layer in clip["layers"] if layer["textures"]==["ItemEffect046/ball.dds"]]
        self.assertEqual(len(balls),8)
        texture=exporter.textures["ItemEffect046/ball.dds"]
        saved=Image.open(io.BytesIO(base64.b64decode(texture.split(",")[1]))).convert("RGBA")
        for source in ("ItemEffect026","ItemEffect046"):
            nif=exporter.read(exporter.CLIENT/"reseffect"/(source+".nif"))
            ball=next(b for b in nif.blocks if isinstance(b,exporter.N.NiSourceTexture) and b.file_name.lower()==b"ball.dds")
            original=exporter.embedded_image(ball).convert("RGBA")
            self.assertEqual(saved.size,(256,256))
            self.assertEqual(saved.getpixel((0,0))[3],0)
            self.assertEqual(saved.tobytes(),original.tobytes())
        self.assertTrue(all(layer["blend"]==[6,0] for layer in balls))

    def test_staff_art_by_level(self):
        exporter.sources.clear()
        exporter.textures.clear()
        textures = exporter.weapon_textures()
        self.assertEqual(set(textures), {"3", "4", "9", "10", "11", "12"})
        self.assertNotEqual(textures["3"], textures["4"])
        self.assertEqual(textures["3"], textures["9"])
        self.assertEqual(textures["11"], textures["12"])
        self.assertNotEqual(textures["10"], textures["11"])
        for texture in textures.values():
            self.assertTrue(exporter.textures[texture].startswith("data:image/png;base64,"))
        clips = exporter.weapon_effects()
        self.assertEqual(set(clips), {str(n) for n in range(5, 13)})
        for level, clip in clips.items():
            self.assertEqual(clip["source"], f"ItemEffect{int(level)+15:03d}")
            self.assertTrue(clip["layers"] or clip["particles"])
            self.assertGreater(clip["duration"], 0)


if __name__ == "__main__":
    unittest.main()
