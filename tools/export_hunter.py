"""Export the native archer, bow animations and class equipment."""
import numpy as np
import export_fiesta as game

def hunter():
    path=game.CLIENT/'reschar/Archer-m'
    data=game.read(path/'Archer-m.nif')
    clips=[]
    for name,count,loop,folder in [
        ('Arc-m_Run_Bow_Bip01_Run_Bow.kf',10,True,path),
        ('Arc-m_Bip01_CobStd_Bow.kf',6,True,path),
        ('Arc-m_Bip01_Avatar_0_Pose.kf',6,True,game.CLIENT/'resmenu/charselect/CharSelectAni'),
        ('Arc-m_Bip01_Atk1_1Bow.kf',12,False,path)]:
        seq=game.read(folder/name).roots[0]
        clips.extend(game.poses(data,seq,count,loop=loop))
    attack={'start':22,'count':12,'duration':seq.stop_time-seq.start_time}
    for name,count,loop in [('Arc-m_Run_Cbow_Bip01_Run_Cbow.kf',10,True),('Arc-m_Bip01_CobStd_Cbow.kf',6,True),('Arc-m_Bip01_Atk1_1Cbow.kf',12,False)]:
        cross=game.read(path/name).roots[0];clips.extend(game.poses(data,cross,count,loop=loop))
    attack['crossbow']={'start':50,'count':12,'duration':cross.stop_time-cross.start_time}
    game.selection_animations['hunter']=game.selection_clips(data,'Arc',clips)
    chunks=[];armor_parts={}
    for g in data.blocks:
        if not game.valid_geom(g) or not game.source(g) or g.flags&1:continue
        v,n,uv,idx=game.raw_geometry(g);frames=[]
        for pose in clips:
            skin=g.skin_instance
            if skin:
                pos=np.zeros((len(v),3))
                for bone,offset in zip(skin.bones,skin.data.bone_list):
                    ids=np.array([w.index for w in offset.vertex_weights],dtype=int)
                    weights=np.array([w.weight for w in offset.vertex_weights])[:,None]
                    pos[ids]+=(v[ids]@np.array(offset.get_transform().as_list())@pose[bone])[:,:3]*weights
            else:pos=(v@pose[g])[:,:3]
            frames.append(pos)
        slot={'body.dds':'body','legs.dds':'legs','shoes.dds':'feet'}[game.source(g).file_name.decode().lower()]
        armor_parts[len(chunks)]=(slot,0)
        fallback=game.CLIENT/'reschar'/'Fighter-m'/'Leg.dds' if slot=='legs' else path/('Body.DDS' if slot=='body' else 'Bushoes.dds')
        chunks.append((np.array(frames),n@clips[0][g][:3,:3],uv,idx,game.local_dds(fallback,'hunter-base'),None))
    for frames,n,uv,idx,tex,slot in game.armor_geometry(data,clips,'Archer-m',{
        'trivialshirt.dds':'body','trivialpants.dds':'legs','trivialboots.dds':'feet'}):
        armor_parts[len(chunks)]=(slot,2)
        chunks.append((frames,n,uv,idx,tex,None))
    head=next(b for b in data.blocks if getattr(b,'name',None)==b'Bip01 Head')
    hand=next(b for b in data.blocks if getattr(b,'name',None)==b'LeftHand')
    head_bind=np.array(head.get_transform(data.roots[0]).as_list())
    for filename,texname in [('Face001.nif','archer-m-face000.dds'),('Hair000_Top_L.nif','elf-f-hair000.dds'),('Hair000_Front_L.nif','elf-f-hair000.dds'),('Hair000_Bottom_L.nif','elf-f-hair000.dds')]:
        item=game.read(path/filename);g=max((b for b in item.blocks if game.valid_geom(b)),key=lambda b:b.data.num_vertices)
        v,n,uv,idx=game.raw_geometry(g);v=v@np.array(g.get_transform(item.roots[0]).as_list())
        if filename.startswith('Hair'):v[:,2]+=2.3;v[:,1]-=.35
        attach=np.eye(4);attach[3,:3]=head_bind[3,:3]+[0,0,4.5];rest=attach@np.linalg.inv(head_bind)
        frames=np.array([(v@rest@pose[head])[:,:3] for pose in clips])
        chunks.append((frames,n,uv,idx,game.local_dds(path/texname),None))
    base=np.concatenate([p[0][0] for p in chunks]);height=base[:,2].max()-base[:,2].min()
    for weapon,filename in (('ShortBow','ShortBow'),('LongBow','LongBow'),('LightBow','LightBow'),('BattleBow','BattleBow'),('XBow','StealCrossBow')):
        item=game.read(game.CLIENT/'resitem'/(filename+'.nif'))
        for g in item.blocks:
            if not game.valid_geom(g) or not game.source(g) or g.flags&1:continue
            v,n,uv,idx=game.raw_geometry(g);v=v@np.array(g.get_transform(item.roots[0]).as_list())
            frames=np.array([(v@pose[hand])[:,:3] for pose in clips])
            chunks.append((frames,n,uv,idx,game.texture(game.source(g)),'crossbow' if weapon=='XBow' else weapon.lower()))
    parts=[]
    for chunk_index,(frames,n,uv,idx,tex,weapon) in enumerate(chunks):
        frames=frames/height;part=game.mesh(frames[0],n,uv,idx,tex)
        part['frames']=[game.pack(np.rint(np.clip(f,-7.99,7.99)*4096),'<i2') for f in frames]
        if chunk_index in armor_parts:part['armorSlot'],part['armorSet']=armor_parts[chunk_index]
        if weapon:part['weaponId']=weapon
        parts.append(part)
    return parts,attack
