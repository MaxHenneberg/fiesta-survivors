const assert=require("node:assert/strict");

module.exports=async function verifyWeaponEnhancements(page){
  const rows=await page.evaluate(async()=>{
    const proto=FiestaRenderer.prototype,frame=proto.frame;
    const [r,active]=await new Promise(resolve=>{proto.frame=function(run,...args){
      proto.frame=frame;frame.call(this,run,...args);resolve([this,run]);
    };});
    const rows=[],gl=r.gl,fx=r.spellEffects,draw=fx.clip;
    const classes=[["mage","shortstaff","weapon",20],["mage","fairywand","weapon",20],
      ["hunter","shortbow","hunterWeapon",40],["hunter","crossbow","hunterWeapon",40],
      ["fighter","shortsword","fighterWeapon",0],["cleric","shortmace","weapon",20]];
    try{
      for(const [cls,weapon,group,first] of classes){
        const run=new FiestaGame.Run(active.nav,()=>.9);run.area=active.area;run.start(0,0,0,cls);
        run.weaponId=weapon;run.enemies=[];r.forceCamera=true;
        const pack=group==="hunterWeapon"?r.assets.hunterWeaponEffects:group==="fighterWeapon"?r.assets.fighterWeaponEffects:r.assets.weaponEffects;
        let base;
        for(let level=0;level<=12;level++){
          const calls=[];
          fx.clip=function(id,stage,...args){
            if(stage==="flight"&&/^(weapon|hunterWeapon|fighterWeapon)\d+$/.test(id))calls.push(id);
            return draw.call(this,id,stage,...args);
          };
          r.step=.45;run.weaponLevel=level;r.frame(run,false,0);
          const [x,y]=r.screen(run.player.x,run.player.y,1),w=132,h=120,pixels=new Uint8Array(w*h*4);
          gl.readPixels(Math.round(x*r.dpr-w/2),Math.round((r.h-y)*r.dpr-h/2),w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          if(!level)base=pixels;
          let changed=0,red=0;
          for(let i=0;i<pixels.length;i+=4){
            const [R,G,B]=[pixels[i],pixels[i+1],pixels[i+2]];
            const delta=Math.abs(R-base[i])+Math.abs(G-base[i+1])+Math.abs(B-base[i+2]);
            if(delta>12)changed++;
            if(delta>90&&R>150&&R-G>45&&R-B>55)red++;
          }
          rows.push({weapon,group,level,calls,source:pack[level]?.source,first,changed,red,error:gl.getError()});
        }
      }
    }finally{fx.clip=draw;}
    return rows;
  });
  assert.equal(rows.length,78);
  for(const row of rows){
    const {weapon,group,level,calls,source,first,changed,red,error}=row;
    const label=weapon+" +"+level;
    assert.equal(error,0,label);
    assert.deepEqual([...new Set(calls)],level>=5?[group+level]:[],label);
    if(level<3)assert.equal(changed,0,label);
    if(level>=5)assert.equal(source,"ItemEffect"+String(first+level-5).padStart(3,"0"),label);
    if(level===11&&group==="weapon"){
      assert(changed>40,label+" should show the original glow");
      assert(red<40,label+" has red opaque effect pixels: "+red);
    }
  }
  console.log("78 rendered weapon enhancements checked across staffs, wands, bows, crossbows, swords and maces.");
};
