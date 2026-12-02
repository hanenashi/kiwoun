/* Portrait navigation prototype over native Okoun documents. */
(() => {
  'use strict';

  const phone = matchMedia('(max-width: 767px) and (pointer: coarse)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const favorites = '/fav/topics';
  const stateKey = 'kiwounSlidingReturn';
  const nav = globalThis.navigation;
  let surface;
  let pendingSlide;
  let favoritesRestored = false;
  let shown = false;
  let restoreScheduled = false;
  let gesture;
  let suppressClickUntil = 0;

  // Opt in only on portrait touch documents. Other pages keep native timing.
  if (phone.matches && !reducedMotion.matches && 'onpagereveal' in window) {
    const transitions = new CSSStyleSheet();
    transitions.replaceSync('@view-transition { navigation: auto; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, transitions];
  }

  function kind(href) {
    if (!href) return null;
    const { origin, pathname, hash } = new URL(href, location.href);
    if (origin !== location.origin || hash === '#kiwoun-login') return null;
    if (pathname === '/' || pathname === '/index.jsp') return 'home';
    if (pathname === favorites || pathname === '/favourites.jsp') return 'favorites';
    if (/^\/boards\/[^/]+\/?$/.test(pathname)) return 'club';
    return null;
  }

  function direction(activation) {
    if (!['push', 'traverse'].includes(activation?.navigationType)) return null;
    const from = kind(activation.from?.url);
    const to = kind(activation.entry?.url);
    if ((from === 'home' && to === 'favorites') || (from === 'favorites' && to === 'club')) return 'forward';
    if ((from === 'club' && to === 'favorites') || (from === 'favorites' && to === 'home')) return 'backward';
    return null;
  }

  function animate(event, activation, incoming) {
    const transition = event.viewTransition;
    const slide = phone.matches && !reducedMotion.matches ? direction(activation) : null;
    const restoringFavorites = incoming && needsFavoriteRestore();
    if (!transition || !slide || (incoming && (!surface || restoringFavorites))) {
      transition?.skipTransition();
      if (incoming && slide) {
        pendingSlide = slide;
        playIncomingSlide();
      }
      return;
    }
    markSlide(slide, transition.finished);
  }

  function markSlide(slide, finished) {
    document.documentElement.dataset.kiwounSlide = slide;
    const clear = () => delete document.documentElement.dataset.kiwounSlide;
    void finished.then(clear, clear);
  }

  function needsFavoriteRestore() {
    return !favoritesRestored && kind(location.href) === 'favorites'
      && nav?.activation?.navigationType === 'traverse';
  }

  function playIncomingSlide() {
    if (!surface || !pendingSlide || needsFavoriteRestore()) return;
    const slide = pendingSlide;
    pendingSlide = null;
    if (reducedMotion.matches) return;
    const animation = surface.animate([
      { translate: slide === 'forward' ? '100% 0' : '-22% 0' },
      { translate: '0 0' },
    ], { duration: 240, easing: 'cubic-bezier(.22, .65, .32, 1)' });
    markSlide(slide, animation.finished);
  }

  function restoreFavoritesBeforeSlide() {
    if (!phone.matches || !surface || !shown || !needsFavoriteRestore() || restoreScheduled) return;
    restoreScheduled = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      restoreFavoriteRow();
      favoritesRestored = true;
      restoreScheduled = false;
      playIncomingSlide();
    }));
  }

  addEventListener('pageswap', event => animate(event, event.activation, false));
  addEventListener('pagereveal', event => {
    favoritesRestored = false;
    animate(event, nav?.activation, true);
  });
  addEventListener('pageshow', () => {
    shown = true;
    restoreFavoritesBeforeSlide();
  });

  function hasDraft() {
    const { body, title } = globalThis.Okounguts.composerParts();
    return Boolean(body?.value || title?.value || [...document.querySelectorAll('.replyForm textarea')]
      .some(field => field.value));
  }

  function adjacent(kindName, offset = -1) {
    const index = nav?.currentEntry?.index;
    const entry = nav?.entries().find(candidate => candidate.index === index + offset);
    return kind(entry?.url) === kindName ? entry : null;
  }

  function isPlainClick(event, link) {
    return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey
      && !event.shiftKey && !event.altKey && (!link.target || link.target === '_self');
  }

  function openFavorites() {
    const page = kind(location.href);
    if (!phone.matches || !['home', 'club'].includes(page) || hasDraft()) return false;
    if (page === 'home' && adjacent('favorites', 1)) history.forward();
    else location.assign(favorites);
    return true;
  }

  function backDestination(page) {
    if (page === 'favorites') return adjacent('home')?.url || new URL('/', location.href).href;
    if (page === 'club') return adjacent('favorites')?.url || null;
    return null;
  }

  function goBack(page, destination) {
    if (adjacent(page === 'club' ? 'favorites' : 'home')) history.back();
    else location.assign(destination);
  }

  function setFavoriteReturn(event) {
    if (!phone.matches) return;
    const link = event.target.closest('a[href]');
    if (!link || !isPlainClick(event, link) || kind(link.href) !== 'club') return;
    if (!link.closest('form[action="/markFavouriteBoards.do"]')) return;
    const state = history.state;
    if (state && Object.getPrototypeOf(state) !== Object.prototype) return;
    try {
      const selected = { href: link.href, title: link.matches('.name'), top: link.getBoundingClientRect().top };
      history.replaceState({ ...state, [stateKey]: selected }, '');
    } catch {
      // Native history can still restore the raw scroll position.
    }
  }

  function restoreFavoriteRow() {
    const saved = history.state?.[stateKey];
    if (!saved || typeof saved.href !== 'string' || !Number.isFinite(saved.top)
        || document.querySelector('#kiwoun-favorites-panel:not([hidden])')) return;
    const links = document.querySelectorAll('form[action="/markFavouriteBoards.do"] a[href]');
    const link = Array.from(links).find(candidate => candidate.href === saved.href
      && candidate.matches('.name') === saved.title);
    if (!link) return;
    link.focus({ preventScroll: true });
    scrollBy({ top: link.getBoundingClientRect().top - saved.top, behavior: 'instant' });
  }

  function canStart(event) {
    return phone.matches && event.pointerType === 'touch' && event.isPrimary
      && event.clientX > 24 && event.clientX < innerWidth - 24 && !hasDraft()
      && !getSelection()?.toString()
      && !document.querySelector('#kiwoun-overflow[open], #kiwoun-favorites-panel:not([hidden]), dialog[open]')
      && !event.target.closest('input, button, textarea, select, img, video, pre, table, [contenteditable],'
        + ' .kiwoun-table-scroll, .kiwoun-math-scroll-region, .kiwoun-post-menu[open]');
  }

  function mountGesture(surface, page) {
    surface.addEventListener('pointerdown', event => {
      if (!canStart(event)) return;
      const target = backDestination(page);
      if (page !== 'home' && !target) return;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY,
        sign: page === 'home' ? -1 : 1, target, distance: 0 };
    });
    surface.addEventListener('pointermove', event => {
      if (gesture?.id !== event.pointerId) return;
      const dx = (event.clientX - gesture.x) * gesture.sign;
      const dy = Math.abs(event.clientY - gesture.y);
      if (!gesture.dragging && Math.max(dx, dy) < 14) return;
      if (!gesture.dragging && dx < dy * 1.35) {
        gesture = undefined;
        return;
      }
      if (!gesture.dragging) {
        gesture.dragging = true;
        surface.setPointerCapture(event.pointerId);
      }
      gesture.distance = Math.max(0, dx);
      if (!reducedMotion.matches) {
        surface.style.translate = `${Math.min(gesture.distance * .42, innerWidth * .22) * gesture.sign}px`;
      }
    });
    function finish(event, commit) {
      if (gesture?.id !== event.pointerId) return;
      const { dragging, distance, target } = gesture;
      gesture = undefined;
      if (!dragging) return;
      suppressClickUntil = performance.now() + 350;
      surface.style.removeProperty('translate');
      if (!commit || distance < Math.max(84, innerWidth * .26)) return;
      if (page === 'home') document.getElementById('kiwoun-back')?.click();
      else goBack(page, target);
    }
    surface.addEventListener('pointerup', event => finish(event, true));
    surface.addEventListener('pointercancel', event => finish(event, false));
    surface.addEventListener('click', event => {
      if (performance.now() >= suppressClickUntil) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  function prepare() {
    if (surface) return;
    const page = kind(location.href);
    const toolbar = document.getElementById('kiwoun-toolbar');
    const main = document.querySelector(`${globalThis.Okounguts.selectors.outerMain}, body > .main, main.main`);
    if (!toolbar || !main || !page) return;
    surface = main;
    document.documentElement.dataset.kiwounPane = page;
    surface.classList.add('kiwoun-sliding-surface');
    const target = backDestination(page);
    if (target) {
      const link = document.createElement('a');
      link.id = 'kiwoun-sliding-back';
      link.href = target;
      link.textContent = page === 'favorites' ? '‹ Úvod' : '‹ Oblíbené';
      link.addEventListener('click', event => {
        if (!isPlainClick(event, link)) return;
        event.preventDefault();
        goBack(page, target);
      });
      toolbar.prepend(link);
    }
    if (page === 'favorites') document.addEventListener('click', setFavoriteReturn, true);
    mountGesture(surface, page);
    restoreFavoritesBeforeSlide();
    playIncomingSlide();
  }

  globalThis.KiwounSliding = Object.freeze({
    openFavorites, prepare,
    onMobileFavorites: () => phone.matches && kind(location.href) === 'favorites',
  });
})();
