// ---------------------------------------------------------------------
// 題庫選擇器：網址加上 ?bank=題庫代號 就會載入對應的題庫。
// 新增題庫：把題庫檔放進 banks/ 資料夾，再在下面 BANKS 加一行即可。
// prefix 是即時連線頻道的前綴，每份題庫請用不同的亂碼字串。
// ---------------------------------------------------------------------
(function () {
  var BANKS = {
    yilan: { file: 'banks/yilan.js', prefix: 'wtofamquiz-h4m2p9x-' }, // 宜蘭員旅大挑戰
    life:  { file: 'banks/life.js',  prefix: 'wtoquiz-k92jd8f3-' }    // 生活智慧王
  };
  var b = null;
  try { b = new URLSearchParams(location.search).get('bank'); } catch (e) {}
  if (!BANKS[b]) b = 'life';
  window.QUIZ_BANK = b;
  window.QUIZ_TOPIC_PREFIX = BANKS[b].prefix;
  document.write('<script src="' + BANKS[b].file + '"><\/script>');
})();
