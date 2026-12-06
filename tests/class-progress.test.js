const {test}=require('node:test');
const assert=require('node:assert/strict');
const forge=require('../forge');
const {Run,Harbor,meleeUpgrades}=require('../game');

test('shadow progress remains independent and survives saving',()=>{
  const profile=forge.fresh();
  assert.equal(forge.clearShadow(profile,'hunter'),true);
  const restored=forge.restore(JSON.parse(JSON.stringify(profile)));
  assert.equal(forge.shadowClearedFor(restored,'hunter'),true);
  for(const id of ['mage','fighter','cleric'])assert.equal(forge.shadowClearedFor(restored,id),false);
  assert.equal(forge.clearShadow(restored,'invalid'),false);
});

test('old mage saves migrate without granting other classes progress',()=>{
  for(const saved of [{shadowCleared:true},{staffs:['roumenstaff']}]){
    const restored=forge.restore(saved);
    assert.equal(forge.shadowClearedFor(restored,'mage'),true);
    assert.equal(forge.shadowClearedFor(restored,'hunter'),false);
  }
});

test('old hunter mirror reward migrates without changing explicit class progress',()=>{
  const old=forge.restore({hunter:{bows:['shortbow','crossbow']}});
  assert.equal(forge.shadowClearedFor(old,'hunter'),true);assert.equal(forge.shadowClearedFor(old,'mage'),false);
  const explicit=forge.restore({hunter:{bows:['shortbow','crossbow']},shadowClearedByClass:{hunter:false}});
  assert.equal(forge.shadowClearedFor(explicit,'hunter'),false);
});

test('unlock all fills class-specific progress',()=>{
  const profile=forge.fresh();
  forge.unlockAll(profile);
  for(const id of ['mage','hunter','fighter','cleric'])assert.equal(forge.shadowClearedFor(profile,id),true);
});

test('hunter tier-two armor is obtainable in the matching areas and survives reload',()=>{
  const profile=forge.fresh();
  forge.clearShadow(profile,'hunter');
  for(const [area,ids] of [['moon',['1008','1009','1010','1011']],['goblin',['1012','1013','1014','1015']],['scaffold',['1016','1017','1018','1019']]]){
    const pending=[];
    for(let i=0;i<ids.length;i++){
      const drop=forge.armorDrop('hunter',area,profile.hunter.armorItems,pending,()=>0,0,false);
      assert(drop,`${area} must provide hunter armor`);
      assert(ids.includes(drop.id));
      pending.push(drop.id);
      assert.equal(forge.acquireArmor(profile,'hunter',drop.id),true);
      assert.equal(forge.equipArmor(profile,'hunter',drop.id),true);
    }
  }
  const restored=forge.restore(JSON.parse(JSON.stringify(profile)));
  assert.equal(restored.hunter.armorItems.length,12);
  assert.deepEqual(restored.hunter.equippedArmorSlots,{feet:'1016',head:'1017',legs:'1018',body:'1019'});
  assert.equal(forge.armorDefense(restored,'hunter'),32+37+44+56);
  assert.equal(restored.armorItems.length,0);
});

test('hunter boss weapons keep their own upgrades and correct weapon types',()=>{
  const profile=forge.fresh();forge.unlockAll(profile);
  for(const [area,common,rare] of [['moon','closebow','zombiecrossbow'],['goblin','heavycrossbow','goblinbow'],['scaffold','compositbow','torturercrossbow']]){
    assert.deepEqual(forge.bossWeaponDrops('hunter',area,300,()=>.1),[common]);
    assert.deepEqual(forge.bossWeaponDrops('hunter',area,300,()=>0),[common,rare]);
  }
  assert.equal(forge.weaponType('heavycrossbow'),'crossbow');
  assert.equal(forge.weaponType('goblinbow'),'bow');
  forge.selectBow(profile,'heavycrossbow');forge.materialBag(profile,2).Elrue=1;
  assert.equal(forge.enhance(profile,()=>.5,'hunter').after,1);
  forge.selectBow(profile,'compositbow');
  const restored=forge.restore(JSON.parse(JSON.stringify(profile)));
  assert.equal(restored.hunter.bow,'compositbow');
  forge.selectBow(restored,'heavycrossbow');assert.equal(restored.hunter.weapon,1);
  assert.equal(restored.weapon,0);
});

test('fighter and cleric keep class equipment, upgrades and jewelry separately',()=>{
  const profile=forge.fresh();forge.unlockAll(profile);
  for(const [cls,weapon,armor,jewelry] of [['fighter','edgedsword','17','life_ring'],['cleric','morningstar','517','power_ring']]){
    assert.equal(forge.selectMeleeWeapon(profile,cls,weapon),true);
    assert.equal(forge.equipArmor(profile,cls,armor),true);
    assert.equal(forge.toggleJewelry(profile,cls,jewelry),true);
    assert.equal(forge.enhanceWeapon(profile,weapon,()=>.5,cls).after,1);
    assert(forge.weaponBonus(profile,cls)>0);
  }
  const saved=forge.restore(JSON.parse(JSON.stringify(profile)));
  assert.equal(saved.fighter.selected,'edgedsword');assert.equal(saved.fighter.weapon,1);
  assert.equal(saved.cleric.selected,'morningstar');assert.equal(saved.cleric.weapon,1);
  assert.equal(saved.fighter.equippedArmorSlots.head,'17');assert.equal(saved.cleric.equippedArmorSlots.head,'517');
  assert.equal(saved.equippedJewelry.fighter.ring1,'life_ring');assert.equal(saved.equippedJewelry.cleric.ring2,'power_ring');
  assert.deepEqual(saved.equippedArmorSlots,{});
});

test('fighter and cleric receive two class-specific boss weapons per late map and qualify for the mine',()=>{
  for(const [cls,base,normal,rare] of [['fighter',0,['bridgesword','cutlas','edgedsword'],['zombiesword','goblinsword','wardensword']],['cleric',500,['stoutmace','horsemansflail','morningstar'],['zombiemace','goblinmace','wardenmace']]]){
    ['moon','goblin','scaffold'].forEach((area,i)=>{
      assert.deepEqual(forge.bossWeaponDrops(cls,area,300,()=>.1),[normal[i]]);
      assert.deepEqual(forge.bossWeaponDrops(cls,area,300,()=>0),[normal[i],rare[i]]);
    });
    const profile=forge.fresh();forge.unlockAll(profile);
    assert.match(forge.mineAccess(profile,cls),/\+6/);
    forge.selectMeleeWeapon(profile,cls,rare[2]);profile[cls].weapon=6;
    for(let i=16;i<20;i++){const id=String(base+i);forge.equipArmor(profile,cls,id);profile[cls].armorUpgrades[id]=6;}
    assert.equal(forge.mineAccess(profile,cls),'');
    delete profile[cls].armorUpgrades[String(base+17)];assert.match(forge.mineAccess(profile,cls),/\+6/);
  }
});

test('fighter and cleric deal close-range damage and use their own skills',()=>{
  for(const [cls,attack] of [['fighter','fighter_triple'],['cleric','cleric_wield']]){
    const nav=new Harbor({x:-10,y:-10,w:20,h:20,step:1,bits:Buffer.alloc(50).toString('base64'),spawn:{x:0,y:0}});
    const run=new Run(nav,()=>.9);run.start(0,0,0,cls);run.enemies=[];
    assert.equal(run.classId,cls);assert(meleeUpgrades[cls].some(x=>x.id===attack));
    const enemy={x:run.player.x+1,y:run.player.y,type:'slime',hp:200,maxHP:200,hit:0,id:1};
    run.enemies=[enemy];run.player[attack]=1;run.castMelee(0,[{e:enemy,dist:1}]);
    assert(enemy.hp<200);assert(run.damageMeter.totals[attack]>0);
    assert(run.spellClocks[attack]>0);
    run.xp=run.need;run.levelUp();assert(run.choices.every(choice=>choice.id.startsWith(cls+'_')));
  }
});

test('cleric heal respects maximum health and fighter stun expires',()=>{
  const nav=new Harbor({x:-10,y:-10,w:20,h:20,step:1,bits:Buffer.alloc(50).toString('base64'),spawn:{x:0,y:0}});
  const cleric=new Run(nav,()=>.9);cleric.start(0,0,0,'cleric');cleric.player.hp=cleric.player.maxHP-1;cleric.player.cleric_heal=1;cleric.castMelee(0,[]);assert.equal(cleric.player.hp,cleric.player.maxHP);
  const fighter=new Run(nav,()=>.9);fighter.start(0,0,0,'fighter');fighter.player.fighter_stun=1;
  const enemy={x:fighter.player.x+1,y:fighter.player.y,type:'slime',hp:200,maxHP:200,hit:0,id:1};fighter.castMelee(0,[{e:enemy,dist:1}]);assert.equal(enemy.stunnedUntil,fighter.time+5);
});

test('melee damage waits for the authored hit marker and skips a removed target',()=>{
  const nav=new Harbor({x:-10,y:-10,w:20,h:20,step:1,bits:Buffer.alloc(50).toString('base64'),spawn:{x:0,y:0}});
  for(const state of ['present','removed','out_of_range']){
    const run=new Run(nav,()=>.9);run.start(0,0,0,'fighter');run.player.fighter_triple=1;
    run.meleeClips={fighter:{skills:{fighter_triple:{duration:1,release:.4,castTime:.1}}}};
    const enemy={x:run.player.x+1,y:run.player.y,type:'slime',hp:200,maxHP:200,hit:0,id:1};run.enemies=[enemy];
    run.castMelee(0,[{e:enemy,dist:1}]);assert.equal(enemy.hp,200);
    run.spawnClock=999;run.attackClock=999;run.tick(.19);assert.equal(enemy.hp,200);
    if(state==='removed')run.enemies=[];
    if(state==='out_of_range')enemy.x=run.player.x+8;
    run.tick(.02);
    if(state!=='present')assert.equal(enemy.hp,200);else assert(enemy.hp<200);
  }
});

test('basic melee attacks also wait for their scaled hit marker',()=>{
  const nav=new Harbor({x:-10,y:-10,w:20,h:20,step:1,bits:Buffer.alloc(50).toString('base64'),spawn:{x:0,y:0}});
  for(const removed of [false,true]){
    const run=new Run(nav,()=>.9);run.start(0,0,0,'cleric');run.meleeClips={cleric:{duration:1,release:.4,skills:{}}};
    const enemy={x:run.player.x+1,y:run.player.y,type:'slime',hp:200,maxHP:200,hit:0,id:1};run.enemies=[enemy];run.spawnClock=999;run.attackClock=0;
    run.tick(.01);assert.equal(enemy.hp,200);run.tick(.27);assert.equal(enemy.hp,200);
    if(removed)run.enemies=[];
    run.tick(.02);if(removed)assert.equal(enemy.hp,200);else assert(enemy.hp<200);
  }
});

test('a queued winning melee hit cannot be followed by a loss in the same tick',()=>{
  const nav=new Harbor({x:-10,y:-10,w:20,h:20,step:1,bits:Buffer.alloc(50).toString('base64'),spawn:{x:0,y:0}});
  const run=new Run(nav,()=>.9);run.start();run.player.hp=1;run.player.inv=0;
  const boss={x:run.player.x+1,y:run.player.y,type:'kingslime',hp:1,maxHP:100,hit:0,id:2,seed:0};
  run.enemies=[{x:run.player.x,y:run.player.y,type:'slime',hp:100,maxHP:100,hit:0,id:1,seed:0},boss];run.boss=boss;run.bossOnly=true;
  run.spawnClock=999;run.attackClock=999;run.meleeActions=[{at:0,action:()=>run.hurt(boss,2)}];
  run.tick(.01);assert.equal(run.phase,'won');assert.equal(run.player.hp,1);
});

test('class set bonuses add targets and lightning pulses only to their matching attacks',()=>{
  for(const [cls,attack] of [['fighter','fighter_triple'],['cleric','cleric_wield'],['hunter','hunter_multi']]){
    const nav=new Harbor({x:-10,y:-10,w:20,h:20,step:1,bits:Buffer.alloc(50).toString('base64'),spawn:{x:0,y:0}});
    const run=new Run(nav,()=>.9);run.start(0,0,0,cls);run.enemies=[];
    const enemies=Array.from({length:17},(_,i)=>({x:run.player.x+1+(i%4)*.1,y:run.player.y+(i%3)*.1,type:'slime',hp:1000,maxHP:1000,hit:0,id:i+1}));
    run.enemies=enemies;run.player[attack]=1;const nearby=enemies.map(e=>({e,dist:1}));
    run.setJewelry({hp:0,damage:0,lightningJumps:true,lightningPulse:true});
    if(cls==='hunter'){
      run.castHunter(0,nearby);assert.equal(run.shots.length,17);run.spawnClock=999;run.attackClock=999;run.tick(.01);
      assert(enemies.every(e=>e.lightningPulse));
    }else{
      const expected=cls==="fighter"?17:3;
      run.castMelee(0,nearby);assert.equal(enemies.filter(e=>e.hp<1000).length,expected);assert.equal(enemies.filter(e=>e.lightningPulse).length,expected);
    }
  }
});
