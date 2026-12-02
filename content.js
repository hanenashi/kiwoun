/* Kiwoun: native Okoun controls, bundled styling, local preferences. */
(() => {
  'use strict';
  if (globalThis.__kiwounLoaded) return;
  globalThis.__kiwounLoaded = true;

  const DEFAULTS = Object.freeze({
    fontSize: 18, theme: 'light', jumpToUnread: true, sortFavorites: 'native', desktopFavoritesOpen: false,
  });
  const MIN_FONT_SIZE = 12;
  const MAX_FONT_SIZE = 36;
  const THEMES = [['light', 'Světlý'], ['dark', 'Tmavý'], ['system', 'Podle zařízení'], ['classic', 'Klasický Okoun']];
  const FAVORITE_ORDERS = [
    ['native', 'Podle Okounu'],
    ['alphabetical', 'Abecedně'],
    ['unread-native', 'Nové nahoře · podle Okounu'],
    ['unread-alphabetical', 'Nové nahoře · abecedně'],
    ['unread-count', 'Nejvíc nových nahoře'],
  ];
  const STORAGE_KEY = 'kiwounSettings';
  const FAVORITES_RETURN_KEY = 'kiwounFavoritesReturn';
  const desktopFavorites = matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
  let settings = { ...DEFAULTS };
  let timer;
  let controls;
  let closeFavorites;
  let syncDesktopFavorites;
  let toolbarMenu;
  let threadView;
  let preferencesReady = !globalThis.chrome?.storage?.local;
  let entryDecided = false;

  function normalize(value) {
    const favoriteOrder = value?.sortFavorites === true ? 'alphabetical' : value?.sortFavorites;
    return {
      fontSize: Number.isInteger(value?.fontSize) && value.fontSize >= MIN_FONT_SIZE
        && value.fontSize <= MAX_FONT_SIZE ? value.fontSize : DEFAULTS.fontSize,
      theme: THEMES.some(([name]) => name === value?.theme) ? value.theme : DEFAULTS.theme,
      jumpToUnread: typeof value?.jumpToUnread === 'boolean' ? value.jumpToUnread : DEFAULTS.jumpToUnread,
      sortFavorites: FAVORITE_ORDERS.some(([order]) => order === favoriteOrder) ? favoriteOrder : DEFAULTS.sortFavorites,
      desktopFavoritesOpen: value?.desktopFavoritesOpen === true,
    };
  }

  function applySettings(value) {
    settings = normalize(value);
    if (document.documentElement) {
      document.documentElement.style.setProperty('--kiwoun-font-size', `${settings.fontSize}px`);
      document.documentElement.dataset.kiwounTheme = settings.theme;
    }
    if (controls) {
      controls.font.value = String(settings.fontSize);
      controls.fontExact.value = String(settings.fontSize);
      controls.theme.value = settings.theme;
      controls.jump.checked = settings.jumpToUnread;
      controls.size.textContent = `${settings.fontSize} px`;
    }
    syncDesktopFavorites?.();
  }

  function saveSettings(value) {
    applySettings(value);
    if (!globalThis.chrome?.storage?.local) {
      if (controls) controls.status.textContent = 'Nastavení nelze uložit v tomto prohlížeči.';
      return;
    }
    chrome.storage.local.set({ [STORAGE_KEY]: settings }, () => {
      if (controls) controls.status.textContent = chrome.runtime.lastError
        ? 'Nastavení se nepodařilo uložit.' : 'Uloženo v tomto prohlížeči.';
    });
  }

  function ensureViewport() {
    if (!document.head) return;
    let viewport = document.querySelector('meta[name="viewport"]');
    if (!viewport) {
      viewport = document.createElement('meta');
      viewport.name = 'viewport';
      document.head.prepend(viewport);
    }
    // Keep browser zoom available, including Android accessibility zoom.
    if (viewport.content !== 'width=device-width, initial-scale=1') {
      viewport.content = 'width=device-width, initial-scale=1';
    }
  }

  function element(tag, props = {}, text = '') {
    const node = document.createElement(tag);
    Object.assign(node, props);
    if (text) node.textContent = text;
    return node;
  }

  function parseUrl(href, base) {
    try {
      return new URL(href, base);
    } catch {
      return null;
    }
  }

  function icon(kind) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.classList.add('kiwoun-icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    if (kind === 'menu') {
      for (const cy of [5, 12, 19]) {
        const dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('cx', '12');
        dot.setAttribute('cy', String(cy));
        dot.setAttribute('r', '1');
        svg.append(dot);
      }
    } else {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', kind === 'star'
        ? 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z'
        : 'M14.5 4.5l5 5M4 20l4.5-1 11-11a3.5 3.5 0 0 0-5-5l-11 11L4 20z');
      svg.append(path);
    }
    return svg;
  }

  function makeSelect(id, labelText, options) {
    const label = element('label', { htmlFor: id }, labelText);
    const select = element('select', { id });
    for (const [value, text] of options) select.append(element('option', { value }, text));
    label.append(select);
    return { label, select };
  }

  function mountSettings() {
    if (!document.body || controls) return;
    const root = element('div', { id: 'kiwoun-root' });
    const toggle = element('button', { id: 'kiwoun-toggle', type: 'button' }, 'Čtení');
    const size = element('span', { className: 'kiwoun-menu-size' });
    toggle.append(size);
    toggle.setAttribute('aria-controls', 'kiwoun-settings');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Nastavení Kiwoun');
    const panel = element('section', { id: 'kiwoun-settings', hidden: true });
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'kiwoun-settings-title');
    const title = element('h2', { id: 'kiwoun-settings-title', tabIndex: -1 }, 'Čtení na Okounu');
    const close = element('button', { id: 'kiwoun-close', type: 'button' }, 'Zavřít');
    const heading = element('div', { className: 'kiwoun-settings-heading' });
    heading.append(title, close);
    const font = element('input', {
      id: 'kiwoun-font-size', type: 'range', min: MIN_FONT_SIZE, max: MAX_FONT_SIZE, step: 1,
    });
    const fontExact = element('input', {
      id: 'kiwoun-font-exact', type: 'number', inputMode: 'numeric', required: true,
      min: MIN_FONT_SIZE, max: MAX_FONT_SIZE, step: 1,
    });
    fontExact.setAttribute('aria-label', 'Přesná velikost textu v pixelech');
    const fontRow = element('div', { className: 'kiwoun-font-row' });
    fontRow.append(font, fontExact, element('span', {}, 'px'));
    const jump = element('input', { id: 'kiwoun-jump-unread', type: 'checkbox' });
    const jumpLabel = element('label', { htmlFor: jump.id, className: 'kiwoun-checkbox' });
    jumpLabel.append(jump, ' Při otevření klubu přeskočit na nejstarší nepřečtený');
    const theme = makeSelect('kiwoun-theme', 'Vzhled', THEMES);
    const reset = element('button', { id: 'kiwoun-reset', type: 'button' }, 'Obnovit výchozí');
    const status = element('p', { id: 'kiwoun-status' });
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    panel.append(heading, element('label', { htmlFor: font.id }, 'Velikost textu'),
      fontRow, jumpLabel, theme.label, reset, status);
    root.append(toggle, panel);
    const header = document.querySelector('.head');
    (header || document.body).append(root);
    const setOpen = open => {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) font.focus({ preventScroll: true });
      else toggle.focus();
    };
    controls = { root, panel, toggle, size, font, fontExact, jump, theme: theme.select, status, setOpen };
    applySettings(settings);
    toggle.addEventListener('click', () => {
      if (!toolbarMenu) setOpen(panel.hidden);
    });
    close.addEventListener('click', () => setOpen(false));
    font.addEventListener('input', () => applySettings({ ...settings, fontSize: font.valueAsNumber }));
    font.addEventListener('change', () => saveSettings({ ...settings, fontSize: font.valueAsNumber }));
    fontExact.addEventListener('change', () => {
      if (fontExact.validity.valid) saveSettings({ ...settings, fontSize: fontExact.valueAsNumber });
      else fontExact.value = String(settings.fontSize);
    });
    fontExact.addEventListener('keydown', event => {
      if (event.key === 'Enter') fontExact.blur();
    });
    jump.addEventListener('change', () => saveSettings({ ...settings, jumpToUnread: jump.checked }));
    theme.select.addEventListener('change', () => saveSettings({ ...settings, theme: theme.select.value }));
    reset.addEventListener('click', () => saveSettings(DEFAULTS));
    document.addEventListener('pointerdown', event => {
      if (!toolbarMenu && !panel.hidden && !root.contains(event.target)) setOpen(false);
    });
  }

  function fold(node, label, kind) {
    if (!node) return null;
    if (node.closest('[data-kiwoun-fold]')) return node.closest('[data-kiwoun-fold]');
    const details = element('details', { className: `kiwoun-fold kiwoun-fold-${kind}` });
    details.dataset.kiwounFold = kind;
    details.append(element('summary', {}, label));
    node.before(details);
    details.append(node);
    return details;
  }

  function closeMenus(except) {
    closeFavorites?.();
    if (toolbarMenu?.overflow !== except) toolbarMenu?.close();
    document.querySelectorAll('.kiwoun-post-menu[open]').forEach(menu => {
      if (menu !== except && !menu.contains(except)) menu.open = false;
    });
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

  async function loadFavoriteRows(href, signal) {
    const guts = globalThis.Okounguts;
    const response = await fetch(href, {
      mode: 'same-origin', credentials: 'same-origin', cache: 'no-store', signal,
    });
    const url = new URL(response.url);
    if (!response.ok || url.origin !== location.origin
        || !['/fav/topics', '/favourites.jsp'].includes(url.pathname)
        || guts.route(url).unreadOnly !== guts.route(new URL(href, location.href)).unreadOnly) throw new Error();
    const fragment = element('template');
    fragment.innerHTML = await response.text();
    const form = fragment.content.querySelector(guts.selectors.favoriteMarkForm);
    if (!form) throw new Error();

    const boardLink = native => {
      const href = native?.getAttribute('href');
      const text = native?.textContent.trim();
      if (!href || !text) return null;
      const target = parseUrl(href, url);
      if (!target || target.origin !== location.origin || target.username || target.password) return null;
      const { boardId, unreadOnly } = guts.route(target);
      if (!boardId) return null;
      return { url: target, text, boardId, unreadOnly };
    };

    const rows = new Map();
    for (const row of guts.favoritesParts(form).rows) {
      const board = boardLink(row.board);
      if (!board || rows.has(board.boardId)) continue;
      const nativeUnread = row.unread === row.board ? null : boardLink(row.unread);
      const sameBoardLinks = [...row.element.querySelectorAll('a[href]')]
        .filter(anchor => anchor !== row.board).map(boardLink).filter(link => link?.boardId === board.boardId);
      // Native count links can share the club URL or point at a specific post.
      const unread = sameBoardLinks.find(link => favoriteUnreadCount(link.text) !== null)
        || (nativeUnread?.boardId === board.boardId ? nativeUnread : null)
        || sameBoardLinks.find(link => link.unreadOnly);
      rows.set(board.boardId, { board, unread });
    }
    return rows;
  }

  function mountFavorites(wrapper, anchor) {
    const panel = element('section', { id: 'kiwoun-favorites-panel', hidden: true, tabIndex: -1 });
    panel.setAttribute('aria-label', 'Oblíbené kluby');
    const heading = element('div', { className: 'kiwoun-settings-heading' });
    const fullPage = element('a', { href: anchor.href }, 'Všechny oblíbené kluby');
    const close = element('button', { type: 'button' }, 'Zavřít');
    heading.append(fullPage, close);
    const tools = element('div', { className: 'kiwoun-favorites-tools', hidden: true });
    const filter = element('input', { type: 'search', placeholder: 'Filtrovat kluby' });
    filter.setAttribute('aria-label', 'Filtrovat oblíbené kluby');
    const order = element('select');
    order.setAttribute('aria-label', 'Řazení oblíbených klubů');
    for (const [value, label] of FAVORITE_ORDERS) order.append(element('option', { value }, label));
    tools.append(filter, order);
    const status = element('p');
    status.setAttribute('role', 'status');
    const unreadStatus = element('p');
    unreadStatus.setAttribute('role', 'status');
    const list = element('ul');
    panel.append(heading, tools, unreadStatus, status, list);
    wrapper.append(panel);
    anchor.setAttribute('aria-controls', panel.id);
    anchor.setAttribute('aria-expanded', 'false');
    let active;
    let entries = [];
    let restored = false;
    const collator = new Intl.Collator('cs');
    const searchKey = text => text.toLocaleLowerCase('cs').normalize('NFD').replace(/\p{M}/gu, '');
    const byName = (a, b) => collator.compare(a.name, b.name);
    const unreadFirst = (a, b) => b.unreadRank - a.unreadRank;
    const comparators = {
      alphabetical: byName,
      'unread-native': unreadFirst,
      'unread-alphabetical': (a, b) => unreadFirst(a, b) || byName(a, b),
      'unread-count': (a, b) => unreadFirst(a, b) || (b.unreadCount ?? -1) - (a.unreadCount ?? -1),
    };
    function renderFavorites() {
      const query = searchKey(filter.value.trim());
      const visible = entries.filter(entry => entry.key.includes(query));
      const compare = comparators[order.value];
      if (compare) visible.sort(compare);
      list.replaceChildren(...visible.map(entry => entry.item));
      status.textContent = visible.length ? '' : (entries.length ? 'Žádné odpovídající kluby.' : 'Žádné oblíbené kluby.');
    }
    filter.addEventListener('input', renderFavorites);
    order.addEventListener('change', () => {
      saveSettings({ ...settings, sortFavorites: order.value });
      renderFavorites();
    });
    list.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || !isSameTabClick(event, link) || link.href.split('#')[0] === location.href.split('#')[0]) return;
      const row = link.closest('li');
      saveFavoritesReturn({
        source: location.href, board: row.firstElementChild.href, unread: link !== row.firstElementChild,
        filter: filter.value, order: order.value, scroll: panel.scrollTop,
        offset: row.getBoundingClientRect().top - panel.getBoundingClientRect().top,
      });
    });
    function restoreFavoritePosition(snapshot) {
      const row = [...list.children].find(item => item.firstElementChild.href === snapshot.board);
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
      list.replaceChildren();
      anchor.setAttribute('aria-expanded', 'false');
      delete document.documentElement.dataset.kiwounFavoritesDock;
    }
    closeFavorites = (restoreFocus = false) => {
      if (panel.hidden || (desktopFavorites.matches && !restoreFocus)) return;
      saveFavoritesReturn(null);
      hideFavorites();
      if (desktopFavorites.matches) saveSettings({ ...settings, desktopFavoritesOpen: false });
      if (restoreFocus) anchor.focus({ preventScroll: true });
    };
    async function openFavorites(focus, snapshot) {
      panel.hidden = false;
      anchor.setAttribute('aria-expanded', 'true');
      if (desktopFavorites.matches) document.documentElement.dataset.kiwounFavoritesDock = 'true';
      if (focus) panel.focus({ preventScroll: true });
      status.textContent = 'Načítám oblíbené kluby…';
      unreadStatus.textContent = '';
      const request = new AbortController();
      active = request;
      const timeout = setTimeout(() => request.abort(), 8000);
      try {
        const [all, unreadRows] = await Promise.all([
          loadFavoriteRows(anchor.href, request.signal),
          loadFavoriteRows('/fav/topics?unread', request.signal).catch(() => null),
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
          const name = board.text;
          const item = element('li');
          item.append(element('a', { href: board.url.href }, name));
          const countLink = unreadRows ? latest?.unread : row.unread;
          const unreadCount = unreadRows && !latest ? 0 : favoriteUnreadCount(countLink?.text ?? '');
          // A shortcut or presence in the fresh unread list can establish unread
          // activity even when the exact count is missing.
          const unreadRank = unreadCount === 0 ? 1 : latest || unread ? 2 : 0;
          if (unread) {
            const label = countLink ? unread.text : 'Nové';
            const shortcut = element('a', { href: unread.url.href }, label);
            shortcut.setAttribute('aria-label', `Nepřečtené v klubu ${name}: ${label}`);
            item.append(shortcut);
          } else if (unreadCount === null) {
            const label = 'Počet nepřečtených neznámý';
            const unknown = element('span', { className: 'kiwoun-unread-unknown', title: label }, '?');
            unknown.setAttribute('role', 'img');
            unknown.setAttribute('aria-label', label);
            item.append(unknown);
          }
          entries.push({ name, key: searchKey(name), item, unreadCount, unreadRank });
        }
        order.value = FAVORITE_ORDERS.some(([value]) => value === snapshot?.order) ? snapshot.order : settings.sortFavorites;
        if (snapshot) filter.value = snapshot.filter;
        tools.hidden = entries.length === 0;
        renderFavorites();
        if (snapshot) restoreFavoritePosition(snapshot);
      } catch {
        if (active === request) {
          request.abort();
          status.textContent = 'Seznam nelze načíst. Otevřete stránku oblíbených klubů.';
        }
      } finally {
        clearTimeout(timeout);
        if (active === request) active = null;
      }
    }
    close.addEventListener('click', () => closeFavorites(true));
    anchor.addEventListener('click', event => {
      if (!isSameTabClick(event, anchor)) return;
      event.preventDefault();
      if (!panel.hidden) {
        closeFavorites(true);
        return;
      }
      closeMenus();
      void openFavorites(true);
      if (desktopFavorites.matches) saveSettings({ ...settings, desktopFavoritesOpen: true });
    });
    syncDesktopFavorites = () => {
      if (!desktopFavorites.matches) return;
      if (settings.desktopFavoritesOpen && panel.hidden) void openFavorites(false);
      else if (!settings.desktopFavoritesOpen && !restored) hideFavorites();
    };
    desktopFavorites.addEventListener('change', () => {
      hideFavorites();
      syncDesktopFavorites();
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
    syncDesktopFavorites();
  }

  function nativeComposer() {
    return globalThis.Okounguts.composerParts();
  }

  function openComposer() {
    const { form, section, body, toggle, disclosure } = nativeComposer();
    if (!form || !section || !body) return;
    const visible = node => Boolean(node.getClientRects().length) && getComputedStyle(node).visibility !== 'hidden';
    if (!visible(body)) {
      // Use the site's real event target and handler. Never submit or fabricate a draft.
      // Suppress the bare '#' navigation if native handlers are not bound yet.
      const preventJump = event => event.preventDefault();
      toggle?.addEventListener('click', preventJump);
      try { toggle?.click(); }
      finally { toggle?.removeEventListener('click', preventJump); }
      // The verified main-composer disclosure is local presentation. Switching
      // its existing classes also lets later native close/reopen handlers work.
      if (!visible(body) && disclosure?.classList.contains('col')) {
        disclosure.classList.replace('col', 'exp');
      }
    }
    closeMenus();
    setTimeout(() => {
      if (visible(body)) {
        form.scrollIntoView({ block: 'start', behavior: 'smooth' });
        body.focus({ preventScroll: true });
      }
    }, 80);
  }

  function makeToolbar(isBoard) {
    if (document.getElementById('kiwoun-toolbar')) return;
    const nativeHeader = document.querySelector('.head');
    const title = isBoard ? document.querySelector('body.board .main h2, .main .main h2')
      : nativeHeader?.querySelector('h1');
    if (!nativeHeader || !title) return;
    const toolbar = element('nav', { id: 'kiwoun-toolbar' });
    toolbar.setAttribute('aria-label', isBoard ? 'Klub' : 'Okoun');
    toolbar.dataset.page = isBoard ? 'board' : 'home';
    const favorites = Array.from(nativeHeader.querySelectorAll('.menu a[href]')).find(anchor => {
      const url = new URL(anchor.href, location.href);
      return url.origin === location.origin && ['/fav/topics', '/favourites.jsp'].includes(url.pathname) && !url.search;
    });
    if (isBoard) title.id ||= 'kiwoun-club-title';
    title.classList.add('kiwoun-toolbar-title');
    title.title = title.textContent.trim();
    toolbar.append(title);
    if (favorites) {
      const wrapper = element('div', { className: 'kiwoun-favorites' });
      favorites.id = 'kiwoun-back';
      favorites.title = 'Oblíbené kluby';
      favorites.setAttribute('aria-label', 'Oblíbené kluby');
      favorites.replaceChildren(icon('star'));
      wrapper.append(favorites);
      mountFavorites(wrapper, favorites);
      toolbar.append(wrapper);
    }
    if (isBoard) {
      const compose = element('button', { id: 'kiwoun-compose', type: 'button' });
      compose.append(icon('compose'));
      compose.title = 'Napsat příspěvek';
      compose.setAttribute('aria-label', 'Napsat příspěvek');
      compose.addEventListener('click', openComposer);
      compose.hidden = !nativeComposer().body;
      toolbar.append(compose);
    }
    const overflow = element('details', { id: 'kiwoun-overflow' });
    const summary = element('summary');
    summary.append(icon('menu'));
    summary.setAttribute('aria-label', 'Menu');
    summary.setAttribute('aria-controls', 'kiwoun-overflow-panel');
    summary.title = 'Menu';
    const panel = element('div', { id: 'kiwoun-overflow-panel' });
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', 'kiwoun-menu-title');
    const heading = element('div', { className: 'kiwoun-menu-heading' });
    const back = element('button', { id: 'kiwoun-menu-back', type: 'button', hidden: true }, 'Zpět');
    const panelTitle = element('h2', { id: 'kiwoun-menu-title', tabIndex: -1 }, 'Menu');
    const close = element('button', { id: 'kiwoun-menu-close', type: 'button' }, 'Zavřít');
    heading.append(back, panelTitle, close);
    panel.append(heading);
    const rows = element('div', { id: 'kiwoun-menu-rows' });
    panel.append(rows);
    overflow.append(summary, panel);

    const selectors = globalThis.Okounguts.selectors;
    const navigation = nativeHeader.querySelector(selectors.menu);
    const user = nativeHeader.querySelector(selectors.user);
    const directorySearch = navigation?.querySelector('form.search');
    if (directorySearch && directorySearch.parentElement === navigation) navigation.prepend(directorySearch);
    const login = user?.querySelector(selectors.loginPassword);
    const messageLinks = navigation?.querySelectorAll(
      'a[href="/messages"], a[href="/messages.jsp"], a[href="/msgbox.do"]',
    );
    let account = user;
    if (messageLinks?.length) {
      if (!account) {
        account = element('div', { className: 'user' });
        nativeHeader.append(account);
      }
      account.prepend(...messageLinks);
    }
    const home = isBoard ? nativeHeader.querySelector(selectors.logo) : null;
    if (home) {
      home.classList.add('kiwoun-menu-row');
      home.textContent = 'Úvod Okounu';
    }
    const desktopSearch = !isBoard && directorySearch
      ? element('button', { id: 'kiwoun-desktop-search', type: 'button' }, 'Hledat kluby')
      : null;
    if (desktopSearch) {
      desktopSearch.setAttribute('aria-controls', panel.id);
      desktopSearch.setAttribute('aria-expanded', 'false');
      toolbar.append(desktopSearch);
    }
    toolbar.append(overflow);
    (document.getElementById('body') || document.body).prepend(toolbar);
    if (isBoard) document.documentElement.dataset.kiwounBoard = 'true';

    const tools = isBoard ? element('section', { id: 'kiwoun-board-tools' }) : null;
    const searchTools = isBoard ? element('section', { id: 'kiwoun-board-search' }) : null;
    const views = [];
    let current;
    let opener = summary;

    function show(view, focus = true) {
      current = view;
      rows.hidden = Boolean(view);
      back.hidden = !view || opener !== summary;
      panelTitle.textContent = view?.label || 'Menu';
      for (const { section } of views) section.hidden = section !== view?.section;
      nativeHeader.hidden = view?.section !== nativeHeader;
      if (navigation) navigation.hidden = view?.kind !== 'navigation';
      if (account) account.hidden = view?.kind !== 'account';
      controls.toggle.setAttribute('aria-expanded', String(view?.kind === 'reading'));
      if (focus) (view?.section.querySelector(view.focusTarget || '[autofocus]') || panelTitle)
        .focus({ preventScroll: true });
    }

    function addView(kind, label, section, button, focusTarget) {
      if (!section) return null;
      const row = button || element('button', { type: 'button' }, label);
      row.classList.add('kiwoun-menu-row');
      const view = { kind, label, section, row, focusTarget };
      views.push(view);
      rows.append(row);
      if (section.parentElement !== panel) panel.append(section);
      row.addEventListener('click', () => show(view));
      return view;
    }

    function dismiss(restoreFocus = false) {
      if (!overflow.open) return;
      overflow.open = false;
      show(null, false);
      desktopSearch?.setAttribute('aria-expanded', 'false');
      if (restoreFocus) (opener.getClientRects().length ? opener : summary).focus({ preventScroll: true });
    }

    function open(trigger, view) {
      closeMenus(overflow);
      opener = trigger;
      toolbar.dataset.menuAnchor = trigger === desktopSearch ? 'search' : 'menu';
      overflow.open = true;
      desktopSearch?.setAttribute('aria-expanded', String(trigger === desktopSearch));
      show(view);
    }

    function goBack() {
      const row = current?.row;
      show(null, false);
      row?.focus({ preventScroll: true });
    }

    toolbarMenu = { overflow, close: dismiss, escape() {
      if (!overflow.open) return false;
      if (current && opener === summary) goBack();
      else dismiss(true);
      return true;
    } };
    summary.addEventListener('click', event => {
      event.preventDefault();
      if (overflow.open && opener === summary) dismiss(true);
      else open(summary);
    });
    back.addEventListener('click', goBack);
    close.addEventListener('click', () => dismiss(true));

    const searchLabel = directorySearch ? 'Hledat kluby' : 'Navigace Okounu';
    const site = addView('navigation', searchLabel, navigation && nativeHeader, null, selectors.searchInput);
    if (desktopSearch && site) {
      site.row.classList.add('kiwoun-menu-directory');
      desktopSearch.addEventListener('click', () => {
        if (overflow.open && opener === desktopSearch) dismiss(true);
        else open(desktopSearch, site);
      });
    }
    if (searchTools) {
      const row = element('button', { id: 'kiwoun-board-search-toggle', type: 'button', hidden: true }, 'Hledat v klubu');
      addView('club-search', 'Hledat v klubu', searchTools, row, selectors.boardSearchWords);
    }
    controls.panel.removeAttribute('role');
    controls.panel.hidden = false;
    addView('reading', 'Čtení', controls.root, controls.toggle, '#kiwoun-font-size');
    if (tools) {
      const row = element('button', { id: 'kiwoun-board-tools-toggle', type: 'button', hidden: true }, 'O klubu');
      addView('club-info', 'O klubu', tools, row);
    }
    if (account) addView('account', login ? 'Přihlásit se' : 'Účet a zprávy', nativeHeader);
    if (home) rows.append(home);
    if (isBoard) {
      const bookmark = document.querySelector('.main form.bmk[name="markFavouriteBoardsForm"][action="/markFavouriteBoards.do"]');
      const toggle = bookmark?.querySelector('input[type="submit"], button[type="submit"]');
      if (toggle) {
        const nativeLink = toggle.closest('a');
        const star = icon('star');
        star.classList.add('kiwoun-club-bookmark-star');
        if (nativeLink?.classList.contains('on')) star.classList.add('kiwoun-club-bookmark-star-filled');
        if (nativeLink) {
          nativeLink.after(toggle);
          nativeLink.hidden = true;
        }
        bookmark.classList.add('kiwoun-club-bookmark');
        toggle.classList.add('kiwoun-menu-row');
        toggle.before(star);
        rows.append(bookmark);
      }
      const moderate = element('button', { id: 'kiwoun-moderation-toggle', type: 'button', hidden: true }, 'Vybírat příspěvky ke správě');
      moderate.className = 'kiwoun-menu-row';
      moderate.setAttribute('aria-pressed', 'false');
      moderate.addEventListener('click', () => {
        const enabled = document.body.dataset.kiwounModeration !== 'true';
        document.body.dataset.kiwounModeration = String(enabled);
        moderate.setAttribute('aria-pressed', String(enabled));
        moderate.textContent = enabled ? 'Ukončit výběr příspěvků' : 'Vybírat příspěvky ke správě';
        dismiss(true);
      });
      rows.append(moderate);
    }
    // Keep the native header intact, including uncommon navigation controls.
    if (!panel.contains(nativeHeader)) panel.append(nativeHeader);
    show(null, false);
    const fitPanels = () => {
      const viewport = window.visualViewport;
      const bottom = viewport ? viewport.height + viewport.offsetTop : window.innerHeight;
      toolbar.style.setProperty('--kiwoun-panel-height', `${Math.max(0, bottom - toolbar.getBoundingClientRect().bottom - 12)}px`);
    };
    window.visualViewport?.addEventListener('resize', fitPanels);
    window.visualViewport?.addEventListener('scroll', fitPanels);
    new ResizeObserver(fitPanels).observe(toolbar);
    fitPanels();
  }

  function arrangeHomeDirectory() {
    if (document.querySelector('.kiwoun-home-directory')) return;
    const headings = [...document.querySelectorAll('.main h3')];
    const active = headings.find(heading => heading.textContent.trim() === 'Aktuální diskuse');
    const recent = headings.find(heading => heading.textContent.trim() === 'Nové kluby');
    const topics = headings.find(heading => heading.textContent.trim() === 'Témata');
    if (!active || !recent || !topics) return;

    // Use complete native sections only. Other homepage markup keeps its order.
    let group = active.parentElement;
    while (group && (!group.contains(recent) || !group.contains(topics))) group = group.parentElement;
    if (!group?.closest('.main')) return;
    const sections = [...group.children];
    const primary = sections.find(section => section.contains(active));
    const secondary = sections.filter(section => section.contains(recent) || section.contains(topics));
    if (!primary || secondary.includes(primary) || primary === active
        || secondary.some(section => section === recent || section === topics)) return;
    const primaryIndex = sections.indexOf(primary);
    if (secondary.some((section, index) => section !== sections[primaryIndex + index + 1])) return;
    primary.classList.add('kiwoun-home-primary');
    for (const section of secondary) section.classList.add('kiwoun-home-secondary');
    if (secondary.length === 2) group.classList.add('kiwoun-home-two-secondary');
    group.classList.add('kiwoun-home-directory');
  }

  function updateBoardTools() {
    const tools = document.getElementById('kiwoun-board-tools');
    if (!tools) return;
    const searchTools = document.getElementById('kiwoun-board-search');
    document.querySelectorAll('.main .col > .search').forEach(node => {
      if (searchTools && !searchTools.contains(node)) searchTools.append(node);
    });
    if (searchTools) {
      document.getElementById('kiwoun-board-search-toggle').hidden = !searchTools.querySelector('form');
      const selectors = globalThis.Okounguts.selectors;
      for (const [selector, key, text] of [
        [selectors.boardSearchWords, 'words', 'Hledaný text'],
        [selectors.boardSearchAuthors, 'authors', 'Autor (volitelné)'],
      ]) {
        const field = searchTools.querySelector(selector);
        if (!field || field.labels?.length) continue;
        if (!field.id) {
          const base = `kiwoun-search-${key}`;
          let id = base;
          for (let suffix = 1; document.getElementById(id); suffix++) id = `${base}-${suffix}`;
          field.id = id;
        }
        const label = element('label', { className: 'kiwoun-search-label', htmlFor: field.id }, text);
        field.before(label);
      }
    }
    document.querySelectorAll('.main .ctx, .main .welcome, body.board .main .settings').forEach(node => {
      if (!tools.contains(node)) tools.append(node);
    });
    tools.querySelectorAll(globalThis.Okounguts.selectors.welcome).forEach(welcome => {
      if (welcome.classList.contains('kiwoun-welcome')) return;
      const selectors = globalThis.Okounguts.selectors;
      const content = welcome.querySelector(selectors.welcomeContent);
      if (!content) return;
      welcome.classList.add('kiwoun-welcome');
      // Native .col also flattens paragraphs and hides images. Use expanded
      // presentation locally; only native events/forms persist account state.
      welcome.classList.remove('col');
      welcome.classList.add('exp');
      // Reading/selecting the description must not bubble into the native
      // welcome toggle, which can persist its collapsed state on the server.
      // Target handlers and normal anchor navigation still run.
      content.addEventListener('click', event => event.stopPropagation());
      // The ellipsis wrapper may be an empty sibling, not a content ancestor.
      const ellipsis = welcome.querySelector(selectors.welcomeWrapper);
      if (ellipsis && !ellipsis.contains(content)) ellipsis.addEventListener('click', event => event.stopPropagation());
      welcome.addEventListener('click', event => {
        if (event.target === welcome) event.stopImmediatePropagation();
      }, true);
      const nativeForm = welcome.querySelector(selectors.welcomeToggleForm);
      if (nativeForm) {
        const controls = element('details', { className: 'kiwoun-fold kiwoun-fold-welcome-native' });
        const summary = element('summary', {}, 'Původní nastavení záhlaví');
        summary.addEventListener('click', event => event.stopPropagation());
        controls.append(summary);
        welcome.append(controls);
        controls.append(nativeForm);
      }
    });
    document.getElementById('kiwoun-board-tools-toggle').hidden = !tools.firstElementChild;
    updatePagers();
    // Submit buttons stay within their original marking form; local mode exposes them.
    document.querySelectorAll('form[name="markArticlesForm"] > span.yui-button.delete').forEach(node => {
      node.classList.add('kiwoun-moderation-control');
    });
    const moderate = document.getElementById('kiwoun-moderation-toggle');
    if (moderate) moderate.hidden = !document.querySelector('form[name="markArticlesForm"] .delete');
    const { section, body } = nativeComposer();
    if (section) section.classList.add('kiwoun-native-composer');
    const compose = document.getElementById('kiwoun-compose');
    if (compose) compose.hidden = !body;
  }

  function updatePagers() {
    const pagers = [...document.querySelectorAll('.main .pager')];
    const top = pagers.find(pager => pager.closest('.pager-top'));
    const reading = document.querySelector('.list-and-pagers-wrapper, .listing');
    const signature = pager => {
      const items = [...pager.querySelectorAll('li')];
      if (!items.length || pager.querySelector('form, input, select, textarea, button:not(.kiwoun-pager-choice)')
          || [...pager.querySelectorAll('a[href]')].some(anchor => !anchor.closest('li'))) return null;
      return JSON.stringify(items.map(item => [
        item.textContent.trim().replace(/\s+/g, ' '),
        [...item.querySelectorAll('a[href]')].map(anchor => anchor.href),
      ]));
    };
    if (top && reading) {
      const wrapper = top.closest('.pager-top');
      const hasControls = wrapper.querySelector('form, input, select, textarea, button:not(.kiwoun-pager-choice)');
      const topSignature = !hasControls && signature(top);
      const duplicate = Boolean(topSignature && pagers.some(pager =>
        !pager.closest('.pager-top') && topSignature === signature(pager)));
      wrapper.classList.toggle('kiwoun-pager-duplicate', duplicate);
      if (!duplicate && !hasControls) {
        let sibling = reading;
        while (sibling && sibling.parentElement !== wrapper.parentElement) sibling = sibling.parentElement;
        if (sibling && (wrapper.compareDocumentPosition(sibling) & Node.DOCUMENT_POSITION_FOLLOWING)) sibling.after(wrapper);
      }
    }

    for (const pager of pagers) {
      const existingChoice = pager.querySelector(':scope > .kiwoun-pager-choice');
      const lists = [...pager.children].filter(child => child !== existingChoice);
      if (pager.querySelector('form, input, select, textarea, button:not(.kiwoun-pager-choice)')
          || !lists.length || lists.some(list => list.tagName !== 'UL'
          || [...list.children].some(item => item.tagName !== 'LI'))) {
        pager.classList.remove('kiwoun-pager');
        continue;
      }
      if (existingChoice) {
        pager.classList.add('kiwoun-pager');
        continue;
      }
      const items = lists.flatMap(list => [...list.children]);
      const label = item => item.textContent.trim().replace(/\s+/g, ' ');
      const newer = items.find(item => item.matches('.newer') || item.querySelector('a.newer')
        || /^(?:Novější|‹|<)$/i.test(label(item)));
      const older = items.find(item => item.matches('.older') || item.querySelector('a.older')
        || /^(?:Starší|›|>)$/i.test(label(item)));
      if (!newer && !older) continue;
      const current = items.find(item => /^\d+$/.test(label(item))
        && (!item.querySelector('a[href]') || item.matches('[aria-current="page"]')
          || item.querySelector('[aria-current="page"]')));
      const choice = element('button', { type: 'button', className: 'kiwoun-pager-choice' },
        current ? `Strana ${label(current)} ▾` : 'Stránky ▾');
      choice.setAttribute('aria-expanded', 'false');
      choice.addEventListener('click', () => {
        const open = pager.classList.toggle('kiwoun-pager-expanded');
        choice.setAttribute('aria-expanded', String(open));
      });
      pager.addEventListener('keydown', event => {
        if (event.key === 'Escape' && choice.getClientRects().length
            && pager.classList.contains('kiwoun-pager-expanded')) {
          event.preventDefault();
          choice.click();
          choice.focus();
        }
      });
      newer?.classList.add('kiwoun-pager-newer');
      older?.classList.add('kiwoun-pager-older');
      if (current && !current.hasAttribute('aria-current') && !current.querySelector('[aria-current]')) {
        current.setAttribute('aria-current', 'page');
      }
      pager.classList.add('kiwoun-pager');
      pager.prepend(choice);
    }
  }

  const MONTHS = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
  function shortenDate(anchor) {
    if (!anchor || anchor.dataset.kiwounDate !== undefined) return;
    const original = anchor.textContent.trim();
    anchor.dataset.kiwounDate = original;
    if (!anchor.title) anchor.title = original;
    const normalized = original.replace(/\s+/g, ' ');
    const match = /^(\d{1,2})\.\s*([a-záčďéěíňóřšťúůýž]+)\s+(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/iu.exec(normalized);
    if (!match) return;
    const month = MONTHS.indexOf(match[2].toLowerCase()) + 1;
    const [day, year, hour, minute, second] = [match[1], match[3], match[4], match[5], match[6] || '0'].map(Number);
    if (!month || hour > 23 || minute > 59 || second > 59 || day < 1 || day > new Date(year, month, 0).getDate()) return;
    anchor.textContent = `${day}.${month}. ${String(hour).padStart(2, '0')}:${match[5]}`;
  }

  function parentReference(post, nativeLink, boardPath, base = location.href) {
    const href = nativeLink?.getAttribute('href');
    if (!href) return null;
    const url = parseUrl(href, base);
    if (!url || url.origin !== location.origin || url.username || url.password
        || !/^#article-\d+$/.test(url.hash) || url.hash.slice(1) === post.id
        || (url.pathname !== location.pathname && !/^\/boards\/[^/]+\/?$/.test(url.pathname))) return null;
    const sameBoard = url.pathname === location.pathname
      || url.pathname.replace(/\/$/, '') === boardPath.replace(/\/$/, '');
    const id = url.hash.slice(1);
    const contextId = url.searchParams.get('contextId');
    const lookup = sameBoard && /^\/boards\/[^/]+\/?$/.test(url.pathname)
      && contextId === id.slice('article-'.length)
      ? `${url.origin}${url.pathname}?contextId=${contextId}` : null;
    return { id, href: url.href, sameBoard, lookup };
  }

  function replyGraph(posts) {
    const boardPath = document.querySelector('#kiwoun-toolbar h2 a[href]')?.pathname || location.pathname;
    const entries = new Map();
    const links = new Map();
    for (const post of posts) {
      const parts = globalThis.Okounguts.postParts(post);
      if (!parts?.id) continue;
      const reference = parentReference(post, parts.parent, boardPath);
      entries.set(post.id, { post, parts, reference });
      if (!reference?.sameBoard) continue;
      if (!links.has(post.id)) links.set(post.id, new Set());
      if (!links.has(reference.id)) links.set(reference.id, new Set());
      links.get(post.id).add(reference.id);
      links.get(reference.id).add(post.id);
    }
    return { entries, links };
  }

  function replyHistory(entry, entries) {
    const seen = new Set([entry.post.id]);
    const history = [];
    let reference = entry.reference;
    while (reference && history.length < 8 && !seen.has(reference.id)) {
      seen.add(reference.id);
      const parent = reference.sameBoard ? entries.get(reference.id) : null;
      const parts = parent?.parts;
      const visible = parts && !parent.post.classList.contains('ignored')
        && !parent.post.classList.contains('held-item');
      history.push({ ...reference, parts: visible ? parts : null, lookup: parent ? null : reference.lookup });
      reference = visible ? parent.reference : null;
    }
    return history;
  }

  function previewAvatar(parts, isParent, author = parts?.author?.textContent.trim()) {
    const badge = element('span', { className: 'kiwoun-parent-icon' },
      Array.from(author || '↳')[0].toLocaleUpperCase('cs'));
    badge.classList.toggle('kiwoun-parent-immediate', isParent);
    badge.setAttribute('aria-hidden', 'true');
    const img = parts?.avatar?.querySelector('img');
    if (!img?.complete || !img.naturalWidth || !img.naturalHeight) return badge;
    // Paint the loaded avatar without another image request.
    const canvas = element('canvas', { width: 48, height: 48 });
    const ctx = canvas.getContext('2d');
    if (!ctx) return badge;
    const size = Math.min(img.naturalWidth, img.naturalHeight);
    try {
      ctx.drawImage(img, (img.naturalWidth - size) / 2, (img.naturalHeight - size) / 2,
        size, size, 0, 0, 48, 48);
      badge.replaceChildren(canvas);
    } catch {
      // Keep the initial when the browser cannot paint the avatar.
    }
    return badge;
  }

  function previewPhoto(body) {
    if (!body?.getClientRects().length) return null;
    const img = Array.from(body.querySelectorAll('img')).find(image =>
      image.complete && image.naturalWidth && image.naturalHeight
      && image.getClientRects().length && getComputedStyle(image).visibility === 'visible');
    if (!img) return null;

    // Use the loaded image without copying markup or making another request.
    const scale = Math.min(1, 640 / img.naturalWidth, 360 / img.naturalHeight);
    const thumbnail = element('canvas', {
      className: 'kiwoun-parent-photo',
      width: Math.max(1, Math.round(img.naturalWidth * scale)),
      height: Math.max(1, Math.round(img.naturalHeight * scale)),
    });
    thumbnail.setAttribute('role', 'img');
    thumbnail.setAttribute('aria-label', img.alt.trim() || 'Obrázek z příspěvku');
    const ctx = thumbnail.getContext('2d');
    if (!ctx) return null;
    try {
      ctx.drawImage(img, 0, 0, thumbnail.width, thumbnail.height);
      return thumbnail;
    } catch {
      return null;
    }
  }

  function replyCard({ parts, href, remote, message }) {
    const card = element('div', { className: 'kiwoun-parent-card' });
    const header = element('div', { className: 'kiwoun-parent-heading' });
    const author = remote?.author || parts?.author?.textContent.trim();
    const original = element('a', { href, className: 'kiwoun-parent-original' });
    original.title = author ? `Otevřít původní příspěvek: ${author}` : 'Otevřít původní příspěvek';
    original.setAttribute('aria-label', original.title);
    original.append(previewAvatar(parts, false, author));
    header.append(element('span', {}, remote?.date || parts?.date?.dataset.kiwounDate || parts?.date?.textContent.trim()),
      element('strong', {}, author || 'Původní příspěvek'), original);
    const body = parts?.body;
    const text = remote?.text ?? (body?.getClientRects().length ? body.innerText.trim() : '');
    const excerpt = Array.from(text).slice(0, 700).join('');
    card.append(header);
    const title = remote?.title || parts?.title?.innerText.trim();
    if (title) card.append(element('strong', {}, title));
    const photo = remote?.photo ? element('img', {
      className: 'kiwoun-parent-photo', alt: remote.photo.alt, referrerPolicy: 'no-referrer',
      loading: 'lazy', decoding: 'async', src: remote.photo.src,
    }) : previewPhoto(body);
    if (excerpt || !photo) {
      card.append(element('div', { className: 'kiwoun-parent-excerpt' },
        excerpt ? excerpt + (excerpt.length < text.length ? '…' : '') : message || 'Textový náhled není k dispozici.'));
    }
    if (photo) card.append(photo);
    return card;
  }

  async function fetchOlderReply(reference, signal) {
    const response = await fetch(reference.lookup, {
      mode: 'same-origin', credentials: 'same-origin', redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
    if (!response.ok) return null;
    const fragment = element('template');
    fragment.innerHTML = await response.text();
    const post = fragment.content.getElementById(reference.id);
    const parts = globalThis.Okounguts.postParts(post);
    const hidden = '[hidden], [aria-hidden="true"], .ignored-body';
    if (!parts || parts.ignored || post.closest(`${hidden}, .held-item`)) return null;
    const body = parts.body?.matches(hidden) ? null : parts.body;
    body?.querySelectorAll(`script, style, noscript, template, ${hidden}`).forEach(node => node.remove());
    let photo;
    if (body) {
      for (const img of body.querySelectorAll('img[src]')) {
        const src = img.getAttribute('src').trim();
        if (!src) continue;
        const url = parseUrl(src, response.url);
        if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) continue;
        photo = { src: url.href, alt: img.alt.trim() || 'Obrázek z příspěvku' };
        break;
      }
    }
    return {
      date: parts.date?.textContent.trim(), author: parts.author?.textContent.trim(),
      title: parts.title?.textContent.trim(),
      text: body?.textContent.trim() || '',
      photo,
      parent: parentReference(post, parts.parent, new URL(reference.lookup).pathname, response.url),
    };
  }

  const OLDER_REPLIES_PER_SEARCH = 3;
  const OLDER_REPLIES_LIMIT = 12;
  const REPLY_PREVIEW_LIMIT = 20;

  function renderReplyPreview(state, entry, entries) {
    state.request?.abort();
    const request = new AbortController();
    state.request = request;
    const { preview, history } = state;
    preview.replaceChildren();
    const tail = history.at(-1);
    const pending = tail?.lookup ? tail : null;
    for (const item of history) {
      if (item !== pending) preview.append(replyCard(item));
    }
    if (!pending) return;

    const seen = new Set([entry.post.id, ...history.slice(0, -1).map(item => item.id)]);
    let next = pending;
    let attempts = 0;
    const footer = element('div', { className: 'kiwoun-parent-card' });
    preview.append(footer);

    async function search() {
      if (!state.details.open || request.signal.aborted) return;
      const loading = element('span', {}, 'Načítám starší příspěvek…');
      loading.setAttribute('role', 'status');
      footer.replaceChildren(loading);
      let batch = 0;
      while (next && !seen.has(next.id) && seen.size <= REPLY_PREVIEW_LIMIT) {
        const { id, href, lookup } = next;
        const local = next.sameBoard ? entries.get(id) : null;
        if (local || !lookup) {
          const parts = local && !local.parts.ignored && !local.post.classList.contains('held-item') ? local.parts : null;
          seen.add(id);
          footer.before(replyCard({ parts, href }));
          next = parts ? local.reference : null;
          continue;
        }
        if (batch === OLDER_REPLIES_PER_SEARCH || attempts === OLDER_REPLIES_LIMIT) break;
        batch++;
        attempts++;
        seen.add(id);
        let remote;
        try {
          remote = await fetchOlderReply(next, request.signal);
        } catch {
          // The native permalink remains available if the lookup fails.
        }
        if (request.signal.aborted || !state.details.open || !footer.isConnected) return;
        footer.before(replyCard({ href, remote, message: 'Starší příspěvek se nepodařilo načíst.' }));
        next = remote?.parent;
      }
      if (!next || seen.has(next.id)) {
        footer.remove();
      } else if (attempts === OLDER_REPLIES_LIMIT || seen.size > REPLY_PREVIEW_LIMIT) {
        footer.replaceWith(replyCard({ href: next.href, message: 'Dosažen limit hledání starších příspěvků.' }));
      } else {
        const more = element('button', { type: 'button' }, 'Hledat další 3 příspěvky');
        more.addEventListener('click', search, { once: true });
        footer.replaceChildren(more);
      }
    }

    void search();
  }

  const histories = new WeakMap();

  function updateReplyHistory(entry, entries) {
    const { post, reference } = entry;
    let state = histories.get(post);
    if (!reference) {
      state?.request?.abort();
      state?.details.remove();
      histories.delete(post);
      return;
    }
    if (!state) {
      const details = element('details', { className: 'kiwoun-parent' });
      const summary = element('summary');
      const preview = element('div', { className: 'kiwoun-parent-preview' });
      details.append(summary, preview);
      post.append(details);
      state = { details, summary, preview };
      histories.set(post, state);
      details.addEventListener('toggle', () => {
        if (details.open) renderReplyPreview(state, state.entry, state.entries);
        else {
          state.request?.abort();
          preview.replaceChildren();
        }
      });
    }
    const history = replyHistory(entry, entries);
    const fingerprint = JSON.stringify(history.map(({ parts, href }) => [
      href, Boolean(parts), parts?.author?.textContent, parts?.avatar?.querySelector('img')?.naturalWidth,
    ]));
    const changed = history.length !== state.history?.length || history.some((item, index) => {
      const previous = state.history[index];
      return item.href !== previous.href || item.parts?.element !== previous.parts?.element || item.lookup !== previous.lookup;
    });
    Object.assign(state, { history, entry, entries });
    if (changed && state.details.open) renderReplyPreview(state, entry, entries);
    if (state.fingerprint === fingerprint) return;
    state.fingerprint = fingerprint;
    const author = history[0]?.parts?.author?.textContent.trim();
    const label = author ? `Kontext odpovědi na: ${author}` : 'Kontext odpovědi';
    state.summary.setAttribute('aria-label', label);
    state.summary.title = label;
    state.summary.replaceChildren(...history.slice(0, 4).reverse().map(({ parts }, index, strip) =>
      previewAvatar(parts, index === strip.length - 1)));
  }

  function threadMembers(id, graph) {
    const seen = new Set([id]);
    const queue = [id];
    for (const current of queue) {
      for (const neighbor of graph.links.get(current) || []) {
        if (seen.has(neighbor)) continue;
        seen.add(neighbor);
        queue.push(neighbor);
      }
    }
    return new Set(queue.filter(member => graph.entries.has(member)));
  }

  function applyThread(graph) {
    const visible = threadView && threadMembers(threadView.id, graph);
    for (const { post } of graph.entries.values()) {
      post.classList.toggle('kiwoun-thread-hidden', Boolean(visible && !visible.has(post.id)));
      post.classList.toggle('kiwoun-thread-focus', post.id === threadView?.id);
    }
    return visible;
  }

  function closeThread() {
    if (!threadView) return;
    const { banner, id, opener, offset, scroll } = threadView;
    banner.remove();
    threadView = null;
    delete document.documentElement.dataset.kiwounThread;
    document.querySelectorAll('.kiwoun-thread-hidden, .kiwoun-thread-focus').forEach(post =>
      post.classList.remove('kiwoun-thread-hidden', 'kiwoun-thread-focus'));
    const post = document.getElementById(id);
    const focus = opener?.getClientRects().length ? opener : post;
    if (focus === post && post && !post.hasAttribute('tabindex')) post.tabIndex = -1;
    focus?.focus({ preventScroll: true });
    const top = post?.getClientRects().length ? window.scrollY + post.getBoundingClientRect().top - offset : scroll;
    window.scrollTo({ top, behavior: 'instant' });
    schedule();
  }

  function openThread(post, opener) {
    if (threadView) return;
    const toolbar = document.getElementById('kiwoun-toolbar');
    if (!toolbar) return;
    const graph = replyGraph(globalThis.Okounguts.allPosts());
    if (threadMembers(post.id, graph).size < 2) return;
    const banner = element('div', { id: 'kiwoun-thread-banner' });
    const button = element('button', { type: 'button' }, 'Zpět do klubu');
    button.addEventListener('click', closeThread);
    banner.append(element('strong', {}, 'Načtené vlákno'), button);
    threadView = { id: post.id, offset: post.getBoundingClientRect().top, scroll: window.scrollY, opener, banner };
    closeMenus();
    document.documentElement.dataset.kiwounThread = 'true';
    toolbar.after(banner);
    applyThread(graph);
    if (!post.hasAttribute('tabindex')) post.tabIndex = -1;
    post.focus({ preventScroll: true });
    post.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  function enhancePosts() {
    const graph = replyGraph(globalThis.Okounguts.allPosts());
    const group = applyThread(graph);
    let previous;
    for (const entry of graph.entries.values()) {
      const { post, parts: { avatar, meta, date }, reference } = entry;
      post.classList.remove('kiwoun-parent-adjacent');
      if (!group || group.has(post.id)) {
        if (previous?.reference?.sameBoard && previous.reference.id === post.id) {
          previous.post.classList.add('kiwoun-parent-adjacent');
        }
        previous = entry;
      }
      let header = post.querySelector(':scope > .kiwoun-post-header');
      if (!header && meta) {
        header = element('div', { className: 'kiwoun-post-header' });
        post.prepend(header);
        if (avatar) header.append(avatar);
        header.append(meta);
        shortenDate(date);
      }
      const { actions, reply } = entry.parts;
      if (actions) actions.classList.add('kiwoun-post-actions');
      if (reply && header && !header.querySelector('.kiwoun-post-menu')) {
        const menu = element('details', { className: 'kiwoun-post-menu' });
        menu.dataset.kiwounFold = 'post-actions';
        const summary = element('summary');
        summary.append(icon('menu'));
        summary.setAttribute('aria-label', 'Akce příspěvku');
        summary.title = 'Akce příspěvku';
        const action = element('button', { className: 'kiwoun-post-reply', type: 'button' }, 'Odpovědět');
        action.addEventListener('click', () => {
          menu.open = false;
          summary.focus({ preventScroll: true });
          globalThis.Okounguts.postParts(post)?.reply?.click();
        });
        menu.append(summary, action);
        header.append(menu);
        menu.addEventListener('toggle', () => { if (menu.open) closeMenus(menu); });
      }
      updateReplyHistory(entry, graph.entries);
      const context = post.querySelector(':scope > .kiwoun-parent');
      const nativeThread = actions?.querySelector('a.thread[href]');
      let threadLink = context?.querySelector(':scope > .kiwoun-native-thread');
      if (context && nativeThread?.origin === location.origin) {
        if (!threadLink) {
          threadLink = element('a', { className: 'kiwoun-native-thread' }, 'Vlákno na Okounu');
          context.append(threadLink);
        }
        if (threadLink.href !== nativeThread.href) threadLink.href = nativeThread.href;
      } else threadLink?.remove();
      const hasThread = [...(graph.links.get(post.id) || [])].some(id =>
        graph.entries.has(id) || graph.links.get(id).size > 1);
      let threadButton = post.querySelector(':scope > .kiwoun-thread-open, :scope > .kiwoun-parent > .kiwoun-thread-open');
      if (hasThread && !threadButton) {
        threadButton = element('button', { className: 'kiwoun-thread-open', type: 'button' },
          'Zobrazit načtené vlákno');
        threadButton.addEventListener('click', () => openThread(post, threadButton));
      }
      if (threadButton) {
        const host = context || post;
        if (threadButton.parentElement !== host) host.append(threadButton);
        threadButton.hidden = !hasThread;
      }
    }
  }

  function enhance() {
    observer.disconnect();
    try {
      ensureViewport();
      if (document.documentElement && !document.documentElement.dataset.kiwoun) {
        document.documentElement.dataset.kiwoun = 'true';
        applySettings(settings);
      }
      if (document.readyState !== 'loading') {
        mountSettings();
        const route = globalThis.Okounguts?.route().type;
        const isBoard = route === 'board' || /^\/boards\//.test(location.pathname);
        if (isBoard) {
          makeToolbar(true);
          updateBoardTools();
          enhancePosts();
        } else if (route === 'home') {
          makeToolbar(false);
          if (toolbarMenu) {
            document.documentElement.dataset.kiwounHome = 'true';
            arrangeHomeDirectory();
          }
        }
        if (!isBoard && !toolbarMenu) {
          fold(document.querySelector('.head .menu'), 'Menu a hledání', 'navigation');
          const user = document.querySelector('.head .user');
          if (user && !user.querySelector('input[type="password"]')) fold(user, 'Účet', 'account');
        }
        document.querySelectorAll('.item .content table, .kiwoun-welcome .content table').forEach(table => {
          if (table.parentElement?.classList.contains('kiwoun-table-scroll')) return;
          const wrapper = element('div', { className: 'kiwoun-table-scroll', tabIndex: 0 });
          wrapper.setAttribute('role', 'region');
          wrapper.setAttribute('aria-label', 'Tabulka, posouvání do stran');
          table.before(wrapper);
          wrapper.append(table);
        });
        document.querySelectorAll('.item .content .katex-display, .kiwoun-welcome .content .katex-display').forEach(math => {
          if (math.parentElement?.classList.contains('kiwoun-math-scroll-region')) return;
          // A wrapper keeps renderer-owned math markup/attributes intact and
          // provides a keyboard-focusable scroll region like wide tables.
          const wrapper = element('div', { className: 'kiwoun-math-scroll-region', tabIndex: 0 });
          wrapper.setAttribute('role', 'region');
          wrapper.setAttribute('aria-label', 'Vzorec, posouvání do stran');
          math.before(wrapper);
          wrapper.append(math);
        });
        maybeJumpToUnread();
      }
    } finally {
      observer.observe(document, { childList: true, subtree: true });
    }
  }

  function maybeJumpToUnread() {
    if (entryDecided || !preferencesReady || document.readyState === 'loading') return;
    entryDecided = true;
    const navigation = performance.getEntriesByType('navigation')[0];
    const query = new URLSearchParams(location.search);
    if (!settings.jumpToUnread || location.hash || (navigation && navigation.type !== 'navigate')
        || !/^\/boards\/[^/]+\/?$/.test(location.pathname)
        || [...query].some(([key, value]) => key !== 'unread' && !(key === 'new' && value === '1'))) return;
    let oldest;
    let oldestId;
    for (const post of globalThis.Okounguts.unreadPosts()) {
      const id = /^article-(\d+)$/.exec(post.id)?.[1];
      if (!id) continue;
      const articleId = BigInt(id);
      if (oldestId === undefined || articleId < oldestId) {
        oldest = post;
        oldestId = articleId;
      }
    }
    if (!oldest) return;
    if (!oldest.hasAttribute('tabindex')) oldest.tabIndex = -1;
    oldest.focus({ preventScroll: true });
    oldest.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(() => { timer = null; enhance(); }, 60);
  }
  const observer = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node.nodeType === Node.ELEMENT_NODE && !node.closest?.('#kiwoun-root')))) schedule();
  });
  for (const type of ['pointerdown', 'wheel', 'touchstart', 'keydown']) {
    document.addEventListener(type, () => { entryDecided = true; }, { once: true, capture: true, passive: true });
  }
  document.addEventListener('pointerdown', event => {
    if (event.target.closest('.kiwoun-favorites')) return;
    if (!event.target.closest('#kiwoun-overflow, #kiwoun-desktop-search, .kiwoun-post-menu, .kiwoun-post-actions, #kiwoun-settings')) closeMenus();
    else closeFavorites?.();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const favorites = document.querySelector('#kiwoun-favorites-panel:not([hidden])');
    if (favorites && (!desktopFavorites.matches || favorites.contains(document.activeElement))) {
      event.preventDefault();
      closeFavorites?.(true);
      return;
    }
    if (toolbarMenu?.escape()) {
      event.preventDefault();
      return;
    }
    if (!toolbarMenu && controls && !controls.panel.hidden) {
      event.preventDefault();
      controls.setOpen(false);
      return;
    }
    const openMenu = document.querySelector('.kiwoun-post-menu[open]');
    if (openMenu) {
      event.preventDefault();
      openMenu.open = false;
      openMenu.querySelector('summary')?.focus();
    } else if (threadView) {
      event.preventDefault();
      closeThread();
    }
  });
  applySettings(DEFAULTS);
  enhance();
  document.addEventListener('DOMContentLoaded', enhance, { once: true });
  if (globalThis.chrome?.storage?.local) {
    chrome.storage.local.get(STORAGE_KEY, values => {
      if (!chrome.runtime.lastError) applySettings(values[STORAGE_KEY]);
      preferencesReady = true;
      if (document.getElementById('kiwoun-toolbar')) maybeJumpToUnread();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[STORAGE_KEY]) applySettings(changes[STORAGE_KEY].newValue);
    });
  }
})();
