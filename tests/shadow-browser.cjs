const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {spawn}=require("node:child_process");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");

(async()=>{
  const app=path.resolve(__dirname,".."),dir=path.join(__dirname,".screens");
  fs.mkdirSync(dir,{recursive:true});
  const port=Number(process.env.TEST_FIESTA_PORT||43963);
  const server=spawn(process.execPath,[path.join(app,"server.cjs")],{env:{...process.env,FIESTA_PORT:String(port)},windowsHide:true});
  let browser;
  try{
    browser=await chromium.launch({channel:"chrome",headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
    const page=await browser.newPage({viewport:{width:1100,height:720}}),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    // The full import test covers the browser converter. Here reuse its native
    // pack format to rapidly check populated, late-game rendering on both sizes.
    await page.route("**/assets/roumen.js",route=>route.fulfill({path:path.join(app,"assets","roumen.js"),contentType:"text/javascript"}));
    await page.route("**/boot.js",route=>route.fulfill({contentType:"text/javascript",body:`
      (async()=>{await FiestaBalanceReady;const script=document.createElement('script');
      script.src='assets/roumen.js';document.body.append(script);await new Promise(r=>script.onload=r);
      const Base=FiestaGame.Run;FiestaGame.Run=class extends Base{constructor(...args){super(...args);window.testRun=this;}};
      document.getElementById('welcome').hidden=true;document.body.dataset.mode='title';FiestaStart(FIESTA_ASSETS,{});})();
    `}));
    await page.goto("http://127.0.0.1:"+port);
    await page.locator("#selectMage:visible").click();await page.locator("#start").click();
    await page.locator("#shadowSelect").click();await page.locator("#worldmapGo").click();
    for(const width of [1100,1440]){
      await page.setViewportSize({width,height:width===1440?900:720});
      for(const scene of ["door","fog","dark"]){
        await page.evaluate(scene=>{
          const r=window.testRun;r.start();r.player.inv=999;r.spawnClock=999;
          const room=scene==="dark"?2:0;
          for(let i=0;i<room;i++){
            r.dungeon.elapsed=75;r.updateDungeon(.01);
            const [a,b,c,d]=r.nav.rooms[i+1].bounds;
            Object.assign(r.player,r.nav.point(r.nav.nearest((a+c)/2,(b+d)/2)));r.updateDungeon(.01);
          }
          const pos=scene==="dark"?[77,108.75]:scene==="fog"?[20.5,27]:[20.5,29];
          if(scene!=="door"){r.dungeon.elapsed=75;r.updateDungeon(.01);r.time+=5;}
          Object.assign(r.player,{x:pos[0],y:pos[1]});r.updateDungeon(1);
          if(scene==="door")r.spawn("skeleton",0,0,[22.5,29]);
          r.spawnClock=999;r.attackClock=999;r.events=[];
        },scene);
        await page.waitForTimeout(950);
        assert.equal(await page.evaluate(()=>window.testRun.phase),"playing");
        const glError=await page.evaluate(()=>document.querySelector("canvas").getContext("webgl").getError());
        assert.equal(glError,0);
        await page.screenshot({path:path.join(dir,"shadow-"+scene+"-"+width+".jpg")});
      }
    }
    assert.deepEqual(errors,[]);
    console.log("Dungeon entrance, spreading fog and guarded blue corridor rendered on two desktop window sizes.");
  }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
