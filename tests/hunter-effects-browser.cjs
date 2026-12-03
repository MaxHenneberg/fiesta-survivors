const assert = require("node:assert/strict");

module.exports = async function verifyHunterEffects(page) {
  const observations = await page.evaluate(async () => {
    const prototype = FiestaRenderer.prototype;
    const drawFrame = prototype.frame;
    const renderer = await new Promise(resolve => {
      prototype.frame = function (...args) {
        prototype.frame = drawFrame;
        drawFrame.apply(this, args);
        resolve(this);
      };
    });
    const result = [];
    const drawMesh = renderer.drawMesh, drawClip = renderer.spellEffects.clip;
    const run = new FiestaGame.Run(new FiestaGame.Harbor(renderer.assets.nav));
    run.hunterClips = renderer.assets.hunterAttack.skills;
    try {
      for (const [type, weapon, level] of [["bow","shortbow",5],["crossbow","crossbow",10],["bow","shortbow",11],["crossbow","crossbow",12]]) {
        for (const {id} of FiestaGame.hunterUpgrades) {
          run.start(0,level,0,"hunter",type);
          run.weaponId = weapon;
          const p = run.player, target = {x:p.x+3,y:p.y+1,hp:500};
          p[id] = 1;
          run.castHunter(.02,[{e:target,dist:3.2}]);
          const effects = [], frames = [];
          renderer.drawMesh = function (part,...args) {
            if (part.weaponId === weapon && args[7]) frames.push(args[7][0]);
            return drawMesh.call(this,part,...args);
          };
          renderer.spellEffects.clip = function (kind,stage,...args) {
            if (this.clips[kind]?.[stage] && args[4]>=0) effects.push([kind,stage]);
            return drawClip.call(this,kind,stage,...args);
          };
          const clip = run.hunterClips[type][id], phase = clip.phases.at(-1);
          run.time = p.cast.duration * (1-phase.duration/clip.duration*.35);
          renderer.frame(run,false,0);
          result.push({
            id, weapon, level, cast:p.cast.kind,
            pose:frames.some(n=>n>=phase.start && n<phase.start+phase.count),
            sockets:renderer.weaponAnchor.map(s=>[s.x-p.x,s.y-p.y,s.z]),
            castEffect:effects.some(([kind,stage])=>kind.startsWith(id) && stage==="cast"),
            upgrades:effects.filter(([kind])=>kind==="hunterWeapon"+level).length,
            error:renderer.gl.getError(),
          });
        }
      }
    } finally {
      renderer.drawMesh = drawMesh;
      renderer.spellEffects.clip = drawClip;
    }
    return result;
  });
  assert.equal(observations.length,28);
  for (const row of observations) {
    assert.equal(row.cast,row.id);
    assert(row.pose,JSON.stringify(row));
    assert(row.castEffect,JSON.stringify(row));
    assert.equal(row.upgrades,2,JSON.stringify(row));
    assert.equal(row.sockets.length,2);
    assert.notDeepEqual(row.sockets[0],row.sockets[1]);
    assert(row.sockets.every(([x,y,z])=>Math.hypot(x,y)<2.5 && z>-1 && z<4));
    assert.equal(row.error,0);
  }
  const mage=await page.evaluate(async()=>{
    const prototype=FiestaRenderer.prototype,frame=prototype.frame;
    const renderer=await new Promise(resolve=>{prototype.frame=function(...args){prototype.frame=frame;frame.apply(this,args);resolve(this);};});
    const draw=renderer.spellEffects.clip,result=[];
    try {for(const level of [11,12]){
      const run=new FiestaGame.Run(new FiestaGame.Harbor(renderer.assets.nav));run.start(0,level,0,'mage');
      const hits=[];renderer.spellEffects.clip=function(kind,stage,...args){if(kind==='weapon'+level&&this.clips[kind]?.[stage])hits.push(kind);return draw.call(this,kind,stage,...args);};
      renderer.frame(run,false,0);result.push({level,hits:hits.length,texture:renderer.assets.weaponTextures[level],error:renderer.gl.getError()});
    }}finally{renderer.spellEffects.clip=draw;}
    return result;
  });
  for(const row of mage){assert(row.hits>0,JSON.stringify(row));assert(row.texture,JSON.stringify(row));assert.equal(row.error,0);}
  console.log("Seven active Hunter abilities rendered with bow and crossbow, both enhancement sockets verified.");
};
