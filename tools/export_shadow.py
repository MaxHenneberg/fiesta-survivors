"""Convert the native level-20 Schattenverlies into a walkable arena."""
from collections import defaultdict
import numpy as np
import export_fiesta as game

def floor_height(x,y):
    # The original labyrinth has three connected floor elevations. The current
    # top-down simulation has one plane, so blend the elevation through the
    # original ramps before moving the geometry onto that shared plane.
    def smooth(a,b,v):return np.clip((v-a)/(b-a),0,1)
    north=smooth(1850,2250,y)
    east=1-smooth(3600,4350,x)
    south=(1-smooth(3900,4300,y))+smooth(3900,4300,y)*(1-smooth(1750,2250,x))
    return 34+139*north*east*south

def shadow_arena():
    field=game.CLIENT/'resmap/field/Job1_Dn01';shmd=field/'Job1_Dn01.shmd'
    game.sources.add(shmd.relative_to(game.CLIENT).as_posix())
    groups=defaultdict(list)
    # The separate JLight NIF contains animated beam geometry unsupported by
    # the static scene renderer; omit it instead of drawing a full-screen line.
    for name in ('Job1_Dn01.nif','Job1_Dn_Blue.nif'):
        print('Schattenverlies · '+name,flush=True)
        data=game.read(field/name);root=data.roots[0]
        for node in data.blocks:
            if not game.valid_geom(node) or not game.source(node) or node.flags&1:continue
            # Original ceiling tiles obscure the entire top-down playfield.
            if game.source(node).file_name.decode('latin1').lower().endswith('top tile.dds'):continue
            v,n,uv,idx=game.raw_geometry(node)
            try:transform=np.array(node.get_transform(root).as_list())
            except ValueError:continue  # Orphaned NIF blocks are not visible scene objects.
            pos=(v@transform)[:,:3];pos[:,2]-=floor_height(pos[:,0],pos[:,1]);pos/=game.UNIT
            tex=game.texture(game.source(node));sector=tuple((np.mean(pos[:,:2],axis=0)//15).astype(int))
            groups[(tex,sector)].append((pos,n@transform[:3,:3],uv,idx))
    scene=[]
    for (tex,_),parts in groups.items():
        vertices=[];normals=[];uvs=[];indices=[];size=0
        def flush():
            if not vertices:return
            item=game.mesh(vertices,normals,uvs,indices,tex);lo,hi=np.min(vertices,axis=0),np.max(vertices,axis=0);item['bounds']=[*lo[:2],*hi[:2]];scene.append(item)
        for v,n,uv,idx in parts:
            if size+len(v)>=65536:
                flush();vertices=[];normals=[];uvs=[];indices=[];size=0
            vertices.extend(v);normals.extend(n);uvs.extend(uv);indices.extend(idx+size);size+=len(v)
        flush()
    shbd=field/'Job1_Dn01.shbd';game.sources.add(shbd.relative_to(game.CLIENT).as_posix())
    mask=np.unpackbits(np.frombuffer(shbd.read_bytes()[8:],dtype='u1'),bitorder='little').reshape(1024,1024)
    grid=(mask.reshape(256,4,256,4).mean(axis=(1,3))>.24).astype('u1')
    grid[[0,-1],:]=1;grid[:,[0,-1]]=1
    nav={'w':256,'h':256,'x':0,'y':0,'step':.5,'spawn':{'x':21,'y':17},'goal':{'x':18,'y':90},'bits':game.pack(np.packbits(grid.ravel(),bitorder='little'),'u1')}
    return {'scene':scene,'nav':nav}
