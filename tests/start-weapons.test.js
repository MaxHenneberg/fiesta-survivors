const {test}=require('node:test'),assert=require('node:assert/strict'),forge=require('../forge');

test('boss rewards match map and class regardless of player level',()=>{
  for(const [area,mage,hunter] of [['roumen','longstaff','longbow'],['bay','magicstaff','lightbow'],['specialization','roumenstaff','crossbow']]){
    assert.equal(forge.weaponDrop('mage',area),mage);assert.equal(forge.weaponDrop('hunter',area),hunter);
  }
});

test('each weapon keeps its own enhancement and preserves old profiles',()=>{
  const p=forge.restore({weapon:7,hunter:{weapon:4,bow:'longbow',bows:['longbow'],upgrades:{longbow:4,battlebow:6},armor:[]},materials:{Elrue:20}});
  assert.equal(p.staffUpgrades.shortstaff,7);assert.equal(p.hunter.upgrades.longbow,4);assert.equal(p.hunter.upgrades.battlebow,6);
  p.staffs.push('longstaff','magicstaff');p.hunter.bows.push('lightbow');
  forge.selectStaff(p,'longstaff');forge.enhance(p,()=>.5,'mage');forge.selectStaff(p,'magicstaff');assert.equal(p.weapon,0);
  forge.selectBow(p,'lightbow');forge.enhance(p,()=>.5,'hunter');
  const q=forge.restore(JSON.parse(JSON.stringify(p)));forge.selectStaff(q,'shortstaff');assert.equal(q.weapon,7);forge.selectStaff(q,'longstaff');assert.equal(q.weapon,1);
  forge.selectBow(q,'longbow');assert.equal(q.hunter.weapon,4);forge.selectBow(q,'lightbow');assert.equal(q.hunter.weapon,1);assert.equal(q.hunter.upgrades.battlebow,6);
});
