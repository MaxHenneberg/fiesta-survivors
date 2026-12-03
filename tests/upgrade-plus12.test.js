const {test}=require('node:test'),assert=require('node:assert/strict');
const forge=require('../forge'),balance=require('../balancing');

test('weapons, armor and jewelry reach +12 and preserve it in a restored profile',()=>{
  assert.equal(forge.maxUpgrade,12);
  const p=forge.fresh();forge.unlockAll(p);
  const cases=[
    {key:'staff',read:q=>q.weapon,write:n=>{p.weapon=n;p.staffUpgrades[p.staff]=n},upgrade:r=>forge.enhanceWeapon(p,p.staff,r)},
    {key:'armor',read:q=>q.armorUpgrades['1506'],write:n=>{p.armorUpgrades['1506']=n},upgrade:r=>forge.enhanceArmor(p,'1506',r)},
    {key:'jewelry',read:q=>q.jewelryUpgrades.life_ring,write:n=>{p.jewelryUpgrades.life_ring=n},upgrade:r=>forge.enhanceJewelry(p,'life_ring',r)},
  ];
  for(const item of cases){
    item.write(10);
    const single=[0,.99];assert.equal(item.upgrade(()=>single.shift()).after,11,item.key);
    const next=[0,.99];assert.equal(item.upgrade(()=>next.shift()).after,12,item.key);
    assert.equal(item.read(forge.restore(JSON.parse(JSON.stringify(p)))),12,item.key);
    assert.equal(item.upgrade(()=>0),null,item.key);
    item.write(11);assert.equal(item.upgrade(()=>0).after,12,`${item.key}: double capped`);
    item.write(10);assert.equal(item.upgrade(()=>.99).after,10,`${item.key}: failed attempt`);
  }
  assert.equal(forge.stone(10),'Karis');assert.equal(forge.stone(11),'Karis');
  assert.equal(balance.player.enhancement.weapon_bonus_per_level.length,12);
});

test('configured failure can downgrade an item at +11',()=>{
  const p=forge.fresh();forge.unlockAll(p);p.weapon=11;p.staffUpgrades[p.staff]=11;
  const rolls=[.99,0];assert.equal(forge.enhanceWeapon(p,p.staff,()=>rolls.shift()).after,10);
});
