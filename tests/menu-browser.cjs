const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const script="import sys,json;sys.path.insert(0,'tools');from export_menu import menu_art;print(json.dumps(menu_art()))";
const art=JSON.parse(execFileSync(process.env.FIESTA_PYTHON||'python',['-c',script],{cwd:root,encoding:'utf8',maxBuffer:10*1024*1024}));
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
  for(const viewport of [{width:1100,height:800},{width:1440,height:900}]){
    const page=await browser.newPage({viewport});
    const css=['style.css','welcome.css'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
    await page.setContent('<style>'+css+'</style><body class="native-menu" data-mode="title"><div class="select-card"><div class="eyebrow">CHARAKTERAUSWAHL</div><h1>Magier</h1><div>Stufe 1 · Novizenausrüstung · Kurzstab</div><p>Wähle den sitzenden Magier. Sein Magiegeschoss sucht das nächste Ziel. Weitere Zauber erhältst du beim Stufenaufstieg.</p><button class="secondary">Magier auswählen</button><button class="secondary">Jäger auswählen</button><button class="primary" id="start">Gebiet wählen</button><button class="secondary" id="characterOpen">Charakter &amp; Ausrüstung</button></div></body>');
    await page.evaluate(a=>{for(const [k,v] of Object.entries(a))document.documentElement.style.setProperty('--fiesta-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),`url("${v}")`);},art);
    for(const id of ['characterOpen','start'])assert.match(await page.locator('#'+id).evaluate(e=>getComputedStyle(e,'::before').backgroundImage),/^url\("data:image\/png/);
    assert.match(await page.locator('.select-card').evaluate(e=>getComputedStyle(e).borderImageSource),/^url\("data:image\/png/);
    fs.mkdirSync(path.join(__dirname,'.screens'),{recursive:true});await page.screenshot({path:path.join(__dirname,'.screens',`native-menu-${viewport.width}.png`)});await page.close();
  }
  console.log('Native menu artwork applied on two desktop window sizes.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
