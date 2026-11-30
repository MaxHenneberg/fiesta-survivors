const {test}=require('node:test'),assert=require('node:assert/strict');
const config=require('../balancing'),{Run,Harbor}=require('../game');
Object.assign(config,structuredClone(require('./fixtures/game-balance.json')));
function run(){const w=80,h=80,r=new Run(new Harbor({x:-40,y:-40,w,h,step:1,bits:Buffer.alloc(w*h/8).toString('base64'),spawn:{x:0,y:0}}));r.area='roumen';r.start();r.enemies=[];return r;}
test('groups apply chance, weights, boss restriction and availability',()=>{
 const map=config.maps.roumen,original=map.loot,oldWave=structuredClone(map.mob.wave_scaling[0]);
 try{map.loot={_groups:{material:{base_chance:.5}},Elrue:{category:'material',group:'material',boss_only:false,base_chance:1},Lix:{category:'material',group:'material',boss_only:false,base_chance:3,available_after:10},Karis:{category:'material',group:'material',boss_only:true,base_chance:10}};
 const kill=(r,type='slime')=>r.hurt({type,hp:1,id:1,seed:0,x:0,y:0},1);
 let r=run();r.random=()=>.4;kill(r);assert.equal(r.gems[0].material,'Elrue');
 r=run();r.time=11;r.random=()=>.4;kill(r);assert.equal(r.gems[0].material,'Lix');
 r=run();r.time=11;r.random=()=>.6;kill(r);assert.equal(r.gems.length,0);
 r=run();r.time=11;let values=[.1,.99];r.random=()=>values.shift()??.99;kill(r,'kingslime');assert.equal(r.materials.Karis,1);
 map.mob.wave_scaling[0].loot_modifier_end=0;r=run();r.time=45;r.random=()=>0;kill(r);assert.equal(r.gems.length,0);
 }finally{map.loot=original;Object.assign(map.mob.wave_scaling[0],oldWave)}
});
