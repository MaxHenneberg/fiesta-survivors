const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),{spawn}=require("node:child_process");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.resolve(__dirname,".."),port=Number(process.env.TEST_MAP_PORT||43819);
const client=process.env.FIESTA_CLIENT_DIR||"C:/Program Files (x86)/Glyph/Games/FiestaOnline/DE";
(async()=>{
 const scratch=path.join(root,".build-tools");fs.mkdirSync(scratch,{recursive:true});
 const temp=fs.mkdtempSync(path.join(scratch,"map-entry-")),folder=path.join(temp,"DE"),userData=path.join(temp,"profile");
 const manifest=require("../tools/map-files.json"),screens=["Rou.PNG","RouCos03.PNG","Job1_Dn01.PNG","EldCem01.PNG","EldGbl01.PNG","EldPri02.PNG","WarBL.png"];
 for(const rel of new Set([...Object.values(manifest).flat(),...screens.map(s=>"resmenu/loading/"+s),"ressound/Interface/SFX_Click.wav"])){
   const out=path.join(folder,rel);fs.mkdirSync(path.dirname(out),{recursive:true});fs.copyFileSync(path.join(client,rel),out);
 }
 const server=spawn(process.execPath,["server.cjs"],{cwd:root,env:{...process.env,FIESTA_PORT:String(port)},windowsHide:true,stdio:"ignore"});
 let context;
 const errors=[];
 async function browser(){
   context=await chromium.launchPersistentContext(userData,{channel:"chrome",headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"],viewport:{width:1100,height:720},deviceScaleFactor:0.65});
   await context.addInitScript(()=>{
     window.groups=[];window.drops=0;window.buffers=0;window.textures=0;
     const gl=WebGLRenderingContext.prototype;
     for(const [field,delta,key] of [["createBuffer",1,"buffers"],["deleteBuffer",-1,"buffers"],["createTexture",1,"textures"],["deleteTexture",-1,"textures"]]){
       const orig=gl[field];gl[field]=function(...args){window[key]+=delta;return orig.apply(this,args)};
     }
     document.addEventListener("DOMContentLoaded",()=>{
       const status=document.querySelector("#mapLoadingState");
       new MutationObserver(()=>console.log("Map status",status.textContent)).observe(status,{childList:true});
     });
     const WorkerBase=window.Worker;
     window.Worker=class extends WorkerBase{postMessage(data,...rest){groups.push(data.group);console.log("Converting",data.group);if(data.group===window.failOnce){window.failOnce=null;queueMicrotask(()=>this.onmessage({data:{error:"Testfehler"}}));return;}return super.postMessage(data,...rest);}};
     window.showDirectoryPicker=()=>{throw Error("Unexpected second directory picker")};
   });
   const page=context.pages()[0];page.setDefaultTimeout(30000);
   page.on("pageerror",e=>{errors.push(e.message);console.error("Page error",e.message);});page.on("console",m=>{if(m.type()==="error"||/^(Converting|Map status)/.test(m.text()))console.log(new Date().toISOString(),m.text())});
   await page.goto("http://127.0.0.1:"+port);return page;
 }
 async function activate(control){
   await control.waitFor({state:"visible"});await control.press("Enter");
 }
 async function title(page){
   const mage=page.locator("#selectMage:visible");await mage.waitFor({timeout:600000});await activate(mage);
 }
 async function entry(page,id){
   await activate(page.locator("#start"));const selector={specialization:"#shadowSelect",mine:"#mineSelect"}[id]||'[data-area="'+id+'"]';await activate(page.locator(selector));await activate(page.locator("#worldmapGo"));
   console.log("Entering",id);await page.locator("#mapLoading").waitFor();await page.waitForFunction(()=>{const img=document.querySelector("#mapLoadingImage");return !img.hidden&&img.naturalWidth>100;});
 }
 async function done(page){
   await page.waitForFunction(()=>!document.querySelector("#mapRetry").hidden||document.querySelector("#pause").offsetWidth>0,null,{timeout:450000});
   assert(await page.locator("#mapRetry").isHidden(),await page.locator("#mapLoadingState").innerText());
   if(await page.locator("#overlay").isHidden())await page.keyboard.press("Escape");
   console.log("Leaving map",new Date().toISOString());
   const leave=page.getByRole("button",{name:"Run beenden & Beute sichern"});
   await leave.waitFor({state:"visible"});await leave.press("Enter");await title(page);
 }

 try{
   let page=await browser();
   const wrong=path.join(temp,"wrong");fs.mkdirSync(wrong);fs.writeFileSync(path.join(wrong,"readme"),"");
   await page.locator("#folderInput").setInputFiles(wrong);await page.getByText(/Datei fehlt:/).waitFor();
   if(process.env.TEST_DIRECTORY_HANDLE==="1"){
     // Back the desktop directory picker with actual OPFS handles, not a path-string mock.
     await page.evaluate(()=>{const seed=document.createElement("input");seed.type="file";seed.webkitdirectory=true;seed.id="fixtureRoot";document.body.append(seed);});
     await page.locator("#fixtureRoot").setInputFiles(folder);
     await page.evaluate(async()=>{
       const root=await (await navigator.storage.getDirectory()).getDirectoryHandle("external",{create:true});
       for(const file of document.querySelector("#fixtureRoot").files){
         const pieces=file.webkitRelativePath.split("/").slice(1);const name=pieces.pop();
         let dir=root;for(const part of pieces)dir=await dir.getDirectoryHandle(part,{create:true});
         const sink=await (await dir.getFileHandle(name,{create:true})).createWritable();await sink.write(file);await sink.close();
       }
       document.querySelector("#fixtureRoot").remove();
       Object.defineProperty(navigator,"userAgentData",{value:{platform:"Linux"}});
       window.showDirectoryPicker=async options=>{if(options.mode!=="read")throw Error("Expected read-only access");return root;};
     });
     await page.locator("#chooseFolder").click();
   }else{
     await page.evaluate(()=>window.failOnce="shared");
     await page.locator("#folderInput").setInputFiles(folder);
     await page.getByText("Testfehler",{exact:true}).waitFor({timeout:180000});
     if(process.env.TEST_PRE_SHOUT_ARCHIVE==="1")await page.evaluate(async()=>{
       // This is the committed pointer and raw source inventory of the previous release.
       const c=FiestaMapCache,db=await c.connect(),library=await c.get(db,c.pointer);
       delete library.groups;
       await new Promise((ok,fail)=>{
         const tx=db.transaction("data","readwrite"),store=tx.objectStore("data");store.put(library,c.pointer);
         for(const path of ["reschar/Fighter-m/Fig-m_Bip01_S_MoraleDecrease.kf","reseffect/MoraleDecrease.nif","reseffect/MoraleDecreaseTarget.nif","reseffect/HealingSw1_CS.nif"])
           store.delete(c.sourceKey(library.id,path));
         tx.oncomplete=ok;tx.onabort=()=>fail(tx.error);
       });
       db.close();
     });
     await page.locator("#retrySaved").click();
   }
   await title(page);console.log("Initial title ready");
   assert.deepEqual(await page.evaluate(()=>groups),["shared"]);
   const id=await page.evaluate(async()=>{const c=FiestaMapCache,db=await c.connect(),library=await c.get(db,c.pointer);db.close();if(library.media.length!==1||library.media[0]!=="start")throw Error("Optional audio");return library.id;});
   const baseline=await page.evaluate(()=>[buffers,textures]);console.log("Shared WebGL resources",baseline);
   if(process.env.TEST_DIRECTORY_HANDLE==="1")await page.evaluate(async()=>(await navigator.storage.getDirectory()).removeEntry("external",{recursive:true}));
   await context.close();context=null;fs.renameSync(folder,folder+"-removed");
   page=await browser();await title(page);assert.deepEqual(await page.evaluate(()=>groups),[]);
   const warmBaseline=await page.evaluate(()=>[buffers,textures]);
   await page.evaluate(()=>window.failOnce="roumen");await entry(page,"roumen");await activate(page.locator("#mapRetry"));
   await done(page);assert.deepEqual(await page.evaluate(()=>[buffers,textures]),warmBaseline,"The first run releases its GPU resources and HUD framebuffer");
   await entry(page,"bay");await done(page);
   assert.deepEqual(await page.evaluate(()=>[buffers,textures]),warmBaseline,"Map textures and buffers must return to the same baseline");
   await entry(page,"roumen");await done(page);
   assert.deepEqual(await page.evaluate(()=>groups),["roumen","roumen","bay"]);
   if(process.env.TEST_ALL_MAPS==="1"){
     await page.evaluate(()=>{
       const profile=FiestaForge.fresh();FiestaForge.unlockAll(profile);
       FiestaForge.clearShadow(profile,"mage");profile.staffUpgrades.fairywand=6;FiestaForge.selectStaff(profile,"fairywand");
       for(const id of ["1516","1517","1518","1519"]){FiestaForge.equipArmor(profile,"mage",id);profile.armorUpgrades[id]=6;}
       const reason=FiestaForge.mineAccess(FiestaForge.restore(profile),"mage");if(reason)throw Error(reason);
       localStorage.setItem("fiesta-survivors.gear.v2",JSON.stringify(profile));
     });
     await page.reload();await title(page);
     const extra=["specialization","moon","goblin","scaffold","mine"];
     for(const area of extra){
       await entry(page,area);await done(page);
       assert.deepEqual(await page.evaluate(()=>[buffers,textures]),warmBaseline,area+" release");
       await entry(page,area);await done(page);
     }
     assert.deepEqual(await page.evaluate(()=>groups),extra);
   }
   await activate(page.locator("#reimport"));await page.locator("#welcome:visible").waitFor();
   await page.locator("#folderInput").setInputFiles(folder+"-removed");
   await page.waitForFunction(()=>document.querySelector("#importStatus").textContent.includes("sichern"));
   await page.locator("#cancelImport").click();await page.reload();await title(page);
   assert.equal(await page.evaluate(async()=>{const c=FiestaMapCache,db=await c.connect(),r=await c.get(db,c.pointer);db.close();return r.id;}),id);
   assert.deepEqual(errors,[]);console.log("One selection, browser restart with source folder removed, late conversion, loading art, retry, warm cache and GPU release passed.");
 }finally{await context?.close();server.kill();fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
