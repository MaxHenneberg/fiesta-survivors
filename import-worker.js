"use strict";

const exporters = {
  common: ["export_fiesta", "export_spells"],
  world: ["export_bay", "export_shadow", "export_mine"],
  game: ["export_menu", "export_forge", "export_character", "export_worldmap", "export_hunter", "export_melee", "export_armor"]
};

async function resource(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error("Der Konverter fehlt: " + path);
  return response;
}

self.onmessage = async ({data: {group, sources, files, libraryId}}) => {
  const progress = (text, p) => self.postMessage({text, p});
  try {
    importScripts("vendor/pyodide/pyodide.js");
    const names = [...exporters.common, ...(group === "all"
      ? [...exporters.world, ...exporters.game] : group === "shared" || group === "game" ? exporters.game : [...exporters.world,"export_menu","export_forge"])];
    let stage = 0;
    const [py, wheel, scripts] = await Promise.all([
      (async () => {
        const runtime = await loadPyodide({
          indexURL: new URL("vendor/pyodide/", self.location.href).href,
          stdout(line) {
            if (/triangles|Hafenmarkt|Schattenverlies|Teufelsmine|Charakterauswahl/.test(line)) {
              progress(line.replace(/\s+\d+ triangles.*/, " · Bewegung berechnet"), Math.min(90, 25 + ++stage * 3));
            }
          }
        });
        await runtime.loadPackage(["numpy", "pillow", "setuptools"]);
        return runtime;
      })(),
      resource("vendor/PyFFI-2.2.3-py3-none-any.whl").then(r => r.arrayBuffer()),
      Promise.all(names.map(async name => [name, await (await resource("tools/" + name + ".py")).text()]))
    ]);
    py.FS.mkdirTree("/lib/fiesta");
    py.unpackArchive(wheel, "zip", {extractDir: "/lib/fiesta"});
    py.FS.mkdirTree("/client/project/tools");
    for (const [name, script] of scripts) py.FS.writeFile("/client/project/tools/" + name + ".py", script);

    // A few outstanding reads overlap disk latency without buffering the entire selection twice.
    let next = 0;
    async function stageFiles() {
      while (next < sources.length) {
        const i = next++, target = "/client/" + sources[i];
        const bytes = new Uint8Array(await files[i].arrayBuffer());
        py.FS.mkdirTree(target.slice(0, target.lastIndexOf("/")));
        py.FS.writeFile(target, bytes, {canOwn: true});
      }
    }
    await Promise.all(Array.from({length: Math.min(4, files.length)}, stageFiles));
    progress(["shared","game"].includes(group) ? "Charaktere werden vorbereitet …" : "Spielgebiet wird vorbereitet …", 25);
    py.globals.set("group", group);
    await py.runPythonAsync(`import sys, json, setuptools
sys.path[:0]=["/lib/fiesta", "/client/project/tools"]
import export_fiesta
if group == "shared" and not (export_fiesta.CLIENT / "reschar/Fighter-m/Fig-m_Bip01_S_MoraleDecrease.kf").exists():
    # An archived previous shared group may be converted for the first time.
    import export_melee, export_spells
    del export_melee.SKILLS["fighter"]["fighter_shout"]
    del export_spells.FILES["fighter_shout"]
if group == "shared" and not (export_fiesta.CLIENT / "reseffect/HealingSw1_CS.nif").exists():
    import export_spells
    export_spells.FILES["cleric_heal"]=("HealingStart",None,None)
pack = export_fiesta.convert() if group == "all" else export_fiesta.convert_part(group)
`);
    if(libraryId){
      importScripts("map-cache.js");
      const db=await FiestaMapCache.connect();
      try{
        py.runPython('pack.pop("sources",None) and None');
        async function* parts(){
          const rows=JSON.parse(py.runPython(`json.dumps([(field,key) for field,value in pack.items() for key in (value.keys() if value and field in ("actors","textures","field","spellEffects") else [None])])`));
          for(const [field,key] of rows){
            py.globals.set("field",field);py.globals.set("part_key",key??"");
            const json=py.runPython(key===null?'json.dumps(pack.pop(field),separators=(",",":"))':'json.dumps(pack[field].pop(part_key),separators=(",",":"))');
            yield [field,key,JSON.parse(json)];
          }
        }
        await FiestaMapCache.saveParts(db,libraryId,group,parts());
      }finally{db.close();}
      self.postMessage({converted:true});
    }else{
      self.postMessage({converted:JSON.parse(py.runPython('json.dumps(pack,separators=(",",":"))'))});
    }
  } catch (e) {
    self.postMessage({error: String(e.message || e)});
  }
};
