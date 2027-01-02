/* report-samples.js — 完整報告的試讀：每個主語根的第一章第一段，照讀者自己的測驗結果顯示 */
(function(){
  'use strict';
  var S = {
 "zh": {
  "Sa'karan": "會開完了，大家講了一堆，沒有人說下一步。你拿起筆開始寫：誰、做什麼、什麼時候。還沒寫完，你已經比較安心了。",
  "Elariah": "大家都說沒問題，你卻注意到有一個人笑得慢了一點。散會以後，你走過去問他還好嗎。他愣了一下，然後講了十分鐘。",
  "Thaleon": "簡報講到第三頁，大家都在點頭，你卻一直看著那個對不起來的數字。你忍了一下，還是舉手了。",
  "Auri'kai": "資料都還沒看完，你心裡就有答案了。有人問你為什麼，你想了半天，只說得出「就是覺得怪怪的」。",
  "Rohen'dal": "大家還在討論要不要做，你已經把第一版做出來了。做得不漂亮，可是終於有東西可以看了。",
  "Zae'rah": "出了狀況，大家都在講話。你沒說什麼，先倒了杯水，把手上的事一件一件做完。過了一陣子，旁邊的人也靜下來了。",
  "Valtara": "兩個人講的明明是同一件事，卻越講越大聲。你聽懂了兩邊，開始想怎麼讓他們坐下來好好談。",
  "Kuthari": "大家還在聊，你已經在記了。過了三個月，有人問當初為什麼這樣決定，只有你找得到那一頁。",
  "Mei'hara": "跟你聊天的人，常常講著講著就講到心裡去了。他說「我也不知道為什麼會跟你說這個」，你倒是不意外。",
  "Xon'teh": "東西壞了，別人在找說明書，你已經用兩樣不相干的東西把它接起來了。有人問你怎麼想到的，你說就剛好想到。",
  "Nael'tu": "大家在講這個月的事，你腦子裡已經是明年的樣子了。你講給他們聽，有人眼睛亮了起來，也有人小聲問：「所以明天要做什麼？」",
  "Ori'shan": "場子很冷，大家都在看手機。你講了一句話，有人笑了，又有人接了一句，氣氛就這樣回來了。"
 },
 "en": {
  "Sa'karan": "The meeting is over. Everyone said a lot and nobody named a next step. You pick up a pen and start writing: who, what, by when. You feel calmer before you've even finished the list.",
  "Elariah": "Everyone says they're fine, but you notice one person smiled a little late. After the meeting you walk over and ask how they are. They pause, then talk for ten minutes.",
  "Thaleon": "By the third slide everyone is nodding. You're still looking at the number that doesn't add up. You hold back for a moment, then raise your hand.",
  "Auri'kai": "You haven't finished reading and you already have an answer. Someone asks why. You think it over, and all you can say is, “Something feels off.”",
  "Rohen'dal": "People are still discussing whether to do it and you've already made a first version. It isn't pretty, but now there's something to look at.",
  "Zae'rah": "Something goes wrong and everyone talks at once. You don't say much. You pour a glass of water and finish what's in front of you, one thing at a time. After a while, the people near you settle down as well.",
  "Valtara": "Two people are saying the same thing and getting louder. You understand both of them, and you're already thinking about how to get them to sit down and talk.",
  "Kuthari": "Everyone is still talking and you're already taking notes. Three months later, someone asks why it was decided this way. You're the only one who can find the page.",
  "Mei'hara": "People start chatting with you and end up telling you something personal. “I don't know why I'm telling you this,” they say. You're not that surprised.",
  "Xon'teh": "Something breaks. Others look for the manual and you've already joined two unrelated things to make it work. When they ask how you thought of it, you say it just came to you.",
  "Nael'tu": "Everyone is talking about this month and you're already picturing next year. You describe it. Some faces light up. Someone asks quietly, “So what do we do tomorrow?”",
  "Ori'shan": "The conversation has gone quiet and everyone is looking at their phone. You say one thing, someone laughs, someone else adds a line, and the mood comes back."
 }
};
  /* 頁面上的 #paidPreview：有語根結果才顯示，試讀換成這個人自己的主語根 */
  var PAUSED = true;   /* 報告改寫中，先不賣；改好後設回 false */
  window.fcReportPreview = function(top){
    var box = document.getElementById('paidPreview'), p = document.getElementById('ppSample');
    var t = S[document.documentElement.lang === 'en' ? 'en' : 'zh'][top];
    if(!box || !p || !t) return;
    p.textContent = t;
    var nm = document.getElementById('ppRoot'); if(nm) nm.textContent = top;
    function has(k){ try{ return !!localStorage.getItem(k); }catch(e){ return false; } }
    var dr = has('fc_result_drive'), ar = has('fc_result_archetype'), miss = !dr && !ar ? 'both' : (!dr ? 'drive' : (!ar ? 'arch' : ''));
    Array.prototype.forEach.call(box.querySelectorAll('[data-pp-miss]'), function(el){ el.hidden = el.getAttribute('data-pp-miss') !== miss; });
    /* 還有關卡沒做：第一顆按鈕是下一關，買報告退成第二顆 */
    var nx = document.getElementById('ppNext');
    if(nx){
      nx.hidden = !miss;
      nx.setAttribute('href', ar ? 'test-drive.html' : 'test-archetype.html');
      nx.querySelector('[data-pp-no]').textContent = ar ? '3' : '2';
      nx.querySelector('[data-pp-min]').textContent = ar ? '5' : '3';
      box.classList.toggle('pp-wait', !!miss);
    }
    window.fcLastRoot = top;
    if(PAUSED && !window.fcFirstReader) return;
    box.classList.remove('hidden');
  };
})();
