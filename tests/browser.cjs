const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {spawn}=require("node:child_process"),{chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const app=path.resolve(__dirname,".."),client=process.env.FIESTA_CLIENT_DIR||"C:/Program Files (x86)/Glyph/Games/FiestaOnline/DE",port=Number(process.env.TEST_FIESTA_PORT||43775);
const media=["ressound/Field_BRIGHT02.mp3","ressound/PK_Horror01.mp3","ressound/Field_DARK04.mp3","ressound/WarBL.mp3","ressound/WarBL_Door_Open.wav",...["SFX_Click.wav","SFX_LearnSkill.wav","KDSUCCESS.wav","KDFAIL.wav"].map(n=>"ressound/Interface/"+n)];
async function verifyBossCasts(page,dir,type,cls,layout=false){
  const timer=page.locator('#bossTimer');
  await timer.waitFor({state:'visible'});
  const slot=page.locator('.boss-timer-slot');
  assert.match(await slot.evaluate(node=>getComputedStyle(node).backgroundImage),/^url\("data:image\/png/);
  const placement=await slot.evaluate(node=>{
    const bar=node.getBoundingClientRect(),fill=node.firstElementChild.getBoundingClientRect();
    const hint=document.querySelector('#bossAbilityHint').getBoundingClientRect();
    return {f:[(fill.x-bar.x)/bar.width,(fill.y-bar.y)/bar.height,fill.width/bar.width,fill.height/bar.height],
      separate:hint.bottom<=bar.top};
  });
  assert(placement.separate&&placement.f.every((value,i)=>Math.abs(value-[6/105,6/19,93/105,7/19][i])<.002),
    'native boss bar fill occupies the original panel track in a separate row');
  await page.evaluate(()=>{
    const r=window.__testRun;
    r.enemies=[r.boss];r.shots=[];r.enemyShots=[];r.player.inv=99;
    r.attackClock=999;r.spellClocks={fire:999,ice:999,lightning:999};
    r.tick=()=>{};
    const renderer=FiestaRenderer.prototype;
    const frame=renderer.bossAttackFrame;
    window.__testBossFrames=[];
    renderer.bossAttackFrame=function(actor,time){
      const pose=frame.call(this,actor,time);
      if(pose)window.__testBossFrames.push({id:actor.cast.skill.id,frame:pose[0]});
      return pose;
    };
    window.__restoreBossFrame=()=>{renderer.bossAttackFrame=frame;};
  });
  async function stepTo(getTime){
    await page.evaluate(getTime=>{
      const r=window.__testRun,cast=r.boss.cast;
      const times={next:r.boss.nextCast+.001,start:cast?.start+.01,middle:cast?.start+(cast?.impact-cast?.start)*.75,
        impact:cast?.impact+.01,end:Math.max(cast?.end??0,r.boss.stunnedUntil??0)+.01};
      const next=times[getTime];
      Object.getPrototypeOf(r).tick.call(r,Math.max(0,next-r.time));
    },getTime);
  }
  try{
    for(let n=0;n<2;n++){
      if(n&&type==='mirror')await page.evaluate(cls=>{
        const r=window.__testRun;
        r.animateCast(cls==='mage'?'lightning':'hunter_multi',r.boss);
      },cls);
      await stepTo('next');
      if(await page.evaluate(()=>window.__testRun.boss.cast?.coverLead>0)){
        await page.waitForFunction(()=>document.querySelector('#bossTimer').dataset.phase==='prepare');
        assert.equal(await page.evaluate(()=>window.__testBossFrames.length),0,'only the gravestone spawns during preparation');
        await stepTo('start');
      }
      await page.waitForFunction(()=>document.querySelector('#bossTimer').dataset.phase==='warning'&&window.__testBossFrames.length);
      const ability=await timer.getAttribute('data-ability');
      assert.match(await page.locator('#bossAbilityTime').textContent(),/^\d,\d s$/);
      assert((await page.locator('#bossAbilityHint').textContent()).length>4);
      assert((await page.locator('#bossAbilityAnnouncement').textContent()).includes(await page.locator('#bossAbilityName').textContent()));
      await stepTo('middle');
      await page.waitForFunction(id=>new Set(window.__testBossFrames.filter(p=>p.id===id).map(p=>p.frame)).size>=2,ability);
      if(layout&&n===0){
        const original=page.viewportSize();
        for(const viewport of [{width:1440,height:900},{width:1100,height:720}]){
          await page.setViewportSize(viewport);
          const target=await page.locator('#bossBar').boundingBox(),box=await timer.boundingBox(),toast=await page.locator('#toast').boundingBox();
          assert(box.x>=0&&box.x+box.width<=viewport.width&&box.y>=target.y+target.height&&box.y+box.height<=toast.y,
            'boss frame, cast timer and announcement need their own vertical space');
          await page.screenshot({path:path.join(dir,'boss-cast-'+type+'-'+viewport.width+'.png')});
        }
        await page.setViewportSize(original);
      }
      await stepTo('impact');
      await page.waitForFunction(()=>['impact','choice','channel'].includes(document.querySelector('#bossTimer').dataset.phase));
      await page.evaluate(()=>{
        const r=window.__testRun,b=r.boss,puzzle=b.maraPuzzle;
        if(puzzle){
          if(puzzle.copies.length!==4)throw Error('Mara needs four world objects');
          const clue=puzzle.copies[puzzle.correct];
          const timer=document.getElementById('bossTimer');
          if(timer.textContent.includes(clue.name)||timer.textContent.includes(clue.symbol))throw Error('Mara clue leaked into HUD');
          Object.assign(r.player,clue);
          Object.getPrototypeOf(r).tick.call(r,.02);
          if(b.maraPuzzle)throw Error('Correct Mara reflection did not clear the arena');
        }
        if(b.drain)r.player.x=b.x+12;
      });
      if(await page.evaluate(()=>Boolean(window.__testRun.boss.cast)))await stepTo('end');
      await page.waitForFunction(()=>document.querySelector('#bossTimer').dataset.phase==='next');
      await page.evaluate(()=>{window.__testBossFrames=[];});
    }
    console.log('Original boss clips and synchronized HUD checked for '+type+'/'+cls);
  }finally{
    await page.evaluate(()=>{delete window.__testRun.tick;window.__restoreBossFrame();});
  }
}

async function verifyBossOnly(page,dir){
  const options=page.locator('#devTools summary');
  const toggle=page.getByRole('checkbox',{name:'Boss-Only'});
  await options.click();
  assert.equal(await toggle.isChecked(),false);
  assert((await page.locator('#bossOnlyHint').boundingBox()).width>100,'the Boss-Only explanation is readable');
  await toggle.focus();
  await page.keyboard.press('Space');
  assert(await toggle.isChecked());
  await page.screenshot({path:path.join(dir,'boss-only-toggle.png')});
  await page.reload();
  await page.locator('#selectMage:visible').waitFor();
  await options.click();
  assert(await toggle.isChecked(),'the preference survives a reload');
  await options.click();

  const readProgress=()=>page.evaluate(()=>({
    profile:JSON.stringify(window.__testProfile),
    gear:localStorage.getItem('fiesta-survivors.gear.v2'),
    record:localStorage.getItem('fiesta-survivors.best.v2')
  }));
  const before=await readProgress();
  for(const [classButton,areaButton,cls,type,count] of [
    ['#selectMage','[data-area="roumen"]','mage','kingslime',5],
    ['#selectHunter','#shadowSelect','hunter','mirror',7]
  ]){
    await page.locator(classButton).click();
    await page.locator('#start').click();
    await page.locator(areaButton).click();
    await page.locator('#worldmapGo').click();
    await page.locator('#bossBar').waitFor();
    await page.waitForFunction(count=>{
      const slots=[...document.querySelectorAll('#skillBar .skill-bar-slot')];
      return document.querySelector('#level').textContent==='20'&&slots.length===count&&slots.every(slot=>slot.title.endsWith('Rang 5'));
    },count);
    const start=await page.evaluate(()=>{
      const r=window.__testRun;
      return {enabled:r.bossOnly,type:r.boss.type,cls:r.classId,enemies:r.enemies.map(enemy=>enemy.type),
        finalRoom:!r.dungeon||r.dungeon.room===r.nav.rooms.length-1,elapsed:r.time,remaining:r.waveProgress().secondsLeft};
    });
    assert(start.enabled&&start.finalRoom&&start.elapsed<3);
    assert.deepEqual([start.cls,start.type,start.enemies,start.remaining],[cls,type,[type],0]);
    assert(await page.locator('#bossTimer').isVisible());
    await page.evaluate(()=>{
      const r=window.__testRun;
      r.time=37;
      r.hurt(r.boss,r.boss.hp);
    });
    await page.locator('#dialogBody').waitFor({state:'visible'});
    assert.match(await page.locator('#dialogBody').textContent(),/Übungskampf ohne Beute oder Fortschritt/);
    assert.deepEqual(await readProgress(),before,'practice victory cannot grant permanent progress');
    await page.getByRole('button',{name:'Zur Charakterauswahl'}).click();
  }
  await options.click();
  await toggle.uncheck();
  await options.click();
  await page.locator('#selectMage').click();
  await page.locator('#start').click();
  await page.locator('[data-area="roumen"]').click();
  await page.locator('#worldmapGo').click();
  await page.waitForFunction(()=>document.querySelector('#level').textContent==='1');
  assert.equal(await page.evaluate(()=>window.__testRun.bossOnly),false);
  assert(await page.locator('#bossBar').isHidden());
  await page.reload();
  await page.locator('#selectMage:visible').waitFor();
  console.log('Boss-Only preference, class builds, boss room, skill bar and practice progress checked');
}

(async()=>{
  const scratch=path.join(app,".build-tools");
  fs.mkdirSync(scratch,{recursive:true});
  const temp=fs.mkdtempSync(path.join(scratch,"fiesta-import-test-"));
  const site=path.join(temp,"web","site"),folder=path.join(temp,"Program Files (x86)","Glyph","Games","FiestaOnline","DE");
  let server,browser;
  try{
    fs.mkdirSync(site,{recursive:true});
    for(const name of ["balancing","balancing.js","index.html","armor-data.js","style.css","welcome.css","character.css","character.js","worldmap.css","worldmap.js","pets.js","game.js","spell-effects.js","render.js","ui.js","boot.js","forge.js","forge-ui.js","forge.css","import-worker.js","import-loader.js","import-files.json","tools","vendor","server.cjs"]){
      fs.cpSync(path.join(app,name),path.join(site,name),{recursive:true});
    }
    server=spawn(process.execPath,[path.join(site,"server.cjs")],{env:{...process.env,FIESTA_PORT:String(port)},windowsHide:true});
    for(const rel of [...Object.values(require("../import-files.json")).flat(),...media]){
      const destination=path.join(folder,rel);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(path.join(client,rel),destination);
    }
    browser=await chromium.launch({channel:"chrome",headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1100,height:720}}),errors=[],external=[],gameRequests=[];
    await page.addInitScript(()=>{if(!localStorage.getItem('test.seeded')){localStorage.setItem('test.seeded','1');localStorage.setItem('fiesta-survivors.gear.v1',JSON.stringify({staff:'longstaff',staffs:['shortstaff','longstaff'],weapon:4,runs:9,materials:{Elrue:30},pets:['honeying'],pet:'honeying'}));localStorage.setItem('fiesta-survivors.best','250');localStorage.setItem('fiesta-survivors.muted','1');}});
    await page.addInitScript(()=>{window.__testAudio=[];const NativeAudio=window.Audio;window.Audio=new Proxy(NativeAudio,{construct(target,args){const audio=Reflect.construct(target,args);window.__testAudio.push(audio);return audio;}});});
    await page.addInitScript(()=>Object.defineProperty(window,'mountCharacter',{configurable:true,set(fn){Object.defineProperty(window,'mountCharacter',{configurable:true,writable:true,value:(profile,...args)=>{window.__testProfile=profile;return fn(profile,...args)}})}}));
    await page.addInitScript(()=>Object.defineProperty(window,'FiestaGame',{configurable:true,set(value){
      const Base=value.Run;value.Run=class extends Base{constructor(...args){super(...args);window.__testRun=this;}};
      Object.defineProperty(window,'FiestaGame',{value,writable:true,configurable:true});
    }}));
    await page.addInitScript(()=>Object.defineProperty(window,'FiestaStart',{configurable:true,set(fn){
      Object.defineProperty(window,'FiestaStart',{value:(assets,...rest)=>{window.__testAssets=assets;window.__testMedia=rest[0];return fn(assets,...rest);},writable:true,configurable:true});
    }}));
    page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")console.error(m.text());});
    page.context().on("request",r=>{
      if(!r.url().startsWith("http"))return;
      if(!r.url().startsWith("http://127.0.0.1:"+port+"/"))external.push(r.url());
      if(r.method()!=="GET"||/\/(?:api|reschar|resmap|ressound|assets)\//i.test(r.url()))gameRequests.push(r.url());
    });
    const dir=path.join(__dirname,".screens");fs.mkdirSync(dir,{recursive:true});
    // A real Windows client requires the classic directory picker for RouCos03.ini.
    if (process.platform === "win32") await page.addInitScript(() => {
      window.showDirectoryPicker = () => { throw Error("Unexpected native picker on Windows"); };
    });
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
    if (process.platform === "win32") await selectFolder(wrong);
    else await page.locator("#folderInput").setInputFiles(wrong);
    await page.getByText(/Datei fehlt:/).waitFor();
    if (process.platform === "win32") {
      await selectFolder(folder);
    } else {
      // Give the native picker path an actual browser directory handle backed by the fixture.
      await page.evaluate(() => {
        const input = document.createElement("input");
        input.type = "file"; input.webkitdirectory = true; input.id = "clientFixture"; input.hidden = true;
        document.body.append(input);
      });
      await page.locator("#clientFixture").setInputFiles(folder);
      await page.evaluate(async () => {
        const input = document.querySelector("#clientFixture");
        const root = await navigator.storage.getDirectory();
        for (const file of input.files) {
          const parts = file.webkitRelativePath.split("/").slice(1);
          let dir = root;
          for (const part of parts.slice(0,-1)) dir = await dir.getDirectoryHandle(part, {create: true});
          const handle = await dir.getFileHandle(parts.at(-1), {create: true});
          const stream = await handle.createWritable();
          await stream.write(file); await stream.close();
        }
        input.remove();
        Object.defineProperty(window, "showDirectoryPicker", {value: async ({mode}) => {
          if (mode !== "read") throw Error("Import requested write access");
          return root;
        }});
      });
      await page.locator("#chooseFolder").click();
    }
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

    await verifyBossOnly(page,dir);
    await page.waitForTimeout(700);await page.screenshot({path:path.join(dir,"mage.jpg")});
    assert(await page.locator('#start').isDisabled());
    await require("./minimap-browser.cjs")(page);
    await page.click('#selectMage');await page.click('#start');
    assert(await page.locator('#moonSelect').isDisabled());await page.keyboard.press('Escape');
    await page.locator('#selectHunter').click();assert.equal(await page.locator('#className').innerText(),'Jäger');
    assert.equal(await page.locator('#selectHunter').getAttribute('aria-pressed'),'true');
    await page.locator("#selectMage").click();assert.equal(await page.locator('#className').innerText(),'Magier');await page.locator("#start").click();await page.locator('[data-area="roumen"]').click();await page.locator('#worldmapGo').click();
    await page.locator("#hpText:visible").waitFor();await page.waitForTimeout(500);
    // Damage dealt after launch appears without pressing Reset and stays attributed to its spell.
    await page.evaluate(()=>{
      const r=window.__testRun;r.shots=[];r.enemies=[];r.resetDamageMeter();r.spawnClock=999;r.attackClock=999;r.spellClocks={fire:999,ice:999,lightning:999};
      const enemy={x:r.player.x+2,y:r.player.y,type:'slime',hp:10000,maxHP:10000,id:999,damageRows:[]};
      for(const id of ['fire','ice','lightning'])r.hit(enemy,40,false,id);
    });
    await page.waitForFunction(()=>document.querySelectorAll('#damageRows .damage-row').length===3);
    const damageLabels=await page.locator('#damageRows .damage-row').allTextContents();
    for(const name of ['Feuerblitz','Eisblitz','Blitzschlag'])assert(damageLabels.some(row=>row.includes(name)),name+' is visible');
    await page.locator('#damageReset').click();
    assert.equal(await page.locator('#damageRows .damage-row').count(),0);
    assert(await page.locator('#damageEmpty').isVisible());
    await page.evaluate(()=>{const r=window.__testRun;r.hit({x:r.player.x,y:r.player.y,type:'slime',hp:100,maxHP:100,id:998},20,false,'fire');});
    await page.waitForFunction(()=>document.querySelectorAll('#damageRows .damage-row').length===1);
    await page.evaluate(()=>{const r=window.__testRun;r.start(0,0,0,'mage');r.attackClock=999;r.spawnClock=999;});
    await page.waitForFunction(()=>document.querySelectorAll('#damageRows .damage-row').length===0);
    await require("./skill-bar-browser.cjs")(page);
    assert.match(await page.locator('.mini').evaluate(e=>getComputedStyle(e).backgroundImage),/^url\("data:image\/png/);
    assert(await page.evaluate(()=>window.__testAssets.menu.minimapRoumen.startsWith('data:image/png') && window.__testAssets.menu.minimapBay.startsWith('data:image/png')));
    const firstMap=await page.locator('#map').evaluate(e=>e.toDataURL());
    await page.evaluate(()=>{window.__testRun.player.x+=12;window.__testRun.player.y+=8;window.__testRun.phase='paused';});
    await page.waitForFunction(previous=>document.querySelector('#map').toDataURL()!==previous,firstMap);
    await page.screenshot({path:path.join(dir,'native-minimap-desktop.png')});
    await page.evaluate(()=>{window.__testRun.phase='playing';});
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
    assert.match(await page.locator('.quest-timer').evaluate(e=>getComputedStyle(e).backgroundImage),/^url\("data:image\/png/);
    const durations=await page.evaluate(()=>FiestaBalance.maps.roumen.mob.wave_scaling.map(w=>w.duration));
    const total=durations.reduce((a,b)=>a+b,0);
    for(const [time,index,seconds] of [[0,1,durations[0]],[durations[0]-.1,1,1],[durations[0],2,durations[1]],[total+1,durations.length,0]]){
      await page.evaluate(t=>{window.__testRun.phase='paused';window.__testRun.time=t;},time);
      const label=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      await page.waitForFunction(([label,wave])=>document.querySelector('#time').textContent===label&&document.querySelector('#wave').textContent===wave,[label,index+'/'+durations.length]);
    }
    const mob=await page.evaluate(()=>structuredClone(FiestaBalance.maps.roumen.mob));
    const route='**/balancing/roumen/mob.json';
    mob.wave_scaling=[3,9,15].map(duration=>({...mob.wave_scaling[0],duration}));
    await page.route(route,r=>r.fulfill({json:mob}));
    await page.evaluate(async()=>{await FiestaBalanceReload();window.__testRun.time=4;});
    await page.waitForFunction(()=>document.querySelector('#time').textContent==='0:08'&&document.querySelector('#wave').textContent==='2/3');
    for(const invalid of [[],[{duration:0}]]){
      mob.wave_scaling=invalid;
      await assert.rejects(page.evaluate(()=>FiestaBalanceReload()),/Wellendauer/);
      assert.equal(await page.evaluate(()=>FiestaBalance.maps.roumen.mob.wave_scaling.length),3);
    }
    await page.unroute(route);
    await page.evaluate(async()=>{await FiestaBalanceReload();window.__testRun.time=0;});
    // The deployed HUD must use the original MainGauge artwork and render the actual character.
    assert.match(await page.locator('.hud-face-frame').evaluate(e=>getComputedStyle(e).backgroundImage),/^url\("data:image\/png/);
    assert.match(await page.locator('#hpBar').evaluate(e=>getComputedStyle(e).backgroundImage),/^url\("data:image\/png/);
    for(const percent of [0,50,100]){
      await page.evaluate(p=>{const r=window.__testRun;r.player.maxHP=100;r.player.hp=p;r.need=100;r.xp=p;r.level=5;r.phase='paused';},percent);
      await page.waitForFunction(p=>document.querySelector('#hpProgress').getAttribute('aria-valuenow')===String(p)&&document.querySelector('#xpBar').getAttribute('aria-valuenow')===String(p),percent,{timeout:10000});
      assert.equal(await page.locator('#hpProgress').getAttribute('aria-valuenow'),String(percent));
      assert.equal(await page.locator('#xpBar').getAttribute('aria-valuenow'),String(percent));
      assert.equal(await page.locator('#hpText').textContent(),percent+' / 100');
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
    const mirrorPortraits = {};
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
        const bossTime=FiestaBalance.maps[area].mob.wave_scaling.reduce((total,wave)=>total+wave.duration,0);
        r.time=bossTime-.02;r.tick(.01);
        if(r.boss)return {error:'boss appeared early'};
        r.time=bossTime-.01;r.tick(.02);
        if(!r.boss||r.boss.type!==type)return {error:'wrong or missing boss',type:r.boss?.type};
        return {bossClass:r.boss.classId,maxHP:r.boss.maxHP};
      },{area,type,cls});
      assert.equal(result.error,undefined,`${area}/${cls}: ${JSON.stringify(result)}`);
      const target = page.locator('#bossBar');
      await target.waitFor({state:'visible'});
      await page.waitForFunction(t=>document.querySelector('#bossBar').dataset.boss===t,type);
      assert.match(await target.evaluate(e=>getComputedStyle(e).backgroundImage),/^url\("data:image\/png/);
      assert.equal(await page.locator('#bossName').textContent(),{kingslime:'Schleimkönig',mara:'Mara',mirror:'Dunkles Spiegelbild'}[type]);
      if(type==='mirror'){
        assert.equal(result.bossClass,cls);
        await page.waitForFunction(()=>window.__testRun.boss===window.__testRun.enemies.find(e=>e.type==='mirror') && document.querySelector('#bossMirror').getContext('2d').getImageData(0,0,128,128).data.some(v=>v));
        mirrorPortraits[cls]=await page.locator('#bossMirror').evaluate(e=>e.toDataURL());
      }else{
        assert(await page.locator('#bossSprite').evaluate((e,k)=>e.src===window.__testAssets.menu[k]&&e.naturalWidth===38,type==='mara'?'mobPortraitMara':'mobPortraitKingSlime'));
      }
      await verifyBossCasts(page,dir,type,cls,type==='kingslime'&&cls==='mage');
      await page.evaluate(()=>{const r=window.__testRun;r.hurt(r.boss,r.boss.maxHP/2);});
      await page.waitForFunction(max=>document.querySelector('#bossProgress').getAttribute('aria-valuenow')===String(Math.ceil(max/2)),result.maxHP);
      assert.equal(await page.locator('#bossProgress #bossHealthText').textContent(),result.maxHP/2+' / '+result.maxHP);
      if(cls==='mage') await target.screenshot({path:path.join(dir,'boss-'+type+'.png')});
      const profile=await page.evaluate(()=>{const r=window.__testRun;r.hurt(r.boss,r.boss.hp);return JSON.parse(localStorage.getItem('fiesta-survivors.gear.v2'));});
      await target.waitFor({state:'hidden'});
      assert.equal(await page.evaluate(()=>window.__testRun.phase),'won');
      const reward=area==='roumen'?(cls==='mage'?'longstaff':'longbow'):area==='bay'?(cls==='mage'?'magicstaff':'lightbow'):(cls==='mage'?'roumenstaff':'crossbow');
      assert((cls==='mage'?profile.staffs:profile.hunter.bows).includes(reward),`${area}/${cls} did not persist ${reward}`);
    }
    assert.notEqual(mirrorPortraits.hunter,mirrorPortraits.mage);
    // A balance reload can replace the boss, its visible name, portrait and HP.
    const configPath='**/balancing/roumen/mob.json';
    await page.route(configPath,async route=>{
      const original=await route.fetch(), config=await original.json();
      config.spawn.boss='kebing';
      Object.assign(config.kebing,{name:'Kebing der Hafenwache',portrait:'Bat',base_hp:1777});
      await route.fulfill({json:config});
    });
    await page.evaluate(async()=>{
      await window.FiestaBalanceReload();
      const r=window.__testRun;
      r.nav=new FiestaGame.Harbor(window.__testAssets.nav);r.area='roumen';r.start();
      r.time=FiestaBalance.maps.roumen.mob.wave_scaling.reduce((sum,wave)=>sum+wave.duration,0);r.tick(.01);
      r.player.inv=30;
    });
    await page.waitForFunction(()=>document.querySelector('#bossName').textContent==='Kebing der Hafenwache');
    assert.equal(await page.locator('#bossProgress').getAttribute('aria-valuemax'),'1777');
    assert.equal(await page.locator('#bossHealthText').textContent(),'1777 / 1777');
    await page.evaluate(()=>{const r=window.__testRun;r.player.maxHP=120.1+0.2;r.player.hp=30.1+0.2;});
    await page.waitForFunction(()=>document.querySelector('#hpText').textContent==='30,3 / 120,3');
    assert.equal(await page.locator('#hpProgress').getAttribute('aria-valuetext'),'30,3 von 120,3 Lebenspunkten');
    assert(await page.locator('#bossSprite').evaluate(e=>e.src===window.__testAssets.menu.mobPortraitBat));
    for(const viewport of [{width:1440,height:900},{width:1100,height:720}]){
      await page.setViewportSize(viewport);
      for(const [bar, label] of [['#bossProgress','#bossHealthText'],['#hpProgress','#hpText']]){
        const bounds=await page.locator(bar).boundingBox(), text=await page.locator(label).boundingBox();
        assert(Math.abs(bounds.x-text.x)<1 && Math.abs(bounds.y-text.y)<1 && Math.abs(bounds.width-text.width)<1 && Math.abs(bounds.height-text.height)<1,'HP text must overlay the full red gauge');
      }
      const target=await page.locator('#bossBar').boundingBox(),toast=await page.locator('#toast').boundingBox();
      assert(target.x>=0 && target.x+target.width<=viewport.width && target.y+target.height<=toast.y,'boss and announcement must fit separately');
    }
    await page.unroute(configPath);
    await page.evaluate(()=>window.FiestaBalanceReload());
    await page.evaluate(()=>{const r=window.__testRun;r.nav=new FiestaGame.Harbor(window.__testAssets.nav);r.area='roumen';r.start();});
    await page.screenshot({path:path.join(dir,"magegame.jpg")});
    await page.keyboard.down("KeyD");await page.waitForTimeout(200);await page.keyboard.up("KeyD");
    await page.locator("#dash").click();await page.waitForFunction(()=>document.querySelector("#dash").disabled);
    await page.waitForFunction(()=>Number(document.querySelector("#kills").textContent)>0);
    await page.keyboard.press("Escape");assert.equal(await page.locator("#dialogTitle").innerText(),"Pause");
    await page.reload();await page.locator("#selectMage:visible").waitFor();console.log("Reload from IndexedDB passed");
    assert((await page.evaluate(()=>window.__testProfile.staffs)).includes('roumenstaff'),'new progress must survive reload');assert.equal(await page.evaluate(()=>localStorage.getItem('fiesta-survivors.muted')),'1');
    await page.click('#selectMage');await page.click('#start');await page.click('#moonSelect');await page.click('#worldmapGo');
    assert.equal(await page.locator('.mini span').innerText(),'MONDSCHEINGRAB');
    const moon=await page.evaluate(()=>{
      const r=window.__testRun;
      const unlocked=window.__testProfile.shadowCleared;
      const initial=r.enemies.map(e=>e.type);
      r.time=FiestaBalance.maps.moon.mob.wave_scaling.reduce((sum,w)=>sum+w.duration,0);r.tick(.02);
      return {unlocked,initial,boss:r.boss.type};
    });
    assert(moon.unlocked&&moon.initial.length&&moon.initial.every(type=>type==='zombie'));
    assert.equal(moon.boss,'zombieking');
    await verifyBossCasts(page,dir,'zombieking','mage');
    const moonStaffs=await page.evaluate(()=>{const r=window.__testRun;r.random=()=>0;r.hurt(r.boss,r.boss.hp);return window.__testProfile.staffs;});
    assert(moonStaffs.includes('zeststaff')&&moonStaffs.includes('powerwand'));
    await page.getByRole('button',{name:'Zur Charakterauswahl'}).click();
    await page.evaluate(()=>{window.__testRun.random=Math.random;});
    for(const [area,display,initial,boss,standard,rare] of [['goblin','GOBLINLAGER','goblin','goblinking','powerstaff','spiritwand'],['scaffold','SCHAFOTTPLATZ','prisoner','torturerking','spiritstaff','fairywand']]){
      await page.click('#selectMage');await page.click('#start');await page.click('#'+area+'Select');await page.click('#worldmapGo');
      assert.equal(await page.locator('.mini span').innerText(),display);
      if(area==='goblin')assert(await page.evaluate(()=>!!window.__testMedia.goblinMusic&&window.__testAudio.some(a=>a.src===window.__testMedia.goblinMusic)));
      const result=await page.evaluate(area=>{const r=window.__testRun,initial=r.enemies.map(e=>e.type);r.time=FiestaBalance.maps[area].mob.wave_scaling.reduce((sum,w)=>sum+w.duration,0);r.tick(.02);return {initial,boss:r.boss.type};},area);
      assert(result.initial.length&&result.initial.every(type=>type===initial));assert.equal(result.boss,boss);
      await verifyBossCasts(page,dir,boss,'mage');
      const staffs=await page.evaluate(()=>{const r=window.__testRun;r.random=()=>0;r.hurt(r.boss,r.boss.hp);return window.__testProfile.staffs;});
      assert(staffs.includes(standard)&&staffs.includes(rare));
      await page.getByRole('button',{name:'Zur Charakterauswahl'}).click();
      await page.evaluate(()=>{window.__testRun.random=Math.random;});
    }
    await page.locator("#selectHunter").click();assert.equal(await page.locator("#className").innerText(),"Jäger");await page.locator("#start").click();await page.locator('[data-area="bay"]').click();await page.locator('#worldmapGo').click();await page.evaluate(()=>{const r=window.__testRun;r.need=100;r.xp=15;r.level=5;});await page.waitForTimeout(350);await page.screenshot({path:path.join(dir,'hud-progress-hunter.png')});
    await page.keyboard.press("Space");await page.waitForFunction(()=>document.querySelector("#dash").disabled);
    await page.locator("#pause").click();assert.equal(await page.locator("#dialogTitle").innerText(),"Pause");
    await require("./hunter-effects-browser.cjs")(page);
    await require("./spell-browser.cjs")(page,dir);
    await require("./enemy-effects-browser.cjs")(page,dir);
    await require("./forge-browser.cjs")(page,dir);
    await page.click('#devTools summary');await page.click('#resetProgress');await page.click('#confirmProgressReset');
    await page.locator('#selectMage:visible').waitFor();
    assert(await page.locator('#forgeOpen').isHidden());
    await page.click('#devTools summary');await page.click('#unlockAll');await page.click('#unlockAll');
    assert(await page.locator('#forgeOpen').isVisible());
    assert.match(await page.locator('#devStatus').innerText(),/99/);
    await page.reload();await page.locator('#selectMage:visible').waitFor();
    for(const [cls,variant] of [['Mage','Magische Hose der Mondfinsternis'],['Hunter','Stabile Lederhose der Sonnenfinsternis']]){
      await page.click('#select'+cls);await page.click('#characterOpen');
      const family=cls==='Mage'?'Magierhose':'Lederverstärkte Beinkleider';
      await page.locator('#characterInventory').getByRole('button',{name:family,exact:true}).click();
      await page.locator('#gearVariantOptions').getByRole('button',{name:variant,exact:true}).click();
      assert(await page.locator('#characterEquipment').getByRole('button',{name:'Angelegt: '+variant}).isVisible());
      await page.getByRole('button',{name:'Tier 2 Gear'}).click();
      assert.equal(await page.locator('#characterInventory button').count(),cls==='Mage'?21:3);
      const jewelry=page.locator('#characterInventory [data-jewelry]');
      assert.deepEqual(await jewelry.evaluateAll(items=>items.map(item=>item.dataset.jewelry)),
        ['life_ring','power_ring','life_amulet']);
      assert.deepEqual(await jewelry.evaluateAll(items=>items.map(item=>item.getAttribute('aria-disabled'))),
        [null,null,null]);
      if(cls==='Mage'){
        await page.locator('#characterInventory').getByRole('button',{name:'Reizender Stab',exact:true}).click();
        assert(await page.locator('#characterEquipment').getByRole('button',{name:'Reizender Stab +0'}).isVisible());
      }
      await page.click('#characterClose');
      await page.click('#start');assert.equal(await page.locator('#moonSelect').isVisible(),cls==='Mage');
      if(cls==='Mage')assert(await page.locator('#moonSelect').isEnabled());
      await page.keyboard.press('Escape');
    }
    const unlocked=await page.evaluate(()=>window.__testProfile);
    assert.equal(unlocked.runs,0);
    for(const name of ['Elrue','Lix','Xir','Karis']){
      assert.equal(unlocked.materials[name],99);assert.equal(unlocked.materialsByTier['2'][name],99);
    }
    await page.click('#forgeOpen');assert(await page.locator('#forgeBoard').isVisible());await page.keyboard.press('Escape');
    await require('./mine-browser.cjs')(page,dir);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(gameRequests,[]);
    console.log("Folder selection, local conversion, gameplay, desktop and cache passed on a separate static host");
  }finally{if(browser)await browser.close();if(server)server.kill();fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
