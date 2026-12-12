const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
  const page=await browser.newPage({viewport:{width:1100,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(fs.readFileSync(path.join(root,'index.html'),'utf8'));await page.evaluate(config=>{window.FiestaBalance=config},require('../balancing'));for(const n of ['style.css','forge.css'])await page.addStyleTag({path:path.join(root,n)});
  for(const n of ['hub.js','forge.js','forge-ui.js','assets/roumen.js'])await page.addScriptTag({path:path.join(root,n)});
  await page.evaluate(()=>{document.querySelector('#welcome').hidden=true;document.querySelector('#title').hidden=false;const p=window.p=FiestaForge.fresh();p.weapon=7;p.hunter.bows.push('crossbow');FiestaForge.selectBow(p,'crossbow');p.materials.Elrue=2;document.querySelector('#forgeOpen').hidden=false;mountForge(FIESTA_ASSETS.forge,p,()=>{},()=>{},()=>'hunter',FIESTA_ASSETS.forge.art.weapon);});
  await page.locator('#forgeOpen').click();assert.equal(await page.locator('#forgeWeapon').innerText(),'Stahlarmbrust +0');assert.match(await page.locator('#forgeStats').innerText(),/26 Grundschaden/);
  await page.locator('#forgeWeaponSlot').hover();assert.match(await page.locator('#tooltipDamage').innerText(),/Waffenschaden: 26/);
  await page.evaluate(()=>{const old=Math.random;Math.random=()=>{Math.random=old;return .5;};});await page.locator('#enhance').click();await page.waitForFunction(()=>document.querySelector('#forgeBoard').dataset.phase==='complete');
  assert.equal(await page.evaluate(()=>p.hunter.weapon),1);assert.equal(await page.evaluate(()=>p.weapon),7);assert.deepEqual(errors,[]);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
