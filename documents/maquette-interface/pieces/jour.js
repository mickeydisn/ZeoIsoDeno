// ---- la journée : une seule horloge, montrée en petit à droite et en grand dans son panneau ----
const rise=D.clock.rise,dusk=D.clock.set,bed=rise-4.5,MEAL=[11,13.5],SPEEDS=[0,1,2,4,8];
const hm=(h)=>{h=(h+24)%24;return `${Math.floor(h)}h${String(Math.floor(h%1*60)).padStart(2,"0")}`};
const PHASES={evening:["Soirée","Ils rentrent et se reposent"],night:["Nuit","Tout le monde dort, presque rien ne se fabrique"],day:["Jour","Tout le monde travaille"],meal:["Repas","Ils vont manger, puis ils retournent travailler"]};
const phase=(h)=>PHASES[h>=bed&&h<rise?"night":h<bed||h>=dusk?"evening":h>=MEAL[0]&&h<MEAL[1]?"meal":"day"];
const isDark=(h)=>h<rise||h>=dusk;
const next=(h)=>[[bed,"Coucher"],[rise,"Lever"],[MEAL[0],"Repas"],[dusk,"Tombée de la nuit"]].map(([t,n])=>[(t-h+24)%24||24,n]).sort((a,b)=>a[0]-b[0])[0];
const PARTS=[["night","Ils dorment, presque rien ne se fabrique",bed,rise],["day","Il fait jour, ils travaillent",rise,dusk],["meal","Ils vont manger",...MEAL],["dusk","Il fait noir, mais ils sont debout",dusk,bed]];
const dial=(big)=>{const p=(h)=>h/24*100;return `<span class="dial ${big?"big":""}">${PARTS.filter((x)=>x[0]!=="dusk").map(([c,t,a,z])=>`<i title="${t}" style="left:${p(a)}%;width:${p(z-a)}%;background:var(--${c})"></i>`).join("")}<i class="cur" style="left:${p(S.hour)}%"></i></span>`};
const LOW=[["food","Repas","0,2 jour"],["sleep","Sommeil","25 %"]];
const PAUSE='<svg class="px" width="10" height="12" viewBox="0 0 5 6"><path d="M0 0h2v6h-2zM3 0h2v6h-2z"/></svg>';
function dayCard(){const [w,t]=phase(S.hour),[l,n]=next(S.hour);return `<div class="box" id="daybox"><button class="day" data-open="day" title="${t}. Clique pour comprendre la journée."><span class="row" style="margin-bottom:7px">${u(isDark(S.hour)?"moon":"sun",24)}${px(hm(S.hour),2)}<span class="grow r"><b class="gold">${w}</b><br><small>hiver, jour ${D.clock.day}</small></span></span>${dial()}<small style="display:block;margin-top:5px">${n} dans ${hm(l)}</small></button>
  <div class="sp">${SPEEDS.map((s)=>`<button ${set("speed",s)} class="${S.speed===s?"on":""}" title="${s?`Vitesse ×${s}`:"Pause"}">${s?`×${s}`:PAUSE}</button>`).join("")}</div>
  <button class="line" data-town="habitants" title="Voir les habitants">${u("people")}<span class="grow"><b>315</b> habitants</span><small class="gold">3 sans travail</small></button>
  ${LOW.map(([id,t2,v])=>`<button class="line bad" data-need="${id}" title="Voir ce qui ne va pas">${u(id)}<span class="grow">${t2}</span><b>${v}</b></button>`).join("")}</div>`}
const dayPan=()=>{const [w,t]=phase(S.hour),[l,n]=next(S.hour);return `<div class="row" style="margin-bottom:8px">${px(hm(S.hour),2)}<span class="grow"><b class="gold">${w}</b><br>${t}</span></div>${dial(1)}<div class="row" style="justify-content:space-between">${[0,6,12,18,24].map((h)=>`<small>${h}h</small>`).join("")}</div>
  <input id="hour" type="range" min="0" max="23.9" step="0.1" value="${S.hour}" style="width:100%;accent-color:var(--gold)" aria-label="Essayer une autre heure">
  <div class="legend">${PARTS.map(([c,t2,a,z])=>`<i style="background:var(--${c})"></i><span>${t2}</span><b>${hm(a)} à ${hm(z)}</b>`).join("")}</div>
  ${say("<b>Hiver, février</b><br><small>Les jours sont courts. Ça repousse lentement.</small>","",u("snow"))}
  <p class="dim" style="margin-top:8px">${n} dans ${hm(l)} de jeu. Une heure de jeu dure une minute en vitesse ×1.</p>`};
