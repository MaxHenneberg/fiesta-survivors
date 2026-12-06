const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

module.exports=async function verifySkillMotion(page){
  const record=process.env.FIESTA_EFFECT_FRAMES,legacy=process.env.TEST_LEGACY_HEAL==="1";
  if(record){
    fs.mkdirSync(record,{recursive:true});
    await page.exposeFunction("saveSkillFrame",(i,url)=>fs.writeFileSync(path.join(record,String(i).padStart(3,"0")+".jpg"),Buffer.from(url.split(",")[1],"base64")));
  }
  const metrics=await page.evaluate(async ({record,legacy})=>{
    const proto=FiestaRenderer.prototype,frame=proto.frame;
    const [r,active]=await new Promise(resolve=>{proto.frame=function(run,...args){proto.frame=frame;frame.call(this,run,...args);resolve([this,run]);};});
    // Sample actual painted alpha on a flat projection. The safe hole of a ring
    // and both sides of each cone/line stay unpainted at every animation phase.
    const surface=document.createElement("canvas");surface.width=surface.height=320;
    const context=surface.getContext("2d",{willReadFrequently:true});
    const warning=Object.create(r);warning.ctx=context;warning.screen=(x,y)=>[160+x*25,160+y*25];
    const warnings=[
      {shape:{type:"circle",radius:4},yes:[1,1],no:[4.4,0]},
      {shape:{type:"circle",radius:4,inner:2},yes:[3,0],no:[0,0]},
      {shape:{type:"cone",dx:1,dy:0,radius:4,spread:Math.PI/4},yes:[2,.5],no:[-2,0]},
      {shape:{type:"line",dx:1,dy:0,length:4,width:1},yes:[2,.5],no:[2,1.4]},
    ];
    for(const item of warnings){
      let last=null;
      for(const t of [.1,.45,.83]){
        context.clearRect(0,0,320,320);warning.step=t;
        warning.drawBossWarning({x:0,y:0,...item.shape},.5);
        const alpha=xy=>context.getImageData(...warning.screen(...xy),1,1).data[3];
        if(alpha(item.yes)<20||alpha(item.no)!==0)throw Error("Incorrect warning footprint "+item.shape.type);
        const pixels=context.getImageData(0,0,320,320).data;
        if(last&&!pixels.some((v,i)=>i%4===3&&Math.abs(v-last[i])>18))throw Error("Static warning "+item.shape.type);
        last=pixels;
      }
    }
    // Even an older complete imported package cannot reinstall a retired fighter ability.
    r.spellEffects.install({fighter_shout:{cast:r.assets.spellEffects.fighter_taunt.cast}});
    if(r.spellEffects.clips.fighter_shout)throw Error("Retired fighter effect installed");
    if(legacy)delete r.spellEffects.clips.cleric_heal.impact;
    const names=["fighter_triple","cleric_heal","blessingAura","thorns"];
    const cases=names.map((id,i)=>{
      const run=new FiestaGame.Run(active.nav,()=>.9);
      run.area=active.area;run.start(0,0,0,i===0?"fighter":"cleric");run.meleeClips=r.assets.meleeAttack;
      const p=run.player;p.hp=20;run.enemies=[];
      const foes=[[1.2,-.25],[-1.4,.4],[.9,1.8],[-.65,-1.7],[2.5,1.1]].map(([x,y])=>run.spawn("slime",0,0,[p.x+x,p.y+y]));
      const target=foes[0];target.hp=target.maxHP=500;run.effects=[];
      if(i<2){p[id]=1;run.castMelee(0,[{e:target,dist:1.2}]);}
      else if(i===2){p.cleric_blessing=1;run.castMelee(0,[]);run.time=1;for(const action of run.meleeActions)action.action();}
      else{p.cleric_mentalUntil=12;target.x=p.x+.09;target.y=p.y;p.inv=0;run.damagePlayer(2,false,0,false,target);}
      const effects=run.effects.filter(e=>e.kind===id||e.type===id);
      if(!effects.length&&!(i===2&&run.blessingAura))throw Error("Missing skill event "+id);
      return {id,run,effects,start:run.time};
    });
    const w=336,h=256,make=(width,height)=>{const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;return canvas;};
    const image=make(w,h),ctx=image.getContext("2d",{willReadFrequently:true});
    function render(scene,t,withFx){
      const {id,run,effects,start}=scene;
      run.time=start+t;run.effects=withFx?effects.filter(e=>e.type==="spell"||t<e.max):[];
      for(const e of run.effects)if(e.max)e.life=e.max-t;
      if(id==="blessingAura")run.player.cleric_blessingUntil=withFx?start+12:0;
      r.forceCamera=true;r.frame(run,false,0);
      const [x,y]=r.screen(run.player.x,run.player.y,1);
      const crop=[(x-w/2)*r.dpr,(y-h/2)*r.dpr,w*r.dpr,h*r.dpr,0,0,w,h];
      ctx.drawImage(r.canvas,...crop);ctx.drawImage(r.ctx.canvas,...crop);
    }
    const metric={};
    for(const scene of cases){
      const times=scene.id==="cleric_heal"?[.62,.72,.90,1.20,1.52,1.80,2.15,2.48,2.73]:scene.id==="fighter_triple"?[.29,.37,.45,.57,.67,.79,.91,1.05]:scene.id==="thorns"?[.05,.12,.19,.26,.33,.41,.47]:[.05,.20,.38,.50,.70,.90,1.25,4.50,9.40,11.76];
      const frames=times.map(t=>{
        if(scene.id==="blessingAura"){
          // Move both equal-pose samples through the same patch of ground.
          scene.origin??={x:scene.run.player.x,y:scene.run.player.y};
          scene.run.player.x=scene.origin.x+Math.sin(t)*1.3;
          scene.run.player.y=scene.origin.y+Math.cos(t)*.65;
        }
        render(scene,t,false);const off=ctx.getImageData(0,0,w,h).data;
        render(scene,t,true);const on=ctx.getImageData(0,0,w,h).data;
        const bins=new Float32Array(w/8*h/8);let sum=0,pixels=0,amber=0,cores=0;
        for(let i=0;i<on.length;i+=4){
          const d=Math.abs(on[i]-off[i])+Math.abs(on[i+1]-off[i+1])+Math.abs(on[i+2]-off[i+2]);
          if(d<48)continue;
          if(on[i]>205&&on[i+1]>105&&on[i+1]<225&&on[i]-on[i+2]>88)amber++;
          if(on[i]>234&&on[i+1]>215&&on[i+2]>125&&on[i+1]-on[i+2]>18)cores++;
          const x=(i/4)%w,y=Math.floor(i/(4*w));bins[(y>>3)*(w/8)+(x>>3)]+=d;sum+=d;pixels++;
        }
        // Normalize energy: a static sprite fading in/out has essentially zero travel.
        for(let i=0;i<bins.length;i++)bins[i]/=sum||1;
        if(scene.id==="blessingAura"&&(amber<200||cores<80))throw Error("Missing fire or white-gold cores at "+t+": "+[amber,cores]);
        return {bins,pixels};
      });
      const motion=frames.slice(1).map((next,i)=>next.bins.reduce((sum,n,j)=>sum+Math.abs(n-frames[i].bins[j]),0)/2);
      metric[scene.id]={covered:frames.map(f=>f.pixels),motion:motion.map(n=>+n.toFixed(3))};
    }
    if(record){
      const film=make(w*2,(h+28)*2),out=film.getContext("2d");
      const labels=["Krieger · Dreifachschlag","Kleriker · Heilung","Kleriker · Segnung","Kleriker · Standhalten"];
      for(let i=0;i<70;i++){
        for(const [j,test] of cases.entries()){
          const t=i/24,x=j%2*w,y=Math.floor(j/2)*(h+28);
          render(test,t,true);out.drawImage(image,x,y+28);
          out.fillStyle="#132427";out.fillRect(x,y,w,28);out.fillStyle="#fff";out.font="15px sans-serif";out.fillText(labels[j],x+10,y+19);
        }
        await window.saveSkillFrame(i,film.toDataURL("image/jpeg",.92));
      }
    }
    return metric;
  },{record:Boolean(record),legacy});
  console.log("Differential effect motion at gameplay scale",JSON.stringify(metrics));
  for(const [id,{covered,motion}] of Object.entries(metrics)){
    assert(covered.filter(n=>n>80).length>=4,id+" coverage "+covered);
    assert(motion.filter(n=>n>.18).length>=3,id+" spatial motion "+motion);
  }
};
