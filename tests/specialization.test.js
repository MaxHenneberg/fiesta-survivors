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

test('native gates seal every exit, the fog advances inward, and blue guidance reaches the final room',()=>{
  global.window={};require('../assets/roumen');
  const map=window.FIESTA_ASSETS.maps.specialization,nav=new Harbor(map.nav);
  const run=new Run(nav);run.area='specialization';run.start();
  const center=i=>{const [a,b,c,d]=nav.rooms[i].bounds;return nav.nearest((a+c)/2,(b+d)/2);};
  for(let i=0;i<3;i++){
    const room=nav.rooms[i],next=center(i+1),gate=nav.cell(...room.exit.slice(0,2));
    nav.route(next);assert.equal(nav.distance[nav.cell(run.player.x,run.player.y)],-1);
    assert(nav.wall(gate));
    run.dungeon.elapsed=75;run.spawnClock=999;
    const enemy=run.spawn('skeleton',0,0,[run.player.x+2,run.player.y]);
    run.tick(.02);assert(nav.wall(gate),'surviving skeleton holds the gate');
    run.hurt(enemy,enemy.hp);run.tick(.02);
    assert.equal(nav.wall(gate),false);assert.equal(run.dungeon.crossing,true);
    nav.route(next);assert(nav.distance[nav.cell(run.player.x,run.player.y)]>0);
    const [left,bottom,right,top]=room.bounds,x=(left+right)/2,y=(bottom+top)/2;
    run.time+=4;
    assert(run.fogDistance(i,left+1,y)<0);assert(run.fogDistance(i,x,y)>0);
    Object.assign(run.player,{x:left+1,y});const hp=run.player.hp;run.updateDungeon(.5);
    assert(run.player.hp<hp);
    const trail=nav.passages[i];
    for(let j=1;j<trail.length;j++){
      const [ax,ay]=trail[j-1],[bx,by]=trail[j],n=Math.ceil(Math.hypot(bx-ax,by-ay)*4);
      for(let k=0;k<n;k++)assert(nav.fits(ax+(bx-ax)*k/n,ay+(by-ay)*k/n),'guidance must stay on walkable ground');
    }
    if(i===2){
      assert(run.enemies.some(e=>e.type==='skelwarrior'&&e.hp>0));
      Object.assign(run.player,{x:73,y:108.75});run.updateDungeon(1);
      assert.equal(run.dungeon.darkness,1);
    }
    Object.assign(run.player,nav.point(next));run.updateDungeon(.02);
    assert.equal(run.wave,i+2);run.enemies=[];run.gems=[];
  }
  run.dungeon.elapsed=75;run.tick(.02);assert.equal(run.boss.type,'mirror');
  run.start();assert.equal(run.dungeon.cleared.length,0);assert(nav.wall(nav.cell(...nav.rooms[0].exit.slice(0,2))));
});
