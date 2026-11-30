const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.resolve(__dirname,'..');
const read=relative=>fs.readFileSync(path.join(root,relative),'utf8');

test('developer actions are outside the game HUD and expose reset and balance reload',()=>{
  const html=read('index.html'),start=html.indexOf('id="devTools"'),hud=html.indexOf('<section id="hud"');
  assert.notEqual(start,-1);assert.ok(start<hud);
  assert.match(html,/<button class="secondary" id="reloadBalance">/);
  assert.match(html,/<button class="secondary" id="resetProgress">/);
  assert.match(read('ui.js'),/removeItem\(profileKey\).*removeItem\("fiesta-survivors\.best\.v2"\).*location\.reload\(\)/);
});

test('balance reload fetches every JSON file and keeps the prior values if validation fails',async()=>{
  const files={
    'balancing/character.json':JSON.parse(read('balancing/character.json')),
    'balancing/player.json':JSON.parse(read('balancing/player.json'))
  };
  for(const area of ['roumen','bay','specialization','moon'])for(const name of ['mob','loot'])files[`balancing/${area}/${name}.json`]=JSON.parse(read(`balancing/${area}/${name}.json`));
  const requests=[];
  const context={window:{},fetch:async(url,options)=>{requests.push({url,options});return{ok:true,json:async()=>JSON.parse(JSON.stringify(files[url]))};}};
  vm.runInNewContext(read('balancing.js'),context);
  await context.window.FiestaBalanceReady;
  const previous=context.window.FiestaBalance;
  files['balancing/character.json']['1'].hp+=5;
  const next=await context.window.FiestaBalanceReload();
  assert.equal(requests.length,Object.keys(files).length*2);
  assert.ok(requests.every(request=>request.options.cache==='no-cache'));
  assert.equal(next.character['1'].hp,previous.character['1'].hp+5);
  assert.notEqual(next,previous);
  files['balancing/roumen/loot.json'].experience.boss_only='invalid';
  await assert.rejects(context.window.FiestaBalanceReload(),/Ungültiger Loot-Eintrag/);
  assert.equal(context.window.FiestaBalance,next);
});
