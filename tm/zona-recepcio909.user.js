// ==UserScript==
// @name         Zona Recepció 909
// @namespace    recollit-entregat-909
// @version      1.33
// @description  v-28/12/2026b (Borja): Costa Carreus = BLAU (no Cerdanya); Ptda. de la Sardina i Ptda. Horts del Molí Vell = REA; Les Valls d'Aguilar = ORGANYÀ (Bellpui continua REA); «Taller Mampò» = BLAU. v-28/12/2026: CP 25724 (Montellà i Martinet) = CERDANYA encara que la població vingui com «Lleida». v-17/12/2026: Pl. Europa = VERD (abans BLAU). v-16/12/2026: Centre Industrial La Seu i Lleteries = POLÍGON (R1), també si l'adreça porta N-260; la nau 6 continua sent l'agència. v-07/12/2026b: «Munturull» (mal escrit) = Monturull, BLAU. v-07/12/2026: polígon de La Seu (carrers A-F de Castellciutat, també «RJPHJ Calle E 13» = Madahe i «Centre Ind. La Seu») = POLÍGON, no Organyà (Organyà només fa el polígon de Montferrer); MARTIMOTOS i devolucions de CP 25711/25712 sense adreça = Organyà (abans sense zona). v1.20: si el client ha demanat recollir a l'agència, la veu només diu «Rea». v1.19: la veu diu «Gròc» (com el Punteig) perquè la veu castellana no digui «grac». v1.18: després d'entrar a Atlas torna sol al quiosc; avisos d'incidència/derivació just sota el color. v1.17: avís gran si el client ha demanat recollir a l'agència (REA) o ha derivat a ParcelShop; mostra l'última incidència (data, hora i motiu) i la solució posterior, amb avís gran «INTENTAT AVUI» si la incidència és d'avui; la veu ho diu. v1.11: als punts de concentració la veu diu el nom del punt en lloc del color; Celina ja no existeix (Salòria 34 = Groc). v1.7: si l'adreça només porta el número, busca el carrer a la línia del nom/empresa. v1.6: si és a la fulla d'un repartidor, la pantalla es pinta del color de la zona per adreça; la veu diu «FPE vençuda» en lloc de «Fora FPE». v1.5: la veu diu la FPE (FPE vençuda / FPE avui / FPE demà / FPE dia X). v1.4: FPE en gran al costat de la fitxa (es veu de lluny). v1.3: mostra sempre la FPE (data prevista d'entrega) amb avís AVUI / VENÇUDA / futura. Pantalla per al personal de recepció de la nau GLS 909: escaneja o escriu el número d'enviament i et diu de quin color és la zona on l'has de buscar (Vermell, Verd, Groc, Blau, Polígon, Organyà, Cerdanya, La Farga, Agència...), si és a l'estanteria, a la fulla d'un repartidor, al ParcelShop, si encara no ha arribat o si ja està lliurat. Consulta Atlas en directe i fa servir les mateixes zones que el Punteig 909. S'obre NOMÉS amb https://atlas.gls-spain.es/shippingfinder/index?zona909 (adreça pròpia); l'adreça normal de Mil Envíos no es toca mai.
// @match        https://atlas.gls-spain.es/*
// @grant        none
// @run-at       document-start
// @updateURL    https://pickuppointandorra.com/tm/zona-recepcio909.user.js
// @downloadURL  https://pickuppointandorra.com/tm/zona-recepcio909.user.js
// ==/UserScript==

(function () {
  'use strict';
  const ON = 'zr909:on', PEND = 'zr909:pend', K_HIST = 'zr909:hist', K_SO = 'zr909:so';
  const qs = new URLSearchParams(location.search);
  // v1.2: la pantalla NOMÉS surt a l'adreça amb ?zona909. L'adreça normal /shippingfinder/index (Mil Envíos) queda sempre lliure.
  try { localStorage.removeItem(ON); } catch (e) { }                        // neteja el mode "enganxat" de la v1.0/1.1
  try {
    const ru = decodeURIComponent(qs.get('ReturnUrl') || qs.get('returnUrl') || '');
    if (/zona909/.test(ru)) sessionStorage.setItem(PEND, '1');               // si caduca la sessió, recorda-ho només en aquesta pestanya
  } catch (e) { }
  if (/\/account\//i.test(location.pathname)) return;                       // que el personal entri la contrasenya d'Atlas
  try { if (/^\/?$/.test(location.pathname) && sessionStorage.getItem(PEND) === '1') { location.replace('/shippingfinder/index?zona909'); return; } } catch (e) { }  // v1.18: Atlas porta a la portada després d'entrar
  if (!/^\/shippingfinder\/index/i.test(location.pathname)) return;         // la resta d'Atlas funciona normal
  let actiu = qs.has('zona909');
  try {
    if (!actiu && sessionStorage.getItem(PEND) === '1') { actiu = true; history.replaceState(null, '', '/shippingfinder/index?zona909'); }
    sessionStorage.removeItem(PEND);
  } catch (e) { }
  if (!actiu) return;

  // ================= ZONES (mateix motor que Punteig 909 PC repartidors v1.0) =================
  const zonaNova = (function () {
const ZONES={VERMELL:{bg:'#d7261e',fg:'#ffffff'},VERD:{bg:'#2e7d32',fg:'#ffffff'},GROC:{bg:'#f1c232',fg:'#1d1a0a'},BLAU:{bg:'#3b78e7',fg:'#ffffff'},
  'ORGANYÀ':{bg:'#7b4bb7',fg:'#ffffff'},CERDANYA:{bg:'#0d8a8a',fg:'#ffffff'},'LA FARGA':{bg:'#a8581a',fg:'#ffffff'},REA:{bg:'#1f2a44',fg:'#ffffff'},'PS RECOLLIT':{bg:'#c2185b',fg:'#ffffff'},'POLÍGON':{bg:'#5b6780',fg:'#ffffff'},'?':{bg:'#8a94a6',fg:'#ffffff'}};
const ZORDER=['VERMELL','VERD','GROC','BLAU','POLÍGON','ORGANYÀ','CERDANYA','LA FARGA','PS RECOLLIT','REA','?'];
const O='o',E='e',A='a',FI=9999;
const STREETS=[
 // VERMELL
 ['VERMELL','AGUSTI'],['VERMELL','ALSINA'],['VERMELL','BAIXADA MOLI'],['VERMELL','BISBE GUITART'],['VERMELL','COPRINCEPS'],['VERMELL','PIFARRE'],
 ['BLAU','CARME PLACA'],['VERMELL','CARRERONET'],['VERMELL','CATALUNYA'],['VERMELL','ERMENGOL',[[O,1,9],[E,2,26]]],['VERMELL','ESTRET'],
 ['VERMELL','ESTUDIS'],['VERD','EUROPA'],['VERMELL','FONT'],['VERMELL','ANDREU CAPELLA'],['VERMELL','HERCULES'],['VERMELL','SALLE'],
 ['VERMELL','BRUDIEU'],['VERMELL','GARRIGA'],['VERMELL','ESTONAC'],['VERMELL','CALASANC'],['VERMELL','ZULUETA',[[O,1,7],[E,2,10]]],
 ['VERMELL','SOSTRES'],['VERMELL','JUEUS'],['VERMELL','SABATER'],['VERMELL','MAJOR',[[O,53,89],[E,72,80]]],['VERMELL','MIGDIA'],
 ['VERMELL','MIQUEL'],['VERMELL','MISSIO'],['VERMELL','MONGES'],['BLAU','MONT'],['BLAU','GRAPATS'],['VERMELL','MURALLA'],
 ['VERMELL','PANISTRERA'],['VERMELL','ORRI',[[O,1,11],[E,2,6]]],['VERMELL','OT'],['VERMELL','PORTAL ANDORRA'],['VERMELL','POU'],
 ['VERMELL','QUARTER'],['VERMELL','QUATRE PRATS'],['VERMELL','VALLS ANDORRA',[[A,1,30]]],['VERMELL','SOLDEVILA'],
 ['VERMELL','GUILLEM GRAELL',[[O,1,11],[E,2,16]]],['VERMELL','ALZINA'],
 // VERD
 ['VERD','CIRCUMVALLACIO',[[E,84,FI],[O,79,FI]]],['VERD','COMPTAT URGELL',[[E,46,90],[O,61,FI]]],['VERD','SEBASTIA'],['VERD','SANSA'],['VERD','VIOLA'],
 ['VERD','LLETERIES'],['VERD','LLORENC TOMAS',[[E,52,78],[O,55,83]]],['VERD','PARC',[[O,47,93],[E,52,102]]],['VERD','INGLA'],
 ['VERD','CLARIS'],['VERD','PONENT'],['VERD','PRATS CADI'],['VERD','REGENCIA'],['VERD','ROMANI'],['VERD','SALORIA',[[E,58,FI],[O,63,FI]]],
 ['VERD','SEGLA'],['VERD','TRES PONTS'],['VERD','VALIRA'],['VERD','VERNS'],['VERD','VERDAGUER'],
 // GROC
 ['GROC','VIVES'],['GROC','NAVARRI'],['GROC','CADINELL'],['GROC','CODINA'],['GROC','BARIDANA'],['GROC','ORDIGUER'],['GROC','CRISTALL'],
 ['GROC','TRISTAINA'],['GROC','CIRCUMVALLACIO',[[E,2,82],[O,1,77]]],['GROC','COMPTAT URGELL',[[O,1,59],[E,2,38]]],['GROC','ERMENGOL',[[O,11,FI],[E,28,FI]]],
 ['GROC','PORTELLA'],['GROC','MORAGUES'],['GROC','GREGAL'],['GROC','PLANDOLIT'],['GROC','HORTA VALIRA'],['GROC','INSTITUT'],['GROC','DESPI'],
 ['GROC','ZULUETA',[[O,9,FI],[E,12,FI]]],['GROC','LLORENC TOMAS',[[O,1,49],[E,2,48]]],['GROC','MAGDALENA'],['GROC','JANER'],['GROC','MORERES'],
 ['GROC','PERE PUJOL'],['GROC','ORRI',[[O,13,FI],[E,8,FI]]],['GROC','PALANCA'],['GROC','PARC BOIXADERA'],['GROC','PARC',[[O,1,43],[E,2,50]]],
 ['GROC','FITER'],['GROC','POLLANCRES'],['GROC','URGELLET'],['GROC','RONDA'],['GROC','SALORIA',[[O,1,61],[E,2,56]]],['GROC','SETURIA'],
 // BLAU
 ['BLAU','AIGUES'],['BLAU','ARENYS'],['BLAU','AUSIAS'],['BLAU','BELLAVISTA'],['BLAU','BENLLOCH'],['BLAU','RAL CERDANYA'],['BLAU','CANONGES'],
 ['BLAU','CAPDEVILA'],['BLAU','CARME'],['BLAU','CLOS'],['BLAU','CREU'],['BLAU','PEIRO'],['BLAU','DOMENEC'],['BLAU','EMIGDI'],['BLAU','ERES'],
 ['BLAU','ESCORXADOR'],['BLAU','LORCA'],['BLAU','FIRAL'],['BLAU','GUILLEM GRAELL',[[O,13,FI],[E,18,FI]]],['BLAU','FUSTER'],['BLAU','MARTORELL'],
 ['BLAU','JOSEP PLA'],['BLAU','JUST'],['BLAU','COMPANYS'],['BLAU','MAJOR',[[O,1,51],[E,2,70],[O,91,FI],[E,82,FI]]],['BLAU','CAPMANY'],['BLAU','MARIA'],['BLAU','RODOREDA'],
 ['BLAU','MONTURULL'],['BLAU','NICOLAU'],['BLAU','OMS'],['BLAU','OR'],['BLAU','PALMA'],['BLAU','PATALIN'],['BLAU','PATI PALAU'],['BLAU','PERAFITA'],
 ['BLAU','PERDIU'],['BLAU','FORQUES'],['BLAU','LLAMBART'],['BLAU','FRARES'],['BLAU','RODA'],['BLAU','ROURES'],['BLAU','SERRADORA'],['BLAU','SORT'],
 ['BLAU','VALLS ANDORRA',[[A,31,FI]]],['BLAU','VESCOMPTAT'],['BLAU','STASH'],['VERD','STILGRUP'],['GROC','BISBE IGLESIAS'],['REA','TORRE PEU'],['ORGANYÀ','TORRE SOLSONA'],['CERDANYA','AL PIRINEU'],['BLAU','DEGANAT'],['ORGANYÀ','TERRATS'],['ORGANYÀ','SERRA'],['REA','PARATGE TORRES'],['BLAU','COSTA CARREUS'],['REA','TERRA VELLA'],['VERMELL','JOAN BAPTISTA'],['ORGANYÀ','CAMPMAJOR'],['CERDANYA','ALT PIRINEU']
];
const ORGANYA=['ADRALL','ALINYA','ARAVELL','ARFA','BALCO DEL PIRINEU','BELLESTAR','CABO','CANELLES','CASTELLAR DE TOST','CASTELLCIUTAT','COLL DE NARGO','EL PLA DE SANT TIRS','ELS CASTELLS',"FIGOLS D'ORGANYA",'HOSTALETS DE TOST','MASIES DE NARGO','MONTFERRER','NOVES DE SEGRE','ORGANYA','PERLES','PUJAL DE CABO','CASTELLBO','PARROQUIA HORTO','RIBERA URGELLET','EL PLA','FIGOLS'];
const FARGA=['ARGOLELL','LA FARGA DE MOLES','FARGA MOLES','ANSERALL','ARCAVELL','CALBINYA','CIVIS','OS DE CIVIS','VALLS DE VALIRA','SANT JOAN FUMAT','ARS','ASNURRI'];
const CERDANYA=['ALAS','ALL','AMBRET','ANSOVELL','ARDAIX','ARDOVOL','ARISTOT','ARSEGUEL','BANYS DE SANT VICENC','BAR','BARRI SANT ANTONI','BARRI SANT PERE','BEIXEC','BELLVER','BOR','CAVA','COBORRIU DE BELLVER','CORTAS','ELS ARENYS','ESTANA','MARTINET','MONTELLA','NAS','NEFOL','OLIA','OLOPTE','PARATGE DE SANT PERE','PEDRA','PI','POBLE SEC','PONT DE BAR','PRATS I SANSOR','QUER FORADAT','RIU DE CERDANYA','RIU DE SANTA MARIA','SANAVASTRE','SANTA EUGENIA','STA MAGDALENA DE BELLVER','TALLO','TOLORIU',"TORRES D'ALAS",'VILELLA','VILIELLA','VILLEC','ESTAMARIU','PRULLANS','BALTARGA','LLES','PRATS','BEDERS','LES TORRES','BASTANIST','SANSOR','TALLTENDRE'];
const STOP=new Set('C CL CA CALLE CARRER CR CRA AV AVD AVDA AVGDA AVINGUDA AVENIDA PG PSG PASSEIG PASEO PSO CTRA CARRETERA PTGE PASSATGE PASAJE PJE DE DEL DELS LA LES LOS LAS ELS EL L D LO I Y SANT SANTA SAN ST STA S N NUM NO NR BAIXOS BAJOS BJ BX PIS PISO PTA PORTA PUERTA ESC ESCALA BLOC BLOQUE LOCAL CAMI CAMINO'.split(' '));
const SYN={COMTAT:'COMPTAT',VESCOMTAT:'VESCOMPTAT',GUILLEN:'GUILLEM',SOLARIA:'SALORIA',AIGES:'AIGUES',PORTALS:'PORTAL',CARMEN:'CARME',BARRIO:'BARRI',ANTONIO:'ANTONI',SEBASTIAN:'SEBASTIA',LERIDA:'LLEIDA',MAYOR:'MAJOR',CATALUNA:'CATALUNYA',CIRCUNVALLACIO:'CIRCUMVALLACIO',CIRCUNVALACIO:'CIRCUMVALLACIO',CIRCUMVALACIO:'CIRCUMVALLACIO',CIRCUNVALACION:'CIRCUMVALLACIO',CIRCUNVALLACION:'CIRCUMVALLACIO',
  DOMENECH:'DOMENEC',ORGANA:'ORGANYA',PL:'PLACA',PZA:'PLACA',PLAZA:'PLACA',PCA:'PLACA',PLAÇA:'PLACA',SEO:'SEU',URGEL:'URGELL',LLORENS:'LLORENC',LORENZO:'LLORENC',
  POL:'POLIGON',PGNO:'POLIGON',PARCELA:'PARCELLA',ZELOETA:'ZULUETA',ZULOETA:'ZULUETA',CALASSANC:'CALASANC',CALASANZ:'CALASANC',PARQUE:'PARC',PARK:'PARC',REGERENCIA:'REGENCIA',LALT:'ALT',PAUCLARIS:'CLARIS',BRUIDEU:'BRUDIEU',CONTACT:'COMPTAT',CONTAT:'COMPTAT',REGENSIA:'REGENCIA',GUITARD:'GUITART',CALASSAN:'CALASANC',ARMGOL:'ERMENGOL',UETA:'ZULUETA',PIRENEU:'PIRINEU',MONTORULL:'MONTURULL',LLESTERIAS:'LLETERIES',LLESTERIES:'LLETERIES',LECHERIAS:'LLETERIES',LECHERIA:'LLETERIES',LLECHERIAS:'LLETERIES',LLECHERIES:'LLETERIES',ERMERGOL:'ERMENGOL',LLETERIAS:'LLETERIES',CORREUS:'CARREUS',DELEGACIO:'DELEGACION',LORRI:'ORRI',RECOGEN:'RECOGE',POLIGONO:'POLIGON',INDUSTRIAL:'POLIGON',PI:'PI',CALASSANZ:'CALASANC',SALRIO:'SALORIA',JOSEPZULUETA:'ZULUETA',MOMT:'MONT',VARILA:'VALIRA',SALORIO:'SALORIA',DEPAC:'PARC',TOMS:'TOMAS',JUAN:'JOAN',BAIS:'VALLS',VICENA:'VICENC',VICENS:'VICENC'};
function ztoks(s){
  s=String(s??'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/Ç/g,'C').replace(/Ñ/g,'N').replace(/L[·.]L/g,'LL').replace(/\bARMENGOL\b/g,'ERMENGOL').replace(/[^A-Z0-9]+/g,' ').replace(/\b(AV|AVDA|AVGDA|AVINGUDA|AVENIDA)( DE)?( LES| LAS)? (VALLS|BAIS)\b(?! (D |DE )?(ANDORRA|VALIRA|AGUILAR))/g,'$& ANDORRA').replace(/([A-Z]{3,})(\d)/g,'$1 $2').replace(/\b(\d{1,4})(BAIXOS|BAJOS|BAJO|LOCAL)\b/g,'$1 $2').trim();
  if(!s)return [];const out=[];
  for(let t of s.split(' ')){const mn=t.match(/^(?:N|NO|ND|NUM|NUMERO)(\d{1,4})$/);if(mn){out.push(mn[1]);continue}t=SYN[t]||t;out.push(t);if(/^[DL][AEIOU]/.test(t)&&t.length>=6){const u=t.slice(1);out.push(SYN[u]||u)}}
  return out;
}
const keyT=k=>ztoks(k).filter(t=>!STOP.has(t));
const SRULES=STREETS.map(([z,k,s])=>({z,t:keyT(k),s}));
const PRULES=[...ORGANYA.map(p=>({z:'ORGANYÀ',t:keyT(p)})),...CERDANYA.map(p=>({z:'CERDANYA',t:keyT(p)})),...FARGA.map(p=>({z:'LA FARGA',t:keyT(p)})),...['ARGESTUES','VANSA','BESCARAN','OSSERA','ARDUIX','TUIXENT','BISCARBO','FORNOLS','SORRIBES','CORNELLANA','JOSA','BARCELONETA','BELLPUI'].map(p=>({z:'REA',t:keyT(p),pt:'Poble REA'}))];
// token match tolerant to one lost letter (accents lost in exports) and long-word variants
function tokIn(set,rt){if(set.has(rt))return true;
  for(const a of set){if(rt.length>=4&&a.length===rt.length-1){for(let i=0;i<rt.length;i++)if(rt.slice(0,i)+rt.slice(i+1)===a)return true}
    if(rt.length>=5&&a.length===rt.length+1){for(let i=0;i<a.length;i++)if(a.slice(0,i)+a.slice(i+1)===rt)return true}
    if(rt.length>=7&&a.length>=7&&Math.abs(a.length-rt.length)<=2&&a.slice(0,7)===rt.slice(0,7))return true}
  return false}
function streetZone(addr){
  const at=ztoks(addr),set=new Set(at.filter(t=>!STOP.has(t)));
  const RAW=String(addr??'').toUpperCase();
  if(set.has('POLIGON')||set.has('PI')&&at.includes('POLIGON'))return {z:'POLÍGON'};
  if(/\bP\.\s?I\b|TRALDISPORTA|\bPARCEL(A|·LA|LA)\b/.test(RAW)||set.has('PARCELLA')||set.has('SECTOR')&&(set.has('ZONA')||set.has('ZI')))return {z:'POLÍGON'};
  // accents lost in the export can split a word in two (SAL RIA, SAL?RIA): also try each pair joined
  const JN=[];for(let i=0;i+1<at.length;i++){if(/^[A-Z]{2,}$/.test(at[i])&&/^[A-Z]{2,}$/.test(at[i+1])&&!STOP.has(at[i])&&!STOP.has(at[i+1]))JN.push(at[i]+at[i+1])}
  const near=(a,rt)=>a===rt||(rt.length>=5&&a.length===rt.length-1&&[...rt].some((_,i)=>rt.slice(0,i)+rt.slice(i+1)===a));
  const tm=rt=>tokIn(set,rt)||JN.some(a=>near(a,rt));
  let best=[],bs=0;
  const pos=r=>{let m=99;for(const t of r.t){let k=at.indexOf(t);if(k<0)for(let j=0;j<at.length;j++){if(tokIn(new Set([at[j]]),t)||(j+1<at.length&&near(at[j]+at[j+1],t))){k=j;break}}if(k>=0&&k<m)m=k}return m};
  for(const r of SRULES){if(r.t.length&&r.t.every(tm)){const sc=r.t.join('').length+r.t.length*10;if(sc>bs){bs=sc;best=[r]}else if(sc===bs)best.push(r)}}
  // two different streets with the same score: the one written first is the address
  if(best.length>1&&new Set(best.map(r=>r.t.join(' '))).size>1){const mp=Math.min(...best.map(pos));best=best.filter(r=>pos(r)===mp)}
  if(!best.length)return null;
  // number: first 1-4 digit token after the street words
  const last=Math.max(0,pos(best[0]),...best[0].t.map(t=>at.indexOf(t)));let n=null;
  for(let i=last+1;i<at.length;i++){if(/^\d{1,4}$/.test(at[i])){n=+at[i];break}}
  if(n==null){const m=at.find(t=>/^\d{1,4}$/.test(t));if(m)n=+m}
  const hit=new Set(),all=new Set();
  for(const r of best){all.add(r.z);if(!r.s){hit.add(r.z);continue}
    if(n!=null&&r.s.some(([p,a,b])=>n>=a&&n<=b&&(p===A||(p===O)===(n%2===1))))hit.add(r.z)}
  const zs=[...(hit.size?hit:all)];
  const WEAK=['RAL CERDANYA','VALLS ANDORRA','PORTAL ANDORRA','CARME PLACA','QUATRE PRATS','TRES PONTS','PRATS CADI','AL PIRINEU','TORRE PEU','TORRE SOLSONA'];
  const strong=best.every(r=>r.t.length>=2&&r.t.join('').length>=10&&!WEAK.includes(r.t.join(' ')));
  return {z:zs.length===1?zs[0]:'?',alt:zs.length>1?zs.join(' / '):null,n,strong};
}
function baseZone(addr,loc,cp){
  const lt=new Set(ztoks(loc).filter(t=>!STOP.has(t)));const at=new Set(ztoks(addr).filter(t=>!STOP.has(t)));
  const cps=String(cp??'').replace(/\D/g,'');
  if(lt.has('VIELHA')||lt.has('ARAN')||lt.has('MIJARAN'))return {z:'?',alt:"D'una altra agència"};
  // barris de La Seu que van amb la ruta Cerdanya
  if(at.has('BARRI')||at.has('PARATGE')){if(at.has('ANTONI')||at.has('PERE'))return {z:'CERDANYA'}}
  const explicitSeu=lt.has('SEU')||(lt.has('URGELL')&&lt.size<=2&&!lt.has('BELLVER'));
  let pob=null;if(!explicitSeu){let bs=0;for(const r of PRULES){if(r.t.every(t=>tokIn(lt,t))){const sc=r.t.join('').length+(r.t.every(t=>lt.has(t))?100:0);if(sc>bs){bs=sc;pob=r}}}}
  const isSeu=explicitSeu||(!pob&&cps==='25700');
  if(!isSeu&&(!cps||cps==='25700')){const sz0=streetZone(addr);if(sz0&&sz0.strong&&sz0.z!=='?'&&['VERMELL','VERD','GROC','BLAU'].includes(sz0.z))return {z:sz0.z,n:sz0.n,alt:null}}
  if(!isSeu){
    let best=null,bs=0;for(const r of PRULES){if(r.t.every(t=>tokIn(lt,t))){const sc=r.t.join('').length+(r.t.every(t=>lt.has(t))?100:0);if(sc>bs){bs=sc;best=r}}}
    if(best){if(best.z==='ORGANYÀ'&&(lt.has('MONTFERRER')||lt.has('CASTELLCIUTAT'))&&at.has('POLIGON'))return {z:'POLÍGON'};return {z:best.z}}
    if(!lt.size&&!cps)return streetZone(addr)||{z:'?'};
    {let pb=null,ps=0;for(const r of PRULES){const j=r.t.join('');if(j.length>=4&&r.t.every(t=>tokIn(at,t))&&j.length>ps){ps=j.length;pb=r}}if(pb)return {z:pb.z}}
    if(cps==='25720'||cps==='25724'||cps==='25726')return {z:'CERDANYA'};
    if(cps==='25799')return {z:'LA FARGA'};
    if(!lt.size&&(cps==='25711'||cps==='25712'))return {z:'ORGANYÀ'};
    return {z:'?',alt:'Població fora de llista'};
  }
  const RAW=String(addr??'').toUpperCase();
  if(/\b(CTRA|CRTA|CARRETERA|CR|CTR)\b\.?\s*(DE\s+)?(LLEIDA|LERIDA)\b/.test(RAW))return {z:'ORGANYÀ'};
  if(/\bC\s*-?\s*14\b/.test(RAW))return {z:'ORGANYÀ'};
  if(/\bN\s*-?\s*260\b/.test(RAW)&&/\b(CENTRE|CTRE|CTRO|CENTRO|C)\s*\.?\s*IND/.test(RAW))return {z:'ORGANYÀ'};
  if(/\bN\s*-?\s*260\b|NACIONAL\s*260/.test(RAW))return {z:'CERDANYA'};
  const sz=streetZone(addr);
  // 01/12/2026: tota Valls d'Andorra es BLAU (nomes el 18-20 continua REA)
  if(sz&&sz.z==='VERMELL'&&at.has('ANDORRA')&&sz.n>=18&&sz.n<=20)return {z:'REA',pt:'Valls d\'Andorra 18-20'};
  if(sz)return sz;
  // a village or barri written inside the address
  let pb=null,ps=0;for(const r of PRULES){const j=r.t.join('');if(j.length>=6&&r.t.every(t=>at.has(t))&&j.length>ps){ps=j.length;pb=r}}
  if(pb)return {z:pb.z};
  if(['RECOGE','RECOGIDA','RETIRAMOS','RETIRA','SUCURSAL','TRANSPORTISTA','AGENCIA','DELEGACION'].some(w=>at.has(w)))return {z:'REA',pt:'Recull a l\'agència'};
  if(![...at].some(t=>!['SEU','URGELL','DURGELL','LLEIDA'].includes(t)&&!/^\d+$/.test(t)))return {z:'REA',pt:'Sense adreça'};
  return {z:'?',alt:'Carrer no trobat a la llista'};
}

// correccions de zona de Borja (02/11/2026): passen per davant de les regles de carrers, no dels punts de concentracio
const CORR909R=[["GUARDA\\W?TOT|^C\\W?TOT\\b", "", "REA", ""], ["RECOG\\w*\\W+(EN\\W+)?(LA\\W+)?(OFICINA\\W+|AGENCIA\\W+)?(DE\\W+)?GLS\\b", "", "REA", ""], ["JOAN\\W+B(UDRIEU|RUDIUE|RUDEU|UDRIEU|RUIDEU|RUDRIEU|RUDIEU)", "SEU|URGELL|URGEL|SEO", "VERMELL", ""], ["(EMERGOL|ERMERGOL|ALMENGOR|ARMENGOL|ARMENGOR|ERMENGOR|ERMEGOL)[^0-9]{0,10}\\b(1[13579]|2[13579]|28|[3-9]\\d|\\d{3,})\\b", "SEU|URGELL|URGEL|SEO", "GROC", "PARTIDA|\\bPDA\\b|\\bPD\\b"], ["MUNT?URULL|MONTURULL", "SEU|URGELL|URGEL|SEO", "BLAU", ""], ["JOAQUI[NM]\\W+VI(STA|OLA|DA)\\b|VIOLA\\W*LA\\W*FUERZA", "SEU|URGELL|URGEL|SEO", "VERD", ""], ["LLOREN.\\W+TOM.S", "", "GROC", "\\b(5[2-9]|[67]\\d|8[0-3])\\b"], ["JAUME\\W+FUSTE[RS]", "SEU|URGELL|URGEL|SEO", "BLAU", ""], ["\\b(4|QUATRE)\\W+PRATS\\b", "SEU|URGELL|URGEL|SEO", "VERMELL", ""], ["EUCATA", "", "CERDANYA", ""], ["CIRCU[MN]+\\W?VAL\\W?L?\\W?ACIO\\W*(S\\W?N\\b|SENSE|SIN)|PARC\\W+(DEL\\W+)?SEGRE|CANOA|KAYAK|CAIAC", "SEU|URGELL|URGEL|SEO", "BLAU", ""], ["TORRE\\W+(DEL?\\W+)?MANRESA", "", "CERDANYA", ""], ["", "^\\W*(ARTEDO|ORTEDO)\\b", "REA", ""], ["\\b(ARTEDO|ORTEDO)\\b", "", "REA", ""], ["", "^\\W*ELLER\\b", "CERDANYA", ""], ["", "PADRINAS", "REA", ""], ["\\bPADRINAS\\b", "", "REA", ""], ["", "ROMANIN|ROMANIU|ROMADRIU", "ORGANYÀ", ""], ["ROMANIN|ROMANIU|ROMADRIU", "", "ORGANYÀ", ""], ["(CTRA|CARRETERA|CRTA)\\W*(DE\\W*|D\\W*)?CERC", "SEU|URGELL|URGEL|SEO", "BLAU", ""], ["^GLS\\b|\\bGLS\\W+(DE\\W+)?(LA\\W+)?SEU", "SEU|URGELL|URGEL|SEO", "REA", ""], ["CENTRE\\W+IND(USTRIAL)?\\W*(LA\\W*)?SEU", "SEU|URGELL|URGEL|SEO|CASTELLCIUTAT", "POLÍGON", ""], ["\\b260\\b.*KM\\W*229\\b|HOTEL\\W+EL\\W+CASTELL", "", "ORGANYÀ", ""], ["\\b260\\b.*KM\\W*230\\b|MOTOR\\W+TARREGA", "", "POLÍGON", ""], ["", "^\\W*CERC\\b", "REA", ""], ["REC\\W+(DELS\\W+)?FRA[RD]ES", "SEU|URGELL|URGEL|SEO", "BLAU", ""], ["PAU\\W*CLAR", "SEU|URGELL|URGEL|SEO", "VERD", ""], ["PAS[QC]UAL(\\W+INGLA)?\\b", "SEU|URGELL|URGEL|SEO", "VERD", ""], ["COSTA\\W+(DE\\W+)?C[AO]RRE(US?|OS)\\b", "SEU|URGELL|URGEL|SEO", "BLAU", ""], ["\\bFRA[YI]?\\.?\\W+(ANDREU\\W+)?CAPELLA", "SEU|URGELL|URGEL|SEO", "VERMELL", ""], ["BARRI\\W+(DE\\W+)?(SANT|ST)\\.?\\W+ANTONI|(260|PUIGCERDA).*KM\\W*225\\b", "", "CERDANYA", ""], ["", "PLACITA", "CERDANYA", ""], ["CABANASSA", "", "CERDANYA", ""], ["", "^MONT?FERER\\b", "ORGANYÀ", ""], ["", "SANTA\\W?CREU", "REA", ""], ["^(CALLE|CARRER|CARRE|C\\/|C\\.|C)\\s*[BCD]\\b(?![\\'´’])(?!\\W*(DE|DEL|DELS|LA|LES|EL|L)\\b)", "SEU|URGELL|URGEL|SEO", "POLÍGON", ""], ["PIRINEU AUTOMOCIO|\\bOTSO\\b", "", "POLÍGON", ""], ["(PELUQUERIA|PERRUQUERIA) NADIA", "SEU|URGELL|URGEL|SEO", "GROC", ""], ["TERMO\\W?N?TRANS\\b", "", "ORGANYÀ", ""], ["SACALEVA", "", "REA", ""], ["SUBINYES|SUBINAS|SUBIÑES", "SEU|URGELL|URGEL|SEO", "ORGANYÀ", ""], ["PORTAL\\W+(DE\\W+)?(LA\\W+)?CERDA", "SEU|URGELL|URGEL|SEO", "BLAU", ""], ["ALT URGELL FIBRA|PARC\\W+14\\b", "SEU|URGELL|URGEL|SEO", "GROC", ""], ["SALORIA\\W*34(?!\\d)", "SEU|URGELL|URGEL|SEO", "GROC", ""], ["CO[MN]P?TAT\\W+D.?URGELL[^0-9]{0,15}\\b(4[02468]|5[02468]|6[0246])\\b", "", "VERD", ""], ["GERMANDAT|NACEX", "SEU|URGELL|URGEL|SEO", "VERD", ""], ["PAPERS PAPE[LR]ERIA|PAPE[LR]ERIA PAPERS", "SEU|URGELL|URGEL|SEO", "GROC", ""], ["", "QUERFORADAT|\\bEL QUER\\b", "CERDANYA", ""], ["QUERFORADAT", "", "CERDANYA", ""], ["PLA DE (SANT|ST\\.?) TIRS|PARDEVILA", "", "ORGANYÀ", ""], ["", "VANSA|FORNOLS", "REA", ""], ["VANSA|FORNOLS|CAL BARRANQUET", "", "REA", ""], ["\\bM[OU]NT[OU]RR?U?LL?\\b", "SEU|SEO|URGEL|^$", "BLAU", "NAVARRI|IGLESIAS"], ["SERRAT (DE )?(LA )?CAPELLA", "", "BLAU", ""], ["VALLS (D.?|DE )?ANDORRA|\\bAV\\w*\\W+(DE\\W+)?(LES\\W+|LAS\\W+)?(VALLS|BAIS)\\b(?!\\W+(D\\W*|DE\\W+)?(VALIRA|AGUILAR))", "SEU|SEO|URGEL|^$", "BLAU", ""], ["LLOREN[CS][^0-9]{0,25}\\b(5[2-9]|[67]\\d|8[0-3])\\b", "", "VERD", ""], ["CO[MN]P?TAT D.?URGELL[^0-9]{0,15}\\b(57|59)\\b", "", "VERD", ""], ["SETURIA[^0-9]{0,15}\\b(62|64|95|97)\\b", "", "VERD", ""], ["CIRCU[MN]+\\W?VAL[^0-9]{0,15}\\b(71|73|75|77|82)\\b", "", "VERD", ""], ["PLA DE CODINA", "", "CERDANYA", ""], ["CODINA", "", "GROC", "POLIGON|\\bPOL\\b|INDUSTRI"], ["LL?E?S?TERI", "", "VERD", "\\b(NAU|NAVE|NAV)\\s*6\\b"], ["PLA DE LES FORQUES", "", "BLAU", ""], ["COSTA CARREU", "", "BLAU", ""], ["PATI PALAU", "", "BLAU", ""], ["SOSTRES", "", "GROC", ""], ["AURELI.? CAPMANY|AURELIA CAMPNAY", "", "BLAU", ""], ["TOMAS I COSTA|TOMS I COSTA|LLORENS I COSTA|LLORENC I COSTA", "", "GROC", ""], ["CANTACORB", "", "REA", ""], ["", "PALLEROLS", "REA", ""], ["145.*KM\\W*9\\b", "", "LA FARGA", ""], ["", "145.*KM\\W*9\\b", "LA FARGA", ""], ["CALLE B NAVE 18|C B NAU 18|SEUR", "", "POLÍGON", ""], ["SANT CLIMENT", "", "ORGANYÀ", ""], ["PARC\\W+49", "", "VERD", ""], ["\\b(DR|DOCTOR)\\.? ROBERT", "", "ORGANYÀ", ""], ["", "ANDORRA LA VELLA|ESCALDES|ENCAMP|ORDINO|CANILLO|LA MASSANA|SANT JULIA DE LORIA", "REA", ""], ["CASTELLCIUTAT|CASERNA|REC DELS NOGUERS|COSTA (DE LA )?CIUTADELLA|SANT ISIDRE|TERRATS|\\bBOLA\\b|MERCADAL|\\bHORTAL\\b|PORQUES|MARC COMES|CINTO VERDAGUER|MOSSEN JACINT VERDAGUER DE CASTELL|VINYETA|\\bARBRE\\b|SANT SEBASTIA|TORRE SOLSONA", "", "ORGANYÀ", "POLIGON|\\bPOL\\b|INDUSTRI|GERMANDAT|JACINT"], ["", "CASTELLCIUTAT", "ORGANYÀ", "POLIGON|\\bPOL\\b|INDUSTRI|GERMANDAT|JACINT"], ["JUEUS|MURALLA|\\bPOU\\b|\\bESTRET\\b|HERCULES|GRAELL|PORTAL D.?.?ANDORRA|GARRIGA|\\bMONT\\b|\\bRODA\\b", "SEU|URGELL|^$", "BLAU", ""], ["(PARTIDA|PDA|PD)\\.? (DE )?SANT ERMENGOL", "", "BLAU", ""], ["POBLE ?SEC|ALT PIR[IE]NEU|BAIXOS.{0,6}CAL[BV]IN", "", "BLAU", ""], ["", "POBLE ?SEC|COSTA ?CARREUS|BAIXOS.{0,6}CAL[BV]IN", "BLAU", ""], ["\\bSARDINA\\b", "SEU|SEO|URGEL|^$", "REA", ""], ["HORTS? (DEL? )?MOLI VELL", "SEU|SEO|URGEL|^$", "REA", ""], ["MAMPO", "SEU|SEO|URGEL|^$", "BLAU", ""], ["", "^(?!.*BELLPU).*AGUILAR", "ORGANYÀ", "BELLPU"], ["SALORIA[^0-9]{0,6}\\b34\\b", "", "GROC", ""], ["SALORIA\\W*83(?!\\d)", "", "VERD", ""], ["SALORIA[^0-9]{0,6}\\b64\\b", "", "VERD", ""], ["CONDADO DE URGEL+[^0-9]{0,15}\\b(57|59)\\b", "", "VERD", ""], ["COMPTAT D.?URGELL[^0-9]{0,15}\\b42\\b", "", "VERD", ""], ["BOIXADERA", "SEU|URGELL", "GROC", "SEGLA"], ["\\bDE JESUS\\b", "SEU|URGELL", "BLAU", ""], ["OFICINA GLS", "", "REA", ""], ["^\\W*GLS\\b", "", "REA", ""], ["\\bSECTOR [A-F]\\b.*\\bNA[UV]", "", "POLÍGON", ""], ["\\bPG\\W*IND", "", "POLÍGON", ""], ["POLA ?SEC", "", "BLAU", ""], ["\\bESTAH?O\\b", "", "REA", ""], ["BARQUERES", "", "REA", ""], ["PORTAL (DE )?CERDANYA", "", "BLAU", ""], ["\\bSANT ANTONI\\b", "SEU|URGELL|^$", "CERDANYA", ""], ["\\b(CENTRE|CTRE|CENTRO|CTRO)\\.? IND", "SEU|URGELL|CASTELLCIUTAT", "POLÍGON", "\\b(NAU|NAVE|NAV)\\s*6\\b|\\bN\\W?260\\b"], ["ARAVELL\\W*\\/?\\W*BELLESTAR", "", "ORGANYÀ", ""], ["", "GUILS DEL CANTO", "REA", ""], ["", "PLA DE SANT TIRS", "ORGANYÀ", ""], ["", "^ANSERA", "LA FARGA", ""], ["(CAMINO REAL|CAMI RAL)\\W+(DE\\W+)?CERDANYA", "SEU|URGELL", "BLAU", ""], ["COLL DEL PENDIS", "", "CERDANYA", ""], ["SEGALES", "", "REA", ""], ["\\bC\\W?14\\b.*\\bKM\\W*17\\d\\b", "", "ORGANYÀ", ""], ["^\\W*((PLACA|PL|PZA|PLAZA)\\.?\\W*)?(DE\\W+|D.)?ESPANY?A\\b|\\b(PLACA|PL|PZA|PLAZA)\\.?\\W+(DE\\W+|D.)?ESPANY?A\\b", "SEU|URGELL|URGEL|SEO|^$", "BLAU", ""]];const CORR909N=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ');function CORR909(ad,loc){const A=CORR909N(ad),L=CORR909N(loc);for(const [a,l,z,x] of CORR909R){if(!a&&!l)continue;if(a&&!new RegExp(a).test(A))continue;if(l&&!new RegExp(l).test(L))continue;if(x&&new RegExp(x).test(A))continue;return z}return null}
// concentration points and pickup-at-agency, then the street/village zone
function zoneOf(addr,loc,cp,ps){
  const at=new Set(ztoks(addr).filter(t=>!STOP.has(t)));const raw=String(addr??'').toUpperCase();const P=String(ps??'').toUpperCase().trim();
  const num=()=>{const a=ztoks(addr);for(const w of a)if(/^\d{1,4}$/.test(w))return +w;return null};
  const has=w=>at.has(w),n=num();
  if(/AGENCIA COLABORADORA/.test(P)||(has('LLETERIES')&&(has('NAU')||has('NAVE'))&&(/\b(NAU|NAVE)\W*6\b/.test(raw))))return {z:'REA',pt:'Lleteries nau 6'};
  if(/RECOLLIT/.test(P))return {z:'BLAU',pt:'PS Recollit i Entregat'};
  if(/B42877704|MADAHE|RAPIDAND/.test(raw)||(/^\s*(CALLE|CARRER|CL|C)\s*[\/.]?\s*E\b/.test(raw)&&/CASTELLCIUTAT|SEU|URGELL|MONTFERRER|^\s*$/.test(String(loc??'').toUpperCase()))||/MADAHE/.test(P)||(has('E')&&(has('POLIGON')||has('ZI')||has('SECTOR')||has('NAVE'))))return {z:'POLÍGON',pt:'Madahe / Rapidand'};
  // v-07/12/2026: polígon de La Seu (carrers A-F, també amb prefix de client «RJPHJ Calle E 13») = POLÍGON; el carrer E = Madahe. Organyà només fa el polígon de Montferrer
  {const LU=String(loc??'').toUpperCase(),CPS=String(cp??'').replace(/\D/g,'');const pm=raw.match(/(?:^|[\s,.;])(?:CALLE|CARRER|CL|C)\s*[\/.]?\s*([A-F])(?=\s*[,.]?\s*(?:(?:NAU|NAVE|NAV|N)\W*)?\d|\s*$|\s*[,.]\s*(?:NAU|NAVE))/);
   if(pm&&!/MONTFERRER|BALCO/.test(LU)&&(/CASTELLCIUTAT|SEU|URGELL|^\s*$/.test(LU))&&(!CPS||CPS==='25710'||CPS==='25700'))return pm[1]==='E'?{z:'POLÍGON',pt:'Madahe / Rapidand'}:{z:'POLÍGON'};}
  if(/MARTIMOTOS/.test(raw)||/MARTIMOTOS/.test(P))return {z:'ORGANYÀ'};
  const base=baseZone(addr,loc,cp);
  let pt='';
  if(has('GRAPATS')||((has('ESTACIO')||has('ESTACION'))&&[...at].some(w=>/^AUTOBUS/.test(w))))pt='Grapats';
  else if(/GO ?PACK/.test(P)||/GO ?PACK/.test(raw)||(has('CANONGES')&&n===52))pt='Go Pack Express';
  else if(has('STASH')||(base.z==='BLAU'&&has('MAJOR')&&n===6))pt='Stash';
  else if(has('CAPICUA')||(has('CAP')&&has('CUA'))||(has('MAJOR')&&n===53&&base.z==='VERMELL'))pt='Cap i Cua';
  else if((has('PEPE')&&has('DALDA'))||(has('REGENCIA')&&n===17))pt='Pepe y Dalda';
  else if(has('SALORIA')&&n===83)pt='Maido';
  else if(has('CARLIN')||(has('SALORIA')&&n===30))pt='Carlin';
  // v-12/2026: Celina ja no existeix; Saloria 34 es GROC
  else if(has('MONT')&&(base.z==='BLAU'||base.z==='VERMELL')&&!has('ANDORRA'))pt='Grapats';
  else if(P&&!/LOCKER/.test(P))pt=P.replace(/^PS\s+/,'');
  else if(/LOCKER/.test(P))pt='Locker agència';
  if(/LUI/.test(P)&&/LEI/.test(P))pt='Lui & Lei';
  if(/PETRONOR/.test(P))pt='Petronor Organyà';
  if(/TIA MAR/.test(P)||(has('CANONGES')&&n===41))pt='Tia María';
  // a delivery point fixes the zone, whatever the recipient's own address says
  const PZ={'Grapats':'BLAU','Go Pack Express':'BLAU','Stash':'BLAU','Pepe y Dalda':'VERD','Maido':'VERD','Carlin':'GROC','Lui & Lei':'VERMELL','Locker agència':'REA','Petronor Organyà':'ORGANYÀ','Cap i Cua':'VERMELL','Tia María':'BLAU'};
  if(PZ[pt])return {z:PZ[pt],pt};
  const kz=CORR909(addr,loc);
  // v-16/12/2026 (Borja): Centre Industrial La Seu / Lleteries = R1 (POLÍGON), encara que l'adreça porti N-260; la nau 6 continua sent l'agència i el Ptge. Lleteries (centre) continua VERD
  {const LC=String(loc??'').toUpperCase().trim(),C5=String(cp??'').replace(/\D/g,'');
   if(kz!=='REA'&&(!C5||C5==='25700'||C5==='25710')&&!/MONTFERRER/.test(LC)&&(!LC||C5==='25700'||/SEU|SEO|URGEL|CASTELLCIUTAT/.test(LC))){
    const ci=/\b(CENTRE|CENTRO|CTRE|CTRO|CTR|CTRA|C)\W*IND(USTR\w*L)?\b/.test(raw),ll=/\bLL?E?S?TERI|\bLL?ECHER/.test(raw),pis=/\b\d{1,2}(?:º|ª|°|N|R|T|E|A|O|ER|RA|ERA|DA|NA|NDA|ON)\W+\d{1,2}(?:º|ª|°|N|R|T|E|A|O|ER|RA|ERA|DA|NA|NDA|ON)?\b|\b(?:PIS|PISO|PTA|PORTA|PUERTA)\b/.test(raw);
    if(ci||(ll&&(/\b(NAU|NAVE|NAV|IND|INDUSTRIAL|POL|POLIGON|POLIGONO)\b|260/.test(raw)||!pis&&!/\b(PASS?ATGE|PASSTGE|PASAJE|PSTG|PSTGE|PTGE|PTG|PJE|CARRER|CALLE|C|CL|PLA.A|PLAZA|PL|P)\b/.test(raw))))return ll&&/\b(NAU|NAVE|NAV)\W*6\b/.test(raw)?{z:'REA',pt:'Lleteries nau 6'}:{z:'POLÍGON',pt};}}
  if(kz&&!base.pt)return {z:kz,pt};
  return {...base,pt:base.pt||pt};
}

zoneOf.COL = ZONES;
return zoneOf;
  })();

  // v-NOM: si el camp d'adreça no porta carrer (buit o només número), el carrer sovint és a la línia del nom/empresa
  // (remitents internacionals: «Judith … Carrera de lOrri. TIENDA BEEP» + adreça «16»)
  const VIA909 = /\b(?:CALLE|CARRERA|CARRERO|CARRER|AVDA|AVGDA|AVENIDA|AVINGUDA|AV|PASSEIG|PASEO|PG|PLAÇA|PLACA|PLAZA|PL|CARRETERA|CTRA|CRTA|PASSATGE|PASAJE|PTGE|TRAVESSIA|TRAVESIA|PARTIDA|CAMI|CAMINO|RAMBLA|CL)\b\.?\s*|\bC\s*\/\s*|\bC\.\s+/i;
  function adrecaDelNom(ad, nom) {
    const a = String(ad || '').trim();
    if (/[A-Za-zÀ-ÿ]{3,}/.test(a)) return '';
    const n = String(nom || ''), m = n.match(VIA909); if (!m) return '';
    const resta = n.slice(m.index + m[0].length).split(/[.;]\s|\s[-–]\s|\s{2,}/)[0].replace(/\b([ldLD])(?=[A-ZÀ-Ú][a-zà-ú])/g, '$1 ');
    if (!/[A-Za-zÀ-ÿ]{3,}/.test(resta)) return '';
    return (m[0].replace(/carrera/i, 'Carrer').trim() + ' ' + resta + ' ' + a).replace(/\s+/g, ' ').trim();
  }
  // zona amb el nom com a reserva: retorna {…zona, ad} (ad = adreça que s'ha fet servir)
  function zonaAmbNom(ad, nom, loc, cp, ps) {
    let z = {}; try { z = zonaNova(ad, loc, cp, ps) || {}; } catch (e) { }
    const sense = !z.z || z.z === '?' || z.pt === 'Sense adreça';
    if (sense && !/[A-Za-zÀ-ÿ]{3,}/.test(String(ad || ''))) {
      const an = adrecaDelNom(ad, nom);
      if (an) { try { const z2 = zonaNova(an, loc, cp, ps) || {}; if (z2.z && z2.z !== '?') return { ...z2, ad: an, delNom: 1 }; } catch (e) { } }
      // un punt de concentració escrit al nom (p. ex. «GRAPATS», «CAP I CUA») amb l'adreça buida
      try { const z3 = zonaNova(String(nom || '') + ' ' + String(ad || ''), loc, cp, ps) || {}; if (z3.pt && z3.z && z3.z !== '?' && z3.z !== 'REA') return { ...z3, ad: String(nom || '') + ' ' + String(ad || ''), delNom: 1 }; } catch (e) { }
    }
    return { ...z, ad };
  }



  const COL = zonaNova.COL;
  const ESP = {
    AGENCIA: { bg: '#1f2a44', fg: '#fff' }, REP: { bg: '#e11d48', fg: '#fff' }, CAMI: { bg: '#f59e0b', fg: '#1d1a0a' },
    LLIURAT: { bg: '#6b7280', fg: '#fff' }, PS: { bg: '#c2185b', fg: '#fff' }, NO: { bg: '#8a94a6', fg: '#fff' }, ERR: { bg: '#b91c1c', fg: '#fff' }
  };
  const SAY = { REA: 'Rea', VERMELL: 'Vermell', VERD: 'Verd', GROC: 'Gròc', BLAU: 'Blau', 'ORGANYÀ': 'Organyà', CERDANYA: 'Cerdanya', 'LA FARGA': 'La Farga', 'POLÍGON': 'Polígon' };

  // ================= UTILITATS =================
  const W = window;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dataMs = v => { const ms = +String(v || '').replace(/[^\d]/g, ''); return ms ? new Date(ms) : null; };
  const ddmm = d => d ? String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') : '';
  const hhmm = d => d ? String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '';
  const eur = n => (+n || 0).toLocaleString('ca-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const NOM_ESTAT = { '-10': 'GRABADO', 0: 'MANIFESTADA', 1: 'RETENIDA', 2: 'EN TRÀNSIT', 3: 'EN DELEGACIÓ', 5: 'ANUL·LADA', 6: 'EN REPARTO', 7: 'LLIURAT', 8: 'LLIURAMENT PARCIAL', 9: 'EMMAGATZEMAT', 10: 'DEVOLTA', 11: 'PENDENT DADES', 12: 'DEVOLTA AL CLIENT', 13: 'POSSIBLE DEVOLUCIÓ', 14: 'SOL·LICITUD DEVOLUCIÓ', 15: 'EN DEVOLUCIÓ', 16: 'EN DELEGACIÓ ORIGEN', 17: 'DESTRUÏT', 18: 'RETINGUT ORDRE PAGAMENT', 19: 'EN PLATAFORMA DESTÍ', 20: 'TANCAT SINISTRE', 21: 'RECANALITZADA', 22: 'LLIURAT EN PS', 23: 'DEVOLUCIÓ PREPARADA', 24: 'RECOLLIDA PREPARADA', 25: 'RECEPCIONAT EN PS', 50: 'PRECONFIRMADA', 51: 'LLIURAMENT ANUL·LAT', 90: 'TANCAT', 91: 'AMB INCIDÈNCIA' };
  const PREMIUM = (h, s) => { h = +h; s = +s; if (h === 0 && (s === 1 || s === 8)) return '10:30'; if (h === 2 && [1, 2, 21, 62].includes(s)) return '14H'; return ''; };

  // ================= ATLAS =================
  let TOK = null;
  async function token(nou) {
    if (TOK && !nou) return TOK;
    const t = await (await W.fetch('/shippingfinder/index', { credentials: 'include' })).text();
    const m = t.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/) || t.match(/value="([^"]+)"[^>]*name="__RequestVerificationToken"/);
    if (!m) throw new Error('SESSIO');
    TOK = m[1]; return TOK;
  }
  const BASE = { fltCode: '', fltDateFrom: '', fltDateTo: '', fltOrigin: '', fltPosting: '909', fltHighlighted: 'false', fltRed: '-1', fltTsp: '-1', fltLastStatus: 'true', fltLastIncidence: 'true', fltTypeCode: '0', fltTypeAduanaFile: '-1', page: '1', rows: '20' };
  async function atlas(extra, reintent) {
    const tok = await token(reintent);
    const C = Object.assign({}, BASE, extra), p = new URLSearchParams();
    for (const k in C) p.append('searchCriteria[' + k + ']', C[k]);
    ['OrderBy', '', 'Order', '', 'draw', '0', 'start', '0', 'length', '0'].forEach((v, i, a) => { if (i % 2 === 0) p.append(v, a[i + 1]); });
    p.append('__RequestVerificationToken', tok);
    try {
      const r = await W.fetch('/ShippingFinder/GetShippings', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body: p.toString() });
      const j = await r.json();
      return (j && j.data && j.data.shippingInfoList) || [];
    } catch (e) {
      if (!reintent) return atlas(extra, true);
      throw e;
    }
  }
  // expedició, codi de barres de l'etiqueta o referència (prova les variants de les etiquetes llargues)
  async function perCodi(code) {
    const n = String(code).toUpperCase().replace(/[^0-9A-Z]/g, '');
    const vs = [n];
    if (/^\d{15,}$/.test(n)) vs.push(n.slice(-14), n.slice(0, 14));
    if (/^\d{13,}$/.test(n)) vs.push(n.slice(-12, -1), n.slice(-11));
    if (/^\d{12}$/.test(n)) vs.push(n.slice(0, 11));
    if (/^0+\d/.test(n)) vs.push(n.replace(/^0+/, ''));
    for (const v of [...new Set(vs)]) {
      const L = await atlas({ fltCode: v });
      if (L.length) return L;
    }
    return [];
  }
  // última lectura de zona del tracking operatiu: a [999], a [Rpt 3], a [700012]...
  async function zonaOP(x) {
    try {
      const r = await W.fetch('/ShippingFinder/GetTrackingOP/?CodExp=' + encodeURIComponent(x.ShippingId) + '&CodPlaza=' + encodeURIComponent(x.SourceSquareId || ''), { credentials: 'include' });
      const j = await r.json(); const L = (j && j.Data) || [];
      for (let i = L.length - 1; i >= 0; i--) {
        const m = String(L[i].evento || '').match(/\ba \[([^\]]+)\]/);
        if (m) { const d = dataMs(L[i].fecha); return { z: m[1].trim(), d }; }
      }
    } catch (e) { }
    return null;
  }

  // v1.17: última incidència (i solució posterior) del registre de seguiment d'Atlas
  async function incidOP(x) {
    try {
      const r = await W.fetch('/ShippingFinder/GetTrackingLog/?CodExp=' + encodeURIComponent(x.ShippingId) + '&CodPlaza=' + encodeURIComponent(x.SourceSquareId || ''), { credentials: 'include' });
      const j = await r.json(); const L = ((j && j.Data) || []).map(e => ({ t: String(e.tipo || '').toUpperCase(), d: dataMs(e.fecha), c: e.codigo, ev: String(e.evento || '').replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim() })).filter(e => e.d).sort((a, b) => a.d - b.d);
      let inc = null, sol = null, rep = null, req = null, psNom = '';
      L.forEach((e, i) => {
        if (e.t === 'INCIDENCIA') { inc = e; sol = null; }
        else if (e.t === 'SOLUCION' && inc) sol = e;
        if (e.t === 'ESTADO' && +e.c === 6) rep = e;
        const mp = e.ev.match(/Derivado a ParcelShop[^(]*\(([^)]+)\)/i);
        if (mp) psNom = mp[1].split('-')[0].replace(/^PS\s+/i, '').trim();
        if (e.t === 'SOLUCION' && (+e.c === 51 || /PASARAN A RECOGER/i.test(e.ev)) || (e.t === 'SOLUCION' && (+e.c === 34 || /Derivada a ParcelShop/i.test(e.ev)))) {
          const tipus = (+e.c === 51 || /PASARAN A RECOGER/i.test(e.ev)) ? 'REA' : 'PS';
          const prev = L.slice(Math.max(0, i - 3), i + 1).some(q => q.t === 'INCIDENCIA' && (+q.c === 81 || +q.c === 96 || /CLIENTE|DESTINATARIO/i.test(q.ev)));
          const via = (e.ev.split('--')[1] || '').trim();
          req = { tipus, d: e.d, via, client: prev || /MyGLS|WEB|CLIENTE|DESTINATARIO/i.test(e.ev) };
        }
      });
      if (req && req.tipus === 'PS') req.ps = psNom;
      return { inc, sol, rep, req };
    } catch (e) { return null; }
  }
  const esAvui = d => { if (!d) return false; const a = new Date(), b = new Date(d); return a.toDateString() === b.toDateString(); };
  const intentAvui = ic => !!(ic && ic.inc && ic.rep && esAvui(ic.inc.d) && esAvui(ic.rep.d) && ic.inc.d >= ic.rep.d);
  const netEv = t => String(t || '').replace(/^(INCIDENCIA|SOLUCION(ADA)?)\s*-\s*/i, '').replace(/\(Anotado[^)]*\)/gi, '').replace(/\s*--\s*$/, '').replace(/\s*--\s*/g, ' — ').trim();
  function blocReq(ic) {
    const q = ic && ic.req; if (!q) return '';
    const qui = q.client ? 'EL CLIENT' : 'AGÈNCIA';
    const quan = ddmm(q.d) + ' ' + hhmm(q.d) + (esAvui(q.d) ? ' (AVUI)' : '') + (q.via ? ' · ' + esc(q.via) : '');
    return q.tipus === 'REA'
      ? `<div class="inc req rea"><div class="it">${qui === 'EL CLIENT' ? 'EL CLIENT VE A BUSCAR-LO (REA)' : 'PASSARAN A RECOLLIR A L\'AGÈNCIA (REA)'}</div><div class="is">Sol·licitat ${quan}. No el posis a repartiment.</div></div>`
      : `<div class="inc req ps"><div class="it">${qui === 'EL CLIENT' ? 'EL CLIENT L\'HA DERIVAT A PARCELSHOP' : 'DERIVAT A PARCELSHOP'}</div><div class="im">${esc(q.ps || 'ParcelShop')}</div><div class="is">${quan}</div></div>`;
  }
  const veuReq = ic => { const q = ic && ic.req; if (!q) return ''; return q.tipus === 'REA' ? 'Rea' : (q.client ? 'Derivat pel client' : ''); };
  function blocInc(ic) {
    if (!ic) return '';
    const { inc, sol, rep } = ic;
    const repTxt = rep ? `<div class="g">Última sortida a repartiment: <b>${ddmm(rep.d)} ${hhmm(rep.d)}</b>${esAvui(rep.d) ? ' (AVUI)' : ''}</div>` : '';
    if (!inc) return `<div class="inc ok"><div class="it">SENSE INCIDÈNCIES</div>${repTxt}</div>`;
    const av = intentAvui(ic), hoy = esAvui(inc.d);
    return `<div class="inc ${av ? 'avui' : 'vella'}">
      <div class="it">${av ? 'INTENTAT AVUI · ' + hhmm(inc.d) : (hoy ? 'INCIDÈNCIA AVUI (no és intent de repartiment) · ' + hhmm(inc.d) : 'ÚLTIMA INCIDÈNCIA · ' + ddmm(inc.d) + ' ' + hhmm(inc.d))}</div>
      <div class="im">${esc(netEv(inc.ev))}</div>
      ${sol ? `<div class="is">Solució ${ddmm(sol.d)} ${hhmm(sol.d)}: <b>${esc(netEv(sol.ev))}</b></div>` : '<div class="is">Sense solució posterior</div>'}
      ${repTxt}
    </div>`;
  }

  // ================= DECISIÓ: ON L'HE DE BUSCAR? =================
  // Registre «SENSE ZONA» al full ASSIGNACIÓ REPARTO 909 (un per expedició i dia)
  const SZ_URL = 'https://script.google.com/macros/s/AKfycbyiKaK7NFLJ6LZmVSshBMeM9Y__67SjRbcl8aQxAHS8HnDxYyfFpSH1r2Tm6YI-NYs/exec', SZ_K = 'sz909-d8d14c1858a4';
  const szVist = new Set();
  function logSZ(x) {
    try {
      const s = v => (v == null ? '' : String(v).trim());
      const exp = s(x.ShippingId); if (!exp || szVist.has(exp)) return; szVist.add(exp);
      let fpe = ''; try { const ms = +s(x.EstimatedDate).replace(/[^\d]/g, ''); if (ms) fpe = new Date(ms).toISOString().slice(0, 10); } catch (e) { }
      const q = new URLSearchParams({ k: SZ_K, a: 'sz', o: 'Zona Recepció', codi: s(x.Barcode), exp, adr: s(x.PostingAddress), pob: s(x.PostingCity), cp: s(x.PostingSourceCode), nom: s(x.PostingName), fpe });
      fetch(SZ_URL + '?' + q, { mode: 'no-cors' }).catch(() => {});
    } catch (e) { }
  }
  const VP909 = { 'Grapats': 'Grapàts', 'Cap i Cua': 'Capicúa', 'Maido': 'Mai-dó!', 'Pepe y Dalda': 'Pepe y Dalda', 'Stash': 'Estàsh!', 'Go Pack Express': 'Gopàck', 'Carlin': 'Carlín', 'Lui & Lei': 'Lúi Lèi', 'PS Recollit i Entregat': 'Riesele', 'Madahe / Rapidand': 'Madahe', 'Lleteries nau 6': 'Rea', 'Locker agència': 'Locker' }; const veuPunt909 = pt => (VP909[pt] || String(pt || '').replace(/^PS\s+/i, ''));
  function decideix(x, op) {
    const s = +x.StatusId;
    const P = String(x.nombrePSDestino || '').trim();
    const zr = zonaAmbNom(x.PostingAddress, x.PostingName, x.PostingCity, x.PostingSourceCode, P);
    const zc = zr.z || '?';
    if (!zr.z) logSZ(x);
    const colorZona = { t: zc === 'REA' ? 'AGÈNCIA' : zc === '?' ? 'ZONA ?' : zc, c: COL[zc] || COL['?'], say: (zr.pt && zc !== 'REA' && zc !== '?') ? veuPunt909(zr.pt) : (SAY[zc] || '') };
    const opz = op ? op.z : '';
    const opTxt = op ? opz + (op.d ? ' · ' + ddmm(op.d) + ' ' + hhmm(op.d) : '') : '';
    const rpt = opz.match(/^Rpt\s*(\d+)/i);
    const mz = opz.match(/^(?:Zona\s*)?(\d+)$/i); const num = mz ? +mz[1] : null;

    if ([7, 8, 22, 50].includes(s)) return { gran: 'JA LLIURAT', c: ESP.LLIURAT, sub: 'Atlas el dona per lliurat (' + (NOM_ESTAT[s] || s) + ').', say: 'Ja lliurat' };
    if ([-10, 0, 2, 16, 19, 21, 24].includes(s)) return { gran: 'NO HA ARRIBAT', c: ESP.CAMI, sub: 'Encara no és a la nau (' + (NOM_ESTAT[s] || s) + ').' + (x.EstimatedDate ? ' Data prevista: ' + ddmm(dataMs(x.EstimatedDate)) + '.' : ''), say: 'No ha arribat' };
    if (s === 25) return /LOCKER/i.test(P)
      ? { gran: 'LOCKER GLS', c: ESP.PS, sub: 'És al Locker GLS de l\'entrada: el client l\'obre amb el PIN o QR de GLS.', say: 'Locker' }
      : { gran: 'AL PARCELSHOP', c: ESP.PS, sub: 'Recepcionat a ' + P.replace(/^PS\s+/i, '') + '.', say: 'Parcel shop' };
    if ([10, 12, 13, 14, 15, 23, 5, 17, 20, 90, 51].includes(s)) return { gran: 'REVISAR', c: ESP.ERR, sub: 'Estat a Atlas: ' + (NOM_ESTAT[s] || s) + '. Mira la zona de devolucions o pregunta.', say: 'Revisar', alt: colorZona };

    // a la fulla d'un repartidor (no la 10, que és la nau)
    if (rpt && +rpt[1] !== 10 && s === 6)
      return { gran: 'REPARTIDOR R' + rpt[1], c: zc === '?' ? ESP.REP : colorZona.c, sub: 'Assignat a la fulla del R' + rpt[1] + '. Si la furgoneta encara no ha sortit, busca\'l a la zona ' + colorZona.t + '; si ja ha sortit, és a la furgoneta.', say: 'Repartidor ' + rpt[1] + '. ' + colorZona.say, alt: colorZona, op: opTxt };
    // guardat a l'agència: fulla 10 (NAU), 400 emmagatzemat o estanteria
    if ((rpt && +rpt[1] === 10) || s === 9 || num === 400 || (num && num >= 700000))
      return { gran: 'AGÈNCIA', c: ESP.AGENCIA, sub: (s === 9 || num === 400 || (num && num >= 700000) ? 'Emmagatzemat a l\'agència' + (num && num !== 999 && num !== 1000 ? ' (zona ' + num + ')' : '') : 'Fulla 10 · NAU (guardat a l\'agència)') + '.', say: 'Agència', op: opTxt, alt: colorZona };

    // a la nau, classificat per zones de repartiment
    let sub = '';
    if (zr.pt) sub = 'Punt: ' + zr.pt + '. ';
    if (P && !/LOCKER|AGENCIA COLABORADORA/i.test(P)) sub += 'Derivat a ParcelShop ' + P.replace(/^PS\s+/i, '') + '. ';
    if (zc === '?') sub += (zr.alt ? zr.alt + '. ' : '') + 'No reconec el carrer: mira l\'adreça i la zona per carrer. ';
    if (num === 1000) sub += 'Atlas el té a INCIDÈNCIES (1000): pot ser a la gàbia d\'incidències. ';
    if (num === 2000) sub += 'Atlas el té a la 2000 (no accepta / falten dades). ';
    if (s === 91) sub += 'Té una incidència oberta. ';
    return { gran: colorZona.t, c: colorZona.c, sub: sub.trim(), say: colorZona.say || (zc === '?' ? 'Zona no trobada' : ''), op: opTxt };
  }

  // ================= SO I VEU =================
  let soOn = (() => { try { return localStorage.getItem(K_SO) !== '0'; } catch (e) { return true; } })();
  let AC = null;
  function beep(ok) {
    if (!soOn) return;
    try { AC = AC || new AudioContext(); const seq = ok ? [[880, 0], [1320, .12]] : [[300, 0], [220, .2]]; seq.forEach(([f, t]) => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.value = .2; o.connect(g); g.connect(AC.destination); o.start(AC.currentTime + t); o.stop(AC.currentTime + t + .14); }); } catch (e) { }
  }
  function parla(t) {
    if (!soOn || !t) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); const vs = speechSynthesis.getVoices(); const v = vs.find(x => /^ca/i.test(x.lang)) || vs.find(x => /^es/i.test(x.lang)); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'ca-ES'; try { if (Object.values(VP909).some(w => t.includes(w))) u.rate = 0.85; } catch (e) { } u.volume = 1; speechSynthesis.speak(u); } catch (e) { }
  }

  // ================= PANTALLA =================
  const CSS = `
  #zr909{position:fixed;inset:0;z-index:2147483000;background:#eef0f8;font-family:'Segoe UI',Arial,sans-serif;color:#0b1446;display:flex;flex-direction:column}
  #zr909 *{box-sizing:border-box}
  #zr909 header,#zr909 .cerca,#zr909 .llegenda{flex:none}
  #zr909 header{position:static!important;height:auto!important;width:auto!important;top:auto!important;background:#061ab1;color:#fff;display:flex;align-items:center;gap:10px;padding:6px 14px}
  #zr909 header h1{font-size:18px;margin:0;padding:0;flex:1;line-height:1.25;height:auto;color:#fff}#zr909 header h1 b{color:#ffd400}
  #zr909 header button{background:#ffd400;color:#061ab1;border:0;border-radius:8px;padding:5px 10px;font-weight:800;font-size:14px;cursor:pointer}
  #zr909 header button.x{background:#fff2}
  #zr909 .cerca{display:flex;gap:10px;padding:8px 14px}
  #zr909 .cerca input{flex:1;font-size:26px;font-family:Consolas,monospace;padding:7px 14px;border:3px solid #061ab1;border-radius:12px;outline:none;min-width:0}
  #zr909 .cerca button{font-size:22px;font-weight:800;border:0;border-radius:12px;padding:0 26px;background:#061ab1;color:#fff;cursor:pointer}
  #zr909 main{flex:1;display:flex;gap:12px;padding:0 14px 10px;min-height:0}
  #zr909 .res{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0;overflow:auto}
  #zr909 .gran{border-radius:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14px 20px;min-height:min(44vh,360px);flex:none;box-shadow:0 4px 14px #0b144633}
  #zr909 .gran .t1{font-size:clamp(14px,2.6vh,22px);font-weight:700;opacity:.85;text-transform:uppercase;letter-spacing:2px}
  #zr909 .gran .t2{font-size:clamp(44px,min(10vw,17vh),150px);font-weight:900;line-height:1.05;word-break:break-word}
  #zr909 .gran .t3{font-size:clamp(15px,2.8vh,24px);font-weight:600;margin-top:6px;max-width:900px}
  #zr909 .gran .alt{margin-top:8px;font-size:clamp(15px,2.6vh,22px);font-weight:800;border-radius:10px;padding:6px 16px;border:3px solid #fff}
  #zr909 .fit{background:#fff;border-radius:14px;padding:8px 14px;font-size:15px;box-shadow:0 2px 8px #0b144622;line-height:1.5}
  #zr909 .fit .c{font-family:Consolas,monospace;font-weight:800;font-size:19px;color:#061ab1}
  #zr909 .fit .g{color:#5a6290}
  #zr909 .fit.ff{display:flex;align-items:stretch;gap:14px}
  #zr909 .fit .fi{flex:1;min-width:0}
  #zr909 .fpeG{flex:none;width:clamp(220px,36%,520px);border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px 12px;text-align:center;line-height:1.05}
  #zr909 .fpeG .l{font-size:clamp(16px,2.6vh,26px);font-weight:800;letter-spacing:3px;opacity:.9}
  #zr909 .fpeG .d{font-size:clamp(48px,9vh,110px);font-weight:900}
  #zr909 .fpeG .e{font-size:clamp(22px,4vh,44px);font-weight:900;letter-spacing:1px}
  #zr909 .bd{display:inline-block;border-radius:6px;padding:1px 8px;font-size:14px;font-weight:800;color:#fff;background:#7c3aed;margin-left:6px;vertical-align:middle}
  #zr909 .inc{border-radius:14px;padding:10px 16px;margin:8px 0 4px;font-size:18px;line-height:1.3}
  #zr909 .inc .it{font-size:clamp(24px,4.2vh,46px);font-weight:900;letter-spacing:1px}
  #zr909 .inc .im{font-size:clamp(18px,2.8vh,28px);font-weight:800}
  #zr909 .inc .is{font-size:17px;margin-top:2px}
  #zr909 .inc.avui{background:#d7261e;color:#fff}
  #zr909 .inc.avui .g{color:#ffe1df}
  #zr909 .inc.vella{background:#fff3c4;color:#3d2e00}
  #zr909 .inc.ok{background:#e3f4e5;color:#14532d}
  #zr909 .inc.rea{background:#1f2a44;color:#fff}
  #zr909 .inc.ps{background:#c2185b;color:#fff}
  #zr909 .cob{display:inline-block;background:#fff3c4;border-radius:8px;padding:4px 10px;font-weight:800;margin-top:4px;font-size:17px}
  #zr909 .buit{color:#5a6290;font-size:24px;text-align:center;padding:50px 20px;background:#fff;border-radius:18px}
  #zr909 aside{width:250px;flex:none;background:#fff;border-radius:14px;padding:10px;overflow:auto;box-shadow:0 2px 8px #0b144622}
  #zr909 aside h3{margin:4px 6px 8px;font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#5a6290}
  #zr909 aside div.h{display:flex;align-items:center;gap:8px;padding:7px 6px;border-top:1px solid #eef0f8;cursor:pointer;font-size:14px}
  #zr909 aside div.h i{display:inline-block;width:14px;height:14px;border-radius:4px;flex:none}
  #zr909 aside div.h span{font-family:Consolas,monospace;font-weight:700}
  #zr909 aside div.h small{margin-left:auto;color:#5a6290;white-space:nowrap}
  #zr909 .llegenda{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 8px}
  #zr909 .llegenda b{border-radius:6px;padding:1px 8px;font-size:12px}
  @media (max-height:620px){#zr909 .llegenda{display:none}}
  @media (max-width:900px){#zr909 aside{display:none}}
  `;
  let arrel, inp;
  function munta() {
    if (document.getElementById('zr909')) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    arrel = document.createElement('div'); arrel.id = 'zr909';
    const lleg = ['VERMELL', 'VERD', 'GROC', 'BLAU', 'POLÍGON', 'ORGANYÀ', 'CERDANYA', 'LA FARGA', 'REA'].map(z => `<b style="background:${COL[z].bg};color:${COL[z].fg}">${z === 'REA' ? 'AGÈNCIA' : z}</b>`).join('');
    arrel.innerHTML = `
      <header><h1>On és el paquet? · Recepció GLS <b>909</b></h1><button data-a="so"></button><button class="x" data-a="x" title="Tancar">✕</button></header>
      <div class="cerca"><input id="zr909i" placeholder="Escaneja o escriu el número d'enviament" autocomplete="off" inputmode="numeric"><button data-a="ok">BUSCAR</button></div>
      <div class="llegenda">${lleg}</div>
      <main><div class="res" id="zr909r"><div class="buit">Escaneja l'etiqueta, el codi del SMS o escriu el número d'enviament.</div></div>
      <aside><h3>Últimes consultes</h3><div id="zr909h"></div></aside></main>`;
    document.body.appendChild(arrel);
    inp = arrel.querySelector('#zr909i');
    arrel.querySelector('[data-a="ok"]').onclick = () => busca(inp.value);
    arrel.querySelector('[data-a="x"]').onclick = () => { location.href = '/shippingfinder/index'; };
    const bso = arrel.querySelector('[data-a="so"]');
    const pintaSo = () => bso.textContent = soOn ? '🔊 Veu' : '🔇 Veu';
    pintaSo();
    bso.onclick = () => { soOn = !soOn; try { localStorage.setItem(K_SO, soOn ? '1' : '0'); } catch (e) { } pintaSo(); if (soOn) { beep(true); parla('Veu activada'); } inp.focus(); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); busca(inp.value); } });
    arrel.querySelector('#zr909h').onclick = e => { const d = e.target.closest('.h'); if (d) busca(d.dataset.c); };
    // el cursor sempre torna al camp perquè la pistola llegeixi
    document.addEventListener('click', () => setTimeout(() => { if (!window.getSelection().toString()) inp.focus(); }, 50));
    setInterval(() => { if (document.activeElement !== inp && !document.hidden) inp.focus(); }, 3000);
    pintaHist(); inp.focus();
  }

  function hist() { try { return JSON.parse(localStorage.getItem(K_HIST) || '[]'); } catch (e) { return []; } }
  function desaHist(h) {
    const L = hist().filter(x => x.c !== h.c); L.unshift(h);
    try { localStorage.setItem(K_HIST, JSON.stringify(L.slice(0, 40))); } catch (e) { }
    pintaHist();
  }
  function pintaHist() {
    const H = arrel && arrel.querySelector('#zr909h'); if (!H) return;
    const L = hist();
    H.innerHTML = L.length ? L.map(h => `<div class="h" data-c="${esc(h.c)}"><i style="background:${esc(h.bg)}"></i><span>${esc(h.c)}</span><b>${esc(h.g)}</b><small>${esc(h.h)}</small></div>`).join('') : '<div class="h" style="cursor:default;color:#5a6290">Encara cap</div>';
  }

  function blocGran(r, n, tot) {
    return `<div class="gran" style="background:${r.c.bg};color:${r.c.fg}">
      <div class="t1">${tot > 1 ? 'Enviament ' + n + ' de ' + tot + ' · ' : ''}Busca'l a</div>
      <div class="t2">${esc(r.gran)}</div>
      ${r.sub ? `<div class="t3">${esc(r.sub)}</div>` : ''}
      ${r.alt && r.alt.t !== r.gran ? `<div class="alt" style="background:${r.alt.c.bg};color:${r.alt.c.fg};border-color:${r.c.fg}">Zona per adreça: ${esc(r.alt.t)}</div>` : ''}
    </div>`;
  }
  function fpeVeu(x) {
    const fd = dataMs(x.EstimatedDate); if (!fd) return '';
    const h = new Date(); h.setHours(0,0,0,0); const d0 = new Date(fd); d0.setHours(0,0,0,0); const dif = Math.round((d0 - h) / 864e5);
    return dif < 0 ? 'FPE vençuda' : dif === 0 ? 'FPE avui' : dif === 1 ? 'FPE demà' : 'FPE dia ' + d0.getDate();
  }
  function fitxa(x, r, ic) {
    const cob = (+x.CashOnDelivery || 0) + (+x.Due || 0);
    const prem = PREMIUM(x.Schedule, x.ServiceId);
    const fd = dataMs(x.EstimatedDate); let fpeH = '';
    if (fd) { const h = new Date(); h.setHours(0,0,0,0); const d0 = new Date(fd); d0.setHours(0,0,0,0); const dif = Math.round((d0 - h) / 864e5);
      const [et, bg, fg] = dif === 0 ? ['AVUI', '#d7261e', '#fff'] : dif < 0 ? ['VENÇUDA', '#7a0b0b', '#fff'] : [dif === 1 ? 'DEMÀ' : 'FUTURA', '#dfe6fb', '#061ab1'];
      fpeH = `<div class="fpeG" style="background:${bg};color:${fg}"><div class="l">FPE</div><div class="d">${ddmm(fd)}</div><div class="e">${et}</div></div>`; }
    else fpeH = `<div class="fpeG" style="background:#eceef4;color:#555"><div class="l">FPE</div><div class="e">SENSE DATA</div></div>`;
    return `<div class="fit ff"><div class="fi">
      <span class="c">${esc(x.ShippingId)}</span>${prem ? `<span class="bd">${prem}</span>` : ''} · <b>${+x.Packages || '?'} bult${+x.Packages === 1 ? '' : 's'}</b> · ${String(+x.Kgs || 0).replace('.', ',')} kg · <span class="g">${esc(NOM_ESTAT[x.StatusId] || x.StatusId)}</span>
      <div><b>${esc(String(x.PostingName || '').trim())}</b></div>
      <div class="g">${esc(String(x.PostingAddress || '').trim())} · ${esc(String(x.PostingCity || '').trim())}${x.SourceName ? ' · Rem.: ' + esc(String(x.SourceName).trim()) : ''}</div>
      ${r.op ? `<div class="g">Última lectura a Atlas: <b>${esc(r.op)}</b></div>` : ''}
      ${cob > 0 ? `<div class="cob">💶 Cobrar ${eur(cob)}${+x.CashOnDelivery > 0 ? ' (reemborsament ' + eur(x.CashOnDelivery) + ')' : ''}${+x.Due > 0 ? ' (ports deguts ' + eur(x.Due) + ')' : ''}</div>` : ''}
      </div>${fpeH}
    </div>`;
  }

  let cercant = false;
  async function busca(v) {
    const code = String(v || '').trim();
    inp.value = ''; inp.focus();
    if (cercant) return;
    const R = arrel.querySelector('#zr909r');
    if (code.replace(/\D/g, '').length < 6 && code.replace(/[^0-9A-Z]/gi, '').length < 6) { R.innerHTML = blocGran({ gran: 'NÚMERO CURT', c: ESP.NO, sub: 'Escaneja l\'etiqueta o escriu el número sencer.' }); beep(false); return; }
    cercant = true;
    R.innerHTML = `<div class="buit">Buscant <b>${esc(code)}</b> a Atlas…</div>`;
    try {
      let L = await perCodi(code);
      // el mateix enviament pot sortir repetit (bults): un per expedició
      const vist = new Set(); L = L.filter(x => { const k = String(x.ShippingId); if (vist.has(k)) return false; vist.add(k); return true; }).slice(0, 4);
      if (!L.length) {
        R.innerHTML = blocGran({ gran: 'NO TROBAT', c: ESP.NO, sub: 'Atlas no troba cap enviament de la 909 amb ' + code + '. Revisa el número o busca\'l amb el client.' });
        beep(false); parla('No trobat'); desaHist({ c: code, g: 'NO TROBAT', bg: ESP.NO.bg, h: hhmm(new Date()) });
        return;
      }
      const [ops, ics] = await Promise.all([Promise.all(L.map(zonaOP)), Promise.all(L.map(incidOP))]);
      const rs = L.map((x, i) => decideix(x, ops[i]));
      R.innerHTML = L.map((x, i) => blocGran(rs[i], i + 1, L.length) + ([7, 8, 22, 50].includes(+x.StatusId) ? '' : blocReq(ics[i]) + blocInc(ics[i])) + fitxa(x, rs[i], ics[i])).join('');
      beep(true);
      parla(rs.map((r, i) => [r.say, r.gran === 'JA LLIURAT' ? '' : fpeVeu(L[i]), r.gran !== 'JA LLIURAT' && intentAvui(ics[i]) ? 'Intentat avui' : '', r.gran !== 'JA LLIURAT' ? veuReq(ics[i]) : ''].filter((w, k, a) => w && a.indexOf(w) === k).join('. ')).filter(Boolean).join('. '));
      L.forEach((x, i) => desaHist({ c: String(x.ShippingId), g: rs[i].gran, bg: rs[i].c.bg, h: hhmm(new Date()) }));
    } catch (e) {
      const ses = String(e && e.message) === 'SESSIO';
      R.innerHTML = blocGran({ gran: ses ? 'ENTRA A ATLAS' : 'ERROR', c: ESP.ERR, sub: ses ? 'La sessió d\'Atlas ha caducat: torna a entrar amb l\'usuari de l\'agència. Després es reobre sola aquesta pantalla.' : 'No s\'ha pogut consultar Atlas (' + (e && e.message || e) + '). Torna-ho a provar.' });
      beep(false);
      if (ses) setTimeout(() => location.href = '/shippingfinder/index?zona909', 2500);
    } finally { cercant = false; }
  }

  // ================= ARRENCADA =================
  W.__zr909 = { zonaNova, decideix };
  const go = () => { if (document.body) munta(); else setTimeout(go, 50); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
