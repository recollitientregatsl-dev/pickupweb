// ==UserScript==
// @name         Reembolsos 909
// @namespace    recollit-entregat-909
// @version      1.0.13
// @description  Control de reembolsos per repartidor a Control de Entregas: cada hora (9-20 h) suma els reembolsos i ports deguts dels enviaments entregats de les fulles R (Atlas) i els compara amb el que s'ha anotat a la Caixa Registradora NAU GLS (REEMBOLSOS de cada REPARTIDOR). Només llegeix: no toca cap fulla ni la caixa. Agència 909.
// @match        https://atlas.gls-spain.es/delivery/*
// @match        https://atlas.gls-spain.es/Delivery/*
// @updateURL    https://pickuppointandorra.com/tm/reembolsos909.user.js
// @downloadURL  https://pickuppointandorra.com/tm/reembolsos909.user.js
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      google.com
// @connect      docs.google.com
// @connect      googleusercontent.com
// @connect      *.googleusercontent.com
// @connect      accounts.google.com
// @connect      *.google.com
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const PLACE = '909';
  const CAIXA_ID = '13h_Cio0r765A8yXGMzpVlAR9ePxz69tV6dLBUV38bXI';
  const GID_CAIXA = '829977474';
  const GID_REGISTRE = '1559955212';
  const HORA_INI = 9, HORA_FI = 20;          // revisió automàtica entre aquestes hores
  const CADA_MS = 60 * 60 * 1000;            // cada hora
  const DES_DE_DEFECTE = '04/12/2026';        // inici del control: mai es mira res d'abans
  const DIES_ENRERE = 7;                      // dies anteriors que es revisen per trobar reembolsos sense liquidar
  // Pont de lectura de la Caixa (Apps Script del full, s'executa com el propietari): funciona des de qualsevol PC
  // sense dependre del compte de Google obert a Chrome. Si està buit, es fa servir l'exportació CSV d'abans.
  const CAIXA_WEBAPP = 'https://script.google.com/macros/s/AKfycbwSJSPDGINwTPyBofMvpmPMBOkZSQnVmxMO3CUT65tTQ-d7rNYpcHtx7Q5-m-GyMlc/exec';   // URL /exec del desplegament "Aplicació web"
  // La clau NO va al codi (és públic): es desa a cada PC amb el botó 🔑 del panell
  const clauCaixa = () => GM_getValue('caixaClau', '');

  /* ---------- utilitats ---------- */
  const pad = n => String(n).padStart(2, '0');
  const fmtD = d => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  const parseD = s => { const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; };
  const keyD = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  const eur = n => (Math.round(n * 100) / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const num = s => {
    let t = String(s == null ? '' : s).replace(/[€\s]/g, '');
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    const n = parseFloat(t); return isNaN(n) ? 0 : n;
  };
  const desDe = () => { const avui = new Date(); return GM_getValue('desDeDia', '') === keyD(avui) ? GM_getValue('desDe', fmtD(avui)) : fmtD(avui); };   // per defecte, el dia d'avui; si es canvia a mà, només val per a aquell dia

  function csv(text) {
    text = String(text || '');
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  function gmGet1(url) {
    return new Promise((ok, ko) => GM_xmlhttpRequest({
      method: 'GET', url, anonymous: false, responseType: 'text',
      onload: r => {
        const t = typeof r.responseText === 'string' ? r.responseText : (typeof r.response === 'string' ? r.response : '');
        if (r.status !== 200) return ko(new Error('estat ' + r.status));
        if (!t) return ko(new Error('resposta buida' + (r.finalUrl && r.finalUrl !== url ? ' (redirigit a ' + String(r.finalUrl).split('/')[2] + ')' : '')));
        if (/^\s*<!DOCTYPE|<html/i.test(t)) return ko(new Error('Google demana iniciar sessió'));
        ok(t);
      },
      onerror: r => ko(new Error('error de xarxa' + (r && r.error ? ' (' + String(r.error).replace(/https?:\/\/\S+/g, '[adreça]') + ')' : ''))),
      ontimeout: () => ko(new Error('temps esgotat')),
      timeout: 30000,
    }));
  }

  // Prova l'exportació CSV i, si falla, la via gviz del mateix full
  async function gmGet(url) {
    try { return await gmGet1(url); }
    catch (e1) {
      const m = url.match(/\/d\/([^/]+)\/export\?format=csv&gid=(\d+)(?:&range=([A-Z0-9:]+))?/);
      if (!m) throw new Error('Caixa no accessible: ' + e1.message);
      const alt = 'https://docs.google.com/spreadsheets/d/' + m[1] + '/gviz/tq?tqx=out:csv&gid=' + m[2] + (m[3] ? '&range=' + m[3] : '');
      try { return await gmGet1(alt); }
      catch (e2) { throw new Error('Caixa no accessible: ' + e1.message + ' / ' + e2.message); }
    }
  }

  /* ---------- Atlas ---------- */
  function token() {
    const i = document.querySelector('input[name=__RequestVerificationToken]');
    if (!i) throw new Error('Obre Control de Entregas');
    return i.value;
  }

  async function fulles(since, until) {
    const p = new URLSearchParams();
    const f = { since, until, open: true, closed: true, Settled: true, real: true, logical: false, zone: false, quality: '', groupByDelivery: false, groupByDate: false };
    for (const k in f) p.append('filters[' + k + ']', f[k]);
    p.append('__RequestVerificationToken', token());
    const r = await fetch('/Delivery/GetSummarySheets', {
      method: 'POST', body: p, credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    });
    const j = await r.json();
    return ((j.Data && j.Data.List) || []).filter(x => x.Type === 'R' && x.SheetCode);
  }

  async function detall(sheet) {
    const r = await fetch('/Delivery/GetSheetDetails?SheetCode=' + sheet + '&PlaceCode=' + PLACE + '&quality=', {
      credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    const j = await r.json();
    return j.data || [];
  }

  // Fulles de dies passats: es llegeixen un cop al dia i es guarden (no cal tornar-les a demanar cada hora)
  async function detallCache(sheet, passat) {
    if (!passat) return detall(sheet);
    const dia = keyD(new Date());
    let c = null; try { c = JSON.parse(GM_getValue('cacheFulles', 'null')); } catch (e) { }
    if (!c || c.dia !== dia || c.v !== 2) c = { dia, v: 2, f: {} };
    if (c.f[sheet]) return c.f[sheet];
    const rows = (await detall(sheet)).map(x => ({ Refund: x.Refund, Due: x.Due, CodEstado: x.CodEstado, CodExp: x.CodExp, Barcode: x.Barcode }));
    c.f[sheet] = rows; GM_setValue('cacheFulles', JSON.stringify(c));
    return rows;
  }

  /* ---------- Caixa (només lectura) ---------- */
  const reRep = s => {
    const t = String(s || '').toUpperCase();
    const m = t.match(/REPARTIDOR\s*0?(\d{1,2})\b/) || t.match(/(?:^|[^A-Z0-9])R(?:TOR|TO|TR|T)?\s?0?(\d{1,2})(?![0-9])/)   // R6, RT6, RTR6, RTO2, RTOR7;
    return m ? +m[1] : null;
  };

  async function llegirCaixa() {
    if (CAIXA_WEBAPP) {
      if (!clauCaixa()) throw new Error('falta la clau en aquest PC: prem 🔑 i enganxa-la');
      let j;
      try { j = JSON.parse(await gmGet1(CAIXA_WEBAPP + '?k=' + encodeURIComponent(clauCaixa()) + '&t=' + Date.now())); }
      catch (e) { throw new Error('Caixa no accessible (pont): ' + e.message); }
      if (!j || j.error) throw new Error('Caixa no accessible (pont): ' + (j && j.error || 'resposta invàlida'));
      return [j.caixa || [], j.registre || []];
    }
    const base = 'https://docs.google.com/spreadsheets/d/' + CAIXA_ID + '/export?format=csv&gid=';
    const [tCx, tRg] = await Promise.all([gmGet(base + GID_CAIXA + '&range=B10:H309'), gmGet(base + GID_REGISTRE)]);
    return [csv(tCx), csv(tRg)];
  }

  async function pagamentsCaixa(ini) {
    const [fCx, fRg] = await llegirCaixa();
    const vist = new Set(), out = [], taulell = [];
    const afegeix = (numMov, fecha, esc, exp, desc, imp) => {
      if (!/REEMBO|PORTS?\s*DEGUT/i.test(desc)) return;
      if (/^\s*\d{8,}\s*$/.test(esc)) {                      // escaneig d'un enviament: l'ha pagat el client al taulell
        const dt = parseD(fecha); if (dt && dt >= ini) taulell.push(String(esc).trim());
        return;
      }
      const r = reRep(esc + ' ' + exp); if (!r) return;
      const d = parseD(fecha); if (!d || d < ini) return;
      const k = numMov || (fecha + esc + imp); if (vist.has(k)) return; vist.add(k);
      out.push({ r, d, imp: num(imp), numMov, fecha, text: (esc + ' ' + exp).trim() });
    };
    fCx.forEach(f => afegeix(f[0], f[1], f[2], f[3], f[4], f[6]));          // B..H
    fRg.forEach(f => { if (parseD(f[1])) afegeix(f[3], f[4] || f[1], f[5], f[6], f[7], f[9]); }); // A..K
    out.taulell = taulell;
    return out;
  }

  /* ---------- revisió ---------- */
  async function revisar() {
    estat('Revisant…');
    const ini = parseD(desDe()); const avui = new Date();
    let iniAnt = new Date(ini); iniAnt.setDate(iniAnt.getDate() - DIES_ENRERE);
    const terra = parseD(DES_DE_DEFECTE); if (iniAnt < terra) iniAnt = terra;
    const ambAnt = keyD(iniAnt) < keyD(ini);
    const llista = await fulles(fmtD(ambAnt ? iniAnt : ini), fmtD(avui));
    const reps = {}, ant = {};
    const R = n => (reps[n] = reps[n] || { r: n, cobrat: 0, pendent: 0, pagat: 0, dies: {}, exps: [], pags: [] });
    const A = n => (ant[n] = ant[n] || { cobrat: 0, pagat: 0, dies: {}, exps: [] });
    let pags = [], caixaErr = '';
    try { pags = await pagamentsCaixa(ambAnt ? iniAnt : ini); }
    catch (e) { caixaErr = e.message; }   // sense Caixa: es mostra igualment el cobrat d'Atlas
    const taulell = pags.taulell || [];
    const alTaulell = x => taulell.some(t => t === String(x.CodExp) || (String(x.Barcode || '').length >= 10 && t.indexOf(String(x.Barcode)) === 0));
    // Atlas dona l'estat ACTUAL de l'enviament a totes les fulles on ha sortit: només compta l'última (qui l'ha entregat de debò)
    const amb = llista.filter(s => s.Refund > 0 || s.Due > 0), files = {}, ultima = {};
    const ordre = s => +String(s.DateList).match(/\d+/)[0];
    amb.sort((a, b) => ordre(a) - ordre(b) || (+a.SheetCode - +b.SheetCode));
    for (const s of amb) {
      files[s.SheetCode] = await detallCache(s.SheetCode, keyD(new Date(ordre(s))) < keyD(avui));
      files[s.SheetCode].forEach(x => { ultima[x.CodExp] = s.SheetCode; });
    }
    for (const s of amb) {
      const dl = new Date(+String(s.DateList).match(/\d+/)[0]);
      const dia = fmtD(dl);
      const previ = keyD(dl) < keyD(ini);
      const rows = files[s.SheetCode];
      rows.forEach(x => {
        const reemb = +x.Refund || 0, deg = +x.Due || 0, imp = reemb + deg;   // ports deguts = com un reembors
        if (!(imp > 0)) return;
        if (ultima[x.CodExp] !== s.SheetCode || alTaulell(x)) return;
        if (previ) {   // dies anteriors: només per saber si queda res sense liquidar
          if (+x.CodEstado !== 7) return;
          const a = A(+s.DealerCode);
          a.cobrat += imp; a.dies[dia] = a.dies[dia] || { cobrat: 0, pagat: 0 }; a.dies[dia].cobrat += imp;
          a.exps.push({ exp: String(x.CodExp), imp, deg, dia });
          return;
        }
        const o = R(+s.DealerCode);
        if (+x.CodEstado === 7) {
          o.cobrat += imp;
          o.dies[dia] = o.dies[dia] || { cobrat: 0, pagat: 0 }; o.dies[dia].cobrat += imp;
          o.exps.push({ exp: String(x.CodExp), imp, deg, dia });
        } else if (keyD(dl) === keyD(avui)) {
          o.pendent += imp;
        }
      });
    }
    pags.forEach(p => {
      const dia = fmtD(p.d);
      if (keyD(p.d) < keyD(ini)) { const a = A(p.r); a.pagat += p.imp; a.dies[dia] = a.dies[dia] || { cobrat: 0, pagat: 0 }; a.dies[dia].pagat += p.imp; return; }
      const o = R(p.r);
      o.pagat += p.imp; o.pags.push(p);
      o.dies[dia] = o.dies[dia] || { cobrat: 0, pagat: 0 }; o.dies[dia].pagat += p.imp;
    });
    // Pendents de dies anteriors. El que s'ha pagat de més dins el període (p. ex. el dilluns, el reembors del dissabte)
    // es descompta primer d'aquests pendents, perquè no surti com a "anotat de més".
    let totalAnt = 0;
    if (!caixaErr) Object.keys(ant).forEach(k => {
      const a = ant[k], saldo = Math.round((a.cobrat - a.pagat) * 100) / 100;
      if (saldo < 0.01) return;
      const o = R(+k);
      let apl = Math.min(Math.max(0, o.pagat - o.cobrat), saldo);
      apl = Math.round(apl * 100) / 100;
      if (apl > 0) {
        o.pagat -= apl; o.aplicatAnt = apl;
        let resta = apl;
        Object.keys(o.dies).sort((x, y) => keyD(parseD(y)) - keyD(parseD(x))).forEach(d => {
          const x = o.dies[d], e = Math.min(Math.max(0, x.pagat - x.cobrat), resta);
          x.pagat -= e; resta -= e;
        });
      }
      o.pendentAnt = Math.round((saldo - apl) * 100) / 100;
      if (o.pendentAnt >= 0.01) { o.diesAnt = a.dies; o.expsAnt = a.exps; totalAnt += o.pendentAnt; }
      else delete o.pendentAnt;
    });
    const res = { quan: Date.now(), desDe: desDe(), desDeAnt: ambAnt ? fmtD(iniAnt) : '', totalAnt, caixaErr, reps: Object.values(reps).sort((a, b) => a.r - b.r) };
    GM_setValue('resultat', JSON.stringify(res));
    { const inpD = document.querySelector('#r9desde'); if (inpD && document.activeElement !== inpD) inpD.value = res.desDe; }
    pinta(res);
    return res;
  }

  /* ---------- panell ---------- */
  let panell, cos, peu;
  function crea() {
    panell = document.createElement('div');
    panell.id = 'reemb909';
    panell.style.cssText = 'position:fixed;left:60px;bottom:12px;z-index:99998;width:390px;background:#fff;border:2px solid #1F3864;border-radius:8px;box-shadow:0 4px 14px rgba(0,0,0,.25);font:12px Arial,sans-serif;color:#222';
    panell.innerHTML =
      '<div style="background:#1F3864;color:#fff;padding:6px 8px;display:flex;align-items:center;gap:6px;border-radius:5px 5px 0 0">' +
      '<b style="flex:1">💶 Reembolsos 909</b>' +
      '<span style="font-size:11px">des de</span><input id="r9desde" title="Data des de la qual es compten els reembolsos" style="width:78px;font-size:11px;padding:1px 3px;color:#222;background:#fff;border:0;border-radius:3px">' +
      '<button id="r9act" title="Actualitzar ara" style="cursor:pointer;border:0;border-radius:3px;padding:2px 6px;background:#fff;color:#1F3864;font-weight:bold">⟳ Actualitzar</button>' +
      '<button id="r9clau" title="Clau de lectura de la Caixa (es desa només en aquest PC)" style="cursor:pointer;border:0;border-radius:3px;padding:2px 5px;background:#fff">🔑</button>' +
      '<button id="r9min" title="Amagar / mostrar" style="cursor:pointer;border:0;border-radius:3px;padding:2px 8px;background:#fff;color:#1F3864;font-weight:bold">–</button></div>' +
      '<div id="r9clauf" style="display:none;padding:6px 8px;background:#fff8e1;border-bottom:1px solid #eee">Clau de la Caixa: <input id="r9clauv" type="text" autocomplete="off" spellcheck="false" style="width:200px;font-size:11px;-webkit-text-security:disc"> <button id="r9claud" style="cursor:pointer">Desa</button></div>' +
      '<div id="r9cos" style="max-height:380px;overflow:auto;padding:6px 8px"></div>' +
      '<div id="r9peu" style="padding:4px 8px;color:#777;font-size:11px;border-top:1px solid #eee"></div>';
    document.body.appendChild(panell);
    cos = panell.querySelector('#r9cos'); peu = panell.querySelector('#r9peu');
    const inp = panell.querySelector('#r9desde'); inp.value = desDe();
    inp.addEventListener('change', () => { if (parseD(inp.value)) { GM_setValue('desDe', fmtD(parseD(inp.value))); GM_setValue('desDeDia', keyD(new Date())); executa(true); } else inp.value = desDe(); });
    panell.querySelector('#r9act').onclick = () => {
      cos.style.display = peu.style.display = ''; GM_setValue('minimitzat', false);
      if (cos) cos.innerHTML = '<i>Revisant…</i>';
      executa(true);
    };
    const cf = panell.querySelector('#r9clauf'), cv = panell.querySelector('#r9clauv');
    panell.querySelector('#r9clau').onclick = () => { cf.style.display = cf.style.display === 'none' ? '' : 'none'; cv.value = ''; cv.focus(); };
    panell.querySelector('#r9claud').onclick = () => { GM_setValue('caixaClau', cv.value.trim()); cv.value = ''; cf.style.display = 'none'; executa(true); };
    if (CAIXA_WEBAPP && !clauCaixa()) cf.style.display = '';
    panell.querySelector('#r9min').onclick = () => {
      const amaga = cos.style.display !== 'none';
      cos.style.display = peu.style.display = amaga ? 'none' : '';
      GM_setValue('minimitzat', amaga);
    };
    if (GM_getValue('minimitzat', false)) cos.style.display = peu.style.display = 'none';
  }

  function estat(t) { if (peu) peu.textContent = t; }

  function pinta(res) {
    if (!cos) return;
    if (!res) { cos.innerHTML = '<i>Encara no s\'ha revisat. Prem ⟳ Actualitzar.</i>'; }
    else if (!res.reps.length) { cos.innerHTML = '<i>Cap reembors des del ' + res.desDe + '.</i>'; }
    else {
      let h = '<table style="width:100%;border-collapse:collapse"><tr style="text-align:right;color:#555">' +
        '<th style="text-align:left">Rep.</th><th>Cobrat Atlas</th><th>Caixa</th><th>Diferència</th></tr>';
      const ambPend = res.reps.filter(o => o.pendentAnt > 0);
      if (ambPend.length) h = '<div style="margin-bottom:6px;padding:5px 6px;background:#ffebee;border:1px solid #c62828;border-radius:4px;color:#c62828;font-size:11px">' +
        '<b>⚠ Reembolsos de dies anteriors sense liquidar</b> (des del ' + res.desDeAnt + '): ' +
        ambPend.map(o => '<b>R' + o.r + '</b> −' + eur(o.pendentAnt)).join(' · ') + '. Clica el repartidor per veure el detall.</div>' + h;
      res.reps.forEach(o => {
        o.senseCaixa = !!res.caixaErr;
        const falta = res.caixaErr ? 0 : Math.round((o.cobrat - o.pagat) * 100) / 100;
        const col = falta > 0.009 ? '#c62828' : falta < -0.009 ? '#ef6c00' : '#2e7d32';
        h += '<tr data-r="' + o.r + '" style="cursor:pointer;border-top:1px solid #eee;text-align:right">' +
          '<td style="text-align:left;padding:3px 0"><b>R' + o.r + '</b>' + (o.pendent > 0 ? ' <span title="Reembolsos encara en ruta avui" style="color:#888;font-size:10px">(+' + eur(o.pendent) + ' en ruta)</span>' : '') + '</td>' +
          '<td>' + eur(o.cobrat) + '</td><td>' + (res.caixaErr ? '—' : eur(o.pagat)) + '</td>' +
          '<td style="color:' + col + ';font-weight:bold">' + (res.caixaErr ? '—' : (Math.abs(falta) < 0.01 ? '✔' : (falta > 0 ? '−' + eur(falta) : '+' + eur(-falta)))) + '</td></tr>' +
          '<tr class="r9det" data-d="' + o.r + '" style="display:none"><td colspan="4" style="padding:4px 0 8px;color:#444;font-size:11px">' + detallHtml(o) + '</td></tr>';
      });
      h += '</table>' + (res.caixaErr
        ? '<div style="margin-top:6px;color:#c62828;font-size:11px"><b>⚠ No es pot llegir la Caixa des d\'aquest PC.</b> Es mostra només el que ha cobrat cada repartidor segons Atlas: comprova-ho a mà amb la caixa. Clica un repartidor per veure les expedicions.</div>'
        : '<div style="margin-top:6px;color:#777;font-size:11px">Diferència: vermell (−) = el repartidor ha de pagar · taronja (+) = anotat de més a caixa. Clica un repartidor per veure el detall.</div>');
      cos.innerHTML = h;
      cos.querySelectorAll('tr[data-r]').forEach(tr => tr.onclick = () => {
        const d = cos.querySelector('tr[data-d="' + tr.dataset.r + '"]'); d.style.display = d.style.display === 'none' ? '' : 'none';
      });
    }
    if (!res) { estat('Pendent de la primera revisió'); return; }
    estat((res.caixaErr ? '⚠ Caixa: ' + res.caixaErr + ' · ' : '') + 'Actualitzat ' + new Date(res.quan).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) + ' · es revisa sol cada hora (' + HORA_INI + '-' + HORA_FI + ' h) · v' + GM_info.script.version);
  }

  function detallHtml(o) {
    const dies = Object.keys(o.dies).sort((a, b) => keyD(parseD(a)) - keyD(parseD(b)));
    let h = dies.map(d => {
      const x = o.dies[d], f = Math.round((x.cobrat - x.pagat) * 100) / 100;
      if (o.senseCaixa) return '<div><b>' + d + '</b>: cobrat ' + eur(x.cobrat) + '</div>';
      return '<div><b>' + d + '</b>: cobrat ' + eur(x.cobrat) + ' · caixa ' + eur(x.pagat) + (Math.abs(f) >= 0.01 ? ' · <span style="color:' + (f > 0 ? '#c62828' : '#ef6c00') + '">' + (f > 0 ? 'falta −' : 'de més +') + eur(Math.abs(f)) + '</span>' : '') + '</div>';
    }).join('');
    if (o.exps.length) h += '<div style="margin-top:4px">Entregats amb reembors / ports deguts:<br>' + o.exps.map(e => e.exp + ' · ' + eur(e.imp) + (e.deg > 0 ? ' (ports deguts ' + eur(e.deg) + ')' : '') + ' · ' + e.dia).join('<br>') + '</div>';
    if (o.pags.length) h += '<div style="margin-top:4px">Anotat a caixa:<br>' + o.pags.map(p => (p.numMov || '') + ' · ' + p.fecha + ' · ' + eur(p.imp)).join('<br>') + '</div>';
    if (o.aplicatAnt > 0) h += '<div style="margin-top:4px;color:#555">' + eur(o.aplicatAnt) + ' del que s\'ha anotat a caixa s\'han aplicat a reembolsos de dies anteriors.</div>';
    if (o.pendentAnt > 0) {
      h += '<div style="margin-top:6px;padding-top:4px;border-top:1px dashed #c62828;color:#c62828"><b>Dies anteriors sense liquidar: −' + eur(o.pendentAnt) + '</b><br>' +
        Object.keys(o.diesAnt).sort((a, b) => keyD(parseD(a)) - keyD(parseD(b))).map(d => {
          const x = o.diesAnt[d]; return d + ': cobrat ' + eur(x.cobrat) + ' · caixa ' + eur(x.pagat);
        }).join('<br>') + '</div>';
      if (o.expsAnt && o.expsAnt.length) h += '<div style="margin-top:4px;color:#444">Expedicions dels dies anteriors:<br>' + o.expsAnt.map(e => e.exp + ' · ' + eur(e.imp) + (e.deg > 0 ? ' (ports deguts ' + eur(e.deg) + ')' : '') + ' · ' + e.dia).join('<br>') + '</div>';
    }
    return h;
  }

  /* ---------- programació ---------- */
  let enMarxa = false;
  async function executa(forcat) {
    if (enMarxa) return;
    const ara = new Date(), h = ara.getHours();
    if (!forcat) {
      if (h < HORA_INI || h >= HORA_FI) return;
      if (Date.now() - GM_getValue('darrera', 0) < CADA_MS - 5 * 60 * 1000) return;
    }
    enMarxa = true; GM_setValue('darrera', Date.now());     // evita que dues pestanyes ho facin alhora
    try { await revisar(); }
    catch (e) {
      if (cos) cos.innerHTML = '<b style="color:#c62828">⚠ No s\'ha pogut revisar. No et fiïs de cap xifra fins que es resolgui.</b>';
      GM_setValue('resultat', 'null');   // no tornar a pintar dades velles
      estat('⚠ ' + e.message);
    }
    finally { enMarxa = false; }
  }

  function inicia() {
    if (!document.querySelector('input[name=__RequestVerificationToken]')) return;
    crea();
    let previ = null; try { previ = JSON.parse(GM_getValue('resultat', 'null')); } catch (e) { }
    if (previ && previ.desDe !== desDe()) { pinta(null); executa(true); }   // dia nou: no pintar dades d'ahir
    else { pinta(previ); executa(false); }
    setInterval(() => {
      try { const r = JSON.parse(GM_getValue('resultat', 'null')); if (r && !enMarxa) pinta(r); } catch (e) {}
      executa(false);
    }, 60 * 1000);
  }

  inicia();
})();
