const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Harbor,Run}=require("../game");
const balance=require("../balancing");
const forge=require("../forge");

function chamberNav(){
  const w=24,h=92,x=-12,y=0,zone=new Uint8Array(w*h),mask=Buffer.alloc(w*h/8);
  const rooms=Array.from({length:4},(_,index)=>{
    const y0=index*23;
    const rect=index<3?[-12,y0+21,12,y0+23]:undefined;
    return {zone:index+1,target:[0,y0+8],bounds:[-12,y0,12,y0+21],exit:rect?[0,y0+22,0,1]:undefined,
      rect,gate:rect?{duration:.5}:undefined,encounterRadius:index===2?10:undefined};
  });
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const i=row*w+col;
    if(col===0||col===w-1||row===0||row===h-1)mask[i>>3]|=1<<(i&7);
    else if(row%23<21)zone[i]=Math.floor(row/23)+1;
  }
  return new Harbor({w,h,x,y,step:1,bits:mask.toString("base64"),zones:Buffer.from(zone).toString("base64"),
    rooms,spawn:{x:0,y:8}});
}

test("Teufelsmine requires the Mage's equipped Schafottplatz gear at +6",()=>{
  const profile=forge.fresh();
  forge.unlockAll(profile);
  assert.match(forge.mineAccess(profile,"mage"),/Schafottplatz/);
  forge.selectStaff(profile,"fairywand");
  profile.weapon=6;
  for(const id of ["1516","1517","1518","1519"]){
    forge.equipArmor(profile,"mage",id);
    profile.armorUpgrades[id]=6;
  }
  assert.equal(forge.mineAccess(profile,"mage"),"");
  assert.match(forge.mineAccess(profile,"hunter"),/Räuberteile/);
  forge.selectBow(profile,"compositbow");profile.hunter.weapon=6;
  for(const id of ["1016","1017","1018","1019"]){forge.equipArmor(profile,"hunter",id);profile.hunter.armorUpgrades[id]=6;}
  assert.equal(forge.mineAccess(profile,"hunter"),"");
  delete profile.armorUpgrades["1517"];
  assert.match(forge.mineAccess(profile,"mage"),/\+6/);
});

test("WarBL chambers contain a wave, two Citra battles, two intermissions, and a Foras rescue",()=>{
  const nav=chamberNav(),profile=forge.fresh(),run=new Run(nav,()=>0);
  run.area="mine";
  run.onEncounterReward=(_run,id)=>forge.awardBossJewelry(profile,id,()=>0);
  run.start();
  run.level=20;
  run.player.inv=99999;
  const tick=(dt=.025)=>run.tick(dt);
  const cross=index=>{Object.assign(run.player,nav.point(nav.nearest(...nav.rooms[index].target)));tick();};
  const clear=()=>{for(const enemy of run.enemies.filter(e=>e.hp>0))run.hurt(enemy,enemy.hp);};
  const open=(index)=>{
    const i=nav.cell(...nav.rooms[index].exit);
    assert.equal(run.dungeon.doorMotion.index,index);
    const {target}=run.mineObjective();
    const approach=nav.cell(target.x,target.y);
    assert(nav.insideRoom(nav.rooms[index],target));
    assert(nav.pathFrom(approach).every(point=>nav.fits(point.x,point.y)));
    assert(nav.wall(i),"the frame in which the match is cleared keeps the gate solid");
    tick(.24);
    assert(nav.wall(i),"the gate stays solid partway up");
    tick(.27);
    assert(!nav.wall(i),"the original passage is open after the lift");
  };
  const waitForWave=()=>{
    run.dungeon.elapsed=balance.maps.mine.mob.wave_scaling[run.dungeon.stage].duration;
    tick();
  };
  assert.equal(run.dungeon.npcs.length,4);
  assert(nav.wall(nav.cell(0,22)));
  tick();
  assert(run.enemies.some(e=>e.type==="devilwarrior"));
  clear();waitForWave();open(0);
  assert.equal(run.dungeon.opened,1);
  tick(.11);
  assert.equal(run.mineObjective().text,"Zu Eis-Citra");
  const iceRoute=nav.pathFrom(nav.cell(...nav.rooms[1].target));
  assert(iceRoute.some(point=>point.y===22.5));
  assert(iceRoute.every(point=>nav.fits(point.x,point.y)));
  assert(!nav.wall(nav.cell(0,22)));
  cross(1);
  assert.equal(run.boss.type,"icecitra");
  run.dungeon.nextAdd=run.time;
  tick();
  assert(run.enemies.some(e=>e.type==="icemurumuru"));
  run.boss.hp=run.boss.maxHP*.5;
  run.announceBossSkill(run.boss,run.boss.skills[0]);
  assert.equal(run.boss.cast.skill.name,"Eismeteore");
  assert.equal(run.dungeon.followups.length,2);
  assert(run.dungeon.followups.every(impact=>!impact.sweep));
  tick(1.26);tick(.5);tick(.5);
  assert.equal(run.dungeon.hazards.filter(h=>h.kind==="ice").length,3);
  assert.equal(run.dungeon.hazards[0].kind,"ice");
  run.hurt(run.boss,run.boss.hp);
  assert.match(run.mineObjective().text,/Verbleibende Gegner/);
  clear();tick();open(1);
  assert.deepEqual(profile.jewelry,["life_ring"]);
  assert.equal(run.phase,"playing");
  assert.equal(run.dungeon.hazards.length,0);
  assert.equal(run.dungeon.opened,2);
  Object.assign(run.player,{x:0,y:48});tick();
  assert.equal(run.dungeon.stage,2);
  assert(run.dungeon.awaitingArena);
  assert.equal(run.dungeon.elapsed,0);
  assert.equal(run.enemies.filter(e=>e.hp>0).length,0,"no wave spawns on the ramp");
  cross(2);
  assert(!run.dungeon.awaitingArena);
  clear();waitForWave();
  assert.equal(run.dungeon.stage,3);
  assert.equal(run.dungeon.opened,2);
  clear();waitForWave();
  assert.equal(run.dungeon.npcs[0].type,"foraschief");
  assert.equal(run.enemies.filter(e=>e.hp>0&&e.type==="devilwarrior").length,4);
  assert.equal(run.mineObjective().guards.length,4);
  assert.equal(run.dungeon.doorMotion,null);
  Object.assign(run.player,{x:6.5,y:54.5});tick();
  clear();tick();
  assert.equal(run.dungeon.doorMotion,null);
  assert.match(run.mineObjective().text,/Geh zum Foras-Häuptling · 4\/4/);
  const chief=run.dungeon.npcs[0],wall=nav.cell(chief.x+1,chief.y);
  nav.blocked[wall>>3]|=1<<(wall&7);
  Object.assign(run.player,{x:chief.x+1.75,y:chief.y});tick();
  assert.equal(run.dungeon.doorMotion,null,"the chief must be reachable in sight");
  nav.blocked[wall>>3]&=~(1<<(wall&7));
  tick();
  assert.equal(run.dungeon.doorMotion?.index,2);
  assert.equal(run.events.filter(event=>event==="mine-rescue").length,1);
  open(2);
  assert.equal(run.dungeon.opened,3);
  cross(3);
  assert.equal(run.boss.type,"stormcitra");
  run.dungeon.nextAdd=run.time;
  tick();
  assert(run.enemies.some(e=>e.type==="stormmurumuru"));
  assert(run.enemies.some(e=>e.type==="devilwarrior"));
  const tuning=balance.maps.mine.mob;
  assert(tuning.stormcitra.base_hp>=tuning.icecitra.base_hp*1.5);
  assert(tuning.stormcitra.base_dmg>=tuning.icecitra.base_dmg*1.3);
  run.boss.hp=run.boss.maxHP*.5;
  run.announceBossSkill(run.boss,run.boss.skills[0]);
  assert.equal(run.boss.cast.skill.name,"Kreuztornados");
  assert.equal(run.dungeon.followups.length,2);
  assert(run.dungeon.followups.every(impact=>impact.sweep));
  tick(1.21);tick(.51);
  assert(run.dungeon.hazards.some(h=>h.kind==="tornado"&&h.sweep));
  run.boss.hp=run.boss.maxHP*.3;
  run.announceBossSkill(run.boss,run.boss.skills[1]);
  run.boss.cast.resolved=true;run.boss.cast.end=run.time-.01;
  run.updateBoss(run.boss,tuning.stormcitra,0);
  assert(run.boss.nextCast-run.time<run.boss.skills[run.boss.skillIndex].wait);
  assert.equal(run.dungeon.hazards[0].kind,"tornado");
  run.hurt(run.boss,run.boss.hp);
  assert.deepEqual(profile.jewelry,["life_ring","power_ring"]);
  assert.equal(run.phase,"won");
  assert.equal(run.dungeon.npcs[0].type,"foraschief");
});

test("The last Foras guard frees the chief immediately when the player is already nearby",()=>{
  const nav=chamberNav(),run=new Run(nav,()=>0);
  run.area="mine";run.start();
  Object.assign(run.dungeon,{room:2,stage:3,elapsed:balance.maps.mine.mob.wave_scaling[3].duration});
  nav.setDoors(2);run.enemies=[];
  const [x,y]=nav.rooms[2].target;
  Object.assign(run.player,{x,y});run.updateMine(0);
  const guards=run.enemies.filter(e=>e.mineGuard);
  assert.equal(guards.length,4);
  for(const guard of guards.slice(0,3))run.hurt(guard,guard.hp);
  assert.equal(run.dungeon.doorMotion,null);
  run.hurt(guards[3],guards[3].hp);
  assert.equal(run.dungeon.doorMotion?.index,2);
  run.updateMine(0);
  assert.equal(run.events.filter(event=>event==="mine-rescue").length,1);
});

test("The active tornado uses one hit radius rather than its larger landing radius",()=>{
  const nav=chamberNav(),run=new Run(nav,()=>.5);
  run.area="mine";run.start(0,6,222,"mage","staff",{bossOnly:true});
  const [x,y]=nav.rooms[3].target;
  run.mineImpact("stormCast",{type:"circle",x,y,radius:3.3});
  const hazard=run.dungeon.hazards[0],p=run.player;
  assert.equal(hazard.radius,1.2);
  assert.equal(run.effects.at(-1).radius,3.3);
  Object.assign(p,{x:x+hazard.radius-.01,y,inv:0});
  const hp=p.hp;
  run.time=hazard.next-.001;run.updateMine(0);
  assert.equal(p.hp,hp);
  Object.assign(p,{x:x+hazard.radius+.01});
  run.time=hazard.next;run.updateMine(0);
  assert.equal(p.hp,hp);
  Object.assign(p,{x:x+hazard.radius-.01});
  run.updateMine(0);
  assert(p.hp<hp);
});

test("WarBL bosses leave readable escape lanes and punish remaining in a marked area",()=>{
  for(const [room,type,pattern] of [[1,"icecitra","frost"],[3,"stormcitra","sectors"]]){
    const nav=chamberNav(),run=new Run(nav,()=>.5);
    run.area="mine";
    run.start(0,6,222,"mage","staff",{bossOnly:true});
    nav.setDoors(room);
    Object.assign(run.dungeon,{room,stage:room===1?1:4,followups:[{pattern:"old"}],hazards:[{kind:"ice"}]});
    run.boss=null;run.enemies=[];
    const [x,y]=nav.rooms[room].target,p=run.player;
    Object.assign(p,{x:x+6,y});
    run.startBoss(type,[x,y]);
    assert.deepEqual(run.dungeon.followups,[]);
    assert.deepEqual(run.dungeon.hazards,[]);
    const boss=run.boss,skill=boss.skills.find(s=>s.pattern===pattern);
    boss.hp=boss.maxHP*.5;
    run.announceBossSkill(boss,skill);
    const first=run.dungeon.followups.filter(impact=>impact.at===boss.cast.impact);
    const next=run.dungeon.followups.filter(impact=>impact.at>boss.cast.impact);
    const safe=room===1?{x,y}:{x,y:y+4};
    assert(first.some(impact=>run.shapeHits(impact.shape,p)));
    assert(first.every(impact=>!run.shapeHits(impact.shape,safe)));
    assert(next.some(impact=>run.shapeHits(impact.shape,safe)));
    assert(next.every(impact=>impact.at-boss.cast.impact>=1.05-.00001));
    const second=next.filter(impact=>impact.at===next[0].at);
    assert(second.every(impact=>!run.shapeHits(impact.shape,p)));
    const initial=p.hp;
    run.time=boss.cast.impact;
    run.updateMine(0);
    assert(initial-p.hp>=p.maxHP*(room===1?.14:.18));
    assert.equal(run.dungeon.hazards.length,0,"instant sector and ring bursts leave no hidden hazard");
  }
});
