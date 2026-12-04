const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const http=require('node:http'),fs=require('node:fs');const assert=require('node:assert/strict');const path=require('node:path');
const root=path.resolve(__dirname,'..'),port=43789;
(async()=>{const server=http.createServer((req,res)=>{const file=path.join(root,req.url==='/test-assets.js'?'assets/roumen.js':req.url==='/'?'index.html':decodeURIComponent(req.url.slice(1)));const relative=path.relative(root,file);if(relative.startsWith('..'+path.sep)||relative==='..'||path.isAbsolute(relative)){res.writeHead(403);return res.end();}const ext=path.extname(file);res.setHeader('Content-Type',ext==='.js'?'text/javascript':ext==='.css'?'text/css':ext==='.json'?'application/json':'text/html');fs.createReadStream(file).on('error',()=>{res.writeHead(404);res.end()}).pipe(res);});await new Promise(ok=>server.listen(port,'127.0.0.1',ok));let browser;try{
 fs.mkdirSync(path.join(root,'tests','.screens'),{recursive:true});
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [cls,label,weapon] of [['fighter','Krieger','Kurzschwert'],['cleric','Kleriker','Kurzer Knüppel']]){
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>Object.defineProperty(window,'FiestaGame',{configurable:true,set(value){let Base=value.Run;value.Run=class extends Base{constructor(...a){super(...a);window.testRun=this}};Object.defineProperty(window,'FiestaGame',{value,writable:true,configurable:true});}}));
  for(let tries=0;;tries++){try{await page.goto('http://127.0.0.1:'+port);break}catch(e){if(tries>20)throw e;await page.waitForTimeout(100);}}
  await page.addScriptTag({url:'http://127.0.0.1:'+port+'/test-assets.js'});
  await page.evaluate(async()=>{await FiestaBalanceReady;document.querySelector('#welcome').hidden=true;FiestaStart(FIESTA_ASSETS,{});});
  await page.locator('#choose'+(cls==='fighter'?'Fighter':'Cleric')).click({timeout:60000});
  assert.equal(await page.locator('#className').innerText(),label);
  await page.screenshot({path:path.join(root,'tests','.screens',cls+'-selection.png')});
  await page.locator('#devTools').evaluate(el=>el.open=true);await page.click('#unlockAll');
  await page.click('#characterOpen');assert(await page.getByRole('button',{name:weapon+' +0',exact:true}).isVisible());
  await page.getByRole('button',{name:'Tier 2 Gear'}).click();
  const rare=cls==='fighter'?'Stegschwert des Zombiekönigs':'Stämmiger Totschläger des Zombiekönigs';
  const rareButton=page.locator('#characterInventory').getByRole('button',{name:rare,exact:true});assert.equal(await rareButton.getAttribute('aria-disabled'),null);await rareButton.click();
  assert(await page.locator('#characterEquipment').getByRole('button',{name:rare+' +0',exact:true}).isVisible());
  await page.click('#characterClose');await page.click('#start');await page.getByRole('button',{name:'Roumen auswählen'}).click();await page.click('#worldmapGo');
  assert.equal(await page.evaluate(()=>testRun.classId),cls);
  assert.equal(await page.locator('#hud').getAttribute('hidden'),null);
  await page.screenshot({path:path.join(root,'tests','.screens',cls+'-game.png')});
  await page.evaluate(()=>{testRun.xp=testRun.need;testRun.levelUp()});
  await page.locator('#overlay:visible .choice').first().waitFor();assert.equal(await page.locator('#overlay:visible .choice img[src^="data:image/png"]').count(),3);
  await page.screenshot({path:path.join(root,'tests','.screens',cls+'-class.png')});
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Fighter and cleric select, inventory, start and original skill choices passed.');
}finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
