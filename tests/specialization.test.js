const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run,Harbor}=require('../game');

function dungeon(){
  const w=20,h=20;
  const nav=new Harbor({x:0,y:0,w,h,step:1,bits:Buffer.alloc(Math.ceil(w*h/8)).toString('base64'),spawn:{x:2,y:2},goal:{x:16.5,y:16.5}});
  const run=new Run(nav,()=>.5);run.area='specialization';return run;
}
for(const classId of ['mage','hunter'])test(`specialization timer spawns ${classId} mirror and its defeat wins`,()=>{
  const run=dungeon();run.start(0,0,0,classId);
  assert.equal(run.enemies.length,0);
  run.spawnClock=999;run.tick(.05);assert.equal(run.boss,null);
  run.time=299.99;run.tick(.05);
  assert.equal(run.boss.type,'mirror');assert.equal(run.boss.classId,classId);
  run.hurt(run.boss,run.boss.hp);assert.equal(run.phase,'won');assert(run.events.includes('end'));
});
test('mirror can defeat the player and ordinary map has slime king encounter',()=>{
  const run=dungeon();run.start();run.spawnClock=999;run.time=299.99;run.tick(.05);
  run.player.x=run.boss.x+2;run.player.y=run.boss.y;run.player.hp=1;run.player.inv=0;run.boss.shotClock=0;run.tick(.05);assert.equal(run.phase,'lost');
  const normal=dungeon();normal.area='roumen';normal.start();normal.time=300;normal.tick(.01);assert.equal(normal.boss?.type,'kingslime');
});
