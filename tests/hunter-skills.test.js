const {test}=require('node:test'),assert=require('node:assert/strict');
const {Run,Harbor,hunterUpgrades}=require('../game');
global.window={};require('../assets/roumen');
function create(){const r=new Run(new Harbor(window.FIESTA_ASSETS.nav),()=>.5);r.start(4,2,0,'hunter');r.enemies=[];return r;}
test('hunter always chooses three distinct original skills and advances skill ranks',()=>{
  const r=create(),ids=new Set(hunterUpgrades.map(x=>x.id));
  assert.deepEqual([...ids].sort(),['hunter_aimed','hunter_power','hunter_poison','hunter_bone','hunter_multi','hunter_aim','hunter_protection'].sort());
  for(let i=0;i<19;i++){
    r.xp=r.need;r.levelUp();
    assert.equal(r.choices.length,3);
    assert.equal(new Set(r.choices.map(c=>c.id)).size,3);
    assert(r.choices.every(c=>ids.has(c.id)));
    assert(!r.choices.some(c=>c.id==='hunter_crossbow'));
    const selected=r.choices[0].id, before=r.ranks[selected]||0;
    r.choose(0);assert.equal(r.ranks[selected],before+1);
  }
});
test('weapon mastery applies only to the matching equipped weapon',()=>{
  const r=create();r.player.hunter_bow=2;r.player.hunter_crossbow=1;assert.equal(r.hunterDamage(),30);
  r.player.hunter_bow=3;assert.equal(r.hunterDamage(),34);
  r.weaponType='crossbow';assert.equal(r.hunterDamage(),27);
  r.player.hunter_crossbow=2;assert.equal(r.hunterDamage(),31);
});
test('hunter shots use weapon bonus and poison causes damage over time',()=>{
  const r=create(),p=r.player;Object.assign(p,{hunter_aimed:1,hunter_poison:1});
  const e={x:p.x+2,y:p.y,type:'slime',hp:200,maxHP:200,angle:0,hit:0,seed:2,id:100,charge:0,chargeClock:4};r.enemies=[e];
  r.castHunter(.1,[{e,dist:2}]);
  assert.equal(r.shots.find(x=>x.kind==='hunter_aimed').damage,r.weaponDamage()*require('../balancing').player.skills.hunter.aimed.weapon_modifier);
  assert.equal(p.cast.kind,'hunter_aimed');
  r.animateCast('hunter_arrow',e);assert.equal(p.cast.kind,'hunter_aimed');
  r.time=r.hunterCastUntil;r.castHunter(.1,[{e,dist:2}]);
  assert(r.shots.some(x=>x.kind==='hunter_poison'));
  r.spawnClock=100;r.attackClock=100;r.tick(.1);assert(e.hunterDots?.some(x=>x.kind==='hunter_poison'));
  const before=e.hp;r.tick(1.1);assert(e.hp<before);
});
test('hunter weapon pickup invokes hook without contaminating experience',()=>{
 const r=create();let found;r.onWeaponPickup=w=>found=w;r.gems.push({x:r.player.x,y:r.player.y,weapon:5,age:0});r.tick(.01);assert.equal(found,5);assert.equal(r.xp,0);
});

test('learned nature skills cast in combat with a cooldown',()=>{
  const r=create(),p=r.player,e={x:p.x+2,y:p.y,hp:90};
  p.hunter_aim=1;p.hunter_protection=1;
  r.castHunter(.1,[{e,dist:2}]);
  assert.equal(p.cast.kind,'hunter_aim');assert(p.hunter_aimUntil>r.time);
  r.time=r.hunterCastUntil;r.castHunter(.1,[{e,dist:2}]);
  assert.equal(p.cast.kind,'hunter_protection');assert(p.hunter_protectionUntil>r.time);
  assert.equal(r.shots.length,0);assert(r.spellClocks.hunter_protection>0);
});

test('Multischuss lands one rain of arrows at the marked spot for the entire group',()=>{
  const r=create(),p=r.player;
  r.hunterClips=window.FIESTA_ASSETS.hunterAttack.skills;
  p.hunter_multi=1;
  const enemies=[1,1.4,1.8].map((dx,i)=>({x:p.x+dx,y:p.y,type:'slime',hp:100,maxHP:100,angle:0,id:i+1,seed:0,hit:0}));
  r.enemies=enemies;r.spawnClock=100;r.attackClock=100;
  r.castHunter(.01,enemies.map(e=>({e,dist:1})));
  const impact=r.effects.find(e=>e.stage==='impact');
  assert(impact.delay>0 && impact.delay<r.shots[0].start);
  r.tick(.51);
  assert(enemies.every(e=>e.hp<100));
  assert.equal(r.effects.filter(e=>e.kind==='hunter_multi'&&e.stage==='impact').length,1);
});
