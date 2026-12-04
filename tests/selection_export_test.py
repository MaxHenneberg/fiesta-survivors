"""Verify native selection slots and the fourth Cleric sitting animation."""
import sys, unittest
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import export_fiesta as f

class SelectionExportTest(unittest.TestCase):
    def test_native_slot_animations_and_anchors(self):
        room, backdrop, slots=f.selection()
        self.assertEqual(len(slots),4)
        self.assertGreater(np.linalg.norm(np.array(slots[0]['position'])-slots[1]['position']),2)
        self.assertGreater(np.linalg.norm(np.array(slots[1]['position'])-slots[3]['position']),1)
        for model,prefix in [('Mage-m','Mag'),('Archer-m','Arc')]:
            data=f.read(f.CLIENT/'reschar'/model/(model+'.nif'))
            head=next(b for b in data.blocks if getattr(b,'name',None)==b'Bip01 Head')
            clips=[];groups=f.selection_clips(data,prefix,clips)
            self.assertEqual(len(groups),3)
            for slot in groups:
                move=slot['select']; idle=slot['idle']; selected=slot['selected']
                self.assertGreater(move['duration'],1)
                start=clips[move['start']][head][3,:3]
                end=clips[move['start']+move['count']-1][head][3,:3]
                self.assertGreater(np.linalg.norm(end-start),.25)
                self.assertLess(np.linalg.norm(start-clips[idle['start']][head][3,:3]),1.5)
                self.assertLess(np.linalg.norm(end-clips[selected['start']][head][3,:3]),1.5)
        data=f.read(f.CLIENT/'reschar/Cleric-m/Cleric-m.nif')
        clips=[];groups=f.selection_clips(data,'Cle',clips,(0,1,2,4))
        self.assertEqual(len(groups),4)
        self.assertGreater(groups[3]['select']['duration'],0)
        self.assertTrue(any('Cle-m_Bip01_Avatar_4_Pose.kf' in source for source in f.sources))

if __name__=='__main__': unittest.main()
