window.mountCharacter=function(profile,save,onChange,art,weaponIcon,getStats=()=>({level:1,hp:80,maxHP:80,damage:16+FiestaForge.bonus(profile.weapon)}),getClass=()=>"mage",assets={}){
  const $=id=>document.getElementById(id),panel=$("character"),board=panel.querySelector(".character-panel"),equipment=$("characterEquipment"),inventory=$("characterInventory"),tip=$("characterTooltip");
  const names={honeying:"Bienchen",puppet:"Püppchen"};let opener,tier=1,variantOrigin,selection=null;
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
    const b=element.getBoundingClientRect(),p=board.getBoundingClientRect();let left=b.right-p.left+7,top=b.top-p.top;if(left+208>p.width)left=Math.max(0,b.left-p.left-210);tip.style.left=left+"px";tip.style.top=Math.min(top,p.height-tip.offsetHeight-2)+"px";}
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
    const level=FiestaForge.classGear(profile,getClass()).armorUpgrades[a.id]||0;
    return [[a.name+(level?` +${level}`:""),"tip-name"],["","tip-gap"],[`Klasse: ${a.classId==='hunter'?'Jäger':'Magier'}`],[`Itemlevel: ${a.tier||1}`],["","tip-gap"],[`Verteidigung: ${Math.round(a.defense*(1+level*FiestaBalance.player.enhancement.bonus_per_level))}`]];
  }
  const legacyLines=n=>[[`Alte Rüstung · Stufe ${n}`,"tip-name"],["Vorherige Spielversion"],[`Verteidigung: ${FiestaForge.defense(n)}`],["Klicken zum Anlegen oder Ablegen"]];
  const petLines=id=>[[names[id],"tip-name"],["Begleiter"],["Bringt Beute zum Charakter"],["Klicken zum Anlegen oder Ablegen"]];
  const jewelrySlots={ring1:[7,128,237],ring2:[9,202,237],amulet:[1,128,163]};
  function jewelryLines(id,classId){
    const forge=FiestaForge, definition=forge.jewelryItems()[id], rank=profile.jewelryUpgrades[id]||0;
    const value=forge.jewelryValue(profile,id);
    const stat=definition.stat==="hp"?`+${value} maximale Lebenspunkte`:`+${value} % Schaden`;
    const lines=[[`${definition.name}${rank?" +"+rank:""}`,"tip-jewelry"],["Schmuck · Tier 2"],[stat]];
    if(classId==="mage"){
      const pieces=forge.jewelryStats(profile,classId).pieces;
      const bonus=Math.round((1-FiestaBalance.jewelry.mage_cooldown_multiplier)*100);
      lines.push([`Set ${pieces}/3 · −${bonus} % Abklingzeit für Feuerblitz und Magieexplosion`]);
    }
    return lines;
  }
  function showGearActions(origin,id,classId,jewelry,result=""){
    const forge=FiestaForge,gear=forge.classGear(profile,classId);
    const definition=jewelry?forge.jewelryItems()[id]:armorItem(id);
    const slots=jewelry?profile.equippedJewelry[classId]:gear.equippedArmorSlots;
    const equipped=slots[definition.slot]===id;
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
    detail.textContent=jewelry?jewelryLines(id,classId).slice(1).map(([line])=>line).join(" · "):
      "Rüstung · Tier 2 · "+defense+" Verteidigung";
    list.append(detail);
    const equipButton=document.createElement("button");
    equipButton.type="button";
    equipButton.textContent=equipped?"Ablegen":"Anlegen";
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
    equipButton.focus();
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
  const mineArmor=new Set(["1516","1517","1518","1519"]);
  function draw(){hideTip();equipment.replaceChildren();inventory.replaceChildren();const equip=art?.equipmentSlots||{},id=getClass(),gear=FiestaForge.classGear(profile,id),hunter=id==='hunter',armorName=hunter?'Jäger':'Magier',bow=hunter?FiestaForge.bows[gear.bow]:null;
    const weaponId=hunter?gear.bow:gear.staff;
    const weaponName=hunter?bow.name:FiestaForge.staffs[gear.staff].name;
    const weaponLines=(w,key,rank)=>{const bonus=FiestaForge.bonus(rank,w.power),kind=hunter?(key==='crossbow'?'Armbrust':'Bogen'):'Stab';return [[w.name+(rank?' +'+rank:''),'tip-name'],['', 'tip-gap'],['Klasse: '+(hunter?'Jäger':'Magier')],['Itemlevel: '+(w.tier||1)],['Waffentyp: '+kind],['', 'tip-gap'],['Waffenschaden: '+(w.power+bonus)+(rank?' (+'+bonus+')':''),rank?'tip-enhanced':''],['Krit-Bonus: +'+Math.round(FiestaForge.weaponCritBonus(key)*100)+' %']];};
    item(equipment,equip['4']||[128,200],weaponName+' +'+gear.weapon,hunter?itemIcon(gear.bow):itemIcon(gear.staff)||itemIcon('staff'),weaponLines(catalogForWeapon(),weaponId,gear.weapon),selection?()=>selectGear('weapon',weaponId):null);
    function catalogForWeapon(){return hunter?bow:FiestaForge.staffs[gear.staff];}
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
    const catalog=hunter?FiestaForge.bows:FiestaForge.staffs,weaponList=hunter?gear.bows:gear.staffs;
    const upgrades=hunter?gear.upgrades:gear.staffUpgrades;
    const drawArmor=(baseId,position,where)=>{
      const family=[baseId,...(FiestaForge.armorCatalog.variants[baseId]||[])];
      const available=family.filter(key=>owned.has(key)),active=available.find(key=>equipped.has(key));
      const current=armorItem(active||available[0]||baseId),base=armorItem(baseId);
      const multi=available.length>1;
      const change=key=>equipped.has(key)?FiestaForge.unequipArmor(profile,id,base.slot):FiestaForge.equipArmor(profile,id,key);
      const lines=available.length?armorLines(current):[[base.name,'tip-name'],['Noch nicht gefunden'],['Fundort: '+where+' · Monster']];
      if(multi)lines.push([available.length+' Varianten · Zum Auswählen anklicken']);
      const button=item(inventory,slots[position],base.name,armorIcon(baseId),lines,
        available.length?origin=>{
          if(selection){if(!multi)return selectGear('armor',available[0]);return showVariants(origin,base.name,available.map(key=>({name:armorItem(key).name+(armorItem(key).sourceName.startsWith('Tuto')?' (Tutorial)':''),detail:'+'+(gear.armorUpgrades[key]||0),selected:false,apply:()=>selectGear('armor',key)})));}
          if(mineArmor.has(baseId))return showGearActions(origin,available[0],id,false);
          if(!multi){change(available[0]);return;}
          const choices=available.map(key=>{
            const a=armorItem(key),tutorial=a.sourceName.startsWith('Tuto'),level=gear.armorUpgrades[key]||0;
            return {name:a.name+(tutorial?' (Tutorial)':''),detail:'+'+level+' · '+a.defense+' Grundverteidigung',
              selected:equipped.has(key),apply:()=>change(key)};
          });
          return showVariants(origin,base.name,choices);
        }:null,!!active,!available.length);
      if(mineArmor.has(baseId)&&available.length){
        button.dataset.armorEnhance=baseId;
        lines.push(["Klicken für Anlegen und Verbessern"]);
      }
      if(multi)markVariants(button,available.length);
    };
    const drawWeapon=(key,position,where)=>{
      const w=catalog[key],found=weaponList.includes(key),rank=upgrades[key]||0,wearing=weaponId===key;
      const lines=found?weaponLines(w,key,rank):[[w.name,'tip-name'],['Noch nicht gefunden'],[where]];
      item(inventory,slots[position],w.name,itemIcon(key),lines,found?(selection?()=>selectGear('weapon',key):()=>hunter?FiestaForge.selectBow(profile,key):FiestaForge.selectStaff(profile,key)):null,wearing,!found,found?rank:null);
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
    $("characterHelp").textContent=selection?"Rechtsklick: Gegenstand verstärken":tier===2?"Grau: noch nicht gefunden · Schmuck und Seelenteile für Optionen anklicken":"Grau: noch nicht gefunden · Anklicken: anlegen";
    if(tier===2){
      const drawAccessories=()=>Object.keys(FiestaForge.jewelryItems()).forEach((key,i)=>drawJewelry(inventory,slots[18+i],key,id));
      if(hunter){drawAccessories();return;}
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
    const sets=hunter?[['1001','1003','1002','1000'],['1005','1007','1006','1004']]:[['1501','1503','1502','1500'],['1505','1507','1506','1504']];
    sets[0].forEach((key,i)=>drawArmor(key,i,'Roumen'));
    drawWeapon(hunter?'longbow':'longstaff',4,'Fundort: Roumen · Schleimkönig');
    drawWeapon(hunter?'shortbow':'shortstaff',5,'Startausrüstung');
    sets[1].forEach((key,i)=>drawArmor(key,6+i,'Bucht der Gier'));
    drawWeapon(hunter?'lightbow':'magicstaff',10,'Fundort: Bucht der Gier · Mara');
    drawWeapon(hunter?'crossbow':'roumenstaff',12,'Fundort: Schattenverlies · Spiegelbild');
    if(hunter)drawWeapon('battlebow',13,'Sammlungswaffe');
    Object.keys(names).forEach((key,i)=>{
      const found=profile.pets.includes(key);
      const lines=found?petLines(key):[[names[key],'tip-name'],['Noch nicht gefunden'],['Fundort: Monster auf allen Karten']];
      item(inventory,slots[18+i],names[key],itemIcon(key),lines,found&&!selection?()=>{profile.pet=profile.pet===key?null:key;}:null,profile.pet===key,!found);
    });
    if(gear.armor?.length){
      const oldLevels=[...gear.armor].sort((a,b)=>a-b);
      const change=n=>{gear.equippedArmorSlots={};gear.equippedArmor=gear.equippedArmor===n?0:n;};
      const shown=gear.equippedArmor||oldLevels[0];
      const lines=legacyLines(shown),multi=oldLevels.length>1;
      if(multi)lines.push(['Zum Auswählen der Stufe anklicken']);
      const label=multi?'Alte Rüstung':`Alte Rüstung Stufe ${shown}`;
      const legacy=item(inventory,slots[20],label,art?.armorIcons?.[Math.min(3,Math.floor((shown-1)/5))],lines,selection?null:origin=>{
        if(!multi){change(shown);return;}
        return showVariants(origin,'Alte Rüstung',oldLevels.map(n=>({name:`Alte Rüstung Stufe ${n}`,detail:`${FiestaForge.defense(n)} Verteidigung`,selected:gear.equippedArmor===n,apply:()=>change(n)})));
      },!!gear.equippedArmor);
      if(multi)markVariants(legacy,oldLevels.length);
    }
  }
  function markVariants(button,count){
    const badge=document.createElement('span');badge.className='variant-count';badge.textContent=count+' ▾';
    badge.setAttribute('aria-hidden','true');button.append(badge);button.setAttribute('aria-controls','gearVariants');
    button.setAttribute('aria-expanded','false');
  }
  function showVariants(origin,title,choices){
    hideTip();variantOrigin?.setAttribute('aria-expanded','false');variantOrigin=origin;origin.setAttribute('aria-expanded','true');
    const list=$('gearVariantOptions');list.replaceChildren();$('gearVariantsTitle').textContent=title+' · Varianten';
    for(const entry of choices){
      const option=document.createElement('button');option.type='button';
      option.textContent=entry.name+' · '+entry.detail+(entry.selected?' · Angelegt':'');option.setAttribute('aria-label',entry.name);
      option.setAttribute('aria-pressed',String(entry.selected));
      option.onclick=()=>{
        const index=[...inventory.children].indexOf(origin);
        if(entry.apply()===false)return;save();onChange();draw();inventory.children[index]?.focus();
      };
      list.append(option);
    }
    variantPanel.hidden=false;
    (list.querySelector('[aria-pressed=true]')||list.firstElementChild).focus();
    return false;
  }
  function closeVariants(){
    variantPanel.hidden=true;variantOrigin?.setAttribute('aria-expanded','false');variantOrigin?.focus();variantOrigin=null;
  }
  $('gearVariantsClose').onclick=closeVariants;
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
    bag.onclick=()=>{tier=bagTier;draw();bag.focus();};
    bag.onkeydown=event=>{
      if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
      event.preventDefault();bagButtons[bagTier===1?1:0].click();
    };
  }
  function showStatus(){const s=getStats(),gear=FiestaForge.classGear(profile,getClass()),count=Object.values(gear.equippedArmorSlots||{}).filter(Boolean).length;$('statusLevel').textContent=s.level;$('statusHP').textContent=`${Math.ceil(s.hp)} / ${s.maxHP}`;$('statusMagic').textContent=Math.round(s.damage*10)/10;$('statusDefense').textContent=FiestaForge.armorDefense(profile,getClass());$('statusArmor').textContent=count?`${count} Teile`:'Keine';$('statusPet').textContent=names[profile.pet]||'Keiner';$('statusClass').textContent=getClass()==='hunter'?'Jäger':'Magier';$('statusDamageLabel').textContent=getClass()==='hunter'?'Schuss-Schaden':'Magiegeschoss-Schaden';hideTip();board.hidden=true;status.hidden=false;statusClose.focus();}
  function hideStatus(){status.hidden=true;board.hidden=false;statusOpen.focus();}
  statusOpen.onclick=showStatus;statusClose.onclick=hideStatus;
  function open(){opener=document.activeElement;tier=1;draw();status.hidden=true;board.hidden=false;panel.hidden=false;$("characterClose").focus();}
  function close(){panel.hidden=true;selection=null;hideTip();opener?.focus();}
  $("characterOpen").onclick=()=>{selection=null;open();};$("characterClose").onclick=close;
  panel.addEventListener("click",e=>{if(e.target===panel)close();});
  board.addEventListener('contextmenu',e=>{if(selection)e.preventDefault();});
  panel.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();if(!status.hidden)hideStatus();else if(!variantPanel.hidden)closeVariants();else close();}else if(e.key==="Tab"){const controls=[...(!status.hidden?status:!variantPanel.hidden?variantPanel:board).querySelectorAll("button")].filter(b=>!b.disabled&&b.getClientRects().length),first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
  return {open,close,attachForForge(container,callback,allowed){selection={callback,allowed};tier=1;status.hidden=true;board.hidden=false;$("characterClose").hidden=true;statusOpen.hidden=true;board.removeAttribute('role');board.removeAttribute('aria-modal');container.append(board);draw();},refreshForForge(){if(selection)draw();},detachFromForge(){selection=null;hideTip();variantPanel.hidden=true;$("characterClose").hidden=false;statusOpen.hidden=false;board.setAttribute('role','dialog');board.setAttribute('aria-modal','true');panel.prepend(board);}};
};
