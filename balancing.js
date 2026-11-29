(function(root){
  const paths=['character','player','roumen/mob','roumen/loot','bay/mob','bay/loot','specialization/mob','specialization/loot'];
  const assemble=items=>({character:items[0],player:items[1],maps:{roumen:{mob:items[2],loot:items[3]},bay:{mob:items[4],loot:items[5]},specialization:{mob:items[6],loot:items[7]}}});
  if(typeof module!=='undefined'&&module.exports){module.exports=assemble(paths.map(p=>require('./balancing/'+p+'.json')));}
  else root.FiestaBalanceReady=Promise.all(paths.map(p=>fetch('balancing/'+p+'.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Balancing-Datei fehlt: '+p+'.json');return r.json();}))).then(items=>root.FiestaBalance=assemble(items));
})(typeof window==='undefined'?globalThis:window);
