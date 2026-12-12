/* Native WebGL: sampled KF poses share the original NIF indices, UVs and materials. */
(() => {
  "use strict";
  const vertex = `
    precision highp float;
    attribute vec3 aPos, aNext, aNormal;
    attribute vec2 aUV;
    attribute float aOpacity;
    varying float vOpacity;
    uniform vec4 uObject, uCamera, uView;
    uniform vec3 uAnim;
    varying vec2 vUV;
    varying vec3 vNormal,vWorld;
    void main(){
      vec3 p=mix(aPos,aNext,uAnim.x)*uAnim.y;
      float co=cos(uObject.w),si=sin(uObject.w);
      vWorld=vec3(co*p.x-si*p.y,si*p.x+co*p.y,p.z)+uObject.xyz;
      vNormal=vec3(co*aNormal.x-si*aNormal.y,si*aNormal.x+co*aNormal.y,aNormal.z);
      vec3 d=vWorld-uCamera.xyz;
      float ca=cos(uCamera.w),sa=sin(uCamera.w);
      vec2 plane=vec2(ca*d.x+sa*d.y,-sa*d.x+ca*d.y);
      gl_Position=vec4(plane.x*uView.x,(plane.y*uView.z+d.z*uView.w)*uView.y,
                       (plane.y*uView.w-d.z*uView.z)/160.0,1.0);
      vUV=aUV;vOpacity=aOpacity;
      if(uAnim.z>0.5)gl_Position=vec4(aPos.xy,0.9999,1.);
    }`;
  const fragment = `
    precision highp float;
    uniform sampler2D uTex,uTown,uShip,uWater,uFoliage,uWeaponTex;
    uniform float uWeaponGlow,uDungeon,uMirror,uDarkness,uMineShell;
    uniform vec3 uMineFocus;
    uniform vec3 uEchoTint;
    uniform vec4 uFogRoom[3],uThreshold[6];
    uniform vec3 uFogDepth;
    uniform vec4 uSurface;
    uniform vec3 uPlayer;
    uniform vec2 uViewport;
    uniform vec3 uWaterFrame;
    varying float vOpacity;
    varying vec2 vUV;
    varying vec3 vNormal,vWorld;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),f.x),
        mix(hash(cell+vec2(0.,1.)),hash(cell+vec2(1.)),f.x),f.y);
    }
    void main(){
      if(uDungeon>.5 && uSurface.x>4.5){
        vec2 uv=(vUV-.5)*2.;
        float plume=exp(-3.8*dot(uv,uv));
        float shimmer=noise(vWorld.xy*.48+vec2(uSurface.z*.16,-uSurface.z*.1));
        vec3 light=mix(vec3(.08,.23,.65),vec3(.17,.58,.95),shimmer);
        gl_FragColor=vec4(light,plume*(.32+.28*shimmer));return;
      }
      if(uDungeon>.5 && uSurface.x>3.5){
        vec2 uv=(vUV-.5)*2.;
        float r=length(uv),halo=exp(-3.6*r*r);
        float arrow=1.-smoothstep(.08,.17,abs(abs(uv.x)*.88+uv.y-.15));
        arrow*=1.-smoothstep(.45,.57,abs(uv.x));
        vec3 tint=mix(vec3(.78,.57,.23),vec3(.13,.62,1.),uSurface.y);
        gl_FragColor=vec4(tint*(.65+arrow*.48),halo*(.35+.55*arrow));
        return;
      }
      if(uSurface.x>2.5 && uSurface.x<3.5){
        vec2 screen=vec2(vUV.x,1.-vUV.y);
        float horizon=.35,aspect=uViewport.x/uViewport.y;
        vec2 skyUV=vec2(.5+(screen.x-.5)*min(1.,aspect*.54),clamp(.28+screen.y/horizon*.72,0.,.998));
        vec3 sky=texture2D(uTex,skyUV).rgb;
        vec3 water=mix(vec3(.08,.65,.88),vec3(.08,.54,.72),smoothstep(horizon,1.,screen.y));
        vec3 waves=texture2D(uWater,vec2(screen.x*5.,screen.y*8.+uSurface.z*.008)).rgb;
        water+=waves*.19;
        vec3 color=mix(sky,water,smoothstep(horizon-.006,horizon+.006,screen.y));
        vec2 shipUV=vec2((screen.x-.58)/min(.34/aspect,.32),(screen.y-.15)/.34);
        if(all(greaterThanEqual(shipUV,vec2(0.)))&&all(lessThanEqual(shipUV,vec2(1.)))){
          vec4 ship=texture2D(uShip,shipUV);color=mix(color,ship.rgb,ship.a);
        }
        float townHeight=.6;
        vec2 townUV=vec2(1.+(screen.x-1.)/min(townHeight/aspect,.6),(screen.y-horizon)/townHeight+.4);
        if(all(greaterThanEqual(townUV,vec2(0.)))&&all(lessThanEqual(townUV,vec2(1.)))){
          vec4 town=texture2D(uTown,townUV);
          color=mix(color,mix(vec3(.68,.83,.85),town.rgb,.72),town.a*(1.-smoothstep(.93,1.,townUV.y)));
        }
        vec2 leafUV=vec2(screen.x/min(.8/aspect,.65),screen.y/.32);
        if(all(greaterThanEqual(leafUV,vec2(0.)))&&all(lessThanEqual(leafUV,vec2(1.)))){
          vec4 leaf=texture2D(uFoliage,leafUV);color=mix(color,leaf.rgb,leaf.a);
        }
        gl_FragColor=vec4(color,1.);return;
      }
      if(uSurface.x>3.5){
        vec4 water=texture2D(uTex,vec2(vUV.x*uWaterFrame.y+uWaterFrame.z,vUV.y));
        gl_FragColor=vec4(water.rgb,water.a*vOpacity*uWaterFrame.x);return;
      }
      if(uSurface.x>1.5){
        float r=length(vUV-.5)*2.;
        if(r>1.)discard;
        gl_FragColor=vec4(.035,.063,.09,(1.-r*r)*.48);return;
      }
      if(uSurface.x>.5){
        vec2 p=vWorld.xy;
        float t=uSurface.z;
        float wave=sin(p.y*1.25+p.x*.35+t*1.05+sin(p.x*.55-t*.45))*sin(p.x*.87+t*.31);
        float glint=smoothstep(.72,.95,wave);
        float thin=smoothstep(.61,.75,sin(p.y*2.3+sin(p.x*.45)+t*.7))*.027;
        vec3 c=mix(vec3(.105,.32,.37),vec3(.18,.49,.52),.5+.5*sin(p.x*.19+p.y*.1));
        gl_FragColor=vec4(c+thin+glint*vec3(.22,.22,.16),1.);return;
      }
      float opacity=1.;
      if(uMineShell>.5){
        // The rock shell is composited over the opaque scene. Reveal only
        // surfaces in front of the player at the camera's projected depth.
        float distance=length((gl_FragCoord.xy-uMineFocus.xy)/uViewport);
        float foreground=smoothstep(.001,.009,uMineFocus.z-gl_FragCoord.z);
        opacity=1.-(1.-smoothstep(.40,.69,distance))*foreground;
        if(opacity<.004)discard;
      }
      vec4 tex=texture2D(uTex,vUV);
      if(tex.a<.36)discard;
      if(uSurface.w>.5 && vWorld.z>uPlayer.z+.45 && length((gl_FragCoord.xy-uViewport*.5)/min(uViewport.x,uViewport.y))<.11
          && length(vWorld.xy-uPlayer.xy)<9. && vWorld.y<uPlayer.y+1.
          && mod(floor(gl_FragCoord.x*.55)+floor(gl_FragCoord.y*.55),3.)<2.)discard;
      float light=dot(normalize(vNormal),normalize(vec3(-.46,-.58,.85)));
      vec3 c=tex.rgb*(.82+.23*max(0.,light));
      if(uWeaponGlow>.5){
        vec4 glow=texture2D(uWeaponTex,vec2(vUV.x,vUV.y+uSurface.z*.12));
        c+=glow.rgb*glow.a*.95;
      }
      c*=vec3(1.04,1.025,.99);
      c=mix(c,vec3(.91,1.,.89),uSurface.y*.69);
      if(uDungeon>.5 && uSurface.w>.5){
        if(vWorld.z>1.3){
          for(int i=0;i<6;i++){
            vec4 threshold=uThreshold[i];
            if(all(lessThan(abs(vWorld.xy-threshold.xy),threshold.zw)))discard;
          }
        }
        c*=mix(vec3(.73,.71,.8),vec3(.065,.085,.17),uDarkness);
        for(int i=0;i<3;i++){
          vec4 box=uFogRoom[i];vec2 edge=min(vWorld.xy-box.xy,box.zw-vWorld.xy);
          float depth=uFogDepth[i],distance=min(edge.x,edge.y);
          if(depth>=0. && distance>=0.){
            vec2 air=vWorld.xy*.42+vec2(uSurface.z*.18,-uSurface.z*.12);
            float billow=.72*noise(air)+.28*noise(air*2.15);
            float density=(1.-smoothstep(-1.4,1.4,distance-depth+(billow-.5)*3.8))
              *smoothstep(0.,.75,distance)*(.13+.54*billow);
            c=mix(c,vec3(.36,.66,.23),density*(1.-smoothstep(.7,3.5,vWorld.z)));
          }
        }
      }
      c=mix(c,c*vec3(.32,.22,.52),uMirror*.8);
      c=mix(c,uEchoTint*.7+c*.3,step(.01,length(uEchoTint))*.7);
      gl_FragColor=vec4(c,opacity);
    }`;
  function binary(base64,Type){const str=atob(base64), bytes=new Uint8Array(str.length);
    for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);return new Type(bytes.buffer);}
  class Renderer {
    constructor(canvas, effects, assets){
      this.canvas=canvas;this.overlay=effects;this.ctx=effects.getContext("2d");this.assets=assets;
      const gl=this.gl=canvas.getContext("webgl",{alpha:false,antialias:true,powerPreference:"high-performance"});
      if(!gl)throw Error("WebGL ist in diesem Browser deaktiviert.");
      const program=this.sceneProgram=gl.createProgram();
      for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program,shader);
      }
      gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      this.locations={};
      for(const n of ["uObject","uCamera","uView","uAnim","uTex","uTown","uShip","uWater","uFoliage","uWeaponTex","uWeaponGlow","uWaterFrame","uDungeon","uDarkness","uMineShell","uMineFocus","uFogRoom[0]","uThreshold[0]","uFogDepth","uMirror","uEchoTint","uSurface","uPlayer","uViewport"])
        this.locations[n]=gl.getUniformLocation(program,n);
      for(const n of ["aPos","aNext","aNormal","aUV"]){this.locations[n]=gl.getAttribLocation(program,n);gl.enableVertexAttribArray(this.locations[n]);}
      this.locations.aOpacity=gl.getAttribLocation(program,"aOpacity");
      this.textures={};this.ready=this.loadTextures(assets.textures);
      this.damageAtlas=new Image();
      this.ready=Promise.all([this.ready,new Promise((resolve,reject)=>{
        this.damageAtlas.onload=resolve;
        this.damageAtlas.onerror=()=>reject(Error("Fiesta-Schadensziffern konnten nicht geladen werden."));
        this.damageAtlas.src=assets.menu.damageFont.atlas;
      })]);
      this.dropIcons={};
      this.ready=Promise.all([this.ready,...["Elrue","Lix","Xir","Karis"].map(name=>new Promise((resolve,reject)=>{
        const icon=this.dropIcons[name]=new Image();icon.onload=resolve;icon.onerror=()=>reject(Error("Drop-Symbol konnte nicht geladen werden: "+name));
        icon.src=assets.forge.art[name];
      }))]);
      this.bossWarningBrush = new Image();
      if(assets.menu.bossWarning)this.bossWarningBrush.src=assets.menu.bossWarning;
      this.itemDropIcons={};
      this.ready=Promise.all([this.ready,...Object.entries({...assets.armorIcons,...assets.dropIcons}).map(([id,url])=>new Promise((resolve,reject)=>{const icon=this.itemDropIcons[id]=new Image();icon.onload=resolve;icon.onerror=()=>reject(Error('Gegenstandssymbol konnte nicht geladen werden: '+id));icon.src=url;}))]);
      const shadow=assets.maps?.specialization;
      this.thresholds=shadow?.nav?.passages?.flatMap(points=>[0,points.length-1].flatMap(i=>{
        const [x,y]=points[i],next=points[i===0?1:i-1];
        const vertical=Math.abs(next[1]-y)>Math.abs(next[0]-x);
        return [x,y,vertical?2.2:1.8,vertical?1.8:2.2];
      }));
      this.shadowDoor=shadow?.door?this.mesh(shadow.door):null;
      this.bossGateHalf=1;
      for(const part of assets.bossProps?.gate||[]){
        const positions=binary(part.p,Float32Array);
        for(let i=0;i<positions.length;i+=3)this.bossGateHalf=Math.max(this.bossGateHalf,Math.abs(positions[i]));
      }
      const fogClip=shadow?.fog?{fog:{flight:shadow.fog}}:{};
      const weaponClips=Object.fromEntries(Object.entries(assets.weaponEffects||{}).map(([level,clip])=>["weapon"+level,{flight:clip}]));
      for(const [level,clip] of Object.entries(assets.hunterWeaponEffects||{}))weaponClips["hunterWeapon"+level]={flight:clip};
      for(const [level,clip] of Object.entries(assets.fighterWeaponEffects||{}))weaponClips["fighterWeapon"+level]={flight:clip};
      this.spellEffects=new FiestaSpellEffects(this,{...assets.spellEffects,...fogClip,...weaponClips,...(assets.dropEffect?{drop:{flight:assets.dropEffect}}:{})},binary);
      this.scene=(assets.scene||[]).map(m=>this.mesh(m));
      this.scenes={roumen:this.scene,...Object.fromEntries(Object.entries(assets.maps||{}).map(([id,map])=>[id,map.scene.map(m=>this.mesh(m))]))};
      this.mineDoors=(assets.maps?.mine?.doors||[]).map(model=>model.map(mesh=>this.mesh(mesh)));
      this.terrains={};
      for(const [id,map] of Object.entries(assets.maps||{})){
        const terrain=map.nav.terrain;
        if(terrain)this.terrains[id]={...terrain,z:binary(terrain.z,Float32Array)};
      }
      this.room=assets.room.map(m=>this.mesh(m));
      this.dropMeshes=Object.fromEntries(Object.entries(assets.drops||{}).map(([key,parts])=>[key,parts.map(m=>this.mesh(m))]));
      this.bossProps=Object.fromEntries(Object.entries(assets.bossProps||{}).map(([key,parts])=>[key,parts.map(m=>this.mesh(m))]));
      this.petMeshes=Object.fromEntries(Object.entries(assets.pets||{}).map(([key,parts])=>[key,parts.map(m=>this.mesh(m))]));
      this.actors=Object.fromEntries(Object.entries(assets.actors).map(([k,parts])=>[k,parts.map(m=>this.mesh(m))]));
      const quad=(d)=>({p:this.buffer(new Float32Array([-d,-d,0,d,-d,0,d,d,0,-d,d,0])),
        n:this.buffer(new Int8Array([0,0,127,0,0,127,0,0,127,0,0,127])),uv:this.buffer(new Float32Array([0,0,1,0,1,1,0,1])),
        i:this.buffer(new Uint16Array([0,1,2,0,2,3]),gl.ELEMENT_ARRAY_BUFFER),count:6,t:Object.keys(assets.textures)[0]});
      this.water=quad(200);this.shadow=quad(1);
      this.backdrop=quad(1);this.backdrop.t=assets.backdrop.sky;
      gl.uniform1i(this.locations.uTown,1);
      gl.uniform1i(this.locations.uShip,2);gl.uniform1i(this.locations.uWater,3);gl.uniform1i(this.locations.uFoliage,4);
      gl.uniform1i(this.locations.uWeaponTex,5);
      this.cam={x:0,y:0,z:1,angle:0};this.step=0;this.forceCamera=true;
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.14,.37,.40,1);
    }
    async loadTextures(textures,owned=null){
      const gl=this.gl,entries=Object.entries(textures);let next=0;
      // Decoding every image simultaneously can exhaust the browser before WebGL upload.
      let failed;
      const load=async()=>{
        while(!failed&&next<entries.length){
          const [id,url]=entries[next++];
          if(this.textures[id])continue;
          try{
            const image=new Image();image.src=url;await image.decode();
            const tex=gl.createTexture();this.textures[id]=tex;owned?.push(id);
            gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
            const pot=n=>(n&(n-1))===0;
            if(pot(image.width)&&pot(image.height)){
              gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
            }else{
              for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
              gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
            }
          }catch(e){failed=Error('Material konnte nicht geladen werden: '+id,{cause:e});}
        }
      };
      await Promise.all([load(),load()]);if(failed)throw failed;
    }
    async installMap(id,pack){
      this.releaseMap();
      const field=pack.field;
      const owned=this.mapResources={id,buffers:[],textures:[],actors:Object.keys(pack.actors),effects:Object.keys(pack.spellEffects)};
      try{
        await this.loadTextures(pack.textures,owned.textures);
        this.scenes[id]=field.scene.map(m=>this.mesh(m));
        this.questPortraits=field.portraits;
        for(const [key,parts] of Object.entries(pack.actors))this.actors[key]=parts.map(m=>this.mesh(m));
        this.assets.bossAttacks=pack.bossAttacks;this.assets.enemyAttacks=pack.enemyAttacks;
        this.bossProps=Object.fromEntries(Object.entries(pack.bossProps).map(([k,parts])=>[k,parts.map(m=>this.mesh(m))]));
        this.bossGateHalf=1;
        for(const part of pack.bossProps.gate||[]){const pos=binary(part.p,Float32Array);for(let i=0;i<pos.length;i+=3)this.bossGateHalf=Math.max(this.bossGateHalf,Math.abs(pos[i]));}
        this.mineDoors=(field.doors||[]).map(parts=>parts.map(m=>this.mesh(m)));
        this.shadowDoor=field.door?this.mesh(field.door):null;
        this.thresholds=field.nav.passages?.flatMap(points=>[0,points.length-1].flatMap(i=>{
          const [x,y]=points[i],next=points[i===0?1:i-1],vertical=Math.abs(next[1]-y)>Math.abs(next[0]-x);
          return [x,y,vertical?2.2:1.8,vertical?1.8:2.2];
        }));
        if(field.fog){this.spellEffects.install({fog:{flight:field.fog}});owned.effects.push('fog');}
        this.spellEffects.install(pack.spellEffects);
        const t=field.nav.terrain;if(t)this.terrains[id]={...t,z:binary(t.z,Float32Array)};
        this.setMap(id);
      }catch(e){this.releaseMap();throw e;}
    }
    releaseMap(){
      const owned=this.mapResources;if(!owned)return;
      if(this.portraitBuffer){
        this.gl.deleteFramebuffer(this.portraitBuffer);this.gl.deleteRenderbuffer(this.portraitDepth);this.gl.deleteTexture(this.portraitTexture);
        this.portraitBuffer=this.portraitDepth=this.portraitTexture=null;
      }
      for(const b of owned.buffers)this.gl.deleteBuffer(b);
      for(const key of owned.textures){this.gl.deleteTexture(this.textures[key]);delete this.textures[key];}
      for(const key of owned.actors)delete this.actors[key];
      for(const key of owned.effects)delete this.spellEffects.clips[key];
      delete this.scenes[owned.id];delete this.terrains[owned.id];
      this.scene=[];this.mineDoors=[];this.shadowDoor=null;this.thresholds=null;this.bossProps={};
      this.assets.bossAttacks={};this.assets.enemyAttacks={};this.questPortraits=null;this.activeTerrain=null;this.mineGuide=null;this.mapResources=null;
    }
    buffer(data,target=this.gl.ARRAY_BUFFER){const gl=this.gl,b=gl.createBuffer();this.mapResources?.buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
    setMap(id){if(!this.scenes[id])throw Error('Gebiet fehlt: '+id);this.scene=this.scenes[id];if(!this.mapResources)this.questPortraits=this.assets.maps?.[id]?.portraits;this.forceCamera=true;}
    mesh(m){
      const gl=this.gl,indices=binary(m.i,Uint16Array);
      const mesh={p:this.buffer(binary(m.p,Float32Array)),n:this.buffer(binary(m.n,Int8Array)),
        uv:this.buffer(binary(m.uv,Float32Array)),i:this.buffer(indices,gl.ELEMENT_ARRAY_BUFFER),count:indices.length,t:m.t,bounds:m.bounds,mineShell:m.mineShell,mineRoof:m.mineRoof,water:m.water,nativeHall:m.nativeHall,opacity:m.opacity?this.buffer(binary(m.opacity,Uint8Array)):null,terrain:m.t?.includes("/terrain-"),effectAnchors:m.effectAnchors,effectAxes:m.effectAxes,weaponId:m.weaponId,weaponSockets:m.weaponSockets,armorSlot:m.armorSlot,armorSet:m.armorSet};
      if(m.frames?.length){
        // KF positions are stored as signed 1/4096 units. One compact VBO contains
        // all poses of this mesh; switching a frame changes only the attribute offset.
        const first=binary(m.frames[0],Int16Array), poses=new Int16Array(first.length*m.frames.length);
        poses.set(first);for(let i=1;i<m.frames.length;i++)poses.set(binary(m.frames[i],Int16Array),first.length*i);
        mesh.frames=this.buffer(poses);mesh.frameBytes=first.byteLength;
      }
      return mesh;
    }
    resize(){
      const w=this.canvas.clientWidth,h=this.canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,1.5);
      if(this.w===w&&this.h===h&&this.dpr===dpr)return;
      this.w=w;this.h=h;this.dpr=dpr;
      for(const c of [this.canvas,this.overlay]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
      this.gl.viewport(0,0,this.canvas.width,this.canvas.height);this.ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    groundHeight(x,y){
      const t=this.activeTerrain;
      if(!t)return 0;
      const u=Math.max(0,Math.min(t.w-1,x-t.x)),v=Math.max(0,Math.min(t.h-1,y-t.y));
      const col=Math.min(t.w-2,Math.floor(u)),row=Math.min(t.h-2,Math.floor(v));
      const i=row*t.w+col,dx=u-col,dy=v-row,z=t.z;
      if(dx+dy<=1)return z[i]+dx*(z[i+1]-z[i])+dy*(z[i+t.w]-z[i]);
      return z[i+t.w+1]+(1-dx)*(z[i+t.w]-z[i+t.w+1])+(1-dy)*(z[i+1]-z[i+t.w+1]);
    }
    drawMesh(m,x,y,z,scale=1,angle=0,mode=0,hit=0,frame=null,occlude=false){
      const gl=this.gl,l=this.locations, f=frame||[0,0,0];
      const attr=(name,buf,size,type,normalized=false,offset=0)=>{
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.vertexAttribPointer(l[name],size,type,normalized,0,offset);
      };
      attr("aPos",frame?m.frames:m.p,3,frame?gl.SHORT:gl.FLOAT,false,frame?f[0]*m.frameBytes:0);
      attr("aNext",frame?m.frames:m.p,3,frame?gl.SHORT:gl.FLOAT,false,frame?f[1]*m.frameBytes:0);
      attr("aNormal",m.n,3,gl.BYTE,true);attr("aUV",m.uv,2,gl.FLOAT);
      gl.uniform4f(l.uObject,x,y,z+(this.drawOnTerrain?this.groundHeight(x,y):0),angle);gl.uniform3f(l.uAnim,f[2],frame?scale/4096:scale,mode===3?1:0);
      gl.uniform4f(l.uSurface,mode,hit,this.step,occlude?1:0);
      const glow=m.effectAnchors?this.assets.weaponTextures?.[this.weaponLevel]:m.weaponId&&(this.currentClass==='fighter'?this.assets.weaponTextures:this.assets.hunterWeaponTextures)?.[this.weaponLevel];
      gl.uniform1f(l.uWeaponGlow,glow?1:0);
      if(glow){gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,this.textures[glow]);gl.activeTexture(gl.TEXTURE0);}
      const armorName=this.armorLevel>15?"enchanter":this.armorLevel>10?"wizardly":this.armorLevel>5?"silk":"magic";
      const hunterArmorName=this.armorLevel>10?"marksman":this.armorLevel>5?"trivial":"hardleather";
      const slot=m.armorSet===2&&m.armorSlot;
      const armorId=slot&&this.armorEquipment?.[slot],nativeTexture=armorId&&globalThis.FiestaArmor?.items?.[armorId]?.texture;
      const material=nativeTexture&&this.textures[nativeTexture]?nativeTexture:m.t==="noviceshirt.dds"&&this.armorLevel?this.assets.armorTextures?.[armorName]||m.t:m.t==="hunterarmor.dds"&&this.armorLevel?this.assets.hunterArmorTextures?.[hunterArmorName]||m.t:m.t;
      gl.bindTexture(gl.TEXTURE_2D,this.textures[material]);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);
      gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);
    }
    screen(x,y,z=0){
      z+=this.groundHeight(x,y);
      const {cam:c,px,sin,cos}=this,dx=x-c.x,dy=y-c.y,ca=Math.cos(c.angle),sa=Math.sin(c.angle);
      return [this.w*.5+(dx*ca+dy*sa)*px,this.h*.5-((-dx*sa+dy*ca)*sin+(z-c.z)*cos)*px];
    }
    actor(key,x,y,z,height,angle,phase,idle=false,hit=0,seated=false,cast=null,selectionFrame=null){
      const cross=key==='hunter'&&!seated&&(globalThis.FiestaForge?.weaponType(this.currentWeapon)||this.currentWeapon)==='crossbow';
      const count=idle||seated?6:10,base=seated?16:cross?(idle?44:34):idle?10:0,f=((phase%1)+1)%1*count;
      const frame=selectionFrame||[base+Math.floor(f),base+(Math.floor(f)+1)%count,f%1];
      if(cast){
        const melee=this.assets.meleeAttack?.[key],skill=key==='hunter'?this.assets.hunterAttack?.skills?.[cross?'crossbow':'bow']?.[cast.kind]:
          melee?.skills?.[cast.kind];
        let elapsed=cast.elapsed,phase;
        if(skill){
          elapsed*=skill.duration/cast.duration;
          for(const candidate of skill.phases){
            if(elapsed<candidate.duration){phase=candidate;break;}
            elapsed-=candidate.duration;
          }
        }
        else if(melee&&cast.kind==='melee_basic'&&cast.duration)elapsed*=melee.duration/cast.duration;
        const clip=skill?phase:key==='hunter'?(cross?this.assets.hunterAttack?.crossbow:this.assets.hunterAttack):melee||this.assets.spells[cast.kind];
        if(clip&&elapsed<clip.duration){
          const sample=elapsed/clip.duration*(clip.count-1);
          const i=Math.floor(sample);
          frame.splice(0,3,clip.start+i,clip.start+Math.min(i+1,clip.count-1),sample-i);
          angle=cast.angle;
        }
      }
      for(const part of this.actors[key]){
        if(part.armorSlot){
          const equipped=!!this.armorEquipment?.[part.armorSlot] || !!this.armorLevel;
          if((part.armorSet===2)!==equipped)continue;
        }
        if(seated&&part.weaponId)continue;
        if(part.weaponId&&part.weaponId!==(this.currentWeapon||'longbow'))continue;
        if(seated&&part.t==="shotstaff.dds")continue;
        if(!seated&&(part.effectAnchors||part.weaponSockets)){
          const sockets=part.weaponSockets||[{points:part.effectAnchors,axes:part.effectAxes}];
          this.weaponAnchor=sockets.map(socket=>{
          const a=socket.points[frame[0]],b=socket.points[frame[1]],t=frame[2];
          const point=a.map((v,i)=>(v+(b[i]-v)*t)*height),co=Math.cos(angle),si=Math.sin(angle);
          const axes=socket.axes,axis=axes&&axes[frame[0]].map((v,i)=>v+(axes[frame[1]][i]-v)*t);
          return {x:x+co*point[0]-si*point[1],y:y+si*point[0]+co*point[1],z:z+point[2],angle,
            axis:axis?[co*axis[0]-si*axis[1],si*axis[0]+co*axis[1],axis[2]]:null};
          });
        }
        this.drawMesh(part,x,y,z,height,angle,0,hit,frame);
      }
    }
    portrait(classId, canvas, mirror=false){
      if(!canvas)return;
      const gl=this.gl,l=this.locations,size=128;
      if(!this.portraitBuffer){
        const frame=this.portraitBuffer=gl.createFramebuffer(),texture=this.portraitTexture=gl.createTexture(),depth=this.portraitDepth=gl.createRenderbuffer();
        gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);
        gl.bindFramebuffer(gl.FRAMEBUFFER,frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Charakterporträt konnte nicht initialisiert werden.');
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.portraitBuffer);gl.viewport(0,0,size,size);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(l.uCamera,0,0,1.83,0);gl.uniform4f(l.uView,1.8,1.8,0,1);gl.uniform2f(l.uViewport,size,size);
      gl.uniform1f(l.uDungeon,0);gl.uniform1f(l.uMirror,mirror?1:0);gl.activeTexture(gl.TEXTURE0);
      const weaponAnchor=this.weaponAnchor;
      this.actor(classId,0,0,0,2.18,0,0,true);
      gl.uniform1f(l.uMirror,0);
      this.weaponAnchor=weaponAnchor;
      const pixels=new Uint8Array(size*size*4),image=canvas.getContext('2d').createImageData(size,size);gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      for(let y=0;y<size;y++)image.data.set(pixels.subarray((size-1-y)*size*4,(size-y)*size*4),y*size*4);
      canvas.getContext('2d').putImageData(image,0,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.canvas.width,this.canvas.height);
    }
    followCamera(player,mine,dt){
      const camera=this.cam;
      const relocated=mine&&Math.hypot(player.x-camera.x,player.y-camera.y)>28;
      const snap=this.forceCamera||relocated, smoothing=snap?1:1-Math.exp(-dt*10);
      camera.x+=(player.x-camera.x)*smoothing;camera.y+=(player.y-camera.y)*smoothing;
      const elevation=1+this.groundHeight(camera.x,camera.y);
      camera.z=mine&&!snap?camera.z+(elevation-camera.z)*(1-Math.exp(-dt*7)):elevation;
      camera.angle=0;
    }
    frame(run,title,dt){
      this.resize();if(!this.w||!this.h)return;
      const gl=this.gl,l=this.locations,p=run.player,c=this.cam;
      this.activeTerrain=title?null:this.terrains[run.area];
      this.drawOnTerrain=false;
      const dungeon=!title&&run.area==='specialization', mine=!title&&run.area==='mine';
      if(!title&&run.area==="promotion"){
        if(run.promotion?.scene==="grove")gl.clearColor(.045,.085,.081,1);
        else gl.clearColor(.059,.041,.093,1);
      }else if(mine)gl.clearColor(.027,.036,.055,1);
      else gl.clearColor(dungeon?.025:.14,dungeon?.02:.37,dungeon?.055:.40,1);gl.uniform1f(l.uDungeon,dungeon?1:0);gl.uniform1f(l.uMirror,0);
      const state=dungeon&&run.dungeon;
      gl.uniform1f(l.uDarkness,state?.darkness||0);
      if(state){
        gl.uniform4fv(l["uThreshold[0]"],this.thresholds);
        gl.uniform4fv(l["uFogRoom[0]"],run.nav.rooms.slice(0,3).flatMap(room=>room.bounds));
        gl.uniform3fv(l.uFogDepth,[0,1,2].map(i=>i<state.cleared.length?Math.max(0,run.time-state.cleared[i]-.8)*1.35:-1));
      }
      this.weaponLevel=title?0:run.weaponLevel;this.currentClass=run.classId;this.currentWeapon=title?'longbow':run.weaponId||(run.classId==='hunter'?'shortbow':'shortstaff');this.armorLevel=run.armorLevel||0;this.armorEquipment=run.armorEquipment||{};
      if(title||run.phase==="playing")this.step+=dt;
      if(title){
        const portrait=this.w<=700&&this.h>520;
        this.px=portrait?Math.min(this.w/5.4,this.h/10):Math.min(this.w/10.5,this.h/6.6);
        c.angle=portrait?-1.9:-2.5;
        c.x=-3.2;c.y=portrait?-.4:-2.5;
        c.z=portrait?1.2:2.4;
      }else{
        this.followCamera(p,mine,dt);
      }
      this.forceCamera=title;
      const elevation=title?.23:.94;this.sin=Math.sin(elevation);this.cos=Math.cos(elevation);
      if(!title)this.px=Math.max(this.h/22,Math.min(this.w/15,this.h/18));
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(l.uCamera,c.x,c.y,c.z,c.angle);gl.uniform4f(l.uView,this.px*2/this.w,this.px*2/this.h,this.sin,this.cos);
      gl.uniform2f(l.uViewport,this.canvas.width,this.canvas.height);gl.uniform3f(l.uPlayer,p.x,p.y,1+this.groundHeight(p.x,p.y));
      const radius=Math.hypot(this.w,this.h)/(this.px*1.5)+12;
      if(title){
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.textures[this.assets.backdrop.town]);
        gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,this.textures[this.assets.backdrop.ship||this.assets.backdrop.town]);
        gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.textures[this.assets.backdrop.water||this.assets.backdrop.sky]);
        gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.textures[this.assets.backdrop.foliage||this.assets.backdrop.sky]);
        gl.activeTexture(gl.TEXTURE0);
        this.drawMesh(this.backdrop,0,0,0,1,0,3);
        for(const m of this.room)this.drawMesh(m,0,0,0);
        // The actor origins come from Avatar0, Avatar1, Avatar2 and Avatar4 in selectBack.nif.
        const placements=this.assets.selectionSlots;
        this.selectionProgress ||= {};
        for(const [id,slot] of [['mage',0],['hunter',1],['fighter',2],['cleric',3]]){
          if(!this.actors[id]||!this.assets.selectionClips[id])continue;
          const {position:[x,y,z],angle}=placements[slot],gear=this.titleGear?.(id);
          this.armorLevel=gear?.equippedArmor||0;this.armorEquipment=gear?.equippedArmorSlots||{};
          const clips=this.assets.selectionClips[id][slot],chosen=this.selectedClass===id;
          const old=this.selectionProgress[id]||0;
          const progress=this.selectionProgress[id]=Math.max(0,Math.min(1,old+(chosen?1:-1)*dt/clips.select.duration));
          let clip,time,loop;
          if(progress>0&&progress<1){clip=clips.select;time=progress*clip.duration;loop=false;}
          else {clip=progress===1?clips.selected:clips.idle;time=this.step;loop=true;}
          const sample=loop?(time/clip.duration%1)*clip.count:Math.min(clip.count-1,time/clip.duration*(clip.count-1));
          const frame=[clip.start+Math.floor(sample),clip.start+(loop?(Math.floor(sample)+1)%clip.count:Math.min(Math.floor(sample)+1,clip.count-1)),sample%1];
          this.actor(id,x,y,z,2.2,angle,this.step*.38,false,0,true,null,frame);
          const [sx,top]=this.screen(x,y,z+2.2),[,bottom]=this.screen(x,y,z);
          const target=document.getElementById({mage:'selectMage',hunter:'selectHunter',fighter:'selectFighter',cleric:'selectCleric'}[id]);
          const width=this.px*1.1,hitTop=Math.max(0,top);
          // Avatar4 sits above Avatar1 in the camera view. Keep their hit areas
          // disjoint even when the visible silhouettes overlap at the railing.
          const hunterTop=id==='cleric'?this.screen(...placements[1].position.slice(0,2),placements[1].position[2]+2.2)[1]:this.h;
          const height=Math.max(0,Math.min(this.h,bottom,hunterTop)-hitTop);
          Object.assign(target.style,{left:(sx-width/2)+'px',top:hitTop+'px',width:width+'px',height:height+'px'});
        }
        this.ctx.clearRect(0,0,this.w,this.h);
        return;
      }
      if(!dungeon&&!['moon','goblin','scaffold','mine','promotion'].includes(run.area))this.drawMesh(this.water,0,0,-8.0,1,0,1);
      if(mine){
        const [sx,sy]=this.screen(p.x,p.y,.85);
        const relativeY=-(p.x-c.x)*Math.sin(c.angle)+(p.y-c.y)*Math.cos(c.angle);
        const depth=.5+(relativeY*this.cos-(this.groundHeight(p.x,p.y)+.85-c.z)*this.sin)/320;
        gl.uniform3f(l.uMineFocus,sx*this.dpr,(this.h-sy)*this.dpr,depth);
      }
      const mineShells=[],rouletteDice=[];
      for(const m of this.scene){
        const [x0,y0,x1,y1]=m.bounds;
        if(x1<c.x-radius||y1<c.y-radius||x0>c.x+radius||y0>c.y+radius)continue;
        if(mine&&m.mineShell){if(!m.mineRoof)mineShells.push(m);continue;}
        if(m.nativeHall?.startsWith("die")){rouletteDice.push(m);continue;}
        if(m.water){
          gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
          const {frames,duration}=m.water;
          const frame=duration?Math.floor((this.step%duration)*frames.length/duration):0;
          gl.uniform3fv(l.uWaterFrame,frames[frame]);
          if(m.opacity){
            gl.enableVertexAttribArray(l.aOpacity);gl.bindBuffer(gl.ARRAY_BUFFER,m.opacity);
            gl.vertexAttribPointer(l.aOpacity,1,gl.UNSIGNED_BYTE,true,0,0);
          }else gl.vertexAttrib1f(l.aOpacity,1);
          this.drawMesh(m,0,0,0,1,0,4);
          if(m.opacity)gl.disableVertexAttribArray(l.aOpacity);
          gl.depthMask(true);gl.disable(gl.BLEND);
        }else this.drawMesh(m,0,0,0,1,0,0,0,null,!mine&&!m.terrain);
      }
      if(state)this.dungeonPassages(run,radius);
      if(!title&&run.area==="mine")this.drawMineDoors(run);
      this.drawOnTerrain=!!this.activeTerrain;
      for(const g of run.gems){
        if(g.pet){for(const mesh of this.petMeshes[g.pet]||[])this.drawMesh(mesh,g.x,g.y,.3+.08*Math.sin(g.age*4),.7,g.age);continue;}
        if(g.material||g.armor||g.weapon||g.currency)continue;
        const height=g.value>2?1.1:.85;
        for(const mesh of this.dropMeshes.experience||[])this.drawMesh(mesh,g.x,g.y,.38+.09*Math.sin(g.age*5),height,g.age*1.2);
      }
      this.spellEffects.draw(run,true);
      for(const die of rouletteDice)this.drawMesh(die,0,0,0);
      if(!title)for(const gate of run.boss?.gates||[]){
        for(const mesh of this.bossProps.gate||[])this.drawMesh(mesh,gate.x,gate.y,.02,gate.half/this.bossGateHalf,gate.horizontal?0:Math.PI/2);
      }
      if(!title&&run.boss){
        const {banners,cast,drain}=run.boss;
        const grave=drain?.cover||(!cast?.resolved&&cast?.cover);
        for(const banner of banners||[])for(const mesh of this.bossProps.banner||[])this.drawMesh(mesh,banner.x,banner.y,.02,2.4,.15);
        if(grave)for(const mesh of this.bossProps.grave||[])this.drawMesh(mesh,grave.x,grave.y,.02,1.4,0);
      }
      const actors=title?[]:run.enemies.filter(e=>!e.maraPuzzle).map(e=>({...e,z:e.type==="bat"?.68:0,h:FiestaGame.creatures[e.type].size}));
      if(!title&&run.boss?.maraPuzzle)for(const copy of run.boss.maraPuzzle.copies){
        actors.push({...copy,type:"mara",z:0,h:2.55,seed:0,stationary:true});
      }
      if(!title&&run.area==="mine"){
        actors.push(...(run.dungeon?.npcs||[]));
      }
      if(!title&&run.area==="valtara")actors.push(...(run.nav.vendors||[]));
      if(!title&&run.promotion){
        for(const ally of run.promotion.defenders)
          if(ally.hp>0)actors.push({...ally,stationary:true,z:0,h:2.32,seed:0});
      }
      if(!title)actors.push({type:run.classId,x:p.x,y:p.y,z:0,h:2.18,angle:p.angle,hit:0,seed:0});
      // The original corridor vaults can sit between the overhead camera and
      // a fighter. Preserve character depth against other actors in the dark.
      if(state?.darkness>.1)gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      for(const a of actors)this.drawMesh(this.shadow,a.x,a.y,.16,a.h*.40,0,2);
      gl.disable(gl.BLEND);gl.depthMask(true);
      this.weaponAnchor=null;
      for(const a of actors){
        const player=['mage','hunter','fighter','cleric'].includes(a.type);
        const cast=player&&p.cast?{...p.cast,elapsed:run.time-p.cast.start}:null;
        const attack=this.assets.enemyAttacks?.[a.type],elapsed=run.time-(a.attackStart??-Infinity);
        const stunned=a.stunnedUntil>run.time;
        let attackFrame=stunned&&!a.skills?[0,0,0]:null;
        if(!stunned&&attack&&elapsed>=0&&elapsed<attack.duration){
          const sample=elapsed/attack.duration*(attack.count-1),index=Math.floor(sample);
          attackFrame=[attack.start+index,attack.start+Math.min(index+1,attack.count-1),sample-index];
        }
        if(!stunned&&!player&&a.cast)attackFrame=this.bossAttackFrame(a,run.time);
        const idle=player?!p.move:Boolean(stunned||a.stationary||a.skills&&!a.moving);
        const tint=a.stationary&&a.color?a.color.match(/[a-f0-9]{2}/gi).map(hex=>parseInt(hex,16)/255):[0,0,0];
        gl.uniform3f(l.uEchoTint,...tint);
        gl.uniform1f(l.uMirror,a.type==="mirror"?1:0);
        const model=a.type==='mirror'?a.classId:FiestaGame.creatures[a.type]?.model||a.type;
        this.actor(model,a.x,a.y,a.z+.09,a.h,a.angle,this.step*(player?(p.move?1.75:.5):1.5)+a.seed,idle,a.hit>0?.75:0,false,cast,attackFrame);
        gl.uniform1f(l.uMirror,0);
      }
      gl.uniform3f(l.uEchoTint,0,0,0);
      if(run.pet)for(const mesh of this.petMeshes[run.pet.id]||[])this.drawMesh(mesh,run.pet.x,run.pet.y,.35+.12*Math.sin(this.step*5),.9,run.pet.angle);
      this.drawOnTerrain=false;
      if(mineShells.length){
        // Depth-test structural surfaces against the terrain and actors
        // already drawn. Blended surfaces do not mask one another in depth.
        gl.uniform1f(l.uMineShell,1);
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
        for(const mesh of mineShells)this.drawMesh(mesh,0,0,0);
        gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(l.uMineShell,0);
      }
      if((this.portraitClock=(this.portraitClock||0)-dt)<=0){this.portraitClock=.25;this.portrait(run.classId,document.getElementById('hudPortrait'));}
      this.ctx.clearRect(0,0,this.w,this.h);
      const bossPortrait=FiestaBalance.maps[run.area||'roumen'].mob[run.boss?.type]?.portrait;
      if(run.boss?.hp>0&&this.lastMirrorPortrait!==run.boss&&bossPortrait==="player"){
        this.portrait(run.boss.classId||run.classId,document.getElementById('bossMirror'),true);
        this.lastMirrorPortrait=run.boss;
      }
      this.spellEffects.draw(run,false,this.weaponAnchor);this.effects(run);
    }
    drawDamage(hit){
      const c=this.ctx,age=1-hit.life/hit.max;
      const [anchorX,anchorY]=this.screen(hit.x,hit.y,hit.height+.22);
      const height=Math.min(hit.critical?38:29,Math.max(hit.critical?27:21,this.px*(hit.critical?.82:.64)));
      const maxHeight=Math.min(38,Math.max(27,this.px*.82));
      const rise=maxHeight*.35;
      const rowHeight=maxHeight+rise+4;
      const y=anchorY-height-hit.lane*rowHeight-age*rise;
      const digits=this.assets.menu.damageFont[hit.critical?"critical":"normal"];
      const rects=Array.from(String(hit.amount),digit=>digits[Number(digit)]);
      const width=rect=>height*rect[2]/rect[3];
      const gap=1;
      let left=anchorX-(rects.reduce((sum,rect)=>sum+width(rect),0)+gap*(rects.length-1))/2;
      c.save();
      c.globalAlpha=Math.min(1,hit.life/.22);
      c.shadowColor="rgba(0,0,0,.95)";c.shadowBlur=2;c.shadowOffsetY=1;
      for(const rect of rects){
        const w=width(rect);
        c.drawImage(this.damageAtlas,...rect,Math.round(left),Math.round(y),w,height);
        left+=w+gap;
      }
      c.restore();
    }
    drawMineDoors(run){
      for(const [index,room] of run.nav.rooms.entries()){
        if(!room.exit||index<(run.dungeon?.opened??0))continue;
        const gate=room.gate, [x,y]=gate?.center||room.exit;
        const meshes=this.mineDoors[index]||[];
        const motion=run.dungeon?.doorMotion;
        let lift=0;
        if(gate&&motion?.index===index){
          const sample=Math.min(1,(run.time-motion.start)/gate.duration)*(gate.lift.length-1);
          const frame=Math.floor(sample);
          lift=gate.lift[frame]+(gate.lift[Math.min(frame+1,gate.lift.length-1)]-gate.lift[frame])*(sample-frame);
        }
        // The middle gate is edge-on in the overhead camera. A slight
        // display yaw keeps its original leaf legible inside the SBI patch.
        const yaw=(gate?.angle||0)-(index===1?Math.PI/9:0);
        for(const mesh of meshes)this.drawMesh(mesh,x,y,this.groundHeight(x,y)+lift,1,yaw);
      }
    }
    dungeonPassages(run,radius){
      const gl=this.gl,state=run.dungeon;
      for(const [i,points] of run.nav.passages.entries()){
        const [x,y,dx,dy]=run.nav.rooms[i].exit;
        const opened=state.cleared[i],rise=opened===undefined?0:Math.min(1,(run.time-opened)/.7);
        if(this.shadowDoor&&rise<1)this.drawMesh(this.shadowDoor,x,y,-.1+rise*4,1,dy?Math.PI/2:0);
        if(i!==state.room&&!(i===state.room-1 && !state.crossing))continue;
        let traveled=0;
        gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
        if(state.crossing&&i===state.room&&run.nav.insideRoom(run.nav.rooms[i],run.player)){
          const vx=x-run.player.x,vy=y-run.player.y,length=Math.hypot(vx,vy);
          if(length>3){
            this.drawMesh(this.shadow,run.player.x+2*vx/length,run.player.y+2*vy/length,.14,1.15,Math.atan2(-vx,vy),4,i===2?1:0);
          }
        }
        for(let j=1;j<points.length;j++){
          const [ax,ay]=points[j-1],[bx,by]=points[j],vx=bx-ax,vy=by-ay,length=Math.hypot(vx,vy);
          const active=i===state.room&&state.crossing;
          const blueTrail=active&&i===2;
          for(let k=0;k<length;k+=blueTrail?3.2:3.8){
            if(!active && traveled+k>3 && !(j===points.length-1&&length-k<3))continue;
            const px=ax+vx*k/length,py=ay+vy*k/length;
            if(Math.hypot(px-run.player.x,py-run.player.y)>radius)continue;
            const pulse=.93+.12*Math.sin(this.step*2.8-(traveled+k)*.43);
            this.drawMesh(this.shadow,px,py,.12,pulse*(blueTrail?3.2:.7),Math.atan2(-vx,vy),blueTrail?5:4,0);
          }
          traveled+=length;
        }
        gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
      }
    }
    bossAttackFrame(actor, time){
      const {skill,start,impact,end}=actor.cast;
      if(time<start)return null;
      const hunter=actor.type==="mirror"&&actor.classId==="hunter";
      const weapon=(globalThis.FiestaForge?.weaponType(this.currentWeapon)||this.currentWeapon)==="crossbow"?"crossbow":"bow";
      const melee=actor.type==='mirror'&&this.assets.meleeAttack?.[actor.classId];
      const clip=hunter?this.assets.hunterAttack?.skills?.[weapon]?.[skill.id]:
        melee?melee.skills?.[skill.id]:actor.type==="mirror"?this.assets.spells[skill.id]:this.assets.bossAttacks?.[skill.id];
      if(!clip)return null;

      // Fit the authored release marker to the gameplay impact; preserve follow-through.
      const release=hunter||melee?clip.release:clip.duration*clip.impact;
      const hit=Math.max(.15,Math.min(clip.duration,Number.isFinite(release)?release:clip.duration*.75));
      let elapsed=time<impact?hit*(time-start)/(impact-start):
        hit+(clip.duration-hit)*(time-impact)/(end-impact);
      let phase=clip;
      if(clip.phases){
        for(const candidate of clip.phases){
          phase=candidate;
          if(elapsed<candidate.duration)break;
          if(candidate!==clip.phases.at(-1))elapsed-=candidate.duration;
        }
      }
      const sample=Math.max(0,Math.min(1,elapsed/phase.duration))*(phase.count-1),index=Math.floor(sample);
      return [phase.start+index,phase.start+Math.min(index+1,phase.count-1),sample-index];
    }
    groundFootprint(shape){
      const point=(x,y)=>[x,y];
      const arc=(radius,heading,length,steps)=>Array.from({length:steps+1},(_,i)=>{
        const angle=heading+i/steps*length;
        return point(shape.x+Math.cos(angle)*radius,shape.y+Math.sin(angle)*radius);
      });
      const {x,y,dx,dy,width,length}=shape;
      let paths;
      if(shape.type==="line"){
        if(length<=0)return;
        paths=[[point(x-dy*width,y+dx*width),point(x+dx*length-dy*width,y+dy*length+dx*width),
          point(x+dx*length+dy*width,y+dy*length-dx*width),point(x+dy*width,y-dx*width)]];
      }else if(shape.type==="cone"){
        const heading=Math.atan2(dy,dx);
        paths=[[point(x,y),...arc(shape.radius,heading-shape.spread,2*shape.spread,30)]];
      }else {
        paths=[arc(shape.radius,0,Math.PI*2,64)];
        if(shape.inner)paths.push(arc(shape.inner,0,Math.PI*2,36));
      }
      const outline=new Path2D();
      for(const path of paths){
        outline.moveTo(...this.screen(...path[0],.10));
        for(let i=0;i<path.length;i++){
          const [ax,ay]=path[i],[bx,by]=path[(i+1)%path.length];
          const steps=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)/.8));
          for(let j=1;j<=steps;j++)outline.lineTo(...this.screen(ax+(bx-ax)*j/steps,ay+(by-ay)*j/steps,.10));
        }
        outline.closePath();
      }
      return outline;
    }
    drawBossWarning(shape,intensity,mine=null){
      const outline=this.groundFootprint(shape);if(!outline)return;
      const c=this.ctx,progress=Math.max(0,Math.min(1,intensity)),turn=Math.PI*2;
      const ice=mine==="ice"||mine==="frost",color=ice?"139,224,255":mine?"235,151,250":"255,112,86";
      c.save();c.clip(outline,"evenodd");
      c.fillStyle="rgba("+color+","+(.14+.16*progress)+")";c.fill(outline,"evenodd");
      const reach=shape.radius||Math.hypot(shape.length,shape.width);
      for(let band=0;band<2;band++){
        const phase=(this.step*.85+band*.5)%1,mid=reach*(.07+.96*phase);
        c.beginPath();
        for(const side of [1,-1])for(let i=0;i<=64;i++){
          const a=turn*(side===1?i:64-i)/64;
          const radius=Math.max(0,mid+reach*(.022*Math.sin(a*4-this.step*3+band)+side*.047));
          const xy=this.screen(shape.x+Math.cos(a)*radius,shape.y+Math.sin(a)*radius,.10);
          if(side===1&&i===0)c.moveTo(...xy);else c.lineTo(...xy);
        }
        c.closePath();c.fillStyle="rgba("+color+","+(.19+.34*Math.sin(Math.PI*phase))+")";c.fill();
      }
      c.restore();c.save();c.lineJoin="round";
      c.lineWidth=mine==="tornado"?6:4;c.strokeStyle=mine==="tornado"?"#171122":"rgba(49,16,24,.75)";c.stroke(outline);
      c.lineWidth=mine==="tornado"?2.5:2;c.strokeStyle=mine==="tornado"?"#fff3ff":ice?"#acefff":mine?"#ffd2fa":"#ffb19a";c.stroke(outline);
      if(!mine&&this.bossWarningBrush.complete&&this.bossWarningBrush.naturalWidth){
        this.warningPattern??=c.createPattern(this.bossWarningBrush,"repeat");
        c.strokeStyle=this.warningPattern;c.lineWidth=1;c.stroke(outline);
      }
      c.restore();
    }
    drawMeleeSweep(f,age){
      const c=this.ctx,shape=f.shape,outline=this.groundFootprint(shape);
      c.save();c.clip(outline);c.fillStyle=f.color;c.globalAlpha=(1-age)*.18;c.fill(outline);
      const heading=Math.atan2(shape.dy,shape.dx);
      c.globalAlpha=1-age;c.lineWidth=3;c.strokeStyle=f.color;c.beginPath();
      for(let i=0;i<=36;i++){
        const a=heading+shape.spread*(2*i/36-1),radius=shape.radius*(.32+.67*age);
        const xy=this.screen(shape.x+Math.cos(a)*radius,shape.y+Math.sin(a)*radius,.10);
        if(i===0)c.moveTo(...xy);else c.lineTo(...xy);
      }
      c.stroke();c.restore();
    }
    bossMarker(point,symbol,color,offset=1.5){
      const [x,y]=this.screen(point.x,point.y,offset),c=this.ctx;
      c.font="bold 20px Segoe UI, sans-serif";c.textAlign="center";c.textBaseline="middle";
      c.strokeStyle="#211815";c.lineWidth=5;c.strokeText(symbol,x,y);
      c.fillStyle=color;c.fillText(symbol,x,y);
    }
    drawTimeWheel(trial){
      if(!["roulette","spin","result"].includes(trial.phase))return;
      const ctx=this.ctx;
      for(const [index,emblem] of trial.emblems.entries()){
        const result=trial.phase==="result"&&trial.spin.result===index;
        const picked=trial.selected===index,height=(emblem.z??.43)+.82;
        if(!picked&&!result){
          this.bossMarker(emblem,emblem.mark,"#fff1c8",height);
          continue;
        }
        const [x,y]=this.screen(emblem.x,emblem.y,(emblem.z??.43)-.40);
        const ring=new Path2D(),radius=this.px*.57;
        ring.ellipse(x,y,radius,radius*this.sin,0,0,Math.PI*2);
        ctx.save();
        ctx.lineWidth=2;
        ctx.strokeStyle=result?"#ffdb7c":"#9de9ff";
        ctx.stroke(ring);
        ctx.restore();
        this.bossMarker(emblem,emblem.mark,result?"#ffdb7c":"#9de9ff",height);
      }
    }
    drawJokerMagic(run){
      const boss=run.boss,cast=boss?.cast;
      if(boss?.type!=="jokerking"||!cast?.shape)return;
      const ctx=this.ctx,{start,impact,end,shape}=cast;
      const windup=Math.max(0,Math.min(1,(run.time-start)/(impact-start)));
      const released=run.time>=impact,flight=released?Math.min(1,(run.time-impact)/(end-impact)):0;
      const fan=cast.skill.id==="jokerFan",ink=fan?"#ffe298":"#e7b6ff";
      const heading=Math.atan2(shape.dy??1,shape.dx??0);
      ctx.save();
      ctx.globalAlpha=released?1-flight*.82:.35+.65*windup;
      ctx.shadowColor=ink;ctx.shadowBlur=released?18:9;ctx.strokeStyle=ink;
      if(!fan){
        const radius=released?shape.inner+(shape.radius-shape.inner)*flight:1.3+1.1*windup;
        const wave=this.groundFootprint({type:"circle",x:shape.x,y:shape.y,radius,inner:Math.max(0,radius-.32)});
        ctx.fillStyle=ink;ctx.fill(wave,"evenodd");
      }
      for(let i=0;i<7;i++){
        const yaw=released?(fan?heading+shape.spread*(i/3-1):i*Math.PI*2/7+windup)
          :run.time*(fan?7:-6)+i*Math.PI*2/7;
        const radius=released?(fan?1.5+flight*(shape.radius-1.5):shape.inner+(shape.radius-shape.inner)*flight):1.6+.7*windup;
        const [x,y]=this.screen(boss.x+radius*Math.cos(yaw),boss.y+radius*Math.sin(yaw),released?.45:1.3+.52*Math.sin(i+run.time*8));
        ctx.save();ctx.translate(x,y);ctx.rotate(yaw+run.time*5);
        ctx.fillStyle=ink;ctx.fillRect(-6,-9,12,18);
        ctx.fillStyle=fan?"#a34846":"#5f2675";
        ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(3.2,0);ctx.lineTo(0,5);ctx.lineTo(-3.2,0);ctx.closePath();ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    drawPromotionObjective(run){
      const trial=run.promotion,ctx=this.ctx;
      if(trial.scene==="hall"){
        this.drawTimeWheel(trial);
        if(trial.phase==="portal")this.bossMarker(trial.portal,"Zeitportal","#f1d6ff",3.9);
        return;
      }
      const fire={x:66,y:2.4};
      for(let i=0;i<8;i++){
        const age=(run.time*.8+i/8)%1,[x,y]=this.screen(fire.x+Math.sin(i*3)*age*.56,fire.y,.42+age*2.15);
        ctx.save();ctx.globalAlpha=(1-age)*.8;ctx.fillStyle=i%2?"#ffd891":"#ff8b57";
        ctx.beginPath();ctx.arc(x,y,Math.max(1,3.8*(1-age)),0,Math.PI*2);ctx.fill();ctx.restore();
      }
      if(trial.phase==="rally"){
        const {x,y}=trial.camp,path=this.groundFootprint({type:"circle",x,y,radius:1.07});
        ctx.strokeStyle="#ffe0a2";ctx.lineWidth=2;ctx.stroke(path);
        this.bossMarker(trial.camp,"Treffpunkt","#fff1c8",.6);
      }
      if(trial.respiteUntil!=null)
        for(const entry of run.defenseEntrances(trial.defenseWave+1))this.bossMarker(entry,"!","#ffcb82",1.15);
      for(const defender of trial.defenders)
        if(defender.hp>0)this.bossMarker(defender,defender.name,"#e5f4ce",2.7);
    }
    drawMineObjective(run){
      const objective=run.mineObjective();
      if(!objective?.target)return;
      const c=this.ctx,nav=run.nav,{target,chief,guards,enemies}=objective;
      if(chief)this.bossMarker(chief,"!", "#ffe3a2",2.4);
      for(const enemy of guards||enemies||[])this.bossMarker(enemy,"◆","#ff9c6f",2.3);
      const cell=nav.cell(target.x,target.y);
      if(this.mineGuide?.nav!==nav||this.mineGuide.cell!==cell||this.mineGuide.origin!==nav.target)
        this.mineGuide={nav,cell,origin:nav.target,path:nav.pathFrom(cell)};
      const points=this.mineGuide.path;
      const stride=Math.max(2,Math.round(1.6/nav.step));
      const first=2+Math.floor(run.time*4)%stride;
      c.save();
      for(let i=first;i<Math.min(points.length,first+stride*12);i+=stride){
        const p=points[i],next=points[Math.min(points.length-1,i+1)];
        const [x,y]=this.screen(p.x,p.y,.12),[nx,ny]=this.screen(next.x,next.y,.12);
        if((x===nx&&y===ny)||x<-12||x>this.w+12||y<-12||y>this.h+12)continue;
        c.save();c.translate(x,y);c.rotate(Math.atan2(ny-y,nx-x));
        c.beginPath();c.moveTo(-5,-6);c.lineTo(3,0);c.lineTo(-5,6);
        c.strokeStyle="#18140f";c.lineWidth=5;c.stroke();
        c.strokeStyle="#fff0af";c.lineWidth=2.3;c.stroke();c.restore();
      }
      c.restore();
    }
    drawBossMechanics(run,ring){
      const boss=run.boss;
      if(!boss||boss.hp<=0||run.phase==="lost"||run.phase==="won")return;
      const c=this.ctx,cast=boss.cast;
      const mine=run.area==="mine",theme=mine?(boss.type==="icecitra"?"frost":"storm"):null;
      for(const hazard of run.dungeon?.hazards||[]){
        if(hazard.kind==="ice")this.drawBossWarning(hazard,.2,"ice");
        else if(hazard.kind==="tornado"){
          this.drawBossWarning(hazard,.08,hazard.sweep?"storm":"tornado");
          if(!hazard.sweep)continue;
          const {x,y,dx,dy}=hazard;
          this.drawBossWarning({type:"line",x,y,dx,dy,length:run.clearDistance(hazard,dx,dy,3.8),width:.65},.08,"storm");
        }
      }
      if(cast?.shape&&!cast.resolved)
        this.drawBossWarning(cast.shape,(run.time-cast.start)/(cast.impact-cast.start),theme);
      for(const impact of run.dungeon?.followups||[]){
        const remaining=impact.at-run.time;
        if(remaining<=1.55)this.drawBossWarning(impact.shape,1-remaining/Math.min(1.55,impact.at-impact.start),theme);
      }
      for(const echo of boss.echoImpacts||[]){
        const warning=1-(echo.at-run.time)/1.25;
        if(warning>=0)this.drawBossWarning(echo.shape,warning);
      }
      c.save();
      if(cast?.maraClue&&!cast.resolved){
        const {name,symbol,color}=cast.maraClue;
        this.bossMarker(run.player,symbol+"  "+name,color,2.4);
      }
      if(boss.maraPuzzle){
        const {center,copies,directions}=boss.maraPuzzle;
        for(const {dx,dy,length,width} of directions){
          c.beginPath();
          for(const [i,[along,side]] of [[-width,-width],[length,-width],[length,width],[-width,width]].entries()){
            const [x,y]=this.screen(center.x+dx*along-dy*side,center.y+dy*along+dx*side,.1);
            if(!i)c.moveTo(x,y);else c.lineTo(x,y);
          }
          c.closePath();
          c.strokeStyle="#d6b8ff";c.lineWidth=2;c.stroke();
        }
        for(const copy of copies){
          ring(copy.x,copy.y,.12,.76,copy.color,3);
          this.bossMarker(copy,copy.symbol,copy.color,.2);
        }
      }
      const drain=boss.drain||(cast?.skill.id==="zombieDrain"&&!cast.resolved?cast:null);
      if(drain){
        if(boss.drain||run.time>=cast.start){
          const [x,y]=this.screen(boss.x,boss.y,1.05),[tx,ty]=this.screen(run.player.x,run.player.y,1.05);
          c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);
          c.strokeStyle="#4a3068";c.lineWidth=boss.drain?7:4;c.stroke();
          c.strokeStyle=boss.drain?"#d3a5ff":"#c88af0";c.lineWidth=boss.drain?3:2;
          if(!boss.drain)c.setLineDash([6,8]);
          c.stroke();c.setLineDash([]);
        }
        if(drain.cover){
          ring(drain.cover.x,drain.cover.y,.1,.76,"#b8e4ba",2);
          this.bossMarker(drain.cover,"Grabstein","#b8e4ba",1.85);
        }
      }
      for(const banner of boss.banners||[]){
        ring(banner.x,banner.y,.13,1.15,"#ffe7a2",2);
        this.bossMarker(banner,banner.clearProgress>0?"Umstoßen":"⚑","#ffe7a2",2);
        if(banner.clearProgress>0){
          const [x,y]=this.screen(banner.x,banner.y,.13),radius=1.15*this.px;
          c.beginPath();c.ellipse(x,y,radius,radius*this.sin,0,-Math.PI/2,-Math.PI/2+Math.PI*2*banner.clearProgress);
          c.strokeStyle="#fff6c2";c.lineWidth=5;c.stroke();
        }
      }
      for(const gate of boss.gates||[]){
        ring(gate.x,gate.y,.1,.56,"#ffe7a2",2);
        this.bossMarker(gate,"◆","#ffe7a2",1.8);
      }
      if(boss.pullUntil>run.time){
        const [x,y]=this.screen(boss.x,boss.y,1),[tx,ty]=this.screen(run.player.x,run.player.y,.7);
        c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);
        c.strokeStyle="#e9c5a5";c.lineWidth=4;c.setLineDash([5,3]);c.stroke();
      }
      c.restore();
    }
    thornRetaliation(f,age){
      const c=this.ctx,[sx,sy]=this.screen(f.x,f.y,.8);
      const [tx,ty]=this.screen(f.target?.x??f.toX,f.target?.y??f.toY,.8);
      const dx=tx-sx,dy=ty-sy,span=Math.hypot(dx,dy),size=this.px;
      // The curved return path stays visible above both silhouettes at contact range.
      const bend=(span<2?Math.cos(f.angle):dy/span)*size*.62;
      const mx=(sx+tx)/2+bend,my=Math.min(sy,ty)-size*1.8;
      const point=t=>[(1-t)*(1-t)*sx+2*(1-t)*t*mx+t*t*tx,(1-t)*(1-t)*sy+2*(1-t)*t*my+t*t*ty];
      c.save();c.globalAlpha=Math.min(1,(1-age)*5);
      const head=Math.min(1,age/.68),tail=Math.max(0,(age-.20)/.68);
      for(const [color,width] of [["#263c31",6],["#a3eb70",3]]){
        c.beginPath();c.moveTo(...point(tail));
        for(let i=1;i<=12;i++)c.lineTo(...point(tail+(head-tail)*i/12));
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
      }
      const thorn=(x,y,a,len)=>{
        c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(len,0);
        c.lineTo(-len*.48,-len*.30);c.lineTo(-len*.22,0);c.lineTo(-len*.48,len*.30);c.closePath();
        c.strokeStyle="#284b37";c.lineWidth=2;c.stroke();c.fillStyle="#d9ffa0";c.fill();c.restore();
      };
      for(let i=0;i<3;i++){
        const t=head-i*.10;if(t<=tail||t>=1)continue;
        const [x,y]=point(t),[ax,ay]=point(t+.012);
        thorn(x,y,Math.atan2(ay-y,ax-x),size*(i===0?.34:.24));
      }
      if(age>.60){
        const bloom=Math.min(1,(age-.60)/.4);
        for(let i=0;i<6;i++){const a=i*Math.PI/3-.6,r=size*(.10+.47*bloom);
          thorn(tx+Math.cos(a)*r,ty+Math.sin(a)*r,a,size*.23);}
      }
      c.restore();
    }
    drawVendors(run){
      const c=this.ctx;
      for(const npc of run.nav.vendors||[]){
        const [x,y]=this.screen(npc.x,npc.y,npc.h+.18);
        if(x<0||x>this.w||y<0||y>this.h)continue;
        c.save();c.font="bold 13px Verdana";c.textAlign="center";c.textBaseline="bottom";
        const name=npc.type==="heba"?"Heba":"Schmied Ardni",w=c.measureText(name).width+14;
        c.fillStyle=this.hubTarget===npc.type?"#312d24ec":"#11272be8";c.fillRect(x-w/2,y-19,w,22);
        c.fillStyle=npc.type==="heba"?"#c5efff":"#ffe6a1";c.fillText(name,x,y);
        c.restore();
      }
    }
    effects(run){
      const c=this.ctx,scale=this.px,p=run.player;
      const ring=(x,y,z,r,color,width=1.5)=>{const a=this.screen(x,y,z);
        c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.ellipse(a[0],a[1],r*scale,r*scale*this.sin,0,0,Math.PI*2);c.stroke();};
      this.drawBossMechanics(run,ring);
      if(run.area==="promotion")this.drawJokerMagic(run);
      if(run.promotion&&run.phase==="playing")this.drawPromotionObjective(run);
      if(run.area==="mine")this.drawMineObjective(run);
      if(run.area==="valtara")this.drawVendors(run);
      ring(p.x,p.y,.08,.54,p.inv>0?"#fff2a5":"rgba(137,255,224,.82)");
      for(const g of run.gems){
        if(g.weapon||g.armor){const [x,y]=this.screen(g.x,g.y,.4+.09*Math.sin(g.age*5)),s=Math.max(20,scale*.7),icon=this.itemDropIcons[g.weapon||g.armor];
          if(icon)c.drawImage(icon,x-s/2,y-s/2,s,s);else {c.save();c.fillStyle='#25304a';c.strokeStyle='#e6ca84';c.lineWidth=2;c.fillRect(x-s/2,y-s/2,s,s);c.strokeRect(x-s/2,y-s/2,s,s);c.fillStyle='#fff';c.font=`bold ${Math.round(s*.7)}px sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText('?',x,y);c.restore();}continue;}
        if(g.currency){
          const denomination=window.FiestaHub.currencies[g.currency], gem=g.currency==="gem";
          const [x,y]=this.screen(g.x,g.y,.4+.09*Math.sin(g.age*5)),r=Math.max(6,scale*.21);
          c.save();c.translate(x,y);c.beginPath();
          if(gem){c.moveTo(0,-r);c.lineTo(r*.8,0);c.lineTo(0,r);c.lineTo(-r*.8,0);c.closePath();}
          else c.ellipse(0,0,r*.85,r,0,0,Math.PI*2);
          c.fillStyle=denomination.color;c.strokeStyle="#402e29";c.lineWidth=2;c.fill();c.stroke();
          c.fillStyle="#342a33";c.font="bold "+Math.ceil(r*1.25)+"px Verdana";c.textAlign="center";c.textBaseline="middle";
          c.fillText(denomination.name[0],0,0);c.restore();continue;
        }
        if(!g.material)continue;
        const [x,y]=this.screen(g.x,g.y,.32+.09*Math.sin(g.age*5)),size=Math.max(20,scale*.7),icon=this.dropIcons[g.material];
        if(icon){c.drawImage(icon,x-size/2,y-size/2,size,size);c.save();c.font=`bold ${Math.max(9,Math.round(size*.35))}px sans-serif`;c.textAlign="right";c.textBaseline="bottom";c.lineWidth=3;c.strokeStyle="#111";c.fillStyle="#fff";const label=String(g.tier||1);c.strokeText(label,x+size/2,y+size/2);c.fillText(label,x+size/2,y+size/2);c.restore();}
      }
      c.save();c.globalCompositeOperation="lighter";
      for(const f of run.effects){if(f.type==="spell"||f.type==="damage")continue;const age=1-f.life/f.max;c.globalAlpha=Math.max(0,1-age);
        if(f.type==="sweep"){this.drawMeleeSweep(f,age);continue;}
        if(f.type==="ring"){ring(f.x,f.y,.12,Math.max(.05,f.size*age),f.color,2.2);continue;}
        const [x,y]=this.screen(f.x,f.y,.68);
        if(f.type==="thorns"){
          this.thornRetaliation(f,age);continue;
        }
        if(f.type==="heal"){
          const size=scale*.18,top=y-scale*(.55+age);
          c.strokeStyle=f.color;c.lineWidth=Math.max(2,size*.5);c.beginPath();
          c.moveTo(x-size,top);c.lineTo(x+size,top);c.moveTo(x,top-size);c.lineTo(x,top+size);c.stroke();continue;
        }
        c.strokeStyle=f.color;c.lineWidth=f.type==="spark"?2.4:1.9;
        for(let i=0;i<6;i++){const a=i*Math.PI/3+.4,r=(.17+age*.65)*f.size*scale;
          c.beginPath();c.moveTo(x+Math.cos(a)*r*.45,y+Math.sin(a)*r*.45);c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);c.stroke();}
      }c.restore();
      for(const hit of run.effects)if(hit.type==="damage")this.drawDamage(hit);
      if(run.boss?.hp>0&&!run.boss.maraPuzzle)ring(run.boss.x,run.boss.y,.18,1.4,"#f2a86f",2);
    }
  }
  window.FiestaRenderer=Renderer;
})();
