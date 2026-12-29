// ==UserScript==
// @name         Tancament 909 (boto Atlas)
// @namespace    recollit-entregat-909
// @version      1.50
// @description  Tancament diari Atlas agencia 909: boto Executar/Simular. En acabar envia els dubtosos a l'inventari de la web de la nau
// @match        https://atlas.gls-spain.es/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://pickuppointandorra.com/tm/tancament909.user.js
// @downloadURL  https://pickuppointandorra.com/tm/tancament909.user.js
// ==/UserScript==

const TANC909=function(){
const S=window.TANC={v:'1.50',res:null,step:'',running:false,done:new Set()};
const sl=ms=>new Promise(r=>setTimeout(r,ms));
const z=n=>String(n).padStart(2,'0');
const avui=()=>{const d=new Date();return z(d.getDate())+'/'+z(d.getMonth()+1)+'/'+d.getFullYear();};
const ymd=s=>{const p=String(s||'').split(' ')[0].split('/');return p.length===3?p[2]+p[1]+p[0]:'';};
let T='',TT='',R=null,vt=false;
const rows=()=>[...document.querySelectorAll('tr')].filter(r=>r.cells.length>15&&/^\d{9,}/.test((r.cells[6]?.innerText||'').trim()));
const ex=r=>r.cells[6].innerText.trim();
const row=e=>rows().find(r=>ex(r)===e);
const blue=r=>{if(/background-color-3/.test(r.className))return true;
const m=(getComputedStyle(r.cells[6]).color.match(/\d+/g)||[0,0,0]).map(Number);return m[2]>130&&m[2]>m[0]+40;};
const info=r=>{const inc=r.cells[20].innerText.trim();return {e:ex(r),f:r.cells[7].innerText.trim(),inc,del:/^\d\d\/\d\d\/\d{4} \d\d:\d\d/.test(inc),b:blue(r),hr:r.cells[3].innerText.trim(),srv:r.cells[4].innerText.trim(),dst:r.cells[5].innerText.trim(),fe:(r.cells[21]?.innerText||'').trim(),cli:(r.cells[24]?.innerText||'').trim(),nc:(r.cells[25]?.innerText||'').trim()};};
const PLA={'562':'Andorra','763':'Sabadell (a confirmar)'};
const dies=d=>{const y=ymd(d);if(!y)return '?';const a=new Date(+y.slice(0,4),+y.slice(4,6)-1,+y.slice(6));return Math.round((new Date().setHours(0,0,0,0)-a)/864e5);};
const isPk=x=>/^909-5$/.test(x.cli)||/^PICKUP/i.test(x.nc);
const ECO=x=>x.hr==='18'&&x.srv==='37';
const ATT=/^(AUSENTE|PUNTO ENTREGA NO DISPONIBLE)/i;
const EXPR=x=>x.hr==='0'||x.hr==='2';
// v1.49: Peak GLS fins al 07/01/2027 inclos: termini de recollida 7 dies habils; a partir del 08/01/2027 torna sol a 10 dies.
const FI_PEAK='20270107';let OBSE='',OBS2='';
const setObs=d=>{const n=d<=FI_PEAK?'7 DIAS HABILES':'10 DIAS';OBSE='AGOTADOS INTENTOS DESTINATARIO TIENE '+n+' PARA RECOGER EN AGENCIA';OBS2='AGOTADOS INTENTOS. DESTINATARIO TIENE '+n+' PARA RECOGER EL ENVIO';};
const shn=l=>{const h=hoja(),d=(ttl(l).match(/\d\d\/\d\d\/\d{4}/)||[''])[0];return pre(l)+(h?' f.'+h:'')+(d?' '+d:'');};
const rI=sh=>rows().map(info).filter(x=>{if(S.wh&&!S.wh[x.e])S.wh[x.e]={K:S.cK,g:S.cG,sh,inc:x.inc,del:x.del,pk:isPk(x),rng:(S.rng||[]).join('-')};if(S.done.has(x.e))return false;if(x.dst&&x.dst!=='909'){if(/^Z(999|1000)(\D|$)/.test(sh)&&!S.mcq.includes(x.e))S.mcq.push(x.e);dn(x.e);return false;}if(isPk(x)){if(!x.del)add('pick',x.e+' '+(x.inc||'sense incidencia')+' '+sh);dn(x.e);return false;}return true;});
const nm=l=>l.innerText.replace(/\s+/g,'');
const cnt=l=>+((nm(l).match(/\[(\d+)\]$/)||[0,0])[1]);
const ttl=l=>(l.title||'').replace(/\s+/g,' ').trim();
const lis=()=>[...document.querySelectorAll('li')].filter(l=>l.innerText.length<40&&/^[RZL]\d+.*\[\d+\]$/.test(nm(l)));
// v1.49 (decisio 29/12/2026): es revisen repartidors, 999, 1000, zones 100-700, 10 i 3000 (96/51). La 2000 nomes al pas Sin inf. La resta (NOM) nomes es llegeix, perque el pas Sin inf. sapiga on son i no toqui els pickups.
const cat=l=>{const n=+(nm(l).match(/^[RZL](\d+)/)||[])[1];if(n===10||n===3000)return 'NAU';if(/^R\d/.test(nm(l)))return 'R';if(n===1000)return 'Z1000';if(n===2000)return 'Z2000';if(n===999)return 'ARR';if(n>=100&&n<=700&&n%100===0)return STORE.test(ttl(l).toUpperCase())?'ALT':'ARR';return 'NOM';};
const pre=l=>nm(l).split('[')[0];
const key=l=>{const all=lis().filter(x=>pre(x)===pre(l)&&ttl(x)===ttl(l));return {pre:pre(l),t:ttl(l),k:all.indexOf(l),n:nm(l)};};
const fl0=K=>{const all=lis().filter(x=>pre(x)===K.pre&&ttl(x)===K.t);return all[K.k]||all[0];};
const fl=async K=>{let l=fl0(K);if(l)return l;
S.step='refresc llista fulles';await S.prep();l=fl0(K);if(l)return l;await sl(3000);return fl0(K);};
const hoja=()=>(document.body.innerText.match(/Hoja de reparto: ?(\d+)/)||[])[1];
async function openLi(l){const h0=hoja();l.click();for(let t=0;t<40;t++){await sl(600);
const h=hoja(),m=(document.body.innerText.match(/Env\u00edos: ?(\d+)/)||[])[1],n=rows().length;if(h&&h!==h0&&m!==undefined&&+m===n){await sl(500);return n>0;}}return false;}
const toast=()=>[...document.querySelectorAll('[class*=toast]')].map(x=>x.innerText).join('|');
async function wt(){for(let t=0;t<15&&document.querySelectorAll('.toast').length;t++)await sl(400);}
async function sel(r){jQuery(r.cells[3]).trigger('click');await sl(1000);}
const btn=re=>[...document.querySelectorAll('button')].find(b=>b.offsetParent&&re.test(b.innerText));
const rw=async e=>{for(let t=0;t<10;t++){const r=row(e);if(r)return r;await sl(800);}return null;};
async function assign(e,rep){const r=await rw(e);if(!r)return 'NO TROBAT';if(S.dry)return 'OK';await wt();await sel(r);
const i=document.getElementById('nr-asigrep');i.focus();i.value=rep;jQuery(i).trigger(jQuery.Event('keyup',{keyCode:48,which:48})).trigger('change');await sl(300);jQuery(i.parentElement.querySelector('.input-group-addon')).trigger('click');await sl(2500);if(/correctamente/.test(toast()))return 'OK';for(let t=0;t<3;t++){const f=await fitxa(e);if(f&&new RegExp('Zona '+rep+'(\\D|$)').test(f.z))return 'OK';await sl(1500);}return 'ERR';}
const modal=()=>!!document.getElementById('ni-incidenceType')?.offsetParent;
const dmy=d=>z(d.getDate())+'/'+z(d.getMonth()+1)+'/'+d.getFullYear();
// Festius sense repartiment (nacionals + Catalunya). Afegir-hi els locals de La Seu quan es coneguin.
const FESTIUS=new Set(['08/12/2026','25/12/2026','26/12/2026','01/01/2027','06/01/2027','26/03/2027','29/03/2027','01/05/2027','24/06/2027','15/08/2027','11/09/2027','12/10/2027','01/11/2027','06/12/2027','08/12/2027','25/12/2027','26/12/2027']);
const nextWD=()=>{const d=new Date();do d.setDate(d.getDate()+1);while(d.getDay()===0||d.getDay()===6||FESTIUS.has(dmy(d)));return dmy(d);};
async function psol(sol,dt){const v=window.my&&my.vmincidence;let req=false;for(let t=0;t<8;t++){req=!!(v&&v.requiresProvidedSolution&&v.requiresProvidedSolution())||!!document.getElementById('ni-providedSolution')?.offsetParent;if(req)break;await sl(200);}if(!req)return true;sol=sol||51;const ps=document.getElementById('ni-providedSolution');if(v&&v.providedSolutionId)v.providedSolutionId(sol);if(ps){ps.value=String(sol);jQuery(ps).trigger('change');}await sl(400);if(sol===50){const ds=dt||nextWD();const di=document.getElementById('ni-providedDeliveryDate');try{const pk=jQuery('#providedDeliveryDate').data('DateTimePicker');if(pk&&window.moment)pk.date(moment(ds,'DD/MM/YYYY'));}catch(e){}if(di){di.value=ds;jQuery(di).trigger('change');}await sl(300);if(!di||di.value!==ds)return false;}return v&&v.providedSolutionId?v.providedSolutionId()===sol:true;}
async function grab(e,code,obs,inc,sol,dt){const r=await rw(e);if(!r)return 'NO TROBAT';if(inc&&espB(e,r.cells[20].innerText))return 'PARCIAL';if(S.dry)return 'OK';await sel(r);
const a=[...document.querySelectorAll('a')].find(a=>/^\s*Incidencias\s*$/.test(a.innerText));if(!a)return 'NO MENU';a.click();for(let t=0;t<35&&!modal();t++)await sl(400);if(!modal())return 'NO MODAL';await sl(400);
const ci=document.getElementById('chkIncidence'),cs=document.getElementById('chkSolution');if(ci.checked!==inc){ci.click();await sl(400);}if(cs.checked!==!inc){cs.click();await sl(400);}const s=document.getElementById('ni-incidenceType');
const o=[...s.options].find(o=>code instanceof RegExp?code.test(o.text):o.text.startsWith(code));if(!o){btn(/Cancelar/)?.click();await sl(800);return 'NO PERMES';}s.value=o.value;jQuery(s).trigger('change');await sl(300);if(inc&&/^I - (96|81) -/.test(o.text.trim())&&!await psol(sol,dt)){btn(/Cancelar/)?.click();await sl(800);return 'NO SOLUCIO';}
const io=document.getElementById('ni-observations');io.value=obs||'';jQuery(io).trigger('input').trigger('change');
const gb=btn(/Guardar/);if(!gb){btn(/Cancelar/)?.click();await sl(800);return 'NO GUARDAR';}gb.click();for(let t=0;t<15&&modal();t++)await sl(500);await sl(1200);if(modal()){btn(/Cancelar/)?.click();await sl(800);return 'ERR';}return 'OK';}
async function elim(e){const r=await rw(e);if(!r)return 'NO TROBAT';if(S.dry)return 'OK';await wt();await sel(r);
const oc=window.confirm;window.confirm=()=>true;
const a=[...document.querySelectorAll('a')].find(a=>/^\s*Eliminar de reparto\s*$/.test(a.innerText));if(!a){window.confirm=oc;return 'NO MENU';}a.click();await sl(2500);window.confirm=oc;return /eliminad/i.test(toast())?'OK':'ERR';}
const tt=()=>{const t=document.body.innerText;
const i=t.lastIndexOf('Seguimiento');return i<0?'':t.slice(i).split('Condiciones Generales')[0];};
function parse(x){const L=x.split('\n').map(s=>s.trim()).filter(Boolean),ev=[];for(let i=0;i<L.length;i++){const k=L[i].replace(/^[^A-Z]+/,''),d=L[i+1]||'',y=L[i+3]||'';if(!/^\d\d\/\d\d\/\d{4}/.test(d))continue;if(k==='INCIDENCIA')ev.push({t:'I',d,x:y});else if(k==='SOLUCION')ev.push({t:'S',d,x:y});else if(k==='ENTREGA'||(k==='ESTADO'&&/DEVUELTA AL CLIENTE|^ENTREGADO/.test(y)))ev.push({t:'E',d,x:y});else if(k==='ESTADO'&&/^EN DEVOLUCI/.test(y))ev.push({t:'D',d,x:y});else if(k==='ESTADO'&&/^EN REPARTO/.test(y))ev.push({t:'P',d,x:y});else if(k==='ESTADO'&&/^EN DELEGACI[O\u00d3]N DESTINO/.test(y))ev.push({t:'A',d,x:y});}return ev;}
async function trk(e){const r=await rw(e);if(!r)return null;
const b0=tt();jQuery(r.cells[3]).trigger('click');let x='';for(let k=0;k<25;k++){await sl(300);x=tt();if(x&&x!==b0&&/Tracking/.test(x)&&/\d\d\/\d\d\/\d{4}/.test(x))break;if(k===6&&!x){[...document.querySelectorAll('button,a')].find(b=>/Ver Tracking/.test(b.innerText))?.click();await sl(1500);jQuery(r.cells[3]).trigger('click');}}if(!x||x===b0)return trkF(e);await sl(250);
return llegit(e,tt());}
// v1.50 (cas 1404573749): si el seguiment no surt a la pantalla, es llegeix de la fitxa de l'enviament. Si tampoc es pot, i93 no posa res a cegues i surt a "A revisar".
async function trkF(e){const f=await fitxa(e);if(f&&f.raw)return llegit(e,f.raw);S.nt.add(e);add('exc',e+' sense tracking');return null;}
function llegit(e,raw){if(TANCD(raw)){addCd(e);return null;}
const pe=parse(raw);S.ev[e]=pe;if(devS(pe))addDev(e);return pe;}
const stt=ev=>{const is=ev.filter(x=>x.t==='I'||x.t==='S'),l=is[is.length-1],kp=ev.filter(x=>x.t==='P').map(x=>tk(x.d)).sort().pop()||'';return {incT:ev.some(x=>x.t==='I'&&x.d.startsWith(T)&&tk(x.d)>=kp),last:l,del:ev.some(x=>x.t==='E'&&!/DEVUELTA/.test(x.x)),dev:ev.some(x=>x.t==='D'||/DEVUELTA AL CLIENTE/.test(x.x)),s51:ev.some(x=>x.t==='S'&&/PASARAN A RECOGER|RECOGERAN EN AGENCIA/.test(x.x))};};
const add=(k,v)=>{if(!R[k].includes(v))R[k].push(v);};
const EDS=/ENTREGA DIA SIGUIENTE|EN RUTA|ENTREGAR HOY/i,tk=d=>ymd(d)+String(d).slice(11,19);
const sosp=ev=>{const s0=ev.find(v=>v.t==='S'&&EDS.test(v.x));if(!s0)return null;const k0=tk(s0.d);if(ev.some(v=>v.t==='P'&&tk(v.d)>=k0))return null;const ds=new Set(ev.filter(v=>v.t==='I'&&tk(v.d)>=k0).map(v=>ymd(v.d)));return ds.size>=2?{n:ds.size,d0:s0.d.slice(0,5)}:null;};
const dn=e=>S.done.add(e);
const R1000=/^(AUSENTE|CAUSA DE FUERZA MAYOR|PUNTO ENTREGA NO DISPONIBLE|FACILITADA SOLUCION.*|ENTREGA EN MAX.*|NO TIENE DINERO|RETORNO NO PREPARADO)$/,R2000=/^(NO ACEPTA|FALTAN DATOS|DIRECCI[O\u00d3]N INCORRECTA)/,STORE=/LOC-|MAGATZEM|RACO|ALMACENADO/;
const PARC=/FALTA[N]? BULTOS|ENTREGA PARCIAL/i,DET=/DETERIORAD/,NOTOUCH=/(^|\D)(707070|808080|818181|828282|838383|848484|858585)(\D|$)/,PS=/PARCEL ?SHOP/i;
// v1.38: un cop posada la REA (S-51 / I-96 Recoge en agencia, p.ex. AGOTADOS INTENTOS) l'enviament no s'incidenta mes ni va a la 1000, encara que surti com a Sin inf. (cas 1386136290: era a l'estanteria 828282 i el pas Sin inf. el va portar a la Z1000 amb I-93 el 03/12 i el 04/12)
const REAX=/PASARAN A RECOGER|RECOGE(RAN)? EN AGENCIA|AGOTADOS INTENTOS/i;
const reaP=ev=>{const sl=(ev||[]).filter(v=>v.t==='S');const l=sl[sl.length-1];return !!l&&REAX.test(l.x);};
const nd=s=>!!(s.last&&s.last.t==='S'&&!/PASARAN A RECOGER|RECOGERAN EN AGENCIA/.test(s.last.x));
// v1.49: AUSENTE derivat a un ParcelShop (casos 1398271019 i 1397004026): ja te solucio, no s'hi posa S-51/I-96 agotados intentos; nomes va a la 1000. Deixa de comptar si despres hi ha un altre intent fallit o una solucio diferent.
const derPS=ev=>{const l=(ev||[]).map((v,i)=>[v,i]).filter(([v])=>v.t==='S'||(v.t==='I'&&ATT.test(v.x))).sort((a,b)=>tk(a[0].d).localeCompare(tk(b[0].d))||a[1]-b[1]).pop();return !!l&&l[0].t==='S'&&/DERIVADA A PARCEL ?SHOP/i.test(l[0].x);};
// v1.49 (decisio 29/12/2026): devolucio sol.licitada: s'incidenta (si no te incidencia del dia), va a la 1000 i surt al seu apartat del correu. Compta l'ultima solucio.
const DEVX=/DEVOLUCION A ORIGEN|SOLICITA(R|N)? (LA )?DEVOLUCI|SOLICITUD DE DEVOLUCI/i;
const devS=ev=>{const l=(ev||[]).filter(v=>v.t==='S'&&!DIFN.test(v.x)).map((v,i)=>[v,i]).sort((a,b)=>tk(a[0].d).localeCompare(tk(b[0].d))||a[1]-b[1]).pop();return !!l&&DEVX.test(l[0].x)&&!ev.some(v=>v.t==='D'||v.t==='E');};
const addDev=(e,sh)=>{S.dv.add(e);if(!R.dsol.some(v=>v.startsWith(e+' ')))add('dsol',e+' devolucio sol.licitada '+(sh||(S.wh[e]&&S.wh[e].sh)||''));};
const addCd=(e,sh)=>{S.cd.add(e);if(!R.tancD.some(v=>v.startsWith(e+' ')))add('tancD',e+' CERRADO DEFINITIVO '+(sh||(S.wh[e]&&S.wh[e].sh)||''));dn(e);};
// v1.40 recuperada (cas 1382231350): ultim ESTADO = CERRADO DEFINITIVO -> no s'hi anota ni es mou res; nomes surt al correu.
const TANCD=raw=>{const L=String(raw||'').split('\n').map(s=>s.trim()).filter(Boolean);let u='',k='';for(let i=0;i<L.length-3;i++)if(L[i].replace(/^[^A-Z]+/,'')==='ESTADO'&&/^\d\d\/\d\d\/\d{4}/.test(L[i+1])&&tk(L[i+1])>=k){k=tk(L[i+1]);u=L[i+3];}return /^CERRADO DEFINITIVO/.test(u);};
// Ja te una incidencia d'avui posterior a l'ultim EN REPARTO (cas 1403905458): no se n'hi posa cap mes.
const jaInc=ev=>{const kp=ev.filter(v=>v.t==='P').map(v=>tk(v.d)).sort().pop()||'';return ev.some(v=>v.t==='I'&&v.d.startsWith(T)&&tk(v.d)>=kp&&!TRANS.test(v.x)&&!FT.test(v.x));};
const FT=/FALTA DE TIEMPO/i,TRANS=/RETRASO EN RUTA/i;
const lastFT=ev=>{const i=ev.filter(v=>v.t==='I').pop();return !!i&&FT.test(i.x);};
// v1.39 (09/12/2026): el tancament ja NO assigna res a la 2000. El que abans hi anava (NO ACEPTA, FALTAN DATOS, DIRECCION INCORRECTA, DETERIORADO...) va a la 1000 i surt a la llista "Per emmagatzemar a ma a la 2000"; l'equip ho emmagatzema a la 2000 a ma. A la Z1000 es queden on son, sense incidencia nova. El que ja es a la 2000 no es toca.
// v1.48 (24/12/2026): ENTREGA DIFERIDA amb data futura (casos 1400784328 i 1402510661): no s'incidenta ni es posa S-51/I-96 fins al dia acordat. La FPE de l'Atlas no canvia, la data nomes surt al seguiment.
// Compta l'ultima diferida; la CAUSA DE FUERZA MAYOR posada despres no l'anul.la, una solucio diferent posterior o un EN REPARTO posterior si.
const DIFX=/Nueva fecha de entrega: *(\d\d\/\d\d\/\d{4})/i,DIFN=/NUEVOS DATOS|SOLUCIONADA POR EL SISTEMA/i;
const difD=ev=>{let r='';(ev||[]).map((v,i)=>[v,i]).sort((a,b)=>tk(a[0].d).localeCompare(tk(b[0].d))||a[1]-b[1]).forEach(([v])=>{if(v.t==='S'){const m=v.x.match(DIFX);if(m)r=m[1];else if(!DIFN.test(v.x))r='';}else if(v.t==='P'||v.t==='E'||v.t==='D')r='';});return r;};
const difF=ev=>{const d=difD(ev);return d&&ymd(d)>TT?d:'';};
const addDif=(e,sh,d)=>{if(!R.dif.some(v=>v.startsWith(e+' ')))add('dif',e+' entrega acordada '+d+' '+sh);dn(e);};
async function to2(e,sh){if(!R.m2000.some(v=>v.startsWith(e+' ')))add('m2000',e+' '+sh);if(sh==='Z1000'){dn(e);return;}return to(e,'1000',sh);}
async function to(e,rep,sh,fc){if(S.cd.has(e))return;if(!fc&&rep==='1000'&&(S.ev[e]?reaP(S.ev[e]):REAX.test(S.sol[e]||''))){if(!R.reaP.some(v=>v.startsWith(e+' ')))add('reaP',e+' '+sh+' (REA, no mogut a 1000)');dn(e);return;}const a=await assign(e,rep);if(a==='OK'){add(rep==='1000'?'a1000':'a2000',e);dn(e);S.mv&&S.mv.add(e);}else add('err',e+' ->'+rep+' '+a+' '+sh);}
const pc=(g,e,sh)=>{if(g!=='PARCIAL')return false;addEsp(e,sh);dn(e);return true;};
const isParc=(x,ev)=>PARC.test(x.inc||'')||(ev||[]).some(v=>PARC.test(v.x));
// v1.45 (22/12/2026): FALTAN BULTOS o ENTREGA PARCIAL no s'incidenta, sigui del dia que sigui, fins que arribin tots els bultos o l'origen autoritzi la parcial / doni una solucio nova.
// Deixa d'esperar si despres hi ha una solucio (excepte si diu que no autoritzen la parcial o que s'esperi) o una arribada nova a la delegacio (sense un altre FALTAN BULTOS posterior).
const NOAUT=/NO (SE )?(AUTORIZA|ACEPTA|ENTREGAR)[^{]*(PARCIAL|INCOMPLET)|ESPERAR[^{]*(BULTO|COMPLET)|HASTA[^{]*(TODOS|COMPLET)/i;
const ultP=ev=>(ev||[]).filter(v=>v.t!=='S'&&PARC.test(v.x)).sort((a,b)=>tk(a.d)<tk(b.d)?-1:1).pop();
const espEv=ev=>{const p=ultP(ev);return !!p&&!ev.some(v=>tk(v.d)>tk(p.d)&&((v.t==='S'&&!NOAUT.test(v.x))||v.t==='A'));};
const espB=(e,inc)=>S.ev[e]?espEv(S.ev[e]):PARC.test(inc||'');
// Anota l'enviament un sol cop: entrega parcial -> 'parc'; falten bultos -> 'exc' (A revisar) amb els bultos i els dies d'espera
const addEsp=(e,sh,dc)=>{if([...R.parc,...R.exc].some(v=>v.startsWith(e+' ')))return;const p=ultP(S.ev[e]);if(p&&/ENTREGA PARCIAL/i.test(p.x)||(S.ev[e]||[]).some(v=>v.t==='E'))return add('parc',e+' '+sh);const d=p?p.d:(String(dc||'').match(/\d\d\/\d\d\/\d{4}/)||[''])[0],b=p&&(p.x.match(/\[[\d, ]+\]/)||[''])[0];add('exc',e+' FALTEN BULTOS'+(b?' '+b:'')+(d?' des del '+d.slice(0,5)+' ('+dies(d)+' d)':'')+': no incidentat, reclamar a origen '+sh);};
// v1.26: enviaments d'altres agencies (Dst no 909) surten a desti el mateix dia: no s'incidenten, no van a la 1000 i s'eliminen de la Z999/Z1000 sense informar-ne
async function elimMc(sh){const q=(S.mcq||[]).splice(0);for(const e of q){S.step=sh+' treu Dst no 909 '+e;const r=await elim(e);if(r==='OK')add('elimMc',e+' '+sh);else add('malc',e+' no eliminat ('+r+') '+sh);}}
async function elimDel(x,sh){const ev=await trk(x.e);if(!ev)return;if(isParc(x,ev)){add('parc',x.e+' parcial '+sh);return to(x.e,'1000',sh);}const r=await elim(x.e);if(r==='OK'){add('elim',x.e+' '+sh);dn(x.e);}else add('err',x.e+' eliminar '+r+' '+sh);}
async function i93(e,obs,sh,rep){if(S.cd.has(e))return false;if(!S.ev[e]&&(!S.sb||S.sb.has(e)||S.ia.has(e)||DIFX.test(S.sol[e]||'')||REAX.test(S.sol[e]||'')))await trk(e);if(S.cd.has(e))return false;if(!S.ev[e]&&S.nt.has(e)){add('exc',e+' no incidentat: no s ha pogut llegir el seguiment, revisar a ma '+sh);return false;}{const d=difF(S.ev[e]);if(d){if(rep&&/^R\d/.test(sh))await to(e,'1000',sh);addDif(e,sh,d);return false;}}if(S.ev[e]&&espEv(S.ev[e])){addEsp(e,sh);if(rep)await to(e,'1000',sh);else dn(e);return false;}if(S.ev[e]?reaP(S.ev[e]):REAX.test(S.sol[e]||'')){add('reaP',e+' '+sh+' (REA, no incidentat ni mogut)');dn(e);return false;}if(!/^Sin inf/.test(sh)&&S.ev[e]&&jaInc(S.ev[e])){if(rep)await to(e,'1000',sh);else dn(e);return true;}const g=await grab(e,'I - 93 -',obs,true);if(pc(g,e,sh))return false;if(g!=='OK'){add(g==='NO PERMES'?'exc':'err',e+' I93 '+(g==='NO PERMES'?'no permesa (entregat?)':g)+' '+sh);return false;}add('i93',e);dn(e);if(rep)await to(e,'1000',sh);return true;}
async function s51(e,obs,sh){const g=await grab(e,'S - 51 -',obs,false);if(g==='NO PERMES'){const ev=S.ev[e]||await trk(e);if(ev&&stt(ev).s51){add('s51',e+' (ja tenia REA)');dn(e);return;}}if(g==='OK'){add('s51',e);dn(e);}else add(g==='NO PERMES'?'exc':'err',e+' S51 '+(g==='NO PERMES'?'no permesa':g)+' '+sh);}
// v1.49 (cas 1403388203): S-51 nomes amb AUSENTE en 2 dies diferents o mes, a tots els serveis. Si son del mateix dia, torna a la 1000 (amb I-93 si avui encara no te incidencia).
async function aus2(x,sh){const ev=S.ev[x.e]||await trk(x.e);if(!ev)return;const d=difF(ev);if(d){await to(x.e,'1000',sh);return addDif(x.e,sh,d);}if(derPS(ev))return to(x.e,'1000',sh);const ds=[...new Set(ev.filter(v=>v.t==='I'&&/^AUSENTE/.test(v.x)).map(v=>v.d.slice(0,10)))];if(ds.length<2){add('exp2',x.e+(EXPR(x)?' '+(x.hr==='0'?'10:30':'14h'):'')+' ausentes nomes el '+(ds[0]||'?').slice(0,5)+': sense S-51, a 1000 '+sh);if(!jaInc(ev)&&ymd(x.f)<=TT)return i93(x.e,S.mot,sh,true);return to(x.e,'1000',sh);}return s51(x.e,OBS2,sh);}
// v1.49: devolucio sol.licitada
async function devI(x,sh){const ev=S.ev[x.e]||await trk(x.e);if(!ev)return;const y=ymd(x.f),s=stt(ev);if(s.del){add('exc',x.e+' entregat i encara a '+sh);return;}if(!jaInc(ev)&&(/^R\d/.test(sh)||y===TT||(y<TT&&nd(s))))return i93(x.e,S.mot,sh,true);return to(x.e,'1000',sh);}
async function eco(x,sh,mv){{const ev=S.ev[x.e]||await trk(x.e),d=difF(ev);if(d){if(mv)await to(x.e,'1000',sh);return addDif(x.e,sh,d);}}let g=await grab(x.e,'S - 51 -',OBSE,false);if(g==='NO PERMES'){const a=await grab(x.e,'I - 96 -',OBSE,true,51);g=a==='OK'?'OK':'I96 '+a;}if(g==='OK'){add('eco',x.e+' '+sh);dn(x.e);if(mv)await to(x.e,'1000',sh);}else add(g==='NO PERMES'?'exc':'err',x.e+' Economy S51 '+g+' '+sh);}
async function inc93(x,obs,sh,rep){const y=ymd(x.f);if(!y||y>TT){add('fut',x.e+' '+sh);return false;}if(y<TT){const ev=await trk(x.e);if(!ev)return false;if(espEv(ev)){addEsp(x.e,sh);if(rep)await to(x.e,'1000',sh);else dn(x.e);return false;}
const s=stt(ev);if(s.del&&!isParc(x,ev)){add('exc',x.e+' entregat i encara a '+sh);return false;}if(s.incT)return false;if(difF(ev))return i93(x.e,obs,sh,rep);if(!nd(s)&&ymd(difD(ev))!==TT){add('pas',x.e+' FPE '+x.f.slice(0,5)+' '+sh);return false;}}return i93(x.e,obs,sh,rep);}
async function det(x,sh){const y=ymd(x.f);if(!y||y>TT){add('exc',x.e+' DETERIORADO FPE futura: a 1000 (emmagatzemar a ma a la 2000) '+sh);return to2(x.e,sh);}const g=await grab(x.e,/NO ACEPTA EXPEDICI/i,'',true);if(pc(g,x.e,sh))return;if(g!=='OK'){add(g==='NO PERMES'?'exc':'err',x.e+' NO ACEPTA '+g+' '+sh);return;}add('det',x.e);await to2(x.e,sh);}
async function rea(e,sh){const g=await grab(e,'I - 96 -','',true,51);if(pc(g,e,sh))return;if(g==='OK'){add('rea',e);dn(e);}else add(g==='NO PERMES'?'exc':'err',e+' I96 REA '+g+' '+sh);}
async function fxt(e,obs,sh,rep){const g=await grab(e,'I - 93 -',obs,true);if(pc(g,e,sh))return;if(g==='OK'){add('ft',e);dn(e);}else add(g==='NO PERMES'?'exc':'err',e+' FALTA DE TIEMPO->I93 '+g+' '+sh);if(rep)await to(e,'1000',sh);}
async function incR(x,obs,sh){const y=ymd(x.f);if(y&&y<TT){const ev=await trk(x.e);if(!ev){if(!S.cd.has(x.e))add('exc',x.e+' FPE passada sense tracking, no tocat '+sh);return;}if(espEv(ev)){addEsp(x.e,sh);return to(x.e,'1000',sh);}const s=stt(ev);if(s.del&&!isParc(x,ev)){add('exc',x.e+' entregat i encara a '+sh);return;}if(s.incT)return to(x.e,'1000',sh);}return i93(x.e,obs,sh,true);}
const PSH=x=>x.hr==='19'||PS.test(x.hr||'');
async function qSin(){const tk=document.querySelector('input[name=__RequestVerificationToken]');if(!tk)throw new Error('sense token Atlas');const p=new URLSearchParams({entOrdinaria:true,fhasta:'',fdesde:'',fpedesde:T,fpehasta:T,entDomiciliaria:true,entCampanas:true,entGrandesSuperficies:true,Cliente:'',destino:'909',Repartidor:'',prodPropio:'',resumen:false,detalle:true,agrupar:3,informe:5,Zona0:true,Zona1:true,Zona2:true,SinAtributos:'',fechavista:'',codred:'',columnas:'9',itemsResultManagementZzDetalle:'',itemsResultManagementZzResumen:'',PSEnVuelo:true,__RequestVerificationToken:tk.value});const r=await fetch('/ManagementZz/GetInformesManagementZ',{method:'POST',body:p.toString(),headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest'}});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(typeof j==='string')throw new Error(j.slice(0,80));return j.ManagmentZzDetalle||[];}
// v1.49 (decisio 29/12/2026, cas 1403534486): a la 2000 amb FPE d'avui i sense cap incidencia -> I-93 i es queda a la 2000. null = no es a la 2000.
async function inc2(e,d,o){const f=await fitxa(e);if(!f||!/Zona 2000(\D|$)/.test(f.z))return null;S.sol[e]=f.sol;if(f.td){addCd(e,'Z2000');return true;}if(String(d.incidencia||'').trim())return false;const l=lis().find(x=>/^Z2000\[/.test(nm(x)));if(!row(e)&&!(l&&await openLi(l)&&row(e))){add('err',e+' FPE avui sense incidencia: no l he trobat a la fulla 2000');return false;}S.step='Sin inf. Z2000 '+e;if(!await i93(e,o.motiuZ,'Sin inf. Z2000',false))return false;add('sinfOk',e+' Z2000 (es queda a la 2000)'+(S.dry?' (simulacio)':''));return true;}
async function sinInf(o){const L=await qSin();if(!L.length)return;const fet=new Set(),espS=new Set();
for(const d of L){const e=String(d.codexp),w=S.wh[e];if(REAX.test(String(d.solucion||''))){add('reaP',e+' Sin inf. (REA: '+String(d.solucion).slice(0,30)+')');fet.add(e);continue;}if(S.ev[e]?espEv(S.ev[e]):PARC.test(String(d.incidencia||''))&&(!d.solucion||NOAUT.test(d.solucion))){addEsp(e,w?w.sh:'(no vist a cap fulla)');fet.add(e);espS.add(e);continue;}if(!(w&&w.pk)){const z=await inc2(e,d,o);if(z!==null){if(z)fet.add(e);continue;}}if(!w||!w.K||w.pk||w.del||w.inc||S.mv.has(e)||!['R','ARR','Z1000','ALT','NOM'].includes(w.g)||w.rng!==T+'-'+T)continue;if(await prest(e,'Sin inf.')){continue;}
S.step='Sin inf. '+e;const l=await fl(w.K);if(!l)continue;if(!row(e)&&!await openLi(l))continue;if(!row(e))continue;
const mv=w.g!=='NOM'&&!(w.g==='ALT'&&STORE.test(String(w.K.t).toUpperCase()));if(await i93(e,o.motiuZ,'Sin inf. '+w.sh,mv)){fet.add(e);add('sinfOk',e+' '+w.sh+(S.dry?' (simulacio)':''));}}
let F2=L.filter(d=>!fet.has(String(d.codexp)));
// v1.30: Sin inf. que no son a cap fulla (llegits a l'arribada pero sense assignar): s'afegeixen a la Z1000 (Asignar expedicion + Enter) i es posa la I-93
const nv=F2.filter(d=>!fet.has(String(d.codexp))&&!S.wh[String(d.codexp)]&&!REAX.test(String(d.solucion||'')));if(nv.length){const lz=lis().find(x=>/^Z1000\[/.test(nm(x)));if(!lz)add('err','Sin inf.: no trobo la fulla Z1000');else{let ob=false;for(const d of nv){const e=String(d.codexp);if(await prest(e,'Sin inf.'))continue;S.step='Sin inf. a Z1000 '+e;if(S.dry){fet.add(e);add('sinfOk',e+' no vist -> Z1000 + I-93 (simulacio)');continue;}if(!row(e)){if(!ob){await openLi(lz);ob=true;}const inp=document.getElementById('expeditionInputAsigExpedition');if(!inp){add('err',e+' Sin inf.: no hi ha Asignar expedicion');continue;}inp.value=e;jQuery(inp).trigger(jQuery.Event('keyup',{keyCode:13,which:13}));for(let t=0;t<25&&!row(e);t++)await sl(600);}if(!row(e)){add('err',e+' Sin inf.: no s ha pogut afegir a la Z1000');continue;}await sl(500);if(await i93(e,o.motiuZ,'Sin inf. Z1000',false)){fet.add(e);add('sinfOk',e+' no vist -> Z1000 + I-93');}}}F2=L.filter(d=>!fet.has(String(d.codexp)));}
if(fet.size&&!S.dry){await sl(2000);try{F2=(await qSin()).filter(d=>!espS.has(String(d.codexp)));}catch(err){}}
F2=F2.filter(d=>!R.dif.some(v=>v.startsWith(String(d.codexp)+' ')));
for(const d of F2){const e=String(d.codexp),w=S.wh[e];add('sinf',e+(String(d.horario)==='19'?' PARCEL SHOP':'')+' estat '+d.codestado+' - '+(w?w.sh+(w.inc?' ('+w.inc+')':''):'no vist a cap fulla del tancament')+(d.incidencia?' - ult. inc. '+String(d.incidencia).slice(0,30):''));}}
// v1.46 (23/12/2026): abans d'incidentar o moure res es mira on es ARA l'enviament (fitxa de l'Atlas), perque a la fulla del repartidor en queda una copia encara que ja s'hagi emmagatzemat.
// Si ja es a la 2000 o a una estanteria (70, 80-85) no s'incidenta ni es mou, vingui de la fulla que vingui (R avui i anteriors, 999, altres i pas Sin inf.). Casos 1400344072 (2000 -> 1000) i 1399727813 (838383 -> 1000).
// La mateixa lectura dona l'ultima solucio: si es REA no va a la 1000. Si la fitxa no es pot llegir, es continua com sempre i s'avisa a "A revisar".
async function fitxa(e){for(let t=0;t<2;t++){try{const r=await fetch('/Shipping/?id='+e,{credentials:'include'});if(r.ok){const h=await r.text(),m=h.match(/"reparto":"([^"]*)"/);if(m&&h.includes(e)){const EV=[...h.matchAll(/"fecha":"\\\/Date\((\d+)\)\\\/","tipo":"([A-Z]+)","plaza":-?\d+,"evento":"([^"]*)"/g)].map((v,i)=>({k:+v[1],i,t:v[2],x:v[3]})).sort((a,b)=>a.k-b.k||a.i-b.i),ul=EV.filter(v=>v.t==='SOLUCION'||v.t==='INCIDENCIA').pop(),us=EV.filter(v=>v.t==='SOLUCION'&&!DIFN.test(v.x)).pop(),ue=EV.filter(v=>v.t==='ESTADO').pop();const so=[...h.matchAll(/"fecha":"\\\/Date\((\d+)\)\\\/","tipo":"SOLUCION","plaza":-?\d+,"evento":"([^"]*)"/g)].sort((a,b)=>a[1]-b[1]).pop();const zz=v=>new Date(v.k).toISOString(),fo=EV.filter(v=>v.t==='ESTADO'&&/^EN DEVOLUCI|DEVUELT[AO]|^ENTREGADO -/.test(v.x)).pop(),pr=EV.filter(v=>v.t==='ESTADO'&&/^ALMACENADO|^EN REPARTO|^RECEPCIONADO|^ENTREGADO EN PARCEL|^EN DELEGACION/.test(v.x)).pop();return {fora:!!fo&&(!pr||fo.k>pr.k)?fo.x.replace(/ -.*/,''):'',raw:EV.map(v=>[v.t,zz(v).slice(8,10)+'/'+zz(v).slice(5,7)+'/'+zz(v).slice(0,4)+' '+zz(v).slice(11,19),'909',v.x].join('\n')).join('\n'),z:m[1],sol:so?so[2]:'',ag:!!ul&&ul.t==='SOLUCION'&&/AGOTADOS INTENTOS/i.test(ul.x),dv:!!us&&DEVX.test(us.x)&&!EV.some(v=>/^EN DEVOLUCI|DEVUELTA AL CLIENTE|^ENTREGADO/.test(v.x)),td:!!ue&&/^CERRADO DEFINITIVO/.test(ue.x),fi:EV.some(v=>v.t==='ENTREGA'||/^EN DEVOLUCI|DEVUELTA AL CLIENTE|^ENTREGADO/.test(v.x)),ia:EV.some(v=>v.t==='INCIDENCIA'&&new Date(v.k).toISOString().slice(0,10).replace(/-/g,'')===TT)};}}}catch(err){}await sl(800);}return null;}
async function prest(e,sh){const f=await fitxa(e);if(!f){add('exc',e+' no s ha pogut comprovar on es ara '+sh);return false;}S.sol[e]=f.sol;if(f.ia)S.ia.add(e);if(f.ag)S.agt.add(e);if(f.td&&!NOTOUCH.test(f.z)){addCd(e,sh);return true;}const zn=(f.z.match(/Zona (\d+)/)||[])[1]||'';if(zn!=='2000'&&!NOTOUCH.test(f.z)){if(f.dv)addDev(e,sh);return false;}if(!R.prest.some(v=>v.startsWith(e+' ')))add('prest',e+' ara es a la '+zn+' - '+sh+' (no tocat)');dn(e);return true;}
// v1.49: fulles 10 i 3000: tot ha de constar entregat o amb la 96/51. El que te una altra incidencia (o ha quedat en una fulla d'un altre dia) nomes s'avisa.
async function chk51(x,sh){if(PARC.test(x.inc))return;S.step=sh+' 96/51 '+x.e;const f=await fitxa(x.e);if(!f||f.fi||f.td||REAX.test(f.sol)||(f.z.match(/Zona (\d+)/)&&!/Zona (10|3000)(\D|$)/.test(f.z)))return;add('n51',x.e+' '+(x.inc||'sense incidencia')+' '+sh);}
const F={
R:async(l,o)=>{const sh=shn(l);for(const x of rI(sh)){if(x.del||S.done.has(x.e))continue;
S.step=sh+' '+x.e;if(await prest(x.e,sh))continue;if(S.dv.has(x.e)){await devI(x,sh);continue;}if(x.inc&&!TRANS.test(x.inc)){if(ECO(x)&&S.agt.has(x.e)){await to(x.e,'1000',sh,true);continue;}}if(FT.test(x.inc)){await fxt(x.e,o.motiuR,sh,true);continue;}if(DET.test(x.inc)){await det(x,sh);continue;}if(R2000.test(x.inc)){await to2(x.e,sh);continue;}if(PARC.test(x.inc)){addEsp(x.e,sh,x.fe);await to(x.e,'1000',sh);continue;}if(!x.inc||TRANS.test(x.inc)){await incR(x,o.motiuR,sh);continue;}if(ECO(x)&&ATT.test(x.inc)&&!derPS(S.ev[x.e]||await trk(x.e))){await eco(x,sh,true);continue;}if(R1000.test(x.inc)){await to(x.e,'1000',sh);continue;}if(x.inc==='AUSENTE SEGUNDA VEZ'){await aus2(x,sh);continue;}add('exc',x.e+' '+x.inc+' '+sh);}await sl(1500);for(const x of rows().map(info))if(!x.del&&!S.done.has(x.e)&&!R.exc.some(s=>s.startsWith(x.e)))add('resR',x.e+' '+(x.inc||'sense incidencia')+' '+sh);},
ARR:async(l,o)=>{const sh=shn(l);for(const x of rI(sh)){if(S.done.has(x.e))continue;
S.step=sh+' '+x.e;
const y=ymd(x.f),le=!!y&&y<=TT;if(x.del){if(/^Z999(\D|$)/.test(sh))await elimDel(x,sh);else if(le)add('exc',x.e+' entregat i encara a '+sh);continue;}if((x.inc||le)&&await prest(x.e,sh))continue;if(S.dv.has(x.e)){await devI(x,sh);continue;}if(PARC.test(x.inc)){addEsp(x.e,sh,x.fe);await to(x.e,'1000',sh);continue;}if(FT.test(x.inc)){await fxt(x.e,o.motiuZ,sh,true);continue;}if(DET.test(x.inc)){await det(x,sh);continue;}if(!x.inc){if(le)await inc93(x,o.motiuZ,sh,true);continue;}if(ECO(x)&&ATT.test(x.inc)&&!derPS(S.ev[x.e]||await trk(x.e)))await eco(x,sh,true);else if(R2000.test(x.inc))await to2(x.e,sh);else if(x.inc==='AUSENTE SEGUNDA VEZ')await aus2(x,sh);else if(R1000.test(x.inc)){if(le){const ev=await trk(x.e);if(!ev)continue;
const s=stt(ev);if(espEv(ev))addEsp(x.e,sh);else if(!s.incT&&(y===TT||nd(s))&&!await i93(x.e,o.motiuZ,sh,false))continue;}await to(x.e,'1000',sh);}else add('exc',x.e+' '+x.inc+' '+sh);}
await elimMc(sh);if(/^Z999(\D|$)/.test(sh)){await sl(1200);for(const x of rows().map(info))if(!x.del&&PSH(x)&&!isPk(x)&&!S.mv.has(x.e)&&!R.ps999.some(s=>s.startsWith(x.e+' ')))add('ps999',x.e+' FPE '+x.f.slice(0,5)+' ('+dies(x.f)+' d) - '+(x.inc||'sense incidencia')+' - '+sh);}},
NAU:async(l,o)=>{const sh=shn(l);for(const x of rI(sh)){if(x.del||S.done.has(x.e))continue;if(FT.test(x.inc)){S.step=sh+' '+x.e;await fxt(x.e,o.motiuZ,sh,true);continue;}if(x.inc){await chk51(x,sh);continue;}if(ymd(x.f)>TT){add('fut',x.e+' '+sh);continue;}S.step=sh+' '+x.e;await rea(x.e,sh);}},
LA:async l=>{const sh=shn(l);for(const x of rows().map(info))if(!x.del&&!isPk(x)&&(!x.dst||x.dst==='909')&&!S.wh[x.e]&&!S.done.has(x.e))await chk51(x,sh);},
NOM:async l=>{rI(shn(l));},
ALT:async(l,o)=>{const sh=shn(l)+' '+ttl(l).slice(0,18);
const mv=!STORE.test(ttl(l).toUpperCase());for(const x of rI(sh)){if(x.del||S.done.has(x.e))continue;
const y=ymd(x.f);if(!y||y>TT)continue;
S.step=sh+' '+x.e;if(await prest(x.e,sh))continue;if(S.dv.has(x.e)){await devI(x,sh);continue;}if(FT.test(x.inc)){await fxt(x.e,o.motiuZ,sh,mv);continue;}if(y<TT&&x.inc)continue;
const ev=await trk(x.e);if(!ev)continue;if(espEv(ev)){addEsp(x.e,sh);dn(x.e);continue;}
const s=stt(ev);if(s.del&&!isParc(x,ev)){add('exc',x.e+' entregat i encara a '+sh);continue;}if(s.incT)continue;if(y<TT&&!nd(s)&&!difF(ev)&&ymd(difD(ev))!==TT){add('pas',x.e+' FPE '+x.f.slice(0,5)+' '+sh);continue;}if(await i93(x.e,o.motiuZ,sh,mv)&&!mv)add('exc',x.e+' I93 posada, no moguda (magatzem) '+sh);}await elimMc(sh);},
REA:async(l,o)=>{const sh=shn(l)+' '+ttl(l).slice(0,18);for(const x of rI(sh)){if(x.del||S.done.has(x.e))continue;if(ymd(x.f)>TT){add('fut',x.e+' '+sh);continue;}S.step=sh+' '+x.e;
const ev=await trk(x.e);if(!ev)continue;if(espEv(ev)){addEsp(x.e,sh);dn(x.e);continue;}
const s=stt(ev);if(s.del){add('exc',x.e+' entregat i encara a '+sh);continue;}const fT=ymd(x.f)===TT;if(s.s51&&!(fT&&!s.incT))continue;if(s.last&&s.last.t==='S'&&!/PASARAN A RECOGER|RECOGERAN EN AGENCIA/.test(s.last.x)&&s.last.d.startsWith(T)){add('exc',x.e+' sol. avui: '+s.last.x.slice(0,40)+' '+sh);continue;}await rea(x.e,sh);}},
// v1.27: fulles R de dies anteriors. Tot enviament no entregat que hi quedi: NO ACEPTA/FALTAN DATOS/DIR. INCORRECTA -> 2000; amb incidencia d'avui -> 1000; sense incidencia d'avui (p.ex. ENTREGA EN MAX 72H, AUSENTE d'un altre dia, solucio de l'origen) -> I-93 + 1000
RA:async(l,o)=>{const sh=shn(l),seen=new Set(Object.keys(S.wh));for(const x of rI(sh)){if(x.del||S.done.has(x.e))continue;if(seen.has(x.e)){add('exc',x.e+' a '+sh+' pero ara es a '+S.wh[x.e].sh+': no tocat');continue;}
S.step='ANT '+sh+' '+x.e;if(await prest(x.e,sh))continue;if(S.dv.has(x.e)){await devI(x,sh);continue;}if(ECO(x)&&S.agt.has(x.e)){await to(x.e,'1000',sh,true);continue;}if(R2000.test(x.inc)){add('rAnt',x.e+' '+x.inc+' '+sh+' -> 1000 (per a la 2000)');await to2(x.e,sh);continue;}if(DET.test(x.inc)){await det(x,sh);continue;}
const ev=await trk(x.e);if(!ev){if(!S.cd.has(x.e))add('exc',x.e+' fulla R anterior sense tracking, no tocat '+sh);continue;}if(espEv(ev)&&!ev.some(v=>v.t==='P'&&ymd(v.d)===TT)){addEsp(x.e,sh);await to(x.e,'1000',sh);continue;}const s=stt(ev);
if(s.del&&!isParc(x,ev)){add('exc',x.e+' entregat i encara a '+sh);continue;}if(s.dev){add('exc',x.e+' en devolucio i encara a '+sh);continue;}
if(ev.some(v=>v.t==='P'&&ymd(v.d)===TT)){add('exc',x.e+' en reparto avui pero surt a fulla anterior '+sh+': no tocat');continue;}
add('rAnt',x.e+' '+(x.inc||'sense incidencia')+' '+sh);if(ECO(x)&&!s.s51&&!derPS(ev)&&ev.some(v=>v.t==='I'&&ATT.test(v.x))){await eco(x,sh,true);continue;}if(s.incT||(ECO(x)&&derPS(ev)&&ymd(x.f)!==TT)){await to(x.e,'1000',sh);continue;}await i93(x.e,o.motiuR,sh,true);}},
// v1.46: la 2000 no es toca ni s'incidenta mai; nomes es llegeix (rI) perque el pas Sin inf. sapiga que hi son.
Z2000:async()=>{for(const x of rI('Z2000'))dn(x.e);},
Z1000:async(l,o)=>{for(const x of rI('Z1000')){const y=ymd(x.f);if(S.done.has(x.e)||!y)continue;if(y>TT||R2000.test(x.inc)||DET.test(x.inc)){S.step='Z1000 '+x.e;const f=await fitxa(x.e);if(f&&f.td){addCd(x.e,'Z1000');continue;}if(f&&f.dv)addDev(x.e,'Z1000');}if(y>TT)continue;
S.step='Z1000 '+x.e;if(R2000.test(x.inc)&&!S.dv.has(x.e)){await to2(x.e,'Z1000');continue;}if(DET.test(x.inc)&&!S.dv.has(x.e)){await det(x,'Z1000');continue;}const ev=await trk(x.e);if(!ev)continue;
const s=stt(ev);if(s.dev){const r=await elim(x.e);r==='OK'?add('elim',x.e):add('err',x.e+' eliminar '+r);continue;}if(espEv(ev)){addEsp(x.e,'Z1000');dn(x.e);continue;}if(s.del&&!isParc(x,ev)){{const r=await elim(x.e);if(r==='OK'){add('elim',x.e+' Z1000');dn(x.e);}else add('err',x.e+' eliminar '+r+' Z1000');}continue;}{const d=difF(ev);if(d){addDif(x.e,'Z1000',d);continue;}}if(S.dv.has(x.e)){if(!s.incT&&(y===TT||nd(s)))await i93(x.e,o.motiuZ,'Z1000',false);else dn(x.e);continue;}if(ECO(x)&&!s.s51&&!derPS(ev)&&ev.some(v=>v.t==='I'&&ATT.test(v.x))){await eco(x,'Z1000',false);continue;}if(FT.test(x.inc)||lastFT(ev)){await fxt(x.e,o.motiuZ,'Z1000',false);continue;}if(s.incT){if(s.last&&s.last.t==='S'&&s.last.d.startsWith(T))add('sol',x.e+': '+s.last.x.replace(/\{[^}]*\}/g,'').replace(/\s+/g,' ').slice(0,70));continue;}if(PS.test(x.inc)||ev.some(v=>PS.test(v.x))){const g=await grab(x.e,'I - 96 -','SACAMOS EN PROXIMO REPARTO',true,50);if(pc(g,x.e,'Z1000'))continue;if(g==='OK'){add('ps',x.e);dn(x.e);}else add(g==='NO PERMES'?'exc':'err',x.e+' I96 ParcelShop '+(g==='NO PERMES'?'no permesa (ja recepcionat al PS?)':g));continue;}if(s.last&&s.last.t==='I'&&R2000.test(s.last.x)){await to2(x.e,'Z1000');continue;}if(y<TT&&!nd(s)&&ymd(difD(ev))!==TT){add('pas',x.e+' FPE '+x.f.slice(0,5)+' Z1000');continue;}const sq=sosp(ev);if(sq)add('sos',x.e+' incidentat '+(sq.n+1)+' dies des de '+sq.d0+' (entrega dia siguiente) sense sortir a reparto: revisar si esta entregat (incidentat igualment)');await i93(x.e,o.motiuZ,'Z1000',false);}await elimMc('Z1000');}};
// v1.35/1.36: espera 0,8 s abans de clicar Si (animacio) i comprova que la finestra es tanca; si s'esborra una fulla buida es torna a passar per les fulles (la llista canvia).
// v1.34: la finestra de confirmacio (SweetAlert) es position:fixed i no te offsetParent: es detecta amb jQuery :visible.
// v1.32: liquidacio automatica de les fulles R d'avui un cop incidentat tot. Nomes fulles tancades pel repartidor (status 1); si encara es oberta (en ruta) o queda algun enviament sense entrega ni incidencia (vol dir que alguna cosa ha fallat), no es liquida i surt al panell. Fulles R amb 0 enviaments: s'esborren (com fa l'Atlas). Finestra de discrepancies (no han fet almacenado): s'accepta i es liquida igualment, i queda anotat.
// v1.50 (29/12/2026): neteja de les estanteries (70, 80-85). Nomes "Eliminar de reparto" si l'entrega al client o la devolucio es POSTERIOR a l'ultima lectura: el paquet ja no hi es. Entregat o recepcionat EN PARCELSHOP es queda (el client encara no l'ha recollit). Pickups i CERRADO DEFINITIVO no es toquen.
async function netEst(){S.step='prep estanteries';await S.prep();for(const K of lis().filter(l=>cnt(l)&&NOTOUCH.test(pre(l))).map(key)){const l=await fl(K);S.step='estanteria '+K.n;if(!l||!await openLi(l)){add('err','no carrega (estanteria) '+K.n);continue;}
const zn=K.pre.replace(/\D/g,''),L=rows().map(info).filter(x=>!isPk(x)).map(x=>x.e),F=[];for(let i=0;i<L.length;i+=4){S.step='estanteria '+K.pre+' '+i+'/'+L.length;(await Promise.all(L.slice(i,i+4).map(fitxa))).forEach((f,j)=>{if(f&&f.fora&&!f.td&&new RegExp('Zona '+zn+'(\\D|$)').test(f.z))F.push([L[i+j],f.fora]);});}
for(const [e,m] of F){S.step='estanteria '+K.pre+' treu '+e;const r=await elim(e);let ok=r==='OK';if(!S.dry){const f=await fitxa(e);ok=f?!new RegExp('Zona '+zn+'(\\D|$)').test(f.z):ok;}if(ok)add('est',e+' '+m+' '+K.pre+(S.dry?' (simulacio)':''));else add('err',e+' estanteria '+K.pre+' no eliminat ('+r+')');}}}
async function liqR(){S.liqV=new Set();for(let p=0;p<3;p++){if(!await liqPass())break;}}
async function liqPass(){let nDel=0;S.step='prep liquidacio';await S.prep();const SS=()=>ko.unwrap(my.vm.sumarySheets)||[];
const ks=lis().filter(l=>cat(l)==='R'&&ttl(l).includes(T)&&!NOTOUCH.test(pre(l))&&!NOTOUCH.test(ttl(l))).map(key);
for(const K of ks){try{const l=await fl(K);if(!l){add('noLiq',K.n+' no trobada');continue;}S.step='liquida '+K.n;
const n0=cnt(l),op=await openLi(l);if(!op&&n0>0){add('noLiq',K.n+' no carrega');continue;}if(!op)await sl(1500);
const sh=shn(l),s=my.vm.sheetSelected&&my.vm.sheetSelected();if(!s){add('noLiq',sh+' sense fulla seleccionada');continue;}
const st=+ko.unwrap(s.Status),cd=String(ko.unwrap(s.SheetCode)),sm=String(ko.unwrap(s.Summary)||'');
if(!nm(l).endsWith(sm)){add('noLiq',sh+' la fulla seleccionada no coincideix ('+sm+')');continue;}
if(st===2||S.liqV.has(cd))continue;S.liqV.add(cd);
const zero=/\[0\]$/.test(sm);
if(!zero){if(st!==1){add('noLiq',sh+' oberta (repartidor encara en ruta?)');continue;}
const pend=rows().map(info).filter(x=>!x.del&&!x.inc);if(pend.length){add('noLiq',sh+' '+pend.length+' sense entregar ni incidencia (alguna cosa ha fallat): '+pend.map(x=>x.e).join(', '));continue;}}
if(S.dry){add('liq',sh+(zero?' buida: s esborraria':'')+' (simulacio)');continue;}
await wt();my.CloseLiquidateSheet('liquidar');
let ok=false,disc=false,why='no ha sortit la confirmacio';for(let t=0;t<50;t++){await sl(500);
if(ko.unwrap(my.vm.showModalSmartCourier)){if(disc){why='discrepancies repetides';break;}disc=true;my.vm.showModalSmartCourier(false);await sl(800);my.ConfirmCloseSheet();continue;}
const box=[...document.querySelectorAll('.sweet-alert,.swal-modal,.swal2-popup')].find(b=>jQuery(b).is(':visible')&&getComputedStyle(b).display!=='none'&&getComputedStyle(b).opacity!=='0');
if(box){const tx=box.innerText||'';const yes=box.querySelector('button.confirm,.swal-button--confirm,.swal2-confirm'),no=box.querySelector('button.cancel,.swal-button--cancel,.swal2-cancel');
if(!tx.includes(cd)){if(no)no.click();why='confirmacio inesperada: '+tx.replace(/\s+/g,' ').slice(0,80);break;}
if(yes){await sl(800);for(let c=0;c<3&&jQuery(box).is(':visible');c++){yes.click();await sl(1500);}ok=!jQuery(box).is(':visible');if(!ok)why='la confirmacio no es tanca';}break;}}
if(!ok){add('noLiq',sh+' '+why);continue;}
let fin=false;for(let t=0;t<40;t++){await sl(500);const x=SS().find(x=>String(ko.unwrap(x.SheetCode))===cd);if(zero?!x:(x&&+ko.unwrap(x.Status)===2)){fin=true;break;}}
if(fin&&zero)nDel++;if(fin)add('liq',sh+' (fulla '+cd+')'+(zero?' buida, esborrada':'')+(disc?' - amb discrepancies acceptades (no van fer almacenado)':''));else add('noLiq',sh+' Atlas no confirma '+(zero?'l esborrat':'la liquidacio')+': '+(toast()||'sense missatge').slice(0,100));
}catch(err){add('err','liquidacio '+K.n+' '+err.message);}}return nDel;}
const codi=l=>{try{return String(ko.unwrap(ko.dataFor(l).SheetCode)||'');}catch(e){return '';}};
S.prep=async()=>{const [d1,d2]=S.rng||[T,T];for(const id of ['chkOpenSheet','chkCloseSheet','chkSettledSheet']){const c=document.getElementById(id);if(c&&!c.checked)c.click();}[...document.querySelectorAll('input[name=fltDateFrom],input[name=fltDateTo]')].filter(i=>i.offsetParent).forEach(i=>{i.value=i.name==='fltDateFrom'?d1:d2;jQuery(i).trigger('change');});window.scrollTo(0,0);[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&/^\s*Actualizar\s*$/.test(b.innerText)).sort((a,b)=>a.getBoundingClientRect().y-b.getBoundingClientRect().y)[0].click();for(let t=0;t<20;t++){await sl(1000);if(d2===T?lis().some(l=>/^R\d/.test(nm(l))&&ttl(l).includes(T)):(t>=3&&!lis().some(l=>ttl(l).includes(T))))break;}await sl(1500);};
S.run=async(o={})=>{if(S.running)return 'ja corre';if(!(/\/delivery/i.test(location.pathname)&&/control de entregas/i.test(document.title))||![...document.querySelectorAll('button')].some(b=>b.offsetParent&&/^\s*Actualizar\s*$/.test(b.innerText))){alert('El tancament nomes es pot fer des de la pagina principal de Control de Entregas (no des d\'una fulla de liquidacio). Obre Control de Entregas i torna-ho a provar.');return 'no es Reparto';}S.running=true;o={motiuR:'EXCESO DE MERCANCIA',motiuZ:'EXCESO DE MERCANCIA',...o};T=o.data||avui();TT=ymd(T);vt=false;
S.dry=!!o.dry;
S.vw=setInterval(()=>{document.title=(S.dry?'SIM ':'TANC ')+S.step+(document.hidden?' - SEGON PLA!':'');if(document.hidden&&!vt){vt=true;add('exc','AVIS: pestanya en segon pla durant el tancament (va molt mes lent)');}},5000);
setObs(TT);S.mot=o.motiuZ;S.done=new Set();S.cd=new Set();S.dv=new Set();S.ia=new Set();S.agt=new Set();S.vist=new Set();S.nt=new Set();
S.ev={};S.sol={};S.rng=[T,T];S.wh={};S.mv=new Set();S.mcq=[];S.cK=null;S.cG='';R=S.res={t0:new Date().toLocaleTimeString(),sinf:[],sinfOk:[],ps999:[],ant:[],a1000:[],a2000:[],s51:[],i93:[],rea:[],elim:[],sol:[],det:[],ps:[],parc:[],dsol:[],pas:[],fut:[],dif:[],ft:[],sos:[],exp2:[],resR:[],eco:[],reaP:[],prest:[],pick:[],malc:[],rAnt:[],m2000:[],elimMc:[],tancD:[],n51:[],est:[],liq:[],noLiq:[],exc:[],err:[]};
// v1.45: S.sb = enviaments FPE avui encara sense info que ja tenen alguna incidencia anterior; nomes d'aquests es mira el seguiment abans de la I-93 (si no es pot llegir, es mira de tots)
S.sb=null;try{S.sb=new Set((await qSin()).filter(d=>String(d.incidencia||'').trim()).map(d=>String(d.codexp)));}catch(err){}
try{if(o.prep!==false){S.step='prep';await S.prep();}const G={R:[],ARR:[],NAU:[],ALT:[],NOM:[],Z2000:[],Z1000:[]};for(const l of lis()){if(!cnt(l))continue;if(NOTOUCH.test(pre(l))||NOTOUCH.test(ttl(l)))continue;
const c=cat(l);if((c==='R'||c==='NAU')&&!ttl(l).includes(T))continue;G[c].push(key(l));}if(!G.R.length)add('err','cap fulla R amb data '+T);
for(const g of (o.groups||['Z1000','ARR','R','NAU','ALT','Z2000','NOM']))for(const K of G[g]){const l=await fl(K);
S.step=g+' '+K.n;S.cK=K;S.cG=g;if(!l){add('err','fulla no trobada '+K.n);continue;}try{const cd=codi(l);if(await openLi(l)){await F[g](l,o);if(cd)S.vist.add(cd);}else add('err','no carrega '+K.n);}catch(err){add('err',g+' '+nm(l)+' '+err.message);}}
if(o.ant!==false){const N=+o.diesAnt||7,d0=new Date(+TT.slice(0,4),+TT.slice(4,6)-1,+TT.slice(6)),a=new Date(d0),b=new Date(d0);a.setDate(a.getDate()-N);b.setDate(b.getDate()-1);S.rng=[dmy(a),dmy(b)];S.step='prep dies anteriors';await S.prep();const GA={Z1000:[],ARR:[],ALT:[],NOM:[],Z2000:[],NAU:[],R:[]};for(const l of lis()){if(!cnt(l))continue;if(NOTOUCH.test(pre(l))||NOTOUCH.test(ttl(l)))continue;const c=cat(l);if(!GA[c]||ttl(l).includes(T)||S.vist.has(codi(l)))continue;GA[c].push(key(l));}
// v1.33: les fulles R anteriors ja liquidades que s'han revisat un cop sense canvis es guarden (localStorage TANC_NETES) i no es tornen a obrir (una fulla liquidada ja no canvia). o.antTot=true les revisa totes.
let NT={};try{NT=JSON.parse(localStorage.getItem('TANC_NETES')||'{}')||{};}catch(e){NT={};}let nSalt=0;
for(const g of (o.groupsAnt||['Z1000','ARR','ALT','Z2000','NOM','R','NAU']))for(const K of GA[g]){const l=await fl(K);S.step='ANT '+g+' '+K.n;S.cK=K;S.cG=g;if(!l){add('err','fulla anterior no trobada '+K.n);continue;}const it=g==='R'?ko.dataFor(l):null,cd=it?String(ko.unwrap(it.SheetCode)||''):'',liq=!!it&&+ko.unwrap(it.Status)===2;if(cd&&NT[cd]&&!o.antTot){nSalt++;continue;}try{if(await openLi(l)){const sh=shn(l),cn=()=>R.a1000.length+R.a2000.length+R.i93.length+R.elim.length+R.s51.length+R.eco.length+R.ps999.length+R.rAnt.length,n0=cn();await F[g==='R'?'RA':g==='NAU'?'LA':g](l,o);if(liq&&cd&&cn()===n0&&!S.dry)NT[cd]=TT;add('ant',g+' '+sh+' '+K.n+(cn()>n0?' -> amb canvis/avisos':''));}else add('err','no carrega (dia anterior) '+K.n);}catch(err){add('err','ANT '+g+' '+K.n+' '+err.message);}}
if(nSalt)add('ant','R: '+nSalt+' fulles anteriors liquidades i ja revisades, no s han tornat a obrir');try{const ks=Object.keys(NT).sort((x,y)=>NT[y].localeCompare(NT[x])).slice(0,3000);const o2={};ks.forEach(k=>o2[k]=NT[k]);localStorage.setItem('TANC_NETES',JSON.stringify(o2));}catch(e){}
S.rng=[T,T];S.step='prep avui';await S.prep();}
if(o.sinf!==false){S.step='trazabilitat Sin inf.';try{await sinInf(o);}catch(err){add('err','Pas Sin inf.: '+err.message);}}
if(o.liq!==false){try{await liqR();}catch(err){add('err','Liquidacio fulles R: '+err.message);}}
if(o.est!==false){try{await netEst();}catch(err){add('err','Neteja estanteries: '+err.message);}}
}catch(err){add('err','FATAL '+err.message);}
R.t1=new Date().toLocaleTimeString();clearInterval(S.vw);document.title='TANC FET';
S.running=false;
S.step='FET';try{localStorage.setItem('CL_TANC_RES',JSON.stringify({data:T,dry:S.dry,res:R}));if(!S.dry){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({data:T,res:R},null,1)],{type:'application/json'}));a.download='TANCAMENT_'+TT.slice(6)+TT.slice(4,6)+TT.slice(2,4)+'.json';document.body.appendChild(a);a.click();a.remove();}}catch(e){}if(!S.dry)try{R.web=await S.infWeb(R);}catch(e){R.web='ERR '+(e.message||e);}if(!S.dry&&o.q!==false){S.step='descarrega Q';document.title='TANC descarrega Q';try{window.__QDATA=T;R.q=await S.q();}catch(e){R.q='ERR '+e.message;}S.step='FET';document.title='TANC FET';}return S.n();};
S.q=async () => {
  const pad = n => String(n).padStart(2, '0');
  const avui = new Date();
  const D = window.__QDATA || `${pad(avui.getDate())}/${pad(avui.getMonth() + 1)}/${avui.getFullYear()}`;
  const [dd, mm, yyyy] = D.split('/');
  const d6 = dd + mm + yyyy.slice(2), d8 = yyyy + mm + dd;
  const hms = pad(avui.getHours()) + pad(avui.getMinutes()) + pad(avui.getSeconds());
  if (typeof XLSX === 'undefined') return 'ERROR: obre Atlas > Gestion (managementZz) i torna-ho a executar';
  const tokEl = document.querySelector('input[name=__RequestVerificationToken]');
  if (!tokEl) return 'ERROR: no hi ha sessio d Atlas (torna a entrar)';
  const tok = tokEl.value;
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const desa = async (blob, nom) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    await espera(700);
  };
  const res = { data: D, fitxers: [], avisos: [] };

  // 1. Trazabilitat (resum + detall)
  const mz = async (resumen) => {
    const p = new URLSearchParams({
      entOrdinaria: true, fhasta: '', fdesde: '', fpedesde: D, fpehasta: D, entDomiciliaria: true,
      entCampanas: true, entGrandesSuperficies: true, Cliente: '', destino: '909', Repartidor: '',
      prodPropio: '', resumen: resumen, detalle: !resumen, agrupar: 3, informe: 5, Zona0: true, Zona1: true,
      Zona2: true, SinAtributos: '', fechavista: '', codred: '', itemsResultManagementZzDetalle: '',
      itemsResultManagementZzResumen: '', PSEnVuelo: true, __RequestVerificationToken: tok
    });
    const r = await fetch('/ManagementZz/GetInformesManagementZ', {
      method: 'POST', body: p.toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }
    });
    if (!r.ok) throw new Error('trazabilitat ' + r.status);
    return r.json();
  };
  const COLS = [['Centro', 'Agrupa'], ['Salidas', 'TotalSalidas'], ['Cruce', 'TotalCruce'], ['Plataforma', 'TotalPlataforma'],
    ['Llegadas', 'TotalLlegadas'], ['%', 'PorcentajeLlegadas'], ['Reparto', 'TotalRepartos'], ['% ', 'PorcentajeReparto'],
    ['Entregas', 'TotalEntregadas'], ['%  ', 'PorcentajeEntregadas'], ['Faltas', 'TotalLFaltas'], ['%   ', 'PorcentajeFaltas'],
    ['Mal can', 'TotalLMalCan'], ['%    ', 'PorcentajeMalCans'], ['clNoEnlaza', 'TotalNoEnlaza'], ['%     ', 'PorcentajeNoEnlaza'],
    ['Mal doc.', 'TotalMalDoc'], ['%      ', 'PorcentajeMalDoc'], ['No acepta', 'TotalNoAceptas'], ['%       ', 'PorcentajeNoAcepta'],
    ['Con inc.', 'TotalConInc'], ['%        ', 'PorcentajeConInc'], ['En reparto', 'TotalEnReparto'], ['Sin inf.', 'TotalSinInf'],
    ['%         ', 'PorcentajeSinInf'], ['Cal. total', 'TotalCalTot'], ['Cerradas', 'TotalCerradas'], ['%          ', 'PorcentajeCerradas'],
    ['R. nave', 'TotalLRnave'], ['%           ', 'PorcentajeRnave'], ['Festivos', 'TotalFestivos'], ['%            ', 'PorcentajeFestivos'],
    ['TOTAL', 'Total_Total'], ['Sin traza', 'TotalSinTraza'], ['Env. Z0', 'TotalEnvZ0'], ['Ent Z0', 'TotalEntZ0'],
    ['%             ', 'PorcentajeEntZ0'], ['Env. Z1', 'TotalEnvZ1'], ['Ent Z1', 'TotalEntZ1'], ['%              ', 'PorcentajeEntZ1'],
    ['Env. Z2', 'TotalEnvZ2'], ['Ent Z2', 'TotalEntZ2'], ['%               ', 'PorcentajeEntZ2'], ['Cod', 'ValorAgrupa']];
  const jr = await mz(true);
  const files = jr.IlistmanagmentZzTrazabilidadEstandarResumen || [];
  if (!files.length) res.avisos.push('Trazabilitat sense dades');
  else {
    const aoa = [COLS.map(c => c[0])].concat(files.map(f => COLS.map(c => f[c[1]] ?? '')));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Hoja Resumen trazabilidad');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    await desa(new Blob([out], { type: 'application/octet-stream' }), `InformeResumenTrazabilidad_${d6}.xlsx`);
    res.fitxers.push('trazabilitat');
    const tot = files.find(f => String(f.Agrupa).trim().toUpperCase() === 'TOTALES');
    if (tot) { res.entregues = tot.TotalEntregadas; res.cal = tot.TotalCalTot; res.sininf = tot.TotalSinInf; }
  }
  const jd = await mz(false);
  const det = (jd.ManagmentZzDetalle || []).map(x => ({ exp: String(x.codexp), estat: String(x.codestado), fecha: x.fecha, horario: x.horario, servei: x.codservicio, org: x.codplaza_org, inc: x.incidencia || '', obs: x.incObservacion || '', sol: x.solucion || '' }));
  await desa(new Blob([JSON.stringify({ data: D, expedicions: det })], { type: 'application/json' }), `FPE_DETALL_${d6}.json`);
  res.fitxers.push('detall FPE (' + det.length + ')');

  // 2. Recollides
  const pb = $.param({ searchCriteria: { Request: false, DateFrom: D, DateTo: D, ClientOnly: false, Tab: 1 }, __RequestVerificationToken: tok });
  const rp = await fetch('/PickUp/ExcelDownload', { method: 'POST', body: pb, headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' } });
  if (rp.ok && /sheet/.test(rp.headers.get('content-type') || '')) {
    await desa(await rp.blob(), `HojaExcel_${d8}-${hms}.xlsx`);
    res.fitxers.push('recollides');
  } else res.avisos.push('Recollides no descarregades (' + rp.status + ')');

  // 3. Marklist per repartidor (el dia es passa tal qual: no cal posar la data de dema)
  const reps = [];
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const u = '/Maps/ExportRuta?' + new URLSearchParams({ codplaza: '909', codrepartidor: String(n), fecha: D });
    const r = await fetch(u);
    const t = await r.text();
    if (!r.ok || t.length < 200 || !/<tr/i.test(t)) continue;
    await desa(new Blob([t], { type: 'application/vnd.ms-excel' }), `Marklist - ${n === 10 ? 'NAU' : 'R' + n} - ${d6}.xls`);
    reps.push(n === 10 ? 'NAU' : 'R' + n);
  }
  res.fitxers.push('marklist ' + (reps.join(' ') || 'cap'));
  window.__QRES = res;
  return 'OK ' + D + ' | ' + res.fitxers.join(' | ') + ' | entregues FPE ' + res.entregues + ' de ' + res.cal +
    ' | sense info ' + res.sininf + (res.avisos.length ? ' | AVISOS ' + res.avisos.join(' ; ') : '');
};
S.viz=(k,a)=>k==='exc'?a.filter(v=>!/FALTEN BULTOS/.test(v)):k==='ps999'?a.filter(v=>!/\(-\d+ d\)/.test(v)):a;
S.n=()=>S.res&&Object.fromEntries(Object.entries(S.res).map(([k,v])=>[k,Array.isArray(v)?S.viz(k,v).length:v]));
S.seg=async(o={})=>{const d=o.data||avui();
const [a,b,c]=d.split('/').map(Number);
const x=new Date(c,b-1,a+1),dm=z(x.getDate())+'/'+z(x.getMonth()+1)+'/'+x.getFullYear();
S.step='seg';
const w=window,dc=document,$=jQuery,f={remove(){}};if(!/Maps/.test(location.pathname)){S.step='seg: obre /Maps/Index';return null;}
const rs=()=>{const t=dc.body.innerText;
const i=t.indexOf('Resumen de Movimientos');if(i<0)return null;
const s=t.slice(i,i+220);
const g=re=>+((s.match(re)||[0,NaN])[1]);return {ent:g(/Entregas: (\d+)/),inc:g(/\nIncidencias: (\d+)/),rec:g(/\nRecogidas: (\d+)/),irec:g(/Incidencias Recogidas: (\d+)/)};};
const pick=async q=>{const i=dc.getElementById('fltRepartidor');$(i).typeahead('val','');await sl(300);$(i).typeahead('val',q);$(i).trigger('input');await sl(1500);
const s=[...dc.querySelectorAll('.tt-suggestion')].find(e=>e.innerText.trim().startsWith(q+' '));if(!s)return false;$(s).trigger('click');s.click();await sl(500);return true;};
const upd=()=>[...dc.querySelectorAll('button')].find(b=>/^\s*Actualizar\s*$/.test(b.innerText)).click();
const reps=o.reps||['R1','R2','R3','R4','R5','R7'];
const out={};
$('#fltFecha').val(d).trigger('change');for(const q of reps){if(!await pick(q))continue;
const b0=JSON.stringify(rs());upd();let r;for(let t=0;t<20;t++){await sl(1000);r=rs();if(r&&JSON.stringify(r)!==b0&&!isNaN(r.ent))break;}await sl(1500);out[q]=rs();}
if(o.marklist!==false){$('#fltFecha').val(dm).trigger('change');for(const q of reps){if(!await pick(q))continue;upd();await sl(5000);dc.getElementById('btExportar').click();await sl(4000);}}
f.remove();
S.segRes=out;
S.step='seg FET';return out;};
S.llista=()=>{let res=S.res;if(!res){try{res=JSON.parse(localStorage.getItem('CL_TANC_RES')||'null')?.res;}catch(e){}}if(!res){alert('Encara no hi ha cap tancament ni simulacio feta.');return;}
const LB=[['sinf','SIN INF. FPE AVUI (penalitzen!)'],['noLiq','FULLES R NO LIQUIDADES (fer-ho a ma)'],['liq','Fulles R liquidades'],['ps999','PARCEL SHOP encallats a la 999'],['exc','A revisar'],['sos','Sospitosos entregats (incidentats igualment, revisar)'],['exp2','2 ausentes el mateix dia (sense S-51, a la 1000)'],['reaP','REA / agotados intentos (no tocats)'],['prest','Ja emmagatzemats: 2000, estanteries (no tocats)'],['pick','Pickups (no tocats)'],['eco','Economy: S-51 agotados intentos'],['err','ERRORS'],['dsol','DEVOLUCIO SOL.LICITADA (incidentats, a la 1000)'],['tancD','CERRADO DEFINITIVO (no s hi anota res: treure de la fulla a ma)'],['n51','Fulles 10 i 3000 sense entregar ni 96/51'],['resR','Queden a fulles R'],['rAnt','Fulles R de dies anteriors (no entregats -> 1000/2000)'],['pas','FPE passada sense dades noves'],['parc','Entregues parcials (no incidentades)'],['elim','Eliminats de reparto'],['est','Trets de les estanteries (ja entregats o en devolucio)'],['a1000','A la 1000'],['m2000','Per emmagatzemar a ma a la 2000 (NO ACEPTA / FALTAN DATOS / DIR. INCORRECTA / DETERIORADO)'],['a2000','A la 2000'],['i93','I-93 posades'],['s51','S-51 agotados intentos'],['rea','REA'],['ps','ParcelShop (I-96)'],['det','Deteriorats'],['ft','FALTA DE TIEMPO'],['fut','FPE futura'],['dif','Entrega diferida a una data futura (no incidentats)'],['sol','Solucions d avui'],['sinfOk','Sin inf. corregits al pas final (I-93)'],['ant','Fulles de dies anteriors revisades']];
const es=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
let txt='TANCAMENT 909 '+(S.dry?'(SIMULACIO) ':'')+(res.t0||'')+'\n';let h='';for(const [k,t] of LB){const a=Array.isArray(res[k])?S.viz(k,res[k]):[];if(!a.length)continue;txt+='\n'+t+' ('+a.length+'):\n'+a.join('\n')+'\n';h+='<div style="margin-top:10px"><b>'+es(t)+' ('+a.length+')</b>'+a.map(v=>'<div style="padding:1px 0;font-family:Consolas,monospace;font-size:12px">'+es(v)+'</div>').join('')+'</div>';}
document.getElementById('tanc909l')?.remove();const d=document.createElement('div');d.id='tanc909l';d.style.cssText='position:fixed;right:300px;bottom:14px;z-index:99999;background:#fff;color:#1c1c1c;padding:12px 14px;border-radius:10px;font:13px/1.4 Arial,sans-serif;box-shadow:0 3px 12px #0006;width:420px;max-height:80vh;overflow-y:auto;text-align:left';
d.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:15px">Detall del tancament</b><span><button id=tancCp style="padding:4px 8px;border:0;border-radius:4px;background:#061ab1;color:#fff;cursor:pointer">Copiar</button> <button id=tancCl style="padding:4px 8px;border:1px solid #ccc;border-radius:4px;background:#fff;cursor:pointer">Tancar</button></span></div>'+(h||'<div style="margin-top:10px">Res a mostrar.</div>');document.body.appendChild(d);
document.getElementById('tancCl').onclick=()=>d.remove();document.getElementById('tancCp').onclick=async e=>{try{await navigator.clipboard.writeText(txt);e.target.textContent='Copiat';}catch(err){}};};
S.panel=()=>{if(!(/\/delivery/i.test(location.pathname)&&/control de entregas/i.test(document.title)))return;document.getElementById('tanc909p')?.remove();
const p=document.createElement('div');p.id='tanc909p';p.style.cssText='position:fixed;right:14px;bottom:14px;z-index:99999;background:#061ab1;color:#fff;padding:12px 14px;border-radius:10px;font:14px/1.45 Arial,sans-serif;box-shadow:0 3px 12px #0006;width:270px';
const bs='font:bold 15px Arial,sans-serif;padding:8px 0;border:0;border-radius:6px;cursor:pointer;width:48%;opacity:1;';p.innerHTML='<div style="font-weight:bold;font-size:16px;margin-bottom:8px;display:flex;justify-content:space-between"><span>Tancament 909 v'+S.v+'</span><span id=tancMin style="cursor:pointer;padding:0 6px" title="Amagar / mostrar">&#8211;</span></div><div id=tancBody><div style="display:flex;justify-content:space-between"><button id=tancGo style="'+bs+'background:#18a34a;color:#fff">EXECUTAR</button><button id=tancSim style="'+bs+'background:#ffd400;color:#061ab1">SIMULAR</button></div><button id=tancLl style="font:bold 13px Arial,sans-serif;padding:6px 0;border:0;border-radius:6px;cursor:pointer;width:100%;margin-top:6px;background:#fff;color:#061ab1">VEURE LLISTA</button><div id=tancSt style="margin-top:10px;white-space:pre-line;font-size:13px"></div></div>';document.body.appendChild(p);
const st=()=>{const n=S.n(),el=document.getElementById('tancSt');if(!el)return;let t=S.running?(S.dry?'SIMULANT... ':'EXECUTANT... ')+S.step:(S.step==='FET'?(S.dry?'SIMULACIO FETA':'TANCAMENT FET'):'Preparat');if(n)t+='\n\nA la 1000: '+n.a1000+'\nPer emmagatzemar a ma a la 2000: '+n.m2000+'\nA la 2000: '+n.a2000+'\nI-93 posades: '+n.i93+'\nS-51 (agotados intentos): '+n.s51+'\nREA (I-96 Recogeran en agencia): '+n.rea+'\nParcelShop (I-96): '+n.ps+'\nDeteriorats: '+n.det+'\nEntregues parcials (no incidentades): '+n.parc+'\nFALTA DE TIEMPO -> F. MAYOR: '+n.ft+'\nFPE futura (sense incidencia): '+n.fut+'\nEntrega diferida futura (no incidentats): '+n.dif+'\nFPE passada sense dades noves: '+n.pas+'\nDevolucio sol.licitada: '+n.dsol+'\nCERRADO DEFINITIVO: '+n.tancD+'\nFulles 10/3000 sense 96/51: '+n.n51+'\nEliminats de reparto: '+n.elim+'\nTrets de les estanteries: '+n.est+'\nQUEDEN A FULLES R: '+n.resR+'\nFulles R liquidades: '+n.liq+'\nFULLES R NO LIQUIDADES: '+n.noLiq+'\nFulles R dies anteriors: '+n.rAnt+'\nSospitosos entregats: '+n.sos+'\nEconomy S-51: '+n.eco+'\nJa emmagatzemats (no tocats): '+n.prest+'\nPickups (no tocats): '+n.pick+'\nDst no 909 tretes de la 999/1000: '+n.elimMc+'\nPARCEL SHOP a la 999: '+n.ps999+'\nFulles dies anteriors: '+n.ant+'\nSin inf. corregits: '+n.sinfOk+'\nSIN INF. FPE AVUI: '+n.sinf+(n.sinf?' !!':'')+'\nA revisar: '+n.exc+'\nERRORS: '+n.err+(n.q?'\nDescarrega Q: '+(/^OK/.test(n.q)?'feta (informe Q en uns minuts)':String(n.q).slice(0,60)):'');el.innerText=t;};setInterval(st,2000);st();
const go=d=>{if(S.running)return;
const m=prompt((d?'SIMULAR':'EXECUTAR')+' el tancament de '+avui()+'.\nObservacio per a les I-93 (pots canviar-la):','EXCESO DE MERCANCIA');if(m===null)return;
const t=(m||'EXCESO DE MERCANCIA').trim().toUpperCase();S.run({dry:d,motiuR:t,motiuZ:t});};document.getElementById('tancMin').onclick=()=>{const b=document.getElementById('tancBody'),h=b.style.display!=='none';b.style.display=h?'none':'';p.style.width=h?'auto':'270px';try{localStorage.setItem('TANC_MIN',h?'1':'');}catch(e){}};try{if(localStorage.getItem('TANC_MIN')){document.getElementById('tancBody').style.display='none';p.style.width='auto';}}catch(e){}document.getElementById('tancGo').onclick=()=>go(false);document.getElementById('tancSim').onclick=()=>go(true);document.getElementById('tancLl').onclick=()=>S.llista();};S.panel();

// 1.47 (24/12/2026): en acabar, envia a la web els enviaments que cal revisar (falten bultos i dubtosos) perque surtin a l'inventari de la nau. Nomes als PC amb la clau desada; si falla, el tancament no se n'assabenta.
S.infFiles=R=>{const M=new Map(),p=(x,k,t)=>{const m=/\b(\d{9,11})\b/.exec(String(x));if(m&&!M.has(m[1]))M.set(m[1],[m[1],k,t]);},hui=avui();
(R.exc||[]).forEach(x=>{if(/FALTEN BULTOS/.test(x)){const b=(/\[([\d,]+)\]/.exec(x)||[])[1];p(x,'B',(b?'falten els bultos '+b:'falten bultos')+': reclamar a origen');}else if(/^\d{9}/.test(x))p(x,'D',x.replace(/^\d+\s*/,'').replace(/\s*:?\s*no tocat.*$/,'').replace(/^a (R\d+) f\.\d+ (\d\d\/\d\d)\/\d+ pero ara es a Z?/,'era a la fulla $1 del $2 i ara és a la ').slice(0,90));});
(R.noLiq||[]).filter(x=>/sense entregar ni incidencia/.test(x)).forEach(x=>(x.split('): ')[1]||'').split(', ').forEach(e=>p(e,'D','tornat sense entregar ni incidència')));
(R.reaP||[]).filter(x=>/ R\d+ /.test(x)&&x.includes(hui)).forEach(x=>p(x,'D','REA que era a la fulla del repartidor: comprovar que ha tornat'));
(R.sinf||[]).concat(R.sinfOk||[]).forEach(x=>p(x,'D','FPE d\'avui sense info del repartidor'));
(R.sos||[]).forEach(x=>p(x,'D','incidentat molts dies sense sortir: mirar si està entregat'));
(R.pas||[]).forEach(x=>p(x,'D','FPE vençuda sense dades noves'));
(R.pick||[]).forEach(x=>p(x,'D','pickup sense incidència'));return [...M.values()];};
S.infWeb=async R=>{let k='';try{k=localStorage.getItem('PS909_CLAU')||'';}catch(e){}if(!k)return 'sense clau';
const c=new AbortController(),tm=setTimeout(()=>c.abort(),30000);try{const j=await (await fetch('https://script.google.com/macros/s/AKfycbyiKaK7NFLJ6LZmVSshBMeM9Y__67SjRbcl8aQxAHS8HnDxYyfFpSH1r2Tm6YI-NYs/exec',{method:'POST',signal:c.signal,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({k,a:'inf',rows:S.infFiles(R)})})).json();return j.ok?'ok '+j.n:'ERR '+j.error;}finally{clearTimeout(tm);}};
};
try{localStorage.setItem('TANC909','('+TANC909.toString()+')()');}catch(e){}
TANC909();
