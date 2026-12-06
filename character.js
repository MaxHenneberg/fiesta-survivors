window.mountCharacter=function(profile,save,onChange,art,weaponIcon,getStats=()=>({level:1,hp:80,maxHP:80,damage:16+FiestaForge.bonus(profile.weapon)}),getClass=()=>"mage",assets={}){
  const $=id=>document.getElementById(id),panel=$("character"),board=panel.querySelector(".character-panel"),equipment=$("characterEquipment"),inventory=$("characterInventory"),tip=$("characterTooltip");
  const names={honeying:"Bienchen",puppet:"Püppchen"};let opener,tier=1,page=0,variantOrigin,selection=null;
  function selectGear(type,id){if(!selection?.allowed())return false;selection.callback({type,id});draw();return false;}
  const variantPanel=$('gearVariants'),bagButtons=[...$('gearBags').querySelectorAll('button')];
  const status=panel.querySelector('.status-panel'),statusOpen=$('characterStatsOpen'),statusClose=$('statusClose');
  if(art){board.style.backgroundImage=`url("${art.panel}")`;$("characterClose").style.backgroundImage=`url("${art.close}")`;if(art.status){status.style.backgroundImage=`url("${art.status.panel}")`;statusClose.style.backgroundImage=`url("${art.status.close}")`;}}
  const slots=art?.inventorySlots||Array.from({length:24},(_,i)=>[48+i%6*37,529+Math.floor(i/6)*37]);
  const armorItem=id=>globalThis.FiestaArmor?.items?.[id];
  const armorIcon=id=>assets.armorIcons?.[id]||null;
  const itemIcon=id=>assets.dropIcons?.[id]||null;
  const armorSlots={head:'2',body:'5',legs:'8',feet:'11'};
  function showTip(lines,element){tip.replaceChildren();for(const [text,cls] of lines){const row=document.createElement("span");row.textContent=text;if(cls)row.className=cls;tip.append(row);}tip.hidden=false;
    const b=element.getBoundingClientRect(),p=board.getBoundingClientRect(),width=tip.offsetWidth;let left=b.right-p.left+7,top=b.top-p.top;if(left+width>p.width)left=Math.max(0,b.left-p.left-width-7);tip.style.left=left+"px";tip.style.top=Math.max(0,Math.min(top,p.height-tip.offsetHeight-2))+"px";}
  function hideTip(){tip.hidden=true;}
  function item(container,xy,label,icon,lines,action,selected=false,locked=false,upgrade=null){
    const b=document.createElement("button");b.type="button";b.className="inventory-item";b.style.left=(xy[0]/340*100)+"%";b.style.top=(xy[1]/704*100)+"%";
    b.setAttribute("aria-label",label);b.setAttribute("aria-pressed",String(selected));b.setAttribute("aria-describedby","characterTooltip");if(locked){b.classList.add("is-undiscovered");b.setAttribute("aria-disabled","true");}if(icon){const image=document.createElement("img");image.src=icon;image.alt="";b.append(image);}else{const mark=document.createElement("span");mark.textContent=label[0];b.append(mark);}
    if(upgrade!==null){const badge=document.createElement("span");badge.className="inventory-upgrade";badge.textContent="+"+upgrade;b.append(badge);}b.addEventListener("pointerenter",()=>showTip(lines,b));b.addEventListener("pointerleave",hideTip);b.addEventListener("focus",()=>showTip(lines,b));b.addEventListener("blur",hideTip);
    function activate(){
      if(!action){showTip(lines,b);return;}
      if(action(b)===false)return;
      const index=[...container.children].indexOf(b);
      save();onChange();draw();
      (container.children[index]||$("characterClose")).focus();
    }
    b.onclick=e=>{if(selection&&e.detail!==0)return;activate();};
    b.oncontextmenu=e=>{if(selection){e.preventDefault();if(selection.allowed())activate();}};
    container.append(b);return b;
  }
  function armorLines(a){
    return FiestaForge.equipmentTooltip(profile,getClass(),'armor',a.id);
  }
  const legacyLines=n=>[[`Alte Rüstung · Stufe ${n}`,"tip-name"],["Vorherige Spielversion"],[`Verteidigung: ${FiestaForge.defense(n)}`],["Klicken zum Anlegen oder Ablegen"]];
  const petLines=id=>[[names[id],"tip-name"],["Begleiter"],["Bringt Beute zum Charakter"],["Klicken zum Anlegen oder Ablegen"]];
  const jewelrySlots={ring1:[7,128,237],ring2:[9,202,237],amulet:[1,128,163]};
  function jewelryLines(id,classId){
    return FiestaForge.equipmentTooltip(profile,classId,'jewelry',id);
  }
  function showGearActions(origin,id,classId,jewelry,result=""){
    const forge=FiestaForge,gear=forge.classGear(profile,classId);
    const definition=jewelry?forge.jewelryItems()[id]:armorItem(id);
    const slots=jewelry?profile.equippedJewelry[classId]:gear.equippedArmorSlots;
    const equipped=slots[definition.slot]===id;
    const requirement=equipped?"":forge.equipmentRequirement(profile,classId,jewelry?"jewelry":"armor",id);
    const rank=(jewelry?profile.jewelryUpgrades:gear.armorUpgrades)[id]||0;
    const material=forge.stone(rank),quantity=forge.materialBag(profile,definition.tier)[material];
    hideTip();
    variantOrigin=origin;
    origin.setAttribute("aria-expanded","true");
    $("gearVariantsTitle").textContent=definition.name+" +"+rank;
    const list=$("gearVariantOptions");
    list.replaceChildren();
    const detail=document.createElement("p");
    const defense=Math.round((definition.defense||0)*(1+rank*FiestaBalance.player.enhancement.bonus_per_level));
    detail.textContent=jewelry?(definition.stat==='hp'?`+${forge.jewelryValue(profile,id)} maximale Lebenspunkte`:`+${forge.jewelryValue(profile,id)} % Schaden`):
      "Rüstung · Tier 2 · "+defense+" Verteidigung";
    list.append(detail);
    if(requirement){
      const hint=document.createElement("p");
      hint.textContent=requirement;
      list.append(hint);
    }
    const equipButton=document.createElement("button");
    equipButton.type="button";
    equipButton.textContent=equipped?"Ablegen":"Anlegen";
    equipButton.disabled=Boolean(requirement);
    const improve=document.createElement("button");
    improve.type="button";
    const rules=forge.rates("armor",definition.tier);
    improve.textContent=rank>=forge.maxUpgrade?"Maximale Verstärkung":`Verbessern · 1 ${material} T2 (verfügbar: ${quantity}) · ${Math.round(rules.success_rate[rank]*100)} % Erfolg`;
    improve.disabled=rank>=forge.maxUpgrade||quantity<1;
    const repeat=(message="",focusUpgrade=false)=>{
      save();onChange();draw();
      const attr=jewelry?"data-jewelry":"data-armor-enhance",selector='['+attr+'="'+id+'"]';
      const next=inventory.querySelector(selector)||equipment.querySelector(selector);
      if(next)showGearActions(next,id,classId,jewelry,message);
      if(focusUpgrade){
        const button=$("gearVariantOptions").querySelector("button:nth-of-type(2)");
        if(button&&!button.disabled)button.focus();
      }
    };
    equipButton.onclick=()=>{
      if(jewelry)forge.toggleJewelry(profile,classId,id);
      else if(equipped)forge.unequipArmor(profile,classId,definition.slot);
      else forge.equipArmor(profile,classId,id);
      repeat();
    };
    improve.onclick=()=>{
      const outcome=jewelry?forge.enhanceJewelry(profile,id):forge.enhanceArmor(profile,id,Math.random,classId);
      if(outcome)repeat(outcome.after>outcome.before?`Verbessert auf +${outcome.after}.`:outcome.after<outcome.before?`Herabgestuft auf +${outcome.after}.`:`Fehlgeschlagen · bleibt +${outcome.after}.`,true);
    };
    list.append(equipButton,improve);
    if(result){
      const message=document.createElement("p");
      message.setAttribute("role","status");
      message.textContent=result;
      list.append(message);
    }
    variantPanel.hidden=false;
    (equipButton.disabled?(improve.disabled?origin:improve):equipButton).focus();
    return false;
  }
  function drawJewelry(container,position,id,classId){
    const definition=FiestaForge.jewelryItems()[id], owned=profile.jewelry.includes(id);
    const equipped=profile.equippedJewelry[classId][definition.slot]===id;
    const lines=owned?jewelryLines(id,classId):[[definition.name,"tip-jewelry"],["Schmuck · Tier 2"],["Noch nicht gefunden"]];
    const label=container===equipment?"Angelegt: "+definition.name:definition.name;
    const icon=itemIcon(id);
    const button=item(container,position,label,icon,lines,owned?(selection?()=>selectGear('jewelry',id):origin=>showGearActions(origin,id,classId,true)):null,equipped,!owned,owned?profile.jewelryUpgrades[id]||0:null);
    button.dataset.jewelry=id;
    if(!icon){
      button.firstElementChild.textContent=definition.slot==="amulet"?"◇":"○";
      button.firstElementChild.setAttribute("aria-hidden","true");
    }
    if(owned){
      button.setAttribute("aria-controls","gearVariants");
      button.setAttribute("aria-expanded","false");
    }
  }
  const mineArmor=new Set(["1516","1517","1518","1519","1016","1017","1018","1019","16","17","18","19","516","517","518","519"]);
  function draw(){hideTip();equipment.replaceChildren();inventory.replaceChildren();const equip=art?.equipmentSlots||{},id=getClass(),gear=FiestaForge.classGear(profile,id),hunter=id==='hunter',state=FiestaForge.weaponState(profile,id);
    const weaponId=state.selected;
    const weaponName=state.catalog[weaponId].name;
    const weaponLines=(w,key,rank)=>FiestaForge.equipmentTooltip(profile,id,'weapon',key);
    item(equipment,equip['4']||[128,200],weaponName+' +'+gear.weapon,itemIcon(weaponId)||itemIcon('staff'),weaponLines(state.catalog[weaponId],weaponId,gear.weapon),selection?()=>selectGear('weapon',weaponId):null);
    for(const [slot,armorId] of Object.entries(gear.equippedArmorSlots||{})){
      const a=armorItem(armorId),xy=equip[armorSlots[slot]];
      if(!a||!xy)continue;
      const enhanceable=mineArmor.has(armorId);
      const action=selection?()=>selectGear('armor',armorId):enhanceable?origin=>showGearActions(origin,armorId,id,false):()=>FiestaForge.unequipArmor(profile,id,slot);
      const button=item(equipment,xy,`Angelegt: ${a.name}`,armorIcon(armorId),armorLines(a),action,true);
      if(enhanceable)button.dataset.armorEnhance=armorId;
    }
    if(gear.equippedArmor&&!Object.keys(gear.equippedArmorSlots||{}).length)item(equipment,equip['5']||[165,200],`Angelegt: Alte Rüstung Stufe ${gear.equippedArmor}`,art?.armorIcons?.[Math.min(3,Math.floor((gear.equippedArmor-1)/5))],legacyLines(gear.equippedArmor),selection?null:()=>gear.equippedArmor=0,true);
    for(const [slot,jewelryId] of Object.entries(profile.equippedJewelry[id])){
      const [artSlot,x,y]=jewelrySlots[slot];
      drawJewelry(equipment,equip[artSlot]||[x,y],jewelryId,id);
    }
    if(profile.pet)item(equipment,equip['21']||[52,193],`${names[profile.pet]} (angelegt)`,itemIcon(profile.pet),petLines(profile.pet),selection?null:()=>profile.pet=null,true);
    const owned=new Set(gear.armorItems),equipped=new Set(Object.values(gear.equippedArmorSlots));
    const catalog=state.catalog,weaponList=state.owned,upgrades=state.upgrades;
    const drawArmor=(key,position,where)=>{
      const a=armorItem(key),found=owned.has(key),active=equipped.has(key),level=gear.armorUpgrades[key]||0;
      const label=a.name+(a.sourceName.startsWith('Tuto')?' (Tutorial)':'');
      const lines=found?armorLines(a):[[label,'tip-name'],['Noch nicht gefunden'],['Fundort: '+where+' · Monster']];
      const button=item(inventory,slots[position],label,armorIcon(key),lines,found?(selection?()=>selectGear('armor',key):(mineArmor.has(key)||FiestaForge.equipmentRequirement(profile,id,'armor',key))?origin=>showGearActions(origin,key,id,false):()=>active?FiestaForge.unequipArmor(profile,id,a.slot):FiestaForge.equipArmor(profile,id,key)):null,active,!found,found?level:null);
      button.dataset.armorId=key;
      if(mineArmor.has(key)&&found)button.dataset.armorEnhance=key;
    };
    const drawWeapon=(key,position,where)=>{
      const w=catalog[key],found=weaponList.includes(key),rank=upgrades[key]||0,wearing=weaponId===key;
      const lines=found?weaponLines(w,key,rank):[[w.name,'tip-name'],['Noch nicht gefunden'],[where]];
      item(inventory,slots[position],w.name,itemIcon(key),lines,found?(selection?()=>selectGear('weapon',key):()=>FiestaForge.selectWeapon(profile,id,key)):null,wearing,!found,found?rank:null);
    };
    variantPanel.hidden=true;
    variantOrigin=null;
    for(const bag of bagButtons){
      const selected=Number(bag.dataset.tier)===tier;
      bag.setAttribute('aria-pressed',String(selected));
      const sprite=art?.bagTabs?.[Number(bag.dataset.tier)-1];
      if(sprite)bag.style.backgroundImage='url("'+sprite[selected?'on':'off']+'")';
    }
    $("characterEmpty").hidden=true;
    $("characterHelp").textContent=selection?"Rechtsklick: Gegenstand verstärken":tier===2?"Grau: noch nicht gefunden · Ausrüstung für Optionen anklicken":"Grau: noch nicht gefunden · Anklicken: anlegen";
    const extraIds=Object.values(FiestaForge.armorCatalog.variants).flat().filter(key=>armorItem(key)?.classId===id);
    const extra=[...extraIds.map(key=>({key})),...[...gear.armor].sort((a,b)=>a-b).map(level=>({level}))];
    const pages=tier===1?1+Math.ceil(extra.length/slots.length):1;
    page=Math.min(page,pages-1);$('gearPages').hidden=pages===1;let pageLabel=$('gearPageLabel');pageLabel.textContent=(page+1)+' / '+pages;
    $('gearPagePrev').disabled=page===0;$('gearPageNext').disabled=page===pages-1;
    if(page>0){
      extra.slice((page-1)*slots.length,page*slots.length).forEach((entry,index)=>{
        if(entry.key){drawArmor(entry.key,index,'Monster');return;}
        const n=entry.level,change=()=>{gear.equippedArmorSlots={};gear.equippedArmor=gear.equippedArmor===n?0:n;};
        item(inventory,slots[index],`Alte Rüstung Stufe ${n}`,art?.armorIcons?.[Math.min(3,Math.floor((n-1)/5))],legacyLines(n),selection?null:change,gear.equippedArmor===n);
      });
      return;
    }
    if(tier===2){
      const drawAccessories=()=>Object.keys(FiestaForge.jewelryItems()).forEach((key,i)=>drawJewelry(inventory,slots[18+i],key,id));
      if(id==='fighter'||id==='cleric'){
        const base=id==='fighter'?0:500,items=id==='fighter'?['bridgesword','zombiesword','cutlas','goblinsword','edgedsword','wardensword']:['stoutmace','zombiemace','horsemansflail','goblinmace','morningstar','wardenmace'];
        for(const [index,where] of ['Mondscheingrab','Goblinlager','Schafottplatz'].entries()){
          const n=base+8+index*4;[n+1,n+3,n+2,n].forEach((key,i)=>drawArmor(String(key),index*6+i,where));
          drawWeapon(items[index*2],index*6+4,'Fundort: '+where+' · Boss');
          drawWeapon(items[index*2+1],index*6+5,'Fundort: '+where+' · Boss');
        }
        drawAccessories();return;
      }
      if(hunter){
        ['1009','1011','1010','1008'].forEach((key,i)=>drawArmor(key,i,'Mondscheingrab'));
        drawWeapon('closebow',4,'Fundort: Mondscheingrab · Zombiekönig');
        drawWeapon('zombiecrossbow',5,'Fundort: Mondscheingrab · Zombiekönig');
        ['1013','1015','1014','1012'].forEach((key,i)=>drawArmor(key,6+i,'Goblinlager'));
        drawWeapon('heavycrossbow',10,'Fundort: Goblinlager · Goblinkönig');
        drawWeapon('goblinbow',11,'Fundort: Goblinlager · Goblinkönig');
        ['1017','1019','1018','1016'].forEach((key,i)=>drawArmor(key,12+i,'Schafottplatz'));
        drawWeapon('compositbow',16,'Fundort: Schafottplatz · Folterkönig');
        drawWeapon('torturercrossbow',17,'Fundort: Schafottplatz · Folterkönig');
        drawAccessories();return;
      }
      ['1509','1511','1510','1508'].forEach((key,i)=>drawArmor(key,i,'Mondscheingrab'));
      drawWeapon('zeststaff',4,'Fundort: Mondscheingrab · Zombiekönig');
      drawWeapon('powerwand',5,'Fundort: Mondscheingrab · Zombiekönig');
      ['1513','1515','1514','1512'].forEach((key,i)=>drawArmor(key,6+i,'Goblinlager'));
      drawWeapon('powerstaff',10,'Fundort: Goblinlager · Goblinkönig');
      drawWeapon('spiritwand',11,'Fundort: Goblinlager · Goblinkönig');
      ['1517','1519','1518','1516'].forEach((key,i)=>drawArmor(key,12+i,'Schafottplatz'));
      drawWeapon('spiritstaff',16,'Fundort: Schafottplatz · Folterkönig');
      drawWeapon('fairywand',17,'Fundort: Schafottplatz · Folterkönig');
      drawAccessories();
      return;
    }
    const melee=id==='fighter'||id==='cleric',base=id==='fighter'?0:500;
    const sets=melee?[[1,3,2,0].map(n=>String(base+n)),[5,7,6,4].map(n=>String(base+n))]:hunter?[['1001','1003','1002','1000'],['1005','1007','1006','1004']]:[['1501','1503','1502','1500'],['1505','1507','1506','1504']];
    sets[0].forEach((key,i)=>drawArmor(key,i,'Roumen'));
    const weapons=id==='fighter'?['longsword','shortsword','broadsword','roumensword']:id==='cleric'?['longmace','shortmace','spikedclub','roumenmace']:hunter?['longbow','shortbow','lightbow','crossbow']:['longstaff','shortstaff','magicstaff','roumenstaff'];
    drawWeapon(weapons[0],4,'Fundort: Roumen · Schleimkönig');
    drawWeapon(weapons[1],5,'Startausrüstung');
    sets[1].forEach((key,i)=>drawArmor(key,6+i,'Bucht der Gier'));
    drawWeapon(weapons[2],10,'Fundort: Bucht der Gier · Mara');
    drawWeapon(weapons[3],12,'Fundort: Schattenverlies · Spiegelbild');
    if(hunter)drawWeapon('battlebow',13,'Sammlungswaffe');
    Object.keys(names).forEach((key,i)=>{
      const found=profile.pets.includes(key);
      const lines=found?petLines(key):[[names[key],'tip-name'],['Noch nicht gefunden'],['Fundort: Monster auf allen Karten']];
      item(inventory,slots[18+i],names[key],itemIcon(key),lines,found&&!selection?()=>{profile.pet=profile.pet===key?null:key;}:null,profile.pet===key,!found);
    });
  }
  function closeVariants(){
    variantPanel.hidden=true;variantOrigin?.setAttribute('aria-expanded','false');variantOrigin?.focus();variantOrigin=null;
  }
  $('gearVariantsClose').onclick=closeVariants;
  $('gearPagePrev').onclick=()=>{if(page>0){page--;draw();($("gearPagePrev").disabled?$("gearPageNext"):$("gearPagePrev")).focus();}};
  $('gearPageNext').onclick=()=>{page++;draw();($("gearPageNext").disabled?$("gearPagePrev"):$("gearPageNext")).focus();};
  for(const bag of bagButtons){
    const bagTier=Number(bag.dataset.tier),sprite=art?.bagTabs?.[bagTier-1];
    const x=sprite?.x??(bagTier===1?18:64),y=sprite?.y??416,w=sprite?.w??38,h=sprite?.h??38;
    Object.assign(bag.style,{left:x/340*100+'%',top:y/704*100+'%',width:w/340*100+'%',height:h/704*100+'%',backgroundSize:'100% 100%'});
    // An earlier compatible pack has the first native bag baked into the panel.
    if(!sprite&&art?.panel){
      bag.dataset.cached='';bag.style.backgroundImage='url("'+art.panel+'")';
      bag.style.backgroundSize=(340/w*100)+'% '+(704/h*100)+'%';
      bag.style.backgroundPosition=(18/(340-w)*100)+'% '+(416/(704-h)*100)+'%';
    }
    const tipLines=[['Tier '+bagTier+' Gear']];
    bag.onpointerenter=bag.onfocus=()=>showTip(tipLines,bag);
    bag.onpointerleave=bag.onblur=hideTip;
    bag.onclick=()=>{tier=bagTier;page=0;draw();bag.focus();};
    bag.onkeydown=event=>{
      if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
      event.preventDefault();bagButtons[bagTier===1?1:0].click();
    };
  }
  function showStatus(){const s=getStats(),gear=FiestaForge.classGear(profile,getClass()),count=Object.values(gear.equippedArmorSlots||{}).filter(Boolean).length;$('statusLevel').textContent=s.level;$('statusHP').textContent=`${Math.round(s.hp)} / ${Math.round(s.maxHP)}`;$('statusMagic').textContent=Math.round(s.damage*10)/10;$('statusDefense').textContent=FiestaForge.armorDefense(profile,getClass());$('statusArmor').textContent=count?`${count} Teile`:'Keine';$('statusPet').textContent=names[profile.pet]||'Keiner';$('statusClass').textContent={mage:'Magier',hunter:'Jäger',fighter:'Krieger',cleric:'Kleriker'}[getClass()];$('statusDamageLabel').textContent=getClass()==='mage'?'Magiegeschoss-Schaden':getClass()==='hunter'?'Schuss-Schaden':'Nahkampf-Schaden';hideTip();board.hidden=true;status.hidden=false;statusClose.focus();}
  function hideStatus(){status.hidden=true;board.hidden=false;statusOpen.focus();}
  statusOpen.onclick=showStatus;statusClose.onclick=hideStatus;
  function open(){opener=document.activeElement;tier=1;page=0;draw();status.hidden=true;board.hidden=false;panel.hidden=false;$("characterClose").focus();}
  function close(){panel.hidden=true;selection=null;hideTip();opener?.focus();}
  $("characterOpen").onclick=()=>{selection=null;open();};$("characterClose").onclick=close;
  panel.addEventListener("click",e=>{if(e.target===panel)close();});
  board.addEventListener('contextmenu',e=>{if(selection)e.preventDefault();});
  panel.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();if(!status.hidden)hideStatus();else if(!variantPanel.hidden)closeVariants();else close();}else if(e.key==="Tab"){const controls=[...(!status.hidden?status:!variantPanel.hidden?variantPanel:board).querySelectorAll("button")].filter(b=>!b.disabled&&b.getClientRects().length),first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
  return {open,close,attachForForge(container,callback,allowed){selection={callback,allowed};tier=1;page=0;status.hidden=true;board.hidden=false;$("characterClose").hidden=true;statusOpen.hidden=true;board.removeAttribute('role');board.removeAttribute('aria-modal');container.append(board);draw();},refreshForForge(){if(selection)draw();},detachFromForge(){selection=null;hideTip();variantPanel.hidden=true;$("characterClose").hidden=false;statusOpen.hidden=false;board.setAttribute('role','dialog');board.setAttribute('aria-modal','true');panel.prepend(board);}};
};
