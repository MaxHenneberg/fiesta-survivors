"""Interpret player-supplied WarBL terrain, collision, and door records."""
from collections import defaultdict, deque
import base64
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
    # Survivor encounters follow the four positions marked on the WarBL minimap.
    for index, (x,y) in enumerate(((28,72),(28,132),(105,125),(85,20))):
        cells = room_cells[ordered[index]-1]
        points = (cells[:,::-1]+.5)*step
        nearest = np.argmin(np.sum((points-[x,y])**2,axis=1))
        rooms[index]["target"] = points[nearest].tolist()
    rooms[0]["encounterRadius"] = 17
    rooms[2]["encounterRadius"] = 21
    spawn = rooms[0]["target"]
    return dict(w=width,h=height,x=0,y=0,step=step, spawn={"x":spawn[0],"y":spawn[1]},
                bits=game.pack(np.packbits(grid.ravel(),bitorder="little"),"u1"),
                zones=game.pack(memberships,"u1"), rooms=rooms)


def terrain_sample(terrain, vertices, triangles, highest=False, lower_support=None):
    sample = np.fmax if highest else np.fmin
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
        terrain[iy,ix] = sample(terrain[iy,ix],z[inside])
        if lower_support is not None:
            # The lower WarBL cavern has an overlapping recessed underlay.
            # Record its walkable surface separately from that underlay.
            floor = inside&(z>=41.5)&(z<=46.5)&(x>=81)&(y>=100)
            fy,fx = y[floor],x[floor]
            lower_support[fy,fx] = np.fmax(lower_support[fy,fx],z[floor])


def geometry(path, places, batches, terrain=None, ramp=None, lower_support=None):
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
              "low_boss_center.dds","roundtile3.dds","tile.dds"}
            floor = floor or (name=="lowbossroomgate.dds" and node.name==b"Splited")
            floor = floor or (name=="lowbossroom_wall02.dds" and node.name==b"Splited")
            if terrain is not None and floor:
                terrain_sample(terrain,pos,indices,lower_support=lower_support if name=="base_ground.dds" else None)
            if ramp is not None and name=="view-tower.dds" and node.name==b"Splited":
                # The descending bridge overlaps the lower mine floor in XY.
                terrain_sample(ramp,pos,indices,highest=True)
            if source.pixel_data:
                tex = game.texture(source,"warbl")
            else:
                filename = name.replace("\\","/").rsplit("/",1)[-1]
                target = next((p for p in path.parent.iterdir() if p.name.lower()==filename),None)
                if target is None:
                    raise ValueError(f"WarBL texture {filename} missing beside {path.name}")
                tex = game.local_dds(target,"warbl")
            # Keep all native triangles. Only structural shells can dissolve
            # around the player/camera ray. Decoration and terrain stay opaque.
            shell = name=="base_wall.dds" or (name=="lowbossroom_wall02.dds" and not floor)
            # Two independent four-vertex covers close the original boss rooms
            # from above. Keep them in the pack as roof geometry.
            roof = shell and name=="lowbossroom_wall02.dds" and len(pos)==4 and np.ptp(pos[:,2])<.01
            sector = tuple((pos.mean(axis=0)[:2]//12).astype(int))
            batches[tex,sector,shell,roof].append((pos,normals@transform[:3,:3],uv,indices))


def render_batches(batches):
    scene = []
    for (tex,_,shell,roof),parts in batches.items():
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
            if shell:
                item["mineShell"] = True
            if roof:
                item["mineRoof"] = True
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


def gate_opening(nav,mask,index,angle):
    # The SBI rectangle describes collision. Fit the original leaf to the
    # walkable cross-section inside that rectangle so visible gaps agree.
    x,y,*_ = nav["rooms"][index]["exit"]
    dx,dy = np.cos(angle),np.sin(angle)
    step = nav["step"]
    def free(px,py):
        return not mask[int(py/step),int(px/step)]
    sections = []
    for offset in (0,-.5,.5,-1,1,-1.5,1.5):
        cx,cy = x-dy*offset,y+dx*offset
        if not free(cx,cy):
            continue
        ends = []
        for sign in (-1,1):
            distance = .125
            while distance<8 and free(cx+sign*dx*distance,cy+sign*dy*distance):
                distance += .125
            ends.append(sign*distance)
        width = ends[1]-ends[0]
        shift = (ends[0]+ends[1])/2
        sections.append((width,abs(offset),[cx+dx*shift,cy+dy*shift]))
    width,_,center = min(sections)
    return center, (width+.25)/4.27


def fill_ramp_seams(ramp):
    """Interpolate isolated seams between adjacent tiles of the same ramp."""
    for axis in (0,1):
        layer = np.swapaxes(ramp,0,axis)
        for width in (1,2):
            start,end = layer[:-width-1],layer[width+1:]
            gap = np.isfinite(start)&np.isfinite(end)&(np.abs(start-end)<2)
            for offset in range(1,width+1):
                gap &= ~np.isfinite(layer[offset:offset+len(start)])
            for offset in range(1,width+1):
                view = layer[offset:offset+len(start)]
                view[gap] = (start+(end-start)*(offset/(width+1)))[gap]


def settle_ramp_ground(terrain,ramp,solid,step,lower_support):
    # The north-west route follows the raised side of WarBL's switchback.
    # Take each height from a cross-section of the imported surface and
    # keep seams and overlapping lower-floor samples out of that corridor.
    path = [(62,131),(67,131),(73,131),(77,131),(77,124),(77,117),(77,112),
            (78,106),(81,102),(85,98),(89,95),(93,93),(96,92)]
    x,y = np.meshgrid(np.arange(terrain.shape[1]),np.arange(terrain.shape[0]))
    distance = np.full(terrain.shape,np.inf)
    segments = np.zeros(terrain.shape,dtype=np.intp)
    fraction = np.zeros_like(terrain)
    for i,((ax,ay),(bx,by)) in enumerate(zip(path,path[1:])):
        dx,dy = bx-ax,by-ay
        along = np.clip(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1)
        gap = (x-ax-along*dx)**2+(y-ay-along*dy)**2
        closer = gap<distance
        distance[closer] = gap[closer]
        segments[closer] = i
        fraction[closer] = along[closer]
    distance = np.sqrt(distance)
    lane = np.zeros(terrain.shape,dtype=bool)
    # Choose the SHBD walkable horizontal run touched by the ramp's
    # centreline. A lower passage beyond the separating wall must keep
    # its own ground, even when it projects close to the same XY path.
    for row in range(len(terrain)):
        # Integer height nodes belong to cells on either side of the
        # sampling line. Preserve edge support for interpolation.
        for native_row in (int(row/step)-1,int(row/step)):
            if not 0<=native_row<len(solid):
                continue
            edges = np.flatnonzero(np.diff(np.r_[True,solid[native_row],True]))
            candidates = []
            for left,right in edges.reshape(-1,2):
                cols = (np.arange(left,right)+.5)*step
                gap = np.min(np.interp(cols,np.arange(terrain.shape[1]),distance[row]))
                candidates.append((gap,left,right))
            if candidates:
                nearest = min(gap for gap,_,_ in candidates)
                for gap,left,right in candidates:
                    if gap<4.8 and gap<=nearest+.65:
                        lane[row,int(np.floor(left*step)):int(np.ceil(right*step))+1] = True
    is_ramp_surface = lane&np.isfinite(ramp)
    terrain[is_ramp_surface] = ramp[is_ramp_surface]
    underlay = ~lane&np.isfinite(lower_support)&(lower_support>terrain+.3)
    terrain[underlay] = lower_support[underlay]
    heights = np.array([np.median(terrain[row-1:row+2,col-1:col+2]) for col,row in path])
    reference = heights[segments]+fraction*(heights[segments+1]-heights[segments])
    weight = np.clip((6.2-distance)/1.4,0,1)*lane
    clamped = reference+np.clip(terrain-reference,-.24,.24)
    terrain += (clamped-terrain)*weight


def gate_lift(variant):
    name = f"WarBL_Door{variant}"
    path = game.CLIENT/"reschar"/name
    data = game.read(path/(name+".nif"))
    sequence = game.read(path/(name+"_root_Open.kf")).roots[0]
    node = next(part for part in data.blocks if game.valid_geom(part))
    poses = game.poses(data,sequence,16,loop=False)
    heights = [float(pose[node][3,2]/game.UNIT) for pose in poses]
    return dict(duration=float(sequence.stop_time-sequence.start_time),
                lift=[z-heights[0] for z in heights])


def mine_arena():
    field = game.CLIENT/"resmap/IDField/WarBL"
    nav = navigation(field)
    terrain = np.full((161,161),np.nan,dtype="<f4")
    ramp = terrain.copy()
    lower_support = terrain.copy()
    batches = defaultdict(list)
    print("Teufelsmine · WarBL",flush=True)
    geometry(field/"WarBL.nif",[np.eye(4)],batches,terrain,ramp,lower_support)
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
    fill_ramp_seams(ramp)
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
    mask = np.unpackbits(np.frombuffer(base64.b64decode(nav["bits"]),dtype="u1"),
                         bitorder="little").reshape(nav["h"],nav["w"])
    settle_ramp_ground(terrain,ramp,mask,nav["step"],lower_support)
    nav["terrain"] = dict(w=len(terrain),h=len(terrain),x=0,y=0,z=game.pack(terrain,"<f4"))
    doors = []
    clips = {variant:gate_lift(variant) for variant in (1,2)}
    for index,room in enumerate(nav["rooms"][:-1]):
        variant = 2 if index==2 else 1
        angle = [0,np.pi/2,-np.pi/4][index]
        center,width_scale = gate_opening(nav,mask,index,angle)
        name = f"WarBL_Door{variant}"
        pieces = defaultdict(list)
        placement = np.diag([width_scale,1,1,1])
        geometry(game.CLIENT/"reschar"/name/(name+".nif"),[placement],pieces)
        doors.append(render_batches(pieces))
        room["gate"] = dict(**clips[variant],center=center,angle=angle)
    return dict(nav=nav,scene=render_batches(batches),doors=doors)
