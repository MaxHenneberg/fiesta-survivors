const {test}=require('node:test'),assert=require('node:assert/strict');
const config=require('../balancing'),forge=require('../forge'),{Run,Harbor}=require('../game');
function make(cls,bonus){const nav=new Harbor({x:-40,y:-40,w:80,h:80,step:1,bits:Buffer.alloc(800).toString('base64'),spawn:{x:0,y:0}});const r=new Run(nav,()=>.99);r.start(bonus,0,0,cls);r.enemies=[];r.spawnClock=999;r.attackClock=999;return r;}
function enemy(r){return {x:r.player.x+1,y:r.player.y,type:'slime',hp:10000,maxHP:10000,angle:0,hit:0,seed:0,id:1,charge:0,chargeClock:999};}
test('mage spells use their own factor and the full equipped weapon damage',()=>{
 const skills=config.player.skills.mage,profile=forge.fresh();profile.staff='longstaff';profile.weapon=2;const bonus=forge.weaponBonus(profile,'mage'),weapon=config.player.weapon_power.shortstaff+bonus;
 for(const kind of ['fire','ice','lightning','aura']){const old=skills[kind].weapon_modifier;try{skills[kind].weapon_modifier=.5;const r=make('mage',bonus),e=enemy(r);r.player[kind]=1;r.enemies=[e];r.pulseClock=0;r.tick(.01);const actual=kind==='lightning'||kind==='aura'?10000-e.hp:r.shots.find(s=>s.kind===kind).damage;assert.equal(actual,(kind==='lightning'||kind==='aura'?Math.round(skills[kind].base_damage+skills[kind].rank_damage+weapon*.5):skills[kind].base_damage+skills[kind].rank_damage+weapon*.5),kind);}finally{skills[kind].weapon_modifier=old;}}
 const old=skills.power_weapon_modifier;try{skills.power_weapon_modifier=.5;assert.equal(make('mage',bonus).basicDamage(),config.player.classes.mage.power+bonus-weapon+weapon*.5)}finally{skills.power_weapon_modifier=old}
});
test('hunter direct skill damage separates weapon scaling from skill and mastery damage',()=>{
 const skills=config.player.skills.hunter,profile=forge.fresh();profile.hunter.bows.push('crossbow');profile.hunter.bow='crossbow';profile.hunter.weapon=2;const bonus=forge.weaponBonus(profile,'hunter'),weapon=config.player.weapon_power.shortbow+bonus;
 for(const kind of ['aimed','power','poison','bone','multi']){const cfg=skills[kind],old=cfg.weapon_modifier;try{cfg.weapon_modifier=.5;const r=make('hunter',bonus),e=enemy(r);r.weaponType='crossbow';r.player.hunter_crossbow=2;r.player['hunter_'+kind]=2;r.castHunter(.01,[{e,dist:1}]);assert.equal(r.shots[0].damage,(config.player.classes.hunter.power-config.player.weapon_power.shortbow+2*skills.crossbow_rank)*cfg.multiplier+skills.rank_damage+weapon*.5,kind);}finally{cfg.weapon_modifier=old;}}
 const old=skills.basic_weapon_modifier;try{skills.basic_weapon_modifier=.5;assert.equal(make('hunter',bonus).basicDamage(),config.player.classes.hunter.power-config.player.weapon_power.shortbow+weapon*.5)}finally{skills.basic_weapon_modifier=old}
});

test('poison and bone ticks use the source skill weapon factor',()=>{
 const skills=config.player.skills.hunter;
 for(const kind of ['poison','bone']){const cfg=skills[kind],old=cfg.weapon_modifier;try{cfg.weapon_modifier=.5;const r=make('hunter',4),e=enemy(r);r.enemies=[e];r.shots.push({x:e.x,y:e.y,oldX:e.x,oldY:e.y,target:e,life:1,start:0,kind:'hunter_'+kind,damage:1});r.tick(.01);assert.equal(e.hunterDots[0].damage,cfg.dot_damage+(config.player.weapon_power.shortbow+4)*.5,kind);const before=e.hp;r.tick(1.1);assert.equal(before-e.hp,Math.round(cfg.dot_damage+(config.player.weapon_power.shortbow+4)*.5),kind);}finally{cfg.weapon_modifier=old;}}
});
