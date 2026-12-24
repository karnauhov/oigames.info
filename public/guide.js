// Static links, cards and rules remain usable with scripting disabled.
(() => {
  const { base, view, alias, game, lang, available } = document.body.dataset;
  const langs = available.split(',');
  const by = id => document.getElementById(id);
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const fold = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
  const url = new URL(location.href);
  const params = url.searchParams;
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  const normalize = value => {
    const key = value?.toLowerCase().split('-')[0].replace(/^ua$/, 'uk');
    return langs.includes(key) ? key : null;
  };
  const saved = normalize(read('oi.lang')) || normalize(read('locale'));
  const preference = normalize(params.get('lang')) || saved;
  const active = lang || preference || navigator.languages.map(normalize).find(Boolean) || langs[0];
  const home = base + active + '/' + game + '/';

  function legacy() {
    if (view === 'missing') return false;
    const hash = location.hash;
    const match = /^#\/rules(?:\/labyrinth)?\/?(?:\?(.*))?$/i.exec(hash);
    if (alias === 'legacy' || (location.pathname === base && match)) {
      const query = [location.search.slice(1), match?.[1]].filter(Boolean).join('&');
      location.replace(base + (preference || 'en') + '/labyrinth/rules/' +
        (query ? '?' + query : '') + (match ? '' : hash));
      return true;
    }
    const path = location.pathname.slice(base.length).replace(/\/?$/, '/');
    if (alias || ['LANG/','LABYRINTH/'].includes(path)) {
      const dest = alias === 'uk' ? home + document.body.dataset.suffix : path.toLowerCase();
      location.replace((alias === 'uk' ? dest : base + dest) + location.search + hash);
      return true;
    }
    if (location.pathname === base && hash === '#/') history.replaceState(null, '', base + location.search);
    else if (!location.pathname.endsWith('/')) history.replaceState(null, '', location.pathname + '/' + location.search + hash);
    return false;
  }
  if (legacy()) return;

  const translated = one('template[data-locale="' + active + '"]');
  if (translated) {
    by('book').replaceWith(translated.content.cloneNode(true));
    document.documentElement.lang = active;
    document.title = by('book').dataset.title;
  }
  if (lang || normalize(params.get('lang'))) write('oi.lang', active);
  const book = by('book');
  const wide = matchMedia('screen and (min-width: 56em)');
  const current = () => new URL(location.href);
  const language = one('.language');
  const carry = ['q','filter','level','variant','step','via','return','edition'];
  function withState(link, keys = carry) {
    const destination = new URL(link.href);
    const query = current().searchParams;
    for (const key of keys) {
      if (query.has(key)) destination.searchParams.set(key, query.get(key));
      else destination.searchParams.delete(key);
    }
    link.href = destination.href;
  }
  function updatePicker() {
    if (!language) return;
    withState(language);
    const link = new URL(language.href);
    const section = location.hash.slice(1);
    if (section) link.searchParams.set('section', section);
    else link.searchParams.delete('section');
    language.href = link.href;
  }
  function update(values) {
    const next = current();
    for (const [k,v] of Object.entries(values)) {
      if (v !== '' && v != null) next.searchParams.set(k, v);
      else next.searchParams.delete(k);
    }
    history.replaceState(null, '', next);
    updatePicker();
  }
  function chooseLanguage() {
    const from = params.get('from') ?? 'qr';
    const suffix = /^(?:rules|turn|cards|print|cards\/[a-g][0-6])\/$/.test(from) ? from : '';
    const section = params.get('section');
    function route(link, locale, cancel) {
      const target = new URL(base + locale + '/' + game + '/', location.origin);
      if (from === 'qr') target.pathname = cancel ? base : target.pathname + 'rules/';
      else target.pathname += suffix;
      if (section) target.hash = section;
      link.href = target.href;
      withState(link);
    }
    route(one('.return'), active, true);
    for (const choice of all('.choice')) route(choice, choice.lang, false);
    by('lang-search')?.addEventListener('input', e => {
      for (const option of all('.choice')) option.hidden = !fold(option.textContent).includes(fold(e.target.value));
    });
  }

  function index() {
    const input = by('query');
    const cards = all('#grid a');
    const filters = all('[data-filter]');
    const allowed = filters.map(b => b.dataset.filter);
    const tiles = one('.tiles');
    let request;
    let selected = allowed.includes(params.get('filter')) ? params.get('filter') : 'all';
    input.value = params.get('q') || '';
    function render(selectFirst = false) {
      const query = fold(input.value);
      let count = 0;
      for (const a of cards) {
        const matches = fold(a.dataset.keywords).includes(query);
        a.hidden = !matches || (selected !== 'all' && !a.dataset.group.split(' ').includes(selected));
        if (!a.hidden) count++;
      }
      for (const b of filters) b.setAttribute('aria-pressed', String(selected === b.dataset.filter));
      by('found').textContent = count;
      by('empty').hidden = count > 0;
      book.classList.toggle('no-results', count === 0 && (selectFirst || document.body.dataset.view === 'cards'));
      update({ q: input.value, filter: selected === 'all' ? null : selected });
      for (const a of [...cards, by('quick')]) withState(a, ['q','filter','level']);
      for (const a of all('.room-info a:not(.zoom,.watch-scene)')) withState(a, ['q','filter','level']);
      const selectedRoom = by('room-' + one('.room-info').dataset.code);
      if (wide.matches && count && selectedRoom.hidden && (selectFirst || document.body.dataset.view === 'cards')) {
        openRoom(cards.find(a => !a.hidden), true);
      }
    }
    function search() {
      request?.abort();
      tiles.scrollTop = 0;
      render(true);
    }
    input.oninput = search;
    for (const b of filters) b.onclick = () => { selected = b.dataset.filter; search(); };
    one('#empty button').onclick = () => { input.value = ''; selected = 'all'; search(); input.focus(); };
    // Load only the chosen page. Static links remain the fallback on a phone or offline.
    async function openRoom(a, replace = false) {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const panel = one('.room-info');
      panel.setAttribute('aria-busy', 'true');
      const target = new URL(a.href);
      try {
        const response = await fetch(target, { signal: controller.signal });
        if (!response.ok) throw Error(response.status);
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        const next = doc.querySelector('.room-info');
        if (!next || !wide.matches) throw Error('Unavailable detail');
        if (controller.signal.aborted) return;
        const focusPanel = panel.contains(document.activeElement);
        panel.replaceWith(document.importNode(next, true));
        document.body.dataset.view = 'card';
        document.title = doc.title;
        language.href = doc.querySelector('.language').href;
        history[replace ? 'replaceState' : 'pushState'](null, '', target);
        updatePicker();
        detail();
        if (focusPanel) one('.zoom').focus({ preventScroll: true });
      } catch {
        if (!controller.signal.aborted && !replace) location.assign(target);
      } finally {
        if (controller === request) panel.removeAttribute('aria-busy');
      }
    }
    const positionKey = 'oi.' + game + '.index';
    book.addEventListener('click', e => {
      const link = e.target.closest('#grid a,#quick,.language,.room-info .inline-cards a');
      if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      try {
        sessionStorage.setItem(positionKey, JSON.stringify({
          id: link.id, y: scrollY, top: tiles.scrollTop, q: input.value, filter: selected,
        }));
      } catch {}
      if (wide.matches && link !== language) {
        e.preventDefault();
        openRoom(link);
      }
    });
    window.addEventListener('popstate', () => location.reload());
    wide.addEventListener('change', () => {
      request?.abort();
      if (wide.matches) render();
      detail();
    });
    render();
    detail();
    let state;
    try { state = JSON.parse(sessionStorage.getItem(positionKey)); } catch {}
    if (wide.matches && state?.q === input.value && state.filter === selected) {
      tiles.scrollTop = state.top || 0;
    } else if (params.get('return') === 'grid' && state?.q === input.value && state.filter === selected) {
      requestAnimationFrame(() => {
        by(state.id)?.focus({ preventScroll: true });
        scrollTo(0, state.y);
      });
    }
  }

  function detail() {
    const back = one('.back');
    const link = by('rule-link');
    const grid = one('[data-index]');
    grid.href = home + 'cards/?return=grid';
    withState(grid, ['q','filter','level']);
    const isCard = document.body.dataset.view === 'card';
    const showGrid = wide.matches || !isCard;
    back.href = showGrid ? back.dataset.home : grid.href;
    one('.back span').textContent = showGrid ? back.dataset.title : grid.textContent.trim();
    if (current().searchParams.get('via') === 'rules') {
      back.href = home + 'rules/#' + link.dataset.anchor;
      withState(back, ['level']);
      one('.back span').textContent = link.dataset.label;
    }
    const selected = by('room-' + one('.room-info').dataset.code);
    one('#grid [aria-current]')?.removeAttribute('aria-current');
    if (wide.matches || isCard) selected.setAttribute('aria-current', 'page');
    for (const a of all('.room-info .inline-cards a, .room-info .row:not([data-index])')) withState(a, ['q','filter','level']);
    const dialog = one('dialog');
    if (dialog.showModal) one('.zoom').onclick = e => {
      e.preventDefault();
      dialog.showModal();
    };
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  }

  function lesson() {
    const via = params.get('via');
    if (/^[A-G][0-6]$/.test(via)) {
      one('.back').href = home + 'cards/' + via.toLowerCase() + '/';
      one('.back span').textContent = via;
      withState(one('.back'), ['q','filter']);
    }
    let level = (params.get('level') || read('oi.' + game + '.level')) === 'hard' ? 'hard' : 'easy';
    let variant = params.get('variant') === 'M5' ? 'M5' : 'S5';
    let i = Number(params.get('step'));
    const frames = () => all('template[data-sequence="' + variant + '.' + level + '"]');
    let revision = 0;
    function hideBoard() {
      revision++;
      one('.board')?.classList.remove('ready');
    }
    function render() {
      hideBoard();
      const seq = frames();
      if (!Number.isInteger(i) || !seq[i]) i = 0;
      const last = i === seq.length - 1;
      const rev = revision;
      by('step').replaceChildren(seq[i].content.cloneNode(true));
      const board = one('.board');
      const valid = () => rev === revision && board.isConnected && !document.hidden;
      if (!document.hidden) {
        Promise.all([...board.querySelectorAll('img')].map(img => img.decode())).then(() => {
          if (valid()) board.classList.add('ready');
        }).catch(() => {
          if (!valid()) return;
          const error = document.createElement('span');
          error.className = 'error';
          error.textContent = book.dataset.failed;
          board.replaceChildren(error);
          board.classList.add('ready');
        });
      }
      for (const button of all('[data-level]')) button.setAttribute('aria-pressed', String(button.dataset.level === level));
      by('prev').disabled = i === 0;
      const next = by('next').dataset;
      one('#next span').textContent = last ? next.again : i ? next.next : next.roll;
      const compare = by('compare');
      compare.textContent = variant === 'M5' ? compare.dataset.match : compare.dataset.miss;
      update({ level, variant, step: i });
      if (/^[A-G][0-6]$/.test(via)) withState(one('.back'), ['q','filter','level']);
    }
    by('prev').onclick = () => { i = Math.max(0,i-1); render(); };
    by('next').onclick = () => { i = (i+1) % frames().length; render(); };
    by('repeat').onclick = () => { i = 0; render(); };
    by('compare').onclick = () => {
      variant = variant === 'M5' ? 'S5' : 'M5';
      i = frames().findIndex(frame => frame.dataset.reveal);
      render();
    };
    for (const b of all('[data-level]')) b.onclick = () => {
      level = b.dataset.level;
      write('oi.' + game + '.level', level);
      render();
    };
    document.addEventListener('visibilitychange', () => document.hidden ? hideBoard() : render());
    window.addEventListener('pagehide', hideBoard);
    window.addEventListener('pageshow', event => { if (event.persisted) render(); });
    render();
  }

  function rules() {
    for (const a of all('.rule-nav a, .chapters a[href*="/cards/"], .chapters a[href*="/turn/"]')) withState(a, ['level']);
    const contents = by('contents');
    const chapters = all('.chapters details');
    const links = all('.chapter-index a[href^="#"]');
    let activeChapter;
    function highlight() {
      if (!wide.matches) return;
      const index = Math.max(0, chapters.findLastIndex(item => item.getBoundingClientRect().top < innerHeight * .3));
      if (activeChapter === index) return;
      activeChapter = index;
      for (const link of links) link.removeAttribute('aria-current');
      links[index].setAttribute('aria-current', 'location');
    }
    function layout() {
      const target = by(location.hash.slice(1))?.closest('.chapters details') || chapters[activeChapter];
      for (const item of chapters) {
        if (wide.matches) item.removeAttribute('name');
        item.open = wide.matches || item === target;
        if (!wide.matches) item.setAttribute('name','chapters');
      }
      highlight();
    }
    layout();
    wide.addEventListener('change', layout);
    window.addEventListener('scroll', highlight, { passive: true });
    const reveal = () => {
      const target = by(location.hash.slice(1));
      if (!target) return;
      const chapter = target.closest('.chapters details');
      if (chapter) chapter.open = true;
      requestAnimationFrame(() => target.scrollIntoView());
    };
    contents.addEventListener('click', e => {
      if (!e.target.closest('a')) return;
      contents.open = false;
      requestAnimationFrame(reveal);
    });
    for (const item of chapters) item.addEventListener('toggle', () => {
      if (!wide.matches && item.open && !item.contains(by(location.hash.slice(1)))) {
        history.replaceState(null, '', '#' + item.id);
        updatePicker();
      }
    });
    window.addEventListener('hashchange', reveal);
    reveal();
  }

  function imageError(img) {
    if (!(img instanceof HTMLImageElement) || !img.isConnected) return;
    const board = img.closest('.board');
    if (board) { board.classList.remove('ready'); return; }
    const deck = img.closest('.deck');
    if (deck) { deck.textContent = book.dataset.failed; deck.classList.add('error'); }
    else if (!img.alt && !img.classList.contains('card')) img.hidden = true;
    else img.alt = book.dataset.failed + (img.alt ? ' · ' + img.alt : '');
  }
  book.addEventListener('error', e => imageError(e.target), true);
  for (const img of book.querySelectorAll('img')) if (img.complete && !img.naturalWidth) imageError(img);
  for (const el of all('[data-enhance]')) el.hidden = false;
  window.addEventListener('hashchange', () => { if (!legacy()) updatePicker(); });
  updatePicker();
  if (view === 'lang') chooseLanguage();
  if (view === 'cards' || view === 'card') index();
  if (view === 'turn') lesson();
  if (view === 'rules') rules();
  if (view === 'print') by('print').onclick = () => window.print();
})();
