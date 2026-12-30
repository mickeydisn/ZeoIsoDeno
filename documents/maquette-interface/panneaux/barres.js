// ---- les barres du bas : Bâtir, Chemins, Terrain, Réglages. Des groupes titrés, les mêmes tuiles partout ----
const BUILDTABS=[["main","Principaux"],["special","Spéciaux"],["decor","Déco"],["unit","À l'unité"]];
const held=()=>S.hold?`<span class="gold">En main : ${esc(S.hold)}</span> <small>clique sur la carte pour poser</small>`:'<small>Choisis, puis clique sur la carte pour poser</small>';
const stripHead=(tabs,key,mid,more="")=>`<div class="hd" style="gap:6px">${tabs?seg(key,tabs,!S.find):""}${more}<span class="grow cut r">${mid}</span>${closeBtn()}</div>`;
const place=(b,big)=>tile({img:pic(b.n,big?56:40),name:b.n,note:b.why?"":b.k?`${b.k[0]} morceaux sur ${b.k[1]}`:b.l||b.m,cost:b.c,shut:b.why,line:!big,on:S.hold===b.n,data:b.why?said(`${b.n} : ${b.why}`):set("hold",b.n)});
/** Une famille : l'âge choisi en grand, les autres âges dessous. */
function family(f){const all=[...f.o,...f.x].sort((a,b)=>a.a-b.a),b=all.find((x)=>x.a===S.fam[f.id])??f.o[0]??f.x[0];
  return `<section class="fam"><div class="row"><b class="gold">${f.l}</b><small class="cut">${f.p}</small></div>${place(b,1)}<div class="ages">${all.length<2?`<p>Âge ${b.a}</p>`:all.map((x)=>`<button data-fam="${f.id}:${x.a}" class="${cls(x===b&&"on",x.why&&"shut")}" title="${esc(x.n)}${x.why?` : ${esc(x.why)}`:""}">${x.a}</button>`).join("")}</div></section>`}
const shelves=(gs)=>gs.map((g)=>`${gs.length>1?`<h4 style="margin:6px 0 4px">${g.l}</h4>`:""}<div class="wrap">${[...g.o,...g.x].map((b)=>place(b)).join("")}</div>`).join("");
function build(){const M=D.menu,q=S.find.toLowerCase(),every=[...M.families,...M.special,...M.decor,...M.unit].flatMap((g)=>[...g.o,...g.x]);
  const find=`<input id="find" class="w" style="width:130px;height:24px;padding:0 8px" placeholder="Chercher" value="${esc(S.find)}">`,filter=S.cat==="decor"&&!q?`<div style="padding:8px 10px 0">${seg("deco",M.decor.map((g)=>[g.l,`${g.l} ${g.o.length}`]))}</div>`:"";
  const found=q?every.filter((b)=>b.n.toLowerCase().includes(q)):null;
  return stripHead(BUILDTABS,"cat",held(),find)+filter+(!q&&S.cat==="main"?`<div class="lst" style="display:flex;gap:8px;padding:8px 10px 10px">${M.families.map(family).join("")}</div>`:`<div class="scroll" style="padding:8px 10px 10px;max-height:178px">${found?found.length?`<div class="wrap">${found.map((b)=>place(b)).join("")}</div>`:'<p class="dim">Aucun bâtiment avec ce nom.</p>':shelves(S.cat==="decor"?M.decor.filter((g)=>g.l===S.deco):M[S.cat])}</div>`)}
const PATHC={earth:"#d8ad6b",planks:"#c98a4b",gravel:"#c9c4ba",stone:"#b9bec4",flagstone:"#d9d3c4",asphalt:"#6a6e76",rail:"#c9b48c",strap:"#b9773f"},BENDS=["À la main","Coude","Autre coude"];
const kindTile=(id,n,img,cost,key,extra={})=>`<div style="width:64px;flex:none;display:grid">${tile({img,name:n,cost,on:String(S[key])===String(id),data:set(key,id),...extra})}</div>`;
const lineOf=(l)=>`<div class="row lst" style="gap:4px;align-items:stretch">${l.join("")}</div>`;
const EDITS=()=>[{label:"Annuler",icon:"undo",key:"Ctrl Z",data:said("Annulé")},{label:"Refaire",icon:"redo",key:"Ctrl Y",data:said("Refait")}];
const barOf=(id,help,body)=>stripHead(null,"",`<small>${help}</small>`,`${u(id)}${px(TABS.find((t)=>t[0]===id)[1],1.5)}`)+`<div class="lst" style="display:flex;padding:8px 0 10px">${body}</div>`;
const path=()=>barOf("path","Tiens le clic et glisse. Un meilleur chemin remplace celui qu'il recouvre.",
  group("Type de chemin",lineOf(D.paths.map(([id,n,c])=>kindTile(id,n,ground(PATHC[id]),c,"path"))),"flex:0 1 auto")+
  group("Tracer",ops([{label:"Tracer",icon:"path",on:S.way==="draw",data:set("way","draw")},{label:"Améliorer",icon:"raise",on:S.way==="up",what:"Remplace un chemin par un meilleur",data:set("way","up")},{label:"Effacer",icon:"erase",key:"clic droit",on:S.way==="erase",data:set("way","erase")},{label:"Tout droit",icon:"line",key:"Maj",on:S.straight,data:flip("straight")},{label:"Aplanir",icon:"flat",what:"Aplanir le terrain sous le chemin",on:S.flat,data:flip("flat")},{label:BENDS[S.bend],icon:"rotate",key:"R",what:"Où le chemin tourne",on:S.bend>0,data:set("bend",(S.bend+1)%3)},{label:S.high?"Pont haut":"Pont bas",icon:"bridge",key:"U",on:S.high,data:flip("high")}]))+
  group("Modifier",ops([...EDITS(),{label:"Copier",icon:"copy",what:"Copier un chemin déjà posé",on:S.copy,data:flip("copy")}])));
const TOOLS=[["raise","Élever","Monte le sol d'une marche"],["lower","Creuser","Descend le sol d'une marche"],["flatten","Aplanir","Met tout à la hauteur de la première case"],["smooth","Lisser","Adoucit les marches"],["paint","Peindre","Change l'allure du sol"]];
/** Les sols, ou les trois teintes d'un lieu lointain. */
const paints=()=>{const i=D.sets.findIndex((s)=>s[0]===S.set);return [...i<0?D.coats:D.sets[i][1].map((c,k)=>[100+i*3+k,`${["Sol","Taches","Clair"][k]}`,c]),[0,"Gomme","#f08a9b"]]};
const terrain=()=>barOf("terrain",TOOLS.find((t)=>t[0]===S.tool)[2]+". Clic droit : l'inverse.",
  group("Outil",lineOf(TOOLS.map(([id,n,w])=>kindTile(id,n,u("ground_"+id,40),null,"tool",{title:w}))))+
  (S.tool==="paint"?group(`<span class="row">Couleur <select id="set" class="w" style="padding:0 4px;color:inherit;font:inherit;border:0" aria-label="Palette">${["Sols",...D.sets.map((s)=>s[0])].map((n)=>`<option ${S.set===n?"selected":""}>${n}</option>`).join("")}</select></span>`,lineOf(paints().map(([id,n,c])=>kindTile(id,n,ground(c),null,"coat"))),"flex:0 1 auto"):"")+
  group("Taille",`<div class="row">${btn("−",{off:S.brush>1?"":"La plus petite",data:set("brush",S.brush-2)})}<b style="width:44px;text-align:center">${S.brush} × ${S.brush}</b>${btn("+",{off:S.brush<7?"":"La plus large",data:set("brush",S.brush+2)})}</div>`)+
  group("Modifier",ops(EDITS())));
const gear=()=>barOf("gear","",group("Vue",ops([{label:"Plus près",icon:"plus"},{label:"Plus loin",icon:"minus"},{label:"Beaux effets",icon:"effects",on:true}].map((o)=>({...o,data:said(o.label)})),1))+group("Jeu",ops([{label:"Pause",icon:"pause"},{label:"Options",icon:"gear"},{label:"Touches",icon:"help"},{label:"Créer",icon:"create"}].map((o)=>({...o,data:said(o.label)})),1)));
