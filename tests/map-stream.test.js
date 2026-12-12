const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const manifest = require("../tools/map-files.json");

test("the selection manifest excludes all field terrain and the mine tornado", () => {
  assert.deepEqual(Object.keys(manifest), ["shared", "roumen", "promotion", "bay", "specialization", "moon", "goblin", "scaffold", "mine", "valtara"]);
  assert(manifest.promotion.some(file=>file.endsWith("/Job2_BraveR.nif")));
  assert(manifest.promotion.some(file=>file.endsWith("/Job2_YongE.nif")));
  assert(manifest.promotion.includes("resmap/field/Job2_Dn01/map-up.nif"));
  assert(manifest.promotion.includes("reschar/MapLinkGate/MapLinkGate3_Root_Idle.kf"));
  for(let i=1;i<=6;i++){
    const die="Job2_GamOb_dice-0"+i;
    assert(manifest.promotion.includes(`reschar/${die}/${die}.nif`));
    assert(manifest.promotion.includes(`reschar/Job2_GamOb_stick-up/Job2_GamOb_stick-up_Dummy02_move${i}.kf`));
  }
  assert(!manifest.roumen.some(file=>file.includes("JokerTrumpy")));
  assert(manifest.valtara.includes("resmap/field/Valtara/Valtara.shbd"));
  assert(manifest.valtara.includes("resmap/field/Valtara/WalkMesh.nif"));
  assert(manifest.valtara.includes("reschar/IceArdni/IceArdni_idle.kf"));
  assert(manifest.valtara.includes("reschar/IceHeba/IceHeba_idle.kf"));
  assert(manifest.valtara.includes("resmenu/minimap/Valtara.dds"));
  assert(!manifest.shared.some(file=>/IceArdni|IceHeba|Valtara/i.test(file)));
  for (const [area, files] of Object.entries(manifest)) {
    assert.equal(new Set(files.map(f => f.toLowerCase())).size, files.length);
    assert.equal(files.some(f => /^resmap\/field\//i.test(f)), area !== "shared");
    assert.equal(files.some(f => f.includes("SW_Tornado")), area === "mine");
  }
});

test("v49 migration partitions original art, active actors, effects and referenced textures", async () => {
  const values = new Map(), reads = [];
  const original = [
    ["worldmap", null, {panel:"old-world-map"}],
    ["menu", null, {ui:"selection", minimapBay:"bay-minimap", minimapRoumen:"roumen-minimap"}],
    ["spellEffects", null, {spell:{texture:"sharedTex"}, slimeWave:{texture:"rouTex"}, maraSlash:{texture:"bayTex"}}],
    ["actors","mage",{}], ["actors","mara",{}], ["actors","slime",{}],
    ["nav",null,{}], ["scene",null,{}], ["maps","bay",{scene:{},nav:{}}],
    ...["sharedTex","rouTex","bayTex"].map(key=>["textures",key,"data"])
  ];
  original.forEach((v,i)=>values.set("old:"+i,v[2]));
  const cache = {oldKey:"old",get:async(db,k)=>{reads.push(k);return values.get(k);},
    put:async(db,k,v)=>values.set(k,v),assemble:async(db,fields)=>{
      const pack={};
      for(const [field,key,path] of fields){
        const value=await cache.get(db,path);
        if(key===null)pack[field]=value;
        else (pack[field]??={})[key]=value;
      }
      return pack;
    }};
  const scope={FiestaMapCache:cache};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","map-legacy.js"),"utf8"),scope);
  const library=scope.legacyLibrary({}, {fields:original.map(([field,key])=>[field,key])});
  const shared=await library.group("shared");
  assert.deepEqual(Object.keys(shared.actors),["mage"]);
  assert.deepEqual(Object.keys(shared.textures),["sharedTex"]);
  assert.deepEqual(Object.keys(shared.menu),["ui"]);
  assert(!reads.includes("old:8"));
  reads.length=0;
  const bay=await library.group("bay");
  assert.deepEqual(Object.keys(bay.actors),["mara"]);
  assert.deepEqual(Object.keys(bay.spellEffects),["maraSlash"]);
  assert.deepEqual(Object.keys(bay.textures),["bayTex"]);
  assert(!reads.includes("old:2"));
  assert.equal(await library.art("bay"),"bay-minimap");
  assert.equal(await library.art("specialization"),"old-world-map");
});

test("cancelling after a local write committed tolerates its pending completion event", async () => {
  const scope={};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","map-cache.js"),"utf8")+";this.cache=FiestaMapCache;",scope);
  let onAbort;
  const signal={throwIfAborted(){},addEventListener(_,fn){onAbort=fn;},removeEventListener(){onAbort=null;}};
  const tx={objectStore(){return {put(){}};},abort(){throw new DOMException("Committed","InvalidStateError");}};
  const write=scope.cache.put({transaction:()=>tx},"pointer",{},signal);
  assert.doesNotThrow(()=>onAbort());
  tx.oncomplete();
  await write;
  assert.equal(onAbort,null);
});

test("cached areas from an earlier split catalog restore empty dictionaries", async () => {
  const scope={};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","map-cache.js"),"utf8")+";this.cache=FiestaMapCache;",scope);
  const fields=[["field","scene","scene"],["field","nav","nav"],["bossProps",null,"props"]];
  const values=new Map([["source/map-pack-v1/specialization",fields],
    ["source/map-pack-v1/valtara",[["field","nav","old-nav"]]],
    ["source/valtara-walkmesh-v2/valtara",[["field","nav","walkmesh-nav"]]],
    ["scene",[]],["nav",{}],["props",{}],["old-nav",{}],["walkmesh-nav",{terrain:{z:"native"}}]]);
  const db={transaction(){
    const tx={objectStore(){return {get(key){return {result:values.get(key)};}};}};
    queueMicrotask(()=>tx.oncomplete());
    return tx;
  }};
  const pack=await scope.cache.readPack(db,"source","specialization");
  assert.deepEqual(Object.keys(pack.actors),[]);
  assert.deepEqual(Object.keys(pack.textures),[]);
  assert.deepEqual(Object.keys(pack.spellEffects),[]);
  assert.deepEqual(Object.keys(pack.bossProps),[]);
  assert.deepEqual(Object.keys(pack.field),["scene","nav"]);
  assert.equal((await scope.cache.readPack(db,"source","valtara")).field.nav.terrain.z,"native");
});
