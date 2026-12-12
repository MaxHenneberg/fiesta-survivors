/* Each native disk is part of the 1024 × 768 map painting. The first pair is
   its pixel centre. The second pair offsets a small sample of nearby terrain
   chosen to continue that particular shoreline, forest, building or cloud. */
const paintedWorldMapPins = [
  [489,71,-38,18],
  [245,111,-25,29],
  [568,116,8,26],
  [211,180,-3,22],
  [378,198,37,-4],
  [462,176,-24,5],
  [605,201,-39,-39],
  [765,215,-24,0],
  [873,262,-13,34,'bay'],
  [514,248,23,8,'goblin'],
  [598,266,-34,1],
  [287,302,14,27],
  [427,310,9,36],
  [578,310,34,23,'moon'],
  [505,340,1,22],
  [561,331,36,2],
  [685,349,35,-38],
  [964,349,40,37],
  [973,385,-40,14,'roumen'],
  [909,394,32,-1],
  [830,390,40,-30],
  [247,363,-39,-40],
  [221,420,14,40],
  [325,417,-36,-5],
  [313,457,-26,-2],
  [375,497,-17,-9],
  [278,516,-33,-12],
  [395,563,28,27],
  [500,612,-16,9],
  [232,685,38,-12,null,14],
  [407,725,-25,-30],
  [625,677,-23,-6],
  [835,631,0,-30,null,14],
  [904,638,26,27],
  [830,712,23,16],
  [918,440,-28,5],
  [610,479,-21,-15,'scaffold'],
  [625,413,-33,40]
];

function terrainPatch(ctx,x,y,dx,dy,radius){
  const size=2*radius+1;
  const original=ctx.getImageData(x,y,size,size);
  const donor=ctx.getImageData(x+dx,y+dy,size,size);
  const filled=ctx.createImageData(size,size);
  filled.data.set(original.data);

  // Match the sample's colours to the intact terrain around the disk. Keep
  // its detail in the interior, then feather the outer two pixels into place.
  const boundary=[];
  for(let i=0;i<32;i++){
    const angle=i*2*Math.PI/32;
    const px=Math.round(radius*Math.cos(angle)),py=Math.round(radius*Math.sin(angle));
    const offset=4*((py+radius)*size+px+radius);
    boundary.push({px,py,delta:[0,1,2].map(c=>original.data[offset+c]-donor.data[offset+c])});
  }
  for(let py=-radius;py<=radius;py++){
    for(let px=-radius;px<=radius;px++){
      const opacity=Math.min(1,(radius-Math.hypot(px,py))/2);
      if(opacity<=0)continue;
      let total=0;
      const correction=[0,0,0];
      for(const sample of boundary){
        const weight=1/Math.max(1,(px-sample.px)**2+(py-sample.py)**2);
        total+=weight;
        for(let c=0;c<3;c++)correction[c]+=sample.delta[c]*weight;
      }
      const offset=4*((py+radius)*size+px+radius);
      for(let c=0;c<3;c++){
        const matched=Math.max(0,Math.min(255,donor.data[offset+c]+correction[c]/total));
        filled.data[offset+c]=original.data[offset+c]*(1-opacity)+matched*opacity;
      }
    }
  }
  return {original,filled};
}

function prepareWorldMapPanel(image) {
  const panel=document.createElement('canvas');
  panel.width=image.naturalWidth;
  panel.height=image.naturalHeight;
  const ctx=panel.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const patches=paintedWorldMapPins.map(([cx,cy,dx,dy,area,radius=12])=>{
    const x=cx-radius,y=cy-radius;
    return {x,y,area,...terrainPatch(ctx,x,y,dx,dy,radius)};
  });
  return {panel,draw(available){
    for(const {x,y,area,original,filled} of patches)
      ctx.putImageData(available.has(area)?original:filled,x,y);
  }};
}
/* Original world-map artwork and marker coordinates are exported from worldmap.nif. */
window.FiestaWorldMap={create({assets,onSelect,moonAccess=()=>null,mineAccess=()=>null,promotionAccess=()=>null,promotionComplete=()=>false}){
  const layer=document.createElement('section');layer.id='worldmap';layer.hidden=true;
  layer.innerHTML='<div class="worldmap-dialog" role="dialog" aria-modal="true" aria-labelledby="worldmapTitle"><h2 id="worldmapTitle" class="worldmap-visually-hidden">Gebiet auswählen</h2><div class="worldmap-art"><button class="worldmap-close" type="button" aria-label="Weltkarte schließen"></button><button class="worldmap-marker" data-area="roumen" type="button" aria-label="Roumen auswählen" title="Roumen"></button><button class="worldmap-marker" data-area="bay" type="button" aria-label="Bucht der Gier auswählen" title="Bucht der Gier"></button><button class="worldmap-marker" data-area="moon" type="button" id="moonSelect" aria-label="Mondscheingrab auswählen" aria-describedby="worldmapSelection"></button><button class="worldmap-marker" data-area="goblin" type="button" id="goblinSelect" aria-label="Goblinlager auswählen"></button><button class="worldmap-marker" data-area="scaffold" type="button" id="scaffoldSelect" aria-label="Schafottplatz auswählen"></button></div><div class="worldmap-actions"><button class="secondary" type="button" id="valtaraSelect" aria-pressed="false">Valtara</button><button class="secondary" type="button" id="shadowSelect" aria-pressed="false">Schattenverlies</button><button class="secondary" type="button" id="mineSelect" aria-pressed="false">Teufelsmine</button><button class="secondary" type="button" id="promotionSelect" aria-pressed="false">Aufstiegsquest (Lv. 60)</button><span id="worldmapSelection" aria-live="polite">Wähle ein Gebiet auf der Karte.</span><button class="secondary" type="button" id="worldmapGo" disabled>Gebiet betreten</button></div></div>';
  document.body.append(layer);
  const art=layer.querySelector('.worldmap-art'),closeButton=layer.querySelector('.worldmap-close'),go=layer.querySelector('#worldmapGo'),label=layer.querySelector('#worldmapSelection');
  closeButton.style.backgroundImage=`url("${assets.close}")`;
  let choice=null,opener=null,background;
  const available=new Set(),image=new Image();
  image.onload=()=>{
    background=prepareWorldMapPanel(image);
    background.panel.setAttribute('aria-hidden','true');
    background.draw(available);
    art.prepend(background.panel);
  };
  const names={valtara:'Valtara · Spieler-Hub',roumen:'Roumen',bay:'Bucht der Gier',specialization:'Schattenverlies',moon:'Mondscheingrab',goblin:'Goblinlager',scaffold:'Schafottplatz',mine:'Teufelsmine',promotion:'Zwischen Zeit und Raum'};
  const valtara=layer.querySelector('#valtaraSelect');
  const shadow=layer.querySelector('#shadowSelect');
  const mine=layer.querySelector('#mineSelect');
  const moon=layer.querySelector('#moonSelect'),promotion=layer.querySelector('#promotionSelect');
  const choose=id=>{const reason=id==='mine'?mineAccess():id==='promotion'?promotionAccess():null;if(reason)id=null;if(['moon','goblin','scaffold'].includes(id)&&moonAccess())return;choice=id;label.textContent=reason||(id==='promotion'&&promotionComplete()?names[id]+' · abgeschlossen':names[id]);go.disabled=!choice;valtara.setAttribute('aria-pressed',String(id==='valtara'));shadow.setAttribute('aria-pressed',String(id==='specialization'));mine.setAttribute('aria-pressed',String(id==='mine'));promotion.setAttribute('aria-pressed',String(id==='promotion'));for(const b of layer.querySelectorAll('.worldmap-marker'))b.setAttribute('aria-pressed',String(b.dataset.area===id));};
  valtara.onclick=()=>choose('valtara');
  shadow.onclick=()=>choose('specialization');mine.onclick=()=>choose('mine');promotion.onclick=()=>choose('promotion');
  for(const marker of layer.querySelectorAll('.worldmap-marker')){
    // Stored panels can predate an area's exported NIF hit target.
    const [x,y]=paintedWorldMapPins.find(([, , , ,area])=>area===marker.dataset.area);
    const pin=assets.pins[marker.dataset.area]||{x,y};
    marker.style.left=(100*pin.x/1024)+'%';marker.style.top=(100*pin.y/768)+'%';
    marker.onclick=()=>choose(marker.dataset.area);
  }
  function close(){layer.hidden=true;opener?.focus();}
  closeButton.onclick=close;go.onclick=()=>{if(choice){close();onSelect(choice);}};
  layer.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();}if(e.key==='Tab'){const buttons=[...layer.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}}});
  return {open(){opener=document.activeElement;choice=null;go.disabled=true;
    const lock=moonAccess(),mineLock=mineAccess(),promotionLock=promotionAccess();
    promotion.setAttribute("aria-disabled",String(Boolean(promotionLock)));promotion.title=promotionLock||names.promotion;
    promotion.setAttribute("aria-pressed","false");
    mine.setAttribute('aria-disabled',String(Boolean(mineLock)));mine.title=mineLock||'Teufelsmine';mine.setAttribute('aria-pressed','false');
    mine.setAttribute('aria-label',mineLock?'Teufelsmine gesperrt: '+mineLock:'Teufelsmine auswählen');
    moon.hidden=!!lock;moon.disabled=!!lock;
    for(const id of ['goblin','scaffold']){const button=layer.querySelector('#'+id+'Select');button.hidden=!!lock;button.disabled=!!lock;button.title=lock==='locked'?'Besiege das Spiegelbild im Schattenverlies mit dieser Klasse.':names[id];button.setAttribute('aria-label',names[id]+(lock==='locked'?' gesperrt':' auswählen'));button.setAttribute('aria-pressed','false');}
    moon.setAttribute('aria-label',lock==='locked'?'Mondscheingrab gesperrt':'Mondscheingrab auswählen');
    moon.title=lock==='locked'?'Besiege das Spiegelbild im Schattenverlies mit dieser Klasse.':'Mondscheingrab';
    available.clear();
    for(const marker of layer.querySelectorAll('.worldmap-marker:not(:disabled)'))available.add(marker.dataset.area);
    if(background)background.draw(available);
    else if(!image.src)image.src=assets.panel;
    valtara.setAttribute('aria-pressed','false');shadow.setAttribute('aria-pressed','false');label.textContent=lock==='locked'?'Mondscheingrab öffnet sich nach dem Sieg im Schattenverlies.':'Wähle ein Gebiet auf der Karte.';for(const b of layer.querySelectorAll('.worldmap-marker'))b.setAttribute('aria-pressed','false');layer.hidden=false;closeButton.focus();},close};
}};
