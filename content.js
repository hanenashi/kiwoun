/* Kiwoun: native Okoun controls, bundled styling, local preferences. */
(() => {
  'use strict';
  if (globalThis.__kiwounLoaded) return;
  globalThis.__kiwounLoaded = true;

  const DEFAULTS = Object.freeze({ fontSize: 18, theme: 'light' });
  const FONT_SIZES = [16, 18, 20, 22];
  const THEMES = ['light', 'dark', 'system'];
  const STORAGE_KEY = 'kiwounSettings';
  let settings = { ...DEFAULTS };
  let timer;
  let controls;

  function normalize(value) {
    return {
      fontSize: FONT_SIZES.includes(value?.fontSize) ? value.fontSize : DEFAULTS.fontSize,
      theme: THEMES.includes(value?.theme) ? value.theme : DEFAULTS.theme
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
      controls.theme.value = settings.theme;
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
    const toggle = element('button', { id: 'kiwoun-toggle', type: 'button' }, 'Kiwoun');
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
    const font = makeSelect('kiwoun-font-size', 'Velikost textu', FONT_SIZES.map(size => [String(size), `${size} px`]));
    const theme = makeSelect('kiwoun-theme', 'Vzhled', [['light', 'Světlý'], ['dark', 'Tmavý'], ['system', 'Podle zařízení']]);
    const reset = element('button', { id: 'kiwoun-reset', type: 'button' }, 'Obnovit výchozí');
    const status = element('p', { id: 'kiwoun-status' });
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    panel.append(heading, font.label, theme.label, reset, status);
    root.append(toggle, panel);
    const header = document.querySelector('.head');
    (header || document.body).append(root);
    controls = { root, panel, toggle, title, font: font.select, theme: theme.select, status };
    applySettings(settings);

    const setOpen = open => {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) title.focus();
      else toggle.focus();
    };
    toggle.addEventListener('click', () => setOpen(panel.hidden));
    close.addEventListener('click', () => setOpen(false));
    font.select.addEventListener('change', () => saveSettings({ ...settings, fontSize: Number(font.select.value) }));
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
    if (!node || node.closest('#kiwoun-root')) return null;
    const existing = node.closest('[data-kiwoun-fold]');
    if (existing) return existing;
    const details = element('details', { className: `kiwoun-fold kiwoun-fold-${kind}` });
    details.dataset.kiwounFold = kind;
    const summary = element('summary', {}, label);
    node.before(details);
    details.append(summary, node);
    return details;
  }

  function compactNavigation() {
    const header = document.querySelector('.head');
    if (!header) return;
    let navigation = document.getElementById('kiwoun-navigation');
    if (!navigation) {
      navigation = element('nav', { id: 'kiwoun-navigation' });
      navigation.setAttribute('aria-label', 'Rychlá navigace Okoun');
      header.append(navigation);
    }
    const menu = header.querySelector('.menu');
    if (menu) {
      for (const anchor of menu.querySelectorAll('a[href]')) {
        const target = new URL(anchor.href, location.href);
        if (target.origin !== location.origin) continue;
        if (target.pathname === '/fav/topics' || target.pathname === '/favourites.jsp') {
          anchor.classList.add('kiwoun-shortcut');
          const originalLabel = anchor.textContent.trim();
          const unread = target.searchParams.has('unread') || target.searchParams.get('new') === '1';
          anchor.setAttribute('aria-label', originalLabel || (unread ? 'Oblíbené kluby s novými příspěvky' : 'Oblíbené kluby'));
          if (!anchor.title) anchor.title = originalLabel;
          anchor.textContent = unread ? 'Nové' : 'Oblíbené';
          navigation.append(anchor);
        }
      }
      const foldedMenu = fold(menu, 'Menu a hledání', 'navigation');
      if (foldedMenu) navigation.append(foldedMenu);
    }
    const user = header.querySelector('.user');
    if (user && !user.querySelector('input[type="password"]')) {
      const account = fold(user, 'Účet', 'account');
      if (account) navigation.append(account);
    }
  }

  function compactBoard() {
    const title = document.querySelector('body.board .main h2, .main .main h2');
    let tools = document.getElementById('kiwoun-board-tools');
    if (title && !tools) {
      tools = element('details', { id: 'kiwoun-board-tools', className: 'kiwoun-fold' });
      tools.dataset.kiwounFold = 'board';
      tools.append(element('summary', {}, 'O klubu a hledání'));
      title.after(tools);
    }
    if (tools) {
      // Move only these standalone regions. Native forms and their controls stay together.
      document.querySelectorAll('.main .ctx, .main .welcome, body.board .main .settings, .main .col > .search').forEach(node => {
        if (!tools.contains(node) && !node.contains(tools)) tools.append(node);
      });
    }
    document.querySelectorAll('form[name="markArticlesForm"] > span.yui-button.delete').forEach(node => {
      fold(node, 'Správa příspěvků', 'moderation');
    });
  }

  function enhance() {
    observer.disconnect();
    try {
      ensureViewport();
      if (document.documentElement) {
        document.documentElement.dataset.kiwoun = 'true';
        applySettings(settings);
      }
      // Relocate native regions only after parsing, not while the HTML parser owns them.
      if (document.readyState !== 'loading') {
        mountSettings();
        compactNavigation();
        if (globalThis.Okounguts?.route().type === 'board' || /^\/boards\//.test(location.pathname)) compactBoard();
        document.querySelectorAll('.item .content table').forEach(table => {
          if (table.parentElement?.classList.contains('kiwoun-table-scroll')) return;
          const wrapper = element('div', { className: 'kiwoun-table-scroll', tabIndex: 0 });
          wrapper.setAttribute('role', 'region');
          wrapper.setAttribute('aria-label', 'Tabulka, posouvání do stran');
          table.before(wrapper);
          wrapper.append(table);
        });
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
    if (records.some(record => [...record.addedNodes].some(node => node.nodeType === Node.ELEMENT_NODE &&
        !node.closest?.('#kiwoun-root')))) schedule();
  });
  applySettings(DEFAULTS);
  enhance();
  document.addEventListener('DOMContentLoaded', enhance, { once: true });
  if (globalThis.chrome?.storage?.local) {
    chrome.storage.local.get(STORAGE_KEY, values => {
      if (!chrome.runtime.lastError) applySettings(values[STORAGE_KEY]);
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[STORAGE_KEY]) applySettings(changes[STORAGE_KEY].newValue);
    });
  }
})();
