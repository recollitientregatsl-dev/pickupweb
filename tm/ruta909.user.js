// ==UserScript==
// @name         Ruta 909 - Exportar fulles repartidor
// @namespace    recollit-entregat-909
// @version      1.0.0
// @description  Botó "Exportar ruta" a Control de Entregas: agafa totes les fulles (obertes i tancades) d'un repartidor per a una data i descarrega un JSON amb tots els enviaments, per fer la fulla de ruta HTML. Només llegeix: no toca cap fulla. Agència 909.
// @match        https://atlas.gls-spain.es/delivery/*
// @match        https://atlas.gls-spain.es/Delivery/*
// @updateURL    https://pickuppointandorra.com/tm/ruta909.user.js
// @downloadURL  https://pickuppointandorra.com/tm/ruta909.user.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  const PLACE = 909;

  const pad = n => String(n).padStart(2, '0');
  const avui = () => { const d = new Date(); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
  const netDate = v => { const m = /\/Date\((-?\d+)\)\//.exec(v || ''); if (!m) return v || ''; const d = new Date(+m[1]); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };

  async function token() {
    const el = document.querySelector('input[name="__RequestVerificationToken"]');
    if (el && el.value) return el.value;
    const t = await fetch('/delivery/index', { credentials: 'include' }).then(r => r.text());
    const m = t.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/) || t.match(/value="([^"]+)"[^>]*name="__RequestVerificationToken"/);
    return m ? m[1] : '';
  }

  async function fulles(data) {
    const p = new URLSearchParams();
    const f = { since: data, until: data, open: 'true', closed: 'true', Settled: 'false', real: 'true', logical: 'true', zone: 'true', quality: '', groupByDelivery: 'false', groupByDate: 'false' };
    for (const k in f) p.append('filters[' + k + ']', f[k]);
    p.append('__RequestVerificationToken', await token());
    const r = await fetch('/Delivery/GetSummarySheets', { method: 'POST', body: p, credentials: 'include', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' } }).then(r => r.json());
    return ((r.Data && r.Data.List) || []).filter(x => x.SheetCode && x.Type === 'R');
  }

  async function detall(codi) {
    const r = await fetch('/Delivery/GetSheetDetails?SheetCode=' + encodeURIComponent(codi) + '&PlaceCode=' + PLACE + '&quality=', { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } }).then(r => r.json());
    return r.data || r.Data || [];
  }

  function baixa(nom, obj) {
    const b = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = nom;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  async function exporta(rep, data, msg) {
    msg('Buscant fulles…');
    const totes = await fulles(data);
    const meves = totes.filter(x => String(x.DealerCode) === String(rep));
    if (!meves.length) { msg('El repartidor ' + rep + ' no té fulles el ' + data); return; }
    const envs = [];
    for (const s of meves) {
      msg('Llegint fulla ' + s.SheetCode + '…');
      for (const e of await detall(s.SheetCode)) {
        envs.push({
          fulla: s.SheetCode, ord: e.Orden, exp: String(e.CodExp), hr: e.Schedule, srv: e.ServiceCode,
          fpe: netDate(e.FPDelivery), fpd: netDate(e.FPReturn), blt: e.Bultos, kg: e.Kgs, reemb: e.Refund || 0, deguts: e.Due || 0,
          cp: e.DestCp, loc: e.DestLocation, dir: e.DestStreet, dest: e.DestName, tel: e.MovilDst || '',
          obs: e.Observation || '', estat: e.CodEstado, dac: e.Dac || '', retorn: e.Return || '',
          client: e.Cliente || '', codClient: e.CodClient || '', ref: e.Reference || ''
        });
      }
    }
    const nom = 'RUTA_R' + rep + '_' + data.split('/').reverse().join('-') + '.json';
    baixa(nom, { agencia: PLACE, repartidor: rep, data, fulles: meves.map(s => ({ codi: s.SheetCode, dealer: s.Dealer, env: s.Shipments, estat: s.Status })), total: envs.length, enviaments: envs });
    msg('✔ ' + envs.length + ' enviaments (' + meves.length + ' fulles) → ' + nom);
  }

  const css = document.createElement('style');
  css.textContent = '#r909b{position:fixed;left:600px;top:5px;z-index:2147483000;background:#0b3d91;color:#fff;border:0;border-radius:8px;padding:6px 12px;font:700 13px system-ui,Arial;box-shadow:0 2px 8px rgba(0,0,0,.3);cursor:pointer}' +
    '#r909{position:fixed;left:600px;top:40px;z-index:2147483000;background:#fff;color:#14213a;border:1px solid #c9d2e0;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25);font:12px system-ui,Arial;padding:10px;display:none;width:300px}' +
    '#r909 input{width:90px;padding:3px;margin:0 6px 6px 0}#r909 button{background:#ffd100;color:#0b3d91;border:0;border-radius:6px;padding:5px 10px;font-weight:700;cursor:pointer}#r909m{margin-top:6px;color:#333}';
  document.head.appendChild(css);
  const btn = document.createElement('button'); btn.id = 'r909b'; btn.textContent = '🗺 Exportar ruta';
  const pan = document.createElement('div'); pan.id = 'r909';
  pan.innerHTML = 'Repartidor <input id="r909r" value="4"> Data <input id="r909d" value="' + avui() + '"><br><button id="r909go">Descarregar JSON</button><div id="r909m"></div>';
  document.body.append(btn, pan);
  btn.onclick = () => { pan.style.display = pan.style.display === 'block' ? 'none' : 'block'; };
  const msg = t => { pan.querySelector('#r909m').textContent = t; };
  pan.querySelector('#r909go').onclick = () => {
    exporta(pan.querySelector('#r909r').value.trim(), pan.querySelector('#r909d').value.trim(), msg).catch(e => msg('Error: ' + e.message));
  };
  // accés directe per a Claude: await window.ruta909('4','14/12/2026')
  window.ruta909 = (rep, data) => exporta(rep, data || avui(), t => console.log('[ruta909]', t));
})();
