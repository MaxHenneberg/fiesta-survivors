"""Sample the native effect scene graphs for playback beside the KF actor clips."""
import math
from functools import lru_cache

import numpy as np
import export_fiesta as game

N = game.N
FPS = 18
FILES = {
    "slimeWave": (None, None, "SD_KingSlimeSkill04_W_g"),
    "maraSlash": (None, None, "Mara_Attackskill_Complate_g"),
    "zombieDrain": (None, "DrainMind", None),
    "zombieDrainTarget": (None, "DrainMindTarget", None),
    "bossGraveSpawn": (None, None, "SpritFogLEA"),
    "bossGraveLight": (None, "KQ_SoulCrystal", None),
    "bossHeadStun": (None, "StaStun", None),
    "goblinQuake": (None, None, "GobleKing_AtkSkill1"),
    "torturerChain": (None, None, "S_FetterChain_hit"),
    "torturerBlow": (None, None, "Robo_Attackskill"),
    "enemy_goblinmage": (None, "GoblinMage_Attack1Sho", None),
    "enemy_karatempler": (None, "KaraTempler_Attack1Sho", None),
    "hunter_arrow": (None, "Arrow", None),
    "hunter_aimed": ("AimingShotSw1_CS", "AimingShotSho1", "AimingShotLEA1"),
    "hunter_power": ("PowerShotSw1_CS", "PowerShotSho1", "PowerShotLEA1"),
    "hunter_poison": ("FulyImpactBowReady", "FulyImpactSho", "FulyImpactDem"),
    "hunter_poison_crossbow": ("FulyImpactCBowReady", None, None),
    "hunter_bone": ("BoneArrowReadyBow", "BoneArrowSho1", "BoneArrowDem"),
    "hunter_multi": ("MultiShotReadyBow1st", None, "MultiShotDem_CS"),
    "hunter_multi_release": ("MultiShotReadyBow2ed", None, None),
    "hunter_aim": ("StaWindChargeLCSw1", None, None),
    "hunter_protection": ("WolfClaw3rd", None, None),
    # ActionEffectInfo entries referenced by the native Fighter/Cleric KF text keys.
    "fighter_triple": ("TriPleHitSw1", None, None),
    "fighter_sever": ("SeverBoneOne", None, None),
    "fighter_red": ("RedSlash", None, None),
    "fighter_stun": ("BattleBlow", None, None),
    "fighter_taunt": ("SnearKick", None, None),
    "cleric_wield": ("WieldSw1_Ex1", None, None),
    "cleric_heal": ("HealingStart", None, "HealingSw1_CS"),
    "cleric_blessing": ("BlessingStart", None, None),
    "cleric_mental": ("MentalShoutStart", None, None),
    "bolt": ("MagicMissileReady_CS", "MagicMissileShot", "MagicMissileDem"),
    "fire": ("FireBoltSw1_CS", "FireBoltSho1", "FireBoltLEA1"),
    "ice": ("IceBoltSw1_CS", "IceBoltSho1", "IceBoltLEA1"),
    "lightning": ("ChainLightningReady_CS", "ChainLighteningSho", "ChainLighteningDem"),
    "aura": ("MagicBurstReady", None, "MagicBurstDem"),
}


def controller(node, kind):
    return next((c for c in node.get_controllers() if isinstance(c, kind)), None) if node else None


def channel(interp, t, default, stepped=False):
    data = getattr(interp, "data", None)
    if not data:
        return getattr(interp, "float_value", getattr(interp, "bool_value", default))
    keys = data.data.keys
    if stepped:
        return next((k.value for k in reversed(list(keys)) if k.time <= t), keys[0].value) if len(keys) else default
    return game.sample_key(keys, t, default)


def native_effect(name, directory="reseffect", scoped=False, sequence_name=None):
    data = game.read(game.CLIENT / directory / (name + ".nif"))
    root = data.roots[0]
    parents = {c:n for n in data.blocks if isinstance(n,N.NiNode) for c in n.children if c}
    nodes = [n for n in root.tree() if isinstance(n, N.NiAVObject)]
    # Only live scene nodes; particle prototype shapes may also occur in the NIF block list.
    def in_scene(n):
        while n in parents:
            n = parents[n]
        return n == root
    nodes = list(dict.fromkeys(n for n in nodes if in_scene(n)))
    sequence = game.read(game.CLIENT / directory / (sequence_name + ".kf")).roots[0] if sequence_name else None
    tracks = {(c.get_node_name(),c.get_controller_type(),type(c.interpolator)):c.interpolator
              for c in sequence.controlled_blocks} if sequence else {}
    uv_tracks = {}
    if sequence:
        for link in sequence.controlled_blocks:
            if link.get_controller_type()!=b"NiTextureTransformController":
                continue
            operation=link.string_palette.palette.get_string(link.variable_1_offset)
            if operation.startswith(b"0-0-"):
                uv_tracks[link.get_node_name(),operation[4:]]=link.interpolator
    duration = (sequence.stop_time-sequence.start_time) if sequence else max(
        (b.stop_time for b in data.blocks if isinstance(b,N.NiTimeController) and 0<b.stop_time<10),default=1.)
    times = np.linspace(0,duration,math.ceil(duration*FPS)+1)
    poses = list(game.poses(data,sequence,len(times),loop=False)) if sequence else None
    base = {n:game.matrix(n) for n in nodes}
    transforms = {n:controller(n,N.NiTransformController) for n in nodes}
    visible = {n:controller(n,N.NiVisController) for n in nodes}

    @lru_cache(None)
    def world(n,frame):
        if poses is not None:
            return poses[frame][n].copy()
        t = times[frame]
        m = base[n].copy()
        ctl = transforms[n]
        ip = ctl.interpolator if ctl else None
        if isinstance(ip,N.NiTransformInterpolator) and ip.data:
            keys = ip.data
            if keys.translations.num_keys:
                m[3,:3] = game.sample_key(keys.translations.keys,t,m[3,:3])
            sc = game.sample_key(keys.scales.keys,t,n.scale)
            if len(keys.quaternion_keys):
                q = game.sample_key(keys.quaternion_keys,t,[1,0,0,0])
                m[:3,:3] = game.quat(*q)*sc
            elif keys.rotation_type==4:
                x,y,z = [game.sample_key(a.keys,t,0)/2 for a in keys.xyz_rotations]
                m[:3,:3] = game.quat(math.cos(x),math.sin(x),0,0) @ game.quat(math.cos(y),0,math.sin(y),0) @ game.quat(math.cos(z),0,0,math.sin(z))*sc
            elif n.scale:
                m[:3,:3] *= sc/n.scale
        elif isinstance(ip,N.NiPathInterpolator):
            progress = game.sample_key(ip.float_data.data.keys,t,0.)
            m[3,:3] = game.sample_key(ip.pos_data.data.keys,progress,m[3,:3])
        return m @ world(parents[n],frame) if n in parents else m

    @lru_cache(None)
    def shown(n,frame):
        ctl = visible[n]
        interp = tracks.get((n.name,b"NiVisController",N.NiBoolInterpolator),
                            ctl.interpolator if ctl else None)
        val = channel(interp,times[frame],True,True) if interp else not n.flags&1
        return val and (n not in parents or shown(parents[n],frame))

    def blend(n):
        prop = next((p for p in n.properties if isinstance(p,N.NiAlphaProperty)),None)
        return [(prop.flags>>1)&15,(prop.flags>>5)&15] if prop else [6,7]

    ground_origin = np.zeros(3)
    if name == "GobleKing_AtkSkill1":
        # The discarded target marker in this NIF offsets the entire ground hit.
        ring = next(n for n in nodes if isinstance(n, N.NiParticleSystem)
                    and game.source(n) and game.source(n).file_name.lower().endswith(b"ring01greenw.dds"))
        emitter = next(m for m in ring.modifiers if isinstance(m, N.NiPSysBoxEmitter))
        ground_origin = world(emitter.emitter_object, 0)[3, :3]

    if name == "LightningBoltLEA1_CS":
        # The original storm cloud sits high above the impact. Anchor the selected
        # cloud emitter just above the struck monster, independent of camera angle.
        cloud = next(n for n in nodes if isinstance(n, N.NiParticleSystem) and n.name == b"SuperSpray06")
        emitter = next(m for m in cloud.modifiers if isinstance(m, N.NiPSysBoxEmitter))
        ground_origin = world(emitter.emitter_object, 0)[3, :3].copy()
        ground_origin[2] -= 30

    layers=[]
    particles=[]
    rng=np.random.default_rng(41)
    for node in nodes:
        src=game.source(node) if isinstance(node,(N.NiParticleSystem,N.NiTriBasedGeom)) else None
        if not src:
            continue
        if name == "LightningBoltLEA1_CS" and (not isinstance(node, N.NiParticleSystem) or node.name not in (b"SuperSpray06", b"SuperSpray05")):
            continue
        namespace=name if scoped else None
        # ItemEffect026 embeds the same translucent 256px Ball.dds as ItemEffect046.
        # Other NIFs also call an unrelated opaque red 64px texture "Ball.dds".
        if name=="ItemEffect026" and src.file_name.lower()==b"ball.dds":
            namespace="ItemEffect046"
        tex=game.texture(src,namespace)
        if isinstance(node,N.NiParticleSystem):
            mods={type(m).__name__:m for m in node.modifiers}
            emitter=next((m for k,m in mods.items() if k.endswith("Emitter")),None)
            ctl=controller(node,N.NiPSysEmitterCtlr)
            rate = tracks.get((node.name,b"NiPSysEmitterCtlr",N.NiFloatInterpolator),ctl.interpolator if ctl else None)
            active = tracks.get((node.name,b"NiPSysEmitterCtlr",N.NiBoolInterpolator),ctl.visibility_interpolator if ctl else None)
            if not emitter or not rate:
                continue
            is_mesh=isinstance(emitter,N.NiPSysMeshEmitter)
            origin=emitter.emitter_meshes[0] if is_mesh else emitter.emitter_object
            if origin not in base:
                origin=node
            cloud=np.array([v.as_tuple() for v in origin.data.vertices]) if is_mesh and hasattr(origin,"data") else None
            spread=np.array([getattr(emitter,k,0) for k in ("width","height","depth")])
            cm=mods.get("NiPSysColorModifier")
            if cm:
                color_keys=[(k.time,[k.value.r,k.value.g,k.value.b,k.value.a]) for k in cm.data.data.keys]
            else:
                c=emitter.initial_color
                color_keys=[(0,[c.r,c.g,c.b,c.a])]
            positions=np.array([k[0] for k in color_keys]);colors=np.array([k[1] for k in color_keys])
            grow=mods.get("NiPSysGrowFadeModifier")
            alive=[];carry=0.;frames=[];step=duration/(len(times)-1)
            for f,t in enumerate(times):
                alive=[p for p in alive if t-p[0]<p[1]]
                if channel(active,t,True,True) and shown(node,f):
                    carry+=max(0,channel(rate,t,0))*step
                    count=int(carry);carry-=count
                    transform=world(origin,f)
                    for j in range(min(count,max(0,node.data.num_vertices-len(alive)))):
                        birth=t-rng.random()*step
                        life=max(.02,emitter.life_span+rng.uniform(-1,1)*emitter.life_span_variation)
                        size=max(.01,emitter.initial_radius+rng.uniform(-1,1)*emitter.radius_variation)
                        pt=cloud[rng.integers(len(cloud))] if cloud is not None else rng.uniform(-.5,.5,3)*spread
                        position=(np.append(pt,1)@transform)[:3]
                        position -= ground_origin
                        theta=emitter.declination+rng.uniform(-1,1)*emitter.declination_variation
                        phi=emitter.planar_angle+rng.uniform(-1,1)*emitter.planar_angle_variation
                        speed=emitter.speed+rng.uniform(-1,1)*emitter.speed_variation
                        velocity=(np.array([math.sin(theta)*math.cos(phi),math.sin(theta)*math.sin(phi),math.cos(theta)])@transform[:3,:3])*speed
                        alive.append((birth,life,size,position,velocity))
                points=[]
                for birth,life,size,pos,vel in alive:
                    age=t-birth
                    rgba=[np.interp(age/life,positions,curve) for curve in colors.T]
                    if grow:
                        size*=min(1,age/max(.0001,grow.grow_time),(life-age)/max(.0001,grow.fade_time))
                    if size>0 and rgba[3]>.002:
                        points.extend([*(pos+vel*age),size,*rgba,age])
                frames.append(game.pack(points,"<f4"))
            if any(frames):
                particles.append(dict(t=tex,blend=blend(node),worldSpace=bool(node.world_space),frames=frames))
            continue
        if not game.valid_geom(node):
            continue
        material=next((p for p in node.properties if isinstance(p,N.NiMaterialProperty)),None)
        ctl=controller(material,N.NiAlphaController)
        alpha=tracks.get((node.name,b"NiAlphaController",N.NiFloatInterpolator),ctl.interpolator if ctl else None)
        tp=next((p for p in node.properties if isinstance(p,N.NiTexturingProperty)),None)
        flip=controller(tp,N.NiFlipController)
        art=[game.texture(s, name if scoped else None) for s in flip.sources] if flip else [tex]
        verts,_,uv,idx=game.raw_geometry(node)
        tint=[material.diffuse_color.r,material.diffuse_color.g,material.diffuse_color.b] if material else [1,1,1]
        frames=[];matrices=[]
        for f,t in enumerate(times):
            a=material.alpha if material else 1.
            if alpha:a=channel(alpha,t,a)
            frames.append([round(float(a),3) if shown(node,f) else 0,int(np.clip(round(channel(flip.interpolator,t,0)),0,len(art)-1)) if flip else 0])
            matrices.append(world(node,f))
        if not any(k[0]>.002 for k in frames):continue
        bill=node
        while bill in parents and not isinstance(bill,N.NiBillboardNode):bill=parents[bill]
        billboard=isinstance(bill,N.NiBillboardNode) and len(verts)==4
        if billboard:
            # The billboard's local plane can be XY, XZ or YZ. Keep its native dimensions.
            dims=np.sort(np.ptp(verts[:,:3],axis=0))[-2:][::-1]
            center=verts[:,:3].mean(axis=0)
            for f,m in enumerate(matrices):
                m=m.copy();m[3,:3]=(np.append(center,1)@m)[:3];matrices[f]=m
            verts[:,:2]=(uv-[.5,.5])*dims*[1,-1]
        matrices=np.array(matrices,dtype="<f4")
        matrices[:,3,:3] -= ground_origin
        if np.all(matrices==matrices[0]):matrices=matrices[:1]
        layer=dict(p=game.pack(verts[:,:3],"<f4"),uv=game.pack(uv,"<f4"),i=game.pack(idx,"<u2"),
                   textures=art,blend=blend(node),tint=tint,billboard=billboard,frames=frames,m=game.pack(matrices,"<f4"))
        operations=[uv_tracks.get((node.name,name)) for name in (b"TT_SCALE_U",b"TT_SCALE_V",b"TT_TRANSLATE_U",b"TT_TRANSLATE_V")]
        # These NIFs animate the base texture directly on its texturing property.
        defaults=(1,1,0,0)
        if name in ("TriPleHitSw1","HealingSw1_CS") and tp:
            texdesc=tp.base_texture
            direct={c.operation:c.interpolator for c in tp.get_controllers()
                    if isinstance(c,N.NiTextureTransformController) and c.texture_slot==0}
            operations=[direct.get(op) for op in (3,4,0,1)]
            layer["uvClamp"]=[int(not(texdesc.clamp_mode&2)),int(not(texdesc.clamp_mode&1))]
            if texdesc.has_texture_transform:
                defaults=(*texdesc.tiling.as_list(),*texdesc.translation.as_list())
                center=np.array(texdesc.center_offset.as_list())
                # Gamebryo MAX transforms rotate and scale about the authored texture pivot.
                angle=texdesc.w_rotation
                rotate=np.array([[math.cos(angle),math.sin(angle)],[-math.sin(angle),math.cos(angle)]])
                layer["uv"]=game.pack((uv-center)@rotate,"<f4")
                layer["uvCenter"]=center.tolist()
        if any(operations):
            layer["uvMotion"]=[[round(float(channel(track,t,default)),5)
                                for track,default in zip(operations,defaults)] for t in times]
        elif defaults!=(1,1,0,0):
            layer["uvMotion"]=[defaults]*len(times)
        layers.append(layer)
    world.cache_clear();shown.cache_clear()
    clip = dict(source=name,duration=duration,count=len(times),layers=layers,particles=particles)
    if name == "SD_KingSlimeSkill04_W_g":
        # The visible ground spiral begins after the native NIF's anticipation.
        # Start its impact clip at the first bright frame of that spiral.
        clip["impactOffset"] = next(float(times[i]) for layer in layers
                                    if "rasen.dds" in layer["textures"]
                                    for i, (alpha, _) in enumerate(layer["frames"]) if alpha >= .3)
    return clip


FILES.update({
    "iceTail": (None,None,"SW_FCitrie_Attack"),
    "iceMeteor": ("SW_ICitrie_Skill04_W",None,"SW_ICitrie_Skill04_W_Dmg"),
    "stormTail": (None,None,"SW_FCitrie_Attack"),
    "stormCast": (None,None,"SW_SCitrie_Skill05_W"),
})
MAP_EFFECTS = dict(roumen=['slimeWave'],bay=['maraSlash'],moon=['zombieDrain','zombieDrainTarget','bossGraveSpawn','bossGraveLight'],
                   mine=['iceTail','iceMeteor','stormTail','stormCast'],goblin=['goblinQuake','enemy_goblinmage'],scaffold=['torturerChain','torturerBlow','enemy_karatempler'])

def spell_effects(shared=False,area=None):
    excluded={effect for group in MAP_EFFECTS.values() for effect in group}
    kinds=MAP_EFFECTS.get(area,[]) if area else [k for k in FILES if not shared or k not in excluded]
    effects = {kind:{stage:native_effect(name, scoped=kind.startswith(("hunter_", "fighter_", "cleric_", "enemy_", "boss")) or kind in ("iceTail","iceMeteor","stormTail","stormCast")) for stage,name in zip(("cast","flight","impact"),names) if name}
               for kind,names in FILES.items() if kind in kinds}
    if not area:
        effects["lightningPulse"] = {"impact":native_effect("LightningBoltLEA1_CS", scoped=True)}
    if area=="promotion" or (not area and not shared):
        lever = "Job2_GamOb_stick-up"
        effects["promotionRoulette"] = {
            stage: native_effect(lever, f"reschar/{lever}", True, f"{lever}_Dummy02_{stage}")
            for stage in ("off", *(f"move{i}" for i in range(1, 7)))
        }
        effects["promotionPortal"] = {"flight":native_effect("MapLinkGate3","reschar/MapLinkGate",True,
                                                        "MapLinkGate3_Root_Idle")}
    if area=="mine" or (not area and not shared):
        effects["mineTornado"] = {"flight":native_effect("SW_Tornado","reschar/SW_Tornado",True,
                                                    "SW_Tornado_Main_Skill01_W")}
    return effects
