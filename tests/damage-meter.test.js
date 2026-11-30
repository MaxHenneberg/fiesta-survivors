const test=require('node:test'),assert=require('node:assert/strict');
const {Run,Harbor}=require('../game');
function create(classId='mage'){
 const nav=new Harbor({x:-40,y:-40,w:80,h:80,step:1,bits:Buffer.alloc(800).toString('base64'),spawn:{x:0,y:0}});
 const run=new Run(nav,()=>.99);run.start(0,0,0,classId);run.enemies=[];run.spawnClock=999;run.attackClock=999;return run;
}
function enemy(run,x=1){return {x:run.player.x+x,y:run.player.y,type:'slime',hp:1000,maxHP:1000,angle:0,hit:0,seed:0,id:x,charge:0,chargeClock:999};}
test('direct, splash and damage over time are attributed once to the originating ability',()=>{
 const r=create(),a=enemy(r),b=enemy(r,1.2);r.enemies=[a,b];
 r.shots.push({x:a.x,y:a.y,oldX:a.x,oldY:a.y,target:a,life:1,start:0,kind:'fire',damage:20});r.tick(.01);
 assert.equal(r.damageMeter.totals.fire,(1000-a.hp)+(1000-b.hp));assert(r.damageMeter.totals.fire>20);
 const h=create('hunter'),e=enemy(h);h.enemies=[e];h.shots.push({x:e.x,y:e.y,oldX:e.x,oldY:e.y,target:e,life:1,start:0,kind:'hunter_poison',damage:20});h.tick(.01);
 const initial=h.damageMeter.totals.hunter_poison;assert.equal(initial,20);h.tick(1.1);assert.equal(h.damageMeter.totals.hunter_poison,1000-e.hp);assert(h.damageMeter.totals.hunter_poison>initial);
});
test('reset clears only meter totals and starts a new active-time interval',()=>{
 const r=create(),e=enemy(r);r.enemies=[e];r.hit(e,40,false,'bolt');r.time=10;const hp=e.hp;r.resetDamageMeter();
 assert.deepEqual(r.damageMeter,{startedAt:10,totals:{}});assert.equal(e.hp,hp);
 r.hit(e,20,false,'ice');assert.deepEqual(r.damageMeter.totals,{ice:20});r.phase='paused';r.tick(5);assert.equal(r.time,10);
 r.start();assert.deepEqual(r.damageMeter,{startedAt:0,totals:{}});
});
