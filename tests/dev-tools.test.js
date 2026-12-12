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
    'balancing/player.json':JSON.parse(read('balancing/player.json')),
    'balancing/mine-jewelry.json':JSON.parse(read('balancing/mine-jewelry.json')),
    'balancing/promotion/mob.json':JSON.parse(read('balancing/promotion/mob.json'))
  };
  for(const area of ['roumen','bay','specialization','moon','goblin','scaffold','mine'])for(const name of ['mob','loot'])files[`balancing/${area}/${name}.json`]=JSON.parse(read(`balancing/${area}/${name}.json`));
  const server=read("server.cjs");
  for(const file of Object.keys(files))assert(server.includes(JSON.stringify(file.slice("balancing/".length))),file+" must be served by the local launcher");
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
  files['balancing/mine-jewelry.json'].encounters.mine_final.items[0]='unknown';
  await assert.rejects(context.window.FiestaBalanceReload(),/Schmuckwerte oder Dropregeln/);
  assert.equal(context.window.FiestaBalance,next);
  files['balancing/mine-jewelry.json'].encounters.mine_final.items[0]='life_ring';
  files['balancing/roumen/loot.json'].experience.boss_only='invalid';
  await assert.rejects(context.window.FiestaBalanceReload(),/Ungültiger Loot-Eintrag/);
  assert.equal(context.window.FiestaBalance,next);
});

test('Unlock-All fills class catalogs and both material tiers while preserving equipment and upgrades',()=>{
  const forge=require('../forge'),pets=require('../pets'),balance=require('../balancing');
  const p=forge.fresh();
  p.staffs.push('longstaff');forge.selectStaff(p,'longstaff');p.weapon=4;p.staffUpgrades.longstaff=4;
  p.hunter.bows.push('lightbow');forge.selectBow(p,'lightbow');p.hunter.weapon=3;p.hunter.upgrades.lightbow=3;
  forge.acquireArmor(p,'mage','1501');forge.equipArmor(p,'mage','1501');p.armorUpgrades['1501']=6;
  p.pets=['puppet'];p.pet='puppet';p.materials.Elrue=135;
  forge.unlockAll(p);
  assert.deepEqual(new Set(p.staffs),new Set(Object.keys(forge.staffs)));
  assert.deepEqual(new Set(p.hunter.bows),new Set(Object.keys(forge.bows)));
  for(const cls of ['hunter','mage']){
    const expected=Object.values(forge.armorCatalog.items).filter(a=>a.classId===cls).map(a=>a.id);
    assert.deepEqual(new Set(forge.classGear(p,cls).armorItems),new Set(expected));
  }
  assert.deepEqual(new Set(p.pets),new Set(Object.keys(pets.names)));
  assert(p.shadowCleared);assert.equal(p.runs,0);
  for(const tier of Object.keys(balance.player.enhancement.tiers)){
    assert.deepEqual(forge.materialBag(p,Number(tier)),Object.fromEntries(forge.names.map(n=>[n,99])));
  }
  const snapshot=structuredClone(p);
  forge.unlockAll(p);assert.deepEqual(p,snapshot);
  const saved=forge.restore(JSON.parse(JSON.stringify(p)));
  assert.equal(saved.staff,'longstaff');assert.equal(saved.weapon,4);
  assert.equal(saved.hunter.bow,'lightbow');assert.equal(saved.hunter.weapon,3);
  assert.equal(saved.equippedArmorSlots.head,'1501');assert.equal(saved.armorUpgrades['1501'],6);
  assert.equal(saved.pet,'puppet');assert.equal(saved.shadowCleared,true);
});
