/* Full-viewport viewer for classic Okoun post images. */
(() => {
  'use strict';

  const posts = 'div.item[id^="article-"] > .content';
  const excluded = '.ico, button, [contenteditable]:not([contenteditable="false"])';
  const directImage = /\.(?:avif|gif|jpe?g|png|svg|webp|bmp)$/i;
  const point = event => ({ x: event.clientX, y: event.clientY });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const center = (a, b) => b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  function imageUrl(value) {
    try {
      const url = new URL(value, document.baseURI);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  function sourceFor(image) {
    if (!image?.closest(posts) || image.closest(excluded)) return null;
    const raw = image.currentSrc || image.getAttribute('src');
    if (!raw) return null;
    const linked = image.closest('a[href]');
    const source = imageUrl(raw);
    if (!linked) return source;
    if (linked.hasAttribute('download')) return null;
    const target = imageUrl(linked.href);
    return target && (directImage.test(target.pathname) || target.href === source?.href) ? target : null;
  }

  let enabled = false;
  const focusable = new WeakSet();

  function configure(value) {
    if (enabled === value) return;
    enabled = value;
    if (enabled) document.querySelectorAll(posts).forEach(prepare);
    else {
      document.getElementById('kiwoun-image-viewer')?.close();
      document.querySelectorAll('img[data-kiwoun-viewable]').forEach(image => {
        delete image.dataset.kiwounViewable;
        if (focusable.delete(image) && image.tabIndex === 0) image.removeAttribute('tabindex');
      });
    }
  }

  function prepare(body) {
    if (!enabled) return;
    body?.querySelectorAll('img:not([data-kiwoun-viewable])').forEach(image => {
      if (!sourceFor(image)) return;
      image.dataset.kiwounViewable = 'true';
      if (!image.closest('a[href]') && !image.hasAttribute('tabindex')) {
        image.tabIndex = 0;
        focusable.add(image);
      }
    });
  }

  function open(source, thumbnail) {
    if (document.getElementById('kiwoun-image-viewer')) return false;
    const dialog = document.createElement('dialog');
    if (typeof dialog.showModal !== 'function') return false;
    dialog.id = 'kiwoun-image-viewer';
    dialog.setAttribute('aria-label', 'Prohlížeč obrázku');
    const stage = document.createElement('div');
    stage.className = 'kiwoun-image-stage';
    const image = document.createElement('img');
    image.alt = thumbnail.alt;
    image.draggable = false;
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    status.textContent = 'Načítám obrázek…';
    stage.append(image, status);
    const controls = document.createElement('div');
    controls.className = 'kiwoun-image-controls';
    const original = document.createElement('a');
    original.href = source.href;
    original.target = '_blank';
    original.rel = 'noopener';
    original.textContent = '↗';
    original.title = 'Otevřít původní obrázek';
    original.setAttribute('aria-label', original.title);
    const close = document.createElement('button');
    close.type = 'button';
    close.autofocus = true;
    close.textContent = '×';
    close.title = 'Zavřít obrázek';
    close.setAttribute('aria-label', close.title);
    close.addEventListener('click', () => dialog.close());
    controls.append(original, close);
    dialog.append(stage, controls);
    document.body.append(dialog);
    dialog.showModal();

    let fit = 1;
    let zoom = 1;
    let panX = 0;
    let panY = 0;
    let frame = 0;
    let ready = false;
    let tap;
    let lastTap;
    const pointers = new Map();

    function paint(animate = false) {
      if (frame) cancelAnimationFrame(frame);
      image.classList.toggle('kiwoun-image-animate', animate);
      frame = requestAnimationFrame(() => {
        frame = 0;
        image.style.transform = `translate(-50%, -50%) translate3d(${panX}px, ${panY}px, 0) scale(${zoom})`;
      });
    }

    function layout() {
      if (!ready) return;
      const wasFitted = Math.abs(zoom - fit) < 0.001;
      fit = Math.min(1, stage.clientWidth / image.naturalWidth, stage.clientHeight / image.naturalHeight);
      zoom = wasFitted ? fit : Math.max(fit, zoom);
      boundPan();
      paint();
    }

    function boundPan() {
      const x = Math.max(0, (image.naturalWidth * zoom - stage.clientWidth) / 2);
      const y = Math.max(0, (image.naturalHeight * zoom - stage.clientHeight) / 2);
      panX = clamp(panX, -x, x);
      panY = clamp(panY, -y, y);
    }

    // Keep the same image point under the gesture centroid while scaling.
    function transform(scale, from, to = from, animate = false) {
      const next = clamp(scale, fit, 5);
      const ratio = next / zoom;
      const rect = stage.getBoundingClientRect();
      const x = from.x - rect.left - rect.width / 2;
      const y = from.y - rect.top - rect.height / 2;
      panX = panX * ratio + x * (1 - ratio) + to.x - from.x;
      panY = panY * ratio + y * (1 - ratio) + to.y - from.y;
      zoom = next;
      boundPan();
      paint(animate);
    }

    const resize = new ResizeObserver(layout);
    resize.observe(stage);
    image.addEventListener('load', () => {
      if (!image.naturalWidth || !image.naturalHeight) return;
      image.style.width = `${image.naturalWidth}px`;
      image.style.height = `${image.naturalHeight}px`;
      ready = true;
      layout();
      image.hidden = false;
      status.hidden = true;
    });
    image.addEventListener('error', () => {
      status.textContent = 'Obrázek se nepodařilo načíst.';
    });
    image.hidden = true;
    image.src = source.href;

    stage.addEventListener('pointerdown', event => {
      if (!ready || event.button !== 0 || pointers.size >= 2) return;
      const at = point(event);
      pointers.set(event.pointerId, at);
      tap = pointers.size === 1 ? { at, time: event.timeStamp } : null;
      if (pointers.size > 1) lastTap = null;
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener('pointermove', event => {
      if (!pointers.has(event.pointerId)) return;
      const before = [...pointers.values()];
      const at = point(event);
      pointers.set(event.pointerId, at);
      if (tap && distance(tap.at, at) > 10) tap = lastTap = null;
      const after = [...pointers.values()];
      const scale = before.length === 2 ? distance(...after) / Math.max(1, distance(...before)) : 1;
      transform(zoom * scale, center(...before), center(...after));
    });
    stage.addEventListener('pointerup', event => {
      if (!pointers.delete(event.pointerId)) return;
      const at = point(event);
      if (tap && event.timeStamp - tap.time < 300 && distance(tap.at, at) <= 10) {
        if (lastTap && event.timeStamp - lastTap.time < 320 && distance(lastTap.at, at) < 32) {
          transform(Math.abs(zoom - 1) < 0.02 ? fit : 1, at, at, true);
          lastTap = null;
        } else {
          lastTap = { at, time: event.timeStamp };
        }
      } else {
        lastTap = null;
      }
      tap = null;
    });
    function forgetPointer(event) {
      if (pointers.delete(event.pointerId)) tap = lastTap = null;
    }
    stage.addEventListener('pointercancel', forgetPointer);
    stage.addEventListener('lostpointercapture', forgetPointer);
    stage.addEventListener('wheel', event => {
      event.preventDefault();
      if (ready) transform(zoom * Math.exp(-event.deltaY * 0.002), point(event));
    }, { passive: false });
    dialog.addEventListener('keydown', event => {
      if (!ready || !['+', '=', '-', '0'].includes(event.key)) return;
      event.preventDefault();
      const rect = stage.getBoundingClientRect();
      const at = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      const scale = event.key === '0' ? fit : zoom * (event.key === '-' ? 0.8 : 1.25);
      transform(scale, at, at, true);
    });
    dialog.addEventListener('close', () => {
      resize.disconnect();
      if (frame) cancelAnimationFrame(frame);
      dialog.remove();
      const opener = thumbnail.closest('a[href]') || thumbnail;
      if (opener.isConnected) opener.focus({ preventScroll: true });
    }, { once: true });
    return true;
  }

  document.addEventListener('click', event => {
    if (!enabled || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey) return;
    const target = event.target;
    const image = target instanceof HTMLImageElement ? target :
      event.detail === 0 && target instanceof HTMLAnchorElement ? target.querySelector('img') : null;
    const source = sourceFor(image);
    if (source && open(source, image)) event.preventDefault();
  });
  document.addEventListener('keydown', event => {
    const image = event.target;
    if (!enabled || event.defaultPrevented || event.repeat || !['Enter', ' '].includes(event.key) ||
        !(image instanceof HTMLImageElement) || image.closest('a[href]')) return;
    const source = sourceFor(image);
    if (source && open(source, image)) event.preventDefault();
  });
  globalThis.KiwounImageViewer = Object.freeze({ configure, prepare });
})();
