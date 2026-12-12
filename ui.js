window.FiestaStart=(FIESTA_ASSETS,media,mapLoader) => {
  "use strict";
  const $=id=>document.getElementById(id),{Harbor,Run,clamp}=FiestaGame;
  if(FIESTA_ASSETS.menu){
    for(const [name, url] of Object.entries(FIESTA_ASSETS.menu))
      document.documentElement.style.setProperty(`--fiesta-${name.replace(/[A-Z]/g, c=>'-'+c.toLowerCase())}`, `url("${url}")`);
    document.body.classList.add('native-menu');
  }
  let nav=mapLoader?null:new Harbor(FIESTA_ASSETS.nav),area='roumen',selectedClass='mage';const run=new Run(nav);run.hunterClips=FIESTA_ASSETS.hunterAttack?.skills;run.meleeClips=FIESTA_ASSETS.meleeAttack;
  const forge=FiestaForge,hub=FiestaHub,profileKey="fiesta-survivors.gear.v2";
  let profile=forge.fresh(),settled=false;
  try{profile=forge.restore(JSON.parse(localStorage.getItem(profileKey)));}catch{}
  function storeGear(){try{localStorage.setItem(profileKey,JSON.stringify(profile));return true;}catch{$("record").textContent="Ausrüstung kann in diesem Browser nicht dauerhaft gespeichert werden.";}}
  run.onCurrencyPickup=id=>{
    if(!hub.credit(profile.hub,id))return;
    run.currencies[id]=(run.currencies[id]||0)+1;
    storeGear();run.events.push("currency:"+id);
  };
  run.onArmorDrop=(current,enemy)=>{
    const gear=forge.classGear(profile,current.classId);
    const drop=forge.armorDrop(current.classId,current.area||'roumen',gear.armorItems,current.gems.filter(g=>g.armor).map(g=>g.armor),current.random,current.time,enemy.type===FiestaBalance.maps[current.area||'roumen'].mob.spawn.boss);if(!drop)return;
    current.gems.push({x:enemy.x-.3,y:enemy.y+.2,armor:drop.id,age:0});
  };
  run.canDropGrouped=(id,item)=>item.category!=='armor'||(!forge.classGear(profile,run.classId).armorItems.includes(id)&&!run.gems.some(g=>g.armor===id));
  run.onWeaponDrop=(current,enemy,modifier)=>{for(const [id,item] of Object.entries(FiestaBalance.maps[current.area||'roumen'].loot))if(item.category==='weapon'&&!item.group&&item.class===current.classId&&!item.boss_only&&current.time>=(item.available_after||0)&&current.random()<item.base_chance*modifier)current.gems.push({x:enemy.x+.35,y:enemy.y-.2,weapon:id,age:0});};
  run.onArmor=id=>{if(forge.acquireArmor(profile,run.classId,id))storeGear();};
  run.onEncounterReward=(current,encounter)=>{
    const id=forge.awardBossJewelry(profile,encounter,current.random);
    if(!id)return;
    const name=forge.jewelryItems()[id].name;
    current.bossRewards.push("Schmuck: "+name+" erhalten.");
    current.events.push("jewelry:"+name);
    storeGear();
  };
  run.onBossReward=current=>{
    const {catalog,owned}=forge.weaponState(profile,current.classId);
    for(const id of forge.bossWeaponDrops(current.classId,current.area||'roumen',current.time,current.random)){
      const rare=FiestaBalance.maps[current.area||'roumen'].loot[id].boss_weapon;
      current.bossRewards.push((rare?'Seltene Bosswaffe: ':'Waffe: ')+catalog[id].name+(owned.includes(id)?' bereits vorhanden.':' erhalten.'));
      current.onWeaponPickup(id);
    }
    if(current.area==='specialization'&&forge.clearShadow(profile,current.classId)){
      current.bossRewards.push("Erste Spezialisierung erhalten: "+forge.classTitle(profile,current.classId)+". Rüstung aus Mondscheingrab, Goblinlager und Schafottplatz sowie der Schmuck der Teufelsmine können jetzt angelegt werden.");
      storeGear();
    }
  };
  run.onPromotionReward=current=>{
    if(forge.clearPromotion(profile,current.classId)){
      current.bossRewards.push("Zweite Spezialisierung erhalten: "+forge.classTitle(profile,current.classId)+".");
      storeGear();
    }
  };
  run.onWeaponPickup=id=>{const {catalog,owned}=forge.weaponState(profile,run.classId);if(Object.hasOwn(catalog,id)&&!owned.includes(id)){owned.push(id);storeGear();run.events.push('weapon:'+catalog[id].name);}};
  run.petSystem=new FiestaPets.System(profile,storeGear);
  run.armorLevel=profile.equippedArmor;run.armorEquipment=profile.equippedArmorSlots;
  function updateClassTitle(){
    const state=forge.weaponState(profile,selectedClass),gear=forge.classGear(profile,selectedClass),rank=forge.specialization(profile,selectedClass);
    $("className").textContent=forge.classTitle(profile,selectedClass);
    document.querySelector(".kit").textContent=(rank?rank+". Spezialisierung":"Stufe 1")+" · "+state.catalog[state.selected].name+" +"+gear.weapon;
  }
  function characterStats(){
    if(run.phase!=="ready")return {level:run.level,hp:run.player.hp,maxHP:run.player.maxHP,damage:run.basicDamage()*(1+run.jewelry.damage/100)*(1+run.scrolls.damage/100)};
    const {damage,hp}=forge.jewelryStats(profile,selectedClass);
    const settings=FiestaBalance.player,hunter=selectedClass==="hunter";
    const scrolls=hub.buffs(profile.hub),maxHP=FiestaGame.maxHealth(1,selectedClass,hp+scrolls.hp);
    const baseWeapon=settings.weapon_power[{mage:'shortstaff',hunter:'shortbow',fighter:'shortsword',cleric:'shortmace'}[selectedClass]];
    const weapon=baseWeapon+forge.weaponBonus(profile,selectedClass);
    const modifier=selectedClass==='mage'?settings.skills.mage.power_weapon_modifier:settings.skills[selectedClass].basic_weapon_modifier;
    return {level:1,hp:maxHP,maxHP,damage:weapon*modifier*(1+damage/100)*(1+scrolls.damage/100)};
  }
  function refreshActiveGear(){
    const gear=forge.classGear(profile,selectedClass),bonus=forge.weaponBonus(profile,selectedClass);
    run.armorLevel=gear.equippedArmor;run.armorEquipment=gear.equippedArmorSlots;run.player.defense=forge.armorDefense(profile,selectedClass);
    run.weaponId=forge.weaponState(profile,selectedClass).selected;
    run.weaponType=forge.weaponType(run.weaponId);
    if(run.phase==="ready"){updateClassTitle();return;}
    run.player.power+=bonus-(run.weaponBonus||0);run.weaponBonus=bonus;run.weaponLevel=gear.weapon;
    run.setJewelry(forge.jewelryStats(profile,selectedClass),area==="valtara");
    run.petSystem.start(run,profile.pet);
  }
  const character=mountCharacter(profile,storeGear,refreshActiveGear,FIESTA_ASSETS.character,FIESTA_ASSETS.forge.art.weapon,characterStats,()=>selectedClass,FIESTA_ASSETS);
  function bank(){if(run.area==="valtara"||run.bossOnly||run.promotion||settled||run.time<=0)return;settled=true;forge.collect(profile,run.materials);storeGear();}
  const bossOnlyToggle=$("bossOnly"),bossOnlyKey="fiesta-survivors.dev.bossOnly";
  try{bossOnlyToggle.checked=localStorage.getItem(bossOnlyKey)==="1";}catch{}
  bossOnlyToggle.onchange=()=>{
    try{localStorage.setItem(bossOnlyKey,bossOnlyToggle.checked?"1":"0");}
    catch{$("devStatus").textContent="Boss-Only-Einstellung gilt für diese Sitzung.";}
  };
  $("unlockAll").onclick=()=>{
    forge.unlockAll(profile);
    $("forgeOpen").hidden=false;
    if(!$("start").disabled)updateClassTitle();
    $("devStatus").textContent=storeGear()
      ?"Alle Gebiete und Gegenstände freigeschaltet. Je Schmiedestein und Tier sind 99 vorhanden."
      :"In dieser Sitzung freigeschaltet. Der Browser konnte den Spielstand nicht speichern.";
  };
  $("resetProgress").onclick=()=>{$("resetConfirm").hidden=false;$("confirmProgressReset").focus();};
  $("cancelProgressReset").onclick=()=>{$("resetConfirm").hidden=true;$("resetProgress").focus();};
  $("confirmProgressReset").onclick=()=>{
    try{localStorage.removeItem(profileKey);localStorage.removeItem("fiesta-survivors.best.v2");location.reload();}
    catch(e){$("devStatus").textContent="Fortschritt konnte nicht zurückgesetzt werden: "+e.message;}
  };
  $("reloadBalance").onclick=async event=>{
    const button=event.currentTarget,status=$("devStatus");button.disabled=true;status.textContent="Lese Balance-Dateien neu ein …";
    try{
      await window.FiestaBalanceReload();
      run.reset();
      sync();
      status.textContent="Alle Balance-Dateien wurden geladen und angewendet.";
    }catch(e){status.textContent="Balancing nicht geändert: "+e.message;console.error("Balancing-Neuladen",e);}
    finally{button.disabled=false;}
  };
  function loot(){
    const bags=[[1,run.materials],...Object.entries(run.materials.byTier||{})];
    const stones=bags.flatMap(([tier,bag])=>forge.names.filter(n=>bag[n]>0).map(n=>bag[n]+" "+n+(tier>1?" T"+tier:"")));
    return [...stones,hub.describe(run.currencies)].filter(Boolean).join(" · ")||"Keine Beute gesammelt";
  }
  document.documentElement.style.setProperty('--fiesta-forge-icon',`url("${FIESTA_ASSETS.forge.art.weapon}")`);
  const forgePanel=mountForge(FIESTA_ASSETS.forge,profile,()=>{
    const saved=storeGear();
    if(area==="valtara")refreshActiveGear();
    return saved;
  },sound,()=>selectedClass,FIESTA_ASSETS.character?.bowIcon,{...FIESTA_ASSETS.dropIcons,...FIESTA_ASSETS.armorIcons},character);
  const pressed=new Set();let last=0,lastPhase="",toastTime=0,muted=false,best=0,renderer;
  const clock=n=>Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0");
  try{best=Number(localStorage.getItem("fiesta-survivors.best.v2"))||0;muted=localStorage.getItem("fiesta-survivors.muted")==="1";}catch{}
  const areaNames={valtara:"Valtara",roumen:"Roumen",bay:"Bucht der Gier",specialization:"Schattenverlies",moon:"Mondscheingrab",goblin:"Goblinlager",scaffold:"Schafottplatz",mine:"Teufelsmine",promotion:"Zwischen Zeit und Raum"};
  const music=new Audio();music.loop=true;music.volume=.19;
  function sound(name){if(!muted&&media[name]){const a=new Audio(media[name]);a.volume=.26;a.play().catch(()=>{});}}
  function syncAudio(){const text=muted?"Ton einschalten":"Ton ausschalten";$("audio").title=text;$("audio").setAttribute("aria-label",text);$("audio").setAttribute("aria-pressed",String(!muted));$("audio").style.opacity=muted?".65":"1";
    if(!music.getAttribute("src")||muted||run.phase==="ready"||run.phase==="paused"||run.phase==="won"||run.phase==="lost")music.pause();else music.play().catch(()=>{});}
  $("audio").onclick=()=>{muted=!muted;try{localStorage.setItem("fiesta-survivors.muted",muted?"1":"0");}catch{}syncAudio();};
  function clearToast(){toastTime=0;$("toast").style.opacity=0;}
  function toast(text,seconds=2){$("toast").textContent=text;$("toast").style.opacity=1;toastTime=seconds;}
  function clearInput(){pressed.clear();}
  function startMusic(track){
    if(track){if(music.getAttribute("src")!==track)music.src=track;}
    else music.removeAttribute("src");
    music.currentTime=0;
    syncAudio();
  }
  function showAreaName(name){
    document.querySelector(".mini span").textContent=name.toUpperCase();
    $("map").setAttribute("aria-label","Karte: "+name);
    $("world").setAttribute("aria-label","3D-Spielwelt: "+name);
  }
  function launch(){
    const gear=forge.classGear(profile,selectedClass);clearInput();settled=false;run.start(forge.weaponBonus(profile,selectedClass),gear.weapon,forge.armorDefense(profile,selectedClass),selectedClass,forge.weaponType(forge.weaponState(profile,selectedClass).selected)==='crossbow'?'crossbow':'bow',{bossOnly:area!=="valtara"&&bossOnlyToggle.checked,jewelry:forge.jewelryStats(profile,selectedClass),scrolls:hub.buffs(profile.hub)});run.armorLevel=gear.equippedArmor;run.armorEquipment=gear.equippedArmorSlots;run.weaponId=forge.weaponState(profile,selectedClass).selected;run.petSystem.start(run,profile.pet);sound("start");
    if(area==="valtara"){
      hubTarget=null;renderer.hubTarget=null;$("hubTravelStatus").textContent="";
    }
    const track=area==="valtara"?media.valtaraMusic:area==="promotion"?media.promotionHallMusic:area==="mine"?media.mineMusic:area==="moon"?media.moonMusic:area==="goblin"?media.goblinMusic:media.music;
    startMusic(track);renderer.forceCamera=true;
    if(area==="promotion")showAreaName("Kartenhalle");
    document.querySelector('.stats-label span').textContent=forge.classTitle(profile,selectedClass).toUpperCase();
    if(area==="promotion")clearToast();
    else toast(area==="roumen"?"Der Hafenmarkt":areaNames[area],2);
    sync();
    if(area==="valtara")$("hubHeba").focus();
  }
  function releaseArea(){
    if(!mapLoader)return;
    music.pause();music.removeAttribute('src');music.load();
    mapLoader.release();renderer.releaseMap();delete mapImages[area];
    run.nav=null;run.area=null;run.dungeon=null;nav=null;
  }
  function home(){bank();clearInput();releaseArea();run.reset();sync();}
  function pause(){clearInput();run.pause();sync();}
  const hebaShop=$("hebaShop"),hubButtons={heba:$("hubHeba"),ardni:$("hubArdni")};
  const merchantNames={heba:"Heba",ardni:"Schmied Ardni"};
  let hubTarget,shopOpener;
  function refreshHeba(){
    $("hebaWallet").textContent=hub.describe(profile.hub.wallet);
    const list=$("hebaOffers");
    list.replaceChildren();
    for(const [id,offer] of Object.entries(hub.scrolls)){
      const row=document.createElement("li"),copy=document.createElement("div"),name=document.createElement("strong"),detail=document.createElement("small"),buy=document.createElement("button");
      const owned=profile.hub.scrolls.includes(id),affordable=hub.affordable(profile.hub,offer.price);
      row.className="heba-offer";name.textContent=offer.name;
      detail.textContent=offer.detail+" · "+hub.describe(offer.price);
      buy.className="secondary";buy.type="button";buy.disabled=owned||!affordable;
      buy.textContent=owned?"Aktiv":affordable?"Kaufen":"Guthaben fehlt";
      buy.setAttribute("aria-label",offer.name+" "+(owned?"ist aktiv":affordable?"kaufen":"· Guthaben fehlt"));
      buy.onclick=()=>{
        if(!hub.buyScroll(profile.hub,id))return;
        const saved=storeGear();
        $("hebaStatus").textContent=offer.name+" ist für alle Klassen aktiv."+(saved?"":" Der Browser konnte den Kauf nicht speichern.");
        run.scrolls=hub.buffs(profile.hub);
        run.player.speed=FiestaBalance.player.movement.speed*(1+run.scrolls.speed);
        run.setJewelry(forge.jewelryStats(profile,selectedClass),true);
        $("hubWallet").textContent=hub.describe(profile.hub.wallet);
        refreshHeba();hebaShop.querySelector("button").focus();
      };
      copy.append(name,detail);row.append(copy,buy);list.append(row);
    }
  }
  hebaShop.addEventListener("close",()=>shopOpener?.focus());
  function visitVendor(type,opener=hubButtons[type]){
    const merchant=nav?.vendors?.find(v=>v.type===type);
    if(!merchant)return;
    if(Math.hypot(run.player.x-merchant.x,run.player.y-merchant.y)>2.7){
      run.walkToVendor(merchant);
      hubTarget=type;renderer.hubTarget=type;
      $("hubTravelStatus").textContent=type==="heba"?"Auf dem Weg zu Heba.":"Auf dem Weg zum Schmied.";
      return;
    }
    clearInput();run.hubPath=[];hubTarget=null;renderer.hubTarget=null;
    $("hubTravelStatus").textContent="";
    if(type==="ardni"){forgePanel.open(true,opener);return;}
    shopOpener=opener;$("hebaStatus").textContent="";refreshHeba();hebaShop.showModal();
  }
  for(const [type,control] of Object.entries(hubButtons))control.onclick=()=>visitVendor(type);
  $("hubTravel").onclick=()=>{home();worldmap.open();};
  const promotionAccess=()=>forge.specialization(profile,selectedClass)>0
    ?null:"Schließe mit dieser Klasse das Schattenverlies für die erste Spezialisierung ab.";
  const worldmap=FiestaWorldMap.create({assets:FIESTA_ASSETS.worldmap,
    mineAccess:()=>forge.mineAccess(profile,selectedClass),promotionAccess,
    promotionComplete:()=>forge.specialization(profile,selectedClass)===2,
    moonAccess:()=>forge.shadowClearedFor(profile,selectedClass)?null:'locked',
    onSelect:enterArea
  });
  let entering=false;
  async function enterArea(id){
    if(entering)return;
    if(id==="mine"&&forge.mineAccess(profile,selectedClass))return;
    if(id==="promotion"&&promotionAccess())return;
    const needsHubAssets=id==="valtara"&&(mapLoader?mapLoader.valtaraAvailable===false:!FIESTA_ASSETS.maps?.valtara?.nav.vendors);
    const needsQuestAssets=id==='promotion'&&(mapLoader?mapLoader.promotionAvailable===false:(!FIESTA_ASSETS.maps?.promotion?.nav.rouletteDice||!FIESTA_ASSETS.spellEffects?.promotionPortal));
    if(['moon','goblin','scaffold'].includes(id)&&!forge.shadowClearedFor(profile,selectedClass))return;
    if(mapLoader||needsQuestAssets||needsHubAssets){
      entering=true;
      const panel=$("mapLoading"),img=$("mapLoadingImage"),state=$("mapLoadingState"),retry=$("mapRetry"),back=$("mapBack");
      let artUrl;
      const close=()=>{img.removeAttribute("src");if(artUrl)URL.revokeObjectURL(artUrl);panel.close();entering=false;};
      retry.hidden=back.hidden=true;$("mapLoadingName").textContent=areaNames[id];
      state.textContent="Gebiet wird geladen …";img.hidden=true;
      panel.classList.toggle("map-loading-message",needsQuestAssets||needsHubAssets);
      panel.showModal();
      panel.oncancel=e=>e.preventDefault();
      retry.textContent="Erneut versuchen";
      if(needsQuestAssets||needsHubAssets){
        state.textContent=needsHubAssets?"Lies deinen Fiesta-Ordner erneut ein, um die Originalkarte und Händler von Valtara zu laden. Dein Spielstand bleibt erhalten.":"Lies deinen Fiesta-Ordner erneut ein, um den originalen Rouletteraum, das Fiesta-Portal und die Originalmodelle der Aufstiegsquest zu laden.";
        retry.textContent="Fiesta-Ordner neu einlesen";
        retry.hidden=back.hidden=false;retry.focus();
        retry.onclick=()=>{close();$("reimport").click();};
        back.onclick=()=>{close();worldmap.open();};
        panel.oncancel=e=>{e.preventDefault();back.click();};
        return;
      }
      try{
        const art=await mapLoader.art(id);
        if(art){img.src=typeof art==='string'?art:(artUrl=URL.createObjectURL(art));await img.decode();img.hidden=false;}
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const pack=await mapLoader.load(id,new AbortController().signal,(_text,percent)=>{state.textContent="Gebiet wird vorbereitet … "+Math.round(percent)+" %";});
        state.textContent="Modelle und Texturen werden geladen …";
        await renderer.installMap(id,pack);
        nav=new Harbor(pack.field.nav);
        if(pack.minimap){const image=mapImages[id]=new Image();image.src=pack.minimap;}
        close();
      }catch(e){
        renderer.releaseMap();mapLoader.release();nav=null;
        state.textContent="Dieses Gebiet konnte nicht geladen werden. "+(e.message||e);
        retry.hidden=back.hidden=false;retry.focus();
        retry.onclick=()=>{close();enterArea(id);};back.onclick=()=>{close();worldmap.open();};
        panel.oncancel=e=>{e.preventDefault();back.click();};return;
      }
    }else{
      nav=new Harbor(id==='roumen'?FIESTA_ASSETS.nav:FIESTA_ASSETS.maps[id].nav);renderer.setMap(id);
    }
    area=id;run.nav=nav;run.area=id;
    showAreaName(areaNames[id]);drawMap();launch();
  }
  $("start").onclick=()=>worldmap.open();$("pause").onclick=pause;$("dash").onclick=()=>run.dash();
  function button(text,action,primary=false){
    const b=document.createElement("button");b.className=primary?"primary":"secondary";b.textContent=text;b.onclick=action;$("options").append(b);return b;
  }
  function dialog(){
    const phase=run.phase,options=$("options");
    options.replaceChildren();
    const location=area==='roumen'?'HAFENMARKT':areaNames[area].toUpperCase();
    const runLoot=run.bossOnly?"Übungskampf ohne Beute oder Fortschritt.":"Beute: "+loot()+".";
    let info={
      upgrade:["STUFE "+run.level,"Wähle eine Fähigkeit","Eine dieser Fähigkeiten begleitet dich durch den restlichen Kampf."],
      paused:[location,"Pause",run.promotion?(run.promotionObjective()+" Gesammelte Beute: "+loot()):run.bossOnly?runLoot:"Gesammelte Beute: "+loot()],
      lost:[location,"Gefallen","Du hast "+clock(run.time)+" überlebt und "+run.kills+" Gegner besiegt. "+runLoot],
      won:[location,area==='specialization'?"Schatten bezwungen":area==='bay'?"Bucht verteidigt":area==='moon'?"Zombiekönig bezwungen":area==='goblin'?"Goblinkönig bezwungen":area==='scaffold'?"Folterkönig bezwungen":area==='mine'?"Die Foras sind frei":"Roumen ist gerettet",(bossDefinition().name+" ist gefallen. ")+run.kills+(run.kills===1?" besiegter Gegner in ":" besiegte Gegner in ")+clock(run.time)+". "+runLoot+run.bossRewards.map(text=>" "+text).join("")]
    }[phase];if(!info)return;
    if(area==="promotion"&&phase==="won"){
      info=[location,run.bossOnly?"Glücksspielkönig bezwungen":"Aufstiegsquest abgeschlossen",
        run.bossOnly?runLoot:"Roumen und Elderine sind in Sicherheit. "+(run.bossRewards[0]||"Diese Klasse hat ihre zweite Spezialisierung bereits erhalten.")+" "+runLoot];
    }
    if(area==="promotion"&&phase==="lost"&&run.promotion?.fallen)
      info=[location,"Verteidigung gescheitert",run.promotion.fallen+" ist gefallen. Halte in der nächsten Runde die Angreifer von beiden Verbündeten fern."];
    [$("dialogEyebrow").textContent,$("dialogTitle").textContent,$("dialogBody").textContent]=info;
    if(phase==="upgrade"){
      run.choices.forEach((choice,i)=>{
        const b=button("",()=>choose(i));b.className="choice";
        const icon=document.createElement("span"),image=document.createElement("img"),label=document.createElement("span"),name=document.createElement("strong"),desc=document.createElement("small"),key=document.createElement("kbd");
        const rank=(run.ranks[choice.id]||0)+1,art=FIESTA_ASSETS.skillIcons?.[choice.id]?.[rank-1];
        icon.className="skill-icon";icon.setAttribute("aria-hidden","true");
        if(art){image.src=art.image;image.alt="";icon.append(image);}
        name.textContent=choice.name+" "+rank;desc.textContent=choice.text;key.textContent=String(i+1);
        label.append(name,desc);b.append(icon,label,key);
      });
    }else{
      button(phase==="paused"?"Weiterspielen":"Erneut spielen",phase==="paused"?pause:launch,true);
      if(phase==="paused")button("Charakter & Ausrüstung",character.open);
      if(phase==="lost"||phase==="won")button("Nach Valtara",()=>{home();enterArea("valtara");});
      button(phase==="paused"&&!run.bossOnly?(run.promotion?"Aufstiegsquest verlassen":"Run beenden & Beute sichern"):"Zur Charakterauswahl",home);
    }
    options.querySelector("button")?.focus({preventScroll:true});
  }
  function sync(){
    const phase=run.phase,title=phase==="ready",show=["upgrade","paused","lost","won"].includes(phase);
    document.body.dataset.area=title?"":area;
    $("hubHud").hidden=title||area!=="valtara";
    document.body.dataset.mode=title?"title":"game";$("title").hidden=!title;$("title-foot").hidden=!title;
    $("hud").hidden=title;$("pause").hidden=phase!=="playing";$("bottom").hidden=title||show;$("overlay").hidden=!show;
    $("toast").hidden=title||show;
    if(phase!==lastPhase){
      if(phase==="lost"||phase==="won"){
        if(!run.bossOnly&&!run.promotion){
          bank();best=Math.max(best,Math.floor(run.time));
          try{localStorage.setItem("fiesta-survivors.best.v2",String(best));}catch{}
        }
        sound(phase);
      }
      if(phase==="upgrade")sound("upgrade");
      if(show){clearInput();dialog();}
      if(title){$("record").textContent=best?"Rekord: "+clock(best):"";$("forgeOpen").hidden=profile.runs===0&&!profile.shadowCleared;
        if(!$("start").disabled)updateClassTitle();
        $("forgeOpen").textContent="Ausrüstung verstärken";}
      syncAudio();lastPhase=phase;
    }
  }
  function choose(i){run.choose(i);sync();if(run.phase==="upgrade")dialog();}
  function controls(){
    const yes=(...keys)=>keys.some(k=>pressed.has(k))?1:0;
    return{x:yes("KeyD","ArrowRight")-yes("KeyA","ArrowLeft"),y:yes("KeyW","ArrowUp")-yes("KeyS","ArrowDown")};
  }
  window.addEventListener("keydown",e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(area==="valtara"&&e.code==="Space"&&e.target?.closest?.("button"))return;
    if(area==="valtara"&&run.phase==="playing"&&(!$("forge").hidden||hebaShop.open))return;
    if(area==="valtara"&&run.phase==="playing"&&(e.code==="Escape"||e.code==="KeyP")){
      if(e.code==="Escape"&&!e.repeat)home();return;
    }
    if(run.phase==="upgrade" && /^[123]$/.test(e.key)){e.preventDefault();choose(+e.key-1);return;}
    if(e.code==="Escape"||e.code==="KeyP"){
      if(run.phase==="playing"||run.phase==="paused"){e.preventDefault();if(!e.repeat)pause();}return;
    }
    if(run.phase!=="playing")return;
    if(run.promotion?.phase==="roulette"&&!e.repeat){
      if(/^[1-6]$/.test(e.key)){e.preventDefault();run.chooseTimeSector(Number(e.key)-1);return;}
      if(e.key==="Enter"&&document.activeElement?.tagName!=="BUTTON"){e.preventDefault();run.spinTimeWheel();return;}
    }
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","KeyW","KeyA","KeyS","KeyD"].includes(e.code)){
      e.preventDefault();pressed.add(e.code);if(e.code==="Space"&&!e.repeat&&area!=="valtara")run.dash();
    }
  });
  window.addEventListener("keyup",e=>pressed.delete(e.code));
  function inactive(){if(run.phase==="playing"&&area!=="valtara")pause();else clearInput();}
  window.addEventListener("blur",inactive);document.addEventListener("visibilitychange",()=>{if(document.hidden)inactive();});
  const canvas=$("world"),wheelButtons=[...$("promotionSectors").querySelectorAll("button")];
  wheelButtons.forEach((button,index)=>button.onclick=()=>run.chooseTimeSector(index));
  $("promotionSpin").onclick=()=>run.spinTimeWheel();
  canvas.addEventListener("pointerup",event=>{
    if(area==="valtara"&&run.phase==="playing"){
      const rect=canvas.getBoundingClientRect();
      const merchant=nav?.vendors?.find(v=>{
        const [x,y]=renderer.screen(v.x,v.y,1.35);
        return Math.hypot(event.clientX-rect.x-x,event.clientY-rect.y-y)<34;
      });
      if(merchant)visitVendor(merchant.type);
      return;
    }
    if(run.promotion?.phase!=="roulette")return;
    const rect=canvas.getBoundingClientRect();
    const [x,y]=[event.clientX-rect.x,event.clientY-rect.y];

    const index=run.promotion.emblems.findIndex(mark=>{
      const [sx,sy]=renderer.screen(mark.x,mark.y,mark.z??.43);
      return Math.hypot(x-sx,y-sy)<32;
    });
    if(index>=0){run.chooseTimeSector(index);return;}
    const {x:wheelX,y:wheelY}=run.promotion.wheel;
    const [anchorX,base]=renderer.screen(wheelX,wheelY,.55);
    const [,top]=renderer.screen(wheelX,wheelY,4.95);
    if(Math.abs(x-anchorX)<22&&y>=top-12&&y<=base+14)run.spinTimeWheel();
  });
  $("overlay").addEventListener("keydown",e=>{if(e.key!=="Tab")return;const b=[...$("options").querySelectorAll("button")];
    if(e.shiftKey&&document.activeElement===b[0]){e.preventDefault();b.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===b.at(-1)){e.preventDefault();b[0].focus();}});
  const map=$("map").getContext("2d"),mapBase=document.createElement("canvas");
  const mapImages={},mapMarker=new Image();
  if(!mapLoader)for(const id of ['roumen','bay','moon','goblin','scaffold','mine','valtara']){
    const url=FIESTA_ASSETS.menu['minimap'+id[0].toUpperCase()+id.slice(1)];
    if(url){const img=mapImages[id]=new Image();img.src=url;}
  }
  mapMarker.src=FIESTA_ASSETS.menu.minimapMarker;
  function drawMap(){mapBase.width=nav.w;mapBase.height=nav.h;const mc=mapBase.getContext("2d");mc.fillStyle="#153333";mc.fillRect(0,0,nav.w,nav.h);mc.fillStyle="#748b7b";
    for(const i of nav.walkable)mc.fillRect(i%nav.w,nav.h-1-Math.floor(i/nav.w),1,1);}
  if(nav)drawMap();
  const skillBar = $("skillBar"), skillSlots = new Map();
  function updateSkills(){
    const definitions = run.classId === "hunter" ? FiestaGame.hunterUpgrades : FiestaGame.meleeUpgrades[run.classId]||FiestaGame.upgrades;
    const learned = definitions.filter(skill => run.ranks[skill.id] > 0);
    const activeIds = new Set(learned.map(skill => skill.id));
    for(const [id, slot] of skillSlots){
      if(!activeIds.has(id)){slot.remove();skillSlots.delete(id);}
    }
    for(const skill of learned){
      const id = skill.id, rank = run.ranks[id];
      let slot = skillSlots.get(id);
      if(!slot){
        slot = document.createElement("div");
        slot.className = "skill-bar-slot";
        slot.setAttribute("role", "listitem");
        slot.innerHTML = '<img alt=""><span class="skill-bar-cooldown" aria-hidden="true"></span><span class="skill-bar-time" aria-hidden="true"></span>';
        skillBar.append(slot);
        skillSlots.set(id, slot);
      }
      const icons = FIESTA_ASSETS.skillIcons?.[id];
      const icon = icons?.[Math.min(rank, icons.length) - 1];
      if(icon && slot.firstElementChild.src !== icon.image)slot.firstElementChild.src = icon.image;
      const prefix=run.classId+'_';const kind=id.startsWith(prefix)?id.slice(prefix.length):id;
      const configured = FiestaBalance.player.skills[run.classId]?.[kind]?.cooldown;
      const duration = id === "power" ? run.player.interval : configured;
      const remaining = id === "power" ? run.attackClock : id === "aura" ? run.pulseClock : run.spellClocks[id];
      const seconds = duration > 0 ? Math.max(0, Math.min(duration, remaining || 0)) : 0;
      slot.children[1].style.setProperty("--cooldown", (duration > 0 ? 100 * seconds / duration : 0) + "%");
      slot.children[2].textContent = seconds > 0 ? String(Math.ceil(seconds)) : "";
      slot.setAttribute("aria-label", skill.name + " Rang " + rank + (seconds > 0 ? ", Abklingzeit " + Math.ceil(seconds) + " Sekunden" : ""));
      const describe=["fighter_triple","fighter_red","fighter_taunt","cleric_blessing","cleric_mental"].includes(id);
      slot.title = skill.name + " · Rang " + rank + (describe?"\n"+skill.text:"");
    }
  }
  const bossDefinition = () => {
    const mobs = FiestaBalance.maps[run.area || 'roumen'].mob;
    return mobs[run.boss?.type || mobs.spawn.boss];
  };
  const hpFormat = new Intl.NumberFormat('de-DE', {maximumFractionDigits:0, useGrouping:false});
  function displayHealth(progress, label, hp, maxHP){
    const current = FiestaGame.hpValue(hp,Math.round(maxHP)), total = Math.round(maxHP);
    const nowText = hpFormat.format(current), maxText = hpFormat.format(total);
    label.textContent = nowText + ' / ' + maxText;
    progress.setAttribute('aria-valuenow', current);
    progress.setAttribute('aria-valuemax', total);
    progress.setAttribute('aria-valuetext', nowText + ' von ' + maxText + ' Lebenspunkten');
  }
  let shownTarget;
  function updateBossTarget(boss){
    const bar = $("bossBar");
    bar.hidden = !boss || boss.hp <= 0;
    if(bar.hidden) return;
    const target = bossDefinition();
    if(shownTarget !== target){
      shownTarget = target;
      bar.dataset.boss = boss.type;
      $("bossName").textContent = target.name;
      const sprite = $("bossSprite"), mirror = target.portrait === 'player';
      sprite.hidden = mirror;
      if(!mirror) sprite.src = renderer.questPortraits?.[target.portrait]||FIESTA_ASSETS.menu['mobPortrait' + target.portrait];
      $("bossMirror").hidden = !mirror;
    }
    $("bossHP").style.setProperty('--hp-missing', (100 - clamp(boss.hp / boss.maxHP * 100, 0, 100)) + '%');
    displayHealth($("bossProgress"), $("bossHealthText"), boss.hp, boss.maxHP);
  }
  const bossSeconds = new Intl.NumberFormat('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1,useGrouping:false});
  function updateBossTimer(timer,blocked){
    const bar=$("bossTimer");
    const wasHidden=bar.hidden;
    bar.hidden=!timer;
    if(!timer){$("bossAbilityAnnouncement").textContent="";return;}
    const {skill,phase,remaining,total}=timer;
    const hint=phase==="next"?"Nächste Fähigkeit":phase==="prepare"?"Nimm den Grabstein als Deckung":skill.hint;
    const situationalHint=blocked?"Gitter blockiert deine Angriffe":hint;
    if($("bossAbilityHint").textContent!==situationalHint)$("bossAbilityHint").textContent=situationalHint;
    const pattern=skill.pattern||"";
    if(wasHidden||bar.dataset.phase!==phase||bar.dataset.ability!==skill.id||
       bar.dataset.pattern!==pattern||bar.dataset.blocked!==String(blocked)){
      bar.dataset.phase=phase;
      bar.dataset.ability=skill.id;
      bar.dataset.pattern=pattern;
      $("bossAbilityName").textContent=skill.name;
      bar.dataset.blocked=String(blocked);
      if(phase==="warning"||phase==="prepare")$("bossAbilityAnnouncement").textContent=skill.name+". "+situationalHint+".";
      else if(blocked)$("bossAbilityAnnouncement").textContent=situationalHint+".";
      else $("bossAbilityAnnouncement").textContent="";
    }
    const label=phase==="impact"?"Jetzt":bossSeconds.format(Math.ceil(remaining*10)/10)+" s";
    const time=$("bossAbilityTime");
    if(time.textContent!==label)time.textContent=label;
    bar.style.setProperty("--boss-timer-progress",clamp(remaining/total,0,1));
  }
  const damageNames={bolt:"Magiegeschoss",hunter_arrow:"Pfeilschuss",melee_basic:'Nahkampfangriff',...Object.fromEntries([...FiestaGame.upgrades,...FiestaGame.hunterUpgrades,...Object.values(FiestaGame.meleeUpgrades).flat()].map(skill=>[skill.id,skill.name]))};
  const damageNumber=new Intl.NumberFormat('de-DE',{maximumFractionDigits:1});
  function updateDamageMeter(){
    const entries=Object.entries(run.damageMeter.totals).sort((a,b)=>b[1]-a[1]),max=entries[0]?.[1]||1,elapsed=Math.max(0,run.time-run.damageMeter.startedAt);
    const rows=$("damageRows"),scrollTop=rows.scrollTop;rows.replaceChildren();$("damageEmpty").hidden=entries.length>0;
    for(const [id,total] of entries){
      const row=document.createElement('div'),label=document.createElement('span'),values=document.createElement('span');
      row.className='damage-row';row.setAttribute('role','listitem');row.style.setProperty('--damage-width',(total/max*100)+'%');
      label.textContent=damageNames[id]||id;label.title=label.textContent;
      values.textContent=damageNumber.format(total)+' · '+damageNumber.format(elapsed>0?total/elapsed:0);
      row.setAttribute('aria-label',label.textContent+': '+damageNumber.format(total)+' Schaden, '+damageNumber.format(elapsed>0?total/elapsed:0)+' Schaden pro Sekunde');
      row.append(label,values);rows.append(row);
    }
    rows.scrollTop=scrollTop;
  }
  $("damageReset").onclick=()=>{run.resetDamageMeter();updateDamageMeter();};
  function hud(){
    if(area==="valtara"){updateHub();return;}
    updateSkills();updateDamageMeter();
    const p=run.player,hp=Math.max(0,Math.min(100,p.hp/p.maxHP*100)),xp=run.level>=Object.keys(FiestaBalance.character).length?100:Math.max(0,Math.min(100,run.xp/run.need*100));
    displayHealth($("hpProgress"), $("hpText"), p.hp, p.maxHP);
    $("hpBar").style.width=hp+"%";
    $("level").textContent=run.level;$("xpText").textContent=run.level>=20?'MAX':run.xp+" / "+run.need;
    const completed=Math.min(10,Math.floor((xp+1e-8)/10)),segment=completed===10?100:(xp-completed*10)*10;
    $("xpBar").style.setProperty('--experience',segment+'%');$("xpBar").setAttribute('aria-valuenow',String(Math.round(xp)));$("xpBar").setAttribute('aria-valuemin','0');$("xpBar").setAttribute('aria-valuemax','100');
    $("xpBar").setAttribute('aria-valuetext',run.level>=20?'Maximalstufe':`${run.xp} von ${run.need} Erfahrung`);
    [...$("hudExpOrbs").children].forEach((orb,i)=>orb.hidden=i>=completed);
    const wave=run.waveProgress();
    $("time").textContent=wave.secondsLeft===null||area==="mine"&&(run.boss?.hp>0||run.dungeon?.crossing||run.dungeon?.doorMotion||run.dungeon?.awaitingArena||run.dungeon?.rescue)?
      "—":clock(Math.ceil(wave.secondsLeft));
    $("wave").textContent=area==="promotion"?wave.index+"/"+wave.total:wave.secondsLeft===null?"—":wave.index+"/"+wave.total;
    document.querySelector(".quest-timer").hidden=area==="promotion"&&run.promotion?.phase!=="defense";
    const objective=run.mineObjective(),guide=$("mineObjective");
    guide.hidden=!objective;
    if(guide.textContent!==(objective?.text||""))guide.textContent=objective?.text||"";
    const promotion=run.promotionObjective(),defenders=run.promotion?.defenders||[];
    $("promotionObjective").hidden=!promotion;
    if($("promotionGuide").textContent!==(promotion||""))$("promotionGuide").textContent=promotion||"";
    const choosing=run.promotion?.phase==="roulette"&&run.phase==="playing";
    $("promotionControls").hidden=!choosing;
    if(choosing){
      $("promotionSpin").disabled=run.promotion.selected===null;
      for(const [index,button] of wheelButtons.entries())button.setAttribute("aria-pressed",String(index===run.promotion.selected));
    }
    $("promotionDefenders").hidden=!defenders.length;
    for(const [index,defender] of defenders.entries()){
      const prefix=index===0?"roumenDefense":"elderineDefense";
      const portrait=$(prefix+"Portrait"),src=renderer.questPortraits?.[index===0?"RoumenY":"ElderinY"];
      if(src&&portrait.getAttribute("src")!==src)portrait.src=src;
      portrait.hidden=!src;
      const progress=$(prefix+"HP");
      progress.max=defender.maxHP;progress.value=defender.hp;
      progress.setAttribute("aria-valuetext",defender.hp+" von "+defender.maxHP+" Lebenspunkten");
    }
    $("kills").textContent=run.kills;
    $("dashLabel").textContent=p.dash>0?p.dash.toFixed(1).replace(".",",")+" s":"Spurt";$("dash").disabled=p.dash>0;
    updateBossTarget(run.boss);
    updateBossTimer(run.bossTimer(),Boolean(run.boss&&run.gateBetween(p,run.boss)));
    const nativeMap=mapImages[area],size=138;
    if(nativeMap?.complete && nativeMap.naturalWidth){
      const origin=area==='mine'?{x:0,y:0}:area==='bay'?{x:170,y:296}:area==='moon'?{x:147,y:144}:area==='goblin'?{x:205,y:193}:area==='scaffold'?{x:129,y:153}:{x:184,y:56};
      const scale=area==='mine'?1024/331:area==='bay'?1:2;
      const x=(origin.x+p.x)*scale,y=512-(origin.y+p.y)*scale;
      map.clearRect(0,0,size,size);
      map.drawImage(nativeMap,Math.round(x-size/2),Math.round(y-size/2),size,size,0,0,size,size);
      if(mapMarker.complete && mapMarker.naturalWidth)map.drawImage(mapMarker,size/2-10,size/2-8.5,20,17);
      if(run.boss&&run.boss.hp>0){map.fillStyle="#ff9679";map.fillRect(size/2+(run.boss.x-p.x)*scale-2,size/2-(run.boss.y-p.y)*scale-2,5,5);}
    }else if(area==="promotion"){
      const grove=run.promotion?.scene==="grove",scale=2.7;
      const x=(p.x-nav.x)/nav.step,y=nav.h-(p.y-nav.y)/nav.step;
      map.fillStyle=grove?"#111d19":"#161025";map.fillRect(0,0,size,size);
      map.drawImage(mapBase,x-size/(scale*2),y-size/(scale*2),size/scale,size/scale,0,0,size,size);
      map.fillStyle="#fff1ac";map.beginPath();map.arc(size/2,size/2,4,0,Math.PI*2);map.fill();
      for(const point of grove?defenders:[run.promotion?.wheel,run.boss]){
        if(!point)continue;
        map.fillStyle=point===run.boss?"#f39680":"#87d8cf";
        map.fillRect(size/2+(point.x-p.x)*scale/nav.step-2,size/2-(point.y-p.y)*scale/nav.step-2,5,5);
      }
    }else{
      map.fillStyle="#000";map.fillRect(0,0,size,size);
      const x=(p.x-nav.x)/nav.step/nav.w*size,y=size-(p.y-nav.y)/nav.step/nav.h*size;
      map.fillStyle="#fff1ac";map.beginPath();map.arc(x,y,4,0,Math.PI*2);map.fill();
      if(run.boss&&run.boss.hp>0){map.fillStyle="#ff9679";map.fillRect((run.boss.x-nav.x)/nav.step/nav.w*size-2,size-(run.boss.y-nav.y)/nav.step/nav.h*size-2,5,5);}
    }
  }
  function updateHub(){
    $("hubWallet").textContent=hub.describe(profile.hub.wallet);
    document.querySelector(".quest-timer").hidden=true;
    const player=run.player;
    displayHealth($("hpProgress"),$("hpText"),player.hp,player.maxHP);
    $("hpBar").style.width="100%";$("level").textContent=run.level;$("xpText").textContent="";
    const mapImage=mapImages.valtara;
    map.fillStyle="#162a36";map.fillRect(0,0,138,138);
    const origin=nav.mapOrigin,scale=(mapImage?.naturalWidth||512)/256;
    const px=x=>(x+origin.x)*scale,py=y=>(256-y-origin.y)*scale;
    const x=px(player.x),y=py(player.y);
    if(mapImage?.complete&&mapImage.naturalWidth)map.drawImage(mapImage,x-69,y-69,138,138,0,0,138,138);
    if(mapMarker.complete&&mapMarker.naturalWidth)map.drawImage(mapMarker,59,60.5,20,17);
    for(const v of nav.vendors){
      const close=Math.hypot(player.x-v.x,player.y-v.y)<=2.7;
      const label=close?(v.type==="heba"?"Hebas Schriftrollen":"Bei Ardni verstärken"):(v.type==="heba"?"Zu Heba":"Zum Schmied");
      if(hubButtons[v.type].textContent!==label)hubButtons[v.type].textContent=label;
      const tx=clamp(69+px(v.x)-x,8,130),ty=clamp(69+py(v.y)-y,8,130);
      map.fillStyle=v.type==="heba"?"#a7edff":"#ffd15a";
      map.beginPath();map.arc(tx,ty,4,0,Math.PI*2);map.fill();
    }
    if(hubTarget&&!run.hubPath.length){
      const merchant=nav.vendors.find(v=>v.type===hubTarget);
      const close=Math.hypot(player.x-merchant.x,player.y-merchant.y)<=2.7;
      $("hubTravelStatus").textContent=close?merchantNames[hubTarget]+" ist in Reichweite.":"";
      hubTarget=null;renderer.hubTarget=null;
    }
  }
  let hudClock=0;
  function frame(now){
    const dt=last?Math.min(.10,(now-last)/1000):.016;last=now;
    // The full-screen loading dialog covers the terrace while conversion and uploads run.
    if(entering){requestAnimationFrame(frame);return;}
    if(run.phase==="playing"&&!(area==="valtara"&&(!$("forge").hidden||hebaShop.open))){
      const n=Math.ceil(dt/(1/50));for(let i=0;i<n;i++)run.tick(dt/n,controls());
      for(const event of run.events.splice(0)){
        if(event==="promotion-portal")clearToast();
        if(event==="promotion-spin")sound("timeWheel");
        if(event==="promotion-reinforced")toast("Verstärkung aus dem Wald!",2);
        if(event==="promotion-grove"){showAreaName("Alte Elfenwälder");renderer.forceCamera=true;startMusic(media.promotionForestMusic||media.promotionHallMusic);toast("Alte Elfenwälder",3);}
        if(event==="door")toast("Das Gitter öffnet sich! Entkomme dem Giftnebel.");
        if(event==="mine-door"){sound("mineDoor");toast("Das Tor hebt sich.");}
        if(event==="mine-door-open")toast("Das Tor ist offen.");
        if(event==="mine-ramp")toast("Folge der Rampe in die große Kammer.",3);
        if(event==="mine-stage"&&[2,3].includes(run.dungeon.stage))toast("Teufelskrieger · Welle "+(run.dungeon.stage-1)+"/2");
        if(event==="mine-rescue-start")toast("Besiege die vier Bewacher des Foras-Häuptlings.",4);
        if(event==="mine-rescue")toast("Der Foras-Häuptling ist befreit.");
        if(event==="mine-finish")toast("Der Foras-Häuptling dankt dir.",3);
        if(event==="wave")toast("Welle "+run.wave);if(event==="boss")toast(bossDefinition().name+" erscheint!");
        if(event.startsWith("jewelry:"))toast(event.slice(8)+" erhalten");
        if(event.startsWith("currency:"))toast("+1 "+hub.currencies[event.slice(9)].name,1.1);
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
    renderer.titleGear=id=>forge.classGear(profile,id);
    const select=id=>{selectedClass=id;renderer.selectedClass=id;const gear=forge.classGear(profile,id);run.armorLevel=gear.equippedArmor;run.armorEquipment=gear.equippedArmorSlots;run.weaponId=forge.weaponState(profile,selectedClass).selected;$("start").disabled=false;
      for(const [name,classId] of [['selectMage','mage'],['selectHunter','hunter'],['selectFighter','fighter'],['selectCleric','cleric'],['chooseMage','mage'],['chooseHunter','hunter'],['chooseFighter','fighter'],['chooseCleric','cleric']])$(name).setAttribute('aria-pressed',String(id===classId));
      updateClassTitle();$("forgeOpen").textContent="Ausrüstung verstärken";
      $("classDescription").textContent={mage:'Der Magier wirkt Magiegeschosse und lernt weitere Zauber beim Stufenaufstieg.',hunter:'Der Jäger greift mit Pfeil und Bogen an und lernt weitere Fähigkeiten beim Stufenaufstieg.',fighter:'Der Krieger kämpft mit dem Schwert und schwächt Gegner im Nahkampf.',cleric:'Der Priester kämpft mit der Keule und unterstützt sich mit Heilung und Segnungen.'}[id];};
    renderer.ready.then(()=>{
      if(mapLoader){
        // GPU buffers and decoded materials now own these resources.
        for(const field of ["actors","textures","room","drops","bossProps","pets","spellEffects","weaponEffects","hunterWeaponEffects","fighterWeaponEffects","dropEffect"])delete FIESTA_ASSETS[field];
      }
      for(const [name,id] of [['selectMage','mage'],['selectHunter','hunter'],['selectFighter','fighter'],['selectCleric','cleric'],['chooseMage','mage'],['chooseHunter','hunter'],['chooseFighter','fighter'],['chooseCleric','cleric']])$(name).onclick=()=>select(id);requestAnimationFrame(frame);}).catch(failed);
  }catch(e){failed(e);}
};
