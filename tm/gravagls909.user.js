// ==UserScript==
// @name         Gravador GLS 909
// @namespace    recollit-entregat-909
// @version      1.20
// @description  PC del Pickup i de la recepcio de la nau: grava a Atlas els enviaments GLS fets a la pestanya Enviar GLS de la web i n'imprimeix l'etiqueta. Cada 30 min envia a la web l'estoc de la nau i els GLS del ParcelShop. Cal tenir una pestanya d'Atlas oberta i amb la sessio iniciada
// @match        https://atlas.gls-spain.es/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://pickuppointandorra.com/tm/gravagls909.user.js
// @downloadURL  https://pickuppointandorra.com/tm/gravagls909.user.js
// ==/UserScript==

// ===== GRAVADOR GLS 909 (17/12/2026) =====
// Agafa de la cua de la web del Pickup els enviaments GLS, els grava a Atlas (client 909/3 OPEN SEU o, si és de facturació, la fitxa d'Atlas triada a la web) i n'envia l'etiqueta en PDF a la web, que la imprimeix al PC del Pickup.
// Cada 4 minuts comprova (i manté viva) la sessió d'Atlas: si ha caducat, no agafa cap enviament.
// 1.6 (21/12/2026): enviaments de la nau (r.cola: Atlas n'imprimeix l'etiqueta per la cua de recepció; r.alb: cua de l'albarà A4) i data de sortida (d.data).
// 1.7 (23/12/2026): enviaments a la UE amb EuroBusiness Parcel (74-3). La web posa d.pais (FR), d.paisA (nom a Atlas) i d.cp amb el país al davant (FR-75001): un gravador antic no el reconeix i no el grava malament.
// 1.8 (23/12/2026): pes i mides de cada bulto (d.det: p kg, x llarg, y ample, z alt en cm). Abans Atlas rebia les mides a zero.
// 1.11 (28/12/2026): reemborsament (d.rcob: import que cobra el repartidor). La web marca el codi postal amb R- perquè un gravador antic no el gravi sense l'import.
// 1.12 (28/12/2026): devolucions demanades des de l'inventari de la nau (servei DEV: crea la devolució com la Pistola TXT i n'imprimeix l'etiqueta) i estat dels reemborsaments (servei EST: només llegeix).
// Només funciona al PC que té la clau desada (localStorage PS909_CLAU) i en una sola pestanya alhora. Un enviament agafat no es repeteix mai sol.
// 1.18 i 1.20: notes manuals (SEG.NO TX) posteriors a l'ultima solucio, incidencia o recepcio en un ParcelShop. Mana l'ultima que digui alguna cosa.
// k: R surt a repartiment, P passar a Pickup, V el client ve avui (fins a les 17:30 del dia de la nota), D dubte: cal preguntar. null: no hi ha res que ho aturi.
const NOTADEV909=(b,ara)=>{const t=v=>+String(v.fecha||'').replace(/\D/g,''),dia=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');let n=null;
b.slice().sort((p,q)=>t(p)-t(q)).forEach(v=>{const s=String(v.evento||'').replace(/\{[^}]*\}/g,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
if(v.tipo==='SOLUCION'||v.tipo==='INCIDENCIA'||/RECEPCIONADO EN PS/.test(s)){n=null;return;}
if(v.tipo!=='SEG.NO TX'||!s||/^ALMACENADO EN ZONA /.test(s))return;
const o=k=>{n={k,v,dia:dia(new Date(t(v)))};},no=/\bNO (LO |LA |SE |VA A |PODRA |PUEDE |PUEDEN |QUIERE )?(SAC|SAL|VEN|VIEN|PAS|RECOG|DEV|RETORN|ES PICK)/.test(s);
if(/\bNO ES REA/.test(s)||(!no&&/\b(SALE|SACO|SACAR|SACAMOS) A R(E?PAR|P?T)/.test(s)))o('R');
else if(!no&&/PICK ?-?UP/.test(s))o('P');
else if(!no&&/\bHOY\b/.test(s)&&!/MANANA|LUNES|MARTES|MIERCOLES|JUEVES|VIERNES|SABADO/.test(s)&&/\b(VEN|VIEN|PASA|RECOG|RECOJ)/.test(s))o('V');
else if(!no&&/\b(DEVOLVER|DEVUELVO|RETORNAR|RETORNO|RETORNAMOS) A ORIGEN|^(DEVOLVER|RETORNAR)\b/.test(s))n=null;
else if(/NO CONTESTA|NO EXISTE|NO DA SENAL|NO PUEDO (CONTACTAR|LLAMAR)|OCUPADO|APAGADO|CONTESTADOR|BUZON DE VOZ/.test(s)&&!/ENTREGAD|RECOG|VEN(DRA|IR)|ESPER|LOCALIZ/.test(s))return;
else o('D');});
if(n&&n.k==='V'){const a=ara||new Date();if(dia(a)>n.dia||(dia(a)===n.dia&&a.getHours()*60+a.getMinutes()>=1050))return null;}
return n;};
const GRAVAGLS909=function(){
if(window.GRAVAGLS)return;const $=window.jQuery,K='PS909_CLAU',URL_PS='https://script.google.com/macros/s/AKfycbyiKaK7NFLJ6LZmVSshBMeM9Y__67SjRbcl8aQxAHS8HnDxYyfFpSH1r2Tm6YI-NYs/exec';
let clau='';try{clau=localStorage.getItem(K)||'';}catch(e){}if(!clau||!$||!navigator.locks)return;
const api=async o=>(await fetch(URL_PS,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({k:clau},o))})).json();
const post=(u,d)=>new Promise((ok,ko)=>$.ajax({global:false,url:u,type:'POST',data:d,success:ok,error:(x,t,e)=>ko(Object.assign(new Error('HTTP '+x.status+' '+(e||t)),{cos:String(x.responseText||'')}))}));
const get=async u=>(await fetch(u,{credentials:'include'})).json();
const net=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
const clauPob=s=>net(s).split(' ').filter(w=>!['LA','EL','L','LES','LOS','LAS','ELS','DE','DEL','D','CASCO','URBANO'].includes(w)).sort().join(' ');
const z=n=>String(n).padStart(2,'0'),co=x=>String(x).replace('.',',');
async function token(){const t=await (await fetch('/Grabacion/Index',{credentials:'include'})).text(),m=t.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/);if(!m||!t.includes('cliente-directo'))throw new Error('Atlas no té la sessió oberta');return m[1];}
// Data de sortida triada a la web (AAAA-MM-DD). Buida o ja passada: avui.
function dataSort(x){const a=new Date(),m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(x||'');if(!m)return a;const f=new Date(+m[1],m[2]-1,+m[3],12);return f>a?f:a;}
function model(r,d,pob,plz,tok,cola){const A=o=>Object.assign({Pais:{Iata:'ES',Nombre:'ESPAÑA'},Departamento:'',NIF:'',Contacto:'',Telefono:'',Movil:'',Email:'',Observaciones:''},o),h=dataSort(d.data),n=d.bultos,s=r.servei.split('-');
return {Expedicion:{CodExp:'',Fecha:z(h.getDate())+'/'+z(h.getMonth()+1)+'/'+h.getFullYear(),Portes:'P',Bultos:n,Peso:co(d.kg),Volumen:co(d.vol||0),...(d.rcob?{Reembolso:co(d.rcob)}:{}),CodServicio:s[0],CodHorario:s[1],FEDEXTipoMoneda:'EUR',FEDEXTipoContenido:'NON_DOCUMENTS',FEDEXSeguroVoluntario:false,FEDEXEdt:false,PersonaContacto:'',CodPlazaOrg:909,CodPlazaDst:plz,DNINomb:0,AlbaranCliente:false,NoDevolucion:true,Retorno:0,
Origen:A({Nombre:d.rnom,Calle:d.radr||"AV VALLS D'ANDORRA 18",Localidad:"LA SEU D'URGELL",CodigoPostal:'25700',Telefono:d.rtel||'973354499'}),
Destino:A({Codigo:'',Pais:{Iata:d.pais||'ES',Nombre:d.paisA||'ESPAÑA'},Nombre:d.nom,Calle:d.adreca,Localidad:pob,CodigoPostal:d.cp,Contacto:d.contacte,Telefono:d.tel,Movil:!d.pais&&/^(\+?34)?[67]/.test(d.tel)?d.tel:'',Email:d.email,Observaciones:d.obs}),
Cliente:{CodPlaza:'909',Codigo:d.cli||'3'},ClienteRed:{CodPlaza:'909',Codigo:'7115'},Referencias:[{Valor:r.id,Tipo:'C'}],DetalleBultos:Array.from({length:n},(_,i)=>{const b=(d.det||[])[i]||{};return {IDBulto:i+1,Peso:co(b.p||Math.round(d.kg/n*100)/100),X:co(b.x||0),Y:co(b.y||0),Z:co(b.z||0)};}),Mensajero:{Codigo:'',Plaza:0},CodRecogida:'',CodCola:cola},__RequestVerificationToken:tok};}
const llista=v=>(v.lista||[]).map(x=>x.Descripcion).join('; ');
// Estranger (UE): Atlas no té els codis postals d'aquests països (la web en comprova el format), llevat de Portugal.
async function estranger(r,d,cola){const cp=d.cp.slice(3),plz=parseInt(await (await fetch('/Grabacion/GetPlazaCanalizaCP?cp='+encodeURIComponent(cp)+'&pais='+d.pais,{credentials:'include'})).text(),10)||0;
if(d.pais==='PT'&&(!plz||!((await get('/Grabacion/HelpLocalidadesCP?codpais=351&search='+encodeURIComponent(cp)))||[]).length))throw new Error('Atlas no reconeix el codi postal '+cp+' de Portugal');
const tok=await token(),m=model(r,Object.assign({},d,{cp}),d.pob,plz,tok,cola),v=await post('/Grabacion/Validar',m);if(v.errores>0||v.result===-666)throw new Error(llista(v)||'Atlas no accepta les dades');return {m,avis:llista(v)};}
async function prepara(r,cola){const d=JSON.parse(r.dades);if(d.pais)return estranger(r,d,cola);if(d.rcob)d.cp=String(d.cp).replace(/^R-/,'');const L=((await get('/Grabacion/HelpLocalidadesCP?codpais=34&search='+encodeURIComponent(d.cp)))||[]).map(String).filter(x=>x.startsWith(d.cp)).map(x=>x.slice(x.indexOf(' - ')+3).trim());
if(!L.length)throw new Error('Atlas no reconeix el codi postal '+d.cp);
const p=clauPob(d.pob),c=L.filter(x=>clauPob(x)===p),c2=c.length?c:L.filter(x=>{const q=clauPob(x);return p&&(q.includes(p)||p.includes(q));}),pob=c2.length===1?c2[0]:L.length===1?L[0]:c.length?c[0]:'';if(!pob)throw new Error('POBLACIO|'+L.slice(0,25).join('|'));
const plz=await get('/Grabacion/GetPlazaCanalizaCP?cp='+d.cp+'&pais=ES');if(!plz)throw new Error('Atlas no troba la plaça del codi postal '+d.cp);
const tok=await token(),m=model(r,d,pob,plz,tok,cola),v=await post('/Grabacion/Validar',m);if(v.errores>0||v.result===-666)throw new Error(llista(v)||'Atlas no accepta les dades');return {m,avis:llista(v)};}
// Al Pickup no hi ha l'impressor d'Atlas: es demana el PDF de l'etiqueta (Miraenvios) i l'imprimeix la web del Pickup.
async function etiqueta(exp){let x='';for(let i=0;i<4;i++){if(i)await new Promise(r=>setTimeout(r,3000));const d=await post('/ShippingFinder/PrintLabelPDF',{__RequestVerificationToken:await token(),Shippings:[{SquareId:909,ShippingId:exp,CodBar:String(exp)}]});if(d&&d.Data&&d.Data[0]){const r=await api({a:'glse',exp:String(exp),pdf:d.Data[0]});if(r&&r.ok)return;x=(r&&r.error)||'la web no l\'ha acceptada';}else x=(d&&d.Message)||'Atlas no dona el PDF';}throw new Error(x);}
// Nau: l'etiqueta la imprimeix Atlas per la cua de recepció, i l'albarà A4 per la seva (contado, amb l'import; o el normal si és client de facturació).
async function imprimeix(exp,cola){await post('/Grabacion/Imprimir',{__RequestVerificationToken:await token(),codexp:exp,codcola:cola});}
async function albara(exp,r){const sv=String(r.servei||'').split('-')[0],x={SquareId:909,ShippingId:exp,PaymentSquareId:909,Status:0};let j;
if(r.client)j=await post('/Shipping/PrintDeliveryNote',{shippings:[x],cola:r.alb,__RequestVerificationToken:await token()});
else j=await post('/ShippingFinder/PrintCountedAmount',{shippings:[Object.assign(x,{CodServicio:sv,Service:sv,CustomerId:3,Due:0,CashOnDelivery:+(JSON.parse(r.dades||'{}').rcob||0)})],CodCola:r.alb,Amount:+r.preu,__RequestVerificationToken:await token()});
if(!j||j.Result!=='OK')throw new Error((j&&j.Message)||'Atlas no l\'ha acceptat');}
const paper=async(exp,r)=>{if(r.alb)try{await albara(exp,r);}catch(e){S.err='Albarà '+exp+': '+(e.message||e);await api({a:'glsd',estat:'alberr',exp:String(exp),nota:e.message||String(e)});}};
// ---- 1.12: devolucions i estat dels reemborsaments
const espera=t=>new Promise(r=>setTimeout(r,t));
async function seguiment(e){const r=await fetch('/ShippingFinder/GetTrackingLog/?CodExp='+encodeURIComponent(e)+'&CodPlaza=909',{credentials:'include'}),j=await r.json(),d=j&&j.Data;if(!Array.isArray(d)||!d.length)throw new Error('Atlas no dona el seguiment de '+e);return d.slice().sort((a,b)=>+String(a.fecha).replace(/\D/g,'')-+String(b.fecha).replace(/\D/g,''));}
// Atlas ho escriu així: EN DEVOLUCION - DEV. CON EXP.: 909-1404967358
const numDev=L=>{let n='';L.forEach(v=>{const m=/DEV\.?\s*CON\s*EXP\.?\s*:?\s*\d+-(\d{6,14})/i.exec(String(v.evento||''));if(m)n=m[1];});return n;};
// Últim estat de l'enviament. El 90 (tancat) no compta: mana el que hi havia abans.
const ultEst=L=>{const E=L.filter(v=>v.tipo==='ESTADO'&&v.codigo!=null&&+v.codigo!==90);return E.length?+E[E.length-1].codigo:null;};
// E: entregat al destinatari (estat 7; deixat en un ParcelShop encara no ho és). R: retornat. C: en camí.
const estReemb=L=>{const e=ultEst(L);return [10,12,15,23].includes(e)||numDev(L)?'R':e===7?'E':'C';};
const DEVERR={'-1':'Atlas no troba l\'expedició','-2':'Atlas troba diverses expedicions amb aquest número','-3':'Atlas diu que ja està retornada','-5':'Atlas no autoritza la devolució'};
const desaErr=(e,q)=>{try{const L=JSON.parse(localStorage.getItem('PS909_DEVERR')||'[]');L.unshift({quan:new Date().toISOString(),exp:e,error:q.message||String(q),text:String(q.cos||'').replace(/<(style|script)[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,3000)});localStorage.setItem('PS909_DEVERR',JSON.stringify(L.slice(0,10)));}catch(z){}};
const qui=()=>{let i='',n='';try{i=localStorage.getItem('PS909_ID')||'';if(!i){i='PC-'+Math.random().toString(36).slice(2,6);localStorage.setItem('PS909_ID',i);}n=localStorage.getItem('PS909_PC')||'';}catch(e){}return {pc:i,nom:n};};
async function devolucio(r){const fi=(estat,o)=>api(Object.assign({a:'glsd',id:r.id,estat},o));let e='',n='';
// Abans de crear res: si ja té devolució, només s'imprimeix; si està entregat o al carrer, no es toca.
try{e=String(JSON.parse(r.dades).dev||'');if(!/^\d{9,11}$/.test(e))throw new Error('Número d\'expedició no vàlid');if(!(+r.cola>0))throw new Error('Falta la impressora de la nau');
const L=await seguiment(e);n=numDev(L);const u=ultEst(L);if(!n&&[7,10,12,22].includes(u))throw new Error('Atlas diu que ja està entregat o tancat: no es pot tornar');if(!n&&u===6)throw new Error('Atlas el té en repartiment: treu-lo de la fulla i torna-ho a provar');const nr=!n&&NOTADEV909(L);if(nr)throw new Error({R:'Hi ha una nota que diu que surt a repartiment',P:'Hi ha una nota de passar-lo a Pickup',V:'El client ha dit que ve avui: espera fins a les 17:30',D:'Hi ha una nota per aclarir abans de tornar-lo'}[nr.k]+': «'+String(nr.v.evento).replace(/\{[^}]*\}/g,'').trim().slice(0,90)+'»'+(nr.k==='V'?'':'. Si s\'ha de tornar, fes-ho a l\'Atlas'));}
catch(x){await fi('error',{nota:x.message||String(x)});return;}
if(!n){let tok;try{tok=await token();}catch(x){await fi('error',{nota:x.message||String(x)});return;}
let j=null,x='';try{j=await post('/Punteo/ProcesaDisparo',{__RequestVerificationToken:tok,stp:'stpCba_GrabaDevolucion',parametros:["@codigo='"+e+"'","@lector = '0'",'@FechaExpedicion =  null','@cola =  null'],codserie:0});if(typeof j==='string')j=JSON.parse(j);}catch(q){j=null;x=q.message||String(q);desaErr(e,q);}
const c=j&&j.resultado!=null?String(j.resultado):'';
if(c&&c!=='0'&&c!=='-3'){await fi('error',{nota:DEVERR[c]||j.mensaje||'Atlas ha respost '+c});return;}
// Creada, o sense resposta clara: el número surt al seguiment. No es repeteix mai sola.
for(let i=0;i<6&&!n;i++){await espera(2500);try{n=numDev(await seguiment(e));}catch(q){}}
if(!n){await fi('gravant',{nota:(c==='0'?'Devolució creada, però no en surt el número':c?DEVERR[c]+', però no en surt el número':'Atlas no ha confirmat la devolució'+(x?' ('+x+')':''))+'. Mira el seguiment abans de repetir-ho.'});return;}}
let nota='';try{await imprimeix(n,+r.cola);}catch(x){nota='L\'etiqueta no ha sortit: torna-la a imprimir';S.err='Etiqueta devolució '+n+': '+(x.message||x);}
await fi('gravat',{exp:n,nota});}
async function estats(r){const F=[];let L=[];try{L=(JSON.parse(r.dades).est||[]).map(String).filter(x=>/^\d{6,14}$/.test(x)).slice(0,15);}catch(e){}
for(const e of L)try{F.push(e+':'+estReemb(await seguiment(e)));}catch(q){}
await api(F.length?{a:'glsd',id:r.id,estat:'gravat',nota:F.join(' ')}:{a:'glsd',id:r.id,estat:'error',nota:'Atlas no ha donat cap seguiment'});}
async function grava(r){if(r.servei==='DEV')return devolucio(r);if(r.servei==='EST')return estats(r);let P;try{P=await prepara(r,+r.cola||0);}catch(e){await api({a:'glsd',id:r.id,estat:'error',nota:e.message||String(e)});return;}
let g;try{g=await post('/Grabacion/Grabar',P.m);}catch(e){await api({a:'glsd',id:r.id,estat:'gravant',nota:'Atlas no ha confirmat: '+(e.message||e)});return;}
if(g&&+g.codexp>0&&!(g.errores>0)){await api({a:'glsd',id:r.id,estat:'gravat',exp:String(g.codexp),nota:P.avis});if(r.cola)await paper(g.codexp,r);else try{await etiqueta(g.codexp);}catch(e){S.err='Etiqueta '+g.codexp+': '+(e.message||e);}}
else if(g&&g.errores>0)await api({a:'glsd',id:r.id,estat:'error',nota:llista(g)||'Atlas ha donat error'});
else await api({a:'glsd',id:r.id,estat:'gravant',nota:'Resposta d\'Atlas sense número: '+JSON.stringify(g||'').slice(0,200)});}
// Un cop al dia porta a la web la llista de clients d'Atlas de l'agència (codi i nom). Atlas en dona 200 per cerca com a màxim: si n'hi ha més, s'afina lletra a lletra.
async function clients(){const M={},AB='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';const f=async q=>{const L=((await get('/Grabacion/HelpClientesDirectos?search='+encodeURIComponent(q)))||[]).filter(x=>+x.CodPlaza===909);L.forEach(x=>{M[x.CodCli]=String(x.Nombre||'').replace(/\s+/g,' ').trim();});if(L.length>=200&&q.length<2)for(const c of AB)await f(q+c);};
await f('');const l=Object.entries(M).filter(x=>x[1]);if(l.length<50)throw new Error('Llista de clients massa curta');const r=await api({a:'glsc',l});if(!r||!r.ok)throw new Error((r&&r.error)||'clients');return l.length;}
// ---- 1.19: nota de zona (seguiment NO transmitible, codi 99) dels GLS llegits a l'inventari de la nau. No canvia ni l'estat ni la fulla.
const NZ='ALMACENADO EN ZONA ',notaAct=L=>{let z='';L.forEach(v=>{const m=v.tipo==='SEG.NO TX'&&/^\s*ALMACENADO EN ZONA (\d+|PALETS)\b/.exec(String(v.evento||''));if(m)z=m[1];});return z;};
async function origen(e,data,tok){const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(data||'');if(!m)throw new Error('falta la data de l\'enviament');const d=m[3]+'/'+m[2]+'/'+m[1],q={};
Object.entries({fltCode:e,fltDateFrom:d,fltDateTo:d,fltOrigin:'',fltPosting:'909',fltHighlighted:'false',fltRed:'-1',fltTsp:'-1',fltLastStatus:'true',fltLastIncidence:'true',fltTypeCode:'0',fltTypeAduanaFile:'-1',page:'1',rows:'50'}).forEach(x=>{q['searchCriteria['+x[0]+']']=x[1];});
const j=await post('/ShippingFinder/GetShippings',Object.assign(q,{OrderBy:'',Order:'',draw:0,start:0,length:0,__RequestVerificationToken:tok})),x=((j&&j.data&&j.data.shippingInfoList)||[]).find(v=>String(v.ShippingId)===e&&+v.PostingSquareId===909);if(!x)throw new Error('Atlas no el troba');return x;}
async function notes(N){const F=[],tok=await token();for(const n of N){const e=String(n.exp),z=String(n.z);let r='ok';try{if(!/^\d{9,11}$/.test(e)||!/^(\d{3,6}|PALETS)$/.test(z))throw new Error('dades no valides');
const x=await origen(e,n.data,tok);if([7,10,12,15,23,90].includes(+x.StatusId))r='ok'; // ja entregat, tornat o tancat: no s'hi anota res
else{const L=((await get('/ShippingFinder/GetTrackingLog/?CodExp='+e+'&CodPlaza='+x.SourceSquareId))||{}).Data;if(!Array.isArray(L)||!L.length)throw new Error('Atlas no dona el seguiment');
if(notaAct(L.slice().sort((a,b)=>+String(a.fecha).replace(/\D/g,'')-+String(b.fecha).replace(/\D/g,'')))!==z){const j=await post('/Common/SaveIncidence',{squareId:x.SourceSquareId,shippingId:x.ShippingId,incidenceId:99,observations:NZ+z}),k=j&&(j.result||j.Result);if(k!=='OK')throw new Error((j&&(j.message||j.Message))||'Atlas no ha confirmat la nota');}}}catch(q){r=String(q.message||q).slice(0,150)||'error';}F.push([e,z,r]);}
await api({a:'notz',rows:F});return F;}
let ocupat=false,ses=0;
async function volta(){if(ocupat)return;const h=new Date(),n=h.getHours();if(h.getDay()===0||h.getDay()===6||n<8||n>=20)return;ocupat=true;try{if(Date.now()-ses>24e4){await token();ses=Date.now();S.err='';}const r=await api({a:'glsn',v:localStorage.getItem('PS909_DEV')==='1'?20:19,ver:S.v,...qui()});S.ult=Date.now();if(r&&r.ok&&r.env)await grava(r.env);else if(r&&r.ok&&r.etq){if(r.nomesAlb)await paper(r.etq,r);else if(r.cola)await imprimeix(r.etq,r.cola);else await etiqueta(r.etq);}else if(r&&r.ok&&r.cli)await clients();else if(r&&r.ok&&Array.isArray(r.notes)&&r.notes.length)await notes(r.notes);}catch(e){S.err=String(e.message||e);if(/sessi/.test(S.err))ses=0;}ocupat=false;}
const S=window.GRAVAGLS={v:'1.20',prepara,clients,volta,seguiment,numDev,estReemb,notes,ult:0,err:''};
navigator.locks.request('gravagls909',()=>new Promise(()=>{S.actiu=true;let w=null;try{w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(1),6000)'])));w.onmessage=volta;}catch(e){setInterval(volta,6000);}volta();}));
};
GRAVAGLS909();

// ===== SYNC PARCELSHOP I ESTOC DE LA NAU 909 (24/12/2026) =====
// Cada 30 min (dl-ds, 8-20 h) envia a la web: (1) els GLS derivats al PS Recollit i Entregat i (2) l'estoc obert de la 909, per a l'inventari de la nau.
// Nomes llegeix Atlas. Nomes funciona als PC que tenen la clau desada (PS909_CLAU). El receptor reparteix el torn: encara que hi hagi diversos PC, cada mitja hora ho fa nomes un.
const SYNCPS909=function(){
if(window.SYNCPS)return;
const K='PS909_CLAU',U='PS909_ULTIM',ZK='NAU909_ZONES',CADA=30*6e4,URL_PS='https://script.google.com/macros/s/AKfycbyiKaK7NFLJ6LZmVSshBMeM9Y__67SjRbcl8aQxAHS8HnDxYyfFpSH1r2Tm6YI-NYs/exec';
const get=k=>{try{return localStorage.getItem(k)||'';}catch(e){return '';}},set=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
const z=n=>String(n).padStart(2,'0'),dd=n=>{const d=new Date();d.setDate(d.getDate()-n);return z(d.getDate())+'/'+z(d.getMonth()+1)+'/'+d.getFullYear();};
const EST={'-10':'gravat, encara no ha sortit',0:'manifestat, no ha arribat',2:'en trànsit',3:'a la nau',6:'en repartiment',7:'lliurat',9:'emmagatzemat a la nau',10:'devolta',12:'devolta al client',15:'en devolució',22:'pendent',25:'pendent',90:'tancat'};
const net=s=>String(s==null?'':s).replace(/\s+/g,' ').replace(/^[=+'"]+/,'').trim();
const lim=(u,o,t)=>{const c=new AbortController(),h=setTimeout(()=>c.abort(),t);return fetch(u,Object.assign({signal:c.signal},o)).then(async r=>{const x=await r.text();return {text:async()=>x,json:async()=>JSON.parse(x)};}).finally(()=>clearTimeout(h));};
const ms=f=>+String(f||'').replace(/\D/g,''),iso=t=>{if(!t)return '';const d=new Date(t);return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'T'+z(d.getHours())+':'+z(d.getMinutes());};
const envia=async o=>{const j=await (await lim(URL_PS,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({k:get(K)},o))},9e4)).json();if(!j.ok)throw new Error(j.error||'error');return j;};
async function cerca(tok,de,a){
const C={fltCode:'',fltDateFrom:de,fltDateTo:a,fltOrigin:'',fltPosting:'909',fltHighlighted:'false',fltRed:'-1',fltTsp:'-1',fltLastStatus:'true',fltLastIncidence:'true',fltTypeCode:'0',fltTypeAduanaFile:'-1',page:'1',rows:'4000'},p=new URLSearchParams();
for(const k in C)p.append('searchCriteria['+k+']',C[k]);
[['OrderBy',''],['Order',''],['draw','0'],['start','0'],['length','0']].forEach(x=>p.append(x[0],x[1]));p.append('__RequestVerificationToken',tok);
const r=await lim('/ShippingFinder/GetShippings',{method:'POST',credentials:'include',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest'},body:p.toString()},9e4);
const j=await r.json();if(!j||!j.data||!Array.isArray(j.data.shippingInfoList))throw new Error('Atlas no respon');return j.data.shippingInfoList;}
function filesPS(G){return [...G.values()].filter(x=>/RECOLLIT I ENTREGAT/i.test(x.nombrePSDestino||'')).map(x=>[x.ShippingId,net(x.PostingName),net(x.Barcode),x.Packages||1,(net(x.SourceName)+(x.Reference?' · '+net(x.Reference):'')).slice(0,120),iso(ms(x.Date)).slice(0,10),EST[x.StatusId]||'estat '+x.StatusId]).sort((a,b)=>a[5]<b[5]?-1:1);}
// ---- estoc de la nau: estats oberts (OB) i en devolucio (DEV) amb desti 909
const OB=[1,3,6,8,9,11,13,14,18,51,91],DEV=[15,23];
const PSN=x=>[22,25].includes(+x.StatusId)&&/AGENCIA COLABORADORA 909/i.test(x.nombrePSDestino||'');
const recollit=b=>b.some(v=>v.tipo==='ENTREGA'&&!/NOMBRE:\s*PS\s*\d+/i.test(String(v.evento)));
// Final de l'enviament: 7 entregat al client (tambe des de l'API.Parcelshop), 15 i 23 en devolucio, 10 i 12 tornat al remitent; t = quan.
// Deixat o recepcionat en un ParcelShop (22, 25, NOMBRE: PS...) no es final: encara es aqui. El que hi ha entre claus es l'usuari i no compta.
const TANC=[7,10,12,22,25,90],FTXT={7:'entregat',10:'tornat al remitent',12:'tornat al remitent',15:'en devolució',23:'en devolució'};
function final(b){let c=0,t=0;b.slice().sort((p,q)=>ms(p.fecha)-ms(q.fecha)).forEach(v=>{const s=String(v.evento||'').replace(/\{[^}]*\}/g,'');let k;
if(/ANULACION POD/i.test(s)){c=t=0;return;}
if(v.tipo==='ENTREGA'){if(/NOMBRE:\s*PS\s*\d+/i.test(s))return;k=7;}
else if(v.tipo==='ESTADO'&&v.codigo!=null){k=+v.codigo;if([22,25,90].includes(k)||/PARCELSHOP|EN PS\b/i.test(s))return;}
else return;
if(!FTXT[k])c=t=0;else if(k!==c){c=k;t=ms(v.fecha);}});return {c,t};}
function zona(zn){const e=zn.match(/^Zona (\d+)$/),r=zn.match(/^(Rpt|Log) (\d+)/);
if(e)return +e[1]>=700000?'Estanteria '+e[1].slice(0,2):e[1]==='2000'?'Fulla 2000':e[1]==='1000'?'Incidències 1000':e[1]==='999'?'Arribats 999':'Zona '+e[1];
if(r)return r[2]==='10'?'Fulla 10 nau':r[1]==='Rpt'?'Repartidor '+r[2]+' (fulla anterior)':'Fulla '+r[2];return 'Sense zona';}
const txtE=t=>net(String(t||'').replace(/\{[^}]*\}/g,'').replace(/\(Anotado[^)]*\)/gi,'').replace(/^(INCIDENCIA|SOLUCION(ADA)?)\s*-\s*/i,'').replace(/\s*--\s*/g,' — ').replace(/( — )+$/,'')).slice(0,110);
// Resum del seguiment. inf: que cal fer-ne (R retornar, D dubtos)
// La nota manual mana sobre el termini, pero no sobre la cancel·lacio del remitent ni un POD anul·lat.
// V: es conserven avis i dates, i la web decideix segons l'hora. D: nomes si ja fa prou dies que podria sortir com a RETORNAR.
function resum(b,est,zl){const r=resum0(b,est,zl);if(DEV.includes(est)||r.inf==='R'||/POD anul/.test(r.txt))return r;const q=NOTADEV909(b);if(!q)return r;
const f=q.v.fecha,d=q.dia.slice(8)+'/'+q.dia.slice(5,7),t=txtE(q.v.evento),cua=r.txt?' · '+r.txt:'';
if(q.k==='V')return Object.assign({},r,{inf:'V'+q.dia,txt:('va dir que vindria el '+d+': '+t+cua).slice(0,200)});
if(q.k==='D'){if(r.ult&&Date.now()-new Date(r.ult).getTime()<(r.tip==='PSR'?6:9)*864e5)return r;return {tip:r.tip,txt:('cal aclarir la nota del '+d+': '+t+cua).slice(0,200),ult:iso(ms(f)),inf:'D'};}
return {tip:'NOV',txt:((q.k==='P'?'passar a Pickup, nota del ':'nota del ')+d+': '+t+cua).slice(0,200),ult:iso(ms(f)),inf:'N'};}
function resum0(b,est,zl){b=b.slice().sort((p,q)=>ms(p.fecha)-ms(q.fecha));let inc=null,sol=null,ps='',ent=0,anul=0,canc=0,rps=0;
b.forEach(v=>{const s=String(v.evento);if(v.tipo==='INCIDENCIA'){inc=v;sol=null;}else if(v.tipo==='SOLUCION')sol=v;else if(v.tipo==='ENTREGA')ent=ms(v.fecha);else if(/RECEPCIONADO EN PS/i.test(s))rps=ms(v.fecha);else if(/ANULACION POD/i.test(s))anul=ms(v.fecha);else if(/CANCELACI[OÓ]N DE ENTREGA EN VUELO|ENV[IÍ]O CANCELADO EN VUELO/i.test(s))canc=ms(v.fecha);
const pn=s.match(/NOMBRE:\s*PS\s*\d+\s*-\s*([^{]+)/i);if(pn)ps=pn[1].trim();
const q=s.match(/Derivado a ParcelShop[^(]*\(([^)]+)\)/i);if(q)ps=q[1].split('-')[0].replace(/^PS\s+/i,'').trim();});
const dm=v=>{const d=new Date(ms(v.fecha));return z(d.getDate())+'/'+z(d.getMonth()+1);};let tip='',txt='',inf='';
if(sol){const s=String(sol.evento);if(+sol.codigo===51||/RECOGER/i.test(s)){tip='REA';txt='passaran a recollir, solució del '+dm(sol);}else if(+sol.codigo===34||/Derivada a ParcelShop/i.test(s)){tip='DER';txt=(ps||'ParcelShop')+' · derivat el '+dm(sol);}else{tip='NOV';txt=txtE(s)+' · '+dm(sol);}}
else if(inc){tip=/FALTAN BULTOS/i.test(inc.evento)?'BUL':'INC';txt=txtE(inc.evento)+' · '+dm(inc)+', sense solució';}
const un=sol||inc,u=un?ms(un.fecha):0,mes=t=>{txt=(txt?txt+' · ':'')+t;};
if(canc){inf='R';mes('el remitent ha cancel·lat l\'entrega');}
else if(ent&&anul>=ent&&u<ent){inf='D';mes('entregat amb POD anul·lat: decidir si torna a sortir o es tanca');}
// recepcionat a un ParcelShop i sense res posterior: no es dubtos, encara que despres s'hagi tornat a emmagatzemar (1400668019, 24/12/2026)
else if(rps&&rps>u&&!DEV.includes(est)){const altre=ps&&!/AGENCIA COLABORADORA 909|RECOLLIT I ENTREGAT/i.test(ps);txt='recepcionat al ParcelShop '+ps+' el '+dm({fecha:rps});if(altre)txt+=': si és aquí, no hi hauria de ser';return {tip:altre?'':'PSR',txt:txt.slice(0,200),ult:iso(rps),inf:altre?'D':''};}
else if(!un&&est===9&&/^(Estanteria|Fulla 2000)/.test(zl)){inf='D';mes('emmagatzemat sense incidència ni solució');}
return {tip,txt:txt.slice(0,200),ult:u?iso(u):'',inf};}
async function filesNau(G,lect){const LL=new Set((lect||[]).map(String)),llegit=x=>LL.has(String(x.ShippingId))&&TANC.includes(+x.StatusId),Q=[...G.values()].filter(x=>+x.PostingSquareId===909&&(OB.includes(+x.StatusId)||DEV.includes(+x.StatusId)||PSN(x)||llegit(x))),tot=Q.length,act=iso(Date.now()).replace('T',' '),F=[];let err=0,op=0,Z={};try{Z=JSON.parse(get(ZK)||'{}');}catch(e){}const Z2={};
const seg=async(k,x)=>{for(let i=0;;i++)try{const r=await lim('/ShippingFinder/'+k+'/?CodExp='+x.ShippingId+'&CodPlaza='+x.SourceSquareId,{credentials:'include'},25e3);return (await r.json()).Data||[];}catch(e){if(i)throw e;}};
const w=async()=>{while(Q.length){const x=Q.shift(),st=+x.StatusId,c=Z[x.ShippingId];try{
// ja tancat, pero llegit a l'inventari: nomes cal quan es va tancar. Es recorda mentre no canvii l'estat, 24 h com a maxim
if(llegit(x)){const k='F'+x.ShippingId;let f=Z[k];if(!f||f[0]!==st||Date.now()-f[3]>864e5){const q=final(await seg('GetTrackingLog',x));f=[st,q.c,q.t,Date.now()];}Z2[k]=f;
if(f[1]&&f[2]){F.push([x.ShippingId,net(x.PostingName),net(x.Reference),net(x.Barcode),x.Packages||1,net(x.SourceName).slice(0,60),iso(ms(x.Date)).slice(0,10),net(x.PostingCity),FTXT[f[1]],'','',iso(f[2]),'','','','',act,'']);continue;}
if(!PSN(x))continue;}
// la zona nomes es torna a demanar si l'estat ha canviat, si es al carrer o si fa mes de 4 h
let zn=c&&c[0]===st&&st!==6&&Date.now()-c[2]<144e5?c[1]:'';if(!zn){op++;zn='?';const a=await seg('GetTrackingOP',x);for(let i=a.length-1;i>=0;i--){const q=String(a[i].evento||'').match(/\ba \[([^\]]+)\]/);if(q){zn=q[1].trim();break;}}Z2[x.ShippingId]=[st,zn,Date.now()];}else Z2[x.ShippingId]=c;
if(/^Rpt (?!10\b)/.test(zn)&&st===6)continue; // surt a repartiment ara mateix. La fulla 10 es la de la nau: el paquet es aqui
const zl=zona(zn),dv=DEV.includes(st),lg=await seg('GetTrackingLog',x);if(PSN(x)&&recollit(lg))continue; // el client ja l'ha recollit
const r=resum(lg,st,zl);if(dv){const q=final(lg);r.ult=q.t?iso(q.t):'';}
F.push([x.ShippingId,net(x.PostingName),net(x.Reference),net(x.Barcode),x.Packages||1,net(x.SourceName).slice(0,60),iso(ms(x.Date)).slice(0,10),net(x.PostingCity),dv?'en devolució':'pendent',zl,r.tip,r.ult,r.txt,(+x.CashOnDelivery||0)+(+x.Due||0)||'','','',act,dv?'':r.inf]);}catch(e){err++;}}};
await Promise.all([w(),w(),w()]);if(err>tot*.03)throw new Error('estoc nau: '+err+' de '+tot+' sense seguiment');set(ZK,JSON.stringify(Z2));return {F,tot,err,op};}
async function llegeix(tok){const G=new Map(),P=new Map();for(let n=0;n<75;n+=3)(await cerca(tok,dd(n+2),dd(n))).forEach(x=>{G.set(x.ShippingId,x);if(n<42)P.set(x.ShippingId,x);});return {G,P};}
async function run(prova){
const t=await (await fetch('/shippingfinder/index',{credentials:'include'})).text(),m=t.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/);if(!m)throw new Error('sense sessio Atlas');
let lect=[];if(!prova){const q=await envia({a:'torn'});if(!q.cal)return {ok:true,espera:Math.max(3e5,+q.falta||0)};lect=q.lect||[];}
const {G,P}=await llegeix(m[1]),ps=filesPS(P);if(!ps.length)throw new Error('cap enviament');
if(prova)return {ps,nau:await filesNau(G)};
const r1=await envia({a:'ps',rows:ps}),n=await filesNau(G,lect),r2=await envia({a:'nau',rows:n.F});return {ok:true,ps:r1,nau:r2,err:n.err,op:n.op};}
async function mira(){
if(!get(K))return;const d=new Date(),h=d.getHours();if(d.getDay()===0||h<8||h>=20||Date.now()-(+get(U)||0)<CADA)return;
const fes=async()=>{if(Date.now()-(+get(U)||0)<CADA)return;set(U,Date.now());try{const j=await run();if(j.espera)set(U,Date.now()-CADA+j.espera);else set('PS909_RES',JSON.stringify(j));}catch(e){set('PS909_RES','ERROR '+new Date().toLocaleString('sv')+' '+(e.message||e));set(U,Date.now()-CADA+10*6e4);}};
if(navigator.locks)await navigator.locks.request('ps909',{ifAvailable:true},l=>l?fes():null);else await fes();}
window.SYNCPS={v:'2.5',run,mira,resum,final};setTimeout(mira,20000);setInterval(mira,3e5);
};
SYNCPS909();
