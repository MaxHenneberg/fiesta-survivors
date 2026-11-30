const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');

// Draw the actual converted NIF in WebGL and compare the old overexposed
// particle treatment with the native scale and world/local particle flags.
module.exports=async function verifyEnemyEffects(page,dir){
  const result=await page.evaluate(async()=>{
    const proto=FiestaRenderer.prototype,frame=proto.frame;
    const renderer=await new Promise(resolve=>{proto.frame=function(...args){proto.frame=frame;frame.apply(this,args);resolve(this);};});
    const stage=document.createElement('div');stage.style.cssText='position:fixed;left:-1000px;top:0;width:640px;height:400px';
    const world=document.createElement('canvas'),overlay=document.createElement('canvas');
    world.style.cssText=overlay.style.cssText='position:absolute;width:640px;height:400px';stage.append(world,overlay);document.body.append(stage);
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
      const frames=[];run.enemyShots=[];run.enemies=[{type:'karatempler',x:p.x+2,y:p.y,hp:100,seed:0,angle:0,hit:0,attackStart:0}];
      const nativeActor=sample.actor;sample.actor=function(key,x,y,z,height,angle,phase,idle,hit,seated,cast,selectionFrame){if(key==='karatempler')frames.push(selectionFrame);return nativeActor.call(this,key,x,y,z,height,angle,phase,idle,hit,seated,cast,selectionFrame);};
      for(const time of [.1,.8,1.5]){run.time=time;capture();}
      return {flags,oldWhite,newWhite,frames,clip:renderer.assets.enemyAttacks.karatempler,image:world.toDataURL('image/png')};
    }finally{sample.gl.getExtension('WEBGL_lose_context')?.loseContext();stage.remove();}
  });
  assert(result.flags.includes(true)&&result.flags.includes(false),'original NIF must preserve world- and local-space emitters');
  assert(result.oldWhite>result.newWhite*1.5,'corrected effect must reduce the saturated white bloom');
  assert.equal(result.clip.duration,2);assert.equal(result.clip.count,12);
  assert.equal(new Set(result.frames.map(f=>f?.[0])).size,3,'native attack poses must advance while firing');
  fs.writeFileSync(path.join(dir,'templar-cast.png'),Buffer.from(result.image.split(',')[1],'base64'));
  console.log('Native Templar projectile and attack animation verified:',JSON.stringify({oldWhite:result.oldWhite,newWhite:result.newWhite,flags:result.flags,frames:result.frames}));
};
