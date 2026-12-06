/* Kiwoun favourites drawer and native list loading. */
(() => {
  'use strict';

  const FAVORITE_ORDERS = [
    ['native', 'Podle Okounu'],
    ['alphabetical', 'Abecedně'],
    ['unread-native', 'Nové nahoře · podle Okounu'],
    ['unread-alphabetical', 'Nové nahoře · abecedně'],
    ['unread-count', 'Nejvíc nových nahoře'],
  ];
  const FAVORITES_RETURN_KEY = 'kiwounFavoritesReturn';
  const LOGIN_HASH = '#kiwoun-login';
  const desktopFavorites = matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
  const nativeHrefs = new WeakMap();

  const hasOrder = value => FAVORITE_ORDERS.some(([order]) => order === value);

  class LoginRequired extends Error {
    constructor(url) {
      super('Okoun requires sign-in');
      url.hash = LOGIN_HASH;
      this.href = url.href;
    }
  }

  function loginDestination(href) {
    const target = new URL(href, location.href);
    if (target.pathname === location.pathname && target.search === location.search) {
      // A fragment-only navigation cannot refresh the native login form.
      target.pathname = target.pathname === '/myBoards.jsp' ? '/' : '/myBoards.jsp';
      target.search = '';
    }
    return target.href;
  }

  function preserveDraft(doc = document) {
    const { composerParts, messagesParts } = globalThis.Okounguts;
    const { body, title } = composerParts(doc);
    const message = messagesParts(doc);
    return Boolean(doc.location?.pathname === '/postArticle.do' || doc.location?.pathname === '/postMessage.do'
      || body?.value || title?.value || message.body?.value || message.recipient?.value
      || message.form?.elements.namedItem('title')?.value
      || [...doc.querySelectorAll('.replyForm textarea, .replyForm input[name="title"]')].some(field => field.value));
  }

  function accountName(scope = document) {
    return scope.querySelector('.head .user b')?.textContent.trim() || '';
  }

  function normalizeOrder(value) {
    if (value === true) return 'alphabetical';
    return hasOrder(value) ? value : 'native';
  }

  const collator = new Intl.Collator('cs');
  const byName = (a, b) => collator.compare(a.name, b.name);
  const unreadFirst = (a, b) => b.unreadRank - a.unreadRank;
  const comparators = {
    alphabetical: byName,
    'unread-native': unreadFirst,
    'unread-alphabetical': (a, b) => unreadFirst(a, b) || byName(a, b),
    'unread-count': (a, b) => unreadFirst(a, b) || (b.unreadCount ?? -1) - (a.unreadCount ?? -1),
  };

  function sortEntries(entries, order) {
    const compare = comparators[normalizeOrder(order)];
    return compare ? entries.sort(compare) : entries;
  }

  function fillOrderOptions(select) {
    for (const [value, label] of FAVORITE_ORDERS) select.add(new Option(label, value));
  }

  function favoriteUnreadCount(label) {
    const number = /^(\d+(?:[ \u00a0\u202f]\d{3})*)(?:\s+nov(?:ý|é|ých))?$/iu.exec(label)?.[1];
    if (!number) return null;
    const count = Number(number.replace(/\s/g, ''));
    return Number.isSafeInteger(count) ? count : null;
  }

  function isSameTabClick(event, anchor) {
    return !event.defaultPrevented && event.button === 0 && !event.ctrlKey && !event.metaKey
      && !event.shiftKey && !event.altKey && (!anchor.target || anchor.target === '_self')
      && !anchor.hasAttribute('download');
  }

  function saveFavoritesReturn(snapshot) {
    const state = history.state;
    if (state !== null && Object.getPrototypeOf(state) !== Object.prototype) return;
    const next = { ...state };
    if (snapshot) next[FAVORITES_RETURN_KEY] = snapshot;
    else {
      if (!Object.hasOwn(next, FAVORITES_RETURN_KEY)) return;
      delete next[FAVORITES_RETURN_KEY];
    }
    try {
      history.replaceState(next, '');
    } catch {
      // History can reject writes. The native club link still navigates.
    }
  }

  function readFavoriteRow(row, base, parseUrl) {
    function boardLink(anchor) {
      const href = nativeHrefs.get(anchor) ?? anchor?.getAttribute('href');
      const text = anchor?.textContent.trim();
      if (!href || !text) return null;
      const url = parseUrl(href, base);
      if (!url || url.origin !== location.origin || url.username || url.password) return null;
      const { boardId, unreadOnly } = globalThis.Okounguts.route(url);
      return boardId ? { anchor, url, text, boardId, unreadOnly } : null;
    }

    const board = boardLink(row.board);
    if (!board) return null;
    const others = [...row.element.querySelectorAll('a[href]')]
      .filter(anchor => anchor !== row.board).map(boardLink).filter(link => link?.boardId === board.boardId);
    const unread = others.find(link => favoriteUnreadCount(link.text) !== null)
      || others.find(link => link.anchor === row.unread)
      || others.find(link => link.unreadOnly);
    return { board, unread };
  }

  function updateNativeLinks(jumpToUnread, parseUrl) {
    const { favoriteHref, unreadHref } = globalThis.KiwounReadingNavigation;
    function setDestination(link, href) {
      const { anchor, url } = link;
      const original = nativeHrefs.get(anchor) ?? anchor.getAttribute('href');
      const destination = href === url.href ? original : href.slice(location.origin.length);
      if (anchor.getAttribute('href') === destination) return;
      nativeHrefs.set(anchor, original);
      anchor.setAttribute('href', destination);
    }
    for (const row of globalThis.Okounguts.favoritesParts().rows) {
      const pair = readFavoriteRow(row, location.href, parseUrl);
      if (!pair) continue;
      const { board, unread } = pair;
      setDestination(board, favoriteHref(board.url, unread?.url, jumpToUnread));
      if (unread) setDestination(unread, unreadHref(unread.url));
    }
  }

  async function loadFavoriteRows(href, signal, parseUrl, account) {
    const guts = globalThis.Okounguts;
    const response = await fetch(href, {
      mode: 'same-origin', credentials: 'same-origin', cache: 'no-store', signal,
    });
    const url = new URL(response.url);
    if (url.origin !== location.origin) throw new Error();
    if (response.ok && ['/login', '/login.jsp'].includes(url.pathname)) throw new LoginRequired(url);
    if (response.status === 401) throw new LoginRequired(new URL('/myBoards.jsp', url));
    if (!response.ok && response.status !== 403) throw new Error();
    const fragment = document.createElement('template');
    fragment.innerHTML = await response.text();
    const login = guts.loginParts(fragment.content);
    if (login.username && login.password) throw new LoginRequired(url);
    const form = fragment.content.querySelector(guts.selectors.favoriteMarkForm);
    if (!form || !response.ok || !['/fav/topics', '/favourites.jsp'].includes(url.pathname)
        || guts.route(url).unreadOnly !== guts.route(new URL(href, location.href)).unreadOnly) throw new Error();
    if (account && accountName(fragment.content) !== account) throw new LoginRequired(url);

    return parseRows(form, url, parseUrl);
  }

  function parseRows(form, base, parseUrl) {
    const rows = new Map();
    for (const row of globalThis.Okounguts.favoritesParts(form).rows) {
      const pair = readFavoriteRow(row, base, parseUrl);
      if (pair && !rows.has(pair.board.boardId)) rows.set(pair.board.boardId, pair);
    }
    return rows;
  }

  function parsePaneUrl(href, base) {
    try { return new URL(href, base); }
    catch { return null; }
  }

  function paneRows(rows) {
    return [...rows.values()].map(({ board, unread }) => ({
      name: board.text,
      href: board.url.href,
      unread: unread ? { text: unread.text, href: unread.url.href } : null,
    }));
  }

  function readPaneRows(form) {
    return paneRows(parseRows(form, location.href, parsePaneUrl));
  }

  async function loadPaneRows(signal, account) {
    return paneRows(await loadFavoriteRows('/fav/topics', signal, parsePaneUrl, account));
  }

  function mount(wrapper, anchor, { element, parseUrl, getSettings, updateSettings, closeMenus, showLogin }) {
    const panel = element('section', { id: 'kiwoun-favorites-panel', hidden: true, tabIndex: -1 });
    panel.setAttribute('aria-label', 'Oblíbené kluby');
    const heading = element('div', { className: 'kiwoun-settings-heading' });
    const fullPage = element('a', { href: anchor.href }, 'Všechny oblíbené kluby');
    const close = element('button', { type: 'button' }, 'Zavřít');
    heading.append(fullPage, close);
    const modes = element('div', { className: 'kiwoun-favorites-modes' });
    modes.setAttribute('role', 'group');
    modes.setAttribute('aria-label', 'Seznam klubů');
    const favoritesMode = element('button', { type: 'button' }, 'Oblíbené');
    const recentMode = element('button', { type: 'button' }, 'Nedávné');
    modes.append(favoritesMode, recentMode);
    const tools = element('div', { className: 'kiwoun-favorites-tools', hidden: true });
    const filter = element('input', { type: 'search', placeholder: 'Filtrovat kluby' });
    filter.setAttribute('aria-label', 'Filtrovat oblíbené kluby');
    const order = element('select');
    order.setAttribute('aria-label', 'Řazení oblíbených klubů');
    fillOrderOptions(order);
    tools.append(filter, order);
    const status = element('p');
    status.setAttribute('role', 'status');
    const unreadStatus = element('p');
    unreadStatus.setAttribute('role', 'status');
    const list = element('ul');
    panel.append(heading, modes, tools, unreadStatus, status, list);
    wrapper.append(panel);
    anchor.setAttribute('aria-controls', panel.id);
    anchor.setAttribute('aria-expanded', 'false');
    let active;
    let entries = [];
    let recents = [];
    let recentEntries = [];
    let showingRecents = false;
    let recentReady = false;
    let favoriteReady = false;
    let loadError = '';
    let restored = false;
    let loginHref;
    const searchKey = text => text.toLocaleLowerCase('cs').normalize('NFD').replace(/\p{M}/gu, '');
    const { favoriteHref, unreadHref } = globalThis.KiwounReadingNavigation;
    function makeEntry(board, { unread, countLink, unreadCount = null, unreadRank = 0, showUnknown = true }) {
      const name = board.text;
      const item = element('li');
      item.dataset.board = board.url.origin + board.url.pathname.replace(/\/$/, '');
      const title = element('a', {}, name);
      item.append(title);
      if (unread) {
        const label = countLink ? unread.text : 'Nové';
        const shortcut = element('a', { href: unreadHref(unread.url) }, label);
        shortcut.setAttribute('aria-label', `Nepřečtené v klubu ${name}: ${label}`);
        item.append(shortcut);
      } else if (showUnknown && unreadCount === null) {
        const label = 'Počet nepřečtených neznámý';
        const unknown = element('span', { className: 'kiwoun-unread-unknown', title: label }, '?');
        unknown.setAttribute('role', 'img');
        unknown.setAttribute('aria-label', label);
        item.append(unknown);
      }
      return { name, key: searchKey(name), item, title, board, unread, unreadCount, unreadRank };
    }
    function buildRecentEntries() {
      const byId = new Map(entries.map(entry => [entry.board.boardId, entry]));
      recentEntries = recents.map(({ path, name }) => {
        const url = new URL(path, location.origin);
        const { boardId } = globalThis.Okounguts.route(url);
        return byId.get(boardId) || makeEntry({ url, text: name }, { showUnknown: false });
      });
    }
    function updateLinks() {
      for (const { title, board, unread } of showingRecents ? recentEntries : entries) {
        title.href = favoriteHref(board.url, unread?.url, getSettings().jumpToUnread);
      }
    }
    function renderFavorites() {
      if (loginHref) return;
      const displayed = showingRecents ? recentEntries : entries;
      const ready = showingRecents ? recentReady : favoriteReady;
      favoritesMode.setAttribute('aria-pressed', String(!showingRecents));
      recentMode.setAttribute('aria-pressed', String(showingRecents));
      tools.hidden = displayed.length === 0;
      order.hidden = showingRecents;
      unreadStatus.hidden = showingRecents;
      const query = searchKey(filter.value.trim());
      const visible = displayed.filter(entry => entry.key.includes(query));
      if (!showingRecents) sortEntries(visible, order.value);
      updateLinks();
      list.replaceChildren(...visible.map(entry => entry.item));
      if (!showingRecents && loadError) status.textContent = loadError;
      else if (!ready) status.textContent = showingRecents ? 'Načítám nedávné kluby…' : 'Načítám oblíbené kluby…';
      else if (visible.length) status.textContent = '';
      else if (displayed.length) status.textContent = 'Žádné odpovídající kluby.';
      else status.textContent = showingRecents ? 'Žádné nedávno navštívené kluby.' : 'Žádné oblíbené kluby.';
    }
    favoritesMode.addEventListener('click', () => {
      showingRecents = false;
      renderFavorites();
    });
    recentMode.addEventListener('click', () => {
      showingRecents = true;
      renderFavorites();
    });
    filter.addEventListener('input', renderFavorites);
    order.addEventListener('change', () => {
      updateSettings({ sortFavorites: order.value });
      renderFavorites();
    });
    list.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || !isSameTabClick(event, link) || link.href.split('#')[0] === location.href.split('#')[0]) return;
      const row = link.closest('li');
      saveFavoritesReturn({
        source: location.href, board: row.dataset.board, unread: link !== row.firstElementChild,
        filter: filter.value, order: order.value, recent: showingRecents, scroll: panel.scrollTop,
        offset: row.getBoundingClientRect().top - panel.getBoundingClientRect().top,
      });
    });
    function restoreFavoritePosition(snapshot) {
      const row = [...list.children].find(item => item.dataset.board === snapshot.board);
      const link = (snapshot.unread && row?.querySelector('a:nth-child(2)')) || row?.firstElementChild;
      const top = row ? panel.scrollTop + row.getBoundingClientRect().top - panel.getBoundingClientRect().top - snapshot.offset
        : snapshot.scroll;
      panel.scrollTop = top;
      (link || panel).focus({ preventScroll: true });
    }
    function hideFavorites() {
      if (panel.hidden) return;
      active?.abort();
      active = null;
      restored = false;
      panel.hidden = true;
      tools.hidden = true;
      filter.value = '';
      entries = [];
      recents = [];
      recentEntries = [];
      recentReady = favoriteReady = false;
      loadError = '';
      loginHref = undefined;
      list.replaceChildren();
      anchor.setAttribute('aria-expanded', 'false');
      delete document.documentElement.dataset.kiwounFavoritesDock;
    }
    function closeDrawer(restoreFocus = false) {
      if (panel.hidden || (desktopFavorites.matches && !restoreFocus)) return;
      saveFavoritesReturn(null);
      hideFavorites();
      if (desktopFavorites.matches) updateSettings({ desktopFavoritesOpen: false });
      if (restoreFocus) anchor.focus({ preventScroll: true });
    }
    function openLogin(href) {
      closeDrawer(true);
      if (showLogin()) return;
      location.assign(loginDestination(href));
    }
    function presentLogin(href, focus) {
      const preservePage = preserveDraft();
      if (focus && !preservePage) {
        openLogin(href);
        return;
      }
      loginHref = href;
      modes.hidden = tools.hidden = true;
      unreadStatus.hidden = true;
      list.replaceChildren();
      const link = element('a', { href: loginDestination(href) }, 'Přihlásit se na Okounu');
      if (preservePage) {
        link.target = '_blank';
        link.rel = 'noopener';
      }
      status.replaceChildren(link);
      if (focus) link.focus({ preventScroll: true });
    }
    async function openFavorites(focus, snapshot) {
      panel.hidden = false;
      anchor.setAttribute('aria-expanded', 'true');
      if (desktopFavorites.matches) document.documentElement.dataset.kiwounFavoritesDock = 'true';
      if (focus) panel.focus({ preventScroll: true });
      showingRecents = snapshot?.recent === true;
      filter.value = snapshot?.filter ?? '';
      order.value = hasOrder(snapshot?.order) ? snapshot.order : getSettings().sortFavorites;
      modes.hidden = false;
      unreadStatus.textContent = '';
      const request = new AbortController();
      active = request;
      renderFavorites();
      const recentLoad = globalThis.KiwounRecentClubs.read().then(clubs => {
        if (active !== request) return;
        recents = clubs;
        recentReady = true;
        buildRecentEntries();
        if (showingRecents) renderFavorites();
      });
      const timeout = setTimeout(() => request.abort(), 8000);
      try {
        const [all, unreadRows] = await Promise.all([
          loadFavoriteRows(anchor.href, request.signal, parseUrl),
          loadFavoriteRows('/fav/topics?unread', request.signal, parseUrl).catch(() => null),
        ]);
        if (active !== request) return;
        if (unreadRows) {
          for (const [boardId, row] of unreadRows) {
            if (!all.has(boardId)) all.set(boardId, row);
          }
        } else {
          unreadStatus.textContent = 'Aktuální počty nových příspěvků se nepodařilo načíst.';
        }
        for (const [boardId, row] of all) {
          const { board } = row;
          const latest = unreadRows?.get(boardId);
          const unread = unreadRows ? latest && (latest.unread || row.unread) : row.unread;
          const countLink = unreadRows ? latest?.unread : row.unread;
          const unreadCount = unreadRows && !latest ? 0 : favoriteUnreadCount(countLink?.text ?? '');
          // A shortcut or presence in the fresh unread list can establish unread
          // activity even when the exact count is missing.
          const unreadRank = unreadCount === 0 ? 1 : latest || unread ? 2 : 0;
          entries.push(makeEntry(board, { unread, countLink, unreadCount, unreadRank }));
        }
        favoriteReady = true;
        await recentLoad;
        if (active !== request) return;
        buildRecentEntries();
        renderFavorites();
        if (snapshot) restoreFavoritePosition(snapshot);
      } catch (error) {
        if (active === request) {
          request.abort();
          if (error instanceof LoginRequired) presentLogin(error.href, focus);
          else {
            loadError = 'Seznam nelze načíst. Otevřete stránku oblíbených klubů.';
            renderFavorites();
            await recentLoad;
            if (snapshot?.recent && active === request) restoreFavoritePosition(snapshot);
          }
        }
      } finally {
        clearTimeout(timeout);
        if (active === request) active = null;
      }
    }
    close.addEventListener('click', () => closeDrawer(true));
    anchor.addEventListener('click', event => {
      if (!isSameTabClick(event, anchor)) return;
      event.preventDefault();
      if (showLogin()) return;
      if (loginHref) {
        presentLogin(loginHref, true);
        return;
      }
      if (panel.hidden && globalThis.KiwounSliding.openFavorites()) return;
      if (!panel.hidden) {
        closeDrawer(true);
        return;
      }
      closeMenus();
      void openFavorites(true);
      if (desktopFavorites.matches) updateSettings({ desktopFavoritesOpen: true });
    });
    function syncDesktop() {
      if (!desktopFavorites.matches) return;
      if (getSettings().desktopFavoritesOpen && panel.hidden) void openFavorites(false);
      else if (!getSettings().desktopFavoritesOpen && !restored) hideFavorites();
    }
    desktopFavorites.addEventListener('change', () => {
      hideFavorites();
      syncDesktop();
    });
    function restoreFavorites() {
      const snapshot = history.state?.[FAVORITES_RETURN_KEY];
      if (snapshot?.source !== location.href || typeof snapshot.board !== 'string'
          || typeof snapshot.filter !== 'string' || !Number.isFinite(snapshot.scroll) || !Number.isFinite(snapshot.offset)) return;
      restored = true;
      if (panel.hidden) void openFavorites(false, snapshot);
      else if (!active) restoreFavoritePosition(snapshot);
    }
    window.addEventListener('pageshow', event => {
      if (event.persisted) requestAnimationFrame(restoreFavorites);
    });
    if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') restoreFavorites();
    else saveFavoritesReturn(null);
    syncDesktop();
    return {
      close: closeDrawer,
      syncDesktop,
      updateLinks,
      handleEscape() {
        if (panel.hidden || (desktopFavorites.matches && !panel.contains(document.activeElement))) return false;
        closeDrawer(true);
        return true;
      },
    };
  }

  globalThis.KiwounFavorites = Object.freeze({ mount, sortEntries, fillOrderOptions, favoriteUnreadCount,
    normalizeOrder, updateNativeLinks, loadPaneRows, readPaneRows, loginDestination, preserveDraft, accountName, LOGIN_HASH });
})();
