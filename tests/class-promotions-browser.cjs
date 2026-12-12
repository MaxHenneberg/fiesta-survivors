const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{spawn}=require("node:child_process");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.resolve(__dirname,".."),port=Number(process.env.TEST_PROMOTION_PORT||43860);
const origin="http://127.0.0.1:"+port,streamed=process.env.TEST_PROMOTION_IMPORT==="1";
const profileKey="fiesta-survivors.gear.v2";
const classes={Mage:"Beschwörer",Hunter:"Großwildjäger",Fighter:"Feldherr",Cleric:"Hohepriester"};

function captureGameplay(){
  Object.defineProperty(window,"FiestaGame",{configurable:true,set(api){
    const Run=api.Run;
    api.Run=class extends Run{
      constructor(...args){super(...args);window.questRun=this;}
    };
    Object.defineProperty(window,"FiestaGame",{value:api,writable:true,configurable:true});
  }});
  Object.defineProperty(window,"FiestaRenderer",{configurable:true,set(Renderer){
    Object.defineProperty(window,"FiestaRenderer",{writable:true,configurable:true,value:class extends Renderer{
      constructor(...args){super(...args);window.questRenderer=this;this.questPoses=new Map();}
      actor(key,...args){
        this.questActor=key;
        try{return super.actor(key,...args);}
        finally{this.questActor=null;}
      }
      drawMesh(mesh,x,y,z,scale,angle,mode,hit,frame,occlude){
        const result=super.drawMesh(mesh,x,y,z,scale,angle,mode,hit,frame,occlude);
        if(frame&&["jokerking","youngRoumen","youngElderine"].includes(this.questActor)){
          const sampled=this.questPoses.get(this.questActor)||new Set();
          sampled.add(frame[0]);this.questPoses.set(this.questActor,sampled);
        }
        return result;
      }
    }});
  }});
}

async function start(page,id){
  await page.locator("#select"+id).click();
  await page.locator("#start").click();
  await page.locator("#promotionSelect").click();
  await page.locator("#worldmapGo").click();
}
const waitPhase=(page,phase)=>page.waitForFunction(value=>window.questRun?.promotion?.phase===value,phase);
const point=(page,key)=>page.evaluate(name=>{
  const run=window.questRun;
  const mark=run.promotion[name];
  Object.assign(run.player,{x:mark.x,y:mark.y});
  Object.getPrototypeOf(Object.getPrototypeOf(run)).tick.call(run,.02);
},key);

(async()=>{
  fs.mkdirSync(path.join(root,".build-tools"),{recursive:true});
  const dir=fs.mkdtempSync(path.join(root,".build-tools","promotion-chrome-")),results=process.env.FIESTA_PROMOTION_SCREENS;
  if(results)fs.mkdirSync(results,{recursive:true});
  const server=spawn(process.execPath,["server.cjs"],{cwd:root,env:{...process.env,FIESTA_PORT:String(port)},windowsHide:true,stdio:["ignore","pipe","inherit"]});
  let browser,assetServer;
  try{
    await new Promise((ok,fail)=>{server.stdout.once("data",ok);server.once("error",fail);});
    browser=await chromium.launch({channel:"chrome",headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];
    page.on("pageerror",error=>{errors.push(error.message);console.error(error.message);});
    await page.addInitScript(captureGameplay);
    if(!streamed){
      const assetFile=path.join(root,"assets","roumen.js"),stat=fs.statSync(assetFile);
      assetServer=http.createServer((request,response)=>{
        response.writeHead(200,{"Content-Type":"text/javascript","Content-Length":stat.size});
        fs.createReadStream(assetFile).pipe(response);
      });
      await new Promise((ok,fail)=>{assetServer.once("error",fail);assetServer.listen(0,"127.0.0.1",ok);});
      const assetUrl="http://127.0.0.1:"+assetServer.address().port+"/qa-promotion-assets.js";
      await page.route("**/boot.js",route=>route.fulfill({contentType:"text/javascript",body:
        "(async()=>{await FiestaBalanceReady;const script=document.createElement('script');script.src="+JSON.stringify(assetUrl)+";await new Promise((ok,fail)=>{script.onload=ok;script.onerror=fail;document.head.append(script)});document.querySelector('#welcome').hidden=true;FiestaStart(FIESTA_ASSETS,{})})().catch(error=>{throw error});"}));
    }
    await page.goto(origin);

    if(streamed){
      const client=process.env.FIESTA_CLIENT_DIR||"C:/Program Files (x86)/Glyph/Games/FiestaOnline/DE";
      const screens=["Rou.PNG","RouCos03.PNG","Job1_Dn01.PNG","EldCem01.PNG","EldGbl01.PNG","EldPri02.PNG","WarBL.png","Job2_Dn01.PNG","Valtara.png"];
      const manifest=require("../tools/map-files.json");
      const sourceSet=new Set([...Object.values(manifest).flat(),...screens.map(screen=>"resmenu/loading/"+screen)]);
      const sourcePath=path.join(dir,"DE"),binaries=["Job2_Dn01.mp3","Job2_Dn02.mp3","SFX_StickSpin.WAV"];
      for(const rel of [...sourceSet,...binaries.map(name=>"ressound/"+name)]){
        const to=path.join(sourcePath,rel);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(path.join(client,rel),to);
      }
      await page.locator("#folderInput").setInputFiles(sourcePath);
    }
    await page.locator("#selectMage:visible").waitFor({timeout:420000});
    await page.locator("#devTools summary").click();await page.locator("#unlockAll").click();
    await page.locator("#devTools summary").click();

    if(streamed){
      const archived=await page.evaluate(async()=>{
        const db=await FiestaMapCache.connect(),pointer=FiestaMapCache.pointer;
        const library=await FiestaMapCache.get(db,pointer);
        const snapshot=structuredClone(library);
        library.groups.promotion=library.groups.promotion.filter(file=>!file.includes("MapLinkGate3"));
        await FiestaMapCache.put(db,pointer,library);db.close();
        return snapshot;
      });
      await page.reload();await page.locator("#selectMage:visible").waitFor({timeout:120000});
      await start(page,"Mage");
      await page.getByRole("button",{name:"Fiesta-Ordner neu einlesen"}).waitFor();
      assert.match(await page.locator("#mapLoadingState").innerText(),/Originalmodelle/);
      await page.getByRole("button",{name:"Fiesta-Ordner neu einlesen"}).click();
      await page.locator("#chooseFolder:visible").waitFor();
      assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).shadowClearedByClass.mage,profileKey),true);
      await page.evaluate(async record=>{
        const db=await FiestaMapCache.connect();await FiestaMapCache.put(db,FiestaMapCache.pointer,record);db.close();
      },archived);
      await page.reload();await page.locator("#selectMage:visible").waitFor({timeout:120000});
    }

    for(const [index,[id,title]] of Object.entries(classes).entries()){
      const viewport=index%2?{width:1100,height:720}:{width:1440,height:900};
      await page.setViewportSize(viewport);
      await start(page,id);
      await page.waitForFunction(()=>window.questRun?.promotion?.phase==="briefing",null,{timeout:420000});
      assert.match(await page.locator(".mini span").innerText(),/KARTENHALLE/);
      const assets=await page.evaluate(()=>{
        const renderer=window.questRenderer,effects=renderer.spellEffects,draw=effects.originalQuestClip||effects.clip;
        effects.originalQuestClip=draw;
        const layers=()=>Object.fromEntries(Object.entries(effects.clips.promotionRoulette||{}).map(([id,seq])=>[id,seq.layers.length]));
        window.roomEffectDraws=[];
        effects.clip=function(kind,stage,x,y,z,angle,age,...extra){
          if(!kind.startsWith("promotion"))return draw.call(this,kind,stage,x,y,z,angle,age,...extra);
          const gl=renderer.gl,drawElements=gl.drawElements;
          let indices=0;
          gl.drawElements=function(mode,count,type,offset){indices+=count;return drawElements.call(this,mode,count,type,offset);};
          try{return draw.call(this,kind,stage,x,y,z,angle,age,...extra);}
          finally{
            gl.drawElements=drawElements;
            if(indices)window.roomEffectDraws.push({kind,stage,age,indices});
          }
        };
        return {hall:[...new Set(renderer.scene.map(mesh=>mesh.nativeHall).filter(Boolean))].sort(),
          layers:layers(),portal:effects.clips.promotionPortal?.flight.layers.length};
      });
      assert.deepEqual(assets.hall,["cards","die1","die2","die3","die4","die5","die6","floor","lever","rim","sky"]);
      assert.equal(Object.keys(assets.layers).length,7);
      assert(assets.layers.off>=3);
      for(let i=1;i<=6;i++)assert(assets.layers["move"+i]>=9);
      assert(assets.portal>=10);
      await page.keyboard.down("KeyW");await waitPhase(page,"roulette");await page.keyboard.up("KeyW");
      await page.evaluate(()=>window.questRun.random=()=>.52);
      const wheel=page.locator("#promotionControls"),spin=page.locator("#promotionSpin");
      await wheel.waitFor();assert(await spin.isDisabled());
      assert.equal(await page.locator("#toast").evaluate(el=>el.style.opacity),"0");
      assert.doesNotMatch(await page.locator("#promotionGuide").innerText(),/steht auf|Feld [1-6]/);
      if(results)await page.screenshot({path:path.join(results,"wheel-"+viewport.width+".png")});
      const wrong=index===0;
      if(wrong){
        const [x,y]=await page.evaluate(()=>{
          const e=window.questRun.promotion.emblems[0];return window.questRenderer.screen(e.x,e.y,e.z);
        });
        await page.mouse.click(x,y);
        const lever=await page.evaluate(()=>{
          const e=window.questRun.promotion.wheel;return window.questRenderer.screen(e.x,e.y,1.25);
        });
        await page.mouse.click(...lever);
      }else if(index===1){
        await page.keyboard.press("4");await spin.focus();await page.keyboard.press("Enter");
      }else{
        await page.locator("#promotionSectors button").nth(3).click();await spin.click();
      }
      await waitPhase(page,"spin");
      await page.waitForFunction(()=>window.roomEffectDraws.filter(draw=>draw.kind==="promotionRoulette"&&
        draw.stage==="move4"&&draw.age>1&&draw.age<9).length>3);
      if(results)await page.screenshot({path:path.join(results,"spin-"+viewport.width+".png")});
      await waitPhase(page,"result");
      await page.getByText("Das Rad steht auf IV.").waitFor();
      if(wrong){
        await waitPhase(page,"guards");
        assert.deepEqual(await page.evaluate(()=>[...new Set(window.questRun.enemies.map(enemy=>enemy.type))]),["cloverGuard","diamondGuard"]);
        await page.evaluate(()=>{const run=window.questRun;for(const guard of run.enemies)run.hurt(guard,guard.hp);});
        await waitPhase(page,"roulette");
        await page.locator("#promotionSectors button").nth(5).click();await spin.click();
        await waitPhase(page,"result");await page.getByText("Das Rad steht auf VI.").waitFor();
      }
      await waitPhase(page,"joker");
      await page.evaluate(()=>{window.questRun.player.inv=60;window.questRun.attackClock=60;window.questRun.spellClocks={fire:60,ice:60,lightning:60};});
      if(index<2){
        for(const [skill,firstIndex] of [["jokerFan",16],["jokerRing",33]]){
          await page.waitForFunction(key=>window.questRun.boss?.cast?.skill.id===key&&!window.questRun.boss.cast.resolved,skill);
          await page.waitForFunction(start=>[...(window.questRenderer.questPoses.get("jokerking")||[])].filter(pose=>pose>=start&&pose<start+11).length>=4,firstIndex);
          if(results)await page.screenshot({path:path.join(results,skill+"-"+viewport.width+".png")});
          await page.waitForFunction(key=>window.questRun.boss?.cast?.skill.id===key&&window.questRun.boss.cast.resolved,skill);
        }
      }
      await page.evaluate(()=>{const run=window.questRun;run.hurt(run.boss,run.boss.hp);});
      await waitPhase(page,"portal");
      await page.evaluate(()=>{
        const run=window.questRun,{x,y}=run.promotion.portal;
        Object.assign(run.player,run.nav.point(run.nav.nearest(x,y-3)));
      });
      await page.waitForFunction(()=>window.roomEffectDraws.filter(draw=>draw.kind==="promotionPortal").length>4);
      if(results)await page.screenshot({path:path.join(results,"portal-"+viewport.width+".png")});
      await page.keyboard.down("KeyW");await waitPhase(page,"rally");await page.keyboard.up("KeyW");
      await page.waitForFunction(()=>document.querySelector(".mini span").textContent==="ALTE ELFENWÄLDER");
      assert.deepEqual(await page.evaluate(()=>window.questRun.promotion.defenders.map(ally=>ally.type)),["youngRoumen","youngElderine"]);
      await page.waitForFunction(()=>window.questRenderer.questPoses.has("youngRoumen")&&window.questRenderer.questPoses.has("youngElderine"));
      await point(page,"camp");await waitPhase(page,"defense");
      const objective=await page.locator("#promotionObjective").boundingBox();
      assert(objective.x>=0&&objective.x+objective.width<=viewport.width&&objective.y+objective.height<viewport.height);
      await page.waitForFunction(()=>document.querySelectorAll("#promotionDefenders img:not([hidden])").length===2);
      if(results)await page.screenshot({path:path.join(results,"forest-"+viewport.width+".png")});
      await page.evaluate(()=>{
        const run=window.questRun,tick=Object.getPrototypeOf(Object.getPrototypeOf(run)).tick;
        const timeout=run.time+65;
        while(run.phase==="playing"&&run.time<timeout){
          for(const enemy of run.enemies)if(enemy.hp>0)run.hurt(enemy,enemy.hp);
          tick.call(run,.25);
        }
      });
      await page.getByText("Zweite Spezialisierung erhalten: "+title+".",{exact:false}).waitFor();
      await page.getByRole("button",{name:"Zur Charakterauswahl"}).click();
      const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),profileKey);
      assert.equal(saved.promotionClearedByClass[id.toLowerCase()],true);
      console.log("Klassenaufstieg geprüft",id,title,viewport.width+"×"+viewport.height);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser?.close();assetServer?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
