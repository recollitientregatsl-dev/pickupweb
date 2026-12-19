/* Consentiment de cookies + Google Analytics 4 i Google Ads (Consent Mode v2).
   Res de mesura s'activa fins que el visitant accepta. Elecció desada al navegador (localStorage). */
(function () {
  var GA = 'G-H5H6QCXRWJ', ADS = 'AW-799964248', KEY = 'ppa_cookies', DIES = 180;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { dataLayer.push(arguments); };
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    analytics_storage: 'denied', functionality_storage: 'granted', security_storage: 'granted',
    wait_for_update: 500
  });

  function llegeix() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && v.t && (Date.now() - v.t) < DIES * 864e5) return v.ok ? 'si' : 'no';
    } catch (e) {}
    return null;
  }
  function desa(ok) { try { localStorage.setItem(KEY, JSON.stringify({ ok: ok, t: Date.now() })); } catch (e) {} }
  function aplica(ok) {
    var g = ok ? 'granted' : 'denied';
    gtag('consent', 'update', { analytics_storage: g, ad_storage: g, ad_user_data: g, ad_personalization: 'denied' });
  }

  var estat = llegeix();
  if (estat) aplica(estat === 'si');

  var s = document.createElement('script');
  s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA;
  document.head.appendChild(s);
  gtag('js', new Date());
  gtag('config', GA);
  gtag('config', ADS);

  var TXT = {
    ca: ['Fem servir cookies pròpies i de Google per saber com s\'utilitza el web i millorar-lo. Pots acceptar-les o rebutjar-les.', 'Accepto', 'Rebutjo', 'Més informació'],
    es: ['Usamos cookies propias y de Google para saber cómo se usa la web y mejorarla. Puedes aceptarlas o rechazarlas.', 'Acepto', 'Rechazo', 'Más información'],
    en: ['We use our own and Google cookies to understand how the website is used and improve it. You can accept or reject them.', 'Accept', 'Reject', 'More information'],
    fr: ['Nous utilisons nos propres cookies et ceux de Google pour comprendre l\'utilisation du site et l\'améliorer. Vous pouvez les accepter ou les refuser.', 'J\'accepte', 'Je refuse', 'Plus d\'informations'],
    ru: ['Мы используем собственные файлы cookie и cookie Google, чтобы понять, как используется сайт, и улучшить его. Вы можете принять или отклонить их.', 'Принять', 'Отклонить', 'Подробнее']
  };
  var caixa = null;
  function idioma() { var l = (document.documentElement.lang || 'ca').slice(0, 2); return TXT[l] ? l : 'ca'; }
  function textos() {
    if (!caixa) return;
    var t = TXT[idioma()];
    caixa.querySelector('.ppa-ck-t').textContent = t[0];
    caixa.querySelector('.ppa-ck-si').textContent = t[1];
    caixa.querySelector('.ppa-ck-no').textContent = t[2];
    caixa.querySelector('.ppa-ck-mes').textContent = t[3];
  }
  function tria(ok) { desa(ok); aplica(ok); if (caixa) { caixa.remove(); caixa = null; } }
  function mostra() {
    if (caixa) return;
    var st = document.getElementById('ppa-ck-css');
    if (!st) {
      st = document.createElement('style'); st.id = 'ppa-ck-css';
      st.textContent = '.ppa-ck{position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;max-width:560px;margin:0 auto;background:#fff;color:#222;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.18);padding:14px 16px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
        '.ppa-ck p{margin:0 0 10px}.ppa-ck a{color:inherit;text-decoration:underline}.ppa-ck-b{display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
        '.ppa-ck button{flex:1 1 120px;border:0;border-radius:8px;padding:10px 12px;font:600 14px system-ui,sans-serif;cursor:pointer}' +
        '.ppa-ck-si{background:#1a1a1a;color:#fff}.ppa-ck-no{background:#ececec;color:#222}';
      document.head.appendChild(st);
    }
    caixa = document.createElement('div');
    caixa.className = 'ppa-ck'; caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-live', 'polite');
    caixa.innerHTML = '<p><span class="ppa-ck-t"></span> <a class="ppa-ck-mes" href="/cookies.html"></a></p>' +
      '<div class="ppa-ck-b"><button type="button" class="ppa-ck-no"></button><button type="button" class="ppa-ck-si"></button></div>';
    caixa.querySelector('.ppa-ck-si').onclick = function () { tria(true); };
    caixa.querySelector('.ppa-ck-no').onclick = function () { tria(false); };
    document.body.appendChild(caixa);
    textos();
  }
  window.ppaCookies = { obrir: mostra };

  function inici() {
    if (!estat) mostra();
    new MutationObserver(textos).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inici); else inici();
})();
