const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");

// Exercise every stage with the converted pack and the same WebGL draw path as a run.
module.exports=async function verifySpells(page,dir){
  const result=await page.evaluate(async()=>{
    const proto=FiestaRenderer.prototype,frame=proto.frame;
    const renderer=await new Promise(resolve=>{
      proto.frame=function(...args){proto.frame=frame;frame.apply(this,args);resolve(this);};
    });
    const stage=document.createElement("div");
    stage.style.cssText="position:fixed;left:-1000px;top:0;width:640px;height:400px";
    const world=document.createElement("canvas"),overlay=document.createElement("canvas");
    world.style.cssText=overlay.style.cssText="position:absolute;width:640px;height:400px";
    stage.append(world,overlay);document.body.append(stage);
    const sample=new FiestaRenderer(world,overlay,renderer.assets);
    const sheet=document.createElement("canvas");sheet.width=720;sheet.height=690;
    const ctx=sheet.getContext("2d"),counts=[];
    try{
      await sample.ready;
      const run=new FiestaGame.Run(new FiestaGame.Harbor(renderer.assets.nav));run.start();
      const {x,y}=run.player;

      function capture(){
        sample.frame(run,false,0);
        const gl=sample.gl;
        const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        if(gl.getError()!==gl.NO_ERROR)throw Error("WebGL error drawing a spell");
        return bytes;
      }
      sample.forceCamera=true;
      const reference=capture();
      for(const [row,kind] of ["bolt","fire","ice","lightning","aura"].entries()){
        for(const [col,phase] of ["cast","flight","impact"].entries()){
          const clip=renderer.assets.spellEffects[kind][phase];if(!clip)continue;
          let best=-1;
          for(const fraction of [.16,.39,.66]){
            run.time=clip.duration*fraction;
            run.effects=[];run.shots=[];
            if(phase==="flight"){
              if(kind==="lightning"){
                run.time=.17*fraction;
                run.effects=[{type:"spell",stage:"flight",kind,start:0,x:x-2,y,toX:x+2,toY:y}];
              }else run.shots=[{kind,start:0,x,y,target:{x:x+2,y:y+1}}];
            }else run.effects=[{type:"spell",stage:phase,kind,start:0,x,y}];
            const actual=capture();let changed=0;
            for(let k=0;k<reference.length;k+=4){
              if(Math.abs(reference[k]-actual[k])+Math.abs(reference[k+1]-actual[k+1])+Math.abs(reference[k+2]-actual[k+2])>24)changed++;
            }
            if(changed>best){
              best=changed;
              const cropWidth=world.width*.45,cropHeight=cropWidth*126/240;
              ctx.drawImage(world,(world.width-cropWidth)/2,(world.height-cropHeight)/2,cropWidth,cropHeight,col*240,row*138,240,126);
            }
          }
          counts.push([kind,phase,best]);ctx.fillStyle="#203437";ctx.fillRect(col*240,row*138+118,240,20);
          ctx.fillStyle="#fff";ctx.font="12px sans-serif";ctx.fillText(clip.source,col*240+5,row*138+132);
        }
      }
      // Only the original blue storm cloud and its turquoise rim are imported; no lightning or orb.
      const cloud=renderer.assets.spellEffects.lightningPulse.impact;
      if(cloud.source!=='LightningBoltLEA1_CS'||cloud.layers.length!==0||cloud.particles.length!==2||!['smog_00.dds','smoke02.dds'].every(t=>cloud.particles.some(p=>p.t.endsWith('/'+t))))
        throw Error('Set pulse must contain only the original cloud and rim emitters');
      // Exercise a real set pulse through the simulation and render its native impact clip.
      const previousTestRun=window.__testRun,pulseRun=new FiestaGame.Run(new FiestaGame.Harbor(renderer.assets.nav),()=>.99);window.__testRun=previousTestRun;
      pulseRun.start(0,0,0,'mage','bow',{jewelry:{hp:0,damage:0,lightningJumps:true,lightningPulse:true}});
      pulseRun.spawnClock=999;pulseRun.attackClock=999;pulseRun.pulseClock=999;
      const target={id:9001,x:pulseRun.player.x+1,y:pulseRun.player.y,type:'slime',hp:1000,maxHP:1000,hit:0,seed:1,angle:0,stunnedUntil:100};
      pulseRun.enemies=[target];pulseRun.player.lightning=1;pulseRun.castSpells(0,[{e:target,dist:1}]);pulseRun.spellClocks.lightning=999;
      pulseRun.effects=[];pulseRun.tick(FiestaBalance.jewelry.lightning_set.pulse_interval+.01);
      const pulseEffects=pulseRun.effects.filter(effect=>effect.type==='spell'&&effect.kind==='lightningPulse'&&effect.stage==='impact');
      if(!pulseEffects.length)throw Error('Set pulse did not create an original lightning cloud');
      pulseRun.time+=.2;const allPulseEffects=pulseRun.effects;pulseRun.effects=allPulseEffects.filter(effect=>effect.type!=='spell');
      sample.frame(pulseRun,false,0);const gl=sample.gl,withoutPulse=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,withoutPulse);
      pulseRun.effects=allPulseEffects;sample.frame(pulseRun,false,0);const withPulse=new Uint8Array(withoutPulse.length);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,withPulse);
      let pulsePixels=0;for(let i=0;i<withPulse.length;i+=4)if(Math.abs(withPulse[i]-withoutPulse[i])+Math.abs(withPulse[i+1]-withoutPulse[i+1])+Math.abs(withPulse[i+2]-withoutPulse[i+2])>24)pulsePixels++;
      const pulseImage=world.toDataURL('image/png');
      // The cloud remains centered on its struck target under camera rotation.
      const follow=sample.followCamera.bind(sample),cloudPositions=[];
      for(const angle of [0,Math.PI/2,Math.PI]){
        sample.followCamera=(...args)=>{follow(...args);sample.cam.angle=angle;};
        pulseRun.effects=allPulseEffects.filter(effect=>effect.type!=='spell');sample.frame(pulseRun,false,0);
        const before=new Uint8Array(withoutPulse.length);gl.readPixels(0,0,world.width,world.height,gl.RGBA,gl.UNSIGNED_BYTE,before);
        pulseRun.effects=allPulseEffects;sample.frame(pulseRun,false,0);
        const after=new Uint8Array(before.length);gl.readPixels(0,0,world.width,world.height,gl.RGBA,gl.UNSIGNED_BYTE,after);
        let n=0,cx=0,cy=0;for(let i=0;i<after.length;i+=4)if(Math.abs(after[i]-before[i])+Math.abs(after[i+1]-before[i+1])+Math.abs(after[i+2]-before[i+2])>24){const px=i/4;n++;cx+=px%world.width;cy+=world.height-Math.floor(px/world.width);}
        const [tx,ty]=sample.screen(target.x,target.y,1.9);
        cloudPositions.push({n,error:Math.hypot(cx/n/sample.dpr-tx,cy/n/sample.dpr-ty)});
      }
      sample.followCamera=follow;
      // Every cast is limited to its native ground glyph, when present.
      let castExtra=0;
      for(const kind of ["bolt","fire","ice","lightning","aura"]){
        run.time=.36;run.shots=[];run.effects=[{type:"spell",stage:"cast",kind,start:0}];
        const actualCast=capture(),cast=sample.spellEffects.clips[kind].cast;
        const layers=cast.layers,particles=cast.particles;
        cast.layers=layers.filter(layer=>layer.textures.includes("magicjin.dds"));cast.particles=[];
        const groundOnly=capture();cast.layers=layers;cast.particles=particles;
        for(let i=0;i<groundOnly.length;i+=4)
          if(actualCast[i]!==groundOnly[i]||actualCast[i+1]!==groundOnly[i+1]||actualCast[i+2]!==groundOnly[i+2])castExtra++;
      }
      const clip=sample.spellEffects.clips.bolt.cast;
      clip.layers=clip.layers.filter(layer=>layer.textures.includes("magicjin.dds"));
      clip.particles=[];
      // Verify the rune's position and that opaque character pixels occlude it.
      run.time=.36;run.shots=[];
      const glyphs=[];
      for(const [dx,dy,angle] of [[0,0,0],[1.5,-1,1.7]]){
        Object.assign(run.player,{x:x+dx,y:y+dy,angle});
        run.effects=[];
        const actor=sample.actor,plain=capture();
        sample.actor=()=>{};
        const terrain=capture();
        run.effects=[{type:"spell",stage:"cast",kind:"bolt",start:0}];
        const glyph=capture();sample.actor=actor;const composed=capture();
        const differs=(a,b,i)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24;
        let cx=0,cy=0,n=0,overlap=0,overdraw=0;
        for(let i=0;i<glyph.length;i+=4){
          if(!differs(glyph,terrain,i))continue;
          const pixel=i/4;n++;cx+=pixel%world.width+.5;cy+=world.height-Math.floor(pixel/world.width)-.5;
          // Leave antialiased model edges out of the opaque-interior sample.
          const neighbors=[i,i-4,i+4,i-4*world.width,i+4*world.width];
          if(neighbors.every(j=>differs(plain,terrain,j))){
            overlap++;if(differs(plain,composed,i))overdraw++;
          }
        }
        const [fx,fy]=sample.screen(run.player.x,run.player.y,.09);
        glyphs.push({n,overlap,overdraw,error:Math.hypot(cx/n/sample.dpr-fx,cy/n/sample.dpr-fy)});
      }
      return {counts,glyphs,castExtra,pulsePixels,pulseImage,cloudPositions,image:sheet.toDataURL("image/jpeg",.9)};
    }finally{sample.gl.getExtension("WEBGL_lose_context")?.loseContext();stage.remove();}
  });
  for(const [kind,phase,changed] of result.counts){
    if(phase==="cast"&&!['bolt','aura'].includes(kind))assert.equal(changed,0,kind+" cast must not obscure the character");
    else assert(changed>=20,kind+" "+phase+" pixels "+changed);
  }
  assert.equal(result.castExtra,0,"Casts must not render extra glow");
  assert(result.pulsePixels>=20,'Set pulse must visibly render the original lightning cloud');
  for(const p of result.cloudPositions)assert(p.n>=20&&p.error<55,'Cloud must remain on the struck enemy: '+JSON.stringify(p));
  fs.writeFileSync(path.join(dir,'lightning-set-pulse.png'),Buffer.from(result.pulseImage.split(',')[1],'base64'));
  for(const g of result.glyphs){
    assert(g.n>100&&g.error<5,"Glyph must encircle the feet: "+JSON.stringify(g));
    assert(g.overlap>10&&g.overdraw/g.overlap<.12,"Mage must occlude the ground glyph: "+JSON.stringify(g));
  }
  console.log("Ground glyph",result.glyphs);
  fs.writeFileSync(path.join(dir,"spell-effects.jpg"),Buffer.from(result.image.split(",")[1],"base64"));
  console.log("Native spell stages rendered",result.counts.map(([k,p,n])=>k+"/"+p+"="+n).join(" "));
};
