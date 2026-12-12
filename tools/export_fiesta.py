"""Build a file://-compatible WebGL pack from the installed German Fiesta client.

Run with Python, PyFFI 2.2.3, Pillow and NumPy. No game executable is run.
"""
import base64
import io
import json
import math
import os
import re
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image

PROJECT = Path(__file__).resolve().parents[1]
CLIENT = Path(os.environ.get("FIESTA_CLIENT_DIR", "/client" if sys.platform == "emscripten" else r"C:\Program Files (x86)\Glyph\Games\FiestaOnline\DE"))
sys.path.insert(0, str(PROJECT / ".build-tools"))
time.clock = time.perf_counter  # PyFFI predates Python 3.8.
from pyffi.formats.nif import NifFormat as N

ORIGIN = np.array([9200, 2800, 483.6])
UNIT = 50
ACTORS = {
    "mage": ("Mage-m", "Mag-m_Run_TwoS_Bip01_Run_TwoS.kf", "Mag-m_Bip01_CobStd_TwoS.kf"),
    "slime": ("Slime", "Slime_run_Bip01_run.kf", None),
    "kebing": ("Kebing", "Kebing_run_Bip01_run.kf", None),
    "bat": ("Bat", "Bat_Run_Bip01_Run.kf", None),
    "mushroom": ("Mushroom", "Mushroom_run_Bip01_Run.kf", None),
    "jokerking": ("JokerTrumpy", "JokerTrumpy_Bip01_Run.kf", "JokerTrumpy_Bip01_Stand.kf"),
    "youngRoumen": ("Job2_BraveR", "Fig-m_Run_One_Bip01_Run_One.kf", "Fig-m_CobStd_One_Bip01_CobStd_One.kf"),
    "youngElderine": ("Job2_YongE", "Arc-f_Run_Bow_Bip01_Run_Bow.kf", "Arc-f_CobStd_Bow_Bip01_CobStd_Bow.kf"),
    "cloverGuard": ("CloverTrumpy", "CloverTrumpy_Bip01_Run.kf", "CloverTrumpy_Bip01_Stand.kf"),
    "diamondGuard": ("DiaTrumpy", "DiaTrumpy_Bip01_Run.kf", "DiaTrumpy_Bip01_Stand.kf"),
    "timeElf": ("ElfKnightSoul", "ElfKnightSoul_Root_Run.kf", "ElfKnightSoul_Root_Stand.kf"),
    "timeLizard": ("LizardManKnight", "LIzardManKnight_Bip01_Run.kf", "LIzardManKnight_Bip01_Stand.kf"),
    "skeleton": ("Skeleton", "Skeleton_Bip01_Run.kf", None),
    "skelwarrior": ("SkelWarrior", "SkelWarrior_Bip01_Run.kf", None),
    "skelarcher": ("SkelArcher", "SkelArcher_Bip01_Run.kf", None),
    "skelknight": ("SkelKnight", "SkelKnight_Bip01_Run.kf", None),
    "kingslime": ("KingSlime", "KingSlime_Base_Run.kf", "KingSlime_Base_Stand.kf"),
    "goblin": ("Goblin", "Goblin_run_Bip01_Run.kf", None),
    "goblinmage": ("GoblinMage", "GoblinMage_Bip01_Run.kf", None),
    "werebear": ("WereBear", "WereBear_Bip01_Run.kf", None),
    "goblinking": ("GobleKing", "GobleKing_Bip01_Run.kf", "GobleKing_Bip01_Stand.kf"),
    "prisoner": ("Prisoner", "Prisoner_Bip01_Run.kf", None),
    "karatempler": ("KaraTempler", "KaraTempler_Bip01_Run.kf", None),
    "torturer": ("Torturer", "Torturer_Bip01_Run.kf", "Torturer_Bip01_Stand.kf"),
    "zombie": ("Zombie", "Zombie_Run_Bip01_Run.kf", "Zombie_STAND_Bip01_Stand.kf"),
    "flyingstaff": ("FlyingStaff", "FlyingStaff_default_Run.kf", None),
    "ghost": ("Ghost", "Ghost_Run_Bip01_Run.kf", None),
    "maracrew": ("MaraCrew", "MaraCrew_run_Bip01_Run.kf", None),
    "maraelite": ("MaraElite", "MaraElite_Bip01_Run.kf", None),
    "marasailor": ("MaraSailor", "MaraSailor_run_Bip01_Run.kf", None),
    "mara": ("Mara", "Mara_run_Bip01_Run.kf", "Mara_idle_Bip01_Stand.kf"),
}
MINE_ACTORS = {
    "devilwarrior": ("DT_Devildom", "DT_Devildom_Bip01_Run.kf", "DT_Devildom_Bip01_Stand.kf"),
    "icemurumuru": ("SW_S_IMurumuru", "SW_S_IMurumuru_Base_Run.kf", "SW_S_IMurumuru_Base_Stand.kf"),
    "stormmurumuru": ("SW_S_SMurumuru", "SW_S_SMurumuru_Base_Run.kf", "SW_S_SMurumuru_Base_Stand.kf"),
    "forasworker": ("Foras", "Foras_Bip01_Run.kf", "Foras_Bip01_Stand.kf"),
    "foraschief": ("ForasChief", "ForasChief_Bip01_Run.kf", "ForasChief_Bip01_Stand.kf"),
    "icecitra": ("SW_FCitrie", "SW_FCitrie_Bip01_Run.kf", "SW_FCitrie_Bip01_Stand.kf"),
    "stormcitra": ("SW_FCitrie", "SW_FCitrie_Bip01_Run.kf", "SW_FCitrie_Bip01_Stand.kf"),
}
HUB_ACTORS = {
    "heba": ("IceHeba", "IceHeba_idle.kf"),
    "ardni": ("IceArdni", "IceArdni_idle.kf"),
}
MINE_VARIANTS = {"icecitra": "SW_ICitrie.dds", "stormcitra": "SW_SCitrie.dds"}
PROMOTION_ACTORS = ("jokerking", "youngRoumen", "youngElderine", "cloverGuard", "diamondGuard", "timeElf", "timeLizard")
PROMOTION_ATTACKS = {"youngRoumen": "Fig-m_Bip01_Atk1_1One.kf", "youngElderine": "Arc-f_Bip01_Atk1_1Bow.kf"}
BOSS_ATTACKS = {
    "jokerking": {"jokerFan": "JokerTrumpy_Bip01_AttackSkill.kf", "jokerRing": "JokerTrumpy_Bip01_AttackSkill2.kf"},
    "icecitra": {"iceTail": "SW_FCitrie_Bip01_Attack.kf", "iceMeteor": "SW_ICitrie_Bip01_Skill04_W.kf"},
    "stormcitra": {"stormTail": "SW_FCitrie_Bip01_Attack.kf", "stormCast": "SW_SCitrie_Bip01_Skill05_W.kf"},
    "kingslime": {"slimeLeap": "KingSlime_Base_AttackSkill1.kf", "slimeWave": "KingSlime_Base_SD_KingSlimeSkill04_W.kf"},
    "mara": {"maraSlash": "Mara_Bip01_AttackSkill1.kf", "maraMirror": "Mara_Bip01_Attack2.kf"},
    "zombie": {"zombieDrain": "Zombie_Attack_Bip01_AttackSkill.kf", "zombieLights": "Zombie_Bip01_A_skill01_wide.kf"},
    "goblinking": {"goblinQuake": "GobleKing_Bip01_AttackSkill1.kf", "goblinBanner": "GobleKing_Bip01_BuffSkill1.kf"},
    "torturer": {"torturerBlow": "Torturer_Bip01_AttackSkill.kf", "torturerChain": "Torturer_Bip01_Attack.kf"},
}
textures, sources, selection_animations = {}, set(), {}
SPELLS = {"bolt":"MagicMissile", "fire":"FireBolt", "ice":"IceBolt",
          "lightning":"ChainLightning", "aura":"MagicBurst"}


def read(path):
    if not path.exists():
        candidates = [CLIENT]
        for component in path.relative_to(CLIENT).parts:
            candidates = [p for directory in candidates if directory.is_dir()
                          for p in directory.iterdir() if p.name.lower() == component.lower()]
            if not candidates:
                raise FileNotFoundError(path)
        path = candidates[0]
    sources.add(path.relative_to(CLIENT).as_posix())
    with path.open("rb") as stream:
        data = N.Data()
        data.read(stream)
    return data


def pack(values, dtype):
    return base64.b64encode(np.asarray(values, dtype=dtype).tobytes()).decode("ascii")


def save_texture(name, im):
    im.thumbnail((512, 512))
    stream = io.BytesIO()
    im.save(stream, format="PNG", compress_level=2)
    textures[name] = "data:image/png;base64," + base64.b64encode(stream.getvalue()).decode()
    return name


def local_dds(path, namespace=None):
    name = ((namespace + '/') if namespace else '') + path.name.lower()
    if name not in textures:
        sources.add(path.relative_to(CLIENT).as_posix())
        with Image.open(path) as im:
            save_texture(name, im.convert("RGBA"))
    return name


def texture(src, namespace=None):
    name = src.file_name.decode("latin1").split("\\")[-1].lower()
    if namespace:
        name = namespace + "/" + name
    if name in textures:
        return name
    return save_texture(name, embedded_image(src))


def embedded_image(src):
    name = src.file_name.decode("latin1")
    p = src.pixel_data
    if not p:
        raise ValueError(f"Missing embedded texture: {name}")
    size = (p.mipmaps[0].width, p.mipmaps[0].height)
    raw = bytes(p.pixel_data[0])
    if p.pixel_format in (4, 5, 6):
        # Gamebryo uses BC1 / BC2 / BC3 for identifiers 4 / 5 / 6.
        mode = {4: 1, 5: 2, 6: 3}[p.pixel_format]
        im = Image.frombytes("RGBA", size, raw, "bcn", mode)
    elif p.pixel_format in (0, 1):
        im = Image.frombytes("RGBA" if p.pixel_format else "RGB", size, raw)
    else:
        raise ValueError(f"Unsupported texture format {p.pixel_format}: {name}")
    return im


def matrix(node):
    return np.array(node.get_transform().as_list())


def quat(w, x, y, z):
    # NIF uses row vectors with translation in the last row.
    n = math.sqrt(w*w + x*x + y*y + z*z)
    w, x, y, z = w/n, x/n, y/n, z/n
    return np.array([[1-2*(y*y+z*z), 2*(x*y+w*z), 2*(x*z-w*y)],
                     [2*(x*y-w*z), 1-2*(x*x+z*z), 2*(y*z+w*x)],
                     [2*(x*z+w*y), 2*(y*z-w*x), 1-2*(x*x+y*y)]])


def valid_geom(g):
    return isinstance(g, N.NiTriBasedGeom) and g.data and g.data.uv_sets and not g.name.startswith(b"#")


def source(g):
    return next((p.base_texture.source for p in g.properties
                 if isinstance(p, N.NiTexturingProperty) and p.has_base_texture), None)


def raw_geometry(g):
    vertices = np.array([(*v.as_tuple(), 1) for v in g.data.vertices])
    normals = np.array([v.as_tuple() for v in g.data.normals])
    if len(normals) != len(vertices):
        normals = np.tile([0, 0, 1], (len(vertices), 1))
    uv = np.array([(v.u, v.v) for v in g.data.uv_sets[0]])
    indices = np.array(g.data.get_triangles(), dtype=int).reshape(-1, 3)
    return vertices, normals, uv, indices


def norm(v):
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), .00001)


def mesh(vertices, normals, uv, indices, tex):
    return dict(p=pack(vertices, "<f4"), n=pack(np.rint(norm(normals)*127), "i1"),
                uv=pack(uv, "<f4"), i=pack(indices, "<u2"), t=tex)


def sample_controls(keys, phase):
    if not len(keys):
        return None
    if len(keys) < 4:
        return keys[min(len(keys)-1, round(phase*(len(keys)-1)))]
    # Uniform cubic basis of Gamebryo's compressed B-spline interpolator.
    v = min(phase, .9999999) * (len(keys)-3)
    i, u = int(v), v % 1
    weights = np.array([(1-u)**3, 3*u**3-6*u*u+4, -3*u**3+3*u*u+3*u+1, u**3])/6
    return weights @ keys[i:i+4]


def sample_key(keys, t, fallback):
    if not keys:
        return fallback
    def value(k):
        v=k.value
        if hasattr(v, "w"):
            return np.array([v.w,v.x,v.y,v.z])
        return np.array(v.as_tuple()) if hasattr(v, "as_tuple") else v
    prev=keys[0]
    for following in keys[1:]:
        if following.time >= t:
            alpha=np.clip((t-prev.time)/max(1e-9,following.time-prev.time),0,1)
            return value(prev)*(1-alpha)+value(following)*alpha
        prev=following
    return value(prev)


def poses(data, sequence, count, loop=True):
    nodes = [b for b in data.blocks if isinstance(b, N.NiAVObject)]
    parents = {c: b for b in nodes if isinstance(b, N.NiNode) for c in b.children if c}
    tracks = {}
    for link in sequence.controlled_blocks:
        i = link.interpolator
        if not i or not hasattr(i, "rotation"):
            continue
        base = [np.array(i.translation.as_tuple()),
                np.array([i.rotation.w, i.rotation.x, i.rotation.y, i.rotation.z]), i.scale]
        keys = [np.array(list(getattr(i, "get_"+k)())) if hasattr(i, "get_"+k) else []
                for k in ("translations", "rotations", "scales")]
        tracks[link.get_node_name().lower()] = (base, keys, getattr(i,"data",None))
    bind_matrices = {node: matrix(node) for node in nodes}
    for f in range(count):
        phase = f / (count if loop else count-1)
        world = {}

        def visit(node):
            if node in world:
                return world[node]
            local = bind_matrices[node].copy()
            if node.name.lower() in tracks:
                base, keys, data = tracks[node.name.lower()]
                tr, rot, scale = [sample_controls(k, phase) if len(k) else v
                                  for v, k in zip(base, keys)]
                angles=None
                if data:
                    t=sequence.start_time + (sequence.stop_time-sequence.start_time)*phase
                    tr=sample_key(data.translations.keys,t,tr)
                    rot=sample_key(data.quaternion_keys,t,rot)
                    scale=sample_key(data.scales.keys,t,scale)
                    if data.rotation_type==4:
                        angles=[sample_key(z.keys,t,0) for z in data.xyz_rotations]
                if np.all(np.abs(tr) < 1e6):
                    local[3, :3] = tr
                if np.all(np.abs(rot) < 1e6) and np.linalg.norm(rot) > .01:
                    local[:3, :3] = quat(*rot) * (scale if 0 < scale < 100 else node.scale)
                if angles is not None:
                    x,y,z=np.array(angles)/2
                    local[:3,:3]=quat(math.cos(x),math.sin(x),0,0) @ quat(math.cos(y),0,math.sin(y),0) @ quat(math.cos(z),0,0,math.sin(z))
            world[node] = local @ visit(parents[node]) if node in parents else local
            return world[node]
        for node in nodes:
            visit(node)
        yield world


def selection_clips(data, prefix, clips, slots=range(3)):
    """Sample the actual slot-specific idle, selection and selected sequences."""
    result=[]
    for slot in slots:
        animations={}
        for key, suffix, count, loop in [('idle','Pose',12,True),('select','ActivePose',24,False),('selected','ActiveEndPose',8,True)]:
            seq=read(CLIENT/f'resmenu/charselect/CharSelectAni/{prefix}-m_Bip01_Avatar_{slot}_{suffix}.kf').roots[0]
            animations[key]=dict(start=len(clips),count=count,duration=seq.stop_time-seq.start_time)
            clips.extend(poses(data,seq,count,loop=loop))
        result.append(animations)
    return result


def skinned_frames(vertices, clips, skin, bones=None):
    bindings = []
    for bone, offset in zip(skin.bones, skin.data.bone_list):
        ids = np.array([w.index for w in offset.vertex_weights], dtype=int)
        weights = np.array([w.weight for w in offset.vertex_weights])[:, None]
        bindings.append((bones[bone.name] if bones is not None else bone, ids, weights,
                         vertices[ids], np.array(offset.get_transform().as_list())))
    # Some original NIFs (notably Goblin) contain duplicated vertex weights.
    # Normalize per vertex so doubled weights cannot stretch parts of the mesh.
    weight_sum = np.zeros((len(vertices), 1))
    for _, ids, weights, _, _ in bindings:
        np.add.at(weight_sum, ids, weights)
    needs_normalization = np.any(np.abs(weight_sum - 1) > 1e-4)
    frames = []
    for pose in clips:
        positions = np.zeros((len(vertices), 3))
        for bone, ids, weights, points, bind in bindings:
            positions[ids] += (points @ (bind @ pose[bone]))[:, :3] * weights
        if needs_normalization:
            np.divide(positions, weight_sum, out=positions, where=weight_sum > 0)
        frames.append(positions)
    return frames


def armor_geometry(data, clips, folder, expected):
    """Skin the client's MSetNo=2 armor using the character's own animated bones."""
    path = CLIENT / 'reschar' / folder / 'set002.nif'
    armor = read(path)
    bones = {node.name: node for node in data.blocks if getattr(node, 'name', None)}
    result = []
    for g in armor.blocks:
        src = source(g) if valid_geom(g) and not g.flags & 1 else None
        if not src:
            continue
        filename = src.file_name.decode('latin1').lower()
        slot = expected.get(filename)
        if not slot:
            raise ValueError('Unexpected set002 mesh: ' + filename)
        v, normal, uv, idx = raw_geometry(g)
        skin = g.skin_instance
        if not skin:
            raise ValueError('Armor mesh has no skin: ' + filename)
        frames = skinned_frames(v, clips, skin, bones)
        matches = [p for p in path.parent.iterdir() if p.name.lower() == filename]
        if not matches:
            raise FileNotFoundError(filename)
        result.append((np.array(frames), normal, uv, idx, local_dds(matches[0]), slot))
    if {part[-1] for part in result} != {'body','legs','feet'}:
        raise ValueError('set002 missing armor slots for ' + folder)
    return result


def actors(only=None):
    result = {}
    spells = {}
    boss_attacks = {}
    merchants = {key: (folder, None, idle) for key,(folder,idle) in HUB_ACTORS.items()}
    for key, (folder, run, idle) in {**ACTORS, **MINE_ACTORS, **merchants}.items():
        if only is not None and key not in only:
            continue
        path = CLIENT / "reschar" / folder
        d = read(path / (folder+".nif"))
        gs = [g for g in d.blocks if valid_geom(g) and source(g) and (key not in ("mage","skeleton","skelknight","skelwarrior","skelarcher","goblin","goblinmage","goblinking",*PROMOTION_ACTORS,*HUB_ACTORS) or not g.flags&1)]
        if key in ("icemurumuru", "stormmurumuru"):
            # Unskinned fragments in these NIFs are dormant visual-effect layers.
            # Only the native skinned body belongs in the opaque combat pass.
            gs = [part for part in gs if part.skin_instance]
        clips = []
        for fname, count in ((run, 10), (idle, 6)):
            if fname:
                seq = read(path / fname).roots[0]
                frames = list(poses(d, seq, count))
                if key in HUB_ACTORS:
                    clips.extend([frames[0]]*10)
                clips.extend(frames)
        # Enemy projectiles use the native attack KF rather than a running pose.
        if key in ("goblinmage", "karatempler") or key in PROMOTION_ATTACKS:
            clip = PROMOTION_ATTACKS.get(key, folder + "_Bip01_Attack.kf")
            seq = read(path / clip).roots[0]
            spells["enemy_" + key] = dict(start=len(clips), count=12, duration=seq.stop_time-seq.start_time)
            clips.extend(poses(d, seq, 12, loop=False))
        for skill, fname in BOSS_ATTACKS.get(key, {}).items():
            seq = read(path / fname).roots[0]
            duration = seq.stop_time - seq.start_time
            count = max(3, round(duration * 12) + 1)
            impact = next((k.time for k in seq.text_keys.text_keys if k.value.lower() == b"hit"), None) if seq.text_keys else None
            boss_attacks[skill] = dict(start=len(clips), count=count, duration=duration,
                                       impact=(impact - seq.start_time) / duration if impact is not None else .75)
            clips.extend(poses(d, seq, count, loop=False))
        if key=="mage":
            seq=read(CLIENT/"resmenu/charselect/CharSelectAni/Mag-m_Bip01_Avatar_0_Pose.kf").roots[0]
            clips.extend(poses(d,seq,6))
            for kind, name in SPELLS.items():
                seq = read(path / f"Mag-m_Bip01_S_{name}.kf").roots[0]
                spells[kind] = dict(start=len(clips), count=12, duration=seq.stop_time-seq.start_time)
                clips.extend(poses(d,seq,12,loop=False))
            selection_animations[key]=selection_clips(d,'Mag',clips)
        chunks = []
        armor_parts = {}
        for g in gs:
            v, normal, uv, idx = raw_geometry(g)
            frames = skinned_frames(v, clips, g.skin_instance) if g.skin_instance else [
                (v @ pose[g])[:, :3] for pose in clips]
            if key=="mage":
                slot={"body.dds":"body","leg.dds":"legs","shoes.dds":"feet"}[source(g).file_name.decode().lower()]
                armor_parts[len(chunks)] = (slot, 0)
                fallback = CLIENT/'reschar'/'Fighter-m'/'Leg.dds' if slot=='legs' else path/('Body.DDS' if slot=='body' else 'Bushoes.dds')
                tex=local_dds(fallback, 'mage-base')
            elif key in MINE_VARIANTS and source(g).file_name.decode().lower().endswith("sw_fcitrie.dds"):
                tex=local_dds(path/MINE_VARIANTS[key], "warbl")
            else:
                tex=texture(source(g), "promotion/"+key if key in PROMOTION_ACTORS else "valtara/"+key if key in HUB_ACTORS else None)
            chunks.append((np.array(frames), normal @ clips[0][g][:3, :3], uv, idx, tex))
        if key=="mage":
            for frames, normal, uv, idx, tex, slot in armor_geometry(d, clips, folder, {
                'noviceshirt.dds':'body', 'novicepants.dds':'legs', 'noviceboots.dds':'feet'}):
                armor_parts[len(chunks)] = (slot, 2)
                chunks.append((frames, normal, uv, idx, tex))
        staff_parts={}
        if key=="mage":
            head=next(b for b in d.blocks if getattr(b,"name",None)==b"Bip01 Head")
            hand=next(b for b in d.blocks if getattr(b,"name",None)==b"RightHand")
            head_bind=np.array(head.get_transform(d.roots[0]).as_list())
            for fname,texname in [("Face001.nif","mage-m-face000.dds"),("Hair000_Top_L.nif","elf-f-hair000.dds"),
                                   ("Hair000_Front_L.nif","elf-f-hair000.dds"),("Hair000_Bottom_L.nif","elf-f-hair000.dds"),("ShortStaff.nif",None),("Longstaff.nif",None),("MagicStaff.nif",None),("Roumenstaff.nif",None),("ZestStaff.nif",None),("PowerWand.nif",None),("PowerStaff.nif",None),("SpiritWand.nif",None),("SpiritStaff.nif",None),("FairyWand.nif",None)]:
                item=read((path if texname else CLIENT/"resitem")/fname)
                g=max((b for b in item.blocks if valid_geom(b)),key=lambda b:b.data.num_vertices)
                v,n,uv,idx=raw_geometry(g)
                local=np.array(g.get_transform(item.roots[0]).as_list())
                v=v@local
                if not texname:
                    # In ShortStaff.nif the wide ornament is the positive-Z end.
                    # Keep these vertex identities as the pose rotates in world space.
                    staff_top=v[:,2] >= np.quantile(v[:,2], .9)
                    staff_bottom=v[:,2] <= np.quantile(v[:,2], .1)
                if fname.startswith("Hair"):
                    # The three hairstyle pieces share the crown origin, above the face origin.
                    v[:,2] += 2.3
                    v[:,1] -= .35
                tex=local_dds(path/texname) if texname else texture(source(g))
                frames=[]
                if texname:
                    attach=np.eye(4);attach[3,:3]=head_bind[3,:3]+[0,0,4.5]
                    rest=attach@np.linalg.inv(head_bind)
                for pose in clips:
                    mat=rest@pose[head] if texname else pose[hand]
                    frames.append((v@mat)[:,:3])
                chunks.append((np.array(frames),n,uv,idx,tex))
                if not texname: staff_parts[len(chunks)-1]=(fname.removesuffix(".nif").lower(),staff_top,staff_bottom)
        bind = np.concatenate([c[0][0] for i,c in enumerate(chunks) if i not in staff_parts])
        lo, hi = bind.min(0), bind.max(0)
        anchor = np.array([(lo[0]+hi[0])/2, (lo[1]+hi[1])/2, lo[2]])
        if key=="mage":
            anchor=np.zeros(3)
        height = hi[2]-lo[2]
        parts = []
        for chunk_index,(frames, normals, uv, idx, tex) in enumerate(chunks):
            frames = (frames-anchor)/height
            part = mesh(frames[0], normals, uv, idx, tex)
            part["frames"] = [pack(np.rint(np.clip(f, -7.99, 7.99)*4096), "<i2") for f in frames]
            if chunk_index in armor_parts:
                part['armorSlot'], part['armorSet'] = armor_parts[chunk_index]
            if chunk_index in staff_parts:
                weapon_id,staff_top,staff_bottom=staff_parts[chunk_index]
                part["weaponId"]=weapon_id
                # Follow the ornament and the shaft through every sampled pose.
                part["effectAnchors"] = [f[staff_top].mean(axis=0).round(5).tolist() for f in frames]
                directions = np.array([f[staff_top].mean(axis=0)-f[staff_bottom].mean(axis=0) for f in frames])
                part["effectAxes"] = norm(directions).round(5).tolist()
            parts.append(part)
        result[key] = parts
        print(key, sum(len(c[3]) for c in chunks), "triangles", len(clips), "poses", flush=True)
    return result, spells, boss_attacks


def arena():
    field = CLIENT/"resmap/field/Rou"
    shmd = field/"Rou.shmd"
    sources.add(shmd.relative_to(CLIENT).as_posix())
    lines = shmd.read_text(encoding="latin1").splitlines()
    placements = defaultdict(list)
    for name in ("rou_market", "rou_Bridge01", "rou_ground1"):
        placements[field/(name+".nif")].append(np.eye(4))
    for i, line in enumerate(lines):
        match = re.fullmatch(r"(resmap[^ ]+\.nif)\s+(\d+)\s*", line.strip(), re.I)
        if not match:
            continue
        path = CLIENT / match[1].replace("\\", "/")
        if path.stem.lower() in {"ship","buttrerfly","lightbug","rou_m_rope","rou_acting","rou_m_banner"}:
            continue
        for row in lines[i+1:i+1+int(match[2])]:
            x, y, z, qx, qy, qz, qw, scale = map(float, row.split())
            if 7480 < x < 10850 and 650 < y < 4750:
                m = np.eye(4)
                m[:3, :3] = quat(qw, qx, qy, qz)*scale
                m[3, :3] = [x, y, z]
                placements[path].append(m)
    groups = defaultdict(list)
    for path, places in placements.items():
        print("Hafenmarkt · "+path.stem,flush=True)
        d = read(path)
        for g in d.blocks:
            if not valid_geom(g) or not source(g):
                continue
            if g.flags & 1:
                continue
            v, normals, uv, idx = raw_geometry(g)
            local = np.array(g.get_transform(d.roots[0]).as_list())
            for place in places:
                m = local @ place
                pos = ((v@m)[:, :3]-ORIGIN)/UNIT
                if np.any(pos[:, 0] < -110) and np.all(pos[:, 0] < -38):
                    continue
                name = texture(source(g))
                centre = np.mean(pos[:, :2], axis=0)
                sector = tuple((centre//15).astype(int))
                groups[(name, sector)].append((pos, normals@m[:3, :3], uv, idx))
    scene = []
    for (tex, _), parts in groups.items():
        p, n, uv, idx = [], [], [], []
        size = 0
        for v, normal, coords, triangles in parts:
            p.extend(v); n.extend(normal); uv.extend(coords); idx.extend(triangles+size)
            size += len(v)
        assert size < 65536
        item = mesh(p, n, uv, idx, tex)
        lo, hi = np.min(p, axis=0), np.max(p, axis=0)
        item["bounds"] = [*lo[:2], *hi[:2]]
        scene.append(item)
    shbd = field/"Rou.shbd"
    sources.add(shbd.relative_to(CLIENT).as_posix())
    bits = np.unpackbits(np.frombuffer(shbd.read_bytes()[8:], dtype="u1"),
                         bitorder="little").reshape((2048, 2048))
    # 25-unit cells on the wharf. Retain the native obstacle contours.
    rows, cols = 132, 106
    x0, y0 = 8000, 1025
    sub = bits[int(y0/6.25):int(y0/6.25)+4*rows, int(x0/6.25):int(x0/6.25)+4*cols]
    grid = (sub.reshape(rows, 4, cols, 4).mean(axis=(1,3)) > .24).astype("u1")
    # Exits on the western approach or northern bridge lead out of this arena.
    grid[[0,-1],:] = 1
    grid[:,[0,-1]] = 1
    return scene, dict(w=cols,h=rows,x=(x0-ORIGIN[0])/UNIT,y=(y0-ORIGIN[1])/UNIT,
                       step=.5,bits=pack(np.packbits(grid.ravel(), bitorder="little"),"u1"))

def selection():
    d=read(CLIENT/"resmenu/charselect/selectBack.nif")
    # These distant native backdrops sit hundreds of units outside the close-up camera.
    backdrop = {b.file_name.decode().lower(): b for b in d.blocks if isinstance(b,N.NiSourceTexture)}
    sky = texture(backdrop["scean04sky04_02.dds"])
    town = texture(backdrop["scean04_bgv.dds"])
    ship = texture(backdrop["scean04_ship.dds"])
    water = texture(backdrop["water2.tga"])
    foliage = texture(backdrop["tree_blur_plan_b.dds"])
    root=d.roots[0]
    anchor=next(b for b in d.blocks if getattr(b,"name",None)==b"Avatar0")
    to_seat=np.linalg.inv(np.array(anchor.get_transform(root).as_list()))
    slots=[]
    # Avatar3 is obscured by the foreground panel; Avatar4 is a second,
    # fully visible original seat on the terrace.
    for i in (0,1,2,4):
        marker=next(b for b in d.blocks if getattr(b,'name',None)==f'Avatar{i}'.encode())
        transform=np.array(marker.get_transform(root).as_list())@to_seat
        slots.append(dict(position=(transform[3,:3]/22).tolist(),angle=math.atan2(transform[0,1],transform[0,0])))
    parts=[]
    for g in root.tree():
        if not valid_geom(g) or not source(g) or g.flags&1:
            continue
        tex=source(g)
        if any(tag in tex.file_name.lower() for tag in (b"sky",b"blur",b"water",b"_pp.",b"_leaf.")):
            continue
        v,n,uv,idx=raw_geometry(g)
        try:
            matrix=np.array(g.get_transform(root).as_list())
        except ValueError:
            continue
        p=((v@matrix)@to_seat)[:,:3]/22
        if min(p[:,0])>9 or max(p[:,0])< -10 or min(p[:,1])>13 or max(p[:,1])< -8:
            continue
        parts.append(mesh(p,n@matrix[:3,:3]@to_seat[:3,:3],uv,idx,texture(tex)))
    return parts, dict(sky=sky, town=town, ship=ship, water=water, foliage=foliage), slots


def bay_arena():
    import export_bay
    return export_bay.export(sys.modules[__name__])


def drop_models():
    # This original crystal is used as a small, readable experience pickup.
    data = read(CLIENT/"resmap/IDField/Siren/Siren_crystal.nif")
    root = data.roots[0]
    crystal = next(g for g in data.blocks if valid_geom(g) and source(g)
                   and source(g).file_name.lower() == b"siren_crystal.dds")
    vertices, normals, uv, indices = raw_geometry(crystal)
    transform = np.array(crystal.get_transform(root).as_list())
    vertices = (vertices @ transform)[:, :3]
    lo, hi = vertices.min(axis=0), vertices.max(axis=0)
    vertices = (vertices-(lo+hi)/2) / (hi[2]-lo[2])
    return {"experience": [mesh(vertices, normals@transform[:3,:3], uv, indices, texture(source(crystal)))]}


def boss_props(only=None):
    result = {}
    for key, filename in {'banner': 'NewObj/Flag_red_01.nif', 'grave': 'EldCem01/tombstone_a.nif', 'gate': 'EldPri01/fence_1.nif'}.items():
        if only is not None and key not in only:
            continue
        path = CLIENT / 'resmap/nifs' / filename
        data = read(path)
        root = data.roots[0]
        pieces = []
        for g in data.blocks:
            if not valid_geom(g) or not source(g) or g.flags & 1:
                continue
            vertices, normals, uv, indices = raw_geometry(g)
            transform = np.array(g.get_transform(root).as_list())
            src = source(g)
            if src.pixel_data:
                material = texture(src)
            else:
                filename = src.file_name.decode('latin1').replace('\\', '/').split('/')[-1]
                match = next(p for p in path.parent.iterdir() if p.name.lower() == filename.lower())
                material = local_dds(match, path.parent.name.lower())
            pieces.append(((vertices @ transform)[:, :3], normals @ transform[:3, :3], uv, indices, material))
        vertices = np.concatenate([piece[0] for piece in pieces])
        lo, hi = vertices.min(axis=0), vertices.max(axis=0)
        center = np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]])
        result[key] = [mesh((v-center)/(hi[2]-lo[2]), n, uv, i, art) for v,n,uv,i,art in pieces]
    return result


def pet_models():
    result = {}
    for key, name in (("honeying", "MiniHoneying"), ("puppet", "MiniPuppet")):
        data = read(CLIENT / f"resitem/{name}.nif")
        root = data.roots[0]
        pieces = []
        for g in data.blocks:
            if not valid_geom(g) or not source(g):
                continue
            vertices, normals, uv, indices = raw_geometry(g)
            transform = np.array(g.get_transform(root).as_list())
            vertices = (vertices @ transform)[:, :3]
            pieces.append((vertices, normals @ transform[:3,:3], uv, indices))
        if not pieces:
            raise ValueError(f"Pet model has no geometry: {name}")
        all_vertices = np.concatenate([p[0] for p in pieces])
        lo, hi = all_vertices.min(axis=0), all_vertices.max(axis=0)
        size = max(hi[2] - lo[2], 1e-6)
        center = np.array([(lo[0]+hi[0])/2, (lo[1]+hi[1])/2, lo[2]])
        tex = local_dds(CLIENT / f"resitem/{name}.dds")
        result[key] = [mesh((v-center)/size, n, uv, i, tex) for v,n,uv,i in pieces]
    return result


def weapon_textures():
    art = {}
    for index in (1, 2, 5, 6):
        data = read(CLIENT / f"resitem/UpgradeTexEff{index:02d}.nif")
        source_texture = next(b for b in data.blocks if isinstance(b, N.NiSourceTexture))
        art[index] = texture(source_texture)
    # UpEffect row 70: UpTexture begins with two empty slots, then 1 and 2.
    return {"3": art[1], "4": art[2], "9": art[1], "10": art[6], "11": art[5], "12": art[5]}


def weapon_effects():
    from export_spells import native_effect
    # The 12 slots correspond to +1..+12. Row 70 has no particle effect
    # for +1..+4, then ItemEffect020..027 for +5..+12.
    return {str(level): native_effect(f"ItemEffect{level+15:03d}") for level in range(5, 13)}


# Keys match the simulation's actor aliases and the original client fields.
MAP_ACTORS = {
    'roumen': ('slime','kebing','bat','mushroom','kingslime'),
    'promotion': PROMOTION_ACTORS,
    'valtara': tuple(HUB_ACTORS),
    'bay': ('maracrew','marasailor','maraelite','mara'),
    'specialization': ('skeleton','skelwarrior','skelarcher','skelknight'),
    'moon': ('zombie','ghost','flyingstaff'),
    'goblin': ('goblin','goblinmage','werebear','goblinking'),
    'scaffold': ('prisoner','torturer','karatempler'),
    'mine': tuple(MINE_ACTORS),
}
MAP_PROPS = dict(moon=['grave'], goblin=['banner'], scaffold=['gate'])

def map_art(area):
    from export_spells import spell_effects
    from export_menu import map_images
    if area == 'valtara':
        from export_valtara import export
        field = export(sys.modules[__name__])
    elif area == 'promotion':
        from export_promotion import promotion_arena
        field = promotion_arena()
    elif area == 'specialization':
        from export_shadow import shadow_arena
        field = shadow_arena()
    elif area == 'mine':
        from export_mine import mine_arena
        field = mine_arena()
    else:
        import export_bay
        scene, nav = arena() if area=='roumen' else bay_arena() if area=='bay' else export_bay.export(sys.modules[__name__], area)
        field = dict(scene=scene,nav=nav)
    models, animations, attacks = actors(MAP_ACTORS[area])
    return dict(field=field, actors=models, enemyAttacks={k[6:]:v for k,v in animations.items() if k.startswith('enemy_')},
                bossAttacks=attacks, bossProps=boss_props(MAP_PROPS.get(area,[])), spellEffects=spell_effects(area=area),
                minimap=None if area == 'promotion' else next(iter(map_images(area).values()),None))

def convert_part(group):
    sources.clear()
    textures.clear()
    selection_animations.clear()
    if group == "world":
        from export_shadow import shadow_arena
        from export_mine import mine_arena
        from export_promotion import promotion_arena
        from export_valtara import export as valtara_arena
        scene, nav = arena()
        import export_bay
        bay_scene, bay_nav = bay_arena()
        moon_scene, moon_nav = export_bay.export(sys.modules[__name__], 'moon')
        goblin_scene, goblin_nav = export_bay.export(sys.modules[__name__], 'goblin')
        scaffold_scene, scaffold_nav = export_bay.export(sys.modules[__name__], 'scaffold')
        data = dict(scene=scene, nav=nav, maps={
            'goblin': {'scene': goblin_scene, 'nav': goblin_nav}, 'scaffold': {'scene': scaffold_scene, 'nav': scaffold_nav}, 'moon': {'scene': moon_scene, 'nav': moon_nav}, 'bay': {'scene': bay_scene, 'nav': bay_nav}, 'specialization': shadow_arena(), 'mine': mine_arena(),
            'promotion': promotion_arena(), 'valtara': valtara_arena(sys.modules[__name__])})
    elif group == "shared":
        data = game_art(shared=True)
    elif group in MAP_ACTORS:
        data = map_art(group)
    elif group == "game":
        data = game_art()
    else:
        raise ValueError(f"Unknown conversion group: {group}")
    return dict(**data, textures=dict(textures), sources=sorted({s.lower(): s for s in sorted(sources)}.values()))


def game_art(shared=False):
    from export_menu import menu_art
    from export_character import character_art
    from export_worldmap import worldmap_art
    from export_hunter import hunter
    from export_melee import melee_actor
    from export_armor import armor_art, drop_icons, skill_art
    from export_spells import native_effect
    from export_forge import forge_art
    from export_spells import spell_effects
    characters, spells, bossAttacks = actors({"mage"} if shared else None)
    enemyAttacks = {key[6:]: spells.pop(key) for key in list(spells) if key.startswith("enemy_")}
    characters['hunter'],hunterAttack=hunter()
    meleeAttack={}
    for class_id in ('fighter','cleric'):
        characters[class_id],meleeAttack[class_id]=melee_actor(class_id)
    print("Charakterauswahl",flush=True)
    room, backdrop, selectionSlots=selection()
    drops=drop_models()
    pets=pet_models()
    armorTextures = {name: local_dds(CLIENT / 'reschar/Mage-m' / file) for name, file in
                     (("magic", "MagicShirt.DDS"), ("silk", "SilkShirt.dds"),
                      ("wizardly", "WizardlyShirt.dds"), ("enchanter", "EnchanterShirt.dds"))}
    hunterArmorTextures={name:local_dds(CLIENT/'reschar/Archer-m'/file) for name,file in
                         (('hunter','HunterArmor.dds'),('hardleather','HardLeatherArmor.dds'),('trivial','TrivialShirt.dds'),('marksman','MarksmanShirt.dds'))}
    forge=forge_art()
    effects=spell_effects(shared=shared)
    weaponEffects=weapon_effects()
    weaponTextures=weapon_textures()
    # ItemViewInfo maps bows and crossbows to UpEffect rows 50 and 60.
    # Both rows start particles at +5 and select texture 02 for +9.
    hunterWeaponEffects = {str(level):native_effect(f"ItemEffect{level+35:03d}", scoped=True)
                          for level in range(5,13)}
    # UpEffect row 1 is used by one-handed swords; row 30 (maces) matches the staff particles.
    fighterWeaponEffects = {str(level):native_effect(f"ItemEffect{level-5:03d}", scoped=True)
                           for level in range(5,13)}
    hunterWeaponTextures = {**weaponTextures, "9":weaponTextures["4"]}
    character=character_art()
    armorIcons=armor_art()
    dropIcons=drop_icons()
    skillIcons=skill_art()
    dropEffect=native_effect('GrdItemEffect_Loop01','resitem/GroundItem')
    worldmap=worldmap_art()
    menu=menu_art(include_maps=not shared)
    return dict(actors=characters, spells=spells,bossAttacks=bossAttacks,enemyAttacks=enemyAttacks,hunterAttack=hunterAttack,meleeAttack=meleeAttack, selectionClips=dict(selection_animations), selectionSlots=selectionSlots, spellEffects=effects, weaponEffects=weaponEffects,hunterWeaponEffects=hunterWeaponEffects,fighterWeaponEffects=fighterWeaponEffects,weaponTextures=weaponTextures,hunterWeaponTextures=hunterWeaponTextures, forge=forge, character=character, worldmap=worldmap, menu=menu,room=room,backdrop=backdrop,drops=drops,pets=pets,bossProps={} if shared else boss_props(),armorTextures=armorTextures,hunterArmorTextures=hunterArmorTextures,armorIcons=armorIcons,dropIcons=dropIcons,skillIcons=skillIcons,dropEffect=dropEffect)


def convert(manifest=None):
    world = convert_part("world")
    game = convert_part("game")
    groups = {"world": world.pop("sources"), "game": game.pop("sources")}
    if manifest is not None:
        manifest.update(groups)
    materials = {**world.pop("textures"), **game.pop("textures")}
    return dict(**world, **game, sources=sorted(set().union(*groups.values())), textures=materials)


def main():
    manifest = {}
    data = convert(manifest)
    dest = PROJECT/"assets/roumen.js"
    dest.parent.mkdir(exist_ok=True)
    dest.write_text("window.FIESTA_ASSETS="+json.dumps(data,separators=(",",":"))+";\n",encoding="utf8")
    (PROJECT/"import-files.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf8")
    print(f"{len(data['scene'])} scene batches, {len(data['textures'])} materials, {dest.stat().st_size:,} bytes")


if __name__ == "__main__":
    sys.modules["export_fiesta"] = sys.modules[__name__]
    if "--map-manifest" in sys.argv:
        manifest={}
        for group in ["shared",*MAP_ACTORS]:
            manifest[group]=convert_part(group)["sources"]
        (PROJECT/"tools/map-files.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf8")
    else:
        main()
