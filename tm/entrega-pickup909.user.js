// ==UserScript==
// @name         Entrega Pickup 909
// @namespace    https://pickuppointandorra.com/
// @version      1.4
// @description  Entregues del Pickup a Mensatrans: nom + DNI i lectura d'etiquetes amb la pistola (busca 45 dies, etiqueta Mensatrans o transportista), total a cobrar i custòdia extra a la valoració, i mode INVENTARI de la prestatgeria
// @match        https://app.mensatrans.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://pickuppointandorra.com/tm/entrega-pickup909.user.js
// @downloadURL  https://pickuppointandorra.com/tm/entrega-pickup909.user.js
// ==/UserScript==

(function () {
  'use strict';
  if (window.__EP909) return;
  window.__EP909 = true;

  const DIES = 45;               // dies enrere on es busquen enviaments
  const RUTA = '#/delivery_management';
  let cache = new Map();         // _id -> envio
  let carregat = 0;
  let llegits = [];              // {codi, env, estat, avis}
  // Custòdia: dies inclosos i preu per dia extra (IVA inclòs) segons el tipus d'enviament
  const IVA = 1.21;
  const CUST_REF = 'CUST909';
  const TIPUS = {
    normal: { incl: 14, dia: 0.50, nom: 'paquet' },
    gran:   { incl: 14, dia: 3.00, nom: 'paquet gran' },
    palet:  { incl: 7,  dia: 3.00, nom: 'palet' }
  };

  // ---------- estils ----------
  const css = `
  #ep909-btn{position:fixed;left:18px;bottom:18px;z-index:99998;background:#0a7d3b;color:#fff;border:0;border-radius:8px;padding:10px 16px;font:bold 15px Arial;box-shadow:0 2px 8px rgba(0,0,0,.3);cursor:pointer}
  #ep909-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:none;align-items:flex-start;justify-content:center;padding-top:30px}
  #ep909{background:#fff;width:820px;max-width:96vw;max-height:92vh;overflow:auto;border-radius:10px;padding:18px 22px;font:14px Arial;color:#222}
  #ep909 h2{margin:0 0 10px;font-size:20px;color:#0a7d3b}
  #ep909 .x{float:right;cursor:pointer;font-size:22px;color:#888}
  #ep909 input{font-size:18px;padding:8px 10px;border:2px solid #bbb;border-radius:6px;box-sizing:border-box}
  #ep909 #ep-scan{width:100%;border-color:#0a7d3b}
  #ep909 table{width:100%;border-collapse:collapse;margin:10px 0}
  #ep909 td,#ep909 th{border-bottom:1px solid #eee;padding:6px 4px;text-align:left;vertical-align:top}
  #ep909 th{font-size:12px;color:#777}
  #ep909 .ok{color:#0a7d3b;font-weight:bold}
  #ep909 .ko{color:#c0392b;font-weight:bold}
  #ep909 .av{color:#d35400;font-weight:bold}
  #ep909 .row{display:flex;gap:10px;align-items:center;margin:8px 0}
  #ep909 .row input{flex:1}
  #ep909 button.b{font:bold 15px Arial;padding:10px 14px;border-radius:6px;border:0;cursor:pointer}
  #ep909 .g{background:#0a7d3b;color:#fff}
  #ep909 .g:disabled{background:#9bbfa9;cursor:not-allowed}
  #ep909 .s{background:#eee;color:#333}
  #ep909 .reem{background:#fff3cd;border:2px solid #f0ad4e;padding:8px 10px;border-radius:6px;font-size:16px;margin:8px 0}
  #ep909 .msg{padding:8px 10px;border-radius:6px;margin:8px 0;font-size:15px}
  #ep909 .msg.e{background:#fde2e1;color:#922}
  #ep909 .msg.o{background:#dff5e6;color:#155d2c}
  #ep909 .del{cursor:pointer;color:#c0392b}
  #ep909 #ep-total{display:none;margin:10px 0;padding:12px 16px;border-radius:10px;background:#0a7d3b;color:#fff;text-align:center}
  #ep909 #ep-total .t{font:bold 46px Arial;letter-spacing:1px}
  #ep909 #ep-total .d{font-size:14px;opacity:.95;margin-top:4px}
  #ep909 .cu{color:#d35400;font-weight:bold;font-size:12px}
  #ep909 td.imp{text-align:right;white-space:nowrap;font-weight:bold}
  #ep909 #ep-count{font-size:16px;background:#0a7d3b;color:#fff;border-radius:12px;padding:2px 10px;margin-left:8px}
  #ep909 #ep-last{margin-top:8px;padding:10px 12px;border-radius:6px;font-size:17px;font-weight:bold;display:none}
  #ep909 #ep-last.ok{display:block;background:#dff5e6;color:#155d2c}
  #ep909 #ep-last.ko{display:block;background:#fde2e1;color:#922}
  #ep909 #ep-last.av{display:block;background:#fff3cd;color:#8a5a00}
  #ep909 tr.nou td{animation:ep909f 1.2s ease-out}
  @keyframes ep909f{from{background:#b6f0c8}to{background:transparent}}
  #ep909 tr.dup td{animation:ep909d 1.2s ease-out}
  @keyframes ep909d{from{background:#ffd6a0}to{background:transparent}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- utilitats ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s || '').replace(/[\r\n\s]/g, '').toUpperCase();
  const ymd = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const ultimEstat = e => { const l = (e.tracking && e.tracking.lista) || []; return l.length ? l[l.length - 1].estado : ''; };
  const desti = e => (e.destino && e.destino.nombre) || '';
  const descr = e => (e.destino && e.destino.observaciones) || '';
  const reemb = e => {
    const m = descr(e).match(/REEMBOLSO[^=]*=\s*([\d.,]+)/i);
    return m ? parseFloat(m[1].replace(/\./g, '').replace(',', '.')) || parseFloat(m[1]) : 0;
  };

  const eur = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' €';
  const r2 = n => Math.round(n * 100) / 100;
  const baseSenseIva = e => +((e.valoracion && e.valoracion.importe) || 0);
  const tipus = e => { const b = baseSenseIva(e); return b >= 15 ? 'palet' : b >= 5 ? 'gran' : 'normal'; };
  const preuServei = e => r2(baseSenseIva(e) * IVA);
  const jaCustodia = e => ((e.valoracion && e.valoracion.servicios) || []).some(l => l && l.referencia === CUST_REF);
  function diesMagatzem(e) {
    const f = e.fecha ? new Date(e.fecha) : null; if (!f || isNaN(f)) return 0;
    const a = new Date(f.getFullYear(), f.getMonth(), f.getDate());
    const h = new Date(); const b = new Date(h.getFullYear(), h.getMonth(), h.getDate());
    return Math.max(0, Math.round((b - a) / 86400000));
  }
  function custodia(e) {
    const t = TIPUS[tipus(e)], dies = diesMagatzem(e), extra = Math.max(0, dies - t.incl);
    return { dies, extra, imp: jaCustodia(e) ? 0 : r2(extra * t.dia), t };
  }
  // Import a cobrar d'un enviament: si porta reemborsament, el total de l'etiqueta ja inclou el servei Pickup
  function aCobrar(e) {
    const re = reemb(e), c = custodia(e);
    const servei = re > 0 ? 0 : preuServei(e);
    return { servei, re, cust: c.imp, c, total: r2(servei + re + c.imp) };
  }

  function scopeEntregues() {
    if (!window.angular) return null;
    const i = [...document.querySelectorAll('input')].find(x => /albar/i.test(x.placeholder || ''));
    let s = i ? angular.element(i).scope() : null;
    while (s && !s.hasOwnProperty('lectura')) s = s.$parent;
    return s && typeof s.run === 'function' ? s : null;
  }
  function esperarScope(ms = 15000) {
    return new Promise((res, rej) => {
      const t0 = Date.now();
      (function p() { const s = scopeEntregues(); if (s) return res(s); if (Date.now() - t0 > ms) return rej(new Error('No trobo la pantalla Gestión de Reparto')); setTimeout(p, 300); })();
    });
  }
  const rpc = (s, nom, args) => new Promise(res => s.run(nom, args, (a, b) => res(b || a), true));

  async function carregar(s, forçar) {
    if (!forçar && cache.size && Date.now() - carregat < 120000) return;
    const nova = new Map();
    for (let n = 0; n < DIES; n++) {
      const r = await rpc(s, 'getDelivery', { date: ymd(n) });
      const E = r && r.envios ? (Array.isArray(r.envios) ? r.envios : Object.values(r.envios)) : [];
      E.forEach(e => { if (e && e._id) nova.set(e._id, e); });
    }
    cache = nova; carregat = Date.now();
  }

  function trobar(codi, font) {
    const src = font || cache;
    const f = norm(codi); if (f.length < 4) return null;
    const L = f.length;
    // 1a passada: coincidència exacta (albarà, bulto o referència del transportista)
    for (const e of src.values()) {
      if (norm((e.canalizacion || {}).albaran) === f) return e;
      if (norm(e.referencia) === f) return e;
      for (const b of e.__bultos || []) if (norm(b && b._id) === f) return e;
    }
    // 2a passada: variants (prefixos/sufixos de la pistola). Només si el candidat és únic.
    const cand = new Set();
    for (const e of src.values()) {
      const alb = norm((e.canalizacion || {}).albaran);
      if (alb && (alb === f.substr(1, 3) + f.substr(4, 10) || alb === f.substr(0, 3) + f.substr(4, 10))) cand.add(e);
      for (const b of e.__bultos || []) {
        const id = norm(b && b._id); if (!id) continue;
        if ((L >= 12 && id.substr(0, L) === f) || id === f.substr(0, L - 1)) cand.add(e);
      }
      const ref = norm(e.referencia);
      if (ref && ref.length >= 10 && L >= 10 && (f.indexOf(ref) >= 0 || ref.indexOf(f) >= 0)) cand.add(e);
    }
    return cand.size === 1 ? [...cand][0] : null;
  }

  // so curt: ok / error
  let actx = null;
  function so(ok) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = ok ? 1200 : 300; g.gain.value = 0.15;
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + (ok ? 0.12 : 0.4));
    } catch (_) {}
  }

  // ---------- interfície ----------
  const btn = document.createElement('button');
  btn.id = 'ep909-btn'; btn.textContent = '📦 ENTREGA';
  document.body.appendChild(btn);

  const bg = document.createElement('div'); bg.id = 'ep909-bg';
  bg.innerHTML = `<div id="ep909">
    <span class="x" id="ep-x">✕</span>
    <h2>Entrega Pickup <span id="ep-count"></span></h2>
    <div id="ep-estat" class="msg o" style="display:none"></div>
    <input id="ep-scan" placeholder="Pica les etiquetes amb la pistola (Mensatrans o transportista)" autocomplete="off">
    <div id="ep-last"></div>
    <div id="ep-total"><div class="t" id="ep-total-t"></div><div class="d" id="ep-total-d"></div></div>
    <table><thead><tr><th>#</th><th>Albarà / codi llegit</th><th>Destinatari</th><th>Descripció</th><th>Estat</th><th style="text-align:right">A cobrar</th><th></th></tr></thead><tbody id="ep-body"></tbody></table>
    <div id="ep-reem"></div>
    <div class="row"><input id="ep-nom" placeholder="Nom i cognoms de qui recull" autocomplete="off"><button class="b s" id="ep-dest">És el destinatari</button></div>
    <div class="row"><input id="ep-dni" placeholder="DNI / NIE / Passaport" autocomplete="off" style="max-width:300px"></div>
    <div id="ep-msg"></div>
    <div class="row"><button class="b g" id="ep-ok" disabled>CONFIRMAR ENTREGA</button><button class="b s" id="ep-net">Netejar</button><span id="ep-falta" style="color:#d35400;font-weight:bold"></span></div>
  </div>`;
  document.body.appendChild(bg);
  const $ = id => document.getElementById(id);

  function missatge(txt, tipus) { $('ep-msg').innerHTML = txt ? `<div class="msg ${tipus}">${txt}</div>` : ''; }
  function estat(txt) { const e = $('ep-estat'); e.style.display = txt ? 'block' : 'none'; e.textContent = txt || ''; }

  function ultima(txt, cls) { const d = $('ep-last'); d.className = cls; d.textContent = txt; }
  function pintar(marca, cls) {
    const valids = llegits.filter(x => x.estat === 'ok');
    const noms = [...new Set(valids.map(x => norm(desti(x.env))))];
    $('ep-count').textContent = `${valids.length} paquet${valids.length === 1 ? '' : 's'}`;
    $('ep-body').innerHTML = llegits.map((x, i) => {
      const e = x.env;
      let est = '';
      if (x.estat === 'ok') est = noms.length > 1 ? '<span class="av">⚠ Destinatari diferent</span>' : '<span class="ok">✔ Llest</span>';
      else if (x.estat === 'entregat') est = '<span class="ko">✖ JA ENTREGAT</span>';
      else est = '<span class="ko">✖ No trobat</span>';
      let imp = '';
      if (x.estat === 'ok') {
        const k = aCobrar(e);
        imp = eur(k.total) + (k.c.extra > 0 ? `<br><span class="cu">+${eur(k.cust)} custòdia (${k.c.dies} dies, ${k.c.extra} extra)</span>` : `<br><small style="color:#888">${k.c.dies} dies</small>`);
      }
      return `<tr class="${i === marca ? cls : ''}"><td><b>${i + 1}</b></td><td>${esc(e ? e.canalizacion.albaran : '')}<br><small style="color:#888">${esc(x.codi)}</small></td><td>${esc(e ? desti(e) : '')}</td><td>${esc(e ? descr(e) : '')}</td><td>${est}</td><td class="imp">${imp}</td><td><span class="del" data-i="${i}">✕</span></td></tr>`;
    }).join('');
    const tot = valids.reduce((a, x) => a + reemb(x.env), 0);
    $('ep-reem').innerHTML = tot > 0 ? `<div class="reem">💶 Inclou <b>REEMBORSAMENT: ${tot.toFixed(2).replace('.', ',')} €</b> (${valids.filter(x => reemb(x.env) > 0).length} paquet/s)</div>` : '';
    const K = valids.map(x => aCobrar(x.env));
    const sum = f => r2(K.reduce((a, k) => a + f(k), 0));
    const total = sum(k => k.total), sServ = sum(k => k.servei), sRe = sum(k => k.re), sCu = sum(k => k.cust);
    $('ep-total').style.display = valids.length ? 'block' : 'none';
    $('ep-total-t').textContent = 'A COBRAR: ' + eur(total);
    $('ep-total-d').textContent = [`${valids.length} enviament${valids.length === 1 ? '' : 's'}`, sServ ? 'serveis ' + eur(sServ) : '', sRe ? 'reemborsaments ' + eur(sRe) : '', sCu ? 'custòdia extra ' + eur(sCu) : ''].filter(Boolean).join(' · ');
    $('ep-ok').textContent = `CONFIRMAR ENTREGA (${valids.length})`;
    validar();
  }
  function validar() {
    const n = llegits.filter(x => x.estat === 'ok').length;
    const nom = $('ep-nom').value.trim(), dni = norm($('ep-dni').value);
    $('ep-ok').disabled = !(n > 0 && nom.length >= 3 && dni.length >= 5);
    const falta = [];
    if (!n) falta.push('picar algun paquet');
    if (nom.length < 3) falta.push('el NOM de qui recull');
    if (dni.length < 5) falta.push('el DNI');
    $('ep-falta').textContent = falta.length ? '⬅ Falta ' + falta.join(', ') : '';
    $('ep-nom').style.borderColor = n && nom.length < 3 ? '#e67e22' : '';
    $('ep-dni').style.borderColor = n && dni.length < 5 ? '#e67e22' : '';
  }

  async function obrir() {
    if (location.hash.indexOf(RUTA) !== 0) location.hash = RUTA;
    bg.style.display = 'flex';
    $('ep-scan').focus();
    try {
      const s = await esperarScope();
      if (!cache.size || Date.now() - carregat > 120000) { estat(`Carregant enviaments dels últims ${DIES} dies…`); await carregar(s); }
      estat(`${cache.size} enviaments carregats. Ja pots picar.`);
      setTimeout(() => estat(''), 2500);
    } catch (e) { estat(''); missatge(e.message, 'e'); }
    $('ep-scan').focus();
  }
  function tancar() { bg.style.display = 'none'; }
  function netejar() { llegits = []; $('ep-nom').value = ''; $('ep-dni').value = ''; missatge(''); ultima('', ''); pintar(); $('ep-scan').focus(); }

  async function llegir(codi) {
    codi = String(codi || '').trim(); if (!codi) return;
    missatge('');
    let e = trobar(codi);
    if (!e) { // potser és nou d'avui: recarrego i torno a provar
      try { const s = await esperarScope(3000); await carregar(s, true); e = trobar(codi); } catch (_) {}
    }
    const ja = e ? llegits.findIndex(x => x.env && x.env._id === e._id) : -1;
    if (ja >= 0) {
      so(false); pintar(ja, 'dup');
      ultima(`⚠ ${codi} → ja és a la llista (línia ${ja + 1}, albarà ${e.canalizacion.albaran})`, 'av');
      return;
    }
    const est = !e ? 'notrobat' : (ultimEstat(e) === 'ENTREGADO' ? 'entregat' : 'ok');
    llegits.push({ codi, env: e, estat: est });
    pintar(llegits.length - 1, 'nou');
    if (est === 'ok') { so(true); ultima(`✔ Afegit: ${e.canalizacion.albaran} · ${desti(e)} · ${descr(e)}`, 'ok'); }
    else if (est === 'entregat') { so(false); ultima(`✖ ${e.canalizacion.albaran} JA ESTAVA ENTREGAT`, 'ko'); }
    else { so(false); ultima(`✖ ${codi} → no trobat als últims ${DIES} dies`, 'ko'); }
  }

  async function confirmar() {
    const valids = llegits.filter(x => x.estat === 'ok');
    const nom = $('ep-nom').value.trim().toUpperCase(), dni = norm($('ep-dni').value);
    const noms = [...new Set(valids.map(x => norm(desti(x.env))))];
    if (noms.length > 1 && !confirm('Hi ha paquets de destinataris diferents. Entregar-los tots igualment?')) return;
    $('ep-ok').disabled = true; missatge('Marcant com a entregats…', 'o');
    try {
      const s = await esperarScope(5000);
      const ids = valids.map(x => x.env._id);
      const update = {
        $push: { 'tracking.lista': { estado: 'ENTREGADO', fecha: Date.now(), accion: 'manual', observaciones: `${nom} ${dni}`, usuario: s.conexion && s.conexion._id } },
        $inc: { 'tracking.contador': 1 }
      };
      await rpc(s, 'update', { args: { coleccion: 'envios', ids, update } });
      // comprovació
      await carregar(s, true);
      const fets = ids.filter(id => cache.get(id) && ultimEstat(cache.get(id)) === 'ENTREGADO');
      const tot = valids.reduce((a, x) => a + reemb(x.env), 0);
      const totalCobrar = r2(valids.reduce((a, x) => a + aCobrar(x.env).total, 0));
      // Custòdia extra: una línia a la valoració de cada enviament que passa dels dies inclosos (només un cop)
      let custOk = 0, custKo = [];
      for (const x of valids) {
        const c = custodia(x.env);
        if (!(c.extra > 0 && c.imp > 0)) continue;
        const net = r2(c.imp / IVA);
        const linia = {
          nombre: `CUSTÒDIA ${c.extra} DIES EXTRA (${c.t.nom})`, referencia: CUST_REF,
          importe: net, coste: 0, v: c.extra, manual: true,
          descripcion: `${c.dies} dies al Pickup, ${c.t.incl} inclosos, ${c.t.dia.toFixed(2).replace('.', ',')} €/dia IVA inclòs`,
          info: [`dies: ${c.dies}`, `inclosos: ${c.t.incl}`, `extra: ${c.extra}`]
        };
        try {
          await rpc(s, 'update', { args: { coleccion: 'envios', ids: [x.env._id], update: { $push: { 'valoracion.servicios': linia }, $inc: { 'valoracion.importe': net, 'valoracion.portes': net, 'valoracion.beneficio': net } } } });
        } catch (_) {}
      }
      if (valids.some(x => custodia(x.env).imp > 0)) {
        await carregar(s, true);
        for (const x of valids) {
          if (!(custodia(x.env).imp > 0)) continue;
          const n = cache.get(x.env._id);
          if (n && jaCustodia(n)) custOk++; else custKo.push(x.env.canalizacion.albaran);
        }
      }
      if (fets.length === ids.length) {
        const albs = valids.map(x => x.env.canalizacion.albaran).join(', ');
        llegits = []; $('ep-nom').value = ''; $('ep-dni').value = ''; ultima('', ''); pintar();
        missatge(`✔ ${fets.length} paquet/s entregat/s a ${esc(nom)} (${esc(albs)}).<br><b style="font-size:20px">COBRA ${eur(totalCobrar)}</b>` + (tot > 0 ? ` (inclou ${eur(tot)} de reemborsament)` : '') + (custOk ? `<br>Custòdia extra afegida a la valoració de ${custOk} enviament/s.` : '') + (custKo.length ? `<br><span style="color:#922">⚠ No s'ha pogut afegir la custòdia a: ${esc(custKo.join(', '))}. Afegeix-la a mà a Valoración.</span>` : '') + '<br>Fes el tiquet a la Caixa.', 'o');
        try { if (typeof s.buscar === 'function') s.buscar(); } catch (_) {}
      } else {
        missatge(`⚠ Només ${fets.length} de ${ids.length} han quedat entregats. Revisa'ls a la fitxa.`, 'e');
        validar();
      }
    } catch (e) { missatge('Error: ' + esc(e.message), 'e'); validar(); }
    $('ep-scan').focus();
  }


  // ================= INVENTARI =================
  // Es pica tota la prestatgeria i es compara amb el que Mensatrans dona per pendent.
  const INV_DIES = 365;
  const INV_KEY = 'ep909-inv';
  let invCache = new Map(), invCarregat = 0, invPicats = new Map(); // _id -> {codi, hora}
  let invSobren = [], invNoTrobats = [];
  const esPendent = e => !['ENTREGADO', 'CANCELADO'].includes(ultimEstat(e));
  const avuiTxt = () => new Date().toLocaleDateString('es-ES');
  function invDesar() { try { localStorage.setItem(INV_KEY, JSON.stringify({ dia: avuiTxt(), picats: [...invPicats.entries()], sobren: invSobren, notrob: invNoTrobats })); } catch (_) {} }
  function invRecuperar() {
    try { const d = JSON.parse(localStorage.getItem(INV_KEY) || 'null'); if (d && d.dia === avuiTxt()) { invPicats = new Map(d.picats || []); invSobren = d.sobren || []; invNoTrobats = d.notrob || []; } } catch (_) {}
  }
  const css2 = `
  #inv909-btn{position:fixed;left:150px;bottom:18px;z-index:99998;background:#1f5fa8;color:#fff;border:0;border-radius:8px;padding:10px 16px;font:bold 15px Arial;box-shadow:0 2px 8px rgba(0,0,0,.3);cursor:pointer}
  #inv909-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:none;align-items:flex-start;justify-content:center;padding-top:30px}
  #inv909{background:#fff;width:900px;max-width:96vw;max-height:92vh;overflow:auto;border-radius:10px;padding:18px 22px;font:14px Arial;color:#222}
  #inv909 h2{margin:0 0 10px;font-size:20px;color:#1f5fa8}
  #inv909 .x{float:right;cursor:pointer;font-size:22px;color:#888}
  #inv909 input#inv-scan{width:100%;font-size:18px;padding:8px 10px;border:2px solid #1f5fa8;border-radius:6px;box-sizing:border-box}
  #inv909 .kp{display:flex;gap:10px;margin:10px 0}
  #inv909 .kp div{flex:1;border-radius:8px;padding:8px;text-align:center;color:#fff;font-size:13px}
  #inv909 .kp b{display:block;font-size:30px}
  #inv909 .k1{background:#555}#inv909 .k2{background:#0a7d3b}#inv909 .k3{background:#c0392b}#inv909 .k4{background:#d35400}
  #inv909 #inv-last{margin:8px 0;padding:10px 12px;border-radius:6px;font-size:17px;font-weight:bold;display:none}
  #inv909 #inv-last.ok{display:block;background:#dff5e6;color:#155d2c}
  #inv909 #inv-last.ko{display:block;background:#fde2e1;color:#922}
  #inv909 #inv-last.av{display:block;background:#fff3cd;color:#8a5a00}
  #inv909 table{width:100%;border-collapse:collapse;margin:6px 0}
  #inv909 td,#inv909 th{border-bottom:1px solid #eee;padding:5px 4px;text-align:left;vertical-align:top;font-size:13px}
  #inv909 th{font-size:12px;color:#777}
  #inv909 h3{margin:14px 0 4px;font-size:16px}
  #inv909 button.b{font:bold 15px Arial;padding:10px 14px;border-radius:6px;border:0;cursor:pointer;margin-right:8px}
  #inv909 .bl{background:#1f5fa8;color:#fff}#inv909 .rd{background:#c0392b;color:#fff}#inv909 .s{background:#eee;color:#333}
  #inv909 .msg{padding:8px 10px;border-radius:6px;margin:8px 0;font-size:15px}
  #inv909 .msg.e{background:#fde2e1;color:#922}#inv909 .msg.o{background:#dff5e6;color:#155d2c}`;
  const st2 = document.createElement('style'); st2.textContent = css2; document.head.appendChild(st2);
  const ibtn = document.createElement('button'); ibtn.id = 'inv909-btn'; ibtn.textContent = '📋 INVENTARI'; document.body.appendChild(ibtn);
  const ibg = document.createElement('div'); ibg.id = 'inv909-bg';
  ibg.innerHTML = `<div id="inv909"><span class="x" id="inv-x">✕</span>
    <h2>Inventari de la prestatgeria</h2>
    <div id="inv-estat" class="msg o" style="display:none"></div>
    <input id="inv-scan" placeholder="Pica TOTS els paquets de la prestatgeria (etiqueta Mensatrans o del transportista)" autocomplete="off">
    <div id="inv-last"></div>
    <div class="kp"><div class="k1"><b id="k-pend">0</b>pendents a Mensatrans</div><div class="k2"><b id="k-ok">0</b>picats i correctes</div><div class="k3"><b id="k-falta">0</b>falten per picar</div><div class="k4"><b id="k-sobra">0</b>sobren / no trobats</div></div>
    <div><button class="b bl" id="inv-fi">FINALITZAR I VEURE DIFERÈNCIES</button><button class="b s" id="inv-reset">Començar de nou</button></div>
    <div id="inv-msg"></div><div id="inv-res"></div></div>`;
  document.body.appendChild(ibg);
  const I = id => document.getElementById(id);
  function invMsg(t, c) { I('inv-msg').innerHTML = t ? `<div class="msg ${c}">${t}</div>` : ''; }
  function invEstat(t) { const e = I('inv-estat'); e.style.display = t ? 'block' : 'none'; e.textContent = t || ''; }
  function invLast(t, c) { const d = I('inv-last'); d.className = c; d.textContent = t; }
  function pendents() { return [...invCache.values()].filter(e => esPendent(e) && !/LOCKER/i.test(desti(e))); }
  function invPintar() {
    const P = pendents(), ok = P.filter(e => invPicats.has(e._id)).length;
    I('k-pend').textContent = P.length; I('k-ok').textContent = ok; I('k-falta').textContent = P.length - ok;
    I('k-sobra').textContent = invSobren.length + invNoTrobats.length;
  }
  async function invCarregar(forçar) {
    if (!forçar && invCache.size && Date.now() - invCarregat < 600000) return;
    const s = await esperarScope();
    const nova = new Map();
    for (let n = 0; n < INV_DIES; n++) {
      if (n % 20 === 0) invEstat(`Carregant enviaments de Mensatrans… ${Math.round(n * 100 / INV_DIES)}%`);
      const r = await rpc(s, 'getDelivery', { date: ymd(n) });
      const E = r && r.envios ? (Array.isArray(r.envios) ? r.envios : Object.values(r.envios)) : [];
      E.forEach(e => { if (e && e._id) nova.set(e._id, e); });
    }
    invCache = nova; invCarregat = Date.now(); invEstat('');
  }
  async function invObrir() {
    if (location.hash.indexOf(RUTA) !== 0) location.hash = RUTA;
    ibg.style.display = 'flex'; invRecuperar(); I('inv-scan').focus();
    try { await invCarregar(); invPintar(); invEstat(`${pendents().length} enviaments pendents a Mensatrans. Ja pots picar.`); setTimeout(() => invEstat(''), 3000); }
    catch (e) { invEstat(''); invMsg(esc(e.message), 'e'); }
    I('inv-scan').focus();
  }
  function invLlegir(codi) {
    codi = String(codi || '').trim(); if (!codi) return;
    const e = trobar(codi, invCache);
    if (!e) {
      if (!invNoTrobats.includes(codi)) invNoTrobats.push(codi);
      so(false); invLast(`✖ ${codi} → no és a Mensatrans (cal gravar-lo?)`, 'ko');
    } else if (invPicats.has(e._id) || invSobren.some(x => x.id === e._id)) {
      so(false); invLast(`⚠ ${e.canalizacion.albaran} ja estava picat`, 'av');
    } else if (!esPendent(e)) {
      invSobren.push({ id: e._id, alb: e.canalizacion.albaran, nom: desti(e), est: ultimEstat(e), codi });
      so(false); invLast(`⚠ ${e.canalizacion.albaran} · ${desti(e)} → a Mensatrans consta ${ultimEstat(e)}, però és a la prestatgeria`, 'av');
    } else {
      invPicats.set(e._id, { codi, hora: Date.now() });
      so(true); invLast(`✔ ${e.canalizacion.albaran} · ${desti(e)} · ${descr(e)}`, 'ok');
    }
    invDesar(); invPintar();
  }
  function invFinalitzar() {
    const avui = ymd(0);
    const falten = pendents().filter(e => !invPicats.has(e._id)).sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
    const fil = e => { const d = new Date(e.fecha); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
    let h = `<h3 style="color:#c0392b">🔴 Pendents a Mensatrans però NO trobats a la prestatgeria (${falten.length})</h3>`;
    if (falten.length) {
      h += `<table><thead><tr><th><input type="checkbox" id="inv-all"></th><th>Dies</th><th>Albarà</th><th>Destinatari</th><th>Ref. transportista</th><th>Descripció</th></tr></thead><tbody>` +
        falten.map(e => { const nou = fil(e) === avui; return `<tr><td><input type="checkbox" class="inv-ck" data-id="${esc(e._id)}" ${nou ? '' : 'checked'}></td><td>${diesMagatzem(e)}${nou ? ' <small>(avui)</small>' : ''}</td><td>${esc(e.canalizacion.albaran)}</td><td>${esc(desti(e))}</td><td>${esc(e.referencia || '')}</td><td>${esc(descr(e))}</td></tr>`; }).join('') +
        `</tbody></table><button class="b rd" id="inv-marcar">Marcar els seleccionats com a ENTREGATS (no trobats a l'inventari)</button>
        <div style="font-size:12px;color:#777;margin-top:4px">Queda anotat a cada enviament: «INVENTARI dd/mm/aaaa: no trobat a la prestatgeria». Els rebuts avui no es marquen per defecte.</div>`;
    } else h += '<div>Cap. Tot el que hi ha pendent a Mensatrans és a la prestatgeria. 👍</div>';
    h += `<h3 style="color:#d35400">🟠 A la prestatgeria però a Mensatrans consten entregats o cancel·lats (${invSobren.length})</h3>` +
      (invSobren.length ? `<table><thead><tr><th>Albarà</th><th>Destinatari</th><th>Estat a Mensatrans</th><th>Codi llegit</th></tr></thead><tbody>` + invSobren.map(x => `<tr><td>${esc(x.alb)}</td><td>${esc(x.nom)}</td><td>${esc(x.est)}</td><td>${esc(x.codi)}</td></tr>`).join('') + '</tbody></table><div style="font-size:12px;color:#777">Revisa la fitxa: o s\'ha entregat per error o el paquet és d\'un altre client.</div>' : '<div>Cap.</div>');
    h += `<h3 style="color:#922">✖ Picats que no existeixen a Mensatrans (${invNoTrobats.length})</h3>` +
      (invNoTrobats.length ? '<div>' + invNoTrobats.map(esc).join('<br>') + '</div><div style="font-size:12px;color:#777">Paquets sense gravar: cal donar-los d\'alta a Mensatrans.</div>' : '<div>Cap.</div>');
    I('inv-res').innerHTML = h;
    const all = I('inv-all'); if (all) all.onchange = () => document.querySelectorAll('.inv-ck').forEach(c => { c.checked = all.checked; });
    const mb = I('inv-marcar'); if (mb) mb.onclick = invMarcar;
  }
  async function invMarcar() {
    const ids = [...document.querySelectorAll('.inv-ck')].filter(c => c.checked).map(c => c.getAttribute('data-id'));
    if (!ids.length) return invMsg('No hi ha cap enviament seleccionat.', 'e');
    if (!confirm(`Es marcaran ${ids.length} enviaments com a ENTREGATS amb l'anotació d'inventari. Continuar?`)) return;
    invMsg('Marcant…', 'o');
    try {
      const s = await esperarScope(5000);
      const nota = `INVENTARI ${avuiTxt()}: no trobat a la prestatgeria`;
      for (let i = 0; i < ids.length; i += 50) {
        await rpc(s, 'update', { args: { coleccion: 'envios', ids: ids.slice(i, i + 50), update: { $push: { 'tracking.lista': { estado: 'ENTREGADO', fecha: Date.now(), accion: 'inventario', observaciones: nota, usuario: s.conexion && s.conexion._id } }, $inc: { 'tracking.contador': 1 } } } });
      }
      await invCarregar(true);
      const fets = ids.filter(id => invCache.get(id) && ultimEstat(invCache.get(id)) === 'ENTREGADO').length;
      invMsg(fets === ids.length ? `✔ ${fets} enviaments marcats com a entregats amb l'anotació «${esc(nota)}».` : `⚠ Només ${fets} de ${ids.length} han quedat marcats. Revisa'ls.`, fets === ids.length ? 'o' : 'e');
      invPintar(); invFinalitzar();
    } catch (e) { invMsg('Error: ' + esc(e.message), 'e'); }
  }
  ibtn.onclick = invObrir;
  I('inv-x').onclick = () => { ibg.style.display = 'none'; };
  I('inv-fi').onclick = invFinalitzar;
  I('inv-reset').onclick = () => { if (!confirm("S'esborraran les lectures d'aquest inventari. Continuar?")) return; invPicats = new Map(); invSobren = []; invNoTrobats = []; invDesar(); invPintar(); I('inv-res').innerHTML = ''; invLast('', ''); I('inv-scan').focus(); };
  I('inv-scan').addEventListener('keydown', ev => {
    if (ev.key === 'Enter' || ev.key === 'Tab') { ev.preventDefault(); ev.stopImmediatePropagation(); const v = ev.target.value; ev.target.value = ''; invLlegir(v); }
  }, true);
  // amb la finestra oberta, les tecles que arriben fora del camp de lectura s'hi redirigeixen (la pistola no perd cap caràcter)
  window.addEventListener('keydown', ev => {
    if (ibg.style.display !== 'flex') return;
    const t = ev.target;
    if (t === I('inv-scan') || (t.classList && t.classList.contains('inv-ck'))) return;
    if (ev.key === 'Escape') { ibg.style.display = 'none'; return; }
    const inp = I('inv-scan');
    if (ev.key.length === 1) { ev.preventDefault(); ev.stopImmediatePropagation(); inp.value += ev.key; inp.focus(); }
    else if (ev.key === 'Enter' || ev.key === 'Tab') { ev.preventDefault(); ev.stopImmediatePropagation(); const v = inp.value; inp.value = ''; inp.focus(); invLlegir(v); }
  }, true);

  // ---------- esdeveniments ----------
  btn.onclick = obrir;
  $('ep-x').onclick = tancar;
  bg.addEventListener('mousedown', ev => { if (ev.target === bg) tancar(); });
  // Captura de la pistola: mentre la finestra és oberta, totes les tecles passen primer per aquí
  // (així ni Mensatrans ni altres complements es queden la lectura, encara que el focus no sigui al camp).
  let buf = '', tLast = 0, gaps = [], tScan = null;
  const nostres = () => [$('ep-scan'), $('ep-nom'), $('ep-dni')];
  window.addEventListener('keydown', ev => {
    if (bg.style.display !== 'flex') return;
    const t = ev.target, dins = nostres().includes(t);
    ev.stopImmediatePropagation();
    const ara = Date.now();
    if (ev.key.length === 1) {
      if (ara - tLast > 80) { buf = ''; gaps = []; } else gaps.push(ara - tLast);
      buf += ev.key; tLast = ara;
      if (!dins) ev.preventDefault();   // focus perdut: no escrivim enlloc, ho guardem
      if (t === $('ep-scan')) { clearTimeout(tScan); tScan = setTimeout(() => { const v = t.value; if (v.trim().length >= 8) { t.value = ''; buf = ''; llegir(v); } }, 400); }
      return;
    }
    if (ev.key === 'Enter' || ev.key === 'Tab') {
      const esPistola = buf.length >= 6 && gaps.length && gaps.reduce((a, b) => a + b, 0) / gaps.length < 45 && ara - tLast < 150;
      if (t === $('ep-scan')) {
        ev.preventDefault(); clearTimeout(tScan); const v = t.value; t.value = ''; buf = ''; llegir(v); return;
      }
      if (esPistola) {          // lectura de pistola amb el focus a Nom/DNI o fora de la finestra
        ev.preventDefault(); clearTimeout(tScan);
        if (dins && t.value.endsWith(buf)) t.value = t.value.slice(0, -buf.length);
        const v = buf; buf = ''; llegir(v); $('ep-scan').focus(); validar(); return;
      }
      buf = '';
      if (t === $('ep-nom') && ev.key === 'Enter') { ev.preventDefault(); $('ep-dni').focus(); }
      else if (t === $('ep-dni') && ev.key === 'Enter' && !$('ep-ok').disabled) { ev.preventDefault(); confirmar(); }
      else if (ev.key === 'Enter' && !dins) { ev.preventDefault(); $('ep-scan').focus(); }
      return;
    }
    if (ev.key === 'Escape') tancar();
  }, true);
  $('ep-body').addEventListener('click', ev => { const i = ev.target.getAttribute && ev.target.getAttribute('data-i'); if (i != null) { llegits.splice(+i, 1); pintar(); } });
  $('ep-dest').onclick = () => { const x = llegits.find(x => x.estat === 'ok'); if (x) { $('ep-nom').value = desti(x.env); validar(); $('ep-dni').focus(); } };
  $('ep-nom').addEventListener('input', validar);
  $('ep-dni').addEventListener('input', validar);
  $('ep-ok').onclick = confirmar;
  $('ep-net').onclick = netejar;
})();
