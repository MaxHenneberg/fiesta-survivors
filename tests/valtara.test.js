const {test}=require("node:test");
const assert=require("node:assert/strict");
const hub=require("../hub");
const forge=require("../forge");
const balance=require("../balancing");
const {Harbor,Run}=require("../game");

const classes=["mage","hunter","fighter","cleric"];
function harbor(){
  const w=80,h=80,mask=Buffer.alloc(w*h/8);
  for(let i=0;i<w*h;i++){
    const col=i%w,row=Math.floor(i/w);
    if(col===0||col===w-1||row===0||row===h-1)mask[i>>3]|=1<<(i&7);
  }
  return new Harbor({x:-20,y:-20,w,h,step:.5,bits:mask.toString("base64"),spawn:{x:0,y:0}});
}

test("legacy profiles retain their equipment and start with an empty wallet and no scrolls",()=>{
  const profile=forge.restore({weapon:4,runs:7,materials:{Elrue:2}});
  assert.equal(profile.weapon,4);
  assert.equal(profile.materials.Elrue,2);
  assert.equal(profile.runs,7);
  assert.deepEqual(profile.hub,{wallet:{copper:0,silver:0,gold:0,gem:0},scrolls:[]});
  assert.deepEqual(hub.restore({wallet:{copper:3, silver:"5",gold:-5,gem:4.7},
    scrolls:["vitality","vitality","invented"]}),{wallet:{copper:3,silver:0,gold:0,gem:0},scrolls:["vitality"]});
});

test("Ardni charges only for a valid deterministic upgrade and respects the enhancement cap",()=>{
  const profile=forge.fresh();
  assert.equal(forge.enhanceWeapon(profile,"shortstaff",()=>0,"mage",true),null);
  hub.credit(profile.hub,"copper",8);
  assert.equal(forge.enhanceWeapon(profile,"longstaff",()=>0,"mage",true),null);
  assert.equal(profile.hub.wallet.copper,8);
  assert.deepEqual(forge.enhanceWeapon(profile,"shortstaff",()=>0,"mage",true),{before:0,after:1,tier:1});
  assert.equal(profile.weapon,1);
  assert.equal(profile.materials.Elrue,0);
  assert.equal(profile.hub.wallet.copper,0);
  profile.weapon=profile.staffUpgrades.shortstaff=forge.maxUpgrade;
  hub.credit(profile.hub,"gold",8);hub.credit(profile.hub,"gem",8);
  assert.equal(forge.enhanceWeapon(profile,"shortstaff",()=>0,"mage",true),null);
  assert.equal(profile.hub.wallet.gold,8);
  assert.equal(profile.hub.wallet.gem,8);
});

test("Heba rejects partial payment and duplicate buys, and every class keeps the bonuses after restoring the save",()=>{
  const profile=forge.fresh();
  hub.credit(profile.hub,"copper",200);
  assert.equal(hub.buyScroll(profile.hub,"vitality"),false);
  assert.equal(profile.hub.wallet.copper,200);
  for(const [id,count] of [["silver",19],["gold",6],["gem",1]])hub.credit(profile.hub,id,count);
  for(const id of Object.keys(hub.scrolls))assert(hub.buyScroll(profile.hub,id));
  const saved=forge.restore(JSON.parse(JSON.stringify(profile)));
  assert.equal(hub.buyScroll(saved.hub,"vitality"),false);
  assert.equal(hub.buyScroll(saved.hub,"constructor"),false);
  assert.deepEqual(saved.hub.wallet,{copper:80,silver:0,gold:0,gem:0});
  for(const classId of classes){
    const base=new Run(harbor(),()=>.5),boosted=new Run(harbor(),()=>.5);
    base.start(0,0,0,classId);
    boosted.start(0,0,0,classId,"bow",{scrolls:hub.buffs(saved.hub)});
    assert.equal(boosted.player.maxHP,base.player.maxHP+12);
    assert.equal(boosted.player.speed,base.player.speed*1.08);
    const enemy=base.enemies[0],boostedEnemy=boosted.enemies[0];
    enemy.hp=enemy.maxHP=200;boostedEnemy.hp=boostedEnemy.maxHP=200;
    base.hit(enemy,50);boosted.hit(boostedEnemy,50);
    assert.equal(enemy.hp-boostedEnemy.hp,4);
  }
});

test("each combat area can drop and collect all denominations through the normal enemy loot path",()=>{
  for(const [area,data] of Object.entries(balance.maps)){
    for(const [value,currency] of [[.08,"copper"],[.013,"silver"],[.004,"gold"],[.001,"gem"]]){
      const run=new Run(harbor(),()=>.99,()=>value),profile=forge.fresh();
      run.start();
      const type=data.mob.spawn.pool.find(entry=>entry.mob!==data.mob.spawn.boss)?.mob;
      assert(type,area);
      run.area=area;
      run.onCurrencyPickup=(id)=>hub.credit(profile.hub,id);
      const enemy=run.spawn(type,0,0,[run.player.x-.55,run.player.y-.35]);
      run.hurt(enemy,enemy.maxHP);
      const loot=run.gems.find(g=>g.currency);
      assert.equal(loot?.currency,currency,area);
      loot.x=run.player.x;loot.y=run.player.y;
      run.tick(.02);
      assert.equal(profile.hub.wallet[currency],1,area);
    }
  }
  assert.equal(hub.roll(()=>.75,false),null);
  assert.equal(hub.roll(()=>.75,true),"copper");
});

test("all four classes can navigate the peaceful hub without triggering combat",()=>{
  for(const classId of classes){
    const run=new Run(harbor());
    run.area="valtara";
    run.start(0,0,0,classId);
    const vendor={x:1,y:7};
    run.walkToVendor(vendor);
    for(let i=0;i<800;i++)run.tick(.02);
    assert(Math.hypot(run.player.x-vendor.x,run.player.y-vendor.y)<.2);
    assert.equal(run.enemies.length,0);
    assert.equal(run.wave,1);
    assert.equal(run.level,1);
  }
});
