const test=require('node:test'),assert=require('node:assert/strict');
const forge=require('../forge'),balance=require('../balancing'),{Run,Harbor}=require('../game');
for(const [area,armor,boss,pool,weapons] of [
  ['goblin',['1512','1513','1514','1515'],'goblinking',['goblin','goblinmage','werebear'],['powerstaff','spiritwand']],
  ['scaffold',['1516','1517','1518','1519'],'torturerking',['prisoner','torturer','karatempler'],['spiritstaff','fairywand']]
])test(area+' drops its own set and boss weapons',()=>{
 const profile=forge.fresh();forge.clearShadow(profile,'mage');for(const id of armor){const a=forge.armorDrop('mage',area,profile.armorItems,[],()=>0);assert.equal(a.id,id);assert(forge.acquireArmor(profile,'mage',id));assert(forge.equipArmor(profile,'mage',id));}
 assert.equal(forge.armorDrop('mage',area,profile.armorItems,[],()=>0),null);assert.equal(forge.armorDrop('hunter',area).classId,'hunter');
 assert.deepEqual(forge.bossWeaponDrops('mage',area,300,()=>0.1),[weapons[0]]);assert.deepEqual(forge.bossWeaponDrops('mage',area,300,()=>0.099),weapons);
 const m=balance.maps[area].mob;assert(m.wave_scaling.every(w=>w.duration===30));assert.equal(m.spawn.boss,boss);assert.deepEqual(m.spawn.pool.map(x=>x.mob),pool);
 const nav=new Harbor({x:-20,y:-20,w:40,h:40,step:1,bits:Buffer.alloc(200).toString('base64'),spawn:{x:0,y:0}}),r=new Run(nav,()=>.5);r.area=area;r.start();r.time=300;r.tick(.01);assert.equal(r.boss.type,boss);
});
test('rare goblin sceptre has the requested suffix',()=>assert.equal(forge.staffs.spiritwand.name,'Zepter des Geistes des Goblinkönigs'));
