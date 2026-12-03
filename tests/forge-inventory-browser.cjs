const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');global.window={};require('../assets/roumen');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{for(const viewport of [{width:1100,height:720},{width:1440,height:900}]){
 const page=await browser.newPage({viewport,reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent(fs.readFileSync(path.join(root,'index.html'),'utf8'));await page.evaluate(config=>window.FiestaBalance=config,require('../balancing'));
 for(const css of ['style.css','forge.css','character.css'])await page.addStyleTag({path:path.join(root,css)});
 for(const js of ['armor-data.js','forge.js','character.js','forge-ui.js'])await page.addScriptTag({path:path.join(root,js)});
 const {character,forge,dropIcons,armorIcons}=window.FIESTA_ASSETS;
 await page.evaluate(({character,forge,dropIcons,armorIcons})=>{document.body.classList.add('native-menu');document.body.dataset.mode='title';document.querySelector('#welcome').hidden=true;document.querySelector('#title').hidden=false;document.querySelector('#forgeOpen').hidden=false;document.querySelector('#start').disabled=false;window.profile=FiestaForge.fresh();profile.staffs.push('longstaff');profile.staffUpgrades.longstaff=2;profile.armorItems.push('1506');profile.armorUpgrades['1506']=1;profile.jewelry.push('life_ring');FiestaForge.materialBag(profile,2).Elrue=10;profile.materials.Elrue=10;window.save=()=>window.saved=JSON.stringify(profile);const ch=mountCharacter(profile,save,()=>{},character,null,undefined,()=> 'mage',{dropIcons,armorIcons});mountForge(forge,profile,save,()=>{},()=> 'mage',null,{...dropIcons,...armorIcons},ch);},{character,forge,dropIcons,armorIcons});
 assert.deepEqual(await page.locator('#start,#forgeOpen,#characterOpen').evaluateAll(nodes=>nodes.map(node=>Math.round(node.getBoundingClientRect().width))),[176,176,176]);
 fs.mkdirSync(path.join(root,'.build-tools','forge-check'),{recursive:true});await page.screenshot({path:path.join(root,'.build-tools','forge-check',`menu-${viewport.width}.png`)});
 await page.locator('#forgeOpen').click();await page.locator('#forgeInventory').click();assert(await page.locator('#character').isVisible());
 await page.getByRole('button',{name:'Langstab',exact:true}).click();assert(await page.locator('#character').isHidden());assert.equal(await page.locator('#forgeWeapon').innerText(),'Langstab +2');
 await page.evaluate(()=>{Math.random=()=>.5});await page.locator('#enhance').click();await page.waitForFunction(()=>document.querySelector('#forgeBoard').dataset.phase==='complete');assert.equal(await page.locator('#forgeWeapon').innerText(),'Langstab +3');
 assert.deepEqual(await page.evaluate(()=>[profile.staff,profile.weapon,profile.staffUpgrades.longstaff,FiestaForge.restore(JSON.parse(saved)).staffUpgrades.longstaff]),['shortstaff',0,3,3]);
 await page.locator('#forgeInventory').click();await page.getByRole('button',{name:'Magierhose',exact:true}).click();assert.equal(await page.locator('#forgeWeapon').innerText(),'Magierhose +1');
 await page.locator('#enhance').click();await page.waitForFunction(()=>document.querySelector('#forgeBoard').dataset.phase==='complete');assert.equal(await page.locator('#forgeWeapon').innerText(),'Magierhose +2');
 assert.deepEqual(await page.evaluate(()=>[profile.armorUpgrades['1506'],FiestaForge.restore(JSON.parse(saved)).armorUpgrades['1506'],profile.equippedArmorSlots.legs||null]),[2,2,null]);
 await page.locator('#forgeInventory').click();await page.getByRole('button',{name:'Tier 2 Gear'}).click();await page.locator('#characterInventory [data-jewelry="life_ring"]').click();
 await page.locator('#enhance').click();await page.waitForFunction(()=>document.querySelector('#forgeBoard').dataset.phase==='complete');assert.equal(await page.evaluate(()=>FiestaForge.restore(JSON.parse(saved)).jewelryUpgrades.life_ring),1);
 await page.locator('#forgeInventory').click();await page.keyboard.press('Escape');assert(await page.locator('#character').isHidden());assert(await page.locator('#forge').isVisible());await page.keyboard.press('Escape');assert(await page.locator('#forge').isHidden());assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

