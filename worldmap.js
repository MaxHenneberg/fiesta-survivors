/* Blue pins and their metallic rims are painted into the original 1024 × 768 panel.
   These are pixel centres in the artwork, which differ slightly from NIF hit targets. */
const paintedWorldMapPins = [
  [489,71], [245,111], [568,116], [211,180], [378,198], [462,176], [605,201],
  [765,215], [873,262,'bay'], [514,248,'goblin'], [598,266], [287,302],
  [427,310], [578,310,'moon'], [505,340], [561,331], [685,349], [964,349],
  [973,385,'roumen'], [909,394], [830,390], [247,363], [221,420], [325,417],
  [313,457], [375,497], [278,516], [395,563], [500,612], [232,685], [407,725],
  [625,677], [835,631], [904,638], [830,712], [918,440], [610,479,'scaffold'], [625,413]
];

function prepareWorldMapPanel(image) {
  const panel=document.createElement('canvas');
  panel.width=image.naturalWidth;
  panel.height=image.naturalHeight;
  const ctx=panel.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  // Fill each disk from its surrounding terrain. Inverse squared distance on a
  // sampling circle gives a smooth fill that meets the original edge colours.
  const radius=10, size=radius*2+1;
  const weights=[];
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
    if(Math.hypot(dx,dy)>=radius)continue;
    const samples=[];
    let sum=0;
    for(let i=0;i<48;i++){
      const angle=i*2*Math.PI/48;
      const x=Math.round(radius*Math.cos(angle)),y=Math.round(radius*Math.sin(angle));
      const weight=1/Math.max(.25,(dx-x)**2+(dy-y)**2);
      samples.push([4*((y+radius)*size+x+radius),weight]);
      sum+=weight;
    }
    weights.push([4*((dy+radius)*size+dx+radius),samples.map(([p,w])=>[p,w/sum])]);
  }
  const patches=paintedWorldMapPins.map(([cx,cy,area])=>{
    const x=cx-radius,y=cy-radius,original=ctx.getImageData(x,y,size,size);
    const filled=ctx.createImageData(size,size);
    filled.data.set(original.data);
    for(const [offset,samples] of weights){
      for(let channel=0;channel<3;channel++){
        let value=0;
        for(const [p,w] of samples)value+=original.data[p+channel]*w;
        filled.data[offset+channel]=value;
      }
    }
    return {x,y,area,original,filled};
  });
  return {panel,draw(available){
    for(const {x,y,area,original,filled} of patches)
      ctx.putImageData(available.has(area)?original:filled,x,y);
  }};
}

/* Original world-map artwork and marker coordinates are exported from worldmap.nif. */
window.FiestaWorldMap={create({assets,onSelect,moonAccess=()=>null,mineAccess=()=>null}){
  const layer=document.createElement('section');layer.id='worldmap';layer.hidden=true;
  layer.innerHTML='<div class="worldmap-dialog" role="dialog" aria-modal="true" aria-labelledby="worldmapTitle"><h2 id="worldmapTitle" class="worldmap-visually-hidden">Gebiet auswählen</h2><div class="worldmap-art"><button class="worldmap-close" type="button" aria-label="Weltkarte schließen"></button><button class="worldmap-marker" data-area="roumen" type="button" aria-label="Roumen auswählen" title="Roumen"></button><button class="worldmap-marker" data-area="bay" type="button" aria-label="Bucht der Gier auswählen" title="Bucht der Gier"></button><button class="worldmap-marker" data-area="moon" type="button" id="moonSelect" aria-label="Mondscheingrab auswählen" aria-describedby="worldmapSelection"></button><button class="worldmap-marker" data-area="goblin" type="button" id="goblinSelect" aria-label="Goblinlager auswählen"></button><button class="worldmap-marker" data-area="scaffold" type="button" id="scaffoldSelect" aria-label="Schafottplatz auswählen"></button></div><div class="worldmap-actions"><button class="secondary" type="button" id="shadowSelect" aria-pressed="false">Schattenverlies</button><button class="secondary" type="button" id="mineSelect" aria-pressed="false">Teufelsmine</button><span id="worldmapSelection" aria-live="polite">Wähle ein Gebiet auf der Karte.</span><button class="secondary" type="button" id="worldmapGo" disabled>Gebiet betreten</button></div></div>';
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
  const names={roumen:'Roumen',bay:'Bucht der Gier',specialization:'Schattenverlies',moon:'Mondscheingrab',goblin:'Goblinlager',scaffold:'Schafottplatz',mine:'Teufelsmine'};
  const shadow=layer.querySelector('#shadowSelect');
  const mine=layer.querySelector('#mineSelect');
  const moon=layer.querySelector('#moonSelect');
  const choose=id=>{const reason=id==='mine'&&mineAccess();if(reason)id=null;if(['moon','goblin','scaffold'].includes(id)&&moonAccess())return;choice=id;label.textContent=reason||names[id];go.disabled=!choice;shadow.setAttribute('aria-pressed',String(id==='specialization'));mine.setAttribute('aria-pressed',String(id==='mine'));for(const b of layer.querySelectorAll('.worldmap-marker'))b.setAttribute('aria-pressed',String(b.dataset.area===id));};
  shadow.onclick=()=>choose('specialization');mine.onclick=()=>choose('mine');
  for(const marker of layer.querySelectorAll('.worldmap-marker')){
    // Stored panels can predate an area's exported NIF hit target.
    const [x,y]=paintedWorldMapPins.find(([, ,area])=>area===marker.dataset.area);
    const pin=assets.pins[marker.dataset.area]||{x,y};
    marker.style.left=(100*pin.x/1024)+'%';marker.style.top=(100*pin.y/768)+'%';
    marker.onclick=()=>choose(marker.dataset.area);
  }
  function close(){layer.hidden=true;opener?.focus();}
  closeButton.onclick=close;go.onclick=()=>{if(choice){close();onSelect(choice);}};
  layer.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();}if(e.key==='Tab'){const buttons=[...layer.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}}});
  return {open(){opener=document.activeElement;choice=null;go.disabled=true;
    const lock=moonAccess(), mineLock=mineAccess();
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
    shadow.setAttribute('aria-pressed','false');label.textContent=lock==='locked'?'Mondscheingrab öffnet sich nach dem Sieg im Schattenverlies.':'Wähle ein Gebiet auf der Karte.';for(const b of layer.querySelectorAll('.worldmap-marker'))b.setAttribute('aria-pressed','false');layer.hidden=false;closeButton.focus();},close};
}};
