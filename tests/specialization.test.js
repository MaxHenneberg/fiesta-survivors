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
  run.player.x=run.boss.x+2;run.player.y=run.boss.y;run.player.hp=1;run.player.inv=0;
  run.tick(run.boss.nextCast-run.time+.01);
  assert.equal(run.phase,'playing','the mirror warns before dealing damage');
  run.tick(run.boss.cast.impact-run.time+.01);
  assert.equal(run.phase,'lost');
  const normal=dungeon();normal.area='roumen';normal.start();normal.time=300;normal.tick(.01);assert.equal(normal.boss?.type,'kingslime');
});

test('gates require surviving the wave and clearing its enemies, the next room starts on entry',()=>{
  const w=42,h=10,step=1,mask=Buffer.alloc(Math.ceil(w*h/8),255);
  const bounds=[[1,1,9,9],[12,1,20,9],[23,1,31,9],[34,1,41,9]];
  const rooms=bounds.map((box,i)=>({bounds:box,...(i<3?{exit:[box[2]+.5,5,1,0]}:{})}));
  for(let y=1;y<9;y++)for(let x=1;x<41;x++){
    if(y!==5&&!rooms.some(room=>x>=room.bounds[0]&&x<room.bounds[2]))continue;
    const n=y*w+x;mask[n>>3]&=~(1<<(n&7));
  }
  const nav=new Harbor({x:0,y:0,w,h,step,rooms,bits:mask.toString('base64'),spawn:{x:4,y:5}});
  const run=new Run(nav);run.area='specialization';run.start();run.spawnClock=999;
  const gate=nav.cell(...rooms[0].exit.slice(0,2)),goal=nav.cell(16,5);
  nav.route(goal);assert.equal(nav.distance[nav.origin],-1);
  const enemy=run.spawn('skeleton',0,0,[2.5,5.5]);run.dungeon.elapsed=75;
  run.tick(.01);assert(nav.wall(gate));
  run.hurt(enemy,enemy.hp);run.tick(.01);assert.equal(nav.wall(gate),false);
  nav.route(goal);assert(nav.distance[nav.origin]>0);
  assert(run.dungeon.crossing);run.time+=4;
  assert(run.fogDistance(0,1.5,5)<0);
  Object.assign(run.player,nav.point(goal));run.updateDungeon(.05);
  assert.equal(run.wave,2);assert.equal(run.dungeon.elapsed,0);
  run.start();assert(nav.wall(gate));assert.equal(run.dungeon.cleared.length,0);
});
