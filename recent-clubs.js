/* Local history of visits to canonical Okoun clubs. */
(() => {
  'use strict';

  const key = `kiwounRecentClubs:${location.origin}`;
  const clubPath = /^\/boards\/[^/?#\\]+$/;
  const limit = 12;
  const storage = globalThis.chrome?.storage?.local;
  let recorded = false;
  let pendingWrite;

  function read() {
    return new Promise(resolve => {
      if (!storage) {
        resolve([]);
        return;
      }
      storage.get(key, values => {
        const list = !chrome.runtime.lastError && values[key];
        resolve(Array.isArray(list) ? list.filter(entry => typeof entry?.path === 'string'
          && clubPath.test(entry.path) && typeof entry.name === 'string' && entry.name).slice(0, limit) : []);
      });
    });
  }

  function record() {
    if (!storage || recorded) return;
    const path = location.pathname.replace(/\/$/, '');
    if (!clubPath.test(path) || performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
    const heading = document.querySelector(`#kiwoun-club-title, ${globalThis.Okounguts.selectors.boardTitle}`);
    const link = heading?.querySelector('a[href]');
    const name = link?.textContent.trim();
    if (!name || link.origin !== location.origin || link.pathname.replace(/\/$/, '') !== path) return;
    recorded = true;

    async function update() {
      const previous = await read();
      if (previous[0]?.path === path && previous[0].name === name) return;
      const list = [{ path, name }, ...previous.filter(entry => entry.path !== path)].slice(0, limit);
      await new Promise(resolve => storage.set({ [key]: list }, () => {
        // A write failure leaves the existing list intact.
        void chrome.runtime.lastError;
        resolve();
      }));
    }
    pendingWrite = (navigator.locks ? navigator.locks.request(key, update) : update()).catch(() => {});
  }

  globalThis.KiwounRecentClubs = Object.freeze({
    async read() {
      await pendingWrite;
      return read();
    },
    record,
  });
})();
