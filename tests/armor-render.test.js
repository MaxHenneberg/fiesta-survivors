const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../render.js');

test('each armor slot swaps the base mesh for the matching original armor mesh',()=>{
  const slots=['body','legs','feet'];
  const parts=slots.flatMap(armorSlot=>[0,2].map(armorSet=>({armorSlot,armorSet})));
  for(const classId of ['mage','hunter']){
    const renderer=Object.create(FiestaRenderer.prototype);
    renderer.actors={[classId]:parts};renderer.assets={};renderer.currentWeapon='shortstaff';renderer.armorLevel=0;
    for(const equipped of [{},{body:'1503'},{body:'1507',legs:'1506',feet:'1504'}]){
      renderer.armorEquipment=equipped;const drawn=[];renderer.drawMesh=part=>drawn.push(part);
      renderer.actor(classId,0,0,0,1,0,0,true,0,false);
      assert.equal(drawn.length,3);
      for(const slot of slots)assert.equal(drawn.find(part=>part.armorSlot===slot).armorSet,equipped[slot]?2:0);
    }
  }
});
