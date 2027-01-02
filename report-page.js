/* report-page.js — 個人報告頁（my-report.html）共用程式。
   1. 章節內容不寫在頁面裡。帶著這台裝置的存取代碼問後端，後端確認有閱讀權限才回四章。
   2. 沒有權限：顯示說明和「用 email 找回」的入口（寄 6 位數找回碼 → 輸入 → 拿到新的存取代碼）。
   3. 後端回來的文字一律用 textContent 放進頁面（當成純文字，不當成 HTML）。
   4. 每章的勾選和兩格筆記存在這台裝置。讀者在最後按「送給頻率文明」，才會送出三題和勾選；兩格筆記不送。
   文字都寫在 HTML 裡，這裡不放句子。 */
(function(){
  'use strict';

  var STATE_KEY = 'fc_report_state';     /* localStorage：每章回饋、今天的小行動、第七天的筆記 */
  var POS_KEY = 'fc_report_pos';         /* sessionStorage：切換語言時記住讀到哪一章 */
  var ACCESS_KEY = 'fc_report_access';   /* localStorage：已經開通的那一份 { order_no?, access_token, lang } */
  var PENDING_KEY = 'fc_report_pending'; /* localStorage：剛下單、還沒確認付款的那一筆 */
  var PAGE_LANG = document.documentElement.lang === 'en' ? 'en' : 'zh-Hant';
  var apiMeta = document.querySelector('meta[name="fc-pay-api"]');
  var API = apiMeta ? apiMeta.getAttribute('content') : '/pay';

  function read(store, key){ try{ return window[store].getItem(key); }catch(e){ return null; } }
  function write(store, key, val){ try{ window[store].setItem(key, val); }catch(e){} }
  function drop(store, key){ try{ window[store].removeItem(key); }catch(e){} }
  function json(key){ try{ return JSON.parse(read('localStorage', key) || 'null'); }catch(e){ return null; } }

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

  /* ---------- 四格結果 ---------- */
  var names = {};
  try{ names = JSON.parse(document.getElementById('rpNames').textContent); }catch(e){ names = {}; }
  var ROOTS = names.roots || {}, ARCH = names.arch || {}, DRIVE = names.drive || {};

  function fill(id, main, sub){
    var cell = document.querySelector('[data-rp="' + id + '"]');
    if(!cell) return;
    if(!main) return;                    /* 沒有結果：保留 HTML 裡寫好的字 */
    cell.textContent = '';
    cell.appendChild(document.createTextNode(main));
    if(sub){ var s = document.createElement('small'); s.textContent = sub; cell.appendChild(s); }
  }
  /* R: { top, sec, third }；D、A: 代號字串或 null */
  function fillGrid(R, D, A){
    if(R && ROOTS[R.top]) fill('root-top', R.top, ROOTS[R.top]);
    if(R && ROOTS[R.sec]) fill('root-sec', R.sec, ROOTS[R.sec]);
    if(R && R.third && ROOTS[R.third]) fill('root-third', R.third, ROOTS[R.third]);
    if(D && DRIVE[D]) fill('drive', DRIVE[D], null);
    if(A && ARCH[A]) fill('arch', ARCH[A], null);
  }
  /* ---------- 章節：把後端回來的段落放進頁面 ---------- */
  function el(tag, cls, text){
    var n = document.createElement(tag);
    if(cls) n.className = cls;
    if(typeof text === 'string') n.textContent = text;
    return n;
  }
  function renderChapter(ch){
    var art = document.getElementById('c' + ch.no);
    if(!art || !ch.blocks) return;
    /* 重新載入時，先拿掉上一次放進去的段落 */
    Array.prototype.forEach.call(art.querySelectorAll('.rp-body, .rp-say'), function(n){ n.parentNode.removeChild(n); });
    var anchor = art.querySelector('.rp-fb, .rp-field');
    var body = null;
    function put(node){ if(anchor) art.insertBefore(node, anchor); else art.appendChild(node); }
    ch.blocks.forEach(function(b){
      if(!b || typeof b.text !== 'string') return;
      if(b.type === 'say'){
        body = null;
        var say = el('div', 'rp-say');
        say.appendChild(el('span', 'k', b.label || ''));
        say.appendChild(el('p', '', b.text));
        put(say);
      }else if(b.type === 'third'){
        body = null;
        var third = el('div', 'rp-body rp-third');
        third.appendChild(el('h3', '', b.label || ''));
        third.appendChild(el('p', '', b.text));
        put(third);
      }else{
        if(!body){ body = el('div', 'rp-body'); put(body); }
        body.appendChild(el('p', '', b.text));
      }
    });
  }

  /* ---------- 權限：問後端 ---------- */
  var wrap = document.querySelector('.rp-wrap');
  var gate = document.getElementById('rpGate');
  function showGate(name){
    if(!gate) return;
    gate.hidden = name === 'active';
    if(wrap) wrap.classList.toggle('rp-locked', name !== 'active');
    Array.prototype.forEach.call(gate.querySelectorAll('[data-gate]'), function(g){
      g.hidden = g.getAttribute('data-gate') !== name;
    });
  }
  function load(){
    /* 這台裝置最多有兩個代碼：剛下單的那一筆、已經開通的那一份。一個一個問，哪個有權限就用哪個 */
    var pend = json(PENDING_KEY), acc = json(ACCESS_KEY);
    var list = [];
    if(pend && pend.access_token) list.push({ pending: true, item: pend });
    if(acc && acc.access_token) list.push({ pending: false, item: acc });
    if(!list.length){ showGate('none'); return; }
    showGate('loading');
    var firstState = '';
    function next(i){
      if(i >= list.length){ showGate(firstState || 'none'); return; }
      api('/report', { lang: PAGE_LANG }, list[i].item.access_token).then(function(res){
        var b = res.body || {};
        if(res.status !== 200){ showGate('error'); return; }
        if(b.state === 'active' && b.report && b.report.chapters){
          if(list[i].pending){
            /* 付款確認了：搬到「已經開通」那一格 */
            write('localStorage', ACCESS_KEY, JSON.stringify(list[i].item));
            drop('localStorage', PENDING_KEY);
          }
          /* 四格改用後端的那一份：報告是照下單當時的結果寫的 */
          fillGrid(b.report.result.root, b.report.result.drive, b.report.result.archetype);
          b.report.chapters.forEach(renderChapter);
          showGate('active');
          restorePosition();
          return;
        }
        if(!firstState && (b.state === 'pending' || b.state === 'failed' || b.state === 'refunded')) firstState = b.state;
        next(i + 1);
      }).catch(function(){ showGate('error'); });
    }
    next(0);
  }

  /* ---------- 換裝置找回：email → 6 位數找回碼 ---------- */
  var recReq = document.getElementById('rpRecReq');
  var recEmail = document.getElementById('rpRecEmail');
  var recSent = document.getElementById('rpRecSent');
  var recVerify = document.getElementById('rpRecVerify');
  var recCode = document.getElementById('rpRecCode');
  var recBad = document.getElementById('rpRecBad');
  var recEmailBad = document.getElementById('rpRecEmailBad');
  function emailOk(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  if(recReq){
    recReq.addEventListener('submit', function(e){
      e.preventDefault();
      var v = recEmail.value.trim();
      if(recEmailBad) recEmailBad.hidden = emailOk(v);
      if(!emailOk(v)) return;
      /* 不管這個信箱有沒有買過，後端的回答都一樣，畫面也一樣 */
      api('/recover-request', { email: v, lang: PAGE_LANG }).then(function(){
        if(recSent) recSent.hidden = false;
        if(recVerify) recVerify.hidden = false;
        if(recBad) recBad.hidden = true;
        if(recCode) recCode.focus();
      }).catch(function(){ showGate('error'); });
    });
  }
  if(recVerify){
    recVerify.addEventListener('submit', function(e){
      e.preventDefault();
      var code = recCode.value.replace(/\s+/g, '');
      api('/recover-verify', { email: recEmail.value.trim(), code: code }).then(function(res){
        if(res.body && res.body.ok === true && res.body.access_token){
          write('localStorage', ACCESS_KEY, JSON.stringify({ access_token: res.body.access_token, lang: PAGE_LANG }));
          recCode.value = '';
          window.scrollTo(0, 0);
          load();
        }else{
          if(recBad) recBad.hidden = false;
        }
      }).catch(function(){ showGate('error'); });
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-rp-show-recover]'), function(b){
    b.addEventListener('click', function(){ showGate('none'); if(recEmail) recEmail.focus(); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-rp-retry]'), function(b){
    b.addEventListener('click', load);
  });

  /* ---------- 勾選、回饋、筆記：存在這台裝置 ---------- */
  var state = json(STATE_KEY) || {};
  if(typeof state.act !== 'string') state.act = '';
  delete state.days;                     /* 舊版的逐日勾選已拿掉 */
  if(!state.fb) state.fb = {};
  if(typeof state.note !== 'string') state.note = '';
  function save(){ write('localStorage', STATE_KEY, JSON.stringify(state)); }

  Array.prototype.forEach.call(document.querySelectorAll('.rp-fb'), function(fb){
    var id = fb.getAttribute('data-rp-fb');
    var btns = fb.querySelectorAll('button[data-val]');
    var done = fb.querySelector('.done');
    function paint(){
      Array.prototype.forEach.call(btns, function(b){
        b.setAttribute('aria-pressed', state.fb[id] === b.getAttribute('data-val') ? 'true' : 'false');
      });
      if(done) done.hidden = !state.fb[id];
    }
    Array.prototype.forEach.call(btns, function(b){
      b.addEventListener('click', function(){
        var v = b.getAttribute('data-val');
        if(state.fb[id] === v) delete state.fb[id]; else state.fb[id] = v;   /* 再按一次可以取消 */
        save(); paint();
      });
    });
    paint();
  });

  var act = document.getElementById('rpAct');
  if(act){
    act.value = state.act;
    act.addEventListener('input', function(){ state.act = act.value; save(); });
  }
  var note = document.getElementById('rpNote');
  if(note){
    note.value = state.note;
    note.addEventListener('input', function(){ state.note = note.value; save(); });
  }

  /* ---------- 讀者回饋：讀者自己按「送出」才會送 ----------
     送出去的有：三題、每章勾的像不像、語言、同不同意引用。第四章的兩格筆記不送。
     帶著這台裝置的存取代碼，後端確認讀得到報告才收；沒送成功時，寫的字留在格子裡。 */
  var talk = document.getElementById('rpTalkForm');
  if(talk){
    var fbMeta = document.querySelector('meta[name="fc-feedback-api"]');
    var fbKey = document.querySelector('meta[name="fc-feedback-key"]');
    var box = ['rpA1', 'rpA2', 'rpA3'].map(function(id){ return document.getElementById(id); });
    var quote = document.getElementById('rpQuote'), sendBtn = document.getElementById('rpSend');
    var mEmpty = document.getElementById('rpTalkEmpty'), mErr = document.getElementById('rpTalkErr'), mOk = document.getElementById('rpTalkOk');
    if(!state.talk) state.talk = { a: ['', '', ''], q: false };
    box.forEach(function(t, i){
      t.value = state.talk.a[i] || '';
      t.addEventListener('input', function(){ state.talk.a[i] = t.value; save(); mEmpty.hidden = true; });
    });
    quote.checked = !!state.talk.q;
    quote.addEventListener('change', function(){ state.talk.q = quote.checked; save(); });
    if(state.sent){ talk.hidden = true; mOk.hidden = false; }
    talk.addEventListener('submit', function(e){
      e.preventDefault();
      if(sendBtn.getAttribute('aria-disabled') === 'true') return;
      var a = box.map(function(t){ return t.value.trim(); });
      var any = a[0] || a[1] || a[2] || state.fb.c1 || state.fb.c2 || state.fb.c3;
      mErr.hidden = true; mEmpty.hidden = !!any;
      if(!any) return;
      var item = json(ACCESS_KEY);
      if(!item || !item.access_token || !fbMeta || !fbKey){ mErr.hidden = false; return; }
      sendBtn.setAttribute('aria-disabled', 'true');
      fetch(fbMeta.getAttribute('content'), {
        method: 'POST', cache: 'no-store', credentials: 'omit',
        headers: { 'Content-Type': 'application/json', 'apikey': fbKey.getAttribute('content') },
        body: JSON.stringify({
          p_token: item.access_token, p_lang: PAGE_LANG,
          p_ch1: state.fb.c1 || null, p_ch2: state.fb.c2 || null, p_ch3: state.fb.c3 || null,
          p_a1: a[0] || null, p_a2: a[1] || null, p_a3: a[2] || null, p_quote: quote.checked
        })
      }).then(function(r){ if(!r.ok) throw new Error('http'); return r.json(); }).then(function(ok){
        sendBtn.removeAttribute('aria-disabled');
        if(ok !== true){ mErr.hidden = false; return; }
        state.sent = true; save();
        talk.hidden = true; mOk.hidden = false; mOk.focus();
      }).catch(function(){ sendBtn.removeAttribute('aria-disabled'); mErr.hidden = false; });
    });
  }

  /* ---------- 把免費測驗傳給朋友 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-rp-share]'), function(b){
    b.addEventListener('click', function(){
      var url = b.getAttribute('data-url'), text = b.getAttribute('data-text');
      if(navigator.share){ navigator.share({ text: text, url: url }).catch(function(){}); return; }
      if(!navigator.clipboard) return;
      navigator.clipboard.writeText(text + ' ' + url).then(function(){
        Array.prototype.forEach.call(document.querySelectorAll('[data-rp-shared]'), function(n){ n.hidden = false; });
      }).catch(function(){});
    });
  });

  /* ---------- 切換語言：留在同一章的同一段 ---------- */
  var chapters = document.querySelectorAll('.rp-ch');
  function currentChapter(){
    var cur = '';
    Array.prototype.forEach.call(chapters, function(c){
      if(c.getBoundingClientRect().top <= 120) cur = c.id;
    });
    return cur;
  }
  /* 讀到哪一段：章節 id、那一章有幾段、讀到第幾段、那一段讀了多少（0–1）、整章讀了多少（0–1）。
     READ_LINE 是導覽列下面一點的那條線，跟 currentChapter 用的一樣。 */
  var READ_LINE = 120;
  function chapterBlocks(c){
    return Array.prototype.filter.call(c.querySelectorAll('h2,h3,p,li,blockquote'), function(el){
      return el.getClientRects().length > 0;
    });
  }
  function clamp01(n){ return n < 0 ? 0 : (n > 1 ? 1 : n); }
  function currentPosition(){
    var id = currentChapter();
    if(!id) return '';
    var c = document.getElementById(id);
    if(!c) return id;
    var cr = c.getBoundingClientRect();
    var pos = { id: id, r: cr.height > 0 ? clamp01((READ_LINE - cr.top) / cr.height) : 0 };
    var blocks = chapterBlocks(c);
    for(var i = 0; i < blocks.length; i++){
      var br = blocks[i].getBoundingClientRect();
      if(br.bottom > READ_LINE){
        pos.n = blocks.length; pos.i = i;
        pos.f = br.height > 0 ? clamp01((READ_LINE - br.top) / br.height) : 0;
        break;
      }
    }
    try{ return JSON.stringify(pos); }catch(e){ return id; }
  }
  function jumpTo(top){
    try{ window.scrollTo({ top: top, behavior: 'instant' }); }catch(e){ window.scrollTo(0, top); }
  }
  /* 回到同一章的同一段；兩種語言段數不一樣時，照整章讀到的比例回去；舊格式（只有章節 id）回到章節開頭 */
  function restoreTo(raw){
    var pos = null;
    if(raw && raw.charAt(0) === '{'){ try{ pos = JSON.parse(raw); }catch(e){ pos = null; } }
    var id = pos && typeof pos.id === 'string' ? pos.id : raw;
    var target = id ? document.getElementById(id) : null;
    if(!target || !target.classList.contains('rp-ch')) return;
    try{ target.scrollIntoView({ behavior: 'instant', block: 'start' }); }catch(e){ target.scrollIntoView(); }
    if(!pos) return;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var blocks = chapterBlocks(target);
    if(typeof pos.i === 'number' && typeof pos.f === 'number' && pos.n === blocks.length && blocks[pos.i]){
      var br = blocks[pos.i].getBoundingClientRect();
      jumpTo(Math.max(0, y + br.top + clamp01(pos.f) * br.height - READ_LINE));
    }else if(typeof pos.r === 'number'){
      var cr = target.getBoundingClientRect();
      jumpTo(Math.max(0, y + cr.top + clamp01(pos.r) * cr.height - READ_LINE));
    }
  }
  /* 用 capture，趕在 pay.js 換頁之前記下位置 */
  document.addEventListener('click', function(e){
    var a = e.target && e.target.closest ? e.target.closest('.pay-lang a[data-lang]') : null;
    if(!a || a.classList.contains('on')) return;
    var cur = currentPosition();
    if(cur) write('sessionStorage', POS_KEY, cur); else drop('sessionStorage', POS_KEY);
  }, true);
  /* 章節內容放好之後才跳，位置才會對 */
  function restorePosition(){
    var pos = read('sessionStorage', POS_KEY);
    if(!pos) return;
    drop('sessionStorage', POS_KEY);
    restoreTo(pos);
  }

  /* 手機先收合目錄，寬螢幕展開 */
  var toc = document.querySelector('.rp-toc');
  if(toc && window.matchMedia && window.matchMedia('(min-width:720px)').matches) toc.open = true;

  load();
})();
