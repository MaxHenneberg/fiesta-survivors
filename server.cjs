const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {spawn}=require("node:child_process");
const top=new Set(["index.html","style.css","welcome.css","character.css","character.js","pets.js","game.js","render.js","ui.js","boot.js","import-worker.js","import-loader.js","import-files.json","tools/export_fiesta.py","tools/export_forge.py","tools/export_spells.py","spell-effects.js","forge.js","forge-ui.js","forge.css"]);
for(const file of ["hub.js","hub.css","tools/export_valtara.py"])top.add(file);
top.add("map-cache.js");top.add("map-legacy.js");top.add("tools/map-files.json");
top.add("tools/export_character.py");
top.add("tools/export_menu.py");
for(const file of ["worldmap.js","worldmap.css","tools/export_worldmap.py"])top.add(file);
top.add("tools/export_hunter.py");
top.add("tools/export_melee.py");
top.add("tools/export_bay.py");
top.add("tools/export_shadow.py");
top.add("tools/export_mine.py"); top.add("tools/export_promotion.py"); top.add("tools/export_armor.py"); top.add("armor-data.js"); top.add("balancing.js");
for(const file of ["character.json","player.json","roumen/mob.json","roumen/loot.json","bay/mob.json","bay/loot.json","specialization/mob.json","specialization/loot.json","moon/mob.json","moon/loot.json","goblin/mob.json","goblin/loot.json","scaffold/mob.json","scaffold/loot.json","mine-jewelry.json","mine/mob.json","mine/loot.json","promotion/mob.json"])top.add("balancing/"+file);
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".wasm":"application/wasm",".py":"text/plain; charset=utf-8"};
const port=Number(process.env.FIESTA_PORT||43772),host=process.env.FIESTA_HOST||"127.0.0.1";
const browserHost=host==="0.0.0.0"?"127.0.0.1":host==="::"?"::1":host;
const origin="http://"+(browserHost.includes(":")?"["+browserHost+"]":browserHost)+":"+port;
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,origin),filename=url.pathname.slice(1)||"index.html";
  if(!["GET","HEAD"].includes(req.method)||(!top.has(filename)&&!/^vendor\/(?:pyodide\/)?[\w.+-]+$/.test(filename))){res.writeHead(404);res.end();return;}
  const file=path.join(__dirname,filename);
  fs.stat(file,(e,stat)=>{if(e||!stat.isFile()){res.writeHead(404);res.end();return;}
    res.writeHead(200,{"Content-Type":types[path.extname(filename)]||"application/octet-stream","Content-Length":stat.size,
      "Cache-Control":filename.startsWith("vendor/")?"public, max-age=86400":"no-cache","X-Content-Type-Options":"nosniff"});
    if(req.method==="HEAD")res.end();else fs.createReadStream(file).pipe(res);
  });
});
function open(){if(process.argv.includes("--open"))spawn("rundll32.exe",["url.dll,FileProtocolHandler",origin],{detached:true,stdio:"ignore",windowsHide:true}).unref();}
server.on("error",async e=>{if(e.code==="EADDRINUSE"){try{const response=await fetch(origin+"/import-files.json");const manifest=await response.json();if(Array.isArray(manifest.world)&&manifest.world.includes("resmap/field/Rou/Rou.shmd")){open();return;}}catch{}}
  console.error(e.message);process.exitCode=1;});
server.listen(port,host,()=>{console.log("Fiesta Survivors   "+origin+" (Bind-Adresse "+host+")");open();});
