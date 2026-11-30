"use strict";
// Files arrive as structured-cloned browser File objects. Only reads and same-origin GETs occur.
self.onmessage=async({data:{sources,files}})=>{
  const progress=(text,p)=>self.postMessage({text,p});
  try{
    progress("Konverter wird vorbereitet …",6);
    importScripts("vendor/pyodide/pyodide.js");
    const base=new URL("vendor/pyodide/",self.location.href).href;
    let stage=0;
    const py=await loadPyodide({indexURL:base,stdout:line=>{if(line.includes("triangles")||line.includes("Hafenmarkt")||line.includes("Charakterauswahl"))progress(line.replace(/\s+\d+ triangles.*/," · Bewegung berechnet"),Math.min(93,28+(++stage)*1.7));}});
    progress("3D- und Bildbibliotheken werden geladen …",13);
    await py.loadPackage(["numpy","pillow","setuptools"]);
    const response=await fetch("vendor/PyFFI-2.2.3-py3-none-any.whl");
    if(!response.ok)throw Error("PyFFI konnte nicht geladen werden.");
    py.FS.mkdirTree("/lib/fiesta");py.unpackArchive(await response.arrayBuffer(),"zip",{extractDir:"/lib/fiesta"});
    py.FS.mkdirTree("/client/project/tools");
    for(const name of ["export_fiesta.py","export_bay.py","export_menu.py","export_forge.py","export_spells.py","export_character.py","export_worldmap.py","export_hunter.py","export_shadow.py","export_armor.py"]){
      const exporter=await fetch("tools/"+name);if(!exporter.ok)throw Error("Der Konverter fehlt: "+name);
      py.FS.writeFile("/client/project/tools/"+name,await exporter.text());
    }
    for(let i=0;i<sources.length;i++){
      const target="/client/"+sources[i];
      py.FS.mkdirTree(target.slice(0,target.lastIndexOf("/")));
      py.FS.writeFile(target,new Uint8Array(await files[i].arrayBuffer()));
    }
    progress("Magier und Novizenkleidung werden zusammengesetzt …",28);
    const json=await py.runPythonAsync(`import sys, json, setuptools
sys.path[:0]=["/lib/fiesta", "/client/project/tools"]
import export_fiesta
json.dumps(export_fiesta.convert(), separators=(",",":"))`);
    progress("Für weitere Besuche speichern …",96);
    self.postMessage({converted:JSON.parse(json)});
  }catch(e){self.postMessage({error:String(e.message||e)});}
};
