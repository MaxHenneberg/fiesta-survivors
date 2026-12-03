const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Harbor,Run,upgrades,hunterUpgrades}=require('../game');
const balance=require('../balancing');

function setup(area){
  const dungeon=area==='specialization';
  const rooms=dungeon?[
    {bounds:[-30,-26,-16,26],exit:[-16,0,1,0]},
    {bounds:[-16,-26,-2,26],exit:[-2,0,1,0]},
    {bounds:[-2,-26,12,26],exit:[12,0,1,0]},
    {bounds:[12,-26,30,26]}
  ]:undefined;
  const nav=new Harbor({x:-30,y:-30,w:60,h:60,step:1,bits:Buffer.alloc(450).toString('base64'),spawn:{x:-22,y:0},rooms});
  const run=new Run(nav,()=>.5);
  run.area=area;
  return run;
}

for(const [area,cls,weapon] of [
  ['roumen','mage','bow'],['bay','hunter','crossbow'],['moon','mage','bow'],
  ['goblin','mage','bow'],['scaffold','mage','bow'],
  ['specialization','mage','bow'],['specialization','hunter','bow']
]){
  test('Boss-Only starts '+area+'/'+cls+' directly with a level 20 class build',()=>{
    const run=setup(area);
    const mob=balance.maps[area].mob;
    run.start(12,3,7,cls,weapon,{bossOnly:true});
    assert.equal(run.phase,'playing');
    assert.equal(run.time,0);
    assert.equal(run.level,20);
    assert.equal(run.xp,0);
    assert.equal(run.need,balance.character[20].xp_needed);
    assert.equal(run.player.hp,run.player.maxHP);
    assert.equal(run.player.maxHP,balance.character[20].hp*balance.player.classes[cls].hp_modifier);
    assert.equal(run.weaponBonus,12);
    assert.equal(run.weaponLevel,3);
    assert.equal(run.weaponType,weapon);
    assert.equal(run.player.defense,7);
    assert.deepEqual(run.enemies,[run.boss]);
    assert.equal(run.boss.type,mob.spawn.boss);
    assert.equal(run.bossTimer().phase,'next');
    assert.equal(run.waveProgress().secondsLeft,0);
    assert.equal(run.waveProgress().index,mob.wave_scaling.length);
    assert.deepEqual(run.ranks,Object.fromEntries((cls==='mage'?upgrades:hunterUpgrades).map(skill=>[skill.id,5])));
    if(cls==='mage'){
      for(const id of ['fire','ice','lightning','aura'])assert.equal(run.player[id],5);
      assert.equal(run.basicDamage(),run.weaponDamage()*balance.player.skills.mage.power_weapon_modifier*(1+(run.ranks.power-1)*balance.player.skills.mage.power_rank_modifier));
    }else{
      for(const {id} of hunterUpgrades)assert.equal(run.player[id],5);
      assert.equal(run.player.hunter_dodge,0);
    }
    if(run.dungeon){
      assert.equal(run.dungeon.room,run.nav.rooms.length-1);
      const room=run.nav.rooms.at(-1);
      assert(run.nav.insideRoom(room,run.player));
      assert(run.nav.insideRoom(room,run.boss));
      assert.equal(run.boss.classId,cls);
    }
    run.tick(.02);
    assert.deepEqual(run.enemies,[run.boss]);
  });
}

test('practice victory skips loot and normal restart restores the existing progression rules',()=>{
  const run=setup('roumen');
  let rewards=0;
  run.onBossReward=()=>rewards++;
  run.start(0,0,0,'mage','bow',{bossOnly:true});
  run.hurt(run.boss,run.boss.hp);
  assert.equal(run.phase,'won');
  assert.equal(run.kills,1);
  assert.equal(rewards,0);
  assert.deepEqual(run.materials,{Elrue:0,Lix:0,Xir:0,Karis:0});
  assert.deepEqual(run.gems,[]);

  run.start();
  assert.equal(run.bossOnly,false);
  assert.equal(run.level,1);
  assert.equal(run.waveProgress().index,1);
  assert.deepEqual(run.ranks,{power:1});
  assert.equal(run.boss,null);
  assert.equal(run.enemies.length,balance.maps.roumen.mob.spawn.initial_count);
  run.startBoss(balance.maps.roumen.mob.spawn.boss);
  run.hurt(run.boss,run.boss.hp);
  assert.equal(rewards,1);
});
