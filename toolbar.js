/* Compact toolbar, native navigation, and club tools. */
(() => {
  'use strict';

  function create({ element, icon, parseUrl, getSettings, updateSettings, closeMenus }) {
    const guardedMarkForms = new WeakSet();
    let messageSearchSection, messageSearchRow;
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

    function mountMessageComposer(toolbar, form, recipient, selectors) {
      const section = form?.closest(selectors.composerSection);
      const toggle = section?.querySelector(selectors.composerToggle);
      const disclosure = section?.parentElement;
      if (!toggle || !recipient || !disclosure?.matches(selectors.composerDisclosure)) return false;
      section.classList.add('kiwoun-native-composer');
      const compose = element('button', { id: 'kiwoun-compose', type: 'button', title: 'Napsat vzkaz' });
      compose.setAttribute('aria-label', 'Napsat vzkaz');
      form.id ||= 'kiwoun-message-form';
      compose.setAttribute('aria-controls', form.id);
      const opened = () => disclosure.classList.contains('exp');
      const sync = () => compose.setAttribute('aria-expanded', String(opened()));
      compose.append(icon('compose'));
      compose.addEventListener('click', () => {
        const wasOpen = opened();
        if (toggle.getAttribute('href') === '#') {
          toggle.addEventListener('click', event => event.preventDefault(), { once: true });
        }
        toggle.click();
        if (wasOpen === opened()) disclosure.classList.replace(wasOpen ? 'exp' : 'col', wasOpen ? 'col' : 'exp');
        sync();
        if (opened()) recipient.focus();
      });
      new MutationObserver(sync).observe(disclosure, { attributes: true, attributeFilter: ['class'] });
      sync();
      toolbar.append(compose);
      return true;
    }

    function mount(isBoard, isHome, controls) {
      const { selectors, route, messagesParts } = globalThis.Okounguts;
      const isMessages = route().type === 'messages';
      const nativeHeader = document.querySelector('.head');
      const navigation = nativeHeader?.querySelector(selectors.menu);
      const logo = nativeHeader?.querySelector(selectors.logo);
      const user = nativeHeader?.querySelector(selectors.user);
      const login = user?.querySelector(selectors.loginPassword);
      const revealLogin = location.hash === globalThis.KiwounFavorites.LOGIN_HASH;
      const messageTools = isMessages ? messagesParts() : null;
      if (revealLogin && !login && nativeHeader?.querySelector(selectors.loginForm)) return;
      const title = isBoard ? document.querySelector('body.board .main h2, .main .main h2')
        : logo?.closest('h1');
      if (!nativeHeader || !title || !navigation) return;
      const toolbar = element('nav', { id: 'kiwoun-toolbar' });
      toolbar.setAttribute('aria-label', isMessages ? 'Vzkazník' : isBoard ? 'Klub' : 'Okoun');
      toolbar.dataset.page = isMessages ? 'messages' : isBoard ? 'board' : isHome ? 'home' : 'site';
      let favoritesDrawer;
      const favorites = Array.from(navigation.querySelectorAll('a[href]')).find(anchor => {
        const url = new URL(anchor.href, location.href);
        return url.origin === location.origin && ['/fav/topics', '/favourites.jsp'].includes(url.pathname) && !url.search;
      });
      if (isBoard) title.id ||= 'kiwoun-club-title';
      title.classList.add('kiwoun-toolbar-title');
      title.title = title.textContent.trim();
      if (isMessages) {
        toolbar.append(
          element('a', { href: '/fav/topics', className: 'kiwoun-management-back' }, '‹ Kluby'),
          element('h1', { className: 'kiwoun-toolbar-title' }, 'Vzkazník'),
        );
        const { form, recipient } = messageTools;
        const toggle = form?.closest(selectors.composerSection)?.querySelector(selectors.composerToggle);
        if (!login && recipient && (recipient.getClientRects().length || toggle)
            && !mountMessageComposer(toolbar, form, recipient, selectors)) {
          const compose = element('button', { id: 'kiwoun-compose', type: 'button', title: 'Napsat vzkaz' });
          compose.setAttribute('aria-label', 'Napsat vzkaz');
          compose.append(icon('compose'));
          compose.addEventListener('click', () => {
            if (!recipient.getClientRects().length) {
              toggle?.addEventListener('click', event => {
                if (toggle.getAttribute('href') === '#') event.preventDefault();
              }, { once: true });
              toggle?.click();
            }
            recipient.focus();
          });
          toolbar.append(compose);
        }
      } else toolbar.append(title);
      if (!isMessages && globalThis.KiwounSliding.onMobileFavoritesManagement()) {
        const clubs = element('a', { href: '/fav/topics', className: 'kiwoun-management-back' }, '‹ Kluby');
        toolbar.prepend(clubs);
      } else if (!isMessages && favorites) {
        const wrapper = element('div', { className: 'kiwoun-favorites' });
        favorites.id = 'kiwoun-back';
        favorites.title = 'Oblíbené kluby';
        favorites.setAttribute('aria-label', 'Oblíbené kluby');
        favorites.replaceChildren(icon('star'));
        wrapper.append(favorites);
        favoritesDrawer = globalThis.KiwounFavorites.mount(wrapper, favorites, {
          element, parseUrl, getSettings, updateSettings,
          closeMenus, showLogin,
        });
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

      const directorySearch = navigation?.querySelector('form.search');
      if (directorySearch && directorySearch.parentElement === navigation) navigation.prepend(directorySearch);
      const messageLinks = [...nativeHeader.querySelectorAll('a[href]')].filter(link => {
        const url = new URL(link.href, location.href);
        return url.origin === location.origin && !url.username && !url.password
          && ['/messages', '/messages.jsp', '/msgbox.do'].includes(url.pathname);
      });
      if (!isMessages && !login && messageLinks.length) {
        const unread = messageLinks.some(link => link.closest('.new'));
        const messages = element('a', { href: messageLinks[0].href, target: '_top',
          className: 'kiwoun-messages', title: unread ? 'Vzkazník · nové vzkazy' : 'Vzkazník' });
        messages.setAttribute('aria-label', messages.title);
        messages.toggleAttribute('data-unread', unread);
        messages.append(icon('messages'));
        toolbar.append(messages);
        if (unread) addEventListener('pagehide', () => {
          // Back may restore this document from memory after visiting the inbox.
          for (const shortcut of document.querySelectorAll('.kiwoun-messages[data-unread]')) {
            shortcut.removeAttribute('data-unread');
            shortcut.title = 'Vzkazník';
            shortcut.setAttribute('aria-label', shortcut.title);
          }
        }, { once: true });
      }
      let account = user;
      if (isMessages && login && globalThis.KiwounFavorites.preserveDraft()) {
        const href = globalThis.KiwounFavorites.loginDestination(`/myBoards.jsp${globalThis.KiwounFavorites.LOGIN_HASH}`);
        account.prepend(element('a', { href, target: '_blank', rel: 'noopener', className: 'kiwoun-menu-row' },
          'Přihlásit se v nové kartě'));
      }
      if (messageLinks.length) {
        if (!account) {
          account = element('div', { className: 'user' });
          nativeHeader.append(account);
        }
        account.prepend(...messageLinks.filter(link => !account.contains(link)));
        if (globalThis.KiwounSliding.isManagedFrame()) {
          for (const link of messageLinks) {
            if (!link.target || link.target === '_self') link.target = '_top';
          }
        }
      }
      const home = isBoard ? logo : null;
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
        row.addEventListener('click', () => {
          if (kind === 'reading' && globalThis.KiwounSliding.openSettings()) dismiss();
          else show(view);
        });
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

      const toolbarMenu = { overflow, close: dismiss, escape() {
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
      if (isMessages) {
        messageSearchSection = element('section', { className: 'kiwoun-message-search' });
        const view = addView('message-search', 'Hledat ve vzkazech', messageSearchSection, null, selectors.boardSearchWords);
        view.row.hidden = true;
        messageSearchRow = view.row;
      }
      const marks = messageTools?.marks;
      if (marks?.querySelector('input[type="checkbox"]')) {
        const select = element('button', { type: 'button', className: 'kiwoun-menu-row' }, 'Vybírat vzkazy');
        marks.classList.add('kiwoun-message-selection');
        select.setAttribute('aria-pressed', 'false');
        select.addEventListener('click', () => {
          const enabled = marks.toggleAttribute('data-kiwoun-selecting');
          select.setAttribute('aria-pressed', String(enabled));
          select.textContent = enabled ? 'Ukončit výběr vzkazů' : 'Vybírat vzkazy';
          dismiss(true);
        });
        rows.append(select);
      }
      controls.panel.removeAttribute('role');
      controls.panel.hidden = false;
      addView('reading', 'Čtení', controls.root, controls.toggle, '#kiwoun-font-size');
      if (tools) {
        const row = element('button', { id: 'kiwoun-board-tools-toggle', type: 'button', hidden: true }, 'O klubu');
        addView('club-info', 'O klubu', tools, row);
      }
      const accountView = account
        ? addView('account', login ? 'Přihlásit se' : 'Účet a zprávy', nativeHeader, null, login ? selectors.loginUsername : null)
        : null;
      function showLogin() {
        if (!login || !accountView) return false;
        open(summary, accountView);
        return true;
      }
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
          document.querySelectorAll('.kiwoun-post-menu[open]').forEach(menu => { menu.open = false; });
          document.body.dataset.kiwounModeration = String(enabled);
          moderate.setAttribute('aria-pressed', String(enabled));
          moderate.textContent = enabled ? 'Ukončit výběr příspěvků' : 'Vybírat příspěvky ke správě';
          dismiss(true);
        });
        rows.append(moderate);
      }
      if ((isBoard || isHome) && matchMedia('(max-width: 767px) and (pointer: coarse)').matches) {
        // Keep local club actions together, then site navigation, preferences and account.
        const createClub = navigation.querySelector('a[href="/create-board"]');
        if (createClub) createClub.classList.add('kiwoun-menu-row');
        for (const row of [home, site?.row, createClub, controls.toggle, accountView?.row]) {
          if (row) rows.append(row);
        }
      }
      // Keep the native header intact, including uncommon navigation controls.
      if (!panel.contains(nativeHeader)) panel.append(nativeHeader);
      show(null, false);
      if (revealLogin || isMessages || location.pathname === '/login.do'
          || globalThis.KiwounSliding.onMobileFavorites()) showLogin();
      const fitPanels = () => {
        const viewport = window.visualViewport;
        const bottom = viewport ? viewport.height + viewport.offsetTop : window.innerHeight;
        toolbar.style.setProperty('--kiwoun-panel-height', `${Math.max(0, bottom - toolbar.getBoundingClientRect().bottom - 12)}px`);
      };
      window.visualViewport?.addEventListener('resize', fitPanels);
      window.visualViewport?.addEventListener('scroll', fitPanels);
      new ResizeObserver(fitPanels).observe(toolbar);
      fitPanels();
      return { toolbarMenu, favoritesDrawer };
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
      const marks = document.querySelector('form[name="markArticlesForm"][action="/markArticles.do"]');
      const checkboxes = () => marks?.querySelectorAll('.item[id^="article-"] .delete input[type="checkbox"]') || [];
      marks?.querySelectorAll(':scope > .delete').forEach(control => control.classList.add('kiwoun-moderation-control'));
      if (marks && !guardedMarkForms.has(marks)) {
        guardedMarkForms.add(marks);
        function requireSelection(event) {
          if ([...checkboxes()].some(input => input.checked && !input.disabled && input.form === marks)) return;
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        marks.addEventListener('submit', requireSelection, true);
        marks.addEventListener('click', event => {
          if (event.target.closest('.kiwoun-moderation-control')) requireSelection(event);
        }, true);
      }
      const moderate = document.getElementById('kiwoun-moderation-toggle');
      if (moderate) moderate.hidden = !checkboxes().length;
      const { section, body } = nativeComposer();
      if (section) section.classList.add('kiwoun-native-composer');
      const compose = document.getElementById('kiwoun-compose');
      if (compose) compose.hidden = !body;
    }

    function updateMessageSearch() {
      if (!messageSearchSection) return;
      // Use the native field's form owner. A result can use a relative action,
      // an absolute action or a search box added after the header has mounted.
      for (const field of document.querySelectorAll('.main input[name="searchedUsers"]')) {
        const form = field.form;
        if (!form || form.method !== 'get') continue;
        const action = new URL(form.action);
        if (action.origin !== location.origin || action.pathname !== '/msgbox.do'
            || !form.contains(field) || !form.elements.namedItem('searchedStrings')) continue;
        const previous = form.parentElement;
        messageSearchSection.append(form);
        if (previous.matches('.search') && !previous.textContent.trim()
            && [...previous.children].every(child => child.matches('br'))) previous.hidden = true;
        messageSearchRow.hidden = false;
      }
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

    return { mount, arrangeHomeDirectory, updateBoardTools, updateMessageSearch, updatePagers };
  }

  globalThis.KiwounToolbar = Object.freeze({ create });
})();
