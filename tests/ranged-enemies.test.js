const test=require('node:test'),assert=require('node:assert/strict');
const {Run,Harbor}=require('../game');
function make(area,type){
 const nav=new Harbor({x:-30,y:-30,w:60,h:60,step:1,bits:Buffer.alloc(450).toString('base64'),spawn:{x:0,y:0}}),r=new Run(nav,()=>.5);
 r.area=area;r.start();r.enemies=[];r.spawnClock=999;r.attackClock=999;r.player.x=0;r.player.y=0;nav.route(nav.nearest(0,0));
 const e=r.spawn(type,0,0,[0,8]);e.shotClock=.01;r.tick(.02);return {r,e};
}
for(const [area,type,kind] of [['goblin','goblinmage','enemy_goblinmage'],['scaffold','karatempler','enemy_karatempler']]){
 test(type+' fires a straight dodgeable native projectile and death removes it',()=>{
  const {r,e}=make(area,type);assert.equal(r.enemyShots.length,1);const shot=r.enemyShots[0];assert.equal(shot.kind,kind);
  assert(Number.isFinite(e.attackStart));const before={x:e.x,y:e.y};r.tick(.1);assert.deepEqual({x:e.x,y:e.y},before);
  const dx=shot.dx,dy=shot.dy,x=shot.x,y=shot.y,hp=r.player.hp;r.player.x=5;r.tick(.2);
  assert.equal(shot.dx,dx);assert.equal(shot.dy,dy);assert(Math.abs((shot.x-x)*dy-(shot.y-y)*dx)<1e-8);assert.equal(r.player.hp,hp);
  r.hurt(e,e.hp);assert.equal(r.enemyShots.length,0);
 });
 test(type+' projectile damages the player on impact',()=>{
  const {r}=make(area,type),hp=r.player.hp;for(let i=0;i<30&&r.player.hp===hp;i++)r.tick(.1);assert(r.player.hp<hp);
 });
}
