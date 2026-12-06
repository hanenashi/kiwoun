'use strict';

const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');

const code = readFileSync(require.resolve('../club-directory.js'), 'utf8');
const origin = 'https://www.okoun.cz';
const key = `kiwounClubDirectory:${origin}:Fixture A`;

function runtime(data = {}, responses = {}) {
  const requests = [];
  const chrome = { runtime: {} };
  let writes = 0;
  let failAt = 0;
  const storage = {
    get(key, callback) { queueMicrotask(() => callback(structuredClone({ [key]: data[key] }))); },
    set(update, callback) {
      queueMicrotask(() => {
        if (++writes === failAt) chrome.runtime.lastError = { message: 'Synthetic quota error' };
        else Object.assign(data, structuredClone(update));
        callback();
        delete chrome.runtime.lastError;
      });
    },
  };
  const context = vm.createContext({
    URL, TextEncoder, AbortController, AbortSignal, chrome,
    location: { origin }, navigator: {},
    KiwounFavorites: { accountName: root => root.account },
    Okounguts: { loginParts: root => ({ password: root.password }) },
    async fetch(target) {
      const id = target.pathname.split('/').pop();
      requests.push(id);
      const response = responses[id];
      return { status: response.status ?? 200, ok: !response.status, url: target.href,
        async text() { return JSON.stringify(response); } };
    },
    document: {
      createElement() {
        return {
          set innerHTML(value) {
            const record = JSON.parse(value);
            this.content = {
              account: record.account ?? 'Fixture A',
              querySelector(selector) {
                if (selector === '.main h2') return !record.noHeading;
                if (selector.includes('markFavouriteBoards')) return record.emptyForm
                  ? { querySelector: () => Boolean(record.unrecognizedRow) } : null;
                return Boolean(record.partial);
              },
              querySelectorAll: () => (record.rows ?? []).map(([path, name]) => ({
                getAttribute: () => path, textContent: name,
              })),
            };
          },
        };
      },
    },
  });
  vm.runInContext(code, context);
  function open(account = 'Fixture A') {
    const directory = context.KiwounClubDirectory.create(account, () => {}, storage);
    directory.setCatalog(Object.keys(responses).map(id => ({ url: new URL(`/topics/${id}`, origin), name: `Topic ${id}` })));
    return directory;
  }
  return { open, requests, failWriteAt: n => { failAt = n; } };
}

test('a quota error leaves durable progress and a reopened directory resumes only missing topics', async () => {
  const data = {};
  const env = runtime(data, {
    1: { rows: [['/boards/one', 'Příliš žluťoučký kůň']] },
    2: { rows: [['/boards/two', 'Second club']] },
  });
  env.failWriteAt(3);
  let directory = env.open();
  await directory.start();
  assert.equal(directory.view('').reason, 'storage');
  assert.equal(directory.view('').indexed, 1);
  assert.equal(directory.view('').remaining, 1);
  directory = env.open();
  await directory.ready;
  assert.equal(directory.view('ZLUTOUCKY kun').matches, 1);
  await directory.start();
  assert.deepEqual(env.requests, ['1', '2', '2']);
  assert.equal(directory.view('').indexed, 2);
  assert.equal(directory.view('').remaining, 0);
});

test('an unexpected account or rate limit stops the scan and keeps the correct account scope', async () => {
  const data = {};
  const env = runtime(data, {
    1: { rows: [['/boards/one', 'Account A club']] },
    2: { status: 429 },
    3: { rows: [['/boards/three', 'Unrequested club']] },
  });
  const first = env.open();
  await first.start();
  assert.equal(first.view('').reason, 'rate');
  assert.equal(first.view('').matches, 1);
  assert.deepEqual(env.requests, ['1', '2']);
  const other = env.open('Fixture B');
  await other.ready;
  assert.equal(other.view('').matches, 0);

  const switched = runtime(data, {
    1: { account: 'Fixture B', rows: [['/boards/other', 'Account B club']] },
  });
  const stale = switched.open();
  await stale.ready;
  assert.equal(stale.view('').matches, 1);
  await stale.start();
  assert.equal(stale.view('').reason, 'auth');
  assert.equal(stale.view('').matches, 0);
  assert.equal(stale.view('').available, false);
  assert.equal(data[key].topics[1].rows[0][0], '/boards/one');
});

test('a verified empty topic checkpoints while an unrecognized board list stops the scan', async () => {
  const data = {};
  const env = runtime(data, {
    1: { emptyForm: true, rows: [] },
    2: { rows: [['/boards/next', 'Next club']] },
    3: { emptyForm: true, unrecognizedRow: true, rows: [] },
    4: { rows: [['/boards/unrequested', 'Unrequested club']] },
  });
  let directory = env.open();
  await directory.start();
  assert.deepEqual(env.requests, ['1', '2', '3']);
  assert.equal(directory.view('').indexed, 2);
  assert.equal(directory.view('').reason, 'structure');
  assert.equal(directory.view('').failedTopic, 'Topic 3');
  assert.deepEqual(data[key].topics[1].rows, []);
  directory = env.open();
  await directory.start();
  assert.deepEqual(env.requests, ['1', '2', '3', '3']);
  assert.equal(directory.view('').remaining, 2);
});

test('a 10,000-club synthetic snapshot searches locally and caps rendered matches', async t => {
  const raw = {
    version: 1, plan: null, updated: 1,
    topics: Object.fromEntries(Array.from({ length: 50 }, (_, topic) => [
      String(topic + 1), {
        name: `Téma ${topic + 1}`, at: 1,
        rows: Array.from({ length: 200 }, (_, club) => {
          const id = topic * 200 + club;
          return [`/boards/fixture_${id}`, `Vývojový klub pro syntetické měření ${id}`];
        }),
      },
    ])),
  };
  const env = runtime({ [key]: raw });
  const start = performance.now();
  const directory = env.open();
  await directory.ready;
  const loaded = performance.now();
  assert.equal(directory.view('vyvojovy klub').items.length, 100);
  assert.equal(directory.view('vyvojovy klub').matches, 10_000);
  assert.equal(directory.view('synteticke mereni 9876').matches, 1);
  assert.equal(env.requests.length, 0);
  t.diagnostic(`${Buffer.byteLength(JSON.stringify(raw))} bytes, load and sort ${Math.round(loaded - start)} ms, three queries ${Math.round(performance.now() - loaded)} ms in Node`);
});
