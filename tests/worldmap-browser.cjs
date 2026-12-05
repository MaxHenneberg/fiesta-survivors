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
    const verifyPins=async available=>{
      assert.deepEqual(await page.locator('.worldmap-marker:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.area)),available);
      const canvas=page.locator('.worldmap-art canvas');await canvas.waitFor();
      const matches=await canvas.evaluate(async (panel,src)=>{
        const original=new Image();original.src=src;await original.decode();
        const reference=document.createElement('canvas');reference.width=1024;reference.height=768;
        const ctx=reference.getContext('2d',{willReadFrequently:true});ctx.drawImage(original,0,0);
        const shown=panel.getContext('2d');
        const centres=[[973,385],[873,262],[578,310],[514,248],[610,479],[830,712],[625,413],[835,631]];
        return centres.map(([x,y])=>{
          const before=ctx.getImageData(x-6,y-6,13,13).data,after=shown.getImageData(x-6,y-6,13,13).data;
          return before.every((v,i)=>v===after[i]);
        });
      },assets.panel);
      assert.deepEqual(matches,[...['roumen','bay','moon','goblin','scaffold'].map(id=>available.includes(id)),false,false,false]);
      const cloud=await canvas.evaluate(node=>{
        const {data}=node.getContext('2d').getImageData(228,679,12,16);
        let darkest=255;
        for(let i=0;i<data.length;i+=4)darkest=Math.min(darkest,Math.max(data[i],data[i+1],data[i+2]));
        return darkest;
      });
      assert(cloud>160,'terrain above Reich der Götter should contain cloud colours without dark pin rims or stray lettering');
    };
    await verifyPins(['roumen','bay']);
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
    await verifyPins(['roumen','bay','moon','goblin','scaffold']);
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
    await page.evaluate(()=>window.lock='locked');await page.click('#open');await verifyPins(['roumen','bay']);
    await page.close();
  }
  console.log('Original world map area selection and keyboard dismissal passed on desktop.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
