const {test}=require('node:test'),assert=require('node:assert/strict');
const config=require('../balancing'),forge=require('../forge'),{Run,Harbor}=require('../game');
function make(cls,bonus){const nav=new Harbor({x:-40,y:-40,w:80,h:80,step:1,bits:Buffer.alloc(800).toString('base64'),spawn:{x:0,y:0}});const r=new Run(nav,()=>.99);r.start(bonus,0,0,cls);r.enemies=[];r.spawnClock=999;r.attackClock=999;return r;}
function enemy(r){return {x:r.player.x+1,y:r.player.y,type:'slime',hp:10000,maxHP:10000,angle:0,hit:0,seed:0,id:1,charge:0,chargeClock:999};}
test('mage spells scale with the complete weapon and skill rank, without flat damage',()=>{
 const skills=config.player.skills.mage,profile=forge.fresh();profile.staff='longstaff';profile.weapon=2;const bonus=forge.weaponBonus(profile,'mage'),weapon=15+forge.bonus(2,15);
 for(const kind of ['fire','ice','lightning','aura']){const cfg=skills[kind],r=make('mage',bonus),e=enemy(r);r.player[kind]=2;r.enemies=[e];r.pulseClock=0;r.tick(.01);const actual=kind==='lightning'||kind==='aura'?10000-e.hp:r.shots.find(s=>s.kind===kind).damage;const expected=weapon*cfg.weapon_modifier*(1+cfg.rank_damage_modifier);assert.equal(actual,kind==='lightning'||kind==='aura'?Math.round(expected):expected,kind);}
 const r=make('mage',bonus);r.ranks.power=2;assert.equal(r.basicDamage(),weapon*skills.power_weapon_modifier*(1+skills.power_rank_modifier));
});
test('hunter skills and periodic damage use the weapon and rank',()=>{
 const skills=config.player.skills.hunter,profile=forge.fresh();profile.hunter.bow='crossbow';profile.hunter.weapon=2;const bonus=forge.weaponBonus(profile,'hunter'),weapon=26+forge.bonus(2,26);
 for(const kind of ['aimed','power','poison','bone','multi']){const cfg=skills[kind],r=make('hunter',bonus),e=enemy(r);r.player['hunter_'+kind]=2;r.castHunter(.01,[{e,dist:1}]);assert.equal(r.shots[0].damage,weapon*cfg.weapon_modifier*(1+cfg.rank_damage_modifier),kind);}
 for(const kind of ['poison','bone']){const cfg=skills[kind],r=make('hunter',bonus),e=enemy(r);r.player['hunter_'+kind]=2;r.enemies=[e];r.shots.push({x:e.x,y:e.y,oldX:e.x,oldY:e.y,target:e,life:1,start:0,kind:'hunter_'+kind,damage:1});r.tick(.01);assert.equal(e.hunterDots[0].damage,weapon*cfg.dot_weapon_modifier*(1+cfg.rank_damage_modifier));}
});
test('per-level weapon percentages are additive and use each weapon base',()=>{const values=config.player.enhancement.weapon_bonus_per_level,old=values.slice();try{values.splice(0,values.length,.1,.25,.5);assert.equal(forge.bonus(2,40),14);assert.equal(forge.bonus(3,100),85);assert.equal(forge.bonus(0,100),0);}finally{values.splice(0,values.length,...old);}});
test('configured cooldown reduction applies per additional skill level and stays positive',()=>{const r=make('mage',0);assert.equal(r.skillCooldown({cooldown:5,cooldown_rank_reduction:.5},3),4);assert.equal(r.skillCooldown({cooldown:1,cooldown_rank_reduction:2},3),.01);});
test('zero weapon damage cannot deal flat damage',()=>{const r=make('mage',-config.player.weapon_power.shortstaff),e=enemy(r);r.hit(e,r.skillDamage(config.player.skills.mage.fire,3),false,'fire');assert.equal(e.hp,10000);});
