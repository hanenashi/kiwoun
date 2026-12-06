/* Account-scoped snapshots of native topic pages. */
(() => {
  'use strict';

  const topicLimit = 80;
  const byteLimit = 1_500_000;
  const resultLimit = 100;
  const collator = new Intl.Collator('cs');
  const fold = value => value.toLocaleLowerCase('cs').normalize('NFD').replace(/\p{M}/gu, '');
  const topicId = url => /^\/topics\/(\d{1,6})\/?$/.exec(url.pathname)?.[1];
  const empty = () => ({ version: 1, topics: {}, incomplete: {}, plan: null, updated: 0 });

  function canonicalBoard(href, origin) {
    if (!href) return null;
    const url = new URL(href, origin);
    return url.origin === origin && !url.username && !url.password && /^\/boards\/[^/]+\/?$/.test(url.pathname)
      ? url.pathname.replace(/\/$/, '') : null;
  }

  function create(account, notify, storage = globalThis.chrome?.storage?.local) {
    const origin = location.origin;
    const key = `kiwounClubDirectory:${origin}:${account}`;
    const available = Boolean(account && storage);
    let valid = Boolean(account);
    let snapshot = empty();
    let catalog = [];
    let controller;
    let reason = '';
    let failedTopic = '';
    let generation = 0;
    let writes = Promise.resolve();
    let clubs = [];

    function readStorage() {
      return new Promise((resolve, reject) => storage.get(key, data => {
        if (chrome.runtime.lastError) reject(new Error('storage'));
        else resolve(data[key]?.version === 1 ? data[key] : empty());
      }));
    }

    function adopt(next) {
      snapshot = next;
      const byPath = new Map();
      for (const topic of Object.values(snapshot.topics).sort((a, b) => a.at - b.at)) {
        for (const [path, name] of topic.rows) {
          const previous = byPath.get(path);
          byPath.set(path, {
            path, name, topics: [...new Set([...(previous?.topics ?? []), topic.name])],
          });
        }
      }
      clubs = [...byPath.values()].sort((a, b) => collator.compare(a.name, b.name))
        .map(club => ({ ...club, folded: fold(club.name) }));
      notify();
    }

    const ready = available ? readStorage().then(state => {
      if (valid) adopt(state);
    }).catch(() => { reason = 'storage'; notify(); }) : Promise.resolve();

    function change(transform, signal) {
      const job = writes.then(async () => {
        const write = async () => {
          if (!valid || signal?.aborted) return;
          const next = transform(await readStorage());
          if (!valid || signal?.aborted) return;
          if (new TextEncoder().encode(JSON.stringify(next)).byteLength > byteLimit) throw new Error('storage');
          await new Promise((resolve, reject) => storage.set({ [key]: next }, () => {
            if (chrome.runtime.lastError) reject(new Error('storage'));
            else resolve();
          }));
          if (valid) adopt(next);
        };
        return navigator.locks ? navigator.locks.request(key, write) : write();
      });
      writes = job.catch(() => {});
      return job;
    }

    function invalidate() {
      valid = false;
      generation++;
      reason = 'auth';
      controller?.abort();
      notify();
    }

    function setCatalog(items) {
      const entries = new Map();
      for (const item of items ?? []) {
        const id = topicId(item.url);
        if (id && item.url.origin === origin && !item.url.search && !item.url.hash) entries.set(id, item.name);
      }
      catalog = [...entries].map(([id, name]) => ({ id, name }));
    }

    async function fetchTopic(topic, signal) {
      const target = new URL(`/topics/${topic.id}`, origin);
      const response = await fetch(target, {
        mode: 'same-origin', cache: 'no-store',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000),
      });
      if (response.status === 429) throw new Error('rate');
      if ([401, 403].includes(response.status)) {
        invalidate();
        throw new Error('auth');
      }
      const result = new URL(response.url);
      if (!response.ok || result.origin !== origin) throw new Error('network');
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      const root = template.content;
      const { accountName } = globalThis.KiwounFavorites;
      if (accountName(root) !== account || globalThis.Okounguts.loginParts(root).password) {
        invalidate();
        throw new Error('auth');
      }
      if (topicId(result) !== topic.id || result.search || !root.querySelector('.main h2')) throw new Error('structure');
      const rows = new Map();
      const links = root.querySelectorAll('.main a.name[href^="/boards/"]');
      for (const link of links) {
        const path = canonicalBoard(link.getAttribute('href'), origin);
        const name = link.textContent.trim();
        if (path && name && name.length <= 300) rows.set(path, name);
      }
      if (!rows.size) {
        const emptyList = root.querySelector('.main .list > form[action="/markFavouriteBoards.do"][method="post" i]');
        if (links.length || !emptyList || emptyList.querySelector('.item')) throw new Error('structure');
      }
      const partial = Boolean(root.querySelector('.main .pager a[href], .main a[rel="next"], .main a[rel="prev"]'));
      return { rows: [...rows], partial };
    }

    function checkpoint(topic, rows, signal) {
      return change(state => {
        const plan = state.plan && { ...state.plan, pending: state.plan.pending.filter(id => id !== topic.id) };
        const incomplete = { ...state.incomplete };
        if (rows) delete incomplete[topic.id];
        else incomplete[topic.id] = true;
        const now = Date.now();
        return {
          ...state, incomplete, plan: plan?.pending.length ? plan : null,
          topics: rows ? { ...state.topics, [topic.id]: { name: topic.name, rows, at: now } } : state.topics,
          updated: rows ? now : state.updated,
        };
      }, signal);
    }

    async function visit(item) {
      const topic = { id: topicId(item.url), name: item.name };
      if (!topic.id || !valid) return null;
      const originalGeneration = generation;
      const result = await fetchTopic(topic);
      if (available && originalGeneration === generation) {
        try { await checkpoint(topic, result.partial ? null : result.rows); }
        catch { reason = 'storage'; notify(); }
      }
      return result.rows.map(([path, name]) => ({ url: new URL(path, origin), name }));
    }

    async function start() {
      if (!available || !valid || controller) return;
      const current = new AbortController();
      controller = current;
      reason = '';
      failedTopic = '';
      notify();
      const { signal } = current;

      async function run() {
        if (!catalog.length || catalog.length > topicLimit) throw new Error('structure');
        const ids = catalog.map(topic => topic.id);
        await change(state => {
          const saved = state.plan?.pending.filter(id => ids.includes(id));
          const missing = ids.filter(id => !state.topics[id] || state.incomplete?.[id]);
          const pending = saved?.length ? [...new Set([...saved, ...missing])] : missing.length ? missing : ids;
          return { ...state, plan: { pending } };
        }, signal);
        for (const id of snapshot.plan?.pending ?? []) {
          if (signal.aborted) break;
          if (!snapshot.plan?.pending.includes(id)) continue;
          const topic = catalog.find(entry => entry.id === id);
          if (!topic) throw new Error('structure');
          failedTopic = topic.name;
          const { rows, partial } = await fetchTopic(topic, signal);
          await checkpoint(topic, partial ? null : rows, signal);
          failedTopic = '';
        }
      }

      try {
        await ready;
        if (signal.aborted) return;
        if (navigator.locks) {
          await navigator.locks.request(key + ':scan', { ifAvailable: true }, async lock => {
            if (!lock) throw new Error('busy');
            await run();
          });
        } else await run();
      } catch (error) {
        if (!signal.aborted) reason = error.message;
      } finally {
        if (signal.aborted && valid) reason = 'paused';
        controller = null;
        notify();
      }
    }

    function view(query) {
      const words = fold(query.trim()).split(/\s+/u).filter(Boolean);
      const matches = valid ? clubs.filter(club => words.every(word => club.folded.includes(word))) : [];
      const indexed = valid ? (catalog.length ? catalog.filter(topic => snapshot.topics[topic.id]).length
        : Object.keys(snapshot.topics).length) : 0;
      const remaining = valid ? snapshot.plan?.pending.length ?? 0 : 0;
      return {
        indexed, total: catalog.length, remaining, matches: matches.length, updated: valid ? snapshot.updated : 0,
        incomplete: valid ? Object.keys(snapshot.incomplete ?? {}).length : 0,
        items: matches.slice(0, resultLimit), available: available && valid,
        running: Boolean(controller), reason, failedTopic: valid && reason !== 'paused' ? failedTopic : '',
      };
    }

    return {
      ready, view, visit, setCatalog, start, invalidate,
      cancel: () => controller?.abort(),
      async clear() {
        if (!available || !valid || controller) return;
        try {
          const clear = async () => {
            generation++;
            await change(empty);
            reason = '';
            failedTopic = '';
          };
          if (navigator.locks) await navigator.locks.request(key + ':scan', { ifAvailable: true }, async lock => {
            if (!lock) throw new Error('busy');
            await clear();
          });
          else await clear();
        } catch (error) { reason = error.message; }
        notify();
      },
    };
  }

  globalThis.KiwounClubDirectory = Object.freeze({ create });
})();
