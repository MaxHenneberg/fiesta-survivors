const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {for(const viewport of [{width:1100,height:800},{width:390,height:844},{width:568,height:320}]){
  const page=await browser.newPage({viewport});
  await page.setContent(fs.readFileSync(path.join(root,'index.html'),'utf8'));
  await page.addStyleTag({path:path.join(root,'style.css')});
  await page.evaluate(()=>{document.querySelector('#hud').hidden=false;document.querySelector('#toast').textContent='Der Schleimkönig naht!';});
  const hud=await page.locator('.native-status').boundingBox(), clock=await page.locator('.quest-timer').boundingBox();
  assert(hud&&clock,'HUD and timer must be visible');
  assert.equal(viewport.width-clock.x-clock.width,8,'Kingdom Quest timer stays at the right edge');
  assert(hud.x>=0&&hud.y>=0&&hud.x+hud.width<=viewport.width,'HUD must fit the viewport');
  assert(hud.x+hud.width<=clock.x||clock.x+clock.width<=hud.x||hud.y+hud.height<=clock.y||clock.y+clock.height<=hud.y,'timer must not cover HUD');
  const toast=await page.locator('#toast').boundingBox();
  assert(clock.y+clock.height<=toast.y||toast.y+toast.height<=clock.y,'timer does not cover wave announcements');
  await page.close();
 }}finally{await browser.close()}
 console.log('Native HUD and timer fit desktop and mobile.');
})().catch(e=>{console.error(e);process.exitCode=1});
