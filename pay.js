/* pay.js — 結帳頁、付款狀態頁、語言切換共用程式。
   金額由後端決定，這裡只負責顯示。有沒有付款成功也只由後端說了算，不看網址。
   後端位置寫在 <meta name="fc-pay-api">。文字都寫在 HTML 裡，這裡不放句子。 */
(function(){
  'use strict';

  /* 商品設定：只用來顯示價格。真正的金額由後端決定。 */
  var PRODUCT = { id: 'root_report', amount: 399, currency: 'TWD' };
  var SYMBOL = { TWD: 'NT$', USD: 'US$' };
  var DRAFT_KEY = 'fc_checkout_draft';   /* sessionStorage：切換語言時帶著已填的內容 */
  var LANG_KEY = 'fc_lang';              /* localStorage：記住選的語言 */
  var ACCESS_KEY = 'fc_report_access';   /* localStorage：已經開通的那一份 { order_no, access_token, lang } */
  var PENDING_KEY = 'fc_report_pending'; /* localStorage：剛下單、還沒確認付款的那一筆。付款確認後才搬到上面那一格，
                                            這樣重新結帳但沒付完，不會蓋掉這台裝置原本讀得到的報告 */
  var PAGE_LANG = document.documentElement.lang === 'en' ? 'en' : 'zh-Hant';
  var apiMeta = document.querySelector('meta[name="fc-pay-api"]');
  var API = apiMeta ? apiMeta.getAttribute('content') : '/pay';

  function get(store, key){ try{ return window[store].getItem(key); }catch(e){ return null; } }
  function set(store, key, val){ try{ window[store].setItem(key, val); }catch(e){} }
  function del(store, key){ try{ window[store].removeItem(key); }catch(e){} }
  function readJson(store, key){ try{ return JSON.parse(get(store, key) || 'null'); }catch(e){ return null; } }

  /* 呼叫後端。存取代碼只放在標頭，不放網址。不帶 cookie。 */
  function api(path, body, token){
    var headers = { 'Content-Type': 'application/json' };
    if(token) headers['Authorization'] = 'Bearer ' + token;
    return fetch(API + path, {
      method: 'POST', headers: headers, body: JSON.stringify(body || {}),
      cache: 'no-store', credentials: 'omit'
    }).then(function(r){
      return r.json().then(function(j){ return { status: r.status, body: j }; });
    });
  }

  /* 網站統計：只記「發生了什麼」和來源代號，不帶信箱、訂單編號或測驗結果 */
  function track(name, free){
    var src = (get('localStorage', 'fc_from') || '').split('|');
    src = /^[a-z0-9_-]{1,24}$/i.test(src[0]) && Date.now() - Number(src[1]) < 30 * 864e5 ? src[0] : 'none';
    try{ if(typeof window.gtag === 'function') window.gtag('event', name, free ? { src: src } : { value: PRODUCT.amount, currency: PRODUCT.currency, src: src }); }catch(e){}
  }

  function priceText(){
    var sym = SYMBOL[PRODUCT.currency] || (PRODUCT.currency + ' ');
    var num;
    try{ num = PRODUCT.amount.toLocaleString('en-US'); }catch(e){ num = String(PRODUCT.amount); }
    return sym + num;
  }
  function fillPrice(){
    var t = priceText();
    Array.prototype.forEach.call(document.querySelectorAll('[data-pay-price]'), function(el){ el.textContent = t; });
  }

  /* ---------- 結帳表單 ---------- */
  var form = document.getElementById('payForm');
  var email = document.getElementById('payEmail');
  var agree = document.getElementById('payAgree');
  var btn = document.getElementById('payBtn');
  var why = document.getElementById('payWhy');
  var busy = false;
  /* 第一批讀者領取頁：同一張表單，不付款。下單後直接請後端開通，額滿就照實說 */
  var rpcMeta = document.querySelector('meta[name="fc-rpc"]'), keyMeta = document.querySelector('meta[name="fc-rpc-key"]');
  var FREE = !!(form && form.hasAttribute('data-free') && rpcMeta && keyMeta);
  function rpc(name, args){
    return fetch(rpcMeta.getAttribute('content') + name, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'apikey': keyMeta.getAttribute('content') },
      body: JSON.stringify(args || {}), cache: 'no-store', credentials: 'omit'
    }).then(function(r){ if(!r.ok) throw new Error('rpc'); return r.json(); });
  }
  function showFull(){
    form.hidden = true;
    Array.prototype.forEach.call(document.querySelectorAll('.pay-tip, .rd-open, #payResult, #payNoResult'), function(el){ el.hidden = true; });
    var f = document.getElementById('payFull');
    if(f) f.hidden = false;
  }

  function emailOk(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }

  /* 下單要帶的測驗結果：這台裝置上已經有的那一份。後端會再檢查一次。 */
  /* 第三語根：主、副以外分數最高的那一個；同分或零分就當作沒有明顯的第三個 */
  function thirdRoot(r){
    if(r.third) return r.third;
    var s = r.scores;
    if(!s || typeof s !== 'object') return null;
    var best = 0, who = null, tie = false;
    Object.keys(s).forEach(function(k){
      if(k === r.top || k === r.sec || typeof s[k] !== 'number') return;
      if(s[k] > best){ best = s[k]; who = k; tie = false; }
      else if(s[k] === best) tie = true;
    });
    return best > 0 && !tie ? who : null;
  }
  function snapshot(){
    var r = readJson('localStorage', 'fc_result_root');
    if(!r || !r.top || !r.sec) return null;
    var d = readJson('localStorage', 'fc_result_drive');
    var a = readJson('localStorage', 'fc_result_archetype');
    return {
      root: { top: r.top, sec: r.sec, third: thirdRoot(r), v: r.v || null },
      drive: d && d.top ? { top: d.top } : null,
      archetype: a && a.top ? { top: a.top } : null
    };
  }

  function saveDraft(){
    if(!form) return;
    set('sessionStorage', DRAFT_KEY, JSON.stringify({ email: email.value, agree: !!agree.checked }));
  }
  function loadDraft(){
    if(!form) return;
    var d = readJson('sessionStorage', DRAFT_KEY);
    if(d && typeof d.email === 'string') email.value = d.email;
    else if(!email.value) email.value = get('localStorage', 'fc_email') || '';
    if(d && d.agree === true) agree.checked = true;
  }
  function refresh(){
    if(!form) return;
    var v = email.value.trim();
    var reasons = [];
    if(!v) reasons.push(form.getAttribute('data-why-email-empty'));
    else if(!emailOk(v)) reasons.push(form.getAttribute('data-why-email-bad'));
    if(!agree.checked) reasons.push(form.getAttribute('data-why-agree'));
    var ok = reasons.length === 0;
    btn.setAttribute('aria-disabled', ok && !busy ? 'false' : 'true');
    why.textContent = reasons.join(' ');
    return ok;
  }
  function failWith(attr){
    busy = false;
    refresh();
    why.textContent = form.getAttribute(attr) || '';
  }
  /* 付款頁規定要由瀏覽器用表單送過去，所以這裡建一個看不見的表單再送出 */
  function postToGateway(gateway){
    var f = document.createElement('form');
    f.method = 'post';
    f.action = gateway.url;
    f.style.display = 'none';
    Object.keys(gateway.fields).forEach(function(k){
      var i = document.createElement('input');
      i.type = 'hidden'; i.name = k; i.value = gateway.fields[k];
      f.appendChild(i);
    });
    document.body.appendChild(f);
    f.submit();
  }
  /* 暫停販售：表單帶 data-paused 時只顯示說明，不能送單 */
  var PAUSED = !!(form && form.hasAttribute('data-paused'));
  if(PAUSED){
    form.hidden = true;
    Array.prototype.forEach.call(document.querySelectorAll('.pay-tip, .pay-card:not(#payPaused)'), function(el){ el.hidden = true; });
    var h = document.querySelector('.pay-main h1');
    if(h) h.hidden = true;
    form.querySelectorAll('input, button').forEach(function(el){ el.disabled = true; });
  }
  if(form && !PAUSED){
    loadDraft();
    refresh();
    ['input', 'change'].forEach(function(ev){
      form.addEventListener(ev, function(){ saveDraft(); refresh(); });
    });
    /* 這份報告會照哪個結果寫；少做哪一關，也在付款前先講 */
    var snap0 = snapshot();
    var noResult = document.getElementById('payNoResult');
    if(noResult) noResult.hidden = !!snap0;
    if(FREE && !snap0) form.hidden = true;   /* 領取頁：還沒做測驗，先只給「開始測驗」 */
    if(snap0){
      var box = document.getElementById('payResult');
      if(box){
        Array.prototype.forEach.call(box.querySelectorAll('[data-pay-root]'), function(n){ n.textContent = snap0.root[n.getAttribute('data-pay-root')]; });
        box.hidden = false;
      }
      var miss = !snap0.drive && !snap0.archetype ? 'both' : (!snap0.drive ? 'drive' : (!snap0.archetype ? 'arch' : ''));
      var tip = miss && document.querySelector('[data-pay-miss="' + miss + '"]');
      if(tip) tip.hidden = false;
    }

    /* 這台裝置已經開通過：提醒一下，免得重複買 */
    var owned = document.getElementById('payOwned');
    var acc0 = readJson('localStorage', ACCESS_KEY);
    if(owned && acc0 && acc0.access_token){
      api('/status', {}, acc0.access_token).then(function(res){
        if(res.body && res.body.state === 'paid') owned.hidden = false;
      }).catch(function(){});
    }

    form.addEventListener('submit', function(e){
      e.preventDefault();
      if(busy || !refresh()) return;
      var snap = snapshot();
      if(!snap){ failWith('data-why-noresult'); return; }
      busy = true;
      refresh();
      saveDraft();
      track(FREE ? 'reader_claim' : 'purchase_click', FREE);
      var body = { email: email.value.trim(), agree: true, lang: PAGE_LANG, snapshot: snap };
      var sid = get('localStorage', 'fc_sid');
      if(sid) body.session_id = sid;
      api('/create-order', body).then(function(res){
        if(res.status !== 200 || !res.body || !res.body.gateway || !res.body.access_token){
          var why = { bad_snapshot: 'data-why-noresult', report_not_ready: 'data-why-notready' };
          failWith((res.body && why[res.body.error]) || 'data-why-server');
          return;
        }
        var item = JSON.stringify({ order_no: res.body.order_no, access_token: res.body.access_token, lang: PAGE_LANG });
        if(FREE){
          return rpc('claim_first_reader', { p_token: res.body.access_token }).then(function(got){
            if(got === 'full'){ busy = false; showFull(); return; }
            if(got === 'used'){ failWith('data-why-used'); return; }
            if(got !== 'ok'){ failWith('data-why-server'); return; }
            set('localStorage', ACCESS_KEY, item);
            del('sessionStorage', DRAFT_KEY);
            window.location.href = 'my-report.html';
          });
        }
        set('localStorage', PENDING_KEY, item);
        /* 拿到就馬上送：付款頁只接受 120 秒內產生的資料 */
        postToGateway(res.body.gateway);
      }).catch(function(){ failWith('data-why-server'); });
    });
    if(FREE){
      var from = (/[?&]from=([a-z0-9_-]{1,24})(&|$)/i.exec(window.location.search) || [])[1];
      if(from) set('localStorage', 'fc_from', from + '|' + Date.now());
      rpc('first_reader_open').then(function(open){ if(open === false) showFull(); }).catch(function(){});
    }
    track(FREE ? 'reader_view' : 'begin_checkout', FREE);
  }

  /* ---------- 付款狀態頁：問後端，後端說付了才顯示成功 ---------- */
  var states = document.querySelectorAll('.pay-state');
  var startedAt = 0, timer = null;
  function isBack(){ return /[?&]back=1(&|$)/.test(window.location.search); }
  function showState(cur){
    Array.prototype.forEach.call(states, function(s){
      var on = s.getAttribute('data-state') === cur;
      s.classList.toggle('on', on);
      s.hidden = !on;
    });
    var on = document.querySelector('.pay-state.on h1');
    if(on && on.getAttribute('data-title')) document.title = on.getAttribute('data-title');
    if(cur === 'success') del('sessionStorage', DRAFT_KEY);
  }
  function flag(name, on){
    Array.prototype.forEach.call(document.querySelectorAll('[' + name + ']'), function(el){ el.hidden = !on; });
  }
  /* 前 60 秒每 3 秒問一次，之後每 10 秒，到 5 分鐘停下來，留「重新查看狀態」按鈕 */
  function again(){
    var waited = Date.now() - startedAt;
    if(waited >= 5 * 60 * 1000){ flag('data-pay-stopped', true); return; }
    timer = setTimeout(check, waited < 60 * 1000 ? 3000 : 10000);
  }
  function check(){
    /* 先看剛下單的那一筆；沒有的話，看這台裝置已經開通的那一份 */
    var pend = readJson('localStorage', PENDING_KEY);
    var hasPend = !!(pend && pend.access_token);
    var acc = hasPend ? pend : readJson('localStorage', ACCESS_KEY);
    if(!acc || !acc.access_token){ showState('nodevice'); return; }
    api('/status', {}, acc.access_token).then(function(res){
      flag('data-pay-neterr', false);
      var st = res.body && res.body.state;
      if(st === 'paid'){
        if(hasPend){ set('localStorage', ACCESS_KEY, JSON.stringify(pend)); del('localStorage', PENDING_KEY); track('purchase'); }
        showState('success');
        return;
      }
      if(st === 'failed'){ showState('fail'); return; }
      if(st === 'refunded'){ showState('refunded'); return; }
      if(st !== 'pending'){ showState('nodevice'); return; }
      /* 還在等：按了返回、或等太久，畫面顯示「沒有完成」；後端之後說付了，照樣改成成功 */
      showState(isBack() || res.body.expired ? 'cancel' : 'processing');
      again();
    }).catch(function(){
      showState('processing');
      flag('data-pay-neterr', true);
      again();
    });
  }
  if(states.length){
    showState('processing');
    startedAt = Date.now();
    check();
    Array.prototype.forEach.call(document.querySelectorAll('[data-pay-reload]'), function(b){
      b.addEventListener('click', function(){ window.location.reload(); });
    });
  }

  /* ---------- 語言切換：留在同一頁同一步，已填的內容帶過去 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.pay-lang a[data-lang]'), function(a){
    a.addEventListener('click', function(e){
      saveDraft();
      set('localStorage', LANG_KEY, a.getAttribute('data-lang'));
      if(a.classList.contains('on')){ e.preventDefault(); return; }
      var href = a.getAttribute('href');
      if(states.length && isBack()) href = href.split('?')[0] + '?back=1';
      e.preventDefault();
      if(timer) clearTimeout(timer);
      window.location.href = href;
    });
  });

  fillPrice();
  window.FCPay = { product: PRODUCT, priceText: priceText };
})();
