const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Harbor,Run}=require("../game");

function makeRun(){
  const nav=new Harbor({x:0,y:0,w:32,h:32,step:1,bits:Buffer.alloc(128).toString("base64"),spawn:{x:16,y:16}});
  return new Run(nav);
}
test("native weapon level adds percentage points independently of enhancement and class",()=>{
  const run=makeRun();
  for(const [cls,ids] of [["mage",["shortstaff","longstaff","magicstaff","roumenstaff"]],["hunter",["shortbow","longbow","lightbow","crossbow"]]]){
    run.start(0,8,0,cls);
    for(const [idx,expected] of [5,7,8,5].entries()){
      run.weaponId=ids[idx];
      assert.equal(Math.round(run.criticalChance()*100),expected);
      const mob={type:"slime",hp:100,x:0,y:0};
      run.random=()=>(expected-.001)/100;run.hit(mob,20);
      assert.equal(mob.hp,70);assert.equal(run.effects.at(-1).critical,true);
      run.random=()=>expected/100;run.hit(mob,20);
      assert.equal(mob.hp,50);assert.equal(run.effects.at(-1).amount,20);
    }
  }
});
test("Nature's Aim adds only its arrow bonus and each hit rolls once",()=>{
  const run=makeRun();run.start(0,0,0,"hunter");run.weaponId="longbow";run.player.hunter_aim=2;
  assert.equal(Math.round(run.criticalChance(true)*100),7);
  run.castHunter(.01,[{e:{hp:100,x:18,y:16},dist:2}]);
  assert.equal(run.player.cast.kind,"hunter_aim");
  assert.equal(Math.round(run.criticalChance(true)*100),25);
  let rolls=0;run.random=()=>{rolls++;return .2;};
  const enemy={hp:100,type:"slime",x:4,y:5};
  run.hit(enemy,20,true);run.hit(enemy,20,false);
  assert.equal(rolls,2);assert.equal(enemy.hp,50);
  assert.deepEqual(run.effects.filter(e=>e.type==="damage").map(e=>[e.amount,e.critical]),[[30,true],[20,false]]);
  run.time=run.player.hunter_aimUntil;assert.equal(Math.round(run.criticalChance(true)*100),7);
  enemy.hp=0;run.hit(enemy,20,true);assert.equal(rolls,2);
  run.reset();assert.equal(run.effects.length,0);
});
test("overlapping lifetimes reserve separate rows, even across four quick hits",()=>{
  const run=makeRun();run.start();run.random=()=>.9;
  const target={hp:9999,type:"slime",x:2,y:3};
  for(const damage of [20,30,1234,4])run.hit(target,damage);
  assert.deepEqual(run.effects.map(hit=>hit.lane),[0,1,2,3]);
  run.time+=1;run.hit(target,20);
  assert.equal(run.effects.at(-1).lane,0);
});
