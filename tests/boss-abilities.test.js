const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Harbor,Run}=require('../game');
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
  ['moon','mage','zombieking','zombieDrain','zombieWave'],
  ['goblin','mage','goblinking','goblinQuake','goblinRage'],
  ['scaffold','mage','torturerking','torturerBlow','torturerSweep'],
  ['specialization','mage','mirror','fire','aura'],
  ['specialization','hunter','mirror','hunter_power','hunter_multi']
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
    assert.equal(run.bossTimer().phase,'warning');
    assert.equal(player.hp,10000,'boss skills cannot damage during their warning');
    const remaining=run.bossTimer().remaining;
    run.pause();
    run.tick(10);
    assert.equal(run.bossTimer().remaining,remaining);
    run.pause();
    advanceTo(run,cast.impact+.35);
    assert.equal(run.bossTimer().phase,'impact');
    assert(player.hp<10000,'standing in the indicated region takes damage');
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

test('Mara only summons during her advertised ability; copies are temporary and grant no victory or loot',()=>{
  const run=setup('bay');
  run.tick(.02);
  const boss=run.boss;
  Object.assign(boss,{x:0,y:0});
  Object.assign(run.player,{x:6,y:0,hp:10000,maxHP:10000});
  advanceTo(run,boss.nextCast+.001,{x:1,y:0});
  advanceTo(run,boss.cast.end+.01,{x:1,y:0});
  advanceTo(run,boss.nextCast+.001);
  assert.equal(boss.cast.skill.id,'maraMirror');
  assert.equal(run.enemies.length,1);
  advanceTo(run,boss.cast.impact+.001);
  const copies=run.enemies.filter(enemy=>enemy.copyUntil);
  assert.equal(copies.length,2);
  run.hurt(copies[0],copies[0].hp);
  assert.equal(run.kills,0);
  assert.equal(run.phase,'playing');
  assert.equal(run.gems.length,0);
  advanceTo(run,copies[1].copyUntil+.01);
  assert.equal(copies[1].hp,0);
});
