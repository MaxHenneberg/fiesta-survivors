const assert=require("node:assert/strict");
const path=require("node:path");

async function verifyCameraPaths(page){
  const measured=await page.evaluate(()=>{
    const r=window.__testRun,nav=r.nav,renderer=window.__mineRenderer;
    const methods=window.__mineRenderFrame;
    FiestaRenderer.prototype.frame=methods;
    const original={...r.player},results=[];
    for(const [a,b] of [[[57,131],[101,123]],[[101,123],[57,131]],[[105,44],[86,22]],[[86,22],[105,44]]]){
      const target=nav.nearest(...b);
      let index=nav.nearest(...a);
      const point=nav.point(index);
      nav.route(target);renderer.forceCamera=true;renderer.followCamera(point,true,.02);
      renderer.forceCamera=false;
      let height=renderer.groundHeight(point.x,point.y), camera=renderer.cam.z, groundStep=0,cameraStep=0,steps=0;
      while(index!==target&&steps<500){
        const next=[index-1,index+1,index-nav.w,index+nav.w].find(cell=>nav.distance[cell]===nav.distance[index]-1);
        if(next===undefined)throw Error("broken walking path in the native WarBL collision mask");
        const p=nav.point(next);
        nav.move(point,p.x-point.x,p.y-point.y);
        if(Math.hypot(point.x-p.x,point.y-p.y)>.001)throw Error("the player could not cross the original ramp or bridge");
        renderer.followCamera(point,true,.02);
        const z=renderer.groundHeight(point.x,point.y);
        groundStep=Math.max(groundStep,Math.abs(z-height));
        cameraStep=Math.max(cameraStep,Math.abs(renderer.cam.z-camera));
        height=z;camera=renderer.cam.z;index=next;steps++;
      }
      results.push({steps,groundStep,cameraStep});
    }
    const crossings=[];
    for(const [x0,y0,x1,y1] of [[61,89,94,147],[90,25,109,53]]){
      let samples=0,maximum=0;
      for(let y=y0;y<y1;y+=.25)for(let x=x0;x<x1;x+=.25)for(const [dx,dy] of [[.5,0],[0,.5]]){
        if(!nav.fits(x,y)||!nav.fits(x+dx,y+dy))continue;
        const p={x,y};nav.move(p,dx,dy);
        if(Math.hypot(p.x-x-dx,p.y-y-dy)>.001)continue;
        samples++;
        maximum=Math.max(maximum,Math.abs(renderer.groundHeight(x,y)-renderer.groundHeight(p.x,p.y)));
      }
      crossings.push({samples,maximum});
    }
    const side={x:82,y:112},start=renderer.groundHeight(side.x,side.y);
    nav.move(side,1,0);
    const reach=side.x,sideStep=Math.abs(renderer.groundHeight(side.x,side.y)-start);
    nav.move(side,-1,0);
    Object.assign(r.player,original);renderer.forceCamera=true;
    return {paths:results,crossings,sideStep,reach,back:side.x};
  });
  assert(measured.paths.every(p=>p.steps>0&&p.groundStep<1.1&&p.cameraStep<.55),JSON.stringify(measured.paths));
  assert(measured.crossings.every(c=>c.samples>4000&&c.maximum<.7),JSON.stringify(measured.crossings));
  assert(Math.abs(measured.reach-83)<.001&&Math.abs(measured.back-82)<.001&&measured.sideStep<.12,
    JSON.stringify(measured));
}

module.exports=async function verifyMine(page,dir){
  await page.click("#selectMage");
  await page.click("#start");
  const choice=page.locator("#mineSelect");
  assert.equal(await choice.getAttribute("aria-disabled"),"true");
  assert.match(await choice.getAttribute("title"),/\+6/);
  await page.keyboard.press("Escape");
  await page.click("#characterOpen");
  await page.getByRole("button",{name:"Tier 2 Gear"}).click();
  await page.getByRole("button",{name:"Seelenkappe",exact:true}).click();
  await page.locator("#gearVariantOptions").getByRole("button",{name:"Anlegen",exact:true}).click();
  await page.locator("#gearVariantOptions").getByRole("button",{name:/^Verbessern/}).click();
  assert.match(await page.getByRole("status").filter({hasText:"Verbessert"}).innerText(),/Verbessert auf \+\d/);
  assert(await page.evaluate(()=>window.__testProfile.armorUpgrades["1517"]>=1));
  assert.equal(await page.evaluate(()=>window.__testProfile.materialsByTier["2"].Elrue),98);
  await page.keyboard.press("Escape");
  await page.click("#characterClose");
  await page.evaluate(()=>{
    const p=window.__testProfile;
    FiestaForge.selectStaff(p,"fairywand");p.weapon=6;
    for(const id of ["1516","1517","1518","1519"]){
      FiestaForge.equipArmor(p,"mage",id);p.armorUpgrades[id]=6;
    }
    p.jewelry=[];
  });
  await page.click("#start");
  assert.equal(await choice.getAttribute("aria-disabled"),"false");
  await choice.click();
  await page.click("#worldmapGo");
  await page.waitForFunction(()=>window.__testRun.area==="mine"&&window.__testRun.dungeon?.stage===0);
  await page.evaluate(()=>{
    const frame=FiestaRenderer.prototype.frame;
    window.__mineRenderFrame=frame;
    FiestaRenderer.prototype.frame=function(...args){
      window.__mineRenderer=this;
      return frame.apply(this,args);
    };
  });
  assert(await page.evaluate(()=>{
    const assets=window.__testAssets,r=window.__testRun,mine=assets.maps.mine;
    return mine.nav.rooms.length===4&&mine.scene.length>100&&mine.doors.every(model=>model.length)
      &&mine.scene.some(m=>m.t==='warbl/lowbossroomgate.dds')
      &&r.dungeon.npcs.length===4&&r.nav.wall(r.nav.cell(...mine.nav.rooms[0].exit))
      &&["life_ring","power_ring","life_amulet"].every(id=>assets.dropIcons[id]?.startsWith("data:image/"))
      &&window.__testAudio.some(a=>a.src===window.__testMedia.mineMusic)
      &&Boolean(window.__testMedia.mineDoor)
      &&assets.spellEffects.mineTornado?.flight?.layers.some(layer=>layer.uvMotion?.length&&new Set(layer.frames.map(frame=>frame[0])).size>=5)
      &&["icemurumuru","stormmurumuru"].every(id=>assets.actors[id]?.length===1)
      &&mine.scene.filter(m=>m.mineRoof).length===2
      &&mine.scene.some(m=>m.mineShell&&!m.mineRoof)
      &&mine.scene.some(m=>m.t.toLowerCase().includes("crystal")&&!m.mineShell)
      &&["iceMeteor","stormCast"].every(id=>assets.spellEffects[id]?.impact)
      &&["iceTail","iceMeteor","stormTail","stormCast"].every(id=>assets.bossAttacks[id]?.count>0);
  }));
  const initial=await page.evaluate(()=>{
    const r=window.__testRun,nav=r.nav;
    return {start:[r.player.x,r.player.y],closed:nav.rooms.slice(0,3).map(room=>nav.wall(nav.cell(...room.exit))),
      lifts:nav.rooms.slice(0,3).map(room=>room.gate?.lift.at(-1))};
  });
  assert(Math.hypot(initial.start[0]-28,initial.start[1]-72)<1);
  assert.deepEqual(initial.closed,[true,true,true]);
  assert(initial.lifts.every(lift=>lift>5));
  await page.screenshot({path:path.join(dir,"mine-entrance.png")});
  const first=await page.evaluate(()=>{
    const r=window.__testRun,p=r.player;
    r.tick=()=>{};r.random=()=>0;r.level=20;
    p.inv=99999;
    const advance=()=>Object.getPrototypeOf(r).tick.call(r,.02);
    const clear=()=>{for(const e of r.enemies.filter(e=>e.hp>0))r.hurt(e,e.hp);};
    const end=()=>{r.dungeon.elapsed=FiestaBalance.maps.mine.mob.wave_scaling[r.dungeon.stage].duration;advance();};
    const enter=i=>{
      const [x,y]=r.nav.rooms[i].target;
      const goal=r.nav.point(r.nav.nearest(x-5,y-2,r.nav.roomCells[i]));
      Object.assign(p,r.lineOfSight(goal,{x,y})?goal:{x,y});
      advance();
    };
    const open=()=>{const {index,end}=r.dungeon.doorMotion,door=r.nav.cell(...r.nav.rooms[index].exit);
      if(!r.nav.wall(door))throw Error("passage opened before original gate animation");
      r.time=end;advance();
      if(r.nav.wall(door))throw Error("passage remains solid after original gate animation");
    };
    window.__mineTest={advance,clear,end,enter,open};
    clear();end();
    const approach=r.mineObjective().target;
    if(!r.nav.insideRoom(r.nav.rooms[0],approach))throw Error("guide must stop at the pending gate");
    open();advance();
    const target=r.mineObjective().target,route=r.nav.pathFrom(r.nav.cell(target.x,target.y));
    const [left,bottom,right,top]=r.nav.rooms[0].rect;
    if(route.length<10||!route.every(p=>r.nav.fits(p.x,p.y))||
       !route.some(p=>p.x>=left&&p.x<right&&p.y>=bottom&&p.y<top))throw Error("guide must follow native walkable cells through the gate");
    const opened=!r.nav.wall(r.nav.cell(...r.nav.rooms[0].exit));
    enter(1);
    r.boss.hp=r.boss.maxHP*.5;r.announceBossSkill(r.boss,r.boss.skills[0]);
    return {open:opened,type:r.boss.type,skill:r.boss.cast.skill.id,round:r.dungeon.stage};
  });
  assert.deepEqual(first,{open:true,type:"icecitra",skill:"iceMeteor",round:1});
  await page.waitForFunction(()=>document.querySelector("#bossTimer").dataset.phase==="warning");
  await page.screenshot({path:path.join(dir,"mine-ice-warning.png")});
  const timer=page.locator("#bossTimer");
  assert.equal(await page.locator("#bossAbilityName").textContent(),"Eismeteore");
  await page.evaluate(()=>{
    const r=window.__testRun;
    r.announceBossSkill(r.boss,r.boss.skills.find(skill=>skill.pattern==="frost"));
  });
  await page.waitForFunction(()=>document.querySelector("#bossAbilityName").textContent==="Frostring");
  assert.equal(await timer.getAttribute("data-ability"),"iceMeteor");
  assert.match(await page.locator("#bossAbilityAnnouncement").textContent(),/Frostring\. In die Mitte/);
  await page.evaluate(()=>{
    const r=window.__testRun;
    r.dungeon.followups.length=0;
    r.announceBossSkill(r.boss,r.boss.skills.find(skill=>skill.pattern==="meteors"));
  });
  await page.waitForFunction(()=>document.querySelector("#bossAbilityName").textContent==="Eismeteore");
  const second=await page.evaluate(()=>{
    const r=window.__testRun,{advance,clear,end,enter,open}=window.__mineTest;
    r.time=r.boss.cast.impact;advance();
    const ice=r.dungeon.hazards[0]?.kind;
    if(!r.dungeon.followups.length)throw Error("expected staggered Eismeteor");
    clear();advance();open();
    const firstItem=window.__testProfile.jewelry[0];
    enter(2);clear();end();clear();end();
    const rescue=r.dungeon.npcs[0]?.type;
    if(r.mineObjective()?.guards?.length!==4||r.dungeon.doorMotion)throw Error("guards must block the rescue");
    Object.assign(r.player,r.nav.point(r.nav.nearest(109,120,r.nav.roomCells[2])));
    clear();advance();
    if(r.dungeon.doorMotion)throw Error("rescue requires approaching the chief");
    return {ice,firstItem,rescue};
  });
  assert.deepEqual(second,{ice:"ice",firstItem:"life_ring",rescue:"foraschief"});
  await page.getByText("Geh zum Foras-Häuptling · 4/4",{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>{
    const r=window.__testRun,{advance,open,enter}=window.__mineTest;
    Object.assign(r.player,r.dungeon.npcs[0]);advance();
    if(!r.dungeon.doorMotion||r.events.filter(event=>event==="mine-rescue").length!==1)
      throw Error("approaching the chief must rescue him exactly once");
    open();enter(3);
    r.boss.hp=r.boss.maxHP*.5;r.announceBossSkill(r.boss,r.boss.skills[0]);
    return [r.boss.type,r.dungeon.stage];
  }),["stormcitra",4]);
  await page.waitForFunction(()=>document.querySelector("#bossTimer").dataset.phase==="warning");
  await page.screenshot({path:path.join(dir,"mine-storm-warning.png")});
  const tornado=await page.evaluate(()=>{
    const r=window.__testRun;
    const renderer=window.__mineRenderer;
    const drawWarning=renderer.drawBossWarning;
    renderer.drawBossWarning=function(shape,progress,style){
      if(style==="tornado")window.__mineTornadoOutline={x:shape.x,y:shape.y,radius:shape.radius};
      drawWarning.call(this,shape,progress,style);
    };
    r.time=r.boss.cast.impact;window.__mineTest.advance();
    if(!r.dungeon.followups.some(h=>h.sweep))throw Error("expected a lateral tornado");
    const hazard=r.dungeon.hazards.find(h=>h.kind==="tornado"&&!h.sweep);
    const startX=hazard.x,startY=hazard.y;
    Object.assign(r.player,{x:hazard.x+3,y:hazard.y});
    r.routeClock=0;window.__mineTest.advance();
    if(hazard.x===startX&&hazard.y===startY)throw Error("expected the marked tornado to move");
    return {x:hazard.x,y:hazard.y,radius:hazard.radius};
  });
  assert.equal(tornado.radius,1.2);
  await page.waitForFunction(expected=>{
    const outline=window.__mineTornadoOutline;
    return outline?.x===expected.x&&outline.y===expected.y&&outline.radius===expected.radius;
  },tornado);
  await page.screenshot({path:path.join(dir,"mine-tornado-outline.png")});
  const victory=await page.evaluate(()=>{
    const r=window.__testRun,tornado=r.dungeon.hazards[0]?.kind;
    r.hurt(r.boss,r.boss.hp);
    return {tornado,result:r.phase,loot:window.__testProfile.jewelry};
  });
  assert.deepEqual(victory,{tornado:"tornado",result:"won",loot:["life_ring","power_ring"]});
  await page.getByText("Die Foras sind frei",{exact:true}).waitFor();
  await verifyCameraPaths(page);
  console.log("WarBL placement, original gate lifts, camera routes, soundtrack, boss phases, rescue and rewards verified.");
};
