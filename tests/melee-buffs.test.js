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
test('fighter learns the radial shout at level one, independently of its final reward, including boss practice',()=>{
  const r=setup('fighter');
  assert.equal(r.level,1);assert.equal(r.player.fighter_shout,1);
  for(let level=2;level<=20;level++){
    r.xp=r.need;r.levelUp();assert.equal(r.level,level);
    assert(r.choices.every(c=>c.id!=='fighter_shout'));assert.equal(r.player.fighter_shout,1);r.choose(0);
  }
  assert.equal(r.ranks.fighter_shout,1);
  r.start(0,0,0,'fighter','sword',{bossOnly:true});assert.equal(r.ranks.fighter_shout,1);
});
test('shout reaches outside melee, respects its radius, target cap and attack debuff',()=>{
  const r=setup('fighter');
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
    assert.equal(r.player.hp,Math.min(r.player.maxHP,Math.round(hp+.8)));assert.equal(r.effects.some(f=>f.type==='heal'),missing>0);
  }
});
test('24 half-second blessing ticks preserve six rounded full hits with weapon, rank and critical bonuses',()=>{
  for(const [weapon,defense,rank,crit] of [[0,0,1,false],[30,0,1,false],[0,30,1,false],[0,0,3,false],[30,40,3,true]]){
    const r=setup('cleric',weapon,defense),p=r.player,e=foe(r,2.5),outside=foe(r,4);
    e.fighter_exposedUntil=30;r.setJewelry({...r.jewelry,damage:13});
    p.cleric_blessing=rank;r.castMelee(0,[]);let rolls=0;
    r.random=()=>{rolls++;return crit?0:.99;};
    const expected=Math.round(.5*r.weaponDamage()*(1+.2*(rank-1))*1.15*(1+balance.player.skills.fighter.red.damage_bonus)*1.13*(crit?balance.player.critical.multiplier:1));
    for(let i=0;i<24;i++){
      r.time=i*.5;r.tickBlessing([{e},{e:outside}]);
      assert.equal(2000-e.hp,Math.floor((i+1)/4)*expected+Math.round(((i+1)%4)*expected/4));
    }
    assert.equal(r.damageMeter.totals.cleric_blessing,6*expected);assert.equal(outside.hp,2000);assert.equal(rolls,6);
    r.time=12;r.tickBlessing([{e}]);assert.equal(r.blessingAura,null);assert.equal(2000-e.hp,6*expected);
  }
});
test('aura tracks entry and exit without paying missed ticks; refresh retains cadence and later casts start fresh',()=>{
  const r=setup('cleric'),p=r.player,e=foe(r,4);p.cleric_blessing=1;
  r.skillDamage=()=>1;r.castMelee(0,[]);const targets=[{e}];
  r.tickBlessing(targets);e.x=p.x+1;r.time=.50;r.tickBlessing(targets);
  assert.equal(e.hp,2000); // First quarter of one HP.
  e.x=p.x+4;r.time=1;r.tickBlessing(targets);assert.equal(e.hp,2000);
  e.x=p.x+1;r.time=1.5;r.tickBlessing(targets);assert.equal(e.hp,1999);
  const old=r.blessingAura;r.time=1.6;r.spellClocks.cleric_blessing=0;r.castMelee(0,[]);
  assert.equal(r.blessingAura,old);r.tickBlessing(targets);assert.equal(e.hp,1999);
  r.time=3.51;r.tickBlessing(targets);assert.equal(e.hp,1998);
  r.time=14;r.tickBlessing([]);assert.equal(r.blessingAura,null);
  r.spellClocks.cleric_blessing=0;r.castMelee(0,[]);assert.equal(r.blessingAura.tick,0);
  r.tickBlessing(targets);assert.equal(e.hp,1998);r.time+=.5;r.tickBlessing(targets);assert.equal(e.hp,1997);
});
test('ordinary simulation distributes the first full blessing hit over four scheduled ticks',()=>{
  const r=setup('cleric'),p=r.player,e=foe(r,2.5);p.cleric_blessing=1;
  const full=Math.round(.5*r.weaponDamage()*1.15);
  for(const [i,dt] of [.02,.5,.5,.5].entries()){
    r.tick(dt);assert.equal(2000-e.hp,Math.round((i+1)*full/4));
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


test('integer HP at half boundaries, with class scaling, jewelry changes, levels and boss practice',()=>{
  const {hpValue,maxHealth}=require('../game');
  assert.deepEqual([.49,.5,1.49,1.5,2.99,-1].map(n=>hpValue(n)),[0,1,1,2,3,0]);
  for(const cls of ['mage','hunter','fighter','cleric']){
    const r=setup(cls),gear={...r.jewelry,hp:3.5};
    r.setJewelry(gear,true);assert.equal(r.player.hp,maxHealth(1,cls,3.5));
    r.player.hp-=10;r.xp=r.need;r.levelUp();
    assert.equal(r.player.maxHP,maxHealth(2,cls,3.5));
    assert.equal(r.player.hp,r.player.maxHP-10);
    r.setJewelry({...gear,hp:.25});assert.equal(r.player.maxHP,maxHealth(2,cls,.25));assert(Number.isInteger(r.player.hp));
    r.start(0,0,0,cls,'sword',{bossOnly:true,jewelry:gear});
    assert.equal(r.player.hp,maxHealth(20,cls,3.5));assert.equal(r.player.maxHP,r.player.hp);
  }
  const r=setup('cleric');r.player.maxHP=105;r.player.hp=50;r.player.cleric_heal=1;
  r.castMelee(0,[]);assert.equal(r.player.hp,61);
  const target=foe(r);target.hp=101;r.hurt(target,3.5);assert.equal(target.hp,98);
  r.hurt(target,150);assert.equal(target.hp,0);
  for(const [damage,want] of [[2.49,98],[2.5,98],[2.51,97]]){
    r.player.hp=100;r.player.inv=0;r.damagePlayer(damage);assert.equal(r.player.hp,want);
  }
});

test('native TripleHit cues deliver three separate hits and cumulative integer life steal',()=>{
  for(const native of [true,false]){
    const r=setup('fighter'),p=r.player,e=foe(r);p.fighter_triple=1;p.hp=10;
    const clip={duration:1,release:.1,castTime:.10001};if(native)clip.hitTimes=[.1,.4,2/3];
    r.meleeClips={fighter:{skills:{fighter_triple:clip}}};
    const skill=balance.player.skills.fighter.triple,pulse=balance.jewelry.lightning_set.pulse_damage_modifier;
    r.setJewelry({...r.jewelry,lightningPulse:true});
    const damage=r.skillDamage(skill,1);r.castMelee(0,[{e,dist:1}]);
    for(const [i,t] of [.1,.4,2/3].entries()){
      const when=r.meleeActions[0].at;assert(Math.abs(when-t)<1e-6);
      r.time=t;r.meleeActions.shift().action();
      const lost=2000-e.hp;
      assert.equal(lost,(i+1)*Math.round(damage/3));assert.equal(p.hp,10+Math.round(lost*skill.life_steal));
      assert.equal(e.lightningPulse.damage,damage*pulse);
    }
    assert.equal(r.meleeActions.length,0);
  }
});

test('both frontal sweeps hit every eligible enemy in their angle and range at impact',()=>{
  for(const key of ['red','triple']){
    const r=setup('fighter'),p=r.player;const id='fighter_'+key;p[id]=1;p.hp=10;
    const target=foe(r),edge=foe(r),late=foe(r),rear=foe(r,-1),wide=foe(r),far=foe(r,2.01);
    const move=(e,deg,distance)=>{e.x=p.x+distance*Math.cos(deg*Math.PI/180);e.y=p.y+distance*Math.sin(deg*Math.PI/180);};
    move(far,0,2.01);move(rear,180,1);move(target,0,1);move(edge,49.9,1.99);move(wide,-50.1,1);move(late,170,1);
    const times=key==='triple'?[.1,.4,2/3]:[.1];
    r.meleeClips={fighter:{skills:{[id]:{duration:.5,release:.1,hitTimes:times}}}};
    r.castMelee(0,[{e:target,dist:1}]);p.angle=Math.PI;move(target,180,1);move(late,-49,1);
    for(const action of r.meleeActions){r.time=action.at;action.action();}
    assert(edge.hp<2000);assert.equal(edge.hp,late.hp);
    for(const e of [target,rear,wide,far])assert.equal(e.hp,2000);
    assert.equal(p.hp,10);
    if(key==='red'){assert(edge.fighter_exposedUntil>r.time);assert(late.fighter_exposedUntil>r.time);assert.equal(wide.fighter_exposedUntil,undefined);}
    const sweeps=r.effects.filter(e=>e.type==='sweep');assert.equal(sweeps.length,times.length);
    for(const {shape} of sweeps){assert(r.shapeHits(shape,edge));assert(!r.shapeHits(shape,wide));}
  }
});
test('solo kick damages ordinary enemies and bosses and cannot push through a closed gate',()=>{
  for(const mode of ['clear','gate','boss']){
    const r=setup('fighter'),p=r.player,e=foe(r);p.fighter_taunt=2;
    if(mode==='boss')r.boss=e;
    if(mode==='gate')r.boss={gates:[{x:e.x+1,y:e.y,horizontal:false,half:2}]};
    const old=e.x;r.castMelee(0,[{e,dist:1}]);
    assert.equal(2000-e.hp,Math.round(r.skillDamage(balance.player.skills.fighter.taunt,2)));
    assert.equal(e.x,mode==='clear'?old+2:old);
  }
});
