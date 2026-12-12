// ==UserScript==
// @name         Entrega Pickup 909
// @namespace    https://pickuppointandorra.com/
// @version      1.3
// @description  Entregues del Pickup a Mensatrans: nom + DNI i lectura d'etiquetes amb la pistola (busca 45 dies, etiqueta Mensatrans o transportista), total a cobrar i custòdia extra a la valoració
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

  function trobar(codi) {
    const f = norm(codi); if (f.length < 4) return null;
    const L = f.length;
    // 1a passada: coincidència exacta (albarà, bulto o referència del transportista)
    for (const e of cache.values()) {
      if (norm((e.canalizacion || {}).albaran) === f) return e;
      if (norm(e.referencia) === f) return e;
      for (const b of e.__bultos || []) if (norm(b && b._id) === f) return e;
    }
    // 2a passada: variants (prefixos/sufixos de la pistola). Només si el candidat és únic.
    const cand = new Set();
    for (const e of cache.values()) {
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
