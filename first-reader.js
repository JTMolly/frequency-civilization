/* first-reader.js — 從第一批讀者邀請連結來的人（來源代號 rd 開頭），結果頁的按鈕改成免費打開報告。
   額滿、讀不到名額、或從別的地方來的人，畫面都照原本的樣子。 */
(function(){
  'use strict';
  var src = '';
  try{ var l = (localStorage.getItem('fc_from') || '').split('|'); if(Date.now() - Number(l[1]) < 30 * 864e5) src = l[0]; }catch(e){}
  if(!/^rd/.test(src) || !window.FC || !FC.rpc) return;
  var T = {
    'zh-Hant': ['打開完整報告', '第一批讀者・免費', '報告會用到你剛剛的結果，請用現在這個瀏覽器打開。', '結果都好了？回去打開你的報告 →'],
    'zh-Hans': ['打开完整报告', '第一批读者・免费', '报告会用到你刚刚的结果，请用现在这个浏览器打开。', '结果都好了？回去打开你的报告 →'],
    'en': ['Open the full report', 'First readers · free', 'The report uses the result you just got, so please open it in this same browser.', 'All done? Go back and open your report →']
  };
  var lang = document.documentElement.lang, t = T[lang] || (lang === 'en' ? T.en : (/hans|cn/i.test(lang) ? T['zh-Hans'] : T['zh-Hant']));
  var page = /^zh-?(hans|cn)/i.test(lang) ? '../first-reader.html' : 'first-reader.html';
  FC.rpc('first_reader_open').then(function(open){
    if(open !== true) return;
    window.fcFirstReader = true;
    ['ppBuy', 'ppBar'].forEach(function(id){
      var box = document.getElementById(id); if(!box) return;
      var a = box.tagName === 'A' ? box : box.querySelector('a'); if(!a) return;
      a.setAttribute('href', page);
      var l1 = a.querySelector('.l1'), l2 = a.querySelector('.l2');
      if(l1 && l2){ l1.textContent = t[0]; l2.textContent = t[1]; } else a.textContent = t[0];
    });
    var small = document.querySelector('.pp-buy-row .pp-small');
    if(small) small.textContent = t[2];
    if(window.fcLastRoot && window.fcReportPreview) window.fcReportPreview(window.fcLastRoot);
    Array.prototype.forEach.call(document.querySelectorAll('.pp-miss'), function(p){ p.style.display = ''; });
    var chain = document.getElementById('chain');
    if(chain && !document.getElementById('ppBuy')){
      var p = document.createElement('p'), b = document.createElement('a');
      p.style.textAlign = 'center'; b.href = page; b.textContent = t[3]; p.appendChild(b);
      chain.parentNode.insertBefore(p, chain);
    }
  }).catch(function(){});
})();
