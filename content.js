/* Kiwoun: native Okoun controls, bundled styling, local preferences. */
(() => {
  'use strict';
  if (globalThis.__kiwounLoaded) return;
  globalThis.__kiwounLoaded = true;

  const DEFAULTS = Object.freeze({ fontSize: 18, theme: 'light', jumpToUnread: true, sortFavorites: false });
  const MIN_FONT_SIZE = 12;
  const MAX_FONT_SIZE = 36;
  const THEMES = ['light', 'dark', 'system'];
  const STORAGE_KEY = 'kiwounSettings';
  let settings = { ...DEFAULTS };
  let timer;
  let controls;
  let closeFavorites;
  let preferencesReady = !globalThis.chrome?.storage?.local;
  let entryDecided = false;

  function normalize(value) {
    return {
      fontSize: Number.isInteger(value?.fontSize) && value.fontSize >= MIN_FONT_SIZE
        && value.fontSize <= MAX_FONT_SIZE ? value.fontSize : DEFAULTS.fontSize,
      theme: THEMES.includes(value?.theme) ? value.theme : DEFAULTS.theme,
      jumpToUnread: typeof value?.jumpToUnread === 'boolean' ? value.jumpToUnread : DEFAULTS.jumpToUnread,
      sortFavorites: value?.sortFavorites === true,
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
    }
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
      path.setAttribute('d', kind === 'back'
        ? 'M14 6l-6 6 6 6'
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
    if (!document.body || document.getElementById('kiwoun-root')) return;
    const root = element('div', { id: 'kiwoun-root' });
    const toggle = element('button', { id: 'kiwoun-toggle', type: 'button' }, 'Čtení');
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
    const theme = makeSelect('kiwoun-theme', 'Vzhled', [['light', 'Světlý'], ['dark', 'Tmavý'], ['system', 'Podle zařízení']]);
    const reset = element('button', { id: 'kiwoun-reset', type: 'button' }, 'Obnovit výchozí');
    const status = element('p', { id: 'kiwoun-status' });
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    panel.append(heading, element('label', { htmlFor: font.id }, 'Velikost textu'),
      fontRow, jumpLabel, theme.label, reset, status);
    root.append(toggle, panel);
    const header = document.querySelector('.head');
    (header || document.body).append(root);
    controls = { root, panel, toggle, title, font, fontExact, jump, theme: theme.select, status };
    applySettings(settings);

    const setOpen = open => {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) font.focus({ preventScroll: true });
      else toggle.focus();
    };
    toggle.addEventListener('click', () => setOpen(panel.hidden));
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
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) {
        event.preventDefault();
        setOpen(false);
      }
    });
    document.addEventListener('pointerdown', event => {
      if (!panel.hidden && !root.contains(event.target)) setOpen(false);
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
    document.querySelectorAll('#kiwoun-overflow[open], .kiwoun-post-menu[open]').forEach(menu => {
      if (menu !== except && !menu.contains(except)) menu.open = false;
    });
  }

  function mountFavorites(toolbar, anchor) {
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
    order.append(element('option', { value: 'native' }, 'Podle Okounu'),
      element('option', { value: 'alphabetical' }, 'Abecedně'));
    tools.append(filter, order);
    const status = element('p');
    status.setAttribute('role', 'status');
    const list = element('ul');
    panel.append(heading, tools, status, list);
    toolbar.append(panel);
    anchor.setAttribute('aria-controls', panel.id);
    anchor.setAttribute('aria-expanded', 'false');
    let active;
    let entries = [];
    const collator = new Intl.Collator('cs');
    const searchKey = text => text.toLocaleLowerCase('cs').normalize('NFD').replace(/\p{M}/gu, '');
    function renderFavorites() {
      const query = searchKey(filter.value.trim());
      const visible = entries.filter(entry => entry.key.includes(query));
      if (order.value === 'alphabetical') visible.sort((a, b) => collator.compare(a.name, b.name));
      list.replaceChildren(...visible.map(entry => entry.item));
      status.textContent = visible.length ? '' : (entries.length ? 'Žádné odpovídající kluby.' : 'Žádné oblíbené kluby.');
    }
    filter.addEventListener('input', renderFavorites);
    order.addEventListener('change', () => {
      saveSettings({ ...settings, sortFavorites: order.value === 'alphabetical' });
      renderFavorites();
    });
    closeFavorites = (restoreFocus = false) => {
      if (panel.hidden) return;
      active?.abort();
      active = null;
      panel.hidden = true;
      tools.hidden = true;
      filter.value = '';
      entries = [];
      list.replaceChildren();
      anchor.setAttribute('aria-expanded', 'false');
      if (restoreFocus) anchor.focus({ preventScroll: true });
    };
    close.addEventListener('click', () => closeFavorites(true));
    anchor.addEventListener('click', async event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey
          || event.shiftKey || event.altKey || anchor.target && anchor.target !== '_self') return;
      event.preventDefault();
      if (!panel.hidden) {
        closeFavorites(true);
        return;
      }
      closeMenus();
      panel.hidden = false;
      anchor.setAttribute('aria-expanded', 'true');
      panel.focus({ preventScroll: true });
      status.textContent = 'Načítám oblíbené kluby…';
      const request = new AbortController();
      active = request;
      const timeout = setTimeout(() => request.abort(), 8000);
      try {
        const response = await fetch(anchor.href, {
          mode: 'same-origin', credentials: 'same-origin', cache: 'no-store', signal: request.signal,
        });
        const url = new URL(response.url);
        if (!response.ok || url.origin !== location.origin
            || !['/fav/topics', '/favourites.jsp'].includes(url.pathname)) throw new Error();
        const fragment = element('template');
        fragment.innerHTML = await response.text();
        if (active !== request) return;
        const guts = globalThis.Okounguts;
        const form = fragment.content.querySelector(guts.selectors.favoriteMarkForm);
        if (!form) throw new Error();
        const link = native => {
          if (!native) return null;
          const href = new URL(native.getAttribute('href'), url);
          const text = native.textContent.trim();
          if (!text || href.origin !== location.origin || !/^\/boards\/[^/]+\/?$/.test(href.pathname)) return null;
          return element('a', { href: href.href }, text);
        };
        for (const row of guts.favoritesParts(form).rows) {
          const board = link(row.board);
          if (!board) continue;
          const item = element('li');
          item.append(board);
          const unread = link(row.unread);
          if (unread && unread.href !== board.href) {
            unread.setAttribute('aria-label', `Nepřečtené v klubu ${board.textContent}: ${unread.textContent}`);
            item.append(unread);
          }
          const name = board.textContent;
          entries.push({ name, key: searchKey(name), item });
        }
        order.value = settings.sortFavorites ? 'alphabetical' : 'native';
        tools.hidden = entries.length === 0;
        renderFavorites();
      } catch {
        if (active === request) status.textContent = 'Seznam nelze načíst. Otevřete stránku oblíbených klubů.';
      } finally {
        clearTimeout(timeout);
        if (active === request) active = null;
      }
    });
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

  function makeBoardToolbar() {
    if (document.getElementById('kiwoun-toolbar')) return;
    const nativeHeader = document.querySelector('.head');
    const title = document.querySelector('body.board .main h2, .main .main h2');
    if (!nativeHeader || !title) return;
    const toolbar = element('nav', { id: 'kiwoun-toolbar' });
    toolbar.setAttribute('aria-label', 'Klub');
    const favorites = Array.from(nativeHeader.querySelectorAll('.menu a[href]')).find(anchor => {
      const url = new URL(anchor.href, location.href);
      return url.origin === location.origin && ['/fav/topics', '/favourites.jsp'].includes(url.pathname) && !url.search;
    });
    if (favorites) {
      favorites.id = 'kiwoun-back';
      favorites.title = favorites.textContent.trim() || 'Oblíbené kluby';
      favorites.setAttribute('aria-label', 'Oblíbené kluby');
      favorites.replaceChildren(icon('back'));
      toolbar.append(favorites);
    }
    title.id ||= 'kiwoun-club-title';
    title.classList.add('kiwoun-club-title');
    title.title = title.textContent.trim();
    toolbar.append(title);
    const compose = element('button', { id: 'kiwoun-compose', type: 'button' });
    compose.append(icon('compose'));
    compose.title = 'Napsat příspěvek';
    compose.setAttribute('aria-label', 'Napsat příspěvek');
    compose.addEventListener('click', openComposer);
    compose.hidden = !nativeComposer().body;
    toolbar.append(compose);
    const overflow = element('details', { id: 'kiwoun-overflow' });
    const summary = element('summary');
    summary.append(icon('menu'));
    summary.setAttribute('aria-label', 'Menu klubu a Okounu');
    summary.title = 'Menu klubu a Okounu';
    const panel = element('div', { id: 'kiwoun-overflow-panel' });
    overflow.append(summary, panel);
    toolbar.append(overflow);
    if (favorites) mountFavorites(toolbar, favorites);
    (document.getElementById('body') || document.body).prepend(toolbar);
    document.documentElement.dataset.kiwounBoard = 'true';
    // Put the reading control first; original native forms stay together in
    // compact disclosures below the board tools, with their handlers intact.
    const reader = document.getElementById('kiwoun-root');
    if (reader) panel.append(reader);
    fold(nativeHeader.querySelector(globalThis.Okounguts.selectors.menu), 'Navigace Okounu', 'navigation');
    const user = nativeHeader.querySelector(globalThis.Okounguts.selectors.user);
    if (user && !user.querySelector(globalThis.Okounguts.selectors.loginPassword)) fold(user, 'Účet', 'account');
    const tools = element('details', { id: 'kiwoun-board-tools', className: 'kiwoun-fold' });
    tools.dataset.kiwounFold = 'board';
    tools.append(element('summary', {}, 'O klubu'));
    const searchTools = element('details', { id: 'kiwoun-board-search', className: 'kiwoun-fold' });
    searchTools.append(element('summary', {}, 'Hledat v klubu'));
    searchTools.hidden = true;
    searchTools.addEventListener('toggle', () => {
      if (searchTools.open && overflow.open) searchTools.querySelector(globalThis.Okounguts.selectors.boardSearchWords)?.focus();
    });
    panel.append(searchTools, tools);
    const pagerTools = element('details', { id: 'kiwoun-pagers', className: 'kiwoun-fold' });
    pagerTools.append(element('summary', {}, 'Stránkování'));
    panel.append(pagerTools);
    const moderate = element('button', { id: 'kiwoun-moderation-toggle', type: 'button' }, 'Vybírat příspěvky ke správě');
    moderate.setAttribute('aria-pressed', 'false');
    moderate.addEventListener('click', () => {
      const enabled = document.body.dataset.kiwounModeration !== 'true';
      document.body.dataset.kiwounModeration = String(enabled);
      moderate.setAttribute('aria-pressed', String(enabled));
      moderate.textContent = enabled ? 'Ukončit výběr příspěvků' : 'Vybírat příspěvky ke správě';
      // This changes local presentation only; checked state and server data are untouched.
      overflow.open = false;
    });
    panel.append(nativeHeader, moderate);
    overflow.addEventListener('toggle', () => { if (overflow.open) closeMenus(overflow); });
  }

  function updateBoardTools() {
    const tools = document.getElementById('kiwoun-board-tools');
    const pagerTools = document.getElementById('kiwoun-pagers');
    if (!tools) return;
    const searchTools = document.getElementById('kiwoun-board-search');
    document.querySelectorAll('.main .col > .search').forEach(node => {
      if (searchTools && !searchTools.contains(node)) searchTools.append(node);
    });
    if (searchTools) {
      searchTools.hidden = !searchTools.querySelector('form');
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
    if (pagerTools) {
      document.querySelectorAll('.pager').forEach(pager => {
        if (!pagerTools.contains(pager) && !pager.querySelector('form, input, select, textarea, button')) pagerTools.append(pager);
      });
      pagerTools.hidden = !pagerTools.querySelector('.pager');
    }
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

  function mountParentReference(post, nativeLink) {
    if (!nativeLink) return;
    let url;
    try {
      url = new URL(nativeLink.href, location.href);
    } catch {
      return;
    }
    if (url.origin !== location.origin || url.username || url.password
        || !/^#article-\d+$/.test(url.hash) || url.hash.slice(1) === post.id
        || (url.pathname !== location.pathname && !/^\/boards\/[^/]+\/?$/.test(url.pathname))) return;

    const canonical = document.querySelector('#kiwoun-toolbar h2 a[href]');
    const boardPath = canonical ? new URL(canonical.href).pathname : location.pathname;
    const findParent = () => {
      if (url.pathname.replace(/\/$/, '') !== boardPath.replace(/\/$/, '')
          && url.pathname !== location.pathname) return null;
      const target = document.getElementById(url.hash.slice(1));
      const parts = globalThis.Okounguts.postParts(target);
      if (!parts || parts.ignored || target.classList.contains('held-item')) return null;
      return parts;
    };
    const original = () => element('a', {
      href: url.href, className: 'kiwoun-parent-original',
    }, 'Otevřít původní příspěvek');
    const details = element('details', { className: 'kiwoun-parent' });
    const summary = element('summary');
    const icon = element('span', { className: 'kiwoun-parent-icon' }, '↳');
    icon.setAttribute('aria-hidden', 'true');
    const label = element('span', {}, 'Odpověď na příspěvek');
    summary.append(icon, label);
    const preview = element('div', { className: 'kiwoun-parent-preview' });
    details.append(summary, preview);
    post.querySelector(':scope > .actions').before(details);

    function describe(parts) {
      const author = parts?.author?.textContent.trim();
      if (author) label.textContent = `Odpověď na: ${author}`;
      const image = parts?.avatar?.querySelector('img');
      if (!image?.complete || !image.naturalWidth || !image.naturalHeight || icon.firstElementChild) return;
      // Paint an already downloaded avatar without creating another image request.
      const canvas = element('canvas', { width: 48, height: 48 });
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const size = Math.min(image.naturalWidth, image.naturalHeight);
      try {
        ctx.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2,
          size, size, 0, 0, 48, 48);
        icon.replaceChildren(canvas);
      } catch {
        // Some avatar formats cannot be painted. Keep the reply marker.
      }
    }
    describe(findParent());
    details.addEventListener('toggle', () => {
      preview.replaceChildren();
      if (!details.open) return;
      const parent = findParent();
      describe(parent);
      const body = parent?.element.querySelector(':scope > .content');
      const text = body?.getClientRects().length ? body.innerText.trim() : '';
      const title = parent?.title?.innerText.trim();
      if (title) preview.append(element('strong', {}, title));
      const excerpt = Array.from(text).slice(0, 700).join('');
      preview.append(element('div', { className: 'kiwoun-parent-excerpt' },
        excerpt ? excerpt + (excerpt.length < text.length ? '…' : '') : 'Textový náhled není k dispozici.'));
      preview.append(original());
    });
  }

  function enhancePosts() {
    const posts = globalThis.Okounguts?.allPosts() || Array.from(document.querySelectorAll('div.item[id^="article-"]'));
    for (const post of posts) {
      if (post.querySelector(':scope > .kiwoun-post-header')) continue;
      const parts = globalThis.Okounguts?.postParts(post);
      const avatar = parts?.avatar || post.querySelector('.ico.user');
      const meta = parts?.meta || post.querySelector('.meta');
      const actions = parts?.actions || post.querySelector('.actions');
      if (!meta) continue;
      const header = element('div', { className: 'kiwoun-post-header' });
      post.prepend(header);
      if (avatar) header.append(avatar);
      header.append(meta);
      shortenDate(parts?.date || meta.querySelector('a.date.link'));
      if (actions) {
        const menu = element('details', { className: 'kiwoun-post-menu' });
        menu.dataset.kiwounFold = 'post-actions';
        const summary = element('summary');
        summary.append(icon('menu'));
        summary.setAttribute('aria-label', 'Akce příspěvku');
        summary.title = 'Akce příspěvku';
        actions.id ||= `kiwoun-actions-${post.id}`;
        actions.classList.add('kiwoun-post-actions');
        summary.setAttribute('aria-controls', actions.id);
        menu.append(summary);
        // Keep native actions a direct post child: reply code depends on this region.
        // The headline disclosure controls its presentation through aria-controls/CSS.
        const description = meta.querySelector(':scope > .descr');
        if (description) {
          description.classList.add('kiwoun-post-description');
          post.append(description);
        }
        header.append(menu);
        menu.addEventListener('toggle', () => { if (menu.open) closeMenus(menu); });
        mountParentReference(post, parts?.parent);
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
        const isBoard = globalThis.Okounguts?.route().type === 'board' || /^\/boards\//.test(location.pathname);
        if (isBoard) {
          makeBoardToolbar();
          updateBoardTools();
          enhancePosts();
        } else {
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
    if (!event.target.closest('#kiwoun-back, #kiwoun-favorites-panel, #kiwoun-overflow, .kiwoun-post-menu, .kiwoun-post-actions, .kiwoun-post-description, #kiwoun-settings')) closeMenus();
    else if (!event.target.closest('#kiwoun-back, #kiwoun-favorites-panel')) closeFavorites?.();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (document.querySelector('#kiwoun-favorites-panel:not([hidden])')) {
      closeFavorites?.(true);
      return;
    }
    const openMenu = document.querySelector('#kiwoun-overflow[open], .kiwoun-post-menu[open]');
    if (openMenu) {
      openMenu.open = false;
      openMenu.querySelector('summary')?.focus();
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
