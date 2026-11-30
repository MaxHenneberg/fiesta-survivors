window.mountCharacter=function(profile,save,onChange,art,weaponIcon,getStats=()=>({level:1,hp:80,maxHP:80,damage:16+FiestaForge.bonus(profile.weapon)}),getClass=()=>"mage",assets={}){
  const $=id=>document.getElementById(id),panel=$("character"),board=panel.querySelector(".character-panel"),equipment=$("characterEquipment"),inventory=$("characterInventory"),tip=$("characterTooltip");
  const names={honeying:"Bienchen",puppet:"Püppchen"};let opener,page=0;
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
    b.onclick=()=>{if(!action){showTip(lines,b);return;}action();save();onChange();draw();$("characterClose").focus();};container.append(b);
  }
  const armorLines=a=>[[a.name,"tip-name"],...(a.tier>1?[[`Tier ${a.tier}`]]:[]),[`Verteidigung: ${a.defense}`],["Klicken zum Anlegen oder Ablegen"]];
  const legacyLines=n=>[[`Alte Rüstung · Stufe ${n}`,"tip-name"],["Vorherige Spielversion"],[`Verteidigung: ${FiestaForge.defense(n)}`],["Klicken zum Anlegen oder Ablegen"]];
  const petLines=id=>[[names[id],"tip-name"],["Begleiter"],["Bringt Beute zum Charakter"],["Klicken zum Anlegen oder Ablegen"]];
  function draw(){hideTip();equipment.replaceChildren();inventory.replaceChildren();const equip=art?.equipmentSlots||{},id=getClass(),gear=FiestaForge.classGear(profile,id),hunter=id==='hunter',armorName=hunter?'Jäger':'Magier',bow=hunter?FiestaForge.bows[gear.bow]:null;
    const weaponId=hunter?gear.bow:gear.staff;
    const weaponName=hunter?bow.name:FiestaForge.staffs[gear.staff].name,damage=getStats().damage;
    item(equipment,equip['4']||[128,200],`${weaponName} +${gear.weapon}`,hunter?itemIcon(gear.bow):itemIcon(gear.staff)||itemIcon('staff'),[[`${weaponName} +${gear.weapon}`,"tip-name"],[hunter?(gear.bow==='crossbow'?"Waffe · Armbrust":"Waffe · Bogen"):"Waffe · Stab"],[`${hunter?'Schuss':'Magiegeschoss'}-Schaden: ${damage}`],[`Krit-Chance: ${Math.round((FiestaBalance.player.critical.base_chance+FiestaForge.weaponCritBonus(weaponId))*100)} % (Basis + Waffe)`],[`Verstärkung: +${FiestaForge.bonus(gear.weapon)} ${hunter?'Angriff':'Zauberstärke'}`]]);
    for(const [slot,armorId] of Object.entries(gear.equippedArmorSlots||{})){const a=armorItem(armorId),xy=equip[armorSlots[slot]];if(a&&xy)item(equipment,xy,`Angelegt: ${a.name}`,armorIcon(armorId),armorLines(a),()=>FiestaForge.unequipArmor(profile,id,slot),true);}
    if(gear.equippedArmor&&!Object.keys(gear.equippedArmorSlots||{}).length)item(equipment,equip['5']||[165,200],`Angelegt: Alte Rüstung Stufe ${gear.equippedArmor}`,art?.armorIcons?.[Math.min(3,Math.floor((gear.equippedArmor-1)/5))],legacyLines(gear.equippedArmor),()=>gear.equippedArmor=0,true);
    if(profile.pet)item(equipment,equip['21']||[52,193],`${names[profile.pet]} (angelegt)`,itemIcon(profile.pet),petLines(profile.pet),()=>profile.pet=null,true);
    // The first two rows are a fixed collection: Roumen and Bucht rewards.
    const owned=new Set(gear.armorItems||[]),equipped=new Set(Object.values(gear.equippedArmorSlots||{}));
    const sets=hunter?[["1001","1003","1002","1000"],["1005","1007","1006","1004"]]:[["1501","1503","1502","1500"],["1505","1507","1506","1504"]];
    const weapons=hunter?["longbow","lightbow","crossbow"]:["longstaff","magicstaff","roumenstaff"];
    const weaponList=hunter?gear.bows:gear.staffs, upgrades=hunter?gear.upgrades:gear.staffUpgrades, catalog=hunter?FiestaForge.bows:FiestaForge.staffs, current=hunter?gear.bow:gear.staff;
    const starter=hunter?"shortbow":"shortstaff",extras=[];
    if(starter!==current&&weaponList.includes(starter))extras.push({kind:'weapon',id:starter});
    const moonArmor=hunter?[]:['1509','1511','1510','1508'];
    const displayedArmor=new Set([...sets.flat(),...moonArmor]);
    for(const armorId of moonArmor)extras.push({kind:'armor',id:armorId});
    if(!hunter){
      for(const weaponId of ['zeststaff','powerwand'])extras.push({kind:'moonWeapon',id:weaponId});
    }
    for(const w of weaponList)if(![starter,...weapons,'zeststaff','powerwand'].includes(w))extras.push({kind:'weapon',id:w});
    for(const armorId of owned)if(!displayedArmor.has(armorId))extras.push({kind:'armor',id:armorId});
    for(const n of (gear.armor||[]))if(n!==gear.equippedArmor)extras.push({kind:'legacy',n});
    for(const pet of ['honeying','puppet'])extras.push({kind:'pet',id:pet});
    const perPage=11,pages=Math.max(1,Math.ceil(extras.length/perPage));page=Math.min(page,pages-1);pageControl.hidden=pages===1;pageLabel.textContent=`${page+1} / ${pages}`;previous.disabled=page===0;next.disabled=page===pages-1;
    $("characterEmpty").hidden=true;
    const drawArmor=(armorId,xy,where)=>{const a=armorItem(armorId);if(!a)return;const found=owned.has(armorId),wearing=equipped.has(armorId),lines=found?armorLines(a):[[a.name,'tip-name'],['Noch nicht gefunden'],['Fundort: '+where+' · Monster']];
      item(inventory,xy,a.name,armorIcon(armorId),lines,found?()=>wearing?FiestaForge.unequipArmor(profile,id,a.slot):FiestaForge.equipArmor(profile,id,armorId):null,wearing,!found);
    };
    const drawWeapon=(weaponId,xy,where)=>{const w=catalog[weaponId];if(!w)return;const found=weaponList.includes(weaponId),rank=upgrades[weaponId]||0,wearing=current===weaponId,lines=found?[[w.name+' +'+rank,'tip-name'],[hunter?(weaponId==='crossbow'?'Waffe · Armbrust':'Waffe · Bogen'):'Waffe · Stab'],...(w.tier>1?[[`Tier ${w.tier}`]]:[]),['Grundschaden: '+w.power],['Krit-Bonus: +'+Math.round(FiestaForge.weaponCritBonus(weaponId)*100)+' Prozentpunkte'],['Verstärkung: +'+FiestaForge.bonus(rank)],[wearing?'Angelegt':'Klicken zum Anlegen']]:[[w.name,'tip-name'],['Noch nicht gefunden'],['Fundort: '+where]];
      item(inventory,xy,w.name,itemIcon(weaponId),lines,found?()=>hunter?FiestaForge.selectBow(profile,weaponId):FiestaForge.selectStaff(profile,weaponId):null,wearing,!found,found?rank:null);
    };
    for(let row=0;row<2;row++){const where=row===0?'Roumen':'Bucht der Gier';sets[row].forEach((armorId,col)=>drawArmor(armorId,slots[row*6+col],where));drawWeapon(weapons[row],slots[row*6+4],row===0?'Roumen · Schleimkönig':'Bucht der Gier · Mara');}
    drawWeapon(weapons[2],slots[12],'Schattenverlies · Spiegelbild');
    extras.slice(page*perPage,(page+1)*perPage).forEach((v,i)=>{const xy=slots[13+i];if(v.kind==='weapon')drawWeapon(v.id,xy,'Bereits gefunden');
      else if(v.kind==='armor')drawArmor(v.id,xy,'Mondscheingrab');
      else if(v.kind==='moonWeapon')drawWeapon(v.id,xy,'Mondscheingrab · Zombiekönig');
      else if(v.kind==='legacy')item(inventory,xy,`Alte Rüstung Stufe ${v.n}`,art?.armorIcons?.[Math.min(3,Math.floor((v.n-1)/5))],legacyLines(v.n),()=>{gear.equippedArmorSlots={};gear.equippedArmor=v.n;});
      else {const found=profile.pets.includes(v.id),lines=found?petLines(v.id):[[names[v.id],'tip-name'],['Noch nicht gefunden'],['Fundort: Monster auf allen Karten']];item(inventory,xy,names[v.id],itemIcon(v.id),lines,found?()=>profile.pet=profile.pet===v.id?null:v.id:null,profile.pet===v.id,!found);}});
  }
  function showStatus(){const s=getStats(),gear=FiestaForge.classGear(profile,getClass()),count=Object.values(gear.equippedArmorSlots||{}).filter(Boolean).length;$('statusLevel').textContent=s.level;$('statusHP').textContent=`${Math.ceil(s.hp)} / ${s.maxHP}`;$('statusMagic').textContent=Math.round(s.damage*10)/10;$('statusDefense').textContent=FiestaForge.armorDefense(profile,getClass());$('statusArmor').textContent=count?`${count} Teile`:'Keine';$('statusPet').textContent=names[profile.pet]||'Keiner';$('statusClass').textContent=getClass()==='hunter'?'Jäger':'Magier';$('statusDamageLabel').textContent=getClass()==='hunter'?'Schuss-Schaden':'Magiegeschoss-Schaden';hideTip();board.hidden=true;status.hidden=false;statusClose.focus();}
  function hideStatus(){status.hidden=true;board.hidden=false;statusOpen.focus();}
  statusOpen.onclick=showStatus;statusClose.onclick=hideStatus;
  const pageControl=document.createElement('div'),previous=document.createElement('button'),next=document.createElement('button'),pageLabel=document.createElement('span');
  pageControl.className='inventory-pages';previous.textContent='‹';next.textContent='›';previous.type=next.type='button';previous.setAttribute('aria-label','Vorherige Inventarseite');next.setAttribute('aria-label','Nächste Inventarseite');pageControl.append(previous,pageLabel,next);board.append(pageControl);
  previous.onclick=()=>{page--;draw();previous.focus();};next.onclick=()=>{page++;draw();next.focus();};
  function open(){opener=document.activeElement;page=0;draw();status.hidden=true;board.hidden=false;panel.hidden=false;$("characterClose").focus();}
  function close(){panel.hidden=true;hideTip();opener?.focus();}
  $("characterOpen").onclick=open;$("characterClose").onclick=close;
  panel.addEventListener("click",e=>{if(e.target===panel)close();});
  panel.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();if(!status.hidden)hideStatus();else close();}else if(e.key==="Tab"){const controls=[...(status.hidden?board:status).querySelectorAll("button")].filter(b=>!b.disabled),first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
  return {open,close};
};
