const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
  for(const viewport of [{width:1100,height:800},{width:390,height:844}]){
    const page=await browser.newPage({viewport});
    await page.setContent('<style>'+read('worldmap.css')+'</style><button id="open">Weltkarte</button>');
    await page.addScriptTag({content:read('worldmap.js')});
    const image='data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'.screens/worldmap-export.png')).toString('base64');
    await page.evaluate(panel=>{window.selected='';window.map=FiestaWorldMap.create({assets:{panel,close:panel,pins:{roumen:{x:969,y:385},bay:{x:873,y:262}}},onSelect:id=>window.selected=id});document.querySelector('#open').onclick=()=>window.map.open();},image);
    await page.click('#open');assert.equal(await page.locator('#worldmapGo').isDisabled(),true);
    await page.getByRole('button',{name:'Bucht der Gier auswählen'}).click();assert.equal(await page.locator('#worldmapSelection').innerText(),'Bucht der Gier');
    await page.screenshot({path:path.join(__dirname,'.screens/worldmap-'+viewport.width+'.png')});
    await page.click('#worldmapGo');assert.equal(await page.evaluate(()=>window.selected),'bay');assert.equal(await page.locator('#worldmap').isHidden(),true);
    await page.click('#open');await page.getByRole('button',{name:'Roumen auswählen'}).click();await page.click('#worldmapGo');assert.equal(await page.evaluate(()=>window.selected),'roumen');
    await page.click('#open');await page.keyboard.press('Escape');assert.equal(await page.locator('#worldmap').isHidden(),true);await page.close();
  }
  console.log('Original world map area selection and keyboard dismissal passed on desktop/mobile.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
