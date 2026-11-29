"""Checks the original experience model used by the browser importer."""
import base64
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import export_fiesta as exporter


class DropExportTest(unittest.TestCase):
    def test_experience_crystal_is_complete_and_normalized(self):
        exporter.sources.clear()
        exporter.textures.clear()
        mesh = exporter.drop_models()["experience"][0]
        vertices = np.frombuffer(base64.b64decode(mesh["p"]), dtype="<f4").reshape(-1, 3)
        indices = np.frombuffer(base64.b64decode(mesh["i"]), dtype="<u2")
        self.assertTrue(np.isfinite(vertices).all())
        self.assertAlmostEqual(float(np.ptp(vertices[:, 2])), 1.0, places=5)
        self.assertLess(int(indices.max()), len(vertices))
        self.assertTrue(exporter.textures[mesh["t"]].startswith("data:image/png;base64,"))
        self.assertIn("resmap/IDField/Siren/Siren_crystal.nif", exporter.sources)


if __name__ == "__main__":
    unittest.main()
