const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{for(const viewport of [{width:1100,height:720},{width:1440,height:900}]){
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(fs.readFileSync(path.join(root,'index.html'),'utf8'));await page.evaluate(config=>{window.FiestaBalance=config},require('../balancing'));
  for(const n of ['style.css','character.css'])await page.addStyleTag({path:path.join(root,n)});
  for(const n of ['armor-data.js','hub.js','forge.js','character.js'])await page.addScriptTag({path:path.join(root,n)});
  await page.evaluate(()=>{document.querySelector('#welcome').hidden=true;document.querySelector('#title').hidden=false;window.profile=FiestaForge.fresh();profile.staffs.push('longstaff','magicstaff');profile.hunter.bows.push('longbow','lightbow');window.chosen='mage';mountCharacter(profile,()=>{},()=>{},null,null,()=>({level:1,hp:80,maxHP:80,damage:16}),()=>chosen);});
  await page.locator('#characterOpen').click();await page.getByRole('button',{name:'Langstab',exact:true}).click();assert.equal(await page.evaluate(()=>profile.staff),'longstaff');
  await page.getByRole('button',{name:'Magierstab',exact:true}).click();assert.equal(await page.evaluate(()=>profile.staff),'magicstaff');
  await page.locator('#characterClose').click();await page.evaluate(()=>chosen='hunter');await page.locator('#characterOpen').click();
  await page.getByRole('button',{name:'Leichter Bogen',exact:true}).click();assert.equal(await page.evaluate(()=>profile.hunter.bow),'lightbow');
  await page.getByRole('button',{name:'Langbogen',exact:true}).click();assert.equal(await page.evaluate(()=>profile.hunter.bow),'longbow');
  assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
