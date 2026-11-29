const {test}=require('node:test'),assert=require('node:assert/strict');
const {Run,Harbor}=require('../game'),forge=require('../forge');

function make(area,cls='mage',random=()=>.5077){
  const w=80,h=80,nav=new Harbor({x:-40,y:-40,w,h,step:1,bits:Buffer.alloc(w*h/8).toString('base64'),spawn:{x:0,y:0}});
  const run=new Run(nav,random);run.area=area;run.start(0,0,0,cls);run.enemies=[];run.spawnClock=999;run.attackClock=999;return run;
}

test('XP costs increase geometrically by 20 percent, rounded up, and both classes stop at 20',()=>{
  for(const cls of ['mage','hunter']){
    const r=make('roumen',cls);
    let expected=3;for(let next=2;next<=20;next++){
      assert.equal(r.need,expected);expected=Math.ceil(expected*6/5);r.xp=r.need;r.levelUp();
      assert.equal(r.level,next);assert.equal(r.choices.length,3);r.choose(0);
    }
    r.xp=100000;r.tick(.01);assert.equal(r.level,20);assert.equal(r.phase,'playing');
  }
});

test('each area spawns the correct boss after five minutes and grants its class weapon only on death',()=>{
  for(const [area,type] of [['roumen','kingslime'],['bay','mara'],['specialization','mirror']])for(const cls of ['mage','hunter']){
    const r=make(area,cls),rewards=[];r.onBossReward=(run)=>rewards.push(forge.weaponDrop(run.classId,run.area));
    const mob=r.spawn('slime',6,12);r.hurt(mob,mob.hp);assert.deepEqual(rewards,[]);
    r.enemies=[];r.time=299;r.tick(.01);assert.equal(r.boss,null);
    r.time=299.99;r.tick(.02);assert.equal(r.boss.type,type);assert.equal(r.phase,'playing');
    if(type==='mirror')assert.equal(r.boss.classId,cls);
    r.hurt(r.boss,r.boss.hp);assert.equal(r.phase,'won');assert.deepEqual(rewards,[forge.weaponDrop(cls,area)]);
  }
});

test('ordinary monsters become tougher and award higher material rates; Xir starts in the final minute and Karis only from bosses',()=>{
  const r=make('roumen','mage');r.time=0;const early=r.spawn('slime',6,12);
  r.time=240;const late=r.spawn('slime',6,12);assert(late.hp>early.hp);assert(late.strength>early.strength);
  r.random=()=>0;r.time=0;r.hurt(early,early.hp);assert(!r.gems.some(g=>g.material==='Xir'||g.material==='Karis'));
  r.time=240;r.hurt(late,late.hp);assert(r.gems.some(g=>g.material==='Xir'));assert(!r.gems.some(g=>g.material==='Karis'));
  r.random=()=>.5077;r.time=300;r.tick(.01);r.random=()=>0;r.hurt(r.boss,r.boss.hp);assert.equal(r.materials.Karis,1);
});

test('the same loot rolls miss early but succeed late as armor and material chances rise',()=>{
  const r=make('roumen');r.random=()=>.2;let armorDrops=0;r.onArmorDrop=()=>armorDrops++;
  let seed=0;while(Math.abs((Math.sin(seed*127.1+311.7)*43758.5453)%1)<.015||Math.abs((Math.sin(seed*127.1+311.7)*43758.5453)%1)>=.05)seed+=.001;
  const enemy=()=>({type:'slime',id:1,seed,hp:1,x:0,y:0});
  r.time=0;r.hurt(enemy(),1);assert.equal(armorDrops,0);assert.equal(r.gems.filter(g=>g.material).length,0);
  r.time=299;r.hurt(enemy(),1);assert.equal(armorDrops,1);assert.equal(r.gems.filter(g=>g.material).length,1);
});

test('the correct sets have four unique parts and older equipment has no level requirement',()=>{
  for(const cls of ['mage','hunter'])for(const area of ['roumen','bay']){
    const gear=forge.fresh(),owned=[],pending=[];
    for(let i=0;i<4;i++){
      const a=forge.armorDrop(cls,area,owned,pending,()=>0);assert(a);pending.push(a.id);
      assert(forge.acquireArmor(gear,cls,a.id));assert(forge.equipArmor(gear,cls,a.id));
    }
    assert.equal(new Set(pending.map(id=>forge.armorCatalog.items[id].slot)).size,4);
    assert.equal(forge.armorDrop(cls,area,[],pending,()=>0),null);
  }
  assert.equal(forge.armorDrop('mage','specialization',[],[],()=>0),null);
  const fresh=forge.fresh();assert.equal(fresh.staff,'shortstaff');assert.equal(fresh.hunter.bow,'shortbow');
  assert.deepEqual(fresh.equippedArmorSlots,{});assert.deepEqual(fresh.hunter.equippedArmorSlots,{});
});

test('a moving player with each area\'s recommended gear can survive the full boss encounter',()=>{
  global.window={};require('../assets/roumen');
  for(const area of ['roumen','bay','specialization'])for(const cls of ['mage','hunter']){
    let seed=1;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const r=new Run(new Harbor(window.FIESTA_ASSETS.nav),random);r.area=area;
    const bonus=area==='roumen'?0:area==='bay'?6:14,defense=area==='roumen'?8:area==='bay'?10:16;
    r.start(bonus,area==='bay'?3:area==='specialization'?6:0,defense,cls);
    for(let frame=0;frame<18000;frame++){
      while(r.phase==='upgrade'){
        const priority=cls==='mage'?['aura','ice','fire','power','lightning']:['hunter_multi','hunter_aimed','hunter_power','hunter_bow','hunter_poison','hunter_dodge','hunter_bone','hunter_aim','hunter_protection'];
        const index=priority.map(id=>r.choices.findIndex(c=>c.id===id)).find(i=>i>=0);r.choose(index);
      }
      if(r.phase!=='playing')break;
      const angle=r.time*1.4;r.tick(.02,{x:Math.cos(angle),y:Math.sin(angle)});
    }
    assert.equal(r.phase,'won',`${area}/${cls} ended at ${r.time.toFixed(1)} seconds`);
    assert(r.time>=300);assert(r.bossSent);
  }
});

