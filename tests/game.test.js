const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Harbor,Run}=require("../game");
Object.assign(require('../balancing'),structuredClone(require('./fixtures/game-balance.json')));
global.window={};
require("../assets/roumen");
const assets=window.FIESTA_ASSETS;

function create(seed=1){
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  return new Run(new Harbor(assets.nav),rng);
}
function pick(run){
  const priority=["aura","ice","fire","power","lightning"];
  run.choose(priority.map(id=>run.choices.findIndex(item=>item.id===id)).find(i=>i>=0));
}
test("converted Roumen meshes have valid indices, UVs, current materials and distinct KF poses",()=>{
  assert.deepEqual(Object.keys(assets.actors).sort(),[
    'mage','hunter','fighter','cleric','slime','kebing','bat','mushroom','kingslime','jokerking','youngRoumen','youngElderine','cloverGuard','diamondGuard','timeElf','timeLizard','ardni','heba',
    'devilwarrior','icemurumuru','stormmurumuru','icecitra','stormcitra','forasworker','foraschief','goblin','goblinmage','goblinking','werebear','prisoner','torturer','karatempler','zombie','ghost','flyingstaff','maracrew','marasailor','maraelite','mara','skeleton','skelarcher','skelknight','skelwarrior'
  ].sort());
  assert(assets.sources.includes("resmap/field/Rou/Rou.shmd"));
  assert(assets.sources.includes("resmap/field/Rou/rou_market.nif"));
  assert(assets.actors.heba.some(part=>new Set(part.frames.slice(10)).size>3));
  assert(assets.actors.ardni.some(part=>new Set(part.frames.slice(10)).size>3));
  assert(assets.sources.includes("reschar/JokerTrumpy/JokerTrumpy.nif"));
  assert(assets.maps.promotion.portraits.JokerTrumpy.startsWith("data:image/png;base64,"));
  const nativeHall=assets.maps.promotion.scene.filter(mesh=>mesh.nativeHall);
  assert(nativeHall.some(mesh=>mesh.nativeHall==="floor"&&mesh.t.endsWith("/trump-bg-t.dds")));
  const dice=assets.maps.promotion.nav.rouletteDice;
  for(let i=1;i<=6;i++){
    assert(nativeHall.some(mesh=>mesh.nativeHall==="die"+i&&mesh.t.endsWith("/dice.dds")));
    assert(assets.sources.includes(`reschar/Job2_GamOb_stick-up/Job2_GamOb_stick-up_Dummy02_move${i}.kf`));
    const clip=assets.spellEffects.promotionRoulette["move"+i];
    assert(clip.layers.some(layer=>layer.textures.some(texture=>texture.endsWith("/r-body.dds"))));
    assert(dice[i-1].x||dice[i-1].y);
    assert(dice[i-1].z > .5, "die center must sit above the native wheel base");
  }
  assert.equal(assets.spellEffects.promotionPortal.flight.source,"MapLinkGate3");
  for(const [name,folder] of [["youngRoumen","Job2_BraveR"],["youngElderine","Job2_YongE"]]){
    assert(assets.sources.includes("reschar/"+folder+"/"+folder+".nif"));
    assert(assets.enemyAttacks[name].count>1);
    assert(assets.actors[name].some(part=>new Set(part.frames.slice(-assets.enemyAttacks[name].count)).size>3));
  }
  assert(assets.bossAttacks.jokerFan.count>1&&assets.bossAttacks.jokerRing.count>1);
  assert.notEqual(assets.bossAttacks.jokerFan.start,assets.bossAttacks.jokerRing.start);
  const actors=Object.values(assets.actors).flat();
  for(const m of [...actors,...assets.scene]){
    const vertices=Buffer.from(m.p,"base64").length/12;
    const indices=Buffer.from(m.i,"base64");
    assert.equal(indices.length%6,0);
    for(let i=0;i<indices.length;i+=2)assert(indices.readUInt16LE(i)<vertices);
    assert.equal(Buffer.from(m.uv,"base64").length,vertices*8);
    assert.equal(Buffer.from(m.n,"base64").length,vertices*3);
    assert(assets.textures[m.t].startsWith("data:image/png;base64,"));
    if(m.frames)for(const frame of m.frames)assert.equal(Buffer.from(frame,"base64").length,vertices*6);
  }
  for(const parts of Object.values(assets.actors))assert(parts.some(m=>new Set(m.frames).size>=5));
});
test("the novice mage moves on the native walk mask, dashes, pauses and resumes",()=>{
  const r=create();r.start();const x=r.player.x;r.tick(.02,{x:1,y:0});assert(r.player.x>x);
  r.dash();assert(r.player.dash>0);const before=r.time;r.pause();r.tick(.1,{x:1,y:0});assert.equal(r.time,before);r.pause();
  for(let i=0;i<400;i++)r.tick(.02,{x:1,y:0});
  assert(r.nav.fits(r.player.x,r.player.y));assert(r.time>before);
});
test("the original male mage has novice clothing, a staff, head, hair and seated and moving poses",()=>{
  for(const id of ["noviceshirt.dds","novicepants.dds","noviceboots.dds","mage-m-face000.dds","elf-f-hair000.dds","shotstaff.dds"])
    assert(assets.actors.mage.some(m=>m.t===id));
  assert(assets.room.length>0);
  let next=22;
  for(const [kind,source] of Object.entries({bolt:"MagicMissile",fire:"FireBolt",ice:"IceBolt",lightning:"ChainLightning",aura:"MagicBurst"})){
    const clip=assets.spells[kind];
    assert(assets.sources.includes("reschar/Mage-m/Mag-m_Bip01_S_"+source+".kf"));
    assert.equal(clip.start,next);
    assert(clip.duration>0&&clip.count>=2);
    next+=clip.count;
    assert(assets.actors.mage.some(part=>new Set(part.frames.slice(clip.start,next)).size>=5));
  }
  for(const slot of assets.selectionClips.mage)for(const stage of ['idle','select','selected']){
    const clip=slot[stage];assert.equal(clip.start,next);assert(clip.count>=2);next+=clip.count;
  }
  assert(assets.actors.mage.every(m=>m.frames.length===next));
  assert(assets.actors.mage.some(m=>m.frames[0]!==m.frames[16]));
});
test("a moving mage starts the corresponding native gesture when a spell fires",()=>{
  for(const kind of Object.keys(assets.spells)){
    const run=create();
    run.start();
    const p=run.player;
    run.spawnClock=100;
    run.attackClock=kind==="bolt"?0:100;
    run.pulseClock=0;
    if(kind!=="bolt")p[kind]=1;
    const enemy=run.spawn("slime");
    assert(enemy);
    Object.assign(enemy,{x:p.x+2,y:p.y-1,hp:100});
    run.tick(.02,{x:1,y:0});
    assert.equal(p.move,true);
    assert.equal(p.cast.kind,kind);
    assert.equal(p.cast.start,run.time);
    assert(Number.isFinite(p.cast.angle));
    const effects=stage=>run.effects.filter(e=>e.type==="spell"&&e.kind===kind&&e.stage===stage);
    assert.equal(effects("cast").length,1);
    if(kind==="lightning")assert(effects("flight").length);
    else if(kind!=="aura")assert(run.shots.some(s=>s.kind===kind));
    for(let i=0;i<15;i++)run.tick(.02);
    assert(effects("impact").length);
    run.start();assert.equal(run.player.cast,undefined);
  }
});
test("the spell stages use their local NIF geometry, keyed materials and particle systems",()=>{
  const expected={
    bolt:["MagicMissileReady_CS","MagicMissileShot","MagicMissileDem"],
    fire:["FireBoltSw1_CS","FireBoltSho1","FireBoltLEA1"],
    ice:["IceBoltSw1_CS","IceBoltSho1","IceBoltLEA1"],
    lightning:["ChainLightningReady_CS","ChainLighteningSho","ChainLighteningDem"],
    aura:["MagicBurstReady",null,"MagicBurstDem"]
  };
  for(const [kind,names] of Object.entries(expected)){
    for(const [i,stage] of ["cast","flight","impact"].entries()){
      const clip=assets.spellEffects[kind][stage];
      if(!names[i]){assert.equal(clip,undefined);continue;}
      assert.equal(clip.source,names[i]);
      assert(assets.sources.includes("reseffect/"+names[i]+".nif"));
      assert(clip.duration>0&&clip.layers.length>0);
      for(const layer of clip.layers){
        assert.equal(layer.frames.length,clip.count);
        for(const image of layer.textures)assert(assets.textures[image]);
      }
      for(const emitter of clip.particles){
        assert.equal(emitter.frames.length,clip.count);
        assert(emitter.frames.some(frame=>frame.length));
        assert(assets.textures[emitter.t]);
      }
    }
  }
});
test("a moving player wins a full five-minute run through normal attacks, pickups, upgrades, waves and boss",()=>{
  const r=create();r.start(0,0,8);const seen=new Set();let firstKill=Infinity,firstUpgrade=Infinity;
  for(let i=0;i<18000;i++){
    while(r.phase==="upgrade"){
      firstUpgrade=Math.min(firstUpgrade,r.time);assert.equal(r.choices.length,3);
      const time=r.time;r.tick(.02);assert.equal(r.time,time);pick(r);
    }
    if(r.phase!=="playing")break;
    const a=r.time*1.4;r.tick(.02,{x:Math.cos(a),y:Math.sin(a)});
    if(r.kills>0)firstKill=Math.min(firstKill,r.time);
    for(const e of r.enemies)seen.add(e.type);
  }
  assert(firstKill<6);assert(firstUpgrade<18);assert.equal(r.phase,"won");
  assert(r.time>=300);assert(r.boss.hp<=0);assert.equal(r.wave,5);
  assert.deepEqual([...seen].sort(),["bat","kebing","kingslime","mushroom","slime"]);
});
test("contact damage can end a run and retry restores the initial state",()=>{
  const r=create(6);r.start();
  r.spawnClock=999;r.attackClock=999;r.player.hp=1;r.enemies=[{...r.player,type:"slime",hp:12,maxHP:12,seed:1,id:1,hit:0}];r.tick(.02);
  assert.equal(r.phase,"lost");assert.equal(r.player.hp,0);r.start();
  assert.equal(r.phase,"playing");assert.equal(r.player.hp,80);assert.equal(r.level,1);assert.equal(r.xp,0);
  assert.equal(r.kills,0);assert.equal(r.time,0);assert.equal(r.boss,null);
});
test("materials are collected in the level and a run's banked stones upgrade the next run's actual staff",()=>{
  const forge=require("../forge"),profile=forge.fresh(),r=create();r.start();
  const gem={x:r.player.x,y:r.player.y,material:"Elrue",age:0};r.gems.push(gem);r.tick(.02);
  assert.equal(r.materials.Elrue,1);forge.collect(profile,r.materials);const result=forge.enhance(profile,()=>.5);
  assert.equal(result.after,1);assert.equal(profile.materials.Elrue,0);assert.equal(forge.enhance(profile),null);
  const persisted=forge.restore(JSON.parse(JSON.stringify(profile)));r.start(forge.bonus(persisted.weapon));assert(r.player.power>16);
  profile.weapon=6;profile.materials.Xir=2;
  assert.equal(forge.enhance(profile,()=>0).after,8);assert.equal(profile.materials.Xir,1);
  profile.weapon=6;assert.equal(forge.enhance(profile,()=>0).after,8);
  profile.weapon=forge.maxUpgrade;assert.equal(forge.enhance(profile),null);
  assert.deepEqual([0,2,3,5,6,8,9].map(forge.stone),["Elrue","Elrue","Lix","Lix","Xir","Xir","Karis"]);
});
test("enhancement success and failure follow configured probabilities and preserve the maximum level",()=>{
  const forge=require("../forge");
  for(let level=0;level<forge.maxUpgrade;level++){
    const profile=forge.fresh(),stone=forge.stone(level);profile.weapon=level;profile.materials[stone]=1;
    const result=forge.enhance(profile,()=>.99);assert.equal(result.after,forge.success[level]>.99?level+1:level);
    assert.equal(profile.materials[stone],0);
    const doubled=forge.fresh();doubled.weapon=level;doubled.materials[stone]=1;
    assert.equal(forge.enhance(doubled,()=>0).after,Math.min(forge.maxUpgrade,level+2));
  }
});
test("experience and each upgrade material remain independently collectible",()=>{
  const r=create();r.start();
  for(const material of ["Elrue","Lix","Xir","Karis"])r.gems.push({x:r.player.x,y:r.player.y,material,age:0});
  r.gems.push({x:r.player.x,y:r.player.y,value:1,age:0});r.tick(.02);
  assert.deepEqual(r.materials,{Elrue:1,Lix:1,Xir:1,Karis:1});
  assert.equal(r.xp,1);assert.equal(r.gems.length,0);
});
test("the equipped enhancement level is retained for a run and replaced on retry",()=>{
  const r=create();r.start(4,3);assert.equal(r.weaponLevel,3);assert.equal(r.player.power,20);
  r.start(13,10);assert.equal(r.weaponLevel,10);assert.equal(r.player.power,29);
  r.start();assert.equal(r.weaponLevel,0);assert.equal(r.player.power,16);
});
test("enhanced staff increases damage of every spell and resets for the next run",()=>{
  const forge=require("../forge"),bonus=forge.bonus(10);
  function damage(kind,weaponBonus){
    const r=create();r.start(weaponBonus);r.enemies=[];r.spawnClock=100;r.attackClock=kind==="bolt"?0:100;
    r.pulseClock=kind==="aura"?0:100;
    if(kind!=="bolt")r.player[kind]=1;
    const enemy={x:r.player.x+1,y:r.player.y,type:"slime",hp:1000,maxHP:1000,angle:0,hit:0,seed:0,id:1};
    r.enemies.push(enemy);r.tick(.02);
    if(kind==="lightning"||kind==="aura")return 1000-enemy.hp;
    const shot=r.shots.find(s=>s.kind===kind);assert(shot);return shot.damage;
  }
  for(const kind of ["bolt","fire","ice","lightning","aura"]){
    const skill=require('../balancing').player.skills.mage, factor=kind==='bolt'?skill.power_weapon_modifier:skill[kind].weapon_modifier;
    const base=require('../balancing').player.weapon_power.shortstaff*factor, enhanced=(require('../balancing').player.weapon_power.shortstaff+bonus)*factor;
    assert.equal(damage(kind,bonus)-damage(kind,0),kind==='lightning'||kind==='aura'?Math.round(enhanced)-Math.round(base):enhanced-base,kind);
  }
  const r=create();r.start(bonus,10);r.start();assert.equal(r.weaponBonus,0);
});
test("all twenty mage levels have usable choices, learn distinct spells, and stop at the cap",()=>{
  const r=create();r.start();
  for(let level=2;level<=20;level++){
    r.xp=r.need;r.tick(.02);assert.equal(r.level,level);assert.equal(r.choices.length,3);
    const spell=r.choices.findIndex(c=>!r.ranks[c.id]);r.choose(spell>=0?spell:0);
  }
  for(const spell of ["fire","ice","lightning","aura"])assert(r.player[spell]>0);
  r.xp=r.need;r.tick(.02);assert.equal(r.level,20);assert.equal(r.phase,"playing");
});
test("armor drops are collectible, saved, and equipped defense reduces contact damage",()=>{
  const forge=require("../forge"),p=forge.fresh(),r=create();r.onArmor=n=>{if(!p.armor.includes(n))p.armor.push(n);};r.start();
  r.enemies=[];r.gems.push({x:r.player.x,y:r.player.y,armor:20,age:0});r.tick(.01);
  assert.deepEqual(p.armor,[20]);p.equippedArmor=20;
  const restored=forge.restore(JSON.parse(JSON.stringify(p)));assert.deepEqual(restored.armor,[20]);assert.equal(restored.equippedArmor,20);
  function hit(defense){const run=create();run.start(0,0,defense);run.enemies=[{...run.player,type:"slime",hp:12,maxHP:12,seed:1,id:1,hit:0}];run.spawnClock=999;run.attackClock=999;run.tick(.01);return 80-run.player.hp;}
  assert.equal(hit(0),3);assert.equal(hit(forge.defense(restored.equippedArmor)),1);
  assert.equal(forge.restore({armor:[-1,21,3,3],equippedArmor:20}).equippedArmor,0);
});

