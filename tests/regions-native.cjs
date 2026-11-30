const test=require('node:test'),assert=require('node:assert/strict');
global.window={};require('../assets/roumen');const data=window.FIESTA_ASSETS,{Harbor}=require('../game');
test('native map pins, original projectiles and unobstructed northern Goblin Camp are exported',()=>{
 assert.deepEqual(data.worldmap.pins.goblin,{x:512,y:247});assert.deepEqual(data.worldmap.pins.scaffold,{x:606,y:477});
 assert.equal(data.actors.goblin.length,2);assert.equal(data.actors.goblinmage.length,3);
 assert(data.actors.karatempler.length>0);assert(!data.maps.scaffold.scene.some(p=>p.t==='lightball2.tga'));
 const nav=new Harbor(data.maps.goblin.nav);assert(nav.walkable.some(i=>nav.point(i).y>31));
 for(const [id,source] of [['enemy_goblinmage','GoblinMage_Attack1Sho'],['enemy_karatempler','KaraTempler_Attack1Sho']]){
  const clip=data.spellEffects[id].flight;assert.equal(clip.source,source);assert(clip.layers.length||clip.particles.length);
 }
});
