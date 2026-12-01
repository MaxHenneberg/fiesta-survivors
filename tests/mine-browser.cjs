const assert=require("node:assert/strict");
const path=require("node:path");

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
  assert(await page.evaluate(()=>{
    const assets=window.__testAssets,r=window.__testRun,mine=assets.maps.mine;
    return mine.nav.rooms.length===4&&mine.scene.length>100&&mine.doors.every(model=>model.length)
      &&mine.scene.some(m=>m.t==='warbl/lowbossroomgate.dds')
      &&r.dungeon.npcs.length===4&&r.nav.wall(r.nav.cell(...mine.nav.rooms[0].exit))
      &&["life_ring","power_ring","life_amulet"].every(id=>assets.dropIcons[id]?.startsWith("data:image/"))
      &&window.__testAudio.some(a=>a.src===window.__testMedia.mineMusic)
      &&Boolean(window.__testMedia.mineDoor)
      &&assets.actors.minetornado?.some(model=>new Set(model.frames).size>=5)
      &&["iceMeteor","stormCast"].every(id=>assets.spellEffects[id]?.impact)
      &&["iceTail","iceMeteor","stormTail","stormCast"].every(id=>assets.bossAttacks[id]?.count>0);
  }));
  await page.screenshot({path:path.join(dir,"mine-entrance.png")});
  const first=await page.evaluate(()=>{
    const r=window.__testRun,p=r.player;
    r.tick=()=>{};r.random=()=>0;r.level=20;
    p.inv=99999;
    const advance=()=>Object.getPrototypeOf(r).tick.call(r,.02);
    const clear=()=>{for(const e of r.enemies.filter(e=>e.hp>0))r.hurt(e,e.hp);};
    const end=()=>{r.dungeon.elapsed=FiestaBalance.maps.mine.mob.wave_scaling[r.dungeon.stage].duration;advance();};
    const enter=i=>{const [x,y]=r.nav.rooms[i].target;Object.assign(p,r.nav.point(r.nav.nearest(x-5,y-2,r.nav.roomCells[i])));advance();};
    window.__mineTest={advance,clear,end,enter};
    clear();end();
    const open=!r.nav.wall(r.nav.cell(...r.nav.rooms[0].exit));
    enter(1);
    r.announceBossSkill(r.boss,r.boss.skills[1]);
    return {open,type:r.boss.type,skill:r.boss.cast.skill.id,round:r.dungeon.stage};
  });
  assert.deepEqual(first,{open:true,type:"icecitra",skill:"iceMeteor",round:1});
  await page.waitForFunction(()=>document.querySelector("#bossTimer").dataset.phase==="warning");
  await page.screenshot({path:path.join(dir,"mine-ice-warning.png")});
  const second=await page.evaluate(()=>{
    const r=window.__testRun,{advance,clear,end,enter}=window.__mineTest;
    r.time=r.boss.cast.impact;advance();
    const ice=r.dungeon.hazards[0]?.kind;
    clear();advance();
    const firstItem=window.__testProfile.jewelry[0];
    enter(2);clear();end();clear();end();
    const rescue=r.dungeon.npcs[0]?.type;
    clear();advance();enter(3);
    r.announceBossSkill(r.boss,r.boss.skills[1]);
    return {ice,firstItem,rescue,boss:r.boss.type,stage:r.dungeon.stage};
  });
  assert.deepEqual(second,{ice:"ice",firstItem:"life_ring",rescue:"foraschief",boss:"stormcitra",stage:4});
  await page.waitForFunction(()=>document.querySelector("#bossTimer").dataset.phase==="warning");
  await page.screenshot({path:path.join(dir,"mine-storm-warning.png")});
  const victory=await page.evaluate(()=>{
    const r=window.__testRun;
    r.time=r.boss.cast.impact;window.__mineTest.advance();
    const tornado=r.dungeon.hazards[0]?.kind;
    r.hurt(r.boss,r.boss.hp);
    return {tornado,result:r.phase,loot:window.__testProfile.jewelry};
  });
  assert.deepEqual(victory,{tornado:"tornado",result:"won",loot:["life_ring","power_ring"]});
  await page.getByText("Die Foras sind frei",{exact:true}).waitFor();
  console.log("WarBL import, native actors and effects, soundtrack, door, rescue and both rewards verified.");
};
