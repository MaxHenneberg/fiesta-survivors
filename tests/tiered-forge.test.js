const test=require('node:test'),assert=require('node:assert/strict');
const forge=require('../forge'),config=require('../balancing');
test('enhancing an owned unequipped weapon preserves equipped gear and individual ranks',()=>{
 const p=forge.fresh();p.staffs.push('longstaff');p.staffUpgrades.longstaff=2;p.materials.Elrue=2;
 assert.equal(forge.enhanceWeapon(p,'magicstaff',()=>.5),null);
 assert.equal(forge.enhanceWeapon(p,'longstaff',()=>.5).after,3);
 assert.equal(p.staff,'shortstaff');assert.equal(p.weapon,0);assert.equal(p.staffUpgrades.longstaff,3);
 const restored=forge.restore(JSON.parse(JSON.stringify(p)));assert.equal(restored.staffUpgrades.longstaff,3);assert.equal(restored.staff,'shortstaff');
});
test('failure downgrades only on the conditional roll and consumes one matching stone',()=>{
 const rules=config.player.enhancement.tiers[1].weapon,old=structuredClone(rules),p=forge.fresh();try{
  rules.success_rate[4]=.4;rules.downgrade_rate[4]=.25;
  p.weapon=4;p.materials.Lix=3;let rolls=[.5,.26];let r=forge.enhance(p,()=>rolls.shift());assert.equal(r.after,4);
  rolls=[.5,.24];r=forge.enhance(p,()=>rolls.shift());assert.equal(r.after,3);assert.equal(p.materials.Lix,1);
  p.weapon=4;rolls=[.39,.99];r=forge.enhance(p,()=>rolls.shift());assert.equal(r.after,5);assert.equal(rolls.length,0);
 }finally{Object.assign(rules,old)}
});
test('tier and equipment type select independent configuration and inventories',()=>{
 const e=config.player.enhancement,p=forge.fresh(),weapon=forge.staffs.shortstaff,armor=forge.armorCatalog.items['1500'],previousRules=e.tiers[2],oldTier=weapon.tier,oldArmor=armor.tier;
 try{e.tiers[2]={weapon:{success_rate:Array(10).fill(1),downgrade_rate:Array(10).fill(0)},armor:{success_rate:Array(10).fill(0),downgrade_rate:Array(10).fill(1)}};weapon.tier=2;armor.tier=2;
 p.materials.Elrue=3;assert.equal(forge.enhance(p,()=>.5),null);forge.materialBag(p,2).Elrue=3;assert.equal(forge.enhance(p,()=>.5).after,1);assert.equal(p.materials.Elrue,3);
 assert.equal(forge.acquireArmor(p,'mage','1500'),true);p.armorUpgrades['1500']=1;assert.equal(forge.enhanceArmor(p,'1500',()=>.5).after,0);assert.equal(forge.enhanceArmor(p,'1500',()=>.5,'hunter'),null);
 const restored=forge.restore(JSON.parse(JSON.stringify(p)));assert.equal(restored.materialsByTier[2].Elrue,1);assert.equal(restored.armorUpgrades['1500'],0);assert.equal(forge.itemTier({}),1);
 }finally{e.tiers[2]=previousRules;if(oldTier===undefined)delete weapon.tier;else weapon.tier=oldTier;if(oldArmor===undefined)delete armor.tier;else armor.tier=oldArmor}
});
