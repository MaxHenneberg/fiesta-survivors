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
    return {zone:index+1,target:[0,y0+8],bounds:[-12,y0,12,y0+21],exit:rect?[0,y0+22,0,1]:undefined,rect};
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
  assert.match(forge.mineAccess(profile,"hunter"),/Magier/);
  delete profile.armorUpgrades["1517"];
  assert.match(forge.mineAccess(profile,"mage"),/\+6/);
});

test("WarBL chambers contain a wave, two Citra battles, two intermissions, and a Foras rescue",()=>{
  const nav=chamberNav(),profile=forge.fresh(),run=new Run(nav,()=>0);
  run.area="mine";
  run.onEncounterReward=(_run,id)=>forge.awardBossJewelry(profile,id,()=>0);
  run.start();
  run.level=20;
  const tick=()=>run.tick(.025);
  const cross=index=>{Object.assign(run.player,nav.point(nav.nearest(...nav.rooms[index].target)));tick();};
  const clear=()=>{for(const enemy of run.enemies.filter(e=>e.hp>0))run.hurt(enemy,enemy.hp);};
  const waitForWave=()=>{
    run.dungeon.elapsed=balance.maps.mine.mob.wave_scaling[run.dungeon.stage].duration;
    tick();
  };
  assert.equal(run.dungeon.npcs.length,4);
  assert(nav.wall(nav.cell(0,22)));
  tick();
  assert(run.enemies.some(e=>e.type==="devilwarrior"));
  clear();waitForWave();
  assert.equal(run.dungeon.opened,1);
  assert(!nav.wall(nav.cell(0,22)));
  cross(1);
  assert.equal(run.boss.type,"icecitra");
  run.dungeon.nextAdd=run.time;
  tick();
  assert(run.enemies.some(e=>e.type==="icemurumuru"));
  run.announceBossSkill(run.boss,run.boss.skills[1]);
  run.resolveBossSkill(run.boss,run.boss.cast,balance.maps.mine.mob.icecitra);
  assert.equal(run.dungeon.hazards[0].kind,"ice");
  clear();tick();
  assert.deepEqual(profile.jewelry,["life_ring"]);
  assert.equal(run.phase,"playing");
  assert.equal(run.dungeon.hazards.length,0);
  assert.equal(run.dungeon.opened,2);
  cross(2);
  assert.equal(run.dungeon.stage,2);
  clear();waitForWave();
  assert.equal(run.dungeon.stage,3);
  assert.equal(run.dungeon.opened,2);
  clear();waitForWave();
  assert.equal(run.dungeon.npcs[0].type,"foraschief");
  assert.equal(run.enemies.filter(e=>e.hp>0&&e.type==="devilwarrior").length,4);
  clear();tick();
  assert.equal(run.dungeon.opened,3);
  cross(3);
  assert.equal(run.boss.type,"stormcitra");
  run.dungeon.nextAdd=run.time;
  tick();
  assert(run.enemies.some(e=>e.type==="stormmurumuru"));
  assert(run.enemies.some(e=>e.type==="devilwarrior"));
  run.announceBossSkill(run.boss,run.boss.skills[1]);
  run.resolveBossSkill(run.boss,run.boss.cast,balance.maps.mine.mob.stormcitra);
  assert.equal(run.dungeon.hazards[0].kind,"tornado");
  run.hurt(run.boss,run.boss.hp);
  assert.deepEqual(profile.jewelry,["life_ring","power_ring"]);
  assert.equal(run.phase,"won");
  assert.equal(run.dungeon.npcs[0].type,"foraschief");
});
