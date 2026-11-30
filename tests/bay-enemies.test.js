const {test}=require('node:test'),assert=require('node:assert/strict');
const {Run,Harbor}=require('../game');
function make(area){const w=80,h=80;const nav=new Harbor({x:-40,y:-40,w,h,step:1,bits:Buffer.alloc(w*h/8).toString('base64'),spawn:{x:0,y:0}});const run=new Run(nav,Math.random);run.area=area;return run;}
test('Bucht starts with Mara pirates and uses only pirate waves and Mara boss',()=>{
  const run=make('bay');run.start();assert.equal(run.enemies.length,5);assert(run.enemies.every(e=>e.type==='maracrew'));
  for(const t of [20,70]){run.time=t;for(let i=0;i<30;i++){run.spawnClock=0;run.tick(.001);}}
  assert(run.enemies.every(e=>['maracrew','marasailor','maraelite'].includes(e.type)));
  run.enemies=[];run.time=300;run.tick(.001);assert.equal(run.boss.type,'mara');
  run.hurt(run.boss,run.boss.hp);assert.equal(run.phase,'won');
});
test('Roumen starts with slimes and ends with the slime king',()=>{
  const run=make('roumen');run.start();assert(run.enemies.every(e=>e.type==='slime'));
  run.time=300;run.tick(.001);assert.equal(run.boss.type,'kingslime');
});

test('initial spawns fall back to reachable cells when random sampling misses',()=>{
  const run=make('bay');run.random=()=>0;run.start();
  assert.equal(run.enemies.length,5);assert(run.enemies.every(e=>e.type==='maracrew'));
  assert(run.enemies.every(e=>run.nav.fits(e.x,e.y,.05)));
});
