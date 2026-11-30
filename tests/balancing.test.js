const {test}=require('node:test'),assert=require('node:assert/strict');
const {Run,Harbor}=require('../game'),forge=require('../forge');
const config=require('../balancing');
Object.assign(config,structuredClone(require('./fixtures/game-balance.json')));

function make(area,cls='mage',random=()=>.5077){
  const w=80,h=80,nav=new Harbor({x:-40,y:-40,w,h,step:1,bits:Buffer.alloc(w*h/8).toString('base64'),spawn:{x:0,y:0}});
  const run=new Run(nav,random);run.area=area;run.start(0,0,0,cls);run.enemies=[];run.spawnClock=999;run.attackClock=999;return run;
}

test('both classes use configured XP costs and stop at the maximum level',()=>{
  for(const cls of ['mage','hunter']){
    const r=make('roumen',cls);
    const max=Object.keys(config.character).length;for(let next=2;next<=max;next++){
      assert.equal(r.need,config.character[next-1].xp_needed);r.xp=r.need;r.levelUp();
      assert.equal(r.level,next);assert.equal(r.choices.length,3);r.choose(0);
    }
    r.xp=100000;r.tick(.01);assert.equal(r.level,max);assert.equal(r.phase,'playing');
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

test('ordinary monsters become tougher; Xir is available only after its configured time and Karis only from bosses',()=>{
  const r=make('roumen','mage');r.time=0;const early=r.spawn('slime',6,12);
  r.time=240;const late=r.spawn('slime',6,12);assert(late.hp>early.hp);assert(late.strength>early.strength);
  r.random=()=>0;r.time=0;r.hurt(early,early.hp);assert(!r.gems.some(g=>g.material==='Xir'||g.material==='Karis'));
  r.time=config.maps.roumen.loot.Xir.available_after;let rolls=[0,0,0,.99,0];r.random=()=>rolls.shift()??0;r.hurt(late,late.hp);assert(r.gems.some(g=>g.material==='Xir'));assert(!r.gems.some(g=>g.material==='Karis'));
  r.random=()=>.5077;r.time=300;r.tick(.01);r.random=()=>0;r.hurt(r.boss,r.boss.hp);assert.equal(r.materials.Karis,1);
});

test('the wave loot modifier increases group drops for the same random rolls',()=>{
  const r=make('roumen'),wave=config.maps.roumen.mob.wave_scaling[0],old=wave.loot_modifier_end;
  try{wave.loot_modifier_end=3;config.maps.roumen.loot._groups.armor.base_chance=.1;config.maps.roumen.loot._groups.material.base_chance=.1;
    r.random=()=>.2;const enemy=()=>({type:'slime',id:1,seed:0,hp:1,x:0,y:0});
    r.time=0;r.hurt(enemy(),1);assert(!r.gems.some(g=>g.armor||g.material));
    r.time=wave.duration-0.01;r.hurt(enemy(),1);assert(r.gems.some(g=>g.armor));assert(r.gems.some(g=>g.material));
  }finally{wave.loot_modifier_end=old;}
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
    const navData=area==='specialization'?window.FIESTA_ASSETS.maps.specialization.nav:window.FIESTA_ASSETS.nav;
    const r=new Run(new Harbor(navData),random);r.area=area;
    let route=[],destinationRoom=0;
    const bonus=area==='roumen'?0:area==='bay'?6:14,defense=area==='roumen'?8:area==='bay'?10:16;
    r.start(bonus,area==='bay'?3:area==='specialization'?6:0,defense,cls);
    for(let frame=0;frame<(r.dungeon?28000:18000);frame++){
      while(r.phase==='upgrade'){
        const priority=cls==='mage'?['aura','ice','fire','power','lightning']:['hunter_multi','hunter_aimed','hunter_power','hunter_bow','hunter_poison','hunter_dodge','hunter_bone','hunter_aim','hunter_protection'];
        const index=priority.map(id=>r.choices.findIndex(c=>c.id===id)).find(i=>i>=0);r.choose(index);
      }
      if(r.phase!=='playing')break;
      const angle=r.time*1.4;
      if(r.dungeon?.crossing && destinationRoom===r.dungeon.room){
        const [x0,y0,x1,y1]=r.nav.rooms[++destinationRoom].bounds;
        const goal=r.nav.nearest((x0+x1)/2,(y0+y1)/2);
        r.nav.route(goal);
        let cell=r.nav.cell(r.player.x,r.player.y);
        assert(r.nav.distance[cell]>=0,'cleared rooms must connect');
        while(cell!==goal){
          cell=[cell+1,cell-1,cell+r.nav.w,cell-r.nav.w].find(n=>r.nav.distance[n]===r.nav.distance[cell]-1);
          route.push(r.nav.point(cell));
        }
        r.routeClock=0;
      }
      while(route.length && Math.hypot(route[0].x-r.player.x,route[0].y-r.player.y)<.12)route.shift();
      const input=route.length?{x:route[0].x-r.player.x,y:route[0].y-r.player.y}:{x:Math.cos(angle),y:Math.sin(angle)};
      r.tick(.02,input);
    }
    assert.equal(r.phase,'won',`${area}/${cls} ended at ${r.time.toFixed(1)} seconds`);
    assert(r.time>=300);assert(r.bossSent);
  }
});

