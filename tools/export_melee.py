"""Export the native fighter and cleric actors, animations, and starter weapons."""
import numpy as np
import export_fiesta as game

CLASS_DATA = {
    'fighter': ('Fighter-m', 'Fig', [('ShortSword','shortsword'),('LongSword','longsword'),('BroadSword','broadsword'),('RoumenSword','roumensword'),('BridgeSword','bridgesword'),('Cutlas','cutlas'),('EdgedSword','edgedsword'),('BridgeSword','zombiesword'),('Cutlas','goblinsword'),('EdgedSword','wardensword')]),
    'cleric': ('Cleric-m', 'Cle', [('ShortMace','shortmace'),('LongMace','longmace'),('SpikedClub','spikedclub'),('RoumenMace','roumenmace'),('StoutMace','stoutmace'),('HorsemansFlail','horsemansflail'),('MorningStar','morningstar'),('StoutMace','zombiemace'),('HorsemansFlail','goblinmace'),('MorningStar','wardenmace')]),
}
SKILLS = {
    'fighter': {'fighter_triple':'TripleHit','fighter_sever':'SeverBone_One',
                'fighter_red':'RedSlash','fighter_stun':'BattleBlow','fighter_taunt':'SnearKick',
                'fighter_shout':'MoraleDecrease'},
    'cleric': {'cleric_wield':'Wield','cleric_heal':'Heal',
               'cleric_blessing':'Blessing','cleric_mental':'MentalShout'},
}

def melee_actor(class_id):
    folder, prefix, weapons = CLASS_DATA[class_id]
    path = game.CLIENT / 'reschar' / folder
    data = game.read(path / (folder + '.nif'))
    clips = []
    for name, count, loop, directory in [
        (f'{prefix}-m_Bip01_Run_One.kf', 10, True, path),
        (f'{prefix}-m_Bip01_CobStd_One.kf', 6, True, path),
        (f'{prefix}-m_Bip01_Avatar_0_Pose.kf', 6, True, game.CLIENT / 'resmenu/charselect/CharSelectAni'),
        (f'{prefix}-m_Bip01_Atk1_1One.kf', 12, False, path),
    ]:
        seq = game.read(directory / name).roots[0]
        clips.extend(game.poses(data, seq, count, loop=loop))
    attack_duration=seq.stop_time-seq.start_time
    attack = dict(start=22, count=12, duration=attack_duration,
                  release=next((key.time for key in seq.text_keys.text_keys if key.value.lower()==b'hit'),attack_duration))
    game.selection_animations[class_id] = game.selection_clips(data, prefix, clips,(0,1,2,4) if class_id=='cleric' else range(3))
    attack['skills']={}
    for skill,name in SKILLS[class_id].items():
        seq=game.read(path/f'{prefix}-m_Bip01_S_{name}.kf').roots[0]
        duration=seq.stop_time-seq.start_time
        count=max(3,round(duration*12)+1)
        release=next((key.time for key in seq.text_keys.text_keys if key.value.lower()==b'hit'),duration)
        cue=next((key.time for key in seq.text_keys.text_keys if key.value.startswith(b'AE00')),0)
        phase=dict(start=len(clips),count=count,duration=duration)
        clips.extend(game.poses(data,seq,count,loop=False))
        attack['skills'][skill]=dict(phases=[phase],duration=duration,release=release,castTime=cue)
        if skill=='fighter_triple':
            attack['skills'][skill]['hitTimes']=[k.time for k in seq.text_keys.text_keys if k.value.lower()==b'hit']
        if skill=='cleric_heal':
            attack['skills'][skill]['targetCue']=next(k.time for k in seq.text_keys.text_keys if k.value==b'AE00717')
    chunks = []
    armor_parts = {}
    for g in data.blocks:
        if not game.valid_geom(g) or not game.source(g) or g.flags & 1:
            continue
        v,n,uv,idx=game.raw_geometry(g)
        frames=[]
        if g.skin_instance:
            bindings=[]
            for bone,offset in zip(g.skin_instance.bones,g.skin_instance.data.bone_list):
                ids=np.array([w.index for w in offset.vertex_weights],dtype=int)
                weights=np.array([w.weight for w in offset.vertex_weights])[:,None]
                bindings.append((bone,ids,weights,v[ids] @ np.array(offset.get_transform().as_list())))
            for pose in clips:
                pos=np.zeros((len(v),3))
                for bone,ids,weights,points in bindings:
                    pos[ids] += (points @ pose[bone])[:,:3]*weights
                frames.append(pos)
        else:
            frames=[(v @ pose[g])[:,:3] for pose in clips]
        slot={'body.dds':'body','legs.dds':'legs','shoes.dds':'feet'}[game.source(g).file_name.decode().lower()]
        armor_parts[len(chunks)]=(slot,0)
        fallback=game.CLIENT/'reschar/Fighter-m/Leg.dds' if slot=='legs' else path/('Body.DDS' if slot=='body' else 'Bushoes.dds')
        chunks.append((np.array(frames),n @ clips[0][g][:3,:3],uv,idx,game.local_dds(fallback,class_id+'-base'),None))
    armor_textures={'fighter':{'leathershirt.dds':'body','leatherpants.dds':'legs','leatherboots.dds':'feet'},
                    'cleric':{'litanyarmor.dds':'body','litanypants.dds':'legs','litanyboots.dds':'feet'}}
    for frames,n,uv,idx,tex,slot in game.armor_geometry(data,clips,folder,armor_textures[class_id]):
        armor_parts[len(chunks)]=(slot,2)
        chunks.append((frames,n,uv,idx,tex,None))
    head=next(b for b in data.blocks if getattr(b,'name',None)==b'Bip01 Head')
    hand=next(b for b in data.blocks if getattr(b,'name',None)==b'RightHand')
    head_bind=np.array(head.get_transform(data.roots[0]).as_list())
    for filename,texname in [('Face001.nif',folder.lower()+'-face000.dds'),('Hair000_Top_L.nif','elf-f-hair000.dds'),('Hair000_Front_L.nif','elf-f-hair000.dds'),('Hair000_Bottom_L.nif','elf-f-hair000.dds')]:
        item=game.read(path/filename)
        g=max((b for b in item.blocks if game.valid_geom(b)),key=lambda b:b.data.num_vertices)
        v,n,uv,idx=game.raw_geometry(g);v=v @ np.array(g.get_transform(item.roots[0]).as_list())
        if filename.startswith('Hair'):v[:,2]+=2.3;v[:,1]-=.35
        attach=np.eye(4);attach[3,:3]=head_bind[3,:3]+[0,0,4.5];rest=attach @ np.linalg.inv(head_bind)
        frames=np.array([(v @ rest @ pose[head])[:,:3] for pose in clips])
        chunks.append((frames,n,uv,idx,game.local_dds(path/texname),None))
    base=np.concatenate([p[0][0] for p in chunks]);height=base[:,2].max()-base[:,2].min()
    sockets={}
    for weapon_file,weapon_id in weapons:
        item=game.read(game.CLIENT/'resitem'/(weapon_file+'.nif'))
        node=next(n for n in item.blocks if getattr(n,'name',None)==b'WUP01')
        local=np.array(node.get_transform(item.roots[0]).as_list())
        transforms=np.array([local @ pose[hand] for pose in clips])
        sockets[weapon_id]=dict(points=(transforms[:,3,:3]/height).round(5).tolist(),axes=game.norm(transforms[:,2,:3]).round(5).tolist())
        for g in item.blocks:
            if not game.valid_geom(g) or not game.source(g) or g.flags & 1:continue
            v,n,uv,idx=game.raw_geometry(g);v=v @ np.array(g.get_transform(item.roots[0]).as_list())
            frames=np.array([(v @ pose[hand])[:,:3] for pose in clips])
            chunks.append((frames,n,uv,idx,game.texture(game.source(g)),weapon_id))
    parts=[]
    for index,(frames,n,uv,idx,tex,weapon) in enumerate(chunks):
        frames=frames/height;part=game.mesh(frames[0],n,uv,idx,tex)
        part['frames']=[game.pack(np.rint(np.clip(f,-7.99,7.99)*4096),'<i2') for f in frames]
        if index in armor_parts:part['armorSlot'],part['armorSet']=armor_parts[index]
        if weapon:
            part['weaponId']=weapon
            if weapon in sockets:part['weaponSockets']=[sockets.pop(weapon)]
        parts.append(part)
    return parts,attack
