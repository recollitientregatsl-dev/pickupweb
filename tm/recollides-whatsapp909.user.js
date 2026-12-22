// ==UserScript==
// @name         Recollides WhatsApp 909
// @namespace    recollitientregat
// @version      1.2
// @description  Omple l'Alta solicitud recogida d'Atlas amb les recollides que la Gíeles ha recollit pel WhatsApp
// @match        https://atlas.gls-spain.es/PickUp/*
// @match        https://atlas.gls-spain.es/Pickup/*
// @match        https://atlas.gls-spain.es/pickup/*
// @updateURL    https://pickuppointandorra.com/tm/recollides-whatsapp909.user.js
// @downloadURL  https://pickuppointandorra.com/tm/recollides-whatsapp909.user.js
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      script.google.com
// @connect      script.googleusercontent.com
// ==/UserScript==

(function () {
  'use strict';
  // Llista de recollides (Recogidas) o formulari d'alta; a la resta de pantalles no fa res
  const ES_LLISTA = /^\/pickup(\/index)?\/?$/i.test(location.pathname);
  const ES_FORM = /^\/pickup\/pickup\/?$/i.test(location.pathname);
  if (!ES_LLISTA && !ES_FORM) return;

  // ---------- Configuració (es demana un sol cop i es guarda en aquest navegador) ----------
  function config() {
    const url = 'https://script.google.com/macros/s/AKfycbwkDVCJ-pB_59cMS27vMUX8giDtk5Pp6fUcu0xXw0gm2WIRHnnVIHCDCZTBmMkUngu0/exec';
    let clau = GM_getValue('recos_clau', '');
    if (!clau) { clau = (prompt('Recollides WhatsApp: enganxa la clau (comença per pk-)') || '').trim(); GM_setValue('recos_clau', clau); }
    return { url, clau };
  }

  function crida(accio, extra) {
    const c = config();
    if (!c.url || !c.clau) return Promise.reject(new Error('Sense configurar'));
    return new Promise((res, rej) => {
      GM_xmlhttpRequest({
        method: 'POST', url: c.url, data: JSON.stringify(Object.assign({ clau: c.clau, accio }, extra || {})),
        headers: { 'Content-Type': 'text/plain' },
        onload: r => res(r.responseText), onerror: () => rej(new Error('Sense connexió'))
      });
    });
  }

  // ---------- Camps del formulari (per secció i etiqueta) ----------
  const visibles = () => [...document.querySelectorAll('input:not([type=hidden]),textarea')].filter(e => e.offsetParent);
  function topHeader(txt) {
    const el = [...document.querySelectorAll('div,span,h4,h5')].find(e => e.children.length < 3 && e.innerText && e.innerText.trim() === txt && e.offsetParent);
    return el ? el.getBoundingClientRect().top : null;
  }
  function camp(seccio, etiqueta, n) {
    const o = topHeader('Origen'), c = topHeader('Común'), d = topHeader('Destinatarios');
    const lim = { Origen: [o, c], 'Común': [c, d], Destinatarios: [d, 1e9] }[seccio];
    if (!lim || lim[0] == null) return null;
    const cand = visibles().filter(e => {
      const y = e.getBoundingClientRect().top;
      if (y < lim[0] || y > lim[1]) return false;
      const col = e.closest('[class*="col-"]');
      const lab = col ? col.innerText.trim().split('\n')[0].trim() : '';
      return lab === etiqueta;
    });
    return cand[n || 0] || null;
  }
  function posa(el, v) {
    if (!el || v == null || v === '') return false;
    const s = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    s.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => String(s || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(.*), *(LA|EL|LES|ELS|L'|LOS|LAS)$/, '$2 $1').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

  // Escriu el CP, obre el selector de poblacions i tria la que coincideix amb la població
  async function posaCP(el, cp, poblacio, avisos, nomCamp, seccio) {
    if (!el || !cp) return;
    el.focus();
    posa(el, cp);
    el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', keyCode: 13, bubbles: true }));
    el.blur();
    let m = null;
    for (let i = 0; i < 20 && !m; i++) { await espera(150); m = document.querySelector('#modalCanalizaciones.show, #modalCanalizaciones.in'); }
    if (!m) {
      await espera(800);
      const loc = camp(seccio, 'Localidad');
      if (!loc || !loc.value) avisos.push(nomCamp + ': revisa el CP i la població');
      return;
    }
    await espera(500);
    const files = [...m.querySelectorAll('tbody tr')];
    const p = norm(poblacio);
    let f = files.find(r => p && norm(r.cells[1] && r.cells[1].innerText) === p) ||
            files.find(r => p && (norm(r.cells[1] && r.cells[1].innerText).includes(p) || p.includes(norm(r.cells[1] && r.cells[1].innerText))));
    if (!f && files.length === 1) f = files[0];
    if (!f) { avisos.push(nomCamp + ': tria la població "' + (poblacio || '?') + '" a la llista i prem Asignar'); return; }
    f.click();
    await espera(250);
    const b = [...m.querySelectorAll('button,a')].find(x => /Asignar/.test(x.innerText));
    if (b) b.click();
    await espera(800);
  }

  function hora(h) {
    const m = String(h || '').match(/(\d{1,2})(?:[:.h](\d{2}))?/);
    return m ? String(m[1]).padStart(2, '0') + ':' + (m[2] || '00') : '';
  }

  async function omple(r) {
    const avisos = [];
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(r['Data recollida'])) posa(camp('Origen', 'Fecha recogida'), r['Data recollida']);
    if (r['Hora des de']) posa(document.getElementById('hourIn'), hora(r['Hora des de']));
    if (r['Hora fins']) posa(document.getElementById('hourOut'), hora(r['Hora fins']));
    posa(camp('Origen', 'Nombre'), r.Remitent);
    posa(camp('Origen', 'Contacto'), r.Contacte || r.Remitent);
    posa(camp('Origen', 'Dirección'), r['Adreça']);
    await posaCP(camp('Origen', 'CP'), r.CP, r['Població'], avisos, 'Origen', 'Origen');
    const tel = String(r['Telèfon'] || r.WhatsApp || '').replace(/^34(?=\d{9}$)/, '');
    posa(/^[67]/.test(tel) ? camp('Origen', 'Móvil') : camp('Origen', 'Tfno.'), tel);
    posa(camp('Origen', 'Email'), r.Email);
    const obs = [r.Bultos && (r.Bultos + ' bultos'), r.Kg && (r.Kg + ' kg'), r.Mides, r.Servei && ('Servei: ' + r.Servei), r.Observacions, 'WhatsApp +' + r.WhatsApp + ' (' + r.ID + ')'].filter(Boolean).join(' · ');
    posa(camp('Origen', 'Observaciones'), obs);
    posa(camp('Común', 'Ref. Clie.'), r.ID);

    posa(camp('Destinatarios', 'Nombre'), r.Destinatari);
    posa(camp('Destinatarios', 'Dirección'), r['Adreça destí']);
    const pais = norm(r['País destí']);
    if (pais && !/^(ESPANA|SPAIN|ES|ESPANYA)$/.test(pais)) avisos.push('Destí fora d\'Espanya (' + r['País destí'] + '): canvia el país al selector del CP');
    await posaCP(camp('Destinatarios', 'CP'), r['CP destí'], r['Població destí'], avisos, 'Destí', 'Destinatarios');
    posa(camp('Destinatarios', 'Teléfono'), String(r['Telèfon destí'] || '').replace(/^\+?34(?=\d{9}$)/, ''));

    avisos.unshift('Tria el CLIENT que paga a dalt, revisa-ho tot i prem "Grabar solicitud". Després marca-la com a feta aquí.');
    alertaPanel(avisos);
  }

  // ---------- Panell ----------
  let panel;
  function css(el, s) { Object.assign(el.style, s); return el; }
  function boto(txt, fn, color) {
    const b = css(document.createElement('button'), { margin: '2px 4px 2px 0', padding: '3px 8px', border: '0', borderRadius: '4px', background: color || '#6b1f3a', color: '#fff', cursor: 'pointer', fontSize: '12px' });
    b.textContent = txt; b.type = 'button'; b.onclick = fn; return b;
  }
  function alertaPanel(avisos) {
    const a = panel.querySelector('.rw-avisos');
    a.innerHTML = '';
    avisos.forEach(t => { const d = document.createElement('div'); d.textContent = '• ' + t; a.appendChild(d); });
  }
  // Comprova que ningú altre l'hagi gravat o descartat i omple el formulari (des de la llista, n'obre un de nou)
  async function tria(r) {
    const w = ES_LLISTA ? window.open('about:blank', '_blank') : null;
    let encara = false;
    try { encara = JSON.parse(await crida('llista')).some(x => x.ID === r.ID); }
    catch (e) { if (w) w.close(); alertaPanel(['No s\'ha pogut comprovar si encara està pendent. Torna-ho a provar.']); return; }
    if (!encara) { if (w) w.close(); await carrega(); alertaPanel([r.ID + ' ja no està pendent: algú altre l\'ha gravat o descartat.']); return; }
    if (!ES_LLISTA) { omple(r); return; }
    GM_setValue('recos_obrir', JSON.stringify({ t: Date.now(), r }));
    if (w) w.location.href = '/PickUp/PickUp'; else location.href = '/PickUp/PickUp';
  }
  async function omplePendent() {
    let p = null;
    try { p = JSON.parse(GM_getValue('recos_obrir', '') || 'null'); } catch (e) { }
    if (!p) return;
    GM_setValue('recos_obrir', '');
    if (Date.now() - p.t > 60000) return;
    for (let i = 0; i < 40 && !(document.getElementById('hourIn') && camp('Origen', 'Nombre')); i++) await espera(250);
    await espera(1200);
    omple(p.r);
  }
  function mostra(si) { panel.querySelector('.rw-cos').style.display = si ? '' : 'none'; }
  async function carrega(manual) {
    const llista = panel.querySelector('.rw-llista');
    if (!manual && !GM_getValue('recos_clau', '')) {
      panel.querySelector('.rw-num').textContent = '-';
      llista.textContent = 'Falta configurar-lo en aquest PC. ';
      llista.appendChild(boto('Configurar', () => carrega(true)));
      return;
    }
    if (!manual && ES_LLISTA && llista.dataset.ok) { /* refresc automatic: no buidis la llista */ } else llista.textContent = 'Carregant…';
    let dades;
    try { dades = JSON.parse(await crida('llista')); } catch (e) { llista.textContent = 'No s\'ha pogut carregar (revisa la URL i la clau).'; return; }
    if (dades.error) { llista.textContent = 'Clau incorrecta.'; GM_setValue('recos_clau', ''); return; }
    panel.querySelector('.rw-num').textContent = dades.length;
    llista.innerHTML = '';
    llista.dataset.ok = '1';
    if (ES_LLISTA) mostra(manual || dades.length > 0);
    if (!dades.length) { llista.textContent = 'Cap recollida pendent ✅'; return; }
    dades.forEach(r => {
      const it = css(document.createElement('div'), { borderTop: '1px solid #eee', padding: '6px 0' });
      const t = document.createElement('div');
      t.textContent = r.Remitent + ' · ' + r['Població'] + ' → ' + r['Població destí'] + ' · ' + (r.Bultos || '?') + ' b. · ' + (r['Data recollida'] || 'sense data');
      css(t, { fontWeight: 'bold' });
      const s = css(document.createElement('div'), { color: '#666', fontSize: '11px' });
      s.textContent = r.ID + ' · rebuda ' + r.Rebuda + ' · +' + r.WhatsApp;
      it.append(t, s,
        boto(ES_LLISTA ? 'Gravar' : 'Omplir', () => tria(r)),
        boto('Feta ✓', async () => { if (await crida('feta', { id: r.ID, qui: 'Atlas' }) === 'OK') carrega(); }, '#2e7d32'),
        boto('Descartar', async () => { if (confirm('Descartar ' + r.ID + '?') && await crida('descarta', { id: r.ID, qui: 'Atlas' }) === 'OK') carrega(); }, '#888'));
      llista.appendChild(it);
    });
  }
  function crea() {
    // Nomes a l'alta de recollides noves, mai al detall d'una d'existent
    if (/Detalle de recogida/i.test(document.body.innerText)) return;
    panel = css(document.createElement('div'), { position: 'fixed', left: '50px', bottom: '50px', width: '380px', maxHeight: '60vh', overflow: 'auto', background: '#fff', border: '2px solid #6b1f3a', borderRadius: '8px', padding: '8px 10px', zIndex: 99999, font: '12px Arial, sans-serif', boxShadow: '0 4px 14px rgba(0,0,0,.25)' });
    panel.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b>📲 Recollides WhatsApp (<span class="rw-num">…</span>)</b><span><a href="#" class="rw-act">↻</a> &nbsp; <a href="#" class="rw-min">—</a></span></div><div class="rw-cos"><div class="rw-avisos" style="color:#b45309;margin:4px 0"></div><div class="rw-llista"></div></div>';
    document.body.appendChild(panel);
    panel.querySelector('.rw-act').onclick = e => { e.preventDefault(); carrega(true); };
    panel.querySelector('.rw-min').onclick = e => { e.preventDefault(); const c = panel.querySelector('.rw-cos'); c.style.display = c.style.display === 'none' ? '' : 'none'; };
    carrega();
    if (ES_FORM) omplePendent();
    // A la llista es refresca sola cada 3 minuts, nomes si la pestanya es a la vista i esta configurat
    if (ES_LLISTA) setInterval(() => { if (!document.hidden && GM_getValue('recos_clau', '')) carrega(); }, 180000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', crea); else crea();
})();
