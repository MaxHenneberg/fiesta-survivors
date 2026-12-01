(() => {
  "use strict";
  const $=id=>document.getElementById(id), cacheKey="roumen-hunter-v31-native-enemy-particles-boss-animations";
  const media={forgeSlot:"ressound/Interface/SFX_SlotOne.WAV",forgesuccess:"ressound/Interface/SFX_UpGood.wav",
    forgedouble:"ressound/Interface/SFX_UpBest.wav",forgefailure:"ressound/Interface/SFX_UpWorst.wav",music:"ressound/Field_BRIGHT02.mp3",moonMusic:"ressound/PK_Horror01.mp3",goblinMusic:"ressound/Field_DARK04.mp3",start:"ressound/Interface/SFX_Click.wav",
    upgrade:"ressound/Interface/SFX_LearnSkill.wav",won:"ressound/Interface/KDSUCCESS.wav",lost:"ressound/Interface/KDFAIL.wav"};
  let db,controller,job=0,folderInputOnly=false;
  const status=(s,p=null)=>{$("importStatus").textContent=s;if(p!==null){$("progress").setAttribute("aria-valuenow",Math.round(p));$("progress").firstElementChild.style.width=p+"%";}};
  const busy=state=>{$("chooseFolder").disabled=state;$("importProgress").hidden=!state;};
  function connect(){return new Promise((resolve,reject)=>{
    const req=indexedDB.open("fiesta-survivors-local",1);req.onupgradeneeded=()=>req.result.createObjectStore("data");
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });}
  function load(){return new Promise((resolve,reject)=>{const req=db.transaction("data").objectStore("data").get(cacheKey);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
  function save(value,signal){return new Promise((resolve,reject)=>{
    const tx=db.transaction("data","readwrite");
    const abort=()=>tx.abort();
    signal.addEventListener("abort",abort,{once:true});
    tx.oncomplete=()=>{signal.removeEventListener("abort",abort);resolve();};
    tx.onabort=()=>{signal.removeEventListener("abort",abort);reject(tx.error||signal.reason);};
    tx.objectStore("data").put(value,cacheKey);
  });}
  async function open(value){
    try{await window.FiestaBalanceReady;}catch(e){error(e);return;}
    $("welcome").hidden=true;document.body.dataset.mode="title";$("audio").hidden=false;
    const urls=Object.fromEntries(Object.entries(value.media).map(([k,v])=>[k,URL.createObjectURL(v)]));
    FiestaStart(value.pack,urls);
  }
  function error(e){
    controller?.abort();busy(false);
    const msg=e.message||String(e);status(msg.includes("Traceback")?"Die Konvertierung ist fehlgeschlagen. "+msg.trim().split("\n").at(-1):msg);
    console.error("Fiesta-Import",e);
  }
  async function importFrom(selected){
    const id=++job;
    controller?.abort();
    controller=new AbortController();
    const signal=controller.signal;
    busy(true);status("Spielordner wird geprüft …",2);
    try{
      const response=await fetch("import-files.json",{signal});
      if(!response.ok)throw Error("Die Dateiliste ist nicht erreichbar.");
      const manifest=await response.json();
      const sources=[...new Set([...manifest.world,...manifest.game])];
      let files;
      try{
        files=await FiestaImport.selectFiles(selected,sources,media,signal);
      }catch(e){
        if(signal.aborted)return;
        if(selected.kind==="directory" && ["TypeError","SecurityError","NotAllowedError"].includes(e.name)){
          folderInputOnly=true;
          busy(false);
          status("Der Browser sperrt den direkten Dateizugriff. Wähle den Spielordner erneut über den klassischen Ordnerdialog.");
          return;
        }
        throw e;
      }
      if(signal.aborted)return;
      if(!selected.kind)$("folderInput").value="";
      const optional=Object.entries(media).map(([k,path])=>[k,files.get(path.toLowerCase())]).filter(([,file])=>file);
      status("Konverter wird vorbereitet …",6);
      const pack=await FiestaImport.convertGroups(manifest,files,signal,status);
      if(signal.aborted)return;
      status("Für weitere Besuche speichern …",96);
      const value={pack,media:Object.fromEntries(optional)};
      try{if(!db)db=await connect();if(signal.aborted)return;await save(value,signal);}
      catch(e){if(signal.aborted)return;status("Lokaler Speicher ist nicht verfügbar. Der aktuelle Durchlauf ist spielbar.");console.warn(e);}
      if(id===job){busy(false);open(value);}
    }catch(e){if(id===job)error(e);}
  }
  $("cancelImport").onclick=()=>{job++;controller?.abort();busy(false);status("Import abgebrochen. Du kannst den Spielordner erneut wählen.");};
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
  $("reimport").onclick=async()=>{
    if(db){const tx=db.transaction("data","readwrite");tx.objectStore("data").delete(cacheKey);tx.oncomplete=()=>location.reload();}
    else location.reload();
  };
  (async()=>{if(location.protocol==="file:"){status("Für den lokalen Start bitte Start.cmd im Projektordner öffnen.");return;}
    try{
      db=await connect();const value=await load();if(value?.pack?.spells && value.pack.forge?.flashes && value.pack.menu?.mobPortraitKingSlime && value.pack.menu?.questTimer && value.pack.menu?.damageFont && value.pack.menu?.minimapFrame && value.pack.menu?.quickSlot && job===0)open(value);
    }catch(e){console.warn("Lokaler Spielstand",e);}
  })();
})();
