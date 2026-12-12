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
  const w=208,h=80,mask=Buffer.alloc(w*h/8);
  for(let i=0;i<w*h;i++){
    const x=-17+(i%w+.5)*.5,y=-20+(Math.floor(i/w)+.5)*.5;
    if(!(Math.abs(x)<13&&Math.abs(y)<13)&&!(((x-66)/15)**2+(y/15)**2<1))mask[i>>3]|=1<<(i&7);
  }
  const nav=new Harbor({x:-17,y:-20,w,h,step:.5,bits:mask.toString('base64'),spawn:{x:0,y:-7},grove:{x:66,y:-5}});
  const run=new Run(nav,()=>.5);
  run.area='promotion';
  run.start(0,0,0,classId,'bow',options);
  return run;
}
function approach(run,target,until=()=>false){
  for(let n=0;n<200;n++){
    const dx=target.x-run.player.x,dy=target.y-run.player.y;
    if(until()||Math.hypot(dx,dy)<.12)return;
    run.tick(.02,{x:dx,y:dy});
  }
  assert.fail('Unable to approach quest target');
}
function advance(run,seconds){
  for(let t=0;t<seconds;t+=.05)run.tick(.05);
}
function pickJoker(run,failFirst){
  const state=run.promotion;
  approach(run,state.wheel,()=>state.phase==='roulette');
  assert.equal(state.phase,'roulette');
  assert.doesNotMatch(run.promotionObjective(),/Rad steht auf|Feld [1-6]/);
  assert.equal(run.spinTimeWheel(),false);
  assert.equal(run.chooseTimeSector(-1),false);
  const choice=failFirst?0:3;
  assert.equal(run.chooseTimeSector(choice),true);
  assert.equal(run.spinTimeWheel(),true);
  const before=state.spin.progress;
  advance(run,.5);
  assert.equal(state.phase,'spin');
  assert(state.spin.progress>before);
  assert.equal(run.chooseTimeSector(3),false);
  advance(run,1.7);
  assert.equal(state.phase,'result');
  assert.match(run.promotionObjective(),/steht auf IV/);
  advance(run,1.1);
  if(failFirst){
    assert.equal(state.phase,'guards');
    assert.deepEqual(run.enemies.map(enemy=>enemy.type),['cloverGuard','cloverGuard','diamondGuard','diamondGuard']);
    assert.equal(run.boss,null);
    for(const enemy of run.enemies)run.hurt(enemy,enemy.hp);
    run.tick(.02);
    assert.equal(state.phase,'roulette');
    // Choosing another sector is legal and the charged wheel prevents a second detour.
    assert.equal(run.chooseTimeSector(5),true);
    assert.equal(run.spinTimeWheel(),true);
    advance(run,3.3);
    assert.equal(state.spin.result,5);
  }
  assert.equal(state.phase,'joker');
  assert.equal(run.boss.type,'jokerking');
  assert.equal(run.boss.skills.length,2);
}
function startDefense(run){
  const state=run.promotion;
  run.hurt(run.boss,run.boss.hp);
  assert.equal(state.phase,'portal');
  assert.equal(run.phase,'playing','the Joker alone does not complete the run');
  approach(run,state.portal,()=>state.phase==='rally');
  assert.equal(state.scene,'grove');
  assert(run.player.x>50,'the portal moves into the disconnected forest');
  assert(run.nav.distance[run.nav.origin]<0);
  assert.deepEqual(state.defenders.map(ally=>ally.type),['youngRoumen','youngElderine']);
  approach(run,state.camp,()=>state.phase==='defense');
  assert.equal(state.phase,'defense');
  assert.equal(state.defenders.length,2);
  assert.equal(state.defenseWave,1);
  assert(run.enemies.every(enemy=>run.nav.distance[run.nav.cell(enemy.x,enemy.y)]>=0));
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
  approach(run,{x:66,y:-11});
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

test('a fast clear advances after a short respite and finishes only after the last attacker',()=>{
  const run=trial('mage'),state=run.promotion;
  pickJoker(run,false);
  startDefense(run);
  const started=run.time,total=balance.maps.promotion.mob.wave_scaling.length;
  const clear=()=>{for(const enemy of run.enemies)if(enemy.hp>0)run.hurt(enemy,enemy.hp);};
  clear();run.tick(.02);
  assert.match(run.promotionObjective(),/Welle geschafft/);
  assert.equal(state.defenseWave,1);
  assert(run.waveProgress().secondsLeft>1&&run.waveProgress().secondsLeft<2);
  advance(run,1.15);
  assert.equal(state.defenseWave,1);
  advance(run,.30);
  assert.equal(state.defenseWave,2);
  while(state.defenseWave<total){clear();advance(run,1.50);}
  const final=run.enemies.find(enemy=>enemy.hp>0);
  for(const enemy of run.enemies)if(enemy!==final&&enemy.hp>0)run.hurt(enemy,enemy.hp);
  run.tick(.02);assert.equal(run.phase,'playing');
  run.hurt(final,final.hp);run.tick(.02);
  assert.equal(run.phase,'won');
  assert(run.time-started<8,'strong play skips the fixed wave durations');
});

test('stalled attackers receive one reinforcing pair from the next approaches',()=>{
  const run=trial('cleric'),state=run.promotion;
  pickJoker(run,false);
  startDefense(run);
  run.attackWithDefenders=()=>{};
  run.attackClock=999;
  run.player.inv=100;
  for(const defender of state.defenders)defender.hp=defender.maxHP=9999;
  for(const enemy of run.enemies)enemy.speed=0;
  const n=run.enemies.filter(enemy=>enemy.hp>0).length;
  const wait=balance.maps.promotion.mob.wave_scaling[0].duration;
  advance(run,wait+.20);
  assert.equal(state.defenseWave,1);
  assert.equal(state.respiteUntil,null);
  assert.equal(state.reinforced,true);
  assert.equal(run.enemies.filter(enemy=>enemy.hp>0).length,n+2);
  assert.notDeepEqual(run.defenseEntrances(1),run.defenseEntrances(2));
  advance(run,wait+.20);
  assert.equal(state.defenseWave,1);
  assert.equal(run.enemies.filter(enemy=>enemy.hp>0).length,n+2);
  assert.equal(run.phase,'playing');
});
