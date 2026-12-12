window.mountForge = function mountForge(data, profile, storeGear, sound, getClass=()=>"mage", bowIcon=null, itemIcons={}, character=null) {
  const $ = id => document.getElementById(id);
  const dialog = $("forge"), board = $("forgeBoard"), canvas = $("forgeCanvas");
  const ctx = canvas.getContext("2d"), api = window.FiestaForge;
  const images = {}, tints = new Map(), stoneSlots = [];
  const hub=window.FiestaHub,walletAmounts=$("forgeWalletAmounts");
  let slot = 0, animation = 0, busy = false, selected=null, merchant=false, opener;

  for (const [key, uri] of Object.entries({...data.art,...data.sprites})) {
    images[key] = new Image();
    images[key].src = uri;
  }
  if(bowIcon){images.bow=new Image();images.bow.src=bowIcon;}
  const gear=()=>api.classGear(profile,getClass());
  const selectedItem=()=>selected.type==='weapon'?api.weaponState(profile,getClass()).catalog[selected.id]:selected.type==='armor'?api.armorCatalog.items[selected.id]:api.jewelryItems()[selected.id];
  const rank=()=>selected.type==='weapon'?(selected.id===api.weaponState(profile,getClass()).selected?gear().weapon:api.weaponState(profile,getClass()).upgrades[selected.id]||0):selected.type==='armor'?(gear().armorUpgrades[selected.id]||0):(profile.jewelryUpgrades[selected.id]||0);
  const tier=()=>api.itemTier(selectedItem());
  const weaponName=()=>selectedItem().name+(selected.type==='armor'&&selectedItem().sourceName.startsWith('Tuto')?' (Tutorial)':'');
  board.style.backgroundImage = 'url("' + data.art.panel + '")';
  const [weaponX,weaponY]=data.slots[8],weaponSlot=$("forgeWeaponSlot");
  weaponSlot.style.left=(100*(weaponX-17)/253)+"%";
  weaponSlot.style.top=(100*(weaponY-17)/400)+"%";
  weaponSlot.addEventListener("click",()=>weaponSlot.classList.toggle("show-tooltip"));
  for (const [id, sprite] of [["enhance","Ok"],["forgeClose","Cancel"],["forgeCross","Cls"]]) {
    for (const suffix of ["Nor","Over","Click"]) {
      $(id).style.setProperty("--"+suffix,'url("'+data.art[sprite+suffix]+'")');
    }
  }
  function showSprite(name,x,y,w=32,h=w) {
    if (images[name]?.complete && images[name].naturalWidth) ctx.drawImage(images[name],x-w/2,y-h/2,w,h);
  }
  function drawBoard(active=-1, stamp=false) {
    ctx.clearRect(0,0,253,400);
    const iconId=selected.id,src=itemIcons[iconId];
    if(src&&(!images[iconId]||images[iconId].src!==src)){images[iconId]=new Image();images[iconId].src=src;images[iconId].onload=invalidation;}
    showSprite(images[iconId]?iconId:getClass()==="hunter"&&images.bow?"bow":"weapon",...data.slots[8]);
    const material = api.stone(rank());
    if (!merchant && (busy || (rank()<api.maxUpgrade && api.materialBag(profile,tier())[material]))) {
      const [x,y]=data.slots[slot];
      showSprite(busy ? board.dataset.material : material,x,y,30);
      ctx.save();ctx.font="bold 11px sans-serif";ctx.textAlign="right";ctx.textBaseline="bottom";
      ctx.lineWidth=3;ctx.strokeStyle="#111";ctx.fillStyle="#fff";
      const label=String(busy?board.dataset.tier:tier());
      ctx.strokeText(label,x+14,y+14);ctx.fillText(label,x+14,y+14);ctx.restore();
    }
    if (!merchant && active>=0) showSprite(stamp?"SlotBomb":"SlotOn",...data.slots[active],34);
  }
  function refresh(n=rank()) {
    const type=selected.type==='weapon'?'weapon':'armor',material=api.stone(n), quantity=api.materialBag(profile,tier())[material], rules=api.rates(type,tier());
    const hunter=getClass()==="hunter",item=selectedItem(),base=item.power||item.defense||0,bonus=selected.type==='weapon'?api.bonus(n,base):Math.round(base*n*FiestaBalance.player.enhancement.bonus_per_level),stat=selected.type==='weapon'?'Waffenschaden':selected.type==='armor'?'Verteidigung':item.stat==='hp'?'Lebenspunkte':'Schaden';
    $("forgeWeapon").textContent=weaponName()+" +"+n;
    weaponSlot.setAttribute('aria-label',weaponName()+': Gegenstandsdetails anzeigen');
    const value=selected.type==='jewelry'?api.jewelryValue(profile,selected.id):selected.type==='armor'?Math.round(base*(1+n*FiestaBalance.player.enhancement.bonus_per_level)):base+bonus;
    $("forgeStats").textContent=value+(selected.type==='weapon'?" Grundschaden":" "+stat)+(!merchant&&n<api.maxUpgrade?" · "+Math.round((rules?.success_rate[n]||0)*100)+" % Erfolg · "+Math.round((rules?.downgrade_rate[n]||0)*100)+" % Rückstufung bei Fehlschlag":"");
    const tip=$("weaponTooltip");tip.replaceChildren();
    for(const [text,cls,key] of api.equipmentTooltip(profile,getClass(),selected.type,selected.id)){
      const row=document.createElement('span');row.textContent=text;if(cls)row.className=cls;if(key)row.id=key;tip.append(row);
    }
    const price=merchant?hub.forgePrice(n,tier()):null;
    $("forgeCost").textContent=n>=api.maxUpgrade?"Höchste Stufe erreicht":merchant?hub.describe(price):material+" T"+tier()+" × 1 · Vorrat "+quantity;
    $("forgeWallet").hidden=!merchant;
    const shortOfFunds=merchant&&n<api.maxUpgrade&&!hub.affordable(profile.hub,price);
    if(merchant){
      const icon=itemIcons[selected.id]||(hunter?bowIcon:null)||data.art.weapon;
      weaponSlot.style.setProperty("--merchant-item",'url("'+icon+'")');
      walletAmounts.replaceChildren(...hub.ids.map(id=>{
        const pair=document.createElement("div"),name=document.createElement("dt"),value=document.createElement("dd");
        name.textContent=hub.currencies[id].name;
        value.textContent=profile.hub.wallet[id].toLocaleString("de-DE");
        pair.append(name,value);return pair;
      }));
    }
    $("forgeAvailability").hidden=!shortOfFunds;
    $("forgeGuarantee").hidden=!merchant||n>=api.maxUpgrade;
    $("enhance").disabled=busy||n>=api.maxUpgrade||(merchant?shortOfFunds:!quantity||!rules);

    stoneSlots.forEach((b,i)=>{
      b.hidden=merchant;
      b.disabled=merchant||busy||n>=api.maxUpgrade||!quantity||!rules;
      b.setAttribute("aria-pressed",String(i===slot));
      b.setAttribute("aria-label",material+" auf Feld "+(i+1)+" legen");
    });
    drawBoard();
  }
  for(let i=0;i<8;i++) {
    const b=document.createElement("button"), [x,y]=data.slots[i];
    b.className="forgeSlot"; b.type="button";
    b.style.left=(100*(x-17)/253)+"%"; b.style.top=(100*(y-17)/400)+"%";
    b.onclick=()=>{if(!busy){slot=i;refresh();sound("forgeSlot");}};
    board.append(b);stoneSlots.push(b);
  }
  const invalidation = () => { if (!dialog.hidden && !busy) drawBoard(); };
  Object.values(images).forEach(image=>image.addEventListener("load",invalidation,{once:true}));
  function close() {
    cancelAnimationFrame(animation);busy=false;weaponSlot.classList.remove("show-tooltip");board.dataset.phase="idle";dialog.hidden=true;
    character?.detachFromForge();
    opener?.focus();
  }
  function open(purchase=false,source=$("forgeOpen")){
    merchant=purchase;opener=source;dialog.dataset.mode=merchant?"merchant":"stones";
    $("forgeTitle").textContent=merchant?"Schmied Ardni":"Verstärkung";
    $("enhance").textContent=merchant?"Kaufen":"Beginnen";
    selected={type:'weapon',id:api.weaponState(profile,getClass()).selected};slot=0;board.dataset.phase="idle";$("forgeResult").textContent="";
    dialog.hidden=false;character?.attachForForge($("forgeCharacter"),item=>{selected=item;$("forgeResult").textContent="";board.dataset.phase='idle';refresh();},()=>!busy);refresh();($("enhance").disabled?$("forgeClose"):$("enhance")).focus();
  }
  $("forgeOpen").onclick=()=>open();
  $("forgeClose").onclick=close;$("forgeCross").onclick=close;
  dialog.onkeydown=e=>{
    if(e.key==="Escape"){e.stopPropagation();if(!$("gearVariants").hidden){$("gearVariantsClose").click();return;}close();return;}
    if(e.key!=="Tab")return;
    const nodes=[...dialog.querySelectorAll("button:enabled")].filter(b=>b.getClientRects().length);
    const edge=e.shiftKey?nodes[0]:nodes[nodes.length-1];
    if(document.activeElement===edge){e.preventDefault();(e.shiftKey?nodes[nodes.length-1]:nodes[0]).focus();}
  };
  function particles(tracks) {
    const result=[];
    for(const track of tracks){
      for(let i=0;i<track.gate.length-1;i++) {
        if(!track.gate[i][1])continue;
        for(let born=track.gate[i][0];born<track.gate[i+1][0];born+=1/Math.max(1,track.rate)){
          const pos=track.path[Math.min(track.path.length-1,Math.round(born*30))];
          const offset=track.spread[Math.floor(Math.random()*track.spread.length)];
          const angle=Math.random()*2*Math.PI, speed=Math.random()*track.speed*.48;
          result.push({track,born,x:pos[0]+offset[0],y:pos[1]+offset[1],
            dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed,
            life:Math.max(.04,track.life+(Math.random()-.5)*track.lifeVariation),
            radius:Math.max(1,track.radius+(Math.random()-.5)*track.radiusVariation)});
        }
      }
    }
    return result;
  }
  function drawParticles(list,t,effect) {
    ctx.save();ctx.globalCompositeOperation="lighter";
    for(const p of list){
      const age=t-p.born;if(age<0||age>=p.life)continue;
      const track=p.track, phase=age/p.life, keys=track.colors;
      let j=0;while(j<keys.length-2 && keys[j+1][0]<phase)j++;
      const a=keys[j], b=keys[Math.min(j+1,keys.length-1)];
      const mix=Math.min(1,Math.max(0,(phase-a[0])/(b[0]-a[0]||1)));
      const rgb=[1,2,3].map(k=>Math.round((a[k]+(b[k]-a[k])*mix)*15)*17);
      const key=track.sprite+rgb.join(",");
      if(!tints.has(key)){
        const source=images[track.sprite];if(!source.complete||!source.naturalWidth)continue;
        const tile=document.createElement("canvas");tile.width=tile.height=48;
        const g=tile.getContext("2d");g.drawImage(source,0,0,48,48);
        g.globalCompositeOperation="multiply";g.fillStyle="rgb("+rgb.join(",")+")";g.fillRect(0,0,48,48);
        g.globalCompositeOperation="destination-in";g.drawImage(source,0,0,48,48);tints.set(key,tile);
      }
      const size=Math.max(.01,p.radius*.96*Math.min(1,age/(track.grow||.0001),(p.life-age)/(track.fade||.0001)));
      ctx.globalAlpha=Math.min(1,Math.max(0,a[4]+(b[4]-a[4])*mix));
      ctx.drawImage(tints.get(key),128+(p.x+p.dx*age)*.48-size/2,218-(p.y+p.dy*age)*.48-size/2,size,size);
    }
    for(const layer of data.flashes[effect]){
      const k=layer.keys.findIndex(key=>key[0]>t);
      if(k<1)continue;
      const a=layer.keys[k-1], b=layer.keys[k];
      ctx.globalAlpha=a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]);
      const image=images[layer.sprite];
      if(image.complete && image.naturalWidth)ctx.drawImage(image,128+layer.x*.48,218+layer.y*.48,layer.w*.48,layer.h*.48);
    }
    ctx.restore();
  }
  $("enhance").onclick=()=>{
    if(busy)return;
    const result=selected.type==='weapon'?api.enhanceWeapon(profile,selected.id,Math.random,getClass(),merchant):selected.type==='armor'?api.enhanceArmor(profile,selected.id,Math.random,getClass(),merchant):api.enhanceJewelry(profile,selected.id,Math.random,merchant);if(!result)return;
    storeGear();character?.refreshForForge();
    if(merchant){
      $("forgeResult").textContent=weaponName()+" auf +"+result.after+" verstärkt.";
      refresh();if($("enhance").disabled)$("forgeClose").focus();return;
    }
    busy=true;board.dataset.material=result.material;board.dataset.tier=result.tier;board.dataset.phase="rolling";
    const effect=result.after>result.before+1?"double":result.after>result.before?"success":"failure";
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const list=reduced?[]:particles(data.effects[effect]);
    const roll=reduced?0:1.7, end=roll+Math.max(.15,...list.map(p=>p.born+p.life));
    let lastSlot=-1, revealed=false;
    const start=performance.now();
    $("forgeResult").textContent="Verstärkung läuft …";refresh();$("forgeClose").focus();
    function animate(now){
      const time=(now-start)/1000;
      if(time<roll){
        const travel=1-Math.pow(1-time/roll,1.6);
        const where=(slot+Math.floor(travel*24))%8;
        if(where!==lastSlot){lastSlot=where;sound("forgeSlot");}drawBoard(where);
      }else{
        if(!revealed){
          revealed=true;refresh();board.dataset.phase=effect;sound("forge"+effect);
          $("forgeResult").textContent=(effect==="failure"?"Fehlschlag":"Erfolg")+" · "+weaponName()+" +"+result.before+" → +"+result.after;
        }
        drawBoard(slot,time-roll<.2);if(!reduced)drawParticles(list,time-roll,effect);
      }
      if(time<end){animation=requestAnimationFrame(animate);return;}
      busy=false;refresh();board.dataset.phase="complete";
    }
    animation=requestAnimationFrame(animate);
  };
  return {open};
};
