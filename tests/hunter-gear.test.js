const {test}=require('node:test'),assert=require('node:assert/strict');
const forge=require('../forge'),{Harbor,Run}=require('../game');
global.window={};require('../assets/roumen');

test('hunter equipment is distinct from existing mage gear and persists upgrades by weapon',()=>{
  const saved=forge.restore({weapon:7,armor:[8],equippedArmor:8,materials:{Elrue:5}});
  assert.equal(saved.weapon,7);assert.equal(saved.equippedArmor,8);assert.equal(saved.hunter.bow,'shortbow');
  saved.hunter.bows.push('battlebow','crossbow');saved.hunter.armor.push(12);saved.hunter.equippedArmor=12;
  const original=forge.weaponBonus(saved,'hunter');forge.enhance(saved,()=>.5,'hunter');assert(forge.weaponBonus(saved,'hunter')>original);
  assert.equal(saved.weapon,7);forge.selectBow(saved,'crossbow');assert.equal(saved.hunter.weapon,0);
  const result=forge.restore(JSON.parse(JSON.stringify(saved)));assert.equal(result.hunter.bow,'crossbow');assert.equal(result.hunter.equippedArmor,12);
  forge.selectBow(result,'shortbow');assert.equal(result.hunter.weapon,1);assert.equal(result.weapon,7);
});

test('hunter weapon bonus affects shot and equipped armor reduces contact damage',()=>{
  const profile=forge.fresh();profile.hunter.bows.push('crossbow');forge.selectBow(profile,'crossbow');
  const r=new Run(new Harbor(window.FIESTA_ASSETS.nav),()=>.5);r.start(forge.weaponBonus(profile,'hunter'),0,forge.defense(20),'hunter','crossbow');
  const {player}=require('../balancing');
  const equippedPower=player.classes.hunter.power+player.weapon_power.crossbow-player.weapon_power.shortbow;
  assert.equal(r.player.power,equippedPower);assert.equal(r.hunterDamage(),equippedPower);
  r.player.hunter_crossbow=1;assert.equal(r.hunterDamage(),equippedPower+player.skills.hunter.crossbow_rank);
  r.enemies=[{...r.player,type:'slime',hp:12,maxHP:12,seed:1,id:1,hit:0}];r.spawnClock=999;r.attackClock=999;r.tick(.01);assert.equal(100-r.player.hp,1);
});
