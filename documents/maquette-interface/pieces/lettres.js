// ---- les lettres en pixels : 5 x 7, une rangée par signe ----
const G={A:"EHHVHHH",B:"UHHUHHU",C:"EHGGGHE",D:"UHHHHHU",E:"VGGUGGV",F:"VGGUGGG",G:"EHGNHHF",H:"HHHVHHH",I:"E44444E",J:"72222IC",K:"HIKOKIH",L:"GGGGGGV",M:"HRLLHHH",N:"HHPLJHH",O:"EHHHHHE",P:"UHHUGGG",Q:"EHHHLID",R:"UHHUKIH",S:"FGGE11U",T:"V444444",U:"HHHHHHE",V:"HHHHHA4",W:"HHHLLLA",X:"HHA4AHH",Y:"HHHA444",Z:"V1248GV",0:"EHJLPHE",1:"4C4444E",2:"EH1248V",3:"V2421HE",4:"26AIV22",5:"VGU11HE",6:"68GUHHE",7:"V124888",8:"EHHEHHE",9:"EHHF12C","'":"4400000",":":"0400040",".":"0000004",",":"0000048","/":"1124GGG","+":"044V440","-":"000E000","%":"OP248J3","×":"00HA4AH","!":"4444404","?":"EH12404","→":"048V840"};
const M={"\u0301":"24","\u0300":"84","\u0302":"4A","\u0308":"0A"};
function px(text,k=2,cls=""){let x=0,d="";const bits=(c)=>parseInt(c,32);
  for(const ch of text.normalize("NFC").toUpperCase().replace(/’/g,"'").replace(/−/g,"-")){if(ch===" "){x+=3;continue}
    const n=ch.normalize("NFD"),g=G[n[0]];if(!g)continue;const rows=[...g].map(bits),up=M[n[1]]?[...M[n[1]]].map(bits):[0,0],dn=n[1]==="\u0327"?[4,8]:[];
    const all=rows.reduce((a,b)=>a|b,0);let l=0;while(!(all&(16>>l)))l++;let r=4;while(!(all&(16>>r)))r--;
    [...up,...rows,...dn].forEach((b,y)=>{for(let c=0;c<5;c++)if(b&(16>>c))d+=`M${x+c-l} ${y}h1v1h-1z`});x+=r-l+2}
  return `<svg class="px ${cls}" role="img" aria-label="${esc(text)}" width="${(x-1)*k}" height="${11*k}" viewBox="0 0 ${x-1} 11"><path d="${d}"/></svg>`}
const MAN='<svg class="px" width="7" height="12" viewBox="0 0 7 12"><path d="M2 0h3v1h1v3h-1v1h-3v-1h-1v-3h1zM1 6h5v1h1v5h-7v-5h1z"/></svg>';
