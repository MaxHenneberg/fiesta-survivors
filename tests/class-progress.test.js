const {test}=require('node:test');
const assert=require('node:assert/strict');
const forge=require('../forge');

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

test('unlock all fills class-specific progress',()=>{
  const profile=forge.fresh();
  forge.unlockAll(profile);
  for(const id of ['mage','hunter','fighter','cleric'])assert.equal(forge.shadowClearedFor(profile,id),true);
});

test('hunter tier-two armor is obtainable in the matching areas and survives reload',()=>{
  const profile=forge.fresh();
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
