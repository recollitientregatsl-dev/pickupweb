// ==UserScript==
// @name         Entrega Pickup 909
// @namespace    https://pickuppointandorra.com/
// @version      1.1
// @description  Entregues del Pickup a Mensatrans: nom + DNI i lectura d'etiquetes amb la pistola (busca 45 dies, etiqueta Mensatrans o transportista)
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
  #ep909 .del{cursor:pointer;color:#c0392b}`;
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
    for (const e of cache.values()) {
      const c = e.canalizacion || {};
      const alb = norm(c.albaran);
      if (alb && (alb === f || alb === f.substr(1, 3) + f.substr(4, 10) || alb === f.substr(0, 3) + f.substr(4, 10))) return e;
      if (e.eid && f.indexOf(String(e.eid)) === 3) return e;
      for (const b of e.__bultos || []) {
        const id = norm(b && b._id); if (!id) continue;
        if (id === f || id.substr(0, L) === f || id === f.substr(0, L - 1)) return e;
      }
      const ref = norm(e.referencia);
      if (ref && ref.length >= 6 && (ref === f || f.indexOf(ref) >= 0 || ref.indexOf(f) >= 0)) return e;
    }
    return null;
  }

  // ---------- interfície ----------
  const btn = document.createElement('button');
  btn.id = 'ep909-btn'; btn.textContent = '📦 ENTREGA';
  document.body.appendChild(btn);

  const bg = document.createElement('div'); bg.id = 'ep909-bg';
  bg.innerHTML = `<div id="ep909">
    <span class="x" id="ep-x">✕</span>
    <h2>Entrega Pickup</h2>
    <div id="ep-estat" class="msg o" style="display:none"></div>
    <input id="ep-scan" placeholder="Pica les etiquetes amb la pistola (Mensatrans o transportista)" autocomplete="off">
    <table><thead><tr><th>Albarà</th><th>Destinatari</th><th>Descripció</th><th>Estat</th><th></th></tr></thead><tbody id="ep-body"></tbody></table>
    <div id="ep-reem"></div>
    <div class="row"><input id="ep-nom" placeholder="Nom i cognoms de qui recull" autocomplete="off"><button class="b s" id="ep-dest">És el destinatari</button></div>
    <div class="row"><input id="ep-dni" placeholder="DNI / NIE / Passaport" autocomplete="off" style="max-width:300px"></div>
    <div id="ep-msg"></div>
    <div class="row"><button class="b g" id="ep-ok" disabled>CONFIRMAR ENTREGA</button><button class="b s" id="ep-net">Netejar</button></div>
  </div>`;
  document.body.appendChild(bg);
  const $ = id => document.getElementById(id);

  function missatge(txt, tipus) { $('ep-msg').innerHTML = txt ? `<div class="msg ${tipus}">${txt}</div>` : ''; }
  function estat(txt) { const e = $('ep-estat'); e.style.display = txt ? 'block' : 'none'; e.textContent = txt || ''; }

  function pintar() {
    const valids = llegits.filter(x => x.estat === 'ok');
    const noms = [...new Set(valids.map(x => norm(desti(x.env))))];
    $('ep-body').innerHTML = llegits.map((x, i) => {
      const e = x.env;
      let est = '';
      if (x.estat === 'ok') est = noms.length > 1 ? '<span class="av">⚠ Destinatari diferent</span>' : '<span class="ok">✔ Llest</span>';
      else if (x.estat === 'entregat') est = '<span class="ko">✖ JA ENTREGAT</span>';
      else est = '<span class="ko">✖ No trobat</span>';
      return `<tr><td>${esc(e ? e.canalizacion.albaran : x.codi)}</td><td>${esc(e ? desti(e) : '')}</td><td>${esc(e ? descr(e) : '')}</td><td>${est}</td><td><span class="del" data-i="${i}">✕</span></td></tr>`;
    }).join('');
    const tot = valids.reduce((a, x) => a + reemb(x.env), 0);
    $('ep-reem').innerHTML = tot > 0 ? `<div class="reem">💶 <b>COBRAR REEMBORSAMENT: ${tot.toFixed(2).replace('.', ',')} €</b> (${valids.filter(x => reemb(x.env) > 0).length} paquet/s)</div>` : '';
    $('ep-ok').textContent = `CONFIRMAR ENTREGA (${valids.length})`;
    validar();
  }
  function validar() {
    const n = llegits.filter(x => x.estat === 'ok').length;
    const nom = $('ep-nom').value.trim(), dni = norm($('ep-dni').value);
    $('ep-ok').disabled = !(n > 0 && nom.length >= 3 && dni.length >= 5);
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
  function netejar() { llegits = []; $('ep-nom').value = ''; $('ep-dni').value = ''; missatge(''); pintar(); $('ep-scan').focus(); }

  async function llegir(codi) {
    codi = String(codi || '').trim(); if (!codi) return;
    missatge('');
    let e = trobar(codi);
    if (!e) { // potser és nou d'avui: recarrego i torno a provar
      try { const s = await esperarScope(3000); await carregar(s, true); e = trobar(codi); } catch (_) {}
    }
    if (e && llegits.some(x => x.env && x.env._id === e._id)) { missatge('Aquest paquet ja està a la llista.', 'e'); return; }
    llegits.push({ codi, env: e, estat: !e ? 'notrobat' : (ultimEstat(e) === 'ENTREGADO' ? 'entregat' : 'ok') });
    pintar();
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
      if (fets.length === ids.length) {
        const albs = valids.map(x => x.env.canalizacion.albaran).join(', ');
        llegits = []; $('ep-nom').value = ''; $('ep-dni').value = ''; pintar();
        missatge(`✔ ${fets.length} paquet/s entregat/s a ${esc(nom)} (${esc(albs)}).` + (tot > 0 ? `<br><b>Recorda cobrar ${tot.toFixed(2).replace('.', ',')} € de reemborsament.</b>` : '') + '<br>Fes el tiquet a la Caixa.', 'o');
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
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && bg.style.display === 'flex') tancar(); });
  let tScan = null;
  $('ep-scan').addEventListener('keydown', ev => {
    if (ev.key === 'Enter' || ev.key === 'Tab') { ev.preventDefault(); clearTimeout(tScan); const v = ev.target.value; ev.target.value = ''; llegir(v); }
  });
  $('ep-scan').addEventListener('input', ev => { // pistoles sense Enter
    clearTimeout(tScan); tScan = setTimeout(() => { const v = ev.target.value; if (v.trim().length >= 8) { ev.target.value = ''; llegir(v); } }, 400);
  });
  $('ep-body').addEventListener('click', ev => { const i = ev.target.getAttribute && ev.target.getAttribute('data-i'); if (i != null) { llegits.splice(+i, 1); pintar(); } });
  $('ep-dest').onclick = () => { const x = llegits.find(x => x.estat === 'ok'); if (x) { $('ep-nom').value = desti(x.env); validar(); $('ep-dni').focus(); } };
  $('ep-nom').addEventListener('input', validar);
  $('ep-dni').addEventListener('input', validar);
  $('ep-nom').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); $('ep-dni').focus(); } });
  $('ep-dni').addEventListener('keydown', ev => { if (ev.key === 'Enter' && !$('ep-ok').disabled) { ev.preventDefault(); confirmar(); } });
  $('ep-ok').onclick = confirmar;
  $('ep-net').onclick = netejar;
})();
