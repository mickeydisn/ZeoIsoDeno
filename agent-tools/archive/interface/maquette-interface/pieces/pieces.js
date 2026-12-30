// ---- les pièces : chaque panneau se compose avec elles, aucun n'en refait une ----
const im=(id,s=24)=>I[id]?`<img src="${I[id]}" width="${s}" height="${s}" alt="">`:"";
const u=(n,s=20)=>im("u_"+n,s),it=(id,s=24)=>im("i_"+id,s),name=(id)=>D.names?.[id]??D.items[id]??id;
const pic=(n,s=40)=>I["b_"+n]?im("b_"+n,s):u("build",20);
const short=(n)=>n>=1000?(n/1000).toFixed(1).replace(".",",").replace(",0","")+"k":String(n);
const stock=Object.fromEntries(D.stocks.flatMap((g)=>g[1])),good=Object.fromEntries(D.goods.map((g)=>[g.id,g]));
const cls=(...l)=>l.filter(Boolean).join(" "),plural=(n,w)=>`${n} ${w}${n>1?"s":""}`;
/** Un bouton. `o` : kind (go, no, mini, wide), data (attributs), on, off (pourquoi il est gris), title, icon. */
const btn=(label,o={})=>`<button class="${cls("btn",o.kind,o.on&&"on")}" ${o.data??""} ${o.off?"disabled":""} title="${esc(o.off||o.title||"")}">${o.icon?u(o.icon):""}${label}</button>`;
const closeBtn=()=>btn(px("×",2),{kind:"no close",data:'data-close aria-label="Fermer"',title:"Fermer (Échap)"});
const set=(key,v)=>`data-set="${key}:${esc(v)}"`,flip=(key)=>`data-flip="${key}"`,said=(t)=>`data-say="${esc(t)}"`;
/** Des boutons dont un seul est allumé ; `lit` faux : aucun. En filtres (sg) ou en onglets (tb). */
const choice=(c,key,list,lit=true)=>`<div class="${c}">${list.map(([id,t])=>`<button ${set(key,id)} class="${lit&&String(S[key])===String(id)?"on":""}">${t}</button>`).join("")}</div>`;
const seg=(...a)=>choice("sg",...a),tabsOf=(...a)=>choice("tb",...a);
const fold=(key,label,right="",body="",extra="")=>`<button class="fold ${extra}" ${flip(key)}>${label}${right}<span class="ar">${S[key]?"▴":"▾"}</span></button>${S[key]?body:""}`;
/** La case d'un bien et son nombre. */
const sq=(id,n,c="",tag="span",data="")=>`<${tag} class="sq ${c}" ${data} title="${esc(name(id))} : ${n}">${it(id)}<em>${typeof n==="number"?short(n):n}</em></${tag}>`;
const empty=(n)=>'<span class="sq"></span>'.repeat(Math.max(0,n));
const bill=(c,have=(id)=>stock[id]??0)=>c.map(([id,n])=>`<span class="${have(id)>=n?"ok":"bad"}" title="${esc(name(id))} : ${have(id)} sur ${n}">${it(id,16)}${n}</span>`).join("");
const price=(c,have)=>`<span class="pr">${c.length?bill(c,have):'<span class="ok">Gratuit</span>'}</span>`;
/** La tuile. `o` : img, name, note, cost, mark (en haut à gauche), on, shut (pourquoi c'est fermé), line (couchée), data, title. */
const tile=(o)=>`<button class="${cls("tile",o.line&&"line",o.on&&"on",o.shut&&"shut")}" ${o.data??""} title="${esc(o.shut?`${o.name} : ${o.shut}`:o.title??o.name)}">${o.mark?`<span class="c">${o.mark}</span>`:""}${o.img||'<span class="none"></span>'}<b>${esc(o.name)}</b>${o.shut?`<small class="${o.line?"cut":""}">${esc(o.shut)}</small><span class="lk">${u("lock",14)}</span>`:`${o.note?`<small class="${o.line?"cut":""}">${o.note}</small>`:""}${o.cost?price(o.cost):""}`}</button>`;
const card=(n,gain,cost,c="")=>tile({img:pic(n),name:n,note:gain,cost,mark:c,data:said(`${n} : commandé`)});
const cards=(list,n=4)=>`<div class="cards" style="--n:${n}">${list.join("")}</div>`;
const bar=(pc,c="ok",style="")=>`<span class="bar" style="${style}"><i style="width:${Math.min(100,pc)}%;background:var(--${c})"></i></span>`;
const say=(text,button="",ic="")=>`<div class="say">${ic}<span class="grow">${text}</span>${button}</div>`;
/** Un groupe d'une barre du bas ; ses outils, qui s'allument. */
const group=(label,body,style="")=>`<section class="grp" style="${style}"><h4>${label}</h4>${body}</section>`;
const ops=(list,rows=2)=>`<div class="ops" style="--r:${rows}">${list.map((o)=>btn(o.label,{...o,title:cls(o.what??o.label,o.key&&`(${o.key})`)})).join("")}</div>`;
/** La fenêtre : titre, onglets, contenu, pied. La même pour toutes. */
const frame=({icon,title,sub="",tabs,key,body,foot="",bare})=>`<div class="hd">${icon}${px(title,1.5)}<small class="grow cut r">${sub}</small>${closeBtn()}</div>${tabs?tabsOf(key,tabs):""}${bare?body:`<div class="bd">${body}</div>`}${foot?`<div class="ft">${foot}</div>`:""}`;
/** Une petite marque de 9 x 9 pixels, dessinée ici. */
const MARKS={home:["#8ab8f0","100000000/100000000/101100000/101111110/111111111/111111111/100000001/100000001"],work:["#f2a27a","011111100/111111110/111111100/000110000/000110000/000110000/000110000/000110000"],store:["#e6c069","111111111/100010001/111111111/111000111/111010111/111111111/111111111"],decor:["#f0a3cf","000111000/010111010/111010111/111101111/111010111/010111010/000111000"],global:["#93cf5e","000010000/000111000/001111100/011111110/000111000/000111000/000111000"],quarter:["#93cf5e","000010000/000111000/001101100/011000110/000010000/000111000/001101100/011000110"]};
const mark=(k,s=1)=>{const m=MARKS[k];if(!m)return "";const r=m[1].split("/"),d=r.map((l,y)=>[...l].map((c,x)=>c==="1"?`M${x} ${y}h1v1h-1z`:"").join("")).join("");return `<svg class="px mk" width="${11*s}" height="${11*s}" viewBox="-1 -1 11 11"><path fill="#0e1014" d="M-1-1h11v11h-11z"/><path fill="${m[0]}" d="${d}"/></svg>`};
/** Un carré de sol en losange, dans la couleur du chemin ou de la peinture. */
const ground=(color,s=2)=>`<svg class="px" width="${20*s}" height="${11*s}" viewBox="0 0 20 11"><path fill="#0e1014" d="M8 0h4v1h2v1h2v1h2v1h2v4h-2v1h-2v1h-2v1h-8v-1h-2v-1h-2v-1h-2v-4h2v-1h2v-1h2v-1h2z"/><path fill="${color}" d="M8 1h4v1h2v1h2v1h2v2h-2v1h-2v1h-2v1h-4v-1h-2v-1h-2v-1h-2v-2h2v-1h2v-1h2z"/></svg>`;
/** Une équipe : des petits bonshommes à cliquer ; au-delà de douze, un nombre avec − et +. */
const men=(now,want,max,key="")=>max>12?`<span class="row" style="justify-content:flex-end"><b class="${now<want?"gold":""}">${now} / ${want}</b>${btn("−",{kind:"mini",data:said("Un de moins")})}${btn("+",{kind:"mini",data:said("Un de plus")})}</span>`
  :`<span class="men" title="${now} au travail, ${want} demandés, ${max} places. Clique un bonhomme pour en demander autant.">${Array.from({length:max},(_,i)=>`<button data-men="${key}:${i+1}" class="${i<now?"":i<want?"wait":"no"}" aria-label="${i+1}">${MAN}</button>`).join("")}</span>`;
