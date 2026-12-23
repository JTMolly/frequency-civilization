(() => {
  const area = document.querySelector('#listen');
  const picks = [...area.querySelectorAll('select')];
  const note = area.querySelector('#ls-note');
  const initial = note.textContent;
  const play = area.querySelector('#ls-play');
  let audio;
  const rows = picks.map((pick, i) => {
    const part = pick.closest('.ls-part');
    const link = part.querySelector('a');
    const cue = part.querySelector('span');
    const beats = part.querySelector('.ls-beats');
    const buttons = Array.from({length:8}, (_, j) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = j+1;
      b.setAttribute('aria-pressed', j % (i+2) === 0);
      b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
      beats.append(b);
      return b;
    });
    function update(){
      const option = pick.selectedOptions[0];
      cue.textContent = option.dataset.action || '';
      link.hidden = !pick.value || pick.value === '-';
      if(link.hidden) link.removeAttribute('href');
      else link.href = pick.value;
      note.textContent = picks.some(s=>s.value==='-') ? initial :
        (picks[0].value===picks[1].value ? note.dataset.same : note.dataset.diff);
    }
    pick.onchange = update;
    update();
    return buttons;
  });
  play.onclick = async () => {
    play.disabled = true;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      await audio.resume();
      const start = audio.currentTime + .04;
      rows.forEach((row,i)=>row.forEach((b,j)=>{
        const t = start + j*.34;
        setTimeout(()=>b.classList.add('now'),40+j*340);
        setTimeout(()=>b.classList.remove('now'),340+j*340);
        if(b.getAttribute('aria-pressed') !== 'true') return;
        const osc = audio.createOscillator(), gain = audio.createGain();
        osc.frequency.value = i ? 440 : 293.66;
        gain.gain.setValueAtTime(0,t);
        gain.gain.linearRampToValueAtTime(.13,t+.015);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.32);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t+.33);
      }));
      setTimeout(()=>play.disabled=false,2800);
    } catch {
      note.textContent = document.documentElement.lang==='en' ? 'Audio unavailable. Try a song link above.' : '無法播放，請試試上方的歌曲連結。';
      play.disabled = false;
    }
  };
})();
