const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');

// Draw the actual converted NIF in WebGL and compare the old overexposed
// particle treatment with the native scale and world/local particle flags.
module.exports=async function verifyEnemyEffects(page,dir){
  const result=await page.evaluate(async()=>{
    const proto=FiestaRenderer.prototype,frame=proto.frame;
    const renderer=await new Promise(resolve=>{proto.frame=function(...args){proto.frame=frame;frame.apply(this,args);resolve(this);};});
    const stage=document.createElement('div');stage.style.cssText='position:fixed;left:-1000px;top:0;width:1280px;height:800px';
    const world=document.createElement('canvas'),overlay=document.createElement('canvas');
    world.style.cssText=overlay.style.cssText='position:absolute;width:1280px;height:800px';stage.append(world,overlay);document.body.append(stage);
    const sample=new FiestaRenderer(world,overlay,renderer.assets);
    try{
      await sample.ready;const run=new FiestaGame.Run(new FiestaGame.Harbor(renderer.assets.nav));run.start();
      const p=run.player;run.enemies=[];run.gems=[];run.shots=[];run.effects=[];run.time=.85;
      sample.forceCamera=true;sample.portraitClock=100;
      const shot={kind:'enemy_karatempler',x:p.x+2,y:p.y,dx:1,dy:0,speed:7,start:0};
      function capture(){sample.frame(run,false,0);const gl=sample.gl,b=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,b);if(gl.getError()!==gl.NO_ERROR)throw Error('Enemy effect WebGL error');return b;}
      run.enemyShots=[];const reference=capture();run.enemyShots=[shot];
      const em=sample.spellEffects.clips.enemy_karatempler.flight.particles,flags=em.map(e=>e.worldSpace),orig=sample.spellEffects.clip;
      em.forEach(e=>e.worldSpace=true);sample.spellEffects.clip=function(kind,stage,x,y,z,angle,age,scale,trail,...extra){return orig.call(this,kind,stage,x,y,z,angle,age,kind==='enemy_karatempler'?.043:scale,kind==='enemy_karatempler'?100:trail,...extra);};
      const old=capture();sample.spellEffects.clip=orig;em.forEach((e,i)=>e.worldSpace=flags[i]);const corrected=capture();
      let oldWhite=0,newWhite=0;for(let i=0;i<old.length;i+=4){if(reference[i]>240&&reference[i+1]>240&&reference[i+2]>240)continue;if(old[i]>240&&old[i+1]>240&&old[i+2]>240)oldWhite++;if(corrected[i]>240&&corrected[i+1]>240&&corrected[i+2]>240)newWhite++;}
      // Isolate the native billboard and measure its projected major axis.
      // Pixel covariance catches the previous fixed-horizontal streak even
      // when the particle trail itself points in the right direction.
      const projectile=sample.spellEffects.clips.enemy_karatempler.flight,particles=projectile.particles;
      projectile.particles=[];run.enemyShots=[];const blank=capture();run.enemyShots=[shot];
      const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]],orientations=[];
      const sheet=document.createElement('canvas');sheet.width=800;sheet.height=400;const sheetCtx=sheet.getContext('2d');
      for(const [index,[dx,dy]] of directions.entries()){
        const length=Math.hypot(dx,dy);shot.dx=dx/length;shot.dy=dy/length;
        const img=capture(),[sx,sy]=sample.screen(shot.x,shot.y,.95),cx=sx*sample.dpr,cy=world.height-sy*sample.dpr;
        const col=index%4,row=Math.floor(index/4);sheetCtx.drawImage(world,(sx-45)*sample.dpr,(sy-45)*sample.dpr,90*sample.dpr,90*sample.dpr,col*200,row*200,180,180);
        sheetCtx.fillStyle='#fff';sheetCtx.font='14px sans-serif';sheetCtx.fillText(dx+','+dy,col*200+5,row*200+195);
        let sw=0,xsum=0,ysum=0,xx=0,yy=0,xy=0;
        for(let y=Math.max(0,Math.floor(cy-100));y<Math.min(world.height,cy+100);y++)for(let x=Math.max(0,Math.floor(cx-100));x<Math.min(world.width,cx+100);x++){
          const i=(y*world.width+x)*4,w=Math.abs(img[i]-blank[i])+Math.abs(img[i+1]-blank[i+1])+Math.abs(img[i+2]-blank[i+2]);
          if(w<3)continue;sw+=w;xsum+=w*x;ysum+=w*y;xx+=w*x*x;yy+=w*y*y;xy+=w*x*y;
        }
        if(sw<=0){let changed=0,max=0,mx=0,my=0;for(let i=0;i<img.length;i+=4){const d=Math.abs(img[i]-blank[i])+Math.abs(img[i+1]-blank[i+1])+Math.abs(img[i+2]-blank[i+2]);if(d>2)changed++;if(d>max){max=d;mx=(i/4)%world.width;my=Math.floor(i/4/world.width);}}throw Error('Native Templar streak was not visible '+JSON.stringify({dx,dy,cx,cy,w:world.width,h:world.height,changed,max,mx,my}));}
        xx=xx/sw-(xsum/sw)**2;yy=yy/sw-(ysum/sw)**2;xy=xy/sw-(xsum/sw)*(ysum/sw);
        const px=shot.dx,py=shot.dy*sample.sin,pl=Math.hypot(px,py),ux=px/pl,uy=py/pl;
        const along=xx*ux*ux+2*xy*ux*uy+yy*uy*uy,across=xx*uy*uy-2*xy*ux*uy+yy*ux*ux;
        orientations.push({dx,dy,along,across,pixels:sw});
      }
      projectile.particles=particles;
      const frames=[];run.enemyShots=[];run.enemies=[{type:'karatempler',x:p.x+2,y:p.y,hp:100,seed:0,angle:0,hit:0,attackStart:0}];
      const nativeActor=sample.actor;sample.actor=function(key,x,y,z,height,angle,phase,idle,hit,seated,cast,selectionFrame){if(key==='karatempler')frames.push(selectionFrame);return nativeActor.call(this,key,x,y,z,height,angle,phase,idle,hit,seated,cast,selectionFrame);};
      for(const time of [.1,.8,1.5]){run.time=time;capture();}
      return {flags,oldWhite,newWhite,frames,orientations,orientationImage:sheet.toDataURL('image/png'),clip:renderer.assets.enemyAttacks.karatempler,image:world.toDataURL('image/png')};
    }finally{sample.gl.getExtension('WEBGL_lose_context')?.loseContext();stage.remove();}
  });
  assert(result.flags.includes(true)&&result.flags.includes(false),'original NIF must preserve world- and local-space emitters');
  assert(result.oldWhite>result.newWhite*1.5,'corrected effect must reduce the saturated white bloom');
  for(const d of result.orientations)assert(d.along>d.across*2,`streak does not follow ${d.dx},${d.dy}: ${JSON.stringify(d)}`);
  assert.equal(result.clip.duration,2);assert.equal(result.clip.count,12);
  assert.equal(new Set(result.frames.map(f=>f?.[0])).size,3,'native attack poses must advance while firing');
  fs.writeFileSync(path.join(dir,'templar-cast.png'),Buffer.from(result.image.split(',')[1],'base64'));
  fs.writeFileSync(path.join(dir,'templar-directions.png'),Buffer.from(result.orientationImage.split(',')[1],'base64'));
  console.log('Native Templar projectile and attack animation verified:',JSON.stringify({oldWhite:result.oldWhite,newWhite:result.newWhite,flags:result.flags,frames:result.frames,orientations:result.orientations}));
};
