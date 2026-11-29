window.FiestaStart=(FIESTA_ASSETS,media) => {
  "use strict";
  const $=id=>document.getElementById(id),{Harbor,Run,clamp}=FiestaGame;
  if(FIESTA_ASSETS.menu){
    for(const [name, url] of Object.entries(FIESTA_ASSETS.menu))
      document.documentElement.style.setProperty(`--fiesta-${name.replace(/[A-Z]/g, c=>'-'+c.toLowerCase())}`, `url("${url}")`);
    document.body.classList.add('native-menu');
  }
  let nav=new Harbor(FIESTA_ASSETS.nav),area='roumen',selectedClass='mage';const run=new Run(nav);
  const forge=FiestaForge,profileKey="fiesta-survivors.gear.v1";
  let profile=forge.fresh(),settled=false;
  try{profile=forge.restore(JSON.parse(localStorage.getItem(profileKey)));}catch{}
  function storeGear(){try{localStorage.setItem(profileKey,JSON.stringify(profile));}catch{$("record").textContent="Ausrüstung kann in diesem Browser nicht dauerhaft gespeichert werden.";}}
  run.onArmorDrop=(current,enemy)=>{
    const drop=forge.armorDrop(current.classId,current.level,current.random);if(!drop)return;
    current.gems.push({x:enemy.x-.3,y:enemy.y+.2,armor:drop.id,age:0});
  };
  run.onArmor=id=>{if(forge.acquireArmor(profile,run.classId,id))storeGear();};
  run.onWeaponDrop=(current,enemy)=>{const roll=Math.abs((Math.sin(enemy.seed*73.3+enemy.id*179.7)*43758.5453)%1);if(roll<.08){const id=forge.weaponDrop(current.classId,current.level,current.random);current.gems.push({x:enemy.x+.35,y:enemy.y-.2,weapon:id,age:0});}};
  run.onWeaponPickup=id=>{const hunter=run.classId==='hunter',catalog=hunter?forge.bows:forge.staffs,list=hunter?profile.hunter.bows:profile.staffs;if(Object.hasOwn(catalog,id)&&!list.includes(id)){list.push(id);storeGear();run.events.push('weapon:'+catalog[id].name);}};
  run.petSystem=new FiestaPets.System(profile,storeGear);
  run.armorLevel=profile.equippedArmor;run.armorEquipment=profile.equippedArmorSlots;
  const character=mountCharacter(profile,storeGear,()=>{const gear=forge.classGear(profile,selectedClass),bonus=forge.weaponBonus(profile,selectedClass);run.armorLevel=gear.equippedArmor;run.armorEquipment=gear.equippedArmorSlots;run.player.defense=forge.armorDefense(profile,selectedClass);run.weaponId=selectedClass==='hunter'?gear.bow:profile.staff;run.weaponType=gear.bow==='crossbow'?'crossbow':'bow';if(run.phase!=="ready"){run.player.power+=bonus-(run.weaponBonus||0);run.weaponBonus=bonus;run.weaponLevel=gear.weapon;run.petSystem.start(run,profile.pet);}else if(selectedClass==='hunter')document.querySelector('.kit').textContent='Stufe 1 · Jägerrüstung · '+forge.bows[gear.bow].name+' +'+gear.weapon;},FIESTA_ASSETS.character,FIESTA_ASSETS.forge.art.weapon,()=>({level:run.phase==='ready'?1:run.level,hp:run.phase==='ready'?80:run.player.hp,maxHP:run.phase==='ready'?80:run.player.maxHP,damage:run.phase==='ready'?16+forge.weaponBonus(profile,selectedClass):selectedClass==='hunter'?run.hunterDamage():run.player.power}),()=>selectedClass);
  function bank(){if(settled||run.time<=0)return;settled=true;forge.collect(profile,run.materials);storeGear();}
  function loot(){return forge.names.filter(n=>run.materials[n]>0).map(n=>run.materials[n]+" "+n).join(" · ")||"Keine Steine gesammelt";}
  mountForge(FIESTA_ASSETS.forge,profile,storeGear,sound,()=>selectedClass,FIESTA_ASSETS.character?.bowIcon);
  const pressed=new Set();let direction={x:0,y:0},pointer=null,origin=null,last=0,lastPhase="",toastTime=0,muted=false,best=0,renderer;
  const clock=n=>Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0");
  try{best=Number(localStorage.getItem("fiesta-survivors.best"))||0;muted=localStorage.getItem("fiesta-survivors.muted")==="1";}catch{}
  const music=new Audio(media.music);music.loop=true;music.volume=.19;
  function sound(name){if(!muted&&media[name]){const a=new Audio(media[name]);a.volume=.26;a.play().catch(()=>{});}}
  function syncAudio(){const text=muted?"Ton einschalten":"Ton ausschalten";$("audio").title=text;$("audio").setAttribute("aria-label",text);$("audio").setAttribute("aria-pressed",String(!muted));$("audio").style.opacity=muted?".65":"1";
    if(!media.music||muted||run.phase==="ready"||run.phase==="paused"||run.phase==="won"||run.phase==="lost")music.pause();else music.play().catch(()=>{});}
  $("audio").onclick=()=>{muted=!muted;try{localStorage.setItem("fiesta-survivors.muted",muted?"1":"0");}catch{}syncAudio();};
  function toast(text,seconds=2){$("toast").textContent=text;$("toast").style.opacity=1;toastTime=seconds;}
  function clearInput(){pressed.clear();direction={x:0,y:0};pointer=null;$("stick").hidden=true;}
  function launch(){
    const gear=forge.classGear(profile,selectedClass);clearInput();settled=false;run.start(forge.weaponBonus(profile,selectedClass),gear.weapon,forge.armorDefense(profile,selectedClass),selectedClass,gear.bow==='crossbow'?'crossbow':'bow');run.armorLevel=gear.equippedArmor;run.armorEquipment=gear.equippedArmorSlots;run.weaponId=selectedClass==='hunter'?gear.bow:profile.staff;run.petSystem.start(run,profile.pet);sound("start");music.currentTime=0;renderer.forceCamera=true;
    document.querySelector('.stats-label span').textContent=selectedClass==='hunter'?'JÄGER':'MAGIER';
    toast(area==='specialization'?"Schattenverlies":area==='bay'?"Bucht der Gier":"Der Hafenmarkt",2);sync();
  }
  function home(){bank();clearInput();run.reset();sync();}
  function pause(){clearInput();run.pause();sync();}
  const worldmap=FiestaWorldMap.create({assets:FIESTA_ASSETS.worldmap,onSelect:id=>{
    area=id;nav=new Harbor(id==='roumen'?FIESTA_ASSETS.nav:FIESTA_ASSETS.maps[id].nav);run.nav=nav;run.area=id;renderer.setMap(id);
    const name=id==='specialization'?'Schattenverlies':id==='bay'?'Bucht der Gier':'Roumen';
    document.querySelector('.mini span').textContent=name.toUpperCase();$('map').setAttribute('aria-label','Karte: '+name);
    $('world').setAttribute('aria-label','3D-Spielwelt: '+name);drawMap();launch();
  }});
  $("start").onclick=()=>worldmap.open();$("pause").onclick=pause;$("dash").onclick=()=>run.dash();
  function button(text,action,primary=false){
    const b=document.createElement("button");b.className=primary?"primary":"secondary";b.textContent=text;b.onclick=action;$("options").append(b);return b;
  }
  function dialog(){
    const phase=run.phase,options=$("options");
    options.replaceChildren();
    const location=area==='specialization'?'SCHATTENVERLIES':area==='bay'?'BUCHT DER GIER':'HAFENMARKT';
    const info={
      upgrade:["STUFE "+run.level,"Wähle eine Gabe","Eine dieser Fähigkeiten begleitet dich durch den restlichen Kampf."],
      paused:[location,"Pause","Gesammelte Beute: "+loot()],
      lost:[location,"Gefallen","Du hast "+clock(run.time)+" überlebt und "+run.kills+" Gegner besiegt. Beute: "+loot()+"."],
      won:[location,area==='specialization'?"Schatten bezwungen":area==='bay'?"Bucht verteidigt":"Roumen ist gerettet",(area==='specialization'?"Dein dunkles Spiegelbild ist gefallen. ":"Die Königskrabbe ist gefallen. ")+run.kills+" besiegte Gegner in "+clock(run.time)+". Beute: "+loot()+"."]
    }[phase];if(!info)return;
    [$("dialogEyebrow").textContent,$("dialogTitle").textContent,$("dialogBody").textContent]=info;
    if(phase==="upgrade"){
      run.choices.forEach((choice,i)=>{
        const b=button("",()=>choose(i));b.className="choice";
        const icon=document.createElement("b"),label=document.createElement("span"),name=document.createElement("strong"),desc=document.createElement("small"),key=document.createElement("kbd");
        icon.textContent=choice.symbol;icon.setAttribute("aria-hidden","true");name.textContent=choice.name;desc.textContent=choice.text;key.textContent=String(i+1);
        label.append(name,desc);b.append(icon,label,key);
      });
    }else{
      button(phase==="paused"?"Weiterspielen":"Erneut spielen",phase==="paused"?pause:launch,true);
      if(phase==="paused")button("Charakter & Ausrüstung",character.open);
      button(phase==="paused"?"Run beenden & Beute sichern":"Zur Charakterauswahl",home);
    }
    options.querySelector("button")?.focus({preventScroll:true});
  }
  function sync(){
    const phase=run.phase,title=phase==="ready",show=["upgrade","paused","lost","won"].includes(phase);
    document.body.dataset.mode=title?"title":"game";$("title").hidden=!title;$("title-foot").hidden=!title;
    $("hud").hidden=title;$("pause").hidden=phase!=="playing";$("bottom").hidden=title||show;$("overlay").hidden=!show;
    $("toast").hidden=title||show;
    if(phase!==lastPhase){
      if(phase==="lost"||phase==="won"){bank();best=Math.max(best,Math.floor(run.time));try{localStorage.setItem("fiesta-survivors.best",String(best));}catch{}sound(phase);}
      if(phase==="upgrade")sound("upgrade");
      if(show){clearInput();dialog();}
      if(title){$("record").textContent=best?"Rekord: "+clock(best):"";$("forgeOpen").hidden=profile.runs===0;
        document.querySelector(".kit").textContent=selectedClass==='hunter'?"Stufe 1 · Jägerrüstung · "+forge.bows[profile.hunter.bow].name+" +"+profile.hunter.weapon:"Stufe 1 · Novizenausrüstung · "+forge.staffs[profile.staff].name+" +"+profile.weapon;$("forgeOpen").textContent=selectedClass==='hunter'?"Waffe verstärken":"Kurzstab verstärken";}
      syncAudio();lastPhase=phase;
    }
  }
  function choose(i){run.choose(i);sync();if(run.phase==="upgrade")dialog();}
  function controls(){
    const yes=(...keys)=>keys.some(k=>pressed.has(k))?1:0;
    return{x:direction.x+yes("KeyD","ArrowRight")-yes("KeyA","ArrowLeft"),y:direction.y+yes("KeyW","ArrowUp")-yes("KeyS","ArrowDown")};
  }
  window.addEventListener("keydown",e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(run.phase==="upgrade" && /^[123]$/.test(e.key)){e.preventDefault();choose(+e.key-1);return;}
    if(e.code==="Escape"||e.code==="KeyP"){
      if(run.phase==="playing"||run.phase==="paused"){e.preventDefault();if(!e.repeat)pause();}return;
    }
    if(run.phase!=="playing")return;
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","KeyW","KeyA","KeyS","KeyD"].includes(e.code)){
      e.preventDefault();pressed.add(e.code);if(e.code==="Space"&&!e.repeat)run.dash();
    }
  });
  window.addEventListener("keyup",e=>pressed.delete(e.code));
  function inactive(){if(run.phase==="playing")pause();else clearInput();}
  window.addEventListener("blur",inactive);document.addEventListener("visibilitychange",()=>{if(document.hidden)inactive();});
  const canvas=$("world");
  canvas.addEventListener("pointerdown",e=>{
    if(run.phase!=="playing"||pointer!==null)return;
    pointer=e.pointerId;origin={x:e.clientX,y:e.clientY};canvas.setPointerCapture(pointer);
    const stick=$("stick");stick.hidden=false;stick.style.left=origin.x+"px";stick.style.top=origin.y+"px";stick.firstElementChild.style.transform="";
  });
  canvas.addEventListener("pointermove",e=>{
    if(e.pointerId!==pointer)return;
    const dx=e.clientX-origin.x,dy=e.clientY-origin.y,len=Math.max(32,Math.hypot(dx,dy));
    direction={x:dx/len,y:-dy/len};$("stick").firstElementChild.style.transform="translate("+direction.x*26+"px,"+(-direction.y*26)+"px)";
  });
  for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,e=>{if(e.pointerId===pointer){direction={x:0,y:0};pointer=null;$("stick").hidden=true;}});
  $("overlay").addEventListener("keydown",e=>{if(e.key!=="Tab")return;const b=[...$("options").querySelectorAll("button")];
    if(e.shiftKey&&document.activeElement===b[0]){e.preventDefault();b.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===b.at(-1)){e.preventDefault();b[0].focus();}});
  const map=$("map").getContext("2d"),mapBase=document.createElement("canvas");
  function drawMap(){mapBase.width=nav.w;mapBase.height=nav.h;const mc=mapBase.getContext("2d");mc.fillStyle="#153333";mc.fillRect(0,0,nav.w,nav.h);mc.fillStyle="#748b7b";
    for(const i of nav.walkable)mc.fillRect(i%nav.w,nav.h-1-Math.floor(i/nav.w),1,1);}
  drawMap();
  function hud(){
    const p=run.player;$("hpText").textContent=p.hp+" / "+p.maxHP;$("hpBar").style.width=p.hp/p.maxHP*100+"%";
    $("level").textContent="STUFE "+run.level;$("xpText").textContent=run.xp+" / "+run.need;$("xpBar").style.width=Math.min(100,run.xp/run.need*100)+"%";
    $("time").textContent=clock(run.time);$("wave").textContent=run.bossSent?"ENDKAMPF":"WELLE "+run.wave;$("kills").textContent=run.kills;
    $("dashLabel").textContent=p.dash>0?p.dash.toFixed(1).replace(".",",")+" s":"Spurt";$("dash").disabled=p.dash>0;
    $("bossBar").hidden=!run.boss||run.boss.hp<=0;if(run.boss){$("bossBar").querySelector('span').textContent=run.boss.type==='mirror'?'Dunkles Spiegelbild':'Königskrabbe';$("bossHP").style.width=clamp(run.boss.hp/run.boss.maxHP*100,0,100)+"%";}
    map.drawImage(mapBase,0,0,126,126);const x=(p.x-nav.x)/nav.step/nav.w*126,y=126-(p.y-nav.y)/nav.step/nav.h*126;
    map.fillStyle="#fff1ac";map.beginPath();map.arc(x,y,4,0,Math.PI*2);map.fill();
    if(run.boss&&run.boss.hp>0){map.fillStyle="#ff9679";map.fillRect((run.boss.x-nav.x)/nav.step/nav.w*126-2,124-(run.boss.y-nav.y)/nav.step/nav.h*126,5,5);}
  }
  let hudClock=0;
  function frame(now){
    const dt=last?Math.min(.10,(now-last)/1000):.016;last=now;
    if(run.phase==="playing"){
      const n=Math.ceil(dt/(1/50));for(let i=0;i<n;i++)run.tick(dt/n,controls());
      for(const event of run.events.splice(0)){
        if(event==="wave")toast("Welle "+run.wave);if(event==="boss")toast(run.boss?.type==='mirror'?"Dein Spiegelbild erscheint!":"Die Königskrabbe naht!");
        if(event.startsWith("stone:"))toast("+1 "+event.slice(6),1.1);
        if(event.startsWith("armor:"))toast((forge.armorCatalog.items[event.slice(6)]?.name||"Rüstung")+" gefunden",1.5);
      }
    }
    if(lastPhase!==run.phase)sync();
    if(run.phase!=="ready"&&(hudClock-=dt)<=0){hudClock=.08;hud();}
    if(toastTime>0){toastTime-=dt;if(toastTime<=0)$("toast").style.opacity=0;}
    renderer.frame(run,run.phase==="ready",dt);requestAnimationFrame(frame);
  }
  function failed(e){$("start").disabled=true;$("record").textContent="3D-Start fehlgeschlagen. "+e.message;}
  sync();
  try{
    renderer=new FiestaRenderer(canvas,$("effects"),FIESTA_ASSETS);
    const select=id=>{selectedClass=id;renderer.selectedClass=id;const gear=forge.classGear(profile,id);run.armorLevel=gear.equippedArmor;run.armorEquipment=gear.equippedArmorSlots;run.weaponId=selectedClass==='hunter'?gear.bow:profile.staff;$("start").disabled=false;$("selectFigure").setAttribute("aria-pressed","true");
      $("selectMage").setAttribute('aria-pressed',String(id==='mage'));$("selectHunter").setAttribute('aria-pressed',String(id==='hunter'));
      $("className").textContent=id==='hunter'?'Jäger':'Magier';document.querySelector('.kit').textContent=id==='hunter'?'Stufe 1 · Jägerrüstung · '+forge.bows[profile.hunter.bow].name+' +'+profile.hunter.weapon:'Stufe 1 · Novizenausrüstung · '+forge.staffs[profile.staff].name+' +'+profile.weapon;$("forgeOpen").textContent=id==='hunter'?'Waffe verstärken':'Kurzstab verstärken';
      $("classDescription").textContent=id==='hunter'?'Der Jäger greift mit Pfeil und Bogen an und lernt weitere Fähigkeiten beim Stufenaufstieg.':'Der Magier wirkt Magiegeschosse und lernt weitere Zauber beim Stufenaufstieg.';
      $("selectFigure").setAttribute('aria-label',id==='hunter'?'Sitzenden Jäger auswählen':'Sitzenden Magier auswählen');};
    renderer.ready.then(()=>{$("selectMage").onclick=()=>select('mage');$("selectHunter").onclick=()=>select('hunter');$("selectFigure").onclick=()=>select(selectedClass);requestAnimationFrame(frame);}).catch(failed);
  }catch(e){failed(e);}
};
