/* Draw the imported NIF geometry, flip textures and sampled emitter particles in world space. */
(() => {
  "use strict";
  const vertex = `
    precision highp float;
    attribute vec3 aPosition;
    attribute vec2 aUV;
    attribute vec4 aColor;
    attribute float aRadius,aAge;
    uniform mat4 uNode;
    uniform mat3 uBasis;
    uniform vec4 uObject,uView,uUV;
    uniform vec2 uOrigin,uPitch;
    uniform vec3 uStyle;
    uniform float uTrail;
    varying vec2 vUV;
    varying vec4 vColor;
    void main(){
      if(uStyle.x<-.5){
        gl_Position=vec4(aPosition.xy,0.,1.);gl_PointSize=1.;
        vUV=aUV;vColor=vec4(1.);return;
      }
      vec3 local=(uNode*vec4(aPosition,1.)).xyz;
      if(uStyle.x>2.5){
        // The rune mesh is modelled in XY. Its CS parent rotates it up in front of the chest.
        local=vec3(aPosition.xy*vec2(length(uNode[0].xyz),length(uNode[1].xyz)),0.);
      }else if(uStyle.x>1.5)local=uNode[3].xyz;
      local.y-=uTrail*aAge;
      local=uBasis*local;
      vec2 plane=vec2(dot(local.xy,vec2(uObject.x,-uObject.y)),dot(local.xy,uObject.yx))*uObject.z;
      vec2 offset=vec2(plane.x,plane.y*uPitch.x+local.z*uObject.z*uPitch.y);
      if(uStyle.x>1.5&&uStyle.x<2.5){
        vec2 billboard=aPosition.xy;
        if(uStyle.z>.5){
          // Align the native projectile streak with the projected flight path.
          vec2 forward=normalize(vec2(-uObject.y,uObject.x*uPitch.x));
          billboard=forward*aPosition.x+vec2(-forward.y,forward.x)*aPosition.y;
        }
        offset+=billboard*length(uNode[0].xyz)*uObject.z;
      }
      gl_Position=vec4(uOrigin+offset*uView.xy,0.,1.);
      gl_PointSize=max(1.,aRadius*2.*uObject.z*uView.z);
      vUV=aUV*uUV.xy+uUV.zw;vColor=vec4(aColor.rgb,aColor.a*uObject.w);
    }`;
  const fragment = `
    precision highp float;
    uniform sampler2D uTex;
    uniform vec2 uClamp;
    uniform vec3 uStyle;
    varying vec2 vUV; varying vec4 vColor;
    // Periodic angular fields keep the seam closed. Different speeds at the
    // root and tips curl and split the rising flames without repeating sprites.
    vec4 holyFire(float angle,float height,float time,float beat){
      float a=angle+.045*sin(angle*7.+time*2.9-height*5.)
                   +height*.035*sin(angle*11.-time*2.1+height*4.);
      float pocket=.5+.5*sin(a*7.+1.8*sin(a*3.-time*1.3)+time*.8);
      float tongue=.5+.5*sin(a*22.+2.7*sin(a*5.-time*2.2)+height*4.);
      float flicker=.5+.5*sin(a*13.-time*5.1+height*3.1);
      float peak=.09+.19*pocket+(.29+.29*pocket)*pow(tongue,2.4)+.09*flicker+.055*beat;
      float flame=1.-smoothstep(peak-.13,peak+.035,height);
      float root=smoothstep(0.,.07,height);
      float heat=clamp((peak-height)*2.4+.22*sin(17.*a+height*7.-time*3.)-.10*cos(8.*a-height*9.+time),0.,1.);
      vec3 color=mix(vec3(.98,.41,.075),vec3(1.,.76,.22),smoothstep(.05,.46,heat));
      color=mix(color,vec3(1.,.985,.80),smoothstep(.61,.97,heat));
      float alpha=root*flame*(.47+.40*heat);
      // Widely spaced glowing embers detach, drift upwards and fade with age.
      float cell=angle*3.81971863,seed=mod(floor(cell),24.);
      float rise=fract(time*(.72+.14*sin(seed))+seed*.373);
      float x=(fract(cell)-.5-.14*sin(rise*5.+seed))*4.;
      float y=(height-.22-.69*rise)*23.;
      float spark=exp(-5.*(x*x+y*y))*(1.-rise)*smoothstep(0.,.14,rise);
      return vec4(mix(color,vec3(1.,.92,.56),spark),max(alpha,spark));
    }
    void main(){
      if(uStyle.x<-1.5){
        float radial=1.-smoothstep(.0,.56,abs(vUV.y-.59));
        float ember=.5+.5*sin(vUV.x*11.+sin(4.*vUV.x+uStyle.y)-uStyle.y*2.);
        gl_FragColor=vec4(1.,.61+.13*ember,.16,radial*(.25+.13*ember+.06*uStyle.z));
        return;
      }
      if(uStyle.x<-.5){gl_FragColor=holyFire(vUV.x,vUV.y,uStyle.y,uStyle.z);return;}
      vec2 uv=mix(vUV,clamp(vUV,.0001,.9999),uClamp);
      vec4 t=texture2D(uTex,uStyle.x>.5&&uStyle.x<1.5?gl_PointCoord:uv);
      vec4 c=t*vColor;
      if(c.a<.002)discard;
      if(uStyle.y>.5)c.rgb*=vColor.a;
      gl_FragColor=c;
    }`;
  const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  const identityBasis=new Float32Array([1,0,0,0,1,0,0,0,1]);
  function staffBasis(axis){
    const length=Math.hypot(...axis);if(length<.0001)return identityBasis;
    const z=axis.map(v=>v/length),ref=Math.abs(z[2])<.9?[0,0,1]:[0,1,0];
    let x=[ref[1]*z[2]-ref[2]*z[1],ref[2]*z[0]-ref[0]*z[2],ref[0]*z[1]-ref[1]*z[0]];
    const size=Math.hypot(...x);x=x.map(v=>v/size);
    const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
    return new Float32Array([...x,...y,...z]);
  }

  class SpellEffects {
    constructor(renderer,data,decode){
      this.r=renderer;
      this.shotOrigins=new WeakMap();
      const gl=this.gl=renderer.gl;
      const program=this.program=gl.createProgram();
      for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program,shader);
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      this.loc={};
      for(const key of ["uNode","uBasis","uObject","uOrigin","uPitch","uView","uStyle","uTrail","uUV","uClamp"])
        this.loc[key]=gl.getUniformLocation(program,key);
      for(const key of ["aPosition","aUV","aColor","aRadius","aAge"])
        this.loc[key]=gl.getAttribLocation(program,key);
      this.factors=[gl.ONE,gl.ZERO,gl.SRC_COLOR,gl.ONE_MINUS_SRC_COLOR,gl.DST_COLOR,gl.ONE_MINUS_DST_COLOR,
        gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.DST_ALPHA,gl.ONE_MINUS_DST_ALPHA,gl.SRC_ALPHA_SATURATE];
      this.fireStrip=new Float32Array(2*97*4);
      this.fireBuffer=renderer.buffer(this.fireStrip);
      this.clips={};this.decode=decode;this.install(data);
    }
    install(data){
      const renderer=this.r,decode=this.decode,gl=this.gl;
      for(const [kind,stages] of Object.entries(data)){
        if(kind.startsWith("fighter_")&&!FiestaGame.meleeUpgrades.fighter.some(skill=>skill.id===kind))continue;
        this.clips[kind]={};
        for(const [stage,clip] of Object.entries(stages)){
          const layers=clip.layers.map(layer=>{
            const indices=decode(layer.i,Uint16Array);
            const groundRune=stage==="cast"&&layer.textures[0]==="magicjin.dds";
            // Previously cached +11 maces/staves used an unscoped Ball.dds from another
            // NIF. The bundled +11 bow clip already carries the identical original bitmap.
            const textures=clip.source==="ItemEffect026"&&renderer.assets.textures?.["ItemEffect046/ball.dds"]
              ?layer.textures.map(t=>t==="ball.dds"?"ItemEffect046/ball.dds":t):layer.textures;
            return {...layer,textures,groundRune,p:renderer.buffer(decode(layer.p,Float32Array)),uv:renderer.buffer(decode(layer.uv,Float32Array)),
              i:renderer.buffer(indices,gl.ELEMENT_ARRAY_BUFFER),count:indices.length,m:decode(layer.m,Float32Array)};
          });
          const particles=clip.particles.map(emitter=>{
            const frames=emitter.frames.map(frame=>decode(frame,Float32Array));
            const array=new Float32Array(frames.reduce((size,frame)=>size+frame.length,0));
            let offset=0;
            const ranges=frames.map(frame=>{
              array.set(frame,offset);const range=[offset/9,frame.length/9];offset+=frame.length;return range;
            });
            return {t:emitter.t,blend:emitter.blend,worldSpace:emitter.worldSpace===true,buffer:renderer.buffer(array),ranges};
          });
          this.clips[kind][stage]={count:clip.count,duration:clip.duration,impactOffset:clip.impactOffset||0,layers,particles};
        }
      }
    }
    attribute(key,buf,size,stride=0,offset=0){
      const gl=this.gl,i=this.loc[key];
      gl.enableVertexAttribArray(i);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride,offset);
    }
    style(mode,blend,texture,alignBillboard=false){
      const gl=this.gl;
      gl.blendFunc(this.factors[blend[0]],this.factors[blend[1]]);
      gl.uniform3f(this.loc.uStyle,mode,blend[0]===0?1:0,alignBillboard?1:0);
      gl.bindTexture(gl.TEXTURE_2D,this.r.textures[texture]);
    }
    clip(kind,stage,x,y,z,angle,age,scale=.043,trail=0,ground=false,basis=identityBasis,opacity=1){
      const clip=this.clips[kind]?.[stage];if(!clip)return;
      if(age<0)return;
      if(stage==="impact")age+=clip.impactOffset;
      if(stage!=="flight"&&age>=clip.duration)return;
      const time=stage==="flight"?age%clip.duration:age;
      const frame=Math.min(clip.count-1,Math.round(time/clip.duration*(clip.count-1)));
      const gl=this.gl,l=this.loc,r=this.r,[sx,sy]=r.screen(x,y,z);
      gl.uniformMatrix3fv(l.uBasis,false,basis);
      gl.uniform2f(l.uOrigin,2*sx/r.w-1,1-2*sy/r.h);
      gl.uniform1f(l.uTrail,0);
      for(const key of ["aColor","aAge","aRadius"])gl.disableVertexAttribArray(l[key]);
      gl.vertexAttrib1f(l.aRadius,1);gl.vertexAttrib1f(l.aAge,0);
      const co=Math.cos(angle),si=Math.sin(angle);
      for(const part of clip.layers){
        if(part.groundRune!==ground)continue;
        const [alpha,texture]=part.frames[frame];if(alpha<=.002)continue;
        const alignBillboard=kind==="enemy_karatempler"&&stage==="flight"&&part.billboard;
        this.style(ground?3:part.billboard?2:0,part.blend,part.textures[texture],alignBillboard);
        gl.uniform4f(l.uObject,co,si,scale,alpha*opacity);
        gl.uniform2f(l.uClamp,...(part.uvClamp||[0,0]));
        if(part.uvMotion){
          const [sx,sy,du,dv]=part.uvMotion[frame],center=part.uvCenter||[0,0];
          gl.uniform4f(l.uUV,sx,sy,du+center[0],dv+center[1]);
        }
        else gl.uniform4f(l.uUV,1,1,0,0);
        const off=part.m.length===16?0:frame*16;
        gl.uniformMatrix4fv(l.uNode,false,part.m.subarray(off,off+16));
        gl.vertexAttrib4f(l.aColor,...part.tint,1);
        this.attribute("aPosition",part.p,3);this.attribute("aUV",part.uv,2);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,part.i);
        gl.drawElements(gl.TRIANGLES,part.count,gl.UNSIGNED_SHORT,0);
      }
      if(ground)return;
      gl.uniformMatrix4fv(l.uNode,false,identity);
      gl.uniform4f(l.uObject,co,si,scale,kind==="fog"?.19:opacity);gl.uniform1f(l.uTrail,trail);
      gl.disableVertexAttribArray(l.aUV);gl.vertexAttrib2f(l.aUV,0,0);
      for(const em of clip.particles){
        const [start,count]=em.ranges[frame];if(!count)continue;
        // Enemy effects follow the original NIF's world/local particle flag.
        // Only world-space particles remain behind as the projectile moves.
        gl.uniform1f(l.uTrail,kind.startsWith("enemy_")&&!em.worldSpace?0:trail);
        this.style(1,em.blend,em.t);
        this.attribute("aPosition",em.buffer,3,36);this.attribute("aRadius",em.buffer,1,36,12);
        this.attribute("aColor",em.buffer,4,36,16);this.attribute("aAge",em.buffer,1,36,32);
        gl.drawArrays(gl.POINTS,start,count);
      }
    }
    drawHolyFire(run){
      const gl=this.gl,c=this.loc,p=run.player,skill=FiestaBalance.player.skills.cleric.blessing;
      const t=run.time-(run.blessingAura?.start??0),beat=(1-t%skill.pulse_interval/skill.pulse_interval)**3;
      // Overlapping wisps lean outward from a low bed of coals. The second
      // surface gives side-on flames width; both sit behind the actor pass.
      this.attribute("aPosition",this.fireBuffer,2,16);this.attribute("aUV",this.fireBuffer,2,16,8);
      for(const key of ["aColor","aRadius","aAge"])gl.disableVertexAttribArray(c[key]);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      for(let layer=-1;layer<2;layer++){
        this.fireSurface(p,skill.radius,t,layer);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,this.fireStrip);
        gl.uniform3f(c.uStyle,layer<0?-2:-1,t+layer*2.35,beat);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,this.fireStrip.length/4);
      }
    }
    fireSurface(p,reach,t,layer){
      const r=this.r;
      let index=0;
      for(let i=0;i<=96;i++){
        const a=i/96*2*Math.PI;
        const glow=layer<0;
        const radius=glow?reach*.73:reach*(.86+.044*layer+.032*Math.sin(7*a+t*1.7+layer)+.018*Math.sin(13*a-t*1.9));
        const dx=Math.cos(a),dy=Math.sin(a),lean=reach*(glow ? .27 : layer ? .10 : .075);
        const x=p.x+dx*radius,y=p.y+dy*radius;
        const up=r.screen(x+dx*lean,y+dy*lean,glow ? .035 : layer ? 1.63 : 1.04);
        const foot=r.screen(x,y,.035);
        // Project both ends of each upright strip from the actual terrain height.
        for(let top=0;top<=1;top++){
          const point=top?up:foot;
          this.fireStrip[index++]=2*point[0]/r.w-1;this.fireStrip[index++]=1-2*point[1]/r.h;
          this.fireStrip[index++]=a;this.fireStrip[index++]=top;
        }
      }
    }
    draw(run,ground=false,weapon=null){
      const gl=this.gl,r=this.r,l=this.loc;
      gl.useProgram(this.program);gl.enable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
      gl.uniform2f(l.uPitch,r.sin,r.cos);gl.uniform4f(l.uView,2*r.px/r.w,2*r.px/r.h,r.px*r.dpr,0);
      if(ground&&run.player.cleric_blessingUntil>run.time)this.drawHolyFire(run);
      if(ground&&run.area==="promotion"&&run.promotion?.scene!=="grove"){
        const trial=run.promotion,spin=trial?.spin;
        const stage=spin?"move"+(spin.result+1):"off";
        const clip=this.clips.promotionRoulette?.[stage];
        if(clip){
          const progress=spin?.progress||0;
          this.clip("promotionRoulette",stage,0,0,1.02,-r.cam.angle,
            Math.min(clip.duration-.001,clip.duration*progress),.02);
        }
      }
      if(!ground&&run.promotion?.phase==="portal"){
        const portal=run.promotion.portal,clip=this.clips.promotionPortal?.flight;
        if(clip)this.clip("promotionPortal","flight",portal.x,portal.y,.03,0,(run.time-run.promotion.portalOpened)%clip.duration,.034);
      }
      for(const f of run.effects){
        if(f.type!=="spell")continue;
        const age=run.time-f.start-(f.delay||0);if(age<0)continue;
        if(ground){
          if(f.stage==="cast")this.clip(f.kind,"cast",run.player.x,run.player.y,.09,run.player.angle,age,.043,0,true);
          continue;
        }
        // Mage casts use the ground-rune pass. The other classes also have native foreground cues.
        if(f.stage==="cast"){
          if(f.kind==="iceMeteor")this.clip(f.kind,"cast",f.x,f.y,.65,f.angle||0,age,.026);
          if(f.kind.startsWith("fighter_")||f.kind.startsWith("cleric_")){
            const anchor=f.target||(f.height!==undefined?f:run.player);
            if(f.target?.hp<=0)continue;
            const height=f.target?(FiestaGame.creatures[f.target.type]?.size||1)+(f.target.type==="bat"?.68:0):f.height??.09;
            const kind=f.kind;
            this.clip(kind,"cast",anchor.x,anchor.y,height,(f.angle??run.player.angle)-r.cam.angle,age,kind==="cleric_heal"?.031:kind==="fighter_triple"?.033:.022);
          }
          if(f.kind.startsWith("hunter_")){
            const kind=f.kind==="hunter_poison"&&run.weaponType==="crossbow"?"hunter_poison_crossbow":f.kind;
            this.clip(kind,"cast",run.player.x,run.player.y,.09,(run.player.cast?.angle||0)-r.cam.angle,age,.035);
          }
          continue;
        }
        if(f.kind==="cleric_heal"&&f.stage==="impact"){
          // AE00717 is Op_World: Heal always targets the cleric in this game.
          // Archives predating its NIF still have the animated HealingStart rings.
          const complete=Boolean(this.clips.cleric_heal?.impact);
          if(complete)this.clip(f.kind,"impact",run.player.x,run.player.y,.09,0,age,.030);
          else{
            // The old archive retains the native flare and expanding ring meshes at NIF Z=75.
            // Raise two waves of that local artwork from the healed character's feet to head.
            for(const delay of [0,.28]){
              const t=(age-delay)/1.20;if(t<0||t>=1)continue;
              const scale=.029,base=.1+2.35*t-75*scale;
              this.clip(f.kind,"cast",run.player.x,run.player.y,base,0,1.30+.37*t,scale,0,false,identityBasis,Math.min(1,t*8,(1-t)*6));
            }
          }
          continue;
        }
        if(f.stage==="flight"){
          const progress=age/.17;if(progress>=1)continue;
          const dx=f.toX-f.x,dy=f.toY-f.y;
          this.clip(f.kind,"flight",f.x+dx*progress,f.y+dy*progress,.9,Math.atan2(-dx,dy),age,.055,80);
        }else{
          const cast=f.stage==="cast",p=cast?run.player:f;
          // The original Citra ground circles are roughly 300 native units across their radius.
          const scale=f.radius?f.radius/(["iceMeteor","stormCast"].includes(f.kind)?300:135):.043;
          const opacity=f.kind==="stormCast"?.55:f.kind==="iceMeteor"?.76:1;
          this.clip(f.kind,f.stage,p.x,p.y,f.ground||f.kind==="aura"||f.kind==="hunter_multi"?.1:.6,f.angle??0,age,scale,0,false,identityBasis,opacity);
        }
      }
      if(ground&&run.dungeon && this.clips.fog){
        for(let i=0;i<run.dungeon.cleared.length;i++){
          const [left,bottom,right,top]=run.nav.rooms[i].bounds;
          const spanX=r.w/(2*r.px)+4,spanY=r.h/(2*r.px*r.sin)+4;
          for(let col=left+1.6;col<right;col+=4.6)for(let row=bottom+1.6;row<top;row+=4.2){
            const seed=col*78.51+row*132.83;
            const x=col+1.4*Math.sin(seed),y=row+1.45*Math.cos(seed*3.71);
            if(Math.abs(x-r.cam.x)>spanX||Math.abs(y-r.cam.y)>spanY)continue;
            if(run.fogDistance(i,x,y)>0||run.nav.wall(run.nav.cell(x,y)))continue;
            this.clip('fog','flight',x,y,.1,0,run.time+x*.29+y*.16,.038);
          }
        }
      }
      if(!ground&&run.area==="mine")for(const hazard of run.dungeon.hazards){
        if(hazard.kind!=="tornado")continue;
        // Hold the authored rotation in motion without restarting the KF's fade-in.
        const duration=this.clips.mineTornado?.flight?.duration;
        if(!duration)continue;
        const age=run.time-hazard.start;
        const sample=age<.52?age:.52+(age-.52)%Math.min(.74,duration-.53);
        this.clip("mineTornado","flight",hazard.x,hazard.y,.14,0,sample,.030,0,false,identityBasis,.74);
      }
      if(!ground)for(const s of run.shots){
        const age=run.time-s.start;
        if(age<0)continue;
        const hunter=s.kind?.startsWith("hunter_");
        let x=s.x,y=s.y,z=.95;
        if(hunter&&weapon?.length===2){
          let origin=this.shotOrigins.get(s);
          const distance=Math.hypot(s.target.x-s.x,s.target.y-s.y);
          if(!origin){
            const [a,b]=weapon;
            origin={dx:(a.x+b.x)/2-x,dy:(a.y+b.y)/2-y,dz:(a.z+b.z)/2-z,range:distance};
            this.shotOrigins.set(s,origin);
          }
          const weight=Math.min(1,distance/Math.max(.01,origin.range));
          x+=origin.dx*weight;y+=origin.dy*weight;z+=origin.dz*weight;
        }
        const dx=s.target.x-x,dy=s.target.y-y;
        const angle=hunter?Math.atan2(dx,-dy)-r.cam.angle:Math.atan2(-dx,dy);
        this.clip(s.kind,"flight",x,y,z,angle,age,.043,hunter?-100:100);
      }
      if(!ground&&run.boss?.hp>0){
        const boss=run.boss;
        for(const light of boss.lights||[]){
          this.clip("bossGraveLight","flight",light.x,light.y,.53,0,run.time-light.born+.68,.039);
        }
        const {cast}=boss,spawn=this.clips.bossGraveSpawn?.impact;
        if(spawn&&cast?.lightSpawns&&!cast.resolved){
          const progress=(run.time-cast.start)/(cast.impact-cast.start);
          for(const point of cast.lightSpawns)this.clip("bossGraveSpawn","impact",point.x,point.y,.15,0,progress*spawn.duration,.027);
        }
      }
      if(!ground)for(const enemy of run.enemies){
        if(enemy.hp<=0||enemy.maraPuzzle||!(enemy.stunnedUntil>run.time))continue;
        const height=FiestaGame.creatures[enemy.type].size;
        const head=height*.9+(enemy.type==="bat"?.68:0);
        this.clip("bossHeadStun","flight",enemy.x,enemy.y,head,0,run.time-(enemy.stunnedSince??run.time),Math.max(.05,height*.03));
      }
      if(!ground&&run.boss?.drain){
        const {boss,player}=run;
        const age=run.time-(boss.drain.until-3.1),angle=Math.atan2(player.x-boss.x,boss.y-player.y);
        this.clip("zombieDrain","flight",boss.x,boss.y,.7,angle,age,.026);
        this.clip("zombieDrainTarget","flight",player.x,player.y,.7,angle,age,.022);
      }
      if(!ground)for(const shot of run.enemyShots||[]){
        // Native effects use the same 50-units-per-game-unit scale as terrain.
        // Preserve world-space particle positions using the actual shot speed.
        const scale=.02;
        this.clip(shot.kind,"flight",shot.x,shot.y,.95,Math.atan2(-shot.dx,shot.dy)-r.cam.angle,run.time-shot.start,scale,shot.speed/scale);
      }
      const weaponClip=(run.classId==="fighter"?"fighterWeapon":run.classId==="hunter"?"hunterWeapon":"weapon")+run.weaponLevel;
      if(!ground&&this.clips[weaponClip])for(const socket of weapon||[]){
        const basis=socket.axis?staffBasis(socket.axis):identityBasis;
        this.clip(weaponClip,"flight",socket.x,socket.y,socket.z,(basis===identityBasis?socket.angle:0)-r.cam.angle,r.step,.035,0,false,basis);
      }
      if(!ground&&this.clips.drop)for(const g of run.gems){
        // Native ground-item particles are scaled to the survivors camera;
        // the offset starts the loop after its initial emitter warm-up.
        const [sx,sy]=r.screen(g.x,g.y,.10),margin=r.px*4;
        if(sx < -margin || sy < -margin || sx > r.w+margin || sy > r.h+margin)continue;
        this.clip('drop','flight',g.x,g.y,.10,0,(g.age||0)+1,.022);
      }
      for(const key of ["aPosition","aColor","aAge","aUV","aRadius"])gl.disableVertexAttribArray(l[key]);
      gl.useProgram(r.sceneProgram);
      for(const key of ["aPos","aNext","aNormal","aUV"])gl.enableVertexAttribArray(r.locations[key]);
      gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    }
  }
  window.FiestaSpellEffects=SpellEffects;
})();
