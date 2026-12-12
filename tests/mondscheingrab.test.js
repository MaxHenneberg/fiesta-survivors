const test=require('node:test'),assert=require('node:assert/strict');
const forge=require('../forge'),balance=require('../balancing');
const {Run,Harbor}=require('../game');

test('mage progression recognizes the guaranteed mirror reward in existing profiles',()=>{
  assert.equal(forge.fresh().shadowCleared,false);
  assert.equal(forge.restore({hunter:{bows:['crossbow']}}).shadowCleared,false);
  assert.equal(forge.restore({staffs:['roumenstaff']}).shadowCleared,true);
  assert.equal(forge.restore({shadowCleared:true}).shadowCleared,true);
});

test('the Zombie King awards the tier-two staff and rolls the independent sceptre at 10%',()=>{
  const roll=n=>forge.bossWeaponDrops('mage','moon',300,()=>n);
  assert.deepEqual(roll(.1),['zeststaff']);
  assert.deepEqual(roll(.099),['zeststaff','powerwand']);
  assert.deepEqual(forge.bossWeaponDrops('hunter','moon',300,()=>0),['closebow','zombiecrossbow']);
  assert.equal(forge.staffs.powerwand.name,'Zepter der Macht des Zombiekönigs');
  for(const id of roll(0))assert.equal(forge.staffs[id].tier,2);
});

test('all four original Delight pieces can be collected, equipped and enhanced with tier-two loot',()=>{
  const profile=forge.fresh(),owned=profile.armorItems;
  forge.clearShadow(profile,"mage");
  const nav=new Harbor({x:0,y:0,w:16,h:16,step:1,bits:Buffer.alloc(32).toString('base64')});
  const run=new Run(nav);run.area='moon';run.start();run.collectMaterial('Elrue',2);
  forge.collect(profile,run.materials);
  assert.equal(profile.materials.Elrue,0);
  assert.equal(forge.materialBag(profile,2).Elrue,1);
  for(let i=0;i<4;i++){
    const item=forge.armorDrop('mage','moon',owned,[],()=>0);
    assert.equal(item.tier,2);
    assert(forge.acquireArmor(profile,'mage',item.id));
    assert(forge.equipArmor(profile,'mage',item.id));
  }
  assert.deepEqual(owned,['1508','1509','1510','1511']);
  assert.equal(forge.enhanceArmor(profile,'1511',()=>.99).after,1);
  assert.equal(forge.materialBag(profile,2).Elrue,0);
  assert.equal(forge.armorDrop('hunter','moon').classId,'hunter');
  const mob=balance.maps.moon.mob;
  assert.equal(mob[mob.spawn.boss].name,'Zombiekönig');
  assert.deepEqual(mob.spawn.pool.map(e=>e.mob),['flyingstaff','ghost','zombie']);
});
