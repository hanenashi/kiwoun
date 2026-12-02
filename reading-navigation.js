/* Kiwoun club entry and browser history restoration. */
(() => {
  'use strict';

  const UNREAD = '#kiwoun-unread';
  const NEWEST = '#kiwoun-newest';
  const RETURN_KEY = 'kiwounReadingReturn';
  const isBoard = () => /^\/boards\/[^/]+\/?$/.test(location.pathname);
  const explicitUnread = query => query.has('unread') || query.get('new') === '1';
  const unreadDate = hash => /^#kiwoun-unread-(\d{8}-\d{6})$/.exec(hash)?.[1];
  const isIntent = hash => hash === UNREAD || hash === NEWEST || Boolean(unreadDate(hash));

  function favoriteHref(board, unread, jumpToUnread) {
    if (jumpToUnread && unread) return unreadHref(unread);
    return jumpToUnread || board.hash ? board.href : board.href + NEWEST;
  }

  function unreadHref(url) {
    if (url.hash || explicitUnread(url.searchParams)) return url.href;
    const date = url.searchParams.get('f');
    return url.href + UNREAD + (/^\d{8}-\d{6}$/.test(date) ? `-${date}` : '');
  }

  function focusPost(post) {
    if (!post) return;
    if (!post.hasAttribute('tabindex')) post.tabIndex = -1;
    post.focus({ preventScroll: true });
    post.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  function jumpToPost(intent) {
    const guts = globalThis.Okounguts;
    if (intent === NEWEST) {
      focusPost(guts.allPosts()[0]);
      return;
    }
    let oldest;
    let oldestId;
    for (const post of guts.unreadPosts()) {
      const id = /^article-(\d+)$/.exec(post.id)?.[1];
      if (!id) continue;
      const articleId = BigInt(id);
      if (oldestId === undefined || articleId < oldestId) {
        oldest = post;
        oldestId = articleId;
      }
    }
    // A dated count link loads the page ending at Okoun's unread boundary.
    // That boundary is still useful if the server has since cleared the markers.
    focusPost(oldest || (unreadDate(intent) ? guts.allPosts().at(-1) : null));
  }

  function keepDateCursor() {
    const date = unreadDate(location.hash);
    if (!date || location.search) return;
    try {
      // Okoun removes the cursor from the URL. Retain it for reload and cold Back.
      history.replaceState(history.state, '', `?f=${date}${location.hash}`);
    } catch {
      // The board that Okoun already loaded remains usable.
    }
  }

  function create() {
    const navigation = performance.getEntriesByType('navigation')[0];
    let entryDecided = false;
    let interactions = 0;
    let saveTimer;

    function savePosition() {
      clearTimeout(saveTimer);
      if (!isBoard() || document.readyState === 'loading') return;
      const state = history.state;
      if (state !== null && Object.getPrototypeOf(state) !== Object.prototype) return;
      const toolbarBottom = document.getElementById('kiwoun-toolbar')?.getBoundingClientRect().bottom ?? 0;
      const visible = globalThis.Okounguts.allPosts().map(node => ({ node, rect: node.getBoundingClientRect() }))
        .filter(({ rect }) => rect.bottom > toolbarBottom && rect.top < innerHeight);
      const anchor = visible.find(({ rect }) => rect.top >= toolbarBottom && rect.top <= innerHeight / 2) || visible[0];
      if (!anchor && !state?.[RETURN_KEY]) return;
      const next = { ...state };
      if (anchor) next[RETURN_KEY] = { url: location.href, id: anchor.node.id, top: anchor.rect.top };
      else delete next[RETURN_KEY];
      try {
        history.replaceState(next, '');
      } catch {
        // Browser scroll restoration remains available if history is read-only.
      }
    }

    function restorePosition() {
      if (!isBoard()) return;
      const snapshot = history.state?.[RETURN_KEY];
      if (snapshot?.url !== location.href || !/^article-\d+$/.test(snapshot.id)
          || !Number.isFinite(snapshot.top)) return;
      const before = interactions;
      // Give the browser its own history restoration before correcting the offset.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (interactions !== before || location.href !== snapshot.url) return;
        const post = document.getElementById(snapshot.id);
        if (!post?.matches(globalThis.Okounguts.selectors.posts)) return;
        scrollBy({ top: post.getBoundingClientRect().top - snapshot.top, behavior: 'instant' });
      }));
      return true;
    }

    if (isBoard()) {
      for (const type of ['pointerdown', 'wheel', 'touchstart', 'keydown']) {
        document.addEventListener(type, () => { interactions += 1; }, { capture: true, passive: true });
      }
      window.addEventListener('hashchange', event => {
        const before = new URL(event.oldURL).hash;
        const after = new URL(event.newURL).hash;
        if (after !== before && isIntent(after) && !restorePosition()) jumpToPost(after);
      });
      window.addEventListener('scroll', () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(savePosition, 200);
      }, { passive: true });
      document.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (link?.origin === location.origin && (!link.target || link.target === '_self')) savePosition();
      }, { capture: true });
      window.addEventListener('pageshow', event => {
        keepDateCursor();
        if (event.persisted || navigation?.type === 'back_forward') restorePosition();
      });
    }

    return {
      enter(jumpToUnread) {
        if (entryDecided || !isBoard()) return;
        entryDecided = true;
        keepDateCursor();
        if (interactions || (navigation && navigation.type !== 'navigate')) return;
        const query = new URLSearchParams(location.search);
        if (isIntent(location.hash)) jumpToPost(location.hash);
        else if (!location.hash && [...query].every(([key, value]) => key === 'unread' || (key === 'new' && value === '1'))
            && (jumpToUnread || explicitUnread(query))) jumpToPost(UNREAD);
      },
    };
  }

  globalThis.KiwounReadingNavigation = Object.freeze({ create, favoriteHref, unreadHref, focusPost });
})();
