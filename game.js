/* Deterministic game simulation; coordinates use Roumen's native XY ground plane. */
(() => {
  "use strict";
  const balance=()=>typeof module!=="undefined"?require("./balancing.js"):window.FiestaBalance;
  const hub=typeof module!=="undefined"?require("./hub.js"):window.FiestaHub;
  const hpValue=(value,max=Infinity)=>Math.min(max,Math.max(0,Math.round(value)));
  const maxHealth=(level,classId,jewelry=0)=>Math.max(1,hpValue(balance().character[level].hp*balance().player.classes[classId].hp_modifier+jewelry));
  const mapOf=area=>balance().maps[area||"roumen"];
  const mobOf=(area,type)=>mapOf(area).mob[type]||Object.values(balance().maps).map(m=>m.mob[type]).find(Boolean);
  function waveAt(area,time){const waves=mapOf(area).mob.wave_scaling;let remaining=Math.max(0,time),index=0;while(index<waves.length-1&&remaining>=waves[index].duration){remaining-=waves[index].duration;index++;}const w=waves[index],previous=waves[index-1],t=Math.max(0,Math.min(1,remaining/w.duration)),interpolate=(key,initial)=>{const from=previous?.[key]??initial,to=w[key]??from;return from+(to-from)*t;};return {index:index+1,total:waves.length,secondsLeft:Math.max(0,w.duration-remaining),hp:interpolate('hp_modifer_end',1),dmg:interpolate('dmg_modifer_end',1),loot:interpolate('loot_modifier_end',1),lootProgress:interpolate('loot_progress_end',0),speed:w.speed_modifier??1};}
  // MobViewInfo.shn assigns these original shot effects to the two ranged enemies.
  const ranged = {goblinmage:{kind:"enemy_goblinmage",range:10,interval:2.4,speed:6,cast:1.5},karatempler:{kind:"enemy_karatempler",range:11,interval:2.2,speed:7,cast:2}};
  const creatures = {
    slime: {size:1.05, color:"#b1e384"},
    kebing:{size:1.35, color:"#81c49f"},
    bat:{size:1.08, color:"#cb9ce1"},
    mushroom:{size:1.92, color:"#f49b73"},
    maracrew:{size:1.6, color:"#d3aa75"},
    marasailor:{size:1.7, color:"#d3aa75"},
    maraelite:{size:1.9, color:"#d3aa75"},
    mara:{size:3.0, color:"#d3aa75"},
    zombie:{size:1.85,color:"#a69b76"},
    flyingstaff:{size:1.65,color:"#c7addc"},
    ghost:{size:1.9,color:"#abc4de"},
    zombieking:{size:3.6,color:"#acbd75",model:"zombie"},
    goblin:{size:1.7,color:"#c7ba85"}, goblinmage:{size:1.7,color:"#c7ba85"}, werebear:{size:2.2,color:"#a78963"}, goblinking:{size:3.4,color:"#c7ba85",model:"goblinking"},
    karatempler:{size:1.9,color:"#b9b1a5"}, prisoner:{size:1.8,color:"#c7ba85"}, torturer:{size:2.1,color:"#b6a180"}, torturerking:{size:3.3,color:"#b6a180",model:"torturer"},
    devilwarrior:{size:2.05,color:"#966b61"},icemurumuru:{size:1.55,color:"#99dcff"},
    stormmurumuru:{size:1.65,color:"#b694ef"},icecitra:{size:3.7,color:"#a6dbff"},
    stormcitra:{size:4.15,color:"#d1a2fb"},
    kingslime:{size:3.70, color:"#a8e580"},
    skeleton:{size:1.7,color:"#d6d8d1"},
    skelwarrior:{size:1.95,color:"#c7c0a2"},
    skelarcher:{size:1.85,color:"#9fb8b8"},
    skelknight:{size:2.18,color:"#afa6c6"},
    mirror:{size:2.18, color:"#ac8ad4"},
    jokerking:{size:3.1,color:"#e3a778"},
    cloverGuard:{size:1.9,color:"#99ce91"}, diamondGuard:{size:1.95,color:"#f3a5a9"},
    timeElf:{size:2.1,color:"#8bcbb6"}, timeLizard:{size:1.8,color:"#a6bf78"}
  };
  for(const [id,creature] of Object.entries(creatures))for(const [field,key] of [["name","name"],["hp","base_hp"],["damage","base_dmg"],["speed","speed"],["xp","xp"]])Object.defineProperty(creature,field,{enumerable:true,get(){for(const map of Object.values(balance().maps))if(map.mob[id])return map.mob[id][key];}});
  // Ranks and icons are keyed to the original ActiveSkillView/PassiveSkillView tables.
  // All implemented skills participate in the run's pool from the first level-up.
  const upgrades = [
    {id:"power",name:"Magiegeschoss",text:"Erhöht den Schaden jedes Magiegeschosses.",get max(){return balance().player.upgrade_max_ranks.power},apply:s=>{}},
    {id:"fire",name:"Feuerblitz",text:"Eine Glutexplosion trifft Gegner um das Ziel.",get max(){return balance().player.upgrade_max_ranks.fire},apply:s=>s.fire++},
    {id:"ice",name:"Eisblitz",text:"Ein Frostgeschoss schädigt und verlangsamt sein Ziel.",get max(){return balance().player.upgrade_max_ranks.ice},apply:s=>s.ice++},
    {id:"lightning",name:"Blitzschlag",text:"Elektrische Energie springt zwischen nahen Gegnern.",get max(){return balance().player.upgrade_max_ranks.lightning},apply:s=>s.lightning++},
    {id:"aura",name:"Magieexplosion",text:"Eine wachsende Druckwelle trifft Gegner um dich.",get max(){return balance().player.upgrade_max_ranks.aura},apply:s=>s.aura++}
  ];
  const hunterUpgrades = [
    {id:"hunter_aimed",name:"Gezielter Schuss",text:"Ein präziser zusätzlicher Pfeil verursacht erhöhten Schaden.",get max(){return balance().player.upgrade_max_ranks.hunter_aimed},apply:s=>s.hunter_aimed++},
    {id:"hunter_power",name:"Kraftschuss",text:"Ein kräftiger Pfeil trifft das nächste Ziel.",get max(){return balance().player.upgrade_max_ranks.hunter_power},apply:s=>s.hunter_power++},
    {id:"hunter_poison",name:"Giftiger Schuss",text:"Ein Pfeil vergiftet das Ziel und verursacht über Zeit Schaden.",get max(){return balance().player.upgrade_max_ranks.hunter_poison},apply:s=>s.hunter_poison++},
    {id:"hunter_bone",name:"Knochenschuss",text:"Ein Pfeil verursacht Blutungsschaden über Zeit.",get max(){return balance().player.upgrade_max_ranks.hunter_bone},apply:s=>s.hunter_bone++},
    {id:"hunter_multi",name:"Mehrfachschuss",text:"Ein Pfeilhagel trifft mehrere Gegner im Zielgebiet.",get max(){return balance().player.upgrade_max_ranks.hunter_multi},apply:s=>s.hunter_multi++},
    {id:"hunter_aim",name:"Ziel der Natur",text:"Ruft die Macht der Natur und erhöht vorübergehend die Chance auf kritische Treffer.",get max(){return balance().player.upgrade_max_ranks.hunter_aim},apply:s=>s.hunter_aim++},
    {id:"hunter_protection",name:"Schutz der Natur",text:"Senkt vorübergehend die Bedrohung und verlangsamt die Verfolgung.",get max(){return balance().player.upgrade_max_ranks.hunter_protection},apply:s=>s.hunter_protection++}
  ];
  const meleeUpgrades={
    fighter:[['triple','Dreifachschlag','Trifft alle Gegner vor dir dreimal und heilt dich um 20 % des am Hauptziel entzogenen Lebens.'],['sever','Knochenhobel','Schwächt den Angriff eines nahen Gegners.'],['red','Todeshieb','Trifft alle Gegner vor dir und senkt ihre Verteidigung.'],['stun','Erschütternder Angriff','Betäubt einen nahen Gegner.'],['taunt','Spöttischer Tritt','Verursacht Waffenschaden und stößt normale Gegner zurück.']],
    cleric:[['wield','Doppelschlag','Trifft einen nahen Gegner zweimal.'],['heal','Heilung','Stellt eigene Lebenspunkte wieder her.'],['blessing','Segnung','Erhöht Angriff und Verteidigung. Eine heilige Aura trifft Gegner im Umkreis mit deinem Waffenschaden.'],['mental','Standhalten','Schützt vor Fernangriffen. Dornen werfen bei erlittenen Treffern Schaden auf den Angreifer zurück. Waffenschaden und Verteidigung verstärken die Dornen.']]
  };
  for(const [classId,skills] of Object.entries(meleeUpgrades))meleeUpgrades[classId]=skills.map(([key,name,text])=>{
    const id=classId+'_'+key;return {id,name,text,get max(){return balance().player.upgrade_max_ranks[id]},apply:player=>player[id]++};
  });
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const bossSkills = {
    jokerking:[
      {id:"jokerFan",name:"Kartenfächer",hint:"Seitlich aus dem Fächer laufen",wait:2.2,windup:1.4,shape:"cone",radius:8,spread:1.02,damage:1.45},
      {id:"jokerRing",name:"Gezinkter Kreis",hint:"In die Mitte oder aus dem Ring laufen",wait:2.2,windup:1.55,shape:"circle",radius:7.8,inner:2.4,damage:1.65}
    ],
    kingslime: [
      {id:"slimeLeap", name:"Königssprung", hint:"Seitlich ausweichen", wait:3, windup:1.55, shape:"line", length:8, width:1.45, leap:true, damage:1.35},
      {id:"slimeWave", name:"Schleimwelle", hint:"Abstand nehmen", wait:2.6, windup:1.65, shape:"circle", radius:5.2, damage:1.2}
    ],
    mara: [
      {id:"maraSlash", name:"Klingenfächer", hint:"Hinter Mara laufen", wait:2.7, windup:1.35, shape:"cone", radius:7, spread:1, damage:1.35},
      {id:"maraMirror", name:"Vervielfältigung", hint:"Laufe durch das passende Spiegelbild", wait:3.2, windup:2.1}
    ],
    zombieking: [
      {id:"zombieDrain", name:"Geistentzug", hint:"Brich die Sichtlinie oder nimm Abstand", wait:2.9, windup:1.65},
      {id:"zombieLights", name:"Grablichter", hint:"Berühre die Lichter vor dem König", wait:2.4, windup:1.25}
    ],
    goblinking: [
      {id:"goblinQuake", name:"Königsbeben", hint:"In die Mitte oder aus dem Ring laufen", wait:2.9, windup:1.6, shape:"circle", radius:8.2, inner:2.5, damage:1.35},
      {id:"goblinBanner", name:"Kriegsstandarte", hint:"Bleib bei der Standarte, um sie umzustoßen", wait:2.2, windup:1.2}
    ],
    torturerking: [
      {id:"torturerChain", name:"Kette und Fallgitter", hint:"Weiche der Kette aus und nutze die Durchgänge", wait:2.5, windup:1.45, shape:"line", length:10, width:.68},
      {id:"torturerBlow", name:"Henkerschlag", hint:"Lenke den Schlag auf den Gitterbolzen", wait:2, windup:1.55, shape:"line", length:12, width:1.15, damage:1.65}
    ],
    icecitra: [
      {id:"iceMeteor",pattern:"meteors",name:"Eismeteore",hint:"Zielkreise und Eis meiden",wait:1.5,windup:1.25,shape:"circle",range:15,radius:2.9,damage:1.3},
      {id:"iceTail",name:"Schweifschlag",hint:"Seitlich aus dem Fächer laufen",wait:.65,windup:.95,shape:"cone",radius:6.7,spread:1.18,damage:1.1},
      {id:"iceMeteor",pattern:"frost",name:"Frostring",hint:"In die Mitte oder ganz hinaus",wait:1.3,windup:1.65,damage:1.4}
    ],
    stormcitra: [
      {id:"stormCast",pattern:"tornado",name:"Kreuztornados",hint:"Zielkreis und Windbahn meiden",wait:1.2,windup:1.2,shape:"circle",range:18,radius:3.3,damage:1.4},
      {id:"stormTail",name:"Schweifschlag",hint:"Seitlich aus dem Fächer laufen",wait:.55,windup:.9,shape:"cone",radius:7.6,spread:1.28,damage:1.2},
      {id:"stormCast",pattern:"sectors",name:"Drehsturm",hint:"In die freien Sektoren wechseln",wait:1,windup:1.35,damage:1.45}
    ],
    mirror: [{id:"mirrorEcho",name:"Gegenangriff",hint:"Wechsle deine Position",wait:2.2}]
  };
  const mirrorAttacks={
    mage:{
      fire:{id:"fire",name:"Feuerblitz-Echo",hint:"Den Zielkreis verlassen",windup:1.3,shape:"circle",range:11,radius:2.5,damage:1.15},
      ice:{id:"ice",name:"Eisblitz-Echo",hint:"Die Schussbahn verlassen",windup:1.3,shape:"line",length:11,width:1.05,damage:1.15},
      lightning:{id:"lightning",name:"Blitzschlag-Echo",hint:"Den Zielkreis verlassen",windup:1.3,shape:"circle",range:11,radius:2.65,damage:1.15},
      aura:{id:"aura",name:"Magieexplosions-Echo",hint:"Den Zielkreis verlassen",windup:1.35,shape:"circle",range:11,radius:3.35,damage:1.35}
    },
    hunter:{
      hunter_aimed:{id:"hunter_aimed",name:"Gezielter Schuss · Echo",hint:"Seitlich ausweichen",windup:1.3,shape:"line",length:12,width:.8,damage:1.15},
      hunter_power:{id:"hunter_power",name:"Kraftschuss-Echo",hint:"Seitlich ausweichen",windup:1.45,shape:"line",length:12,width:.9,damage:1.35},
      hunter_poison:{id:"hunter_poison",name:"Giftiger Schuss · Echo",hint:"Seitlich ausweichen",windup:1.35,shape:"line",length:12,width:.9,damage:1.15},
      hunter_bone:{id:"hunter_bone",name:"Knochenschuss-Echo",hint:"Seitlich ausweichen",windup:1.35,shape:"line",length:12,width:1,damage:1.2},
      hunter_multi:{id:"hunter_multi",name:"Mehrfachschuss-Echo",hint:"Aus dem Fächer laufen",windup:1.35,shape:"cone",radius:10,spread:.78,damage:1.15}
    }
  };
  for(const classId of ['fighter','cleric']){
    mirrorAttacks[classId]={};
    for(const skill of meleeUpgrades[classId])mirrorAttacks[classId][skill.id]={id:skill.id,name:skill.name+' · Echo',hint:'Seitlich ausweichen',windup:1.3,shape:'cone',radius:4,spread:1.2,damage:1.15};
  }
  const mirrorColors=[
    {color:"#ff737c",symbol:"◆",name:"Rot"},
    {color:"#7ed2ff",symbol:"●",name:"Blau"},
    {color:"#ffe783",symbol:"▲",name:"Gold"},
    {color:"#a1ed8e",symbol:"■",name:"Grün"}
  ];
  const separation=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const wheelMarks=["I","II","III","IV","V","VI"],wheelStep=Math.PI/3;
  const wheelAngle=index=>Math.PI/2+index*wheelStep;
  const timeWheelSpinDuration=2.1;
  const jokerSpawn=[7.2,-.65];
  function inBossShape(shape, {x,y}){
    const dx=x-shape.x,dy=y-shape.y,range=Math.hypot(dx,dy);
    if(shape.type==="circle")return range<=shape.radius&&range>=(shape.inner||0);
    const along=dx*shape.dx+dy*shape.dy,across=dx*shape.dy-dy*shape.dx;
    if(shape.type==="line")return along>=0&&along<=shape.length&&Math.abs(across)<=shape.width;
    return range<=shape.radius&&Math.abs(Math.atan2(across,along))<=shape.spread;
  }
  class Harbor {
    constructor(data) {
      Object.assign(this, data);
      this.blocked=Uint8Array.from(atob(data.bits), s=>s.charCodeAt(0));
      this.size=this.w*this.h;
      this.distance=new Int16Array(this.size);
      this.queue=new Int32Array(this.size);
      this.walkable=[];
      if(data.zones)this.zones=Uint8Array.from(atob(data.zones),s=>s.charCodeAt(0));
      for(let i=0;i<this.size;i++) if(!this.wall(i)) this.walkable.push(i);
      if(this.rooms){
        this.baseMask=this.blocked.slice();
        this.roomCells=this.rooms.map(room=>this.walkable.filter(i=>{
          const p=this.point(i);return this.insideRoom(room,p);
        }));
      }
      this.origin=this.nearest(data.spawn?.x??1.75,data.spawn?.y??15.75);
      this.route(-1);
    }
    wall(i){return i<0||i>=this.size||((this.blocked[i>>3]>>(i&7))&1)!==0;}
    cell(x,y){const c=Math.floor((x-this.x)/this.step),r=Math.floor((y-this.y)/this.step);return c<0||c>=this.w||r<0||r>=this.h?-1:r*this.w+c;}
    point(i){return {x:this.x+(i%this.w+.5)*this.step,y:this.y+(Math.floor(i/this.w)+.5)*this.step};}
    nearest(x,y,cells=this.walkable){let best=0,min=Infinity;for(const i of cells){const p=this.point(i),d=(x-p.x)**2+(y-p.y)**2;if(d<min){min=d;best=i;}}return best;}
    insideRoom(room,p){
      if(room.zone)return this.zones?.[this.cell(p.x,p.y)]===room.zone;
      const [left,bottom,right,top]=room.bounds;
      return p.x>=left&&p.x<=right&&p.y>=bottom&&p.y<=top;
    }
    setDoors(openCount){
      this.blocked.set(this.baseMask);
      for(const room of this.rooms.slice(openCount)){
        if(!room.exit)continue;
        const [x,y,dx,dy]=room.exit;
        for(const i of this.walkable){
          const p=this.point(i),along=(p.x-x)*dx+(p.y-y)*dy,across=(p.x-x)*dy-(p.y-y)*dx;
          const inside=room.rect
            ?p.x>=room.rect[0]&&p.x<room.rect[2]&&p.y>=room.rect[1]&&p.y<room.rect[3]
            :Math.abs(along)<=.5&&Math.abs(across)<=2.9;
          if(inside)this.blocked[i>>3]|=1<<(i&7);
        }
      }
      this.target=undefined;
    }
    fits(x,y,r=.16){return !this.wall(this.cell(x-r,y-r))&&!this.wall(this.cell(x+r,y-r))&&!this.wall(this.cell(x-r,y+r))&&!this.wall(this.cell(x+r,y+r));}
    route(index){
      if(index===this.target)return;
      this.target=index;
      this.distance.fill(-1);
      if(this.wall(index))return;
      let head=0,tail=1;this.queue[0]=index;this.distance[index]=0;
      while(head<tail){const i=this.queue[head++];for(const k of [i-1,i+1,i-this.w,i+this.w]){
        if(this.wall(k)||this.distance[k]>=0)continue;
        this.queue[tail++]=k;this.distance[k]=this.distance[i]+1;
      }}
    }
    pathFrom(index,limit=this.size){
      const path=[];
      if(!(this.distance[index]>=0))return path;
      for(let i=index;i!==this.target&&path.length<limit;){
        path.push(this.point(i));
        const next=[i-1,i+1,i-this.w,i+this.w].find(k=>this.distance[k]===this.distance[i]-1);
        if(next===undefined)break;
        i=next;
      }
      return path.reverse();
    }
    move(a,dx,dy,r=.16,allows=()=>true){
      const parts=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.16));
      for(let n=0;n<parts;n++){
        if(this.fits(a.x+dx/parts,a.y,r)&&allows(a.x+dx/parts,a.y))a.x+=dx/parts;
        if(this.fits(a.x,a.y+dy/parts,r)&&allows(a.x,a.y+dy/parts))a.y+=dy/parts;
      }
    }
    toward(e,player,distance=this.distance){
      const current=this.cell(e.x,e.y), direct=Math.hypot(e.x-player.x,e.y-player.y);
      if(direct<1.1)return player;
      let best=current,cost=distance[current];
      for(const off of [-1,1,-this.w,this.w,-this.w-1,-this.w+1,this.w-1,this.w+1]){
        if(Math.abs(off)>1 && Math.abs(off)!==this.w){
          const horizontal=(off+this.w*2)%this.w===1?1:-1;
          if(this.wall(current+horizontal)||this.wall(current+off-horizontal))continue;
        }
        const i=current+off,d=distance[i];
        if(d>=0 && d<cost){best=i;cost=d;}
      }
      return best===current?player:this.point(best);
    }
  }
  class Run {
    constructor(nav,random=Math.random,currencyRandom=Math.random){
      this.nav=nav;this.random=random;this.currencyRandom=currencyRandom;this.reset();
    }
    reset(){
      const point=this.nav?this.nav.point(this.nav.origin):{x:0,y:0};
      Object.assign(this,{phase:"ready",time:0,kills:0,level:1,xp:0,need:balance().character[1].xp_needed,wave:1,
        player:{...point,angle:0,move:false,hp:maxHealth(1,"mage"),maxHP:maxHealth(1,"mage"),power:balance().player.classes.mage.power,interval:balance().player.attack_interval,bolts:1,fire:0,ice:0,lightning:0,
          aura:0,magnet:balance().player.magnet_radius,speed:balance().player.movement.speed,inv:0,dash:0,dashMax:balance().player.movement.dash_cooldown,dashTime:0,dx:0,dy:-1},
        enemies:[],shots:[],enemyShots:[],meleeActions:[],gems:[],materials:{Elrue:0,Lix:0,Xir:0,Karis:0},effects:[],events:[],ranks:{},choices:[],nextId:0,
        blessingAura:null,damageMeter:{startedAt:0,totals:{}},spawnClock:0,hunterCastUntil:0,meleeCastUntil:0,attackClock:balance().player.initial_attack_delay,pulseClock:balance().player.initial_aura_delay,spellClocks:{fire:0,ice:0,lightning:0},bossRewards:[],jewelry:{hp:0,damage:0,lightningJumps:false,lightningPulse:false},bossOnly:false,bossSent:false,boss:null,lastEcho:null,routeClock:0});
      this.dungeon=null;
      this.promotion=null;
      this.hubPath=[];
      this.currencies={};
      this.scrolls={hp:0,damage:0,speed:0};
      if(['specialization','mine'].includes(this.area)&&this.nav?.rooms){
        this.dungeon={room:0,elapsed:0,cleared:[],crossing:false,darkness:0,poisonDamage:0};
        this.nav.setDoors(0);
        if(this.area==='mine')Object.assign(this.dungeon,{stage:0,opened:0,nextAdd:0,hazards:[],followups:[],rescue:false,npcs:[],doorMotion:null,awaitingArena:false});
      }
      this.nav?.route(this.nav.origin);
    }
    start(weaponBonus=0,weaponLevel=0,defense=0,classId="mage",weaponType="bow",{bossOnly=false,jewelry={hp:0,damage:0,lightningJumps:false,lightningPulse:false},scrolls={hp:0,damage:0,speed:0}}={}){
      this.reset();
      this.classId=['mage','hunter','fighter','cleric'].includes(classId)?classId:'mage';
      this.weaponId={mage:'shortstaff',hunter:'shortbow',fighter:'shortsword',cleric:'shortmace'}[this.classId];
      this.weaponType=weaponType;this.weaponLevel=weaponLevel;this.weaponBonus=weaponBonus;
      this.bossOnly=bossOnly;this.player.defense=Math.max(0,defense);this.player.power+=weaponBonus;
      if(this.classId==="hunter"){
        const {mage,hunter}=balance().player.classes;
        this.player.power+=hunter.power-mage.power;
        Object.assign(this.player,{hunter_aimed:0,hunter_power:0,hunter_bow:0,hunter_crossbow:0,hunter_dodge:0,
          hunter_poison:0,hunter_bone:0,hunter_multi:0,hunter_aim:0,hunter_protection:0});
      }else if(meleeUpgrades[this.classId]){
        const stats=balance().player.classes[this.classId];
        this.player.power+=stats.power-balance().player.classes.mage.power;
        for(const {id} of meleeUpgrades[this.classId])this.player[id]=0;
      }else this.ranks.power=1;
      this.scrolls=scrolls;
      this.player.speed*=1+scrolls.speed;
      this.setJewelry(jewelry,true);
      this.phase="playing";
      if(this.area==="valtara")return;
      const mob=mapOf(this.area).mob,spawn=mob.spawn;
      if(this.dungeon?.stage===0&&!bossOnly)this.placeMineWorkers();
      if(this.area==="promotion"&&!bossOnly){
        this.preparePromotion(mob.trial);
        return;
      }
      if(bossOnly){
        this.prepareBossOnly(mob);
        return;
      }
      for(let n=0;n<spawn.initial_count;n++)this.spawn(spawn.initial_type||(this.area==='bay'?'maracrew':'slime'),5+n,10+n);
    }
    setJewelry(stats,fill=false){
      const player=this.player;
      player.maxHP=maxHealth(this.level,this.classId,stats.hp+this.scrolls.hp);
      player.hp=fill?player.maxHP:hpValue(player.hp,player.maxHP);
      this.jewelry=stats;
      if(!stats.lightningPulse)for(const e of this.enemies)delete e.lightningPulse;
    }
    prepareLoadout(level,rankOf){
      this.level=level;
      const stats=balance().character[this.level];
      this.need=stats.xp_needed;
      this.player.hp=this.player.maxHP=maxHealth(this.level,this.classId,this.jewelry.hp+this.scrolls.hp);
      const abilities=this.classId==="hunter"?hunterUpgrades:meleeUpgrades[this.classId]||upgrades;
      for(const ability of abilities){
        const ranks=rankOf(ability);
        for(let rank=this.ranks[ability.id]||0;rank<ranks;rank++)ability.apply(this.player);
        this.ranks[ability.id]=ranks;
      }
    }
    prepareBossOnly(mob){
      this.prepareLoadout(20,()=>5);
      const waves=mob.wave_scaling;
      this.wave=waves.length;
      if(this.dungeon){
        const nav=this.nav,roomIndex=nav.rooms.length-1;
        const [left,bottom,right,top]=nav.rooms[roomIndex].bounds;
        const center=nav.nearest((left+right)/2,(bottom+top)/2,nav.roomCells[roomIndex]);
        this.dungeon.room=roomIndex;
        if(this.area==="mine"){
          this.dungeon.stage=waves.length-1;
          this.dungeon.opened=roomIndex;
        }
        this.dungeon.elapsed=waves[this.dungeon.stage??roomIndex].duration;
        nav.setDoors(roomIndex);
        Object.assign(this.player,nav.point(center));
        nav.route(center);
      }
      this.startBoss(mob.spawn.boss,this.area==="promotion"?jokerSpawn:null);
    }
    preparePromotion(rules){
      this.prepareLoadout(rules.starting_level,ability=>Math.min(ability.max,rules.starting_skill_rank));
      const point=(x,y)=>this.nav.point(this.nav.nearest(x,y));
      const wheel={x:0,y:0};
      this.promotion={
        phase:"briefing",scene:"hall",point,wheel,defenders:[],defenseWave:0,attempts:0,selected:null,
        portal:point(0,9.3),emblems:wheelMarks.map((mark,index)=>({
          ...(this.nav.rouletteDice?.[index]||{x:Math.cos(wheelAngle(index))*2,y:Math.sin(wheelAngle(index))*2}),mark
        }))
      };
    }
    chooseTimeSector(index){
      const trial=this.promotion;
      if(this.phase!=="playing"||trial?.phase!=="roulette"||!Number.isInteger(index)||!trial.emblems[index])return false;
      trial.selected=index;
      return true;
    }
    spinTimeWheel(){
      const trial=this.promotion;
      if(this.phase!=="playing"||trial?.phase!=="roulette"||trial.selected===null)return false;
      // A missed first spin charges the next activation. The wheel still spins to the new choice.
      const result=trial.attempts++===0?Math.floor(this.random()*wheelMarks.length):trial.selected;
      trial.spin={result,start:this.time,progress:0};
      trial.phase="spin";
      this.events.push("promotion-spin");
      return true;
    }
    updatePromotion(){
      const trial=this.promotion,mob=mapOf(this.area).mob;
      const touched=point=>separation(point,this.player)<1.07&&this.lineOfSight(this.player,point);
      switch(trial.phase){
        case "briefing":
          if(separation(trial.wheel,this.player)<5.2)trial.phase="roulette";
          break;
        case "spin": {
          const roll=trial.spin;
          roll.progress=clamp((this.time-roll.start)/timeWheelSpinDuration,0,1);
          if(roll.progress===1){trial.phase="result";trial.resultAt=this.time;}
          break;
        }
        case "result":
          if(this.time-trial.resultAt<1)return;
          if(trial.selected===trial.spin.result){
            trial.phase="joker";
            this.startBoss(mob.spawn.boss,jokerSpawn);
          }else{
            trial.phase="guards";
            for(const [x,y,type] of [[-6,5,"cloverGuard"],[6,5,"cloverGuard"],[-5,-3,"diamondGuard"],[5,-3,"diamondGuard"]])
              this.spawn(type,0,0,[x,y]);
          }
          break;
        case "guards":
          if(!this.enemies.some(enemy=>enemy.hp>0)){
            trial.phase="roulette";
            trial.selected=null;
          }
          break;
        case "portal":
          if(touched(trial.portal))this.rallyDefenders();
          break;
        case "rally":
          if(touched(trial.camp)){
            trial.phase="defense";
            this.spawnDefenseWave();
          }
          break;
        case "defense": {
          this.attackWithDefenders();
          if(this.enemies.some(enemy=>enemy.hp>0)){
            const duration=mob.wave_scaling[trial.defenseWave-1].duration;
            if(!trial.reinforced&&this.time>=trial.waveStarted+duration){
              trial.reinforced=true;
              this.spawnDefenseReinforcements();
              this.events.push("promotion-reinforced");
            }
          }else if(trial.defenseWave===mob.wave_scaling.length){
            trial.phase="complete";
            this.phase="won";this.events.push("end");
            this.onPromotionReward?.(this);
          }else if(trial.respiteUntil===null){
            trial.respiteUntil=this.time+1.4;
          }else if(this.time>=trial.respiteUntil){
            this.spawnDefenseWave();
          }
          break;
        }
      }
    }
    rallyDefenders(){
      const trial=this.promotion,{defender_health:hp}=mapOf(this.area).mob.trial;
      const {x,y}=this.nav.grove||{x:0,y:0};
      trial.phase="rally";trial.scene="grove";
      trial.camp=trial.point(x,y+3.3);
      trial.defenders=[
        {...trial.point(x-3.1,y+4.4),name:"Roumen",type:"youngRoumen",hp,maxHP:hp,angle:-Math.PI/2,range:2.1,damage:12},
        {...trial.point(x+3.1,y+4.4),name:"Elderine",type:"youngElderine",hp,maxHP:hp,angle:Math.PI/2,range:7.2,damage:9}
      ];
      Object.assign(this.player,trial.point(x,y));
      this.shots=[];this.enemyShots=[];this.effects=[];this.meleeActions=[];
      this.routeClock=0;
      this.player.inv=Math.max(this.player.inv,.6);
      this.events.push("promotion-grove");
      for(const defender of trial.defenders){
        this.nav.route(this.nav.cell(defender.x,defender.y));
        defender.distance=this.nav.distance.slice();
      }
      this.nav.route(this.nav.cell(this.player.x,this.player.y));
      this.boss=null;
      this.player.hp=this.player.maxHP;
    }
    defenseEntrances(wave){
      const {camp,point}=this.promotion;
      const directions=[[-.8,1.1],[.58,-.8],[.9,-1.05],[-1.05,.75]];
      const pair=directions[(wave-1)%directions.length];
      return pair.map((offset,side)=>point(camp.x+(side===0?-1:1)*8.4,camp.y+offset*4));
    }
    spawnDefenseWave(){
      const trial=this.promotion,index=++trial.defenseWave;
      trial.waveStarted=this.time;trial.respiteUntil=null;trial.reinforced=false;
      this.wave=index;this.events.push("wave");
      for(const [side,entrance] of this.defenseEntrances(index).entries()){
        const defender=trial.defenders[side];
        defender.hp=Math.min(defender.maxHP,defender.hp+(index>1?24:0));
        for(let n=0;n<index+1;n++){
          const {x,y}=trial.point(entrance.x+(side===0?-1:1)*(n%2)*1.25,entrance.y+(n%3-1)*1.55);
          const enemy=this.spawn((n+side+index)%2===0?"timeElf":"timeLizard",0,0,[x,y]);
          enemy.defender=defender;
        }
      }
    }
    spawnDefenseReinforcements(){
      const trial=this.promotion;
      for(const [side,point] of this.defenseEntrances(trial.defenseWave+1).entries()){
        const enemy=this.spawn(side?"timeElf":"timeLizard",0,0,[point.x,point.y]);
        enemy.defender=trial.defenders[side];
      }
    }
    attackWithDefenders(){
      for(const ally of this.promotion.defenders){
        if(ally.attackStart!==undefined&&this.time>=ally.attackStart+.42&&ally.target){
          if(ally.target.hp>0&&separation(ally,ally.target)<=ally.range+.65)this.hurt(ally.target,ally.damage);
          ally.target=null;
        }
        if(this.time<(ally.attackStart??-10)+1.85)continue;
        const enemy=this.enemies.find(enemy=>enemy.hp>0&&separation(ally,enemy)<=ally.range&&this.lineOfSight(ally,enemy));
        if(!enemy)continue;
        ally.target=enemy;ally.attackStart=this.time;
        ally.angle=Math.atan2(enemy.x-ally.x,ally.y-enemy.y);
      }
    }
    promotionTarget(enemy,player){
      const defender=enemy.defender;
      if(!defender||separation(enemy,player)<3.1||enemy.threatUntil>this.time)return null;
      return defender;
    }
    damageDefender(enemy,defender,damage){
      if(enemy.nextDefenderHit>this.time)return;
      enemy.nextDefenderHit=this.time+mapOf(this.area).mob.trial.defender_attack_interval;
      defender.hp=hpValue(defender.hp-damage,defender.maxHP);
      this.fx("ring",defender.x,defender.y,"#ff907e",.38,.9);
      if(!defender.hp){
        this.promotion.fallen=defender.name;
        this.phase="lost";this.events.push("end");
      }
    }
    promotionObjective(){
      const trial=this.promotion;
      if(!trial||!["playing","paused"].includes(this.phase))return null;
      switch(trial.phase){
        case "briefing":return "Nähere dich dem Zeitrad in der Mitte der Kartenhalle.";
        case "roulette":return trial.attempts?"Das Zeitrad ist aufgeladen. Wähle einen Sektor und drehe erneut.":"Wähle einen Sektor und drehe das Zeitrad.";
        case "spin":return "Das Zeitrad dreht sich …";
        case "result":return "Das Rad steht auf "+trial.emblems[trial.spin.result].mark+".";
        case "guards":return "Fehlwurf. Besiege die Kartenwächter, um das Zeitrad aufzuladen.";
        case "joker":return "Besiege den Glücksspielkönig Joker.";
        case "portal":return "Nutze das Zeitportal hinter dem Joker.";
        case "rally":return "Triff Roumen und Elderine an der Waldlichtung.";
        case "defense":return trial.respiteUntil!==null?"Welle geschafft. Die nächsten Angreifer kommen.":"Beschütze Roumen und Elderine. Jeder besiegte Angreifer bringt euch der nächsten Welle näher.";
      }
      return null;
    }
    placeMineWorkers(){
      const {x,y}=this.player;
      this.dungeon.npcs=[-.9,-.3,.3,.9].map(dx=>({
        ...this.nav.point(this.nav.nearest(x+dx,y+4,this.nav.roomCells[0])),
        type:"forasworker",angle:Math.PI,h:1.8,z:0,seed:dx
      }));
    }
    openMineDoor(){
      const state=this.dungeon;
      const duration=this.nav.rooms[state.room].gate?.duration||0;
      this.events.push("mine-door");
      if(duration>0){
        const {rect,exit}=this.nav.rooms[state.room];
        const radius=Math.max(rect[2]-rect[0],rect[3]-rect[1])+6;
        const cells=this.nav.roomCells[state.room].filter(i=>{
          const p=this.nav.point(i);return Math.hypot(p.x-exit[0],p.y-exit[1])<radius;
        });
        const approach=this.nav.point(this.nav.nearest(exit[0],exit[1],cells));
        state.doorMotion={index:state.room,start:this.time,end:this.time+duration,approach};
      }else this.finishMineDoor();
    }
    finishMineDoor(){
      const state=this.dungeon;
      state.opened=state.room+1;state.crossing=true;state.doorMotion=null;
      this.nav.setDoors(state.opened);
      this.routeClock=0;
      this.events.push("mine-door-open");
    }
    updateMine(dt){
      const state=this.dungeon,nav=this.nav,p=this.player,mob=mapOf(this.area).mob;
      const {npcs}=state;
      if(state.room===0){
        if(state.elapsed>=7)state.npcs=[];
        else for(const npc of npcs)nav.move(npc,0,dt*1.6);
      }
      state.followups=state.followups.filter(impact=>{
        if(this.time<impact.at)return true;
        const {id,shape,damage,sweep}=impact;
        if(this.shapeHits(shape,p))this.damagePlayer(damage,false,id==="iceMeteor"?.14:.18,false,this.boss);
        this.mineImpact(id,shape,sweep,impact.visualOnly);
        return false;
      });
      state.hazards=state.hazards.filter(hazard=>{
        if(this.time>=hazard.until)return false;
        if(hazard.kind==="ice"&&this.time>=hazard.next&&this.shapeHits(hazard,p)&&
          this.damagePlayer(mob.icecitra.base_dmg*.58,false,.075,false,this.boss))hazard.next=this.time+1.15;
        if(hazard.kind==="tornado"){
          const goal=hazard.sweep?null:nav.toward(hazard,p);
          const length=goal?separation(hazard,goal):1;
          const vx=goal?(goal.x-hazard.x)/Math.max(.15,length):hazard.dx;
          const vy=goal?(goal.y-hazard.y)/Math.max(.15,length):hazard.dy;
          nav.move(hazard,vx*dt*3.65,vy*dt*3.65,.12);
          if(separation(hazard,p)<hazard.radius&&this.time>=hazard.next&&
            this.damagePlayer(mob.stormcitra.base_dmg*.72,false,.11,false,this.boss))hazard.next=this.time+.68;
        }
        return true;
      });
      if(state.doorMotion){
        if(this.time<state.doorMotion.end)return;
        this.finishMineDoor();
      }
      if(state.crossing){
        if(!nav.insideRoom(nav.rooms[state.room+1],p))return;
        state.room++;state.stage++;state.elapsed=0;state.crossing=false;this.bossSent=false;
        this.wave=state.stage+1;this.spawnClock=0;
        state.awaitingArena=[1,2,4].includes(state.stage);
        this.events.push(state.stage===2?"mine-ramp":"mine-stage");
      }
      if(!nav.insideRoom(nav.rooms[state.room],p))return;
      const {stage}=state;
      const room=nav.rooms[state.room];
      if(state.awaitingArena){
        const [x,y]=room.target;
        const reach=state.stage===2?(room.encounterRadius??21)-5:10;
        if(Math.hypot(p.x-x,p.y-y)>reach||!this.lineOfSight(p,{x,y}))return;
        state.awaitingArena=false;this.events.push("mine-stage");
      }
      const end=mob.wave_scaling[stage].duration;
      state.elapsed=Math.min(end,state.elapsed+dt);
      if(stage===1||stage===4){
        if(!this.bossSent){
          this.startBoss(stage===1?"icecitra":"stormcitra",nav.rooms[state.room].target);
          state.nextAdd=this.time+6;
        }
        if(this.boss?.hp>0&&this.time>=state.nextAdd){
          this.mineReinforcements(stage===4);
        }
        if(stage===1&&!this.boss&&this.bossSent&&!this.enemies.some(e=>e.hp>0))this.openMineDoor();
        return;
      }
      if(state.rescue){this.completeMineRescue();return;}
      if(state.elapsed<end){
        const {spawn}=mob,wave=mob.wave_scaling[stage];
        if(this.spawnClock<=0&&this.enemies.length<spawn.max_enemies){
          this.spawnClock=spawn.interval_start/(wave.spawn_speed_multiplier??1);
          this.spawn("devilwarrior",6,13);
        }
        return;
      }
      if(state.stage===2&&!this.enemies.some(e=>e.hp>0)){
        state.stage=3;state.elapsed=0;this.wave=4;
        this.events.push("mine-stage");
      }else if(!this.enemies.some(e=>e.hp>0)){
        if(state.room===0)this.openMineDoor();
        else{
          const [x,y]=room.target;
          const center=nav.point(nav.nearest(x,y,nav.roomCells[state.room]));
          state.npcs=[{...center,type:"foraschief",angle:0,h:2.2,z:0,seed:0,stationary:true}];
          for(let index=0;index<4;index++){
            const angle=index*Math.PI/2;
            const guard=this.spawn("devilwarrior",0,0,[center.x+Math.cos(angle)*2,center.y+Math.sin(angle)*2]);
            if(guard)guard.mineGuard=true;
          }
          state.rescue=true;
          this.events.push("mine-rescue-start");
        }
      }
    }
    mineObjective(){
      const state=this.dungeon;
      if(this.area!=="mine"||!state||!["playing","paused","upgrade"].includes(this.phase))return null;
      const nav=this.nav,p=this.player;
      const nearestEnemy=enemies=>enemies.reduce((closest,enemy)=>{
        const score=e=>{
          const distance=nav.distance[nav.cell(e.x,e.y)];
          return distance>=0?distance:nav.size+separation(e,p);
        };
        return !closest||score(enemy)<score(closest)?enemy:closest;
      },null);
      if(state.rescue){
        const chief=state.npcs[0];
        const guards=this.enemies.filter(e=>e.mineGuard&&e.hp>0);
        const guard=nearestEnemy(guards);
        return {target:guard||chief,chief,guards,text:guard?`Foras-Häuptling befreien · Bewacher ${4-guards.length}/4`:
          "Geh zum Foras-Häuptling · 4/4"};
      }
      if(state.doorMotion)return {target:state.doorMotion.approach,text:"Tor öffnet sich"};
      const unfinishedFight=state.stage===1&&this.bossSent&&!this.boss;
      const unfinishedWave=(state.stage===0||state.stage===2||state.stage===3)&&
        state.elapsed>=mapOf(this.area).mob.wave_scaling[state.stage].duration;
      if(unfinishedFight||unfinishedWave){
        const remaining=this.enemies.filter(e=>e.hp>0);
        const target=nearestEnemy(remaining);
        if(target)return {target,enemies:remaining,text:`Verbleibende Gegner · ${remaining.length}`};
      }
      if(state.crossing||state.awaitingArena){
        const room=state.room+(state.crossing?1:0);
        const [x,y]=nav.rooms[room].target;
        return {target:{x,y},text:["","Zu Eis-Citra","Zum Foras-Häuptling","Zu Sturm-Citra"][room]};
      }
      return null;
    }
    completeMineRescue(){
      const state=this.dungeon,p=this.player;
      if(this.phase!=="playing"||!state?.rescue||this.enemies.some(e=>e.mineGuard&&e.hp>0))return;
      const chief=state.npcs[0];
      if(!this.nav.insideRoom(this.nav.rooms[state.room],p)||separation(p,chief)>=2.05||!this.lineOfSight(p,chief))return;
      state.npcs=[];state.rescue=false;
      this.events.push("mine-rescue");this.openMineDoor();
    }
    mineReinforcements(storm){
      const state=this.dungeon,boss=this.boss,late=boss.hp<boss.maxHP*.35;
      const count=this.enemies.filter(e=>e!==boss&&e.hp>0).length;
      const cap=storm?(late?15:12):9;
      const groups=storm?["stormmurumuru","stormmurumuru","stormmurumuru","devilwarrior","devilwarrior"]:
        ["icemurumuru","icemurumuru","icemurumuru"];
      for(const type of groups.slice(0,Math.max(0,cap-count)))this.spawn(type,5,11);
      state.nextAdd=this.time+(storm?(late?6:9):(late?9:13));
    }
    mineImpact(id,shape,sweep=false,visualOnly=false){
      const ice=id==="iceMeteor",state=this.dungeon;
      if(shape.type==="cone"){
        const point={x:shape.x+shape.dx*5,y:shape.y+shape.dy*5};
        this.spellEffect(id,"impact",point,{radius:4,ground:true});
      }else this.spellEffect(id,"impact",shape,{radius:Math.min(shape.radius,7),ground:true});
      if(visualOnly)return;
      const kind=ice?"ice":"tornado",limit=ice?5:4;
      if(state.hazards.filter(hazard=>hazard.kind===kind).length>=limit)return;
      state.hazards.push({...shape,radius:ice?shape.radius:1.2,kind,sweep,start:this.time,until:this.time+(ice?5.4:6.2),next:this.time+.25});
    }
    minePattern(boss,cast){
      const {skill,shape}=cast,state=this.dungeon,nav=this.nav,p=this.player;
      const [x,y]=nav.rooms[state.room].target;
      const {pattern,id}=skill;
      const ice=id==="iceMeteor",damage=mapOf(this.area).mob[boss.type].base_dmg*skill.damage;
      const late=boss.hp<boss.maxHP*(ice?.65:.55);
      const schedule=(area,delay=0,{sweep=false,visualOnly=false}={})=>{
        state.followups.push({id,pattern,shape:area,sweep,visualOnly,start:this.time,at:cast.impact+delay,damage});
      };
      if(pattern==="frost"){
        const ring={type:"circle",x,y,radius:late?11.8:10,inner:late?3.35:4.25};
        schedule(ring,0,{visualOnly:true});
        if(late)schedule({...ring,radius:ring.inner,inner:0},1.6,{visualOnly:true});
      }else if(pattern==="sectors"){
        const heading=Math.atan2(p.y-y,p.x-x);
        for(const [turn,delay] of [[0,0],[Math.PI/2,1.05],...(late?[[Math.PI,2.1]]:[])]){
          for(const reverse of [0,Math.PI]){
            const angle=heading+turn+reverse;
            schedule({type:"cone",x,y,dx:Math.cos(angle),dy:Math.sin(angle),radius:21,spread:late?.70:.63},
              delay,{visualOnly:true});
          }
        }
      }else{
        const target=(tx,ty)=>nav.point(nav.nearest(tx,ty,nav.roomCells[state.room]));
        const vx=p.move?p.dx:shape.dx,vy=p.move?p.dy:shape.dy;
        const lead=target(p.x+vx*4.9,p.y+vy*4.9);
        if(ice){
          schedule({...shape,...lead,radius:3.2},.48);
          if(late){
            const flank=target(p.x-vy*4,p.y+vx*4);
            schedule({...shape,...flank,radius:2.9},.96);
          }
        }else{
          const start=target(lead.x-vx*3,lead.y-vy*3);
          schedule({...shape,...start,dx:vx,dy:vy,radius:2.8},.50,{sweep:true});
          if(late){
            const side=target(lead.x-vy*5,lead.y+vx*5);
            schedule({...shape,...side,dx:vy,dy:-vx,radius:2.7},.95,{sweep:true});
          }
        }
      }
    }
    updateDungeon(dt){
      const state=this.dungeon,nav=this.nav,rooms=nav.rooms,p=this.player;
      const room=rooms[state.room],waves=mapOf(this.area).mob.wave_scaling;
      if(state.crossing){
        if(nav.insideRoom(rooms[state.room+1],p)){
          state.room++;state.elapsed=0;state.crossing=false;
          this.wave=state.room+1;this.events.push("wave");
        }
      }else if(nav.insideRoom(room,p)){
        state.elapsed=Math.min(waves[state.room].duration,state.elapsed+dt);
        if(state.elapsed>=waves[state.room].duration&&state.room<rooms.length-1&&!this.enemies.some(e=>e.hp>0)){
          state.crossing=true;state.cleared.push(this.time);
          nav.setDoors(state.room+1);this.routeClock=0;this.events.push("door");
          if(state.room===rooms.length-2){
            this.spawn("skelwarrior",0,0,[73,108.75]);
            this.spawn("skelarcher",0,0,[55,96]);
          }
        }
      }
      const onFinalPassage=state.room===rooms.length-2&&state.crossing&&!nav.insideRoom(room,p);
      state.darkness=clamp(state.darkness+dt*(onFinalPassage?1.4:-1.1),0,1);
      for(let i=0;i<state.cleared.length;i++){
        if(!nav.insideRoom(rooms[i],p))continue;
        const edge=this.fogDistance(i,p.x,p.y);
        if(edge<=0){
          state.poisonDamage+=dt*p.maxHP*.16;
          const damage=Math.floor(state.poisonDamage);
          state.poisonDamage-=damage;p.hp=Math.max(0,p.hp-damage);
          if(!p.hp){this.phase="lost";this.events.push("end");}
        }
      }
    }
    fogDistance(index,x,y){
      const [left,bottom,right,top]=this.nav.rooms[index].bounds;
      const depth=Math.max(0,this.time-this.dungeon.cleared[index]-.8)*1.35;
      return Math.min(x-left,right-x,y-bottom,top-y)-depth;
    }
    combatTime(){
      if(this.promotion){
        const {defenseWave,waveStarted}=this.promotion;
        if(!defenseWave)return 0;
        const waves=mapOf(this.area).mob.wave_scaling;
        const offset=waves.slice(0,defenseWave-1).reduce((time,wave)=>time+wave.duration,0);
        return offset+Math.min(this.time-waveStarted,waves[defenseWave-1].duration-.001);
      }
      if(!this.dungeon&&!this.bossOnly)return this.time;
      const waves=mapOf(this.area).mob.wave_scaling;
      if(!this.dungeon)return waves.reduce((time,wave)=>time+wave.duration,0)+this.time;
      return waves.slice(0,this.dungeon.stage??this.dungeon.room).reduce((t,w)=>t+w.duration,0)+this.dungeon.elapsed;
    }
    waveProgress(){
      const progress=waveAt(this.area,this.combatTime());
      if(this.promotion){
        progress.index=this.promotion.defenseWave;
        progress.secondsLeft=this.promotion.respiteUntil==null?null:Math.max(0,this.promotion.respiteUntil-this.time);
      }
      if(this.dungeon){
        const room=this.dungeon.stage??this.dungeon.room;
        progress.index=room+1;
        progress.secondsLeft=Math.max(0,mapOf(this.area).mob.wave_scaling[room].duration-this.dungeon.elapsed);
      }
      return progress;
    }
    lootModifier(){return waveAt(this.area,this.combatTime()).loot;}
    pause(){if(this.phase==="playing")this.phase="paused";else if(this.phase==="paused")this.phase="playing";}
    dash(){
      const p=this.player;
      if(this.phase!=="playing"||p.dash>0)return;
      p.dash=p.dashMax;p.dashTime=balance().player.movement.dash_duration;p.inv=Math.max(balance().player.movement.dash_invulnerability,p.inv);
      this.fx("ring",p.x,p.y,"#89e8e8",.35,1.5);this.events.push("dash");
    }
    fx(type,x,y,color,life,size=1){this.effects.push({type,x,y,color,life,max:life,size});}
    spawn(type,near=9,far=17,position=null){
      const nav=this.nav,p=this.player,stats=mobOf(this.area,type);
      let choice=position?nav.nearest(...position):-1,best=-1;
      let cells=this.dungeon?nav.roomCells[this.dungeon.room]:nav.walkable;
      if(this.area==="mine"&&this.dungeon){
        const room=nav.rooms[this.dungeon.room],radius=room.encounterRadius;
        if(radius)cells=(room.encounterCells??=cells.filter(i=>{
          const p=nav.point(i);return Math.hypot(p.x-room.target[0],p.y-room.target[1])<=radius;
        }));
      }
      for(let j=0;!position&&j<130;j++){
        const i=cells[Math.floor(this.random()*cells.length)],dist=nav.distance[i]*nav.step;
        if(dist<near||dist>far*2)continue;
        const pt=nav.point(i),range=Math.hypot(pt.x-p.x,pt.y-p.y);
        if(range<near*.65||range>far)continue;
        const score=1/(1+Math.abs(range-(near+far)/2));
        if(score>best){choice=i;best=score;} if(j>12&&choice>=0)break;
      }
      // Random sampling can miss a valid cell on large maps. Fall back to the
      // reachable cells so initial groups do not randomly lose an enemy.
      if(choice<0&&!position)for(const i of cells){
        const dist=nav.distance[i]*nav.step;if(dist<near||dist>far*2)continue;
        const pt=nav.point(i),range=Math.hypot(pt.x-p.x,pt.y-p.y);
        if(range>=near*.65&&range<=far){choice=i;break;}
      }
      if(choice<0)return null;
      const wave=waveAt(this.area,this.combatTime());
      const boss=type===mapOf(this.area).mob.spawn.boss||(this.area==="mine"&&type==="icecitra");
      const strength=boss?1:wave.hp,damageStrength=boss?1:wave.dmg;
      const e={...nav.point(choice),type,hp:Math.max(1,Math.round(stats.base_hp*strength)),maxHP:Math.max(1,Math.round(stats.base_hp*strength)),strength:damageStrength,angle:0,hit:0,
        seed:this.random()*10,id:++this.nextId};
      this.enemies.push(e);return e;
    }
    damagePlayer(damage,unavoidable=false,minimumFraction=0,rangedHit=false,attacker=null){
      const p=this.player,config=balance().player;
      if(!unavoidable&&p.inv>0)return false;
      if(!unavoidable&&p.hunter_dodge&&this.random()<p.hunter_dodge){p.inv=config.dodge_invulnerability;return false;}
      const blessing=p.cleric_blessingUntil>this.time?1-config.skills.cleric.blessing.defense_bonus:1;
      const mental=rangedHit&&p.cleric_mentalUntil>this.time?1-config.skills.cleric.mental.defense_bonus:1;
      const mitigated=damage*blessing*mental*100/(100+(p.defense||0)*config.defense_coefficient);
      p.hp=hpValue(p.hp-Math.max(1,mitigated,Math.ceil(p.maxHP*minimumFraction)),p.maxHP);
      p.inv=config.invulnerability;
      this.events.push("hurt");
      this.fx("ring",p.x,p.y,"#ff907e",.4,1.2);
      if(!p.hp){this.phase="lost";this.events.push("end");}
      else if(attacker?.hp>0&&p.cleric_mentalUntil>this.time){
        const skill=config.skills.cleric.mental;
        const thorns=this.skillDamage(skill,p.cleric_mental)+(p.defense||0)*skill.defense_modifier;
        if(this.hit(attacker,thorns,false,"cleric_mental"))this.effects.push({type:"thorns",x:p.x,y:p.y,toX:attacker.x,toY:attacker.y,target:attacker,angle:attacker.angle||0,life:.56,max:.56});
      }
      return true;
    }
    clearDistance(from,dx,dy,length){
      // Check even the last partial step and use the enemy's navigation radius.
      const steps=Math.max(1,Math.ceil(length/Math.min(.3,this.nav.step/2)));
      for(let n=1;n<=steps;n++){
        const d=length*n/steps;
        if(!this.nav.fits(from.x+dx*d,from.y+dy*d,.085))return length*(n-1)/steps;
      }
      return length;
    }
    stun(actor,duration){
      if(actor.hp<=0||duration<=0)return;
      if(!(actor.stunnedUntil>this.time))actor.stunnedSince=this.time;
      actor.stunnedUntil=Math.max(actor.stunnedUntil||0,this.time+duration);
    }
    startBoss(type,position=null){
      this.boss=this.spawn(type,6,12,position)||this.spawn(type,0,0,[this.player.x,this.player.y]);
      const boss=this.boss;
      if(type==="icecitra")boss.lootEncounter="mine_first";
      if(type==="stormcitra")boss.lootEncounter="mine_final";
      if(boss.lootEncounter){
        this.dungeon.followups.length=0;
        this.dungeon.hazards.length=0;
      }
      if(type==="mirror")boss.classId=this.classId;
      if(type==="goblinking"){boss.banners=[];boss.echoImpacts=[];}
      boss.skills=bossSkills[type];
      boss.skillIndex=0;
      if(boss.skills)boss.nextCast=this.time+boss.skills[0].wait;
      this.bossSent=true;
      this.events.push("boss");
    }
    announceBossSkill(boss,skill){
      if(skill.id==="mirrorEcho"){
        const fallback={hunter:'hunter_power',mage:'fire',fighter:'fighter_triple',cleric:'cleric_wield'}[this.classId];
        skill={...skill,...mirrorAttacks[this.classId][this.lastEcho?.id||fallback]};
      }
      const target=boss.type==="mirror"&&this.lastEcho?this.lastEcho:this.player;
      const vx=target.x-boss.x,vy=target.y-boss.y,dist=Math.hypot(vx,vy);
      const dx=dist?vx/dist:Math.sin(boss.angle),dy=dist?vy/dist:-Math.cos(boss.angle);
      boss.angle=Math.atan2(dx,-dy);
      const cast={skill,start:this.time,impact:this.time+skill.windup,end:this.time+skill.windup+.48};
      if(skill.shape){
        const {x,y}=boss;
        cast.shape={type:skill.shape,x,y,dx,dy,radius:skill.radius,inner:skill.inner,spread:skill.spread,width:skill.width};
        if(skill.range){
          const range=this.clearDistance(boss,dx,dy,Math.min(dist,skill.range));
          cast.shape.x+=dx*range;
          cast.shape.y+=dy*range;
        }
        if(skill.length){
          cast.shape.length=this.clearDistance(boss,dx,dy,skill.length);
        }
      }
      if(skill.id==="iceMeteor")this.spellEffect(skill.id,"cast",boss,{angle:boss.angle});
      if(skill.pattern)this.minePattern(boss,cast);
      if(skill.id==="maraMirror")cast.maraClue=mirrorColors[Math.floor(this.random()*mirrorColors.length)];
      if(skill.id==="zombieDrain"){
        cast.cover=this.findDrainCover(boss);
        if(cast.cover){
          cast.coverLead=1;
          cast.start+=cast.coverLead;
          cast.impact+=cast.coverLead;
          cast.end+=cast.coverLead;
        }
      }
      if(skill.id==="zombieLights")cast.lightSpawns=this.findLightSpawns(boss);
      if(skill.id==="torturerChain"&&!boss.gates?.length)this.raiseGates(boss);
      boss.cast=cast;
    }
    lineOfSight(from,to){
      const distance=separation(from,to);
      return !distance||this.clearDistance(from,(to.x-from.x)/distance,(to.y-from.y)/distance,distance)>=distance;
    }
    shapeHits(shape,target){
      return shape&&inBossShape(shape,target)&&this.lineOfSight(shape,target);
    }
    gateBetween(from,to){
      return this.boss?.gates?.find(gate=>{
        let enter=0,exit=1;
        for(const axis of ["x","y"]){
          const half=(axis==="x")===gate.horizontal?gate.half+.16:.38;
          const start=from[axis]-gate[axis],distance=to[axis]-from[axis];
          if(Math.abs(distance)<1e-8){
            if(Math.abs(start)>=half)return false;
            continue;
          }
          const a=(-half-start)/distance,b=(half-start)/distance;
          enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
          if(enter>=exit)return false;
        }
        return true;
      });
    }
    gateAllows(gates,x,y){
      return !gates?.some(gate=>{
        const dx=Math.abs(x-gate.x),dy=Math.abs(y-gate.y);
        return gate.horizontal?dy<.38&&dx<gate.half+.16:dx<.38&&dy<gate.half+.16;
      });
    }
    movePlayer(dx,dy){
      const boss=this.boss,puzzle=boss?.maraPuzzle,gates=boss?.gates;
      const grave=boss?.drain?.cover||(!boss?.cast?.resolved&&boss?.cast?.cover);
      if(!puzzle&&!gates?.length&&!grave){
        this.nav.move(this.player,dx,dy);
        return;
      }
      this.nav.move(this.player,dx,dy,.16,(x,y)=>{
        if(puzzle){
          const px=x-puzzle.center.x,py=y-puzzle.center.y;
          if(!puzzle.directions.some(({dx,dy,length,width})=>{
            const along=px*dx+py*dy,across=px*dy-py*dx;
            return along>=-width&&along<=length&&Math.abs(across)<=width;
          }))return false;
        }
        return this.gateAllows(gates,x,y)&&(!grave||Math.hypot(x-grave.x,y-grave.y)>grave.radius+.14);
      });
    }
    nearbyCenters(point){
      const points=[{x:point.x,y:point.y}];
      for(const radius of [2,4,6,9])for(let i=0;i<8;i++){
        const angle=i*Math.PI/4;
        const x=point.x+Math.cos(angle)*radius,y=point.y+Math.sin(angle)*radius;
        if(this.nav.fits(x,y,.6))points.push({x,y});
      }
      return points;
    }
    startMaraPuzzle(boss,clue){
      for(const scale of [1,.75]){
        const distance=3.35*scale,width=1.3*scale;
        for(const center of this.nearbyCenters(this.player)){
          if(separation(this.player,center)>4.1||!this.nav.fits(center.x,center.y,width)||!this.lineOfSight(this.player,center))continue;
          for(let offset=0;offset<Math.PI/2;offset+=Math.PI/8){
            const directions=mirrorColors.map((_,i)=>{
              const angle=offset+i*Math.PI/2;
              return {dx:Math.cos(angle),dy:Math.sin(angle),length:distance+.46,width};
            });
            if(!directions.every(({dx,dy,length})=>[-.65,0,.65].every(side=>{
              const edge={x:center.x+dy*width*side,y:center.y-dx*width*side};
              return this.nav.fits(edge.x,edge.y,.23)&&this.clearDistance(edge,dx,dy,length)>=length;
            })))continue;
            const order=[...mirrorColors];
            for(let i=order.length-1;i>0;i--){
              const j=Math.min(i,Math.floor(this.random()*(i+1)));
              [order[i],order[j]]=[order[j],order[i]];
            }
            const copies=directions.map(({dx,dy},i)=>({
              ...order[i],x:center.x+dx*distance,y:center.y+dy*distance,angle:Math.atan2(-dx,dy)
            }));
            boss.maraPuzzle={center,directions,copies,correct:order.indexOf(clue),until:this.time+6};
            this.player.dashTime=0;
            Object.assign(this.player,center);
            return;
          }
        }
      }
      // A cramped approach can postpone a round. Leave movement open and retry
      // once Mara and the player have reached a patch with four usable routes.
      boss.retryPuzzle=true;
    }
    findDrainCover(boss){
      const p=this.player;
      const spots=this.nearbyCenters(p).filter(point=>separation(point,p)>=1.9);
      spots.sort((a,b)=>Math.abs(separation(a,p)-4)-Math.abs(separation(b,p)-4));
      for(const cover of spots){
        const length=separation(cover,boss);
        if(length<1.6||length>7.6||!this.lineOfSight(p,cover))continue;
        const dx=(cover.x-boss.x)/length,dy=(cover.y-boss.y)/length;
        if(!this.nav.fits(cover.x+dx*1.35,cover.y+dy*1.35,.6))continue;
        if(!this.nav.fits(cover.x-dy*.95,cover.y+dx*.95,.28)&&!this.nav.fits(cover.x+dy*.95,cover.y-dx*.95,.28))continue;
        return {...cover,radius:.62};
      }
      return null;
    }
    findLightSpawns(boss){
      const points=[];
      for(let i=0;i<12&&points.length<2;i++){
        const angle=boss.angle+i*Math.PI/6,dx=Math.cos(angle),dy=Math.sin(angle);
        const length=this.clearDistance(boss,dx,dy,5.2);
        const light={x:boss.x+dx*length,y:boss.y+dy*length};
        if(length<2.1||separation(light,this.player)<1.2||points.some(point=>separation(point,light)<2.7))continue;
        points.push(light);
      }
      return points;
    }
    blockedByGrave(from,to,grave){
      if(!grave)return false;
      const dx=to.x-from.x,dy=to.y-from.y,squared=dx*dx+dy*dy;
      if(!squared)return false;
      const progress=((grave.x-from.x)*dx+(grave.y-from.y)*dy)/squared;
      return progress>0&&progress<1&&Math.hypot(grave.x-from.x-dx*progress,grave.y-from.y-dy*progress)<grave.radius;
    }
    raiseGates(boss){
      for(const center of this.nearbyCenters(this.player))for(const horizontal of [false,true]){
        const gates=[-2.8,2.8].map(side=>({
          x:center.x+(horizontal?0:side),y:center.y+(horizontal?side:0),half:3.3,horizontal
        }));
        if(!gates.every(gate=>[-4.45,-1.7,0,1.7,4.45].every(offset=>
          this.nav.fits(gate.x+(horizontal?offset:0),gate.y+(horizontal?0:offset),.48)
        )))continue;
        if(![boss,this.player].every(actor=>this.gateAllows(gates,actor.x,actor.y)))continue;
        boss.gates=gates;
        return;
      }
    }
    resolveBossSkill(boss,cast,stats){
      const {skill,shape}=cast,p=this.player;
      switch(skill.id){
        case "slimeWave":
        case "goblinQuake":
          this.spellEffect(skill.id,"impact",shape,{radius:shape.radius,ground:true});
          if(skill.id==="goblinQuake")boss.banners.forEach((banner,index)=>{
            const delay=1.25+index*.45;
            boss.echoImpacts.push({banner,shape:{...shape,x:banner.x,y:banner.y},at:this.time+delay,damage:stats.base_dmg});
          });
          break;
        case "maraSlash":
          this.spellEffect(skill.id,"impact",boss,{angle:boss.angle,ground:true});
          break;
        case "maraMirror":
          this.startMaraPuzzle(boss,cast.maraClue);
          break;
        case "zombieDrain":
          boss.drain={cover:cast.cover,until:this.time+3.1,next:this.time+.3,power:boss.drainPower||0};
          boss.drainPower=0;
          break;
        case "zombieLights":
          boss.lights=cast.lightSpawns.map(point=>({...point,born:this.time}));
          break;
        case "goblinBanner": {
          const points=this.nearbyCenters(p).filter(point=>separation(point,p)>=2&&separation(point,boss)>=2
            &&this.lineOfSight(p,point)&&boss.banners.every(banner=>separation(point,banner)>=2.6));
          points.sort((a,b)=>Math.abs(separation(a,boss)-4.5)-Math.abs(separation(b,boss)-4.5));
          if(points.length)boss.banners.push({...points[0],clearProgress:0});
          break;
        }
        case "iceTail":
        case "stormTail":
          this.spellEffect(skill.id,"impact",boss,{angle:boss.angle});
          break;
        case "iceMeteor":
        case "stormCast":
          if(shape)this.mineImpact(skill.id,shape);
          break;
        case "torturerChain":
          this.spellEffect(skill.id,"impact",boss,{angle:boss.angle,ground:true});
          if(this.shapeHits(shape,p)&&!this.gateBetween(boss,p))boss.pullUntil=this.time+.35;
          break;
        case "torturerBlow": {
          this.spellEffect(skill.id,"impact",boss,{angle:boss.angle,ground:true});
          const gate=boss.gates?.find(candidate=>this.shapeHits(shape,candidate));
          if(gate){
            boss.gates=boss.gates.filter(candidate=>candidate!==gate);
            this.stun(boss,2.3);
            this.fx("burst",gate.x,gate.y,"#ffc673",.75,2);
          }
          break;
        }
        default:
          if(boss.type==="mirror"){
            const point=shape.type==="circle"?shape:{x:shape.x+shape.dx*2,y:shape.y+shape.dy*2};
            this.spellEffect(skill.id,"impact",point,{radius:shape.radius,angle:boss.angle});
          }
      }
    }
    updateBossObjects(boss,stats,dt){
      const p=this.player,puzzle=boss.maraPuzzle;
      if(puzzle){
        const picked=puzzle.copies.findIndex(copy=>separation(copy,p)<.78);
        if(picked>=0||this.time>=puzzle.until){
          boss.maraPuzzle=null;
          const correct=picked===puzzle.correct;
          boss.cast=null;
          boss.skillIndex=0;
          boss.nextCast=this.time+(correct?3.5:2.5);
          if(correct){
            this.stun(boss,2.2);
            this.fx("burst",puzzle.center.x,puzzle.center.y,puzzle.copies[puzzle.correct].color,.75,2.4);
          }else this.damagePlayer(stats.base_dmg*.65,true,0,false,boss);
        }
      }
      if(boss.drain){
        const drain=boss.drain;
        if(this.time>=drain.until||separation(boss,p)>8.8||this.blockedByGrave(boss,p,drain.cover)||!this.lineOfSight(boss,p)){
          boss.drain=null;
        }else if(this.time>=drain.next){
          drain.next+=1;
          if(this.damagePlayer(stats.base_dmg*(.33+.10*drain.power),false,0,false,boss)&&boss.hp>0){
            boss.hp=hpValue(boss.hp+boss.maxHP*(.013+.007*drain.power),boss.maxHP);
          }
        }
      }
      if(boss.lights?.length){
        boss.lights=boss.lights.filter(light=>{
          if(separation(light,p)<.75){
            this.fx("burst",light.x,light.y,"#a3ffbd",.5,1.1);return false;
          }
          const length=separation(light,boss);
          if(length<.62){
            boss.drainPower=Math.min(2,(boss.drainPower||0)+1);return false;
          }
          const step=Math.min(length,dt*1.65);
          light.x+=(boss.x-light.x)/length*step;
          light.y+=(boss.y-light.y)/length*step;
          return true;
        });
      }
      if(boss.banners?.length)boss.banners=boss.banners.filter(banner=>{
        banner.clearProgress=separation(banner,p)<1.15?Math.min(1,banner.clearProgress+dt/1.25):0;
        if(banner.clearProgress<1)return true;
        this.fx("burst",banner.x,banner.y,"#f1bb6f",.55,1.5);
        return false;
      });
      if(boss.echoImpacts?.length)boss.echoImpacts=boss.echoImpacts.filter(echo=>{
        if(echo.banner.clearProgress>=1)return false;
        if(this.time<echo.at)return true;
        const {shape,damage}=echo;
        this.spellEffect("goblinQuake","impact",shape,{radius:shape.radius,ground:true});
        if(this.shapeHits(shape,p))this.damagePlayer(damage,false,0,false,boss);
        return false;
      });
      if(boss.pullUntil>this.time){
        const distance=separation(boss,p);
        if(distance>.85){
          const step=Math.min(dt*5.5,distance-.85);
          this.movePlayer((boss.x-p.x)/distance*step,(boss.y-p.y)/distance*step);
        }
      }
    }
    updateBoss(boss,stats,dt){
      if(!boss.skills)return false;
      this.updateBossObjects(boss,stats,dt);
      if(this.phase!=="playing"||boss.maraPuzzle||boss.stunnedUntil>this.time)return true;
      const cast=boss.cast;
      if(boss.drain&&(!cast||this.time>=cast.end))return true;
      if(cast){
        if(!cast.resolved&&this.time>=cast.impact){
          cast.resolved=true;
          const {skill,shape}=cast,p=this.player;
          if(shape&&!skill.leap&&skill.id!=="torturerChain"&&this.shapeHits(shape,p)&&!this.gateBetween(boss,p)){
            const mineDamage=boss.type==="stormcitra"?.18:boss.type==="icecitra"?.14:0;
            this.damagePlayer(stats.base_dmg*skill.damage,false,mineDamage,false,boss);
            if(boss.hp<=0||this.phase!=="playing")return true;
          }
          this.resolveBossSkill(boss,cast,stats);
          if(this.phase!=="playing"||boss.maraPuzzle)return true;
        }
        if(cast.resolved&&cast.skill.leap){
          const {shape,skill}=cast,t=clamp((this.time-cast.impact)/(cast.end-cast.impact),0,1);
          const distance=shape.length*t;
          const previous=cast.traveled||0;
          const lane={...shape,x:shape.x+shape.dx*previous,y:shape.y+shape.dy*previous,length:distance-previous};
          if(!cast.playerHit&&inBossShape(lane,this.player)){
            cast.playerHit=true;
            this.damagePlayer(stats.base_dmg*skill.damage,false,0,false,boss);
          }
          boss.x=shape.x+shape.dx*distance;
          boss.y=shape.y+shape.dy*distance;
          cast.traveled=distance;
        }
        if(this.time<cast.end)return true;
        boss.cast=null;
        boss.skillIndex=boss.retryPuzzle?1:(boss.skillIndex+1)%boss.skills.length;
        boss.retryPuzzle=false;
        const pace=boss.type==="stormcitra"&&boss.hp<boss.maxHP*.35?.62:1;
        boss.nextCast=cast.end+boss.skills[boss.skillIndex].wait*pace;
      }
      if(this.time>=boss.nextCast){
        this.announceBossSkill(boss,boss.skills[boss.skillIndex]);
        return true;
      }
      return false;
    }
    bossTimer(){
      const boss=this.boss;
      if(!boss?.skills||boss.hp<=0||this.phase==="won"||this.phase==="lost")return null;
      if(boss.maraPuzzle)return {skill:bossSkills.mara[1],phase:"choice",remaining:Math.max(0,boss.maraPuzzle.until-this.time),total:6};
      if(boss.drain)return {skill:bossSkills.zombieking[0],phase:"channel",remaining:Math.max(0,boss.drain.until-this.time),total:3.1};
      const cast=boss.cast;
      if(cast?.coverLead&&this.time<cast.start)return {skill:cast.skill,phase:"prepare",remaining:cast.start-this.time,total:cast.coverLead};
      if(this.area==="mine"&&(!cast||cast.resolved)){
        const upcoming=this.dungeon.followups.find(impact=>impact.at>this.time&&impact.at-this.time<=1.55);
        if(upcoming){
          const skill=boss.skills.find(candidate=>candidate.pattern===upcoming.pattern);
          return {skill,phase:"warning",remaining:upcoming.at-this.time,total:1.55};
        }
      }
      if(cast)return {skill:cast.skill, phase:cast.resolved?"impact":"warning",
        remaining:Math.max(0,cast.impact-this.time), total:cast.skill.windup};
      const skill=boss.skills[boss.skillIndex];
      return {skill,phase:"next",remaining:Math.max(0,boss.nextCast-this.time),total:skill.wait};
    }
    criticalChance(arrow=false){
      const forge=typeof module!=="undefined"?require("./forge.js"):window.FiestaForge;
      const base=balance().player.critical.base_chance+forge.weaponCritBonus(this.weaponId);
      if(!arrow||!(this.player.hunter_aimUntil>this.time))return base;
      const skill=balance().player.skills.hunter;
      return Math.min(1,base+Math.min(skill.critical_max,skill.critical_chance+skill.critical_rank*(this.player.hunter_aim-1)));
    }
    resetDamageMeter(){this.damageMeter={startedAt:this.time,totals:{}};}
    setLightningPulse(enemy,damage){
      if(!this.jewelry.lightningPulse||enemy.hp<=0)return;
      const set=balance().jewelry.lightning_set;
      enemy.lightningPulse={nextAt:this.time+set.pulse_interval,expiresAt:this.time+set.pulse_duration,damage:damage*set.pulse_damage_modifier};
    }
    hit(e,baseDamage,arrow=false,source=null,from=this.player,share=null){
      if(e.hp<=0||baseDamage<=0||e.maraPuzzle||this.gateBetween(from,e))return false;
      const critical=share?.critical??(this.random()<this.criticalChance(arrow));
      const time=share?.time??this.time;
      const blessing=this.player.cleric_blessingUntil>time?1+balance().player.skills.cleric.blessing.damage_bonus:1;
      const exposure=e.fighter_exposedUntil>time?1+balance().player.skills.fighter.red.damage_bonus:1;
      let damage=Math.max(0,Math.round(baseDamage*blessing*exposure*(1+this.jewelry.damage/100)*(1+this.scrolls.damage/100)*(critical?balance().player.critical.multiplier:1)));
      if(share){
        // Round the accrued share of full-strength integer hits. Four equal exposures
        // sum exactly to the former two-second hit, including very small crits.
        share.critical=critical;share.accrued+=damage;
        const total=Math.round(share.accrued/share.divisor);
        damage=total-share.applied;share.applied=total;
        if(!damage)return false;
      }
      if(source)this.damageMeter.totals[source]=(this.damageMeter.totals[source]||0)+damage;
      const life=critical?.95:.8;
      const rows=e.damageRows??=[];
      const free=rows.findIndex(expires=>expires<=this.time);
      const lane=free<0?rows.length:free;
      rows[lane]=this.time+life;
      this.effects.push({type:"damage",x:e.x,y:e.y,height:creatures[e.type].size+(e.type==="bat"?.68:0),
        amount:damage,critical,lane,life,max:life});
      if(e.defender)e.threatUntil=this.time+3;
      this.hurt(e,damage);
      return true;
    }
    hurt(e,damage){
      if(e.hp<=0||e.maraPuzzle)return;
      e.hp=hpValue(e.hp-damage,e.maxHP);e.hit=.14;
      if(e.hp>0)return;
      this.enemyShots=this.enemyShots.filter(shot=>shot.owner!==e);
      this.fx("burst",e.x,e.y,creatures[e.type].color,.40,1.2);
      this.kills++;
      const final=e.type===mapOf(this.area).mob.spawn.boss, boss=final||e===this.boss;
      if(!this.bossOnly){
        this.dropLoot(e,boss);
        this.dropCurrency(e,boss);
        if(e.lootEncounter)this.onEncounterReward?.(this,e.lootEncounter);
      }
      if(this.area==="mine"&&boss){this.dungeon.hazards=[];this.dungeon.followups=[];}
      if(e.type==="icecitra"&&this.area==="mine")this.boss=null;
      if(e.mineGuard)this.completeMineRescue();
      if(final){
        if(this.promotion){
          this.promotion.phase="portal";this.promotion.portalOpened=this.time;this.boss=null;
          this.events.push("promotion-portal");
          return;
        }
        if(this.area==="mine"){
          const {x,y}=this.player;
          this.dungeon.npcs=[{type:"foraschief",x,y:y+2,angle:0,h:2.2,z:0,seed:0,stationary:true}];
          this.events.push("mine-finish");
        }
        this.phase="won";this.events.push("end");
      }
    }
    dropCurrency(enemy,boss){
      if(!this.onCurrencyPickup)return;
      const id=hub.roll(this.currencyRandom,boss);
      if(!id)return;
      if(boss)this.onCurrencyPickup(id);
      else this.gems.push({x:enemy.x+.55,y:enemy.y+.35,currency:id,age:0});
    }
    dropLoot(e,boss){
      const loot=mapOf(this.area).loot,wave=waveAt(this.area,this.combatTime());
      for(const [group,settings] of Object.entries(loot._groups||{})){
        const candidates=Object.entries(loot).filter(([id,item])=>item.group===group&&(!item.boss_only||boss)&&this.time>=(item.available_after||0)&&(!item.class||item.class===this.classId)&&this.canDropGrouped?.(id,item)!==false);
        const total=candidates.reduce((sum,[,item])=>sum+(item.base_chance??1),0);
        if(!total||this.random()>=settings.base_chance*wave.loot)continue;
        let roll=this.random()*total,chosen=candidates[candidates.length-1];for(const entry of candidates){roll-=entry[1].base_chance??1;if(roll<0){chosen=entry;break;}}
        const [id,item]=chosen;
        if(item.category==='material'){if(boss)this.collectMaterial(id,item.tier);else this.gems.push({x:e.x+.25,y:e.y+.18,material:id,tier:item.tier||1,age:0});}
        else if(item.category==='armor'){if(boss)this.onArmor?.(id);else this.gems.push({x:e.x-.3,y:e.y+.2,armor:id,age:0});}
        else if(item.category==='pet'){if(boss)this.petSystem?.collect(this,{pet:id});else this.gems.push({x:e.x-.25,y:e.y+.18,pet:id,age:0});}
        else if(item.category==='weapon'){if(boss)this.onWeaponPickup?.(id);else this.gems.push({x:e.x+.35,y:e.y-.2,weapon:id,age:0});}
      }
      if(boss){
        this.onBossReward?.(this,e);
        for(const [id,item] of Object.entries(loot))if(item.category==="material"&&!item.group&&item.boss_only&&this.time>=(item.available_after||0)&&this.random()<item.base_chance)this.collectMaterial(id,item.tier);
        return;
      }
      const experience=mapOf(this.area).loot.experience;
      if(experience&&!experience.boss_only&&(experience.base_chance>=1||this.random()<experience.base_chance*waveAt(this.area,this.combatTime()).loot))this.gems.push({x:e.x,y:e.y,value:Math.ceil(mobOf(this.area,e.type).xp*mapOf(this.area).mob.xp_multiplier),age:0});
      this.onWeaponDrop?.(this,e,wave.loot);
    }
    collectMaterial(id,tier=1){
      let bag=this.materials;
      if(tier>1){
        bag.byTier??={};
        bag=bag.byTier[tier]??={};
      }
      bag[id]=(bag[id]||0)+1;
    }
    levelUp(){
      if(this.level>=Object.keys(balance().character).length)return;
      this.xp-=this.need;this.level++;this.need=balance().character[this.level].xp_needed;
      const max=maxHealth(this.level,this.classId,this.jewelry.hp+this.scrolls.hp);this.player.hp=hpValue(this.player.hp+max-this.player.maxHP,max);this.player.maxHP=max;
      this.phase="upgrade";
      const options=(this.classId==="hunter"?hunterUpgrades:meleeUpgrades[this.classId]||upgrades).filter(u=>(this.ranks[u.id]||0)<u.max);
      if(!options.length){this.xp=0;this.phase="playing";return;}
      this.choices=[];
      while(this.choices.length<3 && options.length)this.choices.push(options.splice(Math.floor(this.random()*options.length),1)[0]);
      this.events.push("level");
    }
    choose(i){
      const u=this.choices[i];if(this.phase!=="upgrade"||!u)return;
      u.apply(this.player);this.ranks[u.id]=(this.ranks[u.id]||0)+1;this.choices=[];
      this.phase="playing";this.player.inv=Math.max(balance().player.upgrade_invulnerability,this.player.inv);
      if((this.level<Object.keys(balance().character).length)&&this.xp>=this.need)this.levelUp();
    }
    spellEffect(kind,stage,point,extra={}){
      // The poison impact lasts 3.33 s. Playback uses its authored duration.
      this.effects.push({type:"spell",kind,stage,x:point.x,y:point.y,start:this.time,life:4,...extra});
    }
    animateCast(kind,target,delay=0){
      const p=this.player, previous=p.cast;
      if(mirrorAttacks[this.classId]?.[kind])this.lastEcho={id:kind,x:p.x,y:p.y};
      if(kind==="hunter_arrow" && previous && this.time<previous.start+previous.duration)return;
      if(kind==='melee_basic' && previous && this.time<previous.start+(previous.duration||0))return;
      const angle=target?Math.atan2(target.x-p.x,p.y-target.y):p.angle;
      const cue={delay,angle};
      if(kind==="fighter_triple")cue.height=.09;
      // Native AE00433 is a stationary chest-to-chest burst. AE00379 stays on the opponent.
      if(kind==="cleric_wield"&&target){
        cue.x=(p.x+target.x)/2;cue.y=(p.y+target.y)/2;
        cue.height=(2.18+(creatures[target.type]?.size||1))*.3+(target.type==="bat"?.34:0);
      }else if(kind==="fighter_taunt")cue.target=target;
      this.spellEffect(kind,"cast",p,cue);
      // A simultaneous basic shot must leave the rarer elemental gesture visible.
      if(previous && previous.kind!=="bolt" && this.time-previous.start<.32 && kind==="bolt")return;
      p.cast={kind,start:this.time,angle};
    }
    castSpells(dt,nearby){
      const p=this.player;
      for(const [kind,delay] of ["fire","ice","lightning"].map(k=>[k,balance().player.skills.mage[k].cooldown])){
        this.spellClocks[kind]-=dt;
        if(!p[kind]||this.spellClocks[kind]>0)continue;
        const first=nearby.find(n=>n.e.hp>0);if(!first)continue;
        this.spellClocks[kind]=this.skillCooldown(balance().player.skills.mage[kind],p[kind]);const target=first.e;
        this.animateCast(kind,target);
        if(kind==="lightning"){
          const struck=new Set();let e=target,from=p;
          const set=balance().jewelry.lightning_set;
          for(let i=0;i<Math.min(balance().player.skills.mage.lightning.max_targets,p.lightning+1)+(this.jewelry.lightningJumps?set.extra_jumps:0)&&e;i++){
            const delay=i*.09;
            this.spellEffect(kind,"flight",from,{toX:e.x,toY:e.y,delay});
            this.spellEffect(kind,"impact",e,{delay:delay+.17});
            const damage=this.skillDamage(balance().player.skills.mage.lightning,p.lightning),hit=this.hit(e,damage,false,"lightning",from);
            if(hit&&this.jewelry.lightningPulse&&e.hp>0)e.lightningPulse={nextAt:this.time+set.pulse_interval,expiresAt:this.time+set.pulse_duration,damage:damage*set.pulse_damage_modifier};
            struck.add(e);from=e;
            e=nearby.map(n=>n.e).filter(other=>!struck.has(other)&&other.hp>0&&!this.gateBetween(from,other)&&Math.hypot(other.x-from.x,other.y-from.y)<balance().player.skills.mage.lightning.range)
              .sort((a,b)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(b.x-from.x,b.y-from.y))[0];
          }
        }else this.shots.push({x:p.x,y:p.y,oldX:p.x,oldY:p.y,target,life:1,start:this.time,kind,damage:this.skillDamage(balance().player.skills.mage[kind],p[kind])});
      }
    }
    weaponDamage(){return balance().player.weapon_power[{mage:'shortstaff',hunter:'shortbow',fighter:'shortsword',cleric:'shortmace'}[this.classId]]+this.weaponBonus;}
    skillDamage(config,rank,dot=false){return this.weaponDamage()*(dot?config.dot_weapon_modifier:config.weapon_modifier)*(1+Math.max(0,rank-1)*config.rank_damage_modifier);}
    skillCooldown(config,rank){return Math.max(0.01,config.cooldown-Math.max(0,rank-1)*(config.cooldown_rank_reduction||0));}
    hunterDamage(){const p=this.player;return p.power+(this.weaponType==="crossbow"?(p.hunter_crossbow*balance().player.skills.hunter.crossbow_rank):p.hunter_bow?balance().player.skills.hunter.bow_first+balance().player.skills.hunter.bow_rank*(p.hunter_bow-1):0);}
    basicDamage(){const weapon=this.weaponDamage();return this.classId==="hunter"?weapon*balance().player.skills.hunter.basic_weapon_modifier:meleeUpgrades[this.classId]?weapon*balance().player.skills[this.classId].basic_weapon_modifier:weapon*balance().player.skills.mage.power_weapon_modifier*(1+Math.max(0,(this.ranks.power||1)-1)*balance().player.skills.mage.power_rank_modifier);}
    castHunter(dt,nearby){
      const p=this.player,skills=balance().player.skills.hunter;
      const targets=nearby.filter(n=>n.e.hp>0);
      // Keep aimed volleys on the boss when ordinary enemies crowd its hitbox.
      if(this.boss)targets.sort((a,b)=>Number(b.e===this.boss)-Number(a.e===this.boss));
      let next=null;
      for(const {id} of hunterUpgrades){
        if(!p[id])continue;
        this.spellClocks[id]=(this.spellClocks[id]||0)-dt;
        if(this.spellClocks[id]<=0 && (!next||this.spellClocks[id]<this.spellClocks[next]))next=id;
      }
      if(!next||!targets.length||this.time<(this.hunterCastUntil||0))return;
      const config=skills[next.slice(7)],target=targets[0].e;
      this.spellClocks[next]=this.skillCooldown(config,p[next]);
      const clip=this.hunterClips?.[this.weaponType]?.[next];
      // Fit the complete native gesture into the survivor's attack cadence.
      const duration=Math.min(clip?.duration||skills.cast_interval,skills.cast_interval);
      const rate=clip?duration/clip.duration:1;
      this.animateCast(next,target,(clip?.castTime||0)*rate);
      p.cast.duration=duration;
      this.hunterCastUntil=this.time+duration;
      if(next==="hunter_aim"||next==="hunter_protection"){
        p[next+"Until"]=this.time+config.duration;
        return;
      }
      const release=(clip?.release||0)*rate;
      if(next==="hunter_multi"){
        const delay=(clip?.impactTime||0)*rate;
        this.spellEffect("hunter_multi_release","cast",p,{delay});
        this.spellEffect(next,"impact",target,{delay});
      }
      const selected=next==="hunter_multi"?targets.filter(n=>Math.hypot(n.e.x-target.x,n.e.y-target.y)<config.range).slice(0,config.max_targets+(this.jewelry.lightningJumps?balance().jewelry.lightning_set.extra_jumps:0)):targets.slice(0,1);
      for(const {e} of selected){
        this.shots.push({x:p.x,y:p.y,oldX:p.x,oldY:p.y,target:e,life:1.2,start:this.time+release,kind:next,
          damage:this.skillDamage(config,p[next])});
      }
    }
    castMelee(dt,nearby){
      const p=this.player,classId=this.classId,skills=balance().player.skills[classId],target=nearby.find(n=>n.e.hp>0&&n.dist<=skills.range)?.e;
      let next=null;
      for(const {id} of meleeUpgrades[classId]){
        if(!p[id])continue;
        this.spellClocks[id]=(this.spellClocks[id]||0)-dt;
        const key=id.slice(classId.length+1),usable=key==='heal'?p.hp<p.maxHP:key==='blessing'||key==='mental'?true:!!target;
        if(usable&&this.spellClocks[id]<=0&&(!next||this.spellClocks[id]<this.spellClocks[next]))next=id;
      }
      if(!next||this.time<(this.meleeCastUntil||0))return;
      const key=next.slice(classId.length+1),config=skills[key],clips=this.meleeClips?.[classId]?.skills;
      const clip=clips?.[next];
      this.spellClocks[next]=this.skillCooldown(config,p[next]);
      // v49 kept the first KF hit only. The original TripleHit sequence is 1 s long.
      const legacyTriple=key==='triple'&&clip&&Math.abs(clip.release-.1)<.001;
      const hitTimes=key==='triple'?(clip?.hitTimes||(legacyTriple?[clip.release,.4,2/3]:null)):null;
      const duration=clip&&(hitTimes||key==='heal')?clip.duration:Math.min(clip?.duration||skills.cast_interval,skills.cast_interval);
      const rate=clip?duration/clip.duration:1,release=(clip?.release||0)*rate;
      this.animateCast(next,target,(clip?.castTime||0)*rate);p.cast.duration=duration;this.meleeCastUntil=this.time+duration;
      const angle=p.cast.angle;
      const cone=config.cone_half_angle?{type:"cone",dx:Math.sin(angle),dy:-Math.cos(angle),radius:skills.range,spread:config.cone_half_angle*Math.PI/180}:null;
      if(key==='heal')this.spellEffect(next,"impact",p,{delay:(clip?.targetCue??.533333)*rate,followPlayer:true});
      let totalDrain=0,awardedDrain=0;
      const action=()=>{
        if(key==='heal'){p.hp=hpValue(p.hp+p.maxHP*config.heal_fraction*(1+(p[next]-1)*.2),p.maxHP);return;}
        if(key==='blessing'||key==='mental'){
          if(key==='blessing'&&!(p.cleric_blessingUntil>this.time))this.blessingAura={start:this.time,tick:0};
          p[next+'Until']=this.time+config.duration;
          return;
        }
        if(!cone&&(!target||target.hp<=0||(release>0&&(!this.enemies.includes(target)||Math.hypot(target.x-p.x,target.y-p.y)>skills.range+.5))))return;
        const shape=cone&&{...cone,x:p.x,y:p.y};
        if(shape)this.effects.push({type:"sweep",shape,color:key==="red"?"#ff945d":"#fff0aa",life:.22,max:.22});
        const inReach=shape?this.enemies.filter(e=>e.hp>0&&!e.maraPuzzle&&this.shapeHits(shape,e)&&!this.gateBetween(p,e)):[target];
        const totalHits=key==='triple'?3:key==='wield'?2:1,hits=hitTimes?1:totalHits,damage=this.skillDamage(config,p[next])/totalHits,trigger=key==='triple'||key==='wield';
        const extra=trigger&&this.jewelry.lightningJumps&&target.hp>0&&inReach.includes(target)?nearby.filter(n=>!inReach.includes(n.e)&&n.e.hp>0&&Math.hypot(n.e.x-target.x,n.e.y-target.y)<balance().player.skills.mage.lightning.range).slice(0,balance().jewelry.lightning_set.extra_jumps).map(n=>n.e):[];
        for(const enemy of [...inReach,...extra]){
          if(release>0&&!this.enemies.includes(enemy))continue;
          const before=enemy.hp;
          let landed=false;for(let i=0;i<hits&&enemy.hp>0;i++)landed=this.hit(enemy,damage,false,next)||landed;
          if(key==='triple'&&enemy===target&&landed&&p.hp<p.maxHP){
            totalDrain+=(before-enemy.hp)*config.life_steal;
            const rounded=hpValue(totalDrain);
            p.hp=hpValue(p.hp+rounded-awardedDrain,p.maxHP);awardedDrain=rounded;
            this.fx("heal",p.x,p.y,"#87efa4",.65,1);
          }
          if(key==='red'&&landed&&enemy.hp>0)enemy.fighter_exposedUntil=this.time+config.status_duration;
          if(key==='taunt'&&landed&&enemy.hp>0&&enemy!==this.boss){
            const dx=Math.sin(angle),dy=-Math.cos(angle),reach=this.clearDistance(enemy,dx,dy,config.knockback);
            const dest={x:enemy.x+dx*reach,y:enemy.y+dy*reach};
            if(!this.gateBetween(enemy,dest)){enemy.x=dest.x;enemy.y=dest.y;}
          }
          if(trigger&&landed)this.setLightningPulse(enemy,damage*totalHits);
        }
        if(target.hp>0&&key==='sever')target.fighter_weakenedUntil=this.time+config.status_duration;
        if(target.hp>0&&key==='stun')this.stun(target,config.status_duration);
      };
      if(hitTimes)for(const hit of hitTimes)this.meleeActions.push({at:this.time+hit*rate,action});
      else if(release>0)this.meleeActions.push({at:this.time+release,action});else action();
    }
    tickBlessing(nearby){
      const aura=this.blessingAura,p=this.player,skill=balance().player.skills.cleric.blessing;
      const divisor=skill.ticks_per_roll,expires=p.cleric_blessingUntil;
      let at=aura.start+aura.tick*skill.pulse_interval;
      while(at<=this.time+1e-8&&at<expires-1e-8){
        if(aura.tick%divisor===0)aura.targets=new WeakMap();
        const base=this.skillDamage(skill,p.cleric_blessing);
        for(const {e} of nearby){
          if(e.hp<=0||separation(p,e)>skill.radius)continue;
          let share=aura.targets.get(e);
          if(!share){share={divisor,accrued:0,applied:0};aura.targets.set(e,share);}
          share.time=at;
          this.hit(e,base,false,"cleric_blessing",p,share);
        }
        at=aura.start+(++aura.tick)*skill.pulse_interval;
      }
      if(this.time>=expires)this.blessingAura=null;
    }
    walkToVendor(merchant){
      const nav=this.nav;
      nav.route(nav.cell(merchant.x,merchant.y));
      this.hubPath=nav.pathFrom(nav.cell(this.player.x,this.player.y));
      this.hubPath.unshift({x:merchant.x,y:merchant.y});
    }
    hubInput(input,dt){
      if(input.x||input.y){this.hubPath=[];return input;}
      const p=this.player;
      while(this.hubPath.length&&separation(p,this.hubPath.at(-1))<.09)this.hubPath.pop();
      const next=this.hubPath.at(-1);
      if(!next)return input;
      const dx=next.x-p.x,dy=next.y-p.y,distance=Math.hypot(dx,dy);
      return {x:dx/distance,y:dy/distance,limit:distance/dt};
    }
    tick(dt,input={x:0,y:0}){
      if(this.phase!=="playing")return;
      const p=this.player;
      this.time+=dt;
      for(const queued of this.meleeActions.filter(item=>item.at<=this.time))queued.action();
      this.meleeActions=this.meleeActions.filter(item=>item.at>this.time);
      if(this.phase!=="playing")return;
      const nextWave=this.area==="valtara"?this.wave:waveAt(this.area,this.combatTime()).index;
      if(!this.dungeon&&!this.promotion&&nextWave!==this.wave){this.wave=nextWave;this.events.push("wave");}
      p.inv=Math.max(0,p.inv-dt);p.dash=Math.max(0,p.dash-dt);p.dashTime=Math.max(0,p.dashTime-dt);
      if(this.area==="valtara")input=this.hubInput(input,dt);
      const len=Math.hypot(input.x,input.y);p.move=len>.02||p.dashTime>0;
      if(len>.02 && p.dashTime===0){p.dx=input.x/len;p.dy=input.y/len;p.angle=Math.atan2(p.dx,-p.dy);}
      if(p.move){
        const slowed=this.dungeon?.hazards?.some(hazard=>hazard.kind==="ice"&&hazard.until>this.time&&inBossShape(hazard,p));
        const speed=p.dashTime>0?balance().player.movement.dash_speed:p.speed*(slowed?.62:1);
        const step=Math.min(speed,input.limit??Infinity)*dt;
        this.movePlayer(p.dx*step,p.dy*step);
      }
      if(this.area==="valtara")return;
      if(this.promotion){this.updatePromotion();if(this.phase!=="playing")return;}
      if(this.dungeon&&this.area!=="mine"){this.updateDungeon(dt);if(this.phase!=="playing")return;}
      this.routeClock-=dt;
      if(this.routeClock<=0){this.nav.route(this.nav.cell(p.x,p.y));this.routeClock=.10;}
      this.spawnClock-=dt;
      const spawn=mapOf(this.area).mob.spawn;
      const state=this.dungeon;
      if(this.area==="mine"&&state){this.updateMine(dt);if(this.phase!=="playing")return;}
      const waveEnded=state&&state.elapsed>=mapOf(this.area).mob.wave_scaling[state.stage??state.room].duration;
      const bossReady=state?state.room===this.nav.rooms.length-1&&waveEnded:this.time>=mapOf(this.area).mob.wave_scaling.reduce((total,wave)=>total+wave.duration,0);
      if(this.area!=="mine"&&!this.promotion&&bossReady&&!this.bossSent)this.startBoss(spawn.boss);
      if(this.area!=="mine" && !this.promotion && !this.bossSent && !waveEnded && !state?.crossing && this.spawnClock<=0 && this.enemies.length<spawn.max_enemies){
        const wave=mapOf(this.area).mob.wave_scaling[waveAt(this.area,this.combatTime()).index-1];
        this.spawnClock=Math.max(spawn.interval_min,spawn.interval_start-this.time*spawn.interval_per_second)/((spawn.speed_multiplier??1)*(wave.spawn_speed_multiplier??1));
        const eligible=spawn.pool.filter(e=>e.after===0||this.time>e.after);
        let kind;
        if(eligible.some(e=>e.weight!==undefined)){
          const weight=e=>(e.weight??0)*(wave.spawn_rarity?.[e.mob]??1);
          const total=eligible.reduce((sum,e)=>sum+weight(e),0);
          let roll=this.random()*total;
          if(total>0)for(const entry of eligible){roll-=weight(entry);if(roll<0){kind=entry.mob;break;}}
        }else {const roll=this.random();kind=eligible.find(e=>roll<e.below)?.mob;}
        if(kind)this.spawn(kind);
      }
      const nearby=[];
      for(const e of this.enemies){
        if(e.hp<=0)continue;
        if(e.lightningPulse){
          const pulse=e.lightningPulse,config=balance().jewelry.lightning_set;
          while(e.hp>0&&pulse.nextAt<=this.time&&pulse.nextAt<=pulse.expiresAt){
            pulse.nextAt+=config.pulse_interval;
            for(const target of this.enemies)if(target.hp>0&&Math.hypot(target.x-e.x,target.y-e.y)<=config.pulse_radius&&this.hit(target,pulse.damage,false,'lightning',e))this.spellEffect('lightningPulse','impact',target);
          }
          if(pulse.nextAt>pulse.expiresAt)delete e.lightningPulse;
          if(e.hp<=0)continue;
        }
        if(e.hunterDots){for(const dot of e.hunterDots){dot.left-=dt;dot.clock-=dt;while(dot.clock<=0&&dot.left>0&&e.hp>0){dot.clock+=1;this.hit(e,dot.damage,false,dot.kind);}}e.hunterDots=e.hunterDots.filter(dot=>dot.left>0);if(e.hp<=0)continue;}
        const stats=mobOf(this.area,e.type),dist=Math.hypot(e.x-p.x,e.y-p.y);
        if(!e.maraPuzzle&&dist<balance().player.enemy_detection_range&&!this.gateBetween(p,e))nearby.push({e,dist});
        e.hit=Math.max(0,e.hit-dt);
        if(e===this.boss){
          e.moving=false;
          const casting=this.updateBoss(e,stats,dt);
          if(this.phase!=="playing")return;
          if(casting)continue;
        }
        if(e.stunnedUntil>this.time)continue;
        const rangedAttack=ranged[e.type];
        if(rangedAttack){
          e.shotClock=(e.shotClock??.8)-dt;
          if(e.shotClock<=0&&dist<rangedAttack.range&&dist>.01){
            const steps=Math.max(1,Math.ceil(dist/this.nav.step));let visible=!this.gateBetween(e,p);
            for(let i=1;i<steps;i++){const t=i/steps;if(!this.nav.fits(e.x+(p.x-e.x)*t,e.y+(p.y-e.y)*t,.05)){visible=false;break;}}
            if(visible){const dx=(p.x-e.x)/dist,dy=(p.y-e.y)/dist;e.shotClock=rangedAttack.interval;e.attackStart=this.time;e.angle=Math.atan2(dx,-dy);this.enemyShots.push({owner:e,kind:rangedAttack.kind,x:e.x,y:e.y,dx,dy,speed:rangedAttack.speed,life:4,start:this.time,damage:stats.base_dmg*(e.strength||1)*balance().player.enemy_damage_multiplier});}
          }
        }
        const defender=this.promotionTarget(e,p),victim=defender||p;
        const victimDistance=defender?separation(e,defender):dist;
        let target=this.nav.toward(e,victim,defender?.distance);
        const gates=this.boss?.gates;
        if(gates?.length){
          const gate=gates.find(g=>{
            const cross=g.horizontal?"y":"x",axis=g.horizontal?"x":"y";
            return (e[cross]-g[cross])*(p[cross]-g[cross])<0&&Math.abs(e[axis]-g[axis])<g.half+.25&&Math.abs(e[cross]-g[cross])<1.9;
          });
          if(gate){
            const axis=gate.horizontal?"x":"y";
            target={x:e.x,y:e.y,[axis]:gate[axis]+Math.sign(e[axis]-gate[axis]||1)*(gate.half+.7)};
          }
        }
        const dx=target.x-e.x,dy=target.y-e.y,dl=Math.hypot(dx,dy)||1;
        e.slow=Math.max(0,(e.slow||0)-dt);
        const speed=stats.speed*waveAt(this.area,this.combatTime()).speed*(e.slow>0?balance().player.boss_abilities.slow_speed_modifier:1)*(p.hunter_protectionUntil>this.time?balance().player.skills.hunter.protection_speed_modifier:1);
        if(victimDistance>(rangedAttack?6:.33)&&(!rangedAttack||this.time-(e.attackStart??-Infinity)>=rangedAttack.cast)){
          const {x,y}=e;
          this.nav.move(e,dx/dl*speed*dt,dy/dl*speed*dt,.085,gates?.length?(x,y)=>this.gateAllows(gates,x,y):undefined);
          if(e===this.boss)e.moving=x!==e.x||y!==e.y;
          e.angle=Math.atan2(dx,-dy);
        }
        if(!rangedAttack&&victimDistance<(e.type==="kingslime"?balance().player.slime_hit_radius:balance().player.enemy_hit_radius)&&!this.gateBetween(e,victim)){
          const multiplier=e.type===spawn.boss?1:balance().player.enemy_damage_multiplier;
          const damage=stats.base_dmg*(e.strength||1)*multiplier*(e.fighter_weakenedUntil>this.time?1-balance().player.skills.fighter.sever.damage_reduction:1);
          if(defender)this.damageDefender(e,defender,damage);
          else this.damagePlayer(damage,false,0,false,e);
          if(this.phase!=="playing")return;
        }
      }
      // Projectiles keep their firing direction; segment collision prevents fast shots tunnelling through the player.
      for(const shot of this.enemyShots){
        if(shot.owner.hp<=0){shot.life=0;continue;}
        shot.life-=dt;const ox=shot.x,oy=shot.y,dx=shot.dx*shot.speed*dt,dy=shot.dy*shot.speed*dt;
        const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/this.nav.step));
        for(let i=1;i<=steps&&shot.life>0;i++){
          const x=ox+dx*i/steps,y=oy+dy*i/steps;
          if(!this.nav.fits(x,y,.05)||this.gateBetween(shot,{x,y})){shot.life=0;break;}
          shot.x=x;shot.y=y;
          if(Math.hypot(p.x-x,p.y-y)<.45){
            shot.life=0;
            this.damagePlayer(shot.damage,false,0,true,shot.owner);
            if(this.phase!=="playing")return;
          }
        }
      }
      this.enemyShots=this.enemyShots.filter(shot=>shot.life>0&&shot.owner.hp>0);
      this.attackClock-=dt;
      nearby.sort((a,b)=>a.dist-b.dist);
      if(this.classId==="hunter")this.castHunter(dt,nearby);else if(meleeUpgrades[this.classId])this.castMelee(dt,nearby);else this.castSpells(dt,nearby);
      if(this.blessingAura)this.tickBlessing(nearby);
      const basicTargets=meleeUpgrades[this.classId]?nearby.filter(n=>n.dist<=balance().player.skills[this.classId].range):nearby;
      if(this.attackClock<=0&&basicTargets.length&&(!meleeUpgrades[this.classId]||this.time>=this.meleeCastUntil)){
        this.attackClock=p.interval;
        if(meleeUpgrades[this.classId]){
          const target=basicTargets[0].e,clip=this.meleeClips?.[this.classId],duration=Math.min(clip?.duration||p.interval,p.interval),release=clip?(clip.release||0)*duration/clip.duration:0;
          this.animateCast('melee_basic',target);
          p.cast.duration=duration;this.meleeCastUntil=this.time+duration;
          const action=()=>{if(this.enemies.includes(target)&&target.hp>0&&Math.hypot(target.x-p.x,target.y-p.y)<=balance().player.skills[this.classId].range+.5)this.hit(target,this.basicDamage(),false,'melee_basic');};
          if(release>0)this.meleeActions.push({at:this.time+release,action});else action();
        }
        else{
        const basic=this.classId==="hunter"?"hunter_arrow":"bolt";this.animateCast(basic,basicTargets[0].e);
        for(let i=0;i<p.bolts;i++){
          const target=basicTargets[i%basicTargets.length].e;
          this.shots.push({x:p.x,y:p.y,oldX:p.x,oldY:p.y,target,kind:basic,start:this.time,life:.95,damage:this.basicDamage()});
        }
        }
      }
      this.pulseClock-=dt;
      if(p.aura&&this.pulseClock<=0){
        this.animateCast("aura");
        const radius=balance().player.skills.mage.aura.radius+balance().player.skills.mage.aura.radius_rank*p.aura;this.spellEffect("aura","impact",p,{radius});
        for(const {e,dist} of nearby)if(dist<radius)this.hit(e,this.skillDamage(balance().player.skills.mage.aura,p.aura),false,"aura");
        this.pulseClock=this.skillCooldown(balance().player.skills.mage.aura,p.aura);
      }
      for(const s of this.shots){
        if(s.start>this.time){s.x=p.x;s.y=p.y;continue;}
        s.life-=dt;if(s.target.hp<=0){s.life=0;continue;}
        const dx=s.target.x-s.x,dy=s.target.y-s.y,dl=Math.hypot(dx,dy),step=dt*balance().player.boss_abilities.projectile_speed;
        s.oldX=s.x;s.oldY=s.y;
        if(s.kind==="hunter_multi"||dl<step+balance().player.projectile_collision_radius){
          s.life=0;
          if(!this.hit(s.target,s.damage,s.kind?.startsWith("hunter_"),s.kind,s))continue;
          if(s.kind==='hunter_multi')this.setLightningPulse(s.target,s.damage);
          if(s.kind!=="hunter_multi")this.spellEffect(s.kind,"impact",s.target);
          if((s.kind==="hunter_poison"||s.kind==="hunter_bone")&&s.target.hp>0){s.target.hunterDots ||= [];s.target.hunterDots=s.target.hunterDots.filter(dot=>dot.kind!==s.kind);s.target.hunterDots.push({kind:s.kind,left:balance().player.skills.hunter.dot_duration,clock:1,damage:this.skillDamage(balance().player.skills.hunter[s.kind.slice(7)],p[s.kind],true)});}
          if(s.kind==="ice")s.target.slow=balance().player.skills.mage.ice.slow_duration+p.ice*balance().player.skills.mage.ice.slow_duration_rank;
          if(s.kind==="fire"){const radius=balance().player.skills.mage.fire.splash_radius+p.fire*balance().player.skills.mage.fire.splash_radius_rank;
            for(const e of this.enemies)if(e!==s.target&&Math.hypot(e.x-s.target.x,e.y-s.target.y)<radius)this.hit(e,s.damage*balance().player.skills.mage.fire.splash_damage,false,"fire",s.target);}
        }
        else{
          const next={x:s.x+dx/dl*step,y:s.y+dy/dl*step};
          if(this.gateBetween(s,next))s.life=0;
          else Object.assign(s,next);
        }
      }
      this.shots=this.shots.filter(s=>s.life>0);this.enemies=this.enemies.filter(e=>e.hp>0);
      this.petSystem?.tick(this,dt);
      for(const gem of this.gems){
        gem.age+=dt;const dx=p.x-gem.x,dy=p.y-gem.y,dist=Math.hypot(dx,dy);
        if(dist<balance().player.pickup_radius){if(gem.pet){this.petSystem?.collect(this,gem);}
          else if(gem.weapon){this.onWeaponPickup?.(gem.weapon);}
          else if(gem.armor){this.onArmor?.(gem.armor);this.events.push("armor:"+gem.armor);}
          else if(gem.currency)this.onCurrencyPickup?.(gem.currency);
          else if(gem.material){this.collectMaterial(gem.material,gem.tier);this.events.push("stone:"+gem.material);}
          else this.xp+=gem.value;gem.taken=true;}
        else if(dist<p.magnet){const amount=Math.min(dist,dt*(balance().player.pickup_speed_base+balance().player.pickup_speed_gain*(p.magnet-dist)));
          gem.x+=dx/dist*amount;gem.y+=dy/dist*amount;}
      }
      this.gems=this.gems.filter(g=>!g.taken);
      for(const f of this.effects)f.life-=dt;this.effects=this.effects.filter(f=>f.life>0);
      if(this.level===Object.keys(balance().character).length)this.xp=Math.min(this.xp,this.need);
      if(this.phase==="playing"&&(this.level<Object.keys(balance().character).length)&&this.xp>=this.need)this.levelUp();
    }
  }
  const api={Run,Harbor,creatures,upgrades,hunterUpgrades,meleeUpgrades,clamp,hpValue,maxHealth};
  if(typeof module!=="undefined")module.exports=api;else window.FiestaGame=api;
})();
