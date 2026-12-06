const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Harbor,Run}=require('../game');
const forge=require('../forge');
const balance=require('../balancing');

const classes=[
  ['mage','Erzmagier','Beschwörer'],
  ['hunter','Fallensteller','Großwildjäger'],
  ['fighter','Highlander','Feldherr'],
  ['cleric','Kleriker','Hohepriester']
];
const serialized=profile=>forge.restore(JSON.parse(JSON.stringify(profile)));

test('each class can wear late-map armor and mine jewelry only after its own shadow victory',()=>{
  let profile=forge.fresh();
  for(const [id,title] of classes){
    const armor=['moon','goblin','scaffold'].flatMap(area=>Object.entries(balance.maps[area].loot)
      .filter(([,item])=>item.category==='armor'&&item.class===id).map(([itemId])=>itemId));
    const gear=forge.classGear(profile,id);
    const jewelry=Object.keys(forge.jewelryItems());
    assert.equal(armor.length,12);
    for(const item of jewelry)if(!profile.jewelry.includes(item))profile.jewelry.push(item);
    for(const item of armor){
      assert(forge.acquireArmor(profile,id,item));
      gear.armorUpgrades[item]=3;
      assert.equal(forge.equipArmor(profile,id,item),false);
      gear.equippedArmorSlots[forge.armorCatalog.items[item].slot]=item;
    }
    for(const item of jewelry){
      assert.equal(forge.toggleJewelry(profile,id,item),false);
      profile.equippedJewelry[id][forge.jewelryItems()[item].slot]=item;
    }
    assert.equal(forge.armorDefense(profile,id),0);
    assert.equal(forge.jewelryStats(profile,id).pieces,0);
    const migrated=serialized(profile),restoredGear=forge.classGear(migrated,id);
    assert.deepEqual(restoredGear.equippedArmorSlots,{});
    assert.deepEqual(migrated.equippedJewelry[id],{});
    assert.deepEqual(restoredGear.armorItems,armor);
    for(const item of armor)assert.equal(restoredGear.armorUpgrades[item],3);

    profile=migrated;
    assert.equal(forge.specialization(profile,id),0);
    assert.equal(forge.clearPromotion(profile,id),false);
    assert.equal(forge.clearShadow(profile,id),true);
    assert.equal(forge.classTitle(profile,id),title);
    for(const item of armor)assert(forge.equipArmor(profile,id,item));
    for(const item of jewelry)assert(forge.toggleJewelry(profile,id,item));
    assert(forge.armorDefense(profile,id)>0);
    assert.equal(forge.jewelryStats(profile,id).pieces,3);
  }
  profile=serialized(profile);
  for(const [id,title] of classes){
    assert.equal(forge.classTitle(profile,id),title);
    assert.equal(Object.keys(forge.classGear(profile,id).equippedArmorSlots).length,4);
    assert.equal(forge.jewelryStats(profile,id).pieces,3);
    assert.equal(forge.clearShadow(profile,id),false);
  }
});

test('legacy shadow progress and developer inventory enable the first, never the second specialization',()=>{
  const legacy=forge.restore({shadowCleared:true,hunter:{bows:['crossbow']}});
  assert.equal(forge.specialization(legacy,'mage'),1);
  assert.equal(forge.specialization(legacy,'hunter'),1);
  assert.equal(forge.specialization(legacy,'fighter'),0);
  assert.equal(forge.specialization(forge.restore({promotionClearedByClass:{cleric:true}}),'cleric'),0);
  const developer=forge.fresh();
  forge.unlockAll(developer);
  for(const [id] of classes)assert.equal(forge.specialization(serialized(developer),id),1);
});

function trial(classId,options){
  const nav=new Harbor({x:-16,y:-12,w:64,h:48,step:.5,bits:Buffer.alloc(384).toString('base64'),spawn:{x:0,y:0}});
  const run=new Run(nav,()=>.5);
  run.area='promotion';
  run.start(0,0,0,classId,'bow',options);
  return run;
}
function approach(run,target){
  for(let n=0;n<200;n++){
    const dx=target.x-run.player.x,dy=target.y-run.player.y;
    if(Math.hypot(dx,dy)<.12)return;
    run.tick(.02,{x:dx,y:dy});
  }
  assert.fail('Unable to approach quest target');
}
function pickJoker(run,failFirst){
  const state=run.promotion;
  approach(run,state.guide);
  assert.equal(state.phase,'roulette');
  if(failFirst){
    approach(run,state.emblems[(state.roll+1)%3]);
    assert.equal(state.phase,'guards');
    assert.equal(run.enemies.length,3);
    assert.equal(run.boss,null);
    for(const enemy of run.enemies)run.hurt(enemy,enemy.hp);
  }
  approach(run,{x:run.nav.point(run.nav.origin).x,y:run.nav.point(run.nav.origin).y});
  assert.equal(state.phase,'roulette');
  approach(run,state.emblems[state.roll]);
  assert.equal(state.phase,'joker');
  assert.equal(run.boss.type,'jokerking');
  assert.equal(run.boss.skills.length,2);
}
function startDefense(run){
  const state=run.promotion;
  run.hurt(run.boss,run.boss.hp);
  assert.equal(state.phase,'rally');
  assert.equal(run.phase,'playing','the Joker alone does not complete the run');
  approach(run,state.camp);
  assert.equal(state.phase,'defense');
  assert.equal(state.defenders.length,2);
  assert.equal(state.defenseWave,1);
}

for(const [id,first,second] of classes)test(id+' earns its second specialization only after the defense',()=>{
  const run=trial(id),profile=forge.fresh();
  forge.clearShadow(profile,id);
  run.onPromotionReward=current=>forge.clearPromotion(profile,current.classId);
  pickJoker(run,true);
  startDefense(run);
  assert.equal(forge.classTitle(profile,id),first);
  let largestWave=0;
  while(run.phase==='playing'&&run.time<90){
    for(const enemy of run.enemies)if(enemy.hp>0)run.hurt(enemy,enemy.hp);
    run.tick(.1);
    largestWave=Math.max(largestWave,run.promotion.defenseWave);
  }
  assert.equal(largestWave,balance.maps.promotion.mob.wave_scaling.length);
  assert.equal(run.phase,'won');
  assert(run.promotion.defenders.every(ally=>ally.hp>0));
  const loaded=serialized(profile);
  assert.equal(forge.classTitle(loaded,id),second);
  assert.equal(forge.clearPromotion(loaded,id),false);
  for(const [other] of classes)if(other!==id)assert.equal(forge.specialization(loaded,other),0);
});

test('abandoning, losing a defender and practicing the Joker give no promotion',()=>{
  const run=trial('mage'),profile=forge.fresh();
  forge.clearShadow(profile,'mage');
  run.onPromotionReward=()=>assert.fail('an incomplete quest granted a specialization');
  pickJoker(run,false);
  startDefense(run);
  approach(run,{x:0,y:-9});
  while(run.phase==='playing'&&run.time<80)run.tick(.1);
  assert.equal(run.phase,'lost');
  assert.match(run.promotion.fallen,/Roumen|Elderine/);
  run.reset();
  assert.equal(run.promotion,null);
  assert.equal(forge.specialization(profile,'mage'),1);

  const practice=trial('mage',{bossOnly:true});
  practice.onPromotionReward=run.onPromotionReward;
  assert.equal(practice.promotion,null);
  assert.equal(practice.level,20);
  practice.hurt(practice.boss,practice.boss.hp);
  assert.equal(practice.phase,'won');
  assert.equal(forge.specialization(profile,'mage'),1);
});
