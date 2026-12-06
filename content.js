/* Kiwoun: native Okoun controls, bundled styling, local preferences. */
(() => {
  'use strict';
  if (window !== window.top && !globalThis.KiwounSliding.isManagedFrame()) {
    document.documentElement.dataset.kiwounNativeHeader = '';
    return;
  }
  if (globalThis.__kiwounLoaded) return;
  globalThis.__kiwounLoaded = true;

  const DEFAULTS = Object.freeze({
    fontSize: 18, theme: 'light', jumpToUnread: true, sortFavorites: 'native', desktopFavoritesOpen: false,
    exactTimestamps: false, lightbox: false, hideHome: false, saveDrafts: true, inlineReplies: false,
  });
  const MIN_FONT_SIZE = 12;
  const MAX_FONT_SIZE = 36;
  const THEMES = [['light', 'Světlý'], ['dark', 'Tmavý'], ['system', 'Podle zařízení'], ['classic', 'Klasický Okoun']];
  const STORAGE_KEY = 'kiwounSettings';
  let settings = { ...DEFAULTS };
  let timer;
  let controls;
  let favoritesDrawer;
  let toolbarMenu;
  let preferencesReady = !globalThis.chrome?.storage?.local;
  let headerSettled;
  const readingNavigation = globalThis.KiwounReadingNavigation.create();
  const readingBookmark = globalThis.KiwounReadingBookmark.create({
    element, closeMenus() {
      closeMenus();
      if (!toolbarMenu) controls?.setOpen(false);
    },
  });
  const toolbar = globalThis.KiwounToolbar.create({
    element, icon, parseUrl, getSettings: () => settings, closeMenus,
    updateSettings: changes => saveSettings({ ...settings, ...changes }),
  });
  function settleHeader(isBoard, isHome) {
    if (headerSettled) return;
    headerSettled = true;
    const mounted = toolbar.mount(isBoard, isHome, controls);
    if (mounted) ({ toolbarMenu, favoritesDrawer } = mounted);
    else document.documentElement.dataset.kiwounNativeHeader = '';
  }

  function normalize(value) {
    return {
      fontSize: Number.isInteger(value?.fontSize) && value.fontSize >= MIN_FONT_SIZE
        && value.fontSize <= MAX_FONT_SIZE ? value.fontSize : DEFAULTS.fontSize,
      theme: THEMES.some(([name]) => name === value?.theme) ? value.theme : DEFAULTS.theme,
      jumpToUnread: typeof value?.jumpToUnread === 'boolean' ? value.jumpToUnread : DEFAULTS.jumpToUnread,
      sortFavorites: globalThis.KiwounFavorites.normalizeOrder(value?.sortFavorites),
      desktopFavoritesOpen: value?.desktopFavoritesOpen === true,
      exactTimestamps: value?.exactTimestamps === true,
      lightbox: value?.lightbox === true,
      hideHome: value?.hideHome === true,
      saveDrafts: value?.saveDrafts !== false,
      inlineReplies: value?.inlineReplies === true,
    };
  }

  function applySettings(value) {
    const next = normalize(value);
    const timestampsChanged = next.exactTimestamps !== settings.exactTimestamps;
    const jumpChanged = next.jumpToUnread !== settings.jumpToUnread;
    const replyModeChanged = next.inlineReplies !== settings.inlineReplies;
    settings = next;
    if (replyModeChanged) syncThreadCues();
    if (preferencesReady) globalThis.KiwounDrafts.prepare(settings.saveDrafts);
    globalThis.KiwounImageViewer.configure(settings.lightbox);
    globalThis.KiwounSliding.syncHome(settings.hideHome);
    if (document.documentElement) {
      document.documentElement.style.setProperty('--kiwoun-font-size', `${settings.fontSize}px`);
      globalThis.KiwounSliding.applyTheme(settings.theme);
    }
    if (controls) {
      controls.font.value = String(settings.fontSize);
      controls.fontExact.value = String(settings.fontSize);
      controls.theme.value = settings.theme;
      controls.jump.checked = settings.jumpToUnread;
      for (const [key, checkbox] of controls.options) checkbox.checked = settings[key];
      controls.size.textContent = `${settings.fontSize} px`;
    }
    favoritesDrawer?.syncDesktop();
    if (jumpChanged) {
      favoritesDrawer?.updateLinks();
      if (globalThis.Okounguts.route().type === 'favorites') {
        globalThis.KiwounFavorites.updateNativeLinks(settings.jumpToUnread, parseUrl);
      }
    }
    if (timestampsChanged) refreshTimestamps();
  }

  function saveSettings(value) {
    if (settings.saveDrafts && value.saveDrafts === false) globalThis.KiwounDrafts.clearSaved();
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
    } else if (kind === 'messages') {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M3 5h18v14H3zM3 6l9 7 9-7');
      svg.append(path);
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
    jumpLabel.append(jump, ' Vždy přeskočit na první nepřečtený příspěvek');
    const options = new Map();
    const optionLabels = [
      ['lightbox', 'kiwoun-lightbox', ' Otevírat obrázky v prohlížeči Kiwoun'],
      ['saveDrafts', 'kiwoun-save-drafts', ' Automaticky ukládat rozepsané příspěvky'],
      ['hideHome', 'kiwoun-hide-home', ' Skrýt úvodní obrazovku Okounu'],
    ].map(([key, id, text]) => {
      const checkbox = element('input', { id, type: 'checkbox' });
      const label = element('label', { htmlFor: id, className: 'kiwoun-checkbox' });
      label.append(checkbox, text);
      options.set(key, checkbox);
      checkbox.addEventListener('change', () => saveSettings({ ...settings, [key]: checkbox.checked }));
      return label;
    });
    const theme = makeSelect('kiwoun-theme', 'Vzhled', THEMES);
    const plain = element('a', {
      id: 'kiwoun-plain-home', href: '/?kiwoun=off', target: '_blank', rel: 'noopener',
    }, 'Otevřít původní Okoun v nové kartě');
    const reset = element('button', { id: 'kiwoun-reset', type: 'button' }, 'Obnovit výchozí');
    const status = element('p', { id: 'kiwoun-status' });
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    panel.append(heading, element('label', { htmlFor: font.id }, 'Velikost textu'), fontRow);
    readingBookmark?.mountSettings(panel);
    panel.append(jumpLabel, ...optionLabels, theme.label, reset, plain, status);
    root.append(toggle, panel);
    const header = document.querySelector('.head');
    (header || document.body).append(root);
    const setOpen = open => {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) font.focus({ preventScroll: true });
      else toggle.focus();
    };
    controls = { root, panel, toggle, size, font, fontExact, jump, options, theme: theme.select, status, setOpen };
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

  function closeMenus(except) {
    favoritesDrawer?.close();
    if (toolbarMenu?.overflow !== except) toolbarMenu?.close();
    document.querySelectorAll('.kiwoun-post-menu[open]').forEach(menu => {
      if (menu !== except && !menu.contains(except)) menu.open = false;
    });
  }

  const MONTHS = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
  const timestamps = new WeakMap();
  const relativeTime = new Intl.RelativeTimeFormat('cs', { style: 'short' });
  const pragueOffset = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Prague', timeZoneName: 'shortOffset' });
  const relativeUnits = [
    ['year', 365 * 86400], ['month', 30 * 86400], ['day', 86400], ['hour', 3600], ['minute', 60],
  ];

  function offsetAt(timestamp) {
    const offset = pragueOffset.formatToParts(timestamp).find(part => part.type === 'timeZoneName')?.value;
    return Number(offset?.replace('GMT', '') || 0) * 3600000;
  }

  function parsePostTimestamp(original) {
    const normalized = original.replace(/\s+/g, ' ');
    const match = /^(\d{1,2})\.\s*([a-záčďéěíňóřšťúůýž]+)\s+(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/iu.exec(normalized);
    if (!match) return null;
    const month = MONTHS.indexOf(match[2].toLowerCase()) + 1;
    const [day, year, hour, minute, second] = [match[1], match[3], match[4], match[5], match[6] || '0'].map(Number);
    if (!month || hour > 23 || minute > 59 || second > 59 || day < 1 || day > new Date(year, month, 0).getDate()) return null;
    // Okoun renders the Czech wall time, including for readers in another time zone.
    const wall = Date.UTC(year, month - 1, day, hour, minute, second);
    const timestamp = wall - offsetAt(wall - offsetAt(wall));
    return { timestamp, exact: `${day}.${month}.${year} ${match[4].padStart(2, '0')}:${match[5]}` };
  }

  function renderTimestamp(button, now) {
    const { timestamp, exact } = timestamps.get(button);
    const delta = (timestamp - now) / 1000;
    const unit = relativeUnits.find(([, seconds]) => Math.abs(delta) >= seconds);
    const label = settings.exactTimestamps ? exact : unit ? relativeTime.format(Math.trunc(delta / unit[1]), unit[0]) : 'teď';
    button.textContent = label;
    button.setAttribute('aria-label', `${label}. Přepnout formát času u všech příspěvků`);
  }

  function refreshTimestamps() {
    const now = Date.now();
    document.querySelectorAll('button.kiwoun-timestamp').forEach(button => {
      if (timestamps.has(button)) renderTimestamp(button, now);
    });
  }

  function makeTimestamp(original) {
    const date = parsePostTimestamp(original);
    if (!date) return null;
    const button = element('button', { className: 'kiwoun-timestamp', type: 'button', title: original });
    timestamps.set(button, date);
    renderTimestamp(button, Date.now());
    button.addEventListener('click', () => saveSettings({ ...settings, exactTimestamps: !settings.exactTimestamps }));
    return button;
  }

  function mountPostTimestamp(anchor) {
    if (!anchor || anchor.classList.contains('kiwoun-timestamp-link')) return;
    const original = anchor.textContent.trim();
    const button = makeTimestamp(original);
    if (!button) return;
    let group = anchor.parentElement;
    if (!group.matches('.permalink')) {
      group = element('span', { className: 'permalink' });
      anchor.before(group);
      group.append(anchor);
    }
    group.classList.add('kiwoun-timestamp-group');
    group.prepend(button);
    anchor.classList.add('kiwoun-timestamp-link');
    anchor.setAttribute('aria-label', 'Odkaz na příspěvek');
    anchor.title ||= original;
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

  const olderReplies = new Map();
  const OLDER_REPLY_CACHE_LIMIT = 64;
  const OLDER_REPLIES_PER_SEARCH = 3;

  function replyEntries(posts) {
    const boardPath = document.querySelector('#kiwoun-toolbar h2 a[href]')?.pathname || location.pathname;
    const entries = new Map();
    for (const post of posts) {
      const parts = globalThis.Okounguts.postParts(post);
      if (!parts?.id) continue;
      const reference = parentReference(post, parts.parent, boardPath);
      entries.set(post.id, { post, parts, reference });
    }
    return entries;
  }

  function replyHistory(entry, entries, includeCached = false) {
    const seen = new Set([entry.post.id]);
    const history = [];
    const limit = includeCached ? 4 : 8;
    let reference = entry.reference;
    while (reference && history.length < limit && !seen.has(reference.id)) {
      seen.add(reference.id);
      const parent = reference.sameBoard ? entries.get(reference.id) : null;
      const parts = parent?.parts;
      const visible = parts && !parent.post.classList.contains('ignored')
        && !parent.post.classList.contains('held-item');
      const remote = includeCached && !parent ? olderReplies.get(reference.lookup) : null;
      history.push({ ...reference, parts: visible ? parts : null, remote });
      reference = visible ? parent.reference : remote?.parent;
    }
    return history;
  }

  function previewAvatar(parts, isParent, author = parts?.author?.textContent.trim(), remoteAvatar) {
    const badge = element('span', { className: 'kiwoun-parent-icon' },
      Array.from(author || '↳')[0].toLocaleUpperCase('cs'));
    badge.classList.toggle('kiwoun-parent-immediate', isParent);
    badge.setAttribute('aria-hidden', 'true');
    if (remoteAvatar) {
      const image = element('img', { alt: '', decoding: 'async', referrerPolicy: 'no-referrer' });
      image.addEventListener('load', () => badge.replaceChildren(image), { once: true });
      image.src = remoteAvatar;
      return badge;
    }
    const img = parts?.avatar?.querySelector('img');
    if (img) {
      const paint = () => {
        if (!img.naturalWidth || !img.naturalHeight) return;
        const canvas = element('canvas', { width: 48, height: 48 });
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const size = Math.min(img.naturalWidth, img.naturalHeight);
        try {
          ctx.drawImage(img, (img.naturalWidth - size) / 2, (img.naturalHeight - size) / 2,
            size, size, 0, 0, 48, 48);
          badge.replaceChildren(canvas);
        } catch {
          // Keep the initial if the browser cannot paint the avatar.
        }
      };
      if (img.complete) paint();
      else img.addEventListener('load', paint, { once: true });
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
    original.append(previewAvatar(parts, false, author, remote?.avatar));
    const date = remote?.date || parts?.date?.textContent.trim() || '';
    header.append(makeTimestamp(date) || element('span', {}, date),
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
    const avatarSrc = parts.avatar?.querySelector('img[src]')?.getAttribute('src')?.trim();
    const avatar = avatarSrc ? parseUrl(avatarSrc, response.url) : null;
    return {
      avatar: avatar?.protocol === 'https:' && !avatar.username && !avatar.password ? avatar.href : null,
      date: parts.date?.textContent.trim(), author: parts.author?.textContent.trim(),
      title: parts.title?.textContent.trim(),
      text: body?.textContent.trim() || '',
      photo,
      parent: parentReference(post, parts.parent, new URL(reference.lookup).pathname, response.url),
    };
  }

  function renderReplyPreview(state) {
    state.request?.abort();
    const request = new AbortController();
    state.request = request;
    const { preview, entry } = state;
    preview.replaceChildren();
    if (!entry.reference && state.cue) {
      for (const reply of state.entries.values()) {
        if (reply.reference?.sameBoard && reply.reference.id === entry.post.id &&
            !reply.parts.ignored && !reply.post.classList.contains('held-item')) {
          preview.append(replyCard({ parts: reply.parts, href: '#' + reply.post.id }));
        }
      }
      if (!preview.childElementCount) {
        preview.append(element('a', { href: state.cue.href, className: 'kiwoun-native-thread' }, 'Otevřít celé vlákno'));
      }
      return;
    }
    const seen = new Set([entry.post.id]);
    let next = entry.reference;
    const footer = element('div', { className: 'kiwoun-parent-card' });
    preview.append(footer);

    async function search() {
      if (!state.details.open || request.signal.aborted) return;
      const loading = element('span', {}, 'Načítám starší příspěvek…');
      loading.setAttribute('role', 'status');
      footer.replaceChildren(loading);
      let batch = 0;
      while (next && !seen.has(next.id)) {
        const { id, href, lookup } = next;
        const local = next.sameBoard ? state.entries.get(id) : null;
        if (local || !lookup) {
          const parts = local && !local.parts.ignored && !local.post.classList.contains('held-item') ? local.parts : null;
          seen.add(id);
          footer.before(replyCard({ parts, href }));
          next = parts ? local.reference : null;
          continue;
        }
        let remote = olderReplies.get(lookup);
        if (!remote) {
          if (batch === OLDER_REPLIES_PER_SEARCH) break;
          batch++;
          try {
            remote = await fetchOlderReply(next, request.signal);
          } catch {
            // The native permalink remains available if the lookup fails.
          }
          if (request.signal.aborted || !state.details.open || !footer.isConnected) return;
          if (remote) {
            if (olderReplies.size === OLDER_REPLY_CACHE_LIMIT) olderReplies.delete(olderReplies.keys().next().value);
            olderReplies.set(lookup, remote);
          }
        }
        seen.add(id);
        footer.before(replyCard({ href, remote, message: 'Starší příspěvek se nepodařilo načíst.' }));
        next = remote?.parent;
      }
      updateReplyStrip(state);
      if (!next || seen.has(next.id)) {
        footer.remove();
      } else {
        const more = element('button', { type: 'button' }, 'Načíst další');
        more.addEventListener('click', search, { once: true });
        footer.replaceChildren(more);
      }
    }

    void search();
  }

  const threadStrips = new WeakMap();
  const histories = new WeakMap();

  function updateReplyHistory(entry, entries, cue = null) {
    const { post, reference } = entry;
    let state = histories.get(post);
    if (!reference && !cue) {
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
        if (settings.inlineReplies) state.cue?.setAttribute('aria-expanded', String(details.open));
        if (details.open) renderReplyPreview(state);
        else {
          state.request?.abort();
          preview.replaceChildren();
        }
      });
    }
    const history = replyHistory(entry, entries);
    const changed = history.length !== state.history?.length || history.some((item, index) => {
      const previous = state.history[index];
      return item.href !== previous.href || item.parts?.element !== previous.parts?.element;
    });
    Object.assign(state, { history, entry, entries, cue });
    state.summary.hidden = Boolean(cue);
    if (cue) syncThreadCue(cue, state.details);
    else state.details.hidden = false;

    if (changed && state.details.open) renderReplyPreview(state);
    updateReplyStrip(state);
  }

  function updateReplyStrip(state) {
    const history = replyHistory(state.entry, state.entries, true);
    const fingerprint = JSON.stringify(history.map(({ parts, href, remote }) => [
      href, Boolean(parts), parts?.author?.textContent, parts?.avatar?.querySelector('img')?.naturalWidth,
      remote?.author, remote?.avatar,
    ]));
    if (state.fingerprint === fingerprint) return;
    state.fingerprint = fingerprint;
    const author = history[0]?.parts?.author?.textContent.trim() || history[0]?.remote?.author;
    const label = author ? `Kontext odpovědi na: ${author}` : 'Kontext odpovědi';
    state.summary.setAttribute('aria-label', label);
    state.summary.title = label;
    state.summary.replaceChildren(...history.reverse().map(({ parts, remote }, index, strip) =>
      previewAvatar(parts, index === strip.length - 1, remote?.author, remote?.avatar)));
  }

  function syncThreadCue(cue, details) {
    cue.toggleAttribute('data-kiwoun-inline', settings.inlineReplies);
    details.hidden = !settings.inlineReplies;
    if (settings.inlineReplies) {
      cue.setAttribute('aria-label', 'Zobrazit odpovědi v příspěvku');
      cue.setAttribute('aria-expanded', String(details.open));
    } else {
      details.open = false;
      cue.setAttribute('aria-label', 'Zobrazit vlákno');
      cue.removeAttribute('aria-expanded');
    }
  }

  function syncThreadCues() {
    document.querySelectorAll('.kiwoun-track-thread').forEach(cue => {
      const state = histories.get(cue.parentElement);
      if (state) syncThreadCue(cue, state.details);
    });
  }

  let cuePress;
  let heldCue;
  function cancelCuePress() {
    if (cuePress) clearTimeout(cuePress.timer);
    cuePress = null;
  }
  document.addEventListener('pointerdown', event => {
    cancelCuePress();
    heldCue = null;
    const cue = event.target.closest('.kiwoun-track-thread');
    if (!cue || !event.isPrimary || event.button !== 0) return;
    cuePress = { x: event.clientX, y: event.clientY, timer: setTimeout(() => {
      cuePress = null;
      if (!cue.isConnected) return;
      heldCue = cue;
      saveSettings({ ...settings, inlineReplies: !settings.inlineReplies });
    }, 450) };
  }, { passive: true });
  document.addEventListener('pointermove', event => {
    if (cuePress && Math.hypot(event.clientX - cuePress.x, event.clientY - cuePress.y) > 10) cancelCuePress();
  }, { passive: true });
  document.addEventListener('pointerup', cancelCuePress);
  document.addEventListener('pointercancel', cancelCuePress);
  document.addEventListener('contextmenu', event => {
    if (event.pointerType === 'touch' && event.target.closest('.kiwoun-track-thread')) event.preventDefault();
  });
  document.addEventListener('click', event => {
    if (!heldCue?.contains(event.target)) return;
    heldCue = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  function enhancePosts() {
    const entries = replyEntries(globalThis.Okounguts.allPosts());
    let previous;
    for (const entry of entries.values()) {
      const { post, parts: { avatar, meta, date }, reference } = entry;
      post.classList.remove('kiwoun-parent-adjacent');
      if (previous?.reference?.sameBoard && previous.reference.id === post.id) {
        previous.post.classList.add('kiwoun-parent-adjacent');
      }
      previous = entry;
      let header = post.querySelector(':scope > .kiwoun-post-header');
      if (!header && meta) {
        header = element('div', { className: 'kiwoun-post-header' });
        post.prepend(header);
        if (avatar) header.append(avatar);
        header.append(meta);
      }
      mountPostTimestamp(date);
      globalThis.KiwounImageViewer.prepare(entry.parts.body);
      const { actions, reply } = entry.parts;
      if (actions) actions.classList.add('kiwoun-post-actions');
      const nativeThread = actions?.querySelector('a.thread[href]');
      const threadHref = nativeThread?.origin === location.origin ? nativeThread.href : null;
      let menu = header?.querySelector('.kiwoun-post-menu');
      if (header && (reply || threadHref || readingBookmark) && !menu) {
        menu = element('details', { className: 'kiwoun-post-menu' });
        menu.dataset.kiwounFold = 'post-actions';
        const summary = element('summary');
        summary.append(icon('menu'));
        summary.setAttribute('aria-label', 'Akce příspěvku');
        summary.title = 'Akce příspěvku';
        menu.append(summary, element('div', { className: 'kiwoun-post-menu-panel' }));
        header.append(menu);
        menu.addEventListener('toggle', () => { if (menu.open) closeMenus(menu); });
      }
      if (menu) {
        const panel = menu.querySelector('.kiwoun-post-menu-panel');
        if (reply && !panel.querySelector('.kiwoun-post-reply')) {
          const action = element('button', { className: 'kiwoun-post-reply', type: 'button' }, 'Odpovědět');
          action.addEventListener('click', () => {
            menu.open = false;
            menu.querySelector('summary').focus({ preventScroll: true });
            globalThis.Okounguts.postParts(post)?.reply?.click();
          });
          panel.prepend(action);
        }
        let threadLink = panel.querySelector('.kiwoun-native-thread');
        if (threadHref && !threadLink) {
          threadLink = element('a', { className: 'kiwoun-native-thread', href: threadHref }, 'Vlákno na Okounu');
          panel.append(threadLink);
        } else if (threadHref && threadLink.href !== threadHref) {
          threadLink.href = threadHref;
        } else if (!threadHref) threadLink?.remove();
        readingBookmark?.mountPost(panel, entry.parts.id);
      }
      if (threadHref && globalThis.KiwounSliding.canOpenThread()) {
        let cue = post.querySelector(':scope > .kiwoun-track-thread');
        if (!cue) {
          cue = element('a', { className: 'kiwoun-track-thread' });
          cue.addEventListener('click', event => {
            if (!settings.inlineReplies || event.defaultPrevented || event.button !== 0 ||
                event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            const state = histories.get(post);
            if (!state) return;
            event.preventDefault();
            state.details.open = !state.details.open;
          });
          post.append(cue);
        }
        if (cue.href !== threadHref) cue.href = threadHref;
        updateReplyHistory(entry, entries, cue);
        const parents = replyHistory(entry, entries, true).reverse();
        const strip = parents.length ? parents : [{ parts: entry.parts }];
        const fingerprint = JSON.stringify(strip.map(({ href, parts, remote }) =>
          [href, parts?.author?.textContent, parts?.avatar?.querySelector('img')?.src, remote?.author, remote?.avatar]));
        if (threadStrips.get(cue) !== fingerprint) {
          threadStrips.set(cue, fingerprint);
          cue.replaceChildren(...strip.map(({ parts, remote }, i) =>
            previewAvatar(parts, i === strip.length - 1, remote?.author, remote?.avatar)));
        }
      } else {
        post.querySelector(':scope > .kiwoun-track-thread')?.remove();
        updateReplyHistory(entry, entries);
      }
    }
  }

  function enhanceMessages() {
    const { messages } = globalThis.Okounguts.messagesParts();
    const search = document.querySelector('.kiwoun-message-search input[name="searchedUsers"]')?.form
      || globalThis.Okounguts.messagesParts().search;
    const account = document.querySelector('.head .user');
    const accountAvatar = account?.querySelector('img')?.getAttribute('src');
    const accountName = globalThis.KiwounFavorites.accountName();
    const destination = search && new URL(search.action);
    const canFilter = destination?.origin === location.origin && destination.pathname === '/msgbox.do'
      && search.method === 'get' && search.elements.namedItem('searchedUsers');
    const applied = new URL(location.href).searchParams;
    const selected = applied.get('searchedUsers') ?? search?.elements.namedItem('searchedUsers')?.defaultValue ?? '';
    const words = applied.get('searchedStrings') ?? search?.elements.namedItem('searchedStrings')?.defaultValue ?? '';
    function filterHref(correspondent) {
      const url = new URL(destination);
      if (words) url.searchParams.set('searchedStrings', words);
      if (correspondent) url.searchParams.set('searchedUsers', correspondent);
      return url.href;
    }
    const toolbar = document.querySelector('#kiwoun-toolbar[data-page="messages"]');
    if (toolbar && canFilter && selected && !document.getElementById('kiwoun-correspondent-filter')) {
      const status = element('div', { id: 'kiwoun-correspondent-filter' });
      status.append(element('span', {}, `Komunikace: ${selected}`),
        element('a', { href: filterHref('') }, 'Zrušit filtr'));
      toolbar.after(status);
    }
    for (const message of messages) {
      const meta = message.querySelector(':scope > .meta');
      if (!meta || message.querySelector(':scope > .kiwoun-post-header')) continue;
      const avatar = message.querySelector(':scope > :is(.icowrp, .ico.user)');
      const user = meta.querySelector(':scope > .user');
      const date = meta.querySelector(':scope > .date');
      const nativeActions = message.querySelector(':scope > .actions');
      const originalDate = date?.textContent.trim();
      const correspondent = user?.textContent.trim();
      const name = user?.querySelector('b')?.textContent.trim() || correspondent?.replace(/^(?:Od|Pro):\s*/u, '');
      const filter = canFilter && name && (!accountName || name.toLocaleLowerCase('cs') !== accountName.toLocaleLowerCase('cs'))
        ? filterHref(name) : null;
      const outgoing = message.classList.contains('to');
      const header = element('div', { className: 'kiwoun-post-header kiwoun-message-header' });
      message.prepend(header);
      avatar?.classList.add('kiwoun-message-avatar');
      if (outgoing) {
        const self = element('span', { className: 'kiwoun-message-avatar kiwoun-message-self', title: 'Vy' });
        self.setAttribute('role', 'img');
        self.setAttribute('aria-label', 'Vy');
        if (accountName && accountAvatar) self.append(element('img', { src: accountAvatar, alt: '' }));
        header.append(self);
      }
      const direction = message.classList.contains('from') ? 'Od' : message.classList.contains('to') ? 'Pro' : '';
      if (direction) {
        const arrow = element('span', { className: 'kiwoun-message-direction', title: direction },
          direction === 'Od' ? '↙' : '↗');
        if (user?.textContent.trim().startsWith(direction + ':')) arrow.setAttribute('aria-hidden', 'true');
        else {
          arrow.setAttribute('role', 'img');
          arrow.setAttribute('aria-label', direction);
        }
        header.append(arrow);
      }
      if (user) user.title ||= correspondent;
      if (filter && user && !user.querySelector('a[href]')) {
        const nameLink = element('a', { href: filter, title: `Komunikace: ${name}` });
        nameLink.append(...user.childNodes);
        user.append(nameLink);
      }
      if (date && !date.querySelector('a, button') && date.tagName !== 'A') {
        const timestamp = makeTimestamp(originalDate);
        if (timestamp) {
          timestamp.classList.add('kiwoun-message-timestamp');
          date.before(timestamp);
          date.classList.add('kiwoun-message-original-date');
        } else date.title ||= originalDate;
      }
      header.append(meta);
      const hasActions = nativeActions?.querySelector('a, button');
      if (hasActions || correspondent || originalDate) {
        const actions = nativeActions || element('div', { className: 'actions' });
        const info = element('div', { className: 'kiwoun-message-details', tabIndex: -1 });
        if (correspondent) info.append(element('div', {}, correspondent));
        if (originalDate) info.append(element('div', {}, originalDate));
        if (filter) info.append(element('a', { href: filter }, `Komunikace: ${name}`));
        if (outgoing && avatar) info.append(avatar);
        actions.append(info);
        if (!nativeActions) message.append(actions);
        const menu = element('details', { className: 'kiwoun-post-menu kiwoun-message-menu' });
        const label = hasActions ? 'Akce vzkazu' : 'Podrobnosti vzkazu';
        const summary = element('summary', { title: label });
        summary.setAttribute('aria-label', label);
        summary.append(icon('menu'));
        menu.append(summary);
        header.append(menu);
        // Okoun's action handlers keep their original direct message parent.
        actions.id ||= `${message.id}-actions`;
        actions.classList.add('kiwoun-message-actions');
        summary.setAttribute('aria-controls', actions.id);
        summary.setAttribute('aria-expanded', 'false');
        menu.addEventListener('toggle', () => {
          summary.setAttribute('aria-expanded', String(menu.open));
          if (menu.open) {
            closeMenus(menu);
            (actions.querySelector(':scope > :is(a, button)') || info).focus({ preventScroll: true });
          }
        });
        actions.addEventListener('click', event => {
          if (event.target.closest('a') && !actions.classList.contains('replyForm')) {
            if (actions.contains(document.activeElement)) summary.focus({ preventScroll: true });
            menu.open = false;
          }
        });
      }
      if (!outgoing && avatar) header.append(avatar);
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
        const isHome = route === 'home';
        settleHeader(isBoard, isHome);
        if (isBoard) {
          globalThis.KiwounRecentClubs.record();
          toolbar.updateBoardTools();
          enhancePosts();
          if (preferencesReady) globalThis.KiwounDrafts.prepare(settings.saveDrafts);
        } else if (isHome && toolbarMenu) {
          document.documentElement.dataset.kiwounHome = 'true';
          toolbar.arrangeHomeDirectory();
        } else if (route === 'messages') {
          toolbar.updateMessageSearch();
          enhanceMessages();
          toolbar.updatePagers();
        } else if (route === 'favorites' && preferencesReady) {
          globalThis.KiwounFavorites.updateNativeLinks(settings.jumpToUnread, parseUrl);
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
        if (preferencesReady) {
          readingNavigation.enter(settings.jumpToUnread);
          globalThis.KiwounSliding.prepare(() => settings, controls, closeMenus,
            sortFavorites => saveSettings({ ...settings, sortFavorites }));
        }
      }
    } finally {
      observer.observe(document, { childList: true, subtree: true });
    }
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(() => { timer = null; enhance(); }, 60);
  }
  const observer = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node.nodeType === Node.ELEMENT_NODE && !node.closest?.('#kiwoun-root')))) schedule();
  });
  document.addEventListener('pointerdown', event => {
    if (event.target.closest('.kiwoun-favorites')) return;
    if (!event.target.closest('#kiwoun-overflow, #kiwoun-desktop-search, .kiwoun-post-menu, .kiwoun-post-actions, .kiwoun-message-actions, #kiwoun-settings')) closeMenus();
    else favoritesDrawer?.close();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || document.getElementById('kiwoun-image-viewer')?.open) return;
    if (favoritesDrawer?.handleEscape()) {
      event.preventDefault();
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
    }
  });
  applySettings(DEFAULTS);
  enhance();
  if (document.readyState === 'loading') {
    document.addEventListener('readystatechange', enhance, { once: true });
    document.addEventListener('DOMContentLoaded', enhance, { once: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshTimestamps();
  });
  if (globalThis.chrome?.storage?.local) {
    chrome.storage.local.get(STORAGE_KEY, values => {
      if (!chrome.runtime.lastError) applySettings(values[STORAGE_KEY]);
      preferencesReady = true;
      enhance();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[STORAGE_KEY]) applySettings(changes[STORAGE_KEY].newValue);
    });
  }
})();
