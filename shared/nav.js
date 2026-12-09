// 每個遊戲頁都會載入：左下角放一顆「回遊戲大廳」按鈕，並註冊離線快取（service worker）。
(function () {
  var me = document.currentScript && document.currentScript.src;
  if (!me) return;
  var home = new URL('../index.html', me).href;
  var sw = new URL('../sw.js', me).href;

  function addButton() {
    if (location.hash === '#screen') return; // 投影畫面保持乾淨
    if (document.getElementById('hub-home')) return;
    var css = document.createElement('style');
    css.textContent =
      '#hub-home{position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));z-index:40;' +
      'display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;background:rgba(38,40,42,.86);color:#fff;' +
      'font:700 13px/1.2 "Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif;text-decoration:none;' +
      'box-shadow:0 4px 14px rgba(0,0,0,.2);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}' +
      '#hub-home:focus-visible{outline:3px solid #00A3E0;outline-offset:2px}' +
      '#hub-home svg{width:14px;height:14px}';
    document.head.appendChild(css);
    var a = document.createElement('a');
    a.id = 'hub-home';
    a.href = home;
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>遊戲大廳';
    document.body.appendChild(a);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton);
  else addButton();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(sw).catch(function () {});
    });
  }
})();
