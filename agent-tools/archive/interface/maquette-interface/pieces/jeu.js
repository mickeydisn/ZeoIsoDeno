// ---- la liste des panneaux, et ce que fait chaque clic ----
const bonus=()=>`<p style="margin-bottom:8px">L'antenne est finie. Garde un des deux bonus, pour toute la partie.</p>${cards([["battery","Le réseau","+20 % de courant"],["tablet","Le grand calcul","+15 % de vitesse aux fioles de l'âge 7"]].map(([i,n,g])=>tile({img:it(i,48),name:n,note:`<span class="ok">${g}</span>`,data:said(`Bonus gardé : ${n}`)})),2)}`;
const quarter=(title,build,tabs,key,body,foot)=>["s",()=>({icon:pic(build,28),title,sub:build,tabs,key,body:body(),foot})];
const PAN={
  town:["l",()=>({icon:u("town"),title:"Ville",sub:"Village, âge 7, 315 habitants",tabs:[["apercu","Résumé"],["habitants","Habitants"],["production","Production"],["maire","Maire"],["rang","Rang"]],key:"town",body:{apercu:summary,habitants:people,production,maire:mayor,rang:rank}[S.town]()})],
  bag:["l",()=>({icon:u("bag"),title:"Sac",sub:`${D.bag.length} / ${D.bagSize} places`,body:bag()})],
  know:["xl",()=>({icon:u("know"),title:"Savoir",sub:"Clique une case : sa suite s'allume",tabs:D.ages.map(([a])=>[a,`Âge ${a}`]),key:"age",bare:1,...know()})],
  train:["s",()=>({icon:u("train"),title:"Trains",sub:"3 trains, 2 trajets",tabs:[["lignes","Trajets"],["trains","Trains"],["depots","Dépôts"]],key:"mono",body:mono()})],
  map:["l",()=>({icon:u("map"),title:"Carte",sub:"",body:mapPan()})],
  day:["s",()=>({icon:u("sun"),title:"La journée",sub:`Jour ${D.clock.day}`,body:dayPan()})],
  bonus:["s",()=>({icon:u("quest"),title:"Bonus",sub:"Antenne",body:bonus()})],
  craft:quarter("Ateliers","Les ateliers de la cité",[["ateliers","Ateliers"],["trains","Trains"],["up","Amélioration"]],"bt",craft,chantier),
  store:quarter("Magasins","Les magasins de la cité",[["inv","Inventaire"],["fil","Filtres"],["trains","Trains"],["up","Amélioration"]],"bt2",store),
  home:quarter("Huttes","Le hameau de huttes",[["hab","Habitants"],["up","Amélioration"]],"home",home)};
const STRIP={build,path,terrain,gear};
const OLDK=()=>({build:"batir",town:{production:"production",habitants:"habitants"}[S.town]??"ville",craft:S.bt==="up"?"ameliorer":"atelier",home:"maison",bag:"sac",know:"savoir"}[S.open]??"carte");
/** Redessine sans perdre la place où on lisait. */
function put(q,html,at=""){const e=$(q),sc=()=>[...e.querySelectorAll(".scroll,.bd,.map,.lst,.side")],old=e.dataset.at===at?sc().map((x)=>[x.scrollTop,x.scrollLeft]):[];e.innerHTML=html;e.dataset.at=at;sc().forEach((x,i)=>old[i]&&([x.scrollTop,x.scrollLeft]=old[i]))}
function pan(){const p=PAN[S.open],s=STRIP[S.open],e=$("#pan");e.hidden=!p;$("#strip").hidden=!s;$("#left").className=p?.[0]==="xl"?"one":"";$("#demo").hidden=!!s||S.open==="know";if(p){e.className=`box ${p[0]}`;put("#pan",frame(p[1]()),[S.open,S.age,S.far,S.bag,S.layer].join())}if(s)put("#strip",s(),S.open+S.cat+S.deco)}
function sky(){$("#nightfall").style.opacity=isDark(S.hour)?.55:0;$("#daybox").outerHTML=dayCard()}
function all(){put("#top",top_());put("#left",left());put("#right",right());put("#spots",spots());put("#demo",demo());sky();pan()}
let tt;function toast(t){const e=$("#toast");e.hidden=false;e.innerHTML=`<span class="row">${esc(t)}${btn("Annuler",{data:"data-undo"})}</span>`;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,3000)}
const toggle=(id)=>S.open=S.open===id?null:id;
/** Ce que fait un bouton, d'après son attribut `data-…`. Vrai : rien à redessiner. */
const DO={
  undo:()=>$("#toast").hidden=true,
  old:()=>{const o=$("#old");o.hidden=!o.hidden;o.innerHTML=o.hidden?"":`<img src="${OLD[OLDK()]}" alt="L'interface d'aujourd'hui">${btn("Revenir à la maquette",{kind:"go",data:"data-old"})}`;return true},
  close:()=>void(S.open=null),open:(v)=>void toggle(v),
  town:(v)=>void(S.open="town",S.town=v),need:(v)=>void(S.open="town",S.town="habitants",S.need=v),
  good:(v)=>void(S.open="town",S.town="production",S.gf="all",S.search="",S.good=v),
  res:(v)=>void(S.res=S.res===v?null:v,S.age=nodeAge[v]??S.age,S.far=false),run:(v)=>void(S.run&&v?toast(`Ensuite : ${label(v)}`):S.run=v||null),
  flip:(v)=>void(S[v]=!S[v]),fam:(v)=>{const [f,a]=v.split(":");S.fam[f]=+a},
  set:(v)=>{const i=v.indexOf(":"),k=v.slice(0,i),x=v.slice(i+1);S[k]=NUMBERS.includes(k)?+x:["who","hold","item"].includes(k)&&S[k]===x?null:x;if(k==="age")S.res=null,S.far=false;if(k==="cat")S.find=""},
  men:(v)=>{const [id,n]=v.split(":"),r=D.work.rows[id];if(!r)return;r[3]=r[3]===+n?+n-1:+n;r[2]=Math.min(r[2],r[3])},
  tog:(_,b)=>{b.classList.toggle("on");b.closest(".shop").classList.toggle("off");return true},fil:(_,b)=>{b.style.opacity=b.style.opacity?"":".3";return true},
  lim:(_,b,ev)=>{const r=b.getBoundingClientRect(),x=Math.max(.04,Math.min(1,(ev.clientX-r.left)/r.width));b.querySelector("b").style.left=`calc(${x*100}% - 2px)`;b.nextElementSibling.querySelector("small span").textContent=Math.round(x*200/10)*10;return true},
  say:(v)=>void toast(v)};
document.addEventListener("click",(ev)=>{const b=ev.target.closest("button,[data-lim]");
  // un clic sur la carte, à côté de tout, ferme la fenêtre ouverte
  if(!b){if(ev.target.closest("#world")&&PAN[S.open])S.open=null,all();return}
  const still=Object.keys(DO).filter((k)=>k in b.dataset).map((k)=>DO[k](b.dataset[k],b,ev));if(!still.length||still.includes(true))return;all();if(b.dataset.good)$("#pan .on[data-set^=good]")?.scrollIntoView({block:"center"})});
const typed=(id,key)=>(e)=>{S[key]=e.target.value;pan();const q=$(id);q.focus();q.setSelectionRange(99,99)};
const INPUT={set:(e)=>{S.set=e.target.value;S.coat=paints()[0][0];pan()},q:typed("#q","search"),find:typed("#find","find"),hour:(e)=>{S.hour=+e.target.value;sky();const y=e.target,h=document.createElement("div"),n=$("#pan .bd");h.innerHTML=dayPan();[...h.childNodes].forEach((c,i)=>{const o=n.childNodes[i];if(o!==y&&o?.outerHTML!==c.outerHTML)o?.replaceWith(c.cloneNode(true))})}};
document.addEventListener("input",(e)=>INPUT[e.target.id]?.(e));
document.addEventListener("keydown",(e)=>{if(e.key==="Escape"){S.open=null;all()}});
setInterval(()=>{if(S.speed&&S.open!=="day"){S.hour=(S.hour+S.speed/60*.5)%24;sky()}},500);
$("#bg").src=I.bg;all();window.S=S;window.all=all;
