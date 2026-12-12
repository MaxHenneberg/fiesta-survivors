const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
  for(const viewport of [{width:1100,height:720},{width:1440,height:900}]){
    const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.setContent(fs.readFileSync(path.join(root,'index.html'),'utf8'));await page.evaluate(config=>{window.FiestaBalance=config},require('../balancing'));
    for(const n of ['style.css','character.css'])await page.addStyleTag({path:path.join(root,n)});
    for(const n of ['armor-data.js','hub.js','forge.js','character.js'])await page.addScriptTag({path:path.join(root,n)});
    await page.evaluate(()=>{
      document.querySelector('#welcome').hidden=true;document.querySelector('#title').hidden=false;
      window.profile=FiestaForge.fresh();window.chosen='mage';
      profile.staffs.push('longstaff','magicstaff');profile.hunter.bows.push('longbow','lightbow');
      for(const id of ['1501','1503','1506','1504'])FiestaForge.acquireArmor(profile,'mage',id);
      for(const id of ['1001','1003','1006','1004'])FiestaForge.acquireArmor(profile,'hunter',id);
      const uri=id=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg"><title>${id}</title></svg>`);
      window.icons={armorIcons:Object.fromEntries(['1501','1503','1506','1504','1001','1003','1006','1004'].map(id=>[id,uri(id)])),dropIcons:Object.fromEntries(['shortstaff','longstaff','magicstaff','shortbow','longbow','lightbow'].map(id=>[id,uri(id)]))};
      mountCharacter(profile,()=>{},()=>{}, {equipmentSlots:{2:[165,163],5:[165,200],8:[165,237],11:[165,274]}},null,()=>({level:1,hp:80,maxHP:80,damage:16}),()=>chosen,icons);
    });
    for(const [cls,weapon,armor] of [['mage','shortstaff','1501'],['hunter','shortbow','1001']]){
      await page.evaluate(cls=>chosen=cls,cls);await page.locator('#characterOpen').click();
      assert.equal(await page.locator('#characterEquipment img').first().getAttribute('src'),await page.evaluate(id=>icons.dropIcons[id],weapon));
      const name=await page.evaluate(id=>FiestaArmor.items[id].name,armor);
      const item=page.getByRole('button',{name,exact:true});
      assert.equal(await item.locator('img').getAttribute('src'),await page.evaluate(id=>icons.armorIcons[id],armor));
      await item.click();
      assert.equal(await page.getByRole('button',{name:'Angelegt: '+name}).locator('img').getAttribute('src'),await page.evaluate(id=>icons.armorIcons[id],armor));
      const gear=await page.evaluate(cls=>cls==='mage'?['Langstab','longstaff']:['Langbogen','longbow'],cls);
      const other=page.getByRole('button',{name:gear[0],exact:true});
      assert.equal(await other.locator('img').getAttribute('src'),await page.evaluate(id=>icons.dropIcons[id],gear[1]));
      await other.click();assert.equal(await page.locator('#characterEquipment img').first().getAttribute('src'),await page.evaluate(id=>icons.dropIcons[id],gear[1]));
      await page.locator('#characterClose').click();
    }
    assert.deepEqual(errors,[]);await page.close();
  }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
