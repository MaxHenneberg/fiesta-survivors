"""Interpret player-supplied WarBL terrain, collision, and door records."""
from collections import defaultdict, deque
import re
import struct
import numpy as np
import export_fiesta as game


def source_bytes(path):
    game.sources.add(path.relative_to(game.CLIENT).as_posix())
    return path.read_bytes()


def navigation(field):
    span, resolution = struct.unpack_from("<II", raw := source_bytes(field/"WarBL.shbd"))
    mask = np.unpackbits(np.frombuffer(raw[8:], dtype="u1"), bitorder="little").reshape(resolution, resolution)
    step = .5
    scale = int(resolution/span*step)
    size = int(span/step)
    actual = (mask.reshape(size,scale,size,scale).mean(axis=(1,3))>.24)
    width = height = 320
    grid = actual[:height,:width].copy()
    grid[[0,-1],:] = True
    grid[:,[0,-1]] = True
    closed = grid.copy()
    doors = []
    raw = source_bytes(field/"WarBL.sbi")
    for record in range(struct.unpack_from("<I",raw)[0]):
        name, left, bottom, right, top, _, _ = struct.unpack_from("<32s6I",raw,4+56*record)
        # Native collision patches use inclusive bounds in SHBD cells.
        closed[bottom//scale:(top+scale)//scale,left//scale:(right+scale)//scale] = True
        factor = span/resolution
        rect = [left*factor,bottom*factor,(right+1)*factor,(top+1)*factor]
        x0,y0,x1,y1 = rect
        dx,dy = (0,1) if right-left>top-bottom else (1,0)
        doors.append(dict(name=name.rstrip(b"\0").decode(), rect=rect,
                          exit=[(x0+x1)/2,(y0+y1)/2,dx,dy]))
    labels = np.zeros_like(closed, dtype="u1")
    room_cells = []
    for y,x in np.argwhere(~closed):
        if labels[y,x]:
            continue
        coords = []
        index = len(room_cells)+1
        pending = deque([(int(y),int(x))])
        labels[y,x] = index
        while pending:
            row,col = pending.popleft()
            coords.append((row,col))
            for yy,xx in ((row-1,col),(row+1,col),(row,col-1),(row,col+1)):
                if not closed[yy,xx] and not labels[yy,xx]:
                    labels[yy,xx] = index
                    pending.append((yy,xx))
        room_cells.append(np.array(coords))
    major = [i+1 for i,cells in enumerate(room_cells) if len(cells)>400]
    if len(doors)!=3 or len(major)!=4:
        raise ValueError("WarBL collision and three door patches do not delimit four areas")
    ordered = []
    previous = None
    for door in doors:
        x0,y0,x1,y1 = door["rect"]
        nearby = set(labels[max(0,int(y0/step)-3):int(y1/step)+3,
                            max(0,int(x0/step)-3):int(x1/step)+3].flat).intersection(major)
        if len(nearby)!=2:
            raise ValueError("Disconnected native door: "+door["name"])
        if previous is None:
            next_door = doors[1]["rect"]
            a,b,c,d = [int(n/step) for n in next_door]
            next_neighbors = set(labels[b-3:d+3,a-3:c+3].flat)
            previous = next(iter(nearby-next_neighbors))
            ordered.append(previous)
        previous = next(iter(nearby-{previous}))
        ordered.append(previous)
    memberships = np.zeros_like(labels)
    rooms = []
    for index,key in enumerate(ordered):
        cells = room_cells[key-1]
        memberships[labels==key] = index+1
        coords = (cells[:,::-1]+.5)*step
        center = coords.mean(axis=0)
        target = coords[np.argmin(np.sum((coords-center)**2,axis=1))]
        lo,hi = coords.min(axis=0)-step/2,coords.max(axis=0)+step/2
        room = dict(bounds=[*lo,*hi], target=target.tolist(), zone=index+1)
        if index<len(doors):
            room.update(doors[index])
        rooms.append(room)
    # WarBL MapInfo.RegenX/RegenY are in native model units.
    spawn = np.array([1314,1366])/game.UNIT
    return dict(w=width,h=height,x=0,y=0,step=step, spawn={"x":spawn[0],"y":spawn[1]},
                bits=game.pack(np.packbits(grid.ravel(),bitorder="little"),"u1"),
                zones=game.pack(memberships,"u1"), rooms=rooms)


def terrain_sample(terrain, vertices, triangles):
    for triangle in vertices[triangles]:
        xy = triangle[:,:2]
        edge = xy[1:]-xy[0]
        area = np.linalg.det(edge)
        if abs(area)<.03:
            continue
        low = np.maximum(0,np.ceil(xy.min(axis=0))).astype(int)
        high = np.minimum(len(terrain)-1,np.floor(xy.max(axis=0))).astype(int)
        x,y = np.meshgrid(np.arange(low[0],high[0]+1),np.arange(low[1],high[1]+1))
        if not x.size:
            continue
        uv = (np.stack((x,y),axis=-1)-xy[0])@np.linalg.inv(edge)
        inside = (uv.min(axis=-1)>=-1.e-6)&(uv.sum(axis=-1)<=1.000001)
        z = triangle[0,2]+uv@(triangle[1:,2]-triangle[0,2])
        iy,ix = y[inside],x[inside]
        terrain[iy,ix] = np.fmin(terrain[iy,ix],z[inside])


def geometry(path, places, batches, terrain=None):
    data = game.read(path)
    for node in data.blocks:
        if not game.valid_geom(node) or not game.source(node) or node.flags&1:
            continue
        source = game.source(node)
        name = source.file_name.decode("latin1").lower()
        # The regular entrance gate is a dynamic object and is drawn separately.
        if terrain is not None and name=="door01 .dds":
            continue
        vertices, normals, uv, indices = game.raw_geometry(node)
        try:
            local = np.array(node.get_transform(data.roots[0]).as_list())
        except ValueError:
            continue
        for place in places:
            transform = local@place
            pos = (vertices@transform)[:,:3]/game.UNIT
            # The boss-room gate texture is also used by the radial floor
            # strips, and by a second, recessed layer beneath the grating.
            # Sample only the floor strips; ceilings must not lift the camera.
            floor = name in {"base_ground.dds","base_boss_ground.dds","base_boss_ground_a.dds",
              "low_boss_center.dds","view-tower.dds","roundtile3.dds","tile.dds"}
            floor = floor or (name=="lowbossroomgate.dds" and node.name==b"Splited")
            if terrain is not None and floor:
                terrain_sample(terrain,pos,indices)
            if source.pixel_data:
                tex = game.texture(source,"warbl")
            else:
                filename = name.replace("\\","/").rsplit("/",1)[-1]
                target = next((p for p in path.parent.iterdir() if p.name.lower()==filename),None)
                if target is None:
                    raise ValueError(f"WarBL texture {filename} missing beside {path.name}")
                tex = game.local_dds(target,"warbl")
            sector = tuple((pos.mean(axis=0)[:2]//12).astype(int))
            batches[tex,sector].append((pos,normals@transform[:3,:3],uv,indices))


def render_batches(batches):
    scene = []
    for (tex,_),parts in batches.items():
        bucket = []
        count = 0
        def flush():
            if not bucket:
                return
            vs,ns,uvs,indices = zip(*bucket)
            v = np.concatenate(vs)
            lo,hi = v.min(axis=0),v.max(axis=0)
            item = game.mesh(v,np.concatenate(ns),np.concatenate(uvs),np.concatenate(indices),tex)
            item["bounds"] = [*lo[:2],*hi[:2]]
            scene.append(item)
        for v,n,uv,idx in parts:
            if count+len(v)>=65536:
                flush()
                bucket = []
                count = 0
            bucket.append((v,n,uv,idx+count))
            count += len(v)
        flush()
    return scene


def mine_arena():
    field = game.CLIENT/"resmap/IDField/WarBL"
    nav = navigation(field)
    terrain = np.full((161,161),np.nan,dtype="<f4")
    batches = defaultdict(list)
    print("Teufelsmine · WarBL",flush=True)
    geometry(field/"WarBL.nif",[np.eye(4)],batches,terrain)
    lines = source_bytes(field/"WarBL.shmd").decode("latin1").splitlines()
    for i,line in enumerate(lines):
        match = re.fullmatch(r"(resmap[^ ]+\.nif)\s+(\d+)\s*",line.strip(),re.I)
        if not match:
            continue
        path = game.CLIENT/match[1].replace("\\","/")
        places = []
        for row in lines[i+1:i+1+int(match[2])]:
            x,y,z,qx,qy,qz,qw,scale = map(float,row.split())
            matrix = np.eye(4)
            matrix[:3,:3] = game.quat(qw,qx,qy,qz)*scale
            matrix[3,:3] = [x,y,z]
            places.append(matrix)
        geometry(path,places,batches)
    # Fill grid gaps left by sloped edges and indoor mesh seams.
    points = np.argwhere(np.isfinite(terrain))
    if not len(points):
        raise ValueError("WarBL has no ground geometry")
    queue = deque(map(tuple,points))
    while queue:
        y,x = queue.popleft()
        for row,col in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
            if 0<=row<len(terrain) and 0<=col<len(terrain) and not np.isfinite(terrain[row,col]):
                terrain[row,col] = terrain[y,x]
                queue.append((row,col))
    nav["terrain"] = dict(w=len(terrain),h=len(terrain),x=0,y=0,z=game.pack(terrain,"<f4"))
    doors = []
    for i in (1,2):
        name = "WarBL_Door"+str(i)
        pieces = defaultdict(list)
        geometry(game.CLIENT/"reschar"/name/(name+".nif"),[np.eye(4)],pieces)
        doors.append(render_batches(pieces))
    return dict(nav=nav,scene=render_batches(batches),doors=doors)
