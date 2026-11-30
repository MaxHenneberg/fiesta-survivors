const {test}=require('node:test'),assert=require('node:assert/strict');
const config=require('../balancing'),{Run,Harbor}=require('../game');
function make(area,random){const w=80,h=80,nav=new Harbor({x:-40,y:-40,w,h,step:1,bits:Buffer.alloc(w*h/8).toString('base64'),spawn:{x:0,y:0}});const run=new Run(nav,random);run.area=area;run.start();run.enemies=[];run.attackClock=999;run.bossSent=true;run.spawned=[];run.spawn=type=>{run.spawned.push(type);return null};return run;}
for(const area of ['roumen','bay','specialization','moon'])test(`${area}: speed and relative weights control regular spawns`,()=>{const sp=config.maps[area].mob.spawn,old=structuredClone(sp);try{sp.initial_count=0;sp.interval_start=2;sp.interval_min=1;sp.interval_per_second=0;sp.boss_interval_modifier=1;sp.speed_multiplier=2;sp.pool=[{mob:'first',after:0,weight:1},{mob:'second',after:5,weight:3}];let value=.2;const run=make(area,()=>value);run.time=0;run.spawnClock=0;run.tick(.01);assert.equal(run.spawned.pop(),'first');assert.equal(run.spawnClock,1);run.time=6;run.spawnClock=0;run.tick(.01);assert.equal(run.spawned.pop(),'first');value=.3;run.spawnClock=0;run.tick(.01);assert.equal(run.spawned.pop(),'second');sp.pool[1].weight=0;run.spawnClock=0;run.tick(.01);assert.equal(run.spawned.pop(),'first');sp.pool[0].weight=0;run.spawnClock=0;run.tick(.01);assert.equal(run.spawned.length,0);sp.speed_multiplier=.5;run.spawnClock=0;run.tick(.01);assert.equal(run.spawnClock,4);}finally{Object.assign(sp,old)}});
test('wave settings combine with map speed and weights at transitions, including dungeon rooms',()=>{
 for(const area of ['roumen','bay','specialization','moon']){
  const mob=config.maps[area].mob,oldSpawn=structuredClone(mob.spawn),oldWaves=structuredClone(mob.wave_scaling);
  try{
   Object.assign(mob.spawn,{initial_count:0,interval_start:2,interval_per_second:0,interval_min:1,boss_interval_modifier:1,speed_multiplier:2,pool:[{mob:'first',after:0,weight:1},{mob:'second',after:0,weight:3}]});
   mob.wave_scaling[0].duration=10;mob.wave_scaling[0].spawn_speed_multiplier=1;mob.wave_scaling[0].spawn_rarity={first:1,second:1};
   mob.wave_scaling[1].spawn_speed_multiplier=2;mob.wave_scaling[1].spawn_rarity={first:2,second:1};
   const run=make(area,()=>.3);
   if(area==='specialization'){run.dungeon={room:0,elapsed:9.98,crossing:false};run.nav.rooms=[{},{},{},{}];run.updateDungeon=()=>{};run.time=9.98;}else run.time=9.98;
   run.spawnClock=0;run.tick(.01);assert.equal(run.spawned.pop(),'second');assert.equal(run.spawnClock,1);
   if(run.dungeon){run.dungeon.room=1;run.dungeon.elapsed=0;}else run.time=9.99;
   run.spawnClock=0;run.tick(.01);assert.equal(run.spawned.pop(),'first');assert.equal(run.spawnClock,.5);
   mob.wave_scaling[1].spawn_rarity={first:0,second:0};run.spawnClock=0;run.tick(.01);assert.equal(run.spawned.length,0);
  }finally{Object.assign(mob.spawn,oldSpawn);mob.wave_scaling=oldWaves;}
 }
});
