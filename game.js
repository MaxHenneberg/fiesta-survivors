/* Deterministic game simulation; coordinates use Roumen's native XY ground plane. */
(() => {
  "use strict";
  const creatures = {
    slime: {name:"Schleim", hp:12, speed:1.72, damage:7, xp:1, size:1.05, color:"#b1e384"},
    kebing:{name:"Kebing", hp:27, speed:2.12, damage:9, xp:2, size:1.35, color:"#81c49f"},
    bat:{name:"Fledermaus", hp:15, speed:3.30, damage:6, xp:2, size:1.08, color:"#cb9ce1"},
    mushroom:{name:"Pilz", hp:55, speed:1.46, damage:14, xp:4, size:1.92, color:"#f49b73"},
    maracrew:{name:"Mara-Pirat", hp:15, speed:1.8, damage:7, xp:1, size:1.6, color:"#d3aa75"},
    marasailor:{name:"Mara-Matrose", hp:26, speed:2.1, damage:9, xp:2, size:1.7, color:"#d3aa75"},
    maraelite:{name:"Mara-Elite", hp:50, speed:1.6, damage:14, xp:4, size:1.9, color:"#d3aa75"},
    mara:{name:"Mara", hp:620, speed:1.95, damage:21, xp:0, size:3.0, color:"#d3aa75"},
    kingslime:{name:"Schleimkönig", hp:620, speed:1.95, damage:21, xp:0, size:3.70, color:"#a8e580"},
    mirror:{name:"Dunkles Spiegelbild", hp:260, speed:2.45, damage:12, xp:0, size:2.18, color:"#ac8ad4"}
  };
  // Ranks and icons are keyed to the original ActiveSkillView/PassiveSkillView tables.
  // All implemented skills participate in the run's pool from the first level-up.
  const upgrades = [
    {id:"power",name:"Magiegeschoss",text:"Erhöht den Schaden jedes Magiegeschosses.",max:8,apply:s=>s.power+=5.6},
    {id:"fire",name:"Feuerblitz",text:"Eine Glutexplosion trifft Gegner um das Ziel.",max:8,apply:s=>s.fire++},
    {id:"ice",name:"Eisblitz",text:"Ein Frostgeschoss schädigt und verlangsamt sein Ziel.",max:8,apply:s=>s.ice++},
    {id:"lightning",name:"Blitzschlag",text:"Elektrische Energie springt zwischen nahen Gegnern.",max:8,apply:s=>s.lightning++},
    {id:"aura",name:"Magieexplosion",text:"Eine wachsende Druckwelle trifft Gegner um dich.",max:20,apply:s=>s.aura++}
  ];
  const hunterUpgrades = [
    {id:"hunter_aimed",name:"Gezielter Schuss",text:"Ein präziser zusätzlicher Pfeil verursacht erhöhten Schaden.",max:19,apply:s=>s.hunter_aimed++},
    {id:"hunter_power",name:"Kraftschuss",text:"Ein kräftiger Pfeil trifft das nächste Ziel.",max:18,apply:s=>s.hunter_power++},
    {id:"hunter_bow",name:"Bogenbeherrschung",text:"Erhöht dauerhaft den Schaden von Bögen.",max:29,apply:s=>s.hunter_bow++},
    {id:"hunter_poison",name:"Giftiger Schuss",text:"Ein Pfeil vergiftet das Ziel und verursacht über Zeit Schaden.",max:17,apply:s=>s.hunter_poison++},
    {id:"hunter_dodge",name:"Ausweichen",text:"Erhöht die Chance, gegnerischen Treffern auszuweichen.",max:28,apply:s=>s.hunter_dodge=Math.min(.8,s.hunter_dodge+.04)},
    {id:"hunter_bone",name:"Knochenschuss",text:"Ein Pfeil verursacht Blutungsschaden über Zeit.",max:17,apply:s=>s.hunter_bone++},
    {id:"hunter_multi",name:"Mehrfachschuss",text:"Ein Pfeilhagel trifft mehrere Gegner im Zielgebiet.",max:19,apply:s=>s.hunter_multi++},
    {id:"hunter_crossbow",name:"Armbrustbeherrschung",text:"Erhöht dauerhaft den Schaden von Armbrüsten.",max:27,apply:s=>s.hunter_crossbow++},
    {id:"hunter_aim",name:"Ziel der Natur",text:"Pfeile erhalten eine Chance auf kritischen Schaden.",max:9,apply:s=>s.hunter_aim++},
    {id:"hunter_protection",name:"Schutz der Natur",text:"Gegner verfolgen dich langsamer.",max:1,apply:s=>s.hunter_protection=1}
  ];
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  class Harbor {
    constructor(data) {
      Object.assign(this, data);
      this.blocked=Uint8Array.from(atob(data.bits), s=>s.charCodeAt(0));
      this.size=this.w*this.h;
      this.distance=new Int16Array(this.size);
      this.queue=new Int32Array(this.size);
      this.walkable=[];
      for(let i=0;i<this.size;i++) if(!this.wall(i)) this.walkable.push(i);
      this.origin=this.nearest(data.spawn?.x??1.75,data.spawn?.y??15.75);
      this.route(-1);
    }
    wall(i){return i<0||i>=this.size||((this.blocked[i>>3]>>(i&7))&1)!==0;}
    cell(x,y){const c=Math.floor((x-this.x)/this.step),r=Math.floor((y-this.y)/this.step);return c<0||c>=this.w||r<0||r>=this.h?-1:r*this.w+c;}
    point(i){return {x:this.x+(i%this.w+.5)*this.step,y:this.y+(Math.floor(i/this.w)+.5)*this.step};}
    nearest(x,y){let best=0,min=Infinity;for(const i of this.walkable){const p=this.point(i),d=(x-p.x)**2+(y-p.y)**2;if(d<min){min=d;best=i;}}return best;}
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
    move(a,dx,dy,r=.16){
      const parts=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.16));
      for(let n=0;n<parts;n++){
        if(this.fits(a.x+dx/parts,a.y,r))a.x+=dx/parts;
        if(this.fits(a.x,a.y+dy/parts,r))a.y+=dy/parts;
      }
    }
    toward(e,player){
      const current=this.cell(e.x,e.y), direct=Math.hypot(e.x-player.x,e.y-player.y);
      if(direct<1.1)return player;
      let best=current,cost=this.distance[current];
      for(const off of [-1,1,-this.w,this.w,-this.w-1,-this.w+1,this.w-1,this.w+1]){
        if(Math.abs(off)>1 && Math.abs(off)!==this.w){
          const horizontal=(off+this.w*2)%this.w===1?1:-1;
          if(this.wall(current+horizontal)||this.wall(current+off-horizontal))continue;
        }
        const i=current+off,d=this.distance[i];
        if(d>=0 && d<cost){best=i;cost=d;}
      }
      return best===current?player:this.point(best);
    }
  }
  class Run {
    constructor(nav,random=Math.random){
      this.nav=nav;this.random=random;this.reset();
    }
    reset(){
      const point=this.nav.point(this.nav.origin);
      Object.assign(this,{phase:"ready",time:0,kills:0,level:1,xp:0,need:3,wave:1,
        player:{...point,angle:0,move:false,hp:80,maxHP:80,power:16,interval:.70,bolts:1,fire:0,ice:0,lightning:0,
          aura:0,magnet:4.2,speed:4.9,inv:0,dash:0,dashMax:3.2,dashTime:0,dx:0,dy:-1},
        enemies:[],shots:[],gems:[],materials:{Elrue:0,Lix:0,Xir:0,Karis:0},effects:[],events:[],ranks:{},choices:[],nextId:0,
        spawnClock:0,attackClock:.2,pulseClock:2,spellClocks:{fire:0,ice:0,lightning:0},bossSent:false,boss:null,routeClock:0});
      this.nav.route(this.nav.origin);
    }
    start(weaponBonus=0,weaponLevel=0,defense=0,classId="mage",weaponType="bow"){this.reset();this.classId=classId==="hunter"?"hunter":"mage";this.weaponType=weaponType;this.weaponLevel=weaponLevel;this.weaponBonus=weaponBonus;this.player.defense=Math.max(0,defense);this.player.power+=weaponBonus;if(this.classId==="hunter")Object.assign(this.player,{hp:100,maxHP:100,power:this.player.power+3,hunter_aimed:0,hunter_power:0,hunter_bow:0,hunter_crossbow:0,hunter_dodge:0,hunter_poison:0,hunter_bone:0,hunter_multi:0,hunter_aim:0,hunter_protection:0});if(this.classId==="mage")this.ranks.power=1;this.phase="playing";if(this.area!=="specialization")for(let n=0;n<5;n++)this.spawn(this.area==='bay'?'maracrew':'slime',5+n,10+n);}
    pause(){if(this.phase==="playing")this.phase="paused";else if(this.phase==="paused")this.phase="playing";}
    dash(){
      const p=this.player;
      if(this.phase!=="playing"||p.dash>0)return;
      p.dash=p.dashMax;p.dashTime=.23;p.inv=Math.max(.34,p.inv);
      this.fx("ring",p.x,p.y,"#89e8e8",.35,1.5);this.events.push("dash");
    }
    fx(type,x,y,color,life,size=1){this.effects.push({type,x,y,color,life,max:life,size});}
    spawn(type,near=9,far=17){
      const nav=this.nav,p=this.player,stats=creatures[type];
      let choice=-1,best=-1;
      for(let j=0;j<130;j++){
        const i=nav.walkable[Math.floor(this.random()*nav.walkable.length)],dist=nav.distance[i]*nav.step;
        if(dist<near||dist>far*2)continue;
        const pt=nav.point(i),range=Math.hypot(pt.x-p.x,pt.y-p.y);
        if(range<near*.65||range>far)continue;
        const score=1/(1+Math.abs(range-(near+far)/2));
        if(score>best){choice=i;best=score;} if(j>12&&choice>=0)break;
      }
      if(choice<0)return null;
      const progress=Math.min(1,this.time/300), stage=this.area==='bay'?1.1:this.area==='specialization'?1.25:1;
      const boss=["kingslime","mara","mirror"].includes(type);
      const strength=boss?1:stage*(1+progress*.65);
      const e={...nav.point(choice),type,hp:Math.round(stats.hp*strength),maxHP:Math.round(stats.hp*strength),strength,angle:0,hit:0,
        seed:this.random()*10,id:++this.nextId,charge:0,chargeClock:4.2};
      this.enemies.push(e);return e;
    }
    hurt(e,damage){
      if(e.hp<=0)return;
      e.hp-=damage;e.hit=.14;
      if(e.hp>0)return;
      this.kills++;
      this.fx("burst",e.x,e.y,creatures[e.type].color,.40,1.2);
      if(e.type==="kingslime"||e.type==="mara"||e.type==="mirror"){
        this.onBossReward?.(this,e);
        if(this.random()<.5)this.materials.Karis++;
        this.phase="won";this.events.push("end");return;
      }
      this.gems.push({x:e.x,y:e.y,value:Math.ceil(creatures[e.type].xp*1.5),age:0});
      const lootRoll=(Math.sin(e.seed*127.1+e.id*311.7)*43758.5453)%1;
      const progress=Math.min(1,this.time/300);
      if(Math.abs(lootRoll)<.015+.035*progress)this.onArmorDrop?.(this,e);
      this.petSystem?.drop(this,e);
      // Material chance rises throughout the round. Xir is available in its last minute.
      if(this.random()<.12+.20*progress){
        const roll=this.random();
        const name=this.time>=240&&roll<.18?"Xir":this.time>=90&&roll<.48?"Lix":"Elrue";
        this.gems.push({x:e.x+.25,y:e.y+.18,material:name,age:0});
      }
    }
    levelUp(){
      if(this.level>=20)return;
      this.xp-=this.need;this.level++;this.need=Math.ceil(this.need*6/5);
      this.phase="upgrade";
      const options=(this.classId==="hunter"?hunterUpgrades:upgrades).filter(u=>(this.ranks[u.id]||0)<u.max && (u.id!=="hunter_bow" || this.weaponType!=="crossbow") && (u.id!=="hunter_crossbow" || this.weaponType==="crossbow"));
      if(!options.length){this.xp=0;this.phase="playing";return;}
      this.choices=[];
      while(this.choices.length<3 && options.length)this.choices.push(options.splice(Math.floor(this.random()*options.length),1)[0]);
      this.events.push("level");
    }
    choose(i){
      const u=this.choices[i];if(this.phase!=="upgrade"||!u)return;
      u.apply(this.player);this.ranks[u.id]=(this.ranks[u.id]||0)+1;this.choices=[];
      this.phase="playing";this.player.inv=Math.max(.8,this.player.inv);
      if((this.level<20)&&this.xp>=this.need)this.levelUp();
    }
    spellEffect(kind,stage,point,extra={}){
      // The longest imported NIF lasts 2.33 s. Playback uses its authored duration.
      this.effects.push({type:"spell",kind,stage,x:point.x,y:point.y,start:this.time,life:3,...extra});
    }
    animateCast(kind,target){
      const p=this.player, previous=p.cast;
      this.spellEffect(kind,"cast",p);
      // A simultaneous basic shot must leave the rarer elemental gesture visible.
      if(previous && previous.kind!=="bolt" && this.time-previous.start<.32 && kind==="bolt")return;
      const angle=target?Math.atan2(target.x-p.x,p.y-target.y):p.angle;
      p.cast={kind,start:this.time,angle};
    }
    castSpells(dt,nearby){
      const p=this.player;
      for(const [kind,delay] of [["fire",2.8],["ice",2.1],["lightning",3.5]]){
        this.spellClocks[kind]-=dt;
        if(!p[kind]||this.spellClocks[kind]>0)continue;
        const first=nearby.find(n=>n.e.hp>0);if(!first)continue;
        this.spellClocks[kind]=delay;const target=first.e;
        this.animateCast(kind,target);
        if(kind==="lightning"){
          const struck=new Set();let e=target,from=p;
          for(let i=0;i<Math.min(5,p.lightning+1)&&e;i++){
            const delay=i*.09;
            this.spellEffect(kind,"flight",from,{toX:e.x,toY:e.y,delay});
            this.spellEffect(kind,"impact",e,{delay:delay+.17});
            this.hurt(e,8+p.lightning*4+this.weaponBonus);struck.add(e);from=e;
            e=nearby.map(n=>n.e).filter(other=>!struck.has(other)&&other.hp>0&&Math.hypot(other.x-from.x,other.y-from.y)<3.8)
              .sort((a,b)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(b.x-from.x,b.y-from.y))[0];
          }
        }else this.shots.push({x:p.x,y:p.y,oldX:p.x,oldY:p.y,target,life:1,start:this.time,kind,damage:9+p[kind]*5+this.weaponBonus});
      }
    }
    hunterDamage(){const p=this.player;return p.power+(this.weaponType==="crossbow"?(p.hunter_crossbow*4):p.hunter_bow?3+4*(p.hunter_bow-1):0);}
    castHunter(dt,nearby){
      const p=this.player;
      for(const [kind,delay,mult] of [["hunter_aimed",2.4,1.4],["hunter_power",3.1,1.9],["hunter_poison",4.5,1],["hunter_bone",4.8,1.2],["hunter_multi",5,1.1]]){
        this.spellClocks[kind]=(this.spellClocks[kind]||0)-dt;
        if(!p[kind]||this.spellClocks[kind]>0)continue;
        const targets=nearby.filter(n=>n.e.hp>0);if(!targets.length)continue;
        this.spellClocks[kind]=delay;this.animateCast(kind,targets[0].e);
        const selected=kind==="hunter_multi"?targets.filter(n=>Math.hypot(n.e.x-targets[0].e.x,n.e.y-targets[0].e.y)<3.5).slice(0,15):targets.slice(0,1);
        for(const {e:target} of selected)this.shots.push({x:p.x,y:p.y,oldX:p.x,oldY:p.y,target,life:1.2,start:this.time,kind,damage:(this.hunterDamage()*mult+(p[kind]-1)*5)*(p.hunter_aim&&this.random()<Math.min(.15+.03*(p.hunter_aim-1),.5)?1.5:1)});
      }
    }
    tick(dt,input={x:0,y:0}){
      if(this.phase!=="playing")return;
      const p=this.player;
      this.time+=dt;
      const nextWave=Math.min(5,1+Math.floor(this.time/45));
      if(nextWave!==this.wave){this.wave=nextWave;this.events.push("wave");}
      p.inv=Math.max(0,p.inv-dt);p.dash=Math.max(0,p.dash-dt);p.dashTime=Math.max(0,p.dashTime-dt);
      const len=Math.hypot(input.x,input.y);p.move=len>.02||p.dashTime>0;
      if(len>.02 && p.dashTime===0){p.dx=input.x/len;p.dy=input.y/len;p.angle=Math.atan2(p.dx,-p.dy);}
      if(p.move){const speed=p.dashTime>0?15:p.speed;this.nav.move(p,p.dx*speed*dt,p.dy*speed*dt);}
      this.routeClock-=dt;
      if(this.routeClock<=0){this.nav.route(this.nav.cell(p.x,p.y));this.routeClock=.10;}
      this.spawnClock-=dt;
      if(this.spawnClock<=0 && this.enemies.length<65){
        this.spawnClock=Math.max(.70,1.25-this.time*.0018)*(this.bossSent?1.75:1);
        const r=this.random(),kind=this.area==='bay'?(this.time>58&&r<.27?'maraelite':this.time>12&&r<.55?'marasailor':'maracrew'):(this.time>58&&r<.17?"mushroom":this.time>33&&r<.39?"bat":this.time>12&&r<.66?"kebing":"slime");
        this.spawn(kind);
      }
      if(this.time>=300&&!this.bossSent){
        const type=this.area==='specialization'?'mirror':this.area==='bay'?'mara':'kingslime';
        this.boss=this.spawn(type,6,12);
        if(!this.boss){const pos=this.nav.point(this.nav.nearest(p.x,p.y)),stats=creatures[type];this.boss={...pos,type,hp:stats.hp,maxHP:stats.hp,strength:1,angle:0,hit:0,seed:0,id:++this.nextId,charge:0,chargeClock:4.2};this.enemies.push(this.boss);}
        if(this.boss.type==='mirror'){this.boss.classId=this.classId;this.boss.shotClock=1.5;}
        this.bossSent=true;this.events.push("boss");
      }
      const nearby=[];
      for(const e of this.enemies){
        if(e.hp<=0)continue;
        if(e.hunterDots){for(const dot of e.hunterDots){dot.left-=dt;dot.clock-=dt;while(dot.clock<=0&&dot.left>0&&e.hp>0){dot.clock+=1;this.hurt(e,dot.damage);}}e.hunterDots=e.hunterDots.filter(dot=>dot.left>0);if(e.hp<=0)continue;}
        const stats=creatures[e.type],dist=Math.hypot(e.x-p.x,e.y-p.y);
        if(dist<10.2)nearby.push({e,dist});
        e.hit=Math.max(0,e.hit-dt);
        if(e.type==="kingslime"){
          e.chargeClock-=dt;e.charge=Math.max(0,e.charge-dt);
          if(e.chargeClock<0){e.charge=.7;e.chargeClock=4.8;this.fx("ring",e.x,e.y,"#f99e65",.65,2);}
        }
        if(e.type==="mirror"){
          e.shotClock-=dt;
          if(e.shotClock<=0&&dist<8){
            const steps=Math.max(1,Math.ceil(dist/this.nav.step));let visible=true;
            for(let i=1;i<steps;i++){const t=i/steps;if(!this.nav.fits(e.x+(p.x-e.x)*t,e.y+(p.y-e.y)*t,.05)){visible=false;break;}}
            if(visible){e.shotClock=2.4;this.fx("ring",p.x,p.y,"#c189ed",.35,1);if(p.inv<=0){p.hp=Math.max(0,p.hp-Math.max(1,Math.ceil(stats.damage*(e.strength||1)*(["kingslime","mara","mirror"].includes(e.type)?1:.40)*100/(100+(p.defense||0)*5))));p.inv=.88;this.events.push("hurt");if(!p.hp){this.phase="lost";this.events.push("end");return;}}}
          }
        }
        const target=this.nav.toward(e,p),dx=target.x-e.x,dy=target.y-e.y,dl=Math.hypot(dx,dy)||1;
        e.slow=Math.max(0,(e.slow||0)-dt);
        const speed=stats.speed*(1+.045*(this.wave-1))*(e.charge>0?2.4:1)*(e.slow>0?.48:1)*(p.hunter_protection?.85:1);
        if(dist>.33){this.nav.move(e,dx/dl*speed*dt,dy/dl*speed*dt,.085);e.angle=Math.atan2(dx,-dy);}
        if(dist<(e.type==="kingslime"?1.6:.70)&&p.inv<=0){
          if(p.hunter_dodge&&this.random()<p.hunter_dodge){p.inv=.4;continue;}
          p.hp=Math.max(0,p.hp-Math.max(1,Math.ceil(stats.damage*(e.strength||1)*(["kingslime","mara","mirror"].includes(e.type)?1:.40)*100/(100+(p.defense||0)*5))));p.inv=.88;this.events.push("hurt");
          this.fx("ring",p.x,p.y,"#ff907e",.4,1.2);
          if(!p.hp){this.phase="lost";this.events.push("end");return;}
        }
      }
      this.attackClock-=dt;
      nearby.sort((a,b)=>a.dist-b.dist);
      if(this.classId==="hunter")this.castHunter(dt,nearby);else this.castSpells(dt,nearby);
      if(this.attackClock<=0&&nearby.length){
        this.attackClock=p.interval;
        const basic=this.classId==="hunter"?"hunter_arrow":"bolt";this.animateCast(basic,nearby[0].e);
        for(let i=0;i<p.bolts;i++){
          const target=nearby[i%nearby.length].e;
          this.shots.push({x:p.x,y:p.y,oldX:p.x,oldY:p.y,target,kind:basic,start:this.time,life:.95,damage:(this.classId==="hunter"?this.hunterDamage():p.power)*(p.hunter_aim&&this.random()<Math.min(.15+.03*(p.hunter_aim-1),.5)?1.5:1)});
        }
      }
      this.pulseClock-=dt;
      if(p.aura&&this.pulseClock<=0){
        this.animateCast("aura");
        const radius=2.8+.48*p.aura;this.spellEffect("aura","impact",p,{radius});
        for(const {e,dist} of nearby)if(dist<radius)this.hurt(e,9+7*p.aura+this.weaponBonus);
        this.pulseClock=2.75;
      }
      for(const s of this.shots){
        s.life-=dt;if(s.target.hp<=0){s.life=0;continue;}
        const dx=s.target.x-s.x,dy=s.target.y-s.y,dl=Math.hypot(dx,dy),step=dt*19;
        s.oldX=s.x;s.oldY=s.y;
        if(dl<step+.24){
          this.hurt(s.target,s.damage);s.life=0;
          this.spellEffect(s.kind,"impact",s.target);
          if((s.kind==="hunter_poison"||s.kind==="hunter_bone")&&s.target.hp>0){s.target.hunterDots ||= [];s.target.hunterDots=s.target.hunterDots.filter(dot=>dot.kind!==s.kind);s.target.hunterDots.push({kind:s.kind,left:20,clock:1,damage:s.kind==="hunter_poison"?3:4});}
          if(s.kind==="ice")s.target.slow=1.2+p.ice*.3;
          if(s.kind==="fire"){const radius=1.2+p.fire*.2;
            for(const e of this.enemies)if(e!==s.target&&Math.hypot(e.x-s.target.x,e.y-s.target.y)<radius)this.hurt(e,s.damage*.7);}
        }
        else{s.x+=dx/dl*step;s.y+=dy/dl*step;}
      }
      this.shots=this.shots.filter(s=>s.life>0);this.enemies=this.enemies.filter(e=>e.hp>0);
      this.petSystem?.tick(this,dt);
      for(const gem of this.gems){
        gem.age+=dt;const dx=p.x-gem.x,dy=p.y-gem.y,dist=Math.hypot(dx,dy);
        if(dist<.55){if(gem.pet){this.petSystem?.collect(this,gem);}
          else if(gem.weapon){this.onWeaponPickup?.(gem.weapon);}
          else if(gem.armor){this.onArmor?.(gem.armor);this.events.push("armor:"+gem.armor);}
          else if(gem.material){this.materials[gem.material]++;this.events.push("stone:"+gem.material);}
          else this.xp+=gem.value;gem.taken=true;}
        else if(dist<p.magnet){const amount=Math.min(dist,dt*(3.8+3*(p.magnet-dist)));
          gem.x+=dx/dist*amount;gem.y+=dy/dist*amount;}
      }
      this.gems=this.gems.filter(g=>!g.taken);
      for(const f of this.effects)f.life-=dt;this.effects=this.effects.filter(f=>f.life>0);
      if(this.level===20)this.xp=Math.min(this.xp,this.need);
      if(this.phase==="playing"&&(this.level<20)&&this.xp>=this.need)this.levelUp();
    }
  }
  const api={Run,Harbor,creatures,upgrades,hunterUpgrades,clamp};
  if(typeof module!=="undefined")module.exports=api;else window.FiestaGame=api;
})();
