/* Pets are persistent collectibles; their companion physically fetches nearby drops. */
(() => {
  "use strict";
  const names={honeying:"Bienchen",puppet:"Püppchen"};
  class System {
    constructor(profile,save){this.profile=profile;this.save=save;this.current=null;}
    start(run,id){
      this.current=names[id]&&this.profile.pets.includes(id)?{id,x:run.player.x+1,y:run.player.y,angle:0,target:null,carrying:null}:null;
      run.pet=this.current;
    }
    drop(run,enemy){
      const loot=(typeof module!=="undefined"?require("./balancing.js"):window.FiestaBalance).maps[run.area||"roumen"].loot;
      const ids=Object.keys(names).filter(id=>loot[id]&&!loot[id].boss_only&&(run.time??0)>=(loot[id].available_after||0)),total=ids.reduce((n,id)=>n+(loot[id].base_chance??1),0);
      if(!ids.length||!total||run.random()>=(loot._groups.pet?.base_chance??0)*(run.lootModifier?.()??1))return;
      let roll=run.random()*total,id=ids[ids.length-1];for(const candidate of ids){roll-=loot[candidate].base_chance??1;if(roll<0){id=candidate;break;}}
      run.gems.push({x:enemy.x-.25,y:enemy.y+.18,pet:id,age:0});
    }
    collect(run,gem){
      if(!names[gem.pet])return;
      if(!this.profile.pets.includes(gem.pet)){this.profile.pets.push(gem.pet);this.save();run.events.push("pet:"+names[gem.pet]);}
    }
    tick(run,dt){
      const pet=this.current;if(!pet)return;
      const player=run.player;
      if(pet.carrying&&(!run.gems.includes(pet.carrying)||pet.carrying.taken))pet.carrying=null;
      if(pet.target&&(!run.gems.includes(pet.target)||pet.target.taken))pet.target=null;
      if(!pet.target&&!pet.carrying){
        let best=7;
        for(const gem of run.gems){const d=Math.hypot(gem.x-pet.x,gem.y-pet.y);
          if(d<best&&Math.hypot(gem.x-player.x,gem.y-player.y)>1){best=d;pet.target=gem;}}
      }
      let target=pet.target||{x:player.x+1,y:player.y-.5};
      if(pet.carrying)target=player;
      const dx=target.x-pet.x,dy=target.y-pet.y,dist=Math.hypot(dx,dy);
      if(dist>.05){const step=Math.min(dist,dt*7);pet.x+=dx/dist*step;pet.y+=dy/dist*step;pet.angle=Math.atan2(dx,-dy);}
      if(pet.target&&dist<.35){pet.carrying=pet.target;pet.target=null;}
      if(pet.carrying){pet.carrying.x=pet.x;pet.carrying.y=pet.y;if(Math.hypot(pet.x-player.x,pet.y-player.y)<.7)pet.carrying=null;}
    }
  }
  const api={names,System};
  if(typeof module!=="undefined")module.exports=api;else window.FiestaPets=api;
})();
