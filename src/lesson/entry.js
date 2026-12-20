(() => {
  if (document.body.dataset.game !== 'labyrinth') return;
  const data = JSON.parse(document.getElementById('lesson-data').textContent);
  const lang = document.documentElement.lang;
  const t = data[lang];
  const home = document.body.dataset.base + lang + '/labyrinth/';
  function link(at,primary = false) {
    const a = document.createElement('a');
    a.className = primary ? 'btn secondary watch-lesson' : 'watch-scene';
    const u = new URL(home + 'video/',location.href);
    if (at != null) u.searchParams.set('t',at);
    u.searchParams.set('from',location.pathname + location.search + location.hash);
    a.href = u.href;
    const text = document.createElement('span');
    text.textContent = primary ? t.watch : t.from + ' ' + Math.floor(at/60) + ':' + String(Math.floor(at%60)).padStart(2,'0');
    a.appendChild(text);
    a.addEventListener('click',() => {
      u.searchParams.set('from',location.pathname + location.search + location.hash);
      a.href = u.href;
    });
    return a;
  }
  const view = document.body.dataset.view;
  if (view === 'home') document.querySelector('.actions')?.firstElementChild?.after(link(null,true));
  if (view === 'turn') document.querySelector('main h1')?.after(link(data.demo));
  if (view === 'rules') for (const [key,sec] of Object.entries(data.rules)) {
    document.getElementById(key)?.querySelector('summary')?.after(link(sec));
  }
  if (['card','cards'].includes(view)) {
    function room() {
      const panel = document.querySelector('.room-info');
      if (!panel || panel.querySelector('.watch-scene')) return;
      const sec = data.rooms[panel.dataset.code];
      if (sec != null) panel.querySelector('.room-title')?.after(link(sec));
    }
    room();
    new MutationObserver(room).observe(document.querySelector('main'),{childList:true,subtree:true});
  }
})();
