// Converted sections and local source blobs live in IndexedDB. Nothing here contacts a server.
const FiestaMapCache = (() => {
  const pointer = "local-library-v1", version = "map-pack-v1";
  const oldKey = "roumen-four-classes-v49-four-seats";

  function connect() {
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open("fiesta-survivors-local",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("data");
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }
  function transaction(db,mode,write,signal) {
    return new Promise((resolve,reject)=>{
      signal?.throwIfAborted();
      const tx=db.transaction("data",mode);
      const abort=()=>{
        // IndexedDB may already have committed before its completion event reaches JS.
        try{tx.abort();}catch(e){if(e.name!=="InvalidStateError")throw e;}
      };
      signal?.addEventListener("abort",abort,{once:true});
      const done=()=>signal?.removeEventListener("abort",abort);
      let result;
      tx.oncomplete=()=>{done();resolve(result)};
      tx.onabort=()=>{done();reject(tx.error||signal?.reason||Error("Speichern abgebrochen."))};
      try{result=write(tx.objectStore("data"))}catch(e){tx.abort();reject(e)}
    });
  }
  async function get(db,key) {
    const req=await transaction(db,"readonly",store=>store.get(key));
    return req.result;
  }
  const put=(db,key,value,signal)=>transaction(db,"readwrite",s=>s.put(value,key),signal);
  const sourceKey=(id,path)=>id+"/source/"+path.toLowerCase();
  async function archive(db,id,files,signal,progress) {
    let count=0;
    for(const [path,file] of files) {
      signal.throwIfAborted();
      // Snapshot each external file before proceeding, so restart needs neither the file nor its handle.
      await put(db,sourceKey(id,path),new Blob([await file.arrayBuffer()],{type:file.type}),signal);
      progress(++count/files.size);
    }
  }
  async function readFiles(db,id,paths) {
    const entries=await transaction(db,"readonly",s=>paths.map(p=>[p.toLowerCase(),s.get(sourceKey(id,p))]));
    return new Map(entries.map(([p,r])=>{
      if(!r.result)throw Error("Lokale Quelldatei fehlt: "+p);
      return [p,r.result];
    }));
  }
  const packVersions={shared:"shared-cues-v2",promotion:"promotion-room-v2",valtara:"valtara-walkmesh-v2"};
  const packKey=(id,group)=>id+"/"+(packVersions[group]||version)+"/"+group;
  async function saveParts(db,id,group,parts,signal) {
    const prefix=packKey(id,group),generation=crypto.randomUUID(),fields=[];
    // Publish only the final catalog. Concurrent tabs never mix or expose partial sections.
    const sectionPrefix=prefix+"/"+generation;
    try{
      for await(const [field,key,part] of parts){
        const partKey=sectionPrefix+"/"+fields.length;
        await put(db,partKey,part,signal);fields.push([field,key,partKey]);
      }
      await put(db,prefix,fields,signal);
    }catch(error){
      await remove(db,sectionPrefix).catch(()=>{});
      throw error;
    }
  }
  async function readPack(db,id,group) {
    const fields=await get(db,packKey(id,group));
    if(!fields)return null;
    // Previous map-pack-v1 workers emitted no row for an empty split dictionary.
    return {actors:{},textures:{},spellEffects:{},...await assemble(db,fields)};
  }
  async function assemble(db,fields) {
    const pack={};
    for(const [name,key,path] of fields) {
      const part=await get(db,path);
      if(part===undefined)throw Error("Der lokale Datenbestand ist unvollständig.");
      if(key===null)pack[name]=part;
      else (pack[name]??={})[key]=part;
    }
    return pack;
  }
  function remove(db,id) {
    return transaction(db,"readwrite",s=>s.delete(IDBKeyRange.bound(id+"/",id+"/\uffff")));
  }
  return {connect,get,put,archive,readFiles,saveParts,readPack,remove,assemble,sourceKey,pointer,oldKey};
})();
