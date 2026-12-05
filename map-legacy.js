// v49 stored converted fields separately. Read only the chosen map and the textures it references.
function legacyLibrary(db, record) {
  const cache=FiestaMapCache;
  const catalog=record.fields.map(([field,key],i)=>[field,key,cache.oldKey+":"+i]);
  const textures=new Map(catalog.filter(x=>x[0]==="textures").map(x=>[x[1],x]));
  const actors={shared:["mage","hunter","fighter","cleric"],roumen:["slime","kebing","bat","mushroom","kingslime"],bay:["maracrew","marasailor","maraelite","mara"],specialization:["skeleton","skelarcher","skelwarrior","skelknight"],moon:["zombie","ghost","flyingstaff"],goblin:["goblin","goblinmage","werebear","goblinking"],scaffold:["prisoner","torturer","karatempler"],mine:["devilwarrior","icemurumuru","stormmurumuru","icecitra","stormcitra","foraschief","forasworker"]};
  const effects={roumen:["slimeWave"],bay:["maraSlash"],moon:["zombieDrain","zombieDrainTarget","bossGraveSpawn","bossGraveLight"],goblin:["goblinQuake","enemy_goblinmage"],scaffold:["enemy_karatempler","torturerChain","torturerBlow"],mine:["mineTornado","iceTail","iceMeteor","stormTail","stormCast"]};
  const props={moon:"grave",goblin:"banner",scaffold:"gate"};
  const allMapEffects=new Set(Object.values(effects).flat());
  let sharedTextures,worldmap;
  const minikey=area=>"minimap"+area[0].toUpperCase()+area.slice(1);
  // Older caches grouped these dictionaries as a single IndexedDB value. Split one
  // dictionary per transaction sequence, then discard it. Future starts read only their section.
  async function section(field,id){
    const prefix=cache.oldKey+"/partition-v1/"+field+"/";
    if(!await cache.get(db,prefix+"ready")){
      const entry=catalog.find(([name])=>name===field);
      const data=entry?await cache.get(db,entry[2]):{};
      for(const area of Object.keys(actors)){
        let subset={};
        if(field==="menu"){
          if(area==="shared"){subset={...data};for(const map of Object.keys(actors))delete subset[minikey(map)];}
          else subset=data[minikey(area)]||null;
        }else if(field==="spellEffects"){
          for(const [key,value] of Object.entries(data))if(area==="shared"?!allMapEffects.has(key):(effects[area]||[]).includes(key))subset[key]=value;
        }else if(field==="bossProps"){
          if(props[area]&&data[props[area]])subset[props[area]]=data[props[area]];
        }else if(area!=="shared"){
          // The old animation dictionaries contain only small timing descriptors.
          subset=data;
        }
        await cache.put(db,prefix+area,subset);
      }
      await cache.put(db,prefix+"ready",true);
    }
    return cache.get(db,prefix+id);
  }
  async function materials(pack) {
    const wanted=new Set();
    function visit(v) {
      if(typeof v==="string"){if(v.length<256&&textures.has(v))wanted.add(v);}
      else if(v&&typeof v==="object")for(const entry of Object.values(v))visit(entry);
    }
    visit(pack);
    return (await cache.assemble(db,[...wanted].filter(id=>!sharedTextures?.has(id)).map(id=>textures.get(id)))).textures||{};
  }
  // The v49 pack kept TriPleHitSw1's nine meshes and textures, but omitted their
  // UV controllers. Restore the original 30 fps controller intervals on those meshes.
  function restoreSlash(clip){
    if(clip?.source!=="TriPleHitSw1"||clip.layers.length!==9||clip.layers.some(l=>l.uvMotion))return;
    const intervals=[[23,45,30,-1],[3,31,11,-1],[23,45,30,-1],[3,31,11,-1],
      [13,23,1.3],[20,30,1.3],[16,41,23,1],[16,41,23,1],[5,15,1.4]];
    for(const [i,layer] of clip.layers.entries()){
      const [start,end,third,direction]=intervals[i];
      const uv=new Float32Array(Uint8Array.from(atob(layer.uv),c=>c.charCodeAt(0)).buffer);
      for(let j=0;j<uv.length;j+=2){
        const x=uv[j]-.5,y=uv[j+1]-.5;
        uv[j]=direction===undefined?-y:x;uv[j+1]=direction===undefined?x:y;
      }
      layer.uv=btoa(String.fromCharCode(...new Uint8Array(uv.buffer)));
      layer.uvCenter=[.5,.5];layer.uvClamp=[1,1];
      layer.uvMotion=Array.from({length:clip.count},(_,f)=>{
        const t=f*clip.duration*30/(clip.count-1);
        const progress=stop=>Math.min(1,Math.max(0,(t-start)/(stop-start)));
        return direction===undefined?[1,.5,third*(2*progress(end)-1),0]:
          [4-3.5*progress(end),1,0,direction*(1-progress(third))];
      });
    }
  }
  async function group(id) {
    if(id==="shared"){
      const fields=catalog.filter(([name,key])=>!["textures","scene","nav","maps","sources","bossProps","bossAttacks","enemyAttacks","spellEffects","menu"].includes(name)&&(name!=="actors"||actors.shared.includes(key)));
      const pack=await cache.assemble(db,fields);
      worldmap=pack.worldmap.panel;pack.menu=await section("menu",id);
      pack.spellEffects=await section("spellEffects",id);restoreSlash(pack.spellEffects.fighter_triple?.cast);
      pack.textures=await materials(pack);sharedTextures=new Set(Object.keys(pack.textures));return pack;
    }
    const pack=await cache.assemble(db,catalog.filter(([name,key])=>name==="actors"&&actors[id].includes(key)||name==="maps"&&key===id||id==="roumen"&&["nav","scene"].includes(name)));
    const field=pack.maps?.[id]||{scene:pack.scene,nav:pack.nav};
    const selected={field,actors:pack.actors||{},bossAttacks:await section("bossAttacks",id),enemyAttacks:await section("enemyAttacks",id),
      bossProps:await section("bossProps",id),spellEffects:await section("spellEffects",id),minimap:await section("menu",id)};
    selected.textures=await materials(selected);return selected;
  }
  return {group,media:record.media||{},art:async id=>(await section("menu",id))||worldmap};
}
