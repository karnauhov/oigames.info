(() => {
  if (document.body.dataset.game !== 'labyrinth') return;
  const data = JSON.parse(document.getElementById('lesson-data').textContent);
  const lang = document.documentElement.lang;
  const t = data[lang];
  const home = document.body.dataset.base + lang + '/labyrinth/';
  const roomState = 'oi.labyrinth.videoRoom';
  function link(at, {example, anchor, compact = false} = {}) {
    const primary = at == null;
    const a = document.createElement('a');
    a.className = primary ? 'btn secondary watch-lesson' : 'watch-scene';
    const u = new URL(home + 'video/',location.href);
    if (at != null) u.searchParams.set('t',at);
    function destination() {
      u.searchParams.set('from',location.pathname + location.search + (anchor ? '#' + anchor : location.hash));
      a.href = u.href;
    }
    destination();
    const text = document.createElement('span');
    const stamp = Math.floor(at/60) + ':' + String(Math.floor(at%60)).padStart(2,'0');
    const label = example ? t.related + ' · ' + t.names[example] + ' · ' + stamp : t.from + ' ' + stamp;
    text.textContent = primary ? t.watch : compact && !example ? stamp : label;
    if (compact) {
      a.classList.add('watch-rule');
      a.setAttribute('aria-label', label);
    }
    a.appendChild(text);
    a.addEventListener('click',() => {
      destination();
      const panel = a.closest('.room-info');
      if (panel) {
        try {
          sessionStorage.setItem(roomState, JSON.stringify({
            code: panel.dataset.code, y: scrollY, top: panel.scrollTop,
            tiles: document.querySelector('.tiles').scrollTop,
            expanded: !!panel.querySelector('details[open]'),
          }));
        } catch {}
      }
    });
    return a;
  }
  const view = document.body.dataset.view;
  if (view === 'home') document.querySelector('.actions')?.firstElementChild?.after(link(null));
  if (view === 'turn') document.querySelector('main h1')?.after(link(data.demo));
  if (view === 'rules') {
    for (const [key,sec] of Object.entries(data.sections)) {
      document.getElementById(key)?.querySelector('summary')?.after(link(sec,{anchor:key}));
    }
    for (const article of document.querySelectorAll('article[data-rule]')) {
      const {time,example} = data.rules[article.dataset.rule];
      const a = link(time,{anchor:article.id,compact:true,example});
      if (example) article.querySelector('p').after(a);
      else article.querySelector('h2').append(a);
    }
  }
  if (['card','cards'].includes(view)) {
    function room() {
      const panel = document.querySelector('.room-info');
      if (!panel || panel.querySelector('.watch-scene')) return;
      const {time,example} = data.rooms[panel.dataset.code];
      panel.querySelector('.room-title')?.after(link(time,{example}));
    }
    room();
    try {
      const state = JSON.parse(sessionStorage.getItem(roomState));
      sessionStorage.removeItem(roomState);
      const panel = document.querySelector('.room-info');
      if (state?.code === panel.dataset.code && document.referrer.startsWith(location.origin + document.body.dataset.base)
          && new URL(document.referrer).pathname.endsWith('/labyrinth/video/')) {
        if (state.expanded) panel.querySelector('details').open = true;
        requestAnimationFrame(() => {
          panel.scrollTop = state.top;
          document.querySelector('.tiles').scrollTop = state.tiles;
          scrollTo(0,state.y);
        });
      }
    } catch {}
    new MutationObserver(room).observe(document.querySelector('main'),{childList:true,subtree:true});
  }
})();
