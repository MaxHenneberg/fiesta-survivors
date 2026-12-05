const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Run,Harbor}=require('../game');
const balance=require('../balancing');

function setup(cls,bonus=0,defense=0){
  const nav=new Harbor({x:-30,y:-30,w:60,h:60,step:1,bits:Buffer.alloc(450).toString('base64'),spawn:{x:0,y:0}});
  const r=new Run(nav,()=>.95);r.start(bonus,0,defense,cls);r.enemies=[];r.spawnClock=r.attackClock=999;
  return r;
}
function foe(r,d=1){
  const p=r.player,e=r.spawn('slime',0,0,[p.x+d,p.y]);
  e.hp=e.maxHP=2000;e.stunnedUntil=100;return e;
}
test('fighter learns the radial shout at 20, independently of its final reward, including boss practice',()=>{
  const r=setup('fighter');
  for(let level=2;level<=20;level++){
    r.xp=r.need;r.levelUp();assert.equal(r.level,level);
    assert(r.choices.every(c=>c.id!=='fighter_shout'));assert.equal(r.player.fighter_shout,Number(level===20));r.choose(0);
  }
  assert.equal(r.ranks.fighter_shout,1);
  r.start(0,0,0,'fighter','sword',{bossOnly:true});assert.equal(r.ranks.fighter_shout,1);
});
test('shout reaches outside melee, respects its radius, target cap and attack debuff',()=>{
  const r=setup('fighter');r.player.fighter_shout=1;
  const targets=Array.from({length:11},(_,i)=>foe(r,2.4+i*.4)),outside=foe(r,8.5);
  r.castMelee(.02,targets.map(e=>({e,dist:e.x-r.player.x})));
  assert(targets.slice(0,10).every(e=>e.hp===2000-Math.round(1.5*r.weaponDamage())&&e.demoralizedUntil===5));
  assert.equal(targets[10].hp,2000);assert.equal(outside.hp,2000);
  r.player.inv=0;let hp=r.player.hp;r.damagePlayer(10,false,0,false,targets[0]);assert.equal(hp-r.player.hp,8);
  r.time=5;r.player.inv=0;hp=r.player.hp;r.damagePlayer(10,false,0,false,targets[0]);assert.equal(hp-r.player.hp,10);
});
test('Dreifachschlag restores actual main-target HP removed, with no overkill healing or overheal',()=>{
  for(const missing of [20,.4,0]){
    const r=setup('fighter');r.player.fighter_triple=1;r.player.hp-=missing;
    const e=foe(r);e.hp=4;const hp=r.player.hp;r.castMelee(0,[{e,dist:1}]);
    assert.equal(r.player.hp,Math.min(r.player.maxHP,hp+.8));assert.equal(r.effects.some(f=>f.type==='heal'),missing>0);
  }
});
test('blessing pulses scale with weapon and rank, ignore defense, and stop on expiry',()=>{
  for(const [weapon,defense,rank] of [[0,0,1],[30,0,1],[0,30,1],[0,0,3]]){
    const r=setup('cleric',weapon,defense);r.player.cleric_blessing=rank;const e=foe(r,2.5),outside=foe(r,4);
    r.tick(.02);
    const expected=Math.round(.5*r.weaponDamage()*(1+.2*(rank-1))*1.15);
    assert.equal(r.damageMeter.totals.cleric_blessing,expected);
    assert.equal(e.hp,2000-expected);assert.equal(outside.hp,2000);
    r.tick(1.9);assert.equal(e.hp,2000-expected);
    r.tick(.11);assert.equal(e.hp,2000-2*expected);
    r.player.cleric_blessingUntil=r.time;r.player.blessingPulseAt=r.time;
    r.tick(.02);assert.equal(e.hp,2000-2*expected);
  }
});
test('thorns use live defense and weapon independently and only respond to damaging attacks',()=>{
  for(const [bonus,defense] of [[0,0],[40,0],[0,40],[40,40]]){
    const r=setup('cleric',bonus,defense),e=foe(r),other=foe(r,2);
    r.player.cleric_mental=1;r.castMelee(.02,[]);
    r.player.inv=0;const hp=r.player.hp;
    assert(r.damagePlayer(20,false,0,true,e));assert(r.player.hp<hp);
    const expected=Math.round(.25*r.weaponDamage()+.75*defense);
    assert.equal(e.hp,2000-expected);assert.equal(other.hp,2000);assert.equal(r.damageMeter.totals.cleric_mental,expected);
    assert(!r.damagePlayer(20,false,0,true,e));r.player.inv=0;r.damagePlayer(5);
    assert.equal(e.hp,2000-expected);
    r.time=balance.player.skills.cleric.mental.duration;r.player.inv=0;r.damagePlayer(20,false,0,true,e);
    assert.equal(e.hp,2000-expected);
  }
});

