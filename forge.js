/* The fighting arena supplies enhancement stones. The inventory belongs to the local browser profile. */
(() => {
  "use strict";
  const armorCatalog=typeof module!=="undefined"?require("./armor-data.js"):window.FiestaArmor;
  const balance=()=>typeof module!=="undefined"?require("./balancing.js"):window.FiestaBalance;
  const names=["Elrue","Lix","Xir","Karis"];
  const bows={shortbow:{name:"Kurzbogen",get power(){return balance().player.weapon_power.shortbow},level:1},longbow:{name:"Langbogen",get power(){return balance().player.weapon_power.longbow},level:8},lightbow:{name:"Leichter Bogen",get power(){return balance().player.weapon_power.lightbow},level:15},battlebow:{name:"Kampfbogen",get power(){return balance().player.weapon_power.battlebow},level:70},crossbow:{name:"Stahlarmbrust",get power(){return balance().player.weapon_power.crossbow},level:20}};
  const staffs={shortstaff:{name:"Kurzstab",get power(){return balance().player.weapon_power.shortstaff},level:1},longstaff:{name:"Langstab",get power(){return balance().player.weapon_power.longstaff},level:8},magicstaff:{name:"Magierstab",get power(){return balance().player.weapon_power.magicstaff},level:15},roumenstaff:{name:"Roumenstab",get power(){return balance().player.weapon_power.roumenstaff},level:20}};
  const fresh=()=>({version:1,weapon:0,staff:'shortstaff',staffs:['shortstaff'],staffUpgrades:{shortstaff:0,longstaff:0,magicstaff:0,roumenstaff:0},runs:0,armor:[],equippedArmor:0,armorItems:[],equippedArmorSlots:{},pets:[],pet:null,hunter:{weapon:0,upgrades:{longbow:0,shortbow:0,lightbow:0,battlebow:0,crossbow:0},bows:['shortbow'],bow:'shortbow',armor:[],equippedArmor:0,armorItems:[],equippedArmorSlots:{}},materials:Object.fromEntries(names.map(n=>[n,0]))});
  const count=n=>Number.isFinite(n)?Math.max(0,Math.min(999999,Math.floor(n))):0;
  function restore(saved){
    const p=fresh();if(!saved||typeof saved!=="object")return p;
    p.weapon=Math.min(balance().player.enhancement.maximum,count(saved.weapon));p.runs=count(saved.runs);
    p.staffs=[...new Set(['shortstaff',...(Array.isArray(saved.staffs)?saved.staffs:[]).filter(id=>Object.hasOwn(staffs,id))])];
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
    }
    restoreArmor(p,saved,"mage");restoreArmor(p.hunter,hunter||{},"hunter");
    for(const name of names)p.materials[name]=count(saved.materials?.[name]);
    return p;
  }
  function item(id){return armorCatalog?.items?.[id];}
  function restoreArmor(gear,saved,classId){
    gear.armorItems=[...new Set((Array.isArray(saved.armorItems)?saved.armorItems:[]).filter(id=>typeof id==="string"&&item(id)?.classId===classId))];
    gear.equippedArmorSlots={};
    for(const [slot,id] of Object.entries(saved.equippedArmorSlots||{})){const a=item(id);if(a?.classId===classId&&a.slot===slot&&gear.armorItems.includes(id))gear.equippedArmorSlots[slot]=id;}
  }
  function acquireArmor(profile,classId,id){const gear=classGear(profile,classId),a=item(id);if(!a||a.classId!==classId||gear.armorItems.includes(id))return false;gear.armorItems.push(id);return true;}
  function equipArmor(profile,classId,id){const gear=classGear(profile,classId),a=item(id);if(!a||a.classId!==classId||!gear.armorItems.includes(id))return false;gear.equippedArmor=0;gear.equippedArmorSlots[a.slot]=id;return true;}
  function unequipArmor(profile,classId,slot){const gear=classGear(profile,classId);if(!gear.equippedArmorSlots[slot])return false;delete gear.equippedArmorSlots[slot];return true;}
  function armorDefense(profile,classId){const gear=classGear(profile,classId),slots=Object.values(gear.equippedArmorSlots);return slots.length?slots.reduce((sum,id)=>sum+(item(id)?.defense||0),0):defense(gear.equippedArmor);}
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
  function collect(profile,bag){for(const n of names)profile.materials[n]=count(profile.materials[n]+count(bag[n]));profile.runs++;}
  function bonus(level){return Math.round(balance().player.enhancement.initial_strength*level*balance().player.enhancement.bonus_per_level);}
  function classGear(profile,id){return id==="hunter"?profile.hunter:profile;}
  function selectBow(profile,id){const gear=profile.hunter;if(!gear.bows.includes(id))return false;gear.upgrades[gear.bow]=gear.weapon;gear.bow=id;gear.weapon=gear.upgrades[id]||0;return true;}
  function selectStaff(profile,id){if(!profile.staffs.includes(id))return false;profile.staffUpgrades[profile.staff]=profile.weapon;profile.staff=id;profile.weapon=profile.staffUpgrades[id]||0;return true;}
  function weaponBonus(profile,id){const gear=classGear(profile,id);return bonus(gear.weapon)+(id==='hunter'?bows[gear.bow].power-balance().player.weapon_power.shortbow:staffs[gear.staff].power-balance().player.weapon_power.shortstaff);}
  function weaponDrop(classId,area){return Object.entries(balance().maps[area]?.loot||{}).find(([id,v])=>v.category==='weapon'&&!v.group&&v.class===classId&&v.boss_only)?.[0]||null;}
  function defense(level){return Math.max(0,Math.min(20,count(level)))*balance().player.legacy_armor_defense_per_level;}
  function weaponCritBonus(id){
    const weapon=staffs[id]||bows[id];
    return balance().player.critical.weapon_level_bonus[weapon?.level]||0;
  }
  function enhance(profile,random=Math.random,classId="mage"){
    const gear=classGear(profile,classId),before=gear.weapon,material=stone(before);
    if(before>=balance().player.enhancement.maximum||profile.materials[material]<1)return null;
    profile.materials[material]--;
    const chance=balance().player.enhancement.success_rate[before];
    if(chance>=1||random()<chance)gear.weapon=Math.min(balance().player.enhancement.maximum,before+(random()<balance().player.enhancement.double_chance?2:1));
    if(classId==="hunter")gear.upgrades[gear.bow]=gear.weapon;else profile.staffUpgrades[profile.staff]=gear.weapon;
    return {before,after:gear.weapon,material};
  }
  const api={names,bows,staffs,selectStaff,weaponDrop,fresh,restore,stone,collect,bonus,weaponBonus,weaponCritBonus,classGear,selectBow,defense,enhance,get success(){return balance().player.enhancement.success_rate},get maxUpgrade(){return balance().player.enhancement.maximum},armorCatalog,acquireArmor,equipArmor,unequipArmor,armorDefense,armorDrop};
  if(typeof module!=="undefined")module.exports=api;else window.FiestaForge=api;
})();
