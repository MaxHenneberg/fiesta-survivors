/* The fighting arena supplies enhancement stones. The inventory belongs to the local browser profile. */
(() => {
  "use strict";
  const armorCatalog=typeof module!=="undefined"?require("./armor-data.js"):window.FiestaArmor;
  const balance=()=>typeof module!=="undefined"?require("./balancing.js"):window.FiestaBalance;
  const hub=typeof module!=="undefined"?require("./hub.js"):window.FiestaHub;
  const names=["Elrue","Lix","Xir","Karis"];
  const bows={shortbow:{name:"Kurzbogen",get power(){return balance().player.weapon_power.shortbow},level:1},longbow:{name:"Langbogen",get power(){return balance().player.weapon_power.longbow},level:8},lightbow:{name:"Leichter Bogen",get power(){return balance().player.weapon_power.lightbow},level:15},battlebow:{name:"Kampfbogen",get power(){return balance().player.weapon_power.battlebow},level:70},crossbow:{name:"Stahlarmbrust",get power(){return balance().player.weapon_power.crossbow},level:20}};
  Object.assign(bows,{closebow:{name:"Präzisionsbogen",tier:2,level:30,type:"bow",get power(){return balance().player.weapon_power.closebow}},zombiecrossbow:{name:"Genaue Armbrust des Zombiekönigs",tier:2,level:30,type:"crossbow",get power(){return balance().player.weapon_power.zombiecrossbow}},heavycrossbow:{name:"Schwere Armbrust",tier:2,level:40,type:"crossbow",get power(){return balance().player.weapon_power.heavycrossbow}},goblinbow:{name:"Schwerer Bogen des riesigen Goblinkönigs",tier:2,level:40,type:"bow",get power(){return balance().player.weapon_power.goblinbow}},compositbow:{name:"Kompositbogen",tier:2,level:50,type:"bow",get power(){return balance().player.weapon_power.compositbow}},torturercrossbow:{name:"Kompositarmbrust des Wachenanführers",tier:2,level:50,type:"crossbow",get power(){return balance().player.weapon_power.torturercrossbow}}});
  const weaponType=id=>id==='crossbow'||bows[id]?.type==='crossbow'?'crossbow':'bow';
  const staffs={shortstaff:{name:"Kurzstab",get power(){return balance().player.weapon_power.shortstaff},level:1},longstaff:{name:"Langstab",get power(){return balance().player.weapon_power.longstaff},level:8},magicstaff:{name:"Magierstab",get power(){return balance().player.weapon_power.magicstaff},level:15},roumenstaff:{name:"Roumenstab",get power(){return balance().player.weapon_power.roumenstaff},level:20}};
  Object.assign(staffs,{
    zeststaff:{name:"Reizender Stab",tier:2,level:30,get power(){return balance().player.weapon_power.zeststaff}},
    powerwand:{name:"Zepter der Macht des Zombiekönigs",tier:2,level:40,get power(){return balance().player.weapon_power.powerwand}},
    powerstaff:{name:"Stab der Macht",tier:2,level:40,get power(){return balance().player.weapon_power.powerstaff}},
    spiritwand:{name:"Zepter des Geistes des Goblinkönigs",tier:2,level:50,get power(){return balance().player.weapon_power.spiritwand}},
    spiritstaff:{name:"Stab des Geistes",tier:2,level:50,get power(){return balance().player.weapon_power.spiritstaff}},
    fairywand:{name:"Feenzepter",tier:2,level:60,get power(){return balance().player.weapon_power.fairywand}}
  });
  const meleeWeapons={
    fighter:{shortsword:{name:'Kurzschwert',level:1},longsword:{name:'Langschwert',level:8},broadsword:{name:'Breitschwert',level:15},roumensword:{name:'Roumenschwert',level:20},bridgesword:{name:'Brückenschwert',level:30,tier:2},cutlas:{name:'Machete',level:40,tier:2},edgedsword:{name:'Schneidiges Schwert',level:50,tier:2},zombiesword:{name:'Stegschwert des Zombiekönigs',level:30,tier:2},goblinsword:{name:'Machete des riesigen Goblinkönigs',level:40,tier:2},wardensword:{name:'Zackenschwert des Wachenanführers',level:50,tier:2}},
    cleric:{shortmace:{name:'Kurzer Knüppel',level:1},longmace:{name:'Langer Knüppel',level:8},spikedclub:{name:'Stachelkeule',level:15},roumenmace:{name:'Roumen-Keule',level:20},stoutmace:{name:'Fette Keule',level:30,tier:2},horsemansflail:{name:'Dreschflegel',level:40,tier:2},morningstar:{name:'Morgenstern',level:50,tier:2},zombiemace:{name:'Stämmiger Totschläger des Zombiekönigs',level:30,tier:2},goblinmace:{name:'Dreschflegel des riesigen Goblinkönigs',level:40,tier:2},wardenmace:{name:'Morgenstern des Wachenanführers',level:50,tier:2}}
  };
  for(const catalog of Object.values(meleeWeapons))for(const [id,entry] of Object.entries(catalog))Object.defineProperty(entry,'power',{enumerable:true,get(){return balance().player.weapon_power[id];}});
  const classTitles={mage:["Magier","Erzmagier","Beschwörer"],hunter:["Jäger","Fallensteller","Großwildjäger"],fighter:["Krieger","Highlander","Feldherr"],cleric:["Priester","Kleriker","Hohepriester"]};
  function freshMelee(classId){const start=classId==='fighter'?'shortsword':'shortmace';return {weapon:0,selected:start,weapons:[start],upgrades:{[start]:0},armor:[],equippedArmor:0,armorItems:[],armorUpgrades:{},equippedArmorSlots:{}};}
  const fresh=()=>({version:1,hub:hub.restore(),shadowCleared:false,shadowClearedByClass:{mage:false,hunter:false,fighter:false,cleric:false},promotionClearedByClass:{},weapon:0,staff:'shortstaff',staffs:['shortstaff'],staffUpgrades:{shortstaff:0,longstaff:0,magicstaff:0,roumenstaff:0},runs:0,armor:[],equippedArmor:0,armorItems:[],armorUpgrades:{},equippedArmorSlots:{},pets:[],pet:null,hunter:{weapon:0,upgrades:{longbow:0,shortbow:0,lightbow:0,battlebow:0,crossbow:0},bows:['shortbow'],bow:'shortbow',armor:[],equippedArmor:0,armorItems:[],armorUpgrades:{},equippedArmorSlots:{}},fighter:freshMelee('fighter'),cleric:freshMelee('cleric'),materials:Object.fromEntries(names.map(n=>[n,0])),materialsByTier:{},jewelry:[],jewelryUpgrades:{},equippedJewelry:{mage:{},hunter:{},fighter:{},cleric:{}}});
  const count=n=>Number.isFinite(n)?Math.max(0,Math.min(999999,Math.floor(n))):0;
  function restore(saved){
    const p=fresh();if(!saved||typeof saved!=="object")return p;
    p.hub=hub.restore(saved.hub);
    p.weapon=Math.min(balance().player.enhancement.maximum,count(saved.weapon));p.runs=count(saved.runs);
    p.staffs=[...new Set(['shortstaff',...(Array.isArray(saved.staffs)?saved.staffs:[]).filter(id=>Object.hasOwn(staffs,id))])];
    p.shadowCleared=saved.shadowCleared===true||(typeof saved.shadowClearedByClass?.mage!=='boolean'&&p.staffs.includes('roumenstaff'));
    for(const id of Object.keys(p.shadowClearedByClass))p.shadowClearedByClass[id]=saved.shadowClearedByClass?.[id]===true;
    p.shadowClearedByClass.mage ||= p.shadowCleared;
    p.staff=p.staffs.includes(saved.staff)?saved.staff:'shortstaff';
    for(const id of Object.keys(staffs))p.staffUpgrades[id]=Math.min(balance().player.enhancement.maximum,count(saved.staffUpgrades?.[id]));
    if(!saved.staffUpgrades)p.staffUpgrades[p.staff]=p.weapon;
    p.weapon=p.staffUpgrades[p.staff];
    p.armor=[...new Set((Array.isArray(saved.armor)?saved.armor:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=20))];
    p.equippedArmor=p.armor.includes(saved.equippedArmor)?saved.equippedArmor:0;
    p.pets=[...new Set((Array.isArray(saved.pets)?saved.pets:[]).filter(n=>['honeying','puppet'].includes(n)))];
    p.pet=p.pets.includes(saved.pet)?saved.pet:null;
    const hunter=saved.hunter;if(hunter&&typeof hunter==="object"){
      p.hunter.weapon=Math.min(balance().player.enhancement.maximum,count(hunter.weapon));
      p.hunter.bows=[...new Set(['shortbow',...(Array.isArray(hunter.bows)?hunter.bows:[]).filter(id=>Object.hasOwn(bows,id)),...(Object.hasOwn(bows,hunter.bow)?[hunter.bow]:[])])];
      p.hunter.bow=p.hunter.bows.includes(hunter.bow)?hunter.bow:'shortbow';
      for(const id of Object.keys(bows))p.hunter.upgrades[id]=Math.min(balance().player.enhancement.maximum,count(hunter.upgrades?.[id]));
      if(!hunter.upgrades)p.hunter.upgrades[p.hunter.bow]=p.hunter.weapon;
      p.hunter.weapon=p.hunter.upgrades[p.hunter.bow];
      p.hunter.armor=[...new Set((Array.isArray(hunter.armor)?hunter.armor:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=20))];
      p.hunter.equippedArmor=p.hunter.armor.includes(hunter.equippedArmor)?hunter.equippedArmor:0;
      // Older versions awarded this weapon only for the Hunter's mirror victory.
      if(typeof saved.shadowClearedByClass?.hunter!=='boolean'&&p.hunter.bows.includes('crossbow'))p.shadowClearedByClass.hunter=true;
    }
    for(const classId of ['fighter','cleric']){
      const gear=p[classId],source=saved[classId]||{},catalog=meleeWeapons[classId],start=gear.selected;
      gear.weapons=[...new Set([start,...(Array.isArray(source.weapons)?source.weapons:[]).filter(id=>Object.hasOwn(catalog,id))])];
      gear.selected=gear.weapons.includes(source.selected)?source.selected:start;
      for(const id of Object.keys(catalog))gear.upgrades[id]=Math.min(balance().player.enhancement.maximum,count(source.upgrades?.[id]));
      gear.weapon=gear.upgrades[gear.selected];
      restoreArmor(p,gear,source,classId);
    }
    const catalog=jewelryItems();
    p.jewelry=Object.keys(catalog).filter(id=>Array.isArray(saved.jewelry)&&saved.jewelry.includes(id));
    for(const id of p.jewelry){
      p.jewelryUpgrades[id]=Math.min(balance().player.enhancement.maximum,count(saved.jewelryUpgrades?.[id]));
      const {slot}=catalog[id];
      for(const classId of Object.keys(classTitles))if(shadowClearedFor(p,classId)&&saved.equippedJewelry?.[classId]?.[slot]===id)p.equippedJewelry[classId][slot]=id;
    }
    restoreArmor(p,p,saved,"mage");restoreArmor(p,p.hunter,hunter||{},"hunter");
    for(const id of Object.keys(classTitles))if(saved.promotionClearedByClass?.[id]===true)clearPromotion(p,id);
    for(const name of names)p.materials[name]=count(saved.materials?.[name]);
    for(const [tier,bag] of Object.entries(saved.materialsByTier||{}))if(/^[1-9][0-9]*$/.test(tier)&&tier!=="1")p.materialsByTier[tier]=Object.fromEntries(names.map(n=>[n,count(bag?.[n])]));
    return p;
  }
  function unlockAll(profile){
    profile.shadowCleared=true;
    for(const id of Object.keys(profile.shadowClearedByClass))profile.shadowClearedByClass[id]=true;
    for(const id of Object.keys(jewelryItems()))if(!profile.jewelry.includes(id))profile.jewelry.push(id);
    profile.staffs=[...new Set([...profile.staffs,...Object.keys(staffs)])];
    profile.hunter.bows=[...new Set([...profile.hunter.bows,...Object.keys(bows)])];
    for(const classId of ['fighter','cleric'])profile[classId].weapons=Object.keys(meleeWeapons[classId]);
    for(const armor of Object.values(armorCatalog.items))acquireArmor(profile,armor.classId,armor.id);
    const petCatalog=typeof module!=="undefined"?require("./pets.js"):window.FiestaPets;
    profile.pets=[...new Set([...profile.pets,...Object.keys(petCatalog.names)])];
    for(const tier of Object.keys(balance().player.enhancement.tiers)){
      const bag=materialBag(profile,Number(tier));
      for(const name of names)bag[name]=99;
    }
  }
  function item(id){return armorCatalog?.items?.[id];}
  function equipmentRequirement(profile,classId,type,id){
    const requiresPromotion=type==="jewelry"||type==="armor"&&item(id)?.tier===2;
    if(requiresPromotion&&!shadowClearedFor(profile,classId))return "Besiege das Spiegelbild im Schattenverlies für die erste Spezialisierung.";
    return "";
  }
  function restoreArmor(profile,gear,saved,classId){
    gear.armorItems=[...new Set((Array.isArray(saved.armorItems)?saved.armorItems:[]).filter(id=>typeof id==="string"&&item(id)?.classId===classId))];
    gear.armorUpgrades={};for(const id of gear.armorItems)gear.armorUpgrades[id]=Math.min(balance().player.enhancement.maximum,count(saved.armorUpgrades?.[id]));
    gear.equippedArmorSlots={};
    for(const [slot,id] of Object.entries(saved.equippedArmorSlots||{})){const a=item(id);if(a?.classId===classId&&a.slot===slot&&gear.armorItems.includes(id)&&!equipmentRequirement(profile,classId,"armor",id))gear.equippedArmorSlots[slot]=id;}
  }
  function acquireArmor(profile,classId,id){const gear=classGear(profile,classId),a=item(id);if(!a||a.classId!==classId||gear.armorItems.includes(id))return false;gear.armorItems.push(id);return true;}
  function equipArmor(profile,classId,id){const gear=classGear(profile,classId),a=item(id);if(!a||a.classId!==classId||!gear.armorItems.includes(id)||equipmentRequirement(profile,classId,"armor",id))return false;gear.equippedArmor=0;gear.equippedArmorSlots[a.slot]=id;return true;}
  function unequipArmor(profile,classId,slot){const gear=classGear(profile,classId);if(!gear.equippedArmorSlots[slot])return false;delete gear.equippedArmorSlots[slot];return true;}
  function armorDefense(profile,classId){const gear=classGear(profile,classId),slots=Object.values(gear.equippedArmorSlots).filter(id=>!equipmentRequirement(profile,classId,"armor",id));return slots.length?slots.reduce((sum,id)=>sum+Math.round((item(id)?.defense||0)*(1+(gear.armorUpgrades[id]||0)*balance().player.enhancement.bonus_per_level)),0):defense(gear.equippedArmor);}
  function armorDrop(classId,area,owned=[],pending=[],random=Math.random,time=0,boss=false){
    const ids=Object.entries(balance().maps[area]?.loot||{}).filter(([id,v])=>v.category==='armor'&&v.class===classId&&(!v.boss_only||boss)&&time>=(v.available_after||0)).map(([id])=>id), unavailable=new Set([...owned,...pending]);
    const candidates=ids.filter(id=>!unavailable.has(id));
    if(!candidates.length)return null;
    const loot=balance().maps[area].loot,total=candidates.reduce((n,id)=>n+(loot[id].base_chance??1),0);
    if(total<=0)return null;let roll=random()*total;
    for(const id of candidates){roll-=loot[id].base_chance??1;if(roll<0)return item(id);}
    return item(candidates[candidates.length-1]);
  }
  function stone(level){const tiers=balance().player.enhancement.material_by_tier;return tiers[Math.min(tiers.length-1,Math.floor(level/balance().player.enhancement.material_levels_per_tier))];}
  function materialBag(profile,tier=1){tier=itemTier({tier});if(tier===1)return profile.materials;return profile.materialsByTier[tier]|| (profile.materialsByTier[tier]=Object.fromEntries(names.map(n=>[n,0])));}
  function itemTier(item){return Number.isInteger(item?.tier)&&item.tier>0?item.tier:1;}
  function rates(type,tier){return balance().player.enhancement.tiers?.[tier]?.[type]||null;}
  function collect(profile,bag){for(const n of names)profile.materials[n]=count(profile.materials[n]+count(bag[n]));for(const [tier,values] of Object.entries(bag.byTier||{})){const target=materialBag(profile,Number(tier));for(const n of names)target[n]=count(target[n]+count(values[n]));}profile.runs++;}
  function bonus(level,base=balance().player.weapon_power.shortstaff){return Math.round(base*balance().player.enhancement.weapon_bonus_per_level.slice(0,level).reduce((sum,value)=>sum+value,0));}
  function classGear(profile,id){return id==="mage"?profile:profile[id];}
  function weaponState(profile,id){
    const gear=classGear(profile,id);
    return id==='mage'?{catalog:staffs,owned:gear.staffs,selected:gear.staff,upgrades:gear.staffUpgrades}:
      id==='hunter'?{catalog:bows,owned:gear.bows,selected:gear.bow,upgrades:gear.upgrades}:
      {catalog:meleeWeapons[id],owned:gear.weapons,selected:gear.selected,upgrades:gear.upgrades};
  }
  function selectWeapon(profile,classId,id){return classId==='mage'?selectStaff(profile,id):classId==='hunter'?selectBow(profile,id):selectMeleeWeapon(profile,classId,id);}
  function selectMeleeWeapon(profile,classId,id){const gear=profile[classId];if(!meleeWeapons[classId]?.[id]||!gear.weapons.includes(id))return false;gear.upgrades[gear.selected]=gear.weapon;gear.selected=id;gear.weapon=gear.upgrades[id]||0;return true;}
  function selectBow(profile,id){const gear=profile.hunter;if(!gear.bows.includes(id))return false;gear.upgrades[gear.bow]=gear.weapon;gear.bow=id;gear.weapon=gear.upgrades[id]||0;return true;}
  function selectStaff(profile,id){if(!profile.staffs.includes(id))return false;profile.staffUpgrades[profile.staff]=profile.weapon;profile.staff=id;profile.weapon=profile.staffUpgrades[id]||0;return true;}
  function weaponBonus(profile,id){const gear=classGear(profile,id),catalog=id==='mage'?staffs:id==='hunter'?bows:meleeWeapons[id],selected=id==='mage'?gear.staff:id==='hunter'?gear.bow:gear.selected,start={mage:'shortstaff',hunter:'shortbow',fighter:'shortsword',cleric:'shortmace'}[id],base=catalog[selected].power;return bonus(gear.weapon,base)+base-balance().player.weapon_power[start];}
  function weaponDrop(classId,area){return Object.entries(balance().maps[area]?.loot||{}).find(([id,v])=>v.category==='weapon'&&!v.group&&v.class===classId&&v.boss_only)?.[0]||null;}
  function bossWeaponDrops(classId,area,time,random){
    return Object.entries(balance().maps[area].loot)
      .filter(([,v])=>v.category==='weapon'&&v.boss_only&&!v.group&&v.class===classId&&time>=(v.available_after||0)&&(v.base_chance>=1||random()<v.base_chance))
      .map(([id])=>id);
  }
  function defense(level){return Math.max(0,Math.min(20,count(level)))*balance().player.legacy_armor_defense_per_level;}
  function weaponCritBonus(id){
    const weapon=staffs[id]||bows[id]||meleeWeapons.fighter[id]||meleeWeapons.cleric[id];
    return balance().player.critical.weapon_level_bonus[weapon?.level]||0;
  }
  function attempt(profile,before,type,tier,random){
    const rules=rates(type,tier),material=stone(before),bag=materialBag(profile,tier),max=balance().player.enhancement.maximum;
    if(before>=max||!rules||!Number.isFinite(rules.success_rate[before])||!Number.isFinite(rules.downgrade_rate[before])||bag[material]<1)return null;
    bag[material]--;let after=before;
    if(rules.success_rate[before]>=1||random()<rules.success_rate[before])after=Math.min(max,before+(random()<balance().player.enhancement.double_chance?2:1));
    else if(before>0&&random()<rules.downgrade_rate[before])after=before-1;
    return {before,after,material,tier};
  }
  function enhancement(profile,before,type,tier,random,purchase){
    if(!purchase)return attempt(profile,before,type,tier,random);
    if(before>=balance().player.enhancement.maximum||!hub.pay(profile.hub,hub.forgePrice(before,tier)))return null;
    return {before,after:before+1,tier};
  }
  function enhance(profile,random=Math.random,classId="mage"){
    const gear=classGear(profile,classId),id=classId==='mage'?gear.staff:classId==='hunter'?gear.bow:gear.selected;
    return enhanceWeapon(profile,id,random,classId);
  }
  function enhanceWeapon(profile,id,random=Math.random,classId="mage",purchase=false){
    const gear=classGear(profile,classId),mage=classId==='mage',hunter=classId==='hunter',catalog=mage?staffs:hunter?bows:meleeWeapons[classId],owned=mage?profile.staffs:hunter?gear.bows:gear.weapons;
    if(!owned.includes(id)||!catalog[id])return null;
    const equipped=id===(mage?profile.staff:hunter?gear.bow:gear.selected),upgrades=mage?profile.staffUpgrades:gear.upgrades;
    const before=equipped?gear.weapon:(upgrades[id]||0),result=enhancement(profile,before,'weapon',itemTier(catalog[id]),random,purchase);
    if(result){upgrades[id]=result.after;if(equipped)gear.weapon=result.after;}return result;
  }
  function enhanceArmor(profile,id,random=Math.random,classId="mage",purchase=false){
    const gear=classGear(profile,classId),armor=item(id);if(!armor||armor.classId!==classId||!gear.armorItems.includes(id))return null;
    const result=enhancement(profile,gear.armorUpgrades[id]||0,'armor',itemTier(armor),random,purchase);if(result)gear.armorUpgrades[id]=result.after;return result;
  }
  function jewelryItems(){return balance().jewelry.items;}
  function toggleJewelry(profile,classId,id){
    if(!profile.jewelry.includes(id)||!Object.hasOwn(profile.equippedJewelry,classId))return false;
    const definition=jewelryItems()[id];
    if(!definition)return false;
    const {slot}=definition,equipped=profile.equippedJewelry[classId];
    if(equipped[slot]===id)delete equipped[slot];
    else if(equipmentRequirement(profile,classId,"jewelry",id))return false;
    else equipped[slot]=id;
    return true;
  }
  function jewelryValue(profile,id){
    const item=jewelryItems()[id];
    return item.base+(profile.jewelryUpgrades[id]||0)*item.per_level;
  }
  function jewelryStats(profile,classId){
    const equipped=shadowClearedFor(profile,classId)?Object.values(profile.equippedJewelry[classId]):[];
    const stats={hp:0,damage:0,pieces:equipped.length,lightningJumps:false,lightningPulse:false};
    for(const id of equipped)stats[jewelryItems()[id].stat]+=jewelryValue(profile,id);
    stats.lightningJumps=stats.pieces>=2;stats.lightningPulse=stats.pieces===Object.keys(jewelryItems()).length;
    return stats;
  }
  // Shared item data for inventory and forge tooltips; only values used by the game are shown.
  function equipmentTooltip(profile,classId,type,id){
    const gear=classGear(profile,classId),hunter=classId==='hunter',mage=classId==='mage',className=classTitles[classId][0];
    const definition=type==='weapon'?(mage?staffs:hunter?bows:meleeWeapons[classId])[id]:type==='armor'?item(id):jewelryItems()[id];
    const rank=type==='weapon'?(id===(mage?gear.staff:hunter?gear.bow:gear.selected)?gear.weapon:((mage?profile.staffUpgrades:gear.upgrades)[id]||0)):type==='armor'?(gear.armorUpgrades[id]||0):(profile.jewelryUpgrades[id]||0);
    const suffix=type==='armor'&&definition.sourceName.startsWith('Tuto')?' (Tutorial)':'';
    const lines=[[definition.name+suffix+(rank?' +'+rank:''),type==='jewelry'?'tip-jewelry':'tip-name','tooltipWeapon'],['','tip-gap']];
    if(type==='weapon'){
      const base=definition.power,increase=bonus(rank,base),kind=mage?'Stab':hunter?(weaponType(id)==='crossbow'?'Armbrust':'Bogen'):classId==='fighter'?'Schwert':'Keule';
      lines.push(['Klasse: '+className],['Itemlevel: '+itemTier(definition)],['Waffentyp: '+kind],['','tip-gap'],['Waffenschaden: '+(base+increase)+(rank?' (+'+increase+')':''),rank?'tip-enhanced':'','tooltipDamage']);
      const critical=weaponCritBonus(id);if(critical)lines.push(['Krit-Bonus: +'+Math.round(critical*100)+' %']);
    }else if(type==='armor'){
      lines.push(['Klasse: '+className],['Itemlevel: '+itemTier(definition)],['','tip-gap'],['Verteidigung: '+Math.round(definition.defense*(1+rank*balance().player.enhancement.bonus_per_level)),'','tooltipDamage']);
    }else{
      const value=jewelryValue(profile,id),stat=definition.stat==='hp'?`+${value} maximale Lebenspunkte`:`+${value} % Schaden`;
      lines.push(['Itemlevel: '+itemTier(definition)],['','tip-gap'],[stat,'','tooltipDamage']);
      const setItems=Object.entries(jewelryItems()),equipped=profile.equippedJewelry[classId];
      lines.push(['','tip-gap'],['[Schmuckset]','tip-set-title'],['','tip-gap'],['Das Set beinhaltet:']);
      for(const [key,part] of setItems){const worn=equipped[part.slot]===key;lines.push([part.name+(worn?' (angelegt)':''),worn?'tip-set-worn':'tip-set-missing']);}
      lines.push(['','tip-gap']);
      const stats=jewelryStats(profile,classId),pieces=stats.pieces,config=balance().jewelry.lightning_set,jumpStyle=stats.lightningJumps?'tip-set-active':'tip-set-missing',pulseStyle=stats.lightningPulse?'tip-set-active':'tip-set-missing',trigger={mage:'Blitz',hunter:'Mehrfachschuss',fighter:'Dreifachschlag',cleric:'Doppelschlag'}[classId];
      lines.push([`2 Teile (${pieces}/${setItems.length} · ${stats.lightningJumps?'aktiv':'nicht aktiv'})`,jumpStyle],[`${trigger}: +${config.extra_jumps} ${mage?'Übersprünge':'Ziele'}`,jumpStyle],['','tip-gap'],[`${setItems.length} Teile (${pieces}/${setItems.length} · ${stats.lightningPulse?'aktiv':'nicht aktiv'})`,pulseStyle],[`${mage?'':trigger+': '}Getroffene Gegner pulsieren ${config.pulse_duration} s`,pulseStyle],[`alle ${config.pulse_interval} s: ${Math.round(config.pulse_damage_modifier*100)} % Blitzschaden`,pulseStyle],[`im Radius ${config.pulse_radius}`,pulseStyle]);
    }
    const requirement=equipmentRequirement(profile,classId,type,id);
    if(requirement)lines.push(["","tip-gap"],[requirement,"tip-set-missing"]);
    return lines;
  }
  function enhanceJewelry(profile,id,random=Math.random,purchase=false){
    if(!profile.jewelry.includes(id))return null;
    const result=enhancement(profile,profile.jewelryUpgrades[id]||0,"armor",itemTier(jewelryItems()[id]),random,purchase);
    if(result)profile.jewelryUpgrades[id]=result.after;
    return result;
  }
  function awardBossJewelry(profile,encounterId,random=Math.random){
    const encounters=balance().jewelry.encounters;
    if(!Object.hasOwn(encounters,encounterId))return null;
    const {chance,items}=encounters[encounterId];
    const missing=items.filter(id=>!profile.jewelry.includes(id));
    if(!missing.length||random()>=chance)return null;
    const id=missing[Math.floor(random()*missing.length)];
    profile.jewelry.push(id);
    return id;
  }
  function shadowClearedFor(profile,classId){return profile.shadowClearedByClass?.[classId]===true||(classId==="mage"&&profile.shadowCleared===true);}
  function clearShadow(profile,classId){
    if(!Object.hasOwn(profile.shadowClearedByClass,classId)||shadowClearedFor(profile,classId))return false;
    profile.shadowClearedByClass[classId]=true;
    if(classId==="mage")profile.shadowCleared=true;
    return true;
  }
  function specialization(profile,classId){
    if(!shadowClearedFor(profile,classId))return 0;
    return profile.promotionClearedByClass[classId]===true?2:1;
  }
  function classTitle(profile,classId){return classTitles[classId][specialization(profile,classId)];}
  function clearPromotion(profile,classId){
    if(specialization(profile,classId)!==1)return false;
    profile.promotionClearedByClass[classId]=true;
    return true;
  }
  function mineAccess(profile,classId){
    if(!["mage","hunter","fighter","cleric"].includes(classId))return "Die Teufelsmine steht dieser Klasse noch nicht offen.";
    if(!shadowClearedFor(profile,classId))return "Besiege zuerst das Spiegelbild im Schattenverlies.";
    const gear=classGear(profile,classId),armor=gear.equippedArmorSlots;
    const required={mage:{feet:'1516',head:'1517',legs:'1518',body:'1519'},hunter:{feet:'1016',head:'1017',legs:'1018',body:'1019'},fighter:{feet:'16',head:'17',legs:'18',body:'19'},cleric:{feet:'516',head:'517',legs:'518',body:'519'}}[classId];
    const eligible=classId==='mage'?["spiritstaff","fairywand"].includes(gear.staff):classId==='hunter'?["compositbow","torturercrossbow"].includes(gear.bow):classId==='fighter'?["edgedsword","wardensword"].includes(gear.selected):["morningstar","wardenmace"].includes(gear.selected);
    if(!eligible||gear.weapon<6||Object.entries(required).some(([slot,id])=>armor[slot]!==id||(gear.armorUpgrades[id]||0)<6))
      return `Rüste eine Schafottplatz-Waffe und alle vier ${{mage:'Seelenteile',hunter:'Räuberteile',fighter:'Mithrilteile',cleric:'heiligen Teile'}[classId]} mindestens auf +6 auf und lege sie an.`;
    return "";
  }
  const api={meleeWeapons,selectMeleeWeapon,selectWeapon,weaponState,weaponType,shadowClearedFor,clearShadow,clearPromotion,specialization,classTitle,equipmentRequirement,mineAccess,jewelryItems,toggleJewelry,jewelryValue,jewelryStats,equipmentTooltip,enhanceJewelry,awardBossJewelry,names,bows,staffs,selectStaff,weaponDrop,bossWeaponDrops,fresh,restore,unlockAll,stone,collect,bonus,weaponBonus,weaponCritBonus,classGear,selectBow,defense,enhance,enhanceWeapon,itemTier,materialBag,rates,enhanceArmor,get success(){return rates("weapon",1).success_rate},get maxUpgrade(){return balance().player.enhancement.maximum},armorCatalog,acquireArmor,equipArmor,unequipArmor,armorDefense,armorDrop};
  if(typeof module!=="undefined")module.exports=api;else window.FiestaForge=api;
})();
