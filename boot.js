(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const media={forgeSlot:"ressound/Interface/SFX_SlotOne.WAV",forgesuccess:"ressound/Interface/SFX_UpGood.wav",
    forgedouble:"ressound/Interface/SFX_UpBest.wav",forgefailure:"ressound/Interface/SFX_UpWorst.wav",music:"ressound/Field_BRIGHT02.mp3",moonMusic:"ressound/PK_Horror01.mp3",goblinMusic:"ressound/Field_DARK04.mp3",mineMusic:"ressound/WarBL.mp3",mineDoor:"ressound/WarBL_Door_Open.wav",start:"ressound/Interface/SFX_Click.wav",
    valtaraMusic:"ressound/EldN.mp3",promotionHallMusic:"ressound/Job2_Dn01.mp3",promotionForestMusic:"ressound/Job2_Dn02.mp3",timeWheel:"ressound/SFX_StickSpin.WAV",
    upgrade:"ressound/Interface/SFX_LearnSkill.wav",won:"ressound/Interface/KDSUCCESS.wav",lost:"ressound/Interface/KDFAIL.wav"};
  const cache=FiestaMapCache;
  const screens={roumen:'Rou.PNG',bay:'RouCos03.PNG',specialization:'Job1_Dn01.PNG',moon:'EldCem01.PNG',goblin:'EldGbl01.PNG',scaffold:'EldPri02.PNG',mine:'WarBL.png',promotion:'Job2_Dn01.PNG',valtara:'Valtara.png'};
  const artPath=id=>'resmenu/loading/'+screens[id];
  let db,controller,job=0,folderInputOnly=false,existing;
  const status=(s,p=null)=>{$("importStatus").textContent=s;if(p!==null){$("progress").setAttribute("aria-valuenow",Math.round(p));$("progress").firstElementChild.style.width=p+"%";}};
  const busy=state=>{$("retrySaved").hidden=state||!existing;$("chooseFolder").disabled=state;$("importProgress").hidden=!state;};

  async function manifest(signal){
    const res=await fetch('tools/map-files.json',{signal});
    if(!res.ok)throw Error('Die Dateiliste ist nicht erreichbar.');
    return res.json();
  }
  function diskLibrary(record,groups){
    return {
      valtaraAvailable:record.groups?.valtara?.includes('resmap/field/Valtara/WalkMesh.nif')===true,
      promotionAvailable:[
        "reschar/MapLinkGate/MapLinkGate3_Root_Idle.kf",
        "reschar/Job2_GamOb_stick-up/Job2_GamOb_stick-up_Dummy02_move6.kf"
      ].every(path=>record.groups?.promotion?.includes(path)),
      async group(name,signal,progress){
        const cached=await cache.readPack(db,record.id,name);
        if(cached)return cached;
        let paths=groups[name];
        if(name==='shared'&&!record.groups){
          if(!await cache.get(db,cache.sourceKey(record.id,'reseffect/HealingSw1_CS.nif')))
            paths=paths.filter(path=>path!=='reseffect/HealingSw1_CS.nif');
        }
        const files=await cache.readFiles(db,record.id,paths);
        signal.throwIfAborted();
        await FiestaImport.convert(name,paths,files,signal,progress,record.id);
        return cache.readPack(db,record.id,name);
      },
      art:id=>cache.get(db,cache.sourceKey(record.id,artPath(id))),
      media:Object.fromEntries(record.media.map(key=>[key,()=>cache.get(db,cache.sourceKey(record.id,media[key]))]))
    };
  }
  async function open(library,signal,prepared){
    await window.FiestaBalanceReady;
    const shared=prepared||await library.group('shared',signal,status);
    signal.throwIfAborted();
    const urls={},localUrl=async key=>{
      const stored=library.media[key];
      const blob=typeof stored==='function'?await stored():stored;
      return blob?URL.createObjectURL(blob):null;
    };
    for(const key of Object.keys(media).filter(k=>!['music','moonMusic','mineMusic','goblinMusic','mineDoor','valtaraMusic','promotionHallMusic','promotionForestMusic','timeWheel'].includes(k))){
      const url=await localUrl(key);if(url)urls[key]=url;
    }
    const musicKey=id=>({moon:'moonMusic',mine:'mineMusic',goblin:'goblinMusic',valtara:'valtaraMusic'}[id]||'music');
    let mapUrls=[];
    const loader={
      art:library.art,valtaraAvailable:library.valtaraAvailable===true,promotionAvailable:library.promotionAvailable===true,
      async load(id,signal,progress){
        const pack=await library.group(id,signal,progress);
        const keys=id==="promotion"?["promotionHallMusic","promotionForestMusic","timeWheel"]:[musicKey(id)];
        if(id==="mine")keys.push("mineDoor");
        for(const key of keys){
          const url=await localUrl(key);if(url){urls[key]=url;mapUrls.push(key);}
        }
        return pack;
      },
      release(){for(const key of mapUrls){URL.revokeObjectURL(urls[key]);delete urls[key];}mapUrls=[];}
    };
    signal.throwIfAborted();
    busy(false);$("welcome").hidden=true;document.body.dataset.mode="title";$("audio").hidden=false;
    FiestaStart(shared,urls,loader);
  }
  function error(e){
    controller?.abort();busy(false);
    const msg=e.message||String(e);status(msg.includes("Traceback")?"Die Konvertierung ist fehlgeschlagen. "+msg.trim().split("\n").at(-1):msg);
    console.error("Fiesta-Import",e);
  }
  async function importFrom(selected){
    const id=++job;controller?.abort();controller=new AbortController();
    const signal=controller.signal;
    let pending=null;
    busy(true);status("Spielordner wird geprüft …",2);
    try{
      db??=await cache.connect();
      const groups=await manifest(signal);
      const sources=[...new Set([...Object.values(groups).flat(),...Object.keys(screens).map(artPath)])];
      let files;
      try{files=await FiestaImport.selectFiles(selected,sources,media,signal);}
      catch(e){
        if(selected.kind==='directory'&&['TypeError','SecurityError','NotAllowedError'].includes(e.name)){
          folderInputOnly=true;busy(false);status("Direkter Zugriff gesperrt. Bitte den Spielordner über den Ordnerdialog auswählen.");return;
        }
        throw e;
      }
      if(!selected.kind)$("folderInput").value="";
      pending=crypto.randomUUID();
      const record={id:pending,groups,media:Object.keys(media).filter(k=>files.has(media[k].toLowerCase()))};
      await cache.archive(db,pending,files,signal,f=>status("Spieldateien lokal sichern …",2+f*20));
      files.clear();selected=null;
      const library=diskLibrary(record,groups);
      const replacing=existing||await cache.get(db,cache.oldKey);
      // Once the first archive is complete, conversion can always be retried without the folder.
      if(!replacing){
        await cache.put(db,cache.pointer,record,signal);
        existing=record;pending=null;
      }
      const shared=await library.group('shared',signal,status);
      if(replacing){
        await cache.put(db,cache.pointer,record,signal);
        const previous=existing;existing=record;pending=null;
        if(previous)await cache.remove(db,previous.id);
      }
      if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
      await open(library,signal,shared);
    }catch(e){
      if(pending&&db)await cache.remove(db,pending).catch(()=>{});
      if(id===job)error(e);
    }
  }
  $("retrySaved").onclick=()=>location.reload();
  $("cancelImport").onclick=()=>{job++;controller?.abort();busy(false);status(existing?"Import abgebrochen. Die gespeicherten Spieldaten sind verfügbar.":"Import abgebrochen. Du kannst den Spielordner erneut wählen.");};
  $("chooseFolder").onclick=async()=>{
    if(location.protocol==="file:"){
      status("Öffne die Webadresse von Fiesta Survivors oder starte Start.cmd im Projektordner.");
      return;
    }
    if(!folderInputOnly && window.showDirectoryPicker && FiestaImport.useDirectoryHandle(navigator)){
      try{
        const folder=await window.showDirectoryPicker({mode:"read"});
        await importFrom(folder);
        return;
      }catch(e){
        if(e.name==="AbortError")return;
        if(e.name!=="SecurityError"){error(e);return;}
      }
    }
    $("folderInput").value="";
    $("folderInput").click();
  };
  $("folderInput").onchange=()=>{
    const selected=$("folderInput").files;
    if(selected.length)importFrom(selected);
  };
  $("reimport").onclick=()=>{sessionStorage.setItem("fiesta-select-again","1");location.reload();};
  (async()=>{
    if(location.protocol==="file:"){status("Für den lokalen Start bitte Start.cmd im Projektordner öffnen.");return;}
    try{
      db=await cache.connect();existing=await cache.get(db,cache.pointer);
      if(sessionStorage.getItem("fiesta-select-again")){sessionStorage.removeItem("fiesta-select-again");busy(false);return;}
      if(job)return;
      const old=existing?null:await cache.get(db,cache.oldKey);
      if(job||(!existing&&!old?.fields))return;
      controller=new AbortController();busy(true);status("Charakterauswahl laden …",5);
      const library=existing?diskLibrary(existing,existing.groups||await manifest(controller.signal)):legacyLibrary(db,old);
      await open(library,controller.signal);
    }catch(e){if(!job)error(e);}
  })();
})();
