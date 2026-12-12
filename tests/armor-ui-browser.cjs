const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{for(const viewport of [{width:1100,height:720},{width:1440,height:900}]){
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(fs.readFileSync(path.join(root,'index.html'),'utf8'));await page.evaluate(config=>{window.FiestaBalance=config},require('../balancing'));
  for(const n of ['style.css','character.css'])await page.addStyleTag({path:path.join(root,n)});
  for(const n of ['armor-data.js','hub.js','forge.js','character.js'])await page.addScriptTag({path:path.join(root,n)});
  await page.evaluate(()=>{document.querySelector('#welcome').hidden=true;document.querySelector('#title').hidden=false;window.profile=FiestaForge.fresh();for(const id of ['1501','1503','1506','1504'])FiestaForge.acquireArmor(profile,'mage',id);window.saves=0;mountCharacter(profile,()=>saves++,()=>{}, {equipmentSlots:{2:[165,163],5:[165,200],8:[165,237],11:[165,274]},inventorySlots:Array.from({length:24},(_,i)=>[48+i%6*37,529+Math.floor(i/6)*37])});});
  await page.locator('#characterOpen').click();
  for(const name of ['Novizenhut','Novizenhemd','Magierhose','Magierschuhe'])await page.getByRole('button',{name,exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>profile.equippedArmorSlots),{head:'1501',body:'1503',legs:'1506',feet:'1504'});
  await page.getByRole('button',{name:'Angelegt: Magierhose'}).hover();assert.match(await page.locator('#characterTooltip').innerText(),/Verteidigung:/);
  await page.getByRole('button',{name:'Angelegt: Magierhose'}).click();assert.deepEqual(await page.evaluate(()=>profile.equippedArmorSlots),{head:'1501',body:'1503',feet:'1504'});
  await page.locator('#characterStatsOpen').click();assert.equal(await page.locator('#statusDefense').textContent(),String(await page.evaluate(()=>FiestaForge.armorDefense(profile,'mage'))));
  assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
