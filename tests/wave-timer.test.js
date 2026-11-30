const test=require('node:test');
const assert=require('node:assert/strict');
const {Run,Harbor}=require('../game');
const balance=require('../balancing');

test('wave timer follows the active area durations, boundaries, pause and final overtime',()=>{
  const nav=new Harbor({x:0,y:0,w:8,h:8,step:1,bits:'AAAAAAAAAAA=',spawn:{x:1,y:1}});
  const run=new Run(nav);
  for(const [area,map] of Object.entries(balance.maps)){
    run.area=area;
    const waves=map.mob.wave_scaling;
    let elapsed=0;
    for(const [i,wave] of waves.entries()){
      run.time=elapsed;
      const progress=run.waveProgress();
      assert.equal(progress.index,i+1);
      assert.equal(progress.total,waves.length);
      assert.equal(progress.secondsLeft,wave.duration);
      run.time+=wave.duration-.125;
      assert.equal(Math.ceil(run.waveProgress().secondsLeft),1);
      elapsed+=wave.duration;
    }
    run.phase='paused';
    const before=run.waveProgress();
    run.tick(.1);
    assert.deepEqual(run.waveProgress(),before);
    for(const time of [elapsed,elapsed+600]){
      run.time=time;
      assert.equal(run.waveProgress().index,waves.length);
      assert.equal(run.waveProgress().secondsLeft,0);
    }
  }
});

test('boss spawns once at the end of the final configured wave in open areas',()=>{
  for(const area of ['roumen','bay']){
    const mob=balance.maps[area].mob, durations=mob.wave_scaling.map(w=>w.duration);
    try{
      mob.wave_scaling.forEach((wave,i)=>wave.duration=i+2);
      const total=mob.wave_scaling.reduce((sum,wave)=>sum+wave.duration,0);
      const nav=new Harbor({x:-40,y:-40,w:80,h:80,step:1,bits:Buffer.alloc(800).toString('base64'),spawn:{x:0,y:0}});
      const run=new Run(nav,()=>.5);run.area=area;run.start();run.enemies=[];run.spawnClock=999;run.attackClock=999;
      run.time=total-1;run.tick(.5);
      assert.equal(run.boss,null,area+' before the last wave ends');
      run.tick(.5);
      assert.equal(run.time,total);assert.equal(run.boss.type,mob.spawn.boss);
      assert.equal(run.events.filter(event=>event==='boss').length,1);
      const boss=run.boss;run.tick(.01);
      assert.equal(run.boss,boss);assert.equal(run.events.filter(event=>event==='boss').length,1);
    }finally{mob.wave_scaling.forEach((wave,i)=>wave.duration=durations[i]);}
  }
});
