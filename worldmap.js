/* Original world-map artwork and marker coordinates are exported from worldmap.nif. */
window.FiestaWorldMap={create({assets,onSelect,moonAccess=()=>null}){
  const layer=document.createElement('section');layer.id='worldmap';layer.hidden=true;
  layer.innerHTML='<div class="worldmap-dialog" role="dialog" aria-modal="true" aria-labelledby="worldmapTitle"><h2 id="worldmapTitle" class="worldmap-visually-hidden">Gebiet auswählen</h2><div class="worldmap-art"><button class="worldmap-close" type="button" aria-label="Weltkarte schließen"></button><button class="worldmap-marker" data-area="roumen" type="button" aria-label="Roumen auswählen" title="Roumen"></button><button class="worldmap-marker" data-area="bay" type="button" aria-label="Bucht der Gier auswählen" title="Bucht der Gier"></button></div><div class="worldmap-actions"><button class="secondary" type="button" id="shadowSelect" aria-pressed="false">Schattenverlies</button><button class="secondary" type="button" id="moonSelect" aria-pressed="false">Mondscheingrab</button><span id="worldmapSelection" aria-live="polite">Wähle ein Gebiet auf der Karte.</span><button class="secondary" type="button" id="worldmapGo" disabled>Gebiet betreten</button></div></div>';
  document.body.append(layer);
  const art=layer.querySelector('.worldmap-art'),closeButton=layer.querySelector('.worldmap-close'),go=layer.querySelector('#worldmapGo'),label=layer.querySelector('#worldmapSelection');
  art.style.backgroundImage=`url("${assets.panel}")`;closeButton.style.backgroundImage=`url("${assets.close}")`;
  let choice=null,opener=null;
  const names={roumen:'Roumen',bay:'Bucht der Gier',specialization:'Schattenverlies',moon:'Mondscheingrab'};
  const shadow=layer.querySelector('#shadowSelect');
  const moon=layer.querySelector('#moonSelect');
  const choose=id=>{if(id==='moon'&&moonAccess())return;choice=id;moon.setAttribute('aria-pressed',String(id==='moon'));label.textContent=names[id];go.disabled=false;shadow.setAttribute('aria-pressed',String(id==='specialization'));for(const b of layer.querySelectorAll('.worldmap-marker'))b.setAttribute('aria-pressed',String(b.dataset.area===id));};
  shadow.onclick=()=>choose('specialization');
  moon.onclick=()=>choose('moon');
  for(const marker of layer.querySelectorAll('.worldmap-marker')){
    const p=assets.pins[marker.dataset.area];marker.style.left=(100*p.x/1024)+'%';marker.style.top=(100*p.y/768)+'%';
    marker.onclick=()=>choose(marker.dataset.area);
  }
  function close(){layer.hidden=true;opener?.focus();}
  closeButton.onclick=close;go.onclick=()=>{if(choice){close();onSelect(choice);}};
  layer.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();}if(e.key==='Tab'){const buttons=[...layer.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}}});
  return {open(){opener=document.activeElement;choice=null;go.disabled=true;
    const lock=moonAccess();
    moon.hidden=lock==='hunter';moon.disabled=!!lock;
    moon.textContent=lock==='locked'?'Mondscheingrab · Gesperrt':'Mondscheingrab';
    moon.title=lock==='locked'?'Besiege das Spiegelbild im Schattenverlies mit dem Magier.':'Mondscheingrab';
    moon.setAttribute('aria-pressed','false');shadow.setAttribute('aria-pressed','false');label.textContent=lock==='locked'?'Mondscheingrab öffnet sich nach dem Sieg im Schattenverlies.':'Wähle ein Gebiet auf der Karte.';for(const b of layer.querySelectorAll('.worldmap-marker'))b.setAttribute('aria-pressed','false');layer.hidden=false;closeButton.focus();},close};
}};
