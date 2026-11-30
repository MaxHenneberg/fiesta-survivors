const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {spawn}=require("node:child_process"),{chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const app=path.resolve(__dirname,".."),client=process.env.FIESTA_CLIENT_DIR||path.dirname(app),port=Number(process.env.TEST_FIESTA_PORT||43775);
const media=["ressound/Field_BRIGHT02.mp3",...["SFX_Click.wav","SFX_LearnSkill.wav","KDSUCCESS.wav","KDFAIL.wav"].map(n=>"ressound/Interface/"+n)];
(async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"fiesta-import-test-"));
  const site=path.join(temp,"web","site"),folder=path.join(temp,"Program Files (x86)","Glyph","Games","FiestaOnline","DE");
  let server,browser;
  try{
    fs.mkdirSync(site,{recursive:true});
    for(const name of ["balancing","balancing.js","index.html","armor-data.js","style.css","welcome.css","character.css","character.js","worldmap.css","worldmap.js","pets.js","game.js","spell-effects.js","render.js","ui.js","boot.js","forge.js","forge-ui.js","forge.css","import-worker.js","import-files.json","tools","vendor","server.cjs"]){
      fs.cpSync(path.join(app,name),path.join(site,name),{recursive:true});
    }
    server=spawn(process.execPath,[path.join(site,"server.cjs")],{env:{...process.env,FIESTA_PORT:String(port)},windowsHide:true});
    for(const rel of [...require("../import-files.json"),...media]){
      const destination=path.join(folder,rel);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(path.join(client,rel),destination);
    }
    browser=await chromium.launch({channel:"chrome",headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1100,height:720}}),errors=[],external=[],gameRequests=[];
    await page.addInitScript(()=>{if(!localStorage.getItem('test.seeded')){localStorage.setItem('test.seeded','1');localStorage.setItem('fiesta-survivors.gear.v1',JSON.stringify({staff:'longstaff',staffs:['shortstaff','longstaff'],weapon:4,runs:9,materials:{Elrue:30},pets:['honeying'],pet:'honeying'}));localStorage.setItem('fiesta-survivors.best','250');localStorage.setItem('fiesta-survivors.muted','1');}});
    await page.addInitScript(()=>Object.defineProperty(window,'mountCharacter',{configurable:true,set(fn){Object.defineProperty(window,'mountCharacter',{configurable:true,writable:true,value:(profile,...args)=>{window.__testProfile=profile;return fn(profile,...args)}})}}));
    await page.addInitScript(()=>Object.defineProperty(window,'FiestaGame',{configurable:true,set(value){
      const Base=value.Run;value.Run=class extends Base{constructor(...args){super(...args);window.__testRun=this;}};
      Object.defineProperty(window,'FiestaGame',{value,writable:true,configurable:true});
    }}));
    await page.addInitScript(()=>Object.defineProperty(window,'FiestaStart',{configurable:true,set(fn){
      Object.defineProperty(window,'FiestaStart',{value:(assets,...rest)=>{window.__testAssets=assets;return fn(assets,...rest);},writable:true,configurable:true});
    }}));
    page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")console.error(m.text());});
    page.context().on("request",r=>{
      if(!r.url().startsWith("http"))return;
      if(!r.url().startsWith("http://127.0.0.1:"+port+"/"))external.push(r.url());
      if(r.method()!=="GET"||/\/(?:api|reschar|resmap|ressound|assets)\//i.test(r.url()))gameRequests.push(r.url());
    });
    const dir=path.join(__dirname,".screens");fs.mkdirSync(dir,{recursive:true});
    await page.goto("http://127.0.0.1:"+port);
    assert(await page.locator("#chooseFolder").isVisible());
    await page.screenshot({path:path.join(dir,"welcome.jpg")});
    const selectFolder=async directory=>{
      const chosen=page.waitForEvent("filechooser");
      await page.locator("#chooseFolder").click();
      await (await chosen).setFiles(directory);
    };
    const wrong=path.join(temp,"wrong");
    fs.mkdirSync(wrong);fs.writeFileSync(path.join(wrong,"readme.txt"),"");
    await selectFolder(wrong);
    await page.getByText(/Datei fehlt:/).waitFor();
    await selectFolder(folder);
    let last="";
    for(let i=0;i<250;i++){
      await page.waitForTimeout(1000);const status=await page.locator("#importStatus").innerText();
      if(status!==last){console.log(i+"s "+status);last=status;}
      if(await page.locator("#title").isVisible())break;
      if(await page.locator("#chooseFolder").isEnabled())throw Error(status);
    }
    await page.locator("#title:visible").waitFor({timeout:1000});
    const coast=await page.evaluate(()=>{
      const map=window.__testAssets.maps.bay, nav=new FiestaGame.Harbor(map.nav);
      const approaches=[{x:30.9,y:14.5,dx:13,dy:10},{x:-1.5,y:-26.3,dx:0,dy:-15}];
      return {
        terrain:Math.max(...new Float32Array(Uint8Array.from(atob(map.nav.terrain.z),c=>c.charCodeAt(0)).buffer)),
        water:map.scene.some(m=>m.t==='water_blue.dds'),
        bridges:approaches.map(({x,y,dx,dy})=>{
          const start=nav.fits(x,y),deck=nav.fits(x+dx,y+dy),player={x,y};
          nav.move(player,dx,dy);
          return {start,deck,stopped:Math.hypot(player.x-x,player.y-y)<Math.hypot(dx,dy)-2};
        })
      };
    });
    assert(coast.terrain>1 && coast.water,'Originalrelief und Wasser aus RouCos03 fehlen');
    assert.deepEqual(coast.bridges,Array(2).fill({start:true,deck:false,stopped:true}));
    const clean=await page.evaluate(()=>({profile:window.__testProfile,muted:localStorage.getItem('fiesta-survivors.muted'),best:document.querySelector('#record').textContent}));
    assert.deepEqual(clean.profile.staffs,['shortstaff']);assert.equal(clean.profile.runs,0);assert.equal(clean.profile.materials.Elrue,0);assert.deepEqual(clean.profile.pets,[]);assert.equal(clean.muted,'1');assert.equal(clean.best,'');

    await page.waitForTimeout(700);await page.screenshot({path:path.join(dir,"mage.jpg")});
    assert(await page.locator('#start').isDisabled());
    await page.locator('#selectHunter').click();assert.equal(await page.locator('#className').innerText(),'Jäger');
    assert.equal(await page.locator('#selectHunter').getAttribute('aria-pressed'),'true');
    await page.locator("#selectMage").click();assert.equal(await page.locator('#className').innerText(),'Magier');await page.locator("#start").click();await page.locator('[data-area="roumen"]').click();await page.locator('#worldmapGo').click();
    await page.locator("#hpText:visible").waitFor();await page.waitForTimeout(500);
    // Observe actual canvas draws from the imported Number.nif, including a lethal hit.
    const damageFeedback=await page.evaluate(async()=>{
      const run=window.__testRun,font=window.__testAssets.menu.damageFont;
      const originalDraw=CanvasRenderingContext2D.prototype.drawImage,random=run.random;
      const draws=[];
      run.effects=run.effects.filter(effect=>effect.type!=="damage");
      CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
        if(image.src===font.atlas)draws.push(args);
        return originalDraw.call(this,image,...args);
      };
      try{
        const mob={type:'slime',hp:500,id:101,x:run.player.x+1,y:run.player.y};
        run.random=()=>.9;run.hit(mob,20);
        run.random=()=>0;run.hit(mob,20);
        run.random=()=>.9;run.hit(mob,1234);
        const numbers=run.effects.filter(e=>e.type==='damage').slice(-3).map(e=>[e.amount,e.critical]);
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        return {numbers,normal:font.normal[2],critical:font.critical[3],fourthDigit:font.normal[4],draws};
      }finally{CanvasRenderingContext2D.prototype.drawImage=originalDraw;run.random=random;}
    });
    assert.deepEqual(damageFeedback.numbers,[[20,false],[30,true],[1234,false]]);
    const glyphRow=rect=>{
      const draw=damageFeedback.draws.find(d=>JSON.stringify(d.slice(0,4))===JSON.stringify(rect));
      assert(draw,'native glyph drawn');
      return {top:draw[5],bottom:draw[5]+draw[7]};
    };
    const small=glyphRow(damageFeedback.normal),large=glyphRow(damageFeedback.critical),fourDigits=glyphRow(damageFeedback.fourthDigit);
    assert(large.bottom+2<=small.top && fourDigits.bottom+2<=large.top,'three simultaneous damage numbers occupy separate rows');
    // The deployed HUD must use the original MainGauge artwork and render the actual character.
    assert.match(await page.locator('.hud-face-frame').evaluate(e=>getComputedStyle(e).backgroundImage),/^url\("data:image\/png/);
    assert.match(await page.locator('#hpBar').evaluate(e=>getComputedStyle(e).backgroundImage),/^url\("data:image\/png/);
    for(const percent of [0,50,100]){
      await page.evaluate(p=>{const r=window.__testRun;r.player.maxHP=100;r.player.hp=p;r.need=100;r.xp=p;r.level=5;r.phase='paused';},percent);
      await page.waitForFunction(p=>document.querySelector('#hpProgress').getAttribute('aria-valuenow')===String(p)&&document.querySelector('#xpBar').getAttribute('aria-valuenow')===String(p),percent,{timeout:10000});
      assert.equal(await page.locator('#hpProgress').getAttribute('aria-valuenow'),String(percent));
      assert.equal(await page.locator('#xpBar').getAttribute('aria-valuenow'),String(percent));
    }
    for(const classId of ['mage','hunter'])for(const [percent,orbs,ring] of [[0,0,0],[9,0,90],[10,1,0],[15,1,50],[20,2,0],[99,9,90],[100,9,100]]){
      await page.evaluate(({cls,p})=>{const r=window.__testRun;r.classId=cls;r.need=100;r.xp=p;r.level=5;r.phase='paused';},{cls:classId,p:percent});
      await page.waitForFunction(p=>document.querySelector('#xpBar').getAttribute('aria-valuenow')===String(p),percent,{timeout:10000});
      assert.equal(await page.locator('#hudExpOrbs i:not([hidden])').count(),orbs,`${classId}/${percent} active orbs`);
      assert.equal(await page.locator('#xpBar').evaluate(e=>Math.round(parseFloat(e.style.getPropertyValue('--experience')))),ring,`${classId}/${percent} ring`);
      assert.equal(await page.locator('#xpBar').getAttribute('aria-valuenow'),String(percent));
      assert.equal(await page.locator('#level').innerText(),'5');
      if(classId==='mage'&&percent===15)await page.screenshot({path:path.join(dir,'hud-progress-15.png')});
    }
    await page.evaluate(()=>{window.__testRun.level=20;});await page.waitForFunction(()=>document.querySelector('#xpText').textContent==='MAX',null,{timeout:10000});
    assert.equal(await page.locator('#xpText').innerText(),'MAX');
    assert.equal(await page.locator('#xpBar').getAttribute('aria-valuenow'),'100');
    assert.equal(await page.locator('#level').innerText(),'20');
    assert.equal(await page.locator('#hudExpOrbs i:not([hidden])').count(),9);
    assert.equal(await page.locator('#xpBar').evaluate(e=>e.style.getPropertyValue('--experience')),'100%');
    await page.evaluate(()=>{const r=window.__testRun;r.start(0,0,0,'mage');});await page.waitForTimeout(350);
    const magePortrait=await page.locator('#hudPortrait').evaluate(e=>e.toDataURL());
    await page.screenshot({path:path.join(dir,'native-hud-mage.png')});
    await page.evaluate(()=>{const r=window.__testRun;r.start(0,0,0,'hunter');});await page.waitForTimeout(350);
    const hunterPortrait=await page.locator('#hudPortrait').evaluate(e=>e.toDataURL());
    assert.notEqual(magePortrait,hunterPortrait,'portrait must show the selected class');
    // Exercise the actual upgrade dialog and native rank colors for both classes.
    for(const classId of ['mage','hunter']){
      await page.evaluate(cls=>{const r=window.__testRun;r.start(0,0,0,cls);r.xp=r.need;r.levelUp();},classId);
      await page.locator('#overlay:visible .choice').first().waitFor();
      assert.equal(await page.locator('#overlay .choice').count(),3);
      assert.equal(await page.locator('#overlay .skill-icon img[src^="data:image/png"]').count(),3);
      assert.equal(await page.locator('#overlay .choice strong').allTextContents().then(a=>new Set(a).size),3);
      await page.locator('#overlay .choice').first().click();
    }
    fs.writeFileSync(path.join(dir,'balance-nav.json'),JSON.stringify(await page.evaluate(()=>({roumen:window.__testAssets.nav,bay:window.__testAssets.maps.bay.nav,specialization:window.__testAssets.maps.specialization.nav}))));
    // Exercise real imported navigation masks and the real UI reward callback for each boss.
    for(const [area,type] of [['roumen','kingslime'],['bay','mara'],['specialization','mirror']])for(const cls of ['mage','hunter']){
      const result=await page.evaluate(({area,type,cls})=>{
        const r=window.__testRun,a=window.__testAssets;
        r.nav=new FiestaGame.Harbor(area==='roumen'?a.nav:a.maps[area].nav);r.area=area;r.start(0,0,0,cls);
        r.enemies=[];r.spawnClock=999;r.attackClock=999;
        if(area==='specialization'){
          const map=a.maps.specialization,rooms=r.nav.rooms;
          if(!map.door||map.fog?.source!=='FragranceofPoison_ground'||!map.fog.particles.length)return {error:'missing native dungeon art'};
          for(const id of ['skeleton','skelwarrior','skelarcher','skelknight']){
            if(!a.actors[id]?.every(mesh=>mesh.frames.length===10))return {error:'missing skeleton animation',id};
          }
          for(let i=0;i<rooms.length-1;i++){
            const [x,y,dx,dy]=rooms[i].exit,gate=r.nav.cell(x,y);
            if(!r.nav.wall(gate))return {error:'gate open before room cleared',i};
            const duration=FiestaBalance.maps.specialization.mob.wave_scaling[i].duration;
            r.time+=duration;r.dungeon.elapsed=duration-.005;r.tick(.01);
            if(r.nav.wall(gate)||!r.dungeon.crossing)return {error:'gate did not open',i};
            if(i===2 && !r.enemies.some(e=>e.type==='skelwarrior'))return {error:'unlit passage is unguarded'};
            const points=r.nav.passages[i],last=points.at(-1);
            // Trace a walkable route through both thresholds using normal movement collision.
            const goal=r.nav.nearest(last[0]+(last[0]-points.at(-2)[0])*.6,last[1]+(last[1]-points.at(-2)[1])*.6);
            r.nav.route(goal);
            let cell=r.nav.cell(r.player.x,r.player.y);
            if(r.nav.distance[cell]<0)return {error:'rooms disconnected',i};
            while(cell!==goal){
              const neighbor=[cell+1,cell-1,cell+r.nav.w,cell-r.nav.w].find(n=>r.nav.distance[n]===r.nav.distance[cell]-1);
              const to=r.nav.point(neighbor);r.nav.move(r.player,to.x-r.player.x,to.y-r.player.y);
              cell=r.nav.cell(r.player.x,r.player.y);
              if(cell!==neighbor)return {error:'threshold collision',i};
              r.updateDungeon(.03);
            }
            if(r.dungeon.room!==i+1)return {error:'next room did not activate',i};
            for(const guard of r.enemies)r.hurt(guard,guard.hp);
            r.enemies=[];r.gems=[];r.spawnClock=999;
          }
          r.dungeon.elapsed=FiestaBalance.maps.specialization.mob.wave_scaling.at(-1).duration-.025;
        }
        r.time=299.98;r.tick(.01);
        if(r.boss)return {error:'boss appeared early'};
        r.time=299.99;r.tick(.02);
        if(!r.boss||r.boss.type!==type)return {error:'wrong or missing boss',type:r.boss?.type};
        const bossClass=r.boss.classId;r.hurt(r.boss,r.boss.hp);
        return {phase:r.phase,bossClass,profile:JSON.parse(localStorage.getItem('fiesta-survivors.gear.v2'))};
      },{area,type,cls});
      assert.equal(result.error,undefined,`${area}/${cls}: ${JSON.stringify(result)}`);
      assert.equal(result.phase,'won');if(type==='mirror')assert.equal(result.bossClass,cls);
      const reward=area==='roumen'?(cls==='mage'?'longstaff':'longbow'):area==='bay'?(cls==='mage'?'magicstaff':'lightbow'):(cls==='mage'?'roumenstaff':'crossbow');
      assert((cls==='mage'?result.profile.staffs:result.profile.hunter.bows).includes(reward),`${area}/${cls} did not persist ${reward}`);
    }
    await page.evaluate(()=>{const r=window.__testRun;r.nav=new FiestaGame.Harbor(window.__testAssets.nav);r.area='roumen';r.start();});
    await page.screenshot({path:path.join(dir,"magegame.jpg")});
    await page.keyboard.down("KeyD");await page.waitForTimeout(200);await page.keyboard.up("KeyD");
    await page.locator("#dash").click();await page.waitForFunction(()=>document.querySelector("#dash").disabled);
    await page.waitForFunction(()=>Number(document.querySelector("#kills").textContent)>0);
    await page.keyboard.press("Escape");assert.equal(await page.locator("#dialogTitle").innerText(),"Pause");
    await page.reload();await page.locator("#selectMage:visible").waitFor();console.log("Reload from IndexedDB passed");
    assert((await page.evaluate(()=>window.__testProfile.staffs)).includes('roumenstaff'),'new progress must survive reload');assert.equal(await page.evaluate(()=>localStorage.getItem('fiesta-survivors.muted')),'1');
    await page.setViewportSize({width:390,height:844});await page.waitForTimeout(150);await page.screenshot({path:path.join(dir,"mage-mobile.jpg")});
    await page.locator("#selectHunter").click();assert.equal(await page.locator("#className").innerText(),"Jäger");await page.locator("#start").click();await page.locator('[data-area="bay"]').click();await page.locator('#worldmapGo').click();await page.evaluate(()=>{const r=window.__testRun;r.need=100;r.xp=15;r.level=5;});await page.waitForTimeout(350);await page.screenshot({path:path.join(dir,'hud-progress-hunter-mobile.png')});await page.mouse.move(100,500);await page.mouse.down();await page.mouse.move(160,475);
    await page.locator("#stick:visible").waitFor();await page.mouse.up();await page.locator("#pause").click();assert.equal(await page.locator("#dialogTitle").innerText(),"Pause");
    await require("./spell-browser.cjs")(page,dir);
    await require("./forge-browser.cjs")(page,dir);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(gameRequests,[]);
    console.log("Folder selection, local conversion, gameplay, desktop/mobile and cache passed on a separate static host");
  }finally{if(browser)await browser.close();if(server)server.kill();fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
