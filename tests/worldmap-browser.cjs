const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
global.window={};require('../assets/roumen');
const assets=window.FIESTA_ASSETS.worldmap;
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
  for(const viewport of [{width:1100,height:720},{width:1440,height:900}]){
    const page=await browser.newPage({viewport});
    await page.setContent('<style>'+read('style.css')+read('worldmap.css')+'</style><body class="native-menu"><button id="open">Weltkarte</button>');
    await page.addScriptTag({content:read('worldmap.js')});
    await page.evaluate(assets=>{window.selected='';window.lock='locked';window.map=FiestaWorldMap.create({assets,moonAccess:()=>window.lock,onSelect:id=>window.selected=id});document.querySelector('#open').onclick=()=>window.map.open();},assets);
    await page.click('#open');assert.equal(await page.locator('#worldmapGo').isDisabled(),true);
    assert(await page.locator('#moonSelect').isDisabled());
    assert.match(await page.locator('#worldmapSelection').innerText(),/Sieg im Schattenverlies/);
    const checkFrame=async()=>{
      const b=await page.locator('.worldmap-actions').boundingBox();
      assert(b.y+b.height<=viewport.height-10&&b.x>=0&&b.x+b.width<=viewport.width);
    };
    await checkFrame();
    await page.getByRole('button',{name:'Bucht der Gier auswählen'}).click();assert.equal(await page.locator('#worldmapSelection').innerText(),'Bucht der Gier');
    await page.screenshot({path:path.join(__dirname,'.screens/worldmap-'+viewport.width+'.png')});
    await page.click('#worldmapGo');assert.equal(await page.evaluate(()=>window.selected),'bay');assert.equal(await page.locator('#worldmap').isHidden(),true);
    await page.click('#open');await page.getByRole('button',{name:'Roumen auswählen'}).click();await page.click('#worldmapGo');assert.equal(await page.evaluate(()=>window.selected),'roumen');
    await page.evaluate(()=>window.lock=null);await page.click('#open');await checkFrame();
    const art=await page.locator('.worldmap-art').boundingBox();
    await page.mouse.click(art.x+art.width*577/1024,art.y+art.height*309/768);
    assert.equal(await page.locator('#worldmapSelection').innerText(),'Mondscheingrab');
    await page.click('#worldmapGo');assert.equal(await page.evaluate(()=>window.selected),'moon');
    await page.click('#open');await page.locator('#moonSelect').focus();await page.keyboard.press('Enter');
    assert.equal(await page.locator('#moonSelect').getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');assert.equal(await page.locator('#worldmap').isHidden(),true);
    for(const [id,name] of [['goblin','Goblinlager'],['scaffold','Schafottplatz']]){
      await page.click('#open');await page.locator('#'+id+'Select').focus();await page.keyboard.press('Enter');
      assert.equal(await page.locator('#worldmapSelection').innerText(),name);
      assert.equal(await page.locator('#'+id+'Select').getAttribute('aria-pressed'),'true');
      await page.click('#worldmapGo');assert.equal(await page.evaluate(()=>window.selected),id);
    }
    await page.close();
  }
  console.log('Original world map area selection and keyboard dismissal passed on desktop.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
