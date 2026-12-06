const assert=require("node:assert/strict");

module.exports=async function verifyMeleeSkillEffects(page){
  const results=await page.evaluate(async()=>{
    const proto=FiestaRenderer.prototype,frame=proto.frame;
    const [renderer,active]=await new Promise(resolve=>{
      proto.frame=function(...args){proto.frame=frame;frame.apply(this,args);resolve([this,args[0]]);};
    });
    const run=new FiestaGame.Run(active.nav),gl=renderer.gl,rows=[];
    run.meleeClips=renderer.assets.meleeAttack;
    const read=()=>{
      // Compare only the central combat region in the actual WebGL framebuffer.
      const w=Math.min(360,gl.drawingBufferWidth),h=Math.min(320,gl.drawingBufferHeight);
      const pixels=new Uint8Array(w*h*4);
      renderer.frame(run,false,0);
      gl.readPixels((gl.drawingBufferWidth-w)>>1,(gl.drawingBufferHeight-h)>>1,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    };
    for(const [cls,weapons] of [['fighter',['shortsword','edgedsword']],['cleric',['shortmace','morningstar']]]){
      for(const weapon of weapons)for(const {id} of FiestaGame.meleeUpgrades[cls]){
        run.area=active.area;run.start(0,0,0,cls);run.weaponId=weapon;
        const p=run.player,target={type:'slime',x:p.x+1.4,y:p.y,hp:500,maxHP:500,angle:0,seed:0};
        run.enemies=[target];p.hp=p.maxHP/2;
        for(const key of Object.keys(run.meleeClips[cls].skills))p[key]=Number(key===id);
        run.castMelee(.02,[{e:target,dist:1.4}]);
        const effects=run.effects.filter(e=>e.kind===id),clip=renderer.spellEffects.clips[id].cast;
        let changed=0;
        renderer.forceCamera=true;
        for(const fraction of [.16,.36,.6]){
          run.time=effects[0].start+effects[0].delay+clip.duration*fraction;
          run.effects=[];const blank=read();run.effects=effects;const shown=read();
          let count=0;
          for(let i=0;i<shown.length;i+=4){
            if(Math.abs(blank[i]-shown[i])+Math.abs(blank[i+1]-shown[i+1])+Math.abs(blank[i+2]-shown[i+2])>30)count++;
          }
          changed=Math.max(count,changed);
        }
        rows.push({weapon,id,cast:p.cast.kind,changed,error:gl.getError()});
      }
    }
    return rows;
  });
  const fighter=['triple','sever','red','stun','taunt'].map(key=>'fighter_'+key),cleric=['wield','heal','blessing','mental'].map(key=>'cleric_'+key);
  for(const [weapon,skills] of Object.entries({shortsword:fighter,edgedsword:fighter,shortmace:cleric,morningstar:cleric}))
    assert.deepEqual(results.filter(row=>row.weapon===weapon).map(row=>row.id).sort(),[...skills].sort());
  for(const row of results){
    assert.equal(row.cast,row.id);assert.equal(row.error,0);assert(row.changed>=20,JSON.stringify(row));
  }
  console.log("All nine fighter and cleric skills visibly changed the WebGL framebuffer with starter and endgame weapon models.");
};
