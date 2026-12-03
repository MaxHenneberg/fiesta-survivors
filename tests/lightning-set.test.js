const {test}=require('node:test'),assert=require('node:assert/strict');
const config=require('../balancing'),forge=require('../forge'),{Run,Harbor}=require('../game');
function make(active=true,cls='mage'){
 const nav=new Harbor({x:-30,y:-30,w:60,h:60,step:1,bits:Buffer.alloc(450).toString('base64'),spawn:{x:0,y:0}}),run=new Run(nav,()=>.99);
 run.start(0,0,0,cls,'bow',{jewelry:{hp:0,damage:0,lightningSet:active}});run.enemies=[];run.spawnClock=999;run.attackClock=999;return run;
}
function add(run,n){const p=run.player;return Array.from({length:n},(_,i)=>({id:i+1,x:p.x+1+i*.3,y:p.y,type:'slime',hp:1000,maxHP:1000,hit:0,seed:i,angle:0,charge:0,chargeClock:999,stunnedUntil:100}));}
function cast(run,rank=1){run.player.lightning=rank;run.spellClocks.lightning=0;run.castSpells(0,run.enemies.map(e=>({e,dist:Math.hypot(e.x-run.player.x,e.y-run.player.y)})));run.spellClocks.lightning=999;}
test('full mage set adds exactly two jumps, including above the normal target cap',()=>{
 for(const rank of [1,10])for(const active of [false,true]){const r=make(active);r.enemies=add(r,9);cast(r,rank);const count=Math.min(config.player.skills.mage.lightning.max_targets,rank+1)+(active?config.jewelry.lightning_set.extra_jumps:0);assert.equal(r.enemies.filter(e=>e.hp<1000).length,count);assert.equal(r.enemies.filter(e=>e.lightningPulse).length,active?count:0);}
});
test('pulses use finite intervals, area, configured damage and original lightning impact without recursion',()=>{
 const r=make();r.enemies=add(r,5);cast(r);const p=config.jewelry.lightning_set,hit=r.skillDamage(config.player.skills.mage.lightning,1),direct=Math.round(hit),pulse=Math.round(hit*p.pulse_damage_modifier);
 assert.equal(r.enemies.filter(e=>e.lightningPulse).length,4);const prior=r.effects.filter(e=>e.type==='spell'&&e.kind==='lightning'&&e.stage==='impact').length;
 r.tick(p.pulse_interval+.01);assert.equal(r.enemies[4].lightningPulse,undefined);for(let i=0;i<5;i++)assert.equal(r.enemies[i].hp,1000-(i<4?direct:0)-4*pulse);assert.equal(r.effects.filter(e=>e.type==='spell'&&e.kind==='lightning'&&e.stage==='impact').length,prior+20);assert.equal(r.damageMeter.totals.lightning,4*direct+20*pulse);
 r.tick(p.pulse_interval);r.tick(p.pulse_interval);const hp=r.enemies.map(e=>e.hp);r.tick(p.pulse_interval);assert.deepEqual(r.enemies.map(e=>e.hp),hp);assert(r.enemies.every(e=>!e.lightningPulse));
});
test('pulse radius and walls limit hits, and removing the set cancels remaining pulses',()=>{
 const r=make(),p=r.player;r.enemies=add(r,2);r.enemies.push({id:9,x:p.x+10,y:p.y,type:'slime',hp:1000,maxHP:1000,hit:0,seed:1,angle:0,stunnedUntil:100});cast(r);const initial=r.enemies[2].hp;r.tick(1.01);assert.equal(r.enemies[2].hp,initial);assert(r.enemies.some(e=>e.lightningPulse));r.setJewelry({hp:0,damage:0,lightningSet:false});assert(r.enemies.every(e=>!e.lightningPulse));const hp=r.enemies.map(e=>e.hp);r.tick(1);assert.deepEqual(r.enemies.map(e=>e.hp),hp);
});
test('pulse damage does not cross a closed gate',()=>{
 const r=make();r.enemies=add(r,2);r.gateBetween=(from,to)=>from.id===1&&to.id===2;cast(r);assert.equal(r.enemies[1].hp,1000);r.tick(1.01);assert.equal(r.enemies[1].hp,1000);assert(r.enemies[0].hp<1000);
});
test('a defeated target never emits pulses and a large time step does not extend their duration',()=>{
 const r=make();r.enemies=add(r,2);const [defeated,survivor]=r.enemies;defeated.hp=1;cast(r);assert.equal(defeated.lightningPulse,undefined);assert(survivor.lightningPulse);const before=survivor.hp;r.tick(10);assert.equal(survivor.hp,before-3*Math.round(r.skillDamage(config.player.skills.mage.lightning,1)*config.jewelry.lightning_set.pulse_damage_modifier));assert.equal(defeated.lightningPulse,undefined);assert.equal(defeated.hp<=0,true);
});
test('set activates only for mage with all three pieces and preserves the existing fire cooldown',()=>{
 const p=forge.fresh();forge.unlockAll(p);for(const id of Object.keys(forge.jewelryItems()).slice(0,2))forge.toggleJewelry(p,'mage',id);assert.equal(forge.jewelryStats(p,'mage').lightningSet,false);forge.toggleJewelry(p,'mage','life_amulet');assert.equal(forge.jewelryStats(p,'mage').lightningSet,true);for(const id of Object.keys(forge.jewelryItems()))forge.toggleJewelry(p,'hunter',id);assert.equal(forge.jewelryStats(p,'hunter').lightningSet,false);
 const r=make();r.enemies=add(r,1);r.player.fire=1;r.castSpells(0,[{e:r.enemies[0],dist:1}]);assert.equal(r.spellClocks.fire,config.player.skills.mage.fire.cooldown);
});
