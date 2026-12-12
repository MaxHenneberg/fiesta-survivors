const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),screens=path.join(__dirname,'.screens');
global.window={};require(process.env.FIESTA_TEST_PACKAGE||'../assets/roumen');
const {character,armorIcons,dropIcons}=window.FIESTA_ASSETS;

(async()=>{
  fs.mkdirSync(screens,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    for(const viewport of [{width:1100,height:720},{width:1440,height:900}]){
      const page=await browser.newPage({viewport}),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.setContent(fs.readFileSync(path.join(root,'index.html'),'utf8'));
      await page.evaluate(config=>window.FiestaBalance=config,require('../balancing'));
      for(const f of ['style.css','character.css'])await page.addStyleTag({path:path.join(root,f)});
      for(const f of ['armor-data.js','hub.js','forge.js','pets.js','character.js'])await page.addScriptTag({path:path.join(root,f)});
      await page.evaluate(({art,armorIcons,dropIcons})=>{
        document.querySelector('#welcome').hidden=true;
        document.querySelector('#title').hidden=false;
        window.profile=FiestaForge.fresh();window.cls='mage';Math.random=()=>.5;
        mountCharacter(profile,()=>{},()=>{},art,null,()=>({level:1,hp:80,maxHP:80,damage:16}),()=>cls,{armorIcons,dropIcons});
      },{art:character,armorIcons,dropIcons});
      const inv=page.locator('#characterInventory'),equipped=page.locator('#characterEquipment');
      const names=()=>inv.getByRole('button').evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('aria-label'),n.style.left,n.style.top]));
      const button=(parent,name)=>parent.getByRole('button',{name,exact:true});
      const first=button(page,'Tier 1 Gear'),second=button(page,'Tier 2 Gear');
      await page.click('#characterOpen');
      const fresh=await names();
      assert.equal(fresh.length,14);assert.equal(new Set(fresh.map(([name])=>name)).size,14);
      assert.equal(await page.locator('.gear-bag').count(),2);
      const hat=button(inv,'Novizenhut');
      assert.equal(await hat.getAttribute('aria-disabled'),'true');
      await hat.focus();assert.match(await page.locator('#characterTooltip').innerText(),/Roumen/);
      await first.focus();assert.equal(await page.locator('#characterTooltip').innerText(),'Tier 1 Gear');
      await page.keyboard.press('ArrowRight');assert.equal(await second.getAttribute('aria-pressed'),'true');
      await second.hover();assert.equal(await page.locator('#characterTooltip').innerText(),'Tier 2 Gear');
      const moon=await names();
      assert.deepEqual(moon.map(([n])=>n),['Entzückender Hut','Entzückendes Hemd','Entzückende Hose','Entzückende Schuhe','Reizender Stab','Zepter der Macht des Zombiekönigs','Seidener Hut','Seidenes Hemd','Seidene Hose','Seidene Schuhe','Stab der Macht','Zepter des Geistes des Goblinkönigs','Seelenkappe','Seelenumhang','Seelenhose','Seelenschuhe','Stab des Geistes','Feenzepter','Gabriels Silberring','Gabriels Goldring','Gabriels Halskette']);
      assert.equal(await inv.locator('[aria-disabled=true]').count(),21);
      await page.click('#characterClose');

      // Each found item has its own slot, including eclipse equipment.
      await page.evaluate(()=>{
        FiestaForge.acquireArmor(profile,'mage','19301');
        profile.armorUpgrades['19301']=6;
        FiestaForge.equipArmor(profile,'mage','19301');
        profile.staffs.push('zeststaff');
      });
      await page.click('#characterOpen');assert.deepEqual(await names(),fresh);
      const pants=button(inv,'Magierhose');
      assert.equal(await pants.getAttribute('aria-disabled'),'true');
      assert.equal(await equipped.getByRole('button',{name:'Angelegt: Magische Hose der Mondfinsternis'}).count(),1);
      await page.locator('#gearPageNext').click();assert.equal(await button(inv,'Magische Hose der Mondfinsternis').getAttribute('aria-pressed'),'true');
      await second.click();assert.equal(await inv.locator('[aria-disabled=true]').count(),20);
      await button(inv,'Reizender Stab').click();
      assert.equal(await equipped.getByRole('button',{name:'Reizender Stab +0'}).count(),1);
      await page.click('#characterClose');

      // The previous implementation persisted every raw item ID. Keep that profile
      // and its existing +6 variant, and show a fixed tile for each item.
      await page.evaluate(()=>{
        FiestaForge.unlockAll(profile);
        Object.assign(profile,FiestaForge.restore(JSON.parse(JSON.stringify(profile))));
        FiestaForge.unlockAll(profile);
      });
      await page.click('#characterOpen');assert.deepEqual(await names(),fresh);
      const variants=page.locator('#gearVariantOptions');
      await page.locator('#gearPageNext').click();
      await page.screenshot({path:path.join(screens,'inventory-extra-'+viewport.width+'.png')});
      const eclipse=button(inv,'Magische Hose der Mondfinsternis');
      assert.equal(await eclipse.getAttribute('aria-pressed'),'true');assert.match(await eclipse.innerText(),/\+6/);
      assert(await page.locator('#gearVariants').isHidden());
      await button(inv,'Magierhose (Tutorial)').click();
      assert.equal(await page.evaluate(()=>profile.equippedArmorSlots.legs),'12954');
      await eclipse.focus();await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>profile.equippedArmorSlots.legs),'19301');
      assert.equal(await page.evaluate(()=>profile.armorUpgrades['19301']),6);
      await first.click();await first.hover();await page.mouse.move(5,5);
      await page.screenshot({path:path.join(screens,'inventory-tier-1-'+viewport.width+'.png')});
      await second.click();assert.deepEqual(await names(),moon);
      await page.mouse.move(5,5);await page.screenshot({path:path.join(screens,'inventory-tier-2-'+viewport.width+'.png')});
      for(const name of ["Gabriels Silberring","Gabriels Goldring","Gabriels Halskette"]){
        await button(inv,name).click();
        await button(variants,"Anlegen").click();
        await variants.getByRole("button",{name:/^Verbessern/}).click();
        assert.match(await variants.getByRole("status").innerText(),/Verbessert auf \+\d/);
        await page.keyboard.press("Escape");
        assert(await button(inv,name).evaluate(el=>el===document.activeElement));
        assert.equal(await button(inv,name).getAttribute("aria-pressed"),"true");
      }
      for(const [name,slot] of [["Gabriels Silberring","7"],["Gabriels Goldring","9"],["Gabriels Halskette","1"]]){
        const position=await button(equipped,"Angelegt: "+name).evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)]);
        const [x,y]=character.equipmentSlots[slot];
        assert(Math.abs(position[0]-x/340*100)<.001&&Math.abs(position[1]-y/704*100)<.001,
          "equipped jewelry sits inside its native equipment slot");
      }
      await page.mouse.move(5,5);
      await page.screenshot({path:path.join(screens,'inventory-jewelry-equipped-'+viewport.width+'.png')});
      assert.equal(await page.evaluate(()=>FiestaForge.jewelryStats(profile,"mage").lightningPulse),true);
      assert.equal(await page.evaluate(()=>FiestaForge.materialBag(profile,2).Elrue),96);
      assert.equal(await page.evaluate(()=>FiestaForge.materialBag(profile,1).Elrue),99);
      await page.evaluate(()=>{FiestaForge.materialBag(profile,2).Elrue=0;});
      await button(inv,"Gabriels Silberring").click();
      assert(await variants.getByRole("button",{name:/^Verbessern/}).isDisabled());
      assert(await button(variants,"Ablegen").evaluate(el=>el===document.activeElement));
      await page.keyboard.press("Escape");
      await button(inv,'Zepter der Macht des Zombiekönigs').click();
      assert.equal(await page.evaluate(()=>profile.staff),'powerwand');
      await first.click();await button(inv,'Kurzstab').click();
      assert.equal(await page.evaluate(()=>profile.staff),'shortstaff');
      await page.click('#characterClose');
      await page.evaluate(()=>window.cls='hunter');await page.click('#characterOpen');
      const hunter=await names();assert.equal(hunter.length,15);assert.equal(new Set(hunter.map(([n])=>n)).size,15);
      await page.locator('#gearPageNext').click();await button(inv,'Stabile Lederhose der Sonnenfinsternis').click();
      await page.locator('#gearPagePrev').click();
      await button(inv,'Kampfbogen').click();
      assert.equal(await page.evaluate(()=>profile.hunter.bow),'battlebow');
      assert.equal(await page.evaluate(()=>profile.hunter.equippedArmorSlots.legs),'18301');
      await second.click();assert.equal(await inv.getByRole('button').count(),21);
      await button(inv,'Schwere Armbrust').click();
      assert.equal(await page.evaluate(()=>profile.hunter.bow),'heavycrossbow');
      await button(inv,'Räuberkappe').click();
      await button(variants,'Anlegen').click();
      assert.equal(await page.evaluate(()=>profile.hunter.equippedArmorSlots.head),'1017');
      assert.equal(await button(inv,'Gabriels Silberring').getAttribute('aria-pressed'),'false');
      assert.deepEqual(errors,[]);await page.close();
    }
    console.log('Two native bags, stable collection slots, alias and eclipse variants, profiles and keyboard passed.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
