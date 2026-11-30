const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Harbor,Run}=require('../game');
const separationForTest=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const balance=require('../balancing');

function setup(area,classId='mage'){
  const nav=new Harbor({x:-30,y:-30,w:60,h:60,step:1,bits:Buffer.alloc(450).toString('base64'),spawn:{x:0,y:0}});
  const run=new Run(nav,()=>.5);
  run.area=area;
  run.start(0,0,0,classId);
  run.enemies=[];
  run.attackClock=999;
  run.time=balance.maps[area].mob.wave_scaling.reduce((seconds,wave)=>seconds+wave.duration,0)-.02;
  return run;
}

function advanceTo(run,time,input){
  while(run.time<time-1e-6&&run.phase==='playing')run.tick(Math.min(.05,time-run.time),input);
}

const encounters=[
  ['roumen','mage','kingslime','slimeLeap','slimeWave'],
  ['bay','mage','mara','maraSlash','maraMirror'],
  ['moon','mage','zombieking','zombieDrain','zombieLights'],
  ['goblin','mage','goblinking','goblinQuake','goblinBanner'],
  ['scaffold','mage','torturerking','torturerChain','torturerBlow'],
  ['specialization','mage','mirror','mirrorEcho','mirrorEcho'],
  ['specialization','hunter','mirror','mirrorEcho','mirrorEcho']
];

for(const [area,cls,type,first,second] of encounters){
  test(area+'/'+cls+' stops wave spawns at the boss boundary and rotates advertised abilities',()=>{
    const run=setup(area,cls);
    const ordinary=run.spawn(balance.maps[area].mob.spawn.pool[0].mob,0,0,[-10,-10]);
    run.spawnClock=0;
    run.tick(.02);
    assert.deepEqual(run.enemies.map(enemy=>enemy.type),[ordinary.type,type]);
    assert.equal(run.bossTimer().skill.id,first);
    assert.equal(run.bossTimer().phase,'next');
    const boss=run.boss;
    const player=run.player;
    Object.assign(boss,{x:0,y:0});
    Object.assign(player,{x:4,y:0,hp:10000,maxHP:10000});
    run.time=boss.nextCast-.001;
    run.tick(.002);
    const cast=boss.cast;
    if(type==='zombieking'&&cast.cover){
      assert.equal(run.bossTimer().phase,'prepare');
      assert(separationForTest(cast.cover,player)>=3.9);
      assert.equal(boss.drain,undefined);
      advanceTo(run,cast.start+.01);
    }
    assert.equal(run.bossTimer().phase,'warning');
    assert.equal(player.hp,10000,'boss skills cannot damage during their warning');
    const remaining=run.bossTimer().remaining;
    run.pause();
    run.tick(10);
    assert.equal(run.bossTimer().remaining,remaining);
    run.pause();
    advanceTo(run,cast.impact+.35);
    assert.equal(run.bossTimer().phase,type==='zombieking'?'channel':'impact');
    if(first!=='torturerChain')assert(player.hp<10000,'standing on the hit area or keeping the tether takes damage');
    if(type==='zombieking')Object.assign(player,{x:20,y:12});
    advanceTo(run,cast.end+.01);
    assert.equal(run.bossTimer().phase,'next');
    assert.equal(run.bossTimer().skill.id,second);
    assert.deepEqual(run.enemies.map(enemy=>enemy.type),[ordinary.type,type]);
    run.hurt(boss,boss.hp);
    assert.equal(run.bossTimer(),null);
  });
}

test('moving out of the locked leap lane succeeds and the leap hits only as the boss reaches the target',()=>{
  let run=setup('roumen');
  run.tick(.02);
  let boss=run.boss;
  Object.assign(boss,{x:0,y:0});
  Object.assign(run.player,{x:4,y:0});
  run.time=boss.nextCast-.001;
  run.tick(.002);
  const cast=boss.cast,hp=run.player.hp;
  advanceTo(run,cast.impact+.02);
  assert.equal(run.player.hp,hp);
  advanceTo(run,cast.impact+.35);
  assert(run.player.hp<hp);

  run=setup('roumen');
  run.tick(.02);
  boss=run.boss;
  Object.assign(boss,{x:0,y:0});
  Object.assign(run.player,{x:4,y:0});
  run.time=boss.nextCast-.001;
  run.tick(.002);
  advanceTo(run,boss.cast.end-.001,{x:0,y:1});
  assert.equal(run.player.hp,run.player.maxHP);
  assert(boss.x>7.5);
});

function windup(run,id){
  const boss=run.boss;
  boss.skillIndex=boss.skills.findIndex(skill=>skill.id===id);
  boss.nextCast=run.time;
  boss.cast=null;
  run.tick(.002);
  assert.equal(boss.cast.skill.id,id);
  return boss.cast;
}

for(const outcome of ['correct','wrong','timeout']){
  test('Mara offers four reachable routes with an isolated '+outcome+' choice',()=>{
    const run=setup('bay');
    run.tick(.02);
    const boss=run.boss;
    const cast=windup(run,'maraMirror');
    assert(cast.maraClue);
    assert(!boss.maraPuzzle);
    assert(!run.bossTimer().skill.hint.includes(cast.maraClue.name));
    advanceTo(run,cast.impact+.002);
    const puzzle=boss.maraPuzzle;
    assert.equal(run.enemies.length,1);
    assert.equal(puzzle.copies.length,4);
    assert.equal(puzzle.copies[puzzle.correct].symbol,cast.maraClue.symbol);
    assert.equal(puzzle.copies[puzzle.correct].color,cast.maraClue.color);
    assert.equal(new Set(puzzle.copies.map(copy=>copy.color)).size,4);
    assert.equal(new Set(puzzle.copies.map(copy=>copy.symbol)).size,4);
    assert.equal(run.bossTimer().phase,'choice');
    assert(!puzzle.copies.some(copy=>run.bossTimer().skill.hint.includes(copy.name)));
    const hp=run.player.hp,bossHp=boss.hp;
    run.hurt(boss,boss.hp);
    assert.equal(boss.hp,bossHp);
    const {dx,dy}=puzzle.directions[0];
    run.movePlayer((dx-dy)*3,(dy+dx)*3);
    const px=run.player.x-puzzle.center.x,py=run.player.y-puzzle.center.y;
    assert(Math.min(Math.abs(px*dx+py*dy),Math.abs(px*dy-py*dx))<=puzzle.directions[0].width+.01,
      'diagonal motion slides along the boundary without entering a blocked corner');
    Object.assign(run.player,puzzle.center,{inv:99});
    if(outcome==='timeout')advanceTo(run,puzzle.until+.01);
    else {
      const index=outcome==='correct'?puzzle.correct:(puzzle.correct+1)%4;
      const copy=puzzle.copies[index];
      advanceTo(run,run.time+1,{x:copy.x-puzzle.center.x,y:copy.y-puzzle.center.y});
    }
    assert.equal(boss.maraPuzzle,null);
    assert.equal(run.kills,0);
    assert.equal(run.gems.length,0);
    if(outcome==='correct')assert.equal(run.player.hp,hp);
    else assert(run.player.hp<hp,'choice penalty bypasses temporary invulnerability');
    assert.equal(boss.stunnedUntil>run.time,outcome==='correct');
  });
}

test('the mirror remembers the ability and position at the player cast',()=>{
  const run=setup('specialization');
  run.tick(.02);
  const boss=run.boss;
  Object.assign(boss,{x:0,y:0});
  Object.assign(run.player,{x:4,y:0});
  run.animateCast('lightning',boss);
  Object.assign(run.player,{x:4,y:6});
  run.time=boss.nextCast-.001;
  run.tick(.002);
  assert.equal(boss.cast.skill.id,'lightning');
  assert.equal(boss.cast.shape.x,4);
  assert.equal(boss.cast.shape.y,0);
  run.animateCast('fire',boss);
  assert.equal(boss.cast.skill.id,'lightning');
  advanceTo(run,boss.cast.impact+.02);
  assert.equal(run.player.hp,run.player.maxHP);
});

test('zombie lights are interceptable and strengthen the next interruptible drain',()=>{
  const run=setup('moon');
  run.tick(.02);
  const boss=run.boss;
  Object.assign(boss,{x:0,y:0});
  Object.assign(run.player,{x:4,y:0,hp:10000,maxHP:10000});
  let cast=windup(run,'zombieLights');
  assert.equal(cast.lightSpawns.length,2);
  assert(!boss.lights?.length);
  advanceTo(run,cast.impact+.002);
  assert.equal(boss.lights.length,2);
  assert(boss.lights.every((light,i)=>separationForTest(light,cast.lightSpawns[i])<.01));
  Object.assign(run.player,boss.lights[0]);
  run.tick(.01);
  assert.equal(boss.lights.length,1);
  Object.assign(boss.lights[0],{x:boss.x+.3,y:boss.y});
  run.tick(.01);
  assert.equal(boss.drainPower,1);
  Object.assign(run.player,{x:boss.x+4,y:boss.y,inv:0});
  boss.hp-=100;
  const hp=boss.hp,pHp=run.player.hp;
  cast=windup(run,'zombieDrain');
  advanceTo(run,cast.impact+.35);
  assert(boss.hp>hp&&run.player.hp<pHp);
  assert.equal(boss.drain.power,1);
  Object.assign(run.player,{x:boss.x+12,y:boss.y});
  run.tick(.01);
  assert.equal(boss.drain,null);
});

test('only an unbroken standarte echoes the native Goblin quake',()=>{
  const run=setup('goblin');
  run.tick(.02);
  const boss=run.boss;
  Object.assign(boss,{x:0,y:0});
  Object.assign(run.player,{x:4,y:0,hp:9999,maxHP:9999});
  let cast=windup(run,'goblinBanner');
  advanceTo(run,cast.impact+.002);
  const banner=boss.banner;
  assert(banner);
  Object.assign(run.player,{x:boss.x-8,y:boss.y-8});
  for(let i=0;i<2;i++){
    cast=windup(run,'goblinQuake');
    advanceTo(run,cast.impact+.002);
    assert.equal(boss.echoImpact.shape.x,banner.x);
    advanceTo(run,boss.echoImpact.at+.002);
    assert.equal(boss.banner,banner,'the standarte survives every echo');
    assert.equal(boss.echoImpact,null);
  }
  Object.assign(run.player,banner);
  advanceTo(run,run.time+.65);
  assert.equal(boss.banner,banner);
  assert(banner.clearProgress>.45&&banner.clearProgress<.6);
  Object.assign(run.player,{x:banner.x+2,y:banner.y});
  run.tick(.02);
  assert.equal(banner.clearProgress,0);
  Object.assign(run.player,banner);
  advanceTo(run,run.time+1.3);
  assert.equal(boss.banner,null);
  cast=windup(run,'goblinQuake');
  advanceTo(run,cast.impact+.002);
  assert.equal(boss.echoImpact,null);
});

test('the Folterkönig gates block walking and luring his blow into a bolt breaks a gate',()=>{
  const run=setup('scaffold');
  run.tick(.02);
  const boss=run.boss;
  Object.assign(boss,{x:0,y:0});
  Object.assign(run.player,{x:4,y:0,hp:10000,maxHP:10000});
  let cast=windup(run,'torturerChain');
  assert.equal(boss.gates.length,2);
  const gate=boss.gates[0];
  Object.assign(run.player,{x:gate.x-1,y:gate.y});
  run.movePlayer(2,0);
  assert(run.player.x<gate.x);
  Object.assign(run.player,{x:gate.x-1,y:gate.y+gate.half+.5});
  run.movePlayer(2,0);
  assert(run.player.x>gate.x);
  Object.assign(boss,{x:gate.x-3,y:gate.y});
  Object.assign(run.player,{x:gate.x+2,y:gate.y});
  cast=windup(run,'torturerBlow');
  Object.assign(run.player,{y:gate.y+3});
  advanceTo(run,cast.impact+.002);
  assert.equal(boss.gates.length,1);
  assert(boss.stunnedUntil>run.time);
});
