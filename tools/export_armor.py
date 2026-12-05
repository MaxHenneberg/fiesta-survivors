"""Export original low-level armor textures and inventory icons."""
from PIL import Image
import export_fiesta as game
from export_forge import png

ITEMS = [["1007","hunter","hardleatherarmor.dds",23],["1507","mage","magicshirt.dds",31],["1000","hunter","trivialboots.dds",17],["1001","hunter",None,16],["1002","hunter","trivialpants.dds",18],["1003","hunter","trivialshirt.dds",19],["1004","hunter","hardleatherboots.dds",21],["1005","hunter",None,20],["1006","hunter","hardleatherpants.dds",22],["1500","mage","noviceboots.dds",25],["1501","mage",None,24],["1502","mage","novicepants.dds",26],["1503","mage","noviceshirt.dds",27],["1504","mage","magicboots.dds",29],["1505","mage",None,28],["1506","mage","magicpants.dds",30],["12948","hunter",None,20],["12949","hunter","trivialshirt.dds",19],["12950","hunter","hardleatherpants.dds",22],["12951","hunter","hardleatherboots.dds",21],["12952","mage",None,28],["12953","mage","noviceshirt.dds",27],["12954","mage","magicpants.dds",30],["12955","mage","magicboots.dds",29],["18000","hunter",None,16],["18001","hunter",None,20],["18100","hunter","trivialboots.dds",17],["18101","hunter","hardleatherboots.dds",21],["18200","hunter","trivialshirt.dds",19],["18300","hunter","trivialpants.dds",18],["18301","hunter","hardleatherpants.dds",22],["19000","mage",None,24],["19001","mage",None,28],["19100","mage","noviceboots.dds",25],["19101","mage","magicboots.dds",29],["19200","mage","noviceshirt.dds",27],["19300","mage","novicepants.dds",26],["19301","mage","magicpants.dds",30]]

ITEMS.extend([("1508","mage","delightboots.dds",61), ("1509","mage",None,60),
              ("1510","mage","delightpants.dds",62), ("1511","mage","delightshirt.dds",63)])
ITEMS.extend([(str(i),"mage",tex,i-1476) for i,tex in [(1512,"silkboots.dds"),(1513,None),(1514,"silkpants.dds"),(1515,"silkshirt.dds"),(1516,"mentalboots.dds"),(1517,None),(1518,"mentalpants.dds"),(1519,"mentalshirt.dds")]])

ITEMS.extend([("1008","hunter","disguiseboots.dds",57),("1009","hunter",None,56),("1010","hunter","disguisepants.dds",58),("1011","hunter","disguisearmor.dds",59),("1012","hunter","sneakboots.dds",24),("1013","hunter",None,25),("1014","hunter","sneakpants.dds",26),("1015","hunter","sneakarmor.dds",27),("1016","hunter","robberboots.dds",28),("1017","hunter",None,29),("1018","hunter","robberpants.dds",30),("1019","hunter","robberarmor.dds",31)])

ITEMS.extend([("0","fighter","leatherboots.dds",1),("1","fighter",None,0),("2","fighter","leatherpants.dds",2),("3","fighter","leathershirt.dds",3),("4","fighter","chainboots.dds",5),("5","fighter",None,4),("6","fighter","chainpants.dds",6),("7","fighter","chainarmor.dds",7),("8","fighter","hideboots.dds",49),("9","fighter",None,48),("10","fighter","hidepants.dds",50),("11","fighter","hidearmor.dds",51),("12","fighter","scailboots.dds",0),("13","fighter",None,1),("14","fighter","scailpants.dds",2),("15","fighter","scailarmor.dds",3),("16","fighter","mithrilboots.dds",4),("17","fighter",None,5),("18","fighter","mithrilpants.dds",6),("19","fighter","mithrilarmor.dds",7),("500","cleric","litanyboots.dds",9),("501","cleric",None,8),("502","cleric","litanypants.dds",10),("503","cleric","litanyarmor.dds",11),("504","cleric","blessboots.dds",13),("505","cleric",None,12),("506","cleric","blesspants.dds",14),("507","cleric","blessarmor.dds",15),("508","cleric","restoreboots.dds",53),("509","cleric",None,52),("510","cleric","restorepants.dds",54),("511","cleric","restorearmor.dds",55),("512","cleric","splintboots.dds",12),("513","cleric",None,13),("514","cleric","splintpants.dds",14),("515","cleric","splintarmor.dds",15),("516","cleric","sacredboots.dds",16),("517","cleric",None,17),("518","cleric","sacredpants.dds",18),("519","cleric","sacredarmor.dds",19)])

def armor_art():
    icons = {}
    second_atlas = lambda item: any(start <= int(item[0]) <= start+7 for start in (12,512,1012,1512))
    for atlas_name, selected in [('ItemEqu000', [x for x in ITEMS if not second_atlas(x)]), ('ItemEqu001', [x for x in ITEMS if second_atlas(x)])]:
      atlas_path = game.CLIENT / 'resmenu/Icon' / (atlas_name+'.dds')
      game.sources.add(atlas_path.relative_to(game.CLIENT).as_posix())
      with Image.open(atlas_path) as source:
        atlas = source.convert('RGBA')
        for item_id, class_id, texture, index in selected:
            if texture:
                folder = {"hunter":"Archer-m", "mage":"Mage-m", "fighter":"Fighter-m", "cleric":"Cleric-m"}[class_id]
                directory = game.CLIENT / "reschar" / folder
                matches = [p for p in directory.iterdir() if p.name.lower() == texture]
                if not matches: raise FileNotFoundError(texture)
                game.local_dds(matches[0])
            col, row = index % 8, index // 8
            icons[item_id] = png(atlas.crop((col*32,row*32,col*32+32,row*32+32)))
    return icons

# ItemViewInfo.shn: weapon LinkFile / MiniMonster IDs (index in 8x8 atlas).
def drop_icons():
    entries = {
        'life_ring': ('RngItem000', 1),
        'power_ring': ('RngItem000', 2),
        'life_amulet': ('NckItem000', 4),
        'staff': ('ItemEqu000', 44),
        'shortstaff': ('ItemEqu000',44),
        'longstaff': ('ItemEqu000',45),
        'magicstaff': ('ItemEqu000',46),
        'zeststaff': ('ItemEqu002',24),
        'powerwand': ('ItemEqu002',29),
        'powerstaff': ('ItemEqu002',25), 'spiritstaff': ('ItemEqu002',26),
        'spiritwand': ('ItemEqu002',30), 'fairywand': ('ItemEqu002',31),
        'roumenstaff': ('ItemEqu000',47),
        'shortbow': ('ItemEqu000', 40),
        'longbow': ('ItemEqu000', 41),
        'lightbow': ('ItemEqu000', 42),
        'battlebow': ('ItemEqu002', 49),
        'crossbow': ('ItemEqu002', 58),
        'closebow': ('ItemEqu002',16), 'zombiecrossbow': ('ItemEqu002',20),
        'heavycrossbow': ('ItemEqu002',21), 'goblinbow': ('ItemEqu002',17),
        'compositbow': ('ItemEqu002',18), 'torturercrossbow': ('ItemEqu002',22),
        'shortsword':('ItemEqu000',32), 'longsword':('ItemEqu000',33), 'broadsword':('ItemEqu000',34), 'roumensword':('ItemEqu000',35),
        'bridgesword':('ItemEqu002',37), 'cutlas':('ItemEqu002',38), 'edgedsword':('ItemEqu002',39), 'zombiesword':('ItemEqu002',37), 'goblinsword':('ItemEqu002',38), 'wardensword':('ItemEqu002',39),
        'shortmace':('ItemEqu000',37), 'longmace':('ItemEqu000',38), 'spikedclub':('ItemEqu000',36), 'roumenmace':('ItemEqu000',39),
        'stoutmace':('ItemEqu002',8), 'horsemansflail':('ItemEqu002',9), 'morningstar':('ItemEqu002',10), 'zombiemace':('ItemEqu002',8), 'goblinmace':('ItemEqu002',9), 'wardenmace':('ItemEqu002',10),
        'honeying': ('MiniMonster000', 1),
        'puppet': ('MiniMonster002', 52),
    }
    result = {}
    for item_id, (name, index) in entries.items():
        path = game.CLIENT / 'resmenu' / 'Icon' / (name + '.dds')
        game.sources.add(path.relative_to(game.CLIENT).as_posix())
        with Image.open(path) as image:
            atlas = image.convert('RGBA')
            col, row = index % 8, index // 8
            result[item_id] = png(atlas.crop((col*32,row*32,col*32+32,row*32+32)))
    return result

# Native skill view tables assign each rank an atlas cell and an RGB grade color.
def skill_art():
    import struct
    import re
    groups = {
        'power':('ActiveSkillView','MagicMissile'), 'fire':('ActiveSkillView','FireBolt'),
        'ice':('ActiveSkillView','IceBolt'), 'lightning':('ActiveSkillView','LightningBolt'),
        'aura':('ActiveSkillView','MagicBurst'), 'hunter_aimed':('ActiveSkillView','AimingShot'),
        'hunter_power':('ActiveSkillView','PowerShot'), 'hunter_poison':('ActiveSkillView','PuryImpact'),
        'hunter_bone':('ActiveSkillView','BoneArrow'), 'hunter_multi':('ActiveSkillView','MultiShot'),
        'hunter_aim':('ActiveSkillView','WindCharge'), 'hunter_protection':('ActiveSkillView','WolfClaw'),
        'hunter_bow':('PassiveSkillView','BowMastery'), 'hunter_crossbow':('PassiveSkillView','CBowMastery'),
        'hunter_dodge':('PassiveSkillView','DodgeMastery')
    }
    groups.update({key:('ActiveSkillView',prefix) for key,prefix in {
        'fighter_triple':'TripleHit','fighter_sever':'SeverBone','fighter_red':'RedSlash',
        'fighter_stun':'BattleBlow','fighter_taunt':'SnearKick','fighter_shout':'MoraleDecrease','cleric_wield':'Wield',
        'cleric_heal':'Heal','cleric_blessing':'Blessing','cleric_mental':'MentalShout'
    }.items()})
    result = {key:[] for key in groups}
    atlas_cache = {}
    for table in ('ActiveSkillView','PassiveSkillView'):
        path = game.CLIENT / 'ressystem' / (table+'.shn')
        game.sources.add(path.relative_to(game.CLIENT).as_posix())
        raw = bytearray(path.read_bytes()[36:])
        key = len(raw) & 255
        for i in range(len(raw)-1,-1,-1):
            raw[i] ^= key
            key = (((i & 15) + 85) ^ ((i * 11) & 255) ^ key ^ 170) & 255
        _, count, _, column_count = struct.unpack_from('<4I',raw)
        offset=16; columns=[]
        for _ in range(column_count):
            name=raw[offset:offset+48].split(b'\0')[0].decode('ascii')
            kind,size=struct.unpack_from('<Ii',raw,offset+48)
            columns.append((name,kind,size));offset+=56
        for _ in range(count):
            offset+=2; row={}
            for name,kind,size in columns:
                cell=raw[offset:offset+size];offset+=size
                if name: row[name]=cell.split(b'\0')[0].decode('latin1') if kind in (9,24) else int.from_bytes(cell,'little')
            for skill,(source,prefix) in groups.items():
                match=re.fullmatch(re.escape(prefix)+r'(\d\d)',row['InxName']) if source==table else None
                if not match: continue
                atlas_name=row['IconFile']; index=row.get('IconIndex',row.get('Icon'))
                if atlas_name not in atlas_cache:
                    atlas_path=game.CLIENT/'resmenu'/'Icon'/(atlas_name+'.dds')
                    game.sources.add(atlas_path.relative_to(game.CLIENT).as_posix())
                    with Image.open(atlas_path) as image: atlas_cache[atlas_name]=image.convert('RGBA')
                atlas=atlas_cache[atlas_name];col,rownum=index%8,index//8
                result[skill].append((int(match.group(1)),{'image':png(atlas.crop((col*32,rownum*32,col*32+32,rownum*32+32))), 'color':[row['R'],row['G'],row['B']]}))
    return {skill:[item for _,item in sorted(entries)] for skill,entries in result.items()}
