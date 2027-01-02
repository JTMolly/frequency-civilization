/* report-samples.js — 完整报告的试读：每个主语根的第一章第一段，照读者自己的测验结果显示 */
(function(){
  'use strict';
  var S = {
 "zh": {
  "Sa'karan": "会开完了，大家讲了一堆，没有人说下一步。你拿起笔开始写：谁、做什么、什么时候。还没写完，你已经比较安心了。",
  "Elariah": "大家都说没问题，你却注意到有一个人笑得慢了一点。散会以后，你走过去问他还好吗。他愣了一下，然后讲了十分钟。",
  "Thaleon": "简报讲到第三页，大家都在点头，你却一直看着那个对不起来的数字。你忍了一下，还是举手了。",
  "Auri'kai": "资料都还没看完，你心里就有答案了。有人问你为什么，你想了半天，只说得出「就是觉得怪怪的」。",
  "Rohen'dal": "大家还在讨论要不要做，你已经把第一版做出来了。做得不漂亮，可是终于有东西可以看了。",
  "Zae'rah": "出了状况，大家都在讲话。你没说什么，先倒了杯水，把手上的事一件一件做完。过了一阵子，旁边的人也静下来了。",
  "Valtara": "两个人讲的明明是同一件事，却越讲越大声。你听懂了两边，开始想怎么让他们坐下来好好谈。",
  "Kuthari": "大家还在聊，你已经在记了。过了三个月，有人问当初为什么这样决定，只有你找得到那一页。",
  "Mei'hara": "跟你聊天的人，常常讲着讲着就讲到心里去了。他说「我也不知道为什么会跟你说这个」，你倒是不意外。",
  "Xon'teh": "东西坏了，别人在找说明书，你已经用两样不相干的东西把它接起来了。有人问你怎么想到的，你说就刚好想到。",
  "Nael'tu": "大家在讲这个月的事，你脑子里已经是明年的样子了。你讲给他们听，有人眼睛亮了起来，也有人小声问：「所以明天要做什么？」",
  "Ori'shan": "场子很冷，大家都在看手机。你讲了一句话，有人笑了，又有人接了一句，气氛就这样回来了。"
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
  /* 页面上的 #paidPreview：有语根结果才显示，试读换成这个人自己的主语根 */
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
