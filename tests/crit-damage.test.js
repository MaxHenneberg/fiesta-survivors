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
  assert.equal(Math.round(run.criticalChance(true)*100),25);
  let rolls=0;run.random=()=>{rolls++;return .2;};
  const enemy={hp:100,type:"slime",x:4,y:5};
  run.hit(enemy,20,true);run.hit(enemy,20,false);
  assert.equal(rolls,2);assert.equal(enemy.hp,50);
  assert.deepEqual(run.effects.map(e=>[e.amount,e.critical]),[[30,true],[20,false]]);
  enemy.hp=0;run.hit(enemy,20,true);assert.equal(rolls,2);
  run.reset();assert.equal(run.effects.length,0);
});
