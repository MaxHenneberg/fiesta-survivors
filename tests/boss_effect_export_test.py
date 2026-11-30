"""Original spell effects used by the boss encounters."""
import base64
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from export_spells import FILES, native_effect


class BossEffectExportTest(unittest.TestCase):
    def test_quake_starts_at_its_ground_ring(self):
        quake = native_effect(FILES["goblinQuake"][2])
        ring = next(emitter for emitter in quake["particles"] if emitter["t"] == "ring01greenw.dds")
        first = next(frame for frame in ring["frames"] if frame)
        positions = np.frombuffer(base64.b64decode(first), dtype="<f4").reshape(-1, 9)[:, :3]
        np.testing.assert_allclose(positions[:, :2], 0, atol=1e-4)
        self.assertLess(float(np.max(positions[:, 2])), 5)

    def test_grave_light_warning_keeps_the_native_fog_and_particles(self):
        spawn = native_effect(FILES["bossGraveSpawn"][2], scoped=True)
        self.assertEqual(spawn["source"], "SpritFogLEA")
        self.assertTrue(any("SpritFogLEA/fogline.dds" in layer["textures"] for layer in spawn["layers"]))
        emitter = next(emitter for emitter in spawn["particles"] if emitter["t"] == "SpritFogLEA/particle.dds")
        self.assertTrue(any(emitter["frames"]))
