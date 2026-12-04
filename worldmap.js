/* Original world-map artwork and marker coordinates are exported from worldmap.nif. */
window.FiestaWorldMap={create({assets,onSelect,moonAccess=()=>null,mineAccess=()=>null}){
  const layer=document.createElement('section');layer.id='worldmap';layer.hidden=true;
  layer.innerHTML='<div class="worldmap-dialog" role="dialog" aria-modal="true" aria-labelledby="worldmapTitle"><h2 id="worldmapTitle" class="worldmap-visually-hidden">Gebiet auswählen</h2><div class="worldmap-art"><button class="worldmap-close" type="button" aria-label="Weltkarte schließen"></button><button class="worldmap-marker" data-area="roumen" type="button" aria-label="Roumen auswählen" title="Roumen"></button><button class="worldmap-marker" data-area="bay" type="button" aria-label="Bucht der Gier auswählen" title="Bucht der Gier"></button><button class="worldmap-marker" data-area="moon" type="button" id="moonSelect" aria-label="Mondscheingrab auswählen" aria-describedby="worldmapSelection"></button><button class="worldmap-marker" data-area="goblin" type="button" id="goblinSelect" aria-label="Goblinlager auswählen"></button><button class="worldmap-marker" data-area="scaffold" type="button" id="scaffoldSelect" aria-label="Schafottplatz auswählen"></button></div><div class="worldmap-actions"><button class="secondary" type="button" id="shadowSelect" aria-pressed="false">Schattenverlies</button><button class="secondary" type="button" id="mineSelect" aria-pressed="false">Teufelsmine</button><span id="worldmapSelection" aria-live="polite">Wähle ein Gebiet auf der Karte.</span><button class="secondary" type="button" id="worldmapGo" disabled>Gebiet betreten</button></div></div>';
  document.body.append(layer);
  const art=layer.querySelector('.worldmap-art'),closeButton=layer.querySelector('.worldmap-close'),go=layer.querySelector('#worldmapGo'),label=layer.querySelector('#worldmapSelection');
  art.style.backgroundImage=`url("${assets.panel}")`;closeButton.style.backgroundImage=`url("${assets.close}")`;
  let choice=null,opener=null;
  const names={roumen:'Roumen',bay:'Bucht der Gier',specialization:'Schattenverlies',moon:'Mondscheingrab',goblin:'Goblinlager',scaffold:'Schafottplatz',mine:'Teufelsmine'};
  const shadow=layer.querySelector('#shadowSelect');
  const mine=layer.querySelector('#mineSelect');
  const moon=layer.querySelector('#moonSelect');
  const choose=id=>{const reason=id==='mine'&&mineAccess();if(reason)id=null;if(['moon','goblin','scaffold'].includes(id)&&moonAccess())return;choice=id;label.textContent=reason||names[id];go.disabled=!choice;shadow.setAttribute('aria-pressed',String(id==='specialization'));mine.setAttribute('aria-pressed',String(id==='mine'));for(const b of layer.querySelectorAll('.worldmap-marker'))b.setAttribute('aria-pressed',String(b.dataset.area===id));};
  shadow.onclick=()=>choose('specialization');mine.onclick=()=>choose('mine');
  for(const marker of layer.querySelectorAll('.worldmap-marker')){
    // Earlier v27 imports already contain the WM08Nor artwork.
    const p=assets.pins[marker.dataset.area]||(marker===moon?{x:577,y:309}:null);marker.style.left=(100*p.x/1024)+'%';marker.style.top=(100*p.y/768)+'%';
    marker.onclick=()=>choose(marker.dataset.area);
  }
  function close(){layer.hidden=true;opener?.focus();}
  closeButton.onclick=close;go.onclick=()=>{if(choice){close();onSelect(choice);}};
  layer.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();}if(e.key==='Tab'){const buttons=[...layer.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}}});
  return {open(){opener=document.activeElement;choice=null;go.disabled=true;
    const lock=moonAccess(), mineLock=mineAccess();
    mine.setAttribute('aria-disabled',String(Boolean(mineLock)));mine.title=mineLock||'Teufelsmine';mine.setAttribute('aria-pressed','false');
    mine.setAttribute('aria-label',mineLock?'Teufelsmine gesperrt: '+mineLock:'Teufelsmine auswählen');
    moon.hidden=lock==='hunter';moon.disabled=!!lock;
    for(const id of ['goblin','scaffold']){const button=layer.querySelector('#'+id+'Select');button.hidden=lock==='hunter';button.disabled=!!lock;button.title=lock==='locked'?'Besiege das Spiegelbild im Schattenverlies mit dieser Klasse.':names[id];button.setAttribute('aria-label',names[id]+(lock==='locked'?' gesperrt':' auswählen'));button.setAttribute('aria-pressed','false');}
    moon.setAttribute('aria-label',lock==='locked'?'Mondscheingrab gesperrt':'Mondscheingrab auswählen');
    moon.title=lock==='locked'?'Besiege das Spiegelbild im Schattenverlies mit dieser Klasse.':'Mondscheingrab';
    shadow.setAttribute('aria-pressed','false');label.textContent=lock==='locked'?'Mondscheingrab öffnet sich nach dem Sieg im Schattenverlies.':'Wähle ein Gebiet auf der Karte.';for(const b of layer.querySelectorAll('.worldmap-marker'))b.setAttribute('aria-pressed','false');layer.hidden=false;closeButton.focus();},close};
}};
