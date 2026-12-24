// ---------------------------------------------------------------------
// 共用工具：host.html 跟 index.html 都會載入這個檔案。
//
// 即時連線（12/24 改版）：原本用 ntfy.sh，但 12/23 起 ntfy.sh 擋掉了台灣網路的
// 「送出」（主持人按了沒反應、玩家答案送不到）。現在改用公開的 MQTT 伺服器
// （免登入、免帳號），同時連 EMQX 和 HiveMQ 兩家：送出時兩邊都送、收到時自動去重，
// 其中一家掛了另一家照常運作。
// 主持人廣播的「目前遊戲狀態」會用保留訊息 (retain) 存在伺服器上，
// 玩家輸入代碼一連上就會立刻收到，跟以前 ntfy 的效果一樣。
//
// host.html / index.html 完全不用改：這個檔案會把它們原本的
// new EventSource(QA.ntfySseUrl(code)) 自動接到 MQTT 上。
//
// 頻道前綴（TOPIC_PREFIX）由 bank.js 依題庫設定，每份題庫用不同字串，
// 避免兩場同時進行時頻道撞在一起。
// ---------------------------------------------------------------------
(function (global) {
  'use strict';

  var CODE_LEN = 6;
  var POINTS_MIN = 500, POINTS_MAX = 1000;
  var TILE_CLASS = ['tile-a', 'tile-b', 'tile-c', 'tile-d'];
  var SHAPE_CLASS = ['shape-tri', 'shape-dia', 'shape-cir', 'shape-sq'];
  var TOPIC_PREFIX = global.QUIZ_TOPIC_PREFIX || 'wtoquiz-k92jd8f3-';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function uid() {
    try { return crypto.randomUUID(); } catch (e) { return 'c' + Date.now() + Math.random().toString(16).slice(2); }
  }
  function getClientId() {
    try {
      var id = sessionStorage.getItem('qa_client_id_v1');
      if (!id) { id = uid(); sessionStorage.setItem('qa_client_id_v1', id); }
      return id;
    } catch (e) { return uid(); }
  }
  function genCode() {
    var c = '';
    for (var i = 0; i < CODE_LEN; i++) c += Math.floor(Math.random() * 10);
    return c;
  }
  function topicFor(code) { return TOPIC_PREFIX + code; }

  // ---------------------------------------------------------------------
  // 即時連線（MQTT）
  // ---------------------------------------------------------------------
  var MQ_ROOT = 'wto-games/';
  var BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  var MQTT_URL = 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.esm.js';
  var CHANNEL_MARK = 'mqtt-channel:';
  var clients = [];
  var channels = {};      // MQTT topic -> [channel, ...]
  var lastStateTs = {};   // MQTT topic -> 最新一則 state 的 ts（擋掉另一家伺服器晚到的舊狀態）
  var seen = [], seenSet = {};

  function mqTopic(code) { return MQ_ROOT + topicFor(code); }
  function anyConnected() { return clients.some(function (c) { return c.connected; }); }
  function clientId() { return 'wtoqa_' + Math.random().toString(36).slice(2, 12); }

  function dispatch(topic, payload) {
    var str;
    try { str = new TextDecoder().decode(payload); } catch (e) { return; }
    if (!str) return;
    var msg;
    try { msg = JSON.parse(str); } catch (e) { return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'state') {
      var ts = typeof msg.ts === 'number' ? msg.ts : 0;
      if (lastStateTs[topic] != null && ts <= lastStateTs[topic]) return;
      lastStateTs[topic] = ts;
    } else {
      var key = topic + '|' + str;
      if (seenSet[key]) return;
      seenSet[key] = 1; seen.push(key);
      if (seen.length > 800) delete seenSet[seen.shift()];
    }
    // 包成跟 ntfy 一樣的信封，讓原本的 QA.parseEnvelope 照常運作
    var data = JSON.stringify({ event: 'message', message: str });
    (channels[topic] || []).slice().forEach(function (ch) {
      if (typeof ch.onmessage === 'function') { try { ch.onmessage({ data: data }); } catch (e) { console.error(e); } }
    });
  }

  function notifyOpen() {
    Object.keys(channels).forEach(function (t) {
      channels[t].forEach(function (ch) {
        ch.readyState = 1;
        if (typeof ch.onopen === 'function') { try { ch.onopen({}); } catch (e) {} }
      });
    });
  }
  function notifyError() {
    if (anyConnected()) return;
    Object.keys(channels).forEach(function (t) {
      channels[t].forEach(function (ch) {
        ch.readyState = 0;
        if (typeof ch.onerror === 'function') { try { ch.onerror({}); } catch (e) {} }
      });
    });
  }

  // 頁面一載入就先連線，等到要加入遊戲時通常已經連好了
  import(MQTT_URL).then(function (m) {
    var mqtt = m.default || m;
    BROKERS.forEach(function (url) {
      var c = mqtt.connect(url, { clientId: clientId(), clean: true, reconnectPeriod: 2500, connectTimeout: 8000, keepalive: 30 });
      clients.push(c);
      c.on('connect', function () {
        var ts = Object.keys(channels);
        if (ts.length) c.subscribe(ts, { qos: 1 });
        notifyOpen();
      });
      c.on('close', notifyError);
      c.on('offline', notifyError);
      c.on('error', function () {});
      c.on('message', dispatch);
    });
  }).catch(function (e) { console.warn('MQTT 載入失敗', e); });

  function openChannel(code) {
    var topic = mqTopic(code);
    var ch = {
      readyState: 0, onopen: null, onmessage: null, onerror: null,
      close: function () {
        var list = channels[topic] || [];
        var i = list.indexOf(ch);
        if (i >= 0) list.splice(i, 1);
        ch.readyState = 2;
        if (!list.length) {
          delete channels[topic];
          clients.forEach(function (c) { if (c.connected) { try { c.unsubscribe(topic); } catch (e) {} } });
        }
      }
    };
    var isNew = !channels[topic];
    (channels[topic] = channels[topic] || []).push(ch);
    delete lastStateTs[topic];
    clients.forEach(function (c) { if (c.connected) { try { c.subscribe(topic, { qos: 1 }); } catch (e) {} } });
    if (!isNew) { /* 已訂閱：保留訊息不會再送一次，交給下一則廣播 */ }
    if (anyConnected()) setTimeout(function () {
      if (ch.readyState === 0) { ch.readyState = 1; if (typeof ch.onopen === 'function') ch.onopen({}); }
    }, 0);
    return ch;
  }

  // 讓 host.html / index.html 原本的 new EventSource(QA.ntfySseUrl(code)) 接到 MQTT
  function ntfySseUrl(code) { return CHANNEL_MARK + code; }
  function ntfyBase(code) { return mqTopic(code); }
  var NativeEventSource = global.EventSource;
  global.EventSource = function (url, opts) {
    if (typeof url === 'string' && url.indexOf(CHANNEL_MARK) === 0) return openChannel(url.slice(CHANNEL_MARK.length));
    return new NativeEventSource(url, opts);
  };

  function pubOne(c, topic, body, retain) {
    return new Promise(function (res) {
      if (!c.connected) return res(false);
      var to = setTimeout(function () { res(false); }, 5000);
      try { c.publish(topic, body, { qos: 1, retain: retain }, function (err) { clearTimeout(to); res(!err); }); }
      catch (e) { clearTimeout(to); res(false); }
    });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // 發佈一則訊息到頻道，還沒連上會等一下，失敗會自動重試幾次。
  // 遊戲狀態 (type: 'state') 用保留訊息，晚加入的玩家一連上就收得到。
  function publish(code, payload) {
    var topic = mqTopic(code);
    var body = JSON.stringify(payload);
    var retain = !!(payload && payload.type === 'state');
    function attempt(i) {
      if (i >= 4) { console.warn('publish failed'); return Promise.resolve(false); }
      if (!anyConnected()) return wait(2000).then(function () { return attempt(i + 1); });
      return Promise.all(clients.map(function (c) { return pubOne(c, topic, body, retain); })).then(function (rs) {
        if (rs.some(Boolean)) return true;
        return wait(1000).then(function () { return attempt(i + 1); });
      });
    }
    return attempt(0);
  }

  // 解析訊息信封：外層是信封，真正內容在 .message 裡（要 parse 兩次）。
  function parseEnvelope(raw) {
    try {
      var envelope = JSON.parse(raw);
      if (!envelope || typeof envelope.message !== 'string') return null;
      return JSON.parse(envelope.message);
    } catch (e) { return null; }
  }

  function shapeSvg(i) { return '<span class="shape ' + SHAPE_CLASS[i] + '" aria-hidden="true"></span>'; }

  function questionProgress(qIndex) {
    var num = 0, total = 0;
    var qs = (global.QUIZ && global.QUIZ.questions) || [];
    for (var i = 0; i < qs.length; i++) {
      if (qs[i].type !== 'announcement') {
        total++;
        if (i <= qIndex) num = total;
      }
    }
    return { num: num, total: total };
  }

  function computeGain(correct, elapsedMs, durationSec) {
    if (!correct) return 0;
    var total = durationSec * 1000;
    var ratio = clamp(1 - elapsedMs / total, 0, 1);
    return Math.round(POINTS_MIN + (POINTS_MAX - POINTS_MIN) * ratio);
  }

  function leaderboardRows(scores, meId, limit) {
    var list = Object.keys(scores || {}).map(function (cid) {
      return { cid: cid, name: scores[cid].name, score: scores[cid].score };
    });
    list.sort(function (a, b) { return b.score - a.score; });
    if (limit) list = list.slice(0, limit);
    var html = '<div class="board">';
    if (!list.length) html += '<p style="color:var(--muted)">還沒有人得分</p>';
    list.forEach(function (row, i) {
      html += '<div class="board-row' + (row.cid === meId ? ' me' : '') + '">' +
        '<span class="rank">#' + (i + 1) + '</span>' +
        '<span class="nm">' + esc(row.name || '玩家') + '</span>' +
        '<span class="sc">' + row.score + '</span>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderTally(qIndex, tally) {
    var q = global.QUIZ.questions[qIndex];
    tally = tally || [0, 0, 0, 0];
    var maxN = Math.max(1, tally[0], tally[1], tally[2], tally[3]);
    var html = '<div class="tally">';
    q.options.forEach(function (opt, i) {
      var isCorrect = i === q.correctIndex;
      var w = Math.round(tally[i] / maxN * 100);
      html += '<div class="tally-row">' + shapeSvg(i) +
        '<span style="flex:1;font-weight:600;' + (isCorrect ? 'color:var(--good)' : '') + '">' + esc(opt) + (isCorrect ? ' ✓' : '') + '</span>' +
        '<div class="tally-bar"><div style="width:' + w + '%;background:var(' + (isCorrect ? '--good' : '--accent-soft') + ')"></div></div>' +
        '<span class="tally-n">' + tally[i] + '</span>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderPodium(scores, meId) {
    var list = Object.keys(scores || {}).map(function (cid) {
      return { cid: cid, name: scores[cid].name, score: scores[cid].score };
    });
    list.sort(function (a, b) { return b.score - a.score; });
    var top3 = list.slice(0, 3);
    var order = [1, 0, 2];
    var html = '<div class="card stack">' +
      '<p class="eyebrow center" style="width:100%">最終結果</p>' +
      '<h2 class="center">' + esc(global.QUIZ.title) + '</h2>';
    if (top3.length) {
      html += '<div class="podium">';
      order.forEach(function (idx) {
        var row = top3[idx];
        if (!row) return;
        var cls = idx === 0 ? 'n1' : (idx === 1 ? 'n2' : 'n3');
        html += '<div class="step ' + cls + '">' +
          '<div class="nm">' + esc(row.name || '玩家') + '</div>' +
          '<div class="bar">' + (idx + 1) + '</div>' +
          '</div>';
      });
      html += '</div>';
    }
    html += leaderboardRows(scores, meId, 30);
    html += '</div>';
    return html;
  }

  global.QA = {
    CODE_LEN: CODE_LEN, POINTS_MIN: POINTS_MIN, POINTS_MAX: POINTS_MAX,
    TILE_CLASS: TILE_CLASS, SHAPE_CLASS: SHAPE_CLASS,
    esc: esc, clamp: clamp, uid: uid, getClientId: getClientId, genCode: genCode,
    topicFor: topicFor, ntfyBase: ntfyBase, ntfySseUrl: ntfySseUrl, openChannel: openChannel,
    publish: publish, parseEnvelope: parseEnvelope, shapeSvg: shapeSvg,
    questionProgress: questionProgress, computeGain: computeGain,
    leaderboardRows: leaderboardRows, renderTally: renderTally, renderPodium: renderPodium
  };
})(window);
