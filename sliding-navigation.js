/* Cached portrait panes over native Okoun navigation. */
(() => {
  'use strict';

  const phone = matchMedia('(max-width: 767px) and (pointer: coarse)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const storage = globalThis.chrome?.storage?.local;
  let cache, cacheKey, account;
  const favorites = '/fav/topics';
  const manageQuery = '?kiwoun=manage';
  let list, status, filter, order, manage, getSettings, setOrder;
  let rows, recent = [], mode = 'favorites', loading, loadError, refreshQueued;

  const directoryHeadings = { active: 'Aktuální diskuse', new: 'Nové kluby', topics: 'Témata' };
  const tabLabels = { favorites: 'Oblíbené', active: 'Aktuální', new: 'Nové', recent: 'Nedávné', topics: 'Témata' };
  const tabs = new Map();
  let directory, directoryRequest, directoryError;
  let clubDirectory, directoryExpired, topicMode = 'topics', topicChoices, directoryControls;

  let selectedTopic, topicBack;
  const topicLists = new Map();

  const listPositions = new Map();

  function listKey(name, topic) {
    return name === 'topics' && topic ? topic.url.href : name;
  }

  function showList(name, topic = selectedTopic) {
    const previous = listKey(mode, selectedTopic);
    const next = listKey(name, topic);
    if (previous === next) return;
    const pane = slots[FAVORITES].content;
    listPositions.set(previous, { query: filter.value, top: pane.scrollTop });
    mode = name;
    selectedTopic = topic;
    const saved = listPositions.get(next);
    filter.value = saved?.query ?? '';
    render();
    pane.scrollTop = saved?.top ?? 0;
  }

  async function openTopic(item) {
    showList('topics', item);
    const href = item.url.href;
    if (!topicLists.has(href)) {
      topicLists.set(href, { loading: true });
      render();
      try {
        let clubs = await clubDirectory.visit(item);
        if (!clubs) {
          const root = await fetchDocument(href);
          const links = root.querySelectorAll(globalThis.Okounguts.selectors.favoriteBoard);
          const byPath = new Map();
          for (const link of links) {
            const url = boardUrl(link.getAttribute('href'));
            if (url) byPath.set(url.pathname, { url, name: link.textContent.trim() });
          }
          clubs = [...byPath.values()];
        }
        if (!directoryExpired) topicLists.set(href, { clubs });
      } catch {
        if (!directoryExpired) topicLists.set(href, { error: true });
      }
    }
    render();
  }

  async function fetchDocument(href) {
    const response = await fetch(href, { mode: 'same-origin', signal: AbortSignal.timeout(8000) });
    if (account && [401, 403].includes(response.status)) clubDirectory.invalidate();
    if (!response.ok) throw new Error();
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    return template.content;
  }

  function readDirectory(root) {
    const result = {};
    for (const heading of root.querySelectorAll('.main h3')) {
      const key = Object.keys(directoryHeadings).find(name => directoryHeadings[name] === heading.textContent.trim());
      const section = heading.nextElementSibling;
      if (key === 'topics' && section) {
        result.topics = [...section.querySelectorAll('a[href^="/topics/"]')].map(link => ({
          url: new URL(link.getAttribute('href'), location.origin), name: link.textContent.trim(), topic: true,
        }));
        continue;
      }
      if (!key || !section?.matches('ul')) continue;
      result[key] = [...section.querySelectorAll('li')].flatMap(row => {
        const link = [...row.querySelectorAll('a[href]')].find(a => boardUrl(a.getAttribute('href')));
        return link ? [{ url: boardUrl(link.getAttribute('href')), name: link.textContent.trim() }] : [];
      });
    }
    return result;
  }

  async function loadDirectory(force = false) {
    if (directoryExpired || (!force && directory?.[mode]) || directoryRequest) return;
    directoryError = false;
    directoryRequest = true;
    render();
    try {
      const root = await fetchDocument('/');
      if (account && globalThis.KiwounFavorites.accountName(root) !== account) {
        clubDirectory.invalidate();
        return;
      }
      directory = readDirectory(root);
      clubDirectory.setCatalog(directory.topics);
      directoryError = Object.keys(directoryHeadings).some(name => !directory[name]);
    } catch { directoryError = true; }
    finally { directoryRequest = false; render(); }
  }

  function selectMode(name) {
    showList(name === 'topics' ? topicMode : name);
    const button = tabs.get(name);
    if (button && current === FAVORITES) {
      const strip = button.parentElement;
      const outer = strip.getBoundingClientRect();
      const inner = button.getBoundingClientRect();
      strip.scrollLeft += Math.min(0, inner.left - outer.left) + Math.max(0, inner.right - outer.right);
    }
    if (directoryHeadings[name] && !directory?.[name]) void loadDirectory();
    if (name === 'recent') void globalThis.KiwounRecentClubs.read().then(clubs => {
      recent = clubs;
      if (mode === 'recent') render();
    });
  }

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

  function readCache() {
    if (!storage || !cacheKey) return Promise.resolve();
    return new Promise(resolve => {
      storage.get(cacheKey, data => {
        if (!rows && !loadError && !chrome.runtime.lastError && Array.isArray(data[cacheKey])) rows = data[cacheKey];
        resolve();
      });
    });
  }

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
    const isAll = mode === 'allClubs';
    for (const [name, button] of tabs) button.setAttribute('aria-pressed', String(mode === name || (isAll && name === 'topics')));
    topicChoices.group.hidden = mode !== 'topics' && !isAll;
    topicChoices.categories.setAttribute('aria-pressed', String(!isAll));
    topicChoices.all.setAttribute('aria-pressed', String(isAll));
    const index = isAll ? clubDirectory.view(filter.value) : null;
    directoryControls.group.hidden = !isAll;
    if (index) renderDirectoryControls(index);
    manage.hidden = order.hidden = mode !== 'favorites' || Boolean(loadError?.href);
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
    const inTopic = mode === 'topics' && selectedTopic;
    const topicList = inTopic && topicLists.get(selectedTopic.url.href);
    topicBack.hidden = !inTopic;
    if (inTopic) topicBack.textContent = '‹ ' + selectedTopic.name;
    let items;
    if (isAll) items = index.items.map(item => ({ ...item, url: new URL(item.path, location.origin) }));
    else if (mode === 'favorites') items = [...byPath.values()];
    else if (mode === 'recent') items = recent.map(({ path, name }) => byPath.get(path) || { url: boardUrl(path), name });
    else {
      const source = inTopic ? topicList?.clubs : directory?.[mode];
      items = (source ?? []).map(item => byPath.get(item.url.pathname.replace(/\/$/, '')) ?? item);
    }
    order.value = getSettings().sortFavorites;
    if (mode === 'favorites') globalThis.KiwounFavorites.sortEntries(items, order.value);
    const { favoriteHref, unreadHref } = globalThis.KiwounReadingNavigation;
    const visible = [];
    for (const item of items) {
      if (!item.url || (!isAll && !matches(item.name, filter.value))) continue;
      const unread = item.unread && boardUrl(item.unread.href);
      const title = node('a', item.name, { href: favoriteHref(item.url, unread, getSettings().jumpToUnread) });
      if (item.topic) {
        title.href = item.url.href;
        title.addEventListener('click', event => {
          if (!plainClick(event, title)) return;
          event.preventDefault();
          void openTopic(item);
        });
      } else title.dataset.club = item.url.pathname;
      const row = node('li');
      row.append(title);
      if (isAll && item.topics.length) {
        const labels = item.topics.join(', ');
        row.append(node('small', labels, { className: 'kiwoun-directory-topics', title: labels }));
      }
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
    if (directoryExpired && (mode === 'topics' || isAll)) {
      status.append(node('a', 'Obnovit přihlášení na Okounu', {
        href: globalThis.KiwounFavorites.loginDestination('/myBoards.jsp#kiwoun-login'),
        target: '_blank', rel: 'noopener',
      }));
    } else if (index && !index.total && directoryError) {
      const retry = node('button', 'Znovu načíst seznam témat', { type: 'button' });
      retry.addEventListener('click', () => void loadDirectory(true));
      status.append(retry);
    } else if (index) {
      if (!index.available) status.textContent = 'Index klubů je dostupný po přihlášení.';
      else if (!index.indexed) status.textContent = 'Index klubů zatím není vytvořen.';
      else if (!index.matches) status.textContent = 'V místním indexu nejsou žádné shody.';
      else if (index.matches > visible.length) status.textContent = `Zobrazeno ${visible.length} z ${index.matches} shod. Zpřesněte filtr.`;
    } else if (inTopic && (topicList?.error || !topicList?.loading)) {
      status.append(node('a', 'Otevřít téma na Okounu', { href: selectedTopic.url.href }));
      if (topicList?.error) topicLists.delete(selectedTopic.url.href);
    } else if (inTopic && topicList?.loading) status.textContent = 'Načítám kluby…';
    else if (mode === 'favorites' && !rows && loading) status.textContent = 'Načítám oblíbené…';
    else if (mode === 'favorites' && loadError) {
      if (loadError.href) {
        const { loginDestination, preserveDraft } = globalThis.KiwounFavorites;
        const link = node('a', 'Přihlásit se na Okounu', { href: loginDestination(loadError.href) });
        link.addEventListener('click', () => {
          const keepPage = preserveDraft() || [CLUB, THREAD].some(index => {
            const doc = slots[index].frame?.contentDocument;
            return doc && preserveDraft(doc);
          });
          if (keepPage) Object.assign(link, { target: '_blank', rel: 'noopener' });
        });
        status.append(link);
      }
      else status.textContent = rows ? 'Obnovení se nepodařilo.' : 'Oblíbené se nepodařilo načíst.';
    } else if (directoryHeadings[mode] && !directory?.[mode] && directoryRequest) status.textContent = 'Načítám kluby…';
    else if (directoryHeadings[mode] && !directory?.[mode] && directoryError) {
      const retry = node('button', 'Zkusit načíst znovu', { type: 'button' });
      retry.addEventListener('click', loadDirectory);
      status.append(retry);
    } else if (!visible.length) status.textContent = 'Žádné kluby.';
  }

  function renderDirectoryControls(index) {
    const { start, stop, clear, nativeSearch, progress } = directoryControls;
    start.hidden = !index.available || index.running;
    start.disabled = !index.total;
    start.textContent = index.remaining ? 'Pokračovat v indexaci'
      : index.updated ? 'Aktualizovat index' : 'Vytvořit index klubů';
    stop.hidden = !index.running;
    clear.hidden = !index.available || index.running || !(index.updated || index.remaining || index.incomplete);
    const query = filter.value.trim();
    nativeSearch.hidden = !query;
    nativeSearch.href = '/searchBoards.do?' + new URLSearchParams({ keyword: query });
    const count = index.total ? `${index.indexed} z ${index.total} témat v indexu` : `${index.indexed} témat v indexu`;
    const remaining = index.remaining ? ` · zbývá ${index.remaining}` : '';
    const incomplete = index.incomplete ? ` · témata s dalšími stránkami: ${index.incomplete}` : '';
    const last = index.updated ? ` · ${new Date(index.updated).toLocaleDateString('cs')}` : '';
    const result = {
      paused: 'Indexace pozastavena.', auth: 'Přihlášení na Okounu je potřeba obnovit.',
      rate: 'Okoun omezil požadavky. Pokračujte později.',
      storage: 'Index se nepodařilo uložit.', partial: 'Téma má další stránky. Dosavadní index zůstal uložený.',
      structure: 'Odpověď Okounu není úplná.', network: 'Téma se nepodařilo načíst.',
      busy: 'Indexace probíhá v jiné kartě.',
    };
    const label = index.running ? 'Indexuji… ' : '';
    const failure = index.failedTopic ? ` · ${index.failedTopic}` : '';
    const detail = index.reason ? ` · ${result[index.reason] || result.network}${failure}` : '';
    progress.textContent = index.available ? label + count + remaining + incomplete + last + detail : detail.replace(' · ', '');
  }

  async function refresh(afterReading = false) {
    if (loading) {
      if (afterReading) refreshQueued = true;
      return;
    }
    loadError = null;
    loading = new AbortController();
    if (!rows) render();
    const timeout = setTimeout(() => loading?.abort(), 8000);
    try {
      rows = await globalThis.KiwounFavorites.loadPaneRows(loading.signal, account);
      if (storage && cacheKey) storage.set({ [cacheKey]: rows }, () => { void chrome.runtime.lastError; });
    } catch (error) {
      loadError = error;
      if (error.href) {
        clubDirectory.invalidate();
        rows = undefined;
        if (storage && cacheKey) storage.remove(cacheKey, () => { void chrome.runtime.lastError; });
      }
    } finally {
      clearTimeout(timeout);
      loading = null;
      const pane = slots[FAVORITES].content;
      const top = pane.scrollTop;
      render();
      pane.scrollTop = top;
      if (refreshQueued) {
        refreshQueued = false;
        void refresh();
      }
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
  let messagesShortcut;
  let childReady = false;
  let homeHidden = false;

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
    if (isManagedFrame() && destination.origin !== location.origin
        && ['http:', 'https:'].includes(destination.protocol) && !link.hasAttribute('download')) {
      link.target = '_blank';
      link.relList.add('noopener');
      return;
    }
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
    const postId = link.closest(globalThis.Okounguts.selectors.posts)?.id;
    if (isManagedFrame() && window.name === 'kiwoun-track-club') {
      event.preventDefault();
      send('thread', { href: url.href, postId });
    } else if (shell && current === CLUB) {
      event.preventDefault();
      void openThread(url.href, postId);
    }
  }

  // Use the outer viewport throughout a swipe, including touches inside moving frames.
  function trackX(point) {
    return point.clientX + (window.frameElement?.getBoundingClientRect().left ?? 0);
  }

  function atRefreshTop(target) {
    const child = isManagedFrame();
    if (child ? !['home', 'club'].includes(kind()) : pending || current === SETTINGS) return false;
    const scroller = child ? document.scrollingElement : slots[current].content;
    if (!scroller || scroller.scrollTop > 1 || !scroller.contains(target)) return false;
    for (let el = target; el && el !== scroller; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return false;
    }
    return true;
  }

  async function refreshPane() {
    if (pending || current === SETTINGS) return;
    if (current === FAVORITES) {
      if (mode === 'allClubs') return;
      if (mode === 'favorites') return refresh();
      if (mode === 'recent') return selectMode('recent');
      if (mode === 'topics' && selectedTopic) {
        if (topicLists.get(selectedTopic.url.href)?.loading) return;
        topicLists.delete(selectedTopic.url.href);
        return openTopic(selectedTopic);
      }
      return loadDirectory(true);
    }
    const slot = slots[current];
    const doc = slot.native ? document : slot.frame?.contentDocument;
    if (!doc || !['club', 'home'].includes(kind(new URL(doc.URL)))) return;
    slot.href = doc.URL;
    mountNativePage(current, true);
  }

  function installTouch(documentRoot, onDrag, onRelease) {
    const refreshThreshold = 80;
    let touch, hint, armed = false;
    // A frame has its own visual viewport, but browser pinch zoom belongs to the top page.
    const viewport = window.top.visualViewport;
    const zoomed = () => (viewport?.scale ?? 1) > 1.01;
    function syncZoom() {
      document.documentElement.toggleAttribute('data-kiwoun-zoomed', zoomed());
      if (!zoomed() || !touch) return;
      if (touch.active && !touch.pull) onRelease(0);
      touch = null;
      pullHint(0);
    }
    function observeZoom() {
      syncZoom();
      viewport?.addEventListener('resize', syncZoom);
    }
    observeZoom();
    window.addEventListener('pageshow', observeZoom);
    window.addEventListener('pagehide', () => viewport?.removeEventListener('resize', syncZoom));
    function pullHint(distance) {
      if (!distance) {
        hint?.remove();
        hint = null;
        armed = false;
        return;
      }
      if (!hint) {
        hint = node('div', '', { className: 'kiwoun-pull-hint' });
        hint.setAttribute('aria-hidden', 'true');
        hint.append(node('span', '↻'));
        (shell || document.body).append(hint);
      }
      hint.style.setProperty('--kiwoun-pull-y', `${Math.min(52, distance * .65) - 44}px`);
      const ready = distance >= refreshThreshold;
      if (ready && !armed && !reducedMotion.matches) {
        hint.firstElementChild.animate([
          { rotate: '0deg' }, { rotate: '24deg' }, { rotate: '-14deg' }, { rotate: '0deg' },
        ], { duration: 240, easing: 'ease-in-out' });
      }
      armed = ready;
      hint.toggleAttribute('data-ready', ready);
    }
    let suppressUntil = 0;
    documentRoot.addEventListener('touchstart', event => {
      if (event.touches.length !== 1 || zoomed()) {
        if (touch?.active && !touch.pull) onRelease(0);
        touch = null;
        pullHint(0);
        return;
      }
      const inlinePhoto = event.target.matches('img') && event.target.closest('.item[id^="article-"] > .content');
      const table = event.target.closest('.kiwoun-table-scroll');
      if (event.target.closest('img, table, .kiwoun-table-scroll') &&
          (!inlinePhoto || (table && table.scrollWidth > table.clientWidth + 1))) return;
      if (getSelection()?.isCollapsed === false
          || document.querySelector('dialog[open], #kiwoun-overflow[open], .kiwoun-post-menu[open]')
          || event.target.closest('.kiwoun-club-tabs, input, button, select, textarea, video, pre, iframe, [contenteditable], .kiwoun-math-scroll-region')) return;
      const first = event.touches[0];
      if (first.clientX < 16 || first.clientX > innerWidth - 16) return;
      touch = { id: first.identifier, x: trackX(first), y: first.clientY, delta: 0, atTop: atRefreshTop(event.target) };
    }, { passive: true });
    documentRoot.addEventListener('touchmove', event => {
      if (!touch || event.touches.length !== 1) return;
      const point = event.touches[0];
      if (point.identifier !== touch.id) return;
      const dx = trackX(point) - touch.x;
      const dy = Math.abs(point.clientY - touch.y);
      if (!touch.active) {
        if (Math.max(Math.abs(dx), dy) < 8) return;
        touch.pull = touch.atTop && point.clientY > touch.y && dy > Math.abs(dx) * 1.4;
        if (!touch.pull && Math.abs(dx) < dy * 1.25) { touch = null; return; }
        touch.active = true;
      }
      if (event.cancelable) event.preventDefault();
      touch.delta = touch.pull ? Math.max(0, point.clientY - touch.y) : dx;
      if (touch.pull) pullHint(touch.delta);
      else onDrag(dx);
    }, { passive: false });
    function finish(event) {
      if (!touch || ![...event.changedTouches].some(point => point.identifier === touch.id)) return;
      const { active, delta, pull } = touch;
      touch = null;
      if (!active) return;
      suppressUntil = performance.now() + 300;
      if (pull) {
        pullHint(0);
        if (event.type === 'touchend' && delta >= refreshThreshold) {
          // A touch grants user activation on release, after the arrow reaches its threshold.
          if (event.isTrusted && navigator.userActivation?.isActive) navigator.vibrate?.(12);
          if (isManagedFrame()) send('refresh');
          else void refreshPane();
        }
      } else onRelease(event.type === 'touchcancel' ? 0 : delta);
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
    const root = document.documentElement;
    const identity = crypto.randomUUID();
    root.dataset.kiwounTrackChild = window.name.slice('kiwoun-track-'.length);
    root.dataset.kiwounTrackDocument = identity;
    addEventListener('pagehide', () => {
      // The iframe and WindowProxy survive native form and history navigation.
      window.frameElement?.dispatchEvent(new Event('kiwoun-frame-pagehide'));
    });
    addEventListener('pageshow', event => {
      if (event.persisted) send('paneReady', identity);
    });
    document.addEventListener('click', followLink);
    if (window.name === 'kiwoun-track-home') prepareHome();
    let queued, frame;
    installTouch(document, delta => {
      queued = delta;
      frame ??= requestAnimationFrame(() => { frame = undefined; send('drag', queued); });
    }, delta => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      send('release', delta);
    });
    send('paneReady', identity);
  }

  function applyTheme(theme) {
    const root = document.documentElement;
    if (isManagedFrame() && window.frameElement) {
      // The parent may have a live setting that has not reached frame storage yet.
      root.dataset.kiwounTheme = window.frameElement.ownerDocument.documentElement.dataset.kiwounTheme || theme;
      return;
    }
    root.dataset.kiwounTheme = theme;
    for (const slot of slots) {
      const frameRoot = slot.frame?.contentDocument?.documentElement;
      if (frameRoot) frameRoot.dataset.kiwounTheme = theme;
    }
  }

  function syncHome(hidden) {
    if (homeHidden === hidden) return;
    homeHidden = hidden;
    if (!track) return;
    slots[HOME].pane.hidden = hidden;
    animation?.cancel();
    if (hidden && current === HOME && !pending) void go(FAVORITES);
    else position(paneOffset(current));
  }

  function paneOffset(index) {
    const position = homeHidden && index > HOME ? index - 1 : index;
    return -position * width;
  }

  function position(value) {
    offset = value;
    track.style.translate = `${value}px`;
  }

  function swipeTarget(delta) {
    if (delta < 0 && (current === CLUB || (current === FAVORITES && !slots[CLUB].loadedHref))) return current;
    const step = Math.sign(delta);
    const adjacent = current - step;
    const next = homeHidden && adjacent === HOME ? adjacent - step : adjacent;
    return Math.max(0, Math.min(slots.length - 1, next));
  }

  function drag(delta) {
    if (pending || reducedMotion.matches || !Number.isFinite(delta)) return;
    if (swipeTarget(delta) === current) return position(paneOffset(current));
    position(Math.max(paneOffset(THREAD), Math.min(0, paneOffset(current) + delta)));
  }

  function release(delta) {
    if (pending || !Number.isFinite(delta)) return;
    const target = Math.abs(delta) >= Math.max(40, width * .14) ? swipeTarget(delta) : current;
    void go(target);
  }

  function assignPage(index, href) {
    const target = boardUrl(href);
    if (!target || ![CLUB, THREAD].includes(index)) return false;
    const slot = slots[index];
    if (slot.href === target.href) return true;
    slot.href = target.href;
    return true;
  }

  let returnPost;

  function finishPostReturn() {
    const target = returnPost;
    returnPost = null;
    if (!target || current !== CLUB) return;
    const club = slots[CLUB];
    const doc = club.native ? document : club.frame?.contentDocument;
    if (doc?.URL === target.clubUrl) {
      globalThis.KiwounReadingNavigation.focusPost(doc.getElementById(target.postId));
    }
  }

  function returnToPost(postId, clubUrl) {
    if (current !== THREAD || pending || returnPost) return;
    returnPost = { postId, clubUrl };
    if (history.state?.[trackKey] === THREAD && history.state.kiwounPreviousPane === CLUB) history.back();
    else void go(CLUB).then(finishPostReturn);
  }

  function showThreadCue() {
    const slot = slots[THREAD];
    const doc = slot.frame?.contentDocument;
    const title = doc?.querySelector('#kiwoun-toolbar .kiwoun-toolbar-title');
    if (!title) return;
    doc.querySelector('.kiwoun-thread-header-cue')?.remove();
    if (!slot.cue || doc.URL !== slot.href) return;
    title.after(slot.cue);
  }

  async function openThread(href, postId) {
    if (pending || !boardUrl(href)) return;
    const club = slots[CLUB];
    const doc = club.native ? document : club.frame?.contentDocument;
    const source = doc?.getElementById(postId)?.querySelector(':scope > .kiwoun-track-thread');
    const cue = node('button', '', { type: 'button', className: 'kiwoun-thread-header-cue' });
    cue.setAttribute('aria-label', 'Zpět na původní příspěvek');
    cue.title = 'Zpět na původní příspěvek';
    if (source?.href === href) {
      const clubUrl = doc.URL;
      cue.addEventListener('click', () => returnToPost(postId, clubUrl));
      for (const original of [...source.querySelectorAll('.kiwoun-parent-icon')].slice(-4)) {
        const badge = node('span', original.textContent, { className: 'kiwoun-parent-icon' });
        const picture = original.querySelector('canvas, img');
        if (picture) {
          const copy = node('canvas', '', { width: 32, height: 32 });
          copy.getContext('2d').drawImage(picture, 0, 0, 32, 32);
          badge.append(copy);
        }
        cue.append(badge);
      }
    }
    if (await go(THREAD, href)) {
      slots[THREAD].cue = cue.childElementCount ? cue : null;
      showThreadCue();
    }
  }

  function mountNativePage(index, force = false) {
    const slot = slots[index];
    const href = slot.href || (index === HOME ? new URL('/', location.origin).href : null);
    if (!href || (!force && slot.loadedHref === href) || (slot.native && !slot.href)) return;
    const iframe = node('iframe', '', { name: `kiwoun-track-${slot.name}`, title: slot.title, src: href });
    iframe.setAttribute('referrerpolicy', 'same-origin');
    iframe.dataset.kiwounPreparing = '';
    const fallback = node('p', '', { className: 'kiwoun-track-fallback', hidden: true });
    fallback.append(node('a', 'Otevřít na Okounu', { href, target: '_blank', rel: 'noopener' }));
    const loading = node('span', 'Načítám…', { className: 'kiwoun-track-loading' });
    loading.setAttribute('role', 'status');
    function finishLoading() {
      clearTimeout(preparationDeadline);
      loading.remove();
    }
    const showFallback = () => {
      if (!iframe.hasAttribute('data-kiwoun-preparing')) return;
      finishLoading();
      fallback.hidden = false;
      iframe.hidden = true;
    };
    const preparationDeadline = setTimeout(showFallback, 10000);
    let replacementDeadline;
    const finishReplacement = () => {
      clearTimeout(replacementDeadline);
      delete iframe.dataset.kiwounReplacing;
    };
    iframe.addEventListener('kiwoun-frame-pagehide', () => {
      if (slot.frame !== iframe || !iframe.isConnected) return;
      clearTimeout(replacementDeadline);
      iframe.dataset.kiwounReplacing = '';
      // Reveal the native result if Kiwoun cannot initialize it. Never resend its request.
      replacementDeadline = setTimeout(finishReplacement, 10000);
    });
    iframe.addEventListener('load', () => {
      if (!iframe.contentDocument?.body?.children.length) showFallback();
    });
    slot.reveal = () => {
      finishLoading();
      applyTheme(getSettings().theme);
      finishReplacement();
      fallback.hidden = true;
      iframe.hidden = false;
      delete iframe.dataset.kiwounPreparing;
    };
    slot.finishLoading?.();
    slot.finishLoading = () => { finishLoading(); finishReplacement(); };
    slot.loadedHref = href;
    slot.frame = iframe;
    slot.native = false;
    slot.content.replaceChildren(iframe, loading, fallback);
  }

  function populate(index, returningFromClub = false) {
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
        if (!rows && !returningFromClub) void refresh();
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
    if (homeHidden && index === HOME) index = FAVORITES;
    if (href && !assignPage(index, href)) return false;
    const previous = current;
    pending = true;
    // Swap before the target enters the viewport. Only its prepared frame
    // can cover the themed surface, never a previous destination's frame.
    if (href) mountNativePage(index);
    const end = paneOffset(index);
    if (!reducedMotion.matches && Math.abs(end - offset) > 1) {
      animation = track.animate([{ translate: `${offset}px` }, { translate: `${end}px` }],
        { duration: 140 + 115 * Math.min(1, Math.abs(end - offset) / width), easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards' });
      try { await animation.finished; } catch { /* Resize can cancel the snap. */ }
    }
    current = homeHidden && index === HOME ? FAVORITES : index;
    if (previous !== current && [CLUB, THREAD].includes(previous) && !getSettings().saveDrafts) {
      const old = slots[previous];
      globalThis.KiwounDrafts.discard(old.native ? old.content : old.frame?.contentDocument);
    }
    position(paneOffset(current));
    animation?.cancel();
    animation = null;
    showActive(current);
    const returningFromClub = current === FAVORITES && (previous === CLUB || previous === THREAD);
    populate(current, returningFromClub);
    if (returningFromClub) {
      void cache.then(() => refresh(true));
    }
    if (!fromHistory && previous !== current && historyTarget === undefined) updateHistory({ [trackKey]: current, kiwounPreviousPane: previous }, true);
    pending = false;
    if (historyTarget !== undefined) {
      const target = historyTarget;
      historyTarget = undefined;
      if (target !== current) return go(target, null, true);
    }
    if (previous !== current && document.activeElement !== slots[current].frame) {
      slots[current].pane.focus({ preventScroll: true });
    }
    return true;
  }

  function buildRail(slot) {
    const pane = node('section', '', { className: 'kiwoun-track-pane' });
    pane.dataset.pane = slot.name;
    pane.setAttribute('aria-label', slot.title);
    pane.tabIndex = -1;
    pane.addEventListener('keydown', event => {
      if (event.target !== pane || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      void go(swipeTarget(event.key === 'ArrowLeft' ? 1 : -1));
    });
    const content = node('div', '', { className: 'kiwoun-track-content' });
    if (slot.empty) content.append(node('p', slot.empty, { className: 'kiwoun-track-empty' }));
    pane.append(content);
    Object.assign(slot, { pane, content });
    return pane;
  }

  function buildList(container) {
    container.replaceChildren();
    const controls = node('div', '', { className: 'kiwoun-pane-tools' });
    const bar = node('div', '', { className: 'kiwoun-club-tabs' });
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Seznam klubů');
    for (const [name, label] of Object.entries(tabLabels)) {
      const button = node('button', label, { type: 'button' });
      button.addEventListener('click', () => selectMode(name));
      tabs.set(name, button);
      bar.append(button);
    }
    filter = node('input', '', { type: 'search', placeholder: 'Filtrovat kluby' });
    filter.setAttribute('aria-label', 'Filtrovat kluby');
    filter.addEventListener('input', render);
    order = node('select');
    order.setAttribute('aria-label', 'Řazení oblíbených klubů');
    globalThis.KiwounFavorites.fillOrderOptions(order);
    order.addEventListener('change', () => { setOrder(order.value); render(); });
    topicBack = node('button', '', { type: 'button' });
    topicBack.addEventListener('click', () => showList('topics', null));
    const choiceGroup = node('div', '', { className: 'kiwoun-pane-tools' });
    function topicChoice(name, label) {
      const button = node('button', label, { type: 'button' });
      button.addEventListener('click', () => {
        topicMode = name;
        showList(name);
      });
      choiceGroup.append(button);
      return button;
    }
    topicChoices = { group: choiceGroup, categories: topicChoice('topics', 'Kategorie'), all: topicChoice('allClubs', 'Všechny kluby') };
    const indexGroup = node('div', '', { className: 'kiwoun-index-controls' });
    const indexButtons = node('div', '', { className: 'kiwoun-pane-tools' });
    const start = node('button', '', { type: 'button' });
    const stop = node('button', 'Pozastavit indexaci', { type: 'button' });
    const clear = node('button', 'Vymazat index', { type: 'button' });
    const nativeSearch = node('a', 'Hledat na Okounu');
    const progress = node('p', '', { className: 'kiwoun-pane-status' });
    progress.setAttribute('role', 'status');
    start.addEventListener('click', () => void clubDirectory.start());
    stop.addEventListener('click', clubDirectory.cancel);
    clear.addEventListener('click', () => void clubDirectory.clear());
    indexButtons.append(start, stop, clear, nativeSearch);
    indexGroup.append(indexButtons, progress);
    directoryControls = { group: indexGroup, start, stop, clear, nativeSearch, progress };
    const shortcuts = node('div', '', { className: 'kiwoun-clubs-header' });
    shortcuts.append(bar);
    if (messagesShortcut) shortcuts.append(messagesShortcut.cloneNode(true));
    container.before(shortcuts);
    controls.append(topicBack, filter, order);
    status = node('p', '', { className: 'kiwoun-pane-status' });
    status.setAttribute('role', 'status');
    list = node('ul', '', { className: 'kiwoun-pane-list' });
    list.addEventListener('click', event => {
      const link = event.target.closest('a[data-club]');
      if (!link || !plainClick(event, link)) return;
      event.preventDefault();
      void go(CLUB, link.href);
    });
    manage = node('a', 'Správa oblíbených', { href: favorites + manageQuery, className: 'kiwoun-pane-manage' });
    container.append(choiceGroup, controls, indexGroup, status, list, manage);
    render();
  }

  function receive(event) {
    if (event.origin !== location.origin || event.data?.signal !== signal) return;
    const { type, value } = event.data;
    if (type === 'paneReady') {
      const ready = slots.find(candidate => candidate.frame?.contentWindow === event.source);
      if (!ready || !value || ready.frame.contentDocument?.documentElement?.dataset.kiwounTrackDocument !== value) return;
      if (account && globalThis.Okounguts.loginParts(ready.frame.contentDocument).password) clubDirectory.invalidate();
      ready.reveal();
      if (ready === slots[THREAD]) showThreadCue();
      return;
    }
    const slot = slots[current];
    if (event.source !== slot.frame?.contentWindow) return;
    if (type === 'refresh') void refreshPane();
    else if (type === 'drag') drag(value);
    else if (type === 'release') release(value);
    else if (type === 'thread' && current === CLUB) void openThread(value?.href, value?.postId);
    else if (type === 'club' && current === HOME) void go(CLUB, value);
    else if (type === 'home') void go(HOME);
    else if (type === 'favorites') void go(FAVORITES).then(ok => {
      if (ok && Object.hasOwn(directoryHeadings, value)) selectMode(value);
    });
    else if (type === 'settings') void go(SETTINGS);
  }

  function prepareHome(root = document) {
    directory = readDirectory(root);
    clubDirectory?.setCatalog(directory.topics);
    for (const heading of root.querySelectorAll('.main h3')) {
      const name = Object.keys(directoryHeadings).find(key => directoryHeadings[key] === heading.textContent.trim());
      if (!name || !directory[name]) continue;
      heading.hidden = true;
      heading.nextElementSibling.hidden = true;
    }
    const toolbar = root.querySelector('#kiwoun-toolbar');
    const title = toolbar?.querySelector('.kiwoun-toolbar-title');
    const overflow = toolbar?.querySelector('#kiwoun-overflow');
    if (!title || !overflow) return;
    toolbar.classList.add('kiwoun-home-header');
    const settings = node('button', '‹ Nastavení', { type: 'button' });
    const clubs = node('button', 'Kluby ›', { type: 'button' });
    settings.addEventListener('click', () => open(SETTINGS));
    clubs.addEventListener('click', () => open(FAVORITES));
    const right = node('div', '', { className: 'kiwoun-home-actions' });
    title.before(settings);
    title.after(right);
    right.append(clubs, overflow);
  }

  function prepare(settings, controls, closeMenus, saveOrder) {
    if (window !== window.top) { prepareChild(); return; }
    if (shell || !phone.matches || !controls || location.search === manageQuery) return;
    const page = kind();
    const guts = globalThis.Okounguts;
    const favoritesForm = guts.route().type === 'favorites' && !guts.loginParts().password
      ? document.querySelector(guts.selectors.favoriteMarkForm) : null;
    if (!favoritesForm && !['home', 'club'].includes(page)) return;
    const native = document.getElementById('body');
    const toolbar = document.getElementById('kiwoun-toolbar');
    if (!native || !toolbar) return;
    account = guts.loginParts().password ? '' : globalThis.KiwounFavorites.accountName();
    clubDirectory = globalThis.KiwounClubDirectory.create(account, () => {
      if (clubDirectory.view('').reason === 'auth') {
        directoryExpired = true;
        directory = null;
        topicLists.clear();
      }
      render();
    });
    addEventListener('pagehide', clubDirectory.cancel);
    cacheKey = account ? `kiwounSlidingFavorites:${location.origin}:${account}` : null;
    cache = readCache();
    messagesShortcut = toolbar.querySelector('.kiwoun-messages');
    getSettings = settings;
    setOrder = saveOrder;
    searchClose = closeMenus;
    readingControls = controls;
    initial = current = favoritesForm ? FAVORITES : page === 'home' ? HOME : CLUB;
    shell = node('div', '', { id: 'kiwoun-track-viewport' });
    track = node('div', '', { id: 'kiwoun-track' });
    track.append(...slots.map(buildRail));
    shell.append(track);
    const scroll = scrollY;
    const focused = document.activeElement;
    if (favoritesForm) {
      closeMenus();
      rows = globalThis.KiwounFavorites.readPaneRows(favoritesForm);
      if (storage && cacheKey && !guts.route().unreadOnly) storage.set({ [cacheKey]: rows }, () => { void chrome.runtime.lastError; });
      native.classList.add('kiwoun-track-source');
    } else {
      slots[initial].content.replaceChildren(native);
      slots[initial].native = true;
    }
    if (initial === CLUB) slots[CLUB].loadedHref = location.href;
    if (initial === HOME) prepareHome(native);
    slots[HOME].pane.hidden = homeHidden;
    if (homeHidden && initial === HOME) initial = current = FAVORITES;
    document.body.append(shell);
    document.documentElement.dataset.kiwounTrack = slots[initial].name;
    width = shell.clientWidth;
    position(paneOffset(current));
    showActive(current);
    populate(current);
    slots[current].content.scrollTop = scroll;
    if (!favoritesForm && native.contains(focused)) focused.focus({ preventScroll: true });
    updateHistory({ [trackKey]: current });
    new ResizeObserver(() => {
      if (shell.clientWidth === width) return;
      width = shell.clientWidth;
      animation?.cancel();
      position(paneOffset(current));
    }).observe(shell);
    installTouch(shell, drag, release);
    document.addEventListener('click', followLink);
    addEventListener('message', receive);
    addEventListener('popstate', () => {
      const index = history.state?.[trackKey] ?? initial;
      if (pending) historyTarget = index;
      else void go(index, null, true).then(finishPostReturn);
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
    prepare, isManagedFrame, syncHome, applyTheme,
    openFavorites: () => open(FAVORITES),
    openSettings: () => open(SETTINGS),
    onMobileFavorites: () => phone.matches && kind() === 'favorites',
    onMobileFavoritesManagement: () => phone.matches && location.search === manageQuery,
    canOpenThread: () => Boolean(shell && slots[CLUB].native)
      || (isManagedFrame() && window.name === 'kiwoun-track-club'),
  });
})();
