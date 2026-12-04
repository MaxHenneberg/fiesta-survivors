const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),port=43791;
(async()=>{const server=http.createServer((req,res)=>{const file=path.join(root,req.url==='/test-assets.js'?'assets/roumen.js':req.url==='/'?'index.html':decodeURIComponent(req.url.slice(1))),relative=path.relative(root,file);if(relative.startsWith('..'+path.sep)||relative==='..'||path.isAbsolute(relative)){res.writeHead(403);return res.end();}const ext=path.extname(file);res.setHeader('Content-Type',ext==='.js'?'text/javascript':ext==='.css'?'text/css':ext==='.json'?'application/json':'text/html');fs.createReadStream(file).on('error',()=>{res.writeHead(404);res.end()}).pipe(res);});await new Promise(ok=>server.listen(port,'127.0.0.1',ok));let browser;try{
 fs.mkdirSync(path.join(root,'tests','.screens'),{recursive:true});browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const viewport of [{width:1100,height:720},{width:1440,height:900}]){
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+port);await page.addScriptTag({url:'http://127.0.0.1:'+port+'/test-assets.js'});await page.evaluate(async()=>{await FiestaBalanceReady;document.querySelector('#welcome').hidden=true;FiestaStart(FIESTA_ASSETS,{});});
  const ids=['Mage','Hunter','Fighter','Cleric'],names=['Magier','Jäger','Krieger','Kleriker'];
  await page.waitForFunction(()=>['Mage','Hunter','Fighter','Cleric'].every(n=>{const r=document.querySelector('#select'+n).getBoundingClientRect();return r.width>0&&r.height>0;}));
  const initial=await page.evaluate(()=>({slots:FIESTA_ASSETS.selectionSlots,cleric:FIESTA_ASSETS.selectionClips.cleric.length,rects:['Mage','Hunter','Fighter','Cleric'].map(n=>{const r=document.querySelector('#select'+n).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})}));
  assert.equal(initial.slots.length,4);assert.equal(initial.cleric,4);
  for(let i=0;i<initial.rects.length;i++)for(let j=i+1;j<initial.rects.length;j++){
   const a=initial.rects[i],b=initial.rects[j];assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'figure targets overlap');
  }
  console.log(viewport.width,JSON.stringify(initial.rects));await page.screenshot({path:path.join(root,'tests','.screens','four-seats-initial-'+viewport.width+'.png')});
  for(let i=0;i<ids.length;i++){
   const target=page.locator('#select'+ids[i]);await target.click();assert.equal(await page.locator('#className').innerText(),names[i]);assert.equal(await target.getAttribute('aria-pressed'),'true');
   for(let j=0;j<ids.length;j++){const r=await page.locator('#select'+ids[j]).boundingBox();assert(r&&Math.abs(r.x-initial.rects[j].x)<1&&Math.abs(r.y-initial.rects[j].y)<1,'figure moved or disappeared: '+ids[j]+' '+JSON.stringify({initial:initial.rects[j],current:r}));}
   await target.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#className').innerText(),names[i]);
  }
  await page.screenshot({path:path.join(root,'tests','.screens','four-seats-'+viewport.width+'.png')});assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Four native seats retain separate mouse and keyboard targets on both desktop sizes.');
}finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
