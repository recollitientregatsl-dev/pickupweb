// ==UserScript==
// @name         Entrega Pickup 909
// @namespace    https://pickuppointandorra.com/
// @version      1.0
// @description  Entregues del Pickup a Mensatrans: nom + DNI i lectura d'etiquetes amb la pistola
// @match        https://app.mensatrans.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://pickuppointandorra.com/tm/entrega-pickup909.user.js
// @downloadURL  https://pickuppointandorra.com/tm/entrega-pickup909.user.js
// ==/UserScript==

(function () {
  'use strict';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const vis = e => e && e.offsetParent !== null;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let actiu = null; // {nom, dni, llegits: []}

  async function waitFor(fn, ms = 10000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(150); }
    return null;
  }

  function setSelect(sel, text) {
    const o = [...sel.options].find(o => o.text.trim().toUpperCase() === text.toUpperCase());
    if (!o) return false;
    sel.value = o.value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  function setInput(inp, val) {
    inp.value = val;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const selModel = m => $$('select').find(s => s.getAttribute('ng-model') === m);
  const inpModel = m => $$('input,textarea').find(s => s.getAttribute('ng-model') === m);

  // ---------- estils ----------
  const css = document.createElement('style');
  css.textContent = `
  #ep909-btn{position:fixed;left:16px;bottom:16px;z-index:99999;background:#e30613;color:#fff;border:0;border-radius:10px;
    padding:14px 22px;font:700 18px Arial;box-shadow:0 3px 10px rgba(0,0,0,.3);cursor:pointer}
  #ep909-modal{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:100000;display:flex;align-items:center;justify-content:center}
  #ep909-modal .box{background:#fff;border-radius:12px;padding:24px;width:420px;font:16px Arial}
  #ep909-modal h2{margin:0 0 14px;font-size:22px}
  #ep909-modal label{display:block;margin:10px 0 4px;font-weight:700}
  #ep909-modal input{width:100%;box-sizing:border-box;font:20px Arial;padding:10px;border:2px solid #999;border-radius:8px;text-transform:uppercase}
  #ep909-modal .row{display:flex;gap:10px;margin-top:18px}
  #ep909-modal button{flex:1;padding:12px;font:700 17px Arial;border:0;border-radius:8px;cursor:pointer}
  #ep909-modal .ok{background:#0a8f3c;color:#fff} #ep909-modal .ko{background:#ddd}
  #ep909-modal .err{color:#c00;min-height:20px;margin-top:8px}
  #ep909-bar{position:fixed;top:0;left:0;right:0;z-index:99998;background:#0a8f3c;color:#fff;font:700 18px Arial;
    padding:10px 16px;display:flex;align-items:center;gap:16px;box-shadow:0 2px 8px rgba(0,0,0,.3)}
  #ep909-bar .who{flex:1} #ep909-bar .n{background:#fff;color:#0a8f3c;border-radius:20px;padding:2px 12px}
  #ep909-bar button{background:#fff;color:#c00;border:0;border-radius:8px;padding:8px 16px;font:700 16px Arial;cursor:pointer}
  #ep909-list{position:fixed;top:52px;right:12px;z-index:99998;background:#fff;border:2px solid #0a8f3c;border-radius:8px;
    max-height:60vh;overflow:auto;min-width:260px;font:15px monospace;padding:6px 10px}`;
  document.head.appendChild(css);

  // ---------- botó ----------
  const btn = document.createElement('button');
  btn.id = 'ep909-btn'; btn.textContent = '📦 ENTREGA';
  btn.onclick = obrirModal;
  document.body.appendChild(btn);

  function obrirModal() {
    if (actiu) return;
    const m = document.createElement('div');
    m.id = 'ep909-modal';
    m.innerHTML = `<div class="box"><h2>📦 Entrega Pickup</h2>
      <label>Nom i cognoms de qui recull</label><input id="ep-nom" autocomplete="off">
      <label>DNI / NIE / Passaport</label><input id="ep-dni" autocomplete="off">
      <div class="err" id="ep-err"></div>
      <div class="row"><button class="ko" id="ep-cancel">Cancel·lar</button><button class="ok" id="ep-go">Començar a picar ▶</button></div></div>`;
    document.body.appendChild(m);
    const nom = m.querySelector('#ep-nom'), dni = m.querySelector('#ep-dni');
    nom.focus();
    nom.addEventListener('keydown', e => { if (e.key === 'Enter') dni.focus(); });
    dni.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    m.querySelector('#ep-cancel').onclick = () => m.remove();
    m.querySelector('#ep-go').onclick = go;
    async function go() {
      const n = nom.value.trim().toUpperCase().replace(/\s+/g, ' ');
      const d = dni.value.trim().toUpperCase().replace(/[\s\-.]/g, '');
      const err = m.querySelector('#ep-err');
      if (n.split(' ').length < 2) { err.textContent = 'Posa nom i cognom.'; return; }
      if (d.length < 5) { err.textContent = 'El document no sembla correcte.'; return; }
      m.remove();
      await preparar(n, d);
    }
  }

  async function preparar(nom, dni) {
    if (!location.hash.startsWith('#/delivery_management')) location.hash = '#/delivery_management';
    // botó buscar perquè aparegui el bloc d'actualització massiva
    const buscar = await waitFor(() => $$('button,a').find(b => vis(b) && /^\s*buscar\s*$/i.test(b.innerText)));
    if (buscar) { buscar.click(); await sleep(1500); }
    let fuente = selModel('tmp.fuente');
    if (!vis(fuente)) {
      const cap = $$('*').find(e => e.children.length < 3 && /Actualizaci[oó]n masiva de entregas/i.test(e.innerText || '') && vis(e));
      if (cap) { cap.click(); await sleep(600); }
      fuente = await waitFor(() => { const f = selModel('tmp.fuente'); return vis(f) && f; }, 5000);
    }
    if (!fuente) return avis('No trobo el bloc «Actualización masiva de entregas». Avisa en Borja.');
    setSelect(fuente, 'lectura'); await sleep(600);
    const est = await waitFor(() => { const s = selModel('tmp.f.args.estado'); return vis(s) && s; }, 4000);
    if (!est || !setSelect(est, 'REALIZADO')) return avis('No he pogut posar l\'estat REALIZADO.');
    const obs = inpModel('tmp.f.args.observaciones');
    if (!obs) return avis('No trobo el camp d\'observacions.');
    setInput(obs, `${nom} ${dni}`);
    await sleep(300);
    const lect = $$('input').find(i => vis(i) && /albar[aá]n\s*\/\s*bulto/i.test(i.placeholder || ''));
    if (!lect) return avis('No trobo el camp de lectura.');
    actiu = { nom, dni, llegits: [], lect, obs };
    lect.addEventListener('keydown', onRead, true);
    lect.focus(); lect.scrollIntoView({ block: 'center' });
    barra();
  }

  function onRead(e) {
    if (!actiu || e.key !== 'Enter') return;
    const v = (e.target.value || '').trim();
    if (!v) return;
    if (actiu.llegits.includes(v)) { beep(220); }
    else { actiu.llegits.push(v); beep(880); }
    pintaLlista();
    const b = document.querySelector('#ep909-bar .n'); if (b) b.textContent = actiu.llegits.length;
  }

  function barra() {
    btn.style.display = 'none';
    const b = document.createElement('div'); b.id = 'ep909-bar';
    b.innerHTML = `<span>📦 ENTREGANT A:</span><span class="who"></span><span>Llegits: <span class="n">0</span></span><button>✔ Acabar entrega</button>`;
    b.querySelector('.who').textContent = `${actiu.nom} · ${actiu.dni}`;
    b.querySelector('button').onclick = acabar;
    document.body.appendChild(b);
    const l = document.createElement('div'); l.id = 'ep909-list'; document.body.appendChild(l);
    pintaLlista();
  }
  function pintaLlista() {
    const l = document.getElementById('ep909-list'); if (!l) return;
    l.innerHTML = '<b>Etiquetes picades</b><br>' + (actiu.llegits.length ? actiu.llegits.map((c, i) => `${i + 1}. ${c}`).join('<br>') : '<i>pica la primera etiqueta…</i>');
  }

  function acabar() {
    if (actiu) {
      actiu.lect.removeEventListener('keydown', onRead, true);
      setInput(actiu.obs, ''); // que el següent client no hereti nom i DNI
      const f = selModel('tmp.fuente'); if (f) setSelect(f, 'selecciona');
    }
    actiu = null;
    document.getElementById('ep909-bar')?.remove();
    document.getElementById('ep909-list')?.remove();
    btn.style.display = '';
  }

  function avis(t) { alertaDiv(t); }
  function alertaDiv(t) {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);background:#c00;color:#fff;padding:14px 20px;border-radius:8px;font:700 16px Arial;z-index:100001';
    d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 6000);
  }
  function beep(f) {
    try { const c = new AudioContext(), o = c.createOscillator(); o.frequency.value = f; o.connect(c.destination); o.start(); o.stop(c.currentTime + 0.12); } catch (e) {}
  }
})();
