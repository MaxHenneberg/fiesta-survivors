(function(root){
  const paths=['character','player','roumen/mob','roumen/loot','bay/mob','bay/loot','specialization/mob','specialization/loot','moon/mob','moon/loot','goblin/mob','goblin/loot','scaffold/mob','scaffold/loot','mine-jewelry','mine/mob','mine/loot','promotion/mob'];
  const assemble=items=>({character:items[0],player:items[1],jewelry:items[14],maps:{roumen:{mob:items[2],loot:items[3]},bay:{mob:items[4],loot:items[5]},specialization:{mob:items[6],loot:items[7]},moon:{mob:items[8],loot:items[9]},goblin:{mob:items[10],loot:items[11]},scaffold:{mob:items[12],loot:items[13]},mine:{mob:items[15],loot:items[16]},promotion:{mob:items[17],loot:{}}}});
  function validate(balance){
    if(!balance.character||!balance.player||!balance.maps)throw Error('Balancing-Dateien sind unvollständig.');
    const enhancement=balance.player.enhancement;
    if(!Number.isInteger(enhancement?.maximum)||enhancement.maximum<0||!Array.isArray(enhancement.weapon_bonus_per_level)||enhancement.weapon_bonus_per_level.length<enhancement.maximum||enhancement.weapon_bonus_per_level.some(value=>!Number.isFinite(value)||value<0))throw Error('Ungültige Waffenverstärkung pro Stufe.');
    for(const tier of Object.values(enhancement.tiers||{}))for(const type of ['weapon','armor'])for(const rate of ['success_rate','downgrade_rate']){
      const values=tier[type]?.[rate];
      if(!Array.isArray(values)||values.length<enhancement.maximum||values.some(value=>!Number.isFinite(value)||value<0||value>1))throw Error('Ungültige Verstärkungschancen.');
    }
    for(const [level,value] of Object.entries(balance.character))if(!Number.isFinite(value?.xp_needed)||value.xp_needed<=0||!Number.isFinite(value?.hp)||value.hp<=0)throw Error('Ungültiger Charakterwert auf Stufe '+level+'.');
    for(const area of ['roumen','bay','specialization','moon','goblin','scaffold','mine','promotion']){
      const map=balance.maps[area];
      if(!map?.mob||!Array.isArray(map.mob.wave_scaling)||!map.loot)throw Error('Ungültige Balance-Dateien für '+area+'.');
      if(!map.mob.wave_scaling.length||map.mob.wave_scaling.some(w=>!Number.isFinite(w?.duration)||w.duration<=0))throw Error('Ungültige Wellendauer für '+area+'.');
      const spawn=map.mob.spawn;
      if(!Number.isFinite(spawn?.speed_multiplier)||spawn.speed_multiplier<=0||!Array.isArray(spawn.pool)||!spawn.pool.length||spawn.pool.some(e=>!Number.isFinite(e.weight)||e.weight<0||!Number.isFinite(e.after)||e.after<0||!map.mob[e.mob]))throw Error('Ungültige Spawnregeln für '+area+'.');
      if(map.mob.wave_scaling.some(w=>(w.spawn_speed_multiplier!==undefined&&(!Number.isFinite(w.spawn_speed_multiplier)||w.spawn_speed_multiplier<=0))||(w.spawn_rarity!==undefined&&(!w.spawn_rarity||typeof w.spawn_rarity!=='object'||Array.isArray(w.spawn_rarity)||Object.entries(w.spawn_rarity).some(([id,value])=>!spawn.pool.some(e=>e.mob===id)||!Number.isFinite(value)||value<0)))))throw Error('Ungültige Wellen-Spawnregeln für '+area+'.');
      const boss = map.mob[map.mob.spawn?.boss];
      if(typeof boss?.name !== 'string' || !boss.name.trim() || typeof boss.portrait !== 'string' || !boss.portrait.trim())
        throw Error('Boss-Name oder Porträt fehlt für '+area+'.');
      for(const [id,item] of Object.entries(map.loot))if(!id.startsWith('_')&&((item.base_chance!==undefined&&(!Number.isFinite(item.base_chance)||item.base_chance<0||(!item.group&&item.base_chance>1)))||(!item.group&&item.base_chance===undefined)||typeof item.boss_only!=='boolean'||(item.group&&!map.loot._groups?.[item.group])))throw Error('Ungültiger Loot-Eintrag: '+area+'/'+id+'.');
      for(const [id,group] of Object.entries(map.loot._groups||{}))if(!Number.isFinite(group.base_chance)||group.base_chance<0||group.base_chance>1)throw Error('Ungültige Loot-Gruppe: '+area+'/'+id+'.');
    }
    const trial=balance.maps.promotion?.mob.trial;
    if(!balance.character[trial?.starting_level]||!Number.isInteger(trial.starting_skill_rank)||trial.starting_skill_rank<1||
      trial.starting_skill_rank>Math.max(...Object.values(balance.player.upgrade_max_ranks))||
      !Number.isInteger(trial.defender_health)||trial.defender_health<=0||
      !Number.isFinite(trial.defender_attack_interval)||trial.defender_attack_interval<=0)
      throw Error("Ungültige Regeln für die Aufstiegsquest.");
    const jewelry=balance.jewelry, items=jewelry?.items;
    if(!items||Object.keys(items).length!==3||
      Object.values(items).some(item=>!item||typeof item.name!=="string"||!item.name.trim()||
        !["ring1","ring2","amulet"].includes(item.slot)||item.tier!==2||!["hp","damage"].includes(item.stat)||
        !Number.isInteger(item.base)||item.base<=0||!Number.isInteger(item.per_level)||item.per_level<=0)||
      new Set(Object.values(items).map(item=>item.slot)).size!==3||
      !Number.isInteger(jewelry.lightning_set?.extra_jumps)||jewelry.lightning_set.extra_jumps<0||
      !Number.isFinite(jewelry.lightning_set?.pulse_interval)||jewelry.lightning_set.pulse_interval<0.05||
      !Number.isFinite(jewelry.lightning_set?.pulse_duration)||jewelry.lightning_set.pulse_duration<=0||
      !Number.isFinite(jewelry.lightning_set?.pulse_radius)||jewelry.lightning_set.pulse_radius<0||
      !Number.isFinite(jewelry.lightning_set?.pulse_damage_modifier)||jewelry.lightning_set.pulse_damage_modifier<0||
      ["mine_first","mine_final"].some(id=>{
        const encounter=jewelry.encounters?.[id];
        return !Number.isFinite(encounter?.chance)||encounter.chance<=0||encounter.chance>1||
          !Array.isArray(encounter.items)||new Set(encounter.items).size!==3||
          encounter.items.length!==3||encounter.items.some(key=>!Object.hasOwn(items,key));
      }))throw Error('Ungültige Schmuckwerte oder Dropregeln.');
    return balance;
  }
  function load(){return Promise.all(paths.map(p=>fetch('balancing/'+p+'.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Balancing-Datei fehlt: '+p+'.json');return r.json();}))).then(items=>validate(assemble(items)));}
  if(typeof module!=='undefined'&&module.exports){module.exports=assemble(paths.map(p=>require('./balancing/'+p+'.json')));}
  else {
    root.FiestaBalanceReady=load().then(balance=>root.FiestaBalance=balance);
    root.FiestaBalanceReload=async()=>{const balance=await load();root.FiestaBalance=balance;return balance;};
  }
})(typeof window==='undefined'?globalThis:window);
