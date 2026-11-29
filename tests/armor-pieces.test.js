const {test}=require('node:test'),assert=require('node:assert/strict'),forge=require('../forge.js');
test('original armor equips per slot, sums defense, persists and preserves legacy items',()=>{
  const p=forge.restore({armor:[8],equippedArmor:8,hunter:{armor:[12],equippedArmor:12}}),list=Object.values(forge.armorCatalog.items);
  assert.equal(forge.armorDefense(p,'mage'),forge.defense(8));
  for(const classId of ['mage','hunter']){
    const parts=['body','legs','feet'].map(slot=>list.find(a=>a.classId===classId&&a.slot===slot&&a.dropEligible));
    assert(parts.every(Boolean));
    for(const item of parts){assert(forge.acquireArmor(p,classId,item.id));assert(forge.equipArmor(p,classId,item.id));}
    assert.equal(forge.armorDefense(p,classId),parts.reduce((n,a)=>n+a.defense,0));
    assert.equal(forge.classGear(p,classId).equippedArmor,0);
    assert(!forge.equipArmor(p,classId,list.find(a=>a.classId!==classId).id));
    assert(forge.unequipArmor(p,classId,'feet'));
    assert.equal(forge.armorDefense(p,classId),parts[0].defense+parts[1].defense);
  }
  const loaded=forge.restore(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(loaded.armor,[8]);assert.deepEqual(loaded.hunter.armor,[12]);
  for(const id of ['mage','hunter']){assert.deepEqual(forge.classGear(loaded,id).equippedArmorSlots,forge.classGear(p,id).equippedArmorSlots);assert.equal(forge.armorDefense(loaded,id),forge.armorDefense(p,id));}
});
test('armor drops follow map sets and never repeat owned or pending pieces',()=>{
  for(const cls of ['mage','hunter'])for(const area of ['roumen','bay']){
    const owned=[],pending=[];for(let i=0;i<4;i++){const a=forge.armorDrop(cls,area,owned,pending,()=>0);assert(a);assert.equal(a.classId,cls);pending.push(a.id);}
    assert.equal(new Set(pending.map(id=>forge.armorCatalog.items[id].slot)).size,4);
    assert.equal(forge.armorDrop(cls,area,owned,pending,()=>0),null);
    assert(forge.acquireArmor(forge.fresh(),cls,pending[0]));
  }
  assert.equal(forge.armorDrop('mage','specialization',[],[],()=>0),null);
});
