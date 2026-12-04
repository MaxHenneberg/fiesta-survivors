const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const forge=require('../forge'),balance=require('../balancing');
function mount(tier){
 const calls=[],nodes={},slots=[];
 const ctx={clearRect(){},drawImage(img){calls.push(['image',img.src])},save(){},restore(){},strokeText(){},fillText(value){calls.push(['text',value])}};
 function node(id){return nodes[id]||=( {id,style:{setProperty(){}},dataset:{},classList:{toggle(){},remove(){}},setAttribute(){},addEventListener(){},append(el){if(id==='forgeBoard')slots.push(el)},replaceChildren(){},focus(){},previousElementSibling:{},getContext(){return ctx}} )}
 class Image {constructor(){this.complete=true;this.naturalWidth=32}addEventListener(){}}
 const document={getElementById:node,createElement:()=>node('slot'+slots.length)};
 const window={FiestaForge:forge};vm.runInNewContext(fs.readFileSync(require.resolve('../forge-ui.js'),'utf8'),{window,document,Image,Math});
 const profile=forge.fresh();forge.staffs.shortstaff.tier=tier;forge.materialBag(profile,tier).Elrue=1;
 const data={art:{panel:'panel'},sprites:{weapon:'weapon',Elrue:'elrue'},slots:Array.from({length:9},(_,i)=>[20+i*20,20])};
 window.mountForge(data,profile,()=>{},()=>{});node('forgeOpen').onclick();return {calls,nodes,slots};
}
test('forge shows the tier 2 material sprite and badge, while missing rules disable every action',()=>{
 const old=forge.staffs.shortstaff.tier;try{
  balance.player.enhancement.tiers[2]=structuredClone(balance.player.enhancement.tiers[1]);
  let result=mount(2);assert(result.calls.some(c=>c[0]==='image'&&c[1]==='elrue'));assert.deepEqual(result.calls.filter(c=>c[0]==='text').map(c=>c[1]),['2']);assert.equal(result.nodes.enhance.disabled,false);assert(result.slots.every(s=>!s.disabled));
  result=mount(3);assert.equal(result.nodes.enhance.disabled,true);assert(result.slots.every(s=>s.disabled));assert.deepEqual(result.calls.filter(c=>c[0]==='text').map(c=>c[1]),['3']);
 }finally{delete balance.player.enhancement.tiers[2];if(old===undefined)delete forge.staffs.shortstaff.tier;else forge.staffs.shortstaff.tier=old}
});
