const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),screens=path.join(root,'.build-tools','tooltip-check');global.window={};require('../assets/roumen');
(async()=>{fs.mkdirSync(screens,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{for(const viewport of [{width:1100,height:720},{width:1440,height:900}]){
 const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setContent(fs.readFileSync(path.join(root,'index.html'),'utf8'));await page.evaluate(config=>window.FiestaBalance=config,require('../balancing'));
 for(const css of ['style.css','forge.css','character.css'])await page.addStyleTag({path:path.join(root,css)});for(const js of ['armor-data.js','forge.js','pets.js','character.js','forge-ui.js'])await page.addScriptTag({path:path.join(root,js)});
 const {character,forge,dropIcons,armorIcons}=window.FIESTA_ASSETS;
 await page.evaluate(({character,forge,dropIcons,armorIcons})=>{document.body.classList.add('native-menu');document.body.dataset.mode='title';document.querySelector('#welcome').hidden=true;document.querySelector('#title').hidden=false;document.querySelector('#forgeOpen').hidden=false;window.profile=FiestaForge.fresh();FiestaForge.unlockAll(profile);profile.weapon=7;profile.staffUpgrades.shortstaff=7;profile.staffUpgrades.fairywand=7;profile.armorUpgrades['1506']=7;profile.jewelryUpgrades.life_ring=7;const ch=mountCharacter(profile,()=>{},()=>{},character,null,undefined,()=> 'mage',{dropIcons,armorIcons});mountForge(forge,profile,()=>{},()=>{},()=> 'mage',null,{...dropIcons,...armorIcons},ch);},{character,forge,dropIcons,armorIcons});
 await page.locator('#forgeOpen').click();
 async function compare(locator,label,expectedName,expectedDamage,expectedColor){
   await locator.hover();const inv=page.locator('#characterTooltip');assert(await inv.isVisible());const original=await inv.innerText();
   assert(original.includes(expectedName));assert(original.includes(expectedDamage));
   assert.equal(await inv.locator('.tip-name,.tip-jewelry').evaluate(el=>getComputedStyle(el).color),expectedColor);assert.equal(await inv.locator('.tip-name,.tip-jewelry').evaluate(el=>getComputedStyle(el).fontWeight),'400');
   await page.screenshot({path:path.join(screens,`${label}-inventory-${viewport.width}.png`)});
   await locator.click({button:'right'});await page.locator('#forgeWeaponSlot').hover();const tip=page.locator('#weaponTooltip');assert(await tip.isVisible());assert.equal(await tip.innerText(),original);
   for(const node of [inv,tip]){const style=await node.evaluate(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.fontWeight,s.fontSize,s.lineHeight]});assert.deepEqual(style,['rgba(2, 8, 11, 0.88)','400','13px','15.99px']);}
   assert.equal(await tip.locator('#tooltipWeapon').evaluate(el=>getComputedStyle(el).fontWeight),'400');assert.equal(await tip.locator('#tooltipWeapon').evaluate(el=>getComputedStyle(el).fontSize),'13px');
   assert.equal(await tip.locator('#tooltipWeapon').evaluate(el=>getComputedStyle(el).color),expectedColor);
   const enhancedWeapon=label==='weapon7'||label==='fairy7';assert.equal(await tip.locator('.tip-enhanced').count(),enhancedWeapon?1:0);assert.equal(await tip.locator('.tooltip-rule').count(),0);
   assert.equal(await tip.locator('#tooltipDamage').evaluate(el=>getComputedStyle(el).color),enhancedWeapon?'rgb(255, 255, 0)':'rgb(255, 255, 255)');
   await page.screenshot({path:path.join(screens,`${label}-forge-${viewport.width}.png`)});
 }
 await compare(page.getByRole('button',{name:'Langstab',exact:true}),'weapon0','Langstab','Waffenschaden: 15','rgb(255, 255, 255)');
 await compare(page.getByRole('button',{name:'Kurzstab',exact:true}),'weapon7','Kurzstab +7','Waffenschaden: 16 (+6)','rgb(255, 255, 255)');
 await compare(page.locator('#characterInventory [data-armor-id="1501"]'),'armor0','Novizenhut','Verteidigung: 2','rgb(255, 255, 255)');
 await compare(page.locator('#characterInventory [data-armor-id="1506"]'),'armor7','Magierhose +7','Verteidigung: 14','rgb(255, 255, 255)');
 await page.getByRole('button',{name:'Tier 2 Gear'}).click();await compare(page.getByRole('button',{name:'Feenzepter',exact:true}),'fairy7','Feenzepter +7','Waffenschaden: 117 (+42)','rgb(255, 255, 255)');await compare(page.locator('#characterInventory [data-jewelry="power_ring"]'),'jewelry0','Gabriels Goldring','+5 % Schaden','rgb(0, 217, 255)');await compare(page.locator('#characterInventory [data-jewelry="life_ring"]'),'jewelry7','Gabriels Silberring +7','+60 maximale Lebenspunkte','rgb(0, 217, 255)');
 assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
