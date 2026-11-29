const {test}=require('node:test');
const assert=require('node:assert/strict');
const {System}=require('../pets');

test('random pet drops unlock once and persist on collection',()=>{
  let saves=0;const profile={pets:[],pet:null},system=new System(profile,()=>saves++);
  const values=[0,.1];const run={random:()=>values.shift(),gems:[],events:[]};
  system.drop(run,{x:1,y:2});assert.equal(run.gems[0].pet,'honeying');
  system.collect(run,run.gems[0]);system.collect(run,run.gems[0]);
  assert.deepEqual(profile.pets,['honeying']);assert.equal(saves,1);
});

test('equipped pet visibly fetches a drop and returns it to the player',()=>{
  const profile={pets:['honeying'],pet:'honeying'},system=new System(profile,()=>{});
  const gem={x:5,y:0,value:2},run={player:{x:0,y:0},gems:[gem]};
  system.start(run,'honeying');
  let held=false;
  for(let i=0;i<60;i++){
    system.tick(run,.05);
    if(run.pet.carrying){held=true;assert.equal(gem.x,run.pet.x);}
  }
  assert.ok(held);assert.ok(Math.hypot(gem.x,gem.y)<1);
  system.start(run,'puppet');assert.equal(run.pet,null);
});
