const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),{spawn}=require("node:child_process");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");

const root=path.resolve(__dirname,".."),port=Number(process.env.TEST_VALTARA_PORT||43827);
const client=process.env.FIESTA_CLIENT_DIR||"C:/Program Files (x86)/Glyph/Games/FiestaOnline/DE";
const save="fiesta-survivors.gear.v2",screens=["Rou.PNG","RouCos03.PNG","Job1_Dn01.PNG","EldCem01.PNG","EldGbl01.PNG","EldPri02.PNG","WarBL.png","Job2_Dn01.PNG","Valtara.png"];

(async()=>{
  const scratch=path.join(root,".build-tools");
  fs.mkdirSync(scratch,{recursive:true});
  const temp=fs.mkdtempSync(path.join(scratch,"valtara-browser-")),folder=path.join(temp,"DE");
  const sourceSet=new Set([...Object.values(require("../tools/map-files.json")).flat(),
    ...screens.map(image=>"resmenu/loading/"+image),"ressound/EldN.mp3"]);
  for(const file of sourceSet){
    const target=path.join(folder,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(client,file),target);
  }
  const server=spawn(process.execPath,["server.cjs"],{cwd:root,env:{...process.env,FIESTA_PORT:String(port)},windowsHide:true,stdio:"ignore"});
  let browser;
  try{
    browser=await chromium.launch({channel:"chrome",headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:"reduce"});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    page.on("console",message=>{if(message.type()==="error")console.error(message.text());});
    await page.addInitScript(key=>{
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({hub:{wallet:{copper:63,silver:3}}}));
      localStorage.setItem("fiesta-survivors.muted","1");
      Object.defineProperty(window,"FiestaGame",{configurable:true,set(value){
        const Original=value.Run;
        value.Run=class extends Original{constructor(...args){super(...args);window.testRun=this;}};
        Object.defineProperty(window,"FiestaGame",{value,configurable:true});
      }});
      Object.defineProperty(window,"mountCharacter",{configurable:true,set(value){
        Object.defineProperty(window,"mountCharacter",{value:(profile,...args)=>{
          window.testProfile=profile;
          return value(profile,...args);
        },configurable:true});
      }});
      Object.defineProperty(window,"FiestaRenderer",{configurable:true,set(value){
        const Original=value;
        Object.defineProperty(window,"FiestaRenderer",{value:class extends Original{
          constructor(...args){super(...args);window.testRenderer=this;}
        },configurable:true});
      }});
    },save);
    page.setDefaultTimeout(45000);
    await page.goto("http://127.0.0.1:"+port);
    console.log("Archiving the original client sources …");
    await page.locator("#folderInput").setInputFiles(folder);
    await page.locator("#selectMage:visible").waitFor({timeout:600000});
    async function enter(classButton){
      await page.locator(classButton).click();await page.locator("#start").click();
      await page.locator("#valtaraSelect").click();await page.locator("#worldmapGo").click();
      console.log("Opening Valtara from",classButton);
      await page.waitForFunction(()=>!document.querySelector("#hubHud").hidden||!document.querySelector("#mapRetry").hidden,null,{timeout:600000});
      assert(await page.locator("#mapRetry").isHidden(),await page.locator("#mapLoadingState").innerText());
    }
    await enter("#selectMage");
    const originals=await page.evaluate(()=>({models:["heba","ardni"].map(id=>testRenderer.actors[id]?.length),
      scene:testRenderer.scenes.valtara.length,origin:testRun.nav.mapOrigin,enemies:testRun.enemies.length}));
    assert(originals.models.every(parts=>parts>0));assert(originals.scene>30);
    assert.deepEqual(originals.origin,{x:47,y:48});assert.equal(originals.enemies,0);
    const visit=async(id,label)=>{
      const button=page.locator(id);
      await button.press("Space");
      await page.getByRole("button",{name:label}).waitFor();
      await button.press("Enter");
    };
    await visit("#hubHeba","Hebas Schriftrollen");
    assert(await page.locator("#hebaShop").isVisible());
    await page.getByRole("button",{name:"Schriftrolle der Vitalität kaufen",exact:true}).click();
    assert.match(await page.locator("#hebaStatus").innerText(),/für alle Klassen aktiv/);
    assert(await page.getByRole("button",{name:"Schriftrolle der Vitalität ist aktiv"}).isDisabled());
    await page.keyboard.press("Escape");
    assert(await page.locator("#hebaShop").isHidden());
    await page.setViewportSize({width:900,height:620});
    await visit("#hubArdni","Bei Ardni verstärken");
    assert.match(await page.locator("#forgeTitle").innerText(),/Schmied Ardni/);
    assert.equal(await page.locator("#forgeCost").innerText(),"8 Kupfer");
    await page.locator("#enhance").click();
    assert.match(await page.locator("#forgeResult").innerText(),/auf \+1 verstärkt/);
    assert(await page.locator("#enhance").isDisabled());
    await page.keyboard.press("Escape");
    assert(await page.locator("#forge").isHidden());
    await page.waitForFunction(()=>document.querySelector("#hubWallet").textContent.startsWith("0 Kupfer ·"));
    const stored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),save);
    assert.deepEqual(stored.hub,{wallet:{copper:0,silver:0,gold:0,gem:0},scrolls:["vitality"]});
    assert.equal(stored.weapon,1);
    await page.setViewportSize({width:1100,height:720});
    await page.evaluate(()=>{for(const id of FiestaHub.ids)testProfile.hub.wallet[id]=999999;});
    await page.locator("#hubArdni").press("Space");
    const wallet=await page.locator("#forgeWallet").evaluate(panel=>{
      const bounds=panel.getBoundingClientRect(),cost=document.querySelector("#forgeCost").getBoundingClientRect();
      return {withinPanel:[...panel.querySelectorAll("dt,dd")].every(node=>{
        const text=node.getBoundingClientRect();
        return node.scrollWidth<=node.clientWidth&&text.left>=bounds.left&&text.right<=bounds.right;
      }),separate:bounds.bottom<=cost.top,values:[...panel.querySelectorAll("dd")].map(node=>node.textContent)};
    });
    assert(wallet.withinPanel&&wallet.separate);
    assert.deepEqual(wallet.values,Array(4).fill("999.999"));
    if(process.env.TEST_VALTARA_SCREEN_DIR){
      fs.mkdirSync(process.env.TEST_VALTARA_SCREEN_DIR,{recursive:true});
      await page.screenshot({path:path.join(process.env.TEST_VALTARA_SCREEN_DIR,"ardni-max-1100.png")});
    }
    await page.keyboard.press("Escape");
    await page.reload();
    await enter("#selectHunter");
    assert.equal(await page.evaluate(()=>testRun.player.maxHP-FiestaGame.maxHealth(1,"hunter")),12);
    await page.locator("#hubTravel").click();await page.locator('[data-area="roumen"]').click();await page.locator("#worldmapGo").click();
    await page.locator("#pause").waitFor({timeout:600000});
    assert.equal(await page.evaluate(()=>testRun.player.maxHP-FiestaGame.maxHealth(1,"hunter")),12);
    assert.deepEqual(errors,[]);
    console.log("Native Valtara, keyboard navigation, both shops, reload and combat bonuses passed.");
  }finally{
    await browser?.close();
    server.kill();
    if(fs.existsSync(temp)&&path.dirname(fs.realpathSync(temp))===fs.realpathSync(scratch))
      fs.rmSync(temp,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
