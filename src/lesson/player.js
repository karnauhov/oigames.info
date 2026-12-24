// Installed only with the verified lesson package. No media request before a play action.
(() => {
  const script = document.currentScript;
  const root = new URL('./', script.src);
  const catalog = JSON.parse(document.getElementById('lesson-data').textContent);
  const lang = document.documentElement.lang;
  const local = catalog[lang];
  const locales = Object.keys(catalog.languages);
  const here = new URL(location.href);
  const home = new URL('../',here);
  const find = id => document.getElementById(id);
  const film = find('lesson-film');
  const cover = find('lesson-cover');
  const captions = find('lesson-caption');
  const audio = find('lesson-audio');
  const cc = find('lesson-cc');
  const alert = find('lesson-message');
  const buttons = Array.from(document.querySelectorAll('button[data-second]'));
  const storage = 'oi.' + catalog.edition + '.';
  const get = name => { try { return localStorage.getItem(storage + name); } catch { return null; } };
  const save = (name,value) => { try { localStorage.setItem(storage + name,value); } catch {} };
  const clamp = n => Number.isFinite(n) && n >= 0 && n < catalog.duration ? n : 0;
  const clock = n => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2,'0');
  const selected = el => el.value === 'auto' ? lang : el.value;
  for (const [el,key] of [[cc,'cc'],[audio,'audio']]) {
    const saved = get(key);
    el.value = Array.from(el.options).some(o => o.value === saved) ? saved : 'auto';
  }
  const query = here.searchParams;
  const start = query.has('t') ? clamp(Number(query.get('t'))) : clamp(Number(get('time')));
  let pos = start, playing = false, loading = false, loaded = false, generation = 0, track = null, lastSave = -1;
  const back = find('lesson-return');
  const full = find('lesson-full');
  const moment = find('lesson-moment');
  const card = find('lesson-card');
  const from = query.get('from');
  if (from && from.startsWith(home.pathname)) {
    const u = new URL(from,home);
    if (u.origin === home.origin && u.pathname.startsWith(home.pathname) &&
        /^(|rules\/|turn\/|cards\/(?:[a-g][0-6]\/)?)$/.test(u.pathname.slice(home.pathname.length))) back.href = u.href;
  }
  const sourceCard = back.pathname.match(/\/cards\/([a-g][0-6])\/$/)?.[1];
  if (sourceCard) back.lastChild.textContent = local.card + ' ' + sourceCard.toUpperCase();
  function withLevel(path) {
    const url = new URL(path,home);
    const level = new URL(back.href).searchParams.get('level');
    if (level === 'easy' || level === 'hard') url.searchParams.set('level',level);
    return url.href;
  }
  let activeScene;
  function position(n) {
    pos = clamp(n);
    const current = buttons.findLast(b => Number(b.dataset.second) <= pos + .002) || buttons[0];
    for (const b of buttons) {
      if (b === current) b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    }
    const scene = catalog.scenes.findLast(s => s[0] <= pos + .002) || catalog.scenes[0];
    if (scene !== activeScene) {
      activeScene = scene;
      const time = scene[0] === Number(current.dataset.second) ? Number(current.dataset.seek) : Math.floor(scene[0]);
      moment.href = full.href + '?t=' + time;
      moment.textContent = local.from + ' ' + clock(time);
      moment.hidden = time === 0;
      find('lesson-now').textContent = current.lastElementChild.textContent;
      const code = scene[1].match(/^cards\/([a-g][0-6])\/$/)?.[1] || scene[2];
      card.hidden = !code || sourceCard === code;
      if (!card.hidden) {
        card.href = withLevel('cards/' + code + '/');
        card.textContent = local.card + ' ' + code.toUpperCase();
      }
      find('lesson-rules').href = withLevel(scene[1].startsWith('cards/') ?
        (code ? 'rules/#rule-' + code : 'rules/') : scene[1]);
    }
    find('lesson-when').textContent = (pos > 1 ? local.resume : local.play) + ' · ' + clock(pos);
    find('lesson-restart').hidden = pos < 1;
    for (const link of document.querySelectorAll('[data-film-lang]')) {
      const u = new URL(link.href);
      u.searchParams.set('t',pos.toFixed(2));
      if (from) u.searchParams.set('from',back.pathname.replace('/'+lang+'/','/'+link.hreflang+'/')+back.search+back.hash);
      link.href = u.href;
    }
  }
  function paint() {
    const native = document.fullscreenElement === film || film.webkitDisplayingFullscreen;
    captions.hidden = selected(cc) === 'off' || native;
    if (!track) return;
    const mode = native ? 'showing' : 'hidden';
    if (track.track.mode !== mode) track.track.mode = mode;
    const line = track.track.activeCues?.[0]?.text;
    captions.textContent = line || '';
    captions.lang = selected(cc);
  }
  function attachTrack() {
    if (track) {
      track.track.oncuechange = null;
      track.track.mode = 'disabled';
      track.remove();
      track = null;
    }
    captions.textContent = '';
    if (selected(cc) !== 'off' && (loaded || loading)) {
      const t = document.createElement('track');
      t.kind = 'subtitles';
      t.srclang = selected(cc);
      t.label = catalog.languages[t.srclang];
      t.src = new URL(t.srclang + '.vtt',root);
      t.onerror = () => { if (t === track) captions.textContent = local.ccError; };
      track = t;
      film.appendChild(t);
      t.track.oncuechange = () => { if (t === track) paint(); };
    }
    paint();
  }
  function play() {
    const rev = generation;
    film.play().catch(() => { if (rev === generation && !loading) playing = false; });
  }
  function switchFile(shouldPlay) {
    const rev = ++generation;
    const speed = film.playbackRate;
    loading = true;
    playing = shouldPlay;
    loaded = false;
    alert.hidden = true;
    film.pause();
    film.hidden = false;
    film.controls = true;
    cover.hidden = true;
    const src = new URL(selected(audio) + '.mp4',root);
    film.onloadedmetadata = () => {
      if (rev !== generation || film.currentSrc !== src.href) return;
      film.currentTime = pos;
      film.playbackRate = speed;
      loaded = true;
      loading = false;
      if (playing && film.paused) play();
    };
    film.onerror = () => {
      if (rev !== generation) return;
      loaded = loading = playing = false;
      film.hidden = true;
      cover.hidden = alert.hidden = false;
      captions.textContent = '';
      find('lesson-when').textContent = local.retry;
    };
    film.preload = shouldPlay ? 'auto' : 'metadata';
    film.src = src;
    attachTrack();
    film.load();
    if (shouldPlay) play();
  }
  function jump(n) {
    position(n);
    if (loaded) {
      film.currentTime = pos;
      play();
    } else if (loading) {
      playing = true;
    } else switchFile(true);
  }
  cover.onclick = () => jump(pos);
  for (const link of [full,moment]) link.onclick = () => {
    playing = false;
    film.pause();
    save('time',pos);
  };
  find('lesson-restart').onclick = () => jump(0);
  for (const button of buttons) button.onclick = () => jump(Number(button.dataset.second));
  audio.onchange = () => {
    save('audio',audio.value);
    const resume = loading ? playing : !film.paused;
    if (loaded) position(film.currentTime);
    if (loaded || loading) switchFile(resume);
  };
  cc.onchange = () => { save('cc',cc.value); attachTrack(); };
  film.ontimeupdate = () => {
    if (!loaded || loading || film.ended) return;
    const t = film.currentTime;
    if (Math.floor(t) !== lastSave) {
      lastSave = Math.floor(t);
      save('time',t);
    }
    position(t);
  };
  film.onended = () => { save('time',0); position(0); };
  document.addEventListener('fullscreenchange',paint);
  film.addEventListener('webkitbeginfullscreen',paint);
  film.addEventListener('webkitendfullscreen',paint);
  window.addEventListener('pagehide',() => {
    if (loaded && !film.ended) save('time',film.currentTime);
    film.pause();
  });
  position(start);
  paint();
})();
