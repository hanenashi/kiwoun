/* Cached portrait panes over native Okoun navigation. */
(() => {
  'use strict';

  const phone = matchMedia('(max-width: 767px) and (pointer: coarse)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const cacheKey = `kiwounSlidingFavorites:${location.origin}`;
  const storage = globalThis.chrome?.storage?.local;
  const favorites = '/fav/topics';
  let list, status, filter, order, favoriteMode, recentMode, getSettings, setOrder;
  let rows, recent = [], mode = 'favorites', loading, loadError;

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
    if (!list) return;
    favoriteMode.setAttribute('aria-pressed', String(mode === 'favorites'));
    recentMode.setAttribute('aria-pressed', String(mode === 'recent'));
    const byPath = new Map();
    for (const row of rows ?? []) {
      const url = boardUrl(row?.href);
      if (!url || typeof row.name !== 'string') continue;
      const unreadUrl = boardUrl(row.unread?.href);
      const unread = unreadUrl && unreadUrl.pathname.replace(/\/$/, '') === url.pathname.replace(/\/$/, '') ? row.unread : null;
      const unreadCount = globalThis.KiwounFavorites.favoriteUnreadCount(unread?.text ?? '');
      const unreadRank = unreadCount === 0 ? 1 : unread ? 2 : 0;
      byPath.set(url.pathname.replace(/\/$/, ''), { ...row, url, unread, unreadCount, unreadRank });
    }
    const items = mode === 'recent' ? recent.map(({ path, name }) =>
      byPath.get(path) || { url: boardUrl(path), name }) : [...byPath.values()];
    order.hidden = mode === 'recent';
    order.value = getSettings().sortFavorites;
    if (mode === 'favorites') globalThis.KiwounFavorites.sortEntries(items, order.value);
    const { favoriteHref, unreadHref } = globalThis.KiwounReadingNavigation;
    const visible = [];
    for (const item of items) {
      if (!item.url || !matches(item.name, filter.value)) continue;
      const unread = item.unread && boardUrl(item.unread.href);
      const title = node('a', item.name, { href: favoriteHref(item.url, unread, getSettings().jumpToUnread) });
      title.dataset.club = item.url.pathname;
      const row = node('li');
      row.append(title);
      if (unread) {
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

  const trackKey = 'kiwounSlidingTrack';
  const signal = 'kiwoun-track';
  const slots = [
    { name: 'settings', title: 'Čtení' },
    { name: 'home', title: 'Okoun', empty: 'Úvod Okounu' },
    { name: 'favorites', title: 'Kluby', empty: 'Oblíbené a nedávné kluby' },
    { name: 'club', title: 'Klub', empty: 'Vyberte klub v oblíbených.' },
    { name: 'thread', title: 'Vlákno', empty: 'Otevřete vlákno z příspěvku.' },
  ];
  const [SETTINGS, HOME, FAVORITES, CLUB, THREAD] = [0, 1, 2, 3, 4];
  let shell, track, current, initial, pending, animation, offset, width, searchClose, readingControls, historyTarget;
  let childReady = false;

  function isManagedFrame() {
    return window !== window.top && /^kiwoun-track-(home|club|thread)$/.test(window.name);
  }

  function send(type, value) {
    window.parent.postMessage({ signal, type, value }, location.origin);
  }

  function plainClick(event, link) {
    return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey
      && !event.shiftKey && !event.altKey && (!link.target || link.target === '_self');
  }

  function followLink(event) {
    const link = event.target.closest('a[href]');
    if (!link || !plainClick(event, link)) return;
    const destination = new URL(link.href);
    if (kind(destination) === 'home'
        && ((isManagedFrame() && window.name !== 'kiwoun-track-home') || (shell && current !== HOME))) {
      event.preventDefault();
      if (isManagedFrame()) send('home');
      else void go(HOME);
      return;
    }
    const url = boardUrl(link.href);
    if (!url) return;
    const fromHome = isManagedFrame() ? window.name === 'kiwoun-track-home'
      : shell && current === HOME && slots[HOME].content.contains(link);
    if (fromHome) {
      event.preventDefault();
      if (isManagedFrame()) send('club', url.href);
      else void go(CLUB, url.href);
      return;
    }
    if (!link.matches('.kiwoun-native-thread, .thread, .kiwoun-track-thread')) return;
    if (isManagedFrame() && window.name === 'kiwoun-track-club') {
      event.preventDefault();
      send('thread', url.href);
    } else if (shell && current === CLUB) {
      event.preventDefault();
      void go(THREAD, url.href);
    }
  }

  // Use the outer viewport throughout a swipe, including touches inside moving frames.
  function trackX(point) {
    return point.clientX + (window.frameElement?.getBoundingClientRect().left ?? 0);
  }

  function installTouch(documentRoot, onDrag, onRelease) {
    let touch;
    let suppressUntil = 0;
    documentRoot.addEventListener('touchstart', event => {
      if (event.touches.length !== 1 || getSelection()?.isCollapsed === false
          || document.querySelector('dialog[open], #kiwoun-overflow[open], .kiwoun-post-menu[open]')
          || event.target.closest('input, button, select, textarea, img, video, pre, table, iframe, [contenteditable], .kiwoun-table-scroll, .kiwoun-math-scroll-region')) return;
      const first = event.touches[0];
      if (first.clientX < 16 || first.clientX > innerWidth - 16) return;
      touch = { id: first.identifier, x: trackX(first), y: first.clientY, delta: 0 };
    }, { passive: true });
    documentRoot.addEventListener('touchmove', event => {
      if (!touch || event.touches.length !== 1) return;
      const point = event.touches[0];
      if (point.identifier !== touch.id) return;
      const dx = trackX(point) - touch.x;
      const dy = Math.abs(point.clientY - touch.y);
      if (!touch.active) {
        if (Math.max(Math.abs(dx), dy) < 8) return;
        if (Math.abs(dx) < dy * 1.25) { touch = null; return; }
        touch.active = true;
      }
      if (event.cancelable) event.preventDefault();
      touch.delta = dx;
      onDrag(dx);
    }, { passive: false });
    function finish(event) {
      if (!touch || ![...event.changedTouches].some(point => point.identifier === touch.id)) return;
      const { active, delta } = touch;
      touch = null;
      if (!active) return;
      suppressUntil = performance.now() + 300;
      onRelease(event.type === 'touchcancel' ? 0 : delta);
    }
    documentRoot.addEventListener('touchend', finish);
    documentRoot.addEventListener('touchcancel', finish);
    documentRoot.addEventListener('pointerdown', () => { suppressUntil = 0; }, { capture: true, passive: true });
    documentRoot.addEventListener('click', event => {
      if (performance.now() >= suppressUntil) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  function prepareChild() {
    if (!isManagedFrame() || childReady) return;
    childReady = true;
    document.documentElement.dataset.kiwounTrackChild = '';
    document.addEventListener('click', followLink);
    installTouch(document, delta => send('drag', delta), delta => send('release', delta));
  }

  function position(value) {
    offset = value;
    track.style.translate = `${value}px`;
  }

  function drag(delta) {
    if (pending || reducedMotion.matches || !Number.isFinite(delta)) return;
    position(Math.max(-(slots.length - 1) * width, Math.min(0, -current * width + delta)));
  }

  function release(delta) {
    if (pending || !Number.isFinite(delta)) return;
    const target = Math.abs(delta) >= Math.max(40, width * .14) ? current - Math.sign(delta) : current;
    void go(Math.max(0, Math.min(slots.length - 1, target)));
  }

  function hasDraft(root) {
    return [...(root?.querySelectorAll('#article-form-main textarea, #article-form-main input[name="title"], .replyForm textarea') ?? [])]
      .some(field => field.value);
  }

  function assignPage(index, href) {
    const target = boardUrl(href);
    if (!target || ![CLUB, THREAD].includes(index)) return false;
    const slot = slots[index];
    if (slot.href === target.href) return true;
    if (hasDraft(slot.native ? document : slot.frame?.contentDocument)) {
      const notice = index === CLUB ? 'V klubu je rozepsaný příspěvek.' : 'Ve vlákně je rozepsaný příspěvek.';
      if (status && current === FAVORITES) status.textContent = notice;
      else window.alert(notice);
      return false;
    }
    slot.href = target.href;
    return true;
  }

  function mountNativePage(index) {
    const slot = slots[index];
    const href = slot.href || (index === HOME ? new URL('/', location.origin).href : null);
    if (!href || slot.loadedHref === href || (slot.native && !slot.href)) return;
    const iframe = node('iframe', '', { name: `kiwoun-track-${slot.name}`, title: slot.title, src: href });
    iframe.setAttribute('referrerpolicy', 'same-origin');
    const fallback = node('p', '', { className: 'kiwoun-track-fallback', hidden: true });
    fallback.append(node('a', 'Otevřít na Okounu', { href, target: '_blank', rel: 'noopener' }));
    iframe.addEventListener('load', () => {
      if (!iframe.contentDocument?.body?.children.length) {
        fallback.hidden = false;
        iframe.hidden = true;
      }
    });
    slot.loadedHref = href;
    slot.frame = iframe;
    slot.native = false;
    slot.content.replaceChildren(iframe, fallback);
  }

  function populate(index) {
    const slot = slots[index];
    if (index === SETTINGS && !slot.populated) {
      slot.populated = true;
      readingControls.panel.hidden = false;
      slot.content.replaceChildren(readingControls.panel);
    } else if (index === FAVORITES && !slot.populated) {
      slot.populated = true;
      buildList(slot.content);
      void cache.then(() => {
        render();
        if (!rows) void refresh();
      });
      void globalThis.KiwounRecentClubs.read().then(clubs => {
        recent = clubs;
        if (mode === 'recent') render();
      });
    } else if ([HOME, CLUB, THREAD].includes(index)) mountNativePage(index);
  }

  function showActive(index) {
    for (const [position, slot] of slots.entries()) {
      slot.pane.inert = position !== index;
      slot.pane.toggleAttribute('data-active', position === index);
    }
    track.dataset.active = slots[index].name;
  }

  async function go(index, href, fromHistory = false) {
    if (!track || pending || !slots[index]) return false;
    if (href && !assignPage(index, href)) return false;
    const previous = current;
    pending = true;
    const end = -index * width;
    if (!reducedMotion.matches && Math.abs(end - offset) > 1) {
      animation = track.animate([{ translate: `${offset}px` }, { translate: `${end}px` }],
        { duration: 140 + 115 * Math.min(1, Math.abs(end - offset) / width), easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards' });
      try { await animation.finished; } catch { /* Resize can cancel the snap. */ }
    }
    current = index;
    position(-current * width);
    animation?.cancel();
    animation = null;
    showActive(current);
    populate(current);
    if (!fromHistory && previous !== current && historyTarget === undefined) updateHistory({ [trackKey]: current }, true);
    pending = false;
    if (historyTarget !== undefined) {
      const target = historyTarget;
      historyTarget = undefined;
      if (target !== current) return go(target, null, true);
    }
    if (previous !== current && document.activeElement !== slots[current].frame) {
      slots[current].heading.focus({ preventScroll: true });
    }
    return true;
  }

  function buildRail(slot, index) {
    const pane = node('section', '', { className: 'kiwoun-track-pane' });
    pane.dataset.pane = slot.name;
    pane.setAttribute('aria-label', slot.title);
    const header = node('header');
    const previous = node('button', '‹', { type: 'button', disabled: index === 0 });
    const next = node('button', '›', { type: 'button', disabled: index === slots.length - 1 });
    previous.setAttribute('aria-label', slots[index - 1]?.title ?? 'Zpět');
    next.setAttribute('aria-label', slots[index + 1]?.title ?? 'Dále');
    previous.addEventListener('click', () => { void go(index - 1); });
    next.addEventListener('click', () => { void go(index + 1); });
    const heading = node('h2', slot.title, { tabIndex: -1 });
    header.append(previous, heading, next);
    const content = node('div', '', { className: 'kiwoun-track-content' });
    if (slot.empty) content.append(node('p', slot.empty, { className: 'kiwoun-track-empty' }));
    pane.append(header, content);
    Object.assign(slot, { pane, heading, content });
    return pane;
  }

  function buildList(container) {
    container.replaceChildren();
    const controls = node('div', '', { className: 'kiwoun-pane-tools' });
    favoriteMode = node('button', 'Oblíbené', { type: 'button' });
    recentMode = node('button', 'Nedávné', { type: 'button' });
    for (const [button, name] of [[favoriteMode, 'favorites'], [recentMode, 'recent']]) {
      button.addEventListener('click', () => { mode = name; render(); });
    }
    const reload = node('button', '↻', { type: 'button', className: 'kiwoun-pane-reload' });
    reload.setAttribute('aria-label', 'Obnovit oblíbené');
    reload.addEventListener('click', () => { void refresh(); });
    filter = node('input', '', { type: 'search', placeholder: 'Filtrovat kluby' });
    filter.setAttribute('aria-label', 'Filtrovat kluby');
    filter.addEventListener('input', render);
    order = node('select');
    order.setAttribute('aria-label', 'Řazení oblíbených klubů');
    globalThis.KiwounFavorites.fillOrderOptions(order);
    order.addEventListener('change', () => { setOrder(order.value); render(); });
    controls.append(favoriteMode, recentMode, reload, filter, order);
    status = node('p', '', { className: 'kiwoun-pane-status' });
    status.setAttribute('role', 'status');
    list = node('ul', '', { className: 'kiwoun-pane-list' });
    list.addEventListener('click', event => {
      const link = event.target.closest('a[data-club]');
      if (!link || !plainClick(event, link)) return;
      event.preventDefault();
      void go(CLUB, link.href);
    });
    container.append(controls, status, list, node('a', 'Správa oblíbených', { href: favorites, className: 'kiwoun-pane-manage' }));
    render();
  }

  function receive(event) {
    if (event.origin !== location.origin || event.data?.signal !== signal) return;
    const slot = slots[current];
    if (event.source !== slot.frame?.contentWindow) return;
    const { type, value } = event.data;
    if (type === 'drag') drag(value);
    else if (type === 'release') release(value);
    else if (type === 'thread' && current === CLUB) void go(THREAD, value);
    else if (type === 'club' && current === HOME) void go(CLUB, value);
    else if (type === 'home') void go(HOME);
    else if (type === 'favorites') void go(FAVORITES);
    else if (type === 'settings') void go(SETTINGS);
  }

  function prepare(settings, controls, closeMenus, saveOrder) {
    if (window !== window.top) { prepareChild(); return; }
    if (shell || !phone.matches || !['home', 'club'].includes(kind()) || !controls) return;
    const native = document.getElementById('body');
    const toolbar = document.getElementById('kiwoun-toolbar');
    if (!native || !toolbar) return;
    getSettings = settings;
    setOrder = saveOrder;
    searchClose = closeMenus;
    readingControls = controls;
    initial = current = kind() === 'home' ? HOME : CLUB;
    shell = node('div', '', { id: 'kiwoun-track-viewport' });
    track = node('div', '', { id: 'kiwoun-track' });
    track.append(...slots.map(buildRail));
    shell.append(track);
    const scroll = scrollY;
    const focused = document.activeElement;
    slots[initial].content.replaceChildren(native);
    slots[initial].native = true;
    if (initial === CLUB) slots[CLUB].loadedHref = location.href;
    if (initial === HOME) {
      const search = toolbar.querySelector(globalThis.Okounguts.selectors.search);
      if (search) {
        search.classList.add('kiwoun-pane-home-search');
        native.querySelector(globalThis.Okounguts.selectors.outerMain)?.prepend(search);
      }
    }
    document.body.append(shell);
    document.documentElement.dataset.kiwounTrack = slots[initial].name;
    width = shell.clientWidth;
    position(-current * width);
    showActive(current);
    slots[current].content.scrollTop = scroll;
    if (native.contains(focused)) focused.focus({ preventScroll: true });
    updateHistory({ [trackKey]: current });
    new ResizeObserver(() => {
      if (shell.clientWidth === width) return;
      width = shell.clientWidth;
      animation?.cancel();
      position(-current * width);
    }).observe(shell);
    installTouch(shell, drag, release);
    document.addEventListener('click', followLink);
    addEventListener('message', receive);
    addEventListener('popstate', () => {
      const index = history.state?.[trackKey] ?? initial;
      if (pending) historyTarget = index;
      else void go(index, null, true);
    });
  }

  function open(index) {
    if (isManagedFrame()) {
      send(index === FAVORITES ? 'favorites' : 'settings');
      return true;
    }
    if (!shell) return false;
    searchClose?.();
    void go(index);
    return true;
  }

  globalThis.KiwounSliding = Object.freeze({
    prepare, isManagedFrame,
    openFavorites: () => open(FAVORITES),
    openSettings: () => open(SETTINGS),
    onMobileFavorites: () => phone.matches && kind() === 'favorites',
    canOpenThread: () => (Boolean(shell) && current === CLUB)
      || (isManagedFrame() && window.name === 'kiwoun-track-club'),
  });
})();
