(function(root){
  const paths=['character','player','roumen/mob','roumen/loot','bay/mob','bay/loot','specialization/mob','specialization/loot','moon/mob','moon/loot','goblin/mob','goblin/loot','scaffold/mob','scaffold/loot'];
  const assemble=items=>({character:items[0],player:items[1],maps:{roumen:{mob:items[2],loot:items[3]},bay:{mob:items[4],loot:items[5]},specialization:{mob:items[6],loot:items[7]},moon:{mob:items[8],loot:items[9]},goblin:{mob:items[10],loot:items[11]},scaffold:{mob:items[12],loot:items[13]}}});
  function validate(balance){
    if(!balance.character||!balance.player||!balance.maps)throw Error('Balancing-Dateien sind unvollständig.');
    for(const [level,value] of Object.entries(balance.character))if(!Number.isFinite(value?.xp_needed)||value.xp_needed<=0||!Number.isFinite(value?.hp)||value.hp<=0)throw Error('Ungültiger Charakterwert auf Stufe '+level+'.');
    for(const area of ['roumen','bay','specialization','moon','goblin','scaffold']){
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
    return balance;
  }
  function load(){return Promise.all(paths.map(p=>fetch('balancing/'+p+'.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Balancing-Datei fehlt: '+p+'.json');return r.json();}))).then(items=>validate(assemble(items)));}
  if(typeof module!=='undefined'&&module.exports){module.exports=assemble(paths.map(p=>require('./balancing/'+p+'.json')));}
  else {
    root.FiestaBalanceReady=load().then(balance=>root.FiestaBalance=balance);
    root.FiestaBalanceReload=async()=>{const balance=await load();root.FiestaBalance=balance;return balance;};
  }
})(typeof window==='undefined'?globalThis:window);
