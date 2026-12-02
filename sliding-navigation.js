/* Cached portrait panes over native Okoun navigation. */
(() => {
  'use strict';

  const phone = matchMedia('(max-width: 767px) and (pointer: coarse)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const cacheKey = `kiwounSlidingFavorites:${location.origin}`;
  const arrivalKey = 'kiwounSlidingArrival';
  const paneKey = 'kiwounSlidingPane';
  const parentKey = 'kiwounSlidingParent';
  const storage = globalThis.chrome?.storage?.local;
  const favorites = '/fav/topics';
  const easing = 'cubic-bezier(.22, .65, .32, 1)';
  let frame, panel, list, status, filter, favoriteMode, recentMode, getSettings;
  let rows, recent = [], mode = 'favorites', loading, loadError;
  let opened = false;
  let busy = false;
  let gesture;
  let clubParent;
  let suppressClickUntil = 0;
  let opener;

  function kind(url = location) {
    if (url.origin !== location.origin || url.hash === '#kiwoun-login') return null;
    if (url.pathname === '/' || url.pathname === '/index.jsp') return 'home';
    if ([favorites, '/favourites.jsp'].includes(url.pathname)) return 'favorites';
    return /^\/boards\/[^/]+\/?$/.test(url.pathname) ? 'club' : null;
  }

  function boardUrl(href) {
    try {
      const url = new URL(href, location.origin);
      return kind(url) === 'club' && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  const cache = new Promise(resolve => {
    if (!storage) {
      resolve();
      return;
    }
    storage.get(cacheKey, data => {
      if (!chrome.runtime.lastError && Array.isArray(data[cacheKey])) rows = data[cacheKey];
      resolve();
    });
  });

  function node(tag, text = '', props = {}) {
    const element = Object.assign(document.createElement(tag), props);
    element.textContent = text;
    return element;
  }

  function updateHistory(values, push = false) {
    const state = history.state;
    if (state && Object.getPrototypeOf(state) !== Object.prototype) return false;
    try {
      history[push ? 'pushState' : 'replaceState']({ ...state, ...values }, '');
      return true;
    } catch {
      return false;
    }
  }

  function matches(text, query) {
    const fold = value => value.toLocaleLowerCase('cs').normalize('NFD').replace(/\p{M}/gu, '');
    return fold(text).includes(fold(query.trim()));
  }

  function render() {
    if (!panel) return;
    favoriteMode.setAttribute('aria-pressed', String(mode === 'favorites'));
    recentMode.setAttribute('aria-pressed', String(mode === 'recent'));
    const byPath = new Map();
    for (const row of rows ?? []) {
      const url = boardUrl(row?.href);
      if (url && typeof row.name === 'string') byPath.set(url.pathname.replace(/\/$/, ''), { ...row, url });
    }
    const items = mode === 'recent' ? recent.map(({ path, name }) =>
      byPath.get(path) || { url: boardUrl(path), name }) : [...byPath.values()];
    const { favoriteHref, unreadHref } = globalThis.KiwounReadingNavigation;
    const visible = [];
    for (const item of items) {
      if (!item.url || !matches(item.name, filter.value)) continue;
      const unread = item.unread && boardUrl(item.unread.href);
      const sameBoard = unread && unread.pathname.replace(/\/$/, '') === item.url.pathname.replace(/\/$/, '');
      const title = node('a', item.name, { href: favoriteHref(item.url, sameBoard ? unread : null, getSettings().jumpToUnread) });
      title.dataset.club = item.url.pathname;
      const row = node('li');
      row.append(title);
      if (sameBoard) {
        const shortcut = node('a', item.unread.text, { href: unreadHref(unread), className: 'kiwoun-pane-count' });
        shortcut.dataset.club = item.url.pathname;
        shortcut.setAttribute('aria-label', `Nepřečtené v klubu ${item.name}: ${item.unread.text}`);
        row.append(shortcut);
      }
      visible.push(row);
    }
    list.replaceChildren(...visible);
    status.replaceChildren();
    if (mode === 'favorites' && !rows && loading) status.textContent = 'Načítám oblíbené…';
    else if (mode === 'favorites' && loadError) {
      if (loadError.href) status.append(node('a', 'Přihlásit se na Okounu', { href: loadError.href }));
      else status.textContent = rows ? 'Obnovení se nepodařilo.' : 'Oblíbené se nepodařilo načíst.';
    } else if (!visible.length) status.textContent = 'Žádné kluby.';
  }

  async function refresh() {
    if (loading) return;
    loadError = null;
    loading = new AbortController();
    render();
    const timeout = setTimeout(() => loading?.abort(), 8000);
    try {
      rows = await globalThis.KiwounFavorites.loadPaneRows(loading.signal);
      if (storage) storage.set({ [cacheKey]: rows }, () => { void chrome.runtime.lastError; });
    } catch (error) {
      loadError = error;
      if (error.href) {
        rows = undefined;
        if (storage) storage.remove(cacheKey, () => { void chrome.runtime.lastError; });
      }
    } finally {
      clearTimeout(timeout);
      loading = null;
      render();
    }
  }

  function savePane(link) {
    updateHistory({ [paneKey]: {
      mode, query: filter.value, top: panel.scrollTop,
      path: link.dataset.club, unread: link.classList.contains('kiwoun-pane-count'),
    } });
    try {
      sessionStorage.setItem(arrivalKey, JSON.stringify({
        to: new URL(link.href).pathname.replace(/\/$/, ''), from: location.href, time: Date.now(),
      }));
    } catch {
      // The link still opens through Okoun.
    }
  }

  function takeArrival() {
    try {
      const arrival = JSON.parse(sessionStorage.getItem(arrivalKey));
      if (!arrival || arrival.to !== location.pathname.replace(/\/$/, '')) return null;
      sessionStorage.removeItem(arrivalKey);
      if (Date.now() - arrival.time > 20000) return null;
      const from = new URL(arrival.from);
      return kind(from) ? from.href : null;
    } catch {
      return null;
    }
  }

  function buildPanel() {
    if (panel) return;
    panel = node('section', '', { id: 'kiwoun-sliding-favorites', hidden: true, inert: true });
    panel.setAttribute('aria-label', 'Oblíbené kluby');
    const header = node('header');
    const back = node('button', '‹', { type: 'button', className: 'kiwoun-pane-back' });
    back.setAttribute('aria-label', 'Zpět');
    const reload = node('button', '↻', { type: 'button' });
    reload.setAttribute('aria-label', 'Obnovit oblíbené');
    back.addEventListener('click', () => closePane());
    reload.addEventListener('click', () => { void refresh(); });
    header.append(back, node('strong', 'Kluby'), reload);
    const controls = node('div', '', { className: 'kiwoun-pane-tools' });
    favoriteMode = node('button', 'Oblíbené', { type: 'button' });
    recentMode = node('button', 'Nedávné', { type: 'button' });
    for (const [button, name] of [[favoriteMode, 'favorites'], [recentMode, 'recent']]) {
      button.addEventListener('click', () => { mode = name; render(); });
    }
    filter = node('input', '', { type: 'search', placeholder: 'Filtrovat kluby' });
    filter.setAttribute('aria-label', 'Filtrovat kluby');
    filter.addEventListener('input', render);
    controls.append(favoriteMode, recentMode, filter);
    status = node('p', '', { className: 'kiwoun-pane-status' });
    status.setAttribute('role', 'status');
    list = node('ul');
    list.addEventListener('click', event => {
      const link = event.target.closest('a[data-club]');
      if (link && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) savePane(link);
    });
    const manage = node('a', 'Správa oblíbených', { href: favorites, className: 'kiwoun-pane-manage' });
    panel.append(header, controls, status, list, manage);
    document.body.append(panel);
    render();
  }

  function applyPaneState(state) {
    mode = state.mode === 'recent' ? 'recent' : 'favorites';
    filter.value = typeof state.query === 'string' ? state.query : '';
    render();
    panel.scrollTop = Number.isFinite(state.top) ? state.top : 0;
    const links = [...list.querySelectorAll('a[data-club]')];
    const selected = links.find(link => link.dataset.club === state.path
      && link.classList.contains('kiwoun-pane-count') === state.unread);
    (selected || panel.querySelector('button')).focus({ preventScroll: true });
  }

  function showPanel(behind = false) {
    buildPanel();
    panel.hidden = false;
    panel.inert = behind;
    frame.classList.toggle('kiwoun-pane-in-front', behind);
  }

  function hidePanel() {
    panel.hidden = true;
    panel.inert = true;
    panel.style.removeProperty('translate');
    frame.style.removeProperty('translate');
    frame.classList.remove('kiwoun-pane-in-front');
  }

  async function slide(element, start, end, duration = 220) {
    if (!phone.matches || reducedMotion.matches || start === end) return;
    try {
      await element.animate([{ translate: `${start}px` }, { translate: `${end}px` }],
        { duration, easing }).finished;
    } catch {
      // Native navigation may stop the animation.
    }
  }

  function ensureRows() {
    if (!rows && !loading) void refresh();
    void globalThis.KiwounRecentClubs.read().then(clubs => {
      recent = clubs;
      if (mode === 'recent') render();
    });
  }

  async function openPane(start = innerWidth, restore = null) {
    if (opened || busy) return;
    if (!restore && !updateHistory({ [paneKey]: {} }, true)) return;
    opened = true;
    busy = true;
    opener = document.activeElement;
    showPanel();
    frame.inert = true;
    if (restore) applyPaneState(restore);
    else render();
    ensureRows();
    await slide(panel, start, 0);
    panel.style.removeProperty('translate');
    busy = false;
    if (!panel.contains(document.activeElement)) panel.querySelector('button').focus({ preventScroll: true });
  }

  async function closePane(start = 0, traversed = false) {
    if (!opened || busy) return;
    busy = true;
    await slide(panel, start, innerWidth);
    opened = false;
    frame.inert = false;
    hidePanel();
    busy = false;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    if (!traversed) history.back();
  }

  function syncPane() {
    if (!frame || !phone.matches) return;
    const saved = history.state?.[paneKey];
    if (saved && !opened) void openPane(0, saved);
    else if (!saved && opened) void closePane(0, true);
  }

  async function showIncomingClub() {
    busy = true;
    showPanel(true);
    panel.style.translate = '-18%';
    await Promise.all([slide(frame, innerWidth, 0), slide(panel, -innerWidth * .18, 0)]);
    hidePanel();
    busy = false;
  }

  async function backFromClub(start = 0) {
    if (busy || !clubParent) return;
    busy = true;
    showPanel(true);
    await Promise.all([slide(frame, start, innerWidth), slide(panel, (start / innerWidth - 1) * innerWidth * .18, 0)]);
    frame.style.translate = '100%';
    panel.style.translate = '0px';
    history.back();
  }

  function hasDraft() {
    const { body, title } = globalThis.Okounguts.composerParts();
    return Boolean(body?.value || title?.value
      || [...document.querySelectorAll('.replyForm textarea')].some(field => field.value));
  }

  function action() {
    if (opened) return 'dismiss';
    if (kind() === 'home') return 'open';
    if (kind() === 'club' && clubParent) return 'return';
    return null;
  }

  function startGesture(event) {
    if (!phone.matches || busy || event.touches.length !== 1 || hasDraft() || getSelection()?.isCollapsed === false
        || document.querySelector('#kiwoun-overflow[open], dialog[open], #kiwoun-favorites-panel:not([hidden])')
        || event.target.closest('input, button, select, textarea, img, video, pre, table, [contenteditable], .kiwoun-table-scroll, .kiwoun-math-scroll-region')) return;
    const touch = event.touches[0];
    const step = action();
    if (!step || touch.clientX < 16 || touch.clientX > innerWidth - 16) return;
    gesture = { step, id: touch.identifier, x: touch.clientX, y: touch.clientY, distance: 0 };
  }

  function moveGesture(event) {
    if (!gesture || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (touch.identifier !== gesture.id) return;
    const dx = (touch.clientX - gesture.x) * (gesture.step === 'open' ? -1 : 1);
    const dy = Math.abs(touch.clientY - gesture.y);
    if (!gesture.active) {
      if (Math.max(Math.abs(dx), dy) < 12) return;
      if (dx <= dy * 1.25) {
        gesture = null;
        return;
      }
      gesture.active = true;
      if (!reducedMotion.matches && gesture.step !== 'dismiss') showPanel(gesture.step === 'return');
    }
    if (event.cancelable) event.preventDefault();
    const progress = Math.min(innerWidth, Math.max(0, dx));
    gesture.distance = progress;
    if (reducedMotion.matches) return;
    if (gesture.step === 'return') {
      frame.style.translate = `${progress}px`;
      panel.style.translate = `${(progress - innerWidth) * .18}px`;
    } else {
      panel.style.translate = `${gesture.step === 'open' ? innerWidth - progress : progress}px`;
    }
  }

  async function endGesture(event) {
    if (!gesture || ![...event.changedTouches].some(touch => touch.identifier === gesture.id)) return;
    const { active, step, distance } = gesture;
    gesture = null;
    if (!active) return;
    suppressClickUntil = performance.now() + 320;
    const moved = reducedMotion.matches ? 0 : distance;
    if (event.type === 'touchend' && distance >= Math.max(64, innerWidth * .20)) {
      if (step === 'open') await openPane(innerWidth - moved);
      else if (step === 'dismiss') await closePane(moved);
      else await backFromClub(moved);
      return;
    }
    if (reducedMotion.matches) return;
    busy = true;
    if (step === 'return') {
      await slide(frame, moved, 0, 150);
      hidePanel();
    } else {
      await slide(panel, step === 'open' ? innerWidth - moved : moved, step === 'open' ? innerWidth : 0, 150);
      if (step === 'open') hidePanel();
      else panel.style.removeProperty('translate');
    }
    busy = false;
  }

  async function prepare(settings) {
    if (frame || !phone.matches || !kind()) return;
    frame = document.getElementById('body') || document.querySelector(globalThis.Okounguts.selectors.outerMain);
    if (!frame || frame === document.body) return;
    getSettings = settings;
    document.documentElement.dataset.kiwounPane = kind();
    frame.classList.add('kiwoun-pane-frame');
    const toolbar = document.getElementById('kiwoun-toolbar');
    const nativeSearch = toolbar?.querySelector(globalThis.Okounguts.selectors.search);
    if (kind() === 'home' && nativeSearch) {
      nativeSearch.classList.add('kiwoun-pane-home-search');
      const main = document.querySelector(globalThis.Okounguts.selectors.outerMain);
      main?.prepend(nativeSearch);
    }
    const parent = kind() === 'club' && takeArrival();
    if (parent) updateHistory({ [parentKey]: parent });
    clubParent = parent || (kind() === 'club' && history.state?.[parentKey]);
    if (toolbar && clubParent) {
      const back = node('button', '‹', { id: 'kiwoun-sliding-back', type: 'button' });
      back.setAttribute('aria-label', 'Oblíbené');
      back.addEventListener('click', () => { void backFromClub(); });
      toolbar.prepend(back);
    }
    document.addEventListener('touchstart', startGesture, { passive: true });
    document.addEventListener('touchmove', moveGesture, { passive: false });
    document.addEventListener('touchend', endGesture);
    document.addEventListener('touchcancel', endGesture);
    document.addEventListener('click', event => {
      if (performance.now() >= suppressClickUntil) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    addEventListener('popstate', syncPane);
    phone.addEventListener('change', () => {
      if (!phone.matches && opened) void closePane();
      else syncPane();
    });
    addEventListener('pageshow', event => {
      if (!event.persisted) return;
      busy = false;
      if (panel && !opened) hidePanel();
      syncPane();
    });
    await cache;
    buildPanel();
    if (history.state?.[paneKey]) syncPane();
    else if (parent && rows && !reducedMotion.matches) void showIncomingClub();
  }

  globalThis.KiwounSliding = Object.freeze({
    prepare,
    openFavorites() {
      if (!frame || !phone.matches || !['home', 'club'].includes(kind()) || hasDraft()) return false;
      void cache.then(() => openPane());
      return true;
    },
    onMobileFavorites: () => phone.matches && kind() === 'favorites',
  });
})();
