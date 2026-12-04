const {test}=require("node:test");
const assert=require("node:assert/strict");
const forge=require("../forge");
const balance=require("../balancing");
const {Harbor,Run}=require("../game");

const ids=["life_ring","power_ring","life_amulet"];
const rolls=(...values)=>()=>values.shift();

test("both boss encounters have their own rare roll and award missing jewelry",()=>{
  const profile=forge.fresh();
  assert.equal(forge.awardBossJewelry(profile,"roumen",()=>assert.fail("unrelated boss rolled")),null);
  assert.equal(forge.awardBossJewelry(profile,"mine_first",()=>.05),null);
  assert.equal(forge.awardBossJewelry(profile,"mine_first",rolls(.049,0)),ids[0]);
  assert.equal(forge.awardBossJewelry(profile,"mine_final",rolls(.049,0)),ids[1]);
  assert.equal(forge.awardBossJewelry(profile,"mine_final",rolls(.049,0)),ids[2]);
  assert.equal(forge.awardBossJewelry(profile,"mine_first",()=>assert.fail("complete set rolled")),null);
  assert.deepEqual(profile.jewelry,ids);
});

test("jewelry uses only T2 stones and persists ranks and equipment for each class",()=>{
  const profile=forge.fresh();
  assert.equal(forge.toggleJewelry(profile,"mage",ids[0]),false);
  assert.equal(forge.enhanceJewelry(profile,ids[0]),null);
  profile.jewelry.push(...ids);
  profile.materials.Elrue=99;
  assert.equal(forge.enhanceJewelry(profile,ids[0]),null);
  forge.materialBag(profile,2).Elrue=3;
  for(const id of ids){
    assert.equal(forge.enhanceJewelry(profile,id,()=>.5).after,1);
    forge.toggleJewelry(profile,"mage",id);
    forge.toggleJewelry(profile,"hunter",id);
  }
  assert.equal(forge.materialBag(profile,2).Elrue,0);
  assert.equal(profile.materials.Elrue,99);
  const loaded=forge.restore(JSON.parse(JSON.stringify(profile)));
  assert.deepEqual(forge.jewelryStats(loaded,"mage"),{hp:70,damage:6,pieces:3,mageCooldown:.8});
  assert.deepEqual(forge.jewelryStats(loaded,"hunter"),{hp:70,damage:6,pieces:3,mageCooldown:.8});
  forge.toggleJewelry(loaded,"mage",ids[0]);
  assert.equal(forge.jewelryStats(loaded,"mage").mageCooldown,1);
  assert.equal(forge.jewelryStats(loaded,"mage").hp,40);
  assert.equal(forge.jewelryStats(loaded,"hunter").hp,70);
});

function startRun(jewelry){
  const nav=new Harbor({x:-30,y:-30,w:60,h:60,step:1,bits:Buffer.alloc(450).toString("base64"),spawn:{x:0,y:0}});
  const run=new Run(nav,()=>.9);
  run.area="roumen";
  run.start(0,0,0,"mage","bow",{jewelry});
  return run;
}

test("equipped jewelry increases run health, damage and the intended spell cooldown",()=>{
  const run=startRun({hp:60,damage:5,mageCooldown:.8});
  assert.equal(run.player.maxHP,balance.character[1].hp+60);
  assert.equal(run.player.hp,run.player.maxHP);
  const enemy={x:run.player.x,y:run.player.y,type:"slime",hp:200};
  run.hit(enemy,100,false,"power");
  assert.equal(enemy.hp,95);
  assert.equal(run.damageMeter.totals.power,105);
  run.player.fire=1;
  run.player.ice=1;
  run.castSpells(0,[{e:enemy}]);
  assert.equal(run.spellClocks.fire,balance.player.skills.mage.fire.cooldown*.8);
  assert.equal(run.spellClocks.ice,balance.player.skills.mage.ice.cooldown);
  run.xp=run.need;
  run.levelUp();
  assert.equal(run.player.maxHP,balance.character[2].hp+60);
});

test("hunter set bonus reduces only its indicated cooldowns",()=>{
  for(const [id,reduced] of [['hunter_power',true],['hunter_multi',true],['hunter_poison',false]]){
    const nav=new Harbor({x:-30,y:-30,w:60,h:60,step:1,bits:Buffer.alloc(450).toString('base64'),spawn:{x:0,y:0}});
    const run=new Run(nav,()=>.9);
    run.start(0,0,0,'hunter','bow',{jewelry:{hp:0,damage:0,mageCooldown:.8}});
    run.player[id]=1;
    run.castHunter(0,[{e:{x:1,y:0,hp:100},dist:1}]);
    assert.equal(run.spellClocks[id],balance.player.skills.hunter[id.slice(7)].cooldown*(reduced?.8:1));
  }
});

test("encounter reward hooks fire once per defeated tagged enemy without ending a non-final encounter",()=>{
  const run=startRun();
  const calls=[];
  run.onEncounterReward=(_run,id)=>calls.push(id);
  const first={x:0,y:0,type:"slime",hp:1,lootEncounter:"mine_first"};
  run.hurt(first,1);
  run.hurt(first,1);
  assert.equal(run.phase,"playing");
  const final={x:0,y:0,type:"kingslime",hp:1,lootEncounter:"mine_final"};
  run.hurt(final,1);
  assert.equal(run.phase,"won");
  assert.deepEqual(calls,["mine_first","mine_final"]);
});
