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
